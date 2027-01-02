// DOM user interface: scenario/patient setup, intervention panels, event log, trends, teaching overlay, debrief. No framework.
import { t, getLang, setLang, drugName, rhythmName, scenarioText, critName, errText, detailText, resultText } from './i18n.js';
import { SPEEDS } from './sim.js';
import { DRUGS, CALCIUM } from '/engine/drugs.js';
import { FORCED_AIR_W } from '/engine/thermal.js';
import { fluidVolumeMl } from '/engine/infection.js';
import { Coach, levelPicker, levelChip, loadLevel, helpUsed } from './coach.js';
import { dockTarget, guideTarget, tabOfEvents, controlOf, criterionControl, TAB_OF_EVENT, CRITERION_EVENT } from './dock-hint.js';
import { bmiOf, bmiClass, bodyProblem } from '/engine/anthropometrics.js';
import { SKIN_TONES } from './gl/body.js';
import { CAMERAS } from './scene.js';
import { PROCEDURES, PARAMS, Guide, SKILL_CASE, equipmentOf, hasEquipment } from './procedures.js';
import { injectionPlan, injectionPhases } from './injection.js';
import { icon, stepIcon } from './icons.js';
import { TOOLS } from './handson.js';
import { faults } from './handson-eval.js';
import { WardView, wardClock, abxName } from './ward.js';
import { EffectWatcher } from './effects.js';
import { monitorOnset } from './onset.js';
import { REFERENCES } from '/engine/references.js';
import { mechanics, waveAt } from '/engine/mechanics.js';
import { LAB_KINDS, RANGES as LAB_RANGES } from '/engine/labs.js';
import { SCENARIOS } from '/engine/scenarios.js';
import { buildTimeline, keyActionTimes, wardKeyTimes } from '/engine/timeline.js';
import { makeResizable } from './resize.js';
import { prebrief, pearls, reflect, calibrationCard, momentsList } from './debrief-ui.js';
import { ANTS_CATEGORIES } from '/engine/debrief.js';
import { criterionWatcher, missedOf, backTo } from '/engine/practice.js';
import { whyOf, sourceOf, shortCite } from './why.js';
import { CARDS, cardOf, cardText, cardsOpened, NOTE as CARD_NOTE } from './crisis-cards.js';
import { measured, noteWords } from './note-text.js';
import { LiveConsole } from './live.js';
import { procExtra, pacingExtra, ordersExtra, scoresTick, fluidsExtra, showEcg12, vaporizerExtra, volTick, nivExtra, signsTick } from './panels2.js';
import { TEAM_ACTS } from '/engine/team.js';
import { SBAR } from '/engine/debrief.js';
import { AREAS, loadProgress, recordProgress, clearProgress, levelOf, profileOf, achievementsOf, dueOf, missedIn, missedLast } from './progress.js';
import { pupilFinding, pupilTargets } from './pupils.js';
import { cprBar, CQ, SCALE } from './cpr-bar.js';
import { PhoneUI } from './phone.js';
import { seenRhythm, vitalAlarms } from './vitals-strip.js';
import { Speaker, auscultation } from './voice.js';
import { BodySound } from './body-sound.js';
import { scores as clinicalScores } from '/engine/clinical.js';
import { el, SVG_NS } from './dom.js';
export { el };   // other modules take the helper from here

/** Skills training: the case each procedure is practised on (the condition that makes the procedure meaningful). */
/** Instruments on the table besides the ones the procedure needs: choosing the right one is part of the skill. */
const DISTRACTORS = ['scalpel', 'syringe', 'tourniquet', 'bougie', 'forcepsGauze'];
/** Start-screen views that start a case, so the patient chooser is shown beside them. */
const PLAYABLE = new Set(['lab', 'skills', 'resus', 'chal', 'echo', 'infect', 'instructor']);
/** icon of a guided step's callout, from its first engine event (icons.js) */
const FX_ICON = { 'vent.set': 'vent', 'o2.mask': 'oxygen', 'apox.set': 'oxygen', 'monitor.attach': 'monitor', 'nibp.cycle': 'monitor', 'drug.bolus': 'syringe', 'drug.infusion': 'drug', 'fluid.bolus': 'drug',
  'iv.access': 'ivCannula', 'io.access': 'ivCannula', 'exam.chest': 'steth', 'exam.pocus': 'probe', 'exam.neck': 'hand', 'order': 'talk', 'airway.set': 'airway', 'airway.intubate': 'airway', 'airway.tube_adjust': 'airway',
  'bronch.insert': 'airway', 'bronch.suction': 'airway', 'bronch.remove': 'airway', 'position.set': 'bed', 'cpr.start': 'cpr', 'cpr.stop': 'cpr', 'defib.pads': 'defibPadRight', 'defib.charge': 'bolt', 'defib.shock': 'bolt',
  'defib.setEnergy': 'bolt', 'procedure.needle_decompression': 'syringe', 'procedure.chest_tube': 'chestDrain', 'procedure.cricothyroidotomy': 'scalpel', 'procedure.arterial_line': 'target', 'procedure.central_line': 'target',
  'procedure.ng_tube': 'target', 'procedure.urinary_catheter': 'target', 'neuraxial.spinal': 'syringe', 'neuraxial.assess': 'hand', 'lab.order': 'flask' };
const LEVELED = { resus: 'sec_resus', chal: 'sec_chal', echo: 'sec_echo', infect: 'sec_inf', skills: 'sec_skills' };   // sections that ask for the level first (value: title key)
/** Body-shape presets: a BMI inside each WHO class (WHO_BMI_CLASSES in /engine/anthropometrics.js); weight = BMI x height^2. */
const SHAPES = [['shape_under', 17.5], ['shape_normal', 22], ['shape_over', 27.5], ['shape_obese', 33], ['shape_morbid', 45]];

const L = (o) => (o ? (getLang() === 'fr' ? o.fr : o.en) ?? o.en : '');
/** Event types that already play their own hand gesture and frame the camera (see Gestures.start). */
const GESTURE_TYPES = new Set(['drug.bolus', 'bicarb.bolus', 'iv.access', 'procedure.needle_decompression', 'procedure.chest_tube', 'procedure.cricothyroidotomy', 'exam.pocus', 'exam.chest', 'exam.neck', 'airway.intubate']);

/** A touch screen without a keyboard: key names in labels only take room there. */
const TOUCH = typeof matchMedia === 'function' && !!matchMedia('(pointer: coarse)')?.matches;

const svg = (d) => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  drugs: svg('<path d="M18 2l4 4M15 5l4 4M7 13l8-8 4 4-8 8H7z"/><path d="M5 19l-3 3"/>'),
  fluids: svg('<path d="M12 3C8 9 5 12 5 15a7 7 0 0014 0c0-3-3-6-7-12z"/>'),
  airway: svg('<path d="M12 3v8M12 11c-2 0-3-1-4-1-3 1-5 5-5 9 0 1 1 2 2 2 3 0 5-1 6-4M12 11c2 0 3-1 4-1 3 1 5 5 5 9 0 1-1 2-2 2-3 0-5-1-6-4"/>'),
  cpr: svg('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  proc: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
  orders: svg('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h6"/>'),
  guide: svg('<path d="M4 6h2M4 12h2M4 18h2M9 6h11M9 12h11M9 18h7"/><path d="M3.5 6.5l1 1 2-2"/>'),
};
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const round = (x, step) => Math.round(x / step) * step;
const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '-');
/** Wrap every numeric field in [-][value][+]. The input stays first in the DOM, so a surrounding <label> still targets it. */
function stepify(root) {
  for (const inp of root.querySelectorAll('input[type=number]')) {
    if (inp.parentElement?.classList.contains('stp')) continue;
    const step = Number(inp.step) || 1, min = inp.min === '' ? -Infinity : Number(inp.min), max = inp.max === '' ? Infinity : Number(inp.max);
    const dec = (String(inp.step).split('.')[1] || '').length;
    const bump = (k) => { const v = Math.min(max, Math.max(min, (Number(inp.value) || 0) + k * step)); inp.value = v.toFixed(dec); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); };
    const w = el('div', { class: 'stp' }); inp.replaceWith(w);
    w.append(inp, el('button', { type: 'button', tabindex: '-1', 'aria-label': '-', text: '−', style: 'order:-1', onclick: () => bump(-1) }), el('button', { type: 'button', tabindex: '-1', 'aria-label': '+', text: '+', onclick: () => bump(1) }));
  }
}

/** dose table: perKg x basis weight. basis: lbm | ibw | tbw | fixed. inf: infusion units shown to the user and conversion to engine units/min. */
const DRUG_UI = [
  { g: 'g_hypnotics', items: [
    { k: 'propofol', per: 2.0, basis: 'lbm', step: 10, inf: { unit: 'mg/kg/h', def: 6, step: 0.5, toEngine: (v, b) => v * b.weightKg / 60 } },
    { k: 'etomidate', per: 0.3, basis: 'lbm', step: 1 },
    { k: 'ketamine', per: 1.5, basis: 'lbm', step: 5 },
    { k: 'midazolam', per: 0.03, basis: 'tbw', step: 0.5 },
    { k: 'dexmedetomidine', per: 0.5, basis: 'tbw', step: 5, inf: { unit: 'mcg/kg/h', def: 0.5, step: 0.1, toEngine: (v, b) => v * b.weightKg / 60 } },
  ] },
  { g: 'g_opioids', items: [
    { k: 'fentanyl', per: 1.0, basis: 'lbm', step: 25 },
    { k: 'remifentanil', per: 0.5, basis: 'lbm', step: 10, inf: { unit: 'mcg/kg/min', def: 0.15, step: 0.01, toEngine: (v, b) => v * b.lbm } },
    { k: 'naloxone', fixed: 400, step: 100 },
    { k: 'flumazenil', fixed: 200, step: 100 },
  ] },
  { g: 'g_nmb', items: [
    { k: 'rocuronium', per: 1.2, basis: 'ibw', step: 5 },
    { k: 'succinylcholine', per: 1.5, basis: 'tbw', step: 10 },
    { k: 'sugammadex', per: 4, basis: 'tbw', step: 10 },
    { k: 'neostigmine', per: 50, basis: 'tbw', step: 500 },
  ] },
  { g: 'g_vaso', items: [
    { k: 'epinephrine', fixed: 1000, step: 100, inf: { unit: 'mcg/kg/min', def: 0.05, step: 0.01, toEngine: (v, b) => v * b.weightKg } },
    { k: 'norepinephrine', fixed: 10, step: 5, inf: { unit: 'mcg/kg/min', def: 0.1, step: 0.01, toEngine: (v, b) => v * b.weightKg } },
    { k: 'phenylephrine', fixed: 100, step: 25, inf: { unit: 'mcg/kg/min', def: 0.5, step: 0.1, toEngine: (v, b) => v * b.weightKg } },
    { k: 'vasopressin', fixed: 40, step: 1, warn: true },
    { k: 'atropine', fixed: 1000, step: 100 },
    { k: 'nitroglycerin', fixed: 400, step: 100, inf: { unit: 'mcg/min', def: 10, step: 5, toEngine: (v) => v } },
  ] },
  { g: 'g_acls', items: [
    { k: 'amiodarone', fixed: 300, step: 150 },
    { k: 'lidocaine', per: 1.0, basis: 'tbw', step: 10 },
    { k: 'adenosine', fixed: 6, step: 6 },
    { k: 'calciumChloride', fixed: CALCIUM.calciumChloride.presetMmol, step: CALCIUM.calciumChloride.stepMmol, ca: CALCIUM.calciumChloride },     // mmol of elemental calcium; values set in drugs.js
    { k: 'calciumGluconate', fixed: CALCIUM.calciumGluconate.presetMmol, step: CALCIUM.calciumGluconate.stepMmol, ca: CALCIUM.calciumGluconate },
  ] },
  { g: 'g_crisis', items: [
    { k: 'epinephrine', route: 'im', fixed: 500, step: 100, label: 'IM' },
    { k: 'ephedrine', fixed: 10, step: 5 },
    { k: 'dobutamine', fixed: 250, step: 50, inf: { unit: 'mcg/kg/min', def: 5, step: 0.5, toEngine: (v, b) => v * b.weightKg } },
    { k: 'magnesium', fixed: 2, step: 0.5 },
    { k: 'dantrolene', per: 2.5, basis: 'tbw', step: 20 },
    { k: 'lipid', per: 1.5, basis: 'tbw', step: 10, max: 100, inf: { unit: 'mL/kg/min', def: 0.25, step: 0.05, toEngine: (v, b) => v * b.weightKg } },
    { k: 'hydrocortisone', fixed: 200, step: 50 },
  ] },
  { g: 'g_resp', items: [
    { k: 'salbutamol', fixed: 5, step: 2.5 },
    { k: 'terlipressin', fixed: 2, step: 1 },
    { k: 'ceftriaxone', fixed: 1000, step: 1000 },
    { k: 'ipratropium', fixed: 0.5, step: 0.25 },
    { k: 'prednisolone', fixed: 40, step: 10 },
  ] },
  { g: 'g_pacu', items: [
    { k: 'ondansetron', fixed: 4, step: 1 },
    { k: 'droperidol', fixed: 1.25, step: 0.625 },
    { k: 'dexamethasone', fixed: 8, step: 4 },
    { k: 'pethidine', fixed: 25, step: 12.5 },
  ] },
  { g: 'g_neuro', items: [
    { k: 'midazolam', route: 'im', fixed: 10, step: 2.5, label: 'IM' },
    { k: 'lorazepam', fixed: 4, step: 1 },
    { k: 'diazepam', fixed: 10, step: 2.5 },
    { k: 'levetiracetam', per: 60, basis: 'tbw', step: 250, max: 4500 },   // ESETT: 60 mg/kg, at most 4.5 g
  ] },
  { g: 'g_cardio', items: [
    { k: 'isoprenaline', fixed: 20, step: 10, inf: { unit: 'mcg/min', def: 5, step: 1, toEngine: (v) => v } },
    { k: 'esmolol', per: 0.5, basis: 'tbw', step: 5 },
    { k: 'metoprolol', fixed: 5, step: 2.5 },
    { k: 'labetalol', fixed: 20, step: 5 },
    { k: 'urapidil', fixed: 25, step: 5 },
    { k: 'aspirin', fixed: 250, step: 50 },
    { k: 'heparin', per: 70, basis: 'tbw', step: 500 },
    { k: 'morphine', fixed: 5, step: 1 },
  ] },
  { g: 'g_metab', items: [
    { k: 'glucose', fixed: 20, step: 5, inf: { unit: 'mL/h G10 %', def: 125, step: 25, toEngine: (v) => v * 0.1 / 60 } },
    { k: 'insulin', fixed: 10, step: 2, inf: { unit: 'U/kg/h', def: 0.1, step: 0.05, toEngine: (v, b) => v * b.weightKg / 60 } },
    { k: 'potassiumChloride', fixed: 10, step: 10 },
    { k: 'glucagon', route: 'im', fixed: 1, step: 0.5, label: 'IM' },
    { k: 'furosemide', fixed: 40, step: 10 },
    { k: 'tranexamicAcid', fixed: 1000, step: 500 },
  ] },
  { g: 'g_regional', items: [
    { k: 'bupivacaine', route: 'regional', per: 1.5, basis: 'tbw', step: 10, label: 'block' },
  ] },
];
/** What can be done on each part of the body (click on the patient): [label key, action, extra class]. Each action is an
 *  ordinary panel action, so it is logged, scored and replayed the same way. */
const BODY_ACTIONS = {
  rarm: (u) => [['od_iv', () => u.act({ type: 'iv.access' }, t('od_iv'))], ['px_io', () => u.act({ type: 'io.access' }, t('px_io'))],
    ['px_aline', () => u.act({ type: 'procedure.arterial_line', us: false }, t('px_aline'))], ['hs_abg', () => u.act({ type: 'lab.order', kind: 'abg' }, t('hs_abg'))],
    ['hs_press', () => u.act({ type: 'bleed.control' }, t('hs_press')), 'danger'], ['tab_drugs', () => u.openTab('tab_drugs'), 'ghost'], ['tab_fluids', () => u.openTab('tab_fluids'), 'ghost']],
  larm: (u) => [['od_nibp', () => { u.act({ type: 'monitor.attach', items: { nibp: true } }); u.act({ type: 'nibp.cycle' }, t('od_nibp')); }],
    ['od_spo2', () => u.act({ type: 'monitor.attach', items: { spo2Probe: true } }, t('od_spo2'))], ['od_iv', () => u.act({ type: 'iv.access' }, t('od_iv'))],
    ['hs_press', () => u.act({ type: 'bleed.control' }, t('hs_press')), 'danger']],
  chest: (u) => [['cp_manual', () => { u.openTab('tab_circ'); u.manualCompress(); }, 'danger'], ['sg_chest_exam', () => u._exam({ type: 'exam.chest' })],
    ['sg_pocus', () => u._exam({ type: 'exam.pocus' })], ['od_ecg', () => u.act({ type: 'monitor.attach', items: { ecgLeads: true } }, t('od_ecg'))],
    ['od_ecg12', () => u.orderEcg12()], ['cp_pads', () => u.act({ type: 'defib.pads' }, t('cp_pads'))],
    ['tab_circ', () => u.openTab('tab_circ'), 'ghost'], ['tab_proc', () => u.openTab('tab_proc'), 'ghost']],
  head: (u) => [['ex_pupils', () => u.checkPupils()], ['aw_nrb', () => u.act({ type: 'o2.mask', fio2: O2.nrb.fio2, seal: O2.nrb.seal }, t('aw_nrb'))], ['tab_airway', () => u.openTab('tab_airway'), 'ghost']],
  neck: (u) => [['sg_neck_palp', () => u._exam({ type: 'exam.neck', method: 'palpation' })], ['tab_proc', () => u.openTab('tab_proc'), 'ghost']],
  groin: (u) => [['hs_press', () => u.act({ type: 'bleed.control' }, t('hs_press')), 'danger'], ['hs_cvc_fem', () => u.act({ type: 'procedure.central_line', site: 'fem', us: true }, t('hs_cvc_fem'))],
    ['tab_fluids', () => u.openTab('tab_fluids'), 'ghost']],
  abdomen: (u) => [['px_uc', () => u.act({ type: 'procedure.urinary_catheter' }, t('px_uc'))], ['px_ng', () => u.act({ type: 'procedure.ng_tube' }, t('px_ng'))], ['tab_orders', () => u.openTab('tab_orders'), 'ghost']],
};
const O2 = { room: { fio2: 0.21, seal: 0.5, key: 'aw_room' }, nc: { fio2: 0.36, seal: 0.6, key: 'aw_nc' }, mask: { fio2: 0.55, seal: 0.8, key: 'aw_mask' }, nrb: { fio2: 0.85, seal: 0.9, key: 'aw_nrb' }, fm100: { fio2: 1, seal: 0.97, key: 'aw_fm100' }, v24: { fio2: 0.24, seal: 1, key: 'aw_v24' }, v28: { fio2: 0.28, seal: 1, key: 'aw_v28' } };

export class UI {
  constructor(root, ctx) {
    this.root = root; this.glCanvas = ctx.glCanvas; this.monCanvas = ctx.monCanvas; this.sim = ctx.sim; this.scene = ctx.scene; this.monitor = ctx.monitor; this.sound = ctx.sound;
    this.tab = 'tab_drugs'; this.logLines = []; this.teach = false; this.toastT = 0; this.scenarios = []; this.inputs = {};
    this.effects = new EffectWatcher((r) => this.effectReport(r)); this.effLines = [];
    // every action, wherever it comes from (panels, guided steps, instruments), is watched for its measured effect
    this.sim.addEventListener('action', (e) => {   // compressions on a patient with a pulse: said at once below the expert level (always scored)
      const ty = e.detail.event?.type, p = this.sim.patient;
      if ((ty === 'cpr.start' || ty === 'cpr.compress') && e.detail.result?.ok !== false && p && !p.arrest.arrested && loadLevel() !== 'expert' && !(p.t - (this._cprWarnT ?? -99) < 20)) { this._cprWarnT = p.t; this.toast(t('cpr_pulse_warn'), true); this.log(t('cpr_pulse_warn')); }
    });
    this.sim.addEventListener('action', (e) => this.effects.watch(e.detail.event, e.detail.result, this.sim.patient, this.describe(e.detail.event) || e.detail.event.type));
    // drug countdown: each bolus starts a timer to its visible effect and to its peak (simulated time, see onset.js)
    this.drugClock = {};
    this.sim.addEventListener('action', (e) => {
      const ev = e.detail.event, p = this.sim.patient;
      if (ev.type !== 'drug.bolus' || (e.detail.result && e.detail.result.ok === false) || !p) return;
      let r = null; try { r = monitorOnset(p.spec, ev.drug, ev.amount); } catch { /* timing unavailable */ }
      if (r) this.drugClock[ev.drug] = { t0: p.t, onsetS: r.onsetS, peakS: r.peakS, sign: r.sign };
      const plan = injectionPlan(ev, !!p.arrest?.arrested);        // what the hands are doing now, and for how long (injection.js)
      const ph = injectionPhases(plan, this.sim.speed || 1), now = performance.now(), prev = (this._injQ || []).filter(j => j.route === plan.route).reduce((m, j) => Math.max(m, j.end), now);   // queued behind an injection still going
      const j = { name: this.describe(ev) || drugName(ev.drug), plan, ph, t0: prev, end: prev + ph.dur * 1000, route: plan.route };
      this._injQ = [...(this._injQ || []).filter(q => q.end > now), j];
    });
    // the patient's voice and the stethoscope (voice.js, body-sound.js): what they say from their state; examining the chest
    // plays each lung's breath sounds and the heart, from the engine's own findings
    this.speaker = new Speaker(); this.bodySound = new BodySound(this.sound);
    this.sim.addEventListener('action', (e) => {
      const ev = e.detail.event, r = e.detail.result, p = this.sim.patient;
      if (ev.type === 'exam.chest' && r?.ok && p) { this.bodySound.stop(); this.bodySound.auscultate(auscultation(p, r.findings)); }
    });
  }
  /** The patient speaks (Speaker): a bubble over the scene for a few seconds, and the voice when the sound is on. Checked once
   *  per simulated second; at least 5 s of real time between lines so fast-forward does not chatter. */
  _talk(p) {
    if (!this.dom.say || !this.speaker) return;
    const s = Math.floor(p.t), now = performance.now();
    if (this.dom.say.hidden === false && now > this._sayUntil) this.dom.say.hidden = true;
    if (s === this._talkS || this.sim.finished || this.menuOpen) return; this._talkS = s;
    if (now - (this._saidAt || 0) < 5000 || now < (this.bodySound?.busyUntil || 0)) return;
    let sc = null; try { sc = clinicalScores(p); } catch { return; }
    const l = this.speaker.say(p, this.sim.scenarioId, sc); if (!l) return;
    const lang = getLang() === 'fr' ? 'fr' : 'en', text = l.text[lang] || l.text.en;
    this._saidAt = now; this._sayUntil = now + 6500;
    this.dom.sayText.textContent = text; this.dom.say.hidden = false;
    this.bodySound?.speak(text, { lang, breathless: l.key === 'breathless', female: p.spec?.sex === 'F' });
  }

