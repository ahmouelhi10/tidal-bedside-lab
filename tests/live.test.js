// Live instructor channel: relay of learner state and instructor changes, and replay of a session that received changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from '../src/server/server.js';
import { validateCommand, validCode, newCode } from '../src/server/live.js';
import { Patient, replay, INJECTS } from '../src/engine/patient.js';
import { SCENARIOS } from '../src/engine/scenarios.js';
import { mk, scen } from './helpers/bots.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-live-'));
async function withServer(fn) {
  const s = createServer({ port: 0, host: '127.0.0.1', dataDir: tmp(), quiet: true });
  const addr = await s.listen(); const base = `http://127.0.0.1:${addr.port}`;
  try { return await fn(base); } finally { await s.close(); }
}
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** Reads Server-Sent Events from a fetch response; next(name) resolves with the data of the next event of that name. */
function sseReader(res) {
  const reader = res.body.getReader(), dec = new TextDecoder(), queue = [], waiting = [];
  let buf = '';
  (async () => {
    for (;;) {
      const { value, done } = await reader.read().catch(() => ({ done: true })); if (done) return;
      buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        const ev = /^event: (.+)$/m.exec(block)?.[1], data = /^data: (.+)$/m.exec(block)?.[1];
        if (!ev) continue;
        const item = { ev, data: JSON.parse(data) }, w = waiting.findIndex(x => x.ev === ev);
        if (w >= 0) waiting.splice(w, 1)[0].resolve(item.data); else queue.push(item);
      }
    }
  })();
  return {
    next: (ev) => { const q = queue.findIndex(x => x.ev === ev); if (q >= 0) return Promise.resolve(queue.splice(q, 1)[0].data); return new Promise((resolve, reject) => { waiting.push({ ev, resolve }); setTimeout(() => reject(new Error('timeout waiting for ' + ev)), 15000); }); },
    close: () => reader.cancel().catch(() => {}),
  };
}

test('join codes and command validation', () => {
  for (let i = 0; i < 50; i++) assert.ok(validCode(newCode()));
  assert.equal(validCode('ABC1O0'), false, 'ambiguous characters are never used');
  assert.deepEqual(validateCommand({ what: 'bleed', mlPerMin: 300.4 }), { ok: true, cmd: { what: 'bleed', mlPerMin: 300 } });
  assert.equal(validateCommand({ what: 'bleed', mlPerMin: 5000 }).ok, false);
  assert.equal(validateCommand({ what: 'teleport' }).ok, false);
  assert.equal(validateCommand({ what: 'marker', text: '' }).ok, false);
  assert.deepEqual(validateCommand({ what: 'marker', text: ' missed pulse check ' }).cmd, { what: 'marker', text: 'missed pulse check' });
});

test('learner state reaches the instructor and the instructor change reaches the learner', async () => {
  await withServer(async (base) => {
    const sess = await (await post(base + '/api/sessions', { scenario: null })).json();
    const open = await (await post(`${base}/api/live/${sess.id}/open`, {})).json();
    assert.ok(validCode(open.code));
    const learner = sseReader(await fetch(`${base}/api/live/${sess.id}/stream`));
    assert.deepEqual(await learner.next('watchers'), { watchers: 0 });
    const instr = sseReader(await fetch(`${base}/api/live/join/${open.code}`));
    const hello = await instr.next('hello');
    assert.equal(hello.learnerOnline, true); assert.equal(hello.spec.weightKg, sess.spec.weightKg);
    assert.deepEqual(await learner.next('watchers'), { watchers: 1 });
    assert.equal((await post(`${base}/api/live/${sess.id}/state`, { t: 12, hr: 88 })).status, 204);
    // straight after (well inside LIVE_LIMITS.minStateMs): checked here, not after the other requests below, which on a
    // busy CI runner can take longer than the window and then rightly let a second push through
    assert.equal((await post(`${base}/api/live/${sess.id}/state`, { t: 13 })).status, 429, 'state pushes are rate limited per channel');
    assert.deepEqual(await instr.next('state'), { t: 12, hr: 88 });
    const r = await (await post(`${base}/api/live/join/${open.code}/cmd`, { what: 'bleed', mlPerMin: 250 })).json();
    assert.deepEqual(r, { ok: true, seq: 1, delivered: true });
    assert.deepEqual(await learner.next('cmd'), { seq: 1, what: 'bleed', mlPerMin: 250 });
    assert.equal((await post(`${base}/api/live/join/${open.code}/cmd`, { what: 'nope' })).status, 400);
    assert.equal((await fetch(`${base}/api/live/join/ZZZZZZ`)).status, 404);
    learner.close(); instr.close();
  });
});

