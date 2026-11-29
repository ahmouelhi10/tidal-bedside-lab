// A case under way survives a reload: what is saved rebuilds, by replay, the same patient (same state hash) at the same time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Patient, replay } from '../src/engine/patient.js';
import { SCENARIOS } from '../src/engine/scenarios.js';
import { packCase, readCase, saveCase, loadCase, clearCase, CASE_KEY } from '../src/web/resume.js';

const memStore = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };

/** A scored case played part-way the way the browser plays it: frame-sized ticks, actions at the current time (one refused). */
function playPart(id, seed) {
  const sc = SCENARIOS[id], p = new Patient(sc.spec, { seed, scenario: sc });
  const at = (s, ev) => { p.tick(Math.round(s / p.dt) - p.n); p.dispatch(ev); };
  at(4.3, { type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true } });
  at(9.7, { type: 'defib.shock' });                                       // refused (no pads): still in the log, refused again on replay
  at(15.2, { type: 'iv.access' });
  at(33.1, { type: 'cpr.start', mode: 'auto' });
  at(61.4, { type: 'defib.pads' });
  for (let i = 0; i < 37; i++) p.tick(7);                                 // uneven frame steps, as a browser draws
  return { sc, p };
}

test('resume: the saved case rebuilds the same patient at the same time', () => {
  for (const [id, seed] of [['witnessed_vf', 11], ['svt', 4], ['tension_ptx', 9]]) {
    const { p } = playPart(id, seed);
    const st = memStore();
    assert.ok(saveCase(st, packCase({ session: { id: 'a'.repeat(32), seed, spec: SCENARIOS[id].spec }, scenarioId: id, learner: 'L1', patient: p, meta: { tone: 3, mode: 'resus' } })));
    const c = loadCase(st);
    assert.ok(c, 'saved case read back');
    assert.equal(c.learner, 'L1'); assert.equal(c.meta.mode, 'resus'); assert.equal(c.id, 'a'.repeat(32));
    const q = replay({ spec: c.spec, seed: c.seed, scenario: c.scenarioId, log: c.log, until: c.t }, SCENARIOS);
    assert.equal(q.n, p.n, `${id}: same step`);
    assert.equal(q.stateHash(), p.stateHash(), `${id}: same state`);
    assert.equal(q.log.filter(e => e.refused).length, 1, `${id}: the refused shock is refused again`);
    clearCase(st); assert.equal(loadCase(st), null);
  }
});

test('resume: a damaged or foreign saved value is ignored', () => {
  const { p } = playPart('svt', 2);
  const good = JSON.parse(JSON.stringify(packCase({ session: { id: null, seed: 2, spec: SCENARIOS.svt.spec }, scenarioId: 'svt', patient: p })));
  assert.ok(readCase(good));
  assert.equal(readCase('not json'), null);
  assert.equal(readCase(null), null);
  assert.equal(readCase({ ...good, v: 2 }), null);
  assert.equal(readCase({ ...good, seed: 0 }), null);
  assert.equal(readCase({ ...good, id: '../../etc' }), null);
  assert.equal(readCase({ ...good, t: -1 }), null);
  assert.equal(readCase({ ...good, t: 1e9 }), null);
  assert.equal(readCase({ ...good, log: [{ type: 'iv.access', t: 9 }, { type: 'iv.access', t: 3 }] }), null);   // out of order
  assert.equal(readCase({ ...good, log: [{ type: 'iv.access', t: good.t + 5 }] }), null);                       // after the saved time
  const st = memStore(); st.setItem(CASE_KEY, '{"v":1'); assert.equal(loadCase(st), null);
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('denied'); } };
  assert.equal(loadCase(broken), null); assert.equal(saveCase(broken, good), false); clearCase(broken);   // storage that throws never breaks the case
});
