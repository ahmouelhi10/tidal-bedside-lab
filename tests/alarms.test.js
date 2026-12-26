// The bedside monitor's alarms, read against IEC 60601-1-8: the two priorities, the colour and flashing rate of each, the
// shape of each sound, and the rule that the monitor says out loud whatever it is alarming about.
// Lengths of the sounds are those measured on the signals published with the standard (Ferreira et al., PLoS One
// 2023;18(2):e0281680, taken from the IEC 60601-1-8:2020 supporting documentation). The flashing bands (red 1.4-2.8 Hz,
// yellow 0.4-0.8 Hz, duty cycle 20-60 %) are the standard's table of alarm indicator lights.
// Which reading falls in which band is a design choice and is tested in vitals-strip.test.js, not here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ecg12 } from '../src/engine/clinical.js';
import { Monitor, alarmBurst, ALARM_REPEAT_S, MonitorSound } from '../src/web/monitor.js';
import { FLASH_HZ, ALARM_COLOR, alarmState } from '../src/web/vitals-strip.js';
import { mk } from './helpers/bots.js';

const src = (f) => fs.readFileSync(new URL('../src/web/' + f, import.meta.url), 'utf8');
const ends = (b) => b.at + b.dur;
const gaps = (B) => B.slice(1).map((b, i) => +(b.at - ends(B[i])).toFixed(4));

test('a high-priority burst has the shape the standard publishes: two blocks of five pulses, 190 ms apart, 1110 ms in all', () => {
  const B = alarmBurst('high');
  assert.equal(B.length, 10, 'five pulses, twice');
  for (const b of B) assert.equal(b.dur, 0.05, 'each pulse is 50 ms');
  assert.equal(+ends(B[9]).toFixed(4), 1.11, 'the whole burst is 1110 ms');
  const g = gaps(B);
  assert.equal(g[4], 0.19, 'the two blocks are 190 ms apart');
  assert.equal(+(ends(B[4]) - B[0].at).toFixed(4), +(ends(B[9]) - B[5].at).toFixed(4), 'the two blocks are identical in length');
  // the rhythm inside a block is uneven: three pulses, a longer pause, then two
  for (const first of [0, 5]) {
    const within = g.slice(first, first + 4).filter((_, i) => i < 4);
    assert.ok(within[2] > within[0] && within[2] > within[3], `block at pulse ${first}: the pause falls after the third (${within})`);
    assert.equal(within[0], within[1], 'the first two gaps are even');
  }
});

test('a medium-priority burst is one shorter, slower block: 595 ms of 155 ms pulses', () => {
  const B = alarmBurst('medium');
  assert.equal(B.length, 3, 'three pulses fit the published length exactly');
  for (const b of B) assert.equal(b.dur, 0.155, 'each pulse is 155 ms');
  assert.equal(+ends(B[2]).toFixed(4), 0.595, 'the whole burst is 595 ms');
  const H = alarmBurst('high');
  assert.ok(B[0].dur > H[0].dur * 3, 'medium pulses are far longer, so it sounds slower');
  assert.ok(ends(B[2]) < ends(H[9]), 'and the burst is shorter than a high-priority one');
});

test('the pulses are the published chords: 440 Hz with its first five harmonics, and medium an octave below', () => {
  const H = alarmBurst('high')[0], M = alarmBurst('medium')[0];
  assert.deepEqual(H.freqs, [440, 880, 1320, 1760, 2200]);
  assert.deepEqual(M.freqs, [220, 440, 660, 880, 1100]);
  assert.equal(M.freqs[0] * 2, H.freqs[0], 'an octave below');
  for (const b of [H, M]) for (const f of b.freqs) assert.ok(f >= 150 && f <= 4000, `${f} Hz is within the standard's range`);
  assert.equal(H.ramp, 0.005, 'high-priority pulses rise in 5 ms'); assert.equal(M.ramp, 0.01, 'medium ones in 10 ms');
});