test('a learner stream that drops is given the changes it missed when it reconnects; a fresh page load is given none', async () => {
  await withServer(async (base) => {
    const sess = await (await post(base + '/api/sessions', { scenario: null })).json();
    const open = await (await post(`${base}/api/live/${sess.id}/open`, {})).json();
    const first = sseReader(await fetch(`${base}/api/live/${sess.id}/stream`)); await first.next('watchers');
    assert.deepEqual(await (await post(`${base}/api/live/join/${open.code}/cmd`, { what: 'bleed', mlPerMin: 250 })).json(), { ok: true, seq: 1, delivered: true });
    assert.deepEqual(await first.next('cmd'), { seq: 1, what: 'bleed', mlPerMin: 250 });
    await new Promise(r => setTimeout(r, 600));                                   // LIVE_LIMITS.minCmdMs between changes
    assert.equal((await post(`${base}/api/live/join/${open.code}/cmd`, { what: 'vf' })).status, 200, 'a second change, which this stream will not read');
    first.close();
    // the browser reconnects the same stream and names the last change it saw: only the ones after it come back
    const again = sseReader(await fetch(`${base}/api/live/${sess.id}/stream`, { headers: { 'last-event-id': '1' } }));
    assert.deepEqual(await again.next('cmd'), { seq: 2, what: 'vf' });
    again.close();
    // a fresh page load (no Last-Event-ID) is told nothing: its restored log already holds what it applied before
    const fresh = sseReader(await fetch(`${base}/api/live/${sess.id}/stream`));
    await fresh.next('watchers');
    let resent = null; fresh.next('cmd').then(c => { resent = c; }, () => {});
    assert.equal((await post(`${base}/api/live/${sess.id}/state`, { t: 1 })).status, 204);
    await new Promise(r => setTimeout(r, 120));
    assert.equal(resent, null, 'nothing is resent to a stream that did not ask');
    fresh.close();
  });
});

test('a delivered instructor change is kept on the session: the honest log verifies, a log without it does not', async () => {
  await withServer(async (base) => {
    const run = async (keep) => {
      const sess = await (await post(base + '/api/sessions', { scenario: null })).json();
      const open = await (await post(`${base}/api/live/${sess.id}/open`, {})).json();
      const learner = sseReader(await fetch(`${base}/api/live/${sess.id}/stream`)); await learner.next('watchers');
      assert.equal((await post(`${base}/api/live/join/${open.code}/cmd`, { what: 'bleed', mlPerMin: 300 })).status, 200);
      const { seq, ...cmd } = await learner.next('cmd');
      const p = new Patient(sess.spec, { seed: sess.seed }); p.run(20);
      if (keep) p.dispatch({ type: 'instructor.inject', ...cmd }); p.run(20);
      const r = await (await post(`${base}/api/sessions/${sess.id}/submit`, { log: p.log, until: +p.t.toFixed(3), hash: p.stateHash() })).json();
      assert.equal((await post(`${base}/api/live/join/${open.code}/cmd`, { what: 'vf' })).status, 404, 'no changes once the case is submitted: its channel is closed');
      learner.close(); return r.result;
    };
    const honest = await run(true); assert.equal(honest.verified, true, JSON.stringify(honest));
    const dropped = await run(false); assert.equal(dropped.verified, false); assert.ok(dropped.instructorMismatch);
  });
});

