// The room and the equipment around the bed: medication cabinet and bench, gas panel, door, curtain, clock, crash cart with its
// defibrillator, IV pole and pump, monitor stand, anaesthesia machine. Each piece is one mesh made of rounded boxes, tubes and
// cylinders, with every part's colour in the per-vertex tint, so it is one draw call however many drawers and wheels it has.
// Glass and lamps have meshes of their own, because see-through and light are set per draw call.
// The room is laid out in the bay's own coordinates; a piece of equipment stands on the floor (y = 0) at its own origin.
import { box, cylinder, merge, part, pipe, roundBox, rounded, sphere } from './geometry.js';
import { bakeHose } from './hose.js';

const C = Object.freeze({
  white: [0.87, 0.89, 0.90], shell: [0.78, 0.81, 0.85], top: [0.70, 0.73, 0.77], grey: [0.55, 0.58, 0.63], dark: [0.17, 0.18, 0.21], black: [0.09, 0.09, 0.11],
  chrome: [0.77, 0.79, 0.82], wheel: [0.13, 0.13, 0.15], hub: [0.52, 0.54, 0.57], paper: [0.95, 0.95, 0.93], skirting: [0.40, 0.43, 0.44],
  red: [0.55, 0.15, 0.14], drawer: [0.64, 0.18, 0.16], oxygen: [0.10, 0.60, 0.30], air: [0.90, 0.78, 0.20], vacuum: [0.95, 0.95, 0.95], sharps: [0.93, 0.76, 0.16],
  sevo: [0.93, 0.80, 0.16], iso: [0.52, 0.28, 0.60], wood: [0.66, 0.54, 0.40], frame: [0.45, 0.40, 0.36], pane: [0.62, 0.80, 0.90], cloth: [0.55, 0.63, 0.66],
});
/** What the medicines on the shelves look like: labels in the colours drugs of each family carry on syringes (ISO 26825). */
const LABELS = [[0.93, 0.80, 0.20], [0.42, 0.64, 0.84], [0.86, 0.36, 0.32], [0.70, 0.56, 0.80], [0.52, 0.74, 0.56], [0.66, 0.68, 0.70]];

/** Where cables and tubes plug in, from the origin of each piece. scene.js leads them here, and the parts below are built around them. */
export const PORTS = Object.freeze({
  defib: [0.155, 0.985, 0.160], pumpIn: [0.07, 1.352, 0], pumpOut: [0.07, 1.140, 0.020],
  transducer: [-0.050, 0.970, 0.016],                                                   // of the arterial line: on the pole at the height of the heart of a patient lying flat (mid-chest), as it is zeroed
  leads: [-0.09, 1.212, 0.06], cuff: [-0.045, 1.212, 0.04], clip: [0, 1.212, 0.02],     // the measuring module under the monitor
  limbs: [[-0.20, 1.08, -0.17], [-0.20, 1.08, -0.07]],                                  // the breathing system: out to the patient and back
});
/** Screens set into the equipment (scene.js draws a picture on them): middle, width and height, lean = how far the top tips back. */
export const SCREENS = Object.freeze({ defib: { at: [-0.05, 1.08, 0.1505], w: 0.19, h: 0.108 }, vent: { at: [-0.0195, 1.2740, 0.10], w: 0.25, h: 0.17, lean: 0.2 } });
/** The parts scene.js moves: the clock's hands turn at `clock`, the flowmeter's ball climbs from `ball`, the bellows stands on `bellows`. */
export const MOVING = Object.freeze({ clock: [0.95, 2.3, 0.046], ball: [-0.115, 1.53, -0.35], bellows: [0.075, 0.858, -0.155], bellowsH: 0.15 });

const builder = () => { const out = []; return { put: (mesh, color, at = [0, 0, 0], rot = null) => { out.push(part(mesh, color, at, rot)); }, done: () => merge(out) }; };
/** A mesh moved by `at`, then turned by the angle a about the x, y or z axis. */
function turned(mesh, axis, a, at = [0, 0, 0]) {
  const [i, j] = { x: [1, 2], y: [2, 0], z: [0, 1] }[axis], c = Math.cos(a), s = Math.sin(a), pos = new Float32Array(mesh.pos.length), nrm = new Float32Array(mesh.nrm.length);
  for (const [from, to, d] of [[mesh.pos, pos, at], [mesh.nrm, nrm, [0, 0, 0]]]) for (let k = 0; k < from.length; k += 3) {
    const v = [from[k] + d[0], from[k + 1] + d[1], from[k + 2] + d[2]], p = v[i], q = v[j]; v[i] = p * c - q * s; v[j] = p * s + q * c; to.set(v, k);
  }
  return { ...mesh, pos, nrm };
}
/** A round shape turned on a lathe: [radius, height] pairs from the bottom up, with a crease at every ring. */
function lathe(profile, seg = 20) {
  const pos = [], nrm = [], idx = [], row = seg + 1;
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l, base = pos.length / 3;
    for (const [r, y] of [[r0, y0], [r1, y1]]) for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); nrm.push(Math.cos(a) * nr, ny, Math.sin(a) * nr); }
    for (let j = 0; j < seg; j++) { const a = base + j, b = a + row; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), w: new Float32Array(pos.length / 3 * 2), idx: new Uint32Array(idx) };
}
/** A castor on the floor under (x, z): wheel, hub, and a fork up to the height `top`. */
function castor(put, x, z, r, top) {
  put(cylinder(r, r * 0.6, 16), C.wheel, [x, r, z], 'x'); put(cylinder(r * 0.5, r * 0.76, 10), C.hub, [x, r, z], 'x');
  for (const s of [-1, 1]) put(box(r * 0.7, top - r, r * 0.12), C.hub, [x, (r + top) / 2, z + s * r * 0.4]);
  put(box(r * 1.2, 0.008, r * 1.1), C.hub, [x, top - 0.004, z]);
}
/** Five legs on castors, R from the middle, that carry a column. */
function star(put, R, r, color) {
  const y = 2 * r + 0.024;
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * Math.PI + 0.5; put(turned(roundBox(R + 0.02, 0.028, 0.042, 0.01), 'y', a, [R / 2, y, 0]), color); castor(put, R * Math.cos(a), -R * Math.sin(a), r, y - 0.012); }
  put(cylinder(0.052, 0.06, 18, 0.036), color, [0, y + 0.012, 0]);
}
/** A gathered curtain from x0 to x1, y0 to y1, its folds d deep about the plane z. */
function curtain(x0, x1, y0, y1, z, folds, d) {
  const n = folds * 6, pos = [], nrm = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = u * folds * 2 * Math.PI, dz = d * folds * 2 * Math.PI / (x1 - x0) * Math.cos(a), l = Math.hypot(1, dz);
    for (const y of [y0, y1]) { pos.push(x0 + (x1 - x0) * u, y, z + d * Math.sin(a)); nrm.push(-dz / l, 0, 1 / l); }
    if (i < n) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), w: new Float32Array(pos.length / 3 * 2), idx: new Uint32Array(idx) };
}

