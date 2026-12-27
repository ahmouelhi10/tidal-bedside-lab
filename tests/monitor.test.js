// The patient monitor: the waves (pure functions) and how they are put on the screen (a canvas that only remembers what is drawn).
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Monitor, pulseWave, co2Wave, rowBands, abpScale, co2Scale } from '../src/web/monitor.js';
import { RHYTHMS, rhythmNews } from '../src/engine/rhythm.js';
import { ecg12 } from '../src/engine/clinical.js';
import { rhythmName, setLang, t } from '../src/web/i18n.js';
import { mk } from './helpers/bots.js';

globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };                       // setLang marks the page's language
const every = (rr, n = 40) => Array.from({ length: n }, (_, k) => ({ t: k * rr, a: 1 }));

test('the pulse wave runs from diastolic to systolic without a step, at any heart rate', () => {
  for (const hr of [35, 60, 72, 100, 150, 190]) {
    const rr = 60 / hr, pulses = every(rr), dt = 1 / 240; let lo = 9, hi = -9, jump = 0, prev = null, flat = 0;
    for (let s = 6 * rr; s < 10 * rr; s += dt) { const v = pulseWave(pulses.filter(p => p.t > s - 3), s, rr); lo = Math.min(lo, v); hi = Math.max(hi, v); if (prev !== null) { jump = Math.max(jump, prev - v); if (Math.abs(v - prev) < 1e-6) flat++; } prev = v; }
    assert.ok(Math.abs(lo) < 0.03 && Math.abs(hi - 1) < 0.03, `HR ${hr}: from ${lo.toFixed(2)} to ${hi.toFixed(2)} of the pulse pressure`);
    assert.ok(jump < 0.05, `HR ${hr}: the pressure falls by ${jump.toFixed(3)} from one sample to the next`);   // it used to drop to the bottom at each R wave
    assert.equal(flat, 0, `HR ${hr}: no flat stretch between two beats`);
  }
});

test('an extrasystole gives a weak pulse, and a long pause lets the pressure run off further', () => {
  const rr = 0.8, peak = (a) => { const P = every(rr, 9).map((p, k) => ({ ...p, a: k === 6 ? a : 1 })); let hi = -9; for (let s = 6 * rr; s < 7 * rr; s += 0.01) hi = Math.max(hi, pulseWave(P, s, rr)); return hi; };
  assert.ok(peak(0.3) < 0.5 && peak(1) > 0.95);
  const pause = [{ t: 0, a: 1 }, { t: 0.8, a: 1 }, { t: 1.6, a: 1 }]; assert.ok(pulseWave(pause, 3.4, rr) < pulseWave(pause, 2.35, rr), 'the diastolic run-off goes on through the pause');
});

test('capnogram: nothing while breathing in, a plateau that ends at the end-tidal value, a slow upstroke in bronchospasm', () => {
  // the breath as the engine describes it (mechanics.js breathShape): a healthy lung empties in about 0.35 s, a tight one far more
  // slowly, and `slow` is the share of that owed to the narrowing. Measured against published patients in tests/capnogram.test.js.
  for (const [tau, slow] of [[0.35, 0], [0.9, 0.55], [1.5, 1.15]]) {
    const b = { tTot: 5, tau, slow, vdFrac: 0.3, iFrac: 1 / 3 };
    assert.ok(co2Wave(0.25, b) < 0.01, 'at zero while the breath goes in'); assert.ok(Math.abs(co2Wave(0.9999, b) - 1) < 0.01);
    let up = 0; for (let ph = 0.39; ph < 1; ph += 0.01) { const v = co2Wave(ph, b); assert.ok(v >= up - 1e-9 && v <= 1.001, `never falls during expiration (${slow}, ${ph})`); up = v; }
  }
  const tight = { tTot: 5, tau: 1.5, slow: 1.15, vdFrac: 0.3, iFrac: 1 / 3 };
  assert.ok(co2Wave(0.44, tight) < 0.6 * co2Wave(0.44, { ...tight, tau: 0.35, slow: 0 }), 'the shark fin rises late');
  assert.ok(co2Wave(0.44, undefined) > 0.9, 'without a breath to go on, a healthy lung');
});

