// Tidal Bedside Lab server: static client + scenario/session API + authoritative replay verification.
// Zero dependencies (node:http, node:crypto, node:fs, node:worker_threads). Node >= 20.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { SCENARIOS, scenarioList } from '../engine/scenarios.js';
import { EVENT_TYPES } from '../engine/patient.js';
import { BODY_LIMITS } from '../engine/anthropometrics.js';
import { createLive, checkInjects } from './live.js';
import { researchRows, validateSelf } from './research.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

export const LIMITS = Object.freeze({
  maxBodyBytes: 1_000_000, maxEvents: 20_000, maxSimSeconds: 4 * 3600, maxStrLen: 64,
  body: { age: BODY_LIMITS.age, heightCm: BODY_LIMITS.heightCm, weightKg: BODY_LIMITS.weightKg }, bmi: BODY_LIMITS.bmi,        // BMI envelope = the range covered by the engine's baseline sweep test
  ratePerMinute: 120, replayTimeoutMs: 120_000, replayConcurrency: 2, replayQueue: 100,
  // per client address, sized for a whole class behind one school address: no one address can take every replay slot, nor
  // create sessions without end; a session left open (never submitted) is deleted after staleOpenHours
  replaysPerAddress: 50, sessionsPerAddressHour: 600, staleOpenHours: 48,   // a whole class finishing at once queues (a few seconds each) instead of being refused (docs/DEPLOYMENT.md)
});
const EVENT_SET = new Set(EVENT_TYPES);
// the commit this process runs, when the host says (Render sets RENDER_GIT_COMMIT): the live check waits for it after a push
const DEPLOYED_COMMIT = String(process.env.RENDER_GIT_COMMIT || process.env.GIT_COMMIT || '').slice(0, 40) || null;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
// Static files sent compressed when the browser accepts it (Brotli, else gzip): the 3D models shrink by a quarter to 40 %,
// the code by two thirds. Each file is compressed once per version and kept in memory (all of src/web is about 13 MB).
const COMPRESSIBLE = new Set(['.glb', '.js', '.mjs', '.css', '.html', '.json', '.svg', '.md', '.txt', '.webmanifest']);
const brotli = promisify(zlib.brotliCompress), gzip = promisify(zlib.gzip);
/** The encoding to send: 'br', 'gzip' or null, from Accept-Encoding (an encoding with q=0 is refused). */
export function pickEncoding(header) {
  const ok = new Set(String(header || '').toLowerCase().split(',').map(x => x.trim().split(';')).filter(([n, ...p]) => n && !p.some(q => /^\s*q\s*=\s*0(\.0*)?\s*$/.test(q))).map(([n]) => n.trim()));
  return ok.has('br') ? 'br' : ok.has('gzip') ? 'gzip' : null;
}
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};

const log = (level, msg, extra = {}) => process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...extra }) + '\n');
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const inRange = (x, [lo, hi]) => isNum(x) && x >= lo && x <= hi;

// ----------------------------------------------------------------------------- validation
export function validateBodySpec(spec, { allowFull = false } = {}) {
  if (spec == null) return { ok: true, spec: {} };
  if (typeof spec !== 'object' || Array.isArray(spec)) return { ok: false, error: 'spec must be an object' };
  const out = {};
  if ('sex' in spec) { if (spec.sex !== 'M' && spec.sex !== 'F') return { ok: false, error: 'sex must be "M" or "F"' }; out.sex = spec.sex; }
  for (const k of ['age', 'heightCm', 'weightKg']) if (k in spec) { if (!inRange(spec[k], LIMITS.body[k])) return { ok: false, error: `${k} must be a number in [${LIMITS.body[k].join(', ')}]` }; out[k] = spec[k]; }
  if (allowFull) for (const k of Object.keys(spec)) if (!(k in out) && ['lvFunction', 'rhythm', 'causes', 'vo2Scale', 'pseudocholinesterase', 'propofolModel', 'remiModel', 'map0', 'hr0'].includes(k)) out[k] = spec[k];
  return { ok: true, spec: out };
}