const CAB = { x: -0.55, y: 1.73, w: 1.3, h: 0.82, d: 0.32 }, SHELVES = [CAB.y - 0.385, CAB.y - 0.118, CAB.y + 0.149];
/** The middle of every medicine on the shelves (R: the room). */
export const medicines = (R) => SHELVES.flatMap((y, s) => [-1, 1].flatMap(side => [0, 1, 2, 3, 4].map(i => ({ s, i: i + (side > 0 ? 5 : 0), at: [CAB.x + side * (0.075 + i * 0.118), y + 0.06, R.z0 + 0.19] }))));

/** One of the medicines: a vial, a carton, a bottle or two cartons on top of each other, standing on the shelf at y. */
function medicine(put, kind, col, x, y, z) {
  if (kind === 0) { put(cylinder(0.026, 0.075, 12), [0.80, 0.87, 0.90], [x, y + 0.0375, z]); put(cylinder(0.0268, 0.036, 12), C.paper, [x, y + 0.036, z]); put(cylinder(0.02, 0.022, 12), col, [x, y + 0.086, z]); return; }
  if (kind === 2) { put(cylinder(0.034, 0.13, 14), C.paper, [x, y + 0.065, z]); put(cylinder(0.0348, 0.05, 14), col, [x, y + 0.06, z]); put(cylinder(0.02, 0.026, 12), C.grey, [x, y + 0.143, z]); return; }
  for (const k of kind === 1 ? [0] : [0, 1]) { const h = kind === 1 ? 0.12 : 0.062, m = y + h / 2 + k * h; put(box(0.09, h - 0.002, 0.10), C.paper, [x, m, z]); put(box(0.092, h * 0.34, 0.102), LABELS[(LABELS.indexOf(col) + k * 2) % LABELS.length], [x, m, z]); }
}