/** The client's live.js under node: written for the browser, so it is loaded with a bare page and its imports pointed at the files on disk. */
async function loadLive() {
  globalThis.window ??= {}; window.addEventListener ??= () => {};
  globalThis.document ??= {}; document.documentElement ??= {}; document.createElement ??= () => ({ className: '', textContent: '', style: {}, append() {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {} } });
  const web = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'web');
  const url = (f) => JSON.stringify(pathToFileURL(f).href);
  const src = fs.readFileSync(path.join(web, 'live.js'), 'utf8')
    .replace(/from '\/engine\/([^']+)'/g, (m, f) => `from ${url(path.join(web, '..', 'engine', f))}`)
    .replace(/from '\.\/([^']+)'/g, (m, f) => `from ${url(path.join(web, f))}`);
  return import('data:text/javascript;charset=utf-8,' + encodeURIComponent(src));
}

test('the learner applies each instructor change once, however often the stream delivers it', async () => {
  const { LiveLink } = await loadLive();
  const applied = [];
  const sim = () => ({ patient: {}, finished: false, act: (e) => { applied.push(e); return { ok: true }; } });
  const link = new LiveLink({ sim: sim(), ui: { dom: {} } });
  link._apply({ seq: 1, what: 'bleed', mlPerMin: 250 });
  link._apply({ seq: 1, what: 'bleed', mlPerMin: 250 });            // the same change again, as a reconnected stream resends it
  link._apply({ seq: 2, what: 'vf' });
  link._apply({ seq: 2, what: 'vf' });
  assert.deepEqual(applied, [{ type: 'instructor.inject', what: 'bleed', mlPerMin: 250 }, { type: 'instructor.inject', what: 'vf' }]);
  link.stop(); link.sim = sim();                                    // a new case starts counting again
  link._apply({ seq: 1, what: 'vf' });
  assert.equal(applied.length, 3);
});

test("the join code is on every bar the learner gets: after a language switch, and never over the case menu", async () => {
  const { LiveLink } = await loadLive(), { setLang } = await import('../src/web/i18n.js');
  const bar = () => { const on = new Set(); return { hidden: true, title: '', words: '', replaceChildren(...n) { this.words = n.map(x => x.textContent ?? x).join(''); }, classList: { toggle: (k, v) => (v ? on.add(k) : on.delete(k)), has: (k) => on.has(k) } }; };
  const ui = { dom: { liveChip: bar() }, menuOpen: false }, link = new LiveLink({ sim: { patient: {} }, ui });
  link.code = 'K7P2QX'; link.chip();
  try {
    for (const [lang, words] of [['fr', 'Code formateur K7P2QX'], ['en', 'Instructor code K7P2QX']]) {
      setLang(lang); ui.dom = { liveChip: bar() }; link.chip();       // what ui.init() does on a switch: a new, empty button, then syncChrome()
      assert.equal(ui.dom.liveChip.hidden, false); assert.equal(ui.dom.liveChip.words, words); assert.ok(ui.dom.liveChip.title.length > 20);
    }
  } finally { setLang('en'); }
  link.watchers = 1; link.chip(); assert.match(ui.dom.liveChip.words, /^👁 /u); assert.ok(ui.dom.liveChip.classList.has('on'));
  ui.menuOpen = true; link.chip(); assert.equal(ui.dom.liveChip.hidden, true, 'an instructor who joins while the case menu is open does not bring the button up over it');
  ui.menuOpen = false; link.chip(); assert.equal(ui.dom.liveChip.hidden, false);
  link.stop(); assert.equal(ui.dom.liveChip.hidden, true);
  assert.match(fs.readFileSync(new URL('../src/web/ui.js', import.meta.url), 'utf8'), /syncChrome\(\) \{[\s\S]{0,900}this\.liveLink\?\.chip\(\);/, 'the bar is not filled again when it is rebuilt');
});

test('the instructor is sent the patient the learner sees: in a ward case the chart, its rhythm and its hour', async () => {
  const { LiveLink } = await loadLive(), real = globalThis.fetch, sent = [];
  globalThis.fetch = async (url, o) => { sent.push(JSON.parse(o.body)); return { status: 200 }; };
  try {
    const push = (id) => {
      const p = scen(id);
      p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, capnography: true, tempProbe: true } }); p.dispatch({ type: 'nibp.cycle' });
      if (p.ward) p.dispatch({ type: 'ward.advance', hours: 4 }); p.run(20);
      new LiveLink({ sim: { patient: p, session: { id: 's' }, finished: false, speed: 1 }, ui: { dom: {}, describe: (e) => e.type } })._push('s');
      return { p, s: sent.at(-1) };
    };
    const { p, s } = push('inf_cap'), v = p.ward.vitals();
    assert.deepEqual([s.truth.hr, s.truth.sbp, s.truth.dbp, s.truth.spo2, s.truth.rr, s.truth.temp], [v.hr, v.sbp, v.dbp, v.spo2, v.rr, v.temp]);
    assert.deepEqual([s.shown.hr, s.shown.sbp, s.shown.spo2], [v.hr, v.sbp, v.spo2], 'and the learner is shown the same');
    assert.deepEqual(s.ward, { h: 4, lactate: v.lactate });
    assert.ok(v.hr > 100); assert.equal(s.rhythm, 'SINUS_TACH'); assert.equal(s.rhythm, p.monitor.rhythm, 'the rhythm is named as on the learner\'s monitor');
    const h = push('hemorrhage');                                  // no ward course: the physiology itself, as before
    assert.equal(h.s.ward, null); assert.equal(h.s.truth.hr, Math.round(h.p.circ.hr)); assert.equal(h.s.truth.map, Math.round(h.p.circ.mapArt));
  } finally { globalThis.fetch = real; }
});

