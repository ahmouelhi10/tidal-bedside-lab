// The camera during CPR (src/web/crew-view.js, scene.js): a guided step is framed from where its operator would stand, and the
// compressor stands there too. The picture was then taken from inside their gown, so nobody could see where the pads go.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { segDist, crewParts, eyeOf, freeSight, clearView, bodyInWay } from '../src/web/crew-view.js';
import { posture, rescuerFlex } from '../src/web/rescuer-anim.js';
import { mat4, vec3 } from '../src/web/gl/math.js';
import { Scene } from '../src/web/scene.js';

const PEOPLE = JSON.parse(readFileSync(new URL('../src/web/assets/rescuer.json', import.meta.url), 'utf8')).people;
const CP = [0.45, 1.13, 0];                                                                  // where the hands press (standard patient)
const PUSH = { role: 'push', hands: 1, lift: 0, base: [0, 0], fatigue: 0, effort: 0.3 };
const elbow = (m) => [0, (m.elbowL[1] + m.elbowR[1]) / 2, (m.elbowL[2] + m.elbowR[2]) / 2];
/** The compressor as scene.js places them: elbows above and behind the hands, on the patient's right (-z), leaning over the chest. */
function compressor(who = 'm', x = CP[0]) { const m = PEOPLE[who], e = elbow(m); return crewParts(m, rescuerFlex(m, posture(PUSH, 0.03, e[2] - m.hip[2], 0)), mat4.translation(x, CP[1] + 0.38 - e[1], CP[2] - 0.23 - e[2]), CP); }
/** The one with the bag, at the head, facing the feet. */
function bagger() { const m = PEOPLE.m, e = elbow(m); return crewParts(m, rescuerFlex(m, posture({ ...PUSH, base: [0.06, 0.2] }, 0, e[2] - m.hip[2], 0)), mat4.multiply(mat4.translation(0.95 + e[2], 0.25, -0.05), mat4.rotationY(-Math.PI / 2))); }
// the sites of the hands-on steps on the standard patient (world, skin normal) and the operator's eye, as in Scene.operatorEye
const SITES = {
  padRight: [[0.52, 1.12, -0.08], [0.49, 0.87, -0.04], [-0.12, 0.43, -0.5]], padLeft: [[0.43, 1.1, 0.14], [-0.2, 0.46, 0.86], [-0.12, 0.45, 0.5]],
  rightArmIV: [[0.4, 1.02, -0.34], [-0.07, 0.98, -0.16], [-0.12, 0.53, -0.32]], neck: [[0.67, 1.07, 0], [-0.14, 0.99, 0], [-0.04, 0.55, -0.22]],
  R_mal5: [[0.44, 1.03, -0.17], [-0.1, 0.15, -0.98], [-0.12, 0.52, -0.5]], R_mcl2: [[0.58, 1.13, -0.08], [0.3, 0.95, -0.05], [-0.12, 0.42, -0.5]],
  ijvR: [[0.63, 1.06, -0.03], [0.37, 0.91, -0.18], [0.12, 0.5, -0.38]], ioR: [[-0.45, 1, -0.14], [-0.13, 0.97, 0.2], [-0.12, 0.55, -0.5]],
  airway: [[0.75, 1.14, 0], [-0.53, 0.85, 0], [0.5, 0.34, 0.05]],
};
const framing = (k, dist = 0.7) => { const [p, , d] = SITES[k], L = Math.hypot(...d); return { yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(d[1] / L), dist: Math.min(dist, L), target: p }; };
const PHONE = 1.385;                                                                         // how much further back an upright phone stands

test('distance between two lines: side by side, crossing, end to end, a point', () => {
  assert.equal(segDist([0, 0, 0], [1, 0, 0], [0, 2, 0], [1, 2, 0]), 2);
  assert.equal(segDist([0, 0, 0], [1, 0, 0], [0.5, -1, 0], [0.5, 1, 0]), 0);
  assert.ok(Math.abs(segDist([0, 0, 0], [1, 0, 0], [2, 1, 0], [3, 1, 0]) - Math.SQRT2) < 1e-12);
  assert.equal(segDist([0, 0, 3], [0, 0, 3], [-1, 0, 0], [1, 0, 0]), 3);
});

test('the operator place for the pads, the IV line and the neck is taken during CPR; a leg is out of the way', () => {
  const crew = compressor();
  for (const k of ['padRight', 'neck', 'R_mal5', 'R_mcl2']) assert.ok(freeSight(eyeOf(framing(k), PHONE), SITES[k][0], crew) < 0, `${k}: the compressor is in the way`);
  assert.ok(bodyInWay(eyeOf(framing('padRight'), PHONE), SITES.padRight[0], crew), 'the camera stood inside them');
  const leg = framing('ioR'); assert.equal(clearView(leg, crew, { n: SITES.ioR[1], zoom: PHONE }), leg, 'nothing to do for the tibia: the very same framing');
  const f = framing('padRight'); assert.equal(clearView(f, []), f, 'nor when nobody is there');
});

