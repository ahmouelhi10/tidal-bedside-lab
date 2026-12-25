// The patient's body at every weight, and the two cloths laid on it (gl/patient-glb.js, gl/drape.js, assets-src/finish_patient.mjs).
// Everything is measured on the meshes that are drawn, seen from straight above as the cloths are laid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGlb } from '../src/web/gl/gltf.js';
import { buildGlbBody } from '../src/web/gl/patient-glb.js';
import { buildDrape, buildGown, cut, DRAPE, tuckIn } from '../src/web/gl/drape.js';
import { skinMove } from '../src/web/gl/on-skin.js';
import { breathFrame } from '../src/web/breathing.js';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'web', 'assets');
const raw = fs.readFileSync(path.join(ASSETS, 'patient.glb')), asset = parseGlb(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), meta = JSON.parse(fs.readFileSync(path.join(ASSETS, 'patient.json'), 'utf8'));
const F = (weightKg, heightCm = 163, age = 45) => ({ sex: 'F', age, heightCm, weightKg }), M = (weightKg, heightCm = 175, age = 45) => ({ sex: 'M', age, heightCm, weightKg });
const name = (s) => `${s.sex} ${s.heightCm} cm ${s.weightKg} kg ${s.age} y`;
const BODIES = [F(42, 150, 80), F(65), F(98, 165, 56), F(120, 160), M(50), M(78), M(110), M(135, 172, 41), M(160)];   // BMI 16 to 52; the case list goes up to the last but one
const build = (s) => { const B = buildGlbBody(asset, meta, s); return { ...B, body: B.meshes.body }; };

/** Height of a mesh over a point of the bed (its top), or -Infinity beside it. keep(triangle corners): which triangles count. */
function top(m, keep = () => true, cell = 0.02) {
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
const arm = (B) => (a, b, c) => B.region[a] === 5 && B.region[b] === 5 && B.region[c] === 5, notArm = (B) => (a, b, c) => B.region[a] !== 5 && B.region[b] !== 5 && B.region[c] !== 5;

test('the body weighs what the patient weighs, at every size (volume times 1.01 kg/L)', () => {
  for (const s of [...BODIES, F(55, 175, 25), M(95, 160, 85), F(85, 158, 70)]) {
    const { body: { pos: p, idx: I }, scale } = build(s); let v = 0;
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); }
    const kg = v / 6 * scale ** 3 * 1000 * meta.bmiCalibration.density_kg_per_L; assert.ok(Math.abs(kg / s.weightKg - 1) < 0.02, `${name(s)}: the body is ${kg.toFixed(1)} kg`);
  }
});

test('no weight folds the skin over itself: no more sharp edges than the lean body has', () => {
  const twin = new Map(), id = Int32Array.from({ length: asset.meshes.patient_body.pos.length / 3 }, (_, v) => { const k = [0, 1, 2].map(i => Math.round(asset.meshes.patient_body.pos[v * 3 + i] * 1e5)).join(); if (!twin.has(k)) twin.set(k, twin.size); return twin.get(k); });
  const sharp = (s) => {
    const { pos: p, idx: I, region } = build(s).body, E = new Map(); let n = 0;
    for (let t = 0; t < I.length; t += 3) {
      if (region[I[t]] === 1) continue; const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map(i => p[b + i] - p[a + i]), w = [0, 1, 2].map(i => p[c + i] - p[a + i]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N) || 1;
      for (let k = 0; k < 3; k++) { const x = id[I[t + k]], y = id[I[t + (k + 1) % 3]], e = Math.min(x, y) * 1e5 + Math.max(x, y), o = E.get(e); if (!o) E.set(e, N.map(v => v / l)); else if ((o[0] * N[0] + o[1] * N[1] + o[2] * N[2]) / l < 0.2) n++; }
    }
    return n;
  };
  for (const [lean, heavy] of [[F(56), [F(85, 160), F(98, 165, 56), F(120, 160), F(120, 160, 75)]], [M(66), [M(110), M(135, 172, 41), M(160, 175, 75)]]]) { const n = sharp(lean); for (const s of heavy) assert.ok(sharp(s) < n * 1.2 + 5, `${name(s)}: ${sharp(s)} folded edges, ${n} on the lean body`); }
});

