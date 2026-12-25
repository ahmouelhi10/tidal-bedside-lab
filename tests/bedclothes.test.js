// The gown and the sheet as they are drawn, over a whole breath, on bodies from the lightest to the heaviest the simulator accepts.
// The real scene draws each frame (helpers/bay.js) and its points are moved as the vertex shader moves them, so what is looked at
// here is what the screen shows: from wherever the camera stands no skin comes through a cloth, the gown stays under the sheet,
// one cannot look in under the edge of the sheet, which rises evenly, and the arm lies on top of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Patient } from '../src/engine/patient.js';
import { breathPose } from '../src/web/breathing.js';
import { DRAPE } from '../src/web/gl/drape.js';
import { skinMove } from '../src/web/gl/on-skin.js';
import { bay } from './helpers/bay.js';
import { axes, glsl } from './helpers/glsl.js';
import { top } from './helpers/mesh.js';

const F = (weightKg, heightCm = 163, age = 45) => ({ sex: 'F', age, heightCm, weightKg }), M = (weightKg, heightCm = 175, age = 45) => ({ sex: 'M', age, heightCm, weightKg });
const BODIES = [F(35, 150, 80), M(67, 210), F(65), M(135, 172, 41), M(160), F(150, 160, 50), F(168, 161, 20), F(250, 197), M(250, 210)];   // BMI 15 to 65; 135 kg is the heaviest of the cases
const name = (s) => `${s.sex} ${s.heightCm} cm ${s.weightKg} kg`, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a); return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], step = (lo, hi, x) => { const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/** A mesh with every point where the vertex shader puts it when it is drawn with these options (its breathing; nothing else moves here).
 *  Every fiftieth point is put to the shader itself: a cloth goes straight up, and forgetting that once hid what this file looks for. */
function breathed(m, o) {
  const [cr, an, lf] = axes(o.bFrame.axes), [xiphoid, , mid] = o.bFrame.ref, [L, R, A] = o.breath, pos = Float32Array.from(m.pos), way = m.skin || m.nrm; let n = 0;
  const shader = glsl('breathDisp', { uBAxes: [cr, an, lf], uBRef: o.bFrame.ref, uCloth: o.cloth ? 1 : 0, uBreath: [L, R, A, 0] });
  for (let v = 0; v < m.w.length / 2; v++) {
    const w = m.w[v * 2]; if (!(w > 0)) continue; const p = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]], dir = [way[v * 3], way[v * 3 + 1], way[v * 3 + 2]], chest = step(xiphoid - 0.1, xiphoid + 0.05, dot(p, cr));
    const d = o.cloth ? an.map(c => c * w * (chest * (R + (L - R) * step(-0.04, 0.04, dot(p, lf) - mid)) + (1 - chest) * A)) : skinMove({ p, n: dir, w: [w, 0] }, { breath: o.breath, bFrame: o.bFrame });
    if (n++ % 50 === 0) assert.ok(shader(p, dir, w).every((c, i) => Math.abs(c - d[i]) < 1e-6), 'this file moves a point as the shader does');
    for (let c = 0; c < 3; c++) pos[v * 3 + c] += d[c];
  }
  return { ...m, pos };
}

