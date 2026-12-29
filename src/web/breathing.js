// Visible breathing: how far the left chest, the right chest and the abdomen move at this instant of the breath cycle.
// Display only (never feeds the engine). Read from engine state each frame:
//  - spontaneous breathing, supine: the diaphragm leads, so the abdomen rises first and carries most of the tidal volume,
//    and the upper chest follows. Active inspiration about 40 % of the cycle, passive expiration that falls off quickly,
//    then an end-expiratory pause. Small breath-to-breath variation and an occasional sigh.
//  - positive-pressure ventilation (ventilator or bag): passive chest. Volume rises as a ramp (constant flow), short plateau,
//    passive exponential expiration. The anterior chest moves more than the abdomen.
//  - airway obstruction with effort: see-saw breathing (the abdomen rises while the chest is pulled in).
//  - bronchospasm: short inspiration, long, incomplete expiration.
//  - pneumothorax: the affected side hardly moves; under tension it also stays hyperexpanded.
//    Endobronchial tube: the non-ventilated side stays still. A tube in the oesophagus: the belly rises, the chest does not.
//  - high spinal block: intercostals paralysed, abdominal breathing only.
//  - respiratory distress: larger, chest-dominant (accessory muscle) breaths.
// Amplitudes (metres of anterior wall movement) are design values chosen to be readable on screen.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** The rate the chest is breathing at: what the bedside shows (engine/patient.js `bedside`), so that in an infectiology
 *  ward case the chest moves at the rate written on the chart and not at the one the untouched body happens to have. */
const bedsideRr = (p) => p.bedside?.rr ?? p.resp?.rr ?? 0;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** volume fraction 0..1 at cycle position u (0..1). ti = inspiratory fraction, k = expiratory decay, ppv = ventilator-shaped. */
export function breathWave(u, ti, k, ppv) {
  u = ((u % 1) + 1) % 1;
  if (u < ti) {
    const x = u / ti;
    // spontaneous: smooth, flow peaks mid-inspiration; ventilator: constant flow (ramp) with rounded ends and a 15 % plateau
    const r = Math.min(1, x / 0.85);
    return ppv ? 0.7 * r + 0.3 * smooth(r) : 0.5 - 0.5 * Math.cos(Math.PI * x);
  }
  const x = (u - ti) / (1 - ti), e = Math.exp(-k);
  return Math.max(0, (Math.exp(-k * x) - e) / (1 - e));
}

/** How the breath is taken: ppv = pushed in by a ventilator or a bag instead of drawn in, ti = the share of it spent breathing in
 *  (the capnogram reads it too, so its CO2 comes back when the chest starts to fall). Pushed breaths are 1:2, as the ventilator is
 *  set. Acutely ill adults breathing for themselves take 0.40-0.46 of the breath to breathe in (REF askanazi1979), less with a
 *  narrowed airway (REF tobin1983; by how much is design). br = bronchospasm 0..1, distress 0..1. */
export function breathTiming(p) {
  const ppv = p.vent?.mode === 'ctrl', br = clamp(p.crises?.br || 0, 0, 1), distress = ppv ? 0 : clamp((bedsideRr(p) - 22) / 14, 0, 1);
  return { ppv, br, distress, ti: ppv ? 1 / 3 : clamp(0.4 + 0.05 * distress - 0.14 * br, 0.24, 0.46) };
}

/** Pose of the breathing wall for this frame. cycles = breath phase in cycles (integer part = breath number). */
export function breathPose(p, cycles) {
  const rr = bedsideRr(p), vt = p.resp?.vt || 0, none = { L: 0, R: 0, A: 0 };
  // static hyperexpansion of a tension pneumothorax shows even without breaths
  const ch = p.chest || {}, tens = clamp(ch.tension || 0, 0, 1), bulge = 0.006 * tens;
  const stat = { L: ch.side === 'L' ? bulge : 0, R: ch.side === 'R' ? bulge : 0, A: 0 };
  // a tube in the oesophagus: the gas is pushed into the stomach, so the belly rises with each breath, the chest does not,
  // and the belly stays up between breaths as the stomach fills (engine: patient.js stomach, ett.js oeso)
  if (p.tube?.oeso && p.airwayRoute !== 'neck' && p.vent?.mode === 'ctrl') {
    const u = cycles - Math.floor(cycles), set = clamp((p.vent.vt || 500) / 500, 0.3, 1.6), full = clamp((p.stomach?.gasL || 0) / 1.5, 0, 1);
    return { ...stat, A: Math.min(0.07, 0.020 * set * breathWave(u, breathTiming(p).ti, 5, true) + 0.016 * full) };
  }
  if (rr < 0.5 || vt < 20) return stat.L || stat.R ? stat : none;
  const { ppv, br, distress, ti } = breathTiming(p), n = Math.floor(cycles), u = cycles - n;
  const k = (ppv ? 5 : 4.2) * (1 - 0.65 * br);                                    // expiratory decay
  // breath-to-breath variability and sighs (spontaneous only)
  let amp = clamp(vt / 500, 0.15, 1.8) * 0.028;
  if (!ppv) { amp *= 0.92 + 0.16 * hash(n); if (hash(n * 3.7 + 1) > 0.975 && !distress) amp *= 1.9; }
  amp *= 1 + 0.5 * distress;
  // chest / abdomen share; the abdomen leads during spontaneous breaths
  let cShare = ppv ? 0.62 : 0.45 + 0.3 * distress, aShare = ppv ? 0.45 : 0.75 - 0.3 * distress;
  const nx = p.neuraxial, seg = nx?.active ? nx.seg : 31, ic = ppv ? 0 : clamp((21 - seg) / 12, 0, 1);   // T1..T12 block: intercostals lost
  cShare *= 1 - ic; aShare *= 1 + 0.5 * ic;
  const wA = breathWave(u, ti, k, ppv), wC = ppv ? wA : breathWave(u - 0.045, ti, k, false);
  // airway obstruction while still trying to breathe: paradoxical chest
  const pat = clamp(p.airway?.patency ?? 1, 0, 1), para = ppv ? 0 : clamp((0.5 - pat) / 0.4, 0, 1);
  const effort = 1 + 0.6 * para;
  const chestMove = amp * effort * (cShare * (1 - para) - 0.55 * para) * wC;
  const abdMove = Math.min(0.07, amp * effort * aShare) * wA;   // no belly rises more than 7 cm: a sigh, a high block and a closing airway multiply to far more
  // side by side: pneumothorax collapse, endobronchial tube
  const side = { L: 1, R: 1 };
  if (ch.side) side[ch.side] *= 1 - 0.85 * clamp(ch.air || 0, 0, 1) - 0.1 * tens;
  const ms = p.tube?.mainstem; if (ms && p.airway?.device === 'ett') side[ms === 'R' ? 'L' : 'R'] *= 0.12;
  return { L: stat.L + chestMove * Math.max(0, side.L), R: stat.R + chestMove * Math.max(0, side.R), A: abdMove };
}

