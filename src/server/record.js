// The learner's portable record of a finished case, and the check that says what it does and does not prove.
//
// Why it exists: the server stores sessions as JSON files, and a host without a persistent disk (the free Render plan,
// docs/DEPLOYMENT.md) loses them at the next restart. The score a learner earned would then be gone, with nothing to
// show for it. A record is the whole case in one file the learner keeps: the body, the seed, every event they
// dispatched, and the server's verdict.
//
// Two separate questions, never to be merged into one answer:
// - Does the log earn this score? The engine is deterministic and public, so anyone can replay it and see (POST
//   /api/verify, or scripts/verify-record.js offline).
// - Did this server issue it? Only the signature (CERT_SECRET) shows that. Because the engine is public, anyone can also
//   choose a seed, compose a perfect log at home and write any name on it: such a file replays perfectly. Without a
//   valid signature the origin is not proven, and the record is not called genuine.
// Neither shows who was at the keyboard: the name is whatever the learner typed.
import crypto from 'node:crypto';
import { replay } from '../engine/patient.js';
import { SCENARIOS, scoreSession, playOut } from '../engine/scenarios.js';

export const RECORD_FORMAT = 'tidal-session/1';
export const SIG_ALG = 'HMAC-SHA256';

/** JSON with every object's keys sorted, so a record signs and checks the same however it was written out. */
export function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}

const unsigned = (rec) => { const { signature, ...rest } = rec; return rest; };   // eslint-disable-line no-unused-vars
export const signRecord = (rec, secret) => crypto.createHmac('sha256', secret).update(canon(unsigned(rec))).digest('base64url');

/** Builds the record a learner downloads from a stored, submitted session. */
export function recordOf(s, { version = null, commit = null, secret = null } = {}) {
  const rec = {
    format: RECORD_FORMAT,
    app: { name: 'Tidal Bedside Lab', version, commit },
    // a reference, not the session id: the id is that session's write key (it can still post a self-assessment), and a
    // record is made to be handed to someone else. Eight characters are enough for an instructor to find the session.
    session: { ref: String(s.id || '').slice(0, 8), scenario: s.scenario ?? null, learner: s.learner ?? '', createdAt: s.createdAt ?? null, submittedAt: s.submittedAt ?? null },
    spec: s.spec, seed: s.seed,
    until: s.until ?? s.result?.simTimeS ?? 0,         // sessions submitted before `until` was stored fall back to the replayed time
    log: s.log ?? [],
    result: s.result ?? null,
    self: s.self ?? null,
    howToCheck: 'Replay it: POST this file to /api/verify, or run `node scripts/verify-record.js <file>`. The replay shows that the log earns the score. Only a valid signature shows that the server issued the record, and nothing here shows who played: the name is what the learner typed.',
  };
  return secret ? { ...rec, signature: { alg: SIG_ALG, value: signRecord(rec, secret) } } : rec;
}

/** Shape check before anything is replayed. Does not judge the result: that is what the replay is for. */
export function validateRecord(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { ok: false, error: 'the record must be a JSON object' };
  if (r.format !== RECORD_FORMAT) return { ok: false, error: `unknown record format (expected ${RECORD_FORMAT})` };
  if (!r.spec || typeof r.spec !== 'object' || Array.isArray(r.spec)) return { ok: false, error: 'spec missing' };
  if (!Number.isInteger(r.seed) || r.seed < 1) return { ok: false, error: 'seed must be a positive whole number' };
  if (r.session != null && (typeof r.session !== 'object' || Array.isArray(r.session))) return { ok: false, error: 'session must be an object' };
  const sc = r.session?.scenario;
  if (sc != null && typeof sc !== 'string') return { ok: false, error: 'scenario must be a name or null' };
  if (r.result != null && (typeof r.result !== 'object' || Array.isArray(r.result))) return { ok: false, error: 'result must be an object' };
  if (r.signature != null && (typeof r.signature !== 'object' || Array.isArray(r.signature) || typeof r.signature.value !== 'string')) return { ok: false, error: 'signature must hold a value' };
  return { ok: true };
}

