// A case under way survives a page reload: what the engine needs to rebuild it (body, seed, scenario, the ordered event log
// and the time reached) is kept in the tab's sessionStorage, and the case is rebuilt by replay, exactly as the server
// verifies a submission. Pure functions here (no DOM, no engine import) so node tests can check them.
export const CASE_KEY = 'tbl.case';
const MAX_T = 4 * 3600;                                         // the server's longest session

/** What is saved for the running case (plain JSON). */
export function packCase({ session, scenarioId, learner = '', patient, meta = {} }) {
  return { v: 1, id: session?.id ?? null, seed: session.seed, spec: session.spec, scenarioId: scenarioId ?? null, learner, meta,
    log: patient.log, t: +patient.t.toFixed(3), savedAt: Date.now() };
}

/** The saved case if it can be rebuilt, else null (a damaged or foreign value is ignored, never trusted). */
export function readCase(raw) {
  let s; try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
  if (!s || typeof s !== 'object' || s.v !== 1) return null;
  if (!(Number.isInteger(s.seed) && s.seed > 0)) return null;
  if (!s.spec || typeof s.spec !== 'object' || Array.isArray(s.spec)) return null;
  if (!(s.id === null || (typeof s.id === 'string' && /^[a-f0-9]{32}$/.test(s.id)))) return null;
  if (!(s.scenarioId === null || typeof s.scenarioId === 'string')) return null;
  if (!(typeof s.t === 'number' && Number.isFinite(s.t) && s.t >= 0 && s.t <= MAX_T)) return null;
  if (!Array.isArray(s.log)) return null;
  let last = 0;
  for (const e of s.log) {                                      // the order the replay needs: types are checked again by the engine itself
    if (!e || typeof e !== 'object' || typeof e.type !== 'string' || !(typeof e.t === 'number' && e.t >= last && e.t <= s.t)) return null;
    last = e.t;
  }
  return { ...s, learner: typeof s.learner === 'string' ? s.learner : '', meta: s.meta && typeof s.meta === 'object' ? s.meta : {} };
}

export function saveCase(storage, packed) { try { storage.setItem(CASE_KEY, JSON.stringify(packed)); return true; } catch { return false; } }
export function loadCase(storage) { try { return readCase(storage.getItem(CASE_KEY)); } catch { return null; } }
export function clearCase(storage) { try { storage.removeItem(CASE_KEY); } catch { /* storage may be unavailable */ } }