test('a high-priority alarm keeps asking; a medium one says it and waits', () => {
  assert.ok(ALARM_REPEAT_S.high < ALARM_REPEAT_S.medium / 2, `high ${ALARM_REPEAT_S.high} s, medium ${ALARM_REPEAT_S.medium} s`);
  assert.ok(ALARM_REPEAT_S.high > alarmBurst('high').at(-1).at + 1.11 - 1.11, 'a burst is never cut off by the next one');
  assert.ok(ALARM_REPEAT_S.high >= 1.11, 'nor does the next burst start before this one has finished');
});

/** The sound through a stub AudioContext: every oscillator it starts, with its frequency and when. */
function listen() {
  const started = [], ctx = {
    currentTime: 0, state: 'running',
    createOscillator: () => { const o = { frequency: {}, start(t) { started.push({ t, f: o.frequency.value, wave: o._w }); }, stop() {}, connect: () => ({ connect: () => {} }), setPeriodicWave(w) { o._w = w; } }; return o; },
    createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: () => ({ connect: () => {} }) }),
    createPeriodicWave: (r, i) => ({ partials: i.length - 1 }), destination: {},
  };
  const s = new MonitorSound(); s.ctx = ctx; s.on = true; return { s, started, ctx };
}

test('the alarm that sounds is the burst, and it repeats no faster than its priority allows', () => {
  const { s, started } = listen();
  s.alarm(100, 'high'); assert.equal(started.length, 10, 'ten pulses went out');
  assert.equal(started[0].wave.partials, 5, 'played as one wave of five equal partials');
  assert.ok(started.every(x => x.f === 440), 'all on the fundamental');
  s.alarm(101, 'high'); assert.equal(started.length, 10, 'a second too early: nothing more');
  s.alarm(100 + ALARM_REPEAT_S.high, 'high'); assert.equal(started.length, 20, 'once the interval has passed it sounds again');
  const m = listen(); m.s.alarm(100, 'medium'); assert.equal(m.started.length, 3); assert.ok(m.started.every(x => x.f === 220));
  // a heart that has stopped is not interrupted to mention the carbon dioxide
  const both = listen(); both.s.alarm(100, 'high'); both.s.alarm(101, 'medium'); assert.equal(both.started.length, 10, 'the medium one waits');
  const off = listen(); off.s.on = false; off.s.alarm(100, 'high'); assert.equal(off.started.length, 0, 'sound switched off: silence');
});

test('the flashing rates are the standard\'s bands, and the stylesheet repeats the same two', () => {
  assert.ok(FLASH_HZ.high >= 1.4 && FLASH_HZ.high <= 2.8, `high ${FLASH_HZ.high} Hz`);
  assert.ok(FLASH_HZ.medium >= 0.4 && FLASH_HZ.medium <= 0.8, `medium ${FLASH_HZ.medium} Hz`);
  const css = src('phone.css');
  for (const [pri, hz] of Object.entries(FLASH_HZ)) {
    const m = css.match(new RegExp(`\\[data-st=${pri}\\][^}]*animation:[^;]*?([0-9.]+)m?s`));
    assert.ok(m, `the stylesheet flashes a ${pri} alarm`);
    assert.ok(Math.abs(1 / Number(m[1]) - hz) < 0.01, `${pri}: the stylesheet runs at ${(1 / Number(m[1])).toFixed(2)} Hz, the monitor at ${hz} Hz`);
  }
});

/** A canvas that remembers the colours it was given, and the Monitor drawing a patient whose numbers are held still. */
function flashing(set) {
  const fills = [], ctx = new Proxy({ measureText: (s) => ({ width: String(s).length * 6 }) }, {
    get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { if (k === 'fillStyle') fills.push(v); o[k] = v; return true; },
  });
  const cv = { width: 0, height: 0, clientWidth: 420, clientHeight: 262, getContext: () => ctx, animate() {} };
  globalThis.window = { devicePixelRatio: 1 }; globalThis.matchMedia = () => ({ matches: false });
  const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, capnography: true } }); p.run(5);
  const m = new Monitor(cv), e = ecg12(p), seen = [], washes = new Set();
  // what is on the screen at each frame, not what was painted on it: the tiles are drawn again only when they change, and
  // what was drawn stays until then
  let lit = false;
  for (let i = 0; i < 10 * 60; i++) {                    // ten seconds at 60 frames a second, the numbers held where the test put them
    set(p.monitor); fills.length = 0; m.update(1 / 60, p, e);
    if (fills.includes('rgba(255,255,255,0.025)')) lit = fills.some(f => typeof f === 'string' && /rgba\(255,(60,75,0\.32|178,31,0\.30)\)/.test(f));
    for (const f of fills) if (typeof f === 'string' && /^rgba\(255,(60,75|178,31),/.test(f)) washes.add(f);
    seen.push(lit);
  }
  seen.washes = washes; return seen;
}
const rate = (seen) => { let flips = 0; for (let i = 1; i < seen.length; i++) if (seen[i] !== seen[i - 1]) flips++; return flips / 2 / 10; };

