import test from 'node:test';
import assert from 'node:assert/strict';
import { Patient, replay, EVENT_TYPES } from '../src/engine/patient.js';
import { SCENARIOS, scoreSession } from '../src/engine/scenarios.js';
import { BREAKPOINTS, ABX, interpret, categorize, antibiogram, cockcroftGault, doseFor, fluidVolumeMl, isStable, EUCAST_VERSION } from '../src/engine/infection.js';
import { describeBody } from '../src/engine/anthropometrics.js';
import { scores, curb65 } from '../src/engine/clinical.js';
import { scen, mk } from './helpers/bots.js';
import { EffectWatcher, WARD_CHECKS, readWard } from '../src/web/effects.js';
import { wardExpert } from './helpers/ward.js';

const INF = ['inf_pyelo', 'inf_cap', 'inf_sab', 'inf_esbl'];
const D = (p, ev) => p.dispatch(ev);
const iso = id => SCENARIOS[id].ward.isolate;

// ------------------------------------------------------------------------------------------ EUCAST reading (REF eucast_v16_1, eucast_sir)
test('EUCAST v16.1: S <= s, R > r, I in between; boundaries are inclusive on the S side', () => {
  assert.equal(EUCAST_VERSION, '16.1');
  const cro = BREAKPOINTS.Enterobacterales.ceftriaxone;
  assert.deepEqual([0.5, 1, 2, 4].map(m => interpret(m, cro)), ['S', 'S', 'I', 'R']);
  const mero = BREAKPOINTS.Enterobacterales.meropenem;
  assert.deepEqual([2, 4, 8, 16].map(m => interpret(m, mero)), ['S', 'I', 'I', 'R']);
  assert.deepEqual([0.25, 0.5, 1].map(m => interpret(m, BREAKPOINTS.Enterobacterales.ciprofloxacin)), ['S', 'I', 'R']);
  assert.equal(interpret(0.5, BREAKPOINTS.Enterobacterales.tmpsmx), 'S');                       // v16.1: S <= 0.5, R > 0.5
  assert.equal(interpret(1, BREAKPOINTS.Enterobacterales.tmpsmx), 'R');
  assert.equal(interpret(0.06, BREAKPOINTS.S_pneumoniae.levofloxacin), 'I');                     // "(I) only": never S at the standard dose
});

test('EUCAST inference rules: staphylococcal beta-lactams from cefoxitin, pneumococcal screen, "-" reported R', () => {
  const mssa = iso('inf_sab'), mrsa = { ...mssa, mic: { ...mssa.mic, cefoxitin: 8 } };
  assert.equal(categorize(mssa, 'flucloxacillin').cat, 'S');
  assert.equal(categorize(mssa, 'amoxicillin').cat, 'R');                                        // penicillinase: benzylpenicillin MIC 1 > 0.125
  assert.equal(categorize(mssa, 'cefazolin').cat, 'I');                                          // MSSA cephalosporins reported I (high dose)
  assert.equal(categorize(mrsa, 'flucloxacillin').cat, 'R');
  assert.equal(categorize(mrsa, 'meropenem').cat, 'R');
  assert.equal(categorize(mrsa, 'vancomycin').cat, 'S');
  const pn = iso('inf_cap');
  for (const d of ['amoxicillin', 'amoxiclav', 'piptazo', 'ceftriaxone', 'meropenem']) assert.equal(categorize(pn, d).cat, 'S', d);
  assert.equal(categorize({ ...pn, mic: { ...pn.mic, benzylpenicillin: 0.5, ampicillin: 2 } }, 'amoxicillin').cat, 'R');   // screen positive: read the MIC
  assert.equal(categorize(pn, 'clarithromycin').cat, 'R');
  assert.equal(categorize(pn, 'levofloxacin').cat, 'I');
  assert.equal(categorize(iso('inf_pyelo'), 'vancomycin').cat, 'R');                            // "-" for Enterobacterales
  assert.equal(categorize(iso('inf_pyelo'), 'clarithromycin').basis, 'not_recommended');
});

