// End-to-end check of the live instructor channel, with no dependency: one server, two real pages in headless Chrome,
// the learner's and the instructor's, talking to each other the way two people in two rooms would.
//  - the learner starts a case online, the server gives the session a channel and the join code is on the chip;
//  - the instructor types the code on the start screen, the console opens and the stream connects;
//  - the learner is told someone is watching, and the instructor sees the true physiology and the rhythm by name;
//  - the learner changes the language in the middle of the case, and the code is still on the bar that was built again;
//  - a change sent from the console (VF) reaches the learner's engine, is logged as an ordinary event so the case still
//    replays, and is acknowledged back to the instructor, whose rhythm tile follows;
//  - a debrief marker is logged for the replay timeline and is NOT shown to the learner during the case;
//  - what the learner does appears in the instructor's feed, and closing the channel takes the code away.
// Usage: npm run live-e2e   (CHROME_PATH=... to choose the browser; LIVE_E2E_REQUIRED=1 fails instead of skipping without one)
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { findChrome, cdp, withTimeout } from './cdp.js';
import { createServer } from '../src/server/server.js';

const REQUIRED = process.env.LIVE_E2E_REQUIRED === '1';
const STEP_MS = 40_000, WAIT_MS = 25_000;

const chrome = (() => { try { return findChrome(); } catch { return null; } })();
if (!chrome) { console.log(`live-e2e: ${REQUIRED ? 'FAIL' : 'skipped'}: no Chrome found (set CHROME_PATH)`); process.exit(REQUIRED ? 1 : 0); }

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); return c; };

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-live-data-')), profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-live-chrome-'));
const srv = createServer({ port: 0, host: '127.0.0.1', dataDir, quiet: true });
const base = `http://127.0.0.1:${(await srv.listen()).port}`;
const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--window-size=1280,900', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio',
  ...(process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let browser = null;

try {
  const wsUrl = await withTimeout(new Promise((res, rej) => {
    let buf = ''; proc.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); });
    proc.on('exit', (c) => rej(new Error(`Chrome exited (${c}) before DevTools was ready`)));
  }), 30_000, 'Chrome start');
  browser = cdp(wsUrl); await browser.ready;

  /** One browser page on the app, with its own console watched. */
  const page = async (who) => {
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
    const send = (m, p) => browser.send(m, p, sessionId);
    browser.on('Runtime.exceptionThrown', (p) => { if (p.sessionId === sessionId) { bad++; console.log(`FAIL uncaught (${who}): ${p.exceptionDetails?.exception?.description?.split('\n')[0] || p.exceptionDetails?.text}`); } });
    browser.on('Runtime.consoleAPICalled', (p) => { if (p.sessionId === sessionId && (p.type === 'error' || p.type === 'assert')) { bad++; console.log(`FAIL console.${p.type} (${who}): ${p.args.map(a => a.value ?? a.description ?? '').join(' ')}`); } });
    await Promise.all([send('Runtime.enable'), send('Page.enable')]);
    const ev = async (expression) => {
      const r = await withTimeout(send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }), STEP_MS, `${who}: evaluate`);
      if (r.exceptionDetails) throw new Error(`${who}: ${r.exceptionDetails.exception?.description?.split('\n')[0] || r.exceptionDetails.text}`);
      return r.result.value;
    };
    await send('Page.navigate', { url: base + '/' });
    const t0 = Date.now();
    while (!(await ev('Boolean(window.__tbl && window.__tbl.ui.dom && window.__tbl.ui.dom.menu)').catch(() => false))) {
      if (Date.now() - t0 > 30_000) throw new Error(`${who}: the app did not start`); await sleep(200);
    }
    // English on both pages, whatever language the browser asks for, so this check reads the same everywhere
    await ev(`(async () => { const i = await import('/i18n.js').catch(() => null) || window.__tbl.i18n;
      if (i && i.getLang && i.getLang() !== 'en') { const s = document.getElementById('selLang'); s.value = 'en'; s.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 300)); }
      return true; })()`).catch(() => {});
    return ev;
  };
  /** Wait for something to become true in a page; a timeout is a failure, not an exception. */
  const until = async (ev, expression, what) => {
    const t0 = Date.now();
    for (;;) {
      const v = await ev(expression).catch(() => null); if (v) return v;
      if (Date.now() - t0 > WAIT_MS) { bad++; console.log(`FAIL timed out waiting for ${what}`); return null; }
      await sleep(300);
    }
  };

  // ---- the learner starts a case online: a server session is what has a live channel
  const L = await page('learner');
  await L(`(async () => { const { ui } = window.__tbl; await ui.onStart({ scenarioId: 'stemi_vf', spec: {}, learner: 'E2E', tone: 2 });
    await new Promise(r => setTimeout(r, 300)); document.querySelector('.db-actions .primary, .pb .primary')?.click(); return true; })()`);
  const sid = await until(L, `window.__tbl.sim.session && window.__tbl.sim.session.id`, 'a server session');
  ok(!!sid, `the learner has a server session (${String(sid).slice(0, 8)})`);
  const code = await until(L, `window.__tbl.ui.liveLink && window.__tbl.ui.liveLink.code`, 'the join code');
  ok(/^[A-Z0-9]{4,8}$/.test(String(code)), `the live channel is open, code ${code}`);
  ok(await L(`!window.__tbl.ui.dom.liveChip.hidden && window.__tbl.ui.dom.liveChip.textContent.includes(${JSON.stringify(String(code))})`), 'the learner sees the code on the chip');

  // ---- the instructor joins with the code, from the start screen as a person would
  const I = await page('instructor');
  await I(`window.__tbl.ui.menuView('instructor')`);
  await I(`(() => { const box = document.querySelector('.lv-join'), i = box.querySelector('input.lv-code');
    i.value = ${JSON.stringify(String(code))}; i.dispatchEvent(new Event('input', { bubbles: true }));
    box.querySelector('button').click(); return true; })()`);
  ok(await until(I, `Boolean(document.querySelector('.live'))`, 'the console to open'), 'the instructor console opens');
  ok(await until(I, `/learner online|apprenant connecté/i.test((document.querySelector('.lv-status') || {}).textContent || '')`, 'the stream to connect'),
    `the stream connects and the learner shows as online: "${await I(`(document.querySelector('.lv-status') || {}).textContent`)}"`);
  ok(await until(L, `window.__tbl.ui.liveLink.watchers > 0`, 'the learner to see a watcher'), 'the learner is told someone is watching');

  // ---- the learner changes the language: the bar is built again, and the code must be on the new one
  for (const [lang, words] of [['fr', 'Code formateur'], ['en', 'Instructor code']]) {
    await L(`(() => { const s = document.getElementById('selLang'); s.value = '${lang}'; s.dispatchEvent(new Event('change')); return true; })()`);
    const shown = await until(L, `(() => { const c = window.__tbl.ui.dom.liveChip; return !c.hidden && c.textContent.includes(${JSON.stringify(words + ' ' + code)}) && c.textContent; })()`, `the code on the ${lang} bar`);
    ok(shown, `after switching to ${lang} the code is still there: "${shown}"`);
  }

  // ---- the instructor sees the true physiology, and the rhythm by name
  const vit = await until(I, `(document.querySelector('.lv-vitals') || {}).textContent && document.querySelector('.lv-vitals').textContent.length > 20 && document.querySelector('.lv-vitals').textContent`, 'the vital signs');
  ok(/\d/.test(String(vit)), `the instructor sees the vital signs: ${String(vit).replace(/\s+/g, ' ').slice(0, 70)}`);
  const rh = await I(`[...document.querySelectorAll('.lv-tile b')].map(x => x.textContent)[0]`);
  ok(rh && !/^[a-z]+_[a-z]/.test(rh), `the rhythm is named, not an engine code: ${rh}`);

  // ---- a change sent from the console reaches the learner's engine as a logged event
  await I(`[...document.querySelectorAll('.lv-btn')].find(b => /vf|fv/i.test(b.textContent)).click()`);
  ok(await until(L, `window.__tbl.sim.patient.arrest.arrested`, 'the arrest to arrive'), 'the learner arrests when the instructor sends VF');
  ok(await L(`window.__tbl.sim.patient.log.some(e => e.type === 'instructor.inject' && e.what === 'vf')`), 'it is logged as an instructor change, so the case still replays');
  ok(await until(I, `/applied|appliqué/i.test((document.querySelector('.lv-ack') || {}).textContent || '')`, 'the acknowledgement'), 'the instructor is told it was applied');
  ok(await until(I, `/VF|FV|fibrill/i.test([...document.querySelectorAll('.lv-tile b')].map(x => x.textContent).join(' '))`, 'the rhythm to change'), 'the instructor sees the new rhythm');

  // ---- a debrief marker, and what the learner does in the instructor's feed
  await I(`(() => { const i = document.querySelector('.lv-ctl input[type=text]'); i.value = 'look at the rhythm';
    i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
  ok(await until(L, `window.__tbl.sim.patient.log.some(e => e.type === 'instructor.inject' && e.what === 'marker' && /look at the rhythm/.test(e.text || ''))`, 'the marker'),
    "the instructor's marker is logged in the learner's case");
  ok(await L(`window.__tbl.sim.patient.notes.some(n => /instructor: look at the rhythm/.test(n.text))`), 'it is a note for the replay timeline');
  ok(!(await L(`document.body.textContent.includes('look at the rhythm')`)), 'and the learner does not see it during the case');
  await L(`window.__tbl.sim.act({ type: 'cpr.start', mode: 'manual' })`);
  ok(await until(I, `/cpr|rcp|compress/i.test(document.querySelector('.lv-feed').textContent)`, 'the feed'), 'what the learner does shows in the feed');

  // ---- leaving
  await L(`window.__tbl.ui.liveLink.stop()`);
  ok(await until(L, `window.__tbl.ui.dom.liveChip.hidden`, 'the chip to go'), 'stopping the channel takes the code away');
} catch (e) {
  bad++; console.log(`FAIL harness: ${e.message}`);
} finally {
  try { browser?.close(); } catch { /* already gone */ }
  proc.kill(); await srv.close(); await sleep(300);
  for (const d of [dataDir, profile]) try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Windows holds it a moment */ }
  console.log(`live-e2e: ${bad ? `FAIL, ${bad} problem(s)` : 'OK'}`);
  process.exit(bad ? 1 : 0);
}
