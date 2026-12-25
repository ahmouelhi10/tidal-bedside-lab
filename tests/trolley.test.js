// The bed (src/web/gl/trolley.js, bedding.js) and how the scene draws it: every part where a trolley's is and held by another,
// nothing in the patient's way, a back section that turns as one rigid piece, and a pillow the head really lies in.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { armBoard, deckBack, TROLLEY as T, trolleyMesh } from '../src/web/gl/trolley.js';
import { MATTRESS, mattressMesh, PILLOW, pillowMesh, undersideOf } from '../src/web/gl/bedding.js';
import { pipe, roundBox, rounded } from '../src/web/gl/geometry.js';
import { localToWorld } from '../src/web/gl/body.js';
import { bendPoint, HEAD_UP_RAD } from '../src/web/bed.js';
import { Patient } from '../src/engine/patient.js';
import { bay } from './helpers/bay.js';

const at = (a, v) => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]], points = (m) => Array.from({ length: m.pos.length / 3 }, (_, v) => at(m.pos, v));
const bounds = (P) => [0, 1, 2].map(k => [Math.min(...P.map(p => p[k])), Math.max(...P.map(p => p[k]))]);
const BODIES = [{ sex: 'F', heightCm: 145, weightKg: 45 }, { sex: 'F', heightCm: 160, weightKg: 120 }, { sex: 'M', heightCm: 176, weightKg: 78 }, { sex: 'M', heightCm: 172, weightKg: 135 }, { sex: 'M', heightCm: 205, weightKg: 110 }];
const who = (s) => `${s.sex} ${s.heightCm} cm ${s.weightKg} kg`;

test('well formed: unit normals, real colours, and every face turned outward', () => {
  const all = { trolley: trolleyMesh(1), back: deckBack(1), board: armBoard(), mattress: mattressMesh(), pillow: pillowMesh(), pipe: pipe(rounded([[0, 0, 0], [1, 0, 0], [1, 1, 0]], 0.2), 0.05), box: roundBox(1, 0.4, 0.3, 0.1, 3, [-0.2, 0.1]) };
  for (const [name, m] of Object.entries(all)) {
    const n = m.pos.length / 3; assert.ok(m.nrm.length === n * 3 && m.w.length === n * 2 && m.idx.length % 3 === 0 && Math.max(...m.idx) < n, name); assert.ok([...m.pos, ...m.nrm].every(Number.isFinite), `${name}: no NaN`);
    for (let v = 0; v < n; v++) assert.ok(Math.abs(Math.hypot(...at(m.nrm, v)) - 1) < 1e-3, `${name}: unit normals`);
    if (m.tint) assert.ok(m.tint.length === n * 3 && m.tint.every(c => c > 0.05 && c <= 1), `${name}: a real colour on every vertex, never black`);
    let wrong = 0, faces = 0; for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => at(m.pos, m.idx[t + k])), u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (Math.hypot(...N) < 1e-9) continue; faces++; const k = [0, 1, 2].map(j => at(m.nrm, m.idx[t + j])).reduce((s, q) => s + N[0] * q[0] + N[1] * q[1] + N[2] * q[2], 0); if (k < 0) wrong++; }
    assert.ok(wrong <= faces * 0.002, `${name}: ${wrong} of ${faces} faces are inside out`);
  }
  assert.ok(all.trolley.pos.length / 3 + all.back.pos.length / 3 < 4500, 'small enough for a phone');
});