test('antibiograms: the four case isolates read as intended', () => {
  const cat = (id, d, r = 'iv') => categorize(iso(id), d, r).cat;
  assert.deepEqual(['amoxicillin', 'ceftriaxone', 'ciprofloxacin', 'tmpsmx'].map(d => cat('inf_pyelo', d)), ['R', 'S', 'S', 'R']);
  assert.equal(cat('inf_pyelo', 'ciprofloxacin', 'po'), 'S');
  assert.deepEqual(['ceftriaxone', 'cefepime', 'piptazo', 'ertapenem', 'meropenem', 'ciprofloxacin', 'tmpsmx', 'amikacin'].map(d => cat('inf_esbl', d)), ['R', 'R', 'S', 'S', 'S', 'R', 'R', 'S']);
  for (const id of INF) {
    const rows = antibiogram(iso(id));
    assert.ok(rows.length >= 8, id);
    for (const r of rows) assert.ok(['S', 'I', 'R'].includes(r.cat), `${id} ${r.key} ${r.cat}`);
  }
});

test('every antibiotic has EUCAST standard dosing for each of its routes', () => {
  for (const [k, a] of Object.entries(ABX)) for (const r of a.routes) assert.ok(a.dose[r]?.std, `${k} ${r}`);
});

// ------------------------------------------------------------------------------------------ dosing depends on the body
test('weight-based doses: gentamicin 6-7 mg/kg and vancomycin loading 25 mg/kg (max 3 g) scale with actual body weight; 30 mL/kg fluids', () => {
  const thin = describeBody({ sex: 'F', age: 78, heightCm: 158, weightKg: 52 }), big = describeBody({ sex: 'M', age: 40, heightCm: 180, weightKg: 140 });
  assert.deepEqual(doseFor('gentamicin', 'iv', 'std', thin).mg, [310, 360]);
  assert.ok(doseFor('gentamicin', 'iv', 'std', big).mg[0] > 2.5 * doseFor('gentamicin', 'iv', 'std', thin).mg[0]);
  assert.equal(doseFor('vancomycin', 'iv', 'std', thin).loadingMg, 1250);
  assert.equal(doseFor('vancomycin', 'iv', 'std', big).loadingMg, 3000);                      // capped
  assert.equal(fluidVolumeMl(thin), 1550);                                                     // BMI 21: 30 mL/kg of actual weight
  const ibw = 50 + 0.91 * (180 - 152.4);                                                      // REF ssc2026: above BMI 30 the 30 mL/kg is taken on adjusted or ideal weight
  assert.ok(fluidVolumeMl(big) >= 30 * ibw && fluidVolumeMl(big) < 30 * 140,
    `${fluidVolumeMl(big)} mL for 140 kg: between 30 mL/kg of ideal (${Math.round(30 * ibw)}) and of actual weight (4200)`);
  assert.equal(doseFor('ertapenem', 'iv', 'high', thin).level, 'std');                        // no high dose listed: falls back to standard
  assert.equal(doseFor('amoxicillin', 'po', 'high', thin).text, '0.75-1 g x 3');
});

test('Cockcroft-Gault creatinine clearance (worked example) and its sex factor', () => {
  const v = cockcroftGault({ age: 78, weightKg: 52, sex: 'F' }, 130);
  assert.ok(Math.abs(v - 25.9) < 0.2, String(v));
  assert.ok(Math.abs(cockcroftGault({ age: 78, weightKg: 52, sex: 'M' }, 130) / v - 1 / 0.85) < 1e-9);
});

// ------------------------------------------------------------------------------------------ course over days (REF design, calibrated targets)
test('prompt active therapy: clinically stable within 1-4 days, cured after the expert course', () => {
  for (const id of INF) {
    const p = scen(id, 2);
    assert.equal(p.ward.stable(), false, id + ' unstable at admission');
    wardExpert(p, id);
    assert.ok(p.ward.stableH >= 24 && p.ward.stableH <= 96, `${id} stable at ${p.ward.stableH} h`);
    const s = p.ward.summary(); assert.ok(s.cured && !s.relapse && !s.icu, id);
  }
});

