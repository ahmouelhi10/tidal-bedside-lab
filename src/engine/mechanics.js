// Respiratory mechanics during controlled ventilation: the single-compartment equation of motion
//   Paw = PEEP + PEEPi + V / Crs + Rrs * flow
// applied to volume-controlled, constant-flow breaths. It is computed from the current patient state and NEVER feeds back
// into gas exchange, so it changes no trajectory and no replay hash: the ventilator simply reads the mechanics it would
// measure. All constants not taken from a paper are tagged REF design and listed in docs/VALIDATION.md.
import { clamp } from './util.js';

/** Anaesthetised, paralysed adults. Airway and tissue resistance ~2 cmH2O.s/L is measured (2.3 +/- 0.6 at 2 Hz, REF
 *  anesth_impedance1990). The compliance baseline below is NOT: 42 mL/cmH2O at 70 kg is a design value (REF design). The one
 *  measured source in this registry, REF pelosi1996, puts a normal sedated paralysed adult near 68 mL/cmH2O (lung 106.6 and
 *  chest wall 190.7 in series) and a morbidly obese one near 37, so this baseline sits well below the normal figure. Put to a
 *  reviewer in docs/CLINICAL_REVIEW.md 5p. Scaled to lung size with predicted body weight (REF design, REF ardsnet2000). */
const CRS_REF = 42, PBW_REF = 70;                     // mL/cmH2O at 70 kg PBW
const R_LUNG = 2.0;                                    // cmH2O.s/L (REF anesth_impedance1990)
const ETT_K1 = 1.0, ETT_K2 = 5.0;                      // tracheal tube, Rohrer form R = K1 + K2 * flow; flow-dependent tube resistance is large under anaesthesia (REF design, to be sourced per tube size)
const MASK_R = 1.5;                                    // face mask / supraglottic device resistance (REF design)
const LIMB_R = 1.5;                                    // expiratory limb and valve of the breathing circuit (REF design)
const IE = 0.5;                                        // I:E 1:2 (REF design, usual default)
const GASTRIC_CRS = 110, GASTRIC_STIFF = 0.75, GASTRIC_FULL_L = 2;   // an empty stomach takes gas far more easily than a lung, and stiffens as it fills (REF design, REF puma2022)

/** Compliance factors from conditions the engine already models. */
function complianceOf(p) {
  const b = p.body;
  // a tube in the oesophagus: the machine is inflating the stomach, so what it measures is the stomach's compliance, high at
  // first (the low airway pressure that makes it feel easy to ventilate) and falling as the stomach fills (REF design, REF puma2022)
  if (p.tube?.oeso && p.airwayRoute !== 'neck') return clamp(GASTRIC_CRS * (1 - GASTRIC_STIFF * clamp((p.stomach?.gasL ?? 0) / GASTRIC_FULL_L, 0, 1)), 15, 200);
  let c = CRS_REF * (b.pbw / PBW_REF);
  c *= 1 - 0.45 * clamp((b.bmi - 25) / 25, 0, 1);      // morbid obesity roughly halves lung compliance (55 vs 107 mL/cmH2O; REF pelosi1996); total Crs scaled ~-45% at BMI 50 (REF design)
  c *= 1 - 0.30 * clamp(p.resp.atel, 0, 1);            // atelectasis removes recruitable units (REF design)
  c *= clamp(0.4 + 0.6 * p.chest.vaMult, 0.2, 1);      // pneumothorax: collapsed lung and raised pleural pressure (REF design)
  if (p.tube?.mainstem) c *= 0.55;                     // endobronchial (one-lung) intubation (REF design)
  return Math.max(5, c);
}

const tubed = (p) => !!(p.airway.intubated || p.airway.device === 'ett');
/** What narrows the airway beyond a healthy one (cmH2O.s/L): secretions in the tube, a bronchoscope that takes up much of its
 *  lumen (REF design) and bronchospasm (crises.js, REF design). */
function narrowing(p) {
  const s = tubed(p) && p.tube?.secr ? Math.max(p.tube.secr.trachea, p.tube.secr.R, p.tube.secr.L) : 0;
  return 8 * s + (tubed(p) && p.tube?.scopeIn ? 4 : 0) + (p.crises?.airwayResistance ?? 0);
}
function resistanceOf(p, flowLs, extra = narrowing(p)) {
  return R_LUNG + (tubed(p) ? ETT_K1 + ETT_K2 * Math.abs(flowLs) : MASK_R) + extra;
}

