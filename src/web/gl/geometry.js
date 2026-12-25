// Procedural mesh builders. A mesh is {pos:Float32Array, nrm:Float32Array, w:Float32Array(2 per vertex), idx:Uint32Array}.
// "w" carries per-vertex region weights used by the vertex shader: w[0] = breathing, w[1] = chest-compression.
function finish(pos, nrm, w, idx) {
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), w: new Float32Array(w), idx: new Uint32Array(idx) };
}

export function box(sx = 1, sy = 1, sz = 1) {
  const pos = [], nrm = [], w = [], idx = [];
  const faces = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  ];
  for (const [n, u, v] of faces) {
    const base = pos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push((n[0] + u[0] * a + v[0] * b) * sx / 2, (n[1] + u[1] * a + v[1] * b) * sy / 2, (n[2] + u[2] * a + v[2] * b) * sz / 2);
      nrm.push(...n); w.push(0, 0);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return finish(pos, nrm, w, idx);
}

export function sphere(rx = 1, ry = rx, rz = rx, seg = 24, rings = 16) {
  const pos = [], nrm = [], w = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const th = (i / rings) * Math.PI;
    for (let j = 0; j <= seg; j++) {
      const ph = (j / seg) * Math.PI * 2;
      const x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph);
      pos.push(x * rx, y * ry, z * rz);
      const n = [x / rx, y / ry, z / rz], l = Math.hypot(...n) || 1;
      nrm.push(n[0] / l, n[1] / l, n[2] / l); w.push(0, 0);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + seg + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return finish(pos, nrm, w, idx);
}

export function cylinder(r = 0.5, h = 1, seg = 20, rTop = r) {
  const pos = [], nrm = [], w = [], idx = [];
  const slope = (r - rTop) / h;
  for (let j = 0; j <= seg; j++) {
    const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const l = Math.hypot(1, slope);
    pos.push(c * r, -h / 2, s * r); nrm.push(c / l, slope / l, s / l); w.push(0, 0);
    pos.push(c * rTop, h / 2, s * rTop); nrm.push(c / l, slope / l, s / l); w.push(0, 0);
  }
  for (let j = 0; j < seg; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  for (const [y, rr, ny] of [[-h / 2, r, -1], [h / 2, rTop, 1]]) {
    const ci = pos.length / 3; pos.push(0, y, 0); nrm.push(0, ny, 0); w.push(0, 0);
    for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2; pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr); nrm.push(0, ny, 0); w.push(0, 0); }
    for (let j = 0; j < seg; j++) { if (ny > 0) idx.push(ci, ci + 1 + j + 1, ci + 1 + j); else idx.push(ci, ci + 1 + j, ci + 1 + j + 1); }
  }
  return finish(pos, nrm, w, idx);
}

/**
 * Loft along the +y axis through elliptical cross-sections.
 * sections: [{y, rx, rz, cx=0, cz=0, wb=0, wc=0}]  (rx lateral half-width, rz anterior/posterior half-depth,
 * cx/cz centre offsets, wb breathing weight, wc compression weight). Ends are capped.
 */