/** Everything fixed to the room except glass and lamps. R: ROOM of scene.js (x0, x1, z0, z1, h). */
export function roomMesh(R) {
  const { put, done } = builder(), cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
  for (const z of [R.z0 + 0.012, R.z1 - 0.012]) put(box(R.x1 - R.x0, 0.12, 0.024), C.skirting, [cx, 0.06, z]);
  for (const x of [R.x0 + 0.012, R.x1 - 0.012]) put(box(0.024, 0.12, R.z1 - R.z0), C.skirting, [x, 0.06, cz]);
  put(box(R.x1 - R.x0, 0.02, R.z1 - R.z0), [0.88, 0.88, 0.87], [cx, R.h + 0.01, cz]); for (const [x, z] of LAMPS) put(box(0.96, 0.05, 0.56), C.white, [x, R.h - 0.02, z]);
  { // wall clock: the hands are drawn by the scene, at the simulated time
    const [x, y] = MOVING.clock, z = R.z0, ring = Array.from({ length: 36 }, (_, i) => [Math.cos(i / 36 * 2 * Math.PI) * 0.205, Math.sin(i / 36 * 2 * Math.PI) * 0.205, 0]);
    put(cylinder(0.205, 0.036, 36), C.paper, [x, y, z + 0.018], 'x'); put(pipe(ring, 0.013, { closed: true }), C.dark, [x, y, z + 0.032]);
    for (let i = 0; i < 12; i++) { const long = i % 3 === 0; put(turned(box(long ? 0.013 : 0.007, long ? 0.036 : 0.02, 0.003), 'z', -i / 6 * Math.PI, [0, long ? 0.166 : 0.174, 0]), C.black, [x, y, z + 0.037]); }
    put(cylinder(0.009, 0.026, 12), C.dark, [x, y, z + 0.046], 'x');
  }
  { // medication cabinet with glass doors, open shelves behind them
    const { x, y, w, h, d } = CAB, z = R.z0 + d / 2, f = R.z0 + d + 0.006;
    put(box(w, h, 0.02), C.shell, [x, y, R.z0 + 0.01]); for (const s of [-1, 1]) { put(box(0.025, h, d), C.white, [x + s * (w / 2 - 0.0125), y, z]); put(box(w, 0.025, d), C.white, [x, y + s * (h / 2 - 0.0125), z]); }
    put(box(0.022, h - 0.02, d - 0.02), C.white, [x, y, z]);
    for (const s of SHELVES.slice(1)) put(box(w - 0.04, 0.014, d - 0.05), C.shell, [x, s - 0.007, z - 0.01]);
    for (const { s, i, at } of medicines(R)) medicine(put, (i * 3 + s) % 4, LABELS[(i + s * 2) % LABELS.length], at[0], SHELVES[s] + (s ? 0 : 0.0005), at[2]);
    for (const s of [-1, 1]) {                                                 // the two door frames and their handles
      const m = x + s * w / 4, e = w / 4 - 0.012;
      for (const q of [-1, 1]) { put(box(0.022, h, 0.014), C.chrome, [m + q * e, y, f]); put(box(w / 2 - 0.004, 0.022, 0.014), C.chrome, [m, y + q * (h / 2 - 0.011), f]); }
      put(roundBox(0.012, 0.16, 0.026, 0.005), C.grey, [x + s * 0.0145, y - 0.1, f + 0.018]);
    }
  }
  { // bench under it: drawers and doors, a worktop with a tray, a sharps bin and a row of gloves on the wall
    const { x } = CAB, z = R.z0;
    put(box(1.46, 0.10, 0.42), C.grey, [x, 0.05, z + 0.22]); put(box(1.5, 0.80, 0.47), C.white, [x, 0.49, z + 0.24]);
    put(roundBox(1.56, 0.04, 0.54, 0.012), C.top, [x, 0.91, z + 0.275]); put(box(1.56, 0.07, 0.02), C.top, [x, 0.96, z + 0.012]);
    for (const dx of [-0.5, 0, 0.5]) for (const [y, h] of [[0.785, 0.17], [0.40, 0.56]]) { put(roundBox(0.48, h, 0.02, 0.006), C.shell, [x + dx, y, z + 0.482]); put(roundBox(0.16, 0.014, 0.022, 0.006), C.grey, [x + dx, y + h / 2 - 0.03, z + 0.498]); }
    put(cylinder(0.072, 0.19, 18, 0.084), C.sharps, [x - 0.60, 1.022, z + 0.24]); put(cylinder(0.088, 0.026, 18), C.drawer, [x - 0.60, 1.126, z + 0.24]); put(box(0.07, 0.006, 0.03), C.black, [x - 0.60, 1.140, z + 0.24]);
    put(roundBox(0.34, 0.022, 0.24, 0.01), C.chrome, [x + 0.02, 0.940, z + 0.28]);
    for (const [k, c] of [[-0.08, LABELS[0]], [0, LABELS[1]], [0.08, LABELS[2]]]) { put(cylinder(0.011, 0.11, 10), [0.90, 0.93, 0.95], [x + 0.02 + k, 0.962, z + 0.28], 'x'); put(cylinder(0.0116, 0.04, 10), c, [x + 0.02 + k, 0.962, z + 0.28], 'x'); }   // syringes drawn up and labelled
    for (let i = 0; i < 3; i++) { const y = 1.40 + i * 0.135; put(box(0.25, 0.13, 0.095), [[0.36, 0.56, 0.78], [0.58, 0.50, 0.74], [0.50, 0.70, 0.62]][i], [0.38, y, z + 0.048]); put(roundBox(0.11, 0.038, 0.01, 0.005), C.dark, [0.38, y, z + 0.094]); put(box(0.05, 0.03, 0.02), C.paper, [0.38, y - 0.004, z + 0.098]); }
  }
  // first-aid sign
  put(roundBox(0.42, 0.42, 0.016, 0.006), [0.10, 0.52, 0.30], [-1.72, 1.8, R.z0 + 0.008]); put(box(0.27, 0.085, 0.008), C.paper, [-1.72, 1.8, R.z0 + 0.019]); put(box(0.085, 0.27, 0.008), C.paper, [-1.72, 1.8, R.z0 + 0.019]);
  { // curtain on its rail in the back left corner
    const z = R.z0 + 0.13; put(pipe([[-2.99, 2.62, z], [-1.95, 2.62, z]], 0.014), C.chrome); for (const x of [-2.97, -1.97]) put(box(0.024, 0.024, 0.14), C.chrome, [x, 2.62, R.z0 + 0.07]);
    put(curtain(-2.96, -2.0, 0.22, 2.625, z, 12, 0.026), C.cloth);
  }
  { // the wall with the door: algorithm poster, hand sanitiser, door
    const w = R.x0, sheet = (y, z, h, d, c, up = 0.012) => put(box(0.008, h, d), c, [w + up, y, z]);
    sheet(1.72, -0.45, 1.0, 0.72, C.paper, 0.004); sheet(2.15, -0.45, 0.14, 0.72, [0.22, 0.46, 0.66], 0.006);
    for (const [y, c, z, d] of [[1.98, [0.30, 0.60, 0.72], -0.45, 0.42], [1.80, [0.90, 0.76, 0.36], -0.45, 0.30], [1.60, [0.44, 0.68, 0.48], -0.62, 0.27], [1.60, [0.82, 0.48, 0.42], -0.28, 0.27], [1.42, [0.62, 0.72, 0.80], -0.45, 0.60]]) { sheet(y, z, 0.10, d, c, 0.007); sheet(y, z, 0.012, d * 0.7, C.paper, 0.009); }
    for (const [y, z, h, d] of [[1.89, -0.45, 0.08, 0.008], [1.70, -0.45, 0.10, 0.008], [1.70, -0.45, 0.008, 0.34], [1.51, -0.45, 0.08, 0.008]]) sheet(y, z, h, d, C.grey, 0.0055);
    for (let i = 0; i < 2; i++) sheet(1.31 - i * 0.04, -0.45, 0.012, 0.56 - i * 0.14, [0.66, 0.69, 0.72], 0.0055);
    put(roundBox(0.10, 0.27, 0.12, 0.02), C.white, [w + 0.05, 1.20, 0.72]); put(roundBox(0.06, 0.05, 0.07, 0.01), [0.24, 0.50, 0.72], [w + 0.07, 1.06, 0.72]);
    const z = 1.55; for (const s of [-1, 1]) put(box(0.07, 2.08, 0.07), C.frame, [w + 0.035, 1.04, z + s * 0.495]); put(box(0.07, 0.07, 1.06), C.frame, [w + 0.035, 2.095, z]);
    put(box(0.05, 2.055, 0.92), C.wood, [w + 0.03, 1.0325, z]); put(box(0.054, 0.24, 0.86), C.chrome, [w + 0.03, 0.16, z]);
    put(box(0.058, 0.56, 0.34), C.frame, [w + 0.03, 1.52, z]); put(box(0.062, 0.50, 0.28), C.pane, [w + 0.03, 1.52, z]);
    put(roundBox(0.012, 0.17, 0.045, 0.005), C.chrome, [w + 0.06, 1.02, z + 0.39]); put(pipe(rounded([[w + 0.06, 1.05, z + 0.39], [w + 0.115, 1.05, z + 0.39], [w + 0.115, 1.05, z + 0.27]], 0.02), 0.009, { normal: [0, 1, 0] }), C.chrome);
    put(box(0.03, 0.18, 0.52), C.white, [w + 0.015, 2.35, z]);
  }
  { // gas panel behind the head of the bed: three outlets with their colour rings, sockets, an equipment rail, flowmeter and suction
    const w = R.x1, f = w - 0.082, z0 = 0;
    put(roundBox(0.08, 0.55, 1.25, 0.018), [0.80, 0.83, 0.85], [w - 0.04, 1.35, z0]); put(box(0.004, 0.09, 1.19), [0.66, 0.71, 0.76], [f, 1.555, z0]);
    for (const [z, c] of [[-0.35, C.oxygen], [0, C.air], [0.35, C.vacuum]]) {
      put(roundBox(0.018, 0.135, 0.135, 0.008), C.white, [f - 0.004, 1.40, z]); put(cylinder(0.050, 0.030, 24), c, [f - 0.018, 1.40, z], 'z'); put(cylinder(0.024, 0.036, 16), C.dark, [f - 0.021, 1.40, z], 'z'); put(box(0.004, 0.022, 0.10), c, [f, 1.315, z]);
    }
    for (const z of [-0.52, -0.175, 0.175, 0.52]) { put(roundBox(0.012, 0.075, 0.075, 0.005), C.paper, [f - 0.004, 1.235, z]); put(cylinder(0.022, 0.014, 14), C.shell, [f - 0.006, 1.235, z], 'z'); for (const s of [-1, 1]) put(cylinder(0.0035, 0.016, 6), C.black, [f - 0.007, 1.235, z + s * 0.009], 'z'); }
    put(box(0.012, 0.026, 1.20), C.chrome, [f - 0.030, 1.125, z0]); for (const z of [-0.5, 0, 0.5]) put(box(0.034, 0.014, 0.014), C.chrome, [f - 0.013, 1.125, z]);
    const [bx, by, bz] = MOVING.ball, m = w + bx;                              // oxygen flowmeter plugged into the first outlet: block, knob, cap (its tube is glass)
    put(cylinder(0.011, 0.07, 10), C.chrome, [f - 0.055, 1.40, bz], 'z'); put(cylinder(0.011, 0.09, 10), C.chrome, [m, 1.445, bz]); put(roundBox(0.036, 0.036, 0.040, 0.008), C.chrome, [m, by - 0.030, bz]); put(cylinder(0.017, 0.028, 14), C.oxygen, [m, by - 0.030, bz + 0.032], 'x'); put(cylinder(0.016, 0.014, 14), C.chrome, [m, by + 0.193, bz]); put(box(0.004, 0.215, 0.030), C.paper, [m + 0.016, by + 0.092, bz]); for (let i = 0; i < 6; i++) put(box(0.005, 0.002, i % 5 ? 0.012 : 0.022), C.black, [m + 0.0155, by + 0.010 + i * 0.030, bz]);   // the scale behind its tube
    put(cylinder(0.011, 0.07, 10), C.chrome, [f - 0.055, 1.40, 0.35], 'z'); put(roundBox(0.055, 0.075, 0.08, 0.012), C.shell, [f - 0.085, 1.415, 0.35]); put(cylinder(0.030, 0.012, 18), C.paper, [f - 0.115, 1.425, 0.35], 'z'); put(cylinder(0.005, 0.014, 8), C.drawer, [f - 0.116, 1.425, 0.35], 'z');   // suction regulator with its gauge
    put(cylinder(0.060, 0.022, 20), [0.26, 0.48, 0.70], [f - 0.09, 1.215, 0.36]); put(box(0.06, 0.05, 0.03), C.grey, [f - 0.045, 1.180, 0.36]);   // the jar's lid and the bracket it hangs from
    put(bakeHose({ a: [f - 0.09, 1.38, 0.35], b: [f - 0.125, 1.30, 0.40], c: [f - 0.09, 1.22, 0.385], r: 0.006 }, 10, 6), [0.85, 0.88, 0.90]);
  }
  return done();
}

