// Tap-tap instrument use (WCAG 2.5.7, an alternative to dragging; easier on a phone): tap the instrument on the table,
// then tap the spot on the patient. Run against the real HandsOn class with a minimal stand-in for the page.
import test from 'node:test';
import assert from 'node:assert/strict';

const listeners = { window: {}, canvas: {} };
const on = (bag) => (type, fn) => { (bag[type] ??= []).push(fn); };
const node = () => ({ className: '', textContent: '', append() {}, remove() {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
const bodyClasses = new Set();
globalThis.window ??= {}; window.addEventListener = on(listeners.window);
globalThis.document ??= {}; document.documentElement ??= {};
document.createElement = () => node();
document.body = { append() {}, classList: { add: (c) => bodyClasses.add(c), remove: (c) => bodyClasses.delete(c), contains: (c) => bodyClasses.has(c) } };
globalThis.requestAnimationFrame ??= () => 0;

const { HandsOn } = await import('../src/web/handson.js');

const ARM = [0.3, 0.9, 0.5];
const scene = {
  canvas: { style: {}, addEventListener: on(listeners.canvas) },
  world: { arm: ARM }, chestSites: null, ghost: null, gest: { marks: [] }, t: 0,
  // the patient is everything right of x = 100 on the screen; there the hit is the arm itself
  pickBody: (x) => (x > 100 ? { p: [...ARM], n: [0, 1, 0] } : null),
  normalAt: () => [0, 1, 0],
};
const fire = (bag, type, e) => { for (const fn of bag[type] || []) fn({ stopImmediatePropagation() {}, preventDefault() {}, target: null, ...e }); };
const step = { hand: { tool: 'tourniquet', gesture: 'place', target: 'arm', radiusCm: 4 } };

test('a tap on the instrument keeps it in hand; a tap on the patient uses it there', () => {
  const ho = new HandsOn({ scene, ui: {} }); let result = 'none';
  ho.grab('tourniquet', { clientX: 20, clientY: 400 }, step, {}, (r) => { result = r; });
  assert.ok(bodyClasses.has('ho-on'), 'a phone hides the panel while an instrument is in hand');
  fire(listeners.window, 'pointerup', { clientX: 22, clientY: 403 });             // released on the tile: a tap
  assert.equal(ho.active?.phase, 'armed'); assert.equal(result, 'none');
  fire(listeners.canvas, 'pointerdown', { clientX: 50, clientY: 300 });            // a tap off the patient: still in hand
  assert.equal(ho.active?.phase, 'armed');
  fire(listeners.canvas, 'pointerdown', { clientX: 200, clientY: 300 });           // the patient tapped on the site
  assert.equal(ho.active, null, 'done');
  assert.equal(result.res.ok, true); assert.equal(result.res.distCm, 0);
  assert.ok(!bodyClasses.has('ho-on'), 'the panel comes back');
});

test('a tap with the wrong instrument is reported as the wrong tool', () => {
  const ho = new HandsOn({ scene, ui: {} }); let result = null;
  ho.grab('scalpel', { clientX: 20, clientY: 400 }, step, {}, (r) => { result = r; });
  fire(listeners.window, 'pointerup', { clientX: 20, clientY: 400 });
  fire(listeners.canvas, 'pointerdown', { clientX: 200, clientY: 300 });
  assert.equal(result.wrongTool, 'scalpel');
});

test('dragging off the patient and letting go still puts the instrument back on the table', () => {
  const ho = new HandsOn({ scene, ui: {} }); let result = 'none';
  ho.grab('tourniquet', { clientX: 20, clientY: 400 }, step, {}, (r) => { result = r; });
  fire(listeners.window, 'pointermove', { clientX: 60, clientY: 250 });
  fire(listeners.window, 'pointerup', { clientX: 60, clientY: 250 });               // moved 160 px and released off the patient
  assert.equal(ho.active, null); assert.equal(result, 'none');
});

test('the classic drag onto the site still works', () => {
  const ho = new HandsOn({ scene, ui: {} }); let result = null;
  ho.grab('tourniquet', { clientX: 20, clientY: 400 }, step, {}, (r) => { result = r; });
  fire(listeners.window, 'pointermove', { clientX: 200, clientY: 300 });
  fire(listeners.window, 'pointerup', { clientX: 200, clientY: 300 });
  assert.equal(result.res.ok, true);
});