test('normals of a blended body are those of its own surface, and doubled seam vertices agree', () => {
  const B = build(F(98, 165, 56)).body, seen = new Map(); let bad = 0;
  for (let v = 0; v < B.pos.length / 3; v++) { const n = [0, 1, 2].map(i => B.nrm[v * 3 + i]); assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-4, `vertex ${v}`); const k = [0, 1, 2].map(i => Math.round(asset.meshes.patient_body.pos[v * 3 + i] * 1e5)).join(), o = seen.get(k); if (o) assert.ok(Math.hypot(...n.map((x, i) => x - o[i])) < 1e-6, `seam at vertex ${v}`); else seen.set(k, n); }
  for (let t = 0; t < B.idx.length; t += 3) { const [a, b, c] = [B.idx[t] * 3, B.idx[t + 1] * 3, B.idx[t + 2] * 3], u = [0, 1, 2].map(i => B.pos[b + i] - B.pos[a + i]), w = [0, 1, 2].map(i => B.pos[c + i] - B.pos[a + i]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (N[0] * B.nrm[a] + N[1] * B.nrm[a + 1] + N[2] * B.nrm[a + 2] < 0) bad++; }
  assert.ok(bad < B.idx.length / 3 * 0.003, `${bad} corners lit from the wrong side`);
});

test('the left arm lies beside a big flank, not in it', () => {
  for (const s of [F(98, 165, 56), F(120, 160), M(135, 172, 41)]) {
    const { body: B, scale } = build(s), flank = top(B, notArm(B)), limb = top(B, arm(B)); let on = 0, n = 0;
    for (let v = 0; v < B.region.length; v++) if (B.region[v] === 5 && B.pos[v * 3 + 2] > 0 && B.nrm[v * 3 + 1] > 0.5 && B.pos[v * 3] < -0.55) { n++; const x = B.pos[v * 3], z = B.pos[v * 3 + 2]; if (limb(x, z) > flank(x, z)) on++; }   // from the elbow down
    assert.ok(on / n > 0.85, `${name(s)}: ${(on / n * 100).toFixed(0)} % of the forearm and hand is on the outside (scale ${scale.toFixed(2)})`);
  }
});

/** The mesh as the vertex shader moves it at the top of a breath this deep (m; the deepest sigh lifts the chest by about 2 cm). */
const inhaled = (m, F, depth) => {
  const o = { breath: [depth, depth, depth], bFrame: F }, pos = Float32Array.from(m.pos), at = (a, n, v) => Array.from({ length: n }, (_, i) => a[v * n + i]);
  for (let v = 0; v < m.w.length / 2; v++) { const d = skinMove({ p: at(m.pos, 3, v), n: at(m.nrm, 3, v), w: at(m.w, 2, v) }, o); for (let i = 0; i < 3; i++) pos[v * 3 + i] += d[i]; }
  return { ...m, pos };
};

test('the gown covers the trunk, nothing shows through it even at the top of a sigh, and the arms come out of its sleeves', () => {
  for (const s of BODIES) {
    const { body: B, landmarks: ls, scale } = build(s), g = buildGown(B, ls, scale), mm = 1 / (1000 * scale), F = { ...breathFrame(ls, [0, 1, 0]), compPt: ls.sternum };
    for (const a of [g.pos, g.nrm, g.uv, g.w, g.jw, g.tint]) assert.ok(a.every(Number.isFinite), name(s));
    for (const depth of [0, 0.02]) {
      const b2 = depth ? inhaled(B, F, depth) : B, cloth = top(depth ? inhaled(g, F, depth) : g), trunk = top(b2, notArm(B)), limb = top(b2, arm(B)); let through = 0, bare = 0, n = 0, worst = 0;
      for (let x = ls.abdomen[0] + 0.065 / scale; x < ls.neck[0] + 0.05; x += 0.007) for (let z = -0.42; z <= 0.42; z += 0.007) {
        const y = cloth(x, z), skin = trunk(x, z); if (skin === -Infinity || limb(x, z) > skin) continue;
        if (x < ls.sternum[0]) { n++; if (y === -Infinity) bare++; }                       // below the neckline all of the trunk is covered
        if (y > -Infinity && skin > y) { through++; worst = Math.max(worst, skin - y); }
      }
      assert.equal(bare, 0, `${name(s)}, breath ${depth}: ${bare} of ${n} points of the trunk are bare`); assert.ok(n > 300, `${name(s)}: only ${n} points looked at`);
      assert.ok(through <= 1, `${name(s)}, breath ${depth}: skin through the gown at ${through} points, by up to ${(worst / mm).toFixed(1)} mm`);
    }
    const cloth = top(g), trunk = top(B, notArm(B)), notch = trunk(ls.neck[0] - 0.04, 0); assert.ok(notch > 0 && cloth(ls.neck[0] - 0.04, 0) === -Infinity, `${name(s)}: the neck is free`);
    assert.ok(cloth(ls.sternum[0], 0) > trunk(ls.sternum[0], 0) + 4 * mm, `${name(s)}: the breastbone is covered`);
    for (const k of ['rightArmIV', 'leftArm']) assert.ok(!(cloth(ls[k][0], ls[k][2]) > ls[k][1]), `${name(s)}: ${k} is free for a drip or a cuff`);
  }
});

