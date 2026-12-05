// Patient behavioural state (src/engine/arousal.js): calm, agitated or naturally asleep. Bands are clinical targets
// (RASS REF sessler2002_rass; sleep physiology REF somers1993, douglas1982; agitation sizes REF design, docs/VALIDATION.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Patient, replay, EVENT_TYPES, INJECTS } from '../src/engine/patient.js';
import { scores } from '../src/engine/clinical.js';
import { validateBodySpec } from '../src/server/server.js';

const SPEC = { sex: 'M', age: 45, heightCm: 175, weightKg: 80 };
const run = (arousal, s = 300, seed = 3) => { const p = new Patient({ ...SPEC, arousal }, { seed }); p.tick(s * 10); return p; };
const v = (p) => ({ hr: p.circ.hr, map: p.circ.mapArt, paco2: p.resp.paco2, rr: p.resp.rr, rass: scores(p).rass });

test('calm is the default and changes nothing', () => {
  const a = run('calm'), b = new Patient(SPEC, { seed: 3 }); b.tick(3000);
  assert.equal(a.stateHash(), b.stateHash());
  assert.equal(scores(a).rass, 0);
});

test('agitated: tachycardia, higher pressure, hyperventilation, RASS +2/+3', () => {
  const c = v(run('calm')), a = v(run('agitated'));
  assert.ok(a.hr - c.hr >= 15 && a.hr - c.hr <= 40, `HR rise ${a.hr - c.hr}`);
  assert.ok(a.map - c.map >= 5 && a.map - c.map <= 20, `MAP rise ${a.map - c.map}`);
  assert.ok(c.paco2 - a.paco2 >= 2 && c.paco2 - a.paco2 <= 7, `PaCO2 fall ${c.paco2 - a.paco2}`);
  assert.ok(a.rr > c.rr);
  assert.ok(a.rass >= 2 && a.rass <= 3);
});

test('natural sleep: slower heart, lower pressure, PaCO2 a few mmHg higher, RASS not scored until woken', () => {
  const c = v(run('calm')), s = v(run('asleep'));
  assert.ok(c.hr - s.hr >= 3 && c.hr - s.hr <= 12, `HR fall ${c.hr - s.hr}`);
  const mapFall = (c.map - s.map) / c.map;
  assert.ok(mapFall >= 0.05 && mapFall <= 0.15, `MAP fall ${(100 * mapFall).toFixed(1)} %`);
  assert.ok(s.paco2 - c.paco2 >= 3 && s.paco2 - c.paco2 <= 7, `PaCO2 rise ${s.paco2 - c.paco2}`);
  assert.equal(s.rass, null);
  assert.equal(scores(run('asleep')).gcs, 15, 'woken for the GCS, a sleeper is fully conscious');
});

test('waking: by voice, or by being needled or moved', () => {
  const p = run('asleep', 60); p.dispatch({ type: 'patient.talk', how: 'wake' }); p.tick(3000);
  assert.equal(p.arousal.state, 'calm'); assert.equal(scores(p).rass, 0);
  const q = run('asleep', 60); q.dispatch({ type: 'iv.access' }); assert.equal(q.arousal.state, 'calm');
  const r = run('asleep', 60); r.dispatch({ type: 'nibp.cycle' }); assert.equal(r.arousal.state, 'asleep', 'a cuff cycle does not wake by itself');
});