test('on the screen a high-priority alarm flashes red in its band and a medium one yellow in its own', () => {
  const hi = flashing((m) => { m.hr = 180; }), med = flashing((m) => { m.hr = 130; });
  assert.ok(rate(hi) >= 1.4 && rate(hi) <= 2.8, `a heart rate of 180 flashes at ${rate(hi).toFixed(2)} Hz`);
  assert.ok(rate(med) >= 0.4 && rate(med) <= 0.8, `a heart rate of 130 flashes at ${rate(med).toFixed(2)} Hz`);
  const duty = hi.filter(Boolean).length / hi.length;      // how much of the time the tile is actually lit
  assert.ok(duty >= 0.2 && duty <= 0.6, `lit for ${(duty * 100).toFixed(0)} % of the time (the standard allows 20-60 %)`);
  const quiet = flashing((m) => { m.hr = 72; });
  assert.equal(rate(quiet), 0, 'a heart rate of 72 does not flash at all');
  assert.equal(quiet.washes.size, 0, 'and is washed in neither colour');
  // and each priority is washed in its own colour, never the other's
  assert.ok(hi.washes.size && [...hi.washes].every(c => c.startsWith('rgba(255,60,75,')), `a heart rate of 180 is washed red: ${[...hi.washes]}`);
  assert.ok(med.washes.size && [...med.washes].every(c => c.startsWith('rgba(255,178,31,')), `a heart rate of 130 is washed yellow: ${[...med.washes]}`);
});

test('the two priorities are drawn in the standard\'s colours, red over yellow', () => {
  assert.equal(ALARM_COLOR.high, '#ff5d6c'); assert.equal(ALARM_COLOR.medium, '#ffb21f');
  const red = Number.parseInt(ALARM_COLOR.high.slice(1, 3), 16), yellowG = Number.parseInt(ALARM_COLOR.medium.slice(3, 5), 16);
  assert.ok(red > 200 && yellowG > 150, 'one reads as red, the other as yellow');
  assert.match(src('monitor.js'), /ALARM_COLOR\[isAlarm\]/, 'the monitor takes both from the one place');
});

test('the monitor says out loud whatever it is alarming about, not only an arrest', () => {
  const s = src('main.js');
  assert.match(s, /alarmState\(p\)/, 'the loop asks what is alarming');
  assert.match(s, /sound\.alarm\([^)]*al\.priority\)/, 'and sounds it at its own priority');
  assert.doesNotMatch(s, /'VT_PULSELESS'[^\n]*sound\.alarm/, 'no list of four rhythms deciding what is worth a sound');
  // the four conditions that used to be silent
  const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, capnography: true } }); p.run(5);
  for (const [what, set, want] of [
    ['a saturation of 80 %', (m) => { m.spo2 = 80; }, 'high'],
    ['a saturation of 88 %', (m) => { m.spo2 = 88; }, 'medium'],
    ['a mean pressure of 40', (m) => { m.map = 40; }, 'high'],
    ['a circuit that came apart', (m) => { m.rr = 0; m.etco2 = 0; }, 'high'],
  ]) { const q = mk(); Object.assign(q.flags, p.flags); Object.assign(q.monitor, p.monitor); set(q.monitor); assert.equal(alarmState(q).priority, want, what); }
});
