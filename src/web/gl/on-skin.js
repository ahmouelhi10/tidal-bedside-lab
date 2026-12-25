// What is stuck to the patient's skin: defibrillation pads, ECG electrodes with their leads, clear dressings, the pressure cuff,
// the finger clip. Each is shaped once onto this patient's own skin and carries the skin's motion weights, so the renderer moves it
// exactly as it moves the skin under it: breathing, compressions, shivering, an arm that lifts. Nothing hovers over a hollow chest
// or sinks into a heavy one, and each costs one draw call.
// Everything here is in the patient mesh's own space (patient-glb.js): +x toward the head, +y up off the bed, +z the patient's
// left, the bed at y = 0. Sizes are given in real metres and multiplied by `unit`, one metre in that space.
// Besides positions, normals and colours a mesh here carries: w (breathing, compression) and jw (left arm, left leg, right leg) of
// the skin under each vertex, and skin, that skin's own normal: breathing pushes a cable outward whole instead of swelling it.
import { prepare, rayMesh } from './pick.js';
import { cylinder, merge, part, roundBox, sphere } from './geometry.js';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, off = (v, n) => norm(add(v, n, -dot(v, n)));   // off: v flattened into the plane facing n
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const at = (A, i, n = 3) => Array.from(A.subarray(i * n, i * n + n)), UP = [0, 1, 0];

/** The electrode colours of IEC 60601-2-51, the ones used in France and most of Europe: right arm, left arm, left leg. */
export const LEAD_COLORS = Object.freeze({ RA: [0.86, 0.12, 0.12], LA: [0.95, 0.80, 0.12], LL: [0.16, 0.62, 0.28] });
export const PAD = Object.freeze({ long: 0.124, wide: 0.094, thick: 0.0032 }), ELECTRODE_R = 0.021;

// ---------------------------------------------------------------- finding the skin
/** The triangles of the body near a point, ready for rays: a pad needs a few hundred of its 27 000. keep(v): use this vertex. */
export function patch(body, c, rad, keep = null) {
  const { pos, idx } = body, out = [], r2 = rad * rad;
  for (let t = 0; t < idx.length; t += 3) {
    let near = false, ok = true;
    for (let k = 0; k < 3; k++) { const v = idx[t + k], x = pos[v * 3] - c[0], y = pos[v * 3 + 1] - c[1], z = pos[v * 3 + 2] - c[2]; if (x * x + y * y + z * z < r2) near = true; if (keep && !keep(v)) ok = false; }
    if (near && ok) out.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  return prepare({ ...body, idx: new Uint32Array(out) });
}

const blend = (D, n, I, k) => { const r = new Array(n).fill(0); for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) r[i] += k[c] * D[I[c] * n + i]; return r; };
/** Where a ray meets the skin: the point, the smooth normal and the skin's motion weights there (w: breathing and compression,
 *  j: left arm, left leg, right leg), blended from the corners of the triangle. */
export function skinHit(P, o, d) {
  const h = rayMesh({ o, d }, P); if (!h) return null;
  const I = [P.idx[h.tri * 3], P.idx[h.tri * 3 + 1], P.idx[h.tri * 3 + 2]], V = I.map(v => at(P.pos, v)), area = (a, b) => Math.hypot(...cross(sub(a, h.p), sub(b, h.p)));
  const q = [area(V[1], V[2]), area(V[2], V[0]), area(V[0], V[1])], s = q[0] + q[1] + q[2] || 1, k = q.map(v => v / s);
  return { p: h.p, n: norm(blend(P.nrm, 3, I, k)), w: blend(P.w, 2, I, k), j: P.jw ? blend(P.jw, 3, I, k) : [0, 0, 0] };
}

/** The skin seen from straight above, as a grid of 2 cm cells holding the triangles over them: a cable asks where it lies at every
 *  centimetre, and a ray through the whole body each time would stall a phone. */
