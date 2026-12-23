// Submitting while the server is busy: the client tries again on 503 / 429 only, with growing waits, and gives up in
// under a minute; the server queues a whole class instead of refusing it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sendWithRetry, WAKING, RETRY_DELAYS_S } from '../src/web/retry.js';
import { LIMITS } from '../src/server/server.js';

const res = (status, retryAfter) => ({ status, ok: status < 400, headers: { get: (k) => (k === 'retry-after' && retryAfter != null ? String(retryAfter) : null) } });
const script = (...statuses) => { let i = 0; const sent = []; return { sent, send: async () => { sent.push(i); return statuses[Math.min(i++, statuses.length - 1)]; } }; };

test('a busy server (503, 429) is tried again until it answers; the waits grow and stay under a minute', async () => {
  const s = script(res(503), res(429), res(503), res(200)), waits = [];
  const r = await sendWithRetry(s.send, { sleep: async (ms) => { waits.push(ms); }, rand: () => 0.5 });
  assert.equal(r.status, 200); assert.equal(s.sent.length, 4);
  assert.deepEqual(waits, [2000, 4000, 8000]);                                        // 2, 4, 8 s (no spread at rand 0.5)
  assert.ok(RETRY_DELAYS_S.reduce((a, b) => a + b, 0) * 1.25 < 60, 'worst case under a minute');
});

test('other answers are final at once: success, a refused log, an already submitted session, a server error', async () => {
  for (const st of [200, 400, 409, 422, 500]) {
    const s = script(res(st)); const r = await sendWithRetry(s.send, { sleep: async () => { throw new Error('must not wait'); } });
    assert.equal(r.status, st); assert.equal(s.sent.length, 1, `status ${st}`);
  }
});

test('it gives up after the last wait and returns the busy answer; a longer Retry-After is honoured', async () => {
  const s = script(res(503, 30)), waits = [];
  const r = await sendWithRetry(s.send, { sleep: async (ms) => { waits.push(ms); }, rand: () => 0 });
  assert.equal(r.status, 503); assert.equal(s.sent.length, RETRY_DELAYS_S.length + 1);
  assert.ok(waits.every(w => w === 30000), 'the server asked for 30 s each time');
});

test('the server queue holds a whole class finishing at once (2 replaying + the queue)', () => {
  assert.ok(LIMITS.replayConcurrency + LIMITS.replayQueue >= 60, `${LIMITS.replayConcurrency + LIMITS.replayQueue} at once`);
});

test('a host still waking up (502/504, or no answer at all) is given a second chance, then the case starts offline', async () => {
  const waits = [];
  const sleep = (ms) => { waits.push(ms / 1000); return Promise.resolve(); };
  // a gateway answer while the instance boots, then the real server
  let n = 0;
  const r = await sendWithRetry(() => Promise.resolve(++n < 3 ? { status: 502, ok: false } : { status: 201, ok: true }),
    { delays: [1, 3], statuses: WAKING, retryOnError: true, sleep, rand: () => 0.5 });
  assert.equal(r.status, 201);
  assert.equal(waits.length, 2);
  // nothing answers: the error reaches the caller, which starts the case without the server
  let tries = 0;
  await assert.rejects(() => sendWithRetry(() => { tries++; return Promise.reject(new TypeError('Failed to fetch')); },
    { delays: [1, 3], statuses: WAKING, retryOnError: true, sleep, rand: () => 0.5 }), /Failed to fetch/);
  assert.equal(tries, 3, 'tried once, then after each wait');
  // without retryOnError (the submit path) an error is still the caller's to handle, unchanged
  await assert.rejects(() => sendWithRetry(() => Promise.reject(new Error('boom'))), /boom/);
});
