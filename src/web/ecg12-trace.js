// The printed 12-lead ECG as numbers: the millivolts of one lead at one moment of a 10 s sheet, for every rhythm of the simulator. No page is
// needed here, so the tests read the tracing as a clinician does: they count the P waves and the QRS and measure the PR, the QRS and the QT.
// Two rules make the sheet readable. Every lead is read at the same moment, as on a real machine: a beat stands at the same place in the three
// rows and in the rhythm strip under them. And what is measured on the tracing is what the reading says (rate, QRS, QTc by Bazett's formula).
// Six of the twelve leads look at the heart from the limbs and only two of them are independent: III, aVR, aVL and aVF are worked out from I and II, as
// the machine does (II = I + III, Einthoven's law), so the axis and the mirror images agree from lead to lead.
// The forms show the published criteria (REF surawicz2009, erc2025, textbook); their heights are drawings (REF design).

/** The paper: 5 px a millimetre, 25 mm/s and 10 mm/mV; four columns of 2.5 s that follow one another, and lead II for the whole 10 s. */
export const SHEET = Object.freeze({ mm: 5, left: 20, lead: 2.5, secs: 10, width: 1290, height: 560, rows: Object.freeze([90, 215, 340]), strip: 480,
  leads: Object.freeze([['I', 'aVR', 'V1', 'V4'], ['II', 'aVL', 'V2', 'V5'], ['III', 'aVF', 'V3', 'V6']].map(Object.freeze)) });

const g = (x, c, w) => Math.exp(-((x - c) ** 2) / (2 * w * w));
const step = (x, a, b) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// A normal adult tracing (mV, REF textbook): [q, r, s] of the QRS, then the T and the P wave. A small r and a deep s in V1-V2, the change of side in V3-V4,
// a small q in V5-V6; T upright in all of them but, often, V1.
const NORMAL = { I: [-0.05, 0.7, -0.1, 0.2, 0.08], II: [-0.05, 1.0, -0.15, 0.28, 0.12],
  V1: [0, 0.2, -0.85, -0.08, -0.05], V2: [0, 0.35, -1.05, 0.32, 0.06], V3: [0, 0.65, -0.65, 0.38, 0.07], V4: [-0.05, 1.15, -0.3, 0.35, 0.07], V5: [-0.09, 1.1, -0.12, 0.28, 0.07], V6: [-0.09, 0.8, -0.04, 0.2, 0.07] };
/** left anterior hemiblock: axis about -60 degrees, qR in I and aVL, rS in II, III and aVF (REF surawicz2009) */
const LAHB = { ...NORMAL, I: [-0.12, 0.8, -0.05, 0.2, 0.08], II: [0, 0.25, -0.6, 0.24, 0.12], V5: [0, 0.8, -0.35, 0.28, 0.07], V6: [0, 0.6, -0.3, 0.2, 0.07] };
/** beats that start in the ventricles: the height of the wide QRS; their T wave points the other way */
const VENTRICLE = {
  vt: { I: -0.6, II: -0.9, V1: 1.0, V2: 0.8, V3: 0.3, V4: -0.4, V5: -0.7, V6: -0.8 },        // ventricular tachycardia: "north-west" axis, upright in aVR and V1
  escape: { I: 0.35, II: 0.95, V1: -0.8, V2: -0.9, V3: -0.6, V4: 0.2, V5: 0.7, V6: 0.8 },    // complete heart block, pulseless electrical activity
  paced: { I: 0.4, II: -0.6, V1: -0.7, V2: -0.9, V3: -0.9, V4: -0.7, V5: -0.3, V6: 0.2 },    // paced from the front of the chest: the right ventricle first
  pvc: { I: -0.7, II: -1.1, V1: 1.0, V2: 0.9, V3: 0.6, V4: -0.5, V5: -0.8, V6: -0.8 },
};
/** each limb lead as so much of I and so much of II */
const LIMB = { I: [1, 0], II: [0, 1], III: [-1, 1], aVR: [-0.5, -0.5], aVL: [1, -0.5], aVF: [-0.5, 1] };
/** The ST shifts come as one round number per lead (clinical.js). The values of I and II that fit the six limb leads best (least squares) keep Einthoven's law:
 *  an inferior infarct then shows more elevation in III than in II, and the deepest mirror image in aVL, as real ones do. */
