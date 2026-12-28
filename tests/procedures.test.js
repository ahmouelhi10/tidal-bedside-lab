import test from 'node:test';
import assert from 'node:assert/strict';
import { PROCEDURES, Guide, SKILL_CASE as CASE } from '../src/web/procedures.js';
import { mk, scen } from './helpers/bots.js';

test('every guided skill has unique step ids and a label and teaching text in both languages', () => {
  for (const pr of PROCEDURES) {
    assert.ok(pr.en && pr.fr, pr.id);
    assert.equal(new Set(pr.steps.map(s => s.id)).size, pr.steps.length, `${pr.id}: duplicate step id`);
    for (const s of pr.steps) {
      assert.ok(s.en && s.fr, `${pr.id}.${s.id} label`);
      if (s.why) assert.ok(s.why.en && s.why.fr, `${pr.id}.${s.id} why`);
      if (s.wait) assert.ok(pr.steps.some(x => x.id === s.wait.after), `${pr.id}.${s.id} waits for a step that exists`);
    }
  }
});

test('every 3D step gesture is one the renderer can draw, at a site it knows', () => {
  const kinds = new Set(['touch', 'swab', 'scalpel', 'mask', 'pads', 'probe', 'steth', 'needle', 'syringe', 'tourniquet', 'scope']);   // gestures.js startStep
  const sites = new Set(['face', 'chest', 'neck', 'arm', 'groin', 'abdomen', 'chestSite']);                                              // scene.siteOf
  for (const pr of PROCEDURES) for (const s of pr.steps) if (s.g) {
    assert.ok(kinds.has(s.g), `${pr.id}.${s.id}: gesture ${s.g}`);
    assert.ok(sites.has(s.at), `${pr.id}.${s.id}: site ${s.at}`);
  }
});

test('every guided skill can be played to the end: no event is refused and every wait clears', () => {
  for (const pr of PROCEDURES) {
    assert.ok(pr.id in CASE, `${pr.id} has a case`);
    const p = CASE[pr.id] ? scen(CASE[pr.id], 1) : mk({}, { seed: 1 }), g = new Guide(pr, p);
    for (const s of pr.steps) {
      p.run(5);
      const ctx = () => ({ p, b: p.body, prm: g.prm });
      while ((g.remaining(p) > 0 || s.ready?.(ctx())) && p.t < 1800) p.run(10);   // what a learner does with the clock: wait for it
      assert.equal(g.remaining(p), 0, `${pr.id}.${s.id}: still waiting`);
      assert.equal(s.ready?.(ctx()) ?? null, null, `${pr.id}.${s.id}: never ready`);
      for (const ev of s.run ? s.run(ctx()) : []) { const r = p.dispatch(ev); assert.notEqual(r?.ok, false, `${pr.id}.${s.id}: ${ev.type} refused (${r?.error})`); }
      if (s.msg) assert.ok(s.msg(ctx()).en, `${pr.id}.${s.id} message`);
      p.dispatch({ type: 'note', text: `guide ${pr.id}: ${s.id}` });
      g.done[s.id] = p.t; g.i++;
    }
    assert.ok(g.finished, pr.id);
  }
});

// A tracheal tube is confirmed by a trace that holds, never by one wave (PUMA 2022, REF puma2022): these three hold the
// guided confirmation to that rule, for the tube through the mouth and for the one through the neck.
const confirmStep = (proc, id = 'confirm') => PROCEDURES.find(x => x.id === proc).steps.find(s => s.id === id);
/** an adult paralysed, intubated and ventilated, as the guided steps before the confirmation leave them */
function intubated({ oeso = false, arrest = false } = {}) {
  const p = mk({ sex: 'M', age: 45, heightCm: 176, weightKg: 82 }, { seed: 3 });
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true } });
  p.dispatch({ type: 'iv.access' });
  p.dispatch({ type: 'drug.bolus', drug: 'propofol', amount: 180 }); p.dispatch({ type: 'drug.bolus', drug: 'rocuronium', amount: 100 });
  p.run(70);
  if (oeso) p.dispatch({ type: 'instructor.inject', what: 'oesophageal' });
  else { for (let i = 0; i < 6 && !p.airway.intubated; i++) { p.dispatch({ type: 'airway.intubate' }); p.run(40); } assert.ok(p.airway.intubated); }
  // the capnograph goes on with the first breath, as the guided step before the confirmation does it: the count starts here
  p.dispatch({ type: 'vent.set', settings: { mode: 'ctrl', rate: 12, vt: 500, fio2: 1, peep: 5, seal: 0.97 } });
  p.dispatch({ type: 'monitor.attach', items: { capnography: true } });
  if (arrest) { p.dispatch({ type: 'instructor.inject', what: 'asystole' }); p.run(20); }
  return p;
}

