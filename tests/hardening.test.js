// Server hardening (security audit leads, November 2026): a failed static read, CSV formulas, live-channel limits and
// the rate-limit key behind a proxy.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { createServer } from '../src/server/server.js';
import { csvCell } from '../src/server/research.js';
import { LIVE_LIMITS } from '../src/server/live.js';
import { Patient } from '../src/engine/patient.js';

const post = (url, body, headers = {}) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
async function withServer(opts, fn) {
  const s = createServer({ port: 0, host: '127.0.0.1', dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-hard-')), quiet: true, ...opts });
  const base = `http://127.0.0.1:${(await s.listen()).port}`;
  try { return await fn(base); } finally { await s.close(); }
}

test('a static file read that fails after the stat ends that response only; the server keeps serving', async () => {
  await withServer({}, async (base) => {
    const orig = fs.createReadStream;
    fs.createReadStream = () => new Readable({ read() { this.destroy(Object.assign(new Error('too many open files'), { code: 'EMFILE' })); } });
    try { await fetch(base + '/index.html').then(r => r.text()).catch(() => null); } finally { fs.createReadStream = orig; }
    const h = await fetch(base + '/api/health');
    assert.equal(h.status, 200, 'still up');
    assert.equal((await fetch(base + '/index.html')).status, 200);
  });
});

test('research CSV: text that a spreadsheet would run as a formula opens as plain text', () => {
  for (const s of ['=1+1', '+cmd', '-2+3', '@SUM(A1)', '\tx', '\rx']) assert.ok(csvCell(s).replace(/^"/, '').startsWith("'"), JSON.stringify(s));
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell('a\rb'), '"a\rb"', 'a carriage return is quoted');
  assert.equal(csvCell(-3), '-3', 'numbers are left alone');
  assert.equal(csvCell('beginner'), 'beginner');
});

test('live channel: learner tabs are capped, wrong join codes are limited, and the channel closes on submit', async () => {
  await withServer({}, async (base) => {
    const sess = await (await post(base + '/api/sessions', { scenario: null })).json();
    const { code } = await (await post(`${base}/api/live/${sess.id}/open`, {})).json();
    const ctl = new AbortController(), streams = [];
    for (let i = 0; i < LIVE_LIMITS.maxLearners; i++) streams.push(await fetch(`${base}/api/live/${sess.id}/stream`, { signal: ctl.signal }));
    assert.ok(streams.every(r => r.status === 200));
    assert.equal((await fetch(`${base}/api/live/${sess.id}/stream`)).status, 429, 'one tab too many');
    // wrong codes from one address: after the limit even the right code waits for the next minute
    for (let i = 0; i < LIVE_LIMITS.joinMissesPerMin; i++) assert.equal((await fetch(`${base}/api/live/join/ZZZZZZ`)).status, 404);
    assert.equal((await fetch(`${base}/api/live/join/${code}`)).status, 429);
    // submit closes the channel
    const p = new Patient(sess.spec, { seed: sess.seed }); p.run(10);
    assert.equal((await post(`${base}/api/sessions/${sess.id}/submit`, { log: p.log, until: +p.t.toFixed(3), hash: p.stateHash() })).status, 200);
    assert.equal((await fetch(`${base}/api/live/${sess.id}/stream`)).status, 404, 'channel gone');
    assert.equal((await post(`${base}/api/live/${sess.id}/open`, {})).status, 409);
    ctl.abort();
  });
});

test('rate-limit key behind a proxy: invented header values are ignored; with TRUST_PROXY_HOPS the proxy-added entry is used', async () => {
  const burst = async (base, hdr) => { let last; for (let i = 0; i <= 120; i++) last = (await fetch(base + '/api/scenarios', { headers: { 'x-forwarded-for': hdr(i) } })).status; return last; };
  await withServer({ trustProxy: true }, async (base) => {
    assert.equal(await burst(base, i => `not-an-ip-${i}`), 429, 'non-IP values fall back to the socket address');
  });
  await withServer({ trustProxy: true, trustProxyHops: 1 }, async (base) => {
    assert.equal(await burst(base, i => `198.51.100.${i % 250}, 203.0.113.5`), 429, 'a rotated first entry does not escape the limit');
  });
  await withServer({ trustProxy: true }, async (base) => {
    assert.equal(await burst(base, i => `198.51.100.${i % 250}`), 200, 'default: the first entry is the client (a replacing proxy), as before');
  });
});

test('health reports the proxy shape without any address, so TRUST_PROXY_HOPS can be chosen from one request', async () => {
  await withServer({ trustProxy: true, trustProxyHops: 1 }, async (base) => {
    const h = await fetch(base + '/api/health', { headers: { 'x-forwarded-for': '192.0.2.77, 198.51.100.9', 'cf-connecting-ip': '198.51.100.9' } }).then(r => r.json());
    assert.deepEqual(h.proxy, { trustProxy: true, hops: 1, xffEntries: 2, cfConnectingIp: true, cfMatchesLimitKey: true, limitKeyIsFirstEntry: false });
    assert.ok(!JSON.stringify(h).includes('198.51.100.9') && !JSON.stringify(h).includes('192.0.2.77'), 'no address is echoed');
  });
  await withServer({}, async (base) => {
    const h = await fetch(base + '/api/health').then(r => r.json());
    assert.deepEqual(h.proxy, { trustProxy: false, hops: 0, xffEntries: 0, cfConnectingIp: false, cfMatchesLimitKey: null, limitKeyIsFirstEntry: null });
  });
});

test('health reports whether sessions can be written and since when the data folder is in use', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-hard-'));
  const first = createServer({ port: 0, host: '127.0.0.1', dataDir, quiet: true }); const a = await first.listen();
  const h1 = await fetch(`http://127.0.0.1:${a.port}/api/health`).then(r => r.json()); await first.close();
  assert.equal(h1.storage.writable, true);
  assert.ok(!Number.isNaN(Date.parse(h1.storage.since)));
  const again = createServer({ port: 0, host: '127.0.0.1', dataDir, quiet: true }); const b = await again.listen();   // a restart on the same folder
  const h2 = await fetch(`http://127.0.0.1:${b.port}/api/health`).then(r => r.json()); await again.close();
  assert.equal(h2.storage.since, h1.storage.since, 'the first-use time survives a restart on the same folder');
});

test('HSTS only when the request came over HTTPS through a trusted proxy, never on plain HTTP', async () => {
  await withServer({ trustProxy: true }, async (base) => {
    const https = await fetch(base + '/', { headers: { 'x-forwarded-proto': 'https' } });
    assert.equal(https.headers.get('strict-transport-security'), 'max-age=31536000');
    const api = await fetch(base + '/api/health', { headers: { 'x-forwarded-proto': 'https' } });
    assert.equal(api.headers.get('strict-transport-security'), 'max-age=31536000');
    assert.equal((await fetch(base + '/')).headers.get('strict-transport-security'), null, 'plain HTTP');
  });
  await withServer({}, async (base) => {                             // no trusted proxy: a client cannot ask for it
    assert.equal((await fetch(base + '/', { headers: { 'x-forwarded-proto': 'https' } })).headers.get('strict-transport-security'), null);
  });
});

test('static files go out compressed when the browser accepts it, byte for byte the same once decoded', async () => {
  const { pickEncoding } = await import('../src/server/server.js');
  assert.equal(pickEncoding('gzip, deflate, br'), 'br'); assert.equal(pickEncoding('gzip'), 'gzip'); assert.equal(pickEncoding('br;q=0, gzip'), 'gzip');
  assert.equal(pickEncoding('br; q = 0.0'), null); assert.equal(pickEncoding(''), null); assert.equal(pickEncoding('identity'), null);
  const zlib = await import('node:zlib'), http = await import('node:http');
  const raw = (url, headers) => new Promise((res, rej) => http.get(url, { headers }, (r) => { const b = []; r.on('data', d => b.push(d)); r.on('end', () => res({ status: r.statusCode, h: r.headers, body: Buffer.concat(b) })); }).on('error', rej));
  await withServer({}, async (base) => {
    const disk = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', 'src', 'web', 'assets', 'instruments.glb'));
    const br = await raw(base + '/assets/instruments.glb', { 'accept-encoding': 'br' });
    assert.equal(br.h['content-encoding'], 'br'); assert.equal(br.h.vary, 'Accept-Encoding');
    assert.ok(br.body.length < disk.length / 2, `${br.body.length} compressed bytes for ${disk.length}`);
    assert.ok(zlib.brotliDecompressSync(br.body).equals(disk));
    const gz = await raw(base + '/assets/instruments.glb', { 'accept-encoding': 'gzip' });
    assert.equal(gz.h['content-encoding'], 'gzip'); assert.ok(zlib.gunzipSync(gz.body).equals(disk));
    assert.notEqual(br.h.etag, gz.h.etag);
    assert.equal((await raw(base + '/assets/instruments.glb', { 'accept-encoding': 'br', 'if-none-match': br.h.etag })).status, 304);
    const plain = await raw(base + '/assets/instruments.glb', {});
    assert.equal(plain.h['content-encoding'], undefined); assert.ok(plain.body.equals(disk));
    const jpg = await raw(base + '/assets/patient_albedo_female.jpg', { 'accept-encoding': 'br' });
    assert.equal(jpg.h['content-encoding'], undefined, 'a JPEG is already compressed');
  });
});

test('audit run 2 leads: per-address caps on new cases, verification slots, live cases and streams', async () => {
  // new cases: capped per address per hour (a class behind one address stays well under the real cap of 600)
  await withServer({ perAddress: { sessionsHour: 3 } }, async (base) => {
    const codes = []; for (let i = 0; i < 4; i++) codes.push((await post(base + '/api/sessions', {})).status);
    assert.deepEqual(codes, [201, 201, 201, 429]);
  });
  // verification: one address cannot hold every replay slot; the refusal is a 503 the browser retries
  await withServer({ perAddress: { replays: 1 } }, async (base) => {
    const a = await (await post(base + '/api/sessions', { scenario: 'witnessed_vf' })).json(), b = await (await post(base + '/api/sessions', { scenario: 'witnessed_vf' })).json();
    const body = (until) => ({ log: [{ type: 'monitor.attach', t: 1, items: { ecgLeads: true } }], until, hash: 'x' });
    const [ra, rb] = await Promise.all([post(`${base}/api/sessions/${a.id}/submit`, body(900)), post(`${base}/api/sessions/${b.id}/submit`, body(900))]);
    assert.deepEqual([ra.status, rb.status].sort(), [200, 503]);
    const again = rb.status === 503 ? b : a;                          // once the first is done, the second goes through
    assert.equal((await post(`${base}/api/sessions/${again.id}/submit`, body(900))).status, 200);
  });
  // live cases and streams per address
  const { LIVE_LIMITS } = await import('../src/server/live.js');
  assert.ok(LIVE_LIMITS.maxChannelsPerAddress >= 30 && LIVE_LIMITS.maxChannelsPerAddress < LIVE_LIMITS.maxChannels, 'one address cannot take every live case, a class still can work');
  assert.ok(LIVE_LIMITS.maxStreamsPerAddress >= 2 * LIVE_LIMITS.maxChannelsPerAddress);
});

test('audit run 2 leads: stale open sessions are deleted, submitted ones kept', async () => {
  const { SessionStore } = await import('../src/server/server.js');
  const st = new SessionStore(fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-hard-'))), old = new Date(Date.now() - 72 * 3600_000).toISOString();
  st.put({ id: 'a'.repeat(32), status: 'open', createdAt: old }); st.put({ id: 'b'.repeat(32), status: 'submitted', createdAt: old }); st.put({ id: 'c'.repeat(32), status: 'open', createdAt: new Date().toISOString() });
  assert.equal(st.pruneOpen(48 * 3600_000), 1);
  assert.deepEqual(st.list().map(r => r.id[0]).sort(), ['b', 'c']);
});

test('audit run 2 leads: a directly exposed server answers only its own names (DNS rebinding)', async () => {
  const http = await import('node:http');
  const status = (base, host) => new Promise((res, rej) => http.get(base + '/api/health', { headers: { host } }, (r) => { r.resume(); res(r.statusCode); }).on('error', rej));
  await withServer({}, async (base) => {
    assert.equal(await status(base, '127.0.0.1:8080'), 200);
    assert.equal(await status(base, 'localhost:8080'), 200);
    assert.equal(await status(base, '[::1]:8080'), 200);
    assert.equal(await status(base, 'attacker.example:8080'), 421, 'a name pointed at this address by another site');
  });
  await withServer({ allowedHosts: ['sim.hospital.lan'] }, async (base) => {
    assert.equal(await status(base, 'sim.hospital.lan:8080'), 200);
    assert.equal(await status(base, 'attacker.example'), 421);
  });
  await withServer({ trustProxy: true }, async (base) => { assert.equal(await status(base, 'tidal.example.org'), 200, 'behind a proxy the proxy chose the site'); });
});

test('audit run 2 leads: oxygen device parameters are bounded, so an edited log cannot remove the desaturation', async () => {
  const { Patient } = await import('../src/engine/patient.js');
  const p = new Patient({}, { seed: 1 });
  assert.equal(p.dispatch({ type: 'apox.set', on: true, fio2: 1, eff: 1000 }).ok, false);
  assert.equal(p.dispatch({ type: 'o2.mask', fio2: 5, seal: 0.9 }).ok, false);
  assert.equal(p.dispatch({ type: 'o2.mask', fio2: 1, seal: 2 }).ok, false);
  assert.notEqual(p.dispatch({ type: 'apox.set', on: true, fio2: 1, eff: 0.5 }).ok, false, 'what the app sends still works');
  assert.notEqual(p.dispatch({ type: 'o2.mask', fio2: 1, seal: 0.97 }).ok, false);
});
