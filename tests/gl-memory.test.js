// The graphics card keeps what is not freed: a patient changed in the case menu, or the next case, must not leave the old one there.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Renderer } from '../src/web/gl/renderer.js';

/** A stand-in for WebGL2 that only remembers which objects are alive. */
function fakeGl() {
  const alive = { buffer: new Set(), vao: new Set() }; let n = 0;
  const known = {
    createBuffer: () => { const o = { b: ++n }; alive.buffer.add(o); return o; }, deleteBuffer: (o) => alive.buffer.delete(o),
    createVertexArray: () => { const o = { v: ++n }; alive.vao.add(o); return o; }, deleteVertexArray: (o) => alive.vao.delete(o),
  };
  return { alive, gl: new Proxy(known, { get: (t, k) => t[k] ?? (/^[A-Z_0-9]+$/.test(String(k)) ? 1 : () => null) }) };
}
const mesh = (full) => ({ pos: new Float32Array(9), nrm: new Float32Array(9), w: new Float32Array(6), idx: new Uint16Array([0, 1, 2]), ...(full ? { tint: new Float32Array(9), uv: new Float32Array(6), jw: new Float32Array(9), face: [new Float32Array(9), null, new Float32Array(9), null] } : {}) });

test('releasing a mesh frees everything it put on the graphics card, whatever it carried', () => {
  for (const full of [false, true]) {
    const { alive, gl } = fakeGl(), r = Object.assign(Object.create(Renderer.prototype), { gl });
    const kept = r.upload(mesh(full)), before = alive.buffer.size;
    for (let i = 0; i < 20; i++) { const g = r.upload(mesh(full)); assert.ok(alive.buffer.size > before, 'the mesh is on the card'); r.release(g); }
    assert.equal(alive.buffer.size, before, 'twenty patients later, only the one on screen is left'); assert.equal(alive.vao.size, 1);
    r.release(kept); assert.equal(alive.buffer.size, 0); assert.equal(alive.vao.size, 0);
  }
});

test('releasing twice, or nothing at all, is harmless', () => {
  const { alive, gl } = fakeGl(), r = Object.assign(Object.create(Renderer.prototype), { gl }), g = r.upload(mesh(true));
  r.release(g); r.release(g); r.release(null); r.release(undefined); assert.equal(alive.buffer.size, 0);
});

test('the drawing buffer is sized from a box that is measured only when it changes', () => {
  const { gl } = fakeGl(), reads = { n: 0 };
  const cv = { width: 0, height: 0, get clientWidth() { reads.n++; return 390; }, get clientHeight() { return 844; } };
  let fire = null; globalThis.ResizeObserver = class { constructor(fn) { fire = fn; } observe() {} };   // iOS Safari has had one since 13.4
  globalThis.window = { devicePixelRatio: 3 };
  try {
    const r = Object.assign(Object.create(Renderer.prototype), { gl, canvas: cv, q: { dpr: 2 }, _boxed: true, _ro: new ResizeObserver(() => { r._boxed = true; }) });
    r.resize(); assert.equal(r.w, 780, 'the buffer is the box times the pixel ratio, capped by the quality step');
    const once = reads.n; assert.ok(once > 0);
    for (let i = 0; i < 30; i++) r.resize();
    assert.equal(reads.n, once, 'half a second of frames: the page is never laid out again');
    fire(); r.resize(); assert.ok(reads.n > once, 'the phone was turned: measured again');
  } finally { delete globalThis.ResizeObserver; delete globalThis.window; }
});

test('a browser with no ResizeObserver measures every frame, as it always did', () => {
  const { gl } = fakeGl(), reads = { n: 0 };
  const cv = { width: 0, height: 0, get clientWidth() { reads.n++; return 800; }, get clientHeight() { return 600; } };
  globalThis.window = { devicePixelRatio: 1 };
  try {
    const r = Object.assign(Object.create(Renderer.prototype), { gl, canvas: cv, q: { dpr: 2 }, _boxed: true, _ro: null });
    for (let i = 0; i < 5; i++) r.resize();
    assert.equal(reads.n, 5); assert.equal(r.w, 800);
  } finally { delete globalThis.window; }
});