test('a session with instructor changes replays to the same hash, and the changes act on the physiology', () => {
  const p = mk({}, { seed: 11 });
  p.run(30); p.dispatch({ type: 'instructor.inject', what: 'bleed', mlPerMin: 400 });
  p.run(300); p.dispatch({ type: 'instructor.inject', what: 'marker', text: 'did not reassess after bleeding started' });
  p.run(30); p.dispatch({ type: 'instructor.inject', what: 'vf' });
  p.run(20);
  assert.equal(p.arrest.key, 'VF'); assert.ok(p.vol.fractionLost > 0.05, 'bleeding happened');
  assert.ok(p.notes.some(n => n.text === 'instructor: did not reassess after bleeding started'));
  const q = replay({ spec: p.spec, seed: 11, scenario: null, log: p.log.map(e => ({ ...e })), until: p.t }, SCENARIOS);
  assert.equal(q.stateHash(), p.stateHash());
  assert.equal(mk().dispatch({ type: 'instructor.inject', what: 'bleed', mlPerMin: 9999 }).ok, false);
  assert.equal(mk().dispatch({ type: 'instructor.inject', what: 'unknown' }).ok, false);
  assert.ok(INJECTS.includes('tension_ptx'));
  const t = mk(); t.dispatch({ type: 'instructor.inject', what: 'tension_ptx', side: 'L' }); t.run(600);
  assert.equal(t.chest.side, 'L'); assert.ok(t.chest.tension > 0.1, 'tension develops');
  const h = mk(); h.dispatch({ type: 'instructor.inject', what: 'hyperkalaemia' }); h.run(5); assert.ok(h.lytes.k >= 6.5);
  assert.ok(new Patient({}).stateHash() !== h.stateHash());
});

