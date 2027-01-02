// Random learners against the engine, on fixed seeds so a failure can be reproduced. Not a clinical check: it asserts only what
// must hold whatever anyone does — nothing throws, every number stays finite and possible, the monitor never shows a reading a
// monitor could not show, and the case still replays to the same state. It found a cuff reading of 2/-3 mmHg on a failing
// circulation, and that an event carrying a value JSON cannot write was applied as it arrived but logged as null.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Patient, replay, EVENT_TYPES, INJECTS, REMOVABLE } from '../src/engine/patient.js';
import { SCENARIOS, scoreSession } from '../src/engine/scenarios.js';
import { DRUGS } from '../src/engine/drugs.js';
import { LAB_KINDS } from '../src/engine/labs.js';
import { ABX, ABX_KEYS, SAMPLE_KINDS, WARD_ORDERS } from '../src/engine/infection.js';
import { ECHO_VIEWS, ECHO_MEASURES, ECHO_REPORT } from '../src/engine/echo.js';
import { SEGMENTS } from '../src/engine/ett.js';
import { scores, ecg12, riskScores } from '../src/engine/clinical.js';
import { mechanics } from '../src/engine/mechanics.js';

/** The monitor shows a number a monitor could show. */
const RANGE = { hr: [0, 350], spo2: [0, 100], sbp: [0, 400], dbp: [0, 300], map: [0, 350], etco2: [0, 200], rr: [0, 80], temp: [5, 46] };
const UNIT = { mg: 200, mcg: 1500, units: 5000, mmol: 20, g: 20, mL: 120 };
const DRUG_KEYS = Object.keys(DRUGS);