test('untreated sepsis deteriorates to intensive care within 3 days; inactive empirical therapy behaves like none', () => {
  for (const id of ['inf_pyelo', 'inf_esbl']) {
    const p = scen(id, 1); D(p, { type: 'ward.advance', hours: 72 });
    assert.ok(p.ward.icuH !== null && p.ward.icuH <= 72, `${id} ICU at ${p.ward.icuH}`);
  }
  const p = scen('inf_esbl', 1); D(p, { type: 'ward.rx.start', drug: 'ceftriaxone', route: 'iv' }); D(p, { type: 'ward.advance', hours: 72 });
  assert.ok(p.ward.icuH !== null, 'ceftriaxone does not treat an ESBL producer');
  assert.equal(p.ward.firstActiveH, null);
});

test('EUCAST I needs the high dose: levofloxacin is only half as effective at the standard dose against the pneumococcus', () => {
  const run = dose => { const p = scen('inf_cap', 1); D(p, { type: 'ward.rx.start', drug: 'levofloxacin', route: 'iv', dose }); D(p, { type: 'ward.advance', hours: 48 }); return p.ward.b; };
  assert.ok(run('high') < 0.1 && run('std') > 3 * run('high'));
});

test('stopping after 3 days relapses; 7 days of active therapy does not', () => {
  const go = days => { const p = scen('inf_pyelo', 1); D(p, { type: 'ward.rx.start', drug: 'ceftriaxone', route: 'iv' }); for (let d = 0; d < days; d++) D(p, { type: 'ward.advance', hours: 24 }); D(p, { type: 'ward.rx.stop', drug: 'ceftriaxone' }); for (let i = 0; i < 6; i++) D(p, { type: 'ward.advance', hours: 24 }); return p.ward.summary(); };
  assert.equal(go(3).relapse, true);
  const s7 = go(7); assert.equal(s7.relapse, false); assert.equal(s7.cured, true);
});

test('S. aureus line infection: the bacteraemia persists while the line stays in, clears after removal', () => {
  const run = (remove) => {
    const p = scen('inf_sab', 1); D(p, { type: 'ward.sample', kind: 'blood' }); D(p, { type: 'ward.rx.start', drug: 'flucloxacillin', route: 'iv' });
    if (remove) D(p, { type: 'ward.order', what: 'remove_line' });
    D(p, { type: 'ward.advance', hours: 48 }); D(p, { type: 'ward.sample', kind: 'blood' }); D(p, { type: 'ward.advance', hours: 48 });
    return p.ward;
  };
  const kept = run(false), out = run(true);
  assert.equal(kept.samples[1].positive, true); assert.equal(kept.stable(), false);
  assert.equal(out.samples[1].positive, false); assert.equal(out.milestones().clearH, 48);
});

test('microbiology: Gram stain, identification and antibiogram arrive in order; cultures after the first dose lose about half their yield', () => {
  const p = scen('inf_pyelo', 5); D(p, { type: 'ward.sample', kind: 'blood' }); D(p, { type: 'ward.sample', kind: 'urine' });
  const kinds = () => p.ward.reports().flatMap(r => r.lines.map(l => l.k));
  assert.ok(kinds().every(k => k === 'pending'));
  D(p, { type: 'ward.advance', hours: 1 }); assert.ok(kinds().includes('stain'));
  D(p, { type: 'ward.advance', hours: 30 }); assert.ok(kinds().includes('bc_pos') && kinds().includes('id'));
  D(p, { type: 'ward.advance', hours: 24 }); assert.ok(kinds().includes('ast'));
  const m = p.ward.milestones(); assert.ok(m.gram <= m.id && m.id <= m.ast);
  let pos = 0; const N = 300;
  for (let s = 1; s <= N; s++) { const q = scen('inf_pyelo', s); D(q, { type: 'ward.rx.start', drug: 'ceftriaxone', route: 'iv' }); D(q, { type: 'ward.sample', kind: 'blood' }); if (q.ward.samples[0].positive) pos++; }
  assert.ok(pos / N > 0.43 && pos / N < 0.63, `post-antibiotic yield ${pos / N}`);        // REF fabled2019 (sensitivity ~53 %)
});