const LAMPS = [[-1.5, -0.8], [0.1, 0.4], [-1.2, 1.7]];
/** What shines by itself: the ceiling panels, the strip over the medicines, the exit sign. Drawn with emissive [1, 1, 1], the tint is the light's colour. */
export function lampMesh(R) {
  const { put, done } = builder(); for (const [x, z] of LAMPS) put(box(0.9, 0.05, 0.5), [0.95, 0.95, 0.90], [x, R.h - 0.03, z]);
  put(box(CAB.w - 0.1, 0.012, 0.018), [0.55, 0.66, 0.64], [CAB.x, CAB.y + CAB.h / 2 - 0.034, R.z0 + CAB.d - 0.03]);
  put(box(0.012, 0.14, 0.48), [0.05, 0.50, 0.20], [R.x0 + 0.032, 2.35, 1.55]);
  for (const [y, z, h, d] of [[2.35, 1.50, 0.022, 0.20], [2.372, 1.415, 0.016, 0.05], [2.328, 1.415, 0.016, 0.05], [2.35, 1.68, 0.09, 0.06]]) put(box(0.014, h, d), [0.70, 0.80, 0.74], [R.x0 + 0.033, y, z]);   // an arrow and a door
  return done();
}
/** What is made of glass: the cabinet's doors, the flowmeter's tube, the suction jar. */
export function glassMesh(R) {
  const { put, done } = builder(), g = [1, 1, 1], [bx, by, bz] = MOVING.ball, f = R.x1 - 0.082;
  for (const s of [-1, 1]) put(box(CAB.w / 2 - 0.045, CAB.h - 0.04, 0.005), g, [CAB.x + s * CAB.w / 4, CAB.y, R.z0 + CAB.d + 0.006]);
  put(cylinder(0.014, 0.20, 14), g, [R.x1 + bx, by + 0.088, bz]); put(cylinder(0.055, 0.166, 20, 0.058), g, [f - 0.09, 1.122, 0.36]);
  return done();
}
/** The four walls, each seen only from inside. */
export function wallsMesh(R) {
  const { put, done } = builder(), cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, h = R.h, W = R.x1 - R.x0, D = R.z1 - R.z0, long = [0.82, 0.81, 0.78], short = [0.79, 0.80, 0.77];
  const wall = (w) => ({ pos: new Float32Array([-w / 2, 0, 0, w / 2, 0, 0, w / 2, h, 0, -w / 2, h, 0]), nrm: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), w: new Float32Array(8), idx: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  put(wall(W), long, [cx, 0, R.z0]); put(turned(wall(W), 'y', Math.PI), long, [cx, 0, R.z1]); put(turned(wall(D), 'y', Math.PI / 2), short, [R.x0, 0, cz]); put(turned(wall(D), 'y', -Math.PI / 2), short, [R.x1, 0, cz]);
  return done();
}

/** Crash cart: five drawers, a push handle, a sharps box, an oxygen cylinder, and the defibrillator on top. Its front is +z. */
export function cartMesh() {
  const { put, done } = builder(), f = 0.232;
  for (const x of [-0.27, 0.27]) for (const z of [-0.18, 0.18]) castor(put, x, z, 0.05, 0.128);
  put(roundBox(0.72, 0.045, 0.54, 0.02), C.dark, [0, 0.148, 0]); put(roundBox(0.64, 0.735, 0.46, 0.012), C.red, [0, 0.532, 0]);
  let y = 0.888; for (const h of [0.095, 0.095, 0.125, 0.165, 0.195]) {
    y -= h; const m = y + h / 2; put(roundBox(0.60, h - 0.010, 0.022, 0.007), C.drawer, [0, m, f]); put(roundBox(0.24, 0.015, 0.024, 0.006), C.chrome, [0, y + h - 0.030, f + 0.020]); put(box(0.10, 0.024, 0.004), C.paper, [-0.215, y + h - 0.031, f + 0.012]);
  }
  put(box(0.018, 0.68, 0.012), C.chrome, [0.283, 0.55, f + 0.014]); put(roundBox(0.03, 0.04, 0.014, 0.004), C.sharps, [0.283, 0.62, f + 0.024]);   // the locking bar and its numbered seal
  put(roundBox(0.72, 0.035, 0.53, 0.014), C.white, [0, 0.914, 0]);
  put(pipe(rounded([[-0.335, 0.985, 0.18], [-0.335, 0.985, -0.24], [0.335, 0.985, -0.24], [0.335, 0.985, 0.18]], 0.04), 0.008, { normal: [0, 1, 0] }), C.chrome); for (const [x, z] of [[-0.335, 0.17], [-0.335, -0.19], [0.335, 0.17], [0.335, -0.19]]) put(cylinder(0.007, 0.065, 8), C.chrome, [x, 0.955, z]);
  put(pipe(rounded([[0.31, 0.82, -0.17], [0.40, 0.82, -0.17], [0.40, 0.82, 0.17], [0.31, 0.82, 0.17]], 0.04), 0.012, { normal: [0, 1, 0] }), C.chrome);
  put(roundBox(0.09, 0.20, 0.16, 0.012), C.sharps, [-0.36, 0.72, 0.06]); put(roundBox(0.094, 0.03, 0.164, 0.008), C.drawer, [-0.36, 0.83, 0.06]);
  put(cylinder(0.055, 0.44, 18), C.shell, [0.375, 0.42, -0.06]); put(lathe([[0.055, 0], [0.050, 0.03], [0.022, 0.06], [0.014, 0.10]], 18), C.oxygen, [0.375, 0.64, -0.06]); put(roundBox(0.05, 0.03, 0.03, 0.006), C.chrome, [0.375, 0.74, -0.06]);
  for (const h of [0.30, 0.54]) put(box(0.10, 0.02, 0.12), C.dark, [0.372, h, -0.06]); put(box(0.12, 0.012, 0.13), C.dark, [0.365, 0.196, -0.06]);
  put(box(0.52, 0.62, 0.014), [0.84, 0.80, 0.66], [0, 0.52, -0.236]);                              // the board for compressions, on the back
  // defibrillator
  for (const x of [-0.15, 0.15]) for (const z of [-0.10, 0.10]) put(cylinder(0.014, 0.014, 10), C.black, [x, 0.937, z]);
  put(roundBox(0.38, 0.232, 0.28, 0.026, 2), [0.24, 0.26, 0.30], [0, 1.058, 0]); put(roundBox(0.36, 0.19, 0.014, 0.006), [0.33, 0.35, 0.39], [0, 1.062, 0.138]);
  const s = SCREENS.defib; put(roundBox(s.w + 0.022, s.h + 0.022, 0.012, 0.005), C.black, [s.at[0], s.at[1], 0.144]);
  for (let i = 0; i < 4; i++) put(roundBox(0.036, 0.014, 0.012, 0.004), C.hub, [-0.125 + i * 0.05, 0.990, 0.146]);
  put(cylinder(0.021, 0.022, 18), C.shell, [0.12, 1.122, 0.152], 'x'); put(box(0.005, 0.020, 0.004), C.oxygen, [0.12, 1.128, 0.1635]);
  put(cylinder(0.034, 0.010, 20), C.black, [0.12, 1.06, 0.147], 'x');                             // around the charge button
  put(cylinder(0.016, 0.020, 14), C.dark, [PORTS.defib[0], PORTS.defib[1], 0.148], 'x'); put(cylinder(0.010, 0.026, 12), [0.30, 0.45, 0.62], [PORTS.defib[0], PORTS.defib[1], 0.154], 'x');
  put(pipe(rounded([[-0.13, 1.16, 0], [-0.13, 1.222, 0], [0.13, 1.222, 0], [0.13, 1.16, 0]], 0.03), 0.012), C.dark);
  for (const d of [-1, 1]) {                                                                       // the hard paddles in their cradles
    put(roundBox(0.035, 0.13, 0.12, 0.01), C.hub, [d * 0.204, 1.05, -0.01]); for (const h of [1.015, 1.095]) put(box(0.03, 0.016, 0.02), C.dark, [d * 0.23, h, -0.01]); put(cylinder(0.013, 0.12, 12), C.dark, [d * 0.245, 1.055, -0.01]);
    put(bakeHose({ a: [d * 0.245, 0.997, -0.01], b: [d * 0.27, 0.93, -0.06], c: [d * 0.17, 1.0, -0.135], r: 0.005 }, 12, 6), C.black);
  }
  return done();
}

/** IV pole on five castors with its hook bar and the infusion pump clamped to it. The pump's display is drawn by the scene. */
export function poleMesh() {
  const { put, done } = builder(), y = 1.25, x = 0.07;
  star(put, 0.26, 0.034, C.grey);
  put(cylinder(0.017, 1.02, 14), C.chrome, [0, 0.61, 0]); put(cylinder(0.011, 0.92, 12), C.chrome, [0, 1.55, 0]); put(cylinder(0.025, 0.05, 16), C.dark, [0, 1.12, 0]); put(cylinder(0.014, 0.05, 12), C.dark, [0, 1.12, -0.03], 'x');
  put(cylinder(0.007, 0.42, 10), C.chrome, [x, 1.985, 0], 'z'); for (const hx of [-0.14, 0.28]) put(sphere(0.011, 0.011, 0.011, 10, 6), C.chrome, [hx, 1.985, 0]); put(cylinder(0.017, 0.03, 12), C.dark, [0, 1.985, 0]);
  put(roundBox(0.14, 0.20, 0.10, 0.014, 2), C.white, [x, y, 0]); put(roundBox(0.12, 0.085, 0.010, 0.004), C.dark, [x, 1.298, 0.048]);
  for (let i = 0; i < 6; i++) put(roundBox(0.026, 0.017, 0.010, 0.004), i === 4 ? C.oxygen : i === 5 ? C.drawer : C.hub, [x - 0.036 + (i % 3) * 0.036, 1.228 - Math.floor(i / 3) * 0.028, 0.050]);
  put(box(0.10, 0.004, 0.004), C.grey, [x, 1.178, 0.050]);
  // its back, which the arm's side of the room looks at: the clamp round the pole, a data plate, the slots of its vent, the mains lead
  put(roundBox(0.07, 0.07, 0.05, 0.010), C.dark, [0, y + 0.02, -0.050]); put(cylinder(0.018, 0.03, 12), C.hub, [0, y + 0.02, -0.088], 'x');
  put(box(0.055, 0.045, 0.003), C.paper, [x + 0.024, y + 0.045, -0.0505]); for (let i = 0; i < 4; i++) put(box(0.055, 0.005, 0.003), C.dark, [x + 0.024, y - 0.015 - i * 0.014, -0.0503]);
  put(bakeHose({ a: [x + 0.03, 1.165, -0.045], b: [x + 0.05, 0.45, -0.14], c: [0.012, 0.30, -0.012], r: 0.004 }, 18, 6), C.dark);
  put(box(0.075, 0.09, 0.008), C.shell, [-0.045, PORTS.transducer[1], 0.002]); put(cylinder(0.024, 0.03, 14), C.dark, [0, PORTS.transducer[1], 0]);     // the plate the arterial line's transducer clips to
  for (const [q, up] of [[PORTS.pumpIn, 1], [PORTS.pumpOut, -1]]) put(cylinder(0.007, 0.020, 10), C.paper, [q[0], q[1] - up * 0.006, q[2]]);
  return done();
}

/** A syringe pump clamped to the pole, about its own middle: body, cradle for the syringe, dark bezel around its screen. The plunger and barrel are apart. */
export function syringePumpMesh() {
  const { put, done } = builder(); put(roundBox(0.26, 0.08, 0.12, 0.012, 2), C.white, [0, 0, 0]); put(box(0.20, 0.014, 0.04), C.top, [-0.02, 0.046, 0.035]);
  put(box(0.106, 0.056, 0.004), C.black, [0.065, -0.004, 0.0605]); for (let i = 0; i < 3; i++) put(roundBox(0.020, 0.012, 0.008, 0.003), i ? C.hub : C.oxygen, [-0.10 + i * 0.028, -0.018, 0.060]);
  put(roundBox(0.05, 0.05, 0.06, 0.010), C.dark, [-0.148, 0, -0.01]); return done();
}
/** What the pump pushes, from the seal (x = 0) outward: rubber seal, rod, thumb plate, the pump's driver. */
export function plungerMesh() {
  const { put, done } = builder(), w = [0.93, 0.94, 0.95];
  put(cylinder(0.0138, 0.006, 14), C.black, [0.003, 0, 0], 'z'); put(cylinder(0.004, 0.116, 8), w, [0.063, 0, 0], 'z'); put(cylinder(0.017, 0.004, 14), w, [0.122, 0, 0], 'z'); put(roundBox(0.018, 0.045, 0.04, 0.005), C.grey, [0.133, 0, 0]); return done();
}
/** The syringe's barrel from its tip end (x = 0), and the luer tip before it: glass. */
export function barrelMesh() { const { put, done } = builder(), g = [1, 1, 1]; put(cylinder(0.0145, 0.11, 16), g, [0.055, 0, 0], 'z'); put(cylinder(0.004, 0.014, 8), g, [-0.007, 0, 0], 'z'); return done(); }

/** The monitor's stand, with the module the cables plug into. The monitor itself is monitorMesh. */
export function standMesh() {
  const { put, done } = builder(); star(put, 0.29, 0.036, [0.34, 0.35, 0.38]);
  put(cylinder(0.024, 1.44, 16), [0.40, 0.41, 0.44], [0, 0.82, 0]); put(cylinder(0.031, 0.05, 16), C.dark, [0, 0.86, 0]);
  put(pipe(rounded([[0, 0.86, 0], [-0.075, 0.86, 0], [-0.075, 0.92, 0]], 0.02), 0.006), C.chrome);          // a hook for spare cables
  put(roundBox(0.09, 0.09, 0.05, 0.012), C.dark, [0, 1.52, -0.012]);                                        // the head the monitor is screwed to
  put(turned(roundBox(0.21, 0.052, 0.09, 0.010), 'y', -0.55, [-0.02, 0, 0.03]), C.white, [0, 1.245, 0]);
  for (const [k, c] of [['leads', C.oxygen], ['cuff', C.grey], ['clip', [0.24, 0.46, 0.72]]]) put(cylinder(0.011, 0.014, 12), c, [PORTS[k][0], PORTS[k][1] + 0.005, PORTS[k][2]]);
  return done();
}
/** The monitor: a flat housing a metre wide, its screen on +z. */
export function monitorMesh() {
  const { put, done } = builder(), c = [0.13, 0.14, 0.16];
  put(roundBox(1.0, 0.56, 0.05, 0.014, 2), c, [0, 0, 0.015]); put(roundBox(0.62, 0.36, 0.045, 0.02), [0.20, 0.21, 0.24], [0, 0, -0.022]); put(roundBox(0.12, 0.12, 0.03, 0.008), C.hub, [0, 0, -0.050]);
  for (let i = 0; i < 6; i++) put(box(0.26, 0.006, 0.004), C.black, [0, 0.13 - i * 0.012, -0.045]);          // the slots of its vent
  return done();
}

/** Anaesthesia machine. Its front faces -x, the foot of the bed, where the camera and the team see it; the breathing system is on
 *  the side of the patient's head (-z). hoses: with the two gas hoses that come from the wall panel. */
export function ventMesh(hoses = true) {
  const { put, done } = builder();
  for (const x of [-0.20, 0.20]) for (const z of [-0.18, 0.18]) castor(put, x, z, 0.05, 0.122);
  put(roundBox(0.54, 0.06, 0.50, 0.02), C.grey, [0, 0.146, 0]); put(roundBox(0.03, 0.026, 0.42, 0.012), C.drawer, [-0.276, 0.118, 0]);   // chassis, and the bar of its brake
  put(roundBox(0.46, 0.63, 0.48, 0.016, 2), C.white, [0.02, 0.482, 0]);
  for (const [y, h] of [[0.275, 0.175], [0.462, 0.175], [0.650, 0.175]]) { put(roundBox(0.022, h, 0.445, 0.008), C.shell, [-0.214, y, 0]); put(roundBox(0.024, 0.018, 0.22, 0.007), C.grey, [-0.232, y + h / 2 - 0.034, 0]); }
  put(roundBox(0.55, 0.035, 0.53, 0.014), C.top, [-0.012, 0.806, 0]);
  // housing on the right, post on the left, and the shelf across the top
  put(roundBox(0.15, 0.61, 0.30, 0.016, 2), C.white, [0.175, 1.120, 0.10]); put(cylinder(0.012, 0.62, 12), C.chrome, [0.215, 1.125, -0.215]);
  put(roundBox(0.32, 0.032, 0.52, 0.014), C.top, [0.105, 1.436, 0]);
  // the ventilator's screen on its arm
  const s = SCREENS.vent, lean = [Math.cos(s.lean), Math.sin(s.lean)]; put(turned(roundBox(0.034, s.h + 0.04, s.w + 0.04, 0.012, 2), 'z', -s.lean), C.dark, [s.at[0] + 0.0175 * lean[0], s.at[1] - 0.0175 * lean[1], s.at[2]]); put(roundBox(0.09, 0.05, 0.06, 0.01), C.hub, [0.065, 1.27, 0.10]);
  // two vaporizers with their colour-coded dials, on the front of the housing
  put(roundBox(0.022, 0.03, 0.25, 0.006), C.chrome, [0.093, 1.085, 0.085]);
  for (const [z, c] of [[0.02, C.sevo], [0.135, C.iso]]) { put(roundBox(0.095, 0.155, 0.088, 0.014), C.shell, [0.056, 0.985, z]); put(cylinder(0.036, 0.030, 22), c, [0.052, 1.076, z]); put(cylinder(0.022, 0.012, 16), C.dark, [0.052, 1.096, z]); put(box(0.004, 0.045, 0.055), c, [0.008, 0.955, z]); put(box(0.004, 0.030, 0.012), C.pane, [0.008, 1.012, z]); }
  // fresh gas: a knob for each gas, and the pressure gauge
  for (const [y, c] of [[0.885, C.oxygen], [0.945, C.air], [1.005, [0.24, 0.42, 0.74]]]) { put(cylinder(0.019, 0.012, 14), C.dark, [0.096, y, 0.215], 'z'); put(cylinder(0.014, 0.034, 12), c, [0.086, y, 0.215], 'z'); }
  put(cylinder(0.027, 0.016, 20), C.paper, [0.094, 1.075, 0.219], 'z'); put(pipe(Array.from({ length: 20 }, (_, i) => [0, Math.cos(i / 10 * Math.PI) * 0.027, Math.sin(i / 10 * Math.PI) * 0.027]), 0.004, { closed: true, normal: [1, 0, 0], sides: 6 }), C.hub, [0.088, 1.075, 0.219]); put(box(0.003, 0.022, 0.003), C.drawer, [0.085, 1.080, 0.219]);
  // breathing system: absorber on the worktop, the block over it with the two limb connectors, the pressure valve and the bag
  put(cylinder(0.060, 0.150, 22), [0.90, 0.89, 0.86], [-0.13, 0.905, -0.12]); for (const y of [0.830, 0.980]) put(cylinder(0.066, 0.020, 22), C.dark, [-0.13, y, -0.12]);
  put(roundBox(0.20, 0.06, 0.19, 0.016, 2), C.grey, [-0.13, 1.015, -0.12]);
  for (const [x, y, z] of PORTS.limbs) { put(cylinder(0.0135, 0.050, 14), C.shell, [x, y - 0.022, z]); put(cylinder(0.018, 0.014, 14), C.dark, [x, 1.047, z]); }
  put(cylinder(0.013, 0.036, 12), C.chrome, [-0.09, 1.058, -0.175]); put(cylinder(0.022, 0.018, 16), C.dark, [-0.09, 1.082, -0.175]);
  put(pipe(rounded([[-0.13, 1.012, -0.19], [-0.13, 1.012, -0.24], [-0.13, 0.975, -0.24]], 0.02), 0.013, { normal: [1, 0, 0] }), C.shell); put(sphere(0.042, 0.075, 0.034, 16, 10), [0.17, 0.32, 0.28], [-0.13, 0.908, -0.24]);
  // the bellows' base (the dome and the bellows are drawn by the scene), and its hose to the block
  put(cylinder(0.090, 0.036, 26), C.dark, [MOVING.bellows[0], MOVING.bellows[1] - 0.018, MOVING.bellows[2]]); put(bakeHose({ a: [-0.035, 1.015, -0.13], b: [0.00, 1.0, -0.14], c: [0.00, 0.845, -0.15], r: 0.012 }, 12, 8), C.shell);
  if (hoses) for (const [a, c, z] of [[-0.62, C.oxygen, -0.03], [-0.55, C.air, 0.03]]) put(bakeHose({ a: [0.462, 1.085, a], b: [0.47, 0.20, a + 0.16], c: [0.245, 0.50, z], r: 0.0075 }, 20, 8), c);
  return done();
}
/** The glass dome over the bellows, and the pleated bellows (MOVING.bellowsH high; the scene scales it as it empties and fills). Both stand at MOVING.bellows. */
export const domeMesh = () => { const m = lathe([[0.080, 0], [0.080, 0.225], [0.075, 0.245], [0.060, 0.262], [0.034, 0.273], [0.0005, 0.277]], 26); return m; };
export const bellowsMesh = () => { const p = [[0.0005, 0], [0.060, 0]], n = 9; for (let i = 0; i < n; i++) p.push([0.052, (i + 0.5) / n * MOVING.bellowsH * 0.94], [0.064, (i + 1) / n * MOVING.bellowsH * 0.94]); p.push([0.060, MOVING.bellowsH], [0.0005, MOVING.bellowsH]); return lathe(p, 22); };
