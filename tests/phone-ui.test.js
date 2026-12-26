// Phone-layout guards found from a real iPhone recording: class names that collide with a full-screen component,
// the quality control's reaction to loading pauses, and the portrait camera pull-back for close-ups.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Renderer, PHONE_TIER } from '../src/web/gl/renderer.js';
import { Scene } from '../src/web/scene.js';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'web');
const read = (f) => fs.readFileSync(path.join(WEB, f), 'utf8');
/** both stylesheets, in the order the page loads them */
const sheet = () => read('styles.css') + read('phone.css');
const sources = () => [...fs.readdirSync(WEB).filter(f => f.endsWith('.js')), ...fs.readdirSync(path.join(WEB, 'gl')).filter(f => f.endsWith('.js')).map(f => 'gl/' + f)];

/** classes the stylesheet lays out as a window of their own (fixed or absolute, stretched, or with their own rows) */
function components() {
  const css = sheet().replace(/\/\*[\s\S]*?\*\//g, ''), out = new Set();
  for (const m of css.matchAll(/(^|[}\s,])\.([a-zA-Z][\w-]*)\s*\{([^}]*)\}/g)) if (/position:\s*(fixed|absolute)|inset:\s*\d/.test(m[3])) out.add(m[2]);
  return out;
}

test('no state class added to an element is also the name of a full-screen component', () => {
  // the instrument table once marked its ready state with "live", the live-instructor window's class: the tiles filled the screen
  const comp = components(), bad = [];
  assert.ok(comp.has('live') && comp.has('echo'), 'the scan sees the positioned components');
  for (const f of sources()) {
    const src = read(f);
    for (const m of src.matchAll(/class(?:Name)?\s*:\s*(['"`])[^'"`]*\1\s*\+\s*\(([^)]*)\)/g))          // class: 'base' + (cond ? ' state' : '')
      for (const s of m[2].matchAll(/['"`]\s*([a-zA-Z][\w-]*)\s*['"`]/g)) if (comp.has(s[1])) bad.push(`${f}: ${m[0].slice(0, 80)}`);
    for (const m of src.matchAll(/classList\.(?:add|toggle)\(\s*['"`]([\w-]+)['"`]/g)) if (comp.has(m[1])) bad.push(`${f}: classList ${m[1]}`);
    for (const m of src.matchAll(/class(?:Name)?\s*:\s*([^,{}\n]*\?[^,{}\n]*)/g))                          // class: cond ? 'state' : 'other' (the score bars' "low" once took the size of a container of that name)
      for (const s of m[1].slice(m[1].indexOf('?')).matchAll(/['"`]\s*([a-zA-Z][\w-]*)\s*['"`]/g)) if (comp.has(s[1])) bad.push(`${f}: ${m[0].slice(0, 80)}`);
  }
  assert.deepEqual(bad, []);
});

test('the instrument table marks its ready tiles with its own class, and the smoke test looks for it', () => {
  assert.match(read('ui.js'), /'pw-table' \+ \(live \? ' ready' : ''\)/);
  assert.match(sheet(), /\.pw-table\.ready \.pw-tool/);
  assert.match(fs.readFileSync(path.join(WEB, '..', '..', 'scripts', 'smoke.js'), 'utf8'), /\.pw-table\.ready \.pw-tool/);
});

const pacer = (tier) => { const r = { tier, _pace: { ema: 16, slow: 0, fast: 0, block: -1, blockUntil: 0 } }; r.setTier = (i) => { r.tier = Math.max(0, Math.min(5, i)); }; r.pace = Renderer.prototype.pace; return r; };
const run = (r, frames) => { let now = 0; for (const ms of frames) { now += ms; r.pace(ms, now); } return r.tier; };
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('quality control: loading pauses do not lower the picture, steady slow frames do', () => {
  assert.equal(run(pacer(PHONE_TIER), rep(900, i => (i % 150 < 4 ? 250 : 33))), PHONE_TIER, 'four 250 ms frames every 5 s at 30 frames/s: no change');
  assert.ok(run(pacer(PHONE_TIER), rep(60, () => 50)) > PHONE_TIER, '20 frames/s for 3 s: one step down at least');
  assert.ok(run(pacer(PHONE_TIER), rep(30, () => 125)) > PHONE_TIER, '8 frames/s (every frame long) still counts as slow');
  assert.equal(run(pacer(PHONE_TIER), rep(900, () => 16)), 0, '60 frames/s for 14 s: back up to the sharpest step');
  assert.equal(run(pacer(3), rep(900, () => 33)), 3, '30 frames/s (a phone capped by Low Power Mode): left where it is');
});

test('phones start no lower than 1.5 device pixels per CSS pixel', () => {
  assert.ok(PHONE_TIER <= 1);
});

test('a phone held upright looks along the bed, and close-ups are not pulled back like the overview', () => {
  const src = read('scene.js');
  // the overview turns toward the foot of the bed as the screen gets narrower, instead of only standing further back
  const mk = (w, h) => { const s = Object.assign(Object.create(Scene.prototype), { canvas: { clientWidth: w, clientHeight: h } }); s._measure(); return s; };   // the real one measures in its constructor and once a frame
  const wide = mk(1280, 800), tall = mk(393, 852), square = mk(700, 860);
  const cw = wide._overview(), ct = tall._overview(), cs = square._overview();
  assert.equal(wide.along, 0, 'a wide screen: the overview it always had');
  assert.ok(tall.along > 0.9, 'a phone upright: turned as far as it goes');
  assert.ok(ct.yaw < cw.yaw - 0.6, 'the phone looks along the bed, not across it');
  assert.ok(ct.dist < cw.dist, 'and it comes closer, it does not retreat');
  assert.ok(cs.yaw > ct.yaw && cs.yaw < cw.yaw, 'a tall window that is not a phone: part of the way');
  const none = mk(0, 0), cn = none._overview();
  assert.ok(none.along === 0 && cn.yaw === cw.yaw, 'no canvas size yet: the wide overview, never NaN');
  // the pull-back still grows with the camera distance, and is smaller for an overview that has already turned
  const m = src.match(/pull = \(asp < 1\.25 \? \(Math\.min\(2\.1, 1\.25 \/ asp\) - 1\) \* \(0\.35 \+ 0\.65 \* smooth01\(1\.4, 2\.7, this\.dist\)\) : 0\) \* \(1 - 0\.55 \* \(this\.view === 'default' \? this\.along \|\| 0 : 0\)\)/);
  assert.ok(m, 'the pull-back depends on the camera distance and on how far the overview has turned');
  const smooth01 = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const factor = (dist, asp, along = 0) => 1 + (asp < 1.25 ? (Math.min(2.1, 1.25 / asp) - 1) * (0.35 + 0.65 * smooth01(1.4, 2.7, dist)) : 0) * (1 - 0.55 * along);
  const asp = 393 / 659;
  assert.ok(factor(3.1, asp) > 2, 'a view that has not turned still stands back far enough to fit the bay');
  const turned = factor(2.6, asp, 1);
  assert.ok(turned > 1.3 && turned < factor(2.6, asp), 'the overview, turned along the bed, stands back less');
  assert.ok(factor(0.8, asp) < 1.45, 'a guided close-up stays close');
  assert.equal(factor(0.8, 16 / 9), 1, 'landscape: unchanged');
});

test('while an instrument is held, a phone hides the panel and keeps the hint on one line', () => {
  const css = sheet(), ho = read('handson.js');
  assert.match(ho, /classList\.add\('ho-on'\)/); assert.match(ho, /classList\.remove\('ho-on'\)/);
  assert.match(css, /\.ho-on \.hud-left, \.ho-on \.hud-panel/);
  assert.match(css, /\.ho-chip \{ width: max-content; max-width: calc\(100vw - 24px\); \}/);
});

test('Home Screen web app: manifest, icons and iPhone meta tags are in place and served types exist', () => {
  const html = read('index.html'), man = JSON.parse(read('manifest.webmanifest'));
  assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png">/);
  assert.match(html, /apple-mobile-web-app-status-bar-style" content="black-translucent"/);
  assert.match(html, /viewport-fit=cover/, 'the page reaches under the notch and the home indicator');
  assert.equal(man.display, 'standalone'); assert.equal(man.start_url, '/');
  for (const ic of man.icons) {
    const buf = fs.readFileSync(path.join(WEB, ic.src.slice(1)));
    if (ic.type === 'image/png') {
      assert.equal(buf.toString('latin1', 1, 4), 'PNG', ic.src);
      const [w, h] = ic.sizes.split('x').map(Number);
      assert.equal(buf.readUInt32BE(16), w, ic.src + ' width'); assert.equal(buf.readUInt32BE(20), h, ic.src + ' height');
    }
  }
  assert.equal(fs.readFileSync(path.join(WEB, 'apple-touch-icon.png')).readUInt32BE(16), 180);
  const server = fs.readFileSync(path.join(WEB, '..', 'server', 'server.js'), 'utf8');
  assert.match(server, /'\.webmanifest': 'application\/manifest\+json'/); assert.match(server, /'\.png': 'image\/png'/);
});

test("a phone on its side: the patient's words sit beside the monitor, with Safari's toolbars or without them", () => {
  const css = sheet(), covers = [];
  for (const m of css.matchAll(/@media([^{]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g)) {           // the blocks that take .say out of the middle of the screen
    if (!/\.say\s*\{[^}]*\bright:/.test(m[2])) continue;
    const h = /max-height:\s*(\d+)px/.exec(m[1]), w = /min-width:\s*(\d+)px/.exec(m[1]);
    if (h && w) covers.push({ maxH: +h[1], minW: +w[1] });
    assert.match(m[2], /\.say\s*\{[^}]*\btop:\s*auto/, 'the place under the top bar (styles.css) is given up: with it still in force they lay on the patient\'s face, whatever `bottom` said');
  }
  assert.ok(covers.length, 'some rule moves the patient\'s words aside on a phone on its side');
  // centred, the bubble lies across the panel and the monitor and is sliced by both. Safari leaves 260-360 px of height;
  // added to the Home Screen there are no toolbars, so the same phones are 375-430 px tall.
  for (const [phone, w, h] of [['iPhone X / 11', 812, 375], ['iPhone 15 Pro', 852, 393], ['iPhone 15 Pro Max', 932, 430],
    ['iPhone 15 in Safari', 852, 342], ['iPhone SE in Safari', 667, 325], ['iOS 26 Safari', 760, 269]])
    assert.ok(covers.some(c => h <= c.maxH && w >= c.minW), `${phone} on its side (${w}x${h}) leaves the words centred over the panel and the monitor`);
});

test('iOS 26 Safari toolbars: the app root carries the dark background they are tinted from', () => {
  assert.match(sheet(), /\.app \{ background-color: var\(--bg\); \}/);
});

test('a lost 3D context saves the case and, once returned, reloads to offer the resume', () => {
  const main = read('main.js');
  assert.match(main, /addEventListener\('webglcontextlost', \(e\) => \{ e\.preventDefault\(\); sim\.setSpeed\(0\); sim\.save\(\); \}\)/);
  assert.match(main, /addEventListener\('webglcontextrestored', \(\) => \{ sim\.save\(\); location\.reload\(\); \}\)/);
});
