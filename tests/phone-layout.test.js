// The phone screen (src/web/phone.js): the patient and the vital signs stay in view and one other thing is open at a time.
// Run against the real class with a stand-in for the page (helpers/mini-dom.js); the stylesheet's side is read as text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { install } from './helpers/mini-dom.js';
import { mk, scen } from './helpers/bots.js';

const page = install();
const { PhoneUI, PHONE, ON_ITS_SIDE, NARROW } = await import('../src/web/phone.js');
const { t, setLang, rhythmName } = await import('../src/web/i18n.js'); setLang('en');
const read = (f) => fs.readFileSync(new URL('../src/web/' + f, import.meta.url), 'utf8');
const ALL = { ecgLeads: true, spo2Probe: true, nibp: true, capnography: true };

/** The part of ui.js that phone.js works on: the same elements in the same order, and the same open and close functions. */
function mkUi(p = mk(), screen = true) {
  page.phone(screen); const n = page.node, d = { root: n('app') }, ui = { dom: d, root: d.root, monitor: { watch() {} }, menuOpen: false, panelOpen: false, level: 'beginner', teach: false, effLines: [], coach: null,
    sim: { patient: p, speed: 1, finished: false, scenarioId: null, setSpeed(v) { this.speed = v; } } };
  Object.assign(d, { clock: n('clock'), spacer: n('spacer'), speed: n('seg'), btnLog: n('ghost', 'button'), btnBrief: n('ghost', 'button'), liveChip: n('live-chip', 'button'), btnNew: n('ghost', 'button'), btnFinish: n('primary', 'button'),
    opts: n('opts', 'details'), optActs: n('opt-acts'), optIcon: n('', 'span'), alarm: n('alarm'), alarmText: n('alarm-t', 'span'), band: n('band'), cprBar: n('cprbar'), say: n('say'), left: n('hud-left'), card: n('scen'), panelWrap: n('hud-panel'), right: n('hud-right'), monWrap: n('monWrap'), monAttach: n('mon-attach', 'button'), effects: n('card'), logBox: n('logpop'), dock: n('hud-dock'), toast: n('toast') });
  d.top = n('hud-top'); d.top.append(d.clock, d.spacer, d.speed, d.btnLog, d.btnBrief, d.liveChip, d.btnNew, d.btnFinish, d.opts); d.opts.append(d.optActs); d.alarm.append(d.alarmText); d.band.append(d.cprBar, d.say);
  d.speedBtns = [0, 1, 2, 5, 10, 30].map(s => { const b = n('', 'button'); b.dataset.speed = s; b.addEventListener('click', () => { if (!ui.phone.tapSpeed(s)) ui.sim.setSpeed(s); }); d.speed.append(b); return b; });
  for (const w of [d.card, d.panelWrap]) { const h = n('phead'); w.append(h); w.head = h; w.hidden = true; } d.left.append(d.card, d.panelWrap); d.logBox.hidden = d.cprBar.hidden = true;
  d.monWrap.append(d.monAttach); d.right.append(d.monWrap, d.effects); d.root.append(d.alarm, d.band, d.top, d.left, d.right, d.dock, d.logBox, d.toast);
  d.monAttach.addEventListener('click', () => { p.dispatch({ type: 'monitor.attach', items: ALL }); });
  ui.closePanel = () => { ui.panelOpen = false; d.panelWrap.hidden = true; ui.phone.sync(); };
  ui.openPanel = () => { ui.phone.alone('panel'); ui.panelOpen = true; d.card.hidden = true; d.panelWrap.hidden = false; ui.phone.sync(); };
  ui.toggleBrief = (open = d.card.hidden) => { if (open) ui.phone.alone('brief'); d.card.hidden = !open; ui.phone.sync(); };
  ui.toggleLog = (open = d.logBox.hidden) => { if (open) ui.phone.alone('log'); d.logBox.hidden = !open; };
  (ui.phone = new PhoneUI(ui)).build(); return ui;
}
/** everything that is open over the patient */
const open = (u) => [!u.dom.panelWrap.hidden && 'panel', !u.dom.card.hidden && 'brief', u.phone.card && 'card', !u.dom.logBox.hidden && 'log', u.dom.top.classList.contains('mon-full') && 'monitor'].filter(Boolean);
const order = (box) => box.children.map(c => c);