function shifts(st = {}) { let x = 0, y = 0; for (const [l, [a, b]] of Object.entries(LIMB)) { x += a * (st[l] || 0); y += b * (st[l] || 0); } return { ...st, I: (3.5 * x + 1.75 * y) / 9.1875, II: (1.75 * x + 3.5 * y) / 9.1875 }; }
const P_FREE = 0.8, P_WIDTH = 0.025;             // complete heart block: the atria keep their own rate, 75/min, as on the monitor; a P wave lasts about 0.11 s
const SPIKE_LEAD = 0.02;                         // a pacing spike comes just before the QRS it starts

/** The same irregular intervals on every print (atrial fibrillation): multiples of the mean interval, 0.65 to 1.35, that average 1. */
function irregular(n) { const f = []; let a = 41; for (let i = 0; i < n; i++) { a = (a * 1103515245 + 12345) % 2147483648; f.push(0.65 + 0.7 * a / 2147483648); } const m = f.reduce((s, x) => s + x, 0) / n; return f.map(x => x / m); }

/** The waves of one patient, lead by lead: the shape of each kind of beat as a function of the time since its R wave, and of the
 *  rhythms that have no beat as a function of time. The printed sheet (tracing, below) and the bedside monitor (monitor.js) both
 *  draw from this, so the same patient cannot look like two different people on the paper and on the screen.
 *  e: what clinical.js ecg12() says of the patient. */
