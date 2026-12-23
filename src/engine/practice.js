// Rapid-cycle practice: where to go back to so that a missed point can be tried again at once. Pure and read-only: it
// watches the scoring criteria while timeline.js replays a finished case. The retry itself is an ordinary replay of the
// log up to that time, after which the learner takes over; it runs in the browser only and is never sent for verification.

export const PASS = 0.8;               // below this share of its points a criterion counts as missed (REF design, as the debrief's colours)
export const LEAD_S = 20;              // go back this long before the moment, enough to see it coming (REF design)
const LEAD = { demarche_rsi: 240, demarche_fona: 60, demarche_chest: 60, demarche_bronch: 60, demarche_defib: 60 };   // a sequence needs time for its preparation, 3 min of pre-oxygenation included (REF design)

/** Collects, for each criterion, the moment that matters: when it began to count or, if it was met then, when it was
 *  first lost. Give `sample` to buildTimeline as its observer. */
export function criterionWatcher(criteria, kind = '') {
  const seen = new Map(), arrestCase = kind === 'ACLS';
  let arrestT = null;
  return {
    sample(p) {
      if (arrestT === null && p.arrest?.arrested) arrestT = p.t;
      for (const c of criteria) {
        let r = null; try { r = c.eval(p); } catch { r = null; }
        if (r == null) continue;
        const s = seen.get(c.id), ok = r.frac >= PASS;
        if (!s) seen.set(c.id, { t: p.t, met: ok, lost: false });
        else if (s.met && !s.lost && !ok) { s.t = p.t; s.lost = true; }
      }
    },
    /** Seconds to go back to for this criterion (0: from the start). */
    backTo(id, playedT = Infinity) {
      let m = seen.get(id)?.t ?? 0;
      if (arrestCase && id === 'airway_vent' && arrestT !== null) m = Math.max(m, arrestT);   // counted from the start, but it is about the arrest
      return backTo(m, playedT, LEAD[id] ?? LEAD_S);
    },
  };
}

/** A whole second, `lead` before t, never later than the learner's own last moment in the case (the rest was played out). */
export const backTo = (t, playedT = Infinity, lead = LEAD_S) => Math.max(0, Math.floor(Math.min(t, playedT) - lead));

/** The part of a log a retry keeps: what came before that time, and the help level noted at the start. */
export const logBefore = (log, t) => log.filter(e => e.t < t || (e.type === 'note' && e.t === 0 && String(e.text).startsWith('level: ')));

/** The missed criteria of a score, most points lost first. */
export const missedOf = (sc) => (sc?.items || []).filter(i => i.weight && i.points / i.weight < PASS).sort((a, b) => (b.weight - b.points) - (a.weight - a.points));