/** 'valid' | 'bad' | 'absent' (none in the record) | 'unchecked' (no secret here to check it with). */
export function checkSignature(rec, secret) {
  if (!rec?.signature?.value) return 'absent';
  if (!secret) return 'unchecked';
  if (rec.signature.alg !== SIG_ALG) return 'bad';
  const want = Buffer.from(signRecord(rec, secret)), got = Buffer.from(String(rec.signature.value));
  return want.length === got.length && crypto.timingSafeEqual(want, got) ? 'valid' : 'bad';
}

/** What the replay says about the record. `out` is a replay result ({ hash, score, t }): the server gets it from its
 *  worker pool, the command-line checker runs the replay itself. */
export function compareRecord(rec, out, secret = null) {
  const claimed = rec.result || {};
  const hashMatches = typeof claimed.serverHash === 'string' && claimed.serverHash === out.hash;
  const pct = (x) => (typeof x?.pct === 'number' ? Math.round(x.pct * 10) / 10 : null);
  const claimedPct = pct(claimed.score), replayedPct = pct(out.score);
  const marks = (x) => canon((Array.isArray(x?.items) ? x.items : []).map(i => [i?.id ?? null, i?.points ?? null]));
  const scoreMatches = claimedPct !== null && claimedPct === replayedPct
    && (claimed.score?.grade ?? null) === (out.score?.grade ?? null) && marks(claimed.score) === marks(out.score);   // the grade and each criterion too, not only the total
  const signature = checkSignature(rec, secret);
  const scoreReplays = hashMatches && scoreMatches;
  const verdict = !scoreReplays || claimed.verified !== true || signature === 'bad' ? 'rejected' : signature === 'valid' ? 'genuine' : 'origin-unproven';
  return {
    verdict,                                          // 'genuine' | 'origin-unproven' | 'rejected'
    genuine: verdict === 'genuine',                   // the score replays AND this server signed the record
    scoreReplays,
    reason: verdict === 'genuine' ? null
      : !hashMatches ? 'the log does not replay to the hash in the record'
        : !scoreMatches ? 'the log does not replay to the score in the record'
          : claimed.verified !== true ? 'the record itself says the case was not verified'
            : signature === 'bad' ? 'the signature does not match this server'
              : signature === 'absent' ? 'the score replays, but the record is not signed: nothing shows where it came from, or that the name is right'
                : 'the score replays, but there is no key here to check the signature with: the origin is not proven',
    replay: { hash: out.hash, pct: replayedPct, grade: out.score?.grade ?? null, simTimeS: out.t ?? null },
    claimed: { hash: claimed.serverHash ?? null, pct: claimedPct, grade: claimed.score?.grade ?? null, verified: claimed.verified === true },
    matches: { hash: hashMatches, score: scoreMatches },
    signature,
    learner: rec.session?.learner || '', scenario: rec.session?.scenario ?? null, submittedAt: rec.session?.submittedAt ?? null,
  };
}

/** The input a replay needs, rebuilt from a record the way the session was created: the scenario's own body, with the
 *  choices in the record over it. Only the signature shows that the server issued this body and this seed. */
export function replayInput(rec) {
  const scenario = rec.session?.scenario ?? null;
  return { spec: { ...(scenario ? SCENARIOS[scenario]?.spec : {}), ...rec.spec }, seed: rec.seed, scenario, log: rec.log || [], until: rec.until };
}

/** One replay procedure for everyone who verifies: the worker thread, the command-line checker and the tests. The hash
 *  is the state where the learner stopped; the score is of the whole case, so an early end is played out first. */
export function runReplay({ spec, seed, scenario, log, until }) {
  const p = replay({ spec, seed, scenario, log, until }, SCENARIOS);
  const hash = p.stateHash(), t = p.t;                         // verification: the state at the time the learner ended
  const playedOutS = scenario ? playOut(p) : 0;                // score: the whole case (an early end is played out with no action)
  return { p, hash, t, playedOutS, score: scenario ? scoreSession(p) : null };
}
