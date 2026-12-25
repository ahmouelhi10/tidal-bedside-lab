// The cloths over the patient, laid on this patient's own body (display only): a hospital gown, and the sheet over it. Both are
// made once per patient from the morphed body mesh, in the body's local space (+x head, +y up from the mattress, +z the patient's
// left), so they fit every body, breathe, bend with the bed and follow the limbs:
//  - a height map of the body seen from above (each triangle rasterised onto a grid). The arms are kept apart: they lie on top;
//  - cloth tension: the cloth spans hollows (between the thighs, beside the waist, under the breasts) instead of clinging into
//    them, sagging a little like real fabric (an iterated "cannot be lower than its neighbours' mean minus the sag" relaxation);
//  - soft folds and turned hems;
//  - the sheet lies over the gown, goes over the mattress edge with a rounded fall and hangs down in vertical folds.
// All lengths are given in metres and divided by the body scale. Shapes are design values tuned by eye.

const M = 1;                                    // metres (readability)
export const DRAPE = Object.freeze({
  cell: 0.012 * M,          // grid step
  topAboveNavel: 0.06,      // upper edge: a hand's breadth above the abdomen landmark (the chest stays free for monitoring)
  belowGroin: 0.36,         // lower edge: a hand's breadth above the knee (the outer lower thigh stays free for an IM injection)
  halfWidth: 0.40,          // the mattress (scene.js: 0.8 m wide)
  hang: 0.11,               // how far the sides fall: tucked down the mattress side, inside the bed rails
  clear: 0.014,             // gap above the skin (breathing and a big belly never push through)
  onGown: 0.006,            // gap above the gown, where the sheet lies on it
  turned: 0.085,            // the upper edge is turned down over itself: a second layer this wide
  sag: 0.00035,             // sag per relaxation step (how much it droops between supports)
  steps: 90,
});
export const GOWN = Object.freeze({
  cell: 0.010 * M,
  clear: 0.009,             // gap above the skin
  wide: 0.022,              // it stands this far off a steep side (a flank, the shoulder)
  loose: 0.040,             // how far it reaches past the trunk and the arms: its hem lies on the mattress
  sleeve: 0.115,            // sleeve, along the arm from the shoulder joint
  neck: 0.074,              // half-width of the round neck; its front lies just under the notch of the breastbone
  under: 0.016,             // how far it runs on under the sheet (tuckIn keeps that part below the sheet)
  sag: 0.0008, steps: 70,
  fold: 0.0045,             // height of the soft folds
  rim: 0.007,               // width of the piping along its edges
});

const clamp01 = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k / 4; };

/** A grid over the bed: i runs from x0 (head end) to x1, k from -E to E. */
export function gridOf(x0, x1, E, c) {
  const nx = Math.max(8, Math.ceil((x0 - x1) / c) + 1), nz = Math.max(8, Math.ceil((2 * E) / c) + 1);
  return { x0, x1, E, nx, nz, n: nx * nz, X: (i) => x0 - (x0 - x1) * i / (nx - 1), Z: (k) => -E + 2 * E * k / (nz - 1) };
}

/** The body seen from above. kind, per vertex: 1 carries the cloth (h: how high it reaches), 2 lies on it (lo, hi: its underside
 *  and top; Infinity and 0 where there is none), 0 is left out. */
export function survey({ pos, idx }, kind, { x0, x1, E, nx, nz, n, X, Z }) {
  const h = new Float32Array(n), lo = new Float32Array(n).fill(Infinity), hi = new Float32Array(n);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], d = idx[t + 2], top = kind[a] === 2 || kind[b] === 2 || kind[d] === 2; if (!top && !(kind[a] && kind[b] && kind[d])) continue;
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2], dx = pos[d * 3], dy = pos[d * 3 + 1], dz = pos[d * 3 + 2];
    const mnx = Math.min(ax, bx, dx), mxx = Math.max(ax, bx, dx), mnz = Math.min(az, bz, dz), mxz = Math.max(az, bz, dz);
    if (mxx < x1 || mnx > x0 || mxz < -E || mnz > E) continue;
    const i0 = Math.max(0, Math.floor((x0 - mxx) / (x0 - x1) * (nx - 1))), i1 = Math.min(nx - 1, Math.ceil((x0 - mnx) / (x0 - x1) * (nx - 1)));
    const k0 = Math.max(0, Math.floor((mnz + E) / (2 * E) * (nz - 1))), k1 = Math.min(nz - 1, Math.ceil((mxz + E) / (2 * E) * (nz - 1)));
    const det = (bz - dz) * (ax - dx) + (dx - bx) * (az - dz); if (Math.abs(det) < 1e-12) continue;
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const px = X(i), pz = Z(k), l1 = ((bz - dz) * (px - dx) + (dx - bx) * (pz - dz)) / det, l2 = ((dz - az) * (px - dx) + (ax - dx) * (pz - dz)) / det, l3 = 1 - l1 - l2;
      if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
      const y = l1 * ay + l2 * by + l3 * dy, j = i * nz + k;
      if (!top) { if (y > h[j]) h[j] = y; } else { if (y < lo[j]) lo[j] = y; if (y > hi[j]) hi[j] = y; }
    }
  }
  return { h, lo, hi };
}
/** Spread a height map to its neighbours (within r cells, falling off by half the distance): sampled from above, a steep flank
 *  would otherwise rise between two samples and cut through the cloth (and breathing moves a flank sideways). */
