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

// A tracheal tube is confirmed by a trace that holds, never by one wave (PUMA 2022, REF puma2022): these tests hold the
// guided confirmation to that rule, for the tube through the mouth and for the one through the neck.
const confirmStep = (proc, id = 'confirm') => PROCEDURES.find(x => x.id === proc).steps.find(s => s.id === id);
/** what the step says about this patient now, or null when it confirms; whatever it says, it says in both languages */
const says = (s, p) => { const r = s.ready({ p, b: p.body, prm: {} }); if (r) assert.ok(r.en && r.fr && r.fr !== r.en, `in both languages: ${r.en}`); return r; };
const VENT = { mode: 'ctrl', rate: 12, vt: 500, fio2: 1, peep: 5, seal: 0.97 };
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

test('with no tube in the patient there is nothing to confirm, however good the trace is', async () => {
  const s = confirmStep('rsi'), secure = confirmStep('rsi', 'sedation');
  const bare = () => { const p = mk({ sex: 'M', age: 45, heightCm: 176, weightKg: 82 }, { seed: 3 }); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, capnography: true } }); p.dispatch({ type: 'iv.access' }); return p; };
  const asleep = () => { const p = bare(); p.dispatch({ type: 'drug.bolus', drug: 'propofol', amount: 180 }); p.dispatch({ type: 'drug.bolus', drug: 'rocuronium', amount: 100 }); p.run(70); p.dispatch({ type: 'vent.set', settings: VENT }); return p; };
  const from = {
    'awake, breathing through nothing': bare,
    'asleep, bagged through a mask': () => { const p = asleep(); p.dispatch({ type: 'airway.set', device: 'opa' }); return p; },
    'on a supraglottic airway': () => { const p = asleep(); p.dispatch({ type: 'airway.set', device: 'sga' }); return p; },
    'the tube out of the oesophagus, and masked': () => { const p = asleep(); p.dispatch({ type: 'instructor.inject', what: 'oesophageal' }); p.run(30); p.dispatch({ type: 'airway.set', device: 'none' }); return p; },
  };
  let p;
  for (const [what, make] of Object.entries(from)) {
    p = make(); p.run(60);                                        // far longer than seven breaths
    assert.ok(p.capno >= 30, `${what}: the trace is a good one (${p.capno.toFixed(0)} mmHg), so this is not an empty check`);
    assert.match(says(s, p)?.en ?? 'CONFIRMED', /No tracheal tube in the patient/, what);
    assert.match(secure.check({ p, b: p.body, prm: {} })?.en ?? 'SECURED', /no tube to secure/, `${what}: nor is there one to tie in`);
  }
  // the next attempt is confirmed on its own breaths: the capnograph and the ventilator never stopped, and none of that counts
  const intubate = () => { for (let i = 0; i < 8 && !p.airway.intubated; i++) { p.dispatch({ type: 'airway.intubate' }); while (p.airway.intubating) p.run(1); } assert.ok(p.airway.intubated, 'the tube is in the trachea'); };
  intubate();
  assert.match(says(s, p).en, /on 0 of 7 breaths/); p.run(30);
  assert.match(says(s, p).en, /on 6 of 7 breaths/); p.run(10);
  assert.equal(says(s, p), null, 'seven breaths through this tube: confirmed');
  assert.equal(secure.check({ p, b: p.body, prm: {} }), null, 'and there is a tube to tie in');
  // a saved case is reopened by replaying its log: it comes back at the same breath
  const { replay } = await import('../src/engine/patient.js');
  assert.deepEqual(replay({ spec: p.spec, seed: p.seed, scenario: null, log: p.log.map(e => ({ ...e })), until: p.t }).tube.co2, p.tube.co2);
  p.dispatch({ type: 'airway.set', device: 'none' }); p.run(20);
  assert.match(says(s, p)?.en ?? 'CONFIRMED', /No tracheal tube/, 'and once it is out again, it is no longer confirmed');
  intubate();
  assert.match(says(s, p)?.en ?? 'CONFIRMED', /on 0 of 7 breaths/, 'nor does the tube that replaces it inherit its breaths');
});