test('one thing at a time: whatever is opened closes what was open', () => {
  const u = mkUi(), OPEN = { panel: () => u.openPanel(), brief: () => u.toggleBrief(true), card: () => u.phone.openCard('effects'), log: () => u.toggleLog(true), monitor: () => u.phone.tapStrip() };
  u.sim.patient.dispatch({ type: 'monitor.attach', items: ALL }); u.effLines = ['x'];
  for (const a of Object.keys(OPEN)) for (const b of Object.keys(OPEN)) {
    if (a === b) continue; OPEN[a](); assert.deepEqual(open(u), [a]); OPEN[b](); assert.deepEqual(open(u), [b], `${b} opened over ${a}`);
    u.closePanel(); u.toggleBrief(false); u.phone.openCard(null); u.toggleLog(false); u.phone.bigMonitor(false); assert.deepEqual(open(u), []);
  }
  u.openPanel(); assert.equal(page.body.dataset.sheet, 'panel', 'the stylesheet knows which sheet is open'); u.closePanel(); assert.equal(page.body.dataset.sheet, '');
});

test('on its side the full monitor and one sheet have a half of the screen each', () => {
  const u = mkUi(mk(), 'side'); u.sim.patient.dispatch({ type: 'monitor.attach', items: ALL });
  u.openPanel(); u.phone.tapStrip(); assert.deepEqual(open(u), ['panel', 'monitor']);
  u.toggleBrief(true); assert.deepEqual(open(u), ['brief', 'monitor'], 'still one sheet');
});

test('a sheet opens at half height; its handle makes it tall, half again, then puts it away', () => {
  const u = mkUi(), d = u.dom, tall = () => page.body.classList.contains('sheet-tall');
  const pull = (dy) => { const e = { pointerId: 1, clientY: 400 }; d.panelWrap.head.fire('pointerdown', e); d.panelWrap.head.fire('pointermove', { ...e, clientY: 400 + dy }); d.panelWrap.head.fire('pointerup', { ...e, clientY: 400 + dy }); };
  u.openPanel(); assert.ok(!tall()); pull(-80); assert.ok(tall(), 'up: the whole height'); pull(80); assert.ok(!tall() && u.panelOpen, 'down: half again'); pull(80); assert.ok(!u.panelOpen, 'down again: closed');
  u.openPanel(); assert.ok(!tall(), 'the next one opens at half height'); pull(2); assert.ok(tall(), 'a tap on the handle does it too'); u.toggleBrief(true); assert.ok(!tall(), 'and another sheet starts at half height');
  assert.equal(d.left.style.height, '', 'no height is left behind by the finger');
});

test('the case buttons are in the menu on a phone, and back in the bar, in their order, on a larger screen', () => {
  const u = mkUi(mk(), false), d = u.dom, bar = [d.clock, d.spacer, d.speed, d.btnLog, d.btnBrief, d.liveChip, d.btnNew, d.btnFinish, d.opts, d.strip];   // as ui.js builds it, then the strip (hidden there)
  assert.deepEqual(order(d.top), bar); assert.equal(d.right.children.includes(d.monWrap), true);
  page.phone(true);
  assert.deepEqual(order(d.optActs), [d.btnLog, d.btnBrief, d.btnNew, d.liveChip]); assert.ok(d.top.children.includes(d.monWrap), 'the full monitor hangs from the bar'); assert.ok(d.band.children.includes(d.toast)); assert.equal(d.optIcon.textContent, '☰');
  u.openPanel(); page.phone(false);
  assert.deepEqual(order(d.top), bar, 'the bar is as it was built'); assert.deepEqual(order(d.optActs), []); assert.ok(d.right.children.includes(d.monWrap) && d.right.children.indexOf(d.monWrap) < d.right.children.indexOf(d.effects)); assert.ok(d.root.children.includes(d.toast));
  assert.equal(page.body.dataset.sheet, '', 'no sheet on a large screen'); assert.equal(d.optIcon.textContent, '⚙'); assert.equal(d.btnFinish.textContent, t('finish'));
});