test('the deck carries the whole mattress and hardly shows past it; the castors stand on the floor', () => {
  for (const hinge of [0.05, T.hinge, 0.38]) {                                       // it opens at the patient's hips, wherever they are
    const [x, y, z] = bounds(points(trolleyMesh(1, hinge))), isDeck = (m) => bounds(points(m).filter((p, v) => Math.abs(m.tint[v * 3] - T.colors.deck[0]) < 1e-3 && Math.abs(m.tint[v * 3 + 2] - T.colors.deck[2]) < 1e-3)), f = isDeck(trolleyMesh(1, hinge)), b = isDeck(deckBack(1, hinge));
    assert.ok(Math.abs(f[0][1] - hinge) < 1e-6 && Math.abs(b[0][0] - hinge) < 1e-6, 'the back section starts where the fixed deck stops'); assert.ok(Math.abs(f[1][1]) < 1e-6 && Math.abs(b[1][1]) < 1e-6, 'both tops at y = 0, under the mattress');
    for (const past of [-MATTRESS.len / 2 - f[0][0], b[0][1] - MATTRESS.len / 2, T.wide / 2 - MATTRESS.wide / 2 - 0.03]) assert.ok(past >= 0 && past < 0.02, `the deck shows ${(past * 100).toFixed(1)} cm past the mattress`);
    assert.ok(Math.abs(y[0] - T.floor) < 0.002, `the wheels end ${((y[0] - T.floor) * 100).toFixed(1)} cm from the floor`); assert.ok(z[1] <= T.wide / 2 + 0.01 && z[0] >= -T.wide / 2 - 0.01, 'nothing sticks out sideways'); assert.ok(x[0] > -1.13 && x[1] < 1.08);
  }
});

test('every part is held by another one: nothing hangs in the air', () => {
  for (const [name, m] of Object.entries({ trolley: trolleyMesh(1), back: deckBack(1), board: armBoard() })) {
    // the separate parts (a part shares no vertex with the next; the faces of one box touch at the same points), then which of them touch
    const n = m.pos.length / 3, up = Array.from({ length: n }, (_, v) => v), root = (v) => { while (up[v] !== v) v = up[v] = up[up[v]]; return v; }, seen = new Map();
    for (let t = 0; t < m.idx.length; t += 3) { up[root(m.idx[t + 1])] = root(m.idx[t]); up[root(m.idx[t + 2])] = root(m.idx[t]); }
    for (let v = 0; v < n; v++) { const k = at(m.pos, v).map(x => Math.round(x * 1e5)).join(); if (seen.has(k)) up[root(v)] = root(seen.get(k)); else seen.set(k, v); }
    const parts = new Map(); for (let v = 0; v < n; v++) { const r = root(v); if (!parts.has(r)) parts.set(r, []); parts.get(r).push(at(m.pos, v)); }
    const B = [...parts.values()].map(bounds), link = B.map((_, i) => i), top = (i) => { while (link[i] !== i) i = link[i]; return i; };
    for (let i = 0; i < B.length; i++) for (let j = 0; j < i; j++) if ([0, 1, 2].every(k => B[i][k][0] <= B[j][k][1] + 0.002 && B[j][k][0] <= B[i][k][1] + 0.002)) link[top(i)] = top(j);
    const loose = new Set(B.map((_, i) => top(i))); assert.equal(loose.size, 1, `${name}: ${loose.size - 1} group(s) of parts touch nothing, one at ${[...loose].map(i => B[i].map(r => ((r[0] + r[1]) / 2).toFixed(2)).join(', '))[1]}`);
  }
});

test('nothing rises through the mattress, and the near side is left clear, whichever side that is', () => {
  for (const near of [1, -1]) {
    const P = [...points(trolleyMesh(near)), ...points(deckBack(near))], far = P.filter(p => p[1] > 0.05); assert.ok(Math.max(...far.map(p => p[1])) > 0.2, 'the far rails are up');
    for (const p of far) assert.ok(p[2] * near < -MATTRESS.wide / 2 - 0.005 || p[0] < -T.len / 2 + 0.01, `a part at ${p.map(x => x.toFixed(2))} is in the patient's place, or in the team's way`);
  }
});

test("the patient's right arm goes out on its board through the gap between the far rails", () => {
  for (const s of BODIES) {
    const { scene } = bay(s), m = scene.body.b.meshes.body, x = []; for (let v = 0; v < m.region.length; v++) if (m.region[v] === 5) { const p = localToWorld(scene.body.M, at(m.pos, v)); if (p[2] < -T.railZ + 0.03 && p[2] > -T.railZ - 0.03 && p[1] < 0.86 + T.up[1]) x.push(p[0]); }
    assert.ok(x.length > 20, who(s)); assert.ok(Math.min(...x) > MATTRESS.x + T.footRail[1] + 0.02 && Math.max(...x) < MATTRESS.x + T.headRail[0] - 0.02, `${who(s)}: the arm crosses the rails at x ${Math.min(...x).toFixed(2)} to ${Math.max(...x).toFixed(2)}`);
  }
});

