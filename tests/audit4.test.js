// Fixes for security audit run 4 (30 November 2026): the storage budget also holds on submit, retention of submitted
// sessions, non-object bodies, cross-site API reads, the Cloudflare check for IPv6, and inherited names in engine events.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../src/server/server.js';
import { Patient } from '../src/engine/patient.js';

const post = (url, body, headers = {}) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
async function withServer(opts, fn) {
  const dataDir = opts.dataDir || fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-a4-'));
  const s = createServer({ port: 0, host: '127.0.0.1', quiet: true, ...opts, dataDir });
  const base = `http://127.0.0.1:${(await s.listen()).port}`;
  try { return await fn(base, dataDir); } finally { await s.close(); }
}
const notes = (n, len = 290) => Array.from({ length: n }, () => ({ t: 0, type: 'note', text: 'x'.repeat(len) }));

test('storage budget: a submit that would pass it is refused (507) and the case stays open; a small one still fits', async () => {
  await withServer({ perAddress: { storeBytes: 6000 } }, async (base) => {
    const id = (await (await post(base + '/api/sessions', {})).json()).id;
    const big = await post(base + `/api/sessions/${id}/submit`, { log: notes(30), until: 1 });   // about 10 kB of log
    assert.equal(big.status, 507);
    assert.equal((await (await fetch(base + `/api/sessions/${id}`)).json()).status, 'open', 'nothing was written');
    const small = await post(base + `/api/sessions/${id}/submit`, { log: notes(2), until: 1 });
    assert.equal(small.status, 200, 'the same case submits once it fits');
  });
});

test('storage budget: new cases stop at 90 % of it, so a case already started can still be submitted', async () => {
  await withServer({ perAddress: { storeBytes: 4000 } }, async (base) => {
    const ids = []; let refused = 0;
    for (let i = 0; i < 40 && !refused; i++) { const r = await post(base + '/api/sessions', {}); if (r.status === 201) ids.push((await r.json()).id); else { assert.equal(r.status, 507); refused++; } }
    assert.ok(ids.length > 1 && refused === 1, 'creation stops once 90 % is used');
    assert.equal((await post(base + `/api/sessions/${ids[0]}/submit`, { log: [], until: 1 })).status, 200, 'the remaining 10 % takes a submit');
  });
});

test('retention: with retentionDays, submitted sessions older than that are deleted at start; without it they are kept', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-a4-ret-'));
  let id;
  await withServer({ dataDir }, async (base) => {
    id = (await (await post(base + '/api/sessions', {})).json()).id;
    assert.equal((await post(base + `/api/sessions/${id}/submit`, { log: [], until: 1 })).status, 200);
  });
  const file = path.join(dataDir, 'sessions', id + '.json'), rec = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify({ ...rec, createdAt: '2020-01-01T00:00:00.000Z', submittedAt: '2020-01-01T00:10:00.000Z' }));
  await withServer({ dataDir }, async () => {});
  assert.ok(fs.existsSync(file), 'kept by default (RETENTION_DAYS unset)');
  await withServer({ dataDir, perAddress: { retentionDays: 365 } }, async () => {});
  assert.ok(!fs.existsSync(file), 'deleted once older than the retention period');
});

test('a body that is JSON but not an object is a 400, not a 500', async () => {
  await withServer({}, async (base) => {
    for (const body of ['null', '3', '"x"', 'true']) assert.equal((await post(base + '/api/sessions', body)).status, 400, body);
    const id = (await (await post(base + '/api/sessions', {})).json()).id;
    assert.equal((await post(base + `/api/sessions/${id}/submit`, 'null')).status, 400);
    assert.equal((await post(base + `/api/sessions/${id}/submit`, { log: [], until: 1 })).status, 200, 'the session was not marked submitted by the bad request');
  });
});

test('API requests marked cross-site are refused, reads included; the static client is not', async () => {
  await withServer({}, async (base) => {
    assert.equal((await fetch(base + '/api/health', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
    assert.equal((await fetch(base + '/api/health', { headers: { 'sec-fetch-site': 'same-origin' } })).status, 200);
    assert.equal((await fetch(base + '/api/health')).status, 200, 'tools that send no Sec-Fetch-Site still work');
    assert.equal((await fetch(base + '/index.html', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 200);
  });
});

test('health proxy check: a Cloudflare client header matches the limit key for IPv6 too (the key is the /64)', async () => {
  await withServer({ trustProxy: true }, async (base) => {
    const h = await (await fetch(base + '/api/health', { headers: { 'x-forwarded-for': '2001:db8:1:2::9', 'cf-connecting-ip': '2001:db8:1:2::9' } })).json();
    assert.equal(h.proxy.cfMatchesLimitKey, true);
    const v4 = await (await fetch(base + '/api/health', { headers: { 'x-forwarded-for': '203.0.113.5', 'cf-connecting-ip': '198.51.100.1' } })).json();
    assert.equal(v4.proxy.cfMatchesLimitKey, false);
  });
});

test('engine: inherited names (constructor, __proto__) in drug, team and site fields are refused, not thrown', () => {
  const p = new Patient({}, { seed: 1 });
  const bad = [
    { type: 'drug.bolus', drug: 'constructor', amount: 1 }, { type: 'drug.infusion', drug: 'constructor', rate: 0 },
    { type: 'drug.stop', drug: 'toString' }, { type: 'drug.bolus', drug: ['epinephrine'], amount: 1 },
    { type: 'team.order', id: 1, act: { type: 'constructor' } },
    { type: 'procedure.needle_decompression', side: 'L', site: 'constructor' },
  ];
  for (const ev of bad) { const r = p.dispatch(ev); assert.equal(r.ok, false, JSON.stringify(ev)); }
  assert.equal(p.dispatch({ type: 'drug.bolus', drug: 'epinephrine', amount: 1 }).ok, true, 'a real drug still works');
  assert.equal(p.dispatch({ type: 'drug.stop', drug: 'norepinephrine' }).ok, true);
});

test('one address cannot fill the shared storage alone: saved logs are capped per address an hour (429)', async () => {
  await withServer({ perAddress: { storeBytesHour: 4000 } }, async (base) => {
    const a = (await (await post(base + '/api/sessions', {})).json()).id, b = (await (await post(base + '/api/sessions', {})).json()).id;
    assert.equal((await post(base + `/api/sessions/${a}/submit`, { log: notes(8), until: 1 })).status, 200);   // about 2.6 kB
    const r = await post(base + `/api/sessions/${b}/submit`, { log: notes(8), until: 1 });
    assert.equal(r.status, 429, 'the second one passes the hourly share');
    assert.equal((await (await fetch(base + `/api/sessions/${b}`)).json()).status, 'open', 'and stays open to submit later');
  });
});

test('storage budget: session files deleted by hand free the space at once, without a restart', async () => {
  await withServer({ perAddress: { storeBytes: 1500 } }, async (base, dataDir) => {
    let r; for (let i = 0; i < 40; i++) { r = await post(base + '/api/sessions', {}); if (r.status === 507) break; }
    assert.equal(r.status, 507, 'full');
    const dir = path.join(dataDir, 'sessions'); for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) fs.unlinkSync(path.join(dir, f));
    assert.equal((await post(base + '/api/sessions', {})).status, 201, 'the operator freed space: accepted again');
  });
});