test('the guided confirmation waits for a trace that holds, breath by breath', () => {
  const s = confirmStep('rsi'), p = intubated(), ctx = () => ({ p, b: p.body, prm: {} });
  p.run(10);                                                      // two breaths at 12/min
  const early = s.ready(ctx());
  assert.ok(early, 'one or two waves do not confirm anything yet');
  assert.match(early.en, /on 2 of 7 breaths/, early.en); assert.ok(early.fr && early.fr !== early.en, 'and it says so in French too');
  p.run(20);                                                      // six breaths in all: still not seven
  assert.match(s.ready(ctx())?.en ?? '', /on 6 of 7 breaths/, 'still counting');
  p.run(10);                                                      // past the seventh
  assert.equal(s.ready(ctx()), null, 'seven breaths of CO2: now it is confirmed');
});

test('a flat trace never confirms, whatever the clock does, and the panel says to take the tube out', () => {
  const s = confirmStep('rsi'), p = intubated({ oeso: true }), ctx = () => ({ p, b: p.body, prm: {} });
  // the gas already in the stomach gives a first wave or two: at no point may the panel call that a trace, which is
  // what the amplitude threshold is for (1 kPa above baseline, REF puma2022) - "a trace" there and the tube gets taped in
  let peak = 0;
  for (let i = 0; i < 40; i++) { p.run(1); peak = Math.max(peak, p.capno); assert.match(s.ready(ctx()).en, /No trace/, `${p.capno.toFixed(1)} mmHg off the stomach at ${Math.round(p.t)} s`); }
  assert.ok(peak > 4, `and the stomach really did give off CO2 (peak ${peak.toFixed(1)} mmHg), so this was not an empty check`);
  let held = 0;
  while (!p.arrest.arrested && held < 300) {                      // every second of it, until the hypoxia stops his heart
    const r = s.ready(ctx());
    assert.ok(r, `still not confirmed after ${Math.round(p.t)} s`);
    assert.match(r.en, /take it out|of 7 breaths/, r.en);
    p.run(10); held += 10;
  }
  assert.ok(held >= 120, `and it held all the way (${held} s before the arrest)`);
  const beating = { p: { ...p, arrest: { arrested: false } }, b: p.body, prm: {} };   // what it said while his heart was still going
  const last = s.ready(beating);
  assert.match(last.en, /take it out and ventilate another way/, last.en);
  assert.match(last.fr, /retirez-la/, last.fr);
  // the tube through the neck is held to the same rule, with its own advice
  const neck = confirmStep('fona', 'co2');
  assert.ok(neck, 'the surgical airway confirms with CO2 too');
  assert.match(neck.ready(beating).en, /tissues/, 'there the cannula may be in the tissues');
});

test('cardiac arrest is no excuse for a flat trace: the step holds and asks for compressions', () => {
  const s = confirmStep('rsi'), p = intubated({ arrest: true }), ctx = () => ({ p, b: p.body, prm: {} });
  assert.ok(p.arrest.arrested, 'the patient is in arrest');
  p.run(30);                                                      // no circulation, so nothing carries CO2 to the lung
  const r = s.ready(ctx());
  assert.ok(r, 'a flat trace is never put down to the arrest (PUMA 2022)');
  assert.match(r.en, /start compressions/, r.en);
  assert.ok(r.fr.includes('compressions') && r.fr !== r.en, 'and it says so in French too');
  // with the tube in the trachea and compressions going, the attenuated trace is still a trace: it confirms
  p.dispatch({ type: 'cpr.start' });
  let ready = null, waited = 0;
  while (waited < 90 && (ready = s.ready(ctx())) !== null) { p.run(10); waited += 10; }
  assert.equal(ready, null, `compressions bring the trace back (${Math.round(p.capno)} mmHg after ${waited} s)`);
  assert.ok(p.capno >= 7.5, `and it is a real trace, not a rounding: ${p.capno.toFixed(1)} mmHg`);
});