export class SkinMap {
  constructor(body, cell = 0.02) {
    this.body = body; this.cell = cell; this.cells = new Map(); const { pos, idx } = body;
    for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], lo = (k) => Math.floor(Math.min(pos[a + k], pos[b + k], pos[c + k]) / cell), hi = (k) => Math.floor(Math.max(pos[a + k], pos[b + k], pos[c + k]) / cell);
      for (let x = lo(0); x <= hi(0); x++) for (let z = lo(2); z <= hi(2); z++) { const key = x * 65536 + z, l = this.cells.get(key); if (l) l.push(t); else this.cells.set(key, [t]); }
    }
  }
  /** The highest skin at (x, z), as skinHit gives it; null beside the body. */
  under(x, z) {
    const { pos, nrm, w, jw, idx } = this.body; let best = null;
    for (const t of this.cells.get(Math.floor(x / this.cell) * 65536 + Math.floor(z / this.cell)) || []) {
      const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], ax = pos[a * 3] - x, az = pos[a * 3 + 2] - z, bx = pos[b * 3] - x, bz = pos[b * 3 + 2] - z, cx = pos[c * 3] - x, cz = pos[c * 3 + 2] - z;
      const A = bx * cz - bz * cx, B = cx * az - cz * ax, C = ax * bz - az * bx, s = A + B + C; if (Math.abs(s) < 1e-14 || Math.min(A / s, B / s, C / s) < -1e-6) continue;
      const k = [A / s, B / s, C / s], y = k[0] * pos[a * 3 + 1] + k[1] * pos[b * 3 + 1] + k[2] * pos[c * 3 + 1]; if (!best || y > best.y) best = { y, k, I: [a, b, c] };
    }
    return best && { p: [x, best.y, z], n: norm(blend(nrm, 3, best.I, best.k)), w: blend(w, 2, best.I, best.k), j: jw ? blend(jw, 3, best.I, best.k) : [0, 0, 0] };
  }
}

/** A sheet unrolled on the skin from a point, as tape goes on: it follows the surface at its own length in both directions instead of
 *  being cast down onto a slope, so a pad keeps its size over the side of the chest or under a breast.
 *  frame { p, n, t }: where its middle goes, the skin's normal there, the direction of its x axis; halfX, halfZ: how far it reaches. */
export class Chart {
  constructor(body, { p, n, t }, halfX, halfZ, unit = 1, step = 0.007) {
    const d = this.d = step * unit, reach = 0.035 * unit, P = patch(body, p, Math.hypot(halfX, halfZ) + 0.05 * unit);
    const drop = (q, n0) => skinHit(P, add(q, n0, reach), n0.map(v => -v));
    const walk = (from, dir, k) => {                                            // one step across the skin; off its edge the sheet carries on flat
      const q = add(from.p, dir, d * k), h = drop(q, from.n), far = !h || Math.hypot(...sub(h.p, from.p)) > 2.2 * d, r = far ? { p: q, n: from.n, w: from.w, j: from.j } : h;
      return r;
    };
    const N = norm(n), mid = drop(p, N) || { p, n: N, w: [0, 0], j: [0, 0, 0] }, spine = (k) => { const l = []; let c = mid, X = off(t, c.n); for (let i = 0; i < this.nx; i++) { c = walk(c, X, k); X = off(X, c.n); l.push({ ...c, X }); } return l; };
    this.nx = Math.ceil(halfX / d) + 1; this.nz = Math.ceil(halfZ / d) + 1;
    const rows = [...spine(-1).reverse(), { ...mid, X: off(t, mid.n) }, ...spine(1)];
    this.g = rows.map(c => { const Z0 = cross(c.X, c.n), arm = (k) => { const l = []; let q = c, Z = Z0; for (let i = 0; i < this.nz; i++) { q = walk(q, Z, k); Z = off(Z, q.n); l.push({ ...q, X: cross(q.n, Z) }); } return l; }; return [...arm(-1).reverse(), c, ...arm(1)]; });
  }
  /** The skin at (x, z) of the sheet: point, normal, the directions of the sheet's axes there, motion weights. */
  at(x, z) {
    const fx = clamp(x / this.d + this.nx, 0, 2 * this.nx - 1e-6), fz = clamp(z / this.d + this.nz, 0, 2 * this.nz - 1e-6), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j;
    const c = [this.g[i][j], this.g[i + 1][j], this.g[i][j + 1], this.g[i + 1][j + 1]], k = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b];
    const mix = (f, n) => { const r = new Array(n).fill(0); for (let q = 0; q < 4; q++) for (let m = 0; m < n; m++) r[m] += k[q] * c[q][f][m]; return r; };
    const n = norm(mix('n', 3)), X = off(mix('X', 3), n); return { p: mix('p', 3), n, X, Z: cross(X, n), w: mix('w', 2), j: mix('j', 3) };
  }
}

