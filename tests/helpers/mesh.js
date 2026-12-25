// Checks that hold for every mesh the app builds by hand: the bed, the room, the equipment.
import assert from 'node:assert/strict';

export const at = (a, v) => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]];
export const points = (m) => Array.from({ length: m.pos.length / 3 }, (_, v) => at(m.pos, v));
export function bounds(P) { const b = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]]; for (const p of P) for (let k = 0; k < 3; k++) { b[k][0] = Math.min(b[k][0], p[k]); b[k][1] = Math.max(b[k][1], p[k]); } return b; }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The arrays fit together, no NaN, unit normals, a real colour everywhere, and every face turned the way its normals point. */
export function wellFormed(name, m) {
  const n = m.pos.length / 3; assert.ok(m.nrm.length === n * 3 && m.w.length === n * 2 && m.idx.length % 3 === 0 && m.idx.reduce((a, v) => Math.max(a, v), 0) < n, name);
  assert.ok(m.pos.every(Number.isFinite) && m.nrm.every(Number.isFinite), `${name}: no NaN`);
  for (let v = 0; v < n; v++) assert.ok(Math.abs(Math.hypot(...at(m.nrm, v)) - 1) < 1e-3, `${name}: unit normals`);
  if (m.tint) assert.ok(m.tint.length === n * 3 && m.tint.every(c => c >= 0.02 && c <= 1), `${name}: a real colour on every vertex`);
  let wrong = 0, faces = 0; for (let t = 0; t < m.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at(m.pos, m.idx[t + k])), N = cross(sub(b, a), sub(c, a)); if (Math.hypot(...N) < 1e-9) continue;
    faces++; if ([0, 1, 2].reduce((s, j) => s + dot(N, at(m.nrm, m.idx[t + j])), 0) < 0) wrong++;
  }
  assert.ok(wrong <= faces * 0.002, `${name}: ${wrong} of ${faces} faces are inside out`);
}

/** Where parts hang in the air: the middle of each group of parts that touches neither the rest of the mesh nor what holds it.
 *  A part shares no vertex with the next one; parts touch when their bounding boxes do. held(box): true for a part fixed to a wall. */
export function loose(m, held = null) {
  const n = m.pos.length / 3, up = Array.from({ length: n }, (_, v) => v), root = (v) => { while (up[v] !== v) v = up[v] = up[up[v]]; return v; }, seen = new Map();
  for (let t = 0; t < m.idx.length; t += 3) { up[root(m.idx[t + 1])] = root(m.idx[t]); up[root(m.idx[t + 2])] = root(m.idx[t]); }
  for (let v = 0; v < n; v++) { const k = at(m.pos, v).map(x => Math.round(x * 1e5)).join(); if (seen.has(k)) up[root(v)] = root(seen.get(k)); else seen.set(k, v); }   // the faces of one box meet at the same points
  const parts = new Map(); for (let v = 0; v < n; v++) { const r = root(v); if (!parts.has(r)) parts.set(r, []); parts.get(r).push(at(m.pos, v)); }
  const B = [...parts.values()].map(bounds), link = B.map((_, i) => i), top = (i) => { while (link[i] !== i) i = link[i]; return i; };
  for (let i = 0; i < B.length; i++) for (let j = 0; j < i; j++) if ([0, 1, 2].every(k => B[i][k][0] <= B[j][k][1] + 0.002 && B[j][k][0] <= B[i][k][1] + 0.002)) link[top(i)] = top(j);
  const ok = new Set(held ? B.map((b, i) => (held(b) ? top(i) : -1)) : [top(B.reduce((big, b, i) => (B.filter((_, q) => top(q) === top(i)).length > B.filter((_, q) => top(q) === top(big)).length ? i : big), 0))]);
  return [...new Set(B.map((_, i) => top(i)))].filter(i => !ok.has(i)).map(i => B[i].map(r => ((r[0] + r[1]) / 2).toFixed(2)).join(', '));
}