/** Expiratory time constant (s) of a passive breath of vtL litres. The lung empties through the airway, the tube and the
 *  expiratory limb, whose resistance depends on the flow it carries, so it is solved as a fixed point on the early expiratory
 *  flow (VT / tau). extra: the narrowing of the airway; 0 asks for the same lung and tube without it. */
function tauOf(p, vtL, extra = narrowing(p)) {
  const cL = complianceOf(p) / 1000; let tau = 0.3;
  for (let i = 0; i < 12; i++) { const fe = Math.max(0.05, vtL) / tau; tau = 0.5 * tau + 0.5 * (resistanceOf(p, fe * 0.5, extra) + LIMB_R) * cL; }
  return tau;
}

/** What the capnogram on the monitor is drawn from: how long a breath lasts (tTot, s), how fast the lung empties (tau, s, the
 *  number the ventilator's own curves use), how much of that is due to a narrowed airway (slow, s) and the share of the breath
 *  that is dead space (vdFrac). null when no gas is moving. Display only, like the rest of this file. */
export function breathShape(p) {
  const rr = p.bedside?.rr ?? p.resp.rr;                       // the rate the bedside sees (patient.js `bedside`): a ward case breathes at the rate on its chart
  if (!(rr > 0.5)) return null;
  const vt = Math.max(50, p.resp.vt), tau = tauOf(p, vt / 1000);
  return { tTot: 60 / rr, tau, slow: tau - tauOf(p, vt / 1000, 0), vdFrac: clamp(p.resp.vd / vt, 0.05, 0.9) };
}

/** Mechanics of the current controlled breath, or null when the patient is not on controlled ventilation. */
export function mechanics(p) {
  const v = p.vent;
  if (!v || v.mode !== 'ctrl' || !(v.rate > 0) || !(v.vt > 0)) return null;
  const rr = v.rate, vtL = v.vt / 1000, peep = v.peep ?? 0;
  const tTot = 60 / rr, ti = tTot * IE / (1 + IE), te = tTot - ti;
  const flow = vtL / ti;                                // L/s, constant inspiratory flow
  const crs = complianceOf(p), cL = crs / 1000;         // mL/cmH2O and L/cmH2O
  const rrs = resistanceOf(p, flow);
  const tau = tauOf(p, vtL);
  const k = Math.exp(-te / tau);
  const trapped = vtL * k / (1 - k);                    // end-expiratory volume above the relaxed volume (dynamic hyperinflation)
  const peepi = trapped / cL;                           // intrinsic PEEP (cmH2O)
  const dp = vtL / cL;                                  // driving pressure
  const pplat = peep + peepi + dp, ppeak = pplat + rrs * flow;
  const mpaw = peep + peepi + 0.5 * (ppeak - peep - peepi) * (ti / tTot);   // constant-flow approximation of the mean airway pressure (REF textbook)
  return { rr, vt: v.vt, peep, crs: +crs.toFixed(1), rrs: +rrs.toFixed(1), flow: +(flow * 60).toFixed(1), ti: +ti.toFixed(2), te: +te.toFixed(2), tau: +tau.toFixed(2),
    peepi: +peepi.toFixed(1), dp: +dp.toFixed(1), pplat: +pplat.toFixed(1), ppeak: +ppeak.toFixed(1), mpaw: +mpaw.toFixed(1) };
}

/** Pressure (cmH2O), flow (L/min, + inspiration) and volume (mL) at time s into the breath, for the ventilator curves.
 *  The breaths are in a steady state, so what goes in comes out and the volume, counted from the start of each breath as a
 *  ventilator does, is back at zero: a curve that stays above it breath after breath is losing gas, or still filling the lung.
 *  Trapped gas shows where a clinician looks for it: the expiratory flow is still running when the next breath starts
 *  (REF nguyen2012), and that breath needs a step of as much pressure before it goes in (REF rossi1985). The pressure curve
 *  itself falls to the set PEEP: intrinsic PEEP appears on it only while the breath out is held (REF laghi2011). */
export function waveAt(m, s) {
  const tTot = m.ti + m.te, x = ((s % tTot) + tTot) % tTot, flowLs = m.flow / 60, cL = m.crs / 1000, vtL = m.vt / 1000;
  if (x < m.ti) { const vol = flowLs * x; return { p: m.peep + m.peepi + vol / cL + m.rrs * flowLs, f: m.flow, v: vol * 1000 }; }
  const k = Math.exp(-m.te / m.tau), held = vtL * k / (1 - k), left = (vtL + held) * Math.exp(-(x - m.ti) / m.tau);   // litres above the relaxed lung: trapped for good, and still to come out
  return { p: m.peep + LIMB_R * left / m.tau, f: -(left / m.tau) * 60, v: (left - held) * 1000 };
}