function spread(h, { nx, nz, n }, r, c) {
  const out = new Float32Array(n), R = Math.floor(r);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    let m = h[i * nz + k];
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
      const ii = i + a, kk = k + b; if (ii < 0 || kk < 0 || ii >= nx || kk >= nz || a * a + b * b > r * r) continue;
      const v = h[ii * nz + kk] - 0.5 * c * Math.hypot(a, b); if (v > m) m = v;
    }
    out[i * nz + k] = m;
  }
  return out;
}
/** The highest the body reaches at a point or at the eight points around it. No skin can show between a cloth that keeps above this
 *  and the points it was sampled at, however steep the flank: with the four nearest alone, a flank that runs askew comes through. */
const around = (h, G) => spread(h, G, 1.5, 0);
/** The arms stay on top of a cloth H: wherever an arm (its top: hi) lies higher than the body right there (near: the height map, spread
 *  by one step so a flank beside the arm does not show through), the cloth runs just under the skin of the arm. */
function underArm(H, j, hi, near, gap) { if (hi[j] > near[j]) H[j] = Math.min(H[j], Math.max(near[j] + gap, hi[j] - gap)); }
/** The cells of a mask and those within so many steps of them. */
function grow(mask, { nx, nz }, steps) {
  const a = Uint8Array.from(mask);
  for (let p = 0; p < steps; p++) { const q = Uint8Array.from(a); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const j = i * nz + k; if (!q[j] && ((i > 0 && q[j - nz]) || (i < nx - 1 && q[j + nz]) || (k > 0 && q[j - 1]) || (k < nz - 1 && q[j + 1]))) a[j] = 1; } }
  return a;
}
/** Cloth held up by base: it spans hollows and sags a little. */
function tension(base, { nx, nz }, steps, sag) {
  const H = Float32Array.from(base);
  for (let it = 0; it < steps; it++) for (let i = 0; i < nx; i++) for (let k = 1; k < nz - 1; k++) {
    const j = i * nz + k, up = H[(i > 0 ? i - 1 : i + 1) * nz + k], dn = H[(i < nx - 1 ? i + 1 : i - 1) * nz + k];
    H[j] = Math.max(base[j], (up + dn + H[j - 1] + H[j + 1]) / 4 - sag);
  }
  return H;
}
/** Normals of a mesh of grid cells, each turned to the side out(v) says is the outside. */
export function clothNormals(P, I, out) {
  const N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, d = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const v of [a, b, d]) { N[v] += x; N[v + 1] += y; N[v + 2] += z; }
  }
  for (let v = 0; v < N.length; v += 3) { const l = Math.hypot(N[v], N[v + 1], N[v + 2]) || 1, o = out(v / 3), g = (N[v] * o[0] + N[v + 1] * o[1] + N[v + 2] * o[2] < 0 ? -1 : 1) / l; N[v] *= g; N[v + 1] *= g; N[v + 2] *= g; }
  return N;
}

/** The part of a mesh where the value d of its vertices lies between lo and hi, cut straight through the triangles, so an edge
 *  is a clean line and not the steps of the grid. sizes: the vertex attributes to carry over, { name: numbers per vertex }. */
export function cut(m, d, lo, hi, sizes) {
  const names = Object.keys(sizes), A = Object.fromEntries(names.map(k => [k, []])), D = [], I = [], from = new Map(), split = new Map();
  const old = (v) => { let i = from.get(v); if (i == null) { i = D.length; from.set(v, i); D.push(d[v]); for (const k of names) for (let c = 0; c < sizes[k]; c++) A[k].push(m[k][v * sizes[k] + c]); } return i; };
  const mid = (a, b, at) => { const key = (a < b ? a + '_' + b : b + '_' + a) + '_' + at; let i = split.get(key); if (i == null) { const t = (at - D[a]) / (D[b] - D[a]); i = D.length; split.set(key, i); D.push(at); for (const k of names) for (let c = 0, s = sizes[k]; c < s; c++) A[k].push(A[k][a * s + c] * (1 - t) + A[k][b * s + c] * t); } return i; };
  const clip = (p, at, sign) => { const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ia = sign * (D[a] - at) >= 0, ib = sign * (D[b] - at) >= 0; if (ia) out.push(a); if (ia !== ib && D[a] !== at && D[b] !== at) out.push(mid(a, b, at)); } return out; };
  for (let t = 0; t < m.idx.length; t += 3) {
    const v = [m.idx[t], m.idx[t + 1], m.idx[t + 2]]; if (v.every(i => d[i] < lo) || v.every(i => d[i] > hi)) continue;
    let p = clip(v.map(old), lo, 1); if (hi < Infinity && p.length > 2) p = clip(p, hi, -1);
    for (let i = 2; i < p.length; i++) I.push(p[0], p[i - 1], p[i]);
  }
  const used = new Map(), keep = []; for (let i = 0; i < I.length; i++) { let n = used.get(I[i]); if (n == null) { n = keep.length; used.set(I[i], n); keep.push(I[i]); } I[i] = n; }
  return { ...Object.fromEntries(names.map(k => [k, Float32Array.from({ length: keep.length * sizes[k] }, (_, i) => A[k][keep[(i / sizes[k]) | 0] * sizes[k] + i % sizes[k]])])), idx: Uint32Array.from(I) };
}