function learner(seed) {
  let s = seed >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)], R = (a, b, d = 1) => +(a + rnd() * (b - a)).toFixed(d), chance = (p) => rnd() < p;
  const mk = (type) => { const d = pick(DRUG_KEYS); switch (type) {
    case 'drug.bolus': return { drug: d, amount: R(0.1, UNIT[DRUGS[d].unit] ?? 10, 2) * (chance(0.05) ? 20 : 1), ...(chance(0.2) ? { route: pick(['iv', 'im', 'regional', 'neb']) } : {}) };
    case 'drug.infusion': return { drug: d, rate: R(0, 3, 3) }; case 'drug.stop': return { drug: d }; case 'bicarb.bolus': return { mEq: R(1, 200) };
    case 'fluid.bolus': return { fluid: pick(['balanced', 'saline', 'saline3', 'glucose5']), volumeL: R(0.01, 0.5, 2), minutes: R(0.5, 60) }; case 'blood.transfuse': return { kind: pick(['prbc', 'whole', 'ffp', 'platelets', 'cryo']) };
    case 'bleed.set': return { mlPerMin: R(0, 900) }; case 'order': return { what: pick(['aspirin', 'call_help', 'cath_lab', 'ecg12', 'troponin']) }; case 'airway.set': return { device: pick(['none', 'chin_lift', 'jaw_thrust', 'opa', 'sga', 'ett']) };
    case 'position.set': return { headUp: chance(0.5) }; case 'airway.intubate': return { scope: pick(['direct', 'video']), depthCm: R(12, 32) };
    case 'vent.set': return { settings: { mode: pick(['ctrl', 'ctrl', 'spont']), rate: R(0, 60), vt: R(0, 900), fio2: R(0.21, 1, 2), peep: R(0, 25) } }; case 'o2.mask': return { fio2: R(0.1, 1, 2), seal: R(0, 1, 2) }; case 'apox.set': return { on: chance(0.7) };
    case 'monitor.attach': return { items: { [pick(['ecgLeads', 'spo2Probe', 'nibp', 'aline', 'capnography', 'tempProbe'])]: chance(0.85) } };
    case 'cpr.start': return { mode: pick(['manual', 'auto']), opts: { ratio: pick(['30:2', 'continuous']), rate: R(40, 200), depth: R(0, 10) } }; case 'cpr.compress': return { depth: R(0, 10) }; case 'cpr.surface': return { surface: pick(['hard', 'soft']) };
    case 'defib.setEnergy': return { energy: R(50, 360) }; case 'defib.mode': return { mode: pick(['async', 'sync']) };
    case 'procedure.needle_decompression': return chance(0.1) ? {} : { side: pick(['L', 'R']), site: pick(['mcl2', 'mal5', 'aal5']), needleMm: R(20, 150, 0) }; case 'procedure.chest_tube': return { side: pick(['L', 'R']), fr: R(12, 40, 0) };
    case 'procedure.cricothyroidotomy': return { technique: pick(['scalpel_bougie', 'cannula']) }; case 'exam.neck': return { method: pick(['palpation', 'ultrasound']) };
    case 'airway.tube_adjust': return { cm: R(-5, 5) || 1 }; case 'bronch.suction': return { where: pick(SEGMENTS) }; case 'thermal.device': return { target: pick([null, 30, 33, 36, 38, 42]) }; case 'thermal.cover': return { factor: R(0.1, 2) }; case 'thermal.ambient': return { c: R(-10, 50) };
    case 'echo.view': return { view: pick(ECHO_VIEWS), quality: R(0, 1, 2) }; case 'echo.measure': return { what: pick(ECHO_MEASURES), value: R(0, 100) }; case 'echo.report': return Object.fromEntries(Object.entries(ECHO_REPORT).map(([k, v]) => [k, pick(v)]));
    case 'ward.advance': return { hours: Math.ceil(rnd() * 24) }; case 'ward.sample': return { kind: pick(SAMPLE_KINDS) }; case 'ward.rx.start': { const a = pick(ABX_KEYS); return { drug: a, route: pick(ABX[a].routes), dose: pick(['std', 'high']) }; }
    case 'ward.rx.stop': return { drug: pick(ABX_KEYS) }; case 'ward.order': return { what: pick(WARD_ORDERS) }; case 'lab.order': return { kind: pick(LAB_KINDS) };
    case 'instructor.inject': { const w = pick(INJECTS); return { what: w, ...(w === 'bleed' ? { mlPerMin: R(20, 1000) } : w === 'tension_ptx' ? { side: pick(['L', 'R']) } : w === 'marker' ? { text: 'x' } : {}) }; }
    case 'team.order': return { id: Math.ceil(rnd() * 5), act: { type: 'drug.bolus', ...mk('drug.bolus') } }; case 'team.confirm': case 'team.correct': return { id: Math.ceil(rnd() * 5) };
    case 'pacing.set': return { on: chance(0.7), rate: R(30, 180), mA: R(0, 200) }; case 'procedure.arterial_line': return { us: chance(0.5) }; case 'procedure.central_line': return { site: pick(['ijv', 'scv', 'fem']), us: chance(0.5) };
    case 'vaporizer.set': return { agent: pick(['sevoflurane', 'isoflurane', 'desflurane']), percent: R(0, 8) }; case 'n2o.set': return { percent: R(0, 70) };
    case 'niv.set': { const e = R(0, 15); return { mode: pick(['off', 'cpap', 'bipap', 'hfno']), epap: e, ipap: e + R(0, 15), fio2: R(0.21, 1, 2), flow: R(0, 70) }; }
    case 'procedure.vagal': return { technique: pick(['standard', 'modified']) }; case 'neuraxial.spinal': return { amount: R(2, 25) }; case 'neuraxial.epidural': return chance(0.4) ? { action: 'test' } : { action: 'topup', volumeMl: R(1, 25) };
    case 'equipment.remove': return { items: [pick(REMOVABLE)] }; case 'patient.talk': return { how: pick(['wake', 'reassure']) }; case 'note': return { text: 'n' }; default: return {}; } };
  return { rnd, pick, R, chance, mk };
}
const finite = (o, where, path = '', d = 0) => { if (!o || d > 3) return; for (const [k, v] of Object.entries(o)) { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${path}${k} is ${v}`); else if (v && typeof v === 'object' && !Array.isArray(v)) finite(v, where, path + k + '.', d + 1); } };

const ids = Object.keys(SCENARIOS);
/** One case: a random patient, a random run of events, checked as it goes. Returns how many events it dispatched. */
function play(seed, idx) {
  const L = learner(seed), id = idx % 4 === 0 ? null : ids[idx % ids.length], sc = id ? SCENARIOS[id] : null;
  let spec = sc ? { ...sc.spec } : {};
  if (!sc || L.chance(0.5)) { for (;;) { spec = { ...(sc?.spec ?? {}), sex: L.pick(['M', 'F']), age: L.R(18, 100, 0), heightCm: L.R(140, 210, 0), weightKg: L.R(35, 250, 0) }; const b = spec.weightKg / (spec.heightCm / 100) ** 2; if (b >= 15 && b <= 65) break; } }
  const p = new Patient(spec, { seed, scenario: sc }), where = `case ${id} seed ${seed}`;
  const types = EVENT_TYPES.filter(x => (x.startsWith('ward.') ? !!p.ward : true));
  for (let i = 0; i < 26; i++) {
    const type = L.pick(types);
    const r = p.dispatch({ type, ...L.mk(type) });
    assert.equal(typeof r?.ok, 'boolean', `${where}: ${type} gave no answer`);
    p.run(L.chance(0.1) ? L.R(60, 300) : L.R(0.1, 25));
    const m = p.monitor;
    for (const [k, [lo, hi]] of Object.entries(RANGE)) if (m[k] != null) assert.ok(m[k] >= lo && m[k] <= hi, `${where}: the monitor shows ${k} ${m[k]}`);
    if (m.sbp != null) assert.ok(m.dbp <= m.sbp, `${where}: the monitor shows ${m.sbp}/${m.dbp}`);
    if (i % 5 === 0) { finite(p.snapshot(), where + ' snapshot'); finite(p.bedside, where + ' bedside'); finite(scores(p), where + ' scores'); finite(riskScores(p, {}), where + ' risk'); const q = mechanics(p); if (q) finite(q, where + ' mechanics'); const e = ecg12(p); finite({ rate: e.rate, qrs: e.qrs, qtc: e.qtc }, where + ' ECG'); }
  }
  for (const l of p.labs) finite(l.values, `${where}: ${l.kind}`);
  const until = +p.t.toFixed(3);
  const q = replay({ spec: p.spec, seed, scenario: id, log: JSON.parse(JSON.stringify(p.log)), until }, SCENARIOS);
  assert.equal(q.stateHash(), p.stateHash(), `${where}: the case did not replay to the same state`);
  if (sc?.score) { const sx = scoreSession(p); assert.ok(sx.pct >= 0 && sx.pct <= 100.0001, `${where}: score ${sx.pct}`); for (const it of sx.items) assert.ok(it.points >= -1e-9 && it.points <= it.weight + 1e-9, `${where}: ${it.id} scored ${it.points} of ${it.weight}`); }
  return p.log.length;
}

test('whatever a learner does, the engine holds: finite values, a monitor that could show them, and the same replay', () => {
  let n = 0; for (let i = 0; i < 48; i++) n += play(1_000_003 * (i + 1), i);
  assert.ok(n > 1000, `only ${n} events`);
});

test('the cuff never reports a pressure a cuff could not measure, however bad the circulation', () => {
  let shown = 0, none = 0;
  for (const id of ['anaphylaxis', 'mh_crisis', 'hemorrhage', 'stemi_vf']) for (let seed = 1; seed <= 12; seed++) {
    const p = new Patient({ ...SCENARIOS[id].spec }, { seed, scenario: SCENARIOS[id] });
    p.dispatch({ type: 'monitor.attach', items: { nibp: true } });
    for (let k = 0; k < 14; k++) {
      p.run(40); p.dispatch({ type: 'nibp.cycle' }); p.run(1);                 // as the screen shows it: the numbers are written at the next step
      const m = p.monitor; if (m.sbp == null) { none++; continue; }
      shown++;
      assert.ok(m.sbp >= 0 && m.dbp >= 0, `${id} seed ${seed}: ${m.sbp}/${m.dbp}`);
      assert.ok(m.dbp <= m.sbp, `${id} seed ${seed}: ${m.sbp}/${m.dbp}`);
      assert.ok(m.map >= m.dbp && m.map <= m.sbp, `${id} seed ${seed}: mean ${m.map} of ${m.sbp}/${m.dbp}`);
    }
  }
  assert.ok(shown > 400, `only ${shown} readings`); assert.equal(none, 0);
});

test('an event is applied exactly as it is written down, so an honest case always verifies', () => {
  const p = new Patient({ sex: 'M', age: 50, heightCm: 175, weightKg: 80 }, { seed: 7 });
  p.dispatch({ type: 'thermal.ambient', c: NaN });                    // a field left empty in a browser
  p.dispatch({ type: 'o2.mask', fio2: 0.8, seal: undefined });
  p.dispatch({ type: 'note', text: 'ok', extra: () => 1 });
  p.run(30);
  assert.deepEqual(p.log.map(e => { const { t, ...r } = e; return r; }), [{ type: 'thermal.ambient', c: null }, { type: 'o2.mask', fio2: 0.8, spo2Before: p.log[1].spo2Before }, { type: 'note', text: 'ok' }]);
  const q = replay({ spec: p.spec, seed: 7, scenario: null, log: JSON.parse(JSON.stringify(p.log)), until: +p.t.toFixed(3) }, SCENARIOS);
  assert.equal(q.stateHash(), p.stateHash());
  const cyc = { type: 'note', text: 'x' }; cyc.self = cyc;
  assert.equal(p.dispatch(cyc).ok, false, 'an event that cannot be written down is refused');
  assert.equal(p.log.length, 3, 'and is not logged');
});
