// Live check of the deployed app, with no dependency: run after every push to main (.github/workflows/live-check.yml).
// It waits until the host serves the pushed commit, then checks the live site and writes a diagnostic report:
//  - deploy: /api/health is up and reports the pushed commit (or, if the host does not say, every served file matches);
//  - integrity: every file of src/web and src/engine is served byte for byte as in the repository;
//  - API: the scenario list matches the engine's, the instructor and research endpoints refuse a caller without the token;
//  - security headers on the page and the API;
//  - proxy: the per-address limits use the real client address, also when the client invents an X-Forwarded-For;
//  - browser (headless Chrome when present): the page loads with no console error, every case runs 5 simulated minutes
//    with finite vital signs and no raw translation key, and at phone size nothing overflows.
// The cases are played offline in the page, so the check never creates a session in the production data, and it sends
// no traffic beyond one visitor's: no load, no attack, no wrong-code lockout.
// Usage: npm run live-check   (LIVE_URL, LIVE_COMMIT=<sha> to wait for, LIVE_WAIT_MIN=20, LIVE_REPORT=reports/live-check.md,
//                              LIVE_BROWSER=0 to skip the browser part, CHROME_PATH=...)
import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, cdp, withTimeout } from './cdp.js';
import { SCENARIOS } from '../src/engine/scenarios.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.LIVE_URL || 'https://tidal-bedside-lab.onrender.com').replace(/\/$/, '');
const COMMIT = process.env.LIVE_COMMIT || (() => { try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return null; } })();
const WAIT_MS = Number(process.env.LIVE_WAIT_MIN || 20) * 60_000;
const REPORT = path.resolve(ROOT, process.env.LIVE_REPORT || 'reports/live-check.md');
const UA = 'tidal-live-check';

const results = [];                                          // { area, check, status: 'pass'|'warn'|'fail', detail }
// text from the live site never forms a workflow command: one line, and no '::'
const clean = (x) => String(x).replace(/[\r\n]+/g, ' ').replace(/::/g, ': :');
const add = (area, check, status, detail = '') => { detail = clean(detail); results.push({ area, check, status, detail }); console.log(`live: ${status.toUpperCase().padEnd(4)} ${area} · ${check}${detail ? ' · ' + detail : ''}`); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function get(p, opts = {}) {
  const t0 = Date.now();
  try { const r = await fetch(BASE + p, { ...opts, headers: { 'user-agent': UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(30_000) }); return { r, ms: Date.now() - t0 }; }
  catch (e) { return { r: null, ms: Date.now() - t0, error: e.message }; }
}
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const TEXT = /\.(js|mjs|css|html|json|webmanifest|txt|svg)$/;
const norm = (f, buf) => (TEXT.test(f) ? Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n')) : buf);   // a Windows checkout has CRLF

/** Every file the server serves from the repository: src/web at /, src/engine at /engine/. */
function servedFiles() {
  const out = [];
  const walk = (dir, urlBase) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f, urlBase + e.name + '/'); else out.push({ file: f, url: urlBase + e.name }); } };
  walk(path.join(ROOT, 'src', 'web'), '/'); walk(path.join(ROOT, 'src', 'engine'), '/engine/');
  return out;
}
async function integrity(files) {
  const bad = [], missing = [];
  for (let i = 0; i < files.length; i += 8) {
    await Promise.all(files.slice(i, i + 8).map(async ({ file, url }) => {
      let live = null, why = '';
      for (let attempt = 0; attempt < 2 && !live; attempt++) {           // a large model on a slow link: wait longer, try twice
        try {
          const r = await fetch(BASE + url, { cache: 'no-store', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(120_000) });
          if (!r.ok) { why = String(r.status); break; }
          live = norm(url, Buffer.from(await r.arrayBuffer()));
        } catch (e) { why = e.name === 'TimeoutError' ? 'timed out' : e.message; }
      }
      if (!live) { missing.push(`${url} (${why || 'no answer'})`); return; }
      if (sha(live) !== sha(norm(file, fs.readFileSync(file)))) bad.push(url);
    }));
  }
  return { bad, missing };
}