export function forms(e) {
  const M = e.morph || {}, X = new Set(e.x || []), TINV = new Set(e.tinv || []), AXIS = X.has('lahb') ? LAHB : NORMAL, ST = shifts(e.st), key = e.rhythm;
  const rr = 60 / Math.max(15, e.rate || 60), pr = 0.16 + (M.prS || 0);
  const paced = !!e.pace?.captured, form = paced ? 'paced' : key === 'VT_PULSE' || key === 'VT_PULSELESS' ? 'vt' : key === 'AV_BLOCK3' || key === 'PEA' ? 'escape' : 'narrow';
  const none = key === 'VF' || key === 'TORSADES' || key === 'ASYSTOLE' || !key;
  const qt = Math.min(0.92 * rr, (e.qtc || 400) / 1000 * Math.sqrt(rr));
  const st = (lead, x, on, tc, end) => (ST[lead] || 0) / 10 * step(x, on - 0.012, on + 0.012) * (1 - step(x, tc, end));
  /** a beat that comes down from the atria: x = time since the R wave */
  const LEFT = ['I', 'V5', 'V6'], narrow = (lead, x) => {
    const [q, R, S, T] = AXIS[lead], wpw = X.has('wpw'), w = e.bbb || wpw ? 1 : (e.qrs || 90) / 90, left = LEFT.includes(lead), big = X.has('lvh') ? (left ? 2 : lead === 'V1' || lead === 'V2' ? 1.9 : 1.2) : 1;   // hypertrophy: tall R on the left, deep S in V1-V2
    let qrs, t = T, begin = -0.037 * w, over = 0.053 * w;
    if (e.bbb === 'L') {                                                // broad notched R in I, aVL, V5-V6; deep and wide in V1-V3; T the other way
      const right = ['V1', 'V2', 'V3'].includes(lead); qrs = left ? 0.75 * (g(x, 0.008, 0.0165) + g(x, 0.053, 0.0165)) : right ? 0.1 * g(x, -0.018, 0.007) - 1.1 * g(x, 0.028, 0.0235) : 0.5 * R * (g(x, 0.009, 0.017) + g(x, 0.05, 0.017)); t = left ? -0.22 : right ? 0.32 : -0.1; over = 0.095;
    } else if (e.bbb === 'R') {                                         // rsR' in V1-V2, wide slurred S in I, aVL, V5-V6; T inverted in V1-V3
      const v12 = lead === 'V1' || lead === 'V2'; qrs = v12 ? 0.3 * g(x, 0, 0.011) - 0.35 * g(x, 0.034, 0.011) + 0.85 * g(x, 0.076, 0.015) : q * g(x, -0.024, 0.007) + R * g(x, 0, 0.011) + (left ? -0.4 * g(x, 0.068, 0.02) : S * g(x, 0.05, 0.025));
      if (v12 || lead === 'V3') t = -0.24; over = 0.105;
    } else {
      qrs = big * (q * g(x, -0.024 * w, 0.007 * w) + R / Math.sqrt(w) * g(x, 0, 0.011 * w) + S / Math.sqrt(w) * g(x, 0.028 * w, 0.0105 * w));
      if (wpw) { qrs += (R + S < 0 ? -0.4 : 0.4) * step(x, -0.08, -0.02) * (1 - step(x, -0.005, 0.035)); begin = -0.075; }   // delta wave: the QRS starts early and slowly, straight after a short PR
    }
    if (TINV.has(lead)) t = -Math.abs(T) * (X.has('wellens') && (lead === 'V2' || lead === 'V3') ? 1.9 : 1.2); else if (lead === 'II' && TINV.has('I')) t *= 0.35;   // inverted in I and aVL: low in II
    // the T wave ends where the QT says, by the tangent to its last slope
    const s = Math.min(0.045, 0.075 * rr) * (1 - 0.45 * (M.tNarrow || 0)) * Math.max(1, (e.qtc || 400) / 440), tc = begin + qt - 2 * s;
    let v = qrs + (key === 'SVT' ? 0.6 : key === 'FLUTTER' ? 0.3 : 1) * (M.tAmp ?? 1) * t * g(x, tc, s) + st(lead, x, over, tc, begin + qt);
    if (M.u) v += M.u * (lead === 'I' ? 0.06 : /^V[2-4]$/.test(lead) ? 0.17 : 0.09) * g(x, tc + 2.6 * s + 0.05, 0.035);   // low potassium: a U wave after a flat T, tallest in V2-V4
    return v;
  };
  /** a beat that starts in the ventricles: wide, and its T wave points the other way */
  const wide = (lead, x, f) => {
    const a = VENTRICLE[f][lead] * (key === 'PEA' ? 0.55 : 0.95), w = (f === 'pvc' ? 150 : e.qrs) / 1000, s = Math.min(0.055, 0.1 * rr), tc = f === 'vt' ? w / 2 + 0.42 * (rr - w) : Math.min(0.3, 0.42 * rr) * (0.6 + 0.4 * Math.min(1.4, (e.qtc || 400) / 400));
    return a * (0.95 * g(x, -0.09 * w, 0.155 * w) + 0.5 * g(x, 0.17 * w, 0.125 * w)) - 0.38 * a * g(x, tc, s) + (f === 'vt' || key === 'PEA' ? 0 : st(lead, x, 0.5 * w, tc, tc + 2 * s));
  };
  const at = (lead) => Object.keys(NORMAL).indexOf(lead), height = (lead) => 0.45 + 0.55 * Math.min(1, Math.abs(NORMAL[lead][1]));
  return {
    rr, pr, qt, form, paced, none, sine: M.sine || 0, pFree: P_FREE,
    /** Wenckebach 4:3: four P waves, one every pp; the PR of the three that are conducted, longer each time */
    wen: { pp: 0.75 * rr, pr: [0.16, 0.26, 0.34] },
    beat: (lead, x, f = form) => (f === 'narrow' ? narrow(lead, x) : wide(lead, x, f)),
    /** a P wave, x seconds from its top */
    p: (lead, x) => (M.pAmp ?? 1) * AXIS[lead][4] * g(x, 0, P_WIDTH) + (X.has('pericarditis') ? -0.05 * g(x, 0.09, 0.03) : 0),   // pericarditis: the PR is depressed, raised in aVR
    /** fibrillation: four waves that beat against one another, swelling and shrinking */
    fib: (lead, s) => { let v = 0; [4.1, 5.3, 6.4, 7.7].forEach((f, i) => { const w = 0.7 + 0.31 * i; v += (0.5 - 0.08 * i) * Math.sin(2 * Math.PI * (f * s + 0.9 / w * (1 - Math.cos(w * s + at(lead) * 0.4)) / 6.3) + i + at(lead)); }); return v * (0.6 + 0.4 * Math.sin(1.7 * s + 1 + at(lead) * 0.3)) * Math.max(0.05, Math.min(1.2, e.vfAmp ?? 0.8)) * 0.55 * height(lead); },
    torsades: (lead, s) => 1.1 * Math.sin(26.4 * s) * Math.sin(2.86 * s + 0.4) * Math.sign(NORMAL[lead][1]) * height(lead),   // the axis turns about the line: tall, low, tall the other way
    af: (lead, s) => (lead === 'V1' ? 0.055 : 0.03) * (Math.sin(2 * Math.PI * 6.1 * s + at(lead)) + 0.7 * Math.sin(2 * Math.PI * 7.7 * s + 1.3 * Math.sin(1.9 * s))),   // no P wave: a fine, uneven tremor, clearest in V1
    /** atrial flutter: saw teeth at about 300/min, a whole number of them to each beat, so they stand still against the QRS */
    flutterS: rr / Math.max(1, Math.round(rr / 0.2)),
    saw: (lead, ph) => (lead === 'II' ? -0.28 : lead === 'V1' ? 0.14 : -0.05) * ((ph < 0.75 ? ph / 0.75 : (1 - ph) / 0.25) - 0.5),   // clearest in II, III and aVF
    melt: (lead, v, cycles) => (1 - M.sine) * v + (lead === 'I' ? 0.3 : lead === 'II' ? 0.9 : 0.6 * Math.sign(AXIS[lead][1] + AXIS[lead][2])) * M.sine * Math.sin(2 * Math.PI * cycles),   // very high potassium: QRS and T melt into one wave
    quiet: (lead, s) => 0.015 * Math.sin(0.9 * s + at(lead)),
  };
}

