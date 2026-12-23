// The learner's portable record: a finished case in one file, and the check that says what it proves.
// What matters here is that a record cannot be edited into a better score, and that it still proves the case after the
// server has lost the session (the free hosting plan has no persistent disk, docs/DEPLOYMENT.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from '../src/server/server.js';
import { canon, recordOf, validateRecord, compareRecord, checkSignature, signRecord, replayInput, runReplay, RECORD_FORMAT } from '../src/server/record.js';
import { scen, runScript } from './helpers/bots.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const post = (url, body, headers = {}) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

async function withServer(opts, fn) {
  const s = createServer({ port: 0, host: '127.0.0.1', dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-rec-')), quiet: true, ...opts });
  const base = `http://127.0.0.1:${(await s.listen()).port}`;
  try { return await fn(base); } finally { await s.close(); }
}

/** Plays a short case against a real server and submits it, exactly as the browser does. */
async function playAndSubmit(base, scenario = 'stemi_vf') {
  const made = await post(`${base}/api/sessions`, { scenario, spec: { age: 62, heightCm: 178, weightKg: 86 }, learner: 'Dr Test' }).then(r => r.json());
  const p = scen(scenario, made.seed, made.spec);
  runScript(p, [[10, { type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true } }], [20, { type: 'iv.access' }],
    [30, { type: 'order', what: 'ecg12' }], [40, { type: 'order', what: 'aspirin', mg: 300 }], [60, { type: 'order', what: 'cath_lab' }]], 180);
  const r = await post(`${base}/api/sessions/${made.id}/submit`, { log: p.log, until: p.t, hash: p.stateHash() });
  const body = await r.json().catch(() => ({}));
  assert.equal(r.status, 200, JSON.stringify(body));
  return { id: made.id, submitted: body, patient: p };
}

test('canonical JSON: the same record signs the same however its keys are ordered', () => {
  const a = { b: 1, a: [1, { y: 2, x: 3 }], c: null }, b = { c: null, a: [1, { x: 3, y: 2 }], b: 1 };
  assert.equal(canon(a), canon(b));
  assert.notEqual(canon(a), canon({ ...a, b: 2 }));
  assert.equal(signRecord({ ...a, signature: { value: 'x' } }, 's'), signRecord(a, 's'), 'the signature itself is not signed');
});

test('a record is refused before anything is replayed when it is not one', () => {
  for (const [bad, why] of [[null, 'not an object'], [{ }, 'no format'], [{ format: 'other/9' }, 'another format'],
    [{ format: RECORD_FORMAT, seed: 1 }, 'no spec'], [{ format: RECORD_FORMAT, spec: {}, seed: 0 }, 'seed 0'],
    [{ format: RECORD_FORMAT, spec: {}, seed: 1.5 }, 'seed not whole'], [{ format: RECORD_FORMAT, spec: {}, seed: 1, signature: { alg: 'x' } }, 'signature without a value']]) {
    assert.equal(validateRecord(bad).ok, false, why);
  }
  assert.equal(validateRecord({ format: RECORD_FORMAT, spec: { age: 50 }, seed: 7 }).ok, true);
});

test('the signature says who issued the record, and notices an edit', () => {
  const r = recordOf({ id: 'abcdef0123', scenario: 'stemi_vf', learner: 'A', spec: { age: 50 }, seed: 5, log: [], result: { verified: true, serverHash: 'h', score: { pct: 80 } } }, { secret: 'k' });
  assert.equal(r.session.ref, 'abcdef01');
  assert.ok(!JSON.stringify(r).includes('abcdef0123'), 'the session id (its write key) is not in the record');
  assert.equal(checkSignature(r, 'k'), 'valid');
  assert.equal(checkSignature(r, 'other'), 'bad');
  assert.equal(checkSignature(r, null), 'unchecked');
  assert.equal(checkSignature({ ...r, session: { ...r.session, learner: 'B' } }, 'k'), 'bad', 'a changed name breaks it');
  assert.equal(checkSignature(recordOf({ id: 'x', spec: {}, seed: 1 }), 'k'), 'absent');
  assert.equal(checkSignature({ ...r, signature: { alg: 'none', value: r.signature.value } }, 'k'), 'bad', 'the algorithm is not the holder\'s choice');
});

test('the server issues a record for a finished case, and refuses one for a case still open', async () => {
  await withServer({ certSecret: 'school-key' }, async (base) => {
    const made = await post(`${base}/api/sessions`, { scenario: 'stemi_vf', spec: {} }).then(r => r.json());
    assert.equal((await fetch(`${base}/api/sessions/${made.id}/record`)).status, 409, 'nothing to prove before the case is submitted');
    const { id, submitted } = await playAndSubmit(base);
    const r = await fetch(`${base}/api/sessions/${id}/record`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-disposition') || '', /attachment; filename="tidal-stemi_vf-[0-9a-f]{8}\.json"/);
    const rec = await r.json();
    assert.equal(rec.format, RECORD_FORMAT);
    assert.equal(rec.session.learner, 'Dr Test');
    assert.equal(rec.result.serverHash, submitted.result.serverHash);
    assert.ok(rec.log.length > 0 && rec.until > 0 && rec.seed > 0);
    assert.equal(checkSignature(rec, 'school-key'), 'valid');
  });
});

test('a record proves the case: the server replays it and agrees, an edited one is caught', async () => {
  await withServer({ certSecret: 'school-key' }, async (base) => {
    const { id } = await playAndSubmit(base);
    const rec = await fetch(`${base}/api/sessions/${id}/record`).then(r => r.json());

    const good = await post(`${base}/api/verify`, rec).then(r => r.json());
    assert.equal(good.genuine, true, JSON.stringify(good));
    assert.equal(good.matches.hash, true); assert.equal(good.matches.score, true);
    assert.equal(good.signature, 'valid');
    assert.equal(good.replay.pct, good.claimed.pct);

    // the score written up: the log no longer reaches it
    const better = await post(`${base}/api/verify`, { ...rec, result: { ...rec.result, score: { ...rec.result.score, pct: 99 } } }).then(r => r.json());
    assert.equal(better.genuine, false); assert.equal(better.matches.score, false);
    assert.equal(better.signature, 'bad', 'and the signature no longer matches either');

    // events added to the log: the hash moves (the records the score reads are inside it)
    const padded = await post(`${base}/api/verify`, { ...rec, log: [...rec.log, { t: 100, type: 'order', what: 'cath_lab' }] }).then(r => r.json());
    assert.equal(padded.genuine, false); assert.equal(padded.matches.hash, false);

    // another body than the one the server issued
    const swapped = await post(`${base}/api/verify`, { ...rec, spec: { ...rec.spec, weightKg: 70 } }).then(r => r.json());
    assert.equal(swapped.genuine, false);
  });
});

test('a record still proves the case after the server has lost every session', async () => {
  let rec;
  await withServer({ certSecret: 'school-key' }, async (base) => {
    const { id } = await playAndSubmit(base);
    rec = await fetch(`${base}/api/sessions/${id}/record`).then(r => r.json());
  });
  // a new server, a new data folder: the session is gone, as after a restart without a disk
  await withServer({ certSecret: 'school-key' }, async (base) => {
    assert.equal((await fetch(`${base}/api/sessions/${rec.session.ref}0000000000000000000000`)).status, 400);
    const v = await post(`${base}/api/verify`, rec).then(r => r.json());
    assert.equal(v.genuine, true, 'the learner can still show what they did');
    assert.equal(v.claimed.pct, v.replay.pct);
  });
  // and a server with no key at all can still check the replay, it just cannot vouch for who issued it
  await withServer({}, async (base) => {
    const v = await post(`${base}/api/verify`, rec).then(r => r.json());
    assert.equal(v.signature, 'unchecked');
    assert.equal(v.verdict, 'origin-unproven'); assert.equal(v.genuine, false);
    assert.equal(v.scoreReplays, true);
  });
});

test('a record composed at home replays, but is never called genuine without the server signature', async () => {
  const seed = 4242, p = scen('stemi_vf', seed);
  runScript(p, [[10, { type: 'order', what: 'ecg12' }]], 60);
  const base = { id: 'homemade0', scenario: 'stemi_vf', learner: 'Someone Else', spec: {}, seed, until: p.t, log: p.log };
  const out = runReplay(replayInput(recordOf(base)));
  const forged = recordOf({ ...base, result: { verified: true, serverHash: out.hash, score: out.score } });
  await withServer({ certSecret: 'school-key' }, async (url) => {
    const v = await post(`${url}/api/verify`, forged).then(r => r.json());
    assert.equal(v.scoreReplays, true, 'the replay cannot tell: the engine is public');
    assert.equal(v.verdict, 'origin-unproven'); assert.equal(v.genuine, false); assert.match(v.reason, /not signed/);
    const guessed = { ...forged, signature: { alg: 'HMAC-SHA256', value: signRecord(forged, 'a-guess') } };
    assert.equal((await post(`${url}/api/verify`, guessed).then(r => r.json())).verdict, 'rejected');
  });
});

test('an issued record: another name, a dropped signature, a changed grade or criterion are all caught', async () => {
  await withServer({ certSecret: 'school-key' }, async (base) => {
    const { id } = await playAndSubmit(base);
    const rec = await fetch(`${base}/api/sessions/${id}/record`).then(r => r.json());
    const verdict = async (x) => (await post(`${base}/api/verify`, x).then(r => r.json())).verdict;
    const { signature, ...bare } = rec; assert.ok(signature);
    assert.equal(await verdict({ ...rec, session: { ...rec.session, learner: 'Someone Else' } }), 'rejected');
    assert.equal(await verdict({ ...bare, session: { ...rec.session, learner: 'Someone Else' } }), 'origin-unproven');
    assert.equal(await verdict({ ...bare, result: { ...rec.result, score: { ...rec.result.score, grade: 'Z' } } }), 'rejected');
    const items = rec.result.score.items.map((x, i) => (i ? x : { ...x, points: x.points + 1 }));
    assert.equal(await verdict({ ...bare, result: { ...rec.result, score: { ...rec.result.score, items } } }), 'rejected');
  });
});

test('verify refuses a malformed record and an unknown scenario without running a replay', async () => {
  await withServer({}, async (base) => {
    assert.equal((await post(`${base}/api/verify`, { hello: 'world' })).status, 400);
    assert.equal((await post(`${base}/api/verify`, { format: RECORD_FORMAT, spec: {}, seed: 1, until: 10, log: [], session: { scenario: 'no_such_case' } })).status, 400);
    assert.equal((await post(`${base}/api/verify`, { format: RECORD_FORMAT, spec: { age: 5 }, seed: 1, until: 10, log: [] })).status, 400, 'a body outside the tested envelope');
    assert.equal((await post(`${base}/api/verify`, { format: RECORD_FORMAT, spec: {}, seed: 1, until: 10, log: [{ t: 1, type: 'not.a.type' }] })).status, 400);
  });
});

test('the same check runs offline, with no server: scripts/verify-record.js', async () => {
  const rec = await withServer({ certSecret: 'school-key' }, async (base) => {
    const { id } = await playAndSubmit(base);
    return fetch(`${base}/api/sessions/${id}/record`).then(r => r.json());
  });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-rec-cli-'));
  const good = path.join(dir, 'good.json'), bad = path.join(dir, 'bad.json');
  fs.writeFileSync(good, JSON.stringify(rec));
  fs.writeFileSync(bad, JSON.stringify({ ...rec, result: { ...rec.result, score: { ...rec.result.score, pct: 100, grade: 'A' } } }));
  const run = (f, env = {}) => {
    try { return { code: 0, out: execFileSync(process.execPath, [path.join(ROOT, 'scripts/verify-record.js'), f], { env: { ...process.env, ...env }, encoding: 'utf8' }) }; }
    catch (e) { return { code: e.status, out: String(e.stdout) + String(e.stderr) }; }
  };
  const a = run(good, { CERT_SECRET: 'school-key' });
  assert.equal(a.code, 0, a.out);
  assert.match(a.out, /^GENUINE/m); assert.match(a.out, /signature valid/);
  const b = run(bad);
  assert.equal(b.code, 1);
  assert.match(b.out, /REJECTED/);
  const u = run(good, { CERT_SECRET: '' });
  assert.equal(u.code, 2, u.out); assert.match(u.out, /ORIGIN NOT PROVEN/); assert.doesNotMatch(u.out, /GENUINE/);
  const c = run(path.join(dir, 'missing.json'));
  assert.equal(c.code, 1); assert.match(c.out, /cannot read/);
});

test('compareRecord: a case the server itself could not verify is never genuine', () => {
  const base = { format: RECORD_FORMAT, spec: {}, seed: 1, log: [], session: {}, result: { verified: false, serverHash: 'h', score: { pct: 70, grade: 'C' } } };
  const out = { hash: 'h', score: { pct: 70, grade: 'C' }, t: 100 };
  const r = compareRecord(base, out);
  assert.equal(r.matches.hash, true); assert.equal(r.matches.score, true);
  assert.equal(r.genuine, false); assert.match(r.reason, /not verified/);
  assert.equal(compareRecord({ ...base, result: { ...base.result, verified: true } }, out).verdict, 'origin-unproven');
});

test('the record replays the same in the engine as it does on the server', async () => {
  const rec = await withServer({}, async (base) => {
    const { id } = await playAndSubmit(base, 'hemorrhage');
    return fetch(`${base}/api/sessions/${id}/record`).then(r => r.json());
  });
  const out = runReplay(replayInput(rec));
  assert.equal(out.hash, rec.result.serverHash);
  assert.equal(Math.round(out.score.pct * 10) / 10, Math.round(rec.result.score.pct * 10) / 10);
  assert.equal(compareRecord(rec, out).scoreReplays, true);
});