const VIEWS = { above: [0, 1, 0], 'the left': [0, 1, 1], 'low on the left': [0, 0.35, 1], 'the right': [0, 1, -1], 'the head end': [0.6, 0.37, 0.7] }, PX = 0.003, W = 467;   // the last is how the head view of scene.js looks at the edge of the sheet: from as low as the app goes
/** What a camera far away in direction d sees of a mesh, round the point c: per pixel (px wide) how near the surface is (Z), which triangle it is (T) and how far up the bed the point lies (along). */
function seen(m, d, c = [-0.45, 0.15, 0], px = PX) {
  const U = unit(cross(Math.abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], d)), V = cross(d, U), P = m.pos, I = m.idx, n = P.length / 3, u = new Float32Array(n), v = new Float32Array(n), w = new Float32Array(n), Z = new Float32Array(W * W).fill(-1e9), T = new Int32Array(W * W).fill(-1);
  for (let i = 0; i < n; i++) { const p = [P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]]; u[i] = dot(p, U) / px + W / 2; v[i] = dot(p, V) / px + W / 2; w[i] = dot(p, d); }
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], e = I[t + 2], x0 = Math.max(0, Math.ceil(Math.min(u[a], u[b], u[e]))), x1 = Math.min(W - 1, Math.floor(Math.max(u[a], u[b], u[e]))), y0 = Math.max(0, Math.ceil(Math.min(v[a], v[b], v[e]))), y1 = Math.min(W - 1, Math.floor(Math.max(v[a], v[b], v[e]))), det = (v[b] - v[e]) * (u[a] - u[e]) + (u[e] - u[b]) * (v[a] - v[e]); if (Math.abs(det) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = ((v[b] - v[e]) * (x - u[e]) + (u[e] - u[b]) * (y - v[e])) / det, l = ((v[e] - v[a]) * (x - u[e]) + (u[a] - u[e]) * (y - v[e])) / det, r = 1 - k - l; if (k < -1e-5 || l < -1e-5 || r < -1e-5) continue;
      const z = k * w[a] + l * w[b] + r * w[e], q = y * W + x; if (z > Z[q]) { Z[q] = z; T[q] = t; }
    }
  }
  return { Z, T, along: (q) => (U[0] * (q % W - W / 2) + V[0] * (Math.floor(q / W) - W / 2)) * px + d[0] * Z[q] + c[0] };
}

/** One patient in the scene: at(moment, bare) gives the meshes of a frame of their deepest breath. moment: how much of it is in, 0 to 1;
 *  FALLING, when they breathe out and the sheet settles behind them, furthest from the body; or BLOCKED, the top of it with a high spinal
 *  block, when the chest stands still and the belly moves alone and further. bare: the chest uncovered, so no gown. */
const FALLING = 'falling', BLOCKED = 'blocked', when = (m) => (m === FALLING ? 'as the breath falls' : m === BLOCKED ? 'at the top of a sigh with a high spinal block' : m === 0 ? 'at rest' : m === 1 ? 'at the top of a sigh' : `with ${m * 100} % of a sigh in`);
function dressed(s) {
  const { scene, frame } = bay(s), p = new Patient(s, 7); let deepest = 0, peak = 0;                 // the deepest breath this patient takes in some minutes: a sigh
  for (let c = 0; c < 400; c++) for (const u of [0.35, 0.4, 0.45]) { const b = breathPose(p, c + u); if (b.A > deepest) { deepest = b.A; peak = c + u; } }
  const at = (moment, bare = false) => {
    p.neuraxial.seg = moment === BLOCKED ? 4 : 31; let u = peak; if (moment < 1) for (u = Math.floor(peak); breathPose(p, u).A < moment * deepest; u += 0.002);   // on the way in
    p.flags.padsOn = bare; scene.sheetB = null; scene.breathPh = u * 2 * Math.PI; let list = frame(p, 0); const get = (k) => list.find(x => x.mesh === k), sheet = bare ? 'sheetBare' : 'sheet', gap = () => get(sheet).o.breath[2] - get('body').o.breath[2];
    if (moment === FALLING) for (let last = gap(); ; last = gap()) { const before = list; list = frame(p, 1 / 60); if (gap() < last) { list = before; break; } }
    return Object.fromEntries([['body', 'body'], ['gown', 'gown'], ['sheet', sheet]].map(([k, q]) => [k, get(q) && breathed(get(q).g.ref, get(q).o)]));
  };
  const { scale, landmarks: marks, meshes } = scene.body.b; return { at, scale, marks, meshes, edge: marks.abdomen[0] + DRAPE.topAboveNavel / scale };
}
const all = BODIES.map(s => ({ s, ...dressed(s) }));