// ------------------------------------------------------------------------------------------ scoring
test('stewardship scoring separates good from poor practice', () => {
  const sc = (id, opts) => { const p = scen(id, 1); wardExpert(p, id, opts); return scoreSession(p); };
  const item = (s, k) => s.items.find(i => i.id === k);
  assert.ok(sc('inf_pyelo').pct >= 95);
  assert.ok(item(sc('inf_pyelo', { days: 14 }), 'inf_duration').frac < 0.1, '14 days scored as too long');
  assert.equal(item(sc('inf_pyelo', { noCultures: true }), 'inf_cultures').frac, 0);
  assert.ok(item(sc('inf_pyelo', { delayH: 6 }), 'inf_abx_time').frac < 0.2);
  assert.ok(item(sc('inf_pyelo', { empiric: [['ceftriaxone', 'iv', 'std'], ['vancomycin', 'iv', 'std']] }), 'inf_empiric').frac <= 0.7, 'unneeded MRSA cover');
  assert.ok(item(sc('inf_cap', { empiric: [['ceftriaxone', 'iv', 'std']] }), 'inf_empiric').frac <= 0.8, 'no atypical cover');
  assert.ok(item(sc('inf_sab', { targeted: [['vancomycin', 'iv', 'std']] }), 'inf_deesc').frac === 0, 'vancomycin kept for MSSA');
  assert.ok(item(sc('inf_esbl', { targeted: [['piptazo', 'iv', 'high']] }), 'inf_esbl_agent').frac === 0);
  const noLine = scen('inf_sab', 1); wardExpert(noLine, 'inf_sab', { line: false });
  const s = scoreSession(noLine); assert.equal(item(s, 'inf_line').frac, 0); assert.ok(s.pct < 75, String(s.pct));
});

test('the pneumonia is severe by the definition that decides its treatment, and the regimens recommended for it score in full', () => {
  for (const seed of [1, 2, 3, 4, 5]) {                                  // at least 3 minor criteria (REF metlay2019, Table 1), and they are on the screen
    const p = scen('inf_cap', seed), v = p.ward.vitals(), lobes = new Set(D(p, { type: 'ward.order', what: 'cxr' }).finding.split('_').slice(1));
    assert.ok(v.rr >= 30 && !v.alert && lobes.size > 1, JSON.stringify([v, [...lobes]]));
  }
  const run = (opts) => { const p = scen('inf_cap', 1); wardExpert(p, 'inf_cap', opts); const s = scoreSession(p); return k => s.items.find(i => i.id === k).frac; };
  const empiric = (...drugs) => run({ empiric: drugs })('inf_empiric');
  const cro = ['ceftriaxone', 'iv', 'std'], cla = ['clarithromycin', 'iv', 'std'], lev = ['levofloxacin', 'iv', 'high'], mox = ['moxifloxacin', 'iv', 'std'];
  for (const second of [cla, lev, mox]) assert.equal(empiric(cro, second), 1, 'ceftriaxone + ' + second[0]);        // a beta-lactam with a macrolide or a respiratory fluoroquinolone
  for (const one of [cro, lev, mox]) { const f = empiric(one); assert.ok(f >= 0.5 && f <= 0.8, one[0] + ' alone: ' + f); }   // half of it
  assert.ok(empiric(cla) <= 0.3, 'a macrolide alone, resistant here');
  assert.ok(empiric(['cefazolin', 'iv', 'high'], lev) <= 0.8, 'cefazolin does not act on the pneumococcus: it is not the beta-lactam half');
  assert.ok(empiric(cro, cla, ['gentamicin', 'iv', 'std']) <= 0.7, 'a second Gram-negative agent still costs');
  assert.ok(empiric(cro, lev, ['gentamicin', 'iv', 'std']) <= 0.7, 'also beside a fluoroquinolone');
  for (const days of [5, 6, 7]) assert.equal(run({ days })('inf_duration'), 1, days + ' days');                      // severe: at least 5 days (REF ats_cap2025), more than 7 only for a complication (REF dinh2025_cap)
  for (const days of [3, 14]) assert.ok(run({ days })('inf_duration') <= 0.1, days + ' days');
});

