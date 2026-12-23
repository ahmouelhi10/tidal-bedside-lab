// Learner progress kept in this browser only (localStorage): finished cases and guided procedures, and what derives
// from them (level, skill profile, achievements). Nothing here affects the engine or the server score.
const KEY = 'tbl.progress.v1';
const MAX = 500;

export const AREAS = ['resus', 'chal', 'skills', 'echo', 'inf', 'lab'];

export function loadProgress() {
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}
function save(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); return true; } catch { return false; }
}
/** rec: { area, id, title, pct (0-100 or null), grade?, verified?, spec?, missed? (criterion ids, most points lost first) } */
export function recordProgress(rec) {
  const list = loadProgress();
  list.push({ at: new Date().toISOString(), ...rec, pct: Number.isFinite(rec.pct) ? Math.round(rec.pct * 10) / 10 : null });
  return save(list);
}
export function clearProgress() { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } }

/** Experience: 20 points for finishing anything, plus the score in points; a level every 400 points. */
export function levelOf(list) {
  const xp = list.reduce((s, r) => s + 20 + (Number.isFinite(r.pct) ? Math.round(r.pct) : 0), 0);
  const level = Math.floor(xp / 400) + 1;
  return { xp, level, into: xp % 400, need: 400 };
}

export function profileOf(list) {
  const out = {};
  for (const a of AREAS) {
    const r = list.filter(x => x.area === a), s = r.filter(x => Number.isFinite(x.pct)).map(x => x.pct);
    out[a] = { n: r.length, best: s.length ? Math.max(...s) : null, mean: s.length ? s.reduce((p, q) => p + q, 0) / s.length : null };
  }
  return out;
}

/** Achievements derived from the history (ids are translated in i18n: ach_<id>). */
export function achievementsOf(list, { skillIds = [], challengeIds = [] } = {}) {
  const done = (a, id) => list.some(r => r.area === a && r.id === id && (r.pct ?? 0) >= 60);
  return [
    ['first', list.length >= 1],
    ['five', list.length >= 5],
    ['twenty', list.length >= 20],
    ['excellent', list.some(r => (r.pct ?? 0) >= 90)],
    ['resus80', list.some(r => r.area === 'resus' && (r.pct ?? 0) >= 80)],
    ['allskills', skillIds.length > 0 && skillIds.every(id => done('skills', id))],
    ['allchal', challengeIds.length > 0 && challengeIds.every(id => list.some(r => r.area === 'chal' && r.id === id))],
    ['verified', list.some(r => r.verified)],
    ['bodies', new Set(list.filter(r => r.spec).map(r => bodyKey(r.spec))).size >= 4],
  ].map(([id, ok]) => ({ id, ok }));
}
const bodyKey = (s) => `${s.sex}-${bmiBand(s.weightKg / (s.heightCm / 100) ** 2)}`;
const bmiBand = (b) => (b < 18.5 ? 'u' : b < 25 ? 'n' : b < 30 ? 'o' : b < 40 ? 'b' : 'm');

/** Spaced review: the cases and procedures to practise again, from this browser's history. Distributed practice and
 *  repetition help skills (Cook et al., Med Teach 2013: effect sizes about 0.66-0.68), and resuscitation guidance favours
 *  short, spaced refreshers (AHA 2020, ERC 2025). Rule: the latest attempt of each case counts. Under 80 %: again from the
 *  next day ('again'). 80 % or more: a refresher after 30 days ('refresh'), or after a week if points were still missed
 *  ('points'). Free play is never due. Weakest first, at most n. */
export const REVIEW = { pass: 80, againAfterDays: 1, refreshAfterDays: 30 };
export const POINTS_AFTER_DAYS = 7;
const ORDER = ['again', 'points', 'refresh'];
export function dueOf(list, now = Date.now(), n = 3) {
  const last = new Map();
  for (const r of list) if (r && r.area !== 'lab' && r.id && Number.isFinite(r.pct)) last.set(r.area + ':' + r.id, r);   // the list is in time order
  const day = 86400_000, out = [];
  for (const r of last.values()) {
    const age = (now - Date.parse(r.at)) / day; if (!Number.isFinite(age)) continue;
    if (r.pct < REVIEW.pass && age >= REVIEW.againAfterDays) out.push({ ...r, why: 'again', age });
    else if (r.pct >= REVIEW.pass && age >= REVIEW.refreshAfterDays) out.push({ ...r, why: 'refresh', age });
    else if (r.pct >= REVIEW.pass && age >= POINTS_AFTER_DAYS && missedIn(r).length) out.push({ ...r, why: 'points', age });
  }
  return out.sort((a, b) => (a.why === b.why ? (a.why === 'again' ? a.pct - b.pct : b.age - a.age) : ORDER.indexOf(a.why) - ORDER.indexOf(b.why))).slice(0, n);
}

/** The points missed in one entry (older entries have none), and at the last finished attempt of a case. */
export const missedIn = (r) => (Array.isArray(r?.missed) ? r.missed.filter(x => typeof x === 'string') : []);
export function missedLast(list, id) { return missedIn(list.filter(r => r && r.id === id && Number.isFinite(r.pct)).pop()); }
