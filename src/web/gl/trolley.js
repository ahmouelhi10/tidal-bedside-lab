// The resuscitation trolley the patient lies on, built once as a single mesh: deck, H base with four castors, a foot panel
// and the two side rails (the far one up, the near one folded down, as a team working at the bedside leaves them). Each part
// carries its colour in the per-vertex tint, so the whole trolley is one draw call - fewer than the flat plank, four legs
// and floating rail it replaces, which matters on a phone.
// Local axes are the bay's: +x toward the head, +y up, +z the patient's left. The origin is the middle of the deck, and the
// deck top sits at y = 0 so the caller places it under the mattress. The mattress and the pillow are drawn apart from this,
// because they bend with the back section of the bed.
import { box, cylinder, merge } from './geometry.js';

export const TROLLEY = Object.freeze({
  len: 2.26, wide: 0.88, deck: 0.06,       // deck: length along the bed, width, thickness
  hinge: 0.21,                             // where the back section starts (bed.js hinges the trunk at the hips)
  railTop: 0.26, railLow: 0.16,            // far-side rail bars, above the deck top
  railX: [-0.62, 0.62], railLen: 1.0,      // the two rails: middle of each along the bed, and their length
  wheel: 0.06, baseY: -0.60,               // castor radius, and the height of the base below the deck top
  colors: {
    deck: [0.42, 0.45, 0.50], frame: [0.58, 0.61, 0.66], rail: [0.72, 0.75, 0.79], wheel: [0.13, 0.13, 0.15], hub: [0.45, 0.47, 0.5],
  },
});

const part = (mesh, color, [x, y, z], rot = null) => {   // rot: 'x' or 'z' quarter turn (a cylinder stands along y)
  const tp = rot === 'x' ? (p) => [p[0] + x, -p[2] + y, p[1] + z] : rot === 'z' ? (p) => [-p[1] + x, p[0] + y, p[2] + z] : (p) => [p[0] + x, p[1] + y, p[2] + z];
  const tn = rot === 'x' ? (n) => [n[0], -n[2], n[1]] : rot === 'z' ? (n) => [-n[1], n[0], n[2]] : null;
  const m = { ...mesh, tint: new Float32Array(mesh.pos.length) };
  for (let i = 0; i < m.tint.length; i += 3) { m.tint[i] = color[0]; m.tint[i + 1] = color[1]; m.tint[i + 2] = color[2]; }
  return { mesh: m, tp, tn };
};

/** One side rail: two horizontal bars and four uprights, as a frame in the plane z = zSide, its bars at y = yLow and yTop. */
function rail(out, { x, len, z, yLow, yTop, color, bar = 0.028 }) {
  for (const y of [yLow, yTop]) out.push(part(cylinder(bar / 2, len, 10), color, [x, y, z], 'z'));
  const n = 4;
  for (let i = 0; i < n; i++) out.push(part(cylinder(bar * 0.4, yTop - yLow, 8), color, [x - len / 2 + (len * (i + 0.5)) / n, (yLow + yTop) / 2, z]));
  for (const s of [-1, 1]) out.push(part(box(bar, Math.abs(yLow) + 0.04, bar * 1.6), color, [x + (s * len) / 2, Math.min(yLow, 0) / 2 - 0.02, z]));   // the posts that hold it to the deck
}

/** The whole trolley. nearSide: which side of the bed (+1 = +z) has its rail folded down, the side the team works from. */
export function trolleyMesh(nearSide = 1) {
  const T = TROLLEY, C = T.colors, half = T.wide / 2, out = [];
  const fixed = T.hinge + T.len / 2;                                                                          // the deck up to the hinge; beyond it deckBack() is drawn, which rises with the back section
  out.push(part(box(fixed, T.deck, T.wide), C.deck, [(T.hinge - T.len / 2) / 2, -T.deck / 2, 0]));                 // deck, its top at y = 0
  out.push(part(box(fixed - 0.1, 0.05, T.wide - 0.12), C.frame, [(T.hinge - T.len / 2) / 2, -T.deck - 0.03, 0]));  // the frame under it
  out.push(part(box(0.05, 0.16, T.wide - 0.16), C.rail, [-T.len / 2 + 0.03, -0.02, 0]));                       // foot end: a bumper at deck level, low enough to leave the feet in view
  for (const s of [-1, 1]) out.push(part(cylinder(0.035, 0.46, 12), C.frame, [s * 0.62, -0.30, 0]));           // two columns down to the base
  out.push(part(box(0.09, 0.07, 0.50), C.frame, [0, T.baseY + 0.12, 0]));                                      // base spine
  for (const s of [-1, 1]) {
    out.push(part(box(0.07, 0.06, T.wide - 0.2), C.frame, [s * 0.62, T.baseY + 0.12, 0]));                     // base cross-pieces
    for (const z of [-1, 1]) {
      const at = [s * 0.62, T.baseY + 0.06, z * (half - 0.1)];
      out.push(part(box(0.05, 0.09, 0.05), C.hub, at));                                                        // castor fork
      out.push(part(cylinder(T.wheel, 0.035, 14), C.wheel, [at[0], T.baseY, at[2]], 'x'));                     // wheel, lying on its side
    }
  }
  for (const x of T.railX) if (x < T.hinge) rails(out, x, nearSide, half);   // the foot-end rails; the head-end pair belongs to the back section and rises with it
  return merge(out);
}

/** The pair of rails at one place along the bed: the far one up, the near one folded down, as a team at the bedside leaves them. */
function rails(out, x, nearSide, half) {
  const T = TROLLEY, C = T.colors;
  rail(out, { x, len: T.railLen, z: -nearSide * (half - 0.015), yLow: T.railLow, yTop: T.railTop, color: C.rail });
  rail(out, { x, len: T.railLen, z: nearSide * (half - 0.015), yLow: -0.30, yTop: -0.20, color: C.rail });
}

/** The back section of the deck and the rails bolted to it, under the part of the mattress that rises with the head of the
 *  bed: drawn on its own so they turn with it (r.bend) instead of standing flat while the patient sits up. Its own origin
 *  is the same as the trolley's. */
export function deckBack(nearSide = 1) {
  const T = TROLLEY, len = T.len / 2 - T.hinge, out = [part(box(len, T.deck, T.wide), T.colors.deck, [T.hinge + len / 2, -T.deck / 2, 0])];
  for (const x of T.railX) if (x >= T.hinge) rails(out, x, nearSide, T.wide / 2);
  return merge(out);
}