test('every infectiology criterion cites a registry entry and only applies once it can be judged', () => {
  const p = scen('inf_pyelo', 1);
  const ids = scoreSession(p).items.map(i => i.id);
  assert.ok(!ids.includes('inf_deesc') && !ids.includes('inf_oral'), 'not applicable before the antibiogram');
});

// ------------------------------------------------------------------------------------------ event contract and determinism
test('ward events are declared, validated and rejected outside an infectiology case', () => {
  for (const t of ['ward.advance', 'ward.sample', 'ward.rx.start', 'ward.rx.stop', 'ward.order']) assert.ok(EVENT_TYPES.includes(t));
  const p = scen('inf_pyelo', 1);
  for (const bad of [{ type: 'ward.advance', hours: 0 }, { type: 'ward.advance', hours: 2.5 }, { type: 'ward.advance', hours: 'x' }, { type: 'ward.advance', hours: 100 },
    { type: 'ward.sample', kind: 'csf' }, { type: 'ward.rx.start', drug: 'toString', route: 'iv' }, { type: 'ward.rx.start', drug: 'ceftriaxone', route: 'im' },
    { type: 'ward.rx.start', drug: 'ceftriaxone', route: 'po' }, { type: 'ward.rx.start', drug: 'ceftriaxone', route: 'iv', dose: 'huge' }, { type: 'ward.rx.stop', drug: 'ceftriaxone' }, { type: 'ward.order', what: 'mri' }])
    assert.equal(D(p, bad).ok, false, JSON.stringify(bad));
  assert.equal(p.ward.h, 0); assert.equal(p.ward.rx.length, 0);
  assert.equal(D(mk(), { type: 'ward.advance', hours: 1 }).ok, false);
  assert.equal(D(p, { type: 'ward.rx.start', drug: 'ceftriaxone', route: 'iv' }).ok, true);
  assert.equal(D(p, { type: 'ward.rx.start', drug: 'ceftriaxone', route: 'iv' }).ok, false, 'duplicate prescription');
});

test('replay: an expert admission replays to the same hash and score; the ward never perturbs the physiology streams', () => {
  for (const id of INF) {
    const p = scen(id, 7); p.run(5); wardExpert(p, id); p.run(3);
    const r = replay({ spec: p.spec, seed: p.seed, scenario: id, log: p.log, until: p.t }, SCENARIOS);
    assert.equal(r.stateHash(), p.stateHash(), id);
    assert.deepEqual(scoreSession(r), scoreSession(p), id);
  }
  const a = scen('inf_cap', 9), b = scen('inf_cap', 9);
  a.run(20); b.run(20); wardExpert(b, 'inf_cap'); a.run(20); b.run(20);
  assert.equal(a.rng.state, b.rng.state); assert.equal(a.circ.mapArt, b.circ.mapArt);
  const h0 = scen('inf_cap', 9).stateHash(), c = scen('inf_cap', 9); D(c, { type: 'ward.advance', hours: 1 });
  assert.notEqual(c.stateHash(), h0, 'ward state is part of the hash');
});

test('clinical stability uses all seven criteria', () => {
  const ok = { temp: 37.5, hr: 90, rr: 20, sbp: 110, spo2: 95, alert: true, eating: true };
  assert.equal(isStable(ok), true);
  for (const [k, v] of [['temp', 37.9], ['hr', 101], ['rr', 25], ['sbp', 89], ['spo2', 89], ['alert', false], ['eating', false]]) assert.equal(isStable({ ...ok, [k]: v }), false, k);
});