  // ---------------------------------------------------------------- chrome: full-screen 3D stage with a game-style HUD
  async init() {
    this.scenarios = await this.sim.scenarios();
    const r = this.root;
    r.replaceChildren();
    this.dom = {};
    document.querySelectorAll('.team-box').forEach(b => b.remove());   // a language switch rebuilds the UI: read-back cards of the old one must not stay on screen
    if (this.menuOpen === undefined) this.menuOpen = !this.sim.patient;
    if (this.panelOpen === undefined) this.panelOpen = false;
    if (this.level === undefined) this.level = loadLevel();   // learner level: beginner (coach), intermediate (senior on request), expert (no help)
    if (this.hints === undefined) this.hints = false;   // floating markers are opt-in (settings > Markers); hovering the patient or equipment still names it
    const top = this.dom.top = el('header', { class: 'hud-top' },
      this.dom.clock = el('div', { class: 'clock', 'aria-live': 'off' }),
      this.dom.spacer = el('div', { class: 'spacer' }),
      this.dom.speed = this.speedBar(),
      this.dom.btnLog = el('button', { id: 'btnLog', class: 'ghost', 'aria-expanded': 'false', title: t('log'), onclick: () => this.toggleLog() }, t('log_btn'), this.dom.logBadge = el('span', { class: 'cnt', hidden: true })),
      this.dom.btnBrief = el('button', { id: 'btnBrief', class: 'ghost', onclick: () => this.toggleBrief(), text: t('briefing') }),
      this.dom.liveChip = el('button', { class: 'ghost live-chip', hidden: true, onclick: () => { const c = this.liveLink?.code; if (!c) return; navigator.clipboard?.writeText(c).catch(() => {}); this.toast(t('lv_copied', { code: c })); } }),
      this.dom.btnNew = el('button', { id: 'btnNew', class: 'ghost', onclick: () => this.openMenu(), text: t('new_case') }),
      this.dom.btnFinish = el('button', { id: 'btnFinish', class: 'primary', onclick: () => { if (!this.phone?.askFinish()) this.onFinish?.(); }, text: t('finish') }),
      this.dom.opts = this.buildOpts());
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(([e]) => {          // the bar fits itself to the window (phone.js), then the side columns start below it
      this.phone?.barWidth(e.contentRect.width);
      const b = Math.max(0, ...[...top.children].filter(c => c.getClientRects().length && getComputedStyle(c).position !== 'absolute').map(c => c.getBoundingClientRect().bottom));   // the monitor a phone on its side lets down from the bar takes no room of its own
      if (b) document.documentElement.style.setProperty('--toph', Math.round(b + 8) + 'px');
    }).observe(top);
    this.dom.noGl = el('div', { class: 'nogl', hidden: true, text: t('no_webgl') });
    this.dom.pins = el('div', { class: 'pins' });
    this.dom.fx = el('div', { class: 'fx-layer', 'aria-live': 'polite' });
    this.dom.alarm = el('div', { class: 'alarm', hidden: true }, this.dom.alarmText = el('span', { class: 'alarm-t', role: 'alert', hidden: true }));
    this.dom.cprBar = this.buildCprBar();
    this.dom.say = el('div', { class: 'say', hidden: true, role: 'status', 'aria-live': 'polite' }, el('b', { text: t('say_patient') }), this.dom.sayText = el('span'));
    this.dom.left = el('aside', { class: 'hud-left' });
    this.dom.right = el('aside', { class: 'hud-right' });
    this.dom.tip = el('div', { class: 'tip', hidden: true });
    this.dom.toast = el('div', { class: 'toast', hidden: true, role: 'status' });
    this.dom.band = el('div', { class: 'band' }, this.dom.cprBar, this.dom.say);   // what is said for a moment: in place on a large screen, one stack under the bar on a phone, under the monitor where the window is narrow
    this._alarmMode = null;
    this.buildLeft(); this.buildRight();
    r.append(el('div', { class: 'stage' }, this.glCanvas, this.dom.pins, this.dom.fx, this.dom.alarm, this.dom.band), top, this.dom.left, this.dom.right, this.buildDock(),
      this.dom.hint = el('div', { class: 'hint', text: t('shortcuts') }), this.dom.logBox, el('footer', { class: 'foot', text: t('disclaimer') }), this.buildMenu(), this.dom.noGl, this.dom.tip, this.dom.toast);
    (this.phone ??= new PhoneUI(this)).build();
    if (this.sim.patient) { this.refreshCard(); this.buildTabs(); this.syncSetupFromSession(); }
    this.syncPins(); this.syncChrome();
  }
  /** Settings pop-over: sound, markers, teaching overlay, language. */
  buildOpts() {
    const box = el('div', { class: 'optsbox' }, this.dom.optActs = el('div', { class: 'opt-acts', hidden: true }),   // a phone keeps the case buttons here (phone.js)
      el('label', { class: 'chk' }, el('input', { type: 'checkbox', id: 'chkSound', checked: !!this.sound?.on, onchange: e => { this.sound.enable(e.target.checked); } }), ' ', t('sound')),   // the box is rebuilt on a language switch: it must show the sound that is actually on
      el('label', { class: 'chk' }, el('input', { type: 'checkbox', id: 'chkHints', checked: this.hints, onchange: e => { this.hints = e.target.checked; } }), ' ', t('hints')),
      el('label', { class: 'chk', title: t('tm_mode_t') }, el('input', { type: 'checkbox', id: 'chkTeam', checked: !!this.teamMode, onchange: e => this.setTeam(e.target.checked) }), ' ', t('tm_mode')),
      el('label', { class: 'chk' }, el('input', { type: 'checkbox', id: 'chkTeach', checked: this.teach, onchange: e => this.setTeach(e.target.checked) }), ' ', t('teaching')),
      el('label', { class: 'f' }, el('span', { text: t('language') }), el('select', { id: 'selLang', onchange: e => { setLang(e.target.value); this.init(); this.onLang?.(); } },
        el('option', { value: 'en', text: 'English', selected: getLang() === 'en' }), el('option', { value: 'fr', text: 'Français', selected: getLang() === 'fr' }))));
    const d = el('details', { class: 'opts' }, el('summary', { title: t('settings'), 'aria-label': t('settings') }, this.dom.optIcon = el('span', { text: '⚙' })), box);
    d.addEventListener('toggle', () => { if (d.open) this.toggleLog(false); });
    if (!this._outside) { this._outside = true; document.addEventListener('pointerdown', e => { const o = this.dom?.opts; if (o && o.open && !o.contains(e.target)) o.open = false; }); }
    return d;
  }
  /** Teaching overlay (the hidden physiology) on or off, with its settings box kept in step. */
  /** Team mode on or off, kept with the case so a resume after a reload finds it again. */
  setTeam(on) {
    this.teamMode = !!on;
    const c = this.dom.opts?.querySelector('#chkTeam'); if (c) c.checked = this.teamMode;
    if (this.sim.meta) { this.sim.meta = { ...this.sim.meta, team: this.teamMode }; this.sim.save?.(); }
  }
  setTeach(on) {
    this.teach = !!on; if (this.dom.teach) this.dom.teach.hidden = !this.teach;
    const c = document.getElementById('chkTeach'); if (c) c.checked = this.teach;
  }
  /** The start-screen section a case is started from: instructor mode brings the teaching overlay with it, leaving it takes it away. */
  startMode(view) {
    if (view === 'instructor') this.setTeach(this.instTeach); else if (this._mode === 'instructor') this.setTeach(false);
    this._mode = view;
  }
  /** What is visible when: the case menu hides the in-game HUD, the bare start screen has no clock or controls. */
  syncChrome() {
    const d = this.dom, play = !!this.sim.patient && !this.menuOpen;
    for (const e of [d.clock, d.speed, d.cam, d.btnNew, d.btnFinish, d.btnLog, d.left, d.right, d.dock, d.hint]) if (e) e.hidden = !play;
    if (!play && d.logBox) this.toggleLog(false);
    d.btnBrief.hidden = !play || !this.scenarios.find(x => x.id === this.sim.scenarioId);
    if (d.liveChip) d.liveChip.hidden = !play || !this.liveLink?.code;
    if (!play && d.alarm) d.alarm.hidden = true; else this._alarmMode = null;
    this.phone?.sync();
  }
  speedBar() {
    const w = el('div', { class: 'seg', role: 'group', 'aria-label': t('speed') });
    this.dom.speedBtns = SPEEDS.map(s => { const b = el('button', { dataset: { speed: s }, onclick: () => { if (!this.phone?.tapSpeed(s)) this.sim.setSpeed(s); }, text: s === 0 ? '❚❚' : s + '×', title: s === 0 ? t('paused') : s + '×' }); w.append(b); return b; });
    return w;
  }
  camBar() {
    const w = el('div', { class: 'seg', role: 'group' });
    for (const [k, key] of [['default', 'cam_reset'], ['head', 'cam_head'], ['chest', 'cam_chest'], ['arm', 'cam_arm'], ['side', 'cam_side'], ['top', 'cam_top'], ['foot', 'cam_foot']]) w.append(el('button', { onclick: () => this.scene.setCamera(k), text: t(key) }));
    return w;
  }
  /** Learner-level pointer (dock-hint.js): the dock button that holds the next step pulses with the step written above it;
   *  once its section is open, the control to press inside it pulses instead. In a guided procedure that control does the step. */
  /** CPR quality bar (cpr-bar.js): depth, rate, recoil and compression fraction against their targets, the hands-off time
   *  and the next compressor switch, like a feedback device; a one-line tip except for experts. Built once, updated in place. */
  buildCprBar() {
    const gauge = (k, lo, hi, sc) => { const w = sc[1] - sc[0], g = { k };
      g.row = el('div', { class: 'cq-row', dataset: { k } }, el('span', { class: 'cq-k', text: t('cq_' + k) }),
        el('div', { class: 'cq-track' }, el('i', { class: 'cq-band', style: `left:${((lo - sc[0]) / w) * 100}%;width:${((hi - lo) / w) * 100}%` }), g.mark = el('b', { class: 'cq-mark' })),
        g.val = el('span', { class: 'cq-v' }));
      return g; };
    this._cq = { depth: gauge('depth', ...CQ.depth, SCALE.depth), rate: gauge('rate', ...CQ.rate, SCALE.rate), recoil: gauge('recoil', CQ.recoil, 1, [0, 1]), ccf: gauge('ccf', CQ.ccf[0], 1, [0, 1]) };
    this._cq.foot = el('div', { class: 'cq-foot' }, this._cq.pause = el('span'), this._cq.sw = el('span'));
    this._cq.tip = el('div', { class: 'cq-tip' });
    return el('div', { class: 'cprbar', hidden: true, role: 'status', 'aria-label': t('cq_title') },
      el('div', { class: 'cq-h', text: t('cq_title') }), ...Object.values(this._cq).filter(g => g.row).map(g => g.row), this._cq.foot, this._cq.tip);
  }
  _cprBar(p) {
    const box = this.dom.cprBar; if (!box) return;
    const q = this.sim.finished || this.menuOpen ? null : cprBar(p); box.hidden = !q; if (!q) return;
    const set = (g, x, txt, ok) => { g.mark.style.left = `${(x * 100).toFixed(1)}%`; if (g.val.textContent !== txt) g.val.textContent = txt; if (g.row.dataset.ok !== ok) g.row.dataset.ok = ok; };
    const off = q.going ? '' : ' off';
    set(this._cq.depth, q.depth.x, q.going ? `${fmt(q.depth.v)} cm` : '-', q.depth.ok + off);
    set(this._cq.rate, q.rate.x, q.going ? `${Math.round(q.rate.v)}/min` : '-', q.rate.ok + off);
    set(this._cq.recoil, q.recoil.x, `${Math.round(q.recoil.v * 100)} %`, q.recoil.ok);
    set(this._cq.ccf, q.ccf.x, `${Math.round(q.ccf.v * 100)} %`, q.ccf.ok);
    const ps = q.pause == null ? '' : t('cq_pause', { s: Math.floor(q.pause) }); if (this._cq.pause.textContent !== ps) this._cq.pause.textContent = ps;
    this._cq.pause.className = q.pause != null && q.pause >= CQ.pauseS ? 'bad' : '';
    // on a phone: the time over its name, like the gauges beside it
    const sw = q.switchIn == null ? '' : this.phone?.on ? `${mmss(Math.max(0, q.switchIn))}\n${t('ph_switch')}` : q.switchIn > 0 ? t('cq_switch', { s: mmss(q.switchIn) }) : t('cq_switch_now');
    if (this._cq.sw.textContent !== sw) this._cq.sw.textContent = sw;
    this._cq.sw.className = q.switchIn != null && q.switchIn <= 0 ? 'bad' : '';
    const tip = q.tip && this.level !== 'expert' ? t(q.tip) : ''; if (this._cq.tip.textContent !== tip) this._cq.tip.textContent = tip; this._cq.tip.hidden = !tip;
  }
  _dockPoint(p) {
    const btns = this.dom.dockBtns; if (!btns) return;
    if (this.dom.panel && this._ptrHook !== this.dom.panel) { this.dom.panel.addEventListener('click', (e) => this._guideClick(e), true); this._ptrHook = this.dom.panel; }
    const open = this.panelOpen ? this.tab : null, g = this.guide, guiding = !!(g && !g.finished);
    if (this._ptrEl && !this._ptrEl.isConnected) this._dockKey = null;                  // the section was rebuilt: find the control again
    const key = `${Math.floor(p.t)}|${open}|${guiding}|${g?.i}|${!!g?.hold}|${this.level}|${this.menuOpen}|${this.sim.finished}|${this.coach?.said?.t ?? ''}|${p.log.length}`;
    if (key === this._dockKey) return this._dockTipPlace(); this._dockKey = key;
    let d = null;                                                                        // { tab (dock button) | inside (element), text }
    if (!this.menuOpen && !this.sim.finished && this.sim.patient && !this.echoLab?.open) {   // the echo window guides itself (its protocol shows the next view)
      if (guiding) {
        const st = g.step, info = this._guideSteps(p), step = L(st);
        const r = g.hold ? (this.level === 'expert' ? null : open === 'tab_guide' ? { inside: 'continue' } : { tab: 'tab_guide', why: 'back' })
          : guideTarget({ level: this.level, tabs: info.tabs, hands: info.hands, i: g.i, open, finished: this.sim.finished });
        if (r?.tab) d = { tab: r.tab, text: r.why === 'back' ? `${t('dh_back')} ${step}` : `${step} · ${t('dh_where', { tab: t(r.tab) })}` };
        else if (r?.inside) {
          const P = this.dom.panel, find = { control: () => this._findControl(controlOf(info.ev[g.i])), tool: () => P.querySelector(`.pw-tool[data-tool="${st.hand?.tool}"]`),
            do: () => P.querySelector('#btnGuideDo'), continue: () => [...P.querySelectorAll('button')].find(b => b.textContent.includes(t('gd_continue'))) }[r.inside];
          d = { inside: find?.() || null, text: r.inside === 'tool' ? `${step} · ${t('dh_tool')}` : r.inside === 'do' ? `${step} · ${t('dh_do')}` : r.inside === 'continue' ? t('dh_continue') : `${t('dh_press')} ${step}` };
        }
      } else {
        const st = this.coach?.dockState(); let r = st && dockTarget({ ...st, open, guiding, finished: this.sim.finished });
        if (r?.act && !r.wait && this._busy && r.act.type + (r.act.kind || '') === this._busy.key && p.t < this._busy.until)   // under way: wait for it
          r = { ...r, wait: true, act: { ...r.act, why: 'busy', left: Math.ceil(this._busy.until - p.t) } };
        if (r?.wait) { const w = r.act, txt = t('dh_wait_' + w.why, { x: r.text, pct: w.pct, s: w.left });   // nothing to press: say why, no pulse
          d = { wait: true, text: txt, ...(r.inside ? { at: this._findControl(controlOf(r.ctl || CRITERION_EVENT[r.id]) || criterionControl(r.id)) } : { at: btns.find(b => b.dataset.tab === r.tab && !b.hidden) }) }; }
        else if (r) d = r.inside ? ((set) => ({ inside: this._findControl(r.act ? controlOf(r.act) : criterionControl(r.id)), text: `${t('dh_press')} ${r.text}${set}` }))(this._applySet(r.act)) : { tab: r.tab, text: `${t(r.why === 'senior' ? 'dh_senior' : 'dh_next')} ${r.text}` };   // inside: the values first (a form may redraw), then the control
      }
    }
    for (const b of btns) {
      const on = !!d?.tab && b.dataset.tab === d.tab && !b.hidden;
      b.classList.toggle('point', on);
      if (on) { if (b.dataset.hint !== d.text) { b.dataset.hint = d.text; b.setAttribute('aria-description', d.text); } }
      else if (b.dataset.hint != null) { delete b.dataset.hint; b.removeAttribute('aria-description'); }
    }
    if (d?.inside) d.inside = this._onPage(d.inside); if (d?.at) d.at = this._onPage(d.at);   // on another page of the section: point at its chip
    const inEl = d?.inside || null;                                                      // the control inside the open section
    if (this._ptrEl !== inEl) {
      this._ptrEl?.classList.remove('ptr-pulse'); this._ptrEl?.removeAttribute('aria-description');
      this._ptrEl = inEl;
      if (inEl) { inEl.classList.add('ptr-pulse'); inEl.setAttribute('aria-description', d.text); try { if (!(this.phone?.on && g?.miss)) inEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch { /* old browsers */ } }
    }
    // the step, written above what to press (outside the dock, which scrolls sideways on phones)
    let tip = this.dom.dockTip;
    if (!tip && this.dom.dock?.parentNode) { tip = this.dom.dockTip = el('div', { class: 'dock-tip', 'aria-hidden': 'true', hidden: true }); (this.dom.low || this.dom.dock.parentNode).append(tip); }
    this._tipAnchor = d?.wait ? d.at || null : d?.tab ? btns.find(b => b.classList.contains('point')) : inEl;
    if (tip) { tip.hidden = !this._tipAnchor; tip.classList.toggle('wait', !!d?.wait); if (this._tipAnchor) tip.textContent = d.text; }
    this._dockTipPlace();
  }
  /** Each step of the running procedure: its dock button, whether it is an instrument step, and the action that has a button. */
  _guideSteps(p) {
    const g = this.guide, ctx = { p, b: p.body, prm: g.prm }, tabs = [], hands = [], ev = [];
    for (const st of g.proc.steps) {
      let evs = []; try { evs = st.run ? st.run(ctx) : []; } catch { evs = []; }
      tabs.push(tabOfEvents(evs)); hands.push(!!st.hand); ev.push(evs.find(e => TAB_OF_EVENT[e?.type]) || null);
    }
    return { tabs, hands, ev };
  }
  /** Fill in the fields an action needs (dock-hint `set`: [selector, value, unit]) so the pointed button does the right thing;
   *  returns the values for the bubble (" (NaCl 3 %, 150 mL, 20 min)"). Only fields the learner has not changed since. */
  _applySet(act) {
    const P = this.dom.panel; if (!act?.set?.length || !P) return '';
    const shown = [];
    for (const [q, v, unit] of act.set) {
      const f = P.querySelector(q); if (!f) continue;
      if (f.tagName === 'SELECT' && f.closest('.wd-form')) {   // the ward's prescription form: choosing in it only fills the form (it redraws), so the pointer fills it
        if (f.value !== String(v) && [...f.options].some(o => o.value === String(v))) { f.value = String(v); f.dispatchEvent(new Event('change', { bubbles: true })); }
        shown.push(P.querySelector(q)?.selectedOptions[0]?.textContent || v); continue;
      }
      if (f.dataset.ptrSet !== String(v) || f.value === String(v)) { f.value = String(v); f.dataset.ptrSet = String(v); f.classList.add('ptr-set'); f.dispatchEvent(new Event('input', { bubbles: true })); }   // what the row shows follows at once
      shown.push(f.tagName === 'SELECT' ? (f.selectedOptions[0]?.textContent || v) : `${v}${unit ? ' ' + unit : ''}`);
    }
    return shown.length ? ` (${shown.join(', ')})` : '';
  }
  /** The element of a control description ({ sel } or { label }) in the open section, if it is shown. */
  /** The control for c in the open section. Not shown (a closed drug, another page): what opens it, unless real (the control itself or null). */
  _findControl(c, real = false) {
    const P = this.dom.panel; if (!c || !P) return null;
    let e = c.sel ? P.querySelector(c.sel) || (c.alt ? P.querySelector(c.alt) : null) : [...P.querySelectorAll('button')].find(b => b.textContent.includes(t(c.label)));
    if (!e || real) return e && e.getClientRects().length ? e : null;
    if (!e.closest('.pg[hidden]') && !e.getClientRects().length) e = e.closest('.drug:not(.open)')?.querySelector('.dtog') || e;
    e = this._onPage(e);
    return e.getClientRects().length ? e : null;
  }
  /** In a guided procedure, the step's own control in its real section does the step (with the guide's doses and checks). */
  _guideClick(e) {
    const g = this.guide, p = this.sim.patient; if (!g || g.finished || g.hold || !p || this.sim.finished || !this.panelOpen || this.tab === 'tab_guide') return;
    const st = g.step; if (!st || st.hand) return;
    const info = this._guideSteps(p); if (info.tabs[g.i] !== this.tab) return;
    const c = this._findControl(controlOf(info.ev[g.i]), true);
    if (c && c.contains(e.target)) { e.stopPropagation(); e.preventDefault(); this.guideDo(); }
  }
  _dockTipPlace() {
    const tip = this.dom.dockTip, a = this._tipAnchor; if (!tip || tip.hidden) return;
    if (!a || !a.isConnected || this.dom.dock.hidden) { tip.hidden = true; return; }
    if (!a.getClientRects().length) { tip.style.visibility = 'hidden'; return; }                 // its section is closed: there is nothing to point at
    const R = this.root.getBoundingClientRect(), r = a.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const box = a.classList.contains('dockbtn') ? null : this.dom.panel?.getBoundingClientRect();
    if (box && (r.bottom < box.top || r.top > box.bottom)) { tip.style.visibility = 'hidden'; return; }   // scrolled out of the section
    if (this.phone?.on && this.panelOpen) { tip.style.visibility = 'hidden'; return; }   // phones: an open section fills the space the bubble would need; the pulsing control and the step card say it
    tip.style.visibility = '';
    if (this.phone?.on && !this.phone.side) { tip.style.transform = ''; return; }               // a phone upright: a line across the screen on top of the dock (phone.css), an arrow on the button itself
    const col = this.dom.right?.getClientRects().length ? this.dom.right.getBoundingClientRect() : null, edge = (col ? col.left - R.left : R.width) - 8;   // the monitor and the cards beside the patient stay clear of it
    if (box && innerHeight > 520 && box.right - R.left + 12 + w <= edge) {                   // a control in a section: beside the section, so it hides none of its fields
      const y = Math.max(8, Math.min(r.top + r.height / 2 - R.top - h / 2, R.height - h - 8));
      tip.style.transform = `translate(${Math.round(box.right - R.left + 12)}px, ${Math.round(y)}px)`; return;
    }
    if (box && innerHeight > 520 && box.bottom - R.top + 16 + h <= this.dom.dock.getBoundingClientRect().top - R.top) {   // a wide section leaves no room beside it: just under it
      const left = box.left - R.left, x = Math.max(left, Math.min(r.left + r.width / 2 - R.left - w / 2, Math.min(box.right - R.left, edge) - w));
      tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(box.bottom - R.top + 8)}px)`; return;
    }
    if (a.classList.contains('dockbtn') && getComputedStyle(this.dom.dock).flexDirection === 'column') {   // a side dock (phone on its side): beside the button
      const x = r.right - R.left + 10, say = this.dom.say?.getClientRects()[0], foot = say && say.left - R.left < x + w ? say.top - R.top - 6 : R.height - 8;   // the patient may be speaking under it: the words stay readable
      const y = Math.max(8, Math.min(r.top + r.height / 2 - R.top - h / 2, foot - h));
      tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; return;
    }
    const y = Math.max(8, r.top - R.top - h - 10), x = Math.max(16, Math.min(r.left + r.width / 2 - R.left - w / 2, (col && y < col.bottom - R.top ? edge : R.width - 16) - w));
    tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  buildDock() {
    const items = [['tab_guide', 'guide'], ['tab_drugs', 'drugs'], ['tab_fluids', 'fluids'], ['tab_airway', 'airway'], ['tab_circ', 'cpr'], ['tab_proc', 'proc'], ['tab_orders', 'orders'], ['tab_ward', 'microbe']];
    this.dom.dockBtns = items.map(([k, ic]) => {
      const b = el('button', { class: 'dockbtn', id: 'dock-' + k, dataset: { tab: k }, 'aria-pressed': 'false', title: t(k), onclick: () => this.toggleTab(k) });
      b.insertAdjacentHTML('afterbegin', ICON[ic] ?? icon(ic, 22)); b.append(el('span', { text: t(k) }), el('small', { text: t('ds' + k.slice(3)) })); return b;   // small: the short name a phone writes under the icon
    });
    return (this.dom.dock = el('nav', { class: 'hud-dock', 'aria-label': t('dock_label'), hidden: !this.sim.patient }, ...this.dom.dockBtns));
  }

  // ---------------------------------------------------------------- case menu (over the live 3D preview of the patient being built)
  buildMenu() {
    const m = this.dom.menu = el('div', { class: 'menu', hidden: !this.menuOpen, role: 'dialog', 'aria-label': t('menu_title') });
    this.dom.cards = el('div', { class: 'cards' });
    this.dom.setup = el('section', { class: 'card setup' });
    this.dom.resume = el('button', { id: 'btnResume', class: 'ghost wide', hidden: !this.sim.patient, onclick: () => this.closeMenu(true), text: t('back_to_patient') });
    this.dom.menuBody = el('div', { class: 'menuBody' });
    this.dom.menuR = el('div', { class: 'menuR' }, el('h3', { text: t('patient_builder') }), this.dom.setup, el('div', { class: 'muted small previewnote', text: t('preview_note') }), this.dom.resume);
    m.append(el('div', { class: 'menuL' }, el('h1', { text: t('app') }), el('p', { class: 'muted', text: t('menu_sub') }), this.dom.menuBody), this.dom.menuR);
    this.buildSetup(); this.menuView(this._view || 'home', this._step);
    return m;
  }
  /** Start screen: home (eight sections); every playable mode shows the patient chooser on the right. */
  menuView(view, step) {
    if (view === 'scen') view = 'resus';
    step = LEVELED[view] ? (step || 'level') : null;                       // sections with cases: first the level on its own, then the cases
    this._view = view; this._step = step; const B = this.dom.menuBody; B.replaceChildren(); this.dom.menu.dataset.view = view;
    this.dom.menuR.hidden = !PLAYABLE.has(view) || step === 'level';
    if (view !== 'skills') this.pendingSkill = null;
    // back button and section title: stacked on a large screen, one bar across the top of a phone (phone.css)
    const head = (title, to = 'home') => el('div', { class: 'menu-head' }, el('button', { class: 'ghost menu-back', onclick: () => this.menuView(to) }, el('span', { class: 'ic' }), t('menu_back')), el('h3', { text: title }));
    if (step === 'level') { B.append(head(t(LEVELED[view])), levelPicker(this, () => this.menuView(view, 'list'))); return; }
    const listTop = () => [head(t(LEVELED[view]), view), levelChip(this, () => this.menuView(view, 'level'))];   // back returns to the level step
    const sec = (id, ic, col, title, sub, soon) => { const b = el('button', { class: 'sect' + (soon ? ' soon' : ''), style: `--sc:${col}`, dataset: { view: id }, onclick: () => this.menuView(id) }); b.innerHTML = `<span class="sect-ic">${icon(ic, 24)}</span>`; b.append(el('span', { class: 'sect-t' }, el('b', { text: title }), el('span', { text: sub })), el('span', { class: 'sect-go' })); b.lastChild.innerHTML = soon ? `<span class="badge">${t('soon')}</span>` : icon('chevron', 18); return b; };
    const pickScenario = (id) => { this.inputs.scenario.value = id; this.inputs.scenario.dispatchEvent(new Event('change')); };
    if (view === 'home') {
      B.append(el('h3', { text: t('home_q') }), el('div', { class: 'sects' },
        sec('lab', 'flask', '#4cc3ff', t('sec_lab'), t('sec_lab_sub')),
        sec('skills', 'target', '#ffb23d', t('sec_skills'), t('sec_skills_sub')),
        sec('resus', 'heart', '#ff5d6c', t('sec_resus'), t('sec_resus_sub')),
        sec('chal', 'clipboard', '#3ee08f', t('sec_chal'), t('sec_chal_sub')),
        sec('infect', 'microbe', '#ffc23d', t('sec_inf'), t('sec_inf_sub')),
        sec('echo', 'probe', '#2fd3c4', t('sec_echo'), t('sec_echo_sub')),
        sec('progress', 'chart', '#b07cff', t('sec_prog'), (n => (n ? t('rev_due', { n }) : t('sec_prog_sub')))(dueOf(loadProgress()).length)),
        sec('instructor', 'board', '#3d9bff', t('sec_inst'), t('sec_inst_sub'))));
      return;
    }
    if (view === 'lab') {
      pickScenario('');
      B.append(head(t('sec_lab')), el('div', { class: 'card lab-note' }, el('p', { text: t('lab_text') }), el('ul', { class: 'muted small' }, [t('lab_1'), t('lab_2'), t('lab_3')].map(x => el('li', { text: x })))));
    } else if (view === 'resus' || view === 'chal' || view === 'echo' || view === 'infect') {
      const pick = view === 'resus' ? (s => s.kind === 'ACLS') : view === 'echo' ? (s => s.kind === 'Echo') : view === 'infect' ? (s => s.kind === 'Infectiology') : (s => s.kind !== 'ACLS' && s.kind !== 'Echo' && s.kind !== 'Infectiology');
      B.append(...listTop(), el('p', { class: 'muted small', text: t({ resus: 'resus_text', chal: 'chal_text', echo: 'echo_text', infect: 'inf_text' }[view]) }), this.dom.cards);
      if (view === 'echo') B.append(el('details', { class: 'card lab-note small' }, el('summary', { text: t('soon_sources_echo') }), el('ul', { class: 'muted' }, t('echo_sources').map(x => el('li', { text: x })))));
      if (view === 'infect') B.append(el('details', { class: 'card lab-note small' }, el('summary', { text: t('soon_sources') }), el('ul', { class: 'muted' }, t('inf_sources').map(x => el('li', { text: x })))));
      this.buildCards(false, pick);
      const cur = this.scenarios.find(s => s.id === this.inputs.scenario.value);
      if (!cur || !pick(cur)) { const first = this.scenarios.find(pick); if (first) pickScenario(first.id); }
    } else if (view === 'infect' || view === 'echo') {
      const k = view === 'infect' ? 'inf' : 'echo';
      B.append(head(t('sec_' + k)), el('div', { class: 'card lab-note' }, el('p', { class: 'badge', text: t('soon') }), el('p', { text: t(k + '_plan') }),
        el('ul', { class: 'muted small' }, t(k + '_items').map(x => el('li', { text: x }))), el('h4', { text: t('soon_sources') }), el('ul', { class: 'muted small' }, t(k + '_sources').map(x => el('li', { text: x })))));
    } else if (view === 'progress') {
      B.append(head(t('sec_prog')), this.progressView());
    } else if (view === 'instructor') {
      pickScenario('');
      B.append(head(t('sec_inst')), this.instructorView(), this.dom.cards);
      this.buildCards(false);
    } else if (view === 'skills') {
      const list = el('div', { class: 'cards' });
      for (const pr of PROCEDURES) {
        const tools = [...new Set(pr.steps.filter(s => s.hand).map(s => s.hand.tool))];
        const b = el('button', { class: 'scard skill', dataset: { kind: 'skill', id: pr.id }, onclick: (e) => {
          this.pendingSkill = pr.id; this.inputs.scenario.value = SKILL_CASE[pr.id] ?? ''; this.inputs.scenario.dispatchEvent(new Event('change'));
          for (const c of list.children) c.classList.toggle('on', c === b);
          this._showStart(e);
        } });
        const ic = el('span', { class: 'skill-ic' }); ic.innerHTML = icon(tools[0] || 'check', 24);
        b.append(el('div', { class: 'skill-row' }, ic, el('b', { text: L(pr) })), el('div', { class: 'badges' }, el('span', { class: 'badge kind', text: t('gd_nsteps', { n: pr.steps.length }) }), tools.length ? el('span', { class: 'badge', text: `✋ ${tools.length} ${t('pw_instr')}` }) : null));
        list.append(b);
      }
      B.append(...listTop(), el('p', { class: 'muted small', text: t('skills_text') }), list);
      list.firstChild?.click();
    }
  }
  /** After the learner taps a case: on a phone the patient panel sits below the whole list, so bring the start button into view. */
  _showStart(e) {
    if (!e?.isTrusted) return;                                                  // not for the automatic first pick when a section opens
    const b = document.getElementById('btnStart'); if (!b) return;
    const r = b.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) b.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  openMenu() {
    if (this.sim.patient && !this.sim.finished) { this._speedBefore = this.sim.speed; this.sim.setSpeed(0); }
    this.menuOpen = true; if (this.dom.cprBar) this.dom.cprBar.hidden = true;   // the case is no longer drawn: its CPR bar is not refreshed either
    this.dom.menu.hidden = false; this.dom.resume.hidden = !this.sim.patient; this.dom.pins.hidden = true; this.syncChrome();
    this.scene.auto = true; this.queuePreview(true);
  }
  closeMenu(resume = false) {
    this.menuOpen = false; this.dom.menu.hidden = true; this.scene.auto = false; this.syncChrome();
    if (resume) { this.onResume?.(); if (this._speedBefore) this.sim.setSpeed(this._speedBefore); }
  }
  queuePreview(now = false) {
    if (!this.menuOpen) return;
    clearTimeout(this._pv); this._pv = setTimeout(() => this.onPreview?.(this.readSetup()), now ? 0 : 120);
  }
  buildCards(grouped = false, only = null) {
    const cards = this.dom.cards; cards.replaceChildren();
    if (only) { for (const s of this.scenarios.filter(only)) { const x = scenarioText(s); cards.append(el('button', { class: 'scard', dataset: { id: s.id, kind: s.kind }, 'aria-pressed': 'false', onclick: (e) => { this.inputs.scenario.value = s.id; this.inputs.scenario.dispatchEvent(new Event('change')); this._showStart(e); } }, el('b', { text: x.title }), el('span', { class: 'sum', text: x.summary }), this._badges(s))); } this.markCards(); return; }
    const lvl = { beginner: 1, intermediate: 2, advanced: 3 };
    const badges = (s) => !s ? el('div', { class: 'badges' }, el('span', { class: 'badge kind', text: t('free_badge') })) : el('div', { class: 'badges' },
      el('span', { class: 'badge kind', text: t('kind_' + s.kind) }),
      el('span', { class: 'badge', title: t('lvl_' + s.difficulty) }, el('span', { class: 'lvl' }, [1, 2, 3].map(i => el('i', { class: i <= (lvl[s.difficulty] || 1) ? 'on' : '' }))), ' ', t('lvl_' + s.difficulty)),
      el('span', { class: 'badge', text: `${Math.round(s.durationS / 60)} min` }));
    const mk = (id, title, summary, s) => el('button', { class: 'scard', dataset: { id, kind: s ? s.kind : 'free' }, 'aria-pressed': 'false', onclick: (e) => { this.inputs.scenario.value = id; this.inputs.scenario.dispatchEvent(new Event('change')); this._showStart(e); } },
      el('b', { text: title }), el('span', { class: 'sum', text: summary }), badges(s));
    if (!grouped) { cards.append(mk('', t('free_play'), t('free_sub'), null)); for (const s of this.scenarios) { const x = scenarioText(s); cards.append(mk(s.id, x.title, x.summary, s)); } }
    else for (const [title, pick] of [[t('grp_resus'), s => s.kind === 'ACLS'], [t('grp_chal'), s => s.kind !== 'ACLS' && s.kind !== 'Infectiology']]) {
      cards.append(el('h3', { class: 'grp', text: title }));
      for (const s of this.scenarios.filter(pick)) { const x = scenarioText(s); cards.append(mk(s.id, x.title, x.summary, s)); }
    }
    this.markCards();
  }
  _badges(s) {
    const lvl = { beginner: 1, intermediate: 2, advanced: 3 };
    return el('div', { class: 'badges' }, el('span', { class: 'badge kind', text: t('kind_' + s.kind) }),
      el('span', { class: 'badge', title: t('lvl_' + s.difficulty) }, el('span', { class: 'lvl' }, [1, 2, 3].map(i => el('i', { class: i <= (lvl[s.difficulty] || 1) ? 'on' : '' }))), ' ', t('lvl_' + s.difficulty)),
      el('span', { class: 'badge', text: `${Math.round(s.durationS / 60)} min` }));
  }
  /** My progress: level, skill profile, achievements and history (this browser only). */
  progressView() {
    const list = loadProgress(), lv = levelOf(list), prof = profileOf(list);
    const ach = achievementsOf(list, { skillIds: PROCEDURES.map(p => p.id), challengeIds: this.scenarios.filter(s => s.kind !== 'ACLS' && s.kind !== 'Echo' && s.kind !== 'Infectiology').map(s => s.id) });
    const pct = (x) => (x == null ? '-' : `${Math.round(x)}%`);
    const box = el('div', { class: 'prog' });
    box.append(el('div', { class: 'card prog-level' }, el('div', { class: 'prog-lv', text: t('prog_level', { n: lv.level }) }),
      el('div', { class: 'pw-bar' }, el('i', { style: `width:${(100 * lv.into / lv.need).toFixed(0)}%` })), el('span', { class: 'small muted', text: t('prog_xp', { xp: lv.xp, next: lv.need - lv.into }) })));
    const due = dueOf(list);                                                       // spaced review: what to practise again (progress.js)
    if (due.length) box.append(el('h4', { text: t('rev_title') }), el('div', { class: 'card prog-due' }, due.map(r => el('div', { class: 'crit' },
      el('span', { class: 'cl' }, el('b', { text: this._progTitle(r) }), el('span', { class: 'small muted', text: ' · ' + (r.why === 'again' ? t('rev_again', { p: pct(r.pct) }) : r.why === 'points' ? t('rev_points', { p: pct(r.pct) }) : t('rev_refresh', { p: pct(r.pct), d: Math.floor(r.age) })) })),
      el('button', { class: 'ghost', onclick: () => this._openCase(r.area, r.id), text: t('rev_go') }),
      ((m) => (m.length ? el('span', { class: 'cd' }, el('b', { text: t('rev_missed') + ' ' }), m.join(' · ')) : null))(this._missedNames(r.id, missedIn(r)))))));
    box.append(el('h4', { text: t('prog_profile') }), el('div', { class: 'card prog-prof' }, AREAS.map(a => el('div', { class: 'crit' },
      el('span', { class: 'cl', text: t('area_' + a) }), el('span', { class: 'cp', text: t('prog_cases', { n: prof[a].n }) }),
      el('span', { class: 'bar' }, el('i', { class: (prof[a].mean ?? 0) >= 80 ? '' : (prof[a].mean ?? 0) >= 60 ? 'mid' : 'low', style: `width:${(prof[a].mean ?? 0).toFixed(0)}%` })),
      el('span', { class: 'cd', text: prof[a].n ? t('prog_meanbest', { m: pct(prof[a].mean), b: pct(prof[a].best) }) : t('prog_none') })))));
    box.append(el('h4', { text: t('prog_ach') }), el('div', { class: 'achs' }, ach.map(a => el('div', { class: 'ach' + (a.ok ? ' ok' : ''), title: t('ach_' + a.id + '_d') }, el('b', { text: (a.ok ? '★ ' : '☆ ') + t('ach_' + a.id) }), el('span', { class: 'small muted', text: t('ach_' + a.id + '_d') })))));
    const hist = list.slice(-25).reverse();
    box.append(el('h4', { text: t('prog_hist') }), hist.length ? el('ol', { class: 'hist' }, hist.map(r => el('li', {},
      el('span', { class: 'small muted', text: new Date(r.at).toLocaleString(getLang() === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' }) }),
      el('span', { class: 'badge', text: t('area_' + r.area) }), el('b', { text: this._progTitle(r) }), el('span', { text: pct(r.pct) + (r.grade ? ` · ${r.grade}` : '') })))) : el('p', { class: 'muted small', text: t('prog_empty') }));
    box.append(el('p', { class: 'muted small', text: t('prog_local') }), el('div', { class: 'row2' },
      el('button', { class: 'ghost', onclick: () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(loadProgress(), null, 1)], { type: 'application/json' })), download: 'tidal-progress.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }, text: t('prog_export') }),
      el('button', { class: 'ghost danger', onclick: () => { if (confirm(t('prog_clear_q'))) { clearProgress(); this.menuView('progress'); } }, text: t('prog_clear') })));
    return box;
  }
  /** Instructor mode: free play or any case, with the teaching overlay and markers on, plus the server's session list. */
  /** Team mode: send the order, show the member's read-back, and carry out only what the leader confirms. */
  teamOrder(ev, label) {
    this._teamId = (this._teamId || 0) + 1;
    const id = this._teamId, r = this.sim.act({ type: 'team.order', id, act: ev });
    if (!r || r.ok === false) { this.toast(errText(r?.error) || t('err_generic'), true); return r; }
    if (!this.dom.teamBox) { this.dom.teamBox = el('div', { class: 'team-box', 'aria-live': 'polite' }); document.body.append(this.dom.teamBox); }
    const text = el('p', { class: 'tm-rb' }), card = el('div', { class: 'tm-card' });
    const say = (act) => { text.textContent = t('tm_rb_' + r.role, { what: this.describe(act) || act.type }); };
    say(r.readback);
    const done = () => { card.remove(); };
    card.append(el('div', { class: 'tm-who' }, el('b', { text: t('tm_role_' + r.role) }), el('span', { class: 'small muted', text: t('tm_you_said', { what: this.describe(ev) || ev.type }) })), text,
      el('div', { class: 'tm-act' },
        el('button', { class: 'ghost', type: 'button', onclick: () => { const c = this.sim.act({ type: 'team.correct', id }); if (c?.ok) { say(c.readback); this.toast(t('tm_corrected')); } }, text: t('tm_correct') }),
        el('button', { class: 'primary', type: 'button', onclick: () => { const c = this.sim.act({ type: 'team.confirm', id }); done(); if (c?.ok) this.actNow(c.act, label); }, text: t('tm_confirm') })));
    this.dom.teamBox.append(card);
    return { ok: true, pending: true };
  }
  /** Up to three points missed last time, by name (ids that no longer exist are dropped). */
  _missedNames(id, ids) { return ids.map(x => this._critNameById(id, x)).filter(Boolean).slice(0, 3); }
  /** Open a case or procedure from its progress entry: its section's list with that card chosen, as if tapped there. */
  _openCase(area, id) {
    const first = { inf: 'infect' }[area] || area;
    for (const view of [first, ...['resus', 'chal', 'skills', 'echo', 'infect'].filter(v => v !== first)]) {   // its own section first; any other if a case has moved
      this.menuView(view, 'list');
      const card = [...this.dom.menu.querySelectorAll('.scard')].find(c => c.dataset.id === id);
      if (card) { card.scrollIntoView({ block: 'center' }); card.click(); return; }
    }
    this.menuView('progress');
  }
  /** A progress entry's title in the current language (the stored title is the one shown when it was recorded). */
  _progTitle(r) {
    const sc = this.scenarios.find(s => s.id === r.id); if (sc) return scenarioText(sc).title;
    const pr = r.area === 'skills' ? PROCEDURES.find(x => x.id === r.id) : null; if (pr) return L(pr);
    return r.id === 'free' ? t('free_play') : r.title || r.id || '';
  }
  /** title, summary and objectives of a scenario in the current language */
  caseTextOf(sc) { return scenarioText(sc); }
  instructorView() {
    const box = el('div', { class: 'card lab-note inst' });
    const code = el('input', { type: 'text', maxlength: 6, autocomplete: 'off', placeholder: 'K7P2QX', 'aria-label': t('lv_code'), class: 'lv-code' });
    const join = () => { if (code.value.trim()) (this.liveConsole ??= new LiveConsole(this)).open(code.value); else { this.toast(t('lv_code_empty'), true); code.focus(); } };
    code.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
    box.append(el('div', { class: 'lv-join' }, el('h4', { text: t('lv_join_title') }), el('p', { class: 'muted small', text: t('lv_join_t') }), el('div', { class: 'row2' }, code, el('button', { class: 'primary', onclick: join, text: t('lv_join') }))));
    const chk = (key, label, get, set) => el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: get(), onchange: e => set(e.target.checked) }), ' ', t(label));
    // instructor mode shows the hidden physiology by default, but only in cases started from here (startMode): a learner who
    // looked at this page must not find the answers on screen in the next scored case
    this.instTeach ??= true;
    box.append(el('p', { text: t('inst_text') }),
      chk('teach', 'teaching', () => this.instTeach, v => { this.instTeach = v; }),
      chk('hints', 'hints', () => this.hints, v => { this.hints = v; }),
      el('p', { class: 'muted small', text: t('inst_pick') }));
    const tok = this.dom.instTok = el('input', { type: 'password', autocomplete: 'off', placeholder: 'API_TOKEN', value: this._apiToken || '', oninput: e => { this._apiToken = e.target.value; } });
    const out = el('div', { class: 'small' });
    const load = async () => {
      out.replaceChildren(el('span', { class: 'muted', text: '…' }));
      try {
        const r = await fetch('/api/sessions', { headers: tok.value ? { Authorization: 'Bearer ' + tok.value } : {} });
        if (!r.ok) { out.replaceChildren(el('span', { class: 'bad', text: r.status === 403 ? t('inst_disabled') : r.status === 401 ? t('inst_badtoken') : `HTTP ${r.status}` })); return; }
        const rows = await r.json();
        out.replaceChildren(rows.length ? el('ol', { class: 'hist' }, rows.slice(0, 50).map(s => el('li', {},
          el('span', { class: 'small muted', text: (s.createdAt || '').replace('T', ' ').slice(0, 16) }), el('b', { text: s.learner || '-' }),
          el('span', { text: s.scenario ? (this.scenarios.find(x => x.id === s.scenario) ? scenarioText(this.scenarios.find(x => x.id === s.scenario)).title : s.scenario) : t('free_play') }),
          el('span', { class: 'badge', text: s.result?.score ? `${Math.round(s.result.score.pct)}% ${s.result.score.grade}` : s.status })))) : el('span', { class: 'muted', text: t('inst_none') }));
      } catch { out.replaceChildren(el('span', { class: 'bad', text: t('offline') })); }
    };
    box.append(el('details', { class: 'inst-srv' }, el('summary', { text: t('inst_sessions') }), el('p', { class: 'muted small', text: t('inst_token') }),
      el('div', { class: 'row2' }, tok, el('button', { class: 'ghost', onclick: load, text: t('inst_load') })), out));
    return box;
  }
  markCards() { for (const c of this.dom.cards.querySelectorAll('.scard')) { const on = c.dataset.id === (this.inputs.scenario.value || ''); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); } }

  buildLeft() {
    const L = this.dom.left;
    this.dom.card = el('section', { class: 'card scen', hidden: true });
    this.dom.panelTitle = el('h3');
    this.dom.panel = el('div', { class: 'panel' });
    this.dom.panelBack = el('button', { type: 'button', class: 'x sheet-back', hidden: true, 'aria-label': t('gd_back'), title: t('gd_back'), text: '‹', onclick: () => { if (this.guide) this.leaveGuide(); else { this._card = null; this.buildTabs(); } } });   // phones: back to the list, in the head of the sheet
    this.dom.panelWrap = el('section', { class: 'hud-panel', hidden: true }, el('div', { class: 'phead' }, this.dom.panelBack, this.dom.panelTitle, this.dom.panelStep = el('span', { class: 'sheet-n', hidden: true }), el('button', { class: 'x', 'aria-label': t('panel_close'), title: t('panel_close'), onclick: () => this.closePanel(), text: '×' })), this.dom.panel);
    L.append(this.dom.card, this.dom.panelWrap);
    this.rzLeft = makeResizable(L, { edge: 'right', key: 'tbl.panelWidth', min: 280, max: () => Math.min(760, window.innerWidth * 0.6), label: t('rz_label'), host: this.dom.panelWrap, minViewport: 860 });   // the action panel can be widened from its right edge
  }
  /** title and summary of the running case, for windows that show it (the echo window) */
  caseText() { const sc = this.scenarios.find(s => s.id === this.sim.scenarioId); return sc ? scenarioText(sc) : null; }
  buildSetup() {
    const S = this.dom.setup; S.replaceChildren();
    const sel = el('select', { id: 'selScenario', hidden: true, 'aria-hidden': 'true', onchange: () => { this.syncSpecInputs(); this.showScenarioInfo(); this.markCards(); } },
      el('option', { value: '', text: t('free_play') }), ...this.scenarios.map(s => el('option', { value: s.id, text: scenarioText(s).title })));
    this.inputs.scenario = sel;
    const num = (id, label, min, max, step, val) => { const i = el('input', { type: 'number', id, min, max, step, value: val, oninput: () => { this.updateBmi(); this.queuePreview(); } }); this.inputs[id] = i; return el('label', { class: 'f' }, el('span', { text: label }), i); };
    const sex = el('select', { id: 'selSex' }, el('option', { value: 'M', text: t('male') }), el('option', { value: 'F', text: t('female') })); this.inputs.sex = sex;
    sex.addEventListener('change', () => { this.updateBmi(); this.queuePreview(); });
    const tone = el('select', { id: 'selTone', onchange: () => { this.scene.tone = Number(tone.value); this.queuePreview(); } }, ...SKIN_TONES.map((c, i) => el('option', { value: i, text: String(i + 1), selected: i === 2, style: `background:rgb(${c.map(x => Math.round(x * 255)).join(',')})` }))); this.inputs.tone = tone;
    this.dom.bmi = el('div', { class: 'bmi' });
    this.inputs.arousal = { value: this._arousal || 'calm' };                 // the learner's choice survives rebuilding the panel, like the learner id
    this.dom.arBtns = ['calm', 'agitated', 'asleep'].map(v => el('button', { type: 'button', dataset: { arousal: v }, onclick: () => this.setArousal(v) }, t('ar_' + v)));
    this.dom.info = el('div', { class: 'info' });
    // who is the patient: sex buttons and body-shape presets first, exact values below
    sex.hidden = true;
    this.dom.sexBtns = [['M', 'male', '♂'], ['F', 'female', '♀']].map(([v, k, g]) => el('button', { type: 'button', dataset: { sex: v }, onclick: () => { sex.value = v; sex.dispatchEvent(new Event('change')); } }, el('span', { class: 'g', text: g }), t(k)));
    this.dom.shapeBtns = SHAPES.map(([k, b]) => el('button', { type: 'button', dataset: { bmi: b }, title: `${t('bmi')} ${b}`, onclick: () => {
      const h = Number(this.inputs.inH.value) || 175, w = Math.round(b * (h / 100) ** 2);
      this.inputs.inW.value = Math.max(35, Math.min(250, w)); this.updateBmi(); this.queuePreview();
    } }, el('i', { class: 'shape', style: `--fat:${((b - 17.5) / 27.5).toFixed(2)}` }), t(k)));
    S.append(sel,
      el('div', { class: 'f wide' }, el('span', { text: t('who_patient') }), el('div', { class: 'seg sexseg', role: 'group', 'aria-label': t('sex') }, ...this.dom.sexBtns)),
      el('div', { class: 'f wide' }, el('span', { text: t('body_shape') }), el('div', { class: 'shapes', role: 'group', 'aria-label': t('body_shape') }, ...this.dom.shapeBtns)),
      el('div', { class: 'f wide', title: t('ar_help') }, el('span', { text: t('who_state') }), el('div', { class: 'seg sexseg seg3', role: 'group', 'aria-label': t('who_state') }, ...this.dom.arBtns)),
      el('div', { class: 'row4 vals' }, sex, num('inAge', t('age'), 18, 100, 1, 45), num('inH', t('height'), 140, 210, 1, 175), num('inW', t('weight'), 35, 250, 1, 80)),
      el('div', { class: 'row2' }, el('label', { class: 'f' }, el('span', { text: t('skin') }), tone), this.dom.bmi),
      el('label', { class: 'f wide' }, el('span', { text: t('learner') }), this.inputs.learner = el('input', { type: 'text', id: 'inLearner', maxlength: 64, autocomplete: 'off', value: this._learner || '', oninput: e => { this._learner = e.target.value; } })),
      el('button', { id: 'btnStart', class: 'primary big wide', onclick: () => { if (!this.updateBmi()) return; this.startMode(this._view); this.onStart?.(this.readSetup()); }, text: this.sim.patient ? t('restart') : t('start_case') }), this.dom.info);
    if (this.dom.menuR) this.dom.menuR.hidden = this._view === 'home';
    this.buildCards(); this.syncSpecInputs(); this.showScenarioInfo(); stepify(S);
  }
  syncSpecInputs() {
    const id = this.inputs.scenario.value, sc = this.scenarios.find(s => s.id === id), sp = sc ? sc.spec : { sex: 'M', age: 45, heightCm: 175, weightKg: 80 };
    this.inputs.sex.value = sp.sex; this.inputs.inAge.value = sp.age; this.inputs.inH.value = sp.heightCm; this.inputs.inW.value = sp.weightKg; this.setArousal(sp.arousal ?? this.inputs.arousal.value); this.updateBmi(); this.queuePreview();   // the case sets the body; the patient state stays the learner's choice unless the case names one
  }
  setArousal(v) {
    this._arousal = this.inputs.arousal.value = ['calm', 'agitated', 'asleep'].includes(v) ? v : 'calm';
    for (const x of this.dom.arBtns || []) { const on = x.dataset.arousal === this.inputs.arousal.value; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }
  }
  updateBmi() {
    const num = (i) => (i.value.trim() === '' ? NaN : Number(i.value)), h = num(this.inputs.inH), w = num(this.inputs.inW);
    for (const x of this.dom.sexBtns || []) x.classList.toggle('on', x.dataset.sex === this.inputs.sex.value);
    const bad = bodyProblem({ age: num(this.inputs.inAge), heightCm: h, weightKg: w }), b = h > 0 && w > 0 ? bmiOf(w, h) : NaN;   // every field, empty included
    const near = Number.isFinite(b) ? SHAPES.reduce((best, [, v], i) => (Math.abs(v - b) < Math.abs(SHAPES[best][1] - b) ? i : best), 0) : -1;
    (this.dom.shapeBtns || []).forEach((x, i) => x.classList.toggle('on', i === near && Math.abs(SHAPES[i][1] - b) < 4));
    this.dom.bmi.textContent = !bad ? `${t('bmi')} ${b.toFixed(1)} - ${t('bmi_class')[bmiClass(b)]}` : bad === 'bmi' ? `${t('bmi')} ${b.toFixed(1)} - ${t('bmi_range')}` : t('body_' + bad);
    this.dom.bmi.classList.toggle('bad', !!bad); const sb = document.getElementById('btnStart'); if (sb) sb.disabled = !!bad;
    return !bad;
  }
  showScenarioInfo() {
    const id = this.inputs.scenario.value, sc = this.scenarios.find(s => s.id === id); this.dom.info.replaceChildren();
    if (!sc) return; const x = scenarioText(sc);
    this.dom.info.append(el('p', { class: 'summary', text: x.summary }), el('div', { class: 'muted small', text: `${t('kind_' + sc.kind)} · ${t('lvl_' + sc.difficulty)} · ${Math.round(sc.durationS / 60)} min` }));
  }
  readSetup() {
    const id = this.inputs.scenario.value || null;
    return { scenarioId: id, spec: { sex: this.inputs.sex.value, age: Number(this.inputs.inAge.value), heightCm: Number(this.inputs.inH.value), weightKg: Number(this.inputs.inW.value), arousal: this.inputs.arousal.value }, tone: Number(this.inputs.tone.value), learner: this.inputs.learner.value.trim() };
  }

  buildRight() {
    const R = this.dom.right;
    // one click connects the standard monitoring while nothing is plugged in (attaching it stays the learner's action)
    this.dom.monAttach = el('button', { class: 'mon-attach', hidden: true, 'aria-label': `${t('mon_attach')} – ${t('mon_attach_sub')}`, title: t('mon_attach_sub'), onclick: () => { this.act({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true, capnography: true } }, t('mon_attached')); this.act({ type: 'nibp.cycle' }); } }, el('b', { text: t('mon_attach') }), el('span', { class: 'small', text: t('mon_attach_sub') }));
    this.dom.monWrap = el('div', { class: 'monWrap' }, this.monCanvas, this.dom.monAttach);
    this.dom.effList = el('ol', { class: 'eff-list', 'aria-live': 'polite' });
    this.dom.effBox = el('section', { class: 'card effects' }, el('h3', { text: t('eff_title') }), this.dom.effList, el('p', { class: 'muted small eff-empty', text: t('eff_empty') }));
    this.dom.effEmpty = this.dom.effBox.querySelector('.eff-empty');
    this.effLines.forEach(x => this.dom.effList.append(x));
    this.dom.teach = el('section', { class: 'card teach', hidden: !this.teach });
    this.dom.trend = el('canvas', { class: 'trend', width: 480, height: 150, 'aria-label': t('tr_title') });
    // the action log lives behind the "Log" button of the top bar (pop-over), leaving the right column to monitor, effects and trends
    this.dom.logBox = el('section', { class: 'card log logpop', hidden: true, role: 'dialog', 'aria-label': t('log') },
      el('div', { class: 'phead' }, el('h3', { text: t('log') }), el('button', { class: 'x', 'aria-label': t('close'), title: t('close'), onclick: () => this.toggleLog(false), text: '×' })),
      this.dom.logList = el('ol', { 'aria-live': 'polite' }));
    this.coach ??= new Coach(this); this.coach.render(true);
    R.append(this.dom.monWrap, this.coach.box, this.dom.effBox, this.dom.teach, el('section', { class: 'card trends' }, el('h3', { text: t('tr_title') }), this.dom.trend));
    this.logLines.forEach(l => this.dom.logList.prepend(el('li', { text: l })));
  }

  // ---------------------------------------------------------------- floating markers over the 3D scene
  syncPins() {
    if (!this.dom.pins) return;
    this.dom.pins.replaceChildren(); this.pinEls = [];
    for (const pin of this.scene.pins || []) {
      const b = el('button', { class: 'pin', dataset: { id: pin.id }, tabindex: '-1', 'aria-label': t(pin.label), onclick: () => this.hotspot(pin.h), onpointerenter: () => { this.scene.hover = pin.h; }, onpointerleave: () => { this.scene.hover = null; } }, el('i', { class: 'dot' }), el('span', { class: 'lbl', text: t(pin.label) }));
      this.dom.pins.append(b); this.pinEls.push({ b, pin });
    }
  }
  updatePins() {
    this.updateFx();
    if (!this.dom.pins) return;
    const show = this.hints && !this.menuOpen && this.sim.patient && !this.sim.finished;
    this.dom.pins.hidden = !show; if (!show || !this.pinEls) return;
    for (const { b, pin } of this.pinEls) { const s = this.scene.project(pin.pos); if (!s || !s.visible) { b.hidden = true; continue; } b.hidden = false; b.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`; }
  }
  escape() { if (this.dom.logBox && !this.dom.logBox.hidden) this.toggleLog(false); else if (this.menuOpen && this.sim.patient) this.closeMenu(true); else if (this.panelOpen) this.closePanel(); else this.phone?.escape(); }

  // ---------------------------------------------------------------- patient-dependent panels
  refreshCard() {
    const sc = this.scenarios.find(s => s.id === this.sim.scenarioId);
    this.dom.card.replaceChildren();
    if (!sc) { this.dom.card.hidden = true; return; }
    const x = scenarioText(sc);
    this.dom.card.append(el('div', { class: 'phead' }, el('h3', { text: x.title }), el('button', { class: 'x', 'aria-label': t('collapse'), title: t('collapse'), onclick: () => this.toggleBrief(false), text: '×' })), el('p', { class: 'summary', text: x.summary }), el('h4', { text: t('objectives') }), el('ul', {}, x.learning.map(l => el('li', { text: l }))));
  }
  /** resumed: a case rebuilt after a reload (sim.restore): nothing is added to its log, no pre-brief, and its journal is rebuilt. */
  onSessionStart(resumed = false) {
    this.closeMenu(false); this._speedBefore = 0;
    this.echoLab?.stop(); this.bronch?.stop(); this._busy = null;                 // the last patient's echo or scope window does not stay open, nor its "under way" wait
    this.logLines = []; this.dom.logList.replaceChildren(); this.guide = null; this._card = null; this._cardTicks = {}; this.practiceOf = null; this._unseen = 0; this._logBadge(); this.toggleLog(false);
    this.handsOn?.end(); this._cprWarnT = null; this.lastDebrief?.remove(); this.lastDebrief = null;   // no instrument still in hand, no warning timer and no debrief from the last patient
    this.effects.reset(); this.effLines = []; this.dom.effList.replaceChildren(); this.drugClock = {}; this._labsSeen = 0;
    // a ward stay is followed over its rounds, so the card says what it is waiting for rather than promising minutes
    if (this.dom.effEmpty) this.dom.effEmpty.textContent = t(this.sim.patient?.ward ? 'eff_empty_ward' : 'eff_empty');
    this.speaker?.reset(); this.bodySound?.stop(); this._talkS = null; this._saidAt = 0; if (this.dom.say) this.dom.say.hidden = true;
    document.querySelectorAll('.ecg12-modal').forEach(m => m.remove());   // the last patient's 12-lead does not stay open
    // free play (physiology lab, instructor): standard monitoring connected from the start; in scored cases it is the learner's job
    if (resumed) this._rebuildLog();
    else if (!this.sim.scenarioId && ['lab', 'instructor', undefined].includes(this._mode)) { this.sim.act({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true, capnography: true } }); this.sim.act({ type: 'nibp.cycle' }); }
    this.refreshCard(); this.dom.card.hidden = !this.scenarios.find(s => s.id === this.sim.scenarioId);
    this.panelOpen = false; this.dom.panelWrap.hidden = true; this._alarmMode = null; this.dom.alarm.hidden = this.dom.alarmText.hidden = true;
    this.buildTabs();
    this.syncSetupFromSession(); this.syncPins(); this.syncChrome();
    const skill = this.pendingSkill && PROCEDURES.find(pr => pr.id === this.pendingSkill);
    if (skill && !resumed) {                                        // skills training: the patient starts without the equipment this procedure puts on, so the learner places it
      const p = this.sim.patient, prm = Object.fromEntries((skill.params || []).map(k => [k, PARAMS[k]?.opts?.[0]?.[0]])), off = equipmentOf(skill, { p, b: p.body, prm }).filter(k => hasEquipment(p, k));
      if (off.length) this.sim.act({ type: 'equipment.remove', items: off });
      setTimeout(() => this.startGuide(skill), 400);
    }
    this.liveLink?.start();                                         // live instructor channel (online sessions only)
    this.dom.teamBox?.replaceChildren();
    this._teamId = Math.max(0, ...(this.sim.patient?.team?.orders || []).map(o => Number(o.id) || 0));   // after a resume the ids carry on from the log, or the next order is refused as a duplicate
    this.coach?.start(); if (this.coach && this.pendingSkill) this.coach.box.hidden = true;   // skills training: the guided panel is the help
    const sc0 = this.scenarios.find(s => s.id === this.sim.scenarioId);
    if (this.phone?.on) this.toggleBrief(false);                     // a phone keeps the patient in view: the briefing is in the menu, and the pre-brief has just shown it
    if (sc0 && !this.pendingSkill && !resumed) { const sp = this.sim.speed; this.sim.setSpeed(0); prebrief(scenarioText(sc0), !!this.teamMode, this._missedNames(sc0.id, missedLast(loadProgress(), sc0.id))).then((r) => { this.setTeam(!!r?.team); if (this.sim.patient && !this.sim.finished && this.sim.speed === 0) this.sim.setSpeed(sp || 1); }); }   // scored case: pre-brief first, the clock waits
    if (this.sim.patient?.ward) { this.wardView = new WardView(this); this.tab = 'tab_ward'; this.panelOpen = true; this.dom.card.hidden = true; this.buildTabs(); this.phone?.setTall(true); }   // infectiology cases open the ward workspace
    if (this.scenarios.find(s => s.id === this.sim.scenarioId)?.kind === 'Echo') setTimeout(() => this.echoLab?.start(), 400);   // focused echo cases open the echo window
    this.dom.pins.classList.add('learn'); clearTimeout(this._learnT); this._learnT = setTimeout(() => this.dom.pins.classList.remove('learn'), 8000);   // names of the markers show for 8 s, then only on hover
  }
  /** The journal of a resumed case, rebuilt from its replayed log with each action's own time. */
  _rebuildLog() {
    const p = this.sim.patient; if (!p) return;
    for (const e of p.log) { if (e.type === 'instructor.inject') continue; const d = e.refused && e.type === 'defib.shock' ? t('ev_shock_try') : this.describe(e); if (!d) continue; this.logLines.push(`[${mmss(e.t)}] ${e.refused ? '✗ ' : ''}${d}`); }   // a refused shock was not delivered
    if (this.logLines.length > 300) this.logLines.splice(0, this.logLines.length - 300);
    this.logLines.forEach(l => this.dom.logList.prepend(el('li', { text: l })));
  }
  /** Re-open the case menu with the running case's values (so "restart" and a language change keep what was chosen). */
  syncSetupFromSession() {
    if (!this.sim.session) return;
    this.buildSetup(); this.inputs.scenario.value = this.sim.scenarioId || ''; this.markCards(); this.showScenarioInfo();
    const sp = this.sim.session.spec; this.inputs.sex.value = sp.sex; this.inputs.inAge.value = sp.age; this.inputs.inH.value = sp.heightCm; this.inputs.inW.value = sp.weightKg; this.setArousal(sp.arousal); this.updateBmi(); this.inputs.tone.value = String(this.liveTone ?? this.scene.tone);
    this.dom.resume.hidden = false;
  }
  /** The briefing (the case and its objectives), shown or put away. */
  toggleBrief(open = this.dom.card.hidden) { if (open && !this.dom.card.firstChild) return; if (open) this.phone?.alone('brief'); this.dom.card.hidden = !open; this.phone?.sync(); }
  toggleTab(k) { if (this.panelOpen && this.tab === k) this.closePanel(); else this.openTab(k); }
  openTab(k) { this.phone?.alone('panel'); if (k === 'tab_ward') this.phone?.setTall(true); this.tab = k; this.panelOpen = true; { const f = { tab_airway: 'head', tab_circ: 'chest', tab_drugs: 'arm', tab_fluids: 'arm', tab_proc: 'chest' }[k]; if (f && this.sim.patient && !this.menuOpen) this.scene.setCamera(f); } this.dom.card.hidden = true; if (this.sim.patient) this.buildTabs(); }   // the briefing makes room for the action panel
  closePanel() { this.panelOpen = false; this.buildTabs(); this.phone?.sync(); if (this.sim.patient && !this.menuOpen) this.scene.setCamera('default'); }   // back to the overview of the patient
  buildTabs() {
    this.bronch?.syncGuide();                                     // the scope window repeats the current guided step
    const wardCase = !!this.sim.patient?.ward;                    // infectiology: only the ward workspace is relevant
    this.dom.dockBtns.forEach(b => { b.hidden = wardCase !== (b.dataset.tab === 'tab_ward'); });
    this.dom.left?.classList.toggle('ward-mode', wardCase && this.panelOpen && this.tab === 'tab_ward');
    this.dom.dockBtns.forEach(b => { const on = this.panelOpen && b.dataset.tab === this.tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    this.dom.panelWrap.hidden = !this.panelOpen || !this.sim.patient;
    if (this.dom.hint) this.dom.hint.hidden = !this.dom.panelWrap.hidden || !this.sim.patient || this.menuOpen;   // the shortcut hint would sit under the open panel
    this.phone?.sync();
    if (this.dom.panelWrap.hidden) return;
    const inner = this.phone?.on && this.tab === 'tab_guide' ? (this.guide ? L(this.guide.proc).replace(/ \(.*\)$/, '') : this._card ? cardText(cardOf(this._card)).title : '') : '';   // a phone names the procedure and the step in the head, instead of a second title under it
    this.dom.panelTitle.textContent = inner || t(this.tab); this.dom.panelBack.hidden = !inner;
    this.dom.panelStep.hidden = !(inner && this.guide?.step); this.dom.panelStep.textContent = this.guide?.step ? `${this.guide.i + 1}/${this.guide.proc.steps.length}` : '';
    const P = this.dom.panel; P.replaceChildren(); P.className = 'panel';
    if (this._builtTab !== this.tab) { P.scrollTop = 0; this._builtTab = this.tab; }   // another section opens at its top, not where the last one was scrolled   // a workspace (the infectiology ward) may have restyled the panel: start clean for every tab
    const b = this.sim.patient.body;
    queueMicrotask(() => { if (!(this.phone?.on && this.tab === 'tab_guide' && this.guide)) this._pageify(P, this.tab); stepify(P); });   // a phone shows the running step on one page (phone.css)
    ({ tab_guide: () => this.panelGuide(P), tab_drugs: () => this.panelDrugs(P, b), tab_fluids: () => { this.panelFluids(P); fluidsExtra(this, P); }, tab_airway: () => this.panelAirway(P, b), tab_circ: () => { this.panelCirc(P); pacingExtra(this, P); }, tab_proc: () => { this.panelProc(P); procExtra(this, P); }, tab_orders: () => { this.panelOrders(P); ordersExtra(this, P); }, tab_ward: () => (this.wardView ??= new WardView(this)).render(P) })[this.tab]();
  }

  /** The injection under way: what the hands are doing (cleaning the port, connecting, injecting with the seconds left, flushing),
   *  or that a slow drug now runs on a syringe driver. Real time, shortened with the simulation speed like the gesture. */
  _injTick() {
    const nowMs = performance.now(); this._injQ = (this._injQ || []).filter(q => q.end + (q.plan.pump ? 4000 : 0) > nowMs);
    const j = this._injQ.find(q => q.t0 <= nowMs) || null; let box = this.dom.inj;
    if (!box) { box = this.dom.inj = el('div', { class: 'inj', 'aria-live': 'polite', hidden: true }); this.dom.say?.after(box); }
    if (!j) { box.hidden = true; return; }
    const s = (performance.now() - j.t0) / 1000, P = j.ph, pl = j.plan;
    if (s > P.dur + (pl.pump ? 4 : 0)) { box.hidden = true; return; }
    const left = (k) => Math.max(0, Math.ceil(P[k][1] - s));
    const txt = pl.route === 'neb' ? t('inj_neb') : s < P.swab[1] ? t('inj_swab') : s < P.connect[1] ? t(pl.route === 'iv' ? 'inj_connect' : 'inj_needle')
      : pl.pump ? t('inj_pump', { m: Math.round(pl.pushS / 60) }) : s < P.push[1] ? t('inj_push', { s: left('push') }) : s < P.flush[1] && pl.flushMl ? t('inj_flush', { ml: pl.flushMl }) : t('inj_done');
    const waiting = this._injQ.filter(q => q.t0 > nowMs).length;
    box.hidden = false; box.replaceChildren(el('b', { text: j.name }), el('span', { text: txt }), ...(waiting ? [el('i', { text: t('inj_next', { n: waiting }) })] : []));
  }
  /** The right column never scrolls: the trends chart is shown only when there is room for it under the monitor, the coach and the effects. */
  _fitRight() {
    const R = this.dom.right, tr = R?.querySelector(':scope > .trends'); if (!tr || !R.clientHeight) return;
    const gap = parseFloat(getComputedStyle(R).rowGap) || 8;
    let used = 0; for (const c of R.children) if (c !== tr && !c.hidden && c.getClientRects().length) used += Math.max(c.getBoundingClientRect().height, c.scrollHeight) + gap;   // what the others need, not what they were squeezed to
    const fit = R.clientHeight - used >= 150;
    if (tr.hidden === fit) tr.hidden = !fit;
  }
  /** One page at a time inside a section: each heading (h4) or group (details) becomes a page, chosen from a row of chips
   *  at the top, so a section fits on the screen without scrolling. What comes before the first heading stays visible. */
  _pageify(P, tab) {
    if (P.isConnected && !P.querySelector(':scope > .pg-bar')) for (const p of P.querySelectorAll('p.muted.small, .pw-coach > p')) p.addEventListener('click', () => p.classList.toggle('open'));   // help cut to two lines on a phone opens on tap
    if (!P.isConnected || P.querySelector(':scope > .pg-bar') ) return;
    const SHORT = Object.fromEntries(['sg_needle_h', 'sg_tube_h', 'sg_fona_h', 'pr_other', 'px_title', 'px_regional', 'niv_title', 'va_title', 'sc_title', 'od_monitor', 'aw_device', 'cp_cpr', 'pc_title', 'mech_title'].map(k => [t(k), t('pg_' + k)]));
    const pages = []; let cur = null;
    for (const n of [...P.children]) {
      const isSum = n.tagName === 'DETAILS' && n.firstElementChild?.tagName === 'SUMMARY';
      if (n.tagName === 'SECTION' && n.classList.contains('wd-box') && n.firstElementChild?.tagName === 'H4') {   // the ward: each box a page
        cur = { title: n.firstElementChild.textContent.trim(), box: el('div', { class: 'pg' }) }; pages.push(cur); n.firstElementChild.remove(); n.replaceWith(cur.box); cur.box.append(n); cur = null; continue;
      }
      if (n.tagName === 'H4' || isSum) {
        cur = { title: (isSum ? n.firstElementChild : n).textContent.trim(), box: el('div', { class: 'pg' }) }; pages.push(cur);
        if (isSum) { n.firstElementChild.remove(); cur.box.append(...n.childNodes); } n.replaceWith(cur.box); continue;
      }
      if (cur) cur.box.append(n);
    }
    if (pages.length < 2) { for (const pg of pages) pg.box.prepend(el('h4', { text: pg.title })); return; }
    this._pg ??= {};
    const bar = el('div', { class: 'pg-bar', role: 'tablist' });
    const show = (i) => {
      this._pg[tab] = pages[i].title;
      pages.forEach((pg, j) => { pg.box.hidden = j !== i; bar.children[j].classList.toggle('on', j === i); bar.children[j].setAttribute('aria-selected', String(j === i)); });
      this._dockKey = null;                                                    // the pointer may now find its control
    };
    pages.forEach((pg, i) => { pg.box.setAttribute('role', 'tabpanel'); bar.append(el('button', { type: 'button', class: 'pg-chip', role: 'tab', title: pg.title, text: SHORT[pg.title] && !SHORT[pg.title].startsWith('pg_') ? SHORT[pg.title] : pg.title, onclick: () => show(i) })); });
    pages[0].box.before(bar);
    show(Math.max(0, pages.findIndex(pg => pg.title === this._pg[tab])));
  }
  /** A control on a page not shown: the chip of its page stands in for it (the pointer and the tip go there). */
  _onPage(elm) {
    const pg = elm?.closest?.('.pg[hidden]'); if (!pg) return elm;
    const pgs = [...pg.parentNode.querySelectorAll(':scope > .pg')], bar = pg.parentNode.querySelector(':scope > .pg-bar');
    return bar?.children[pgs.indexOf(pg)] || elm;
  }

  act(ev, label) {
    if (this.teamMode && !this.guide && ev.type in TEAM_ACTS && this.sim.patient && !this.sim.finished) return this.teamOrder(ev, label);   // team mode: the order goes to a team member first
    return this.actNow(ev, label);
  }
  actNow(ev, label) {
    const r = this.sim.act(ev);
    if (r && r.ok !== false && this.sim.patient) {                // the pointer waits while it works: a procedure, a lab, an infusion, a ventilator change
      const s = ev.type === 'fluid.bolus' ? (ev.minutes || 0) * 60 : ev.type === 'vent.set' || ev.type === 'o2.mask' ? 45 : /^(procedure|airway)\./.test(ev.type) || ev.type === 'lab.order' ? r.willTakeS || 0 : 0;
      if (s > 0) this._busy = { key: ev.type + (ev.kind || ''), until: this.sim.patient.t + s };
    }
    if (r && r.ok === false) this.toast(errText(r.error) || t('err_generic'), true); else if (label) this.toast(label + (r && r.willTakeS ? ` (${Math.round(r.willTakeS)} s)` : ''));
    return r;
  }
  /** Manual compression: ensures the compressor is in manual mode (fatigue applies), then delivers one compression. */
  manualCompress(depth = Number(document.getElementById('inCprDepth')?.value) || 5.5) {
    const p = this.sim.patient; if (!p || this.sim.finished) return;
    if (p.cpr.mode !== 'manual') this.sim.act({ type: 'cpr.start', mode: 'manual', surface: document.getElementById('selSurf')?.value || p.cpr.surface });
    this.sim.act({ type: 'cpr.compress', depth });
  }
  btn(label, fn, cls = '', attrs = {}) { return el('button', { class: cls, onclick: fn, text: label, ...attrs }); }

  /** Guided-step help by level: beginner sees why, what to do and what the step will do to the patient; intermediate sees the
   *  reason on request; expert sees the step title only. */
  _stepHelp(cur, ctx, evs, handStep) {
    const lv = this.level, why = cur.why ? L(cur.why) : '';
    if (lv === 'expert') return [];
    if (lv === 'intermediate') return why ? [el('details', { class: 'pw-why' }, el('summary', { text: t('pw_why') }), el('p', { text: why }))] : [];
    if (this.phone?.on) return [handStep ? el('p', { class: 'pw-howto' }, t('pw_drag_s', { tool: L(TOOLS[cur.hand.tool]) || cur.hand.tool })) : null, why ? el('p', { class: 'pw-reason', text: why }) : null].filter(Boolean);   // what to do first, then the reason (one line, a tap opens it)
    const effects = evs(cur).filter(e => e.type !== 'note').map(e => this.describe(e)).filter(Boolean);
    return [why ? el('p', { text: why }) : null,
      el('p', { class: 'pw-howto' }, el('b', { text: t('pw_howto') + ' ' }), handStep ? t('pw_drag', { tool: L(TOOLS[cur.hand.tool]) || cur.hand.tool }) : t('pw_press')),
      effects.length ? el('p', { class: 'small muted pw-effects' }, el('b', { text: t('pw_effects') + ' ' }), effects.join(' · ')) : null].filter(Boolean);
  }
  /** Live countdown in each drug card after a bolus: to the first sign on the monitor, then to the peak. */
  _drugCountdowns(p) {
    const mm = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    for (const box of this.dom.panel.querySelectorAll('.dcount[data-drug]')) {
      const c = this.drugClock?.[box.dataset.drug];
      const el_ = (sel) => box.querySelector(sel);
      if (!c) { box.hidden = true; continue; }
      const e = p.t - c.t0, peak = c.peakS ?? 0, end = Math.max(peak, c.onsetS ?? 0) + 60;
      if (e > end) { box.hidden = true; delete this.drugClock[box.dataset.drug]; continue; }
      box.hidden = false;
      let txt, frac, phase;
      if (c.onsetS != null && e < c.onsetS) { phase = 'wait'; txt = `⏳ ${t('cd_onset')} ${mm(c.onsetS - e)}`; frac = e / c.onsetS; }
      else if (e < peak) { phase = 'on'; txt = `${c.onsetS != null ? '✔ ' + t('cd_visible') : t('cd_novisible')} · ${t('cd_peak')} ${mm(peak - e)}`; frac = e / peak; }
      else { phase = 'peak'; txt = '◎ ' + t('cd_peak_now'); frac = 1; }
      box.dataset.phase = phase; el_('.dc-txt').textContent = txt; el_('.dc-bar i').style.width = `${Math.min(100, frac * 100).toFixed(0)}%`;
    }
  }
  /** Time to a visible effect on the monitor and to the peak at the site of action, for this patient, drug by drug in the
   *  background (see onset.js). The source of each drug model is shown; simplified "design" models are flagged. */
  _fillTimings(P) {
    const spec = this.sim.patient?.spec; if (!spec) return;
    const rows = [...P.querySelectorAll('.dtime[data-drug]')], token = (this._timingToken = {});
    const fmtS = (x) => (x == null ? '-' : x < 90 ? `${x} s` : `${(x / 60).toFixed(1).replace('.', getLang() === 'fr' ? ',' : '.')} min`);
    const next = () => {
      if (token !== this._timingToken || !rows.length) return;
      const row = rows.shift(); if (!row.isConnected) return next();
      const k = row.dataset.drug, ref = REFERENCES[DRUGS[k]?.ref], design = !ref || ref.status === 'UNVERIFIED' || DRUGS[k]?.ref === 'design' || DRUGS[k]?.tHalf != null;   // one-compartment drugs: the reference backs the dose, the timing is a simplified model
      let r; try { r = monitorOnset(spec, k, Number(row.dataset.dose)); } catch { r = null; }
      if (r) {
        const sign = r.sign ? (r.sign.k === 'apnoea' ? t('eff_apnoea', { from: r.sign.from }) : r.sign.k === 'rhythm' ? t('eff_rhythm') : `${t('vl_' + r.sign.k)} ${r.sign.dir > 0 ? '↑' : '↓'}`) : null;
        row.replaceChildren(...[
          el('span', { class: 'dt-mon' }, el('b', { text: '⏱ ' + t('dt_monitor') }), ' ', r.onsetS != null ? el('span', {}, `≈ ${fmtS(r.onsetS)} · `, el('i', { text: sign })) : el('span', { class: 'muted', text: t('dt_none') })),
          r.peakS != null ? el('span', { class: 'dt-peak small' }, `${t('dt_peak')} ≈ ${fmtS(r.peakS)}`) : null,
          el('span', { class: 'dt-src small ' + (design ? 'warn' : 'muted'), title: shortCite(ref?.cite), text: design ? t('dt_design') : `${t('dt_model')} ${(ref.cite || '').split(/[.(]/)[0].trim()}` })].filter(Boolean));
      }
      setTimeout(next, 0);
    };
    setTimeout(next, 30);
  }
  /** A bolus far above this patient's usual dose (more than 5 times it) is given only on a second press within 6 s: an overdose stays possible, but never by a slip. */
  _bigDose(k, amt, def, unit) {
    if (!(def > 0 && amt > 5 * def)) { this._bigAsk = null; return false; }
    const now = performance.now(), ask = this._bigAsk;
    if (ask && ask.k === k && ask.amt === amt && now - ask.at < 6000) { this._bigAsk = null; return false; }
    this._bigAsk = { k, amt, at: now }; this.toast(t('dose_big', { x: Math.round(amt / def), usual: def, unit }), true); return true;
  }
  panelDrugs(P, b) {
    const basisW = { lbm: b.lbm, ibw: b.ibw, tbw: b.weightKg };
    for (const grp of DRUG_UI) {
      const sec = el('details', { open: true }, el('summary', { text: t(grp.g + '_s'), title: t(grp.g) }));
      for (const it of grp.items) {
        const d = DRUGS[it.k]; const def = it.fixed ?? Math.min(it.max ?? Infinity, Math.max(it.step, round(it.per * basisW[it.basis], it.step)));   // weight-based, capped at the maximum dose
        const dose = el('input', { type: 'number', min: 0, step: it.step, value: def, 'aria-label': t('dose') + ' ' + drugName(it.k, d.name) });
        const name = drugName(it.k, d.name) + (it.label ? ' (' + t('route_' + it.route) + ')' : '');
        // one line per drug: name, the dose that will be given, and give; tapping the name opens the dose, the time to effect and the infusion
        const det = el('div', { class: 'ddet' });
        const row = el('div', { class: 'drug', dataset: { drug: it.k, ...(it.route ? { route: it.route } : {}) } },
          el('div', { class: 'dhead' },
            el('button', { type: 'button', class: 'dtog', 'aria-expanded': 'false', title: t('dr_more'), onclick: (e) => { const on = row.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(on)); this._dockKey = null; } },
              el('b', { text: name }), it.warn ? el('span', { class: 'warn', title: t('not_in_arrest'), text: ' ⚠' }) : null, el('span', { class: 'drun', text: t('dr_running') })),
            el('span', { class: 'dgv', dataset: { unit: d.unit }, text: `${def} ${d.unit}` }),
            this.btn(it.route && it.route !== 'iv' ? t('route_' + it.route) : t('bolus'), () => { const amt = Number(dose.value); if (this._bigDose(it.k, amt, def, d.unit)) return; this.act({ type: 'drug.bolus', drug: it.k, amount: amt, ...(it.route ? { route: it.route } : {}) }, `${name} ${dose.value} ${d.unit}`); }, 'act dgive')),
          el('div', { class: 'dcount', hidden: true, dataset: { drug: it.k } }, el('span', { class: 'dc-txt' }), el('span', { class: 'dc-bar' }, el('i'))), det);
        det.append(el('div', { class: 'dn' }, el('span', { class: 'muted small rule', text: it.ca ? t('ca_rule', { ml: Math.round(it.fixed / it.ca.mmolPerMl), c: it.ca.mmolPerMl }) : it.fixed ? t('basis_fixed') : `${it.per} ${d.unit}/kg · ${t('basis_' + it.basis)}` }), it.warn ? el('span', { class: 'warn small', text: '⚠ ' + t('not_in_arrest') }) : null),
          el('div', { class: 'dtime', dataset: { drug: it.k, dose: def } }, el('span', { class: 'muted small', text: '⏱ ' + t('dt_computing') })),
          el('div', { class: 'dline' }, el('span', { class: 'dl', text: t('bolus') }), dose, el('span', { class: 'unit', text: d.unit })));
        dose.addEventListener('input', () => { const g = row.querySelector('.dgv'); if (g) { g.dataset.v = dose.value; g.textContent = dose.value + ' ' + d.unit; } });   // the dose on the line is the one Give gives
        if (it.inf) {
          const rate = el('input', { type: 'number', min: 0, step: it.inf.step, value: it.inf.def, 'aria-label': t('rate') + ' ' + name });
          det.append(el('div', { class: 'dline' }, el('span', { class: 'dl', text: t('infusion') }), rate, el('span', { class: 'unit', text: it.inf.unit })),
            el('div', { class: 'dbtns' },
              this.btn('▶ ' + t('dr_start'), () => this.act({ type: 'drug.infusion', drug: it.k, rate: it.inf.toEngine(Number(rate.value), b) }, `${name} ${rate.value} ${it.inf.unit}`), 'act', { title: t('infusion') }),
              this.btn('■ ' + t('stop'), () => this.act({ type: 'drug.stop', drug: it.k }, name + ' - ' + t('stop')), 'ghost')));
        }
        sec.append(row);
      }
      P.append(sec);
    }
    this._fillTimings(P);
  }
  panelFluids(P) {
    const vol = el('input', { type: 'number', id: 'inFluidVol', value: 500, min: 50, max: 3000, step: 50 }), mins = el('input', { type: 'number', id: 'inFluidMin', value: 15, min: 1, max: 120, step: 1 });
    const kind = el('select', { id: 'selFluid', 'aria-label': t('fl_kind') }, el('option', { value: 'balanced', text: t('fl_balanced') }), el('option', { value: 'saline', text: t('fl_saline') }), el('option', { value: 'saline3', text: t('fl_saline3') }), el('option', { value: 'glucose5', text: t('fl_glucose5') }));
    P.append(el('h4', { text: t('fl_crystalloid') }), el('div', { class: 'row3' }, el('label', { class: 'f' }, el('span', { text: t('fl_volume') }), vol), el('label', { class: 'f' }, el('span', { text: t('fl_minutes') }), mins), this.btn(t('fl_give'), () => this.act({ type: 'fluid.bolus', volumeL: Number(vol.value) / 1000, minutes: Number(mins.value), fluid: kind.value }, `${vol.value} mL ${t('fl_' + kind.value)}`), 'act')), el('label', { class: 'f' }, el('span', { text: t('fl_kind') }), kind),
      el('div', { class: 'stack grid2' },
        this.btn(t('fl_prbc'), () => this.act({ type: 'blood.transfuse', kind: 'prbc' }, t('fl_prbc')), 'act'), this.btn(t('fl_whole'), () => this.act({ type: 'blood.transfuse', kind: 'whole' }, t('fl_whole')), 'act'), this.btn(t('fl_ffp'), () => this.act({ type: 'blood.transfuse', kind: 'ffp' }, t('fl_ffp')), 'act'), this.btn(t('fl_plt'), () => this.act({ type: 'blood.transfuse', kind: 'platelets' }, t('fl_plt')), 'act'), this.btn(t('fl_cryo'), () => this.act({ type: 'blood.transfuse', kind: 'cryo' }, t('fl_cryo')), 'act'),
        this.btn(t('fl_tourniquet'), () => this.act({ type: 'bleed.control' }, t('fl_tourniquet')), 'act danger'), this.btn(t('fl_bicarb'), () => this.act({ type: 'bicarb.bolus', mEq: 50 }, t('fl_bicarb')), 'act')));
  }
  panelAirway(P, b) {
    const sel = (id, opts, val) => el('select', { id }, opts.map(([v, l]) => el('option', { value: v, text: l, selected: v === val })));
    // the airway is at the neck and a tube is still in the mouth: that button takes the tube out, not the neck (engine: patient.js airway.set)
    const oralOnly = this.sim.patient?.airway.device === 'fona' && !!this.sim.patient?.tube?.placed;
    const o2 = sel('selO2', Object.entries(O2).map(([k, v]) => [k, t(v.key)]), 'room'), mode = sel('selMode', [['ctrl', t('aw_ctrl')], ['spont', t('aw_spont')]], 'ctrl');
    const depth = el('input', { type: 'number', id: 'inTubeDepth', value: this.sim.patient?.spec.sex === 'F' ? 21 : 23, min: 12, max: 32, step: 0.5 });   // common practice; the bronchoscope shows whether it suits this patient
    const rate = el('input', { type: 'number', id: 'inVr', value: 12, min: 0, max: 40 }), vt = el('input', { type: 'number', id: 'inVt', value: 6, min: 3, max: 12, step: 0.5 }), fio2 = el('input', { type: 'number', id: 'inVf', value: 1.0, min: 0.21, max: 1, step: 0.05 }), peep = el('input', { type: 'number', id: 'inVp', value: 5, min: 0, max: 20 });
    P.append(
      el('h4', { text: t('aw_position') }), el('div', { class: 'row2' }, this.btn(t('aw_headup'), () => this.act({ type: 'position.set', headUp: true }, t('aw_headup')), 'act'), this.btn(t('aw_flat'), () => this.act({ type: 'position.set', headUp: false }, t('aw_flat')), 'act')),
      el('h4', { text: t('pt_talk') }), el('div', { class: 'row2' }, this.btn(t('pt_wake'), () => this.act({ type: 'patient.talk', how: 'wake' }, t('pt_wake')), 'act'), this.btn(t('pt_reassure'), () => this.act({ type: 'patient.talk', how: 'reassure' }, t('pt_reassure')), 'act')),
      el('h4', { text: t('aw_o2') }), el('div', { class: 'row2' }, o2, this.btn(t('apply'), () => { const o = O2[o2.value]; this.act({ type: 'o2.mask', fio2: o.fio2, seal: o.seal }, t(o.key)); }, 'act')),
      el('div', { class: 'row2' }, this.btn(t('aw_apox'), () => this.act({ type: 'apox.set', on: true, fio2: 1, eff: 0.5 }, t('aw_apox')), 'act')),
      el('h4', { text: t('aw_device') }), el('div', { class: 'stack' }, this.btn(t('aw_chin'), () => this.act({ type: 'airway.set', device: 'chin_lift' }, t('aw_chin')), 'act'), this.btn(t('aw_jaw'), () => this.act({ type: 'airway.set', device: 'jaw_thrust' }, t('aw_jaw')), 'act'), this.btn(t('aw_opa'), () => this.act({ type: 'airway.set', device: 'opa' }, t('aw_opa')), 'act'), this.btn(t('aw_sga'), () => this.act({ type: 'airway.set', device: 'sga' }, t('aw_sga')), 'act'), this.btn(t(oralOnly ? 'aw_remove_oral' : 'aw_remove'), () => this.act({ type: 'airway.set', device: 'none' }, t(oralOnly ? 'aw_remove_oral' : 'aw_remove')), 'act', { id: 'btnAwRemove' }), this.btn(t('aw_intubate_vl'), () => this.act({ type: 'airway.intubate', scope: 'video', depthCm: Number(depth.value) }, `${t('aw_intubate_vl')} ${depth.value} cm`), 'act primary'), this.btn(t('aw_intubate_dl'), () => this.act({ type: 'airway.intubate', scope: 'direct', depthCm: Number(depth.value) }, `${t('aw_intubate_dl')} ${depth.value} cm`), 'act'), this.btn(t('aw_none'), () => this.act({ type: 'airway.set', device: 'none' }, t('aw_none')), 'act')),
      el('div', { class: 'row2' }, el('label', { class: 'f' }, el('span', { text: t('aw_depth') }), depth), this.btn(t('aw_bronch'), () => this.bronch?.start(), 'act', { id: 'btnBronch' })),
      el('h4', { text: t('aw_vent') }),
      el('div', { class: 'row2' }, this.btn(t('aw_bvm_start'), () => this.act({ type: 'vent.set', settings: { mode: 'ctrl', rate: 10, vt: Math.round(7 * b.pbw), fio2: 1, peep: 0, seal: this.sim.patient.airway.intubated || this.sim.patient.airway.device === 'sga' ? 0.97 : 0.85 } }, t('aw_bvm_start')), 'act primary', { id: 'btnBvm' }), this.btn(t('aw_vent_stop'), () => this.act({ type: 'vent.set', settings: { mode: 'spont' } }, t('aw_vent_stop')), 'act')), el('div', { class: 'row4' }, el('label', { class: 'f' }, el('span', { text: t('aw_mode') }), mode), el('label', { class: 'f' }, el('span', { text: t('aw_rate') }), rate), el('label', { class: 'f' }, el('span', { text: t('aw_vt') }), vt), el('label', { class: 'f' }, el('span', { text: t('aw_fio2') }), fio2)),
      el('div', { class: 'row2' }, el('label', { class: 'f' }, el('span', { text: t('aw_peep') }), peep), this.btn(t('aw_set'), () => this.act({ type: 'vent.set', settings: { mode: mode.value, rate: Number(rate.value), vt: Number(vt.value) * b.pbw, fio2: Number(fio2.value), peep: Number(peep.value), seal: this.sim.patient.airway.intubated ? 0.97 : 0.85 } }, t('aw_set')), 'act primary')),
      el('h4', { text: t('mech_title') }), this.mechBlock());   // the ventilator curves: a page of their own
    nivExtra(this, P);
    vaporizerExtra(this, P);
  }
  /** Ventilator mechanics read-out and pressure / flow / volume curves (engine mechanics.js, display only). */
  mechBlock() {
    const vals = el('div', { class: 'mech-vals' });
    const cv = el('canvas', { class: 'mech-curves', width: 600, height: 300, 'aria-label': t('mech_curves') });
    this.dom.mech = { vals, cv, box: el('div', { class: 'mech' }, el('p', { class: 'muted small mech-off', text: t('mech_off') }), vals, cv) };
    return this.dom.mech.box;
  }
  _mechTick(p) {
    const d = this.dom.mech; if (!d || !d.box.isConnected) return;
    const m = mechanics(p); d.box.classList.toggle('on', !!m); if (!m) return;
    const warn = (k, v) => (k === 'pplat' && v > 30) || (k === 'dp' && v > 15) || (k === 'peepi' && v > 2) || (k === 'ppeak' && v > 40);
    const rows = [['ppeak', 'Ppeak', m.ppeak, 'cmH₂O'], ['pplat', 'Pplat', m.pplat, 'cmH₂O'], ['dp', 'ΔP', m.dp, 'cmH₂O'], ['peep', 'PEEP', m.peep, 'cmH₂O'], ['peepi', t('mech_peepi'), m.peepi, 'cmH₂O'],
      ['mpaw', t('mech_mpaw'), m.mpaw, 'cmH₂O'], ['crs', 'Crs', m.crs, 'mL/cmH₂O'], ['rrs', 'Rrs', m.rrs, 'cmH₂O/L/s'], ['flow', t('mech_flow'), m.flow, 'L/min']];
    const sig = rows.map(r => r[2]).join('|');
    if (sig !== d.sig) { d.sig = sig; d.vals.replaceChildren(...rows.map(([k, lab, v, u]) => el('div', { class: 'mv' + (warn(k, v) ? ' warn' : ''), title: t('mech_tip_' + k) }, el('span', { text: lab }), el('b', { text: String(v) }), el('i', { text: u })))); }
    // curves over two breaths; the sweep follows the breath the chest is taking, like the ventilator's own screen
    const c = d.cv, g = c.getContext('2d'), W = c.width, H = c.height, tTot = m.ti + m.te, span = 2 * tTot, now = ((this.scene.breathNow?.cycles ?? p.t / tTot) % 2) * tTot;
    g.clearRect(0, 0, W, H);
    const lanes = [['p', '#ffc23d', Math.max(20, m.ppeak * 1.2), 0, 'Paw'], ['f', '#4cc3ff', Math.max(30, 1.15 * m.flow, -1.15 * waveAt(m, m.ti + 1e-6).f), -1, t('mech_flow')], ['v', '#3ee08f', Math.max(300, m.vt * 1.2), 0, 'V']];
    lanes.forEach(([k, col, max, sym, lab], i) => {
      const y0 = i * H / 3, h = H / 3 - 6, base = sym < 0 ? y0 + h / 2 : y0 + h, sc = sym < 0 ? h / 2 / max : h / max;
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(0, base); g.lineTo(W, base); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '13px system-ui'; g.fillText(lab, 4, y0 + 13);
      g.strokeStyle = col; g.lineWidth = 2; g.beginPath();
      for (let x = 0; x <= W; x += 2) { const ss = (x / W) * span; if (ss > now) break; const w = waveAt(m, ss)[k]; const y = base - w * sc; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    });
  }
  panelCirc(P) {
    const rate = el('input', { type: 'number', id: 'inCprRate', value: 110, min: 60, max: 180 }), depth = el('input', { type: 'number', id: 'inCprDepth', value: 5.5, min: 2, max: 8, step: 0.5 }), en = el('input', { type: 'number', id: 'inEnergy', value: 200, min: 50, max: 360, step: 10 });
    const pc = this.sim.patient;   // the section is rebuilt each time it opens: its menus show what is set now, not the defaults
    const surf = el('select', { id: 'selSurf', onchange: () => this.act({ type: 'cpr.surface', surface: surf.value }) }, el('option', { value: 'hard', text: t('cp_hard'), selected: pc?.cpr?.surface !== 'soft' }), el('option', { value: 'soft', text: t('cp_soft'), selected: pc?.cpr?.surface === 'soft' }));
    this.dom.cprFb = el('div', { class: 'fb' }); this.dom.defStatus = el('div', { class: 'fb' });
    P.append(el('h4', { text: t('cp_cpr') }),
      el('div', { class: 'row2' }, el('label', { class: 'f' }, el('span', { text: t('cp_cprrate') }), rate), el('label', { class: 'f' }, el('span', { text: t('cp_cprdepth') }), depth)),
      el('div', { class: 'stack' }, this.btn(t('cp_auto'), () => this.act({ type: 'cpr.start', mode: 'auto', opts: { rate: Number(rate.value), depth: Number(depth.value), ratio: '30:2' }, surface: surf.value }, t('cp_auto')), 'act primary', { id: 'btnCpr' }),
        this.btn(t('cp_cont'), () => this.act({ type: 'cpr.start', mode: 'auto', opts: { rate: Number(rate.value), depth: Number(depth.value), ratio: 'continuous' }, surface: surf.value }, t('cp_cont')), 'act'),
        this.btn(t('cp_manual') + (TOUCH ? '' : '  [C]'), () => this.manualCompress(Number(depth.value)), 'act', { id: 'btnManual' }),
        this.btn(t('cp_switch'), () => this.act({ type: 'cpr.switch' }, t('cp_switch')), 'act'), this.btn(t('cp_stopcpr'), () => this.act({ type: 'cpr.stop' }, t('cp_stopcpr')), 'act danger')),
      el('label', { class: 'f' }, el('span', { text: t('cp_surface') }), surf), this.dom.cprFb,
      el('h4', { text: t('cp_defib') }),
      el('div', { class: 'row2' }, this.btn(t('cp_pads'), () => this.act({ type: 'defib.pads' }, t('cp_pads')), 'act', { id: 'btnPads' }),
        el('label', { class: 'f' }, el('span', { text: t('cp_energy') }), en)),
      el('div', { class: 'row3' }, this.btn(t('cp_charge'), () => { this.act({ type: 'defib.setEnergy', energy: Number(en.value) }); this.act({ type: 'defib.charge' }, t('cp_charge')); }, 'act', { id: 'btnCharge' }), this.btn('⚡ ' + t('cp_shock'), () => this.act({ type: 'defib.shock' }, t('ev_shock')), 'act danger big', { id: 'btnShock' }),
        el('select', { id: 'selDefMode', onchange: e => this.act({ type: 'defib.mode', mode: e.target.value }) }, el('option', { value: 'async', text: t('cp_async'), selected: pc?.defib?.mode !== 'sync' }), el('option', { value: 'sync', text: t('cp_sync'), selected: pc?.defib?.mode === 'sync' }))), this.dom.defStatus);
  }
  panelProc(P) {
    const sel = (id, opts, def) => el('select', { id }, opts.map(([v, l]) => el('option', { value: v, text: l, ...(v === def ? { selected: true } : {}) })));
    const p = this.sim.patient, startSide = p?.chest?.side || 'R';
    const side = sel('selSgSide', [['R', t('sg_R')], ['L', t('sg_L')]], startSide), site = sel('selSgSite', ['mcl2', 'mal5', 'aal5'].map(k => [k, t('site_' + k)]), 'mal5');
    const len = sel('selSgLen', [[50, '50 mm (14G)'], [70, '70 mm'], [80, '80 mm'], [100, '100 mm']], 50);
    const fr = sel('selSgFr', [[14, '14 Fr'], [20, '20 Fr'], [28, '28 Fr'], [32, '32 Fr'], [36, '36 Fr']], 28);
    const tech = sel('selSgTech', [['scalpel_bougie', t('tech_scalpel_bougie')], ['cannula', t('tech_cannula')]], 'scalpel_bougie'), appr = sel('selSgAppr', [['palpate', t('appr_palpate')], ['vertical', t('appr_vertical')]], 'palpate');
    const out = this.dom.sgOut = el('div', { class: 'sgout muted small', id: 'sgOut', role: 'status', 'aria-live': 'polite' });
    const f = (lab, ctl) => el('label', { class: 'f' }, el('span', { text: lab }), ctl);
    const show = (lines) => { out.replaceChildren(...lines.filter(Boolean).map(l => el('div', { text: l }))); out.classList.remove('muted'); if (lines[0]) this.toast(lines[0]); };
    const needle = () => {
      const r = this.act({ type: 'procedure.needle_decompression', side: side.value, site: site.value, needleMm: Number(len.value) }, `${t('sg_needle_h')} ${side.value} - ${len.value} mm`);
      if (!r || r.ok === false) return;
      show([r.hiss ? t('nd_hiss') : r.relieved ? t('nd_relieved') : r.reached ? (r.wrongSide ? t('nd_wrong') : t('nd_noair')) : t('nd_short'), r.risk === 'cardiac' ? t('nd_cardiac') : null, r.reached && r.wrongSide ? t('nd_wrong') : null].filter((x, i, a) => x && a.indexOf(x) === i));
    };
    const examChest = () => { const r = this.act({ type: 'exam.chest' }); if (r?.ok) show(r.findings.map(c => t('f_' + c))); };
    const pocus = () => {
      const r = this.act({ type: 'exam.pocus' }); if (!r?.ok) return;
      const sl = x => `${t('pocus_sliding')} ${x}: ${r.sliding[x] ? t('pocus_present') : t('pocus_absent')}`, w = r.cwtMm;
      show([sl('L'), sl('R'), r.lungPoint ? t('pocus_point') : null, `${t('pocus_cwt')}: ${t('site_mcl2').split(',')[0]} ${w.mcl2} ${t('mm')} · ${t('site_mal5').split(',')[0]} (mal) ${w.mal5} ${t('mm')} · (aal) ${w.aal5} ${t('mm')}`]);
    };
    const neck = (method) => {
      const r = this.act({ type: 'exam.neck', method }, method === 'ultrasound' ? t('sg_neck_us') : null); if (!r?.ok) return;
      show([method === 'ultrasound' ? t('neck_marked', { d: r.depthMm }) : (r.ctm === 'palpable' ? t('neck_palpable') : t('neck_impalpable'))]);
    };
    const items = [['pr_pericardio', 'procedure.pericardiocentesis'], ['pr_pci', 'procedure.pci'], ['pr_lysis', 'procedure.thrombolysis'], ['pr_hyperk', 'procedure.treat_hyperkalemia']];
    P.append(
      out,
      el('h4', { text: t('sg_exam') }), el('div', { class: 'sg-block' }, el('div', { class: 'stack' }, this.echoLab ? this.btn(t('ec_open'), () => this.echoLab.start(), 'act primary') : null, this.btn(t('sg_chest_exam'), examChest, 'act', { id: 'btnExamChest' }), this.btn(t('sg_pocus'), pocus, 'act', { id: 'btnPocus' }), this.btn(t('sg_neck_palp'), () => neck('palpation'), 'act', { id: 'btnNeckPalp' }), this.btn(t('sg_neck_us'), () => neck('ultrasound'), 'act', { id: 'btnNeckUs' }))),
      el('h4', { text: t('sg_needle_h') }), el('div', { class: 'sg-block' }, el('div', { class: 'row2' }, f(t('sg_side'), side), f(t('sg_len'), len)), f(t('sg_site'), site), this.btn(t('sg_do_needle'), needle, 'act danger', { id: 'btnNeedle' })),
      el('h4', { text: t('sg_tube_h') }), el('div', { class: 'sg-block' }, el('div', { class: 'row2' }, f(t('sg_side'), side.cloneNode(true)), f(t('sg_fr'), fr)),
        this.btn(t('sg_do_tube'), (e) => { const sd = e.currentTarget.parentNode.querySelector('select').value; const r = this.act({ type: 'procedure.chest_tube', side: sd, fr: Number(fr.value) }, t('sg_tube_h') + ' ' + sd); if (r?.ok) show([t('tube_started') + (r.willTakeS ? ` (${Math.round(r.willTakeS)} s)` : '')]); }, 'act danger', { id: 'btnTube' })),
      el('h4', { text: t('sg_fona_h') }), el('div', { class: 'sg-block' }, f(t('sg_tech'), tech), f(t('sg_appr'), appr), this.btn(t('sg_do_fona'), () => this.act({ type: 'procedure.cricothyroidotomy', technique: tech.value, approach: appr.value }, t('sg_fona_h')), 'act danger', { id: 'btnFona' })),
      el('h4', { text: t('pr_other') }), el('div', { class: 'stack' }, items.map(([k, ty]) => this.btn(t(k), () => this.act({ type: ty }, t(k)), 'act'))));
  }
  panelOrders(P) {
    const att = (k, key) => this.btn(t(key), () => this.act({ type: 'monitor.attach', items: { [k]: true } }, t(key)), 'act', { dataset: { att: k } });
    const amb = el('input', { type: 'number', id: 'inAmb', value: 22, min: 5, max: 40, step: 1 });
    P.append(el('h4', { text: t('od_monitor') }), el('div', { class: 'stack' }, att('ecgLeads', 'od_ecg'), att('spo2Probe', 'od_spo2'), this.btn(t('od_nibp'), () => { this.act({ type: 'monitor.attach', items: { nibp: true } }); this.act({ type: 'nibp.cycle' }, t('od_nibp')); }, 'act'), att('aline', 'od_aline'), att('capnography', 'od_capno'), att('tempProbe', 'od_temp'), this.btn(t('od_iv'), () => this.act({ type: 'iv.access' }, t('od_iv')), 'act')),
      el('h4', { text: t('od_orders') }), el('div', { class: 'stack' }, this.btn(t('od_ecg12'), () => this.orderEcg12(), 'act'),   // the tracing itself (panels2.js), plus the case's written result if it has one
        this.btn(t('od_trop'), () => { const r = this.act({ type: 'order', what: 'troponin' }, t('od_trop')); if (r?.result) this.showResult(r.result); }, 'act'),
        this.btn(t('od_aspirin'), () => this.act({ type: 'order', what: 'aspirin', mg: 324 }, t('od_aspirin')), 'act'), this.btn(t('od_cath'), () => this.act({ type: 'order', what: 'cath_lab' }, t('od_cath')), 'act'), this.btn(t('od_call_help'), () => this.act({ type: 'order', what: 'call_help' }, t('od_call_help')), 'act'), this.btn(t('od_declare_cico'), () => this.act({ type: 'order', what: 'declare_cico' }, t('od_declare_cico')), 'act'), this.btn(t('od_ttm'), () => { this.act({ type: 'order', what: 'temperature_control' }); this.act({ type: 'thermal.device', target: 36 }, t('od_ttm')); }, 'act')),
      el('h4', { text: t('lab_title') }), el('div', { class: 'stack grid2' }, ...LAB_KINDS.map(k => this.btn(t('lab_' + k), () => this.act({ type: 'lab.order', kind: k }, t('lab_' + k)), 'act', { dataset: { lab: k } }))),
      this.dom.labBox = el('div', { class: 'labs' }),
      el('h4', { text: t('od_env') }), el('div', { class: 'row2' }, el('label', { class: 'f' }, el('span', { text: t('od_ambient') }), amb), this.btn(t('od_set'), () => this.act({ type: 'thermal.ambient', c: Number(amb.value) }, t('od_set')), 'act')),
      el('div', { class: 'stack' }, this.btn(t('od_cover'), () => this.act({ type: 'thermal.cover', factor: 0.5 }, t('od_cover')), 'act'), this.btn(t('od_warmer'), () => this.act({ type: 'thermal.device', target: 38, maxWatts: FORCED_AIR_W }, t('od_warmer')), 'act'), this.btn(t('od_cool'), () => this.act({ type: 'thermal.device', target: null }, t('od_cool')), 'act')));
  }
  /** Laboratory: pending samples with a countdown, then the results table (each sample a column, so trends read left to right). */
  _labsTick(p) {
    const box = this.dom.labBox; if (!box || !box.isConnected) return;
    const mm = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
    const pending = p.labs.filter(l => l.readyAt > p.t), done = p.labResults();
    const sig = `${p.labs.length}|${done.length}|${pending.map(l => Math.ceil(l.readyAt - p.t)).join(',')}`;
    if (sig === box.dataset.sig) return; box.dataset.sig = sig;
    const kids = pending.map(l => el('div', { class: 'lab-pend' }, el('span', { text: `⏳ ${t('lab_' + l.kind)} · ${t('lab_sampled')} ${mm(l.t)}` }), el('b', { text: mm(l.readyAt - p.t) })));
    const rowsOf = { abg: ['ph', 'paco2', 'pao2', 'hco3', 'be', 'sao2', 'lactate', 'na', 'k', 'cl', 'ag', 'ica', 'glucose', 'fio2'], lactate: ['lactate'], chem: ['na', 'k', 'mg', 'glucose', 'osm'], ketones: ['ketones'], cbg: ['glucose'], cbc: ['hb', 'hct', 'plt'], coag: ['inr', 'aptt', 'fib', 'plt'], cardiac: ['tnt', 'ntprobnp', 'ddimer'], renal: ['creat', 'urea'] };
    const unit = { ph: '', paco2: 'mmHg', pao2: 'mmHg', hco3: 'mmol/L', be: 'mmol/L', sao2: '%', lactate: 'mmol/L', na: 'mmol/L', k: 'mmol/L', cl: 'mmol/L', ag: 'mmol/L', mg: 'mmol/L', osm: 'mOsm/kg', ketones: 'mmol/L', ica: 'mmol/L', glucose: 'mmol/L', plt: '×10⁹/L', inr: '', aptt: 's', fib: 'g/L', tnt: 'ng/L', ntprobnp: 'pg/mL', ddimer: 'mg/L', creat: 'µmol/L', urea: 'mmol/L', fio2: '', hb: 'g/dL', hct: '' };
    const label = { ph: 'pH', paco2: 'PaCO₂', pao2: 'PaO₂', hco3: 'HCO₃⁻', be: t('lab_be'), sao2: 'SaO₂', lactate: t('lab_lact'), na: 'Na⁺', k: 'K⁺', cl: 'Cl⁻', ag: t('lab_ag'), mg: 'Mg²⁺', osm: t('lab_osm'), ketones: t('lab_ket'), ica: 'Ca²⁺ ' + t('lab_ion'), glucose: t('lab_glu'), plt: t('lab_plt'), inr: 'INR', aptt: t('lab_aptt'), fib: t('lab_fib'), tnt: 'hs-TnT', ntprobnp: 'NT-proBNP', ddimer: t('lab_dd'), creat: t('lab_creat'), urea: t('lab_urea'), fio2: 'FiO₂', hb: 'Hb', hct: 'Hct' };
    for (const kind of LAB_KINDS) {
      const cols = done.filter(l => l.kind === kind); if (!cols.length) continue;
      const sex = p.spec.sex === 'F' ? 'F' : 'M', rng = (k) => LAB_RANGES[k] || LAB_RANGES[`${k}_${sex}`];
      const head = el('tr', {}, el('th', { text: t('lab_' + kind) }), ...cols.map(l => el('th', { text: mm(l.t) })), el('th', { class: 'muted', text: t('lab_ref') }));
      const body = rowsOf[kind].map(k => el('tr', {}, el('td', { text: `${label[k]} ${unit[k] ? '(' + unit[k] + ')' : ''}` }),
        ...cols.map(l => el('td', { class: l.flags[k] === 'H' ? 'hi' : l.flags[k] === 'L' ? 'lo' : '', text: `${l.values[k]}${l.flags[k] ? ' ' + (l.flags[k] === 'H' ? '↑' : '↓') : ''}` })),
        el('td', { class: 'muted', text: rng(k) ? `${rng(k)[0]} – ${rng(k)[1]}` : '' })));
      kids.push(el('table', { class: 'lab-tab' }, el('thead', {}, head), el('tbody', {}, ...body)));
    }
    if (!kids.length) kids.push(el('p', { class: 'muted small', text: t('lab_none') }));
    box.replaceChildren(...kids);
  }
  showResult(res) { const r = res.findings || res.note; if (r) this.toast(resultText(r)); }

  // ---------------------------------------------------------------- guided procedures (step-by-step démarche)
  /** A crisis checklist opened during the case. The note in the log is all it leaves: the patient is not changed. */
  openCard(id) { this._card = id; if (!this.sim.finished) this.sim.act({ type: 'note', text: CARD_NOTE + id }); this.buildTabs(); this.dom.panel.scrollTop = 0; }
  panelCard(P) {
    const c = cardOf(this._card), x = cardText(c), ticks = (this._cardTicks[c.id] ??= new Set());
    P.append(el('div', { class: 'cc-head' }, el('b', { text: x.title }), this.btn(t('cc_back'), () => { this._card = null; this.buildTabs(); }, 'ghost small')),
      el('ol', { class: 'cc-list' }, x.steps.map((s, i) => el('li', {}, el('label', {}, el('input', { type: 'checkbox', checked: ticks.has(i), onchange: (e) => { if (e.target.checked) ticks.add(i); else ticks.delete(i); } }), el('span', { text: s }))))),
      el('p', { class: 'cc-src muted small', text: t('cc_note') }), ...c.refs.map(r => el('p', { class: 'cc-src muted small', text: this.sourceText(r) })));
  }
  /** Procedure workspace: progress, the step coach, the instrument table (drag a tool onto the patient) and the step timeline. */
  panelGuide(P) {
    const g = this.guide, p = this.sim.patient;
    if (!g && this._card) return this.panelCard(P);
    if (!g) {
      P.append(el('h4', { text: t('gd_list') }), el('p', { class: 'muted small', text: t('gd_intro') }),
        el('div', { class: 'pw-pick' }, PROCEDURES.map(pr => {
          const tools = [...new Set(pr.steps.filter(s => s.hand).map(s => s.hand.tool))];
          const b = el('button', { class: 'pw-proc', dataset: { proc: pr.id }, onclick: () => this.startGuide(pr) });
          b.innerHTML = `<span class="pw-proc-ic">${icon(tools[0] || 'check', 24)}</span>`;
          const [, nm, sub] = L(pr).match(/^(.*?)(?: \((.*)\))?$/);              // "Chest drain (thoracostomy)": the bracket goes on the small line
          b.title = L(pr);
          b.append(el('span', { class: 'pw-proc-t' }, el('b', { text: nm }), el('span', { class: 'small muted', text: (sub ? sub + ' · ' : '') + t('gd_nsteps', { n: pr.steps.length }) })));
          return b;
        })),
        el('h4', { text: t('cc_title') }), el('p', { class: 'muted small', text: t('cc_intro') }),
        el('div', { class: 'cc-pick' }, CARDS.map(c => el('button', { type: 'button', class: 'cc-open', dataset: { card: c.id }, onclick: () => this.openCard(c.id), text: cardText(c).title }))));
      return;
    }
    const steps = g.proc.steps, cur = g.step, done = g.status.filter(x => x !== 'todo').length, hands = !!this.handsOn?.available;
    const ctx = { p, b: p.body, prm: g.prm }, evs = (st) => { try { return st.run ? st.run(ctx) : []; } catch { return []; } };
    // header: title, progress
    P.append(el('div', { class: 'pw-head' }, el('div', {}, el('b', { text: L(g.proc).replace(/ \(.*\)$/, ''), title: L(g.proc) }), el('div', { class: 'pw-bar' }, el('i', { style: `width:${(100 * done / steps.length).toFixed(0)}%` })), el('span', { class: 'small muted', text: t('pw_progress', { d: done, n: steps.length }) })),
      this.btn(t('gd_back'), () => this.leaveGuide(), 'ghost small')));
    if (g.proc.params && !g.finished) P.append(el('div', { class: 'row2 gd-prm' }, g.proc.params.map(k => {
      const d = PARAMS[k], sel = el('select', { onchange: e => { g.prm[k] = d.num ? Number(e.target.value) : e.target.value; this.prefocusStep(); } }, d.opts.map(([v, lab]) => el('option', { value: v, text: L(lab), selected: v === g.prm[k] })));
      return el('label', { class: 'f' }, el('span', { text: L(d) }), sel);
    })));
    // the step coach
    if (cur) {
      const handStep = cur.hand && hands, last = g.i > 0 ? g.notes[g.i - 1] : null, lastSt = g.i > 0 ? g.status[g.i - 1] : null;
      this.dom.gdWait = el('div', { class: 'gd-wait small' });
      const coach = el('div', { class: 'pw-coach' + (handStep ? ' hands' : '') },
        el('div', { class: 'pw-coach-top' }, el('span', { class: 'pw-n', text: String(g.i + 1) }), el('span', { class: 'small muted', text: t('gd_step', { i: g.i + 1, n: steps.length }) })),
        el('b', { class: 'pw-title', text: L(cur) }), ...this._stepHelp(cur, ctx, evs, handStep), this.dom.gdWait,
        handStep ? el('div', { class: 'pw-do' }, el('span', { class: 'pw-hand' }), el('span', { text: t('pw_take') })) : null,
        el('div', { class: 'pw-actions' },
          handStep ? this.btn(t('ho_auto'), () => this.guideDo(), 'act', { id: 'btnGuideDo' }) : this.btn(t('pw_perform'), () => this.guideDo(), 'act primary', { id: 'btnGuideDo' }),
          this.btn(t('gd_skip'), () => this.guideSkip(), 'ghost')));
      if (last && !g.miss && !g.hold) coach.prepend(el('div', { class: 'pw-last ' + (lastSt === 'done' ? 'ok' : 'bad'), text: last }));
      if (g.miss) coach.insertBefore(this._missBox(g.miss, cur), coach.children[1]);
      if (g.hold) {                                                              // the step was done with a problem: stay here until the learner has read it
        coach.querySelector('.pw-actions').replaceChildren(this.btn(t('gd_continue'), () => { g.hold = null; this._guideNext(); }, 'act primary', { id: 'btnGuideNext' }));
        coach.querySelector('.pw-do')?.remove();
        coach.insertBefore(el('div', { class: 'pw-miss hold', role: 'alert' }, el('b', { text: t(g.hold.status === 'early' ? 'gd_hold_early' : 'gd_hold_warn') }), el('ul', {}, g.hold.lines.map(x => el('li', { text: x })))), coach.children[1]);
      }
      P.append(coach);
      this.updateGuideWait();
    } else {
      const sm = g.summary();
      P.append(el('div', { class: 'pw-coach finished' }, el('b', { class: 'pw-title', text: t('gd_done_title') }), el('p', { text: t('gd_summary', sm) }),
        el('div', { class: 'pw-actions' }, this.btn(t('gd_again'), () => this.startGuide(g.proc), 'act'), this.btn(t('gd_back'), () => this.leaveGuide(), 'act primary'))));
    }
    // the instrument table
    const need = [...new Set(steps.filter(s => s.hand).map(s => s.hand.tool))];
    if (need.length) {
      const tools = [...need, ...DISTRACTORS.filter(x => !need.includes(x)).slice(0, Math.max(2, 6 - need.length))].sort((a, b) => L(TOOLS[a]).localeCompare(L(TOOLS[b])));
      const usedUpTo = new Set(steps.slice(0, g.i).filter(s => s.hand).map(s => s.hand.tool)), live = cur?.hand && hands && !g.hold;
      const table = el('div', { class: 'pw-table' + (live ? ' ready' : '') });
      for (const k of tools) {
        const tile = el('button', { class: 'pw-tool' + (usedUpTo.has(k) ? ' used' : ''), dataset: { tool: k }, title: L(TOOLS[k]), 'aria-label': L(TOOLS[k]), disabled: !live });
        tile.innerHTML = icon(k, 30); tile.append(el('span', { text: L(TOOLS[k]) }));
        if (live) tile.addEventListener('pointerdown', (e) => { e.preventDefault(); this.handsOn.grab(k, e, cur, g.prm, (r) => { if (!r) return; if (r.wrongTool || !r.res.ok) this.guideMiss(r); else this.guideDo(r); }); });
        table.append(tile);
      }
      P.append(el('h4', { text: t('pw_table') + (hands ? '' : ' · ' + t('pw_loading')) }), table);
    }
    // the step timeline
    const glyph = { done: icon('check', 14), early: icon('clock', 14), warn: '!', skipped: '–' };
    const W = 5, lo = steps.length > W ? Math.max(0, Math.min(g.i - 1, steps.length - W)) : 0, hi = steps.length > W ? lo + W : steps.length;   // the steps around the current one; the others fold into a count
    const more = (n, k) => (n > 0 ? el('li', { class: 'pw-more small muted', text: t(k, { n }) }) : null);
    P.append(el('h4', { text: t('pw_steps') }), el('ol', { class: 'pw-steps' }, more(lo, 'pw_before'), ...steps.map((st, i) => {
      const li = el('li', { class: `pw-step ${g.status[i]}${i === g.i ? ' cur' : ''}${i < lo || i >= hi ? ' far' : ''}` });
      const ic = el('span', { class: 'pw-sic' }); ic.innerHTML = g.status[i] !== 'todo' && glyph[g.status[i]] ? glyph[g.status[i]] : icon(stepIcon(st, evs(st)), 16);
      li.append(ic, el('span', { class: 'pw-st' }, el('span', { text: L(st) }), g.notes[i] ? el('span', { class: 'pw-sn', text: g.notes[i] }) : null));
      return li;
    }), more(steps.length - hi, 'pw_after')));
  }
  leaveGuide() { this.handsOn?.end(); this.guide = null; this.scene.setCamera('default'); this.buildTabs(); }
  /** The guided panel is open on a phone: it shows what went wrong itself, so the same words are not also floated over the patient. */
  _guideSays() { return !!this.phone?.on && this.panelOpen && this.tab === 'tab_guide'; }
  /** Begin a procedure: log it, open the workspace and frame its first site. */
  startGuide(pr) {
    const p = this.sim.patient; if (!p) return;
    this.handsOn?.end(); this.guide = new Guide(pr, p); this.sim.act({ type: 'note', text: `guide ${pr.id}: start` }); this._skipPresent();
    this.phone?.alone('panel'); this.tab = 'tab_guide'; this.panelOpen = true; this.dom.card.hidden = true; this.buildTabs(); this.prefocusStep(0);
  }
  /** A step that only puts on equipment the patient already has (a case that began monitored, with a line): marked as already in
   *  place, with its note, and the guide moves on, instead of asking the learner to place it again. */
  _skipPresent() {
    const g = this.guide, p = this.sim.patient; if (!g || !p) return;
    const PLACE = new Set(['iv.access', 'io.access', 'monitor.attach', 'defib.pads', 'o2.mask', 'nibp.cycle']);
    const there = (e) => (e.type === 'iv.access' || e.type === 'io.access' ? p.flags.ivAccess : e.type === 'monitor.attach' ? Object.keys(e.items || {}).every(k => !e.items[k] || p.flags[k])
      : e.type === 'defib.pads' ? p.flags.padsOn : e.type === 'o2.mask' ? !!p.o2 && p.o2.fio2 >= (e.fio2 ?? 0) - 0.01 : true);
    for (let k = 0; k < 20 && g.step && !g.finished; k++) {
      const st = g.step; let evs = []; try { evs = st.run ? st.run({ p, b: p.body, prm: g.prm }) : []; } catch { evs = []; }
      if (!evs.length || !evs.every(e => PLACE.has(e.type)) || !evs.some(e => e.type !== 'nibp.cycle') || !evs.every(there)) return;
      g.status[g.i] = 'done'; g.notes[g.i] = t('gd_present');
      this.sim.act({ type: 'note', text: `guide ${g.proc.id}: ${st.id} (already in place)` }); g.i++;
    }
  }
  /** The game moves the camera in advance: to the current step's site (its skin normal) or to the step's preset view. */
  prefocusStep(delayMs = 0) {
    clearTimeout(this._pf);
    this._pf = setTimeout(() => {
      const g = this.guide, st = g?.step; if (!st || this.menuOpen) return;
      const h = st.hand, key = h ? (h.target === 'chestSite' ? `${g.prm.side || 'R'}_${h.site || g.prm.site || 'mal5'}` : h.target) : null;
      if (!(key && this.scene.frameStepSite?.(key, h.gesture === 'stroke' || h.gesture === 'push' ? 0.5 : 0.62))) this.scene.setCamera(st.cam || 'default');
    }, delayMs);
  }
  updateGuideWait() {
    const w = this.dom.gdWait, g = this.guide, p = this.sim.patient; if (!w || !w.isConnected || !g || !g.step || !p) return;
    const rem = g.remaining(p), nr = g.step.ready?.({ p, b: p.body, prm: g.prm });
    w.textContent = rem > 0 ? `${L(g.step.wait)} - ${t('gd_wait', { s: Math.ceil(rem) })}` : nr ? L(nr) : ''; w.hidden = !(rem > 0 || nr);
  }
  guideSkip() {
    const g = this.guide; if (!g || !g.step) return;
    g.status[g.i] = 'skipped'; this.sim.act({ type: 'note', text: `guide ${g.proc.id}: ${g.step.id} (skipped)` }); this._guideNext();
  }
  guideDo(hand = null) {
    const g = this.guide, s = g?.step, p = this.sim.patient; if (!s || !p || this.sim.finished) return;
    if (hand?.prm) Object.assign(g.prm, hand.prm);                               // the drop point chose the side / site / approach
    const ctx = { p, b: p.body, prm: g.prm }, rem = g.remaining(p), nr = s.ready?.(ctx), warn = s.check?.(ctx), lines = [];
    let status = rem > 0 || nr ? 'early' : warn ? 'warn' : 'done', engineGesture = false;
    if (hand) { lines.push(`${hand.res.ok ? '✓' : '✗'} ${measured(hand.note, getLang() === 'fr')}`); if (!hand.res.ok && status === 'done') status = 'warn'; }
    if (rem > 0) lines.push(`${L(s.wait)} (${t('gd_wait', { s: Math.ceil(rem) })})`);
    if (nr) lines.push(L(nr));
    if (warn) lines.push(L(warn));
    const evs = s.run ? s.run(ctx) : [];
    for (const ev of evs) {
      const r = this.sim.act(ev);
      if (GESTURE_TYPES.has(ev.type)) engineGesture = true;
      if (r && r.ok === false) { status = 'warn'; lines.push(errText(r.error) || t('err_generic')); } else { lines.push(...this.resultLines(ev, r)); if (r && (r.wrongSide || r.reached === false) && status === 'done') status = 'warn'; }   // a needle on the wrong side or too short is a problem, not a success
    }
    if (s.msg) lines.push(L(s.msg(ctx)));
    if (s.scope === 'open') this.bronch?.start(); else if (s.scope === 'close') this.bronch?.stop();   // the scope window follows the guided steps
    const tries = g.tries?.[g.i] || 0; g.miss = null;
    if (hand && tries) lines.push(t('gd_after_tries', { n: tries }));
    this.sim.act({ type: 'note', text: `guide ${g.proc.id}: ${s.id}${status !== 'done' ? ` (${status})` : ''}${hand ? ` [hands-on: ${hand.note}${tries ? `, ${tries} failed attempt(s)` : ''}]` : ''}`.slice(0, 300) });
    if (hand) this.scene.focus(s.cam || 'default', 1.6);                         // the learner's own instrument already showed the gesture
    else if (s.g) this.scene.stepGesture(s.g, s.cam, this.scene.siteOf(s.at, g.prm)); else if (!engineGesture) this.scene.focus(s.cam || 'default', 2.2);
    g.status[g.i] = status; g.done[s.id] = p.t; g.notes[g.i] = lines.filter(Boolean).join(' · ') || null;
    this._stepFx(s, evs, lines.filter(Boolean), status);                         // something to see for every step, on the patient
    if (lines.length && status !== 'done' && !this._guideSays()) this.toast(lines[0], true);
    if (status !== 'done') { g.hold = { status, lines: lines.filter(Boolean) }; this.buildTabs(); this.prefocusStep(2400); return; }   // stay on the step: read what went wrong, then continue
    this._guideNext();
  }
  /** Step callout: a pulsing ring on the step's site and a card (icon, step, what it did) that follows it while the camera moves. */
  _stepFx(s, evs, lines, status) {
    const W = this.scene.world; if (!W || !this.dom.fx) return;
    const pos = (s.at && this.scene.siteOf(s.at, this.guide?.prm)) || { head: W.face, neck: W.neck, chest: W.sternum, arm: W.rightArmIV, groin: W.femoral }[s.cam] || W.sternum;
    const ic = s.ic || FX_ICON[evs[0]?.type] || { swab: 'forcepsGauze', scalpel: 'scalpel', mask: 'oxygen', pads: 'defibPadRight', probe: 'probe', steth: 'steth', needle: 'syringe', syringe: 'syringe', tourniquet: 'tourniquet', scope: 'airway', touch: 'hand' }[s.g] || (s.wait || s.ready ? 'clock' : 'check');
    const detail = (lines.length ? lines : evs.map(e => this.describe(e))).filter(Boolean).slice(0, 2);
    const ring = el('i', { class: 'fx-ring' }), icn = el('span', { class: 'fx-ic' }); icn.innerHTML = icon(ic, 20);
    const card = el('div', { class: 'fx-card' }, icn, el('div', { class: 'fx-t' }, el('b', { text: L(s) }), ...detail.map(d => el('span', { text: d }))));
    const box = el('div', { class: `fx ${status}` }, ring, card);
    this.dom.fx.replaceChildren(box);
    this._fx = { pos, box, ring, card, until: performance.now() + 4800 };
    this.updateFx();
  }
  updateFx() {
    const f = this._fx; if (!f) return;
    if (performance.now() > f.until || this.menuOpen || !this.sim.patient) { f.box.remove(); this._fx = null; return; }
    const s = this.scene.project(f.pos); if (!s) { f.box.hidden = true; return; }
    f.box.hidden = false;
    const R = this.dom.fx.getBoundingClientRect(), ins = this.scene.inset || {};
    const L0 = (ins.l || 0) + 8, R0 = R.width - (ins.r || 0) - 8, T0 = (ins.t || 0) + 8, B0 = R.height - (ins.b || 0) - 8;   // the part of the view no panel covers
    const mw = `${Math.round(Math.max(170, Math.min(300, R0 - L0)))}px`; if (f.card.style.maxWidth !== mw) f.card.style.maxWidth = mw;   // narrow gap between panels: a narrower card
    const cw = f.card.offsetWidth || 240, ch = f.card.offsetHeight || 60;
    const x = Math.min(Math.max(8, s.x), R.width - 8), y = Math.min(Math.max(8, s.y), R.height - 8);
    let left, top = y - ch / 2;
    if (x + 26 + cw <= R0) left = x + 26; else if (x - 26 - cw >= L0) left = x - 26 - cw;   // beside the site when there is room
    else { left = Math.max(L0, Math.min(x - cw / 2, R0 - cw)); top = y - ch - 30 >= T0 ? y - ch - 30 : y + 30; }   // otherwise above it (or below)
    top = Math.min(Math.max(T0, top), B0 - ch);
    f.ring.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    f.card.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }
  /** A hands-on attempt that failed (wrong instrument, wrong spot, wrong depth, too short): nothing is done to the patient,
   *  the guide stays on the same step with the camera on its site and says what to correct. Logged as an attempt, which
   *  does not count as the step (the note does not start with "guide <proc>: <step>"). */
  guideMiss(r) {
    const g = this.guide, s = g?.step; if (!s || this.sim.finished) return;
    g.tries ??= {}; g.tries[g.i] = (g.tries[g.i] || 0) + 1;
    const fl = r.wrongTool ? [{ k: 'tool', v: r.name }] : faults(r.res, s.hand);
    g.miss = { n: g.tries[g.i], fl };
    this.sim.act({ type: 'note', text: `guide attempt ${g.proc.id}: ${s.id} failed (${r.wrongTool ? 'wrong instrument ' + r.wrongTool : r.note})`.slice(0, 300) });
    if (!this._guideSays()) this.toast(this._faultText(fl[0], s), true);
    this.buildTabs(); this.prefocusStep(0);
  }
  _faultText(f, s) {
    const n = (x) => (x == null ? '' : String(x).replace('.', getLang() === 'fr' ? ',' : '.'));
    if (f.k === 'tool') return t('ho_wrong_tool', { tool: f.v }) + ' · ' + t('gd_miss_tool', { tool: L(TOOLS[s.hand.tool]) });
    return t('gd_f_' + f.k, { v: n(f.v), lim: n(f.lim) });
  }
  _missBox(miss, s) {
    const g0 = s.hand?.gesture || 'place', fix = this.level === 'expert' || (this.phone?.on && miss.fl[0]?.k === 'tool') ? null : t('gd_fix_' + g0 + (TOUCH && (g0 === 'push' || g0 === 'stroke') ? '_t' : ''));   // on a phone there is no cursor and no wheel
    return el('div', { class: 'pw-miss', role: 'alert' },
      el('b', { text: t('gd_miss_title', { n: miss.n }) }),
      el('ul', {}, miss.fl.map(f => el('li', { text: this._faultText(f, s) }))),
      fix ? el('p', { class: 'small', text: fix }) : null,
      el('p', { class: 'small muted', text: t('gd_miss_retry') }));
  }
  _guideNext() {
    const g = this.guide; g.i++; this._skipPresent(); this.prefocusStep(g.finished ? 0 : 2400);
    if (g.finished) setTimeout(() => { if (this.guide === g) this.scene.setCamera('default'); }, 2400);   // unless another procedure has started meanwhile (it frames its own first step)
    if (g.finished) {
      const s = g.summary(); this.sim.act({ type: 'note', text: `guide ${g.proc.id}: end ${s.done}/${s.n} in order, ${s.early} early, ${s.warn} with a problem, ${s.skipped} skipped` });
      // progress: steps done in order count fully, early or problematic ones half, skipped ones nothing
      recordProgress({ area: 'skills', id: g.proc.id, title: L(g.proc), pct: 100 * (s.done + 0.5 * (s.early + s.warn)) / Math.max(1, s.n), spec: this.sim.session?.spec });
    }
    this.buildTabs();
  }
  /** Human-readable outcome of an engine event fired by a guided step (examination findings, needle, drain, airway). */
  resultLines(ev, r) {
    if (!r) return [];
    switch (ev.type) {
      case 'exam.chest': return r.findings ? [r.findings.map(c => t('f_' + c)).join(', ')] : [];
      case 'exam.pocus': return r.sliding ? [`${t('pocus_sliding')} L: ${r.sliding.L ? t('pocus_present') : t('pocus_absent')} · R: ${r.sliding.R ? t('pocus_present') : t('pocus_absent')}`] : [];
      case 'exam.neck': return [r.ctm === 'palpable' ? t('neck_palpable') : t('neck_impalpable')];
      case 'procedure.needle_decompression': return [r.hiss ? t('nd_hiss') : r.relieved ? t('nd_relieved') : r.reached ? (r.wrongSide ? t('nd_wrong') : t('nd_noair')) : t('nd_short')];
      case 'procedure.chest_tube': return [t('tube_started') + (r.willTakeS ? ` (${Math.round(r.willTakeS)} s)` : '')];
      case 'airway.intubate': case 'procedure.cricothyroidotomy': return r.willTakeS ? [t('gd_takes', { s: Math.round(r.willTakeS) })] : [];
      default: return [];
    }
  }

  // ---------------------------------------------------------------- feedback
  toast(msg, bad = false) { const e = this.dom.toast; e.textContent = msg; e.hidden = false; e.classList.toggle('bad', bad); clearTimeout(this._tt); this._tt = setTimeout(() => { e.hidden = true; }, Math.max(3200, Math.min(9000, String(msg).length * 65))); }   // long messages stay long enough to be read
  /** One line of measured effect: "+1 min · Propofol 150 mg: apnoea (RR 12 → 0), EtCO₂ 38 → 0 ↓". */
  effectReport(r) {
    const when = r.atH != null ? t('eff_at_h', { h: r.atH }) : r.at < 60 ? `+${r.at} s` : `+${r.at / 60} min`;
    const name = (k) => t('vl_' + k);
    let text, cls = 'eff';
    if (r.unmonitored) { text = t('eff_unmon'); cls += ' warn'; }
    else if (!r.changes.length) { text = t('eff_none'); cls += ' none'; }
    else text = r.changes.map(c => (c.k === 'apnoea' ? t('eff_apnoea', { from: c.from }) : c.k === 'rhythm' ? `${t('eff_rhythm')} ${rhythmName(c.from)} → ${rhythmName(c.to)}` : `${name(c.k)} ${c.from} → ${c.to} ${c.dir > 0 ? '↑' : '↓'}`) + (c.before ? ` (${t('eff_before')})` : '')).join(' · ');
    if (r.arrest) { text = `${t('eff_arrest')} ${text}`; cls += ' warn'; }   // an arrest in the window: the changes follow it, not necessarily this action
    if (r.others) text += ` · ${t('eff_others', { n: r.others })}`;
    const li = el('li', { class: cls }, el('span', { class: 'eff-t', text: when }), el('b', { text: r.label }), el('span', { class: 'eff-c', text }));
    this.effLines.unshift(li); if (this.effLines.length > 8) this.effLines.pop();
    this.dom.effList?.replaceChildren(...this.effLines);
    this.log(`${t('eff_title')} ${when} · ${r.label}: ${text}`);
    if (r.changes?.length) this.toast(`${r.label} ${when}: ${text}`);
  }
  log(line) {
    const p = this.sim.patient; const s = `[${mmss(p ? p.t : 0)}] ${line}`; this.logLines.push(s); if (this.logLines.length > 300) this.logLines.shift();
    this.dom.logList?.prepend(el('li', { text: s })); while (this.dom.logList && this.dom.logList.children.length > 300) this.dom.logList.lastChild.remove();
    if (this.dom.logBox?.hidden) { this._unseen = (this._unseen || 0) + 1; this._logBadge(); }
  }
  /** Open / close the action log pop-over; opening clears the count of new entries. */
  toggleLog(open = this.dom.logBox?.hidden) {
    const b = this.dom.logBox; if (!b) return;
    if (open) this.phone?.alone('log');
    b.hidden = !open; this.dom.btnLog?.setAttribute('aria-expanded', String(!!open)); this.dom.btnLog?.classList.toggle('on', !!open);
    if (open) { this._unseen = 0; this._logBadge(); if (this.dom.opts) this.dom.opts.open = false; }   // one sheet over the view at a time
  }
  _logBadge() { const c = this.dom.logBadge; if (!c) return; c.hidden = !this._unseen; c.textContent = this._unseen > 99 ? '99+' : String(this._unseen || ''); }
  describe(ev) {
    const d = ev.drug && DRUGS[ev.drug] ? drugName(ev.drug, DRUGS[ev.drug].name) : '';
    switch (ev.type) {
      case 'drug.bolus': return `${d} ${ev.amount} ${DRUGS[ev.drug]?.unit ?? ''}${ev.route && ev.route !== 'iv' ? ' ' + t('route_' + ev.route) : ''}`;
      case 'instructor.inject': return `${t('lv_by')}: ${ev.what === 'marker' ? ev.text : t('lv_w_' + ev.what)}`;
      case 'team.order': return `${t('tm_order')} → ${t('tm_role_' + (TEAM_ACTS[ev.act?.type] || 'nurse'))}: ${this.describe(ev.act) || ev.act?.type}`;
      case 'team.correct': return t('tm_corrected');
      case 'io.access': return t('px_io');
      case 'vaporizer.set': return `${t('va_' + (ev.agent || 'sevoflurane'))} ${ev.percent} %`;
      case 'n2o.set': return `N₂O ${ev.percent} %`;
      case 'procedure.vagal': return t(ev.technique === 'standard' ? 'px_vagal_std' : 'px_vagal_mod');
      case 'niv.set': return ev.mode === 'off' ? t('niv_off') : `${t('niv_' + ev.mode)} ${ev.mode === 'hfno' ? (ev.flow ?? '') + ' L/min' : ev.mode === 'bipap' ? (ev.ipap ?? '') + '/' + (ev.epap ?? '') : (ev.epap ?? '')} FiO2 ${ev.fio2 ?? ''}`;
      case 'pacing.set': return ev.on ? `${t('pc_title')} ${ev.rate ?? ''}/min ${ev.mA ?? ''} mA` : `${t('pc_title')} - ${t('stop')}`;
      case 'procedure.arterial_line': return t('px_aline') + (ev.us ? ' (US)' : '');
      case 'procedure.central_line': return `${t('px_cvc')} ${t('px_site_' + ev.site)}` + (ev.us ? ' (US)' : '');
      case 'procedure.ng_tube': return t('px_ng');
      case 'procedure.urinary_catheter': return t('px_uc');
      case 'exam.ecg12': return t('od_ecg12');
      case 'team.confirm': return '';                                  // the action itself follows in the journal
      case 'drug.infusion': return `${d} ${t('infusion').toLowerCase()} ${fmt(ev.rate, 3)} /min`;
      case 'drug.stop': return `${d} - ${t('stop')}`;
      case 'fluid.bolus': return `${t('fl_' + (['saline', 'saline3', 'glucose5'].includes(ev.fluid) ? ev.fluid : 'balanced'))} ${Math.round(ev.volumeL * 1000)} mL / ${ev.minutes} min`;
      case 'procedure.endoscopy': return t('px_endoscopy');
      case 'neuraxial.spinal': return `${t('px_spinal')} ${ev.amount} mg`;
      case 'neuraxial.epidural': return ev.action === 'test' ? t('px_epi_test') : `${t('px_epi_topup')} ${ev.volumeMl} mL`;
      case 'neuraxial.assess': return t('px_assess');
      case 'blood.transfuse': return t('fl_' + ev.kind);
      case 'airway.set': return `${t('aw_device')}: ${t({ none: 'aw_none', chin_lift: 'aw_chin', jaw_thrust: 'aw_jaw', opa: 'aw_opa', sga: 'aw_sga', ett: 'aw_intubate' }[ev.device] || ev.device)}`;
      case 'airway.intubate': return t(ev.scope === 'video' ? 'aw_intubate_vl' : ev.scope === 'direct' ? 'aw_intubate_dl' : 'aw_intubate') + (ev.depthCm ? ` ${ev.depthCm} cm` : '');
      case 'airway.tube_adjust': return `${t('br_tube_depth')} ${ev.cm > 0 ? '+' : ''}${ev.cm} cm`;
      case 'bronch.insert': return t('br_title');
      case 'ward.advance': return t('wd_log_adv', { h: ev.hours, when: this.sim.patient?.ward ? wardClock(this.sim.patient.ward.h) : '' });
      case 'ward.sample': return t('wd_log_sample', { k: t('wd_s_' + ev.kind) });
      case 'ward.rx.start': return t('wd_log_rx', { d: abxName(ev.drug), r: t('wd_' + ev.route) + (ev.dose === 'high' ? ' · ' + t('wd_high') : '') });
      case 'ward.rx.stop': return t('wd_log_stop', { d: abxName(ev.drug) });
      case 'ward.order': { const pt = this.sim.patient; return t('wd_o_' + ev.what, { ml: pt ? fluidVolumeMl(pt.body) : '', w: '' }); }
      case 'bronch.suction': return `${t('br_suction')} (${ev.where})`;
      case 'bronch.remove': return t('br_removed');
      case 'vent.set': { const v = ev.settings || {}; return `${t('aw_vent')}: ` + [v.mode, v.rate != null ? `${v.rate}/min` : '', v.vt != null ? `Vt ${Math.round(v.vt)} mL` : '', v.fio2 != null ? `FiO2 ${v.fio2}` : '', v.peep != null ? `PEEP ${v.peep}` : ''].filter(Boolean).join(' '); }   // only what was changed
      case 'o2.mask': return `${t('aw_o2')} FiO2 ${ev.fio2}`;
      case 'cpr.start': { if (ev.mode === 'manual') return t('cp_manual'); const o = ev.opts || {}, bits = [o.ratio, o.rate ? `${o.rate}/min` : '', o.depth ? `${o.depth} cm` : ''].filter(Boolean).join(' · '); return t('cp_cpr') + (bits ? ` (${bits})` : ''); }
      case 'cpr.compress': case 'note': return null;   // notes reach the log through the engine's note stream
      case 'defib.shock': return t('ev_shock');
      case 'order': return ev.what;
      case 'monitor.attach': return Object.keys(ev.items).map(k => t({ ecgLeads: 'od_ecg', spo2Probe: 'od_spo2', nibp: 'od_nibp', aline: 'od_aline', capnography: 'od_capno', tempProbe: 'od_temp' }[k] || k)).join(', ');
      case 'iv.access': return t('od_iv');
      case 'nibp.cycle': return t('od_nibp');
      case 'cpr.stop': return t('cp_stopcpr');
      case 'cpr.switch': return t('cp_switch');
      case 'defib.pads': return t('cp_pads');
      case 'defib.charge': return t('cp_charge');
      case 'defib.setEnergy': return `${t('cp_energy')} ${ev.energy}`;
      case 'bleed.control': return t('fl_tourniquet');
      case 'bicarb.bolus': return t('fl_bicarb');
      case 'position.set': return ev.headUp ? t('aw_headup') : t('aw_flat');
      case 'patient.talk': return t(ev.how === 'wake' ? 'pt_wake' : 'pt_reassure');
      case 'apox.set': return t('aw_apox');
      case 'thermal.device': return ev.target == null ? t('od_cool') : `${t('od_ttm')} ${ev.target} °C`;
      case 'thermal.cover': return t('od_cover');
      case 'thermal.ambient': return `${t('od_ambient')} ${ev.c}`;
      case 'procedure.needle_decompression': return ev.side ? `${t('sg_needle_h')} ${ev.side} ${t('site_' + (ev.site || 'mcl2')).split(',')[0]} ${ev.needleMm} mm` : t('pr_needle');
      case 'procedure.chest_tube': return `${t('sg_tube_h')} ${ev.side} ${ev.fr ?? 28} Fr`;
      case 'procedure.cricothyroidotomy': return `${t('sg_fona_h')}: ${t('tech_' + (ev.technique || 'scalpel_bougie'))}`;
      case 'exam.chest': return t('sg_chest_exam');
      case 'exam.pocus': return t('sg_pocus');
      case 'exam.neck': return ev.method === 'ultrasound' ? t('sg_neck_us') : t('sg_neck_palp');
      case 'cpr.surface': case 'defib.mode': return ev.type;
      default: return ev.type.startsWith('procedure.') ? t({ needle_decompression: 'pr_needle', pericardiocentesis: 'pr_pericardio', pci: 'pr_pci', thrombolysis: 'pr_lysis', treat_hyperkalemia: 'pr_hyperk' }[ev.type.slice(10)] || ev.type) : ev.type;
    }
  }

  // ---------------------------------------------------------------- per-frame
  refresh() {
    const p = this.sim.patient; if (!p) return;
    this.effects.tick(p);
    signsTick(this);
    this.coach?.tick();
    this._dockPoint(p);
    this._fitRight(); this._injTick();
    if (this.panelOpen && this.tab === 'tab_airway') { this._mechTick(p); volTick(this); }
    if (this.panelOpen && this.tab === 'tab_orders') { this._labsTick(p); scoresTick(this); }
    if (this.panelOpen && this.tab === 'tab_circ') this._paceStatus?.();
    if (p.labs) { const n = p.labResults().length; if (n > (this._labsSeen ?? 0)) { this._labsSeen = n; const l = p.labResults()[n - 1]; this.toast(`${t('lab_back')}: ${t('lab_' + l.kind)}`); this.log(`${t('lab_back')}: ${t('lab_' + l.kind)} (${Object.entries(l.values).map(([k, v]) => k + ' ' + v).join(', ')})`); } }
    // the cuff re-inflates every 2.5 min once connected, like a monitor set to automatic
    if (p.flags.nibp && !this.sim.finished && this.sim.speed > 0 && p.t - (p.nibp?.t ?? -1e9) >= 150) this.sim.act({ type: 'nibp.cycle' });
    if (this.dom.monAttach) this.dom.monAttach.hidden = !!(p.flags.ecgLeads || p.flags.spo2Probe || p.flags.capnography);
    if (this.panelOpen && this.tab === 'tab_drugs') { for (const r of this.dom.panel.querySelectorAll('.drug[data-drug]')) { r.classList.toggle('running', (p.drugs?.pk?.[r.dataset.drug]?.rate ?? 0) > 0); const v = r.querySelector('.ddet .dline input')?.value, g = r.querySelector('.dgv'); if (g && v != null && g.dataset.v !== v) { g.dataset.v = v; g.textContent = v + ' ' + g.dataset.unit; } } this._drugCountdowns(p); }   // running infusions stand out
    const sc = p.scenario, T = p.t;
    // an infectiology stay runs in days: the bedside clock against a 60 min case limit says nothing, so show the hour of the
    // stay instead (engine/infection.js keeps it). The bedside time stays, since drugs given at the bedside still act on it.
    const lim = p.ward ? ' · ' + t('wd_hours', { h: p.ward.h }) : (sc ? ' / ' + mmss(sc.durationS) : '');
    const clk = mmss(T) + lim, pz = this.sim.speed === 0 ? ' · ' + t('paused') : '';
    if (this.dom.clock.dataset.v !== clk + pz) { this.dom.clock.dataset.v = clk + pz; this.dom.clock.replaceChildren(el('span', { class: 'clk-l', text: t('time') + ' ' }), mmss(T), el('span', { class: 'clk-d', text: lim }), el('span', { class: 'clk-p', text: pz })); }   // the label, the case length and 'paused' drop out on a phone
    this.dom.speedBtns.forEach(b => b.classList.toggle('on', Number(b.dataset.speed) === this.sim.speed));
    // alarm state: red pulse on cardiac arrest, amber on low saturation (when the probe is on)
    const mode = p.arrest.arrested ? 'arrest' : (p.flags.spo2Probe && vitalAlarms(p.monitor).spo2 === 'high' ? 'hypox' : ''), rh = mode === 'arrest' ? seenRhythm(p) : null, sig = mode + (rh ?? '');   // no electrodes yet: the arrest, not its rhythm
    if (sig !== this._alarmMode) { this._alarmMode = sig; for (const e of [this.dom.alarm, this.dom.alarmText]) { e.hidden = !mode; e.dataset.mode = mode; } this.dom.alarmText.textContent = mode === 'arrest' ? t('alarm_arrest') + (rh ? ' · ' + rhythmName(rh) : '') : mode === 'hypox' ? t('alarm_hypox') : ''; }
    this._cprBar(p); this._talk(p); this.phone?.tick(p);
    // CPR + defib feedback
    if (this.dom.cprFb && this.dom.cprFb.isConnected) {
      const s = p.cpr.stats, going = s.lastAge < 1.5 && s.rate > 0, ok = (v, lo, hi) => (v >= lo && v <= hi ? 'good' : 'bad');
      this.dom.cprFb.replaceChildren(going ? el('span', { class: ok(s.rate, 100, 120), text: `${Math.round(s.rate)}/min ` }) : el('span', { class: 'muted', text: '-' }), going ? el('span', { class: ok(s.depth, 5, 6), text: ` ${fmt(s.depth)} cm ` }) : '', el('span', { class: ok(p.cpr.ccf, 0.6, 1), text: ` CCF ${Math.round(p.cpr.ccf * 100)}%` }));
      const d = p.defib; this.dom.defStatus.textContent = d.charged ? t('cp_charged') : (d.chargeAt !== null && d.chargeAt > T ? t('cp_charging') : t('cp_notcharged')); this.dom.defStatus.className = 'fb ' + (d.charged ? 'good' : '');
    }
    // teaching overlay
    if (this.teach) {
      const s = p.snapshot(), w = p.ward, b = p.bedside, lab = w?.labPanel();
      // in a ward case the patient's own course is the ward chart (engine/infection.js), so the hidden numbers are that
      // course's: the body the bedside engine carries is at rest and would read normal beside a chart full of sepsis
      const rows = b.chart
        ? [['SaO2', fmt(b.sao2 * 100, 0) + ' %'], [t('mon_hr'), fmt(b.hr, 0)], ['MAP', fmt(b.map, 0)], [t('mon_rr'), fmt(b.rr, 0)], [t('tp_core'), fmt(b.temp, 1)],
          [t('lab_lactate'), fmt(w.vitals().lactate, 1)], ['WBC', fmt(lab.wbc, 1)], ['CRP', fmt(lab.crp, 0)], ['PCT', fmt(lab.pct, 2)], [t('tp_crcl'), fmt(lab.crcl, 0)]]
        : [['SaO2', fmt(s.spo2True) + ' %'], ['PaO2', fmt(s.pao2, 0) + ' mmHg'], ['PaCO2', fmt(s.paco2, 0) + ' mmHg'], ['pH', fmt(s.ph, 2)], ['HCO3', fmt(s.hco3, 0)], [t('mon_hr'), fmt(s.hr, 0)], ['CO', fmt(s.co, 1) + ' L/min'], ['MAP', fmt(s.map, 0)], ['SVR', fmt(s.svr, 0)], ['CPP', fmt(s.cpp, 0)],
          [t('lab_lactate'), fmt(s.lactate, 1)], ['Hb', fmt(s.hb, 1)], [t('tp_lost'), fmt(s.fractionLost * 100, 0) + ' %'], [t('tp_core'), fmt(s.core, 1)], ['BIS', fmt(p.drugs.effects({ inArrest: p.arrest.arrested }).bis, 0)], ['NMB', fmt(p.drugs.effects({ inArrest: p.arrest.arrested }).nmb * 100, 0) + ' %'],
          ...Object.keys(p.drugs.pk).filter(k => p.drugs.ce(k) > 0.001).map(k => ['Ce ' + k, fmt(p.drugs.ce(k), 2)])];
      this.dom.teach.replaceChildren(el('h3', { text: t('teach_title') }), el('dl', {}, rows.map(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]).flat()));
    }
    this.drawTrend();
    this.updateGuideWait();
    // hover tooltip
    const h = this.scene.hover;
    if (h && this._mouse) { this.dom.tip.hidden = false; this.dom.tip.textContent = t(h.label); this.dom.tip.style.left = this._mouse.x + 14 + 'px'; this.dom.tip.style.top = this._mouse.y + 10 + 'px'; } else this.dom.tip.hidden = true;
  }
  drawTrend() {
    const c = this.dom.trend; if (!c || !c.clientWidth) return;                 // hidden (phones, or a column too short for it): nothing to paint
    const g = c.getContext('2d'), W = c.width, H = c.height, data = this.sim.trend;
    g.fillStyle = '#05080b'; g.fillRect(0, 0, W, H);
    const L = 30, R = 30, T = 18, B = 16, font = '600 10px "Segoe UI", system-ui, sans-serif';
    g.font = font; g.textBaseline = 'middle';
    for (let y = 0; y <= 200; y += 50) {                                     // left axis: HR / MAP (0-200), right axis: SpO2 / EtCO2 (0-100)
      const py = H - B - (y / 200) * (H - T - B);
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(L, Math.round(py), W - L - R, 1);
      g.fillStyle = '#6f7d8a'; g.textAlign = 'right'; g.fillText(String(y), L - 6, py); g.textAlign = 'left'; g.fillText(String(y / 2), W - R + 6, py);
    }
    const series = [['hr', '#3ee08f', 200, t('vl_hr')], ['map', '#ff5d6c', 200, t('vl_map')], ['spo2', '#4cd7ff', 100, 'SpO2'], ['etco2', '#ffd23d', 100, 'EtCO2']];
    let lx = L; g.textAlign = 'left';
    for (const [, col, , name] of series) { g.fillStyle = col; g.fillRect(lx, 6, 8, 3); g.fillStyle = '#a3b0bd'; g.fillText(name, lx + 12, 8); lx += g.measureText(name).width + 28; }
    if (data.length < 2) return;
    const t1 = data[data.length - 1].t, span = Math.min(600, Math.max(60, t1)), t0 = t1 - span;
    for (const [k, col, mx] of series) {
      g.strokeStyle = col; g.lineWidth = 1.8; g.lineJoin = 'round'; g.beginPath(); let started = false;
      for (const d of data) {
        if (d.t < t0 || !Number.isFinite(d[k])) continue;
        const x = L + ((d.t - t0) / span) * (W - L - R), y = H - B - (Math.max(0, Math.min(mx, d[k])) / mx) * (H - T - B);
        if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = '#6f7d8a'; g.textAlign = 'left'; g.fillText(mmss(Math.max(0, t0)), L, H - 6); g.textAlign = 'right'; g.fillText(mmss(t1), W - R, H - 6); g.textAlign = 'left';
  }

  // ---------------------------------------------------------------- debrief
  /** S: the finished case (scenario, patient, session), captured when the learner ended it, so a debrief never describes another case. */
  /** A 12-lead: the order (scored), the tracing itself and the case's written result. Asked for from the Orders section or the chest menu. */
  orderEcg12() { const r = this.act({ type: 'order', what: 'ecg12' }, t('od_ecg12')); showEcg12(this); if (r?.result) this.showResult(r.result); return r; }

  showDebrief(out, self = null, S = { scenarioId: this.sim.scenarioId, patient: this.sim.patient, session: this.sim.session, playedT: this.sim.playedT }) {
    const x = S.scenarioId ? scenarioText(this.scenarios.find(s => s.id === S.scenarioId)) : null;
    const sc = (out.server && out.server.score) || out.local;
    const ov = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('score_title') });
    const box = el('div', { class: 'box db-box' }, el('div', { class: 'phead' }, el('h2', { text: t('score_title') + (x ? ' · ' + x.title : '') }), el('button', { class: 'x', 'aria-label': t('close'), onclick: () => ov.remove(), text: '×' })));
    const v = S.practice ? t('rt_unscored') : out.server ? (out.server.verified ? t('verified') : t('unverified')) : t('offline');
    const help = helpUsed(S.patient?.log || []);
    const scen = this.scenarios.find(s => s.id === S.scenarioId);
    const practice = S.practice || null, back = practice ? this.practiceOf : null;   // a moment practised again: no result is recorded
    if (!practice) recordProgress({ area: scen ? (scen.kind === 'ACLS' ? 'resus' : scen.kind === 'Echo' ? 'echo' : scen.kind === 'Infectiology' ? 'inf' : 'chal') : 'lab', id: scen ? scen.id : 'free', title: x ? x.title : t('free_play'),
      pct: sc ? sc.pct : null, grade: sc?.grade, verified: !!out.server?.verified, spec: S.session?.spec, selfPct: self?.pct ?? null, missed: missedOf(sc).map(i => i.id) });
    const notes = {}, rec = { scen: x, sc, out, self, notes, S };
    // 1. reactions: the learner speaks first
    const reactions = el('div', {}, el('p', { class: 'muted', text: t('db_react_lead') }), reflect(notes, 'reactions', t('db_react_q')));
    // 2. description: what happened, in time order
    const keyBox = el('div', { class: 'db-keys' }, el('p', { class: 'muted small', text: t('tl_building') }));
    const description = el('div', {}, x ? el('p', { class: 'summary', text: x.summary }) : null, el('h4', { text: t('rec_times') }), keyBox, reflect(notes, 'description', t('db_desc_q')));
    // 3. analysis: score, self-assessment calibration, moments to discuss, criteria, replay timeline
    const analysis = el('div', {});
    if (practice) {
      const now = sc?.items.find(i => i.id === practice.focus);
      analysis.append(el('div', { class: 'cal db-practice' }, el('b', { text: t('rt_title', { at: mmss(practice.from) }) }),
        now && Number.isFinite(practice.points) ? el('p', { text: t('rt_result', { x: critName(now), a: practice.points.toFixed(1), b: now.points.toFixed(1), w: now.weight }) }) : null,
        el('p', { class: 'small muted', text: t('rt_note') }),
        back ? el('button', { class: 'ghost small', type: 'button', onclick: () => { ov.remove(); this.lastDebrief = back; document.body.append(back); }, text: t('rt_back') }) : null));
    }
    if (out.playedOutS > 0 && !S.patient?.ward) analysis.append(el('p', { class: 'muted', text: t('db_played_out', { at: mmss(S.playedT ?? 0), rest: mmss(out.playedOutS) }) }));
    if (sc) {
      const pct = Math.max(0, Math.min(100, sc.pct)), C = 2 * Math.PI * 54, col = pct >= 80 ? 'var(--good)' : pct >= 60 ? 'var(--warn)' : 'var(--bad)';
      const ring = el('div', { class: 'ring', style: `--ring:${col}` });
      ring.innerHTML = `<svg viewBox="0 0 132 132" aria-hidden="true"><circle class="trk" cx="66" cy="66" r="54"/><circle class="val" cx="66" cy="66" r="54" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}"/></svg>`;
      ring.append(el('div', { class: 'lbl' }, el('b', { text: `${pct.toFixed(0)}%` }), el('span', { text: t('score_total') })));
      requestAnimationFrame(() => requestAnimationFrame(() => ring.querySelector('.val')?.setAttribute('stroke-dashoffset', (C * (1 - pct / 100)).toFixed(1))));
      analysis.append(el('div', { class: 'db-head' }, ring, el('div', { class: 'db-meta' }, el('span', { class: 'grade', text: `${t('grade')} ${sc.grade}` }), el('span', { class: 'muted', text: `${sc.total} / ${sc.max} ${t('points')}` }), el('span', { class: out.server?.verified ? 'good small' : 'muted small', text: `${t('score_server')}: ${v}` }))));
    } else analysis.append(el('p', { class: 'muted', text: `${t('score_server')}: ${v}` }));
    if (help.level) analysis.append(el('p', { class: 'db-level' }, el('span', { class: 'badge', text: t('lvl_' + help.level) }), ' ', help.level === 'intermediate' ? t('db_hints', { n: help.hints }) : help.level === 'beginner' ? t('db_coached') : t('db_nohelp')));
    const cards = cardsOpened(S.patient?.log || []);
    if (cards.length) analysis.append(el('p', { class: 'small muted', text: t('cc_used', { x: cards.map(c => `${cardText(cardOf(c.id)).title} (${mmss(c.t)})`).join(', ') }) }));
    const cal = calibrationCard(self, sc); if (cal) analysis.append(cal);
    const momBox = el('div', { class: 'db-moments' }, el('h4', { text: t('db_moments') }), el('p', { class: 'muted small', text: t('tl_building') }));
    analysis.append(momBox);
    const missed = missedOf(sc), slots = new Map();                    // slots: where each missed point's practice button goes once the replay has found its moment
    if (sc) analysis.append(el('h4', { text: t('db_criteria') }), missed.length ? el('p', { class: 'muted small', text: t('why_note') }) : '', el('div', {}, sc.items.map(i => { const f = i.weight ? i.points / i.weight : 0; return el('div', { class: 'crit' },
      el('span', { class: 'cl', text: critName(i) }), el('span', { class: 'cp', text: `${i.points.toFixed(1)} / ${i.weight}` }),
      el('span', { class: 'bar' }, el('i', { class: f >= 0.8 ? '' : f >= 0.4 ? 'mid' : 'low', style: `width:${(f * 100).toFixed(0)}%` })), el('span', { class: 'cd', text: detailText(i.detail) }), missed.includes(i) ? this._whyBox(i, slots) : null); })));
    // replay timeline: rebuilt from the event log by the engine itself, so the curves are exactly what happened
    const tlBox = el('div', { class: 'db-tl' }, el('h4', { text: t('tl_title') }), el('p', { class: 'muted small', text: t('tl_building') }));
    analysis.append(tlBox);
    // 4. summary: objectives and take-aways, then the record
    const summary = el('div', {}, x ? [el('h4', { text: t('learning') }), el('ul', { class: 'muted' }, x.learning.map(l => el('li', { text: l })))] : null, reflect(notes, 'takeaways', t('db_sum_q')),
      el('h4', { text: t('sbar_title') }), el('p', { class: 'muted small', text: t('sbar_t') }), el('div', { class: 'sbar' }, ...SBAR.map(k => reflect(notes, 'sbar_' + k, t('sbar_' + k)))),
      el('div', { class: 'db-actions' },
        el('button', { class: 'ghost', onclick: () => this.printRecord(rec), text: '🖨 ' + t('rec_print') }),
        el('button', { class: 'ghost', onclick: () => this.exportRecord(rec), text: t('rec_export') }),
        S.session?.id && rec.out.server ? el('button', { class: 'ghost', title: t('rec_proof_t'), onclick: () => this.saveProof(S.session.id), text: t('rec_proof') }) : null,
        el('button', { class: 'primary', onclick: () => ov.remove(), text: t('close') })));
    const P = pearls({ reactions, description, analysis, summary });
    box.append(P.root);
    const retryBtn = (from, focus = {}) => el('button', { class: 'ghost small rt-go', type: 'button', onclick: () => this.onRetry?.(S, from, focus), text: '↺ ' + (from > 0 ? t('rt_from', { at: mmss(from) }) : t('rt_start')) });
    setTimeout(() => {
      const p = S.patient, ss = S.session; if (!p || !ss) return;
      const scn = SCENARIOS[S.scenarioId], w = scn?.score ? criterionWatcher(scn.score(), scn.kind) : null, end = S.playedT ?? p.t;
      try { rec.tl = buildTimeline({ spec: ss.spec, seed: ss.seed, scenario: S.scenarioId, log: p.log, until: p.t }, SCENARIOS, 5, w && ((q) => w.sample(q))); }
      catch (e) { tlBox.lastChild.textContent = String(e.message || e); return; }
      const mark = this.drawTimeline(tlBox, rec.tl), k = keyActionTimes(rec.tl.events);
      // a ward stay's key moments are hours of the stay, not minutes at the bedside: cultures, the first antibiotic, the lactate
      const kw = rec.tl.ward ? wardKeyTimes(rec.tl.events) : null;
      keyBox.replaceChildren(el('table', { class: 'rec-crit' },
        ...(kw ? Object.entries(kw).map(([n, h]) => el('tr', {}, el('td', { text: t('rec_w_' + n) }), el('td', { text: h == null ? '—' : t('wd_hours', { h }) }))) : []),
        ...Object.entries(k).filter(([, s]) => !kw || s != null).map(([n, s]) => el('tr', {}, el('td', { text: t('rec_k_' + n) }), el('td', { text: s == null ? '—' : mmss(s) })))));
      momBox.lastChild.replaceWith(momentsList(rec.tl, k, (ev) => this.describe(ev), (s) => { P.show('analysis'); mark(s); }, S.scenarioId ? (s) => retryBtn(backTo(s, end)) : null));
      if (w) for (const [i, slot] of slots) slot.append(retryBtn(w.backTo(i.id, end), { focus: i.id, points: i.points }));
    }, 30);
    this.lastDebrief?.remove(); this.lastDebrief = ov;        // Finish & score opens it again, with what was typed in it (a stray click on the backdrop does not close it)
    ov.append(box); document.body.append(ov);
  }
  _critNameById(scenarioId, id) { const c = SCENARIOS[scenarioId]?.score?.().find(x => x.id === id); return c ? critName(c) : null; }
  /** Where a rule comes from, in words. */
  sourceText(ref) { const s = sourceOf(REFERENCES, ref); return s.kind === 'own' ? t('why_own') : s.cite ? t('why_' + s.kind, { c: s.cite }) : t('why_general'); }
  /** Under a missed point: why it matters, its source, and room for the practice button. */
  _whyBox(i, slots) {
    const why = whyOf(i.id), slot = el('div', { class: 'why-act' }); slots.set(i, slot);
    return el('div', { class: 'why' }, why ? el('p', { text: why }) : null, el('p', { class: 'small muted', text: this.sourceText(i.ref) }), slot);
  }
  /** A log note in words the learner can read. */
  noteText(s) {
    const c = s.startsWith(CARD_NOTE) && cardOf(s.slice(CARD_NOTE.length)); if (c) return `${t('cc_title')}${getLang() === 'fr' ? ' : ' : ': '}${cardText(c).title}`;
    const crit = (id) => { const p = this.sim.patient; return p && this.sim.scenarioId ? this.coach?.checklist(p, this.sim.scenarioId).find(i => i.id === id)?.text : ''; };
    return noteWords(s, { fr: getLang() === 'fr', procs: PROCEDURES, tools: TOOLS, level: (k) => t('lvl_' + k), crit });
  }
  /** Debrief timeline: true HR/MAP, SpO2, EtCO2/RR lanes with every learner action marked; hover reads the values. */
  drawTimeline(box, tl) {
    // a ward stay is drawn on its own clock: hours since admission, from the observations recorded on the chart, because its
    // 48 hours would otherwise be squeezed into the few minutes the learner spent at the bedside
    const wd = tl.ward && tl.ward.obs.length > 1 ? tl.ward : null;
    const src = wd ? { t: wd.obs.map(o => o.h), hr: wd.obs.map(o => o.hr), map: wd.obs.map(o => Math.round(o.dbp + (o.sbp - o.dbp) / 3)), spo2: wd.obs.map(o => o.spo2), rr: wd.obs.map(o => o.rr), temp: wd.obs.map(o => o.temp), lactate: wd.obs.map(o => o.lactate), events: tl.events.filter(e => e.h != null).map(e => ({ ...e, t: e.h })) } : tl;
    // the chart keeps its last 200 rounds, so a long stay starts at the first hour still recorded, not at admission
    const T0 = wd ? src.t[0] : 0, T = (wd ? Math.max(T0 + 1, wd.h) : tl.end) || 1, SPAN = Math.max(1e-6, T - T0);
    const W = 920, H = 260, PADL = 44, PADR = 10, X = (s) => PADL + ((s - T0) / SPAN) * (W - PADL - PADR);
    const cv = el('canvas', { class: 'tl-canvas', width: W, height: H }), read = el('div', { class: 'tl-read small' }, t('tl_hover'));
    // each lane has its own range, so a temperature of 38.6 and a lactate of 3.9 are both readable instead of flat lines
    const lanes = wd
      ? [{ keys: [['hr', '#3ee08f', t('vl_hr')], ['map', '#ff5d6c', t('vl_map')]], max: 160 }, { keys: [['spo2', '#4cc3ff', 'SpO₂'], ['rr', '#e6e6e6', t('vl_rr')]], min: 10, max: 100 },
        { keys: [['temp', '#ffc23d', 'T°']], min: 35, max: 41 }, { keys: [['lactate', '#b07cff', t('lab_lactate')]], max: 6 }]
      : [{ keys: [['hr', '#3ee08f', t('vl_hr')], ['map', '#ff5d6c', t('vl_map')]], max: 200 }, { keys: [['spo2', '#4cc3ff', 'SpO₂']], max: 100 }, { keys: [['etco2', '#ffc23d', 'EtCO₂'], ['rr', '#e6e6e6', t('vl_rr')]], max: 60 }];
    const g = cv.getContext('2d'), lh = (H - 24) / lanes.length;
    let markT = null;                                                    // a moment chosen in the debrief list
    const draw = (hx) => {
      g.clearRect(0, 0, W, H); g.font = '11px system-ui';
      lanes.forEach((ln, i) => {
        const lo = ln.min ?? 0, y0 = i * lh + 4, y1 = y0 + lh - 8, Y = (v) => y1 - ((Math.max(lo, Math.min(ln.max, v)) - lo) / (ln.max - lo)) * (y1 - y0);
        g.strokeStyle = 'rgba(255,255,255,.1)'; g.strokeRect(PADL, y0, W - PADL - PADR, y1 - y0);
        g.fillStyle = 'rgba(255,255,255,.5)'; g.fillText(String(ln.max), 4, y0 + 9); g.fillText(String(lo), 4, y1);
        ln.keys.forEach(([k, col, lab], j) => {
          g.strokeStyle = col; g.lineWidth = 1.8; g.beginPath();
          src.t.forEach((tt, n) => { const xx = X(tt), yy = Y(src[k][n]); if (n) g.lineTo(xx, yy); else g.moveTo(xx, yy); });
          g.stroke(); g.fillStyle = col; g.fillText(lab, PADL + 6 + j * 60, y0 + 11);
        });
      });
      g.fillStyle = 'rgba(255,255,255,.5)';
      if (wd) for (let h = T0; h <= T; h += Math.max(1, Math.round(SPAN / 8))) g.fillText(`${h} h`, X(h) - 6, H - 4);
      else for (let m = 0; m <= T / 60; m += Math.max(1, Math.round(T / 60 / 8))) g.fillText(`${m}′`, X(m * 60) - 4, H - 4);
      for (const e of src.events) { if (e.t < T0) continue; g.strokeStyle = e.type === 'instructor.inject' ? 'rgba(255,160,60,.95)' : e.ok ? 'rgba(176,124,255,.75)' : 'rgba(255,93,108,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(e.t), 2); g.lineTo(X(e.t), H - 16); g.stroke(); }
      if (markT != null) { g.fillStyle = 'rgba(255,211,77,.18)'; g.fillRect(X(markT) - 3, 2, 6, H - 18); g.strokeStyle = '#ffd34d'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(markT), 2); g.lineTo(X(markT), H - 16); g.stroke(); }
      if (hx != null) { g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(hx, 2); g.lineTo(hx, H - 16); g.stroke(); }
    };
    draw(null);
    cv.addEventListener('pointermove', (ev) => {
      const r = cv.getBoundingClientRect(), hx = (ev.clientX - r.left) * (W / r.width), s = Math.max(T0, Math.min(T, T0 + ((hx - PADL) / (W - PADL - PADR)) * SPAN));
      let n = 0; while (n < src.t.length - 1 && src.t[n + 1] <= s) n++;
      const near = src.events.filter(e => Math.abs(e.t - s) < SPAN / 60).map(e => this.describe(e.ev) || e.type);
      const head = wd ? t('db_h', { h: Math.round(s) }) : mmss(s);
      const tail = wd ? `T° ${src.temp[n].toFixed(1)} · ${t('lab_lactate')} ${src.lactate[n].toFixed(1)}` : `EtCO₂ ${Math.round(src.etco2[n])}`;
      read.textContent = `${head} · ${t('vl_hr')} ${Math.round(src.hr[n])} · ${t('vl_map')} ${Math.round(src.map[n])} · SpO₂ ${Math.round(src.spo2[n])} · ${t('vl_rr')} ${Math.round(src.rr[n])} · ${tail}${near.length ? ' — ' + near.join(', ') : ''}`;
      draw(hx);
    });
    cv.addEventListener('pointerleave', () => { draw(null); read.textContent = t('tl_hover'); });
    box.replaceChildren(el('h4', { text: t('tl_title') }), el('p', { class: 'muted small', text: wd ? t('tl_ward_note') : t('tl_note') }), cv, read);
    return (s) => { markT = s; draw(null); cv.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  }
  /** Competency record of the finished session (learner pseudonym, case, body, verified score, criteria, key action times). */
  _recordData(rec) {
    const S = rec.S, ss = S.session, p = S.patient, sc = rec.sc, k = rec.tl ? keyActionTimes(rec.tl.events) : null;
    return { app: 'Tidal Bedside Lab', learner: this._learner || '', case: rec.scen?.title || t('free_play'), scenarioId: S.scenarioId, date: new Date().toISOString(),
      patient: ss?.spec, durationS: p ? Math.round(S.playedT ?? p.t) : null, score: sc ? { pct: Math.round(sc.pct), grade: sc.grade, points: sc.total, max: sc.max } : null,
      verified: !!rec.out.server?.verified, sessionRef: ss?.id ? ss.id.slice(0, 8) : null,   // a reference only: the full id is the session's write key, never printed or exported
      criteria: sc ? sc.items.map(i => ({ label: critName(i), points: +i.points.toFixed(1), weight: i.weight, detail: detailText(i.detail) })) : [],
      keyActionsS: k, wardKeyH: rec.tl?.ward ? wardKeyTimes(rec.tl.events) : null, wardH: rec.tl?.ward?.h ?? null,   // an infectiology stay is counted in hours since admission, not in minutes at the bedside
      selfAssessment: rec.self || null, reflection: rec.notes || {} };
  }
  /** The verifiable record of this case, as the server issues it (the body, the seed, every event and the server's
   *  verdict, signed when the server has a key). It keeps the score checkable if this server later loses the session. */
  saveProof(id) {
    if (!id) return;
    const a = el('a', { href: `/api/sessions/${id}/record`, download: '' });   // the server names the file (content-disposition)
    document.body.append(a); a.click(); a.remove();
  }
  exportRecord(rec) {
    const d = this._recordData(rec), a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' })), download: `tidal-record-${(d.learner || 'learner').replace(/[^\w-]+/g, '_')}-${d.date.slice(0, 10)}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  printRecord(rec) {
    const d = this._recordData(rec), fmtT = (x) => (x == null ? '—' : mmss(x));
    const sp = d.patient ? `${d.patient.sex === 'F' ? t('female') : t('male')}, ${d.patient.age} ${t('rec_years')}, ${d.patient.heightCm} cm, ${d.patient.weightKg} kg` : '';
    const page = el('div', { class: 'printable' },
      el('h1', { text: t('rec_title') }),
      el('table', { class: 'rec-meta' }, ...[[t('rec_learner'), d.learner || '—'], [t('rec_case'), d.case], [t('rec_patient'), sp], [t('rec_date'), new Date(d.date).toLocaleString(getLang() === 'fr' ? 'fr-FR' : 'en-GB')], [t('rec_duration'), fmtT(d.durationS)],
        [t('rec_score'), d.score ? `${d.score.pct} % · ${t('grade')} ${d.score.grade} (${d.score.points} / ${d.score.max})` : '—'], [t('rec_verified'), d.verified ? t('verified') : t('rec_not_verified')], [t('rec_session'), d.sessionRef || '—']].map(([a, b]) => el('tr', {}, el('th', { text: a }), el('td', { text: b })))),
      el('h2', { text: t('rec_criteria') }),
      el('table', { class: 'rec-crit' }, el('tr', {}, el('th', { text: t('rec_criterion') }), el('th', { text: t('points') }), el('th', { text: t('rec_detail') })), ...d.criteria.map(c => el('tr', {}, el('td', { text: c.label }), el('td', { text: `${c.points} / ${c.weight}` }), el('td', { text: c.detail || '' })))),
      el('h2', { text: t('rec_times') }),
      el('table', { class: 'rec-crit' },
        ...Object.entries(d.wardKeyH || {}).map(([k, h]) => el('tr', {}, el('td', { text: t('rec_w_' + k) }), el('td', { text: h == null ? '—' : t('wd_hours', { h }) }))),
        ...Object.entries(d.keyActionsS || {}).filter(([, v]) => !d.wardKeyH || v != null).map(([k, v]) => el('tr', {}, el('td', { text: t('rec_k_' + k) }), el('td', { text: fmtT(v) })))),
      d.selfAssessment ? el('h2', { text: t('db_self_title') }) : null,
      d.selfAssessment ? el('p', { text: `${t('db_self_pct')}: ${d.selfAssessment.pct} % · ` + ANTS_CATEGORIES.map(k => `${t('db_a_' + k)} ${d.selfAssessment.ants?.[k] ?? '—'}/4`).join(' · ') }) : null,
      ...['reactions', 'description', 'takeaways'].filter(k => d.reflection?.[k]).map(k => el('p', {}, el('b', { text: t('db_rec_' + k) + ': ' }), d.reflection[k])),
      SBAR.some(k => d.reflection?.['sbar_' + k]) ? el('h2', { text: t('sbar_title') }) : null,
      ...SBAR.filter(k => d.reflection?.['sbar_' + k]).map(k => el('p', {}, el('b', { text: t('sbar_' + k) + ': ' }), d.reflection['sbar_' + k])),
      el('p', { class: 'rec-foot', text: t('disclaimer') }));
    document.body.append(page);
    const done = () => { page.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); window.print(); setTimeout(done, 60000);
  }
  hotspot(h, e) {
    if (!this.sim.patient || this.sim.finished || this.menuOpen) return;
    if (this.guide && !this.guide.finished && this.tab === 'tab_guide') { this.toast(t('gd_stay'), true); this.prefocusStep(0); return; }   // a guided procedure keeps the learner on its step
    if (BODY_ACTIONS[h.id]) return this.bodyMenu(h, e);
    switch (h.id) {
      case 'o2': case 'vent': this.openTab('tab_airway'); break;
      case 'flank': this.openTab('tab_proc'); break;
      case 'ivpole': this.openTab('tab_fluids'); break;
      case 'defib': this.openTab('tab_circ'); break;
      case 'meds': this.openTab('tab_drugs'); break;
      default: this.openTab('tab_orders');
    }
  }
  /** Pupil examination: penlight on the eyes, then the finding (size, light reaction). Logged as a note for the timeline and
   *  debrief; it does not change the patient. */
  checkPupils() {
    if (!this.sim.patient || this.sim.finished) return;
    this.sim.act({ type: 'note', text: 'exam: pupils' });
    this.scene.checkPupils?.(); const f = pupilTargets(this.sim.patient);              // the finding is the patient's state, not the animation
    const size = 'pupils_' + pupilFinding(f.mm, f.react).size;
    setTimeout(() => this.toast(`${t(size)} (${f.mm.toFixed(1)} mm), ${t(f.react ? 'pupils_react' : 'pupils_fixed')}`), 1800);
  }
  /** Small menu at the click point listing what can be done on that part of the body. */
  bodyMenu(h, e) {
    this.closeBodyMenu();
    const title = t('hs_' + h.id), items = BODY_ACTIONS[h.id](this), m = el('div', { class: 'hs-menu', role: 'menu', 'aria-label': title });
    m.append(el('b', { class: 'hs-menu-t', text: title }));
    for (const [key, run, cls] of items) m.append(el('button', { type: 'button', role: 'menuitem', class: 'hs-mi' + (cls ? ' ' + cls : ''), text: t(key), onclick: (ev) => { ev.stopPropagation(); this.closeBodyMenu(); run(); } }));
    document.body.append(m); this._bodyMenu = m;
    const W = window.innerWidth, H = window.innerHeight, r = m.getBoundingClientRect(), x = e?.clientX ?? W / 2, y = e?.clientY ?? H / 2;
    m.style.left = Math.max(8, Math.min(W - r.width - 8, x + 8)) + 'px'; m.style.top = Math.max(8, Math.min(H - r.height - 8, y - 12)) + 'px';
    m.querySelector('.hs-mi')?.focus({ preventScroll: true });
    setTimeout(() => {                                                          // after this click: any click elsewhere or Escape closes it
      this._bmClose = (ev) => { if (ev.type === 'keydown' ? ev.key === 'Escape' : !m.contains(ev.target)) this.closeBodyMenu(); };
      window.addEventListener('pointerdown', this._bmClose, true); window.addEventListener('keydown', this._bmClose, true);
    }, 0);
  }
  closeBodyMenu() {
    this._bodyMenu?.remove(); this._bodyMenu = null;
    if (this._bmClose) { window.removeEventListener('pointerdown', this._bmClose, true); window.removeEventListener('keydown', this._bmClose, true); this._bmClose = null; }
  }
  /** Run an examination from the body menu and show its findings. */
  _exam(ev) { const r = this.act(ev); if (r && r.ok !== false) { const l = this.resultLines(ev, r); if (l.length) this.toast(l.join(' · ')); } }
  /** Tell the scene how much of the window the panels cover, so the 3D view centres the patient in the free space. */
  updateInsets() {
    if (!this.dom || !this.scene) return;
    if (this.phone?.on && !this.menuOpen) { const i = this.scene.inset = this.phone.insets(); this.phone.setFoot(i.b); return; }
    const Wd = window.innerWidth, Hd = window.innerHeight, vis = (e) => e && !e.hidden && e.getClientRects().length > 0;
    let l = 0, r = 0;
    for (const e of [this.dom.panelWrap, this.dom.card, this.menuOpen ? this.dom.menu?.querySelector('.menuL') : null]) if (vis(e)) { const b = e.getBoundingClientRect(); if (b.left < Wd * 0.3 && b.height > Hd * 0.15) l = Math.max(l, b.right); }
    for (const e of [this.menuOpen ? null : this.dom.right, this.menuOpen ? this.dom.menuR : null, this.menuOpen ? null : this.echoLab?.dom?.root]) if (vis(e)) { const b = e.getBoundingClientRect(); if (b.right > Wd * 0.7 && b.height > Hd * 0.15) r = Math.max(r, Wd - b.left); }
    let tp = 0;
    if (Wd <= 600) {                                                            // the start screen on a phone: its cards lie over the preview, below the bar
      l = 0; if (r > Wd * 0.6) r = 0;
      const top = this.dom.top; if (vis(top)) tp = top.getBoundingClientRect().bottom;
    }
    this.scene.inset = { l, r, t: tp, b: 0 };
  }
  trackMouse(e) { this._mouse = { x: e.clientX, y: e.clientY }; }
}
