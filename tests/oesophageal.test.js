// A tube in the oesophagus: what the patient does, what the capnograph reads, what the learner can see and do about it.
// The published contract these tests hold the engine to is PUMA 2022 (REF puma2022): waveform capnography is what excludes
// oesophageal placement, a few fading breaths of CO2 are not a confirmation, clinical examination cannot exclude it, and the
// default action when it cannot be excluded is to take the tube out and ventilate another way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Patient, replay } from '../src/engine/patient.js';
import { SCENARIOS, criteria } from '../src/engine/scenarios.js';
import { vitalAlarms } from '../src/web/vitals-strip.js';
import { breathPose } from '../src/web/breathing.js';
import { Monitor, co2Scale, rowBands } from '../src/web/monitor.js';
import { breathShape, mechanics } from '../src/engine/mechanics.js';
globalThis.document ??= { documentElement: {} };                 // setLang() sets the page language
const { setLang, t: tr } = await import('../src/web/i18n.js');

const SET = { mode: 'ctrl', rate: 12, vt: 500, fio2: 1, peep: 5 };
/** An adult anaesthetised and paralysed, monitored, with a tube: in the trachea, or (oeso) in the oesophagus. */
function tubed({ oeso = false, vent = SET, seed = 4 } = {}) {
  const p = new Patient({ sex: 'M', age: 45, heightCm: 176, weightKg: 82 }, { seed });
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true, capnography: true } });
  p.dispatch({ type: 'iv.access' });
  p.dispatch({ type: 'drug.bolus', drug: 'propofol', amount: 180 });
  p.dispatch({ type: 'drug.bolus', drug: 'rocuronium', amount: 100 });
  p.run(70);
  if (oeso) p.dispatch({ type: 'instructor.inject', what: 'oesophageal' });
  else { for (let i = 0; i < 6 && !p.airway.intubated; i++) { p.dispatch({ type: 'airway.intubate' }); p.run(40); } assert.ok(p.airway.intubated); }
  p.dispatch({ type: 'vent.set', settings: vent });
  return p;
}
/** What the capnograph reads, breath by breath, over n breaths at the set rate. */
function perBreath(p, n) {
  const out = []; for (let i = 0; i < n; i++) { p.run(60 / p.vent.rate); out.push(+p.capno.toFixed(2)); } return out;
}
/** A canvas that records nothing but the path: enough to see where the monitor puts the CO2 trace. */
function blind(w = 420, h = 262) {
  const calls = [], ctx = new Proxy({ measureText: (s) => ({ width: String(s).length * 6 }) },
    { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push([k, ...a]); }), set: (o, k, v) => { o[k] = v; return true; } });
  return { calls, cv: { width: w, height: h, style: {}, getContext: () => ctx, getBoundingClientRect: () => ({ width: w, height: h }) } };
}

test('a tube in the oesophagus ventilates nothing: the lung gets no gas and the patient desaturates like an apnoeic one', () => {
  const bad = tubed({ oeso: true }), good = tubed();
  bad.run(60); good.run(60);
  assert.equal(bad.resp.etco2, 0, 'no gas leaves the lung, so it has no end-tidal CO2 of its own');
  assert.ok(good.resp.etco2 > 30 && good.resp.etco2 < 50, `the tracheal tube gives a normal end-tidal (${good.resp.etco2.toFixed(0)})`);
  assert.ok(bad.resp.sao2 < 0.8, `the saturation is falling fast (${(bad.resp.sao2 * 100).toFixed(0)} %)`);
  assert.ok(good.resp.sao2 > 0.97, `the one that is really in the trachea stays up (${(good.resp.sao2 * 100).toFixed(0)} %)`);
  assert.equal(bad.airway.intubated, false, 'the trachea is not intubated, whatever is in the mouth');
  assert.equal(bad.airway.device, 'ett', 'and from outside the patient a tube is a tube');
  // the anaesthetic goes into the stomach too: no uptake
  assert.ok(bad.volatile.fa <= good.volatile.fa, 'no anaesthetic gas reaches the lung either');
});