// ------------------------------------------------------------------ audit run 2: who can change the case, and what is kept
async function withTokenServer(apiToken, fn) {
  const s = createServer({ port: 0, host: '127.0.0.1', dataDir: tmp(), quiet: true, apiToken });
  const addr = await s.listen(); const base = `http://127.0.0.1:${addr.port}`;
  try { return await fn(base, addr.port); } finally { await s.close(); }
}
async function liveCase(base) {
  const sess = await (await post(base + '/api/sessions', { scenario: null })).json();
  const { code } = await (await post(`${base}/api/live/${sess.id}/open`, {})).json();
  const learner = sseReader(await fetch(`${base}/api/live/${sess.id}/stream`)); await learner.next('watchers');
  return { sess, code, learner };
}
const cmdPost = (base, code, body, headers = {}) => fetch(`${base}/api/live/join/${code}/cmd`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('a learner who reports the case finished cannot stop delivered changes from being required', async () => {
  await withServer(async (base) => {
    const { sess, code, learner } = await liveCase(base);
    assert.equal((await post(`${base}/api/live/${sess.id}/state`, { t: 5, finished: true })).status, 204);
    const r = await (await cmdPost(base, code, { what: 'vf' })).json();
    assert.equal(r.delivered, true);
    await learner.next('cmd');
    const p = new Patient(sess.spec, { seed: sess.seed }); p.run(20);   // the learner leaves the VF out of its log
    const res = (await (await post(`${base}/api/sessions/${sess.id}/submit`, { log: p.log, until: +p.t.toFixed(3), hash: p.stateHash() })).json()).result;
    assert.equal(res.verified, false); assert.ok(res.instructorMismatch);
    learner.close();
  });
});

test('with an API_TOKEN only the instructor token can change the case; the join code alone (the learner has it) cannot', async () => {
  await withTokenServer('inst-token', async (base) => {
    const { code, learner } = await liveCase(base);
    assert.equal((await cmdPost(base, code, { what: 'bleed_stop' })).status, 403, 'the learner cannot send itself a helpful change');
    assert.equal((await cmdPost(base, code, { what: 'vf' }, { authorization: 'Bearer wrong' })).status, 403);
    const ok = await (await cmdPost(base, code, { what: 'vf' }, { authorization: 'Bearer inst-token' })).json();
    assert.equal(ok.delivered, true);
    assert.equal((await cmdPost(base, code, { what: 'vf' }, { authorization: 'Bearer inst-token' })).status, 429, 'at most one change every half second');
    learner.close();
  });
});

test('a joined instructor keeps access through a wrong-code lockout on its address; others still meet the limit first', async () => {
  await withServer(async (base) => {
    const { code, learner } = await liveCase(base);
    const instr = sseReader(await fetch(`${base}/api/live/join/${code}`));
    const { watcher } = await instr.next('hello');
    assert.match(watcher, /^[0-9a-f]{32}$/);
    for (let i = 0; i < 20; i++) await fetch(`${base}/api/live/join/ZZZZZZ`);      // someone on the same address guesses
    assert.equal((await fetch(`${base}/api/live/join/${code}`)).status, 429, 'a code-only request still meets the limit before any lookup');
    assert.equal((await fetch(`${base}/api/live/join/ZZZZZZ?w=${'0'.repeat(32)}`)).status, 429, 'a made-up watcher token does not help');
    const again = await fetch(`${base}/api/live/join/${code}?w=${watcher}`, { signal: AbortSignal.timeout(5000) });
    assert.equal(again.status, 200, 'the joined instructor reconnects'); again.body.cancel().catch(() => {});
    assert.equal((await cmdPost(base, code, { what: 'marker', text: 'still here' }, { 'x-live-watcher': watcher })).status, 200, 'and still sends changes');
    instr.close(); learner.close();
  });
});

test('a change sent while the case is being submitted is refused, not silently required', async () => {
  const http = await import('node:http');
  await withTokenServer('', async (base, port) => {
    const { sess, code, learner } = await liveCase(base);
    const p = new Patient(sess.spec, { seed: sess.seed }); p.run(10);
    const body = JSON.stringify({ log: p.log, until: +p.t.toFixed(3), hash: p.stateHash() });
    const req = http.request({ host: '127.0.0.1', port, method: 'POST', path: `/api/sessions/${sess.id}/submit`, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), expect: '100-continue' } });
    const done = new Promise(r => req.on('response', res => { res.resume(); res.on('end', () => r(res.statusCode)); }));
    req.flushHeaders(); await new Promise(r => req.once('continue', r));                 // the server has taken the submit and asks for its body: no fixed wait, too short on a busy computer
    assert.equal((await cmdPost(base, code, { what: 'vf' })).status, 409);
    req.end(body); assert.equal(await done, 200);
    learner.close();
  });
});