/** Where an arm begins (the ring where it meets the trunk), which way it runs, and its half-width seen from above. side: 1 left, -1 right. */
export function armOf({ pos, idx, region }, side, L) {
  const S = [0, 0, 0], A = [0, 0, 0]; let n = 0, m = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]], k = v.filter(i => region[i] === 5); if (!k.length || k.length === 3) continue;
    for (const i of k) if (pos[i * 3 + 2] * side > 0) { n++; for (let c = 0; c < 3; c++) S[c] += pos[i * 3 + c]; }
  }
  for (let c = 0; c < 3; c++) S[c] /= n || 1;
  const arm = []; for (let i = 0; i < region.length; i++) if (region[i] === 5 && pos[i * 3 + 2] * side > 0) arm.push(i * 3);
  for (const i of arm) { const r = Math.hypot(pos[i] - S[0], pos[i + 1] - S[1], pos[i + 2] - S[2]); if (r > L(0.14) && r < L(0.24)) { m++; for (let c = 0; c < 3; c++) A[c] += pos[i + c]; } }
  let d = A.map((v, c) => v / (m || 1) - S[c]); const l = Math.hypot(...d) || 1; d = d.map(v => v / l);
  const f = Math.hypot(d[0], d[2]) || 1, a = { S, d, fx: d[0] / f, fz: d[2] / f, R: 0 };
  for (const i of arm) { const u = (pos[i] - S[0]) * a.fx + (pos[i + 2] - S[2]) * a.fz; if (u > 0 && u < L(GOWN.sleeve)) a.R = Math.max(a.R, Math.abs((pos[i] - S[0]) * a.fz - (pos[i + 2] - S[2]) * a.fx)); }
  return a;
}

/** Its round neck: how far outside the opening a point of it lies, seen from above. */
function neckline(ls, L) {
  const notch = ls.neck[0] + (ls.sternum[0] - ls.neck[0]) * 0.40, nw = L(GOWN.neck), nl = L(0.062);
  return (x, z) => (Math.hypot(Math.min(0, x - notch - nl) / nl, z / nw) - 1) * Math.min(nl, nw);
}

/** The gown: round neck, short sleeves, down to under the sheet. body: the morphed body mesh { pos, idx, region, w, jw }; ls: its
 *  landmarks (local); scale: body scale (world m per local unit); pulled: the positions of the skin while the left arm is lifted, at a few
 *  points of the way. Returns the mesh { pos, nrm, uv (metres), idx, w, jw, tint, off: where each point goes while that arm is lifted }
 *  with at(x, z), the height of the cloth there (0 outside it). */