/** Does the straight line from a to b meet a face of the mesh? */
export function blocked(m, a, b) {
  const d = sub(b, a);
  for (let t = 0; t < m.idx.length; t += 3) {
    const p = at(m.pos, m.idx[t]), e1 = sub(at(m.pos, m.idx[t + 1]), p), e2 = sub(at(m.pos, m.idx[t + 2]), p), h = cross(d, e2), det = dot(e1, h); if (Math.abs(det) < 1e-12) continue;
    const s = sub(a, p), u = dot(s, h) / det; if (u < 0 || u > 1) continue; const q = cross(s, e1), v = dot(d, q) / det; if (v < 0 || u + v > 1) continue;
    const k = dot(e2, q) / det; if (k > 0 && k < 1) return true;
  }
  return false;
}
/** Distance from a point to the surface of the mesh. */
export function nearest(m, p) {
  let d = Infinity; const add = (a, u, s, v = [0, 0, 0], t = 0) => [0, 1, 2].map(k => a[k] + u[k] * s + v[k] * t), clamp = (x) => Math.max(0, Math.min(1, x)), far = (q) => Math.hypot(...sub(q, p));
  for (let t = 0; t < m.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at(m.pos, m.idx[t + k])), u = sub(b, a), v = sub(c, a), w = sub(p, a), uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), wu = dot(w, u), wv = dot(w, v), D = uu * vv - uv * uv;
    if (D > 1e-14) { const s = (vv * wu - uv * wv) / D, r = (uu * wv - uv * wu) / D; if (s >= 0 && r >= 0 && s + r <= 1) d = Math.min(d, far(add(a, u, s, v, r))); }
    for (const [q, e] of [[a, u], [a, v], [b, sub(c, b)]]) { const l = dot(e, e); d = Math.min(d, far(add(q, e, l ? clamp(dot(sub(p, q), e) / l) : 0))); }
  }
  return d;
}

/** Height of a mesh over a point of the bed (its top), or -Infinity beside it. keep(triangle corners): which triangles count. */
export function top(m, keep = () => true, cell = 0.02) {
  const cells = new Map(), P = m.pos, I = m.idx;
  for (let t = 0; t < I.length; t += 3) {
    if (!keep(I[t], I[t + 1], I[t + 2])) continue; const v = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], lo = (k) => Math.floor(Math.min(...v.map(i => P[i + k])) / cell), hi = (k) => Math.floor(Math.max(...v.map(i => P[i + k])) / cell);
    for (let a = lo(0); a <= hi(0); a++) for (let b = lo(2); b <= hi(2); b++) { const k = a * 65536 + b, l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); }
  }
  return (x, z) => {
    let y = -Infinity;
    for (const t of cells.get(Math.floor(x / cell) * 65536 + Math.floor(z / cell)) || []) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, det = (P[b + 2] - P[c + 2]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 2] - P[c + 2]); if (Math.abs(det) < 1e-12) continue;
      const u = ((P[b + 2] - P[c + 2]) * (x - P[c]) + (P[c] - P[b]) * (z - P[c + 2])) / det, v = ((P[c + 2] - P[a + 2]) * (x - P[c]) + (P[a] - P[c]) * (z - P[c + 2])) / det, w = 1 - u - v;
      if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) y = Math.max(y, u * P[a + 1] + v * P[b + 1] + w * P[c + 1]);
    }
    return y;
  };
}

const unit = (a) => { const l = Math.hypot(...a); return a.map(v => v / l); };
/** What a camera far away in direction d sees of a mesh, round the point c, in a picture W pixels across, each px wide: per pixel how near
 *  the surface is (Z), which triangle it is (T), whether that turns its inside to us (inside) and how far up the bed the point lies (along). */
export function look(m, d, c, px, W) {
  const U = unit(cross(Math.abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], d)), V = cross(d, U), P = m.pos, I = m.idx, n = P.length / 3, u = new Float32Array(n), v = new Float32Array(n), w = new Float32Array(n), Z = new Float32Array(W * W).fill(-1e9), T = new Int32Array(W * W).fill(-1), inside = new Uint8Array(W * W);
  for (let i = 0; i < n; i++) { const p = [P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]]; u[i] = dot(p, U) / px + W / 2; v[i] = dot(p, V) / px + W / 2; w[i] = dot(p, d); }
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], e = I[t + 2], x0 = Math.max(0, Math.ceil(Math.min(u[a], u[b], u[e]))), x1 = Math.min(W - 1, Math.floor(Math.max(u[a], u[b], u[e]))), y0 = Math.max(0, Math.ceil(Math.min(v[a], v[b], v[e]))), y1 = Math.min(W - 1, Math.floor(Math.max(v[a], v[b], v[e]))), det = (v[b] - v[e]) * (u[a] - u[e]) + (u[e] - u[b]) * (v[a] - v[e]); if (Math.abs(det) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = ((v[b] - v[e]) * (x - u[e]) + (u[e] - u[b]) * (y - v[e])) / det, l = ((v[e] - v[a]) * (x - u[e]) + (u[a] - u[e]) * (y - v[e])) / det, r = 1 - k - l; if (k < -1e-5 || l < -1e-5 || r < -1e-5) continue;
      const z = k * w[a] + l * w[b] + r * w[e], q = y * W + x; if (z > Z[q]) { Z[q] = z; T[q] = t; inside[q] = det > 0 ? 0 : 1; }
    }
  }
  return { Z, T, inside, along: (q) => (U[0] * (q % W - W / 2) + V[0] * (Math.floor(q / W) - W / 2)) * px + d[0] * Z[q] + c[0] };
}