// ---------------------------------------------------------------------------------------------- 1. deploy
async function waitForDeploy(files) {
  const t0 = Date.now(); let last = null, filesChecked = 0;
  while (Date.now() - t0 < WAIT_MS) {
    const { r, ms } = await get('/api/health', { cache: 'no-store' });
    if (r && r.ok) {
      last = await r.json().catch(() => null);
      if (last?.commit && COMMIT) { if (last.commit === COMMIT) return { h: last, waitedS: Math.round((Date.now() - t0) / 1000), how: 'commit', ms }; }
      else if (COMMIT) {                                     // the host does not report its commit: wait until the files match
        if (Date.now() - filesChecked > 60_000) { filesChecked = Date.now(); const { bad, missing } = await integrity(files); if (!bad.length && !missing.length) return { h: last, waitedS: Math.round((Date.now() - t0) / 1000), how: 'files', ms }; }
      } else return { h: last, waitedS: 0, how: 'none', ms };
    }
    await sleep(20_000);
  }
  return { h: last, timeout: true, waitedS: Math.round((Date.now() - t0) / 1000) };
}

// ---------------------------------------------------------------------------------------------- 4. browser
const PAGE_READY = 'Boolean(window.__tbl && window.__tbl.ui && window.__tbl.ui.dom && window.__tbl.ui.dom.menu)';
const PLAY_ALL = `(async () => {                               // every case offline, 5 simulated minutes, as a learner who only watches
  const T = window.__tbl, S = T.sim, U = T.ui; S.online = false;
  const KEY = /^[a-z]{1,6}_[a-z0-9_]{2,}$/, rawKeys = () => { const out = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const s = n.nodeValue.trim(); if (KEY.test(s) && n.parentElement && n.parentElement.offsetParent !== null) out.add(s); } return [...out]; };
  const blanks = () => { const out = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const s = n.nodeValue.trim(); if ((s === 'null' || s === 'undefined') && n.parentElement && n.parentElement.offsetParent !== null) out.add(s); } return [...out]; };   // a missing value written as text
  const out = [];
  for (const sc of U.scenarios) {
    try {
      await U.onStart({ scenarioId: sc.id, spec: {}, tone: 3, learner: '' });
      document.querySelectorAll('.modal').forEach(m => (m._close ? m._close() : m.remove()));
      S.setSpeed(30); for (let i = 0; i < 40; i++) S.frame(0.25); S.setSpeed(0); U.refresh();
      const s = S.patient.snapshot(), bad = ['hr', 'map', 'spo2', 'sbp'].filter(k => !Number.isFinite(s[k]));
      const txt = document.body.innerText, keys = rawKeys().concat(blanks().map(x => 'text \"' + x + '\"'));
      if (bad.length || /\\bNaN\\b/.test(txt) || keys.length) out.push(sc.id + ': ' + [bad.length ? 'not finite ' + bad.join(',') : '', /\\bNaN\\b/.test(txt) ? 'NaN on screen' : '', keys.length ? 'raw keys ' + keys.slice(0, 3).join(',') : ''].filter(Boolean).join('; '));
    } catch (e) { out.push(sc.id + ': ' + (e && e.message || e)); }
  }
  S.finished = true; try { S.forgetSaved?.(); } catch { /* nothing saved */ }   // ended: the next page load is not a "leave the case?" moment
  return { played: U.scenarios.length, problems: out };
})()`;
const PHONE = `(async () => {                                  // phone size: no sideways scroll on the menu or in a case, the monitor button fits
  const T = window.__tbl, S = T.sim, U = T.ui, out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('menu scrolls sideways (' + document.documentElement.scrollWidth + ' px)');
  S.online = false; await U.onStart({ scenarioId: 'stemi_vf', spec: {}, tone: 3, learner: '' });
  document.querySelectorAll('.modal').forEach(m => (m._close ? m._close() : m.remove())); await new Promise(r => setTimeout(r, 800));
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('case scrolls sideways');
  const b = document.querySelector('.mon-attach'); if (b && !b.hidden && b.scrollHeight > b.clientHeight + 1) out.push('monitor button text overflows (' + b.scrollHeight + ' > ' + b.clientHeight + ' px)');
  S.finished = true; try { S.forgetSaved?.(); } catch { /* nothing saved */ }
  return { width: innerWidth, problems: out };
})()`;

