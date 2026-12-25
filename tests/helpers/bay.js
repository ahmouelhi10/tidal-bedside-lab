// The real bedside scene, run in Node. The graphics card is replaced by a stand-in that only counts, so a test can look at a
// whole frame - what is drawn, where it is, and in how many calls - without a browser.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Scene } from '../../src/web/scene.js';
import { parseGlb } from '../../src/web/gl/gltf.js';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'web', 'assets');
const file = (f) => { const b = fs.readFileSync(path.join(ASSETS, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
let glb = null, meta = null, inst = null;

/** WebGL2 as far as the renderer can tell: every constant is 1, every create gives an object, and the draws are counted. */
export function countingGl() {
  const n = { draws: 0, calls: 0 }, known = {
    getShaderParameter: () => true, getProgramParameter: () => true, getParameter: () => 4, checkFramebufferStatus: () => 1, getExtension: () => ({}),
    getUniformLocation: (p, name) => ({ name }), drawElements: () => { n.draws++; }, drawArrays: () => { n.draws++; },
  };
  const gl = new Proxy({}, { get: (t, k) => { k = String(k); if (/^[A-Z][A-Z_0-9]+$/.test(k)) return 1; return (...a) => { n.calls++; return known[k] ? known[k](...a) : k.startsWith('create') ? {} : undefined; }; } });
  return { gl, n };
}

/** A bay with a patient in it. size: the canvas in CSS pixels. frame(p) draws one frame and returns what was drawn in the picture
 *  (the shadow pass is counted but not listed): [{ mesh: its name in the scene, M: model matrix, o: options, bend: the raised head of the bed it curves with, or null }]. */
export function bay(spec = {}, { size = [1280, 800], tone = 2 } = {}) {
  globalThis.window ??= { devicePixelRatio: 1 };
  glb ??= parseGlb(file('patient.glb')); meta ??= JSON.parse(fs.readFileSync(path.join(ASSETS, 'patient.json'), 'utf8')); inst ??= parseGlb(file('instruments.glb'));
  const { gl, n } = countingGl(), canvas = { width: 0, height: 0, clientWidth: size[0], clientHeight: size[1], getContext: () => gl, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: size[0], height: size[1] }) };
  const scene = new Scene(canvas, { width: 1024, height: 512 });
  scene.asset = { glb, meta, tex: {} };
  scene.instruments = Object.fromEntries(Object.entries(inst.meshes).map(([name, m]) => [name, m.prims.map(pr => ({ g: scene.r.upload({ pos: pr.pos, nrm: pr.nrm, w: new Float32Array(pr.pos.length / 3 * 2), idx: pr.idx }), color: [1, 1, 1], alpha: 1, metal: 0, mat: pr.material?.name || '' }))]));
  scene.setPatient({ sex: 'M', age: 45, heightCm: 176, weightKg: 78, ...spec }, tone);
  scene.setCamera('default');
  const names = { get: (g) => Object.entries(scene.g).find(([, v]) => v === g)?.[0] };      // looked up each time: some of them are made again for each patient
  const draw = scene.r.draw.bind(scene.r); let list = [];
  scene.r.draw = (g, M, o = {}) => { if (scene.r.mode === 'main') list.push({ mesh: names.get(g) || Object.entries(scene.body.g).find(([, v]) => v === g)?.[0] || 'part', g, M, o, bend: (o.bend !== false && scene.r.bend) || null }); return draw(g, M, o); };
  return { scene, gl: n, frame(p, dt = 1 / 60) { list = []; const before = n.draws; scene.draw(dt, p); list.calls = n.draws - before; return list; } };
}