export function loft(sections, seg = 28) {
  const pos = [], nrm = [], w = [], idx = [];
  const n = sections.length;
  for (let i = 0; i < n; i++) {
    const s = sections[i];
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      pos.push((s.cx || 0) + c * s.rx, s.y, (s.cz || 0) + sn * s.rz);
      // ellipse normal (ignores slope; corrected below by smoothing with neighbours)
      let nx = c / Math.max(s.rx, 1e-4), nz = sn / Math.max(s.rz, 1e-4);
      const prev = sections[Math.max(0, i - 1)], next = sections[Math.min(n - 1, i + 1)];
      const dy = next.y - prev.y || 1e-3;
      const drx = (next.rx - prev.rx) / dy, drz = (next.rz - prev.rz) / dy;
      const ny = -(c * drx * 1 + sn * drz * 1);
      const l = Math.hypot(nx, nz) || 1;
      nx /= l; nz /= l;
      const l2 = Math.hypot(nx, ny, nz) || 1;
      nrm.push(nx / l2, ny / l2, nz / l2);
      const front = Math.max(0, sn); // anterior half moves more with respiration/compression
      w.push((s.wb || 0) * (0.35 + 0.65 * front), (s.wc || 0) * front);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + seg + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  for (const [si, dirn] of [[0, -1], [n - 1, 1]]) {
    const s = sections[si], ci = pos.length / 3;
    pos.push(s.cx || 0, s.y, s.cz || 0); nrm.push(0, dirn, 0); w.push(0, 0);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      pos.push((s.cx || 0) + Math.cos(a) * s.rx, s.y, (s.cz || 0) + Math.sin(a) * s.rz); nrm.push(0, dirn, 0); w.push(0, 0);
    }
    for (let j = 0; j < seg; j++) { if (dirn > 0) idx.push(ci, ci + 2 + j, ci + 1 + j); else idx.push(ci, ci + 1 + j, ci + 2 + j); }
  }
  return finish(pos, nrm, w, idx);
}

/** Merge meshes after applying a per-mesh transform function to positions (p)=>[x,y,z] and directions (n)=>[x,y,z]. */
export function merge(list) {
  const size = (k) => list.reduce((s, l) => s + l.mesh[k].length, 0), n = size('pos') / 3, anyTint = list.some(l => l.mesh.tint);
  const out = { pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), w: new Float32Array(n * 2), idx: new Uint32Array(size('idx')) }; if (anyTint) out.tint = new Float32Array(n * 3).fill(1);
  let base = 0, at = 0;                                      // filled in place: a room of a thousand parts is put together while the page loads
  for (const { mesh, tp, tn } of list) {
    const o = base * 3;
    for (const [from, to, f] of [[mesh.pos, out.pos, tp], [mesh.nrm, out.nrm, tn]]) if (!f) to.set(from, o); else for (let i = 0; i < from.length; i += 3) to.set(f([from[i], from[i + 1], from[i + 2]]), o + i);
    out.w.set(mesh.w, base * 2); if (mesh.tint) out.tint.set(mesh.tint, o);
    for (let i = 0; i < mesh.idx.length; i++) out.idx[at++] = base + mesh.idx[i];
    base += mesh.pos.length / 3;
  }
  return out;
}

/** A box with rounded edges and corners, radius r: a moulded housing instead of a crate. seg: steps in each half of an edge. */
export function roundBox(sx = 1, sy = 1, sz = 1, r = 0.01, seg = 1, cuts = []) {
  const h = [sx / 2, sy / 2, sz / 2], R = Math.min(r, ...h.map(v => v * 0.98)), pos = [], nrm = [], idx = [];
  const line = (a) => { const l = []; for (let k = 0; k <= seg; k++) l.push(-h[a] + R * k / seg); if (a === 0) l.push(...cuts); for (let k = 0; k <= seg; k++) l.push(h[a] - R + R * k / seg); return l; };
  const lines = [0, 1, 2].map(line);
  for (let a = 0; a < 3; a++) for (const sg of [-1, 1]) {
    const u = (a + 1) % 3, v = (a + 2) % 3, base = pos.length / 3, m = lines[u].length, n = lines[v].length;
    for (const x of lines[u]) for (const y of lines[v]) {
      const p = [0, 0, 0]; p[a] = sg * h[a]; p[u] = x; p[v] = y; const c = p.map((q, k) => Math.max(-(h[k] - R), Math.min(h[k] - R, q))), d = p.map((q, k) => q - c[k]), l = Math.hypot(...d);
      pos.push(...c.map((q, k) => q + d[k] / l * R)); nrm.push(...d.map(q => q / l));
    }
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < n - 1; j++) { const q = base + i * n + j, e = q + n; if (sg > 0) idx.push(q, e, q + 1, q + 1, e, e + 1); else idx.push(q, q + 1, e, q + 1, e + 1, e); }
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), w: new Float32Array(pos.length / 3 * 2), idx: new Uint32Array(idx) };
}