/** e: what clinical.js ecg12() says of the patient. Returns the beats ({ t: middle of the QRS, form }), the P waves and the pacing spikes (s from the
 *  start of the sheet), and mv(lead, s). */
export function tracing(e) {
  const F = forms(e), M = e.morph || {}, X = new Set(e.x || []), key = e.rhythm, END = SHEET.secs + 1;
  const { rr, pr, qt, form, paced, none } = F, T0 = 0.42, beats = [], p = [], spikes = [];
  let flutter = 0;
  // ---- when the beats and the P waves come
  if (none) { /* no beat */ } else if (key === 'AV_BLOCK2W' && !paced) {                                     // Wenckebach 4:3: the PR grows from beat to beat until a P wave is not conducted
    const { pp, pr: PR } = F.wen;
    for (let c = -1; c * 4 * pp < END; c++) for (let i = 0; i < 4; i++) { const t = 0.2 + (c * 4 + i) * pp; p.push(t); if (i < 3) beats.push({ t: t + PR[i], form }); }
  } else if (key === 'AF' && !paced) {                                                                      // irregularly irregular, no P wave
    const f = irregular(Math.ceil((END + 2) / rr) + 2); let t = T0 - 2 * rr; for (let i = 0; t < END; i++) { beats.push({ t, form }); t += f[i % f.length] * rr; }
  } else {
    for (let k = -2; T0 + k * rr < END; k++) {
      const t = T0 + k * rr, early = X.has('bigeminy') && k & 1; beats.push(early ? { t: t - 0.22 * rr, form: 'pvc' } : { t, form });   // bigeminy: every other beat comes early, wide, without a P wave
      if (form === 'narrow' && !early && key !== 'SVT' && key !== 'FLUTTER') { p.push(t - pr); if (key === 'AV_BLOCK2') p.push(t - pr + rr / 2); }   // 2:1 block: the P waves are regular, every other one is conducted
      if (paced) spikes.push(t - e.qrs / 2000 - SPIKE_LEAD);
    }
    if (key === 'AV_BLOCK3' || (paced && key?.startsWith('AV_BLOCK'))) for (let t = 0.1 - P_FREE; t < END; t += P_FREE) p.push(t);   // the atria go on by themselves
    if (key === 'FLUTTER') flutter = F.flutterS;                                                               // the atria at about 300/min, a whole number of waves to each beat
  }
  if (e.pace && !paced) for (let t = 0.15; t < END; t += 60 / e.pace.rate) spikes.push(t);                   // the current is too low: the spikes go by, the heart does not follow
  // ---- what each of them looks like (forms, above: the same waves the bedside monitor draws)
  const own = (lead, s) => {
    if (key === 'VF') return F.fib(lead, s);
    if (key === 'TORSADES') return F.torsades(lead, s);
    let v = F.quiet(lead, s); if (none) return v;
    for (const b of beats) { const x = s - b.t; if (x > -0.25 && x < 1) v += F.beat(lead, x, b.form); }
    for (const t of p) if (Math.abs(s - t) < 0.15) v += F.p(lead, s - t);
    if (key === 'AF') v += F.af(lead, s);
    if (flutter) v += F.saw(lead, (((s - T0) / flutter + 0.35) % 1 + 1) % 1);
    if (M.sine) v = F.melt(lead, v, (s - T0) / rr);
    return v;
  };
  const mv = (lead, s) => { const k = LIMB[lead]; return !k || k[0] === 1 && !k[1] || k[1] === 1 && !k[0] ? own(lead, s) : k[0] * own('I', s) + k[1] * own('II', s); };
  return { beats, p, spikes, rr, qt, mv };
}