test('with two rescuers at work every hands-on site is framed from a clear place, on phones and on large screens', () => {
  for (const who of ['m', 'f']) for (const crew of [compressor(who), [...compressor(who), ...bagger()]]) for (const zoom of [1, PHONE]) for (const [k, [p, n]] of Object.entries(SITES)) {
    const o = framing(k), v = clearView(o, crew, { n, zoom }), eye = eyeOf(v, zoom), where = `${k}, ${who}, zoom ${zoom}, ${crew.length} shapes`;
    assert.ok(freeSight(eye, p, crew) >= 0, `${where}: still hidden (${freeSight(eye, p, crew).toFixed(2)} m)`);
    assert.ok(!bodyInWay(eye, p, crew), `${where}: a body in front of the lens`);
    if (v !== o) assert.ok(vec3.dot(n, vec3.norm(vec3.sub(eye, p))) > 0.2, `${where}: moved, but the site is still seen from outside, not through the body`);
    assert.deepEqual(v.target, p); assert.equal(v.dist, o.dist, `${where}: as close as before`);
  }
});

test('across the bed: the pads are seen facing the compressor, not from somewhere behind them', () => {
  const eye = eyeOf(clearView(framing('padRight'), compressor(), { n: SITES.padRight[1], zoom: PHONE }), PHONE);
  assert.ok(eye[2] > 0.2, `eye at z = ${eye[2].toFixed(2)}: the patient's left side`);
});

test('somebody walking past the lens is left out of the picture; their arms alone are not a reason, nor is standing behind the site', () => {
  const eye = [0.45, 1.6, -1.6], tgt = [0.45, 1.05, -0.2], crew = compressor();
  assert.ok(bodyInWay(eye, tgt, crew), 'seen from behind them: in the way');
  assert.ok(!bodyInWay(eye, tgt, crew.filter(q => q.limb)), 'arms only: kept');
  const across = eyeOf(clearView(framing('padRight'), crew, { n: SITES.padRight[1] })); assert.ok(!bodyInWay(across, SITES.padRight[0], crew, 0.08), 'facing us across the bed: kept, with room to spare');
});

/** A scene without a screen: only what the camera needs. */
const mkScene = (s) => { s._measure(); return s; };   // the real Scene measures its canvas in the constructor and once a frame
const scene = (crew = []) => mkScene(Object.assign(Object.create(Scene.prototype), { canvas: { clientWidth: 393, clientHeight: 688 }, t: 10, yaw: -0.5, pitch: 0.4, dist: 3.1, target: [0.05, 0.9, 0], camVel: { yaw: 0, pitch: 0, dist: 0, target: [0, 0, 0] }, auto: false, returnAt: null, goal: null, _crew: crew, world: null }));
const there = (parts, to = 'C') => [{ to, there: parts }];
const [PAD, PADN, PADEYE] = SITES.padRight, unit = vec3.norm(PADEYE);

test('scene: framing a step goes round the rescuers, and stays the operator view without them', () => {
  const a = scene(); a.frameSite(PAD, unit, 0.7, null, PADN); assert.ok(Math.abs(a.goal.yaw - Math.atan2(unit[0], unit[2])) < 1e-9, 'no CPR: from the right side, as before'); assert.ok(a.tw);
  const b = scene(there(compressor())); b.frameSite(PAD, unit, 0.7, null, PADN);
  assert.deepEqual(b.goal.target, PAD); assert.ok(freeSight(eyeOf(b.goal, PHONE), PAD, compressor()) >= 0); assert.equal(b.view, 'site');
});

test('scene: when CPR starts while a step is being framed the camera moves off the place, once, and keeps its return', () => {
  const s = scene(); s.frameSite(PAD, unit, 0.7, null, PADN); s.tw = null; s.returnAt = 42; const before = s.goal;
  s._crew = there(compressor()); s._reframe(); assert.ok(s.tw, 'a new move'); assert.ok(freeSight(eyeOf(s.goal, PHONE), PAD, compressor()) >= 0); assert.equal(s.returnAt, 42, 'still goes back to the overview when the action is over');
  s.tw = null; const goal = s.goal; s._reframe(); assert.equal(s.tw, null, 'clear already: it stays'); assert.equal(s.goal, goal);
  s._crew = []; s._reframe(); assert.equal(s.goal, goal, 'CPR stops: no needless move'); assert.notEqual(s.goal, before);
});

test('scene: the overview is never moved, a close preset is', () => {
  const s = scene(there([{ a: [0, 0, 1.5], b: [0, 2, 1.5], r: 0.5 }])); s.setCamera('default');
  assert.ok(Math.abs(s.goal.yaw - s._overview().yaw) < 1e-9, 'the overview for this screen, which nobody nudged to see past a rescuer');
  const c = scene(there(compressor())); c.setCamera('chest'); const eye = eyeOf(c.goal, PHONE); assert.ok(freeSight(eye, c.goal.target, compressor()) >= 0);
});

test('scene: a rescuer in front of the lens fades out in a fifth of a second and comes back when out of the way', () => {
  const crew = compressor(), s = scene(); s.r = { mode: 'main' }; s._out = {}; s._eye = [0.45, 1.6, -1.6]; s._tgt = [0.45, 1.05, -0.2];
  assert.ok(s._seen(0, crew) <= 1); for (let i = 0; i < 8; i++) { s.t += 0.033; s._seen(0, crew); } assert.equal(s._seen(0, crew), 0);
  s.r.mode = 'shadow'; assert.equal(s._seen(0, crew), 1, 'the shadow stays'); s.r.mode = 'main';
  s._eye = [0.4, 1.7, 0.8]; for (let i = 0; i < 8; i++) { s.t += 0.033; s._seen(0, crew); } assert.equal(s._seen(0, crew), 1);
});