test('the capnograph gives a few fading breaths from the stomach, never a sustained trace (REF puma2022)', () => {
  const p = tubed({ oeso: true }), reads = perBreath(p, 7);
  assert.ok(reads[0] > 1 && reads[0] < 8, `the gas already in the stomach reads a few mmHg on the first breath (${reads[0]})`);
  for (let i = 1; i < reads.length; i++) assert.ok(reads[i] < reads[i - 1], `breath ${i + 1} is smaller than the one before (${reads.join(' ')})`);
  assert.ok(reads[3] < 1, `and it is gone by the fourth breath (${reads.join(' ')})`);
  assert.ok(reads[6] < 0.2, 'nothing is left to mistake for a lung');
  // the same seven breaths down a tracheal tube: a trace that holds
  const ok = perBreath(tubed(), 7);
  assert.ok(ok.every(v => v > 30), `a tube in the trachea reads the same every breath (${ok.join(' ')})`);
});

test('the monitor draws the two fading waves and then a flat line, and shouts about it', () => {
  const p = tubed({ oeso: true });
  const S = blind(), m = new Monitor(S.cv);
  globalThis.window = { devicePixelRatio: 1 };
  const br = () => ({ ...breathShape(p) });
  m.update(1 / 60, p, null, br());
  const row = rowBands(S.cv.height, m.dpr, [true, true, false, true]).rows[3];
  const mmHg = (y) => (0.94 - (y - row.top) / row.h) * 40 / 0.9;        // the row is drawn to a 40 mmHg scale while EtCO2 is low
  /** the highest point the CO2 trace reaches over s seconds of frames */
  const peakOver = (s) => { let top = 0;
    for (let i = 0; i < s * 60; i++) {
      S.calls.length = 0; if (i % 6 === 0) p.run(0.1); m.update(1 / 60, p, null, br());      // the patient's 0.1 s step, six frames apart
      for (const c of S.calls) if ((c[0] === 'moveTo' || c[0] === 'lineTo') && c[2] >= row.top - 1 && c[2] <= row.end + 1) top = Math.max(top, mmHg(c[2]));
    }
    return top; };
  const first = peakOver(12); peakOver(10); const after = peakOver(25);  // the first two breaths, then the third fading out, then five more
  assert.ok(first > 1, `the gas already in the stomach draws a wave or two (${first.toFixed(1)} mmHg)`);
  assert.ok(first < 10, `but never a trace anyone could take for a lung (${first.toFixed(1)} mmHg)`);
  assert.ok(after < row.h / 40, `and then the trace sits on its baseline, within a pixel of it (${after.toFixed(2)} mmHg)`);
  assert.equal(p.monitor.etco2, 0, 'the number beside it is 0');
  assert.equal(vitalAlarms(p.monitor, false).etco2, 'high', 'under 10 mmHg outside an arrest is a high-priority alarm');
});

test('the examination supports it but cannot exclude it, and every finding is written in both languages', () => {
  const p = tubed({ oeso: true }); p.run(45);
  const f = p.dispatch({ type: 'exam.chest' }).findings;
  for (const k of ['chest_rise_absent', 'breath_sounds_absent_R', 'breath_sounds_absent_L', 'gurgling_epigastric']) assert.ok(f.includes(k), `${k} in ${f.join(', ')}`);
  assert.ok(!f.includes('chest_normal'), 'nothing about this chest is normal');
  assert.ok(f.includes('abdomen_distended'), 'the stomach has been filling since the first breath');
  for (const lang of ['en', 'fr']) { setLang(lang); for (const k of f) assert.notEqual(tr('f_' + k), 'f_' + k, `${lang} text for ${k}`); }
  setLang('en');
  // the same examination on a patient whose tube is in the trachea says the chest is normal: the signs are not specific, which
  // is why the guideline forbids using the examination to exclude an oesophageal tube (REF puma2022)
  const good = tubed(); good.run(45);
  assert.deepEqual(good.dispatch({ type: 'exam.chest' }).findings, ['chest_normal']);
});

test('every breath inflates the stomach, and ventilating on into it ends in regurgitation and aspiration', () => {
  const p = tubed({ oeso: true });
  p.run(60); const after1min = p.stomach.gasL;
  assert.ok(after1min > 0.4 && after1min < 0.9, `about half a litre stays in the stomach after a minute at 6 L/min (${after1min.toFixed(2)} L)`);
  assert.equal(p.aspShunt, 0, 'nothing has given way yet');
  let t = null;
  for (let i = 0; i < 40 && t === null; i++) { p.run(10); if (p.aspShunt > 0) t = p.t; }
  assert.ok(t !== null && t - 70 > 120 && t - 70 < 240, `regurgitation after two to four minutes of ventilating into the stomach (${((t - 70) / 60).toFixed(1)} min)`);
  assert.ok(p.notes.some(n => n.text.startsWith('regurgitation and aspiration')), 'and it is written in the record');
  // a learner who takes the tube out in the first minute never gets there
  const q = tubed({ oeso: true }); q.run(45); q.dispatch({ type: 'airway.set', device: 'none' }); q.run(300);
  assert.equal(q.aspShunt, 0, 'the tube came out in time');
  assert.equal(q.stomach.gasL < 0.9, true, 'and the stomach stopped filling with it');
});

