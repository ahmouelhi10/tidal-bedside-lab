// The backup script downloads every session with its log through the instructor API, and refuses without a token.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../src/server/server.js';
import { backup } from '../scripts/backup.js';

test('backup: every session with its log, in one file; no token, no backup', async () => {
  const s = createServer({ port: 0, host: '127.0.0.1', dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-bk-')), quiet: true, apiToken: 'backup-test-token' });
  const base = `http://127.0.0.1:${(await s.listen()).port}`, outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-bk-out-'));
  try {
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push((await (await fetch(base + '/api/sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scenario: 'svt', learner: 'L' + i }) })).json()).id);
    const lines = [];
    const r = await backup({ base, token: 'backup-test-token', outDir, pace: 0, log: (l) => lines.push(l) });
    assert.equal(r.count, 3);
    const doc = JSON.parse(fs.readFileSync(r.file, 'utf8'));
    assert.deepEqual(doc.sessions.map(x => x.id).sort(), ids.sort());
    assert.ok(doc.sessions.every(x => Array.isArray(x.log)), 'each session carries its log');
    assert.ok(!fs.readFileSync(r.file, 'utf8').includes('backup-test-token') && !lines.join(' ').includes('backup-test-token'), 'the token is never written or printed');
    await assert.rejects(backup({ base, token: '', outDir, pace: 0 }), /API_TOKEN/);
    await assert.rejects(backup({ base, token: 'wrong', outDir, pace: 0 }), /401|token/);
  } finally { await s.close(); }
});