/** Body frame for the vertex shader: [cranial, anterior, left] axes and [xiphoid, clavicle] levels along the cranial axis. */
export function breathFrame(ls, anterior) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const cr0 = nrm(sub(ls.airway, ls.abdomen)), cran = nrm(sub(cr0, anterior.map(v => v * dot(cr0, anterior))));
  let left = cross(cran, anterior); if (ls.padLeft && ls.padRight && dot(sub(ls.padLeft, ls.padRight), left) < 0) left = left.map(v => -v);
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const xiph = dot(lerp(ls.sternum, ls.abdomen, 0.28), cran), clav = dot(lerp(ls.sternum, ls.airway, 0.3), cran);
  // CPR (cpr-anim.js, renderer cprDisp): the head pivots about the cervical spine, below the front of the neck; the arms are
  // what lies outside the chest wall; compressions land on the lower half of the sternum
  const mid = dot(ls.sternum, left), half = ls.L_mal5 ? Math.abs(dot(ls.L_mal5, left) - mid) + 0.03 : 0.18;
  const neck = ls.neck || ls.airway;
  return { axes: [...cran, ...anterior, ...left], ref: [xiph, clav, mid], cprRef: [dot(neck, cran), 0.4 * dot(neck, anterior), half, 0], compPt: lerp(ls.sternum, ls.abdomen, 0.12), mouth: ls.airway };
}

/** Drape: give each vertex of a cloth lying on the body (the sheet) the strongest breathing weight of the skin within
 * `rad` metres of it, measured along the body surface (cranial and lateral axes, mesh space: x cranial, z lateral).
 * The cloth then rises at least as much as the belly under it and never lets the skin poke through. */
export function drapeWeights(cloth, body, rad = 0.035) {
  const cell = rad, key = (x, z) => Math.floor(x / cell) + ',' + Math.floor(z / cell), grid = new Map();
  const nb = body.pos.length / 3, sb = body.w.length / nb, nc = cloth.pos.length / 3, sc = cloth.w.length / nc, P = body.pos, B = body.w, I = body.idx || [];
  const put = (x, z, w) => { if (w <= 0.01) return; const k = key(x, z); (grid.get(k) || grid.set(k, []).get(k)).push(x, z, w); };
  for (let i = 0; i < nb; i++) put(P[i * 3], P[i * 3 + 2], B[i * sb]);
  // ...and halfway along the edges: the points of a very heavy body lie so far apart that a sheet led by them alone rose in scallops,
  // and the belly came through it at a sigh
  for (let t = 0; t < I.length; t++) { const a = I[t], b = I[t % 3 === 2 ? t - 2 : t + 1]; if (a < b) put((P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2, (B[a * sb] + B[b * sb]) / 2); }
  const w = Float32Array.from(cloth.w);
  for (let j = 0; j < nc; j++) {
    const x = cloth.pos[j * 3], z = cloth.pos[j * 3 + 2], gx = Math.floor(x / cell), gz = Math.floor(z / cell); let best = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const s = grid.get((gx + a) + ',' + (gz + b)); if (!s) continue;
      for (let i = 0; i < s.length; i += 3) { const d = Math.hypot(s[i] - x, s[i + 1] - z); if (d < rad) best = Math.max(best, s[i + 2] * (1 - 0.3 * Math.max(0, 2 * d / rad - 1))); }   // whole within half of it, a little less further out
    }
    w[j * sc] = best;
  }
  return { ...cloth, w };
}