test('taking the tube out and ventilating another way puts it right, and the trace comes back when the tube is in the trachea', () => {
  const p = tubed({ oeso: true }); p.run(50);
  const worst = p.resp.sao2;
  assert.ok(worst < 0.9, 'he is hypoxic by then');
  p.dispatch({ type: 'airway.set', device: 'none' });                                  // the guideline's default action
  p.dispatch({ type: 'vent.set', settings: { ...SET, seal: 0.85 } });                  // bag and mask
  p.run(60);
  assert.ok(p.resp.sao2 > 0.95, `mask ventilation re-oxygenates him (${(p.resp.sao2 * 100).toFixed(0)} %)`);
  assert.equal(p.tube.placed, false, 'and there is no tube in him any more');
  assert.equal(p.capno, p.resp.etco2, 'the capnograph is reading the lung again');
  for (let i = 0; i < 6 && !p.airway.intubated; i++) { p.dispatch({ type: 'airway.intubate' }); p.run(40); }
  p.run(30);
  assert.ok(p.airway.intubated && !p.tube.oeso, 'the second tube is in the trachea');
  const reads = perBreath(p, 6);
  assert.ok(reads.every(v => v > 30), `and this time the trace is sustained (${reads.join(' ')})`);
  assert.ok(p.oesoAt !== null && p.oesoFixedT !== null && p.oesoFixedT > p.oesoAt, 'the record keeps when it happened and when it was put right');
});

test('the chest does not move and the belly does', () => {
  const bad = tubed({ oeso: true }); bad.run(60);
  const good = tubed(); good.run(60);
  const over = (p) => { let L = 0, A = 0; for (let i = 0; i <= 40; i++) { const b = breathPose(p, i / 40); L = Math.max(L, Math.abs(b.L)); A = Math.max(A, b.A); } return { L, A }; };
  const b = over(bad), g = over(good);
  assert.ok(b.L < 0.002, `the chest wall hardly moves (${(b.L * 100).toFixed(1)} cm)`);
  assert.ok(b.A > 0.012, `the belly rises with every breath (${(b.A * 100).toFixed(1)} cm)`);
  assert.ok(g.L > 0.01 && g.L > b.L * 5, `a tube in the trachea moves the chest instead (${(g.L * 100).toFixed(1)} cm)`);
});

test('only a scenario that asks for it can misplace a tube, and a failed look without it leaves no tube at all', () => {
  const attempt = (hard) => {
    const p = tubed({ oeso: true });                                 // borrow the set-up, then start from no tube
    p.dispatch({ type: 'airway.set', device: 'none' }); p.hard = hard;
    p.dispatch({ type: 'airway.intubate' }); p.run(60);
    return p;
  };
  const sure = attempt({ ett: 0, oeso: 1 });
  assert.ok(sure.tube.placed && sure.tube.oeso, 'the look that failed still passed the tube, into the oesophagus');
  assert.equal(sure.airway.intubated, false, 'the trachea is not intubated');
  assert.ok(sure.notes.some(n => /^intubated with a/.test(n.text)), 'and the operator is told what they believe: that the tube is in');
  const plain = attempt({ ett: 0 });
  assert.equal(plain.tube.placed, false, 'without the scenario asking for the risk, a failed look leaves no tube');
  assert.equal(plain.airway.device, 'none');
});

test('the machine reads the stomach: easy to inflate at first, stiffer every minute', () => {
  const bad = tubed({ oeso: true }), good = tubed();
  bad.run(0.1); good.run(0.1);
  const m0 = mechanics(bad), g = mechanics(good);
  assert.ok(m0.ppeak < g.ppeak - 4, `the empty stomach takes the breath more easily than a lung (${m0.ppeak} vs ${g.ppeak} cmH2O)`);
  assert.ok(m0.crs > 2 * g.crs, `and reads as a far more compliant bag (${m0.crs} vs ${g.crs} mL/cmH2O)`);
  bad.run(180); good.run(180);
  const m1 = mechanics(bad), g1 = mechanics(good);
  assert.ok(m1.ppeak > m0.ppeak + 5, `three minutes of filling stiffens it (${m0.ppeak} -> ${m1.ppeak} cmH2O)`);
  assert.ok(m1.ppeak > g1.ppeak, 'by then it is harder to inflate than the lung it is not reaching');
  assert.ok(Math.abs(g1.ppeak - g.ppeak) < 2, `the tracheal tube's own pressure barely moves over the same minutes (${g.ppeak} -> ${g1.ppeak})`);
});

