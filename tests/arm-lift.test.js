// The left arm on its way up to the face (an agitated patient, or one waking with a tube in: wake-anim.js), on bodies from the lightest to
// the heaviest the simulator accepts. The real scene draws each frame (helpers/bay.js) and its points are moved as the vertex shader moves
// them, with the numbers the renderer sent it: the hand gets to the mouth and the forearm stays out of the chest, the skin of the shoulder
// stays whole, and the gown and its sleeve cover it all the way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Patient } from '../src/engine/patient.js';
import { movePoint } from '../src/web/wake-anim.js';
import { GOWN, armOf } from '../src/web/gl/drape.js';
import { bay } from './helpers/bay.js';
import { axes, glsl } from './helpers/glsl.js';
import { look, top } from './helpers/mesh.js';

const F = (weightKg, heightCm = 163, age = 45) => ({ sex: 'F', age, heightCm, weightKg }), M = (weightKg, heightCm = 175, age = 45) => ({ sex: 'M', age, heightCm, weightKg });
const BODIES = [F(35, 150, 80), M(67, 210), F(65), M(135, 172, 41), F(150, 160, 50), F(127, 140), F(250, 197), M(250, 210)];   // BMI 15 to 65; 135 kg is the heaviest of the cases
const name = (s) => `${s.sex} ${s.heightCm} cm ${s.weightKg} kg`, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), unit = (a) => { const l = Math.hypot(...a); return a.map(v => v / l); };
const VIEWS = { above: [0, 1, 0], 'the left': [0, 1, 1], 'the usual camera': [0.35, 0.55, 0.8], 'the head end': [0.6, 0.37, 0.7], 'the foot end': [-0.6, 0.5, 0.7] }, W = 420, PX = 0.0018;

/** One patient in the scene, the arm held part of the way up: at(part) gives every mesh of the patient in that frame as it is on the screen. */
function lifting(s) {
  const { scene, frame } = bay(s), p = new Patient(s, 7), r = scene.r, four = r._4.bind(r), draw = r.draw.bind(r), sent = new Map(); let face = null;
  r._4 = (u, ...v) => { if (u === r.u.uFace) face = v; return four(u, ...v); };
  r.draw = (g, m, o) => { face = null; const out = draw(g, m, o); if (r.mode === 'main') sent.set(g, face); return out; };
  const { scale, landmarks: marks, meshes } = scene.body.b;
  const at = (part) => {
    scene.wakeAnim.update = () => ({ move: [0, ...scene.body.bFrame.reach.map(a => a * part)], move2: [0, 0, 0, 0] }); const list = frame(p, 0), out = {};
    for (const [k, name] of [['body', 'body'], ['gown', 'gown'], ['sleeve', 'sleeve'], ['sheet', 'sheet']]) {
      const d = list.find(x => x.mesh === name), m = d.g.ref, f = d.o.bFrame, [a, b, c] = axes(f.axes), U = { axes: [a, b, c], ref: f.ref, cprRef: f.cprRef, arm: f.arm, armD: f.armD, armK: f.armK, leg: f.leg, ...d.o.move }, w = sent.get(d.g), pos = Float32Array.from(m.pos);
      const shader = glsl('moveP', { uMove: U.move, uMove2: U.move2, uBAxes: U.axes, uBRef: f.ref, uCprRef: f.cprRef, uArm: f.arm, uArmD: f.armD, uArmK: f.armK, uLeg: f.leg });
      for (let v = 0; v < pos.length / 3; v++) {
        const j = m.jw ? [m.jw[v * 3], m.jw[v * 3 + 1], m.jw[v * 3 + 2]] : [0, 0, 0], q = [0, 1, 2].map(c => m.pos[v * 3 + c] + (m.face || []).reduce((t, d, i) => t + (d && !(m.skin && !i) ? d[v * 3 + c] * w[i] : 0), 0)), to = j[0] ? movePoint(q, U, j) : q;
        if (j[0] && v % 97 === 0) assert.ok(shader(q, { v: [0, 1, 0] }, j, [0, 0, 0]).every((c, i) => Math.abs(c - to[i]) < 1e-6), 'this file moves a point as the shader does');
        pos.set(to, v * 3);
      }
      out[k] = { ...m, pos };
    }
    return out;
  };
  const B = meshes.body, arm = scene.body.bFrame.arm, D = scene.body.bFrame.armD, along = (v) => dot(sub([B.pos[v * 3], B.pos[v * 3 + 1], B.pos[v * 3 + 2]], arm.slice(0, 3)), D), left = (v) => B.region[v] === 5 && B.pos[v * 3 + 2] > marks.sternum[2];
  return { at, scale, marks, meshes, arm, along, left, L: (m) => m / scale };
}
const all = BODIES.map(s => ({ s, ...lifting(s) }));