// --------------------------------------------------------- what the ward patient shows at the bedside (patient.js `bedside`)
// The ward chart and the bedside used to describe two different people: the chart a septic patient, the monitor a well one.
// These pin the agreement, and that a bedside change still shows on top of the chart.
test('the monitor reads the ward chart, in every infectiology case', () => {
  for (const id of INF) {
    const p = scen(id);
    p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, capnography: true, tempProbe: true } });
    p.dispatch({ type: 'nibp.cycle' }); p.run(50);
    const v = p.ward.vitals(), m = p.monitor;
    assert.equal(m.hr, v.hr, `${id}: heart rate`);
    assert.equal(m.spo2, v.spo2, `${id}: saturation`);
    assert.equal(m.rr, v.rr, `${id}: breathing rate`);
    assert.equal(m.temp, v.temp, `${id}: temperature`);
    assert.ok(Math.abs(m.sbp - v.sbp) <= 10 && Math.abs(m.dbp - v.dbp) <= 8, `${id}: cuff ${m.sbp}/${m.dbp} vs chart ${v.sbp}/${v.dbp}`);
    assert.ok(m.etco2 >= 24 && m.etco2 <= 38, `${id}: end-tidal CO2 ${m.etco2}`);                 // 38 at rest down to about 26 at the worst (REF design)
  }
});

test('a ward day that goes by while the case is paused moves the monitor at once', () => {
  const p = scen('inf_esbl');
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true } });
  p.run(30);
  const before = { hr: p.monitor.hr, n: p.n };
  p.dispatch({ type: 'ward.rx.start', drug: 'meropenem', route: 'iv', dose: 'std' });
  p.dispatch({ type: 'ward.advance', hours: 48 });
  assert.equal(p.n, before.n, 'no bedside time passed');
  assert.equal(p.ward.h, 48);
  assert.equal(p.monitor.hr, p.ward.vitals().hr, 'the monitor followed the chart with no tick');
  assert.ok(p.monitor.hr < before.hr - 10, `treated: ${before.hr} -> ${p.monitor.hr}`);
});

test('a blood gas taken at the bedside of a ward patient reports the chart, not a resting body', () => {
  const p = scen('inf_esbl');
  p.dispatch({ type: 'lab.order', kind: 'abg' }); p.dispatch({ type: 'lab.order', kind: 'lactate' }); p.run(200);
  const r = Object.fromEntries(p.labResults().map(l => [l.kind, l.values])), v = p.ward.vitals();
  assert.equal(r.abg.lactate, v.lactate);
  assert.equal(r.lactate.lactate, v.lactate);
  assert.equal(r.abg.sao2, v.spo2);
  assert.ok(r.abg.pao2 < 80, `a saturation of ${v.spo2} % cannot sit beside a normal PaO2 (${r.abg.pao2})`);
});

test('a bedside renal panel reports the kidney the antibiotic doses are calculated from', () => {
  const p = scen('inf_esbl');
  p.dispatch({ type: 'ward.advance', hours: 12 });
  p.dispatch({ type: 'lab.order', kind: 'renal' }); p.run(2800);
  const r = p.labResults().find(l => l.kind === 'renal');
  assert.equal(r.values.creat, Math.round(p.ward.labPanel().creat));
  assert.ok(r.values.creat > 110, `the stay has damaged this kidney: ${r.values.creat}`);
  const q = scen('dka');                                           // no ward course: the body's own kidney, as before
  q.dispatch({ type: 'lab.order', kind: 'renal' }); q.run(2800);
  assert.ok(q.labResults().find(l => l.kind === 'renal').values.creat < 110);
});

