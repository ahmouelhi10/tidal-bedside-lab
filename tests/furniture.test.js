// The room and its equipment (src/web/gl/furniture.js, vent-screen.js): everything stands on the floor or hangs on a wall, what
// is meant to be seen can be seen, cables end at real sockets, screens tell the truth, and a frame stays cheap enough for a phone.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as F from '../src/web/gl/furniture.js';
import { CAMERAS, TALL } from '../src/web/scene.js';
import { mechanics, waveAt } from '../src/engine/mechanics.js';
import { drawVent, ventReadout } from '../src/web/vent-screen.js';
import { breathWave } from '../src/web/breathing.js';
import fs from 'node:fs';
import { mk } from './helpers/bots.js';
import { bay } from './helpers/bay.js';
import { blocked, bounds, loose, nearest, points, wellFormed } from './helpers/mesh.js';

const ROOM = { x0: -3.0, x1: 1.95, z0: -2.6, z1: 3.7, h: 3.0 }, VENT = [1.45, 0.95];
const M = { room: F.roomMesh(ROOM), lamps: F.lampMesh(ROOM), glass: F.glassMesh(ROOM), walls: F.wallsMesh(ROOM), cart: F.cartMesh(), pole: F.poleMesh(), stand: F.standMesh(), monitor: F.monitorMesh(), vent: F.ventMesh(), dome: F.domeMesh(), bellows: F.bellowsMesh(), syrPump: F.syringePumpMesh(), plunger: F.plungerMesh(), barrel: F.barrelMesh() };
const eye = (c) => [c.target[0] + c.dist * Math.cos(c.pitch) * Math.sin(c.yaw), c.target[1] + c.dist * Math.sin(c.pitch), c.target[2] + c.dist * Math.cos(c.pitch) * Math.cos(c.yaw)];
/** A ventilated patient. */
const ventilated = (set = {}) => { const p = mk(); p.dispatch({ type: 'vent.set', settings: { mode: 'ctrl', rate: 14, vt: 480, fio2: 0.5, peep: 6, ...set } }); p.airway.device = 'ett'; p.airway.intubated = true; p.run(2); return p; };

test('well formed: unit normals, real colours, every face turned outward, and small enough for a phone', () => {
  let n = 0; for (const [name, m] of Object.entries(M)) { wellFormed(name, m); n += m.pos.length / 3; } assert.ok(n < 34000, `${n} vertices`);
});

test('nothing hangs in the air: equipment stands on the floor in one piece, everything else is fixed to the room', () => {
  for (const k of ['cart', 'pole', 'stand', 'vent']) { assert.deepEqual(loose(M[k]), [], `${k}: parts that touch nothing else`); const low = bounds(points(M[k]))[1][0]; assert.ok(Math.abs(low) < 0.002, `${k} stands ${(low * 100).toFixed(1)} cm off the floor`); }
  for (const k of ['monitor', 'syrPump', 'plunger']) assert.deepEqual(loose(M[k]), [], k);
  const R = ROOM, wall = ([x, y, z]) => x[0] < R.x0 + 0.003 || x[1] > R.x1 - 0.003 || z[0] < R.z0 + 0.003 || z[1] > R.z1 - 0.003 || y[0] < 0.002 || y[1] > R.h - 0.003;
  assert.deepEqual(loose(M.room, wall), [], 'room: parts that touch neither the walls nor something on them');
});