test('from no side does skin show through the gown or the sheet, whatever the breath', () => {
  for (const { s, at, scale, marks, meshes, edge } of all) {
    const { body: B, gown: G } = meshes, L = (m) => m / scale, n = B.region.length, low = marks.femoral[0] - L(DRAPE.belowGroin), covered = new Uint8Array(n), under = new Uint8Array(n);
    for (let v = 0; v < n; v++) {
      const x = B.pos[v * 3], z = B.pos[v * 3 + 2]; if (B.region[v] === 5 || B.region[v] === 1) continue;                    // the trunk and the legs
      covered[v] = [...Array(8).keys()].every(i => G.at(x + L(0.03) * Math.cos(i * Math.PI / 4), z + L(0.03) * Math.sin(i * Math.PI / 4)) > 0) ? 1 : 0;   // well inside the outline of the gown: past its neck one may look in
      under[v] = x < edge - L(0.012) && x > low + L(0.012) && Math.abs(z) < L(DRAPE.halfWidth) ? 1 : 0;
    }
    for (const [moment, bare] of [[0, false], [1, false], [FALLING, false], [BLOCKED, false], [1, true]]) {
      const now = at(moment, bare); assert.equal(!!now.gown, !bare);
      for (const [from, v] of Object.entries(VIEWS)) {
        let gown = 0, sheet = 0; const d = unit(v), skin = seen(now.body, d), worn = now.gown && seen(now.gown, d), g = worn?.Z, c = seen(now.sheet, d).Z, is = (mask, t) => mask[B.idx[t]] && mask[B.idx[t + 1]] && mask[B.idx[t + 2]], through = (e) => e > 0.0003 && e < 0.015;   // further in front than that is a look past an edge
        for (let q = 0; q < W * W; q++) {
          const t = skin.T[q], z = skin.Z[q]; if (t < 0) continue; const gz = g ? g[q] : -1e9;
          if (is(covered, t) && c[q] < z && gz > -1e8 && through(z - gz)) gown++; if (is(under, t) && gz < z && c[q] > -1e8 && through(z - c[q])) sheet++;
        }
        const cm2 = (k) => `${(k * (PX * scale * 100) ** 2).toFixed(1)} cm2`, who = `${name(s)}, ${when(moment)}${bare ? ', the chest uncovered' : ''}, seen from ${from}`;
        assert.equal(gown, 0, `${who}: ${cm2(gown)} of skin through the gown`); assert.equal(sheet, 0, `${who}: ${cm2(sheet)} of skin through the sheet`);
      }
    }
  }
});

test('the end of the gown stays under the sheet all through a breath', () => {
  for (const { s, at, scale, edge } of all) for (const moment of [0, 0.15, 0.35, 0.6, 0.8, 1, FALLING, BLOCKED]) {
    const { gown: g, sheet } = at(moment), over = top(sheet), I = g.idx; let n = 0, worst = 0;
    for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[1 / 3, 1 / 3], [0.8, 0.1], [0.1, 0.8], [0.1, 0.1]]) {
      const q = [0, 1, 2].map(c => a * g.pos[I[t] * 3 + c] + b * g.pos[I[t + 1] * 3 + c] + (1 - a - b) * g.pos[I[t + 2] * 3 + c]); if (q[0] > edge - 0.001) continue;
      const y = over(q[0], q[2]); n++; if (y > -Infinity) worst = Math.max(worst, (q[1] - y) * scale);
    }
    assert.ok(n > 100 && worst < 0.0005, `${name(s)}, ${when(moment)}: the gown is ${(worst * 1000).toFixed(1)} mm above the sheet`);
  }
});