test('what the learner does at the bedside still shows on top of the ward chart', () => {
  const p = scen('inf_cap');
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, capnography: true } });
  p.run(50);
  const base = { spo2: p.monitor.spo2, hr: p.monitor.hr };
  assert.notEqual(p.dispatch({ type: 'o2.mask', fio2: 0.6 }).ok, false); p.run(300);
  assert.ok(p.monitor.spo2 > base.spo2, `oxygen: ${base.spo2} -> ${p.monitor.spo2}`);
  assert.notEqual(p.dispatch({ type: 'instructor.inject', what: 'bleed', mlPerMin: 150 }).ok, false); p.run(600);   // 1.5 L in 10 min: the tachycardic phase, not exsanguination
  assert.ok(p.monitor.hr > base.hr, `a bleed on top of the stay: ${base.hr} -> ${p.monitor.hr}`);
  assert.ok(p.monitor.hr <= 210 && p.monitor.rr <= 60, `still a body: HR ${p.monitor.hr}, RR ${p.monitor.rr}`);
  assert.ok(p.monitor.sbp < p.ward.vitals().sbp, 'the pressure fell below the chart');
});

test('an arrest hands the bedside back to the physiology, and the cuff keeps a pressure the learner saw', () => {
  const p = scen('inf_pyelo');
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true } });
  p.run(50);
  const chartSbp = p.ward.vitals().sbp;
  p.dispatch({ type: 'nibp.cycle' });
  assert.notEqual(p.dispatch({ type: 'instructor.inject', what: 'vf' }).ok, false); p.run(100);
  assert.equal(p.bedside.chart, false, 'no chart values while the heart is not perfusing');
  assert.equal(p.monitor.rhythm, 'VF');
  assert.ok(Math.abs(p.monitor.sbp - chartSbp) <= 10, `the last cuff reading is the chart's (${p.monitor.sbp} vs ${chartSbp})`);
});

test('a case with no ward course is untouched: the bedside is the physiology itself', () => {
  for (const id of ['hemorrhage', 'stemi_vf', 'dka']) {
    const p = scen(id); p.run(100);
    const b = p.bedside;
    assert.equal(b.chart, false);
    assert.equal(b.hr, p.circ.hr); assert.equal(b.sbp, p.circ.sbp); assert.equal(b.rr, p.resp.rr);
    assert.equal(b.sao2, p.resp.sao2); assert.equal(b.etco2, p.capno); assert.equal(b.temp, p.therm.tc);
  }
});

test('the clinical scores count the patient on the chart, confusion included', () => {
  const p = scen('inf_cap');
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, capnography: true, tempProbe: true } });
  p.dispatch({ type: 'nibp.cycle' }); p.run(30);
  assert.equal(p.ward.vitals().alert, false, 'the chart says confused');
  const s = scores(p), c = curb65(p);
  assert.equal(s.gcs, 14, 'new confusion');
  assert.ok(s.news2 >= 7, `NEWS2 ${s.news2}: an urgent response (REF rcp2017)`);
  assert.ok(s.qsofa >= 2, `qSOFA ${s.qsofa}: positive (REF singer2016)`);
  assert.ok(c.crb65 >= 3, `CRB-65 ${c.crb65}: severe pneumonia (REF lim2003)`);
  const q = scen('dka');                                           // no ward course: the body's own consciousness, as before
  q.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, tempProbe: true } });
  q.dispatch({ type: 'nibp.cycle' }); q.run(30);
  assert.equal(q.ward, null, 'the DKA case has no ward course');
  assert.equal(scores(q).gcs, 15);
});

test('the heart on the echo beats at the rate the bedside shows', async () => {
  const { echoState } = await import('../src/engine/echo.js');
  const p = scen('inf_esbl'); p.run(20);
  assert.equal(Math.round(echoState(p).hr), p.ward.vitals().hr);
  const q = scen('echo_tamponade'); q.run(20);
  assert.equal(Math.round(echoState(q).hr), Math.round(q.circ.hr));
});