test('what is there to be seen is not shut inside something: medicines, screens', () => {
  const Z = ROOM.z0; for (const { at } of F.medicines(ROOM)) { assert.ok(!blocked(M.room, [at[0], at[1], Z + 1.2], [at[0], at[1], at[2] + 0.055]), `the medicine at ${at.map(v => v.toFixed(2))} is hidden`); assert.ok(blocked(M.room, [at[0], at[1], Z + 1.2], at), 'and it is really there'); }
  const cam = eye(CAMERAS.default), s = F.SCREENS.vent, e = [cam[0] - VENT[0], cam[1], cam[2] - VENT[1]];
  for (const [u, v] of [[0, 0], [-0.45, 0.45], [0.45, 0.45], [-0.45, -0.45], [0.45, -0.45]]) { const p = [s.at[0] + Math.sin(s.lean) * v * s.h, s.at[1] + Math.cos(s.lean) * v * s.h, s.at[2] + u * s.w], q = p.map((x, k) => x + (e[k] - x) * 0.003); assert.ok(!blocked(M.vent, e, q), `the ventilator's screen can be seen from the overview (${u}, ${v})`); assert.ok(blocked(M.vent, e, p.map((x, k) => x - (e[k] - x) * 0.004)), 'and it lies on its housing'); }
  const d = F.SCREENS.defib; for (const [u, v] of [[0, 0], [-0.45, 0.45], [0.45, -0.45]]) { const p = [d.at[0] + u * d.w, d.at[1] + v * d.h, d.at[2]]; assert.ok(!blocked(M.cart, [p[0], p[1], 1], p) && blocked(M.cart, [p[0], p[1], 1], [p[0], p[1], p[2] - 0.004]), "the defibrillator's screen lies on its front"); }
});

test('cables and tubes end at a socket, and the machine fits the space the camera looks past', () => {
  const on = { defib: 'cart', pumpIn: 'pole', pumpOut: 'pole', transducer: 'pole', leads: 'stand', cuff: 'stand', clip: 'stand' };
  for (const [k, m] of Object.entries(on)) assert.ok(nearest(M[m], F.PORTS[k]) < 0.022, `${k}: ${(nearest(M[m], F.PORTS[k]) * 1000).toFixed(0)} mm from its socket`);
  for (const q of F.PORTS.limbs) assert.ok(nearest(M.vent, q) < 0.02, 'breathing tubes'); assert.ok(Math.abs(F.PORTS.transducer[1] - 0.97) < 0.03, 'the pressure transducer is level with the heart');
  bounds(points(F.ventMesh(false))).forEach((b, k) => { const t = TALL.vent[['x', 'y', 'z'][k]], o = [VENT[0], 0, VENT[1]][k]; assert.ok(b[0] + o >= t[0] - 0.003 && b[1] + o <= t[1] + 0.003, `the space kept for the machine is right along ${'xyz'[k]}`); });
});

test("the ventilator's screen shows what it is set to, in the learner's language, and its curves stay in their lanes", () => {
  const W = 352, H = 240, words = { rr: 'FR', peep: 'PEP', standby: 'EN VEILLE' };
  const pen = () => { const said = [], lines = []; return { said, lines, fillRect() {}, beginPath() { lines.push([]); }, moveTo(x, y) { lines.at(-1).push([x, y]); }, lineTo(x, y) { lines.at(-1).push([x, y]); }, stroke() {}, fillText: (t) => said.push(t) }; };
  for (const set of [{}, { rate: 28, vt: 700, peep: 0 }, { rate: 10, vt: 250, peep: 15, fio2: 1 }]) {
    const p = ventilated(set), v = p.vent, g = pen(); while (p.t % (120 / v.rate) < 118 / v.rate - 0.6) p.run(0.1); drawVent(g, W, H, p, true, { mechanics, waveAt }, words);
    for (const s of [v.vt, v.rate, v.peep, Math.round(v.fio2 * 100)]) assert.ok(g.said.includes(String(s)), `${s} is on the screen: ${g.said}`); assert.ok(g.said.some(t => t.startsWith('PEP')) && g.said.some(t => t.startsWith('FR')), 'French labels');
    const curves = g.lines.filter(l => l.length > 20); assert.equal(curves.length, 3, 'pressure, flow, volume'); curves.forEach((l, i) => { for (const [, y] of l) assert.ok(y >= i * H / 3 && y <= (i + 1) * H / 3, `curve ${i} leaves its lane at ${y.toFixed(0)}`); });
  }
  const g = pen(); drawVent(g, W, H, mk(), false, { mechanics, waveAt }, words); assert.deepEqual(g.said, ['EN VEILLE']); assert.deepEqual(ventReadout(mk(), false, words).rows, []);
});