export function buildGown(body, ls, scale = 1, pulled = [body.pos]) {
  const s = scale || 1, L = (m) => m / s, D = GOWN, { pos, region: reg } = body, nV = reg.length, c = L(D.cell), arms = [armOf(body, 1, L), armOf(body, -1, L)];
  // 1. what carries it: the trunk, the neck and the upper arms (as far as the sleeves go); the rest of the arms lies on top
  const kind = new Uint8Array(nV), trunk = new Uint8Array(nV); let x0 = -Infinity, E = 0;
  for (let v = 0; v < nV; v++) {
    const r = reg[v], p = v * 3; if (r === 1) continue;
    if (r === 5) { const a = arms[pos[p + 2] > 0 ? 0 : 1]; kind[v] = (pos[p] - a.S[0]) * a.d[0] + (pos[p + 1] - a.S[1]) * a.d[1] + (pos[p + 2] - a.S[2]) * a.d[2] < L(D.sleeve + 0.04) ? 1 : 2; }
    else { kind[v] = 1; trunk[v] = r === 2 ? 0 : 1; }
    if (kind[v] === 1 && r !== 2) { x0 = Math.max(x0, pos[p]); if (r !== 8) E = Math.max(E, Math.abs(pos[p + 2])); }
  }
  const G = gridOf(x0 + L(0.045), ls.abdomen[0] + L(DRAPE.topAboveNavel - D.under), E + L(0.055), c), { nx, nz, n, X, Z } = G;
  const own = survey(body, trunk, G).h;
  // 2. its outline, as the distance inside it: a little past the trunk and round the upper arms, less the neck
  const d = new Float32Array(n), R = Math.ceil(L(D.loose + 0.012) / c), neck = neckline(ls, L);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const j = i * nz + k, x = X(i), z = Z(k); let far = own[j] > 0 ? 0 : L(D.loose) * 2;
    if (far) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const ii = i + a, kk = k + b; if (ii >= 0 && kk >= 0 && ii < nx && kk < nz && own[ii * nz + kk] > 0) far = Math.min(far, c * Math.hypot(a, b)); }
    let v = L(D.loose) - far;
    for (const a of arms) { const dx = x - a.S[0], dz = z - a.S[2], u = dx * a.fx + dz * a.fz, q = Math.abs(dx * a.fz - dz * a.fx); v = smax(v, Math.min(L(D.sleeve) - u, a.R + L(D.loose) - (u < 0 ? Math.hypot(u, q) : q)), L(0.03)); }
    d[j] = v;
  }
  for (let it = 0; it < 2; it++) { const q = Float32Array.from(d); for (let i = 1; i < nx - 1; i++) for (let k = 1; k < nz - 1; k++) { let m = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) m += q[(i + a) * nz + k + b]; d[i * nz + k] = m / 9; } }
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) d[i * nz + k] = Math.min(d[i * nz + k], neck(X(i), Z(k)));
  // 3. the cloth: on the body, spanning its hollows; along its edges it settles. And once more as it lies while the left arm is lifted
  //    out of it (wake-anim.js): on the trunk alone, as that arm pulls its skin, and what lay over the arm drawn in to its side. The arm
  //    then wears buildSleeve's
  const lay = ({ h, hi }) => {
    const near = around(h, G), base = spread(h, G, Math.max(1, Math.round(L(D.wide) / c)), c).map(v => (v > L(0.004) ? v + L(D.clear) : L(0.003))), H = tension(base, G, D.steps, L(D.sag));
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const j = i * nz + k, x = X(i) * s, z = Z(k) * s, e = smooth(d[j] / L(0.06)); H[j] = base[j] + (H[j] - base[j]) * e;
      // soft folds: long ones down the trunk, flat over the breastbone and deeper toward the sides, a few across; only ever away from the skin
      const side = 0.25 + 0.75 * smooth(Math.abs(z) / 0.16), w = z / 0.058 + 0.55 * Math.sin(x * 7.3 + 1.1) + 0.35 * Math.sin(x * 17 + z * 9), a = 0.5 + 0.5 * Math.sin(w * 2 * Math.PI), b = 0.5 + 0.5 * Math.sin((x / 0.083 + 0.4 * Math.sin(z * 21)) * 2 * Math.PI);
      H[j] += L(D.fold) * e * (side * a * a + 0.22 * b * b);
      underArm(H, j, hi, near, L(0.005));                                                 // the arms, past the sleeves, stay on top
    }
    return H;
  };
  const bare = kind.map((q, v) => (reg[v] === 5 && pos[v * 3 + 2] > 0 ? 0 : q)), up = pulled.map(pos => survey({ pos, idx: body.idx }, bare, G)).reduce((a, b) => ({ h: a.h.map((v, j) => Math.max(v, b.h[j])), hi: a.hi }));
  const H = lay(survey(body, kind, G)), off = new Float32Array(n * 3), free = lay(up), flank = new Float32Array(nx);
  for (let i = 0; i < nx; i++) for (let k = nz - 1; k > nz >> 1 && !flank[i]; k--) if (up.h[i * nz + k] > 0) flank[i] = Z(k);
  for (let i = nx - 1; i > 0; i--) if (!flank[i - 1]) flank[i - 1] = flank[i];            // above the shoulder: as at the shoulder
  for (let it = 0; it < 17; it++) { const q = Float32Array.from(flank); for (let i = 0; i < nx; i++) { const a = q[Math.max(0, i - 1)], b = q[Math.min(nx - 1, i + 1)]; flank[i] = it < 5 ? Math.max(a, b, q[i]) : 0.25 * (a + b) + 0.5 * q[i]; } }   // an even line round it, never inside it
  for (let i = 0; i < nx; i++) for (let k = (nz >> 1) + 1; k < nz; k++) {
    const j = i * nz + k, z = Z(k), past = z - flank[i] - L(D.wide), z1 = past > 0 ? z - past + L(D.loose) * (1 - Math.exp(-past / L(D.loose))) : z, q = Math.min(nz - 1.001, (z1 + G.E) / (2 * G.E) * (nz - 1)), k1 = Math.floor(q), y = free[i * nz + k1] * (k1 + 1 - q) + free[i * nz + k1 + 1] * (q - k1);
    off[j * 3 + 1] = y - H[j]; off[j * 3 + 2] = z1 - z;
  }
  // 4. the mesh. u, v in metres along the cloth, for its print; it moves with the skin under it
  const P = new Float32Array(n * 3), UV = new Float32Array(n * 2), I = [], w = new Float32Array(n * 2), jw = new Float32Array(n * 3), under = nearestSkin(body, kind, L(0.05));
  for (let i = 0; i < nx; i++) { const mid = nz >> 1; for (const [from, to, st] of [[mid, nz, 1], [mid - 1, -1, -1]]) { let run = 0; for (let k = from; k !== to; k += st) { const j = i * nz + k; if (k !== mid) run += st * Math.hypot(2 * G.E / (nz - 1), H[j] - H[j - st]); P.set([X(i), H[j], Z(k)], j * 3); UV.set([X(i) * s, run * s], j * 2); } } }
  for (let j = 0; j < n; j++) { const v = under(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]); if (v < 0) continue; w[j * 2] = body.w[v * 2]; w[j * 2 + 1] = body.w[v * 2 + 1]; if (body.jw) for (let q = 1; q < 3; q++) jw[j * 3 + q] = body.jw[v * 3 + q]; }   // never the arm: that leaves it
  const skinW = Float32Array.from(w);
  for (const [a, size] of [[w, 2], [jw, 3]]) for (let it = 0; it < 3; it++) { const q = Float32Array.from(a); for (let i = 1; i < nx - 1; i++) for (let k = 1; k < nz - 1; k++) { const j = i * nz + k; for (let e = 0; e < size; e++) a[j * size + e] = 0.5 * q[j * size + e] + 0.125 * (q[(j - 1) * size + e] + q[(j + 1) * size + e] + q[(j - nz) * size + e] + q[(j + nz) * size + e]); } }
  for (let v = 0; v < w.length; v++) w[v] = Math.max(w[v], skinW[v]);                     // smooth, but never moving less than the skin right under it
  for (let i = 0; i < nx - 1; i++) for (let k = 0; k < nz - 1; k++) { const a = i * nz + k, b = a + nz; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const full = { pos: P, nrm: clothNormals(P, I, () => [0, 1, 0]), uv: UV, w, jw, off, idx: I }, sizes = { pos: 3, nrm: 3, uv: 2, w: 2, jw: 3, off: 3 };
  const cloth = cut(full, d, L(D.rim), Infinity, sizes), rim = cut(full, d, 0, L(D.rim), sizes), nc = cloth.pos.length / 3, nr = rim.pos.length / 3, join = (k) => { const o = new Float32Array(cloth[k].length + rim[k].length); o.set(cloth[k]); o.set(rim[k], cloth[k].length); return o; };
  const idx = new Uint32Array(cloth.idx.length + rim.idx.length); idx.set(cloth.idx); idx.set(rim.idx.map(v => v + nc), cloth.idx.length);
  const at = (x, z) => {
    const fi = (G.x0 - x) / (G.x0 - G.x1) * (nx - 1), fk = (z + G.E) / (2 * G.E) * (nz - 1), i = Math.floor(fi), k = Math.floor(fk); if (i < 0 || k < 0 || i >= nx - 1 || k >= nz - 1) return 0;
    const u = fi - i, v = fk - k, mix = (a) => (a[i * nz + k] * (1 - v) + a[i * nz + k + 1] * v) * (1 - u) + (a[(i + 1) * nz + k] * (1 - v) + a[(i + 1) * nz + k + 1] * v) * u; return mix(d) >= 0 ? mix(H) : 0;
  };
  return { ...Object.fromEntries(Object.keys(sizes).map(k => [k, join(k)])), idx, tint: Float32Array.from({ length: (nc + nr) * 3 }, (_, i) => (i < nc * 3 ? 1 : D_RIM[i % 3])), region: new Uint8Array(nc + nr).fill(3), at };
}
/** The left sleeve by itself, all round the arm: what that arm wears while it is lifted (off: its way out to there; at rest it is just
 *  inside the skin of the arm, under the gown). It is the skin of the shoulder and upper arm, a little larger, so it moves exactly as
 *  they do and cannot tear or let them through; on the trunk it runs on under the gown, short of its neck, as far as the skin still
 *  moves with the arm (body.arm, body.jw: Scene's fromArm), and further down the flank, which shows below the arm: the gown, a cloth
 *  laid from above, is open there. */
