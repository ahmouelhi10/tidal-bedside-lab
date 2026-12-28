// Layout check (iPhone and iPad Safari sizes, and a small laptop), with no dependency: starts the server on a free port with a
// throw-away data directory, opens the app in headless Chrome emulating the device (Safari user agent, touch, the visible area
// left by Safari's bars; a mouse on the laptop) and walks every screen in English and in French: the start screen and each of its sections, a case with
// every dock section, the full monitor, the speeds, the cards and a tall sheet, the menu with the log and the settings, an
// arrest with CPR under way, a guided procedure with a wrong instrument and with one in hand, a team order, the scope window,
// the self-assessment and the debrief, skills training, the infectiology ward and the echo lab. On each screen it checks:
//  - fails: the page scrolls sideways; a control is off-screen and cannot be scrolled to; a control is covered by another
//    layer (a dialog over everything and the echo window over the dock are by design); a row of controls squashed by its neighbours;
//    button text, the number in a field or the disclaimer is cut;
//    a field under 16 px (Safari zooms the whole page into it); a raw translation key or "null" on screen; any console error;
//    during a case, two of the sheets open at once, the strip of vital signs out of sight, or (upright) less than a fifth of
//    the screen left to the patient at half height, the patient's words over the patient's face, words or a message across a
//    sheet, behind the monitor or off the page, or a heart trace that stops once the full monitor is folded; on a tablet or a laptop, a top bar on two rows, a dock icon without its name, or
//    anything said for a moment (the arrest, CPR quality, the patient's words, a hint) lying across a panel or a card;
//  - warns: a control under 32 px (touch screens); text under 10.5 px.
// Sizes: se 375x553, i15 393x659, i16 393x688, max 430x739 (portrait), i15L 852x342, i16L 760x269, seL 667x325 (landscape);
// tablets, mini 744x1040 and pad 820x1090 (portrait), padL 1024x670 and miniL 1133x670 (landscape); lap 1366x650, a 1366x768 laptop
// inside its browser.
// Each size and language runs in its own Chrome, a few at once, with the 3D picture coarse and slow (the layout is what is checked).
// Screenshots of every screen go to dist/phone-check/ (look at them: a check cannot see taste).
// Usage: npm run phone   (PHONE_ONLY=se,i15L limits the sizes; PHONE_JOBS=2 limits how many run at once; PHONE_SHARP=1 draws the
// 3D picture in full; CHROME_PATH=... chooses the browser; Node >= 22)
// It does not replace a real iPhone: WebKit, the moving Safari toolbar, the notch and touch gestures are only emulated.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findChrome, cdp, withTimeout } from './cdp.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), OUT = path.join(ROOT, 'dist', 'phone-check');
const [CHILD, LANG] = (process.env.PHONE_CHILD || '').split('-'), ONLY = CHILD || process.env.PHONE_ONLY || '';
const VPS = [
  { id: 'se', w: 375, h: 553 },            // iPhone SE 2/3, portrait
  { id: 'i15', w: 393, h: 659 },           // iPhone 13/14/15, portrait
  { id: 'max', w: 430, h: 739 },           // Pro Max / Plus, portrait
  { id: 'i15L', w: 852, h: 342 },          // iPhone 15, landscape
  { id: 'seL', w: 667, h: 325 },           // iPhone SE, landscape
  { id: 'i16', w: 393, h: 688 },           // iPhone 15/16 Pro on iOS 26 Safari (measured from a user's screenshot), portrait
  { id: 'i16L', w: 760, h: 269 },          // the same phone on its side: Safari's toolbars leave 269 px of height
  { id: 'mini', w: 744, h: 1040, big: true },      // iPad mini, portrait (the height under Safari's bars is an estimate)
  { id: 'pad', w: 820, h: 1090, big: true },       // iPad and iPad Air, portrait (same)
  { id: 'padL', w: 1024, h: 670, big: true },      // the narrowest iPad on its side (same)
  { id: 'miniL', w: 1133, h: 670, big: true },     // iPad mini on its side: the narrowest window that gets the wide layout (same)
  { id: 'lap', w: 1366, h: 650, big: true, mouse: true },   // the smallest common laptop, with the browser's own bars taken off
].filter(v => !ONLY || ONLY.split(',').includes(v.id));
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const UA_PAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';   // an iPad names itself a Mac
const AUDIT = `(() => {
  const W = innerWidth, H = innerHeight, out = [], small = [], tiny = new Set(), zoom = [], stuck = new Map(), pen = document.createElement('canvas').getContext('2d');
  const de = document.documentElement; if (de.scrollWidth > W + 1) out.push('page scrolls sideways (' + de.scrollWidth + ' px)');
  if (document.body.scrollWidth > W + 1) out.push('body scrolls sideways (' + document.body.scrollWidth + ' px)');
  const shown = (e) => { for (let a = e; a; a = a.parentElement) { if (a.hidden) return false; if (a.tagName === 'DETAILS' && !a.open && a !== e && !(e.tagName === 'SUMMARY' && e.parentElement === a)) return false; const s = getComputedStyle(a); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.1) return false; } const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const nm = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + (e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : '') + ' "' + (e.innerText || e.getAttribute('aria-label') || e.title || e.value || '').trim().replace(/\\s+/g, ' ').slice(0, 28) + '"';
  const scrolls = (a) => { const s = getComputedStyle(a); return (/(auto|scroll)/.test(s.overflowY) && a.scrollHeight > a.clientHeight + 1) || (/(auto|scroll)/.test(s.overflowX) && a.scrollWidth > a.clientWidth + 1); };
  const clips = (a) => /(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowY + ' ' + getComputedStyle(a).overflowX);
  for (const e of document.querySelectorAll('button, select, input:not([type=hidden]), summary, a[href], [role=button], textarea')) {
    if (!shown(e)) continue;
    const r = e.getBoundingClientRect(); let vl = r.left, vt = r.top, vr = r.right, vb = r.bottom, outer = null;
    for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      if (!clips(a)) continue; const ar = a.getBoundingClientRect();
      vl = Math.max(vl, ar.left); vt = Math.max(vt, ar.top); vr = Math.min(vr, ar.right); vb = Math.min(vb, ar.bottom);
      if (scrolls(a)) {
        if (a.clientHeight < Math.min(r.height, 30) - 1) out.push('box too low for its control: ' + nm(e) + ' in ' + nm(a) + ' (' + a.clientHeight + ' px)');   // squashed by its neighbours
        outer = a; if (!stuck.has(a)) stuck.set(a, [...a.querySelectorAll('*')].filter(b => getComputedStyle(b).position === 'sticky' && shown(b)));
        // a title or a row of buttons that stays put while the rest scrolls takes its place off what can be seen, as long as scrolling brings the control out from under it
        if (!stuck.get(a).some(b => b.contains(e))) for (const b of stuck.get(a)) { const q = b.getBoundingClientRect(); if (q.right <= vl || q.left >= vr) continue; if (q.top <= ar.top + 60 && a.scrollTop > 1) vt = Math.max(vt, q.bottom); else if (q.bottom >= ar.bottom - 60 && a.scrollTop + a.clientHeight < a.scrollHeight - 1) vb = Math.min(vb, q.top); }
      }
    }
    if (vr - vl < 2 || vb - vt < 2) continue;                    // clipped away inside a box: scrolled out of view
    if (outer) { const o = outer.getBoundingClientRect(); if (o.right > W + 1 || o.bottom > H + 1 || o.left < -1 || o.top < -1) out.push('scroll area runs off-screen: ' + nm(outer) + ' [' + [o.left, o.top, o.right, o.bottom].map(Math.round) + ']'); }
    else if (r.right > W + 1 || r.left < -1 || r.bottom > H + 1 || r.top < -1) { out.push('off-screen control: ' + nm(e) + ' [' + [r.left, r.top, r.right, r.bottom].map(Math.round) + ']'); continue; }
    vl = Math.max(vl, 0); vt = Math.max(vt, 0); vr = Math.min(vr, W); vb = Math.min(vb, H); if (vr - vl < 2 || vb - vt < 2) continue;
    const top = document.elementFromPoint((vl + vr) / 2, (vt + vb) / 2);
    const layer = top && top.closest('.modal, .echo'); if (layer && !layer.contains(e) && (layer.classList.contains('modal') || e.closest('.hud-dock'))) continue;   // a dialog, or the echo window over the dock: by design
    if (top && top !== e && !e.contains(top) && !top.contains(e) && !(e.labels && [...e.labels].some(l => l.contains(top)))) out.push('covered: ' + nm(e) + ' under ' + nm(top));
    if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).textOverflow !== 'ellipsis') out.push('button text cut: ' + nm(e) + ' (' + e.scrollWidth + ' > ' + e.clientWidth + ')');
    if (e.type === 'number') { const s = getComputedStyle(e), room = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); pen.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; const need = pen.measureText(e.value).width; if (need > room + 0.5) out.push('number cut: ' + nm(e) + ' (' + Math.round(need) + ' > ' + Math.round(room) + ')'); }
    if ((r.width < 32 || r.height < 32) && e.type !== 'checkbox' && e.type !== 'radio' && e.type !== 'range') small.push(nm(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && parseFloat(getComputedStyle(e).fontSize) < 16 && !['checkbox', 'range', 'radio'].includes(e.type)) zoom.push(nm(e));
  }
  const foot = document.querySelector('.foot'); if (foot && shown(foot)) { const g = document.createRange(); g.selectNodeContents(foot); const b = Math.min(foot.getBoundingClientRect().bottom, H), t = g.getBoundingClientRect().bottom; if (t > b + 1) out.push('disclaimer cut by ' + Math.round(t - b) + ' px'); }
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const s = n.nodeValue.trim(); if (!s || !n.parentElement) continue; const p = n.parentElement; if (!shown(p)) continue; const fs = parseFloat(getComputedStyle(p).fontSize); if (fs < 10.5) tiny.add(Math.round(fs * 10) / 10 + 'px "' + s.slice(0, 24) + '"'); }
  const KEY = /^[a-z]{1,6}_[a-z0-9_]{2,}$/, w2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), raw = [];
  while ((n = w2.nextNode())) { const s = n.nodeValue.trim(); if ((KEY.test(s) || s === 'null' || s === 'undefined') && n.parentElement && shown(n.parentElement)) raw.push(s); }
  if (raw.length) out.push('raw text: ' + raw.join(', '));
  return { problems: [...new Set(out)], small: [...new Set(small)], tiny: [...tiny], zoom: [...new Set(zoom)] };
})()`;

