// Live instructor channel: the learner's browser streams a small state summary, an instructor who has the case's join code
// watches it and sends changes (engine event 'instructor.inject'). The server relays each change and keeps the ones it
// delivered on the session record; the learner's client puts each change into its own event log, so the session still
// replays, and the submit checks that the log carries exactly the delivered changes (checkInjects).
// Transport: Server-Sent Events (one-way streams) + small JSON POSTs. Zero dependencies.
import crypto from 'node:crypto';
import { INJECTS } from '../engine/patient.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';            // no 0/O, 1/I: read aloud or typed from a screen
export const LIVE_LIMITS = Object.freeze({ codeLen: 6, stateBytes: 8_000, minStateMs: 400, idleMs: 2 * 3600_000, heartbeatMs: 15_000, maxChannels: 500, maxWatchers: 8,
  maxLearners: 4, joinMissesPerMin: 20, maxBufferedBytes: 256_000,
  maxCmds: 200, minCmdMs: 500, resendCmds: 50,
  maxChannelsPerAddress: 60, maxStreamsPerAddress: 150 });   // per client address, sized for a class behind one school address: one address cannot hold every live case or stream   // instructor changes kept per case, and at most one change every half second per case   // learner tabs per case; wrong join codes a minute per address; unsent bytes before a stream is dropped

export function newCode() { let s = ''; for (let i = 0; i < LIVE_LIMITS.codeLen; i++) s += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]; return s; }
export const validCode = (c) => typeof c === 'string' && c.length === LIVE_LIMITS.codeLen && [...c].every(ch => CODE_CHARS.includes(ch));

/** Check an instructor command before relaying it (the engine validates it again when the learner's client applies it). */
export function validateCommand(b) {
  if (!b || typeof b !== 'object' || !INJECTS.includes(b.what)) return { ok: false, error: 'unknown instructor change' };
  const cmd = { what: b.what };
  if (b.what === 'bleed') { if (!(Number.isFinite(b.mlPerMin) && b.mlPerMin >= 20 && b.mlPerMin <= 1000)) return { ok: false, error: 'mlPerMin must be in [20, 1000]' }; cmd.mlPerMin = Math.round(b.mlPerMin); }
  if (b.what === 'tension_ptx' && b.side != null) { if (!['L', 'R'].includes(b.side)) return { ok: false, error: 'invalid side' }; cmd.side = b.side; }
  if (b.what === 'marker') { if (typeof b.text !== 'string' || !b.text.trim() || b.text.length > 200) return { ok: false, error: 'marker text up to 200 characters' }; cmd.text = b.text.trim(); }
  return { ok: true, cmd };
}

/** The instructor changes in a submitted log must be exactly the commands the server delivered to that session, in order
 *  (the session record keeps them: see the cmd route). Content and order are checked; timing is not, because simulated
 *  time runs at the learner's chosen speed. A log that drops, reorders, edits or invents a change fails. */
const injectKey = (c) => JSON.stringify([c.what, c.mlPerMin ?? null, c.side ?? null, c.text ?? null]);
export function checkInjects(sent, log) {
  const got = log.filter(e => e.type === 'instructor.inject').map(injectKey), want = sent.map(injectKey);
  if (got.length !== want.length) return { ok: false, error: `${got.length} instructor change(s) in the log, ${want.length} delivered by the server` };
  const i = got.findIndex((k, n) => k !== want[n]);
  return i < 0 ? { ok: true } : { ok: false, error: `instructor change ${i + 1} does not match what the server delivered` };
}

/** authorised(req): the instructor bearer token check; requireToken: true when the server has an API_TOKEN;
 *  isSubmitting(id): a submit for that session is in progress (server.js). */