export function validateLog(logIn, until) {
  if (!Array.isArray(logIn)) return { ok: false, error: 'log must be an array' };
  if (logIn.length > LIMITS.maxEvents) return { ok: false, error: `log longer than ${LIMITS.maxEvents} events` };
  if (!isNum(until) || until < 0 || until > LIMITS.maxSimSeconds) return { ok: false, error: `until must be a number in [0, ${LIMITS.maxSimSeconds}]` };
  let last = 0; const clean = [];
  for (const [i, e] of logIn.entries()) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) return { ok: false, error: `event ${i}: not an object` };
    if (!EVENT_SET.has(e.type)) return { ok: false, error: `event ${i}: unknown type` };
    if (!isNum(e.t) || e.t < last || e.t > until) return { ok: false, error: `event ${i}: t must be non-decreasing and <= until` };
    last = e.t;
    if (JSON.stringify(e).length > 2000) return { ok: false, error: `event ${i}: too large` };
    clean.push(JSON.parse(JSON.stringify(e)));                       // strips prototypes / non-JSON values
  }
  return { ok: true, log: clean };
}

// ----------------------------------------------------------------------------- session store (JSON files, atomic writes)
export class SessionStore {
  constructor(dir) {
    this.dir = path.join(dir, 'sessions'); fs.mkdirSync(this.dir, { recursive: true });
    // when this data folder was first used: older than the process means the sessions survived a restart (a persistent disk)
    const mark = path.join(dir, '.created');
    try { this.since = fs.readFileSync(mark, 'utf8').trim(); } catch { this.since = new Date().toISOString(); try { fs.writeFileSync(mark, this.since); } catch { /* read-only: reported by health */ } }
    this._probe = { at: 0, ok: null };
  }
  /** Deletes sessions still open (never submitted) whose creation is older than maxAgeMs; returns how many. */
  pruneOpen(maxAgeMs, now = Date.now()) {
    let n = 0;
    for (const f of fs.readdirSync(this.dir)) {
      if (!f.endsWith('.json')) continue;
      const p = path.join(this.dir, f);
      try { const r = JSON.parse(fs.readFileSync(p, 'utf8')); if (r.status === 'open' && now - Date.parse(r.createdAt) > maxAgeMs) { fs.unlinkSync(p); n++; } } catch { /* unreadable: left alone */ }
    }
    return n;
  }
  /** Can a session be written now (checked at most once a minute)? */
  writable() {
    if (Date.now() - this._probe.at < 60_000) return this._probe.ok;
    const f = path.join(this.dir, '.probe-' + process.pid);
    let ok = true; try { fs.writeFileSync(f, 'ok'); fs.unlinkSync(f); } catch { ok = false; }
    this._probe = { at: Date.now(), ok }; return ok;
  }
  static validId(id) { return typeof id === 'string' && /^[a-f0-9]{32}$/.test(id); }
  file(id) { return path.join(this.dir, id + '.json'); }
  get(id) { if (!SessionStore.validId(id)) return null; try { return JSON.parse(fs.readFileSync(this.file(id), 'utf8')); } catch { return null; } }
  put(rec) {
    const f = this.file(rec.id), tmp = f + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(rec)); fs.renameSync(tmp, f);
  }
  list() {
    return fs.readdirSync(this.dir).filter(f => f.endsWith('.json')).map(f => { try { return JSON.parse(fs.readFileSync(path.join(this.dir, f), 'utf8')); } catch { return null; } }).filter(Boolean);
  }
}

// ----------------------------------------------------------------------------- replay job queue
class ReplayPool {
  constructor({ concurrency, maxQueue, timeoutMs }) { this.c = concurrency; this.max = maxQueue; this.timeout = timeoutMs; this.running = 0; this.queue = []; }
  run(data) {
    return new Promise((resolve, reject) => {
      if (this.queue.length >= this.max) return reject(Object.assign(new Error('replay queue full'), { status: 503 }));
      this.queue.push({ data, resolve, reject }); this._next();
    });
  }
  _next() {
    while (this.running < this.c && this.queue.length) {
      const job = this.queue.shift(); this.running++;
      const w = new Worker(new URL('./replay-worker.js', import.meta.url), { workerData: job.data });
      let done = false;
      const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); this.running--; w.terminate().catch(() => {}); fn(v); this._next(); };
      const timer = setTimeout(() => finish(job.reject, Object.assign(new Error('replay timeout'), { status: 504 })), this.timeout);
      w.once('message', m => (m.ok ? finish(job.resolve, m) : finish(job.reject, Object.assign(new Error(m.error), { status: 422 }))));
      w.once('error', e => finish(job.reject, Object.assign(e, { status: 500 })));
    }
  }
}