test('the airway through the neck is confirmed on its own breaths, and nothing else answers for it', () => {
  const s = confirmStep('fona', 'co2'), rsi = confirmStep('rsi');
  const oral = intubated(); oral.run(60);
  assert.equal(says(rsi, oral), null, 'a tube through the mouth, confirmed');
  assert.match(says(s, oral)?.en ?? 'CONFIRMED', /Nothing is in the neck yet/, 'says nothing about a neck that was never cut');
  for (const technique of ['scalpel_bougie', 'cannula']) {
    // the case itself: by the time the neck is cut, the capnograph and the ventilator have long been running
    let p = null;
    for (let seed = 1; seed < 20 && !p?.neck.fona; seed++) {
      p = scen('cico', seed); p.dispatch({ type: 'monitor.attach', items: { capnography: true } }); p.dispatch({ type: 'vent.set', settings: VENT }); p.run(60);
      p.dispatch({ type: 'procedure.cricothyroidotomy', technique, approach: 'palpate' });
      assert.match(says(s, p).en, /still going in/, technique);
      while (p.airway.intubating) p.run(1);
      if (!p.neck.fona) assert.match(says(s, p).en, /Nothing is in the neck yet/, `${technique}: a failed attempt leaves nothing to confirm`);
    }
    assert.ok(p.neck.fona, `${technique}: in the trachea`);
    assert.match(says(s, p).en, /on 0 of 7 breaths/, `${technique}: the first wave confirms nothing`); p.run(30);
    assert.match(says(s, p).en, /on 6 of 7 breaths/, technique); p.run(10);
    assert.equal(says(s, p), null, `${technique}: seven breaths, confirmed`);
    assert.equal(says(rsi, p), null, `${technique}: and it is a tube in the trachea for the intubation steps too`);
    if (technique !== 'cannula') continue;
    p.neck.fona.displaced = true; p.run(5);                       // it slips out in use (NAP4): the trace goes, and so does the confirmation
    assert.match(says(s, p)?.en ?? 'CONFIRMED', /just gone/); p.run(15);
    assert.match(says(s, p).en, /tissues/, 'there the advice is to look again, not to pull a tube out');
  }
});

test('breaths are counted, not seconds: a tube nobody ventilates, or one that lost its trace, starts from the first breath', () => {
  const s = confirmStep('rsi'), p = intubated(); p.dispatch({ type: 'vent.set', settings: { mode: 'spont' } });
  p.run(60);                                                      // paralysed: a good tube, and not one breath through it
  assert.match(says(s, p).en, /No breaths are going in/, 'a flat trace with nobody ventilating is no reason to pull the tube out');
  p.dispatch({ type: 'vent.set', settings: VENT }); p.run(1);
  assert.ok(p.capno >= 30, 'the first breath brings a full wave');
  assert.match(says(s, p).en, /on 0 of 7 breaths/, 'and the minute spent waiting counts for nothing');
  p.run(24); assert.match(says(s, p).en, /on 5 of 7 breaths/);
  p.dispatch({ type: 'vent.set', settings: { mode: 'spont' } }); p.run(20); p.dispatch({ type: 'vent.set', settings: VENT }); p.run(11);
  assert.match(says(s, p).en, /on 2 of 7 breaths/, 'a trace that was lost starts again');
  p.run(25); assert.equal(says(s, p), null);
  // thirty compressions, two breaths: the trace dips with every pause, and a dip that short does not start the count again
  const q = intubated({ arrest: true }); q.dispatch({ type: 'cpr.start', mode: 'auto', opts: { ratio: '30:2' } });
  let dips = 0, was = false, at = null;
  for (let t = 0; t < 90 && at === null; t += 0.5) { q.run(0.5); const now = q.capno >= 7.5; if (was && !now) dips++; was = now; if (says(s, q) === null) at = t; }
  assert.ok(dips >= 1, 'the pauses really did take the trace below 1 kPa');
  assert.ok(at !== null && at >= 35, `confirmed on seven breaths under compressions, not before and not never (${at} s)`);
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