/** During a case (phone.js): one sheet at a time, the vital signs in view, and room for the patient. On a larger screen: the bar on one row, a name under every icon, and nothing said for a moment across a panel. */
const RULE = `(() => {
  const u = window.__tbl.ui, d = u.dom, out = [], W = innerWidth, H = innerHeight, box = (e) => (e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null);
  if (!window.__tbl.sim.patient || u.menuOpen || document.querySelector('.modal') || !d.strip) return out;
  const seen = (e) => { for (let a = e; a; a = a.parentElement) if (+getComputedStyle(a).opacity < 0.1) return null; return box(e); }, across = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  if (!u.phone.on) {
    const mid = [...d.top.children].map(box).filter(b => b && b.height).map(b => (b.top + b.bottom) / 2); if (Math.max(...mid) - Math.min(...mid) > 12) out.push('the top bar takes two rows');
    for (const b of d.dockBtns) if (box(b) && ![...b.querySelectorAll('span, small')].some(box)) out.push('no name under the dock icon ' + b.title);
    const solid = [['the panel', d.panelWrap], ['the briefing', d.card], ['the monitor', d.monWrap], ...[...d.right.querySelectorAll('.card')].map(c => ['the card ' + (c.querySelector('h3')?.textContent || ''), c])];
    for (const [n, e] of [['the arrest banner', d.alarmText], ['the CPR card', d.cprBar], ["the patient's words", d.say], ['the injection label', d.inj], ['the signs', document.getElementById('signsBanner')], ['the hint', document.querySelector('.ho-chip')]]) { const a = seen(e); if (!a || !a.width) continue;
      for (const [m, f] of solid) { const b = seen(f); if (b && across(a, b)) out.push(n + ' lies across ' + m); } }
    for (const [n, e] of [['the pointer', d.dockTip], ["the nurse's question", document.querySelector('.tm-card')]]) { const a = e && getComputedStyle(e).visibility !== 'hidden' && seen(e); if (!a || !a.width) continue;   // they may stand on the section they speak of
      for (const [m, f] of [...solid.filter(([m]) => m === 'the monitor' || m.startsWith('the card')), ['the CPR card', d.cprBar], ...(n === 'the pointer' ? [["the nurse's question", document.querySelector('.tm-card')]] : [])]) { const b = seen(f); if (b && across(a, b)) out.push(n + ' lies across ' + m); } }
    return out;
  }
  const i0 = u.phone.insets(), open = [['panel', d.panelWrap], ['briefing', d.card], ['card', u.phone.card ? d.right : null], ['log', d.logBox]].filter(([, e]) => box(e)).map(([k]) => k); if (open.length > 1) out.push('two sheets open: ' + open.join(' + '));
  // what stands over the view keeps off an open sheet and stays on the page (upright, a sheet of the whole height covers it all)
  const tall = u.phone.tall && W < H; if (!tall) for (const [n, e] of [["the patient's words", d.say], ['a message', d.toast], ['the monitor', d.monWrap]]) { const a = seen(e); if (!a || !a.width) continue; if (a.bottom > H + 1) out.push(n + ': off the page');
    for (const [m, f] of [['the panel', d.panelWrap], ['the briefing', d.card], ['a card', u.phone.card ? d.right : null]]) { const b = seen(f); if (b && across(a, b)) out.push(n + ': across ' + m); } }
  // beside the full monitor or over no more than its foot, never behind it; and not one over the other, unless the monitor and a sheet leave them a single place
  const mon = seen(d.monWrap), z = (e) => +getComputedStyle(e).zIndex || 0, w0 = seen(d.say), m0 = seen(d.toast);
  if (mon) for (const [n, e, a] of [["the patient's words", d.say, w0], ['a message', d.toast, m0]]) if (a?.width && across(a, mon)) { if (z(e) <= z(d.top)) out.push(n + ': behind the monitor'); else if (Math.min(a.bottom, mon.bottom) - Math.max(a.top, mon.top) > 30) out.push(n + ': over more than the foot of the monitor'); }
  if (w0?.width && m0?.width && across(w0, m0) && !(mon && open.length)) out.push("a message: across the patient's words");
  const tip = d.dockTip && getComputedStyle(d.dockTip).visibility !== 'hidden' && seen(d.dockTip); if (w0?.width && tip?.width && across(w0, tip)) out.push("the pointer: across the patient's words");
  if (tall && seen(d.say) && !(+getComputedStyle(d.say).zIndex > +getComputedStyle(d.left).zIndex)) out.push("the patient's words: behind the panel");
  // the patient's words are not said over the patient's face, where that stands once the view has slid to the free part of the screen (Scene.draw)
  const words = box(d.say), S = window.__tbl.scene, face = words && !tall && !S.tw && S.world?.airway && S.project(S.world.airway);
  if (face?.visible) { const x = face.x + (Math.max(-0.5, Math.min(0.5, (i0.l - i0.r) / W)) - S.shift) * W / 2, y = face.y - (Math.max(-0.7, Math.min(0.7, (i0.b - i0.t) / H)) - S.shiftY) * H / 2; if (x > words.left - 12 && x < words.right + 12 && y > words.top - 12 && y < words.bottom + 12) out.push("the patient's words: across the patient's face"); }
  const st = box(d.strip) || (d.top.classList.contains('mon-full') && box(d.monWrap)), hit = st && document.elementFromPoint((st.left + st.right) / 2, (st.top + st.bottom) / 2); if (!st || (box(d.strip) && st.bottom > H * 0.35)) out.push('no strip of vital signs'); else if (!d.strip.contains(hit) && !hit?.closest('.monWrap, .hud-top, .opts')) out.push('the strip of vital signs is covered by ' + (hit?.className || hit?.tagName));
  const free = H - i0.t - i0.b; if (W < H && !u.phone.tall && !document.body.classList.contains('ho-on') && !box(d.monWrap) && !box(document.querySelector('.bronch')) && !box(document.querySelector('.echo')) && !box(d.logBox) && free < H * 0.2 - 1) out.push('only ' + Math.round(free / H * 100) + ' % of the height left to the patient');
  return out;
})()`;