export function buildSleeve(body, ls, scale = 1) {
  const s = scale || 1, L = (m) => m / s, { pos, nrm, idx, region, w, jw } = body, n = region.length, a = armOf(body, 1, L), len = L(GOWN.sleeve - 0.008), d = new Float32Array(n).fill(-1), neck = neckline(ls, L);
  const e1 = [0, 1, 0].map((v, c) => v - a.d[c] * a.d[1]), l1 = Math.hypot(...e1), e2 = [a.d[1] * e1[2] - a.d[2] * e1[1], a.d[2] * e1[0] - a.d[0] * e1[2], a.d[0] * e1[1] - a.d[1] * e1[0]];
  const P = Float32Array.from(pos), off = new Float32Array(n * 3), uv = new Float32Array(n * 2), arm = [];
  for (let v = 0; v < n; v++) {
    const p = v * 3; if (pos[p + 2] < 0 || body.arm[v] < -0.34) continue;
    const q = [0, 1, 2].map(c => pos[p + c] - a.S[c]), along = q[0] * a.d[0] + q[1] * a.d[1] + q[2] * a.d[2];
    d[v] = region[v] === 5 ? len - along : Math.min(L(0.08 + 0.22 * smooth((a.S[1] - pos[p + 1]) * s / 0.06) + GOWN.rim + body.arm[v]), neck(pos[p], pos[p + 2]) - L(0.004));
    const th = Math.atan2((q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2]) / l1, (q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2]) / l1), t = clamp01(along / len) * smooth(body.arm[v] / 0.05), out = L(0.005 + 0.009 * t * t + 0.002 * t * (1 + Math.sin(5 * th + 0.7)));   // looser toward its hem, in soft folds; close to the skin on the trunk, where the gown covers it
    const rest = out - (out + L(0.003)) * smooth(body.arm[v] / 0.03); for (let c = 0; c < 3; c++) { P[p + c] += nrm[p + c] * rest; off[p + c] = nrm[p + c] * (out - rest); }
    uv[v * 2] = along * s; uv[v * 2 + 1] = Math.abs(th) * 0.055;                          // its print, in metres; mirrored under the arm, so it has no seam
  }
  for (let t = 0; t < idx.length; t += 3) if (region[idx[t]] === 5 && region[idx[t + 1]] === 5 && region[idx[t + 2]] === 5) arm.push(idx[t], idx[t + 1], idx[t + 2]);
  const m = { pos: P, nrm, uv, w, jw, off, jg: body.jg }, sizes = { pos: 3, nrm: 3, uv: 2, w: 2, jw: 3, off: 3, ...(body.jg ? { jg: 3 } : {}) }, cloth = cut({ ...m, idx }, d, L(GOWN.rim), Infinity, sizes), rim = cut({ ...m, idx: arm }, d, 0, L(GOWN.rim), sizes), nc = cloth.pos.length / 3;
  const out = Object.fromEntries(Object.keys(sizes).map(k => { const o = new Float32Array(cloth[k].length + rim[k].length); o.set(cloth[k]); o.set(rim[k], cloth[k].length); return [k, o]; })), all = new Uint32Array(cloth.idx.length + rim.idx.length);
  all.set(cloth.idx); all.set(rim.idx.map(v => v + nc), cloth.idx.length);
  return { ...out, idx: all, tint: Float32Array.from({ length: out.pos.length }, (_, i) => (i < nc * 3 ? 1 : D_RIM[i % 3])) };
}
const D_RIM = [2.15, 1.55, 1.35];               // the piping, against the colour of the cloth: near white
/** Nearest vertex of the skin that carries the cloth: (x, y, z) -> its number, or -1 when there is none within r. */
function nearestSkin({ pos }, kind, r) {
  const cells = new Map(), key = (a, b) => a * 65536 + b; for (let v = 0; v < kind.length; v++) if (kind[v] === 1) { const k = key(Math.floor(pos[v * 3] / r), Math.floor(pos[v * 3 + 2] / r)), l = cells.get(k); if (l) l.push(v); else cells.set(k, [v]); }
  return (x, y, z) => { let best = -1, bd = Infinity; const a = Math.floor(x / r), b = Math.floor(z / r); for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const v of cells.get(key(a + i, b + k)) || []) { const q = (pos[v * 3] - x) ** 2 + (pos[v * 3 + 1] - y) ** 2 + (pos[v * 3 + 2] - z) ** 2; if (q < bd) { bd = q; best = v; } } return best; };
}

