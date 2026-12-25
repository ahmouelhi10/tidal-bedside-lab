// The resuscitation trolley the patient lies on: deck, lower frame, two telescopic columns, a base on four castors, and split
// side rails (the far ones up, the near ones folded down, as a team working at the bedside leaves them). The far rails leave a
// gap where the patient's right arm goes out on its board. Each part carries its colour in the per-vertex tint, so all of it is
// two draw calls: the fixed part, and the back section, which turns about the patient's hips as one rigid piece.
// Local axes are the bay's: +x toward the head, +y up, +z the patient's left. The origin is the middle of the deck, and the
// deck top sits at y = 0, under the mattress; the floor is at TROLLEY.floor. Mattress and pillow: bedding.js.
import { box, cylinder, merge, part, pipe, roundBox, rounded } from './geometry.js';

export const TROLLEY = Object.freeze({
  len: 2.12, wide: 0.88, deck: 0.05,       // deck: length along the bed (the mattress is 2.10), width, thickness
  hinge: 0.21,                             // where the back section starts, for a patient of average height (scene.js gives each patient's own)
  floor: -0.74, wheel: 0.075,              // the floor below the deck top, and the radius of the castors standing on it
  frameY: -0.115,                          // the lower frame, which stays level when the back section rises
  footRail: [-1.02, -0.06], headRail: [0.54, 1.04],   // where the rails begin and end along the bed: the arm board goes out between them
  up: [0.08, 0.27], down: [-0.36, -0.17],  // lower and upper bar above the deck top, for a rail that is up and one folded down
  railZ: 0.432,
  colors: {
    deck: [0.42, 0.45, 0.50], frame: [0.58, 0.61, 0.66], rail: [0.74, 0.77, 0.81], chrome: [0.80, 0.82, 0.85], cover: [0.68, 0.71, 0.76],
    wheel: [0.13, 0.13, 0.15], hub: [0.52, 0.54, 0.57], brake: [0.72, 0.13, 0.11], steer: [0.14, 0.48, 0.24],
  },
});

/** One side rail from x0 to x1: a bent tube frame with upright bars, on two flat arms that hold it to the deck. */
function rail(out, [x0, x1], z, [lo, hi]) {
  const C = TROLLEY.colors, n = Math.max(2, Math.round((x1 - x0) / 0.17));
  out.push(part(pipe(rounded([[x0, lo, 0], [x1, lo, 0], [x1, hi, 0], [x0, hi, 0]], 0.055, { closed: true }), 0.014, { closed: true }), C.rail, [0, 0, z]));
  for (let i = 1; i < n; i++) out.push(part(cylinder(0.007, hi - lo - 0.02, 8), C.rail, [x0 + (x1 - x0) * i / n, (lo + hi) / 2, z]));
  const a = lo > 0 ? -0.045 : hi - 0.01, b = lo > 0 ? lo + 0.01 : -0.005; for (const x of [x0 + 0.11, x1 - 0.11]) out.push(part(box(0.036, b - a, 0.012), C.chrome, [x, (a + b) / 2, z]));
}
/** The pair of rails at one place along the bed. nearSide: +1 = +z, the side the team works from. */
const rails = (out, at, nearSide) => { rail(out, at, -nearSide * TROLLEY.railZ, TROLLEY.up); rail(out, at, nearSide * TROLLEY.railZ, TROLLEY.down); };

/** Everything that stays put. nearSide: which side of the bed (+1 = +z) has its rails folded down; hinge: where the back section starts. */
export function trolleyMesh(nearSide = 1, hinge = TROLLEY.hinge) {
  const T = TROLLEY, C = T.colors, x0 = -T.len / 2, out = [], put = (m, c, at, rot) => out.push(part(m, c, at, rot));
  put(roundBox(hinge - x0, T.deck, T.wide, 0.012), C.deck, [(x0 + hinge) / 2, -T.deck / 2, 0]);                 // the deck up to the hinge, its top at y = 0
  for (const z of [-0.385, 0.385]) {
    put(roundBox(2.0, 0.05, 0.04, 0.01), C.frame, [0, T.frameY, z]);                                           // the lower frame: two long beams...
    for (const x of [-0.95, -0.45, hinge - 0.06]) put(box(0.05, 0.05, 0.03), C.frame, [x, -T.deck - 0.018, z]);     // ...that carry the deck
  }
  for (const x of [-0.98, -0.62, 0.62, 0.98]) put(box(0.05, 0.04, 0.76), C.frame, [x, T.frameY, 0]);
  put(roundBox(0.045, 0.07, 0.80, 0.02), C.rail, [x0 - 0.02, -0.03, 0]);                                       // foot end: a bumper at deck level, low enough to leave the feet in view
  put(roundBox(0.045, 0.06, 0.80, 0.02), C.rail, [1.0 + 0.02, T.frameY, 0]);                                   // head end: on the lower frame
  const base = T.floor + 2 * T.wheel + 0.035;                                                                // the base clears the castors
  put(roundBox(1.36, 0.07, 0.12, 0.02), C.frame, [0, base, 0]); put(roundBox(0.90, 0.045, 0.42, 0.02), C.cover, [0, base + 0.05, 0]);   // the spine of the base, and the tray on it
  for (const s of [-1, 1]) {
    const x = s * 0.62; put(cylinder(0.054, 0.24, 16), C.frame, [x, base + 0.13, 0]); put(cylinder(0.040, T.frameY - base - 0.1, 14), C.chrome, [x, (T.frameY + base + 0.1) / 2, 0]);   // telescopic columns
    put(roundBox(0.10, 0.07, 0.74, 0.025), C.frame, [s * 0.66, base, 0]);
    for (const z of [-0.33, 0.33]) {
      const w = [s * 0.66 + 0.02, T.floor + T.wheel, z]; put(cylinder(T.wheel, 0.032, 18), C.wheel, w, 'x'); put(cylinder(0.042, 0.037, 12), C.hub, w, 'x');   // the castors lie on their side
      for (const q of [-0.026, 0.026]) put(box(0.045, 0.10, 0.008), C.hub, [w[0] - 0.008, w[1] + 0.045, z + q]);
      put(box(0.10, 0.012, 0.05), s < 0 ? C.brake : C.steer, [s * 0.75, base - 0.02, z]);                          // pedals: brake at the foot, steering at the head
    }
  }
  rails(out, T.footRail, nearSide);
  return merge(out);
}

/** The back section: the deck beyond the hinge with the rails bolted to it. It is drawn with the matrix of backMatrix(), never bent. */
export function deckBack(nearSide = 1, hinge = TROLLEY.hinge) {
  const T = TROLLEY, x1 = T.len / 2, out = [part(roundBox(x1 - hinge, T.deck, T.wide, 0.012), T.colors.deck, [(hinge + x1) / 2, -T.deck / 2, 0])];
  rails(out, T.headRail, nearSide);
  return merge(out);
}

/** The board under the patient's right forearm: +x toward the hand, the pad's middle at the origin, with the arm that holds it to the lower frame. */
export function armBoard() {
  const C = TROLLEY.colors;
  return merge([
    part(roundBox(0.62, 0.035, 0.15, 0.015, 2), [0.20, 0.24, 0.29], [0, 0, 0]), part(roundBox(0.50, 0.012, 0.10, 0.005), C.chrome, [0, -0.022, 0]),
    part(pipe(rounded([[0.10, -0.03, 0], [0.02, -0.05, 0], [-0.17, -0.21, 0]], 0.05), 0.012), C.chrome, [0, 0, 0]),
  ]);
}
