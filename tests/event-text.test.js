// What was done, in words (src/web/event-text.js): the action log, the instructor's feed, the team's read-back and the debrief
// timeline all read it. They used to show the engine's own codes for some events ("lab.order", "cath_lab", "fl_platelets"
// after a massive transfusion pack), and a rate of infusion without its unit ("8.000 /min").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document ??= { documentElement: {} };                 // setLang() sets the page language
const { setLang, num, pair, unitName } = await import('../src/web/i18n.js');
const { eventText, infusionRate } = await import('../src/web/event-text.js');
const { DRUG_UI } = await import('../src/web/drug-menu.js');
const { Patient, EVENT_TYPES, INJECTS, REMOVABLE } = await import('../src/engine/patient.js');
const { DRUGS } = await import('../src/engine/drugs.js');
const { LAB_KINDS } = await import('../src/engine/labs.js');
const { ABX, ABX_KEYS, SAMPLE_KINDS, WARD_ORDERS } = await import('../src/engine/infection.js');
const { ECHO_VIEWS, ECHO_MEASURES, ECHO_REPORT } = await import('../src/engine/echo.js');
const { SEGMENTS } = await import('../src/engine/ett.js');
const { SITES } = await import('../src/engine/surgical.js');
const { SCENARIOS } = await import('../src/engine/scenarios.js');