/** How far the skin at a point has moved from where it was modelled: the chest wall breathing, the body sinking and the sternum
 *  going down with each compression. The same maths as the vertex shader (renderer.js breathDisp and cprDisp) for a point of the
 *  trunk, used where a line leaves something stuck there. o: the options the body itself is drawn with. */
export function skinMove({ p, n, w }, o) {
  const F = o.bFrame, cr = F.axes.slice(0, 3), an = F.axes.slice(3, 6), lf = F.axes.slice(6, 9), c = dot(p, cr), lat = dot(p, lf) - F.ref[2];
  const [L, R, A] = o.breath || [0, 0, 0], [, sink, , belly] = o.cpr || [0, 0, 0, 0], tc = smooth(F.ref[0] - 0.035, F.ref[0] + 0.045, c), ribs = smooth(F.ref[0] - 0.1, F.ref[0] + 0.05, c), side = smooth(-0.04, 0.04, lat);
  const g = 1 + (0.45 - 1) * smooth(F.ref[0], F.ref[1], c), chest = w[0] * ribs * (R + (L - R) * side) * g, belliedOut = w[0] * (1 - ribs) * A;
  const dc = sub(p, F.compPt), press = (o.compress || 0) * Math.max(w[1], w[0] * Math.exp(-dot(dc, dc) / (2 * 0.15 * 0.15)));
  let d = add([0, 0, 0], norm(add(n, cr, 0.3)), chest); d = add(d, norm(add(an, n, 0.35)), belliedOut);
  d = add(d, an, -sink + belly * w[0] * (1 - tc) * smooth(F.ref[0] - 0.3, F.ref[0] - 0.05, c));
  return add(d, o.compDir || an, -press);
}

// ---------------------------------------------------------------- laying things on it
const blank = (N) => ({ pos: new Float32Array(N * 3), nrm: new Float32Array(N * 3), w: new Float32Array(N * 2), jw: new Float32Array(N * 3), skin: new Float32Array(N * 3), tint: new Float32Array(N * 3).fill(1) });
/** Several of these meshes as one. */
export function join(list) {
  const out = blank(list.reduce((a, m) => a + m.pos.length / 3, 0)), idx = []; let base = 0;
  for (const m of list) { for (const [k, n] of [['pos', 3], ['nrm', 3], ['w', 2], ['jw', 3], ['skin', 3], ['tint', 3]]) if (m[k]) out[k].set(m[k], base * n); for (const v of m.idx) idx.push(base + v); base += m.pos.length / 3; }
  return { ...out, idx: new Uint32Array(idx) };
}
/** Something rigid that goes with the skin at one point: a plug on the bed (nothing moves it), a clip on a finger. */
const ride = (mesh, { w = [0, 0], j = [0, 0, 0] } = {}) => { const N = mesh.pos.length / 3, out = { ...blank(N), pos: mesh.pos, nrm: mesh.nrm, idx: mesh.idx }; if (mesh.tint) out.tint = mesh.tint; for (let i = 0; i < N; i++) { out.w.set(w, i * 2); out.jw.set(j, i * 3); out.skin.set(UP, i * 3); } return out; };

/** Lays a thin flat thing on the skin. mesh: modelled lying in its own x-z plane, y = height above the skin, in metres. */
export function layOn(body, mesh, frame, unit = 1) {
  const N = mesh.pos.length / 3; let hx = 0, hz = 0; for (let i = 0; i < N; i++) { hx = Math.max(hx, Math.abs(mesh.pos[i * 3])); hz = Math.max(hz, Math.abs(mesh.pos[i * 3 + 2])); }
  const C = new Chart(body, frame, hx * unit, hz * unit, unit), out = { ...blank(N), idx: mesh.idx }; if (mesh.tint) out.tint = mesh.tint;
  for (let i = 0; i < N; i++) {
    const [x, y, z] = at(mesh.pos, i), m = at(mesh.nrm, i), q = C.at(x * unit, z * unit);
    out.pos.set(add(q.p, q.n, y * unit), i * 3); out.nrm.set(norm(add(add(q.X.map(v => v * m[0]), q.n, m[1]), q.Z, m[2])), i * 3); out.w.set(q.w, i * 2); out.jw.set(q.j, i * 3); out.skin.set(q.n, i * 3);
  }
  return out;
}