test('the scale opens before a high pressure or a high CO2 leaves the screen', () => {
  for (let s = 60; s <= 235; s += 5) assert.ok(s < abpScale(s), `systolic ${s} fits`); for (let c = 5; c <= 115; c += 5) assert.ok(c < co2Scale(c), `EtCO2 ${c} fits`);
});

test('rows: a trace never shares its place with a line of text, and a row with no sensor gives its height away', () => {
  for (const [H, d] of [[262, 1], [524, 2], [190, 2], [140, 1], [120, 1]]) for (let mask = 0; mask < 16; mask++) {
    const on = [0, 1, 2, 3].map(i => !!(mask & (1 << i))), B = rowBands(H, d, on); let y = 0;
    B.rows.forEach((r, i) => { assert.equal(r.y, y, 'the rows follow one another'); y = r.end + B.line; assert.ok(r.top >= r.y + B.lab); if (on[i] || !mask) assert.ok(r.h > 5 * d, `H ${H} d ${d} row ${i}: ${r.h} px for the trace`); else if (mask !== 15) assert.equal(r.h, 0, 'nothing attached: its line of text only'); });
    assert.ok(Math.abs(y - H) <= 1, `the rows fill the height (${y} of ${H})`);
  }
  const four = rowBands(262, 1, [1, 1, 1, 1].map(Boolean)).rows[0].h, three = rowBands(262, 1, [true, true, false, true]).rows[0].h; assert.ok(three > four * 1.25);
});

test('the canvas is measured when its box changes, not on every frame (a layout on a phone costs more than the drawing)', () => {
  const seen = [];
  globalThis.ResizeObserver = class { constructor(fn) { this.fn = fn; } observe(el) { seen.push(el); } };   // iOS Safari has had one since 13.4
  try {
    const { m, S, frames } = play();
    frames(1); const first = S.box.n; assert.ok(first > 0, 'the first frame measures');
    S.box.n = 0; frames(60); assert.equal(S.box.n, 0, 'a second of frames with the same box asks the page for nothing');
    assert.equal(seen[0], S.cv, 'the canvas is watched instead');
    m._ro.fn(); frames(1); assert.ok(S.box.n > 0, 'the box changed: measured again');
    S.box.n = 0; globalThis.window = { devicePixelRatio: 3 }; frames(1); assert.ok(S.box.n > 0, 'moved to a sharper screen: measured again');
    globalThis.window = { devicePixelRatio: 1 };
  } finally { delete globalThis.ResizeObserver; }
});

test('without a ResizeObserver the canvas is measured every frame, as it always was', () => {
  const { S, frames } = play();
  frames(1); S.box.n = 0; frames(10); assert.ok(S.box.n >= 10, 'an old browser keeps the safe behaviour');
});

/** A canvas that remembers its drawing calls, and counts how often the page was asked for its size on screen. */
function screen(w = 420, h = 262) {
  const calls = [], ctx = new Proxy({ measureText: (s) => ({ width: String(s).length * 6 }) }, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push([k, ...a]); }), set: (o, k, v) => { o[k] = v; calls.push(['set', k, v]); return true; } });
  const box = { n: 0 }, cv = { width: 0, height: 0, getContext: () => ctx, animate() { calls.push(['flash']); } };
  Object.defineProperty(cv, 'clientWidth', { get() { box.n++; return typeof w === 'function' ? w() : w; } });
  Object.defineProperty(cv, 'clientHeight', { get() { return h; } });
  return { calls, box, cv };
}
const ALL = { ecgLeads: true, spo2Probe: true, nibp: true, capnography: true };
const play = (items = ALL, prep = null, touch = false) => {
  const p = mk(); if (items) p.dispatch({ type: 'monitor.attach', items }); prep?.(p); p.run(5);
  globalThis.window = { devicePixelRatio: 1 }; globalThis.matchMedia = () => ({ matches: touch });
  const S = screen(), m = new Monitor(S.cv); return { p, m, S, frames: (n) => { S.calls.length = 0; for (let i = 0; i < n; i++) m.update(1 / 60, p, ecg12(p)); return S.calls.slice(); } };   // the render loop hands it the same reading as the printed sheet
};