async function browserPart() {
  if (process.env.LIVE_BROWSER === '0') { add('browser', 'skipped', 'warn', 'LIVE_BROWSER=0'); return; }
  const chrome = findChrome();
  if (!chrome || !fs.existsSync(chrome) || typeof WebSocket !== 'function') { add('browser', 'skipped', 'warn', 'no Chrome, or Node without WebSocket (Node 22+)'); return; }
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-live-chrome-'));
  const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--window-size=1280,800', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', ...(process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let browser = null; const errors = [];
  try {
    const wsUrl = await withTimeout(new Promise((res, rej) => { let buf = ''; proc.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); proc.on('exit', (c) => rej(new Error(`Chrome exited (${c})`))); }), 30_000, 'Chrome start');
    browser = cdp(wsUrl); await browser.ready;
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId: s } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
    const send = (m, p) => browser.send(m, p, s);
    browser.on('Runtime.exceptionThrown', (p) => errors.push(`uncaught: ${p.exceptionDetails?.exception?.description || p.exceptionDetails?.text}`));
    browser.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') errors.push(`console.error: ${p.args.map(a => a.value ?? a.description ?? '').join(' ')}`); });
    browser.on('Log.entryAdded', (p) => { if (p.entry.level === 'error') errors.push(`${p.entry.source}: ${p.entry.text}${p.entry.url ? ' ' + p.entry.url : ''}`); });
    browser.on('Page.javascriptDialogOpening', () => { send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
    await Promise.all([send('Runtime.enable'), send('Log.enable'), send('Page.enable')]);
    const evaluate = async (expression, what, ms = 120_000) => { const r = await withTimeout(send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }), ms, what); if (r.exceptionDetails) throw new Error(`${what}: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`); return r.result.value; };

    const t0 = Date.now(); await send('Page.navigate', { url: BASE + '/' });
    while (!(await evaluate(PAGE_READY, 'page load').catch(() => false))) { if (Date.now() - t0 > 60_000) throw new Error('the app did not finish loading within 60 s'); await sleep(250); }
    const loadS = (Date.now() - t0) / 1000;
    add('browser', 'page loads and starts', loadS > 15 ? 'warn' : 'pass', `${loadS.toFixed(1)} s to the case menu`);
    const nav = await evaluate(`(() => { const r = performance.getEntriesByType('resource'); return { n: r.length, kb: Math.round(r.reduce((s, x) => s + (x.transferSize || 0), 0) / 1024), heavy: r.filter(x => x.transferSize > 1.5e6).map(x => x.name.replace(location.origin, '') + ' ' + (x.transferSize / 1048576).toFixed(1) + ' MB') }; })()`, 'resources');
    add('browser', 'downloads at first load', nav.heavy.length ? 'warn' : 'pass', `${nav.n} files, ${nav.kb} KB${nav.heavy.length ? '; over 1.5 MB: ' + nav.heavy.join(', ') : ''}`);

    const all = await evaluate(PLAY_ALL, 'every case', 600_000);
    add('browser', 'every case runs 5 simulated minutes', all.problems.length ? 'fail' : 'pass', all.problems.length ? all.problems.slice(0, 5).join(' | ') : `${all.played} cases, finite vital signs, no NaN, no raw translation key`);

    await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
    await send('Page.navigate', { url: BASE + '/' }); const t1 = Date.now();
    while (!(await evaluate(PAGE_READY, 'phone load').catch(() => false))) { if (Date.now() - t1 > 60_000) throw new Error('the phone-size page did not load within 60 s'); await sleep(250); }
    const ph = await evaluate(PHONE, 'phone layout');
    add('browser', 'phone size (375 px)', ph.problems.length ? 'fail' : 'pass', ph.problems.length ? ph.problems.join(' | ') : 'menu and case fit, monitor button text fits');

    // a script from another site that the CSP blocked was injected by this machine (antivirus, extension), not served by the app
    const foreign = (e) => { const m = /violates the following Content Security Policy/.test(e) && e.match(/'(https?:\/\/[^']+)'/); return m && !m[1].startsWith(BASE) ? new URL(m[1]).host : null; };
    const uniq = [...new Set(errors)], injected = uniq.filter(foreign), own = uniq.filter(e => !foreign(e));
    add('browser', 'console and network errors', own.length ? 'fail' : 'pass', own.length ? own.slice(0, 5).join(' | ') : 'none');
    if (injected.length) add('browser', 'scripts injected by this machine', 'warn', `${injected.length} blocked by the CSP (antivirus or extension, not the app): ${[...new Set(injected.map(foreign))].join(', ')}`);
  } catch (e) { add('browser', 'harness', 'fail', e.message); }
  finally { try { browser?.close(); } catch { /* closed */ } proc.kill(); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* still locked */ } }
}