test('the bronchoscope answers the question instead of refusing it: no rings and no carina, so not the trachea', () => {
  // Flexible bronchoscopy is one of the four techniques PUMA 2022 accepts for actively excluding oesophageal intubation,
  // so the scope must go down the tube and report what is there. The absence of the airway is the exclusion.
  const p = tubed({ oeso: true }); p.run(30);
  const r = p.dispatch({ type: 'bronch.insert' });
  assert.equal(r.ok, true, 'the scope goes down whatever the tube is in');
  assert.equal(r.oesophageal, true, 'and says which of the two it found');
  assert.equal(r.tipAboveCarinaCm, null, 'there is no carina here to measure a tip against');
  assert.equal(p.tube.scopeIn, true);
  const seen = p.notes.filter(n => n.text.startsWith('bronchoscopy through the tube:'));
  assert.equal(seen.length, 1, 'what was seen goes on the record, so the debrief and the replay have it');
  assert.match(seen[0].text, /no cartilage rings and no carina/, seen[0].text);
  assert.match(seen[0].text, /not in the trachea/, seen[0].text);
  // it settles where the tube is; it treats nothing. Suction through it reaches no bronchus
  assert.equal(p.dispatch({ type: 'bronch.suction', where: 'R' }).cleared, 0);
  assert.ok(p.resp.spo2 < 95, 'and the patient is no better for having been looked at');
  // down a tracheal tube it is the same action with the other answer, and nothing to report
  const good = tubed(); good.run(30);
  const g = good.dispatch({ type: 'bronch.insert' });
  assert.equal(g.ok, true); assert.equal(g.oesophageal, false);
  assert.equal(typeof g.tipAboveCarinaCm, 'number', 'there the carina is where the tip is measured from');
  assert.equal(good.notes.some(n => n.text.startsWith('bronchoscopy through the tube:')), false);
});

test('the case: a patient handed over intubated, with no capnograph on him', () => {
  const sc = SCENARIOS.tube_oeso, p = new Patient(sc.spec, { seed: 5, scenario: sc });
  assert.equal(p.tube.oeso, true, 'the tube is in the oesophagus from the handover');
  assert.equal(p.flags.capnography, false, 'and the crew had no capnograph');
  assert.equal(p.flags.spo2Probe && p.flags.ecgLeads, true, 'the rest of the transport monitor is on');
  assert.ok(p.monitor.etco2 === null, 'so there is no CO2 number to read until someone attaches one');
  p.run(20); p.dispatch({ type: 'monitor.attach', items: { capnography: true } }); p.run(20);
  assert.equal(p.monitor.etco2, 0, 'attach it and the answer is there');
  // the criteria that belong to this case do not apply to a patient whose tube was always in the trachea
  const fine = tubed();
  assert.equal(criteria.tubeOutOfOesophagus().eval(fine), null);
  assert.equal(criteria.airwayAfterOeso().eval(fine), null);
  assert.equal(criteria.noGastricAspiration().eval(fine), null);
});

test('a session with a misplaced tube replays to the same state', () => {
  const p = tubed({ oeso: true }); p.run(40);
  p.dispatch({ type: 'exam.chest' });
  p.dispatch({ type: 'airway.set', device: 'none' });
  p.dispatch({ type: 'vent.set', settings: { ...SET, seal: 0.85 } }); p.run(60);
  for (let i = 0; i < 6 && !p.airway.intubated; i++) { p.dispatch({ type: 'airway.intubate' }); p.run(40); }
  p.run(45);
  const q = replay({ spec: p.spec, seed: 4, scenario: null, log: p.log.map(e => ({ ...e })), until: p.t }, {});
  assert.equal(q.stateHash(), p.stateHash());
  assert.equal(q.tube.oeso, p.tube.oeso);
  assert.equal(q.oesoFixedT, p.oesoFixedT);
});
