// Cables, giving sets, drains and breathing limbs. Each one is a round tube laid along a quadratic curve (start a, control point
// b, end c) and costs one draw call: the mesh is a straight unit tube and the vertex shader lays it along the curve
// (renderer.js hoseP repeats the maths of hosePoint). They used to be strings of a dozen cylinders, with a cap showing at every
// joint of a see-through line and a dozen draw calls each, which an iPhone pays for dearly.
// A quadratic curve lies in one plane, so the plane's own normal serves as the tube's frame all the way along: no twist.
const RING = 0.07;   // how far the rings of corrugated tubing stand out, as a share of its radius
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** The unit tube: radius 1 around the y axis, from y = 0 to y = 1 in `slices` slices, closed at both ends. */
export function tube(slices = 24, sides = 10) {
  const pos = [], nrm = [], idx = [], row = sides + 1;
  for (let i = 0; i <= slices; i++) for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2; pos.push(Math.cos(a), i / slices, Math.sin(a)); nrm.push(Math.cos(a), 0, Math.sin(a)); }
  for (let i = 0; i < slices; i++) for (let j = 0; j < sides; j++) { const a = i * row + j, b = a + row; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  for (const y of [0, 1]) {
    const c = pos.length / 3; pos.push(0, y, 0); nrm.push(0, y ? 1 : -1, 0);
    for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2; pos.push(Math.cos(a), y, Math.sin(a)); nrm.push(0, y ? 1 : -1, 0); }
    for (let j = 0; j < sides; j++) idx.push(c, c + 1 + j + (y ? 1 : 0), c + 2 + j - (y ? 1 : 0));
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), w: new Float32Array(pos.length / 3 * 2), idx: new Uint32Array(idx) };
}

/** Where a point p of the unit tube (and its normal n) lies on the hose { a, b, c, r, rings }. */
export function hosePoint({ a, b, c, r, rings = 0 }, p, n) {
  const t = p[1], s = 1 - t, d = sub(c, a), dd = dot(d, d);
  let N = cross(sub(b, a), d); if (dot(N, N) < 1e-8 * dd * dd) N = cross(d, Math.abs(d[1]) > 0.95 * Math.sqrt(dd) ? [1, 0, 0] : [0, 1, 0]);   // a straight run has no plane of its own
  N = norm(N);
  const T0 = [0, 1, 2].map(i => s * (b[i] - a[i]) + t * (c[i] - b[i])), len = Math.hypot(...T0), T = len > 1e-6 ? norm(T0) : norm(d), S = cross(N, T);
  const w = 2 * Math.PI * rings, rad = r * (1 + (rings ? RING * Math.sin(w * t) : 0)), slope = rings ? r * RING * w * Math.cos(w * t) / Math.max(2 * len, 1e-4) : 0;
  const ny = n[1] - slope * (1 - Math.abs(n[1]));
  return {
    p: [0, 1, 2].map(i => s * s * a[i] + 2 * s * t * b[i] + t * t * c[i] + (N[i] * p[0] + S[i] * p[2]) * rad),
    n: norm([0, 1, 2].map(i => N[i] * n[0] + T[i] * ny + S[i] * n[2])),
  };
}

/** A hose that never moves, as an ordinary mesh: to be merged into a piece of equipment (furniture.js) at no draw call at all. */
export function bakeHose(h, slices = 16, sides = 8) {
  const m = tube(slices, sides);
  for (let i = 0; i < m.pos.length; i += 3) { const q = hosePoint(h, m.pos.subarray(i, i + 3), m.nrm.subarray(i, i + 3)); m.pos.set(q.p, i); m.nrm.set(q.n, i); }
  return m;
}