test('calming: reassurance helps only partly; midazolam 5 mg or droperidol 10 mg settle to RASS <= +1', () => {
  const p = run('agitated', 120); p.dispatch({ type: 'patient.talk', how: 'reassure' }); p.tick(3000);
  const r1 = scores(p).rass; assert.ok(r1 >= 1 && r1 <= 2, `after reassurance RASS ${r1}`);
  p.dispatch({ type: 'patient.talk', how: 'reassure' }); p.tick(3000); assert.equal(scores(p).rass, r1, 'talking again does not calm further');
  const m = run('agitated', 120); const hr0 = m.circ.hr; m.dispatch({ type: 'drug.bolus', drug: 'midazolam', amount: 5 }); m.tick(3000);
  assert.ok(scores(m).rass <= 1, `midazolam RASS ${scores(m).rass}`); assert.ok(m.circ.hr < hr0 - 8);
  const d = run('agitated', 120); d.dispatch({ type: 'drug.bolus', drug: 'droperidol', amount: 10 }); d.tick(12000);
  assert.ok(scores(d).rass <= 1, `droperidol RASS ${scores(d).rass}`);
});

test('general anaesthesia and cardiac arrest override the state', () => {
  const p = run('agitated', 60); p.dispatch({ type: 'drug.bolus', drug: 'propofol', amount: 200 }); p.tick(900);
  assert.equal(p.arousal.eff, 0); assert.ok(scores(p).rass <= -4);
  const q = run('agitated', 60); q.dispatch({ type: 'instructor.inject', what: 'vf' }); q.tick(50);
  assert.equal(q.arousal.eff, 0); assert.equal(scores(q).rass, -5);
});

test('instructor changes, validation and replay', () => {
  assert.ok(EVENT_TYPES.includes('patient.talk'));
  for (const w of ['agitation', 'calm', 'sleep']) assert.ok(INJECTS.includes(w));
  const p = new Patient(SPEC, { seed: 9 }); p.tick(300);
  p.dispatch({ type: 'instructor.inject', what: 'agitation' }); p.tick(1200); assert.ok(scores(p).rass >= 2);
  p.dispatch({ type: 'patient.talk', how: 'reassure' }); p.tick(600);
  p.dispatch({ type: 'instructor.inject', what: 'sleep' }); p.tick(1800); assert.equal(p.arousal.state, 'asleep');
  p.dispatch({ type: 'instructor.inject', what: 'calm' }); p.tick(600);
  assert.equal(p.dispatch({ type: 'patient.talk', how: 'shout' }).ok, false);
  const q = replay({ spec: p.spec, seed: 9, scenario: null, log: p.log.map(e => ({ ...e })), until: p.t }, {});
  assert.equal(q.stateHash(), p.stateHash());
  const a = new Patient({ ...SPEC, arousal: 'agitated' }, { seed: 9 }), b = new Patient({ ...SPEC, arousal: 'asleep' }, { seed: 9 });
  assert.notEqual(a.stateHash(), b.stateHash());
});

test('the server accepts the three states in the body spec and nothing else', () => {
  for (const s of ['calm', 'agitated', 'asleep']) assert.deepEqual(validateBodySpec({ ...SPEC, arousal: s }), { ok: true, spec: { ...SPEC, arousal: s } });
  assert.equal(validateBodySpec({ ...SPEC, arousal: 'angry' }).ok, false);
  assert.equal(validateBodySpec({ ...SPEC, arousal: { toString: () => 'calm' } }).ok, false);
});

test('the 3D patient shows it: closed eyes and silence asleep, a tense face, restless movement and protest when agitated', async () => {
  const { faceTargets } = await import('../src/web/face.js');
  const { wakeDrive } = await import('../src/web/wake-anim.js');
  const { patientLine } = await import('../src/web/voice.js');
  const c = run('calm'), a = run('agitated'), s = run('asleep');
  assert.ok(faceTargets(s).lid > 0.9 && faceTargets(c).lid < 0.2, 'eyes closed asleep, open when calm');
  assert.equal(faceTargets(s).blinks, false);
  assert.ok(faceTargets(a).pain > faceTargets(c).pain + 0.3, 'agitated face tense');
  assert.ok(wakeDrive(a).activity > 2 * wakeDrive(c).activity && wakeDrive(s).activity < 0.05);
  assert.equal(patientLine(s, null, 0, scores(s)), null);
  assert.equal(patientLine(a, null, 0, scores(a))?.key, 'agitated');
});
