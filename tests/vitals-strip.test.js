// The line of vital signs on a phone (src/web/vitals-strip.js): the full monitor's numbers with the full monitor's limits.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripVitals, vitalAlarms, alarmState, monitorConnected, seenRhythm } from '../src/web/vitals-strip.js';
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
  assert.equal(s.nibp.v, null, 'no cuff yet: not measured'); assert.equal(s.nibp.sub, null); assert.equal(s.co2.v, null); assert.equal(s.nibp.alarm, null, 'and not measured is not an alarm');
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
  assert.deepEqual(vitalAlarms(N), { hr: null, spo2: null, map: null, etco2: null });
  for (const [k, lo, hi] of [['hr', 50, 120], ['spo2', 90, null], ['map', 65, null], ['etco2', 25, 50]]) {
    assert.equal(vitalAlarms({ ...N, [k]: lo })[k], null, `${k} at ${lo}`); assert.ok(vitalAlarms({ ...N, [k]: lo - 1 })[k], `${k} under ${lo}`);
    if (hi) { assert.equal(vitalAlarms({ ...N, [k]: hi })[k], null, `${k} at ${hi}`); assert.ok(vitalAlarms({ ...N, [k]: hi + 1 })[k], `${k} over ${hi}`); }
    assert.equal(vitalAlarms({ ...N, [k]: null })[k], null, `${k} not measured`);
  }
  assert.equal(vitalAlarms({ ...N, etco2: 14 }, true).etco2, null, 'a low CO2 during CPR is the expected state, not an alarm of its own');
  assert.equal(vitalAlarms({ ...N, etco2: 70 }, true).etco2, 'medium', 'a high one during CPR still is');
});

test('how far outside decides how loudly: a reading just past its limit is medium, a dangerous one is high', () => {
  for (const [k, v, want] of [
    ['hr', 121, 'medium'], ['hr', 151, 'high'], ['hr', 49, 'medium'], ['hr', 39, 'high'],
    ['spo2', 89, 'medium'], ['spo2', 84, 'high'],
    ['map', 64, 'medium'], ['map', 49, 'high'],
    ['etco2', 51, 'medium'], ['etco2', 20, 'medium'], ['etco2', 9, 'high'],
  ]) assert.equal(vitalAlarms({ ...N, [k]: v })[k], want, `${k} ${v}`);
  // the high band is always inside the medium one: nothing can be high priority without being out of range at all
  for (const [k, lo, hi] of [['hr', 40, 150], ['spo2', 85, null], ['map', 50, null], ['etco2', 10, null]]) {
    assert.equal(vitalAlarms({ ...N, [k]: lo - 1 })[k], 'high', `${k} under ${lo}`);
    if (hi) assert.equal(vitalAlarms({ ...N, [k]: hi + 1 })[k], 'high', `${k} over ${hi}`);
  }
});

test('what the monitor is alarming about: the worst of it decides, and it only alarms on what it can measure', () => {
  const p = mk(); assert.equal(alarmState(p).priority, null, 'nothing attached, nothing to say');
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, capnography: true } }); p.run(10);
  assert.equal(alarmState(p).priority, null, 'a well patient is quiet');
  p.monitor.hr = 130; assert.equal(alarmState(p).priority, 'medium');
  p.monitor.spo2 = 70; assert.equal(alarmState(p).priority, 'high', 'the worst of them decides');
  assert.deepEqual(alarmState(p).items.map(x => x.k).sort(), ['hr', 'spo2'], 'and both are named');
  // a tube that came apart: the capnograph sees no breath at all
  const q = mk(); q.dispatch({ type: 'monitor.attach', items: { capnography: true } }); q.run(10);
  assert.equal(alarmState(q).priority, null); q.monitor.rr = 0; assert.equal(alarmState(q).priority, 'high', 'no breath: a disconnection until proved otherwise');
});

test('an arrest alarms once something reads the rhythm: a monitor cannot alarm about what it cannot see', () => {
  const p = scen('stemi_vf', 1); while (!p.arrest.arrested && p.t < 1500) p.run(10);   // this one starts unmonitored, the witnessed arrest is already on a scope
  assert.equal(p.arrest.key, 'VF'); assert.ok(!p.flags.ecgLeads && !p.flags.padsOn);
  assert.ok(!alarmState(p).items.some(x => x.k === 'arrest'), 'nothing attached: the room sees the arrest, the monitor does not');
  p.dispatch({ type: 'defib.pads' }); p.run(1);
  assert.equal(alarmState(p).priority, 'high'); assert.ok(alarmState(p).items.some(x => x.k === 'arrest'), 'the pads read the rhythm');
});

test('the full monitor takes its alarms from the same place, so the two cannot disagree', () => {
  const src = fs.readFileSync(new URL('../src/web/monitor.js', import.meta.url), 'utf8');
  assert.match(src, /import \{ vitalAlarms, FLASH_HZ, ALARM_COLOR \} from '\.\/vitals-strip\.js'/); assert.match(src, /vitalAlarms\(m, p\.arrest\.arrested\)/);
  assert.doesNotMatch(src, /m\.(hr|spo2|map|etco2) [<>] \d/, 'no second copy of the limits');
  // the screen edge used to carry its own saturation limit, two points away from the monitor's
  const ui = fs.readFileSync(new URL('../src/web/ui.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /monitor\.spo2 [<>] \d/, 'the screen edge asks the same place as the numbers');
  assert.match(ui, /vitalAlarms\(p\.monitor\)\.spo2/);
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