// ---- parent: one child process (own server, own Chrome) per size and language, a few at once, then one summary
if (!process.env.PHONE_CHILD) {
  if (!findChrome()) { console.log('phone: skipped: no Chrome found (set CHROME_PATH)'); process.exit(0); }
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const ids = VPS.map(v => v.id), t0 = Date.now();
  console.log(`phone: checking ${ids.join(', ')} in EN and FR (screenshots in ${path.relative(ROOT, OUT)})`);
  const runs = ids.flatMap(id => ['en', 'fr'].map(lang => `${id}-${lang}`)), todo = [...runs];
  const next = async () => { for (let k; (k = todo.shift());) await new Promise(res => spawn(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, PHONE_CHILD: k }, stdio: ['ignore', 'inherit', 'inherit'] }).on('exit', res)); };
  const room = Math.floor(os.freemem() / 1e9), many = Number(process.env.PHONE_JOBS) || Math.max(1, Math.min(5, os.availableParallelism() >> 2, room));   // a Chrome that draws in software takes just under 1 GB: never more than the computer has free
  await Promise.all(Array.from({ length: Math.min(runs.length, many) }, next));
  let fails = 0; const warnSmall = new Set(), warnTiny = new Set();
  for (const id of runs) {
    let r; try { r = JSON.parse(fs.readFileSync(path.join(OUT, `report-${id}.json`), 'utf8')); } catch { console.log(`FAIL ${id}: no report (the run crashed)`); fails++; continue; }
    if (r.harness) { console.log(`FAIL ${id}: ${r.harness}`); fails++; }
    for (const e of r.errors) { console.log(`FAIL ${id}: ${e}`); fails++; }
    for (const [key, screens] of Object.entries(r.report)) for (const [name, a] of Object.entries(screens)) {
      for (const p of a.problems) { console.log(`FAIL ${key} ${name}: ${p}`); fails++; }
      for (const z of a.zoom) { console.log(`FAIL ${key} ${name}: field under 16 px (Safari zooms in): ${z}`); fails++; }
      a.small.forEach(x => warnSmall.add(x.replace(/ \d+x\d+$/, ''))); a.tiny.forEach(x => warnTiny.add(x));
    }
  }
  if (warnSmall.size) console.log(`warn: ${warnSmall.size} controls under 32 px, e.g. ${[...warnSmall].slice(0, 20).join(', ')}`);
  if (warnTiny.size) console.log(`warn: text under 10.5 px: ${[...warnTiny].slice(0, 6).join(' | ')}`);
  console.log(`phone: ${fails ? 'FAIL, ' + fails + ' problem(s)' : 'OK'} in ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(fails ? 1 : 0);
}

// ---- child: one size in one language
const { createServer } = await import('../src/server/server.js');
const out = OUT;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-phone-')), profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-phone-chrome-'));
const srv = createServer({ port: 0, host: '127.0.0.1', dataDir, quiet: true }), base = `http://127.0.0.1:${(await srv.listen()).port}`;
const proc = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--window-size=900,900', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing', '--disable-gpu-rasterization', '--disable-accelerated-2d-canvas', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let harness = null;
const report = {}, errors = []; let browser;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
try {
  const ws = await withTimeout(new Promise(r => { let b = ''; proc.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on (ws:\/\/\S+)/); if (m) r(m[1]); }); }), 30000, 'chrome');
  browser = cdp(ws); await browser.ready;
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' }); const { sessionId: s } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p) => browser.send(m, p, s);
  browser.on('Runtime.exceptionThrown', p => errors.push('uncaught ' + (p.exceptionDetails?.exception?.description || p.exceptionDetails?.text)));
  browser.on('Runtime.consoleAPICalled', p => { if (p.type === 'error') errors.push('console.error ' + p.args.map(a => a.value ?? a.description).join(' ')); });
  browser.on('Page.javascriptDialogOpening', () => { send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
  await Promise.all([send('Runtime.enable'), send('Page.enable'), send('Network.enable')]);
  const mouse = !!VPS[0]?.mouse; if (!mouse) await send('Network.setUserAgentOverride', VPS[0]?.big ? { userAgent: UA_PAD, platform: 'MacIntel' } : { userAgent: UA, platform: 'iPhone' });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('tbl.a2hs', '1') } catch {}" });   // the one-time Home Screen hint: seen, so it covers nothing being checked
  // what is checked is the layout: a few pictures a second of the 3D scene are enough, and endless pulses may stand still. All of it is drawn by the processor here
  if (!process.env.PHONE_SHARP) await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window), ids = new Map(); let n = 0;
    window.requestAnimationFrame = (f) => { const id = ++n; ids.set(id, [0, setTimeout(() => { ids.set(id, [1, raf((t) => { ids.delete(id); f(t); })]); }, 200)]); return id; };
    window.cancelAnimationFrame = (id) => { const x = ids.get(id); if (!x) return; ids.delete(id); if (x[0]) caf(x[1]); else clearTimeout(x[1]); };
    setInterval(() => { for (const a of document.getAnimations()) if (a.playState === 'running' && !Number.isFinite(a.effect?.getComputedTiming().endTime)) a.pause(); }, 300); }` });
  if (!mouse) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const ev = async (e, ms = 60000) => { const r = await withTimeout(send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }), ms, 'eval'); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  for (const vp of VPS) for (const lang of [LANG]) {
    await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 2, mobile: !mouse, screenOrientation: vp.w > vp.h ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
    await send('Page.navigate', { url: base + '/' });
    for (let i = 0; i < 120 && !(await ev('Boolean(window.__tbl && window.__tbl.ui.dom && window.__tbl.ui.dom.menu)').catch(() => false)); i++) await sleep(250);
    await ev(`(async () => { const i18n = await import('/i18n.js'); if (i18n.getLang() !== '${lang}') { const sel = document.getElementById('selLang'); sel.value = '${lang}'; sel.dispatchEvent(new Event('change')); } window.__tbl.sim.online = false; })()`);
    if (!process.env.PHONE_SHARP) await ev(`(() => { const sc = window.__tbl.ui.scene, r = sc.r; if (!r?.setTier) return; const draw = sc.draw.bind(sc); let acc = 1; sc.draw = (dt, p) => { acc += dt; if (acc < 0.6) return; const d = Math.min(acc, 0.8); acc = 0; draw(d, p); }; const set = r.setTier.bind(r); r.setTier = (i) => { set(i); r.q = { ...r.q, dpr: 0.3, post: false, shadowEvery: 12 }; }; r.setTier(r.tier); })()`);
    await sleep(500);
    const key = `${vp.id}-${lang}`; report[key] = {};
    const settled = async () => { for (let i = 0; i < 24 && await ev(`!!window.__tbl.scene?.tw`); i++) await sleep(150); };   // while the camera travels, the face is not where it will be
    const snap = async (name) => {
      for (let i = 0; i < 16 && await ev(`[...document.querySelectorAll('.toast')].some(e => !e.hidden)`); i++) await sleep(250);   // a notice is meant to cover things for a moment, then go
      await sleep(450); await settled();
      for (let i = 0; i < 12 && await ev(`document.getAnimations().some(a => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))`); i++) await sleep(150);   // a sheet still sliding or fading is not where it will be
      const a = await ev(AUDIT); a.problems.push(...await ev(RULE)); if (mouse) a.small = a.zoom = []; report[key][name] = a;   // finger sizes and Safari's zoom do not concern a mouse
      let data; for (let i = 0; i < 4 && !data; i++) { try { ({ data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 })); } catch { await sleep(800); } } if (!data) { return; } fs.writeFileSync(path.join(out, `${key}-${name}.jpg`), Buffer.from(data, 'base64'));
    };
    /** What is said for a moment is looked at while it is there: snap() waits for a message to go. */
    const during = async (name, js) => { await ev(js); await sleep(700); await settled(); const p = await ev(RULE); await snap(name); const r = report[key][name].problems; r.push(...p.filter(x => !r.includes(x))); };
    const closeModals = () => ev(`document.querySelectorAll('.modal').forEach(m => (m._close ? m._close() : m.remove()))`);
    const U = 'window.__tbl.ui', S = 'window.__tbl.sim';
    /** The longest sentence a patient has, said for as long as it is looked at. */
    const speak = `${U}.dom.sayText.textContent = Object.values((await import('/voice.js')).LINES).flat().map(l => l['${lang}'] || l.en).sort((a, b) => b.length - a.length)[0]; ${U}._sayUntil = Infinity; ${U}.dom.say.hidden = false;`, hush = `${U}.dom.say.hidden = true; ${U}._sayUntil = 0;`;
    await snap('menu-home');
    await ev(`${U}.dom.menu.scrollTop = 1e5; document.querySelectorAll('.menu, .menuL, .menuR, .menuBody').forEach(e => e.scrollTop = 1e5)`); await snap('menu-home-bottom');
    for (const v of ['lab', 'skills', 'resus', 'chal', 'infect', 'echo', 'progress', 'instructor']) {
      await ev(`document.querySelectorAll('.menu, .menuL, .menuR, .menuBody').forEach(e => e.scrollTop = 0); ${U}.menuView('${v}')`);
      if (v === 'resus') await snap('menu-resus-level');
      if (['resus', 'chal', 'infect', 'echo', 'skills'].includes(v)) await ev(`${U}._step === 'level' && ${U}.menuView('${v}', 'list')`);
      await snap('menu-' + v);
      if (['skills', 'resus', 'lab'].includes(v)) { await ev(`document.querySelectorAll('.menu, .menuL, .menuR, .menuBody').forEach(e => e.scrollTop = 1e5)`); await snap('menu-' + v + '-bottom'); }
    }
    // a resuscitation case: pre-brief, the case, every dock tab, the log, settings, the guided central line
    await ev(`${U}.menuView('resus', 'list')`);
    await ev(`${U}.onStart({ scenarioId: 'stemi_vf', spec: {}, tone: 3, learner: '' })`); await sleep(800);
    if (await ev(`!!document.querySelector('.modal')`)) await snap('case-prebrief');
    await closeModals(); await snap('case');
    await ev(`(() => { const p = ${S}.patient; p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true, capnography: true } }); p.dispatch({ type: 'nibp.cycle' }); p.dispatch({ type: 'iv.access' }); })()`);
    // the phone's own layer (phone.js): the full monitor, the speeds, each card and the briefing as a sheet, a tall sheet, Finish asking
    const upright = vp.w < vp.h, quiet = `${U}.dom.toast.hidden = true;`;
    if (!vp.big) {
      await sleep(900);                                          // the small trace runs first, as in play: folded away and back at its old size it once stopped the case
      await ev(`${U}.phone.bigMonitor(true)`); await snap('monitor'); await ev(`${U}.phone.bigMonitor(false)`); await sleep(900);
      if (!await ev(`(async () => { const c = window.__tbl.monitor.strip.cv, x = c.getContext('2d'), look = () => x.getImageData(0, 0, c.width, c.height).data.join(), a = look(); for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 200)); if (a !== look()) return ${S}.speed > 0; } return false; })()`)) report[key].monitor.problems.push('the small heart trace stands still once the full monitor was folded');
      if (!upright) { await ev(`${U}.openTab('tab_drugs'); ${U}.phone.bigMonitor(true)`); await snap('monitor-and-panel'); await ev(`${U}.closePanel(); ${U}.phone.bigMonitor(false)`); }
      // the longest sentence a patient has, then with a message, wherever they can stand: with and without the full monitor, with and without a sheet
      for (const [mon, sheet] of [[false, false], [true, false], [false, true], ...(upright ? [] : [[true, true]])]) {
        const name = 'said' + (mon ? '-monitor' : '') + (sheet ? '-panel' : '');
        await ev(`(async () => { ${sheet ? `${U}.openTab('tab_drugs')` : `${U}.closePanel()`}; ${U}.phone.bigMonitor(${mon}); ${speak} })()`);
        await during(name, `${quiet} 0`); await during(name + '-and-message', `${U}.toast('Ceftriaxone 2 g IV: ' + ${U}.dom.btnFinish.title); 0`);
      }
      await ev(`${hush} ${U}.closePanel(); ${U}.phone.bigMonitor(false); 0`);
      await ev(`${U}.phone.tapSpeed(1)`); await snap('speeds'); await ev(`${U}.dom.speed.classList.remove('open')`);
      await ev(`${U}.phone.openCard('coach')`); await snap('coach'); await ev(`${U}.phone.openCard(null)`);
      await ev(`${U}.effectReport({ at: 60, label: 'Epinephrine 1000 mcg', changes: [{ k: 'hr', from: 71, to: 112, dir: 1 }, { k: 'map', from: 90, to: 111, dir: 1 }] }); ${U}.phone.openCard('effects')`); await snap('effects'); await ev(`${U}.phone.openCard(null)`);
    }
    await ev(`${U}.toggleBrief(true)`); await snap('briefing'); await ev(`${U}.toggleBrief(false)`);
    if (!vp.big) {
      await ev(`${U}.openTab('tab_orders'); ${U}.phone.setTall(true)`); await snap('sheet-tall'); await ev(`${U}.closePanel()`);
      await ev(`${quiet} ${U}.phone.askFinish(); true`); await snap('finish-asks');
    }
    for (const k of ['tab_guide', 'tab_drugs', 'tab_fluids', 'tab_airway', 'tab_circ', 'tab_proc', 'tab_orders']) {
      await ev(`${U}.panelOpen && ${U}.tab === '${k}' || ${U}.toggleTab('${k}')`); await snap(k);
      if (!vp.big) {   // each panel has its own view of the patient, some closer with the face lower: the words are looked at on every one, not only when the patient happens to speak
        await ev(`(async () => { ${speak} })()`); await sleep(300); const r = report[key][k].problems, p = (await ev(RULE)).filter(x => x.startsWith("the patient's words")); await ev(`${hush} 0`); r.push(...p.filter(x => !r.includes(x)));
      }
      await ev(`(() => { const sc = [...document.querySelectorAll('.hud-left *')].find(e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (sc) { sc.scrollTop = 1e5; return true; } return false; })()`) && await snap(k + '-bottom');
      if (k === 'tab_drugs') { await ev(`(() => { const b = document.querySelector('.panel .dtog'); b.click(); b.scrollIntoView({ block: 'start' }); })()`); await snap('drug-open'); }
      await ev(`${U}.closePanel ? ${U}.closePanel() : ${U}.toggleTab('${k}')`);
    }
    await ev(`${U}.openTab('tab_guide'); [...document.querySelectorAll('.panel .pg-chip')].pop()?.click()`); await snap('checklists');
    await ev(`${U}.openCard('arrest')`); await snap('checklist-arrest');
    await ev(`${U}._card = null; ${U}.closePanel()`);
    await ev(`${U}.toggleLog(true)`); await snap('log'); await ev(`${U}.toggleLog(false)`);
    await ev(`document.querySelector('.opts').open = true`); await snap('settings'); await ev(`document.querySelector('.opts').open = false`);
    await ev(`(async () => { const { PROCEDURES } = await import('/procedures.js'); ${U}.startGuide(PROCEDURES.find(x => x.id === 'cvc')); ${U}.panelOpen && ${U}.tab === 'tab_guide' || ${U}.toggleTab('tab_guide'); })()`); await snap('guided-cvc');
    // the same case in ventricular fibrillation: CPR under way, the guided shock with a wrong instrument, then one in hand, a team order
    const act = (e) => `${S}.act(${e})`, wait = (ms) => `await new Promise(r => setTimeout(r, ${ms}));`;
    await ev(`(async () => { ${U}.leaveGuide(); ${U}.closePanel(); ${act("{ type: 'instructor.inject', what: 'vf' }")}; ${S}.setSpeed(5); ${wait(1200)} ${act("{ type: 'cpr.start', mode: 'auto', opts: { rate: 128, depth: 5.4, ratio: 'continuous' } }")}; ${wait(1500)} ${S}.setSpeed(1); ${quiet} })()`); await snap('arrest-cpr');
    await ev(`(async () => { const { PROCEDURES } = await import('/procedures.js'); ${U}.startGuide(PROCEDURES.find(x => x.id === 'defib')); for (let i = 0; i < 14 && !${U}.guide.step?.hand; i++) ${U}.guideSkip(); ${quiet} })()`); await snap('guided-shock');
    await ev(`${U}.guideMiss({ wrongTool: 'scalpel', name: 'Scalpel' }); ${quiet}`); await snap('guided-miss');
    await ev(`(() => { const g = ${U}.guide; ${U}.handsOn.grab(g.step.hand.tool, { clientX: 200, clientY: 200 }, g.step, g.prm, () => {}); })()`); await snap('in-hand'); await ev(`${U}.handsOn.end(); ${U}.leaveGuide(); ${U}.closePanel()`);
    await ev(`(async () => { ${U}.setTeam(true); ${U}.act({ type: 'drug.bolus', drug: 'epinephrine', amount: 1000 }); ${wait(1500)} ${quiet} })()`); await snap('team-order'); await ev(`${U}.setTeam(false); document.querySelectorAll('.team-box').forEach(b => b.replaceChildren())`);
    // finish: the self-assessment, then the debrief
    await ev(`${U}.onFinish(); true`); await sleep(1200);
    if (await ev(`!!document.querySelector('.modal')`)) await snap('self-assess');
    await ev(`(() => { const m = document.querySelector('.modal'); if (!m) return; const b = [...m.querySelectorAll('button')]; (b.find(x => /primary/.test(x.className)) || b[b.length - 1])?.click(); })()`); await sleep(3000);
    await snap('debrief');
    await ev(`(() => { const sc = [...document.querySelectorAll('.modal *, .modal')].find(e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (sc) sc.scrollTop = 1e5; })()`); await snap('debrief-bottom');
    await ev(`(() => { [...document.querySelectorAll('.pl-tab')].find(b => b.dataset.k === 'analysis')?.click(); const w = document.querySelector('.why'); w?.scrollIntoView({ block: 'center' }); })()`);
    if (!(await ev(`document.querySelectorAll('.why .rt-go').length > 0`))) errors.push(`${key}: no missed point offers a practice button`);
    await snap('debrief-why');
    await ev(`document.querySelector('.why .rt-go')?.click()`); await sleep(1500);
    if (!(await ev(`!!${S}.practice && ${S}.session.id === null && !${S}.finished && !document.querySelector('.modal')`))) errors.push(`${key}: practice did not start`);
    await snap('practice');
    await closeModals(); await ev(`${U}.openMenu ? ${U}.openMenu() : 0`);
    // skills training: the instrument workspace
    await ev(`(() => { ${U}.menuView('skills', 'list'); const b = document.querySelector('.scard.skill[data-id=rsi]'); b && b.click(); })()`); await sleep(300);
    await snap('skills-picked');
    await ev(`document.getElementById('btnStart')?.click()`); await sleep(1500); await closeModals(); await snap('skill-workspace');
    await ev(`${U}.openMenu()`);
    // the scope window, in the case of a tube too deep: on its own, then with the guided procedure's step at its foot
    await ev(`(async () => { ${U}.pendingSkill = null; ${U}.onStart({ scenarioId: 'tube_desat', spec: {}, tone: 3, learner: '' }); ${wait(1500)} document.querySelectorAll('.modal').forEach(m => (m._close ? m._close() : m.remove())); ${U}.bronch.start(); ${wait(1500)} ${quiet} })()`); await snap('scope');
    await ev(`(() => { const b = document.querySelector('.bronch'), sc = [b, ...b.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (sc) { sc.scrollTop = 1e5; return true; } })()`) && await snap('scope-bottom');
    await ev(`(async () => { document.querySelector('.bronch').scrollTop = 0; const { PROCEDURES } = await import('/procedures.js'); ${U}.startGuide(PROCEDURES.find(p => p.id === 'bronch')); ${wait(300)} ${quiet} })()`); await snap('scope-guided');
    await ev(`${U}.bronch.stop(); ${U}.leaveGuide(); ${U}.openMenu()`);
    // and the same window on a tube in the oesophagus: the view has no rings and no carina, and the guided step that
    // refuses to reposition it is the longest held message in the app, so it is the one that can bury the controls
    await ev(`(async () => { ${U}.pendingSkill = null; ${U}.onStart({ scenarioId: 'tube_oeso', spec: {}, tone: 3, learner: '' }); ${wait(1500)} document.querySelectorAll('.modal').forEach(m => (m._close ? m._close() : m.remove()));
      ${S}.act({ type: 'monitor.attach', items: { capnography: true } });
      const { PROCEDURES } = await import('/procedures.js'); ${U}.startGuide(PROCEDURES.find(p => p.id === 'bronch'));
      ${wait(400)} for (let i = 0; i < 5; i++) { ${U}.guideDo(); ${wait(700)} } ${wait(1200)} ${quiet} })()`); await snap('scope-oesophagus');
    await ev(`${U}.bronch.stop(); ${U}.leaveGuide(); ${U}.openMenu()`);
    // the infectiology ward and the echo lab
    for (const [v, name] of [['infect', 'ward'], ['echo', 'echo']]) {
      await ev(`(() => { ${U}.menuView('${v}', 'list'); const b = document.querySelector('.menuBody .scard'); b && b.click(); })()`); await sleep(300);
      await ev(`document.getElementById('btnStart')?.click()`); await sleep(1800); await closeModals();
      if (name === 'ward') await ev(`(async () => { for (let i = 0; i < 100 && document.querySelector('.say')?.hidden; i++) { ${wait(100)} } })()`);   // with the patient's first words
      await snap(name);
      if (name === 'ward' && !vp.big) {                          // the ward's panel is the widest: a message beside it, then the monitor opened beside it
        await during('ward-message', `${U}.dom.say.hidden = true; ${U}.toast('Ceftriaxone 2 g IV: ' + ${U}.dom.btnFinish.title); 0`);
        await during('ward-monitor', `(async () => { ${S}.act({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true, capnography: true } }); ${wait(300)} ${U}.phone.bigMonitor(true); ${U}.toast('Ceftriaxone 2 g IV: ' + ${U}.dom.btnFinish.title); })()`);
        await ev(`(async () => { ${U}.phone.bigMonitor(false); ${U}.dom.panelWrap.hidden && ${U}.openTab('tab_ward'); ${quiet} })()`);
      }
      await ev(`(() => { const sc = [...document.querySelectorAll('.hud-left *, .echo *, .echo')].find(e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (sc) { sc.scrollTop = 1e5; return true; } })()`) && await snap(name + '-bottom');
      await ev(`${U}.openMenu()`);
    }
    await ev(`${S}.finished = true; try { ${S}.forgetSaved?.(); } catch {}`);
    console.log(`phone: ${key} done`);
  }
} catch (e) { harness = e.message; }
finally {
  fs.writeFileSync(path.join(out, `report-${CHILD}-${LANG}.json`), JSON.stringify({ report, errors: [...new Set(errors)], harness }, null, 1));
  try { browser?.close(); } catch {} proc.kill(); await srv.close(); for (const d of [dataDir, profile]) try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {}
}