export function createLive({ store, send, fail, readJson, info, authorised = () => false, requireToken = false, isSubmitting = () => false }) {
  const byId = new Map(), byCode = new Map();
  const sse = (res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Content-Type-Options': 'nosniff', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
  };
  // a stream whose reader stopped reading is dropped once its unsent backlog passes maxBufferedBytes, so a client that
  // never reads cannot grow server memory ('close' then removes it from its channel)
  const write = (res, text) => { try { if (res.writableLength > LIVE_LIMITS.maxBufferedBytes) { res.destroy(); return; } res.write(text); } catch { /* closed */ } };
  const emit = (res, event, data) => write(res, `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  // Instructor changes carry the server's sequence number as the SSE event id, so a stream that drops mid-case can ask
  // for what it missed (Last-Event-ID) instead of the learner losing a change the server has already recorded as delivered.
  const emitCmd = (res, c) => write(res, `id: ${c.seq}\nevent: cmd\ndata: ${JSON.stringify(c)}\n\n`);
  const touch = (ch) => { ch.seen = Date.now(); };
  const streamsBy = new Map();                                       // client address -> open streams (learners and instructors)
  /** Opens a stream for an address, or answers 429 when that address already holds maxStreamsPerAddress. */
  const openStream = (req, res, ip) => {
    const n = streamsBy.get(ip) || 0;
    if (n >= LIVE_LIMITS.maxStreamsPerAddress) { fail(res, 429, 'too many live streams from this address'); return false; }
    streamsBy.set(ip, n + 1); sse(res);
    let released = false;                                            // once, on whichever closes first (request or response)
    const release = () => { if (released) return; released = true; const k = (streamsBy.get(ip) || 1) - 1; if (k > 0) streamsBy.set(ip, k); else streamsBy.delete(ip); };
    req.on('close', release); res.on('close', release);
    return true;
  };
  const watchersMsg = (ch) => ({ watchers: ch.watchers.size });

  const hb = setInterval(() => {
    const now = Date.now();
    for (const ch of byId.values()) {
      for (const r of [...ch.learners, ...ch.watchers]) write(r, ': hb\n\n');
      if (now - ch.seen > LIVE_LIMITS.idleMs && !ch.learners.size && !ch.watchers.size) { byId.delete(ch.id); byCode.delete(ch.code); }
    }
  }, LIVE_LIMITS.heartbeatMs); hb.unref();

  // wrong join codes per client address in the current minute: a 6-character code is only as strong as the guesses allowed
  const misses = new Map();
  const missWindow = setInterval(() => misses.clear(), 60_000); missWindow.unref();
  /** Ends a case's live channel (called after its submit): the streams close and the join code stops working. */
  function closeSession(id) {
    const ch = byId.get(id); if (!ch) return;
    byId.delete(id); byCode.delete(ch.code);
    for (const r of [...ch.learners, ...ch.watchers]) { try { r.end(); } catch { /* closed */ } }
  }

  /** Handles /api/live/... ; returns true when it answered. ip: the client address (rate limiting of wrong join codes). */
  async function handle(req, res, parts, ip = '?') {
    const m = req.method;
    // instructor side: /api/live/join/:code[/cmd]
    if (parts[2] === 'join') {
      const code = String(parts[3] || '').toUpperCase(), ch = validCode(code) ? byCode.get(code) : null;
      // A joined instructor holds a watcher token (sent in 'hello'); with it, or with the instructor bearer token, the
      // wrong-code limit does not apply, so classmates sharing the instructor's address cannot lock the instructor out.
      // Everyone else meets the limit BEFORE the code is looked up, so the limit never tells a right guess from a wrong one.
      const wtok = String(req.headers['x-live-watcher'] || new URL(req.url, 'http://localhost').searchParams.get('w') || '');
      const trusted = (ch && wtok && ch.watcherTokens.has(wtok)) || (requireToken && authorised(req));
      if (!trusted) {
        if ((misses.get(ip) || 0) >= LIVE_LIMITS.joinMissesPerMin) { fail(res, 429, 'too many wrong codes, wait a minute'); return true; }
        if (!ch) { misses.set(ip, (misses.get(ip) || 0) + 1); fail(res, 404, 'no live case with this code'); return true; }
      } else if (!ch) { fail(res, 404, 'no live case with this code'); return true; }
      if (parts.length === 4 && m === 'GET') {
        if (ch.watchers.size >= LIVE_LIMITS.maxWatchers) { fail(res, 429, 'too many instructors on this case'); return true; }
        if (!openStream(req, res, ip)) return true;
        ch.watchers.add(res); touch(ch);
        const watcher = crypto.randomBytes(16).toString('hex');
        ch.watcherTokens.add(watcher); if (ch.watcherTokens.size > 4 * LIVE_LIMITS.maxWatchers) ch.watcherTokens.delete(ch.watcherTokens.values().next().value);
        const rec = store.get(ch.id);
        emit(res, 'hello', { scenario: rec?.scenario ?? null, learner: rec?.learner ?? '', spec: rec?.spec ?? null, learnerOnline: ch.learners.size > 0, watcher, needsToken: requireToken });
        if (ch.state) emit(res, 'state', ch.state);
        for (const l of ch.learners) emit(l, 'watchers', watchersMsg(ch));
        req.on('close', () => { ch.watchers.delete(res); for (const l of ch.learners) emit(l, 'watchers', watchersMsg(ch)); });
        return true;
      }
      if (parts.length === 5 && parts[4] === 'cmd' && m === 'POST') {
        // The learner sees the join code (to give it to the instructor), so the code cannot tell the two apart. When the
        // server has an instructor token (API_TOKEN), only its holder may change the case; without one, anyone with the
        // code may, the learner included (documented in docs/API.md).
        if (requireToken && !authorised(req)) { req.resume(); fail(res, 403, 'instructor token required to change the case'); return true; }
        const v = validateCommand(await readJson(req, 4096)); if (!v.ok) { fail(res, 400, v.error); return true; }   // a change is a few bytes
        const now = Date.now();                                          // the interval comes before the record is read from disk (audit run 3)
        if (now - ch.lastCmd < LIVE_LIMITS.minCmdMs) { fail(res, 429, 'changes too frequent'); return true; }
        ch.lastCmd = now;
        const rec = store.get(ch.id);
        if (!rec || rec.status !== 'open' || isSubmitting(ch.id)) { fail(res, 409, 'the case has been submitted'); return true; }
        if ((rec.instructor || []).length >= LIVE_LIMITS.maxCmds) { fail(res, 429, 'too many changes on this case'); return true; }
        const c = { seq: ++ch.seq, ...v.cmd }; touch(ch);
        // Every change delivered to the learner is kept on the session, whatever the learner's own state says, so the
        // submit can require it in the log (checkInjects). Synchronous read and write: it cannot interleave with a submit,
        // and a submit in progress refuses changes (above).
        const delivered = ch.learners.size > 0;
        if (delivered) { store.put({ ...rec, instructor: [...(rec.instructor || []), v.cmd] }); ch.cmds.push(c); if (ch.cmds.length > LIVE_LIMITS.resendCmds) ch.cmds.shift(); }
        for (const l of ch.learners) emitCmd(l, c);
        for (const w of ch.watchers) emit(w, 'sent', c);
        info('info', 'live command', { id: ch.id, what: c.what });
        send(res, 200, { ok: true, seq: c.seq, delivered }); return true;
      }
      fail(res, 405, 'method not allowed'); return true;
    }
    // learner side: /api/live/:sessionId/(open|stream|state)
    // A channel exists only while its case is open (closeSession on submit), so stream and state are answered from memory; only
    // open reads the record, and open (with cmd) is under the server's general per-address limit (server.js; audit run 3).
    const id = parts[2];
    let ch = byId.get(id);
    if (parts[3] === 'open' && m === 'POST') {
      const rec = store.get(id);
      if (!rec) { fail(res, 404, 'session not found'); return true; }
      if (rec.status !== 'open') { fail(res, 409, 'session already submitted'); return true; }
      if (!ch) {
        if (byId.size >= LIVE_LIMITS.maxChannels) { fail(res, 503, 'too many live cases'); return true; }
        let mine = []; for (const c of byId.values()) if (c.ip === ip) mine.push(c);
        if (mine.length >= LIVE_LIMITS.maxChannelsPerAddress) {
          // a class leaves cases unfinished, and their channels hold the address's places for two hours: the oldest one
          // nobody is connected to makes room, so a learner is never refused a live code because of their own old cases (audit run 5)
          const idle = mine.filter(c => !c.learners.size && !c.watchers.size).sort((a2, b2) => a2.seen - b2.seen)[0];
          if (!idle) { fail(res, 429, 'too many live cases from this address'); return true; }
          byId.delete(idle.id); byCode.delete(idle.code);
        }
        let code; do code = newCode(); while (byCode.has(code));
        ch = { id, code, ip, seq: 0, state: null, lastState: 0, lastCmd: 0, cmds: [], learners: new Set(), watchers: new Set(), watcherTokens: new Set(), seen: Date.now() };
        byId.set(id, ch); byCode.set(code, ch);
      }
      touch(ch); send(res, 200, { code: ch.code, watchers: ch.watchers.size }); return true;
    }
    if (!ch) { fail(res, 404, 'live channel not open'); return true; }
    if (parts[3] === 'stream' && m === 'GET') {
      if (ch.learners.size >= LIVE_LIMITS.maxLearners) { fail(res, 429, 'too many open tabs on this case'); return true; }
      if (!openStream(req, res, ip)) return true;
      ch.learners.add(res); touch(ch); emit(res, 'watchers', watchersMsg(ch));
      // A reconnecting stream names the last change it saw: send the ones it missed, in order. A fresh page load sends no
      // Last-Event-ID and gets nothing, since its restored log already holds the changes it applied before the reload.
      const lastId = Number(req.headers['last-event-id'] ?? new URL(req.url, 'http://localhost').searchParams.get('last') ?? 0);
      if (Number.isFinite(lastId) && lastId > 0) for (const c of ch.cmds) if (c.seq > lastId) emitCmd(res, c);
      for (const w of ch.watchers) emit(w, 'learner', { online: true });
      req.on('close', () => { ch.learners.delete(res); for (const w of ch.watchers) emit(w, 'learner', { online: ch.learners.size > 0 }); });
      return true;
    }
    if (parts[3] === 'state' && m === 'POST') {
      const now = Date.now();
      // one state body per case at a time, and the slot is taken before the body is read: concurrent requests cannot all pass
      // the interval check while the first is still arriving, and no body is buffered beyond the state limit (audit run 3)
      if (ch.stateBusy || now - ch.lastState < LIVE_LIMITS.minStateMs) { req.resume(); send(res, 429, { error: 'state too frequent' }); return true; }
      ch.stateBusy = true; ch.lastState = now;
      let b; try { b = await readJson(req, LIVE_LIMITS.stateBytes); } finally { ch.stateBusy = false; }
      if (JSON.stringify(b).length > LIVE_LIMITS.stateBytes) { fail(res, 413, 'state too large'); return true; }
      ch.state = b; touch(ch);
      for (const w of ch.watchers) emit(w, 'state', b);
      send(res, 204, ''); return true;
    }
    fail(res, 405, 'method not allowed'); return true;
  }
  return { handle, closeSession, close: () => { clearInterval(hb); clearInterval(missWindow); for (const ch of byId.values()) for (const r of [...ch.learners, ...ch.watchers]) { try { r.end(); } catch { /* closed */ } } } };
}