test('the machine breathes for the patient through everything its tubes can be connected to', () => {
  const sleep = (p) => { p.dispatch({ type: 'iv.access' }); p.dispatch({ type: 'drug.bolus', drug: 'propofol', amount: 180 }); p.dispatch({ type: 'drug.bolus', drug: 'rocuronium', amount: 100 }); p.run(75); return p; };
  const go = (p) => { p.dispatch({ type: 'vent.set', settings: { mode: 'ctrl', rate: 12, vt: 500, fio2: 1, peep: 5 } }); p.run(20); return p; };
  const ways = {
    'a tracheal tube': [0.0058, () => { const p = sleep(mk()); for (let i = 0; i < 5 && !p.airway.intubated; i++) { p.dispatch({ type: 'airway.intubate' }); p.run(40); } assert.ok(p.airway.intubated); return go(p); }],
    'a supraglottic airway': [0.0078, () => { const p = sleep(mk()); assert.ok(p.dispatch({ type: 'airway.set', device: 'sga' }).ok); p.run(20); return go(p); }],
    'a surgical airway': [0.0052, () => { const p = sleep(mk()); assert.ok(p.dispatch({ type: 'procedure.cricothyroidotomy', technique: 'scalpel_bougie', approach: 'palpate' }).ok); p.run(150); assert.equal(p.airway.device, 'fona'); return go(p); }],
  };
  const far = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
  for (const [name, [rad, make]] of Object.entries(ways)) {
    const p = make(), B = bay({}); let hi = 0, lo = 9, limbs = 0, circuit = null, tube = null;
    for (let i = 0; i < 200; i++) {
      const L = B.frame(p, 1 / 30), d = L.find(q => q.mesh === 'bellows'); if (d) { const h = d.M[5] * F.MOVING.bellowsH; hi = Math.max(hi, h); lo = Math.min(lo, h); }
      const corr = L.filter(q => q.o?.hose?.rings === 42); limbs = Math.max(limbs, corr.length); if (corr.length) circuit = corr;
      tube ||= L.find(q => q.o?.hose && Math.abs(q.o.hose.r - rad) < 1e-6)?.o.hose;
    }
    assert.ok(hi - lo > 0.01, `${name}: the bellows pumps (${(lo * 100).toFixed(1)}-${(hi * 100).toFixed(1)} cm)`);
    assert.equal(limbs, 2, `${name}: two corrugated limbs run to the machine`);
    for (const q of circuit) assert.ok(nearest(M.vent, [q.o.hose.c[0] - VENT[0], q.o.hose.c[1], q.o.hose.c[2] - VENT[1]]) < 0.02, `${name}: a limb ends at a socket on the machine`);
    // the circuit is joined to the device in the patient: the Y-piece sits on its connector, not in the air beside it
    assert.ok(tube, `${name}: the device is drawn`);
    assert.ok(far(circuit[0].o.hose.a, tube.c) < 0.12, `${name}: the circuit starts ${(far(circuit[0].o.hose.a, tube.c) * 100).toFixed(0)} cm past the end of the tube (catheter mount and Y-piece)`);
    const toward = circuit[0].o.hose.a.map((v, k) => v - tube.a[k]), along = tube.c.map((v, k) => v - tube.a[k]);
    assert.ok(toward.reduce((s, v, k) => s + v * along[k], 0) > 0, `${name}: and it continues the way the tube points, not back into the patient`);
  }
  // a person squeezing a bag on a mask instead: the machine stays on standby and nothing runs to it
  const bagged = go(sleep(mk())), B = bay({}); let seen = 0, tall = 0;
  for (let i = 0; i < 120; i++) { const L = B.frame(bagged, 1 / 30); seen = Math.max(seen, L.filter(q => q.o?.hose?.rings === 42).length); tall = Math.max(tall, (L.find(q => q.mesh === 'bellows')?.M[5] || 0) * F.MOVING.bellowsH); }
  assert.equal(B.scene.onVent, false, 'nobody put the machine on a mask'); assert.equal(seen, 0, 'and no circuit runs to the patient');
  assert.ok(tall < 0.08, 'the bellows lies collapsed');
});

