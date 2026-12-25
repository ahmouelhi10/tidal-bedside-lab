// The maths the vertex shader does and the JavaScript that repeats it for things attached to what the shader moves: the same
// question put to both (helpers/glsl.js runs the shader's own text).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glsl, axes } from './helpers/glsl.js';
import { hosePoint } from '../src/web/gl/hose.js';
import { skinMove } from '../src/web/gl/on-skin.js';
import { bendPoint } from '../src/web/bed.js';
import { bay } from './helpers/bay.js';

const near = (a, b, tol, what) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < tol), `${what}: shader ${a.map(v => v.toFixed(5))}, script ${b.map(v => v.toFixed(5))}`);
/** the same numbers every run */
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

test('a hose: the shader lays the tube exactly where hosePoint says', () => {
  const R = rng(7), v = (k = 1) => [0, 1, 2].map(() => (R() - 0.5) * k);
  const hoses = [...Array.from({ length: 12 }, (_, i) => ({ a: v(2), b: v(2), c: v(2), r: 0.002 + 0.01 * R(), rings: i % 3 ? 0 : 12 })),
    { a: [0, 1, 0], b: [0, 0.5, 0], c: [0, 0, 0], r: 0.004 }, { a: [0, 0, 0], b: [0.5, 0, 0], c: [1, 0, 0], r: 0.004 }, { a: [0, 1, 0], b: [0, 1, 0], c: [0.3, 0.2, 0.1], r: 0.004 }];
  for (const h of hoses) for (let k = 0; k < 8; k++) {
    const th = R() * 6.28, p = [Math.cos(th), R(), Math.sin(th)], n = { v: [p[0], 0, p[2]] }, q = hosePoint(h, p, n.v.slice());
    near(glsl('hoseP', { uHoseA: [...h.a, h.r], uHoseB: [...h.b, h.rings || 0], uHoseC: h.c })(p, n), q.p, 1e-9, 'point'); near(n.v, q.n, 1e-6, 'normal');
  }
});

test('the head of the bed: the shader turns a point as bendPoint does', () => {
  const R = rng(11), U = [0.31, 0.86, 0.52, 0], f = glsl('bendW', { uBend: U });
  for (let k = 0; k < 60; k++) { const p = [R() * 2.4 - 1.2, 0.4 + R(), R() * 1.8 - 0.9]; near(f(p, { v: [0, 1, 0] }), bendPoint(p, U), 1e-9, 'point ' + p.map(v => v.toFixed(2))); }
});

test('the chest: the shader breathes and compresses the skin as skinMove does', () => {
  const s = bay().scene, F = s.body.bFrame, m = s.body.b.meshes.body, o = { bFrame: F, breath: [0.011, 0.004, 0.007], cpr: [0.02, 0.006, 0.003, 0.005], compress: 0.05, compDir: [0, 0.98, 0.199] };
  const [L, Rt, A] = o.breath, U = { uBAxes: axes(F.axes), uBRef: F.ref, uCprRef: F.cprRef, uCompPt: F.compPt, uCpr: o.cpr, uTremor: [0, 0, 0, 0], uTime: 0, uCloth: 0, uBreath: [L, Rt, A, 0] };
  const breath = glsl('breathDisp', U), cpr = glsl('cprDisp', U); let n = 0;
  for (let v = 0; v < m.region.length; v += 17) {
    if (![3, 4, 6].includes(m.region[v]) || m.w[v * 2] < 0.05) continue;          // the trunk: what is stuck there
    const at = (D, k) => Array.from(D.subarray(v * k, v * k + k)), p = at(m.pos, 3), nn = at(m.nrm, 3), w = at(m.w, 2), press = { v: 0 }, d = cpr(p, nn, w[0], w[1], press), b = breath(p, nn, w[0]);
    if (Math.abs(p[2]) > F.cprRef[2] || p[0] > F.cprRef[0] - 0.03) continue;     // beyond the ribs the arms' own shake comes in, above the collar bones the head's rocking
    near([0, 1, 2].map(i => b[i] + d[i] - o.compDir[i] * o.compress * press.v), skinMove({ p, n: nn, w }, o), 1e-6, 'vertex ' + v); n++;
  }
  assert.ok(n > 40, `${n} points of the trunk compared`);
});
