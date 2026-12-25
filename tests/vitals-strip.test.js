// The line of vital signs on a phone (src/web/vitals-strip.js): the full monitor's numbers with the full monitor's limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripVitals, vitalAlarms, monitorConnected, seenRhythm } from '../src/web/vitals-strip.js';
import { mk, scen } from './helpers/bots.js';

const N = { hr: 72, spo2: 97, sbp: 120, dbp: 70, map: 87, etco2: 38 };
const by = (p) => Object.fromEntries(stripVitals(p).map(x => [x.k, x]));

test('before the monitor is connected there is nothing to show, only the button that connects it', () => {
  const p = mk(); assert.equal(monitorConnected(p.flags), false);
  p.dispatch({ type: 'monitor.attach', items: { spo2Probe: true } }); assert.equal(monitorConnected(p.flags), true, 'one probe is enough');
});

test('the strip repeats the monitor: same numbers, the mean pressure in brackets, "not measured" kept apart from zero', () => {
  const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true } }); p.run(20);
  const s = by(p), m = p.monitor;
  assert.equal(s.hr.v, String(m.hr)); assert.equal(s.spo2.v, String(m.spo2));
  assert.equal(s.nibp.v, null, 'no cuff yet: not measured'); assert.equal(s.nibp.sub, null); assert.equal(s.co2.v, null); assert.equal(s.nibp.alarm, false, 'and not measured is not an alarm');
  p.dispatch({ type: 'monitor.attach', items: { nibp: true, capnography: true } }); p.dispatch({ type: 'nibp.cycle' }); p.run(120);
  assert.ok(p.monitor.sbp > 0, 'the cuff has measured');
  const q = by(p); assert.equal(q.nibp.v, `${p.monitor.sbp}/${p.monitor.dbp}`); assert.equal(q.nibp.sub, `(${p.monitor.map})`); assert.equal(q.co2.v, String(p.monitor.etco2));
  assert.deepEqual(stripVitals(p).map(x => x.k), ['hr', 'spo2', 'nibp', 'co2'], 'in the order of the monitor');
});

test('an arterial line takes the place of the cuff', () => {
  const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, nibp: true } }); p.dispatch({ type: 'nibp.cycle' }); p.run(120); assert.ok(by(p).nibp);
  p.flags.aline = true; p.run(2); const s = by(p); assert.ok(s.abp && !s.nibp); assert.equal(s.abp.label, 'mon_abp'); assert.ok(p.monitor.sbp > 0); assert.equal(s.abp.v, `${p.monitor.sbp}/${p.monitor.dbp}`);
});

test('alarm limits: outside them each number alarms, on them it does not, and an unmeasured one never does', () => {
  assert.deepEqual(vitalAlarms(N), { hr: false, spo2: false, map: false, etco2: false });
  for (const [k, lo, hi] of [['hr', 50, 120], ['spo2', 90, null], ['map', 65, null], ['etco2', 25, 50]]) {
    assert.equal(vitalAlarms({ ...N, [k]: lo })[k], false, `${k} at ${lo}`); assert.equal(vitalAlarms({ ...N, [k]: lo - 1 })[k], true, `${k} under ${lo}`);
    if (hi) { assert.equal(vitalAlarms({ ...N, [k]: hi })[k], false, `${k} at ${hi}`); assert.equal(vitalAlarms({ ...N, [k]: hi + 1 })[k], true, `${k} over ${hi}`); }
    assert.equal(vitalAlarms({ ...N, [k]: null })[k], false, `${k} not measured`);
  }
  assert.equal(vitalAlarms({ ...N, etco2: 14 }, true).etco2, false, 'a low CO2 during CPR is the expected state, not an alarm of its own');
});

test('the full monitor takes its alarms from the same place, so the two cannot disagree', () => {
  const src = fs.readFileSync(new URL('../src/web/monitor.js', import.meta.url), 'utf8');
  assert.match(src, /import \{ vitalAlarms \} from '\.\/vitals-strip\.js'/); assert.match(src, /vitalAlarms\(m, p\.arrest\.arrested\)/);
  assert.doesNotMatch(src, /m\.(hr|spo2|map|etco2) [<>] \d/, 'no second copy of the limits');
});

test('in a cardiac arrest the strip still reads the monitor: no saturation, no pressure from a cuff that finds none', () => {
  const p = scen('witnessed_vf', 1); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true, capnography: true } }); p.run(60);
  assert.ok(p.arrest.arrested); const s = by(p);
  for (const [k, v] of [['hr', p.monitor.hr], ['spo2', p.monitor.spo2], ['co2', p.monitor.etco2]]) assert.equal(s[k].v, v == null ? null : String(v), k);
});

test('the rhythm is named only when something shows it: electrodes or the pads, not a probe on a finger', () => {
  const p = scen('stemi_vf', 1); while (!p.arrest.arrested && p.t < 1500) p.run(10); assert.equal(p.arrest.key, 'VF');
  assert.equal(seenRhythm(p), null, 'an arrest is seen at the bedside, its rhythm is not'); p.dispatch({ type: 'monitor.attach', items: { spo2Probe: true, capnography: true } }); assert.equal(seenRhythm(p), null);
  p.dispatch({ type: 'defib.pads' }); assert.equal(seenRhythm(p), 'VF', 'the defibrillator reads through its pads');
  const q = scen('witnessed_vf', 1); q.dispatch({ type: 'monitor.attach', items: { ecgLeads: true } }); assert.equal(seenRhythm(q), q.arrest.key);
  const src = fs.readFileSync(new URL('../src/web/ui.js', import.meta.url), 'utf8'); assert.match(src, /seenRhythm\(p\)/); assert.doesNotMatch(src, /alarm_arrest'\)\} · \$\{p\.arrest\.key/, 'the banner asks the same question');
});