test('the bar of a larger screen stays on one row: short names first, then the least used buttons go into the menu, and all of it comes back', () => {
  const u = mkUi(mk(), false), d = u.dom, W = { clock: [152, 107], speed: [162, 162], btnLog: [97, 97], btnBrief: [88, 88], liveChip: [92, 92], btnNew: [108, 108], btnFinish: [142, 88], opts: [36, 36] }; let win = 1200;   // French, on a touch screen: [long, short]
  const used = () => Object.entries(W).filter(([k]) => d.top.children.includes(d[k]) && !d[k].hidden).reduce((s, [, w]) => s + w[+d.top.classList.contains('bar-short')] + 8, 28);
  Object.defineProperty(d.spacer, 'offsetWidth', { get: () => Math.max(0, win - used()) });
  const at = (w) => { win = w; u.phone.barWidth(w); assert.ok(used() < w, `${w} px: ${used()} px of buttons`); return order(d.optActs); }, leaves = [d.btnNew, d.btnBrief, d.btnLog, d.liveChip];
  d.liveChip.hidden = true; assert.deepEqual(at(1200), []); assert.equal(d.btnFinish.textContent, t('finish')); assert.equal(d.optIcon.textContent, '⚙');
  assert.deepEqual(at(820), []); assert.equal(d.btnFinish.textContent, t('ph_finish'), 'the short name is tried before anything leaves the bar'); assert.equal(d.btnFinish.title, t('finish'), 'which its tooltip still gives in full');
  let n = 0; for (let w = 1200; w >= 601; w -= 7) { const menu = at(w); assert.deepEqual(new Set(menu), new Set(leaves.filter(b => !b.hidden).slice(0, menu.length)), 'the least used leave first'); assert.ok(menu.length >= n, 'and none comes back while the window narrows'); n = menu.length; assert.equal(d.optIcon.textContent, n ? '☰' : '⚙', 'the menu says so'); assert.equal(d.optActs.hidden, !n); }
  assert.ok(n >= 1 && d.top.children.includes(d.btnFinish), 'Finish never leaves'); const before = order(d.optActs).length;
  d.liveChip.hidden = false; u.phone.tick(u.sim.patient); assert.ok(used() < 601 && order(d.optActs).length > before, 'a live code that appears makes room for itself');
  d.liveChip.hidden = true; assert.deepEqual(at(1200), []); assert.deepEqual(order(d.top).slice(0, 9), [d.clock, d.spacer, d.speed, d.btnLog, d.btnBrief, d.liveChip, d.btnNew, d.btnFinish, d.opts], 'as it was built'); assert.equal(d.btnFinish.textContent, t('finish'));
  page.phone(true); assert.equal(order(d.optActs).length, 4, 'a phone keeps all four in its menu, whatever the bar was before'); page.phone(false); assert.deepEqual(order(d.optActs), []);
});