test('the new skills leave the patient as the procedure should', () => {
  const play = (id) => { const pr = PROCEDURES.find(x => x.id === id), p = mk({}, { seed: 1 }); for (const s of pr.steps) { p.run(5); while (s.ready?.({ p, b: p.body }) && p.t < 1800) p.run(10); for (const ev of s.run ? s.run({ p, b: p.body, prm: {} }) : []) p.dispatch(ev); } p.run(60); return p; };
  assert.equal(play('lma').airway.device, 'sga');
  assert.equal(play('bmv').airway.device, 'opa');
  assert.ok(play('aline').flags.aline, 'arterial line in place');
  assert.ok(play('cvc').flags.cvc, 'central line in place');
  assert.ok(play('ng').flags.ngTube && play('uc').flags.urineCath);
  assert.notEqual(play('spinal').neuraxial.sensory, 'none', 'the spinal block is up');
});

test('skills training: each procedure starts without the equipment it puts on (the learner places it); the removal replays', async () => {
  const { equipmentOf, hasEquipment, PARAMS } = await import('../src/web/procedures.js');
  const { replay } = await import('../src/engine/patient.js');
  const { SCENARIOS } = await import('../src/engine/scenarios.js');
  for (const pr of PROCEDURES) {
    const id = CASE[pr.id], p = id ? scen(id, 3) : mk(), prm = Object.fromEntries((pr.params || []).map(k => [k, PARAMS[k]?.opts?.[0]?.[0]]));
    const off = equipmentOf(pr, { p, b: p.body, prm }).filter(k => hasEquipment(p, k));
    if (off.length) assert.equal(p.dispatch({ type: 'equipment.remove', items: off }).ok, true, pr.id);
    for (const k of equipmentOf(pr, { p, b: p.body, prm })) assert.equal(hasEquipment(p, k), false, `${pr.id}: ${k} already on the patient`);
    p.run(30);
    const q = replay({ spec: p.spec, seed: p.seed, scenario: id || null, log: p.log.map(e => ({ ...e })), until: p.t }, SCENARIOS);
    assert.equal(q.stateHash(), p.stateHash(), pr.id + ' replays');
  }
  const p = mk(); assert.equal(p.dispatch({ type: 'equipment.remove', items: ['heart'] }).ok, false, 'unknown equipment refused');
  assert.equal(p.dispatch({ type: 'equipment.remove', items: 'ivAccess' }).ok, false, 'a list is required');
});

test('the guided scope tells the learner what it finds, and an oesophageal tube is taken out, not repositioned', () => {
  const ins = confirmStep('bronch', 'insert'), pull = confirmStep('bronch', 'pull');
  const p = intubated({ oeso: true }); p.run(30);
  const ctx = { p, b: p.body, prm: {} };
  // the scope goes in: the step is about what it shows, so it must say the absence out loud, in both languages
  assert.equal(p.dispatch({ type: 'bronch.insert' }).ok, true);
  const m = ins.msg(ctx);
  assert.match(m.en, /no cartilage rings, no carina/i, m.en);
  assert.match(m.en, /not in the trachea/i, m.en);
  assert.match(m.fr, /ni anneaux cartilagineux, ni carène/i, m.fr);
  assert.doesNotMatch(m.en, /Carina \d/, 'it must not report a carina that is not there');
  // and the next step, which pulls a tube back to the carina, refuses: this one comes out
  const r = pull.ready(ctx);
  assert.ok(r && r.en && r.fr, 'pulling back is not a live option here');
  assert.match(r.en, /comes out, it is not repositioned/i, r.en);
  assert.deepEqual(pull.run(ctx), [], 'and it moves the tube by nothing');
  // nor is a tube in the oesophagus written in the chart and taped down
  const sec = confirmStep('bronch', 'secure'), sr = sec.ready(ctx);
  assert.ok(sr && sr.en && sr.fr, 'securing it is not a live option either');
  assert.match(sr.en, /nothing to secure/i, sr.en);
  const before = p.tube.depth;
  for (const ev of pull.run(ctx)) p.dispatch(ev);
  assert.equal(p.tube.depth, before);
  // with the tube where it belongs, both steps work exactly as they did
  const q = intubated(); q.run(30);
  q.dispatch({ type: 'airway.tube_adjust', cm: 3 });                       // too deep, which is what this skill is normally for
  const qc = { p: q, b: q.body, prm: {} };
  assert.equal(q.dispatch({ type: 'bronch.insert' }).ok, true);
  assert.equal(pull.ready(qc), null, 'a tracheal tube is repositioned under the scope');
  assert.equal(confirmStep('bronch', 'secure').ready(qc), null, 'and it is the one that gets taped and charted');
  assert.ok(pull.run(qc).some(e => e.type === 'airway.tube_adjust'));
  assert.match(ins.msg(qc).en, /carina|main bronchus/i, ins.msg(qc).en);
});