test('a ward order is followed over the rounds of the stay, not over five bedside minutes', () => {
  const run = (steps) => {
    const p = scen('inf_cap'), reports = [], w = new EffectWatcher(r => reports.push(r));
    p.dispatch({ type: 'ward.advance', hours: 8 });
    const before = readWard(p);
    assert.ok(before.hr > 100 && before.lactate > 2, `still ill at hour 8: ${JSON.stringify(before)}`);
    for (const d of ['ceftriaxone', 'clarithromycin']) assert.notEqual(p.dispatch({ type: 'ward.rx.start', drug: d, route: 'iv' }).ok, false);
    w.watch({ type: 'ward.rx.start', drug: 'ceftriaxone', route: 'iv' }, { ok: true }, p, 'Ceftriaxone + clarithromycin');
    w.tick(p);
    assert.deepEqual(reports, [], 'nothing is claimed before a round has passed');
    for (const st of steps) { p.dispatch({ type: 'ward.advance', hours: st }); w.tick(p); }
    return { p, reports, before };
  };
  assert.deepEqual([...WARD_CHECKS], [4, 8, 24]);

  const { reports, before } = run([4, 4, 16]);
  const line = reports.at(-1);
  assert.ok(line, 'the stay reports on the order');
  assert.equal(line.at, undefined, 'not on the bedside clock');
  assert.equal(line.atH, 24, 'stamped with the hours that really passed');
  assert.equal(line.label, 'Ceftriaxone + clarithromycin');
  assert.ok(line.changes.every(c => ['hr', 'map', 'spo2', 'rr', 'temp', 'lactate'].includes(c.k)), JSON.stringify(line.changes));
  const lac = line.changes.find(c => c.k === 'lactate');
  assert.ok(lac && lac.dir < 0 && lac.from === before.lactate, `adequate cover brings the lactate down: ${JSON.stringify(lac)}`);

  // the learner may advance a whole day in one step: the line must read the same, never a 24 h change labelled +4 h
  const jump = run([24]).reports.at(-1);
  assert.equal(jump.atH, 24);
  assert.deepEqual(jump.changes, line.changes, 'the same stay reports the same change however it was advanced');
});

test('an order that moves the chart at once is measured from before it, not after', () => {
  const p = scen('inf_pyelo'), reports = [], w = new EffectWatcher(r => reports.push(r));
  p.dispatch({ type: 'ward.advance', hours: 6 });
  w.tick(p);                                                             // the watcher has seen the chart at this hour
  const before = readWard(p);
  assert.notEqual(p.dispatch({ type: 'ward.order', what: 'fluids30' }).ok, false);
  const after = readWard(p);
  assert.ok(after.map > before.map + 5, `fluids lift the pressure the moment they are ordered: ${before.map} -> ${after.map}`);

  w.watch({ type: 'ward.order', what: 'fluids30' }, { ok: true }, p, 'Crystalloid');
  p.dispatch({ type: 'ward.advance', hours: 24 }); w.tick(p);
  const line = reports.at(-1);
  assert.ok(line, 'the order is reported');
  const map = line.changes.find(c => c.k === 'map');
  assert.ok(map, `the pressure is among the changes: ${JSON.stringify(line.changes)}`);
  assert.equal(map.from, before.map, 'measured from the chart as it was BEFORE the order, not after it');
  assert.notEqual(map.from, after.map, 'otherwise the order hides its own immediate effect');
});

test('a bedside action during a stay keeps the bedside clock', () => {
  const p = scen('inf_cap'), reports = [], w = new EffectWatcher(r => reports.push(r));
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, capnography: true } });
  w.tick(p);
  w.watch({ type: 'o2.mask', fio2: 0.85, seal: 0.9 }, { ok: true }, p, 'Mask oxygen');
  p.run(300); w.tick(p);
  assert.ok(reports.length, 'the bedside action is still followed at the bedside');
  assert.ok(reports.every(r => r.atH == null && r.at != null), `in seconds, not hours: ${JSON.stringify(reports.map(r => [r.at, r.atH]))}`);
});
