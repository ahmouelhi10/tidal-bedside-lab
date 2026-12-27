// The patient's voice and the stethoscope (src/web/voice.js), driven by the real engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scen } from './helpers/bots.js';
import { SCENARIOS } from '../src/engine/scenarios.js';
import { scores } from '../src/engine/clinical.js';
import { patientLine, Speaker, auscultation, LINES, REPEAT_S } from '../src/web/voice.js';

const line = (p, id, n = 0) => patientLine(p, id, n, scores(p));

test('every case has its own complaint, in English and French', () => {
  for (const id of Object.keys(SCENARIOS)) {
    if (id === 'tube_desat' || id === 'tube_oeso') continue;             // intubated from the start: never speaks
    const l = LINES[id]; assert.ok(l?.length, `no complaint for ${id}`);
    for (const x of l) assert.ok(x.en && x.fr && x.en !== x.fr, id);
  }
});

test('an awake patient says the complaint of the case; silent in cardiac arrest, asleep, paralysed or intubated', () => {
  const p = scen('svt', 1); p.run(5); const l = line(p, 'svt'); assert.equal(l?.key, 'svt', JSON.stringify(l));
  const vf = scen('witnessed_vf', 1); vf.run(5); vf.arrest.arrested = true; assert.equal(line(vf, 'witnessed_vf'), null);
  const r = scen('obese_rsi', 1); r.run(2); assert.equal(line(r, 'obese_rsi')?.key, 'obese_rsi', 'awake before the induction');
  r.dispatch({ type: 'iv.access' }); r.dispatch({ type: 'drug.bolus', drug: 'propofol', amount: 200 }); r.run(48); assert.equal(line(r, 'obese_rsi')?.key, 'confused', 'drowsy while going under'); r.run(45); assert.equal(line(r, 'obese_rsi'), null, 'asleep');
  r.dispatch({ type: 'drug.bolus', drug: 'rocuronium', amount: 100 }); r.run(90); r.dispatch({ type: 'airway.intubate' }); r.run(5); assert.equal(line(r, 'obese_rsi'), null, 'intubated');
});

test('short of oxygen: gasped words instead of the complaint', () => {
  const p = scen('copd_exacerbation', 1); p.run(5); p.resp.sao2 = 0.8; assert.equal(line(p, 'copd_exacerbation').key, 'breathless');
});

test('the speaker talks at the start, again when what they say changes, and repeats only every REPEAT_S', () => {
  const p = scen('svt', 1), s = new Speaker(), said = [];
  for (let i = 0; i < 1200; i++) { p.run(0.1); const l = s.say(p, 'svt', scores(p)); if (l) said.push([+p.t.toFixed(1), l.key]); }
  assert.ok(said.length >= 2 && said.length <= 4, JSON.stringify(said)); assert.ok(said[0][0] < 5);
  for (let i = 1; i < said.length; i++) assert.ok(said[i][0] - said[i - 1][0] >= REPEAT_S - 0.11 || said[i][1] !== said[i - 1][1]);
});

test('auscultation: a tension pneumothorax silences one side; bronchospasm wheezes; oedema crackles; no heart sounds in arrest', () => {
  const t = scen('tension_ptx', 1); t.run(60); const r = t.dispatch({ type: 'exam.chest' }); const a = auscultation(t, r.findings);
  const side = t.chest.side; assert.ok(a.breath[side] < 0.5 && a.breath[side === 'R' ? 'L' : 'R'] === 1, JSON.stringify([side, a.breath, r.findings]));
  const n = scen('svt', 1); n.run(5); const b = auscultation(n, n.dispatch({ type: 'exam.chest' }).findings);
  assert.deepEqual(b.breath, { R: 1, L: 1 }); assert.ok(b.rr > 6 && b.heart.hr > 120, JSON.stringify(b)); assert.equal(b.wheeze, 0);
  n.crises.br = 0.7; n.oedema = 0.5; const c = auscultation(n, []); assert.ok(c.wheeze > 0.5 && c.crackles > 0.5);
  const v = scen('witnessed_vf', 1); v.run(5); v.arrest.arrested = true; v.resp.rr = 0; const d = auscultation(v, []); assert.equal(d.heart, null); assert.equal(d.rr, 0);
});