/** A cable lying where it falls: over the skin, then on the bed. path: points [x, z] of a quadratic curve (start, control, end);
 *  it bridges hollows the way a cable does. ends: how far the start and the end stand above what they lie on. */
export function layCable(map, [a, b, c], r, color, { n = 40, sides = 6, ends = [0, 0], floor = 0, taut = 60 } = {}) {
  const pts = []; for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t, x = s * s * a[0] + 2 * s * t * b[0] + t * t * c[0], z = s * s * a[1] + 2 * s * t * b[1] + t * t * c[1];
    const h = map.under(x, z), on = h && h.p[1] > floor; pts.push({ x, z, y: (on ? h.p[1] : floor) + r, w: on ? h.w : [0, 0], j: on ? h.j : [0, 0, 0], n: on ? h.n : UP });
  }
  pts[0].y += ends[0]; pts[n].y += ends[1];
  for (let k = 0; k < taut; k++) for (let i = 1; i < n; i++) { const m = (pts[i - 1].y + pts[i + 1].y) / 2; if (m > pts[i].y) pts[i].y = m; }   // it never dips below the line between its neighbours, and never goes into the skin
  for (let k = 0; k < 6; k++) for (const f of ['w', 'j', 'n']) { const old = pts.map(q => q[f]); for (let i = 1; i < n; i++) pts[i][f] = old[i].map((v, q) => (old[i - 1][q] + 2 * v + old[i + 1][q]) / 4); }   // the skin's movement fades along it where it leaves the skin
  const out = blank((n + 1) * (sides + 1)), idx = [];
  for (let i = 0; i <= n; i++) {
    const p = pts[i], u = pts[Math.max(0, i - 1)], v = pts[Math.min(n, i + 1)], T = norm([v.x - u.x, v.y - u.y, v.z - u.z]), S = norm(cross(T, UP)), U = cross(S, T), sk = norm(p.n);
    for (let j = 0; j <= sides; j++) {
      const q = i * (sides + 1) + j, th = (j / sides) * Math.PI * 2, nn = add(S.map(e => e * Math.cos(th)), U, Math.sin(th));
      out.pos.set(add([p.x, p.y, p.z], nn, r), q * 3); out.nrm.set(nn, q * 3); out.w.set(p.w, q * 2); out.jw.set(p.j, q * 3); out.skin.set(sk, q * 3); out.tint.set(color, q * 3);
      if (i < n && j < sides) { const e = q + sides + 1; idx.push(q, e, q + 1, q + 1, e, e + 1); }
    }
  }
  return { ...out, idx: new Uint32Array(idx) };
}