test('the small trace of a phone runs on after the full monitor was opened over it and folded again', () => {
  for (const watched of [true, false]) {
    if (watched) globalThis.ResizeObserver = class { constructor(fn) { this.fn = fn; } observe() {} };
    try {
      let shown = true; const { m, frames } = play(), small = screen(() => (shown ? 177 : 0), 38), lines = () => { const n = small.calls.filter(c => c[0] === 'lineTo').length; small.calls.length = 0; return n; };
      m.strip = { cv: small.cv }; m.watch(small.cv); frames(30); assert.ok(lines() > 60, 'it runs while it is shown');
      for (let k = 1; k <= 3; k++) {
        shown = false; m._ro?.fn(); frames(30); assert.equal(lines(), 0, 'behind the full monitor it is not drawn');
        shown = true; m._ro?.fn(); frames(30); assert.ok(lines() > 60, `folded for the ${k}. time: same size as before, and the trace still runs (${watched ? 'watched' : 'measured every frame'})`);
      }
    } finally { delete globalThis.ResizeObserver; }
  }
});

test('nothing is painted over a trace, and the text and the numbers are drawn again only when they change', () => {
  const { p, frames } = play(); frames(30);
  const quiet = frames(120).filter(c => c[0] !== 'set'); assert.equal(quiet.filter(c => c[0] === 'fillText').length, 0, 'the same names and numbers were written again');
  // what is wiped in a frame is the narrow strip ahead of each sweep, never the wide box that used to hide a third of every trace
  const B = rowBands(262, 1, [true, true, false, true]).rows; for (const [, x, y, w, h] of quiet.filter(c => c[0] === 'fillRect')) if (h > 20) assert.ok(w < 30 && B.some(r => y >= r.top && y + h <= r.end + 1), `a box of ${w}×${h} px at ${x}, ${y}`);
  p.monitor.hr = 131; assert.ok(frames(3).some(c => c[0] === 'fillText' && c[1] === '131'), 'a new value is written at once');
});

test('the faint line between two rows is wiped before it is drawn again, or it would whiten with every pass', () => {
  const { p, frames } = play(), calls = frames(10); p.monitor.hr = 140; calls.push(...frames(5));
  calls.forEach((c, i) => { if (c[0] !== 'set' || c[1] !== 'fillStyle' || c[2] !== 'rgba(255,255,255,0.07)') return; const line = calls[i + 1]; const before = calls.slice(0, i).reverse().find(k => k[0] === 'fillRect' && k[1] <= line[1] && k[2] <= line[2] && k[1] + k[3] >= line[1] + line[3] && k[2] + k[4] >= line[2] + line[4]); assert.ok(before, 'the line is drawn on a clean ground'); });
});

test('a touch screen draws no glow, a mouse screen does', () => {
  const glow = (touch) => play(ALL, null, touch).frames(30).some(c => c[0] === 'set' && c[1] === 'shadowBlur' && c[2] > 0); assert.equal(glow(true), false); assert.equal(glow(false), true);
});

test('the pulse is the patient\'s, not the electrodes\': the oximeter alone draws its wave', () => {
  const { m, frames } = play({ spo2Probe: true }); const ys = []; for (let i = 0; i < 240; i++) { frames(1); ys.push(m.trace.y[1]); }
  assert.ok(Math.max(...ys) - Math.min(...ys) > 25, `the pleth moves by ${(Math.max(...ys) - Math.min(...ys)).toFixed(0)} px`);
});