test("the curves on the machine's screen follow the breath the chest is taking, not a clock of their own", () => {
  const pen = () => { const lines = []; return { lines, fillRect() {}, fillText() {}, beginPath() { lines.push([]); }, moveTo(x, y) { lines.at(-1).push([x, y]); }, lineTo(x, y) { lines.at(-1).push([x, y]); }, stroke() {} }; };
  const p = ventilated({ rate: 12 }), words = { rr: 'RR', peep: 'PEEP', standby: 'STANDBY' }, eng = { mechanics, waveAt };
  const far = (cycles) => { const g = pen(); drawVent(g, 352, 240, p, true, eng, words, cycles); const c = g.lines.filter(l => l.length > 2); assert.equal(c.length, 3, 'pressure, flow, volume'); return Math.max(...c[0].map(([x]) => x)); };
  const quarter = far(0.5), most = far(1.9);
  assert.ok(most > 3 * quarter, `half a breath in draws ${quarter.toFixed(0)} px, nearly two breaths ${most.toFixed(0)} px`);
  assert.ok(Math.abs(far(1.0) / most - 0.5) < 0.06, 'the pen is where the clock says it is');
  assert.ok(Math.abs(far(5.0) - far(1.0)) < 2, 'and the screen holds two breaths, over and over');
  // the scene gives it the same clock as the chest and the bellows (scene.js breathNow)
  const scene = fs.readFileSync(new URL('../src/web/scene.js', import.meta.url), 'utf8');
  assert.match(scene, /drawVent\([^\n]*this\.breathNow\.cycles\)/, 'the screen is drawn on the breath the chest is taking');
  assert.match(scene, /breathWave\(this\.breathNow\.cycles/, 'and so is the bellows');
});

test('the bellows sinks by the breath it gives and rises again; it lies collapsed when the patient breathes alone', () => {
  const B = bay({}), p = ventilated({ vt: 500 }), tall = () => { const d = B.frame(p, 1 / 30).find(q => q.mesh === 'bellows'); return d.M[5] * F.MOVING.bellowsH; }, h = Array.from({ length: 180 }, tall), travel = Math.max(...h) - Math.min(...h);
  assert.ok(travel > 0.035 && travel < 0.055, `500 mL move it ${(travel * 100).toFixed(1)} cm`); assert.ok(Math.max(...h) < 0.225, 'inside its dome'); assert.ok(breathWave(0.3, 0.33, 5, true) > 0.9);
  const alone = bay({}).frame(mk()).find(q => q.mesh === 'bellows'); assert.ok(alone.M[5] * F.MOVING.bellowsH < 0.08);
});

test('a frame stays cheap: a phone pays for every draw call, and everything is drawn twice (shadow, picture)', () => {
  const quiet = bay({}).frame(mk()); assert.ok(quiet.calls <= 95, `${quiet.calls} draw calls in a quiet bay`);
  const B = bay({}), p = ventilated(); p.dispatch({ type: 'iv.access' }); p.dispatch({ type: 'fluid.bolus', fluid: 'balanced', ml: 1000, overMin: 15 }); p.dispatch({ type: 'drug.infusion', drug: 'propofol', rate: 100 }); p.dispatch({ type: 'drug.infusion', drug: 'norepinephrine', rate: 0.1 });
  Object.assign(p.flags, { aline: true, padsOn: true, ecgLeads: true, spo2Probe: true, nibp: true, ngTube: true, urineCath: true, cvc: true }); p.run(1); for (let i = 0; i < 90; i++) B.frame(p, 0.1);
  const busy = B.frame(p); assert.ok(busy.calls <= 170, `${busy.calls} draw calls with everything attached`);
  for (const k of ['room', 'walls', 'lamps', 'glass', 'cart', 'pole', 'stand', 'vent', 'monitorBody']) assert.equal(busy.filter(d => d.mesh === k).length, 1, `${k} is one draw call`);
});