test('the hand comes to the mouth, and on its way the forearm stays out of the body', () => {
  for (const { s, at, scale, marks, meshes, arm, along, left, L } of all) {
    const B = meshes.body, over = top(B, (...t) => !t.some(left), L(0.02)), fore = [...B.region.keys()].filter(v => left(v) && along(v) > arm[3] + L(0.03)), sunk = (P, v) => over(P[v * 3], P[v * 3 + 2]) - P[v * 3 + 1], rest = fore.map(v => sunk(B.pos, v));
    for (const part of [0.15, 0.3, 0.45, 0.6, 0.8, 1]) {
      const P = at(part).body.pos, inside = fore.filter((v, i) => sunk(P, v) > Math.max(0, rest[i]) + L(0.004)).length / fore.length;
      assert.ok(inside < 0.03, `${name(s)}, ${part * 100} % of the way: ${(inside * 100).toFixed(0)} % of the forearm and hand is inside the body`);
      if (part === 1) { const d = Math.min(...fore.map(v => Math.hypot(...sub([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], marks.airway)))) * scale; assert.ok(d < 0.05, `${name(s)}: the hand stops ${(d * 100).toFixed(1)} cm from the mouth`); }
    }
  }
});

test('the arm turns about the patient\'s own shoulder and elbow: the upper arm is a sixth to a fifth of the height', () => {
  for (const { s, arm, scale } of all) { const k = arm[3] * scale / (s.heightCm / 100); assert.ok(k > 0.15 && k < 0.2, `${name(s)}: ${(k * 100).toFixed(1)} % of the height`); }   // 18.6 % in Drillis & Contini's body segments
});

test('the skin of the shoulder stays whole while the arm lifts: nowhere does one see into the body', () => {
  for (const { s, at, scale, meshes, arm, L } of all) for (const part of [0.5, 0.75, 1]) {
    const now = at(part).body, c = [arm[0], arm[1], arm[2] - L(0.03)];
    for (const [from, v] of Object.entries(VIEWS)) {
      const { T, inside } = look({ pos: now.pos, idx: meshes.body.idx }, unit(v), c, L(PX), W); let n = 0;
      for (let q = 0; q < W * W; q++) if (T[q] >= 0 && inside[q] && Math.hypot(q % W - W / 2, Math.floor(q / W) - W / 2) * PX < 0.26) n++;
      const cm2 = n * (PX * 100) ** 2; assert.ok(cm2 < 6, `${name(s)}, ${part * 100} % of the way, seen from ${from}: ${cm2.toFixed(1)} cm2 of holes round the shoulder`);
    }
  }
});

test('the gown and its sleeve cover the shoulder, the side and the upper arm all the way', () => {
  for (const { s, at, meshes, arm, left, L, marks } of all) {
    const { body: B, gown: G } = meshes, n = B.region.length, covered = new Uint8Array(n), own = armOf(B, 1, L), down = (v) => dot(sub([B.pos[v * 3], B.pos[v * 3 + 1], B.pos[v * 3 + 2]], own.S), own.d);
    for (let v = 0; v < n; v++) {
      const x = B.pos[v * 3], z = B.pos[v * 3 + 2]; if (B.region[v] === 1 || B.region[v] === 8 || Math.hypot(x - marks.neck[0], z - marks.neck[2]) < L(GOWN.neck + 0.05)) continue;   // into the neck one may look
      covered[v] = B.region[v] === 5 ? left(v) && down(v) > 0 && down(v) < L(GOWN.sleeve - 0.045) : [...Array(8).keys()].every(i => G.at(x + L(0.03) * Math.cos(i * Math.PI / 4), z + L(0.03) * Math.sin(i * Math.PI / 4)) > 0) ? 1 : 0;
    }
    for (const part of [0, 0.02, 0.05, 0.12, 0.35, 0.6, 1]) {
      const now = at(part), parts = [now.body, now.gown, now.sheet, now.sleeve], m = { pos: new Float32Array(parts.reduce((t, q) => t + q.pos.length, 0)), idx: [] }; let from0 = 0; for (const q of parts) { m.pos.set(q.pos, from0); for (const i of q.idx) m.idx.push(i + from0 / 3); from0 += q.pos.length; }
      for (const [from, v] of Object.entries(VIEWS)) {
        const { T } = look(m, unit(v), [arm[0] - L(0.05), arm[1], arm[2] - L(0.05)], L(PX), W); let k = 0; for (const t of T) if (t >= 0 && t < B.idx.length && covered[m.idx[t]] && covered[m.idx[t + 1]] && covered[m.idx[t + 2]]) k++;
        const cm2 = k * (PX * 100) ** 2; assert.ok(cm2 < (from === 'the foot end' ? 4 : 2), `${name(s)}, ${part * 100} % of the way, seen from ${from}: ${cm2.toFixed(1)} cm2 of skin where the gown should be`);   // from the foot end one looks down into the sleeve
      }
    }
  }
});

test('a cloth that hangs further out is turned by the arm there, in the picture and in its shadow', () => {
  const src = readFileSync(new URL('../src/web/gl/renderer.js', import.meta.url), 'utf8'); assert.equal(src.match(/p \+= moveP\(f, mn, aJ, [^;]+\) - f;/g)?.length, 2, 'the point is moved from where it hangs (f), not from where it hung at rest (aPos): the sleeve let the shoulder through');
});

test('the sheet holds the gown: under it nothing moves with the arm', () => {
  for (const { s, meshes: { gown: G, sheet } } of all) { let most = 0; for (let v = 0; v < G.pos.length / 3; v++) if (G.pos[v * 3] < sheet.edge) most = Math.max(most, Math.hypot(G.off[v * 3], G.off[v * 3 + 1], G.off[v * 3 + 2])); assert.ok(most < 1e-6, `${name(s)}: ${most}`); }
});
