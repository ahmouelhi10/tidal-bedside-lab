// Runs one session replay in a worker thread so the HTTP event loop is never blocked by CPU-bound simulation.
import { parentPort, workerData } from 'node:worker_threads';
import { runReplay } from './record.js';
import { keyActionTimes } from '../engine/timeline.js';

try {
  const { p, hash, t, playedOutS, score } = runReplay(workerData);
  // key action times from this replay, counting only what the engine accepted (the same rule as the learner's debrief)
  const keyTimes = keyActionTimes(p.log.map(e => ({ t: e.t, type: e.type, ok: e.ok, ev: e })));
  parentPort.postMessage({ ok: true, hash, t, playedOutS, snapshot: p.snapshot(), score, keyTimes, arrests: p.arrest.arrestStarts?.length ?? 0, roscCount: p.arrest.roscCount ?? 0 });
} catch (e) {
  parentPort.postMessage({ ok: false, error: String(e && e.message || e) });
}