test('head of the bed raised: the back section turns as one piece, with both its rails, and the mattress lies on it', () => {
  for (const s of BODIES) {
    const { scene, frame } = bay(s), p = new Patient({ sex: 'M', age: 50, heightCm: 172, weightKg: 78 }, 5), flat = frame(p), bedParts = ['trolley', 'deckBack', 'mattress', 'pillow', 'armBoard']; for (const k of bedParts) assert.equal(flat.filter(d => d.mesh === k).length, 1, `${k} is one draw call`);
    p.dispatch({ type: 'position.set', headUp: true }); scene.bedAnim.a = null; const up = frame(p), back = up.find(d => d.mesh === 'deckBack'), fixed = up.find(d => d.mesh === 'trolley'), mat = up.find(d => d.mesh === 'mattress');
    assert.ok(back.bend === null && fixed.bend === null && mat.bend, 'steel does not bend, the mattress does'); assert.ok(Math.abs(Math.atan2(back.M[1], back.M[0]) - HEAD_UP_RAD) < 1e-6 && Math.abs(Math.hypot(back.M[0], back.M[1]) - 1) < 1e-6, 'turned by the angle of the bed, not stretched');
    const hinge = scene.hingeX, inv = (p) => { const d = [p[0] - back.M[12], p[1] - back.M[13]]; return [back.M[0] * d[0] + back.M[1] * d[1], back.M[4] * d[0] + back.M[5] * d[1], p[2]]; };     // a point of the bay, seen from the back section
    let n = 0; for (const p of points(mattressMesh())) { const w = localToWorld(mat.M, p); if (p[1] > -MATTRESS.thick / 2 + 1e-4 || w[0] < hinge + 0.13) continue; n++; const q = inv(bendPoint(w, mat.bend)); assert.ok(Math.abs(q[1]) < 0.002 && q[0] < T.len / 2, `${who(s)}: the mattress is ${(q[1] * 1000).toFixed(0)} mm off the deck at ${q[0].toFixed(2)}`); }
    assert.ok(n >= 12, `only ${n} points compared`); const low = Math.min(...points(deckBack(1)).filter(p => p[0] > 0.5).map(p => localToWorld(back.M, p)[1])); assert.ok(low > 0.86 - MATTRESS.thick + T.down[0], 'the folded rail goes up with it');
  }
});

test('the head lies in the pillow at every weight: touching it, never through it', () => {
  for (const s of BODIES) {
    const { scene, frame } = bay(s), d = frame(new Patient({ sex: 'M', age: 50, heightCm: 172, weightKg: 78 }, 5)).find(q => q.mesh === 'pillow'), under = undersideOf(scene.body.b.meshes.body, scene.body.b.scale), m = pillowMesh(under), half = m.pos.length / 6; let gap = Infinity, thick = 0;
    for (let v = 0; v < half; v++) { const p = at(m.pos, v), u = under(p[0] - PILLOW.back, p[2]); thick = Math.max(thick, p[1]); if (u > 0.02 && u < Infinity) gap = Math.min(gap, u - p[1]); }
    assert.ok(gap > -0.001 && gap < 0.004, `${who(s)}: ${(gap * 1000).toFixed(1)} mm between head and pillow`); assert.ok(thick > 0.07 && thick < 0.2, `${who(s)}: a pillow ${(thick * 100).toFixed(0)} cm thick`);
    const w = bounds(points(m).map(p => localToWorld(d.M, p))); assert.ok(w[1][0] >= 0.86 && w[0][1] < MATTRESS.x + MATTRESS.len / 2 + 0.03, 'on the mattress, not over its end');
  }
  assert.ok(Math.max(...points(pillowMesh()).map(p => p[1])) <= 0.0525, 'without a measured head (the stand-in body): a thin pillow');
});