test('pneumonia: the chest exam finds crackles at the right base, and the stethoscope plays them on that side only', () => {
  const p = scen('inf_cap', 1); p.run(5); const r = p.dispatch({ type: 'exam.chest' });
  assert.ok(r.findings.includes('crackles_R') && !r.findings.includes('chest_normal'), JSON.stringify(r.findings));
  const a = auscultation(p, r.findings); assert.ok(a.crackles > 0.3 && a.crackleSide.R === 1 && a.crackleSide.L === 0, JSON.stringify(a));
  const n = scen('svt', 1); n.run(5); const b = n.dispatch({ type: 'exam.chest' });
  assert.ok(!b.findings.some(f => f.startsWith('crackles_')) && auscultation(n, b.findings).crackles === 0, 'no crackles without pneumonia');
});

// A patient feels pain, fever, nausea or a bleed that the monitor does not show, and a cuff reading can be minutes old:
// what they say is read from the body (voice.js ailing()). These three tests hold that.
const MUTE = {                                                           // patients who cannot speak, and why
  tube_desat: 'intubated from the start', tube_oeso: 'handed over intubated and paralysed', anaphylaxis: 'intubated from the start', tension_ptx: 'intubated from the start',
  mh_crisis: 'intubated and paralysed', status_epilepticus: 'fitting until it is treated',
  hypoglycaemia: 'GCS 8 until the glucose is given', hyponatraemia: 'GCS 8 until the sodium is corrected',
};
const GASPING = new Set(['copd_exacerbation', 'pulmonary_oedema', 'opioid_pea']);   // too short of oxygen for words of their own

test('every patient who can speak says what is wrong with them while the case runs', () => {
  for (const id of Object.keys(SCENARIOS)) {
    const p = scen(id, 3), s = new Speaker(), said = [];
    const until = Math.min(SCENARIOS[id].durationS ?? 600, 600);        // a spinal block, nausea or sepsis takes minutes to be felt
    for (let i = 0; i < until * 10; i++) { p.run(0.1); const l = s.say(p, id, scores(p)); if (l) said.push(l.key); }
    if (MUTE[id]) { assert.deepEqual(said, [], `${id}: ${MUTE[id]}`); continue; }
    assert.ok(said.length, `${id}: says nothing at all`);
    if (!GASPING.has(id)) assert.ok(said.includes(id), `${id}: never says what is wrong with them, only ${[...new Set(said)].join(', ')}`);
    else assert.ok(said.every(k => k === 'breathless'), `${id}: ${[...new Set(said)].join(', ')}`);
  }
});

test('a cuff reading minutes old does not silence a patient whose body is still ill', () => {
  const p = scen('echo_tamponade', 1); p.run(5);
  assert.ok(p.circ.sbp < 100 && p.monitor.sbp >= 100, `the body ${p.circ.sbp.toFixed(0)}, the last cuff ${p.monitor.sbp}`);
  assert.equal(line(p, 'echo_tamponade')?.key, 'echo_tamponade');
  const w = scen('inf_pyelo', 1); w.run(5);                              // sepsis: fever and aches, with vital signs the monitor calls fair
  assert.equal(line(w, 'inf_pyelo')?.key, 'inf_pyelo');
  assert.equal(line(w, 'inf_pyelo', 1)?.key, 'confused', 'and then the sepsis takes their words');
});

test('once the cause is treated they say they feel better', () => {
  const p = scen('hemorrhage', 3), s = new Speaker(), said = [];
  for (let i = 0; i < 3000; i++) { p.run(0.1); if (Math.round(p.t) === 30) { p.dispatch({ type: 'bleed.control', method: 'pressure' }); p.dispatch({ type: 'iv.access' }); p.dispatch({ type: 'blood.transfuse', kind: 'prbc' }); }
    const l = s.say(p, 'hemorrhage', scores(p)); if (l) said.push(l.key); }
  assert.equal(said[0], 'hemorrhage'); assert.ok(said.includes('better'), said.join(', '));
  const g = scen('hypoglycaemia', 3), sg = new Speaker(), gs = [];       // unconscious, then awake and shaky, then well
  for (let i = 0; i < 3000; i++) { g.run(0.1); if (Math.round(g.t) === 20) { g.dispatch({ type: 'iv.access' }); g.dispatch({ type: 'drug.bolus', drug: 'glucose', amount: 25 }); }
    const l = sg.say(g, 'hypoglycaemia', scores(g)); if (l) gs.push(l.key); }
  assert.deepEqual([gs[0], gs[1]], ['hypoglycaemia', 'better'], gs.join(', '));
});