// ---------------------------------------------------------------- the things themselves, flat, in metres (x along, z across, y above the skin)
const flat = (pos, nrm, tint, idx) => ({ pos: new Float32Array(pos), nrm: new Float32Array(nrm), w: new Float32Array(pos.length / 3 * 2), tint: new Float32Array(tint), idx: new Uint32Array(idx) });
const EDGE = 0.0012;                                                             // how high the rim of a foam pad stands: enough not to dip into the skin between two points
/** A rounded slab as a grid fine enough to follow the skin: its top, falling to the skin at the rim. */
function slab(long, wide, thick, color, { nu = 18, nv = 14, corner = 0.45 } = {}) {
  const pos = [], nrm = [], tint = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = 2 * i / nu - 1, v = 2 * j / nv - 1, rim = Math.max(Math.abs(u), Math.abs(v)) > 0.999;
    pos.push(u * Math.sqrt(1 - corner * v * v / 2) * long / 2, rim ? EDGE : thick, v * Math.sqrt(1 - corner * u * u / 2) * wide / 2);   // corners drawn in
    nrm.push(...norm(rim ? [Math.abs(u) > 0.999 ? Math.sign(u) : 0, 0.35, Math.abs(v) > 0.999 ? Math.sign(v) : 0] : UP)); tint.push(...color);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  return flat(pos, nrm, tint, idx);
}
/** A round one. */
function round(r, thick, color, rings = 5, seg = 24) {
  const pos = [0, thick, 0], nrm = [0, 1, 0], tint = [...color], idx = [], edge = Math.min(EDGE, thick * 0.6);
  for (let i = 1; i <= rings; i++) for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2, k = i / rings, rim = i === rings; pos.push(Math.cos(a) * r * k, rim ? edge : thick, Math.sin(a) * r * k); nrm.push(...norm(rim ? [Math.cos(a), 0.5, Math.sin(a)] : UP)); tint.push(...color); }
  for (let j = 0; j < seg; j++) { const q = (j + 1) % seg; idx.push(0, 1 + q, 1 + j); for (let i = 0; i < rings - 1; i++) { const a = 1 + i * seg + j, b = 1 + i * seg + q; idx.push(a, b, a + seg, b, b + seg, a + seg); } }
  return flat(pos, nrm, tint, idx);
}
/** A flat printed shape: a polygon given as [x, z] points around its first one. */
function print(points, y, color) {
  const pos = [], nrm = [], tint = [], idx = [];
  points.forEach(([x, z], i) => { pos.push(x, y, z); nrm.push(...UP); tint.push(...color); if (i > 1) idx.push(0, i, i - 1, 0, i - 1, i); });   // both ways round: which way a mirrored print winds does not matter
  return flat(pos, nrm, tint, idx);
}
const FOAM = [0.93, 0.93, 0.90];
/** A multifunction defibrillation pad: foam, a printed border and flash, and the tab its cable leaves from (toward -x). */
export function padMesh() {
  const y = PAD.thick + 0.0006, L = PAD.long / 2 - 0.013, W = PAD.wide / 2 - 0.013, line = 0.0018, blue = [0.24, 0.40, 0.62], red = [0.80, 0.16, 0.12], list = [slab(PAD.long, PAD.wide, PAD.thick, FOAM)];
  const strip = (x0, x1, z0, z1, n) => { for (let i = 0; i < n; i++) { const f = (k) => [x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n], [a, c] = [f(i), f(i + 1)], w = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? [0, line / 2] : [line / 2, 0]; list.push(print([[a[0] - w[0], a[1] - w[1]], [a[0] + w[0], a[1] + w[1]], [c[0] + w[0], c[1] + w[1]], [c[0] - w[0], c[1] - w[1]]], y, blue)); } };
  strip(-L, L, -W, -W, 14); strip(-L, L, W, W, 14); strip(-L, -L, -W, W, 10); strip(L, L, -W, W, 10);
  list.push(print([[0.004, -0.013], [-0.004, -0.001], [0.001, -0.001]], y, red), print([[-0.004, 0.013], [0.004, 0.001], [-0.001, 0.001]], y, red), print([[-0.004, -0.001], [0.001, -0.001], [0.004, 0.001], [-0.001, 0.001]], y, red));   // the flash
  list.push(merge([part(roundBox(0.020, 0.0055, 0.014, 0.0018), [0.30, 0.32, 0.36], [-PAD.long / 2 + 0.010, PAD.thick + 0.0022, 0])]));
  return merge(list.map(mesh => ({ mesh })));
}
/** A foam monitoring electrode with its snap and the coloured clip of the lead on it. */
export function electrodeMesh(color) {
  return merge([{ mesh: round(ELECTRODE_R, 0.0018, FOAM) }, part(cylinder(0.0085, 0.005, 14, 0.0075), color, [0, 0.0042, 0]), part(sphere(0.0042, 0.0022, 0.0042, 10, 6), [0.80, 0.82, 0.85], [0, 0.0068, 0])]);
}
/** A clear film dressing. */
export const filmMesh = (rx, rz) => { const m = round(1, 0.0010, [1, 1, 1], 6, 24); for (let i = 0; i < m.pos.length; i += 3) { m.pos[i] *= rx; m.pos[i + 2] *= rz; } return m; };
/** The oximeter's finger clip, the finger along +x with its tip near the closed end, nails up: two padded shells and their hinge. */
export function clipMesh() {
  const shell = [0.34, 0.40, 0.50], dark = [0.10, 0.12, 0.16];
  return merge([part(roundBox(0.052, 0.009, 0.021, 0.004, 2), shell, [0, 0.0115, 0]), part(roundBox(0.052, 0.009, 0.021, 0.004, 2), shell, [0, -0.0115, 0]),
    part(roundBox(0.044, 0.0165, 0.017, 0.004), dark, [0.003, 0, 0]), part(roundBox(0.010, 0.027, 0.0185, 0.004, 2), shell, [0.022, 0, 0]), part(roundBox(0.012, 0.004, 0.008, 0.0015), dark, [-0.004, 0.0170, 0])]);
}