const each = (k, values, more = {}) => values.map(v => ({ ...more, [k]: v }));
const MONITORS = ['ecgLeads', 'spo2Probe', 'nibp', 'aline', 'capnography', 'tempProbe'];
/** Every kind of event the engine accepts, with the values it may carry. */
const EVENTS = {
  'drug.bolus': Object.keys(DRUGS).flatMap(d => (DRUGS[d].routes || ['iv']).map(route => ({ drug: d, amount: 2.5, route }))), 'drug.infusion': each('drug', Object.keys(DRUGS), { rate: 0.25 }), 'drug.stop': each('drug', Object.keys(DRUGS)),
  'bicarb.bolus': [{ mEq: 50 }], 'fluid.bolus': [{ volumeL: 0.5, minutes: 10 }, ...each('fluid', ['balanced', 'saline', 'saline3', 'glucose5'], { volumeL: 0.25, minutes: 7.5 })], 'blood.transfuse': each('kind', ['prbc', 'whole', 'ffp', 'platelets', 'cryo']),
  'bleed.set': [{ mlPerMin: 120 }], 'order': each('what', ['aspirin', 'call_help', 'cath_lab', 'declare_cico', 'ecg12', 'temperature_control', 'troponin']), 'airway.set': each('device', ['none', 'chin_lift', 'jaw_thrust', 'opa', 'sga']),
  'position.set': each('headUp', [true, false]), 'airway.intubate': [{}, { scope: 'direct', depthCm: 21.5 }, { scope: 'video', depthCm: 23 }], 'vent.set': [{ settings: { mode: 'spont' } }, { settings: { mode: 'none' } }, { settings: { fio2: 0.45 } }, { settings: { mode: 'ctrl', rate: 14, vt: 452.4, fio2: 0.5, peep: 5, seal: 0.97 } }],
  'o2.mask': [{ fio2: 0.21, seal: 0.5 }, { fio2: 0.85, seal: 0.9 }], 'apox.set': [{ on: true }, { on: false }], 'monitor.attach': [{ items: Object.fromEntries(MONITORS.map(k => [k, true])) }, { items: { aline: false } }],
  'cpr.start': [{ mode: 'manual' }, { mode: 'auto' }, { mode: 'auto', opts: { ratio: '30:2', rate: 110, depth: 5.5 } }, { mode: 'auto', opts: { ratio: 'continuous' } }], 'cpr.surface': each('surface', ['hard', 'soft']), 'defib.setEnergy': [{ energy: 200 }], 'defib.mode': each('mode', ['async', 'sync']),
  'procedure.needle_decompression': [{}, ...['L', 'R'].flatMap(side => Object.keys(SITES).map(site => ({ side, site, needleMm: 80 })))], 'procedure.chest_tube': [{ side: 'L', fr: 28 }, { side: 'R' }], 'procedure.cricothyroidotomy': [{}, ...each('technique', ['scalpel_bougie', 'cannula'])],
  'exam.neck': [{}, ...each('method', ['palpation', 'ultrasound'])], 'airway.tube_adjust': [{ cm: 2 }, { cm: -1.5 }], 'bronch.suction': each('where', SEGMENTS), 'thermal.device': [{ target: null }, { target: 36 }, { target: 38, maxWatts: 50 }], 'thermal.cover': [{ factor: 0.5 }], 'thermal.ambient': [{ c: 24 }],
  'echo.view': each('view', ECHO_VIEWS, { quality: 0.8 }), 'echo.measure': each('what', ECHO_MEASURES, { value: 21.5 }), 'echo.report': Object.entries(ECHO_REPORT).flatMap(([k, v]) => each(k, v)).concat({ rap: null, lv: 'hypokinetic' }),
  'ward.advance': [{ hours: 4 }], 'ward.sample': each('kind', SAMPLE_KINDS), 'ward.rx.start': ABX_KEYS.flatMap(d => ABX[d].routes.flatMap(route => [{ drug: d, route }, { drug: d, route, dose: 'high' }])), 'ward.rx.stop': each('drug', ABX_KEYS), 'ward.order': each('what', WARD_ORDERS),
  'lab.order': each('kind', LAB_KINDS), 'instructor.inject': INJECTS.map(what => ({ what, ...(what === 'bleed' ? { mlPerMin: 250 } : what === 'tension_ptx' ? { side: 'R' } : what === 'marker' ? { text: 'look here' } : {}) })),
  'team.order': [{ id: 1, act: { type: 'drug.bolus', drug: 'epinephrine', amount: 1000 } }, { id: 2, act: { type: 'lab.order', kind: 'abg' } }, { id: 3, act: { type: 'defib.shock' } }, { id: 4, act: { type: 'blood.transfuse', kind: 'platelets' } }], 'team.confirm': [{ id: 1 }], 'team.correct': [{ id: 1 }],
  'pacing.set': [{ on: true, rate: 80, mA: 70 }, { on: false }], 'procedure.arterial_line': each('us', [true, false]), 'procedure.central_line': each('site', ['ijv', 'scv', 'fem'], { us: true }), 'vaporizer.set': each('agent', ['sevoflurane', 'isoflurane', 'desflurane'], { percent: 2.5 }), 'n2o.set': [{ percent: 50 }],
  'niv.set': [{ mode: 'off' }, { mode: 'cpap', epap: 7.5, fio2: 0.4 }, { mode: 'bipap', ipap: 12, epap: 5, fio2: 0.4 }, { mode: 'hfno', flow: 50, fio2: 0.6 }], 'procedure.vagal': each('technique', ['standard', 'modified']), 'neuraxial.spinal': [{ amount: 12.5 }], 'neuraxial.epidural': [{ action: 'test' }, { action: 'topup', volumeMl: 7.5 }],
  'equipment.remove': [{ items: [...REMOVABLE] }], 'patient.talk': each('how', ['wake', 'reassure']), 'cpr.compress': [{ depth: 5 }], 'note': [{ text: 'x' }],
};
const SILENT = new Set(['note', 'cpr.compress', 'team.confirm']);        // they leave no line of their own
const all = () => EVENT_TYPES.flatMap(type => (EVENTS[type] || [{}]).map(x => ({ type, ...x })));
const patient = () => new Patient({ ...SCENARIOS.inf_cap.spec }, { seed: 3, scenario: SCENARIOS.inf_cap });
/** the engine's own words: lab.order, cath_lab, wd_o_labs */
const CODE = /\b[a-z][a-z0-9]*[._][a-z][a-z0-9_.]*\b|undefined|null|NaN|\[object/;

test('every event the engine accepts is put into words, in both languages', () => {
  const p = patient(); let n = 0;
  for (const type of Object.keys(EVENTS)) assert.ok(EVENT_TYPES.includes(type), `${type} is not an event of the engine`);
  for (const ev of all()) {
    const refused = patient().dispatch(ev)?.error || '';                // the samples have to be events the engine takes, or this test proves nothing
    assert.doesNotMatch(refused, /invalid|must be|required|unknown/, `${JSON.stringify(ev)}: ${refused}`);
    for (const lang of ['en', 'fr']) {
      setLang(lang); const s = eventText(ev, p); n++;
      if (SILENT.has(ev.type)) { assert.ok(!s, `${ev.type} says "${s}"`); continue; }
      assert.ok(typeof s === 'string' && s.trim().length > 1, `${lang} ${JSON.stringify(ev)}: nothing to read`);
      assert.doesNotMatch(s, CODE, `${lang} ${JSON.stringify(ev)}: "${s}"`);
      if (lang === 'fr') { assert.doesNotMatch(s, /\d\.\d/, `decimal point in French: "${s}"`); assert.doesNotMatch(s, /[^\s\u00a0\d]:(\s|$)/, `no space before the colon: "${s}"`); }
    }
  }
  setLang('en'); assert.ok(n > 900, `only ${n} lines read`);
});

test('an order the interface can send has its own words', () => {
  const dir = new URL('../src/web/', import.meta.url), sent = new Set();
  for (const f of fs.readdirSync(dir, { recursive: true }).filter(x => x.endsWith('.js'))) for (const m of fs.readFileSync(new URL(f.replaceAll('\\', '/'), dir), 'utf8').matchAll(/type: 'order', what: '(\w+)'/g)) sent.add(m[1]);
  assert.ok(sent.size >= 7, [...sent].join(' '));
  for (const what of sent) for (const lang of ['en', 'fr']) { setLang(lang); assert.doesNotMatch(eventText({ type: 'order', what }), /^(Order|Ordre)/, `${what} falls back on its code in ${lang}`); }
  setLang('en'); assert.equal(eventText({ type: 'order', what: 'call_surgeon' }), 'Order: call surgeon', 'an order from elsewhere is still readable');
});

test('an infusion reads in the unit it was set in, for this patient', () => {
  const p = patient(); let n = 0;
  for (const it of DRUG_UI.flatMap(g => g.items).filter(i => i.inf)) for (const v of [it.inf.def, it.inf.step]) {
    n++; assert.equal(infusionRate(it.k, it.inf.toEngine(v, p.body), p.body), `${v} ${it.inf.unit}`, it.k);
  }
  assert.ok(n >= 20);
  assert.equal(infusionRate('epinephrine', 4, null), '4 mcg/min', 'without a weight: what the engine keeps');
  setLang('fr'); assert.equal(eventText({ type: 'drug.infusion', drug: 'norepinephrine', rate: 0.1 * p.body.weightKg }, p), 'Noradrénaline, perfusion 0,1 mcg/kg/min'); setLang('en');
});

test('a ward round is dated by the hour it led to, however late the line is read', () => {
  const p = patient(); for (const hours of [4, 12, 24]) p.dispatch({ type: 'ward.advance', hours });
  const said = p.log.filter(e => e.type === 'ward.advance').map(e => eventText(e, p));
  assert.equal(new Set(said.map(s => s.match(/\((.*)\)/)[1])).size, 3, said.join(' | '));       // a resumed case gave all three lines the last hour
  assert.match(said[0], /Day 1, 12/); assert.match(said[2], /Day 3, 00/);
});

test('numbers and labels follow the language of the screen', () => {
  setLang('en'); assert.deepEqual([num(0.625), num(37, 1), num('1.5'), num(null), num(NaN), num(''), pair('pH', num(7.4, 2)), unitName('units')], ['0.625', '37.0', '1.5', '-', '-', '-', 'pH: 7.40', 'units']);
  setLang('fr'); assert.deepEqual([num(0.625), num(37, 1), num('1.5'), pair('pH', num(7.4, 2)), unitName('units'), unitName('mg')], ['0,625', '37,0', '1,5', 'pH\u00a0: 7,40', 'unités', 'mg']);
  setLang('en');
});