// ----------------------------------------------------------------------------- server factory
export function createServer({ port = 8080, host = '0.0.0.0', dataDir = path.join(ROOT, 'data'), webDir = path.join(ROOT, 'src', 'web'), engineDir = path.join(ROOT, 'src', 'engine'), apiToken = process.env.API_TOKEN || '', quiet = false, trustProxy = process.env.TRUST_PROXY === '1', trustProxyHops = Number(process.env.TRUST_PROXY_HOPS) || 0, perAddress = {}, allowedHosts = String(process.env.ALLOWED_HOSTS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean) } = {}) {
  const store = new SessionStore(dataDir);
  const pool = new ReplayPool({ concurrency: LIMITS.replayConcurrency, maxQueue: LIMITS.replayQueue, timeoutMs: LIMITS.replayTimeoutMs });
  const inflight = new Set();                                      // session ids (and id:self) with a submit or self-assessment in progress
  const started = Date.now(), hits = new Map(), created = new Map(), replaysBy = new Map();
  const PER = { replays: LIMITS.replaysPerAddress, sessionsHour: LIMITS.sessionsPerAddressHour, ...perAddress };   // tests lower them
  /** Counts one event for an address in the current hour; returns the count. */
  const perHour = (m, ip) => { const now = Date.now(), w = m.get(ip); if (!w || now - w.start > 3600_000) { m.set(ip, { start: now, n: 1 }); return 1; } return ++w.n; };
  setInterval(() => { const now = Date.now(); for (const [k, v] of created) if (now - v.start > 3600_000) created.delete(k); }, 600_000).unref();
  // sessions created and never submitted carry no result: after staleOpenHours they are deleted, so abandoned or junk
  // sessions cannot pile up in DATA_DIR and slow the instructor list down
  const pruneStale = () => { try { const n = store.pruneOpen(LIMITS.staleOpenHours * 3600_000); if (n) info('info', 'stale open sessions deleted', { n }); } catch (e) { info('error', 'prune failed', { err: String(e.message || e) }); } };
  pruneStale(); setInterval(pruneStale, 3600_000).unref();
  const debug = process.env.LOG_LEVEL === 'debug';
  const info = (level, ...a) => { if (!quiet && (level !== 'debug' || debug)) log(level, ...a); };

  const rateLimited = (ip) => {
    const now = Date.now(), w = hits.get(ip);
    if (!w || now - w.start > 60_000) { hits.set(ip, { start: now, n: 1 }); return false; }
    w.n++; return w.n > LIMITS.ratePerMinute;
  };
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (now - v.start > 60_000) hits.delete(k); }, 60_000).unref();

  const send = (res, status, body, headers = {}) => {
    const isStr = typeof body === 'string' || Buffer.isBuffer(body);
    const payload = isStr ? body : JSON.stringify(body);
    res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': isStr ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
    res.end(payload);
  };
  const fail = (res, status, error) => send(res, status, { error }, status === 413 ? { Connection: 'close' } : status === 503 || status === 429 ? { 'Retry-After': '2' } : {});   // busy: the client tries again (web/retry.js)
  const tooBig = () => Object.assign(new Error('payload too large'), { status: 413 });
  const readJson = (req) => new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > LIMITS.maxBodyBytes) { req.resume(); return reject(tooBig()); }     // refuse before buffering anything
    let n = 0, over = false; const chunks = [];
    req.on('data', c => {
      n += c.length;
      if (over) { if (n > 4 * LIMITS.maxBodyBytes) req.destroy(); return; }                                          // keep draining (so the client can read the 413) up to a hard cap
      if (n > LIMITS.maxBodyBytes) { over = true; chunks.length = 0; reject(tooBig()); } else chunks.push(c);
    });
    req.on('end', () => { if (over) return; try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(Object.assign(new Error('invalid JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
  const authorised = (req) => {
    if (!apiToken) return false;                                      // instructor endpoints are disabled unless API_TOKEN is configured
    const h = req.headers.authorization || '', given = h.startsWith('Bearer ') ? h.slice(7) : '';
    const a = Buffer.from(given), b = Buffer.from(apiToken);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };

  const live = createLive({ store, send, fail, readJson, info, authorised, requireToken: Boolean(apiToken), isSubmitting: (id) => inflight.has(id) });
  const salt = apiToken || crypto.randomBytes(16).toString('hex');   // learner pseudonyms in the research export (stable while API_TOKEN is)
  const publicView = (r) => ({ id: r.id, scenario: r.scenario, learner: r.learner, spec: r.spec, seed: r.seed, createdAt: r.createdAt, status: r.status, result: r.result ?? null });

  /** How the proxy in front presents the client, without any address: the number of X-Forwarded-For entries and whether a
   *  Cloudflare client header arrives and agrees with the address the rate limits use. Lets an operator choose TRUST_PROXY_HOPS
   *  (docs/DEPLOYMENT.md) by sending one request with a made-up X-Forwarded-For. */
  function proxyShape(req, ip) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean), cf = req.headers['cf-connecting-ip'];
    return { trustProxy, hops: trustProxyHops, xffEntries: xff.length, cfConnectingIp: Boolean(cf), cfMatchesLimitKey: cf ? cf === ip : null, limitKeyIsFirstEntry: xff.length ? xff[0] === ip : null };
  }

  async function api(req, res, url, ip) {
    const parts = url.pathname.split('/').filter(Boolean);              // ['api', ...]
    const m = req.method;
    if (parts[1] === 'health' && parts.length === 2 && m === 'GET') return send(res, 200, { status: 'ok', version: VERSION, uptimeS: Math.round((Date.now() - started) / 1000), scenarios: Object.keys(SCENARIOS).length, node: process.version, commit: DEPLOYED_COMMIT, storage: { writable: store.writable(), since: store.since }, proxy: proxyShape(req, ip) });
    if (parts[1] === 'scenarios' && parts.length === 2 && m === 'GET') return send(res, 200, scenarioList());
    if (parts[1] === 'live' && parts.length >= 4) return live.handle(req, res, parts, ip);   // live instructor channel (see live.js)
    if (parts[1] === 'research' && parts[2] === 'export' && parts.length === 3 && m === 'GET') {   // de-identified rows for validity studies (research.js)
      if (!authorised(req)) return fail(res, apiToken ? 401 : 403, apiToken ? 'bearer token required' : 'research export is disabled (set API_TOKEN)');
      const { rows, csv } = researchRows(store.list(), salt);
      return url.searchParams.get('format') === 'json' ? send(res, 200, rows) : send(res, 200, csv, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="tidal-research.csv"' });
    }
    if (parts[1] === 'sessions') {
      if (parts.length === 2 && m === 'POST') {
        const b = await readJson(req);
        const scenarioId = b.scenario ?? null;
        if (scenarioId !== null && !SCENARIOS[scenarioId]) return fail(res, 404, 'unknown scenario');
        const v = validateBodySpec(b.spec); if (!v.ok) return fail(res, 400, v.error);
        const learner = b.learner == null ? '' : String(b.learner).slice(0, LIMITS.maxStrLen);
        const base = scenarioId ? SCENARIOS[scenarioId].spec : { sex: 'M', age: 45, heightCm: 175, weightKg: 80 };
        const spec = { ...base, ...v.spec };
        const bmi = spec.weightKg / (spec.heightCm / 100) ** 2;
        if (!(bmi >= LIMITS.bmi[0] && bmi <= LIMITS.bmi[1])) return fail(res, 400, `BMI must be within [${LIMITS.bmi.join(', ')}] (validated envelope), got ${bmi.toFixed(1)}`);
        if (perHour(created, ip) > PER.sessionsHour) return fail(res, 429, 'too many new cases from this address in the last hour');
        const seed = crypto.randomInt(1, 2 ** 31 - 1);                  // the server issues the seed: the client cannot choose a favourable one
        const rec = { id: crypto.randomBytes(16).toString('hex'), scenario: scenarioId, learner, spec, seed, createdAt: new Date().toISOString(), status: 'open' };
        store.put(rec); info('info', 'session created', { id: rec.id, scenario: scenarioId });
        return send(res, 201, publicView(rec));
      }
      if (parts.length === 2 && m === 'GET') {
        if (!authorised(req)) return fail(res, apiToken ? 401 : 403, apiToken ? 'bearer token required' : 'instructor listing is disabled (set API_TOKEN)');
        return send(res, 200, store.list().map(publicView).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
      }
      const id = parts[2];
      if (!SessionStore.validId(id)) return fail(res, 400, 'invalid session id');
      const rec = store.get(id); if (!rec) return fail(res, 404, 'session not found');
      if (parts.length === 3 && m === 'GET') return send(res, 200, url.searchParams.get('log') === '1' && authorised(req) ? { ...publicView(rec), log: rec.log ?? [] } : publicView(rec));
      // One submit and one self-assessment per session. The request body and the replay are awaited, so the session is
      // held (inflight) from the first check to the write, and the write is built from a fresh read: a second request sent
      // meanwhile gets 409 and cannot replace a stored result or drop a stored self-assessment.
      if (parts.length === 4 && parts[3] === 'submit' && m === 'POST') {
        if (rec.status === 'submitted' || inflight.has(id)) return fail(res, 409, 'session already submitted');
        inflight.add(id);
        try {
          const b = await readJson(req);
          const lv = validateLog(b.log, b.until); if (!lv.ok) return fail(res, 400, lv.error);
          const sc = rec.scenario ? SCENARIOS[rec.scenario] : null;
          if (sc && b.until > sc.durationS * 2) return fail(res, 400, 'until exceeds twice the scenario duration');
          let out;
          if ((replaysBy.get(ip) || 0) >= PER.replays) return fail(res, 503, 'too many cases from this address are being verified: try again');   // the browser retries (retry.js)
          replaysBy.set(ip, (replaysBy.get(ip) || 0) + 1);
          try { out = await pool.run({ spec: rec.spec, seed: rec.seed, scenario: rec.scenario, log: lv.log, until: b.until }); }
          catch (e) { return fail(res, e.status || 500, e.message); }
          finally { const n = (replaysBy.get(ip) || 1) - 1; if (n > 0) replaysBy.set(ip, n); else replaysBy.delete(ip); }
          const cur = store.get(id); if (!cur || cur.status === 'submitted') return fail(res, 409, 'session already submitted');
          const clientHash = typeof b.hash === 'string' ? b.hash.slice(0, 16) : null;
          // instructor changes must be exactly the ones the server relayed to this session (live.js), in order
          const instr = checkInjects(cur.instructor || [], lv.log);
          const result = { verified: clientHash === out.hash && instr.ok, serverHash: out.hash, clientHash, simTimeS: out.t, playedOutS: out.playedOutS, events: lv.log.length, score: out.score, keyTimes: out.keyTimes,
            ...(instr.ok ? {} : { instructorMismatch: instr.error }), arrests: out.arrests, roscCount: out.roscCount, final: { rhythm: out.snapshot.rhythm, map: out.snapshot.map, spo2: out.snapshot.spo2, hr: out.snapshot.hr } };
          const done = { ...cur, status: 'submitted', submittedAt: new Date().toISOString(), result, log: lv.log };
          store.put(done); live.closeSession(id); info('info', 'session submitted', { id, verified: result.verified, pct: out.score?.pct });
          return send(res, 200, publicView(done));
        } finally { inflight.delete(id); }
      }
      if (parts.length === 4 && parts[3] === 'self' && m === 'POST') {   // the learner's self-assessment, once, after the case
        if (rec.status !== 'submitted') return fail(res, 409, 'submit the session first');
        const key = id + ':self';
        if (rec.self || inflight.has(key)) return fail(res, 409, 'self-assessment already recorded');
        inflight.add(key);
        try {
          const v = validateSelf(await readJson(req)); if (!v.ok) return fail(res, 400, v.error);
          const cur = store.get(id); if (!cur || cur.status !== 'submitted' || cur.self) return fail(res, 409, 'self-assessment already recorded');
          store.put({ ...cur, self: v.self }); return send(res, 200, { ok: true });
        } finally { inflight.delete(key); }
      }
      return fail(res, 405, 'method not allowed');
    }
    return fail(res, 404, 'not found');
  }

  const packedCache = new Map();                                     // file -> { etag, br, gzip } (promises of the compressed bytes)
  function packed(file, etag, enc) {
    let e = packedCache.get(file); if (!e || e.etag !== etag) packedCache.set(file, e = { etag });
    return (e[enc] ??= fs.promises.readFile(file).then(b => (enc === 'br' ? brotli(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } }) : gzip(b, { level: 6 }))).catch((err) => { e[enc] = null; throw err; }));
  }
  function serveStatic(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'method not allowed');
    let rel; try { rel = decodeURIComponent(url.pathname); } catch { return fail(res, 400, 'bad path'); }
    if (rel.includes('\0')) return fail(res, 400, 'bad path');
    let base = webDir;
    if (rel.startsWith('/engine/')) { base = engineDir; rel = rel.slice('/engine'.length); }
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(base, '.' + path.posix.normalize(rel));
    if (file !== base && !file.startsWith(base + path.sep)) return fail(res, 404, 'not found');
    let st; try { st = fs.statSync(file); } catch { return fail(res, 404, 'not found'); }
    if (!st.isFile()) return fail(res, 404, 'not found');
    const ext = path.extname(file).toLowerCase();
    if (!MIME[ext]) return fail(res, 404, 'not found');
    const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    const enc = COMPRESSIBLE.has(ext) && st.size > 1024 ? pickEncoding(req.headers['accept-encoding']) : null;
    if (enc) {
      const tag = etag.slice(0, -1) + '-' + enc + '"', h = { ...SECURITY_HEADERS, 'Content-Type': MIME[ext], ETag: tag, 'Cache-Control': 'no-cache', 'Content-Encoding': enc, Vary: 'Accept-Encoding' };
      if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
      packed(file, etag, enc).then((buf) => { res.writeHead(200, { ...h, 'Content-Length': buf.length }); res.end(req.method === 'HEAD' ? undefined : buf); })
        .catch((e) => { info('error', 'static compress failed', { file: path.basename(file), err: e.code || String(e.message || e) }); if (!res.headersSent) fail(res, 500, 'read failed'); else res.destroy(); });
      return;
    }
    const headers = { ...SECURITY_HEADERS, 'Content-Type': MIME[ext], 'Content-Length': st.size, ETag: etag, 'Cache-Control': 'no-cache', ...(COMPRESSIBLE.has(ext) ? { Vary: 'Accept-Encoding' } : {}) };       // always revalidate (ETag): engine and client modules must never be a stale mix after a deployment
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    // a read that fails after the stat (file removed, descriptor limit, I/O error) ends this response only; without the
    // listener the stream's 'error' event would be thrown outside the handler and stop the whole server
    const stream = fs.createReadStream(file);
    stream.on('error', (e) => { info('error', 'static read failed', { file: path.basename(file), err: e.code || String(e.message || e) }); res.destroy(); });
    stream.pipe(res);
  }

  /** DNS rebinding guard: a page on another site cannot drive a server reached directly on a LAN or loopback address by
   *  pointing its own name at that address, because the browser still sends that name as Host. Directly exposed (no
   *  trusted proxy), only an IP address, localhost or the names in ALLOWED_HOSTS are answered; behind a proxy, ALLOWED_HOSTS
   *  applies when set (the proxy has already chosen the site). */
  function hostAllowed(hostHeader) {
    const name = String(hostHeader || '').toLowerCase().replace(/^\[(.*)\](:\d+)?$/, '$1').replace(/^([^:]*):\d+$/, '$1');   // [::1]:8080 -> ::1, host:8080 -> host
    if (allowedHosts.length) return allowedHosts.includes(name) || name === 'localhost' || name === '127.0.0.1' || name === '::1';
    if (trustProxy) return true;
    return net.isIP(name) !== 0 || name === 'localhost' || name.endsWith('.localhost');
  }

  /** The client address for rate limiting. Behind a proxy (trustProxy) it comes from X-Forwarded-For: by default the first
   *  entry (a proxy that replaces the header, as the nginx example does); with trustProxyHops = N, the N-th entry from the
   *  right, the one the outermost trusted proxy added (a proxy that appends to what the client sent). A value that is not
   *  an IP address is ignored, so a client cannot invent arbitrary keys. */
  function clientIp(req) {
    const sock = req.socket.remoteAddress || '?';
    if (!trustProxy) return sock;
    const xs = String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean);
    const pick = trustProxyHops > 0 ? xs[xs.length - trustProxyHops] : xs[0];
    return pick && net.isIP(pick) ? pick : sock;
  }

  const server = http.createServer(async (req, res) => {
    const t0 = Date.now(); const ip = clientIp(req);
    // HTTPS only (TLS here, or a trusted proxy that terminated it): browsers then never try plain HTTP for a year. Never on
    // plain HTTP, where it would be ignored anyway, so local and LAN use is unchanged.
    if (req.socket.encrypted || (trustProxy && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https')) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    if (!hostAllowed(req.headers.host)) return fail(res, 421, 'unexpected Host: set ALLOWED_HOSTS to the names this server is reached by (docs/DEPLOYMENT.md)');
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        if (!url.pathname.startsWith('/api/live/') && rateLimited(ip)) return fail(res, 429, 'too many requests');   // the live channel has its own limits (live.js)
        await api(req, res, url, ip);
      } else serveStatic(req, res, url);
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) info('error', 'request failed', { err: String(e.message || e) });
      if (!res.headersSent) fail(res, status, status >= 500 ? 'internal error' : e.message);
    } finally { info('debug', 'req', { m: req.method, u: req.url.slice(0, 120), ms: Date.now() - t0 }); }
  });
  server.requestTimeout = 30_000; server.headersTimeout = 10_000; server.keepAliveTimeout = 5_000;
  return {
    server, store,
    listen: () => new Promise((resolve) => server.listen(port, host, () => resolve(server.address()))),
    close: () => new Promise((resolve) => { live.close(); server.close(() => resolve()); server.closeAllConnections?.(); }),
  };
}