// ---------------------------------------------------------------- one patient's
/** Everything stuck to one patient. body: their skin mesh; ls: landmarks; F: the body frame (breathing.js, Scene._jointFrame);
 *  unit: one metre in mesh space; sheetTop: where the sheet starts (x). */
export class SkinKit {
  constructor(body, ls, F, unit, sheetTop) { Object.assign(this, { body, ls, F, unit, sheetTop }); this.R = Math.sign(ls.rightArmIV[2]) || -1; }
  get map() { return (this._map ??= new SkinMap(this.body)); }

  /** Where a pad goes, facing the way the skin does under the whole of it and not at one point. The one under the clavicle lies across
   *  the chest; the one below the armpit lies lengthways along the body, which lowers the impedance and keeps it off the breast. */
  padFrame(k) {
    const c = this.ls[k], { pos, nrm } = this.body, rr = (0.05 * this.unit) ** 2, n = [0, 0, 0];
    for (let v = 0; v < pos.length; v += 3) { const x = pos[v] - c[0], y = pos[v + 1] - c[1], z = pos[v + 2] - c[2]; if (x * x + y * y + z * z < rr) for (let i = 0; i < 3; i++) n[i] += nrm[v + i]; }
    const N = norm(n); return { p: c, n: N, t: k === 'padLeft' ? off([1, 0, 0], N) : norm(cross([1, 0, 0], N)) };   // the hand lays them down the same way (gestures.js _pads)
  }
  /** How far (x, z), seen from above, is from the nearest edge of the two pads (negative: on one). */
  padGap(x, z) {
    const u = this.unit; this._rects ??= ['padRight', 'padLeft'].map(k => { const f = this.padFrame(k), [hx, hz] = k === 'padLeft' ? [PAD.long, PAD.wide] : [PAD.wide, PAD.long]; return [f.p[0], f.p[2], hx / 2 * u, hz / 2 * u * Math.max(0.35, Math.abs(f.n[1]))]; });
    return Math.min(...this._rects.map(([cx, cz, hx, hz]) => { const dx = Math.abs(x - cx) - hx, dz = Math.abs(z - cz) - hz; return Math.max(dx, dz) < 0 ? Math.max(dx, dz) : Math.hypot(Math.max(dx, 0), Math.max(dz, 0)); }));
  }
  /** Where the three electrodes go: in front of the shoulders and on the lower left chest, clear of the pads and above the sheet. */
  leadSites() {
    const { ls, F, unit: u, R } = this, arm = Math.abs(F.arm[2]), clear = (ELECTRODE_R + 0.004) * u; let x = F.arm[0] + 0.012 * u, lat = clamp(Math.abs(ls.R_mcl2[2]) * 1.5, 0.1 * u, arm - 0.02 * u);
    for (let i = 0; i < 12 && this.padGap(x, R * lat) < clear; i++) { if (lat < arm) lat += 0.004 * u; if (i % 2) x += 0.003 * u; }   // a small chest leaves little room beside the pad: toward the point of the shoulder
    const pl = ls.padLeft, lx = Math.max(this.sheetTop + 0.035 * u, pl[0] - 0.12 * u), room = 0.11 * u, dx = lx - pl[0], lz = clamp(Math.min(0.105 * u, Math.abs(pl[2]) - Math.sqrt(Math.max(0, room * room - dx * dx))), 0.02 * u, 0.11 * u);
    const site = (xx, z) => this.map.under(xx, z) || { p: [xx, ls.sternum[1], z], n: UP, w: [0, 0], j: [0, 0, 0] };
    return { RA: site(x, R * lat), LA: site(x, -R * lat), LL: site(lx, -R * lz) };
  }
  /** Where the three leads meet, on the bed above the right shoulder, on the side of the monitor. */
  yoke() { const F = this.F, u = this.unit; return [F.arm[0] + 0.10 * u, 0.006 * u, this.R * (Math.abs(F.arm[2]) + 0.035 * u)]; }
  /** The electrodes, their three leads lying over the chest, and the yoke: one mesh. */
  leads() {
    const u = this.unit, S = this.leadSites(), Y = this.yoke(), r = 0.0014 * u, list = [], snap = 0.006 * u, end = [Y[0], Y[2]], F = this.F, R = this.R;
    for (const k of ['RA', 'LA', 'LL']) {
      const s = S[k], a = [s.p[0], s.p[2]]; let ctrl;
      if (k === 'RA') ctrl = [(a[0] + end[0]) / 2, (a[1] + end[1]) / 2 - R * 0.02 * u];
      else if (k === 'LA') ctrl = [F.arm[0] + 0.03 * u, R * 0.05 * u];
      else {                                                                      // up beside the sternum between the two pads, then across below the neck
        let best = -Infinity; for (let i = 0; i <= 14; i++) {
          const c = [F.arm[0] + (0.045 + 0.003 * i) * u, -R * (0.03 + 0.012 * i) * u]; let gap = Infinity;
          for (let q = 1; q < 24; q++) { const t = q / 24, m = 1 - t; gap = Math.min(gap, this.padGap(m * m * a[0] + 2 * m * t * c[0] + t * t * end[0], m * m * a[1] + 2 * m * t * c[1] + t * t * end[1])); }
          if (gap > best + 1e-4) { best = gap; ctrl = c; } if (gap > 0.012 * u) break;
        }
      }
      list.push(layOn(this.body, electrodeMesh(LEAD_COLORS[k]), { p: s.p, n: s.n, t: [1, 0, 0] }, u), layCable(this.map, [a, ctrl, end], r, LEAD_COLORS[k], { ends: [snap, 0.004 * u], n: k === 'RA' ? 16 : 40 }));
    }
    list.push(ride(merge([part(roundBox(0.036 * u, 0.012 * u, 0.022 * u, 0.004 * u), [0.62, 0.65, 0.70], Y)])));
    return join(list);
  }
  pads() { return join(['padRight', 'padLeft'].map(k => layOn(this.body, padMesh(), this.padFrame(k), this.unit))); }
  /** Where the pads' two cables meet: on the bed beside the right flank, on the side of the defibrillator. */
  padPlug() { const u = this.unit; return [Math.max(this.ls.padRight[0] - 0.17 * u, this.sheetTop + 0.05 * u), 0.009 * u, this.R * (Math.abs(this.F.arm[2]) + 0.005 * u)]; }
  /** The two cables lying over the skin, and their plug. */
  padCables() {
    const u = this.unit, Q = this.padPlug(), red = [0.74, 0.10, 0.08], r = 0.0021 * u, end = [Q[0], Q[2]], tab = (k) => { const q = new Chart(this.body, this.padFrame(k), 0.07 * u, 0.01 * u, u).at(-(PAD.long / 2 - 0.004) * u, 0); return [q.p[0], q.p[2]]; };
    const a = tab('padRight'), b = tab('padLeft'), low = Math.max(this.sheetTop + 0.012 * u, b[0] - 0.09 * u);   // the left one crosses below where the chest is compressed
    return join([layCable(this.map, [a, [Q[0] + 0.02 * u, a[1]], end], r, red, { ends: [0.004 * u, 0.004 * u], n: 24 }), layCable(this.map, [b, [low - 0.03 * u, this.R * 0.02 * u], end], r, red, { ends: [0.004 * u, 0.004 * u] }),
      ride(merge([part(roundBox(0.05 * u, 0.018 * u, 0.026 * u, 0.005 * u), [0.25, 0.27, 0.31], Q)]))]);
  }
  /** The blood-pressure cuff round the left upper arm, its lower edge 2.5 cm above this patient's elbow, as it is put on (a fixed way
   *  below the shoulder it sat in the armpit of a heavy one). port: where its hose comes off. */
  cuff({ to = this.F.arm[3] / this.unit - 0.025, from = to - 0.13, n = 12, m = 28 } = {}) {
    const { body, F, unit: u } = this, S = F.arm.slice(0, 3), D = F.armD.slice(0, 3), left = -this.R, arm = (v) => body.region?.[v] === 5 && body.pos[v * 3 + 2] * left > 0;
    const e1 = norm(cross(D, UP)), e2 = cross(e1, D), P = patch(body, add(S, D, (from + to) / 2 * u), 0.2 * u, arm), pts = [];
    for (let v = 0; v < body.pos.length / 3; v++) if (arm(v)) { const d = sub(at(body.pos, v), S); pts.push([dot(d, D), dot(d, e1), dot(d, e2)]); }
    // the grid's lines, doubled where the print changes colour, so that it has a clean edge
    const lines = (count, lo, hi, cuts) => [...Array.from({ length: count + 1 }, (_, i) => [lo + (hi - lo) * i / count, 0]), ...cuts.flatMap(c => [[c, -1], [c, 1]])].sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([v, s]) => ({ v, at: v + s * 1e-4 }));
    const T = lines(n, -1, 1, [-0.42, 0.42]), A = lines(m, 0, Math.PI * 2, [1.02, 1.26, 1.52, 2.42]), out = blank(T.length * A.length), idx = []; let port = null;
    T.forEach(({ v: t, at: tc }, i) => {
      const s = (from + (to - from) * (t + 1) / 2) * u, near = pts.filter(q => Math.abs(q[0] - s) < 0.012 * u), mid = (k) => (Math.min(...near.map(q => q[k])) + Math.max(...near.map(q => q[k]))) / 2;
      const c = near.length ? add(add(add(S, D, s), e1, mid(1)), e2, mid(2)) : add(S, D, s);   // the middle of the arm there: of its outline, not of its vertices
      const fat = 0.0015 + 0.0085 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), 5)));
      A.forEach(({ v: a, at: ac }, j) => {
        const q = i * A.length + j, dir = add(e1.map(v => v * Math.cos(a)), e2, Math.sin(a)), h = skinHit(P, c, dir) || { p: add(c, dir, 0.045 * u), w: [0, 0], n: dir }, pos = add(h.p, dir, fat * u);
        out.pos.set(pos, q * 3); out.nrm.set(norm(add(dir, D, 0.9 * Math.sign(t) * Math.pow(Math.abs(t), 8))), q * 3); out.w.set(h.w, q * 2); out.jw.set([1, 0, 0], q * 3); out.skin.set(h.n, q * 3);
        const label = ac > 1.52 && ac < 2.42 && Math.abs(tc) < 0.42, strap = ac > 1.02 && ac < 1.26; out.tint.set(label ? [0.70, 0.74, 0.80] : strap ? [0.07, 0.09, 0.15] : [0.13, 0.18, 0.30], q * 3);
        if (!port && t >= 0.55 && a > 1.13) port = pos;
        if (i < T.length - 1 && j < A.length - 1) { const b = q + A.length; idx.push(q, b, q + 1, q + 1, b, b + 1); }
      });
    });
    return { ...out, idx: new Uint32Array(idx), port };
  }
  /** The oximeter clip on the longest finger of the left hand. port: where its cable leaves. */
  clip() {
    const { body: { pos, region }, unit: u } = this, left = -this.R, tip = [Infinity, 0, 0], mean = (lo, hi) => { let c = [0, 0, 0], n = 0; for (let v = 0; v < region.length; v++) { const x = pos[v * 3] - tip[0]; if (region[v] === 5 && x >= lo * u && x < hi * u && Math.abs(pos[v * 3 + 2] - tip[2]) < 0.012 * u) { c = add(c, at(pos, v)); n++; } } return n ? c.map(v => v / n) : null; };
    if (!region) return null;
    for (let v = 0; v < region.length; v++) if (region[v] === 5 && pos[v * 3 + 2] * left > 0 && pos[v * 3] < tip[0]) tip.splice(0, 3, ...at(pos, v));
    const a = mean(0, 0.008), b = mean(0.014, 0.030); if (!a || !b) return null;
    const D = norm(sub(a, b)), Y = off(UP, D), Z = cross(D, Y), c = add(a, D, -0.016 * u), local = clipMesh(), N = local.pos.length / 3, turn = (v) => add(add(D.map(e => e * v[0]), Y, v[1]), Z, v[2]), out = { ...local, pos: new Float32Array(N * 3), nrm: new Float32Array(N * 3) };
    for (let i = 0; i < N; i++) { out.pos.set(add(c, turn(at(local.pos, i)), u), i * 3); out.nrm.set(turn(at(local.nrm, i)), i * 3); }
    return { ...ride(out, { j: [1, 0, 0] }), port: add(c, turn([-0.010, 0.0175, 0]), u) };
  }
  /** A clear film over a puncture. */
  film(f, t, rx, rz) { return layOn(this.body, filmMesh(rx, rz), { p: f.p, n: f.n, t }, this.unit); }
}
