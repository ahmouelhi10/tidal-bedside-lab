// Runs one session replay in a worker thread so the HTTP event loop is never blocked by CPU-bound simulation.
import { parentPort, workerData } from 'node:worker_threads';
import { runReplay } from './record.js';
import { keyActionTimes, wardKeyTimes } from '../engine/timeline.js';

try {
  const { p, hash, t, playedOutS, score } = runReplay(workerData);
  // key action times from this replay, counting only what the engine accepted (the same rule as the learner's debrief)
  const evs = p.log.map(e => ({ t: e.t, type: e.type, ok: e.ok, ev: e }));
  const keyTimes = keyActionTimes(evs);
  // An infectiology stay is measured in hours since admission, not in bedside seconds, so its key moments need their own
  // clock. Only an accepted ward.advance moves it (engine/infection.js), so walking the log rebuilds the hour each action
  // was taken at; the walk is only trusted if it lands on the hour the replayed patient actually reached.
  let wardTimes = null, wardH = null;
  if (p.ward) {
    let h = 0;
    const withH = p.log.map((e, i) => { const at = h; if (e.type === 'ward.advance' && e.ok) h += e.hours; return { ...evs[i], h: at }; });
    if (h === p.ward.h) { wardTimes = wardKeyTimes(withH); wardH = h; }
  }
  parentPort.postMessage({ ok: true, hash, t, playedOutS, snapshot: p.snapshot(), score, keyTimes, wardTimes, wardH, arrests: p.arrest.arrestStarts?.length ?? 0, roscCount: p.arrest.roscCount ?? 0 });
} catch (e) {
  parentPort.postMessage({ ok: false, error: String(e && e.message || e) });
}