/** A polyline with its corners rounded to the radius R, each in n steps. */
export function rounded(points, R, { n = 4, closed = false } = {}) {
  const N = points.length, out = [], to = (a, b, d) => { const v = b.map((x, i) => x - a[i]), l = Math.hypot(...v) || 1; return a.map((x, i) => x + v[i] / l * Math.min(d, l / 2)); };
  for (let i = 0; i < N; i++) {
    if (!closed && (i === 0 || i === N - 1)) { out.push(points[i]); continue; }
    const p = points[i], a = to(p, points[(i + N - 1) % N], R), b = to(p, points[(i + 1) % N], R);
    for (let k = 0; k <= n; k++) { const t = k / n, s = 1 - t; out.push(p.map((x, q) => s * s * a[q] + 2 * s * t * x + t * t * b[q])); }
  }
  return out;
}
/** A bent metal tube of radius r along points that lie in one plane (normal: that plane's normal). */
export function pipe(points, r, { sides = 8, closed = false, normal = [0, 0, 1] } = {}) {
  const N = points.length, pos = [], nrm = [], idx = [], row = sides + 1, unit = (v) => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const tangent = (i) => { const a = points[closed ? (i + N - 1) % N : Math.max(0, i - 1)], b = points[closed ? (i + 1) % N : Math.min(N - 1, i + 1)]; return unit(b.map((x, q) => x - a[q])); };
  const side = (T) => [normal[1] * T[2] - normal[2] * T[1], normal[2] * T[0] - normal[0] * T[2], normal[0] * T[1] - normal[1] * T[0]], rings = closed ? N + 1 : N;
  for (let i = 0; i < rings; i++) { const p = points[i % N], S = side(tangent(i % N)); for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2, d = [0, 1, 2].map(q => normal[q] * Math.cos(a) + S[q] * Math.sin(a)); pos.push(...p.map((x, q) => x + d[q] * r)); nrm.push(...d); } }
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) { const a = i * row + j, b = a + row; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  if (!closed) for (const [i, sg] of [[0, -1], [N - 1, 1]]) {                            // its two ends
    const c = pos.length / 3, T = tangent(i).map(x => x * sg); pos.push(...points[i]); nrm.push(...T); for (let j = 0; j <= sides; j++) { pos.push(...pos.slice((i * row + j) * 3, (i * row + j) * 3 + 3)); nrm.push(...T); }
    for (let j = 0; j < sides; j++) idx.push(c, c + 1 + j + (sg > 0 ? 1 : 0), c + 2 + j - (sg > 0 ? 1 : 0));
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), w: new Float32Array(pos.length / 3 * 2), idx: new Uint32Array(idx) };
}

/** One coloured piece of something built from several, for merge(): moved to [x, y, z], a cylinder laid over with rot 'x' (along z)
 *  or 'z' (along x). The colour goes into the per-vertex tint, so a whole trolley or ventilator is a single draw call. */
export function part(mesh, color, [x, y, z], rot = null) {
  const tp = rot === 'x' ? (p) => [p[0] + x, -p[2] + y, p[1] + z] : rot === 'z' ? (p) => [-p[1] + x, p[0] + y, p[2] + z] : (p) => [p[0] + x, p[1] + y, p[2] + z];
  const tn = rot === 'x' ? (n) => [n[0], -n[2], n[1]] : rot === 'z' ? (n) => [-n[1], n[0], n[2]] : null, m = { ...mesh, tint: new Float32Array(mesh.pos.length) };
  for (let i = 0; i < m.tint.length; i += 3) m.tint.set(color, i);
  return { mesh: m, tp, tn };
}