test('the sheet: over the gown and the body, and the forearms and hands rest on it, whole', () => {
  for (const s of BODIES) {
    const { body: B, landmarks: ls, scale } = build(s), g = buildGown(B, ls, scale), over = buildDrape(B, ls, scale, g), trunk = top(B, notArm(B)), limb = top(B, arm(B)), mm = 1 / (1000 * scale), edge = ls.abdomen[0] + DRAPE.topAboveNavel / scale;
    const gown = top(tuckIn(g, over, scale)), step = 0.006;
    for (const [what, m, under] of [['over the gown', over, (x, z) => Math.max(trunk(x, z), gown(x, z))], ['on the skin', buildDrape(B, ls, scale), trunk]]) {
      const sheet = top(m); let through = 0, n = 0, worst = 0, buried = 0; assert.ok([...m.pos, ...m.nrm].every(Number.isFinite), name(s));
      for (let x = ls.femoral[0] - 0.33 / scale; x < edge - 0.002; x += step) {
        for (let z = -0.39 / scale; z <= 0.39 / scale; z += step) { const y = sheet(x, z), low = under(x, z); if (limb(x, z) > trunk(x, z) || low < 5 * mm) continue; n++; if (low > y) { through++; worst = Math.max(worst, low - y); } }
        for (const side of [1, -1]) { let r = 0, at = 0; for (let z = 0.1; z < 0.46; z += 0.004) { const a = limb(x, z * side); if (a > r) { r = a; at = z * side; } } if (r > 0.02 && sheet(x, at) > r) buried++; }      // the top line of each forearm and hand
      }
      assert.ok(n > 3000 && through <= 1, `${name(s)}, ${what}: something shows through the sheet at ${through} of ${n} points, by up to ${(worst / mm).toFixed(1)} mm`);
      assert.ok(buried * step * scale < 0.03, `${name(s)}, ${what}: ${(buried * step * scale * 100).toFixed(1)} cm of an arm is lost under the sheet`);
      let open = 0; for (let k = 0; k < m.grid.nz; k++) { const q = (m.grid.K + k) * 3, y = Math.max(what === 'on the skin' ? -Infinity : gown(m.pos[q] + 0.002, m.pos[q + 2]), trunk(m.pos[q], m.pos[q + 2]), 0); if (limb(m.pos[q], m.pos[q + 2]) < y && m.pos[q + 1] > y + 6 * mm) open++; }
      assert.ok(open <= 2, `${name(s)}, ${what}: one can look in under the upper edge at ${open} of ${m.grid.nz} places`);
    }
    for (let v = 0; v < g.pos.length; v += 3) if (g.pos[v] < edge) assert.ok(g.pos[v + 1] <= Math.max(0, over.at(g.pos[v], g.pos[v + 2]) - 1.9 * mm), `${name(s)}: the end of the gown stays below the sheet`);
  }
});

test('cut: a mesh is cut along a line, not along its triangles', () => {
  const n = 9, pos = [], idx = [], d = []; for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { pos.push(i, 0, k); d.push(i * 0.8 + k * 0.6 - 3.37); }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const area = (m) => { let s = 0; for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map(j => m.idx[t + j] * 3); s += Math.abs((m.pos[b] - m.pos[a]) * (m.pos[c + 2] - m.pos[a + 2]) - (m.pos[c] - m.pos[a]) * (m.pos[b + 2] - m.pos[a + 2])) / 2; } return s; };
  const mesh = { pos, idx }, inside = cut(mesh, d, 0, Infinity, { pos: 3 }), band = cut(mesh, d, 0, 0.5, { pos: 3 }), rest = cut(mesh, d, 0.5, Infinity, { pos: 3 }), outside = cut(mesh, d.map(v => -v), 0, Infinity, { pos: 3 });
  assert.ok(Math.abs(area(inside) + area(outside) - 64) < 1e-4 && Math.abs(area(band) + area(rest) - area(inside)) < 1e-4, 'nothing is lost and nothing doubled');
  for (let i = 0; i < inside.pos.length; i += 3) assert.ok(inside.pos[i] * 0.8 + inside.pos[i + 2] * 0.6 - 3.37 > -1e-5, 'on the right side of the line');
});
