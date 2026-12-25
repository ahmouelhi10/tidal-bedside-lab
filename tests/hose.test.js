// Cables, giving sets and breathing limbs (src/web/gl/hose.js): one smooth tube each instead of a string of cylinders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tube, hosePoint, bakeHose } from '../src/web/gl/hose.js';

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), len = (a) => Math.sqrt(dot(a, a));
const curve = ({ a, b, c }, t) => a.map((_, i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i]);
const HOSES = {
  'an IV line': { a: [0.5, 1, -0.4], b: [0.55, 1.25, -0.6], c: [0.07, 1.25, -0.8], r: 0.0025 }, 'a drain hanging straight down': { a: [0, 1, 0], b: [0, 0.6, 0], c: [0, 0.2, 0], r: 0.004 },
  'a straight run along the bed': { a: [0, 0.9, 0.4], b: [0.5, 0.9, 0.4], c: [1, 0.9, 0.4], r: 0.004 }, 'a sharp bend': { a: [0.93, 0.87, 0.38], b: [1.04, 0.88, 0.38], c: [1.04, 0.73, 0.38], r: 0.0042 },
};

test('every ring of the tube is round, of the right radius, around the curve, with normals pointing straight out', () => {
  for (const [name, h] of Object.entries(HOSES)) for (let i = 0; i <= 12; i++) for (let j = 0; j < 8; j++) {
    const t = i / 12, th = j / 8 * Math.PI * 2, q = hosePoint(h, [Math.cos(th), t, Math.sin(th)], [Math.cos(th), 0, Math.sin(th)]), d = sub(q.p, curve(h, t));
    assert.ok(Math.abs(len(d) - h.r) < 1e-9, `${name}: ${(len(d) * 1000).toFixed(3)} mm from the middle`); assert.ok(Math.abs(len(q.n) - 1) < 1e-9 && dot(q.n, d) / h.r > 0.999999, `${name}: normal out`);
  }
});

test('the tube does not twist on the way: a line drawn along it stays on the same side', () => {
  for (const [name, h] of Object.entries(HOSES)) { let last = null; for (let i = 0; i <= 40; i++) { const q = hosePoint(h, [1, i / 40, 0], [1, 0, 0]), d = sub(q.p, curve(h, i / 40)).map(v => v / h.r); if (last) assert.ok(dot(d, last) > 0.95, `${name}: turned at ${i}/40`); last = d; } }
});

test('corrugated tubing: the rings stand out by a few per cent, no more', () => {
  const h = { a: [0, 0, 0], b: [0.4, 0.4, 0], c: [1, 0, 0], r: 0.011, rings: 40 }; let lo = 1, hi = 0;
  for (let i = 0; i <= 400; i++) { const q = hosePoint(h, [1, i / 400, 0], [1, 0, 0]), d = len(sub(q.p, curve(h, i / 400))); lo = Math.min(lo, d); hi = Math.max(hi, d); assert.ok(Math.abs(len(q.n) - 1) < 1e-9); }
  assert.ok(lo > 0.010 && hi < 0.012 && hi - lo > 0.001, `${(lo * 1000).toFixed(1)} to ${(hi * 1000).toFixed(1)} mm`);
});

test('the mesh is closed and faces outward, straight or baked along a curve', () => {
  for (const m of [tube(24, 10), bakeHose(HOSES['an IV line']), bakeHose(HOSES['a sharp bend'], 24, 10)]) {
    const at = (i) => Array.from(m.pos.subarray(i * 3, i * 3 + 3)), key = (p) => p.map(v => Math.round(v * 1e6)).join(), edges = new Map(); let vol = 0;
    for (let t = 0; t < m.idx.length; t += 3) {
      const T = [0, 1, 2].map(k => at(m.idx[t + k])); vol += (T[0][0] * (T[1][1] * T[2][2] - T[1][2] * T[2][1]) + T[0][1] * (T[1][2] * T[2][0] - T[1][0] * T[2][2]) + T[0][2] * (T[1][0] * T[2][1] - T[1][1] * T[2][0])) / 6;
      for (let k = 0; k < 3; k++) { const a = key(T[k]), b = key(T[(k + 1) % 3]); if (a === b) continue; const e = a < b ? a + '|' + b : b + '|' + a; edges.set(e, (edges.get(e) || 0) + (a < b ? 1 : -1)); }
    }
    assert.ok(vol > 0, 'outward'); assert.ok([...edges.values()].every(v => v === 0), 'closed');
  }
});