test('in a narrow window what is said for a moment stands under the monitor, where nothing covers it; elsewhere it goes back over the scene', () => {
  const u = mkUi(mk(), false), d = u.dom, said = [d.cprBar, d.say], home = () => { assert.deepEqual(order(d.band), said); assert.deepEqual(order(d.alarm), [d.alarmText]); assert.equal(d.root.children.indexOf(d.band), d.root.children.indexOf(d.alarm) + 1); };
  home(); page.phone('narrow'); assert.equal(d.right.children.indexOf(d.band), d.right.children.indexOf(d.monWrap) + 1, 'right under the monitor'); assert.deepEqual(order(d.band), [d.alarmText, ...said], 'the arrest first');
  assert.ok(!u.phone.on && d.top.children.includes(d.btnLog), 'it is still a large screen'); page.phone(true); assert.ok(d.root.children.includes(d.band) && d.alarm.children.includes(d.alarmText)); page.phone('narrow'); page.phone(false); home();
  d.left.classList.add('ward-mode'); u.phone.sync(); assert.equal(d.right.children.indexOf(d.band), d.right.children.indexOf(d.monWrap) + 1, "beside the ward's wide panel too, on any large screen");
  page.phone(true); assert.ok(d.root.children.includes(d.band), 'but not on a phone'); page.phone(false); assert.ok(d.right.children.includes(d.band)); d.left.classList.remove('ward-mode'); u.phone.sync(); home();
  const css = read('phone.css'); assert.ok(css.includes(`@media ${NARROW} {`), NARROW); assert.match(css, /\.hud-right > \.band > \* \{ position: static;/);
});

test('a choice made in the menu closes the menu; opening the menu folds the monitor that hangs where it opens', () => {
  const u = mkUi(), d = u.dom; u.sim.patient.dispatch({ type: 'monitor.attach', items: ALL });
  d.opts.open = true; d.btnLog.click(); assert.equal(d.opts.open, false);
  u.phone.tapStrip(); assert.deepEqual(open(u), ['monitor']); d.opts.open = true; d.opts.fire('toggle'); assert.deepEqual(open(u), []);
});

test('Finish asks first on a phone, where it sits next to the menu; one tap is enough on a larger screen', () => {
  const real = globalThis.setTimeout; let later = null; globalThis.setTimeout = (f, ms) => { later = { f, ms }; return 1; };
  try {
    const u = mkUi(), b = u.dom.btnFinish; let ended = 0; b.addEventListener('click', () => { if (!u.phone.askFinish()) ended++; });   // as ui.js
    b.click(); assert.equal(ended, 0); assert.equal(b.textContent, t('ph_sure')); assert.ok(b.classList.contains('sure')); assert.ok(later.ms <= 5000);
    later.f(); assert.equal(b.textContent, t('ph_finish'), 'no answer: it goes back'); b.click(); assert.equal(ended, 0, 'and asks again');
    b.click(); assert.equal(ended, 1, 'the second tap ends the case'); assert.ok(!b.classList.contains('sure'));
    const big = mkUi(mk(), false); assert.equal(big.phone.askFinish(), false);
  } finally { globalThis.setTimeout = real; }
  assert.match(read('ui.js'), /if \(!this\.phone\?\.askFinish\(\)\) this\.onFinish\?\.\(\)/);
});

test('speed: pause resumes at the speed in use; the first tap on that speed shows the others, the second chooses', () => {
  const u = mkUi(), [pause, x1, , , x10] = u.dom.speedBtns, seg = u.dom.speed.classList;
  x1.click(); assert.ok(seg.contains('open')); assert.equal(u.sim.speed, 1, 'nothing changed yet'); x10.click(); assert.equal(u.sim.speed, 10); assert.ok(!seg.contains('open'));
  u.phone.tick(u.sim.patient); assert.ok(x10.classList.contains('cur')); pause.click(); assert.equal(u.sim.speed, 0); u.phone.tick(u.sim.patient); pause.click(); assert.equal(u.sim.speed, 10, 'back at 10x, not 1x');
  x10.click(); assert.ok(seg.contains('open')); page.touch(u.dom.dock); assert.ok(!seg.contains('open'), 'a touch elsewhere puts the choices away');
  const big = mkUi(mk(), false); big.dom.speedBtns[3].click(); assert.equal(big.sim.speed, 5, 'a larger screen has them all in view: one press');
});

test('the strip connects the monitor first, then opens it and folds it again', () => {
  const u = mkUi(), p = u.sim.patient; u.phone.tick(p); assert.ok(u.dom.strip.classList.contains('unplugged'));
  u.dom.strip.click(); assert.ok(p.flags.ecgLeads && p.flags.capnography, 'connected'); assert.deepEqual(open(u), []); p.run(5); u.phone.tick(p); assert.ok(!u.dom.strip.classList.contains('unplugged'));
  assert.match(u.dom.strip.textContent, new RegExp(String(p.monitor.hr)));
  u.dom.strip.click(); assert.deepEqual(open(u), ['monitor']); assert.equal(u.dom.strip.getAttribute('aria-expanded'), 'true'); u.dom.strip.click(); assert.deepEqual(open(u), []);
});

test('an arrest is named on the strip; the rhythm only once electrodes show it', () => {
  const p = scen('stemi_vf', 1); while (!p.arrest.arrested && p.t < 1500) p.run(10);   // nobody connected the monitor before he fibrillated
  assert.equal(p.arrest.key, 'VF'); assert.equal(p.flags.ecgLeads, false); const u = mkUi(p); u.phone.tick(p);
  assert.ok(u.dom.strip.textContent.includes(t('alarm_arrest'))); assert.ok(!u.dom.strip.textContent.includes(rhythmName('VF')), 'no electrodes: nobody can read the rhythm yet');
  p.dispatch({ type: 'monitor.attach', items: ALL }); p.run(1); u.phone.tick(p); assert.ok(u.dom.strip.textContent.includes(`${t('ph_arrest')} · ${rhythmName('VF')}`)); assert.ok(u.dom.strip.classList.contains('arrested'));
  assert.equal(mkUi(mk()).dom.strip.classList.contains('arrested'), false);
});

test('the view keeps at least a fifth of the screen for the patient, and is measured between the strip and the sheet', () => {
  const u = mkUi(), d = u.dom; globalThis.innerWidth = 393; globalThis.innerHeight = 659; const at = (e, top, bottom, left = 0, right = 393) => { e.rect = { top, bottom, left, right, width: right - left, height: bottom - top }; };
  at(d.strip, 48, 94); at(d.dock, 605, 659); u.phone.bigMonitor(false); d.monWrap.hidden = true;
  assert.deepEqual(u.phone.insets(), { l: 0, r: 0, t: 94, b: 54 }, 'nothing open: down to the dock');
  u.openPanel(); at(d.panelWrap, 330, 605); assert.deepEqual(u.phone.insets(), { l: 0, r: 0, t: 94, b: 329 }, 'a sheet: down to the sheet');
  at(d.panelWrap, 110, 605); const i = u.phone.insets(); assert.ok(659 - i.t - i.b >= 0.2 * 659 - 1, 'a tall sheet: a fifth is kept');
});

test('ui.js goes through the one-at-a-time rule wherever it opens something', () => {
  const src = read('ui.js');
  for (const [fn, what] of [['openTab\\(k\\)', 'panel'], ['toggleBrief\\(open', 'brief'], ['toggleLog\\(open', 'log'], ['startGuide\\(pr\\)', 'panel']]) assert.match(src, new RegExp(`  ${fn}[^\\n]*\\{(?:[^\\n]*\\n){0,4}?[^\\n]*this\\.phone\\?\\.alone\\('${what}'\\)`), fn);
});

test('the stylesheet and phone.js agree on what a phone is', () => {
  const css = read('phone.css'); assert.ok(css.includes(`@media ${PHONE} {`), PHONE); assert.ok(css.includes(`@media ${ON_ITS_SIDE} {`), ON_ITS_SIDE);
  assert.match(read('ui.js'), /import \{ PhoneUI \} from '\.\/phone\.js'/); assert.match(read('debrief-ui.js'), /import \{ PHONE \} from '\.\/phone\.js'/);
});

test('a touch tablet keeps its own bar, with speed buttons a finger can hit; the phone\'s smaller ones come later, so they win there', () => {
  const css = read('phone.css'), touch = [...css.matchAll(/@media \(pointer: coarse\) \{([\s\S]*?)\n\}/g)].map(m => m[1]).join('\n');
  assert.match(touch, /\.hud-top \.seg button \{ min-width: 36px; \}/); assert.match(touch, /\.hud-top > button, \.hud-top \.seg button \{ min-height: 34px; \}/);
  assert.ok(css.lastIndexOf('.hud-top .seg button { min-height: 34px; }') < css.indexOf('.hud-top .seg button { display: none;'));
});

test('opened from the Home Screen the bar stays clear of the status bar: that rule comes last, so it wins', () => {
  const css = read('phone.css').replace(/\/\*[\s\S]*?\*\//g, '').trim(), last = css.slice(css.lastIndexOf('@media'));
  assert.match(last, /^@media \(display-mode: standalone\) and \(orientation: portrait\) \{\s*\.hud-top \{ padding-top: max\(calc\(8px \+ env\(safe-area-inset-top\)\), 50px\); \}\s*\}$/);
});

test('the briefing on a phone: opened at its first line, with the phone\'s own controls named, measured on what Safari\'s bars leave', () => {
  const src = read('debrief-ui.js'), css = read('phone.css');
  assert.match(src, /focus\(\{ preventScroll: true \}\)/, 'the button takes the focus without scrolling the text away');
  for (const l of ['en', 'fr']) { setLang(l); const x = t('pb_orientation_ph'); assert.ok(x.includes('☰') && !/Space|Espace|top right|en haut à droite/.test(x), l); } setLang('en');
  assert.match(css, /\.modal \.box \{[^}]*max-height: calc\(100dvh/); assert.match(css, /:is\(\.pb-box, \.sa-box\) > \.db-actions \{ position: sticky; bottom:/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /[\d.]vh\b/, 'vh runs under Safari\'s toolbars; dvh does not');
});

test('the echo and the scope windows fill a phone: what they cover steps aside', () => {
  const css = read('phone.css').replace(/\/\*[\s\S]*?\*\//g, ''); assert.match(css, /body:is\(:has\(\.echo\), :has\(\.bronch\)\) :is\(\.hud-left, \.hud-right, \.hud-dock, \.hud-low\) \{ display: none; \}/);
  for (const f of ['bronchoscope.js', 'echo.js']) assert.match(read(f), /\b(?:root|win|box)\.remove\(\)/, `${f}: closed means gone from the page, or the dock would stay hidden`);
});

test('in a dialog, what is scrolled to stops clear of the title and the buttons that stay put', () => {
  const css = read('phone.css').replace(/\/\*[\s\S]*?\*\//g, ''), pads = [...css.matchAll(/\.modal \.box \{[^}]*?scroll-padding: (\d+)px 0 (\d+)px/g)].map(m => [+m[1], +m[2]]);
  assert.equal(pads.length, 2, 'upright and on its side'); for (const [top, bottom] of pads) assert.ok(top >= 44 && bottom >= 50, `${top} / ${bottom}`);
});

test('during CPR an open sheet leaves one line of the CPR card, never without what to correct or the time to the switch', () => {
  const css = read('phone.css').replace(/\/\*[\s\S]*?\*\//g, ''), at = 'body[data-sheet]:not([data-sheet=""]) .cprbar:has(.cq-tip:not([hidden]))';
  const rules = css.split(at).slice(1).map(x => x.slice(0, x.indexOf('}') + 1).trim()); assert.ok(rules.length >= 4, 'the rules of the slim card');
  assert.ok(rules.every(r => !/^\.cq-(tip|foot)[^{]*\{[^}]*display: none/.test(r)), 'the correction and the time stay'); assert.ok(rules.some(r => /^\.cq-row \{ display: none; \}/.test(r)), 'only the numbers go');
});