// ----------------------------------------------------------------------------- CLI entry
/** Started as root with RUN_AS_UID (the Docker image): a host disk mounted on DATA_DIR may be owned by root, so the data
 *  folder is given to that user, and the process then gives up root for good before serving anything. */
export function dropPrivileges(dataDir, uid = Number(process.env.RUN_AS_UID), gid = Number(process.env.RUN_AS_GID ?? process.env.RUN_AS_UID)) {
  if (typeof process.getuid !== 'function' || process.getuid() !== 0 || !Number.isInteger(uid) || uid <= 0) return false;
  fs.mkdirSync(dataDir, { recursive: true });
  const own = (p) => { fs.lchownSync(p, uid, gid); if (fs.lstatSync(p).isDirectory()) for (const e of fs.readdirSync(p)) own(path.join(p, e)); };
  own(dataDir);
  process.setgroups?.([gid]); process.setgid(gid); process.setuid(uid);
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080), host = process.env.HOST || '0.0.0.0';
  const dataDirEnv = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
  if (dropPrivileges(dataDirEnv)) log('info', 'data folder given to the service user; running unprivileged', { uid: process.getuid() });
  const webDir = process.env.WEB_DIR ? path.resolve(process.env.WEB_DIR) : undefined;
  const s = createServer({ port, host, dataDir: process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : undefined, ...(webDir ? { webDir } : {}) });
  s.listen().then(addr => log('info', 'listening', { addr, version: VERSION, instructorApi: Boolean(process.env.API_TOKEN) }));
  const stop = (sig) => { log('info', 'shutting down', { sig }); s.close().then(() => process.exit(0)); setTimeout(() => process.exit(1), 5000).unref(); };
  process.on('SIGTERM', () => stop('SIGTERM')); process.on('SIGINT', () => stop('SIGINT'));
}