test('a shock flashes the screen once and leaves nothing on the traces', () => {
  const { p, frames } = play(ALL, (q) => { q.dispatch({ type: 'instructor.inject', what: 'vf' }); q.dispatch({ type: 'defib.pads' }); q.dispatch({ type: 'defib.charge', energy: 200 }); q.run(15); });
  frames(5); assert.ok(p.dispatch({ type: 'defib.shock' }).ok); const c = frames(60); assert.equal(c.filter(x => x[0] === 'flash').length, 1);
  assert.equal(c.filter(x => x[0] === 'set' && x[1] === 'fillStyle' && /rgba\(255, ?255, ?255, ?0?\.[1-9]/.test(x[2])).length, 0, 'no white veil painted over the traces');
});

test('every rhythm has a name in both languages, and none is shown as a code', () => {
  for (const l of ['en', 'fr']) { setLang(l); for (const k of Object.keys(RHYTHMS)) { const n = rhythmName(k); assert.ok(n && !/_/.test(n), `${l} ${k}: ${n}`); assert.notEqual(t('rh_' + k), 'rh_' + k, `${l} ${k} has its own name`); } }
  setLang('fr'); assert.equal(rhythmName('AV_BLOCK3'), 'BAV complet'); setLang('en'); assert.equal(rhythmName('VT_PULSELESS'), 'Pulseless VT'); assert.equal(rhythmName('SOMETHING_NEW'), 'SOMETHING NEW');
});

test('a return of circulation is announced after an arrest, whatever the rhythm, and never for a converted arrhythmia', () => {
  assert.equal(rhythmNews('VF', 'SINUS_TACH'), 'rosc'); assert.equal(rhythmNews('PEA', 'SINUS_TACH'), 'rosc'); assert.equal(rhythmNews('TORSADES', 'NSR'), 'rosc');
  for (const from of ['SVT', 'AF', 'FLUTTER', 'AV_BLOCK3', 'VT_PULSE', 'SINUS_BRADY']) assert.equal(rhythmNews(from, 'NSR'), null, `${from} back to sinus rhythm is a conversion`);
  for (const to of ['VF', 'VT_PULSELESS', 'TORSADES', 'PEA', 'ASYSTOLE']) assert.equal(rhythmNews('NSR', to), 'arrest');
  const p = mk(); p.arrest.arrest('VF', p.t); p.arrest.rosc(p.t); const e = p.arrest.events.at(-1); assert.equal(rhythmNews(e.from, e.to), 'rosc', 'what the engine really does at a return of circulation');
  const main = fs.readFileSync(new URL('../src/web/main.js', import.meta.url), 'utf8'); assert.match(main, /rhythmNews\(x\.from, x\.to\)/);
  for (const l of ['en', 'fr']) { setLang(l); assert.notEqual(t('ev_termination_futility'), 'ev_termination_futility'); } setLang('en');
});

test('when the pulse comes back the monitor beeps once a beat, not once for every beat the arrest has lasted', () => {
  const { p, m, frames } = play(); let beeps = 0; m.onBeat = () => { beeps++; };
  frames(300); assert.ok(beeps >= 5 && beeps <= 8, `${beeps} beeps in five seconds of sinus rhythm`);
  p.arrest.arrest('VF', p.t); p.run(1); beeps = 0; for (let i = 0; i < 120; i++) frames(60); assert.equal(beeps, 0, 'two minutes of fibrillation: no pulse, no beep');
  p.arrest.setRhythm('NSR', p.t); p.run(2); frames(300); const rate = p.monitor.hr;
  assert.ok(beeps >= 3 && beeps <= Math.ceil(5 * rate / 60) + 1, `${beeps} beeps in the first five seconds, at ${rate}/min`);
  assert.ok(m.pulses.length <= 8, `${m.pulses.length} pulses on their way to the finger`);
});

test('the trace follows the reading it is given: the ST shift and the QT of the 12-lead sheet reach the generator', () => {
  const { p, m, frames } = play(ALL, (q) => { q.stElevation = true; q.stTerritory = 'inferior'; }); let seen = null; const step = m.ecg.step.bind(m.ecg); m.ecg.step = (dt, c) => { seen = c; return step(dt, c); };
  frames(3); const e = ecg12(p); assert.ok(e.st.II >= 1, 'an inferior infarct'); assert.deepEqual(seen.st, e.st); assert.equal(seen.qtc, e.qtc); assert.equal(seen.rate, e.rate);
});