// ---------------------------------------------------------------------------------------------- run and report
async function main() {
  const started = new Date(), files = servedFiles();
  console.log(`live: checking ${BASE} for commit ${COMMIT ? COMMIT.slice(0, 7) : '(any)'}`);

  const d = await waitForDeploy(files);
  if (d.timeout) add('deploy', 'the pushed commit is live', 'fail', `not served after ${Math.round(d.waitedS / 60)} min (health says commit ${d.h?.commit?.slice(0, 7) ?? 'unknown'})`);
  else add('deploy', 'the pushed commit is live', 'pass', `${d.how === 'commit' ? 'health reports it' : d.how === 'files' ? 'every served file matches it' : 'no commit to wait for'}; waited ${d.waitedS} s; health ${d.ms} ms; up ${d.h?.uptimeS ?? '?'} s`);
  const h = d.h || {};
  add('deploy', 'health', h.status === 'ok' ? 'pass' : 'fail', `status ${h.status ?? '?'}, version ${h.version ?? '?'}, ${h.scenarios ?? '?'} scenarios, Node ${h.node ?? '?'}`);

  const st = h.storage;                                      // the session store: writable, and older than the process if on a disk
  if (!st) add('storage', 'sessions are kept', 'warn', 'health has no storage field (older server)');
  else {
    add('storage', 'sessions can be written', st.writable ? 'pass' : 'fail', st.writable ? 'the data folder accepts a write' : 'the data folder is NOT writable: every new case would fail to start online');
    const ageS = (Date.now() - Date.parse(st.since)) / 1000, kept = Number.isFinite(ageS) && ageS > (h.uptimeS ?? 0) + 120;
    add('storage', 'sessions survive a restart', kept ? 'pass' : 'warn', kept ? `data folder in use since ${st.since.slice(0, 16).replace('T', ' ')} UTC, before this process started` : 'the data folder is as new as the process: sessions are lost at each restart (no persistent disk, or the first start on a new one)');
  }

  if (!d.timeout) {
    const { bad, missing } = await integrity(files);
    add('integrity', 'served files equal the repository', bad.length || missing.length ? 'fail' : 'pass', bad.length || missing.length ? [...missing.map(x => 'missing ' + x), ...bad.map(x => 'differs ' + x)].slice(0, 6).join(', ') : `${files.length} files byte for byte`);
  }

  const sc = await get('/api/scenarios'); const list = sc.r?.ok ? await sc.r.json().catch(() => null) : null, ids = Array.isArray(list) ? list.map(x => x.id).sort() : [];
  const mine = Object.keys(SCENARIOS).sort();
  add('api', 'scenario list', JSON.stringify(ids) === JSON.stringify(mine) ? 'pass' : 'fail', `${ids.length} served, ${mine.length} in the engine${JSON.stringify(ids) === JSON.stringify(mine) ? '' : '; differ'}`);
  for (const [p, what] of [['/api/sessions', 'instructor session list'], ['/api/research/export', 'research export']]) {
    const { r } = await get(p);
    add('api', `${what} needs the token`, r && (r.status === 401 || r.status === 403) ? 'pass' : 'fail', `HTTP ${r ? r.status : 'no answer'} without a token`);
  }

  const page = await get('/'), api = await get('/api/health');
  if (page.r) {
    const H = (k) => page.r.headers.get(k) || '';
    add('headers', 'Content-Security-Policy', /script-src 'self'/.test(H('content-security-policy')) && /frame-ancestors 'none'/.test(H('content-security-policy')) ? 'pass' : 'fail', H('content-security-policy').slice(0, 80) || 'missing');
    add('headers', 'framing, sniffing, referrer', H('x-frame-options') === 'DENY' && H('x-content-type-options') === 'nosniff' && H('referrer-policy') === 'no-referrer' ? 'pass' : 'fail', `X-Frame-Options ${H('x-frame-options') || '-'}, nosniff ${H('x-content-type-options') || '-'}, Referrer-Policy ${H('referrer-policy') || '-'}`);
    add('headers', 'Strict-Transport-Security', H('strict-transport-security') ? 'pass' : 'warn', H('strict-transport-security') || 'not sent (browsers may try plain HTTP first)');
    add('headers', 'page caching', /no-cache/.test(H('cache-control')) ? 'pass' : 'warn', H('cache-control') || 'missing');
  } else add('headers', 'page', 'fail', page.error || 'no answer');
  if (api.r) add('headers', 'API sends nosniff', api.r.headers.get('x-content-type-options') === 'nosniff' ? 'pass' : 'warn', api.r.headers.get('x-content-type-options') || 'missing');

  const px = h.proxy;
  if (!px) add('proxy', 'rate-limit address', 'warn', 'health has no proxy field (older server)');
  else if (!px.trustProxy) add('proxy', 'rate-limit address', 'warn', 'TRUST_PROXY off: behind a proxy every learner shares one limit');
  else {
    const plainOk = px.hops > 0 ? px.xffEntries === px.hops && px.cfMatchesLimitKey !== false : px.cfMatchesLimitKey !== false;
    add('proxy', 'chain unchanged', plainOk ? 'pass' : 'fail', `${px.xffEntries} X-Forwarded-For entries for ${px.hops} trusted hops${px.cfConnectingIp ? `, CF-Connecting-IP ${px.cfMatchesLimitKey ? 'agrees' : 'DISAGREES'}` : ''}`);
    const sp = await get('/api/health', { headers: { 'x-forwarded-for': '192.0.2.77' } }), spx = sp.r?.ok ? (await sp.r.json().catch(() => ({}))).proxy : null;
    const spoofOk = spx && spx.limitKeyIsFirstEntry === false && spx.cfMatchesLimitKey !== false;
    add('proxy', 'an invented X-Forwarded-For is ignored', spoofOk ? 'pass' : 'fail', spx ? `limit key is ${spx.limitKeyIsFirstEntry ? 'the INVENTED first entry' : 'not the invented entry'}${spx.cfConnectingIp ? `, ${spx.cfMatchesLimitKey ? 'equals' : 'differs from'} CF-Connecting-IP` : ''}` : 'no answer');
  }

  await browserPart();

  const fails = results.filter(r => r.status === 'fail').length, warns = results.filter(r => r.status === 'warn').length;
  const icon = { pass: '✅', warn: '⚠️', fail: '❌' };
  const md = [`# Live check: ${fails ? 'FAIL' : 'PASS'}`, '',
    `- **Site:** ${BASE}`, `- **Commit:** ${COMMIT ?? 'not given'}`, `- **Run:** ${started.toISOString()} (${Math.round((Date.now() - started) / 1000)} s)`,
    `- **Result:** ${results.length - fails - warns} passed, ${warns} warnings, ${fails} failed`, '',
    '| Area | Check | Result | Detail |', '|---|---|---|---|',
    ...results.map(r => `| ${r.area} | ${r.check} | ${icon[r.status]} ${r.status} | ${String(r.detail).replace(/\|/g, '\\|')} |`), '',
    'Cases are played offline in the page: the check creates no session on the server and sends no load or attack traffic.', ''].join('\n');
  fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (process.env.GITHUB_ACTIONS === 'true') for (const r of results.filter(x => x.status !== 'pass')) console.log(`::${r.status === 'fail' ? 'error' : 'warning'} title=live ${r.area}::${r.check}: ${String(r.detail).replace(/%/g, '%25').replace(/\r?\n/g, ' ')}`);
  console.log(`live: ${fails ? 'FAIL' : 'OK'}: ${results.length - fails - warns} passed, ${warns} warnings, ${fails} failed. Report: ${path.relative(ROOT, REPORT)}`);
  process.exit(fails ? 1 : 0);
}

main().catch((e) => { console.error('live: ' + clean(e && e.stack || e)); process.exit(1); });   // the same one-line, no '::' rule as add()