/** The sheet. body, ls, scale: as for the gown; gown: what buildGown made, when the patient wears it (the sheet then lies on it).
 *  Returns a mesh { pos, nrm, uv, idx, w (2 per vertex), region }. */
export function buildDrape(body, ls, scale = 1, gown = null) {
  const s = scale || 1, L = (m) => m / s, D = DRAPE, c = L(D.cell), E = L(D.halfWidth);
  const G = gridOf(ls.abdomen[0] + L(D.topAboveNavel), ls.femoral[0] - L(D.belowGroin), E, c), { nx, nz, X, Z } = G;
  // 1. height of the body under each grid point (top surface), and of the gown on it; the arms are left out: they lie on top
  const kind = body.region ? Uint8Array.from(body.region, r => (r === 5 ? 2 : 1)) : new Uint8Array(body.pos.length / 3).fill(1), { h: skin, lo: aLo, hi: aHi } = survey(body, kind, G);
  const beside = around(skin, G), none = L(0.004), arm = Uint8Array.from(aLo, v => (v < Infinity ? 1 : 0)), byArm = grow(arm, G, 4), worn = gown && spread(Float32Array.from({ length: nx * nz }, (_, j) => gown.at(X((j / nz) | 0), Z(j % nz))), G, 1, c), rest = Float32Array.from({ length: nz }, (_, k) => Math.max(skin[k], gown ? gown.at(X(0), Z(k)) : 0));     // what lies under the upper edge
  if (gown) for (let j = 0; j < worn.length; j++) if (worn[j] > none && (beside[j] > none || !byArm[j])) skin[j] = Math.max(skin[j], worn[j] - L(D.clear - D.onGown));   // beside an arm the gown hangs free, and the arm presses it down with the sheet (tuckIn)
  // 2. the cloth: on the body or the mattress, spanning hollows with a slight sag
  const h = spread(skin, G, Math.max(1, Math.round(L(0.02) / c)), c);
  const base = Float32Array.from(h, (v) => v > none ? v + L(D.clear) : L(0.003)), H = tension(base, G, D.steps, L(D.sag));   // on the bare mattress it lies flat
  // the edges carry no tension: the last hand's breadth of cloth settles onto the skin (no gap to see under at the top edge)
  const T = Math.max(2, Math.round(L(0.09) / c)), Tb = Math.max(2, Math.round(L(0.05) / c));
  for (let i = 0; i < nx; i++) {
    const e = i < T ? i / T : nx - 1 - i < Tb ? (nx - 1 - i) / Tb : 1; if (e >= 1) continue;
    const f = smooth(e); for (let k = 0; k < nz; k++) { const j = i * nz + k; H[j] = base[j] + (H[j] - base[j]) * f; }
  }
  // 3. the arms lie on top and press the cloth down (cap: how high it may come under each). Where nothing of the body is right beside
  //    an arm the cloth passes under it; along an arm pressed into the flank it stays on the body, just under the skin of the arm.
  //    Around them it finds its way down, closer to the body than elsewhere
  const cap = new Float32Array(nx * nz).fill(Infinity), zone = grow(arm, G, Math.round(L(0.08) / c)), up = (i) => (i > 0 ? -nz : 0), dn = (i) => (i < nx - 1 ? nz : 0);   // the row beside; along the ends, the row itself
  for (let j = 0; j < H.length; j++) {
    if (!arm[j]) continue; const under = aLo[j] - L(0.003);
    if (beside[j] < none || under > beside[j] + L(0.005)) cap[j] = Math.max(L(0.002), under); else if (aHi[j] > beside[j]) cap[j] = Math.max(beside[j], aHi[j] - L(0.01)) + L(0.005);
  }
  const low = Float32Array.from(base, (v, j) => (byArm[j] ? Math.min(v, beside[j] > none ? beside[j] + L(0.005) : L(0.002)) : v));
  for (let it = 0; it < 60; it++) for (let i = 0; i < nx; i++) for (let k = 1; k < nz - 1; k++) { const j = i * nz + k; if (zone[j]) H[j] = Math.min(H[j], cap[j], Math.max(low[j], (H[j - 1] + H[j + 1] + H[j + up(i)] + H[j + dn(i)]) / 4 - L(D.sag))); }
  // 4. folds where the cloth spans free, a hem at the ends, the upper edge turned down over itself
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const j = i * nz + k, free = Math.min(1, Math.max(0, (H[j] - base[j]) / L(0.03))), x = X(i) * s, z = Z(k) * s;
    H[j] += L(0.0045) * free * Math.sin(z * 2 * Math.PI / 0.075 + 1.3 * Math.sin(x * 9)) + L(0.0012) * Math.sin(x * 23 + z * 7) * Math.sin(z * 17 - x * 5);
    const end = Math.min(i, nx - 1 - i); if (end < 2) H[j] += L(0.004) * (2 - end) / 2;   // the hem is a double layer, slightly raised
    if (G.x0 - X(i) < L(D.turned) + L(0.004) * Math.sin(z * 11)) H[j] += L(0.0035);
    if (H[j] > cap[j]) H[j] = cap[j];
  }
  // 5. vertices: the top over the mattress, then each side falling over the edge in K rows. One more row closes the upper edge:
  //    its hem turns down and ends well inside what is under it, so that it still does when that sinks faster than the cloth as the
  //    patient breathes out: nobody looks in under the sheet
  const K = 12, cols = nz + 2 * K, P = [], UV = [], R = [];
  const legs = ls.femoral[0] - L(0.05);
  for (let row = -1; row < nx; row++) {
    const i = Math.max(0, row), x = X(i), edge = (side) => H[i * nz + (side > 0 ? nz - 1 : 0)];
    for (let q = 0; q < cols; q++) {
      let y, z, xx = x;
      if (q >= K && q < K + nz) { z = Z(q - K); y = H[i * nz + q - K]; if (row < 0) { y = Math.min(y, Math.max(0, rest[q - K] - L(0.028))); xx = x - L(0.003); } }
      else {
        const side = q < K ? -1 : 1, kk = q < K ? K - q : q - (K + nz - 1), u = kk / K;             // 0 at the edge .. 1 at the bottom of the fall
        const round = Math.sin(Math.min(1, u * 2.2) * Math.PI / 2);                                    // over the edge: a rounded turn, then straight down
        z = side * (E + L(0.008) * round - L(0.004) * u);                                             // hugging the mattress side, inside the rail (z 0.41-0.45)
        y = edge(side) - L(D.hang) * u * u * 0.35 - L(D.hang) * Math.max(0, u - 0.15) * 0.75;
        z += side * L(0.005) * u * (0.5 + 0.5 * Math.sin(x * s * 2 * Math.PI / 0.11 + side * 0.8));    // soft vertical folds where it is tucked
        xx = x + L(0.004) * u * Math.sin(x * s * 31);
      }
      P.push(xx, y, z); UV.push(x * s * 1.6, z * s * 1.6 + (q < K ? -(K - q) : q >= K + nz ? q - K - nz : 0) * 0.02); R.push(x < legs ? 8 : 7);
    }
  }
  const n = P.length / 3, I = [];
  for (let i = 0; i < nx; i++) for (let q = 0; q < cols - 1; q++) { const a = i * cols + q, b = a + cols; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const N = clothNormals(P, I, (v) => { const q = v % cols; return [v < cols ? 1 : 0, 1, q < K ? -1 : q >= K + nz ? 1 : 0]; });       // up on top, outward on the falls, toward the head at the turned hem
  const at = (x, z) => {
    const fi = (G.x0 - x) / (G.x0 - G.x1) * (nx - 1), fk = (z + E) / (2 * E) * (nz - 1); if (fi < 0 || fk < 0 || fi > nx - 1 || fk > nz - 1) return Infinity;
    const i = Math.min(nx - 2, Math.floor(fi)), k = Math.min(nz - 2, Math.floor(fk)), u = fi - i, v = fk - k; return (H[i * nz + k] * (1 - v) + H[i * nz + k + 1] * v) * (1 - u) + (H[(i + 1) * nz + k] * (1 - v) + H[(i + 1) * nz + k + 1] * v) * u;
  };
  const node = (x, z) => { const i = Math.round((G.x0 - x) / (G.x0 - G.x1) * (nx - 1)), k = Math.round((z + E) / (2 * E) * (nz - 1)); return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : (i + 1) * cols + K + k; };   // the nearest point of its grid, as a vertex number
  return { pos: Float32Array.from(P), nrm: N, uv: Float32Array.from(UV), idx: Uint32Array.from(I), w: new Float32Array(n * 2), region: Uint8Array.from(R), grid: { nx: nx + 1, nz, cols, K }, at, node, edge: G.x0 };
}
/** The end of the gown goes under the sheet: its points there move to the nearest points of the sheet's own grid, below them. On a
 *  grid of its own it would cut through the sheet wherever that dives down a steep flank (beside an arm); lowered until it did not,
 *  it would leave the skin bare along the edge of the sheet. They also breathe as the sheet does, by its weights and straight up
 *  (skin: the direction a point moves in, apart from the normal that lights it): their own breath would push them out through it
 *  on a steep flank. They lie close under it, up to 6 mm higher than on the skin: that moves outward there too, and would come
 *  through them. */
export function tuckIn(gown, sheet, scale = 1) {
  const s = scale || 1, P = gown.pos, Q = sheet.pos; gown.skin = Float32Array.from(gown.nrm);
  for (let v = 0; v < P.length / 3; v++) {
    const p = v * 3, q = P[p] > sheet.edge + GOWN.cell / 2 / s ? -1 : sheet.node(P[p], P[p + 2]), held = smooth((P[p] - sheet.edge) * s / 0.05 - 0.2); for (let c = 0; c < 3; c++) gown.off[p + c] *= held;   // the sheet holds it down there, whatever the arm does
    if (q < 0) continue;
    const x = Q[q * 3], z = Q[q * 3 + 2], y = gown.at(x, z) || P[p + 1];
    gown.uv[v * 2] += (x - P[p]) * s; gown.uv[v * 2 + 1] += (z - P[p + 2]) * s;
    P[p] = x; P[p + 1] = Math.min(y + 0.006 / s, Math.max(0, Q[q * 3 + 1] - 0.002 / s)); P[p + 2] = z; gown.skin.set([0, 1, 0], p); gown.w[v * 2] = sheet.w[q * 2];
  }
  return gown;
}