test('the sheet rises evenly: at the top of a sigh nothing hangs back between its two sides', () => {
  for (const { s, at, scale, meshes } of all) {
    const low = at(0).sheet, high = at(1).sheet, { cols, K, nz } = meshes.sheet.grid; let worst = 0;
    for (let row = 1; row < 13; row++) {                                       // across the bed, from the edge down over the belly
      const up = Array.from({ length: nz }, (_, q) => { const v = (row * cols + K + q) * 3 + 1; return (high.pos[v] - low.pos[v]) * scale; });
      for (let q = 4; q < nz - 4; q++) worst = Math.max(worst, Math.min(Math.max(...up.slice(q - 4, q)), Math.max(...up.slice(q + 1, q + 5))) - up[q]);
    }
    assert.ok(worst < 0.002, `${name(s)}: a point of the sheet rises ${(worst * 1000).toFixed(1)} mm less than the cloth on both sides of it`);
  }
});

test('the edge of the sheet stays closed on the gown, whatever the breath: close to, no skin shows along it and one does not look in under it', () => {
  const CLOSE = { 'the head end': VIEWS['the head end'], 'above the head': [0.77, 0.64, 0], 'the left shoulder': [0.38, 0.64, 0.66], 'the right shoulder': [0.38, 0.64, -0.66] }, px = 0.0015;
  for (const { s, at, scale, marks, meshes, edge } of all) for (const moment of [0, 1, FALLING, BLOCKED]) {
    const B = meshes.body, now = at(moment), here = [edge, marks.abdomen[1] - 0.05, 0], beside = (t) => [0, 1, 2].every(k => { const v = B.idx[t + k], x = B.pos[v * 3]; return B.region[v] !== 5 && x > edge - 0.03 / scale && x < edge + 0.04 / scale && B.pos[v * 3 + 1] > 0.03 / scale; });
    for (const [from, v] of Object.entries(CLOSE)) {
      const d = unit(v), g = seen(now.gown, d, here, px), skin = seen(now.body, d, here, px), c = seen(now.sheet, d, here, px).Z; let n = 0, far = 0, open = 0;
      for (let q = 0; q < W * W; q++) {
        if (g.T[q] >= 0 && g.Z[q] > c[q] && g.Z[q] > skin.Z[q]) { n++; far = Math.max(far, (edge - g.along(q)) * scale); }
        if (skin.T[q] >= 0 && skin.Z[q] > c[q] && skin.Z[q] > g.Z[q] && beside(skin.T[q])) open++;
      }
      const who = `${name(s)}, ${when(moment)}, seen from ${from}`; assert.equal(open, 0, `${who}: ${(open * (px * scale * 1000) ** 2).toFixed(0)} mm2 of bare skin along the edge of the sheet`);
      assert.ok(n > 1000 && far < 0.005, `${who}: one looks in ${(far * 1000).toFixed(0)} mm under the edge of the sheet`);
    }
  }
});

test('the forearm and the hand lie on the sheet, whatever the breath', () => {
  for (const { s, at, meshes, edge } of all) for (const moment of [0, 1, FALLING]) for (const from of ['low on the left', 'the head end']) {
    const B = meshes.body, now = at(moment), d = unit(VIEWS[from]), skin = seen(now.body, d), over = seen(now.sheet, d).Z, arm = (t) => [0, 1, 2].every(k => { const v = B.idx[t + k]; return B.region[v] === 5 && B.pos[v * 3 + 2] > 0 && B.pos[v * 3] < edge - 0.01; }); let n = 0, lost = 0;
    for (let q = 0; q < W * W; q++) if (skin.T[q] >= 0 && arm(skin.T[q])) { n++; if (over[q] > skin.Z[q] + 0.001) lost++; }
    const most = s.weightKg / (s.heightCm / 100) ** 2 > 57 ? 0.3 : 0.01;     // the heaviest: the thigh bulges out over the thumb side of the hand, and the sheet hangs down from it
    assert.ok(n > 500 && lost / n < most, `${name(s)}, ${when(moment)}, seen from ${from}: ${(lost / n * 100).toFixed(0)} % of the forearm and hand is under the sheet`);
  }
});
