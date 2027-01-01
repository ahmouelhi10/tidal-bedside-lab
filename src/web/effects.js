// Effect tracker: after an intervention, report what the monitor shows changing at +30 s, +1, +3 and +5 min of simulated
// time. It only reads displayed (monitored) values, so it never reveals more than the bedside monitor would; with nothing
// connected it says so. Reading only: it never changes the engine.
// It reports what changed after an action, not what the action caused: a change that was already under way before the action is
// marked as such, an arrest inside the window is said plainly (the changes then follow the arrest), and other actions taken
// since are counted, so a drug given during a deterioration is not shown as its cause.
const WATCH = new Set(['drug.bolus', 'drug.infusion', 'drug.stop', 'bicarb.bolus', 'fluid.bolus', 'blood.transfuse', 'bleed.set', 'bleed.control',
  'o2.mask', 'apox.set', 'vent.set', 'airway.intubate', 'airway.set', 'position.set', 'defib.shock', 'procedure.needle_decompression',
  'procedure.chest_tube', 'procedure.pericardiocentesis', 'procedure.cricothyroidotomy', 'procedure.treat_hyperkalemia', 'procedure.thrombolysis', 'procedure.pci', 'thermal.device']);
export const CHECKS = [30, 60, 180, 300];
/** [key, minimum change worth reporting] */
const VITALS = [['hr', 8], ['map', 8], ['spo2', 3], ['etco2', 5], ['rr', 4]];

// An infectiology ward stay answers on its own clock. An antibiotic does nothing in five bedside minutes, and what the
// learner watches is the chart, so these actions are followed over the rounds that come after them: the chart records
// every 4 h (engine/infection.js), and a course is judged by the next round, the next day and the one after. REF design.
const WARD_WATCH = new Set(['ward.rx.start', 'ward.rx.stop', 'ward.order']);
export const WARD_CHECKS = [4, 8, 24];
const WARD_VITALS = [['hr', 8], ['map', 8], ['spo2', 3], ['rr', 4], ['temp', 0.5], ['lactate', 0.5]];
/** What this stay's chart reads now: the same numbers the learner sees on the ward card. */
export function readWard(p) {
  const v = p.ward?.vitals?.(); if (!v) return null;
  return { hr: v.hr, map: Math.round(v.dbp + (v.sbp - v.dbp) / 3), spo2: v.spo2, rr: v.rr, temp: v.temp, lactate: v.lactate };
}
function diffWard(a, b) {
  const out = [];
  for (const [k, min] of WARD_VITALS) {
    if (a[k] == null || b[k] == null) continue;
    const d = b[k] - a[k];
    if (Math.abs(d) >= min) out.push({ k, from: +a[k].toFixed(k === 'temp' || k === 'lactate' ? 1 : 0), to: +b[k].toFixed(k === 'temp' || k === 'lactate' ? 1 : 0), dir: Math.sign(d) });
  }
  return out;
}

export function readVitals(p) {
  const m = p.monitor || {};
  const v = { hr: m.hr ?? null, map: m.map ?? null, spo2: m.spo2 ?? null, etco2: m.etco2 ?? null, rr: m.rr ?? null, rhythm: p.flags?.ecgLeads ? p.arrest?.key : null };
  v.arrested = anyMonitored(v) ? !!p.arrest?.arrested : null;    // a monitored patient's arrest is visible at the bedside
  return v;
}

/** Significant changes between two readings: [{ k, from, to, dir }] plus rhythm changes and apnoea. */
export function diffVitals(a, b) {
  const out = [];
  for (const [k, min] of VITALS) {
    if (a[k] == null || b[k] == null) continue;
    const d = b[k] - a[k];
    if (k === 'rr' && a.rr > 0 && b.rr === 0) { out.push({ k: 'apnoea', from: a.rr, to: 0, dir: -1 }); continue; }
    if (Math.abs(d) >= min) out.push({ k, from: Math.round(a[k]), to: Math.round(b[k]), dir: Math.sign(d) });
  }
  if (a.rhythm && b.rhythm && a.rhythm !== b.rhythm) out.push({ k: 'rhythm', from: a.rhythm, to: b.rhythm, dir: 0 });
  return out;
}
function anyMonitored(v) { return VITALS.some(([k]) => v[k] != null); }
const TREND_S = 60;                                                    // how far back the trend before an action is read
/** Per-vital rate of change (/s) over the last TREND_S of readings, or null without enough history. */
export function trendOf(hist, t) {
  const old = hist.find(h => t - h.t <= TREND_S + 5), now = hist[hist.length - 1];
  if (!old || !now || now.t - old.t < 20) return null;
  const out = {}; for (const [k] of VITALS) out[k] = old.v[k] != null && now.v[k] != null ? (now.v[k] - old.v[k]) / (now.t - old.t) : null;
  return out;
}
/** Marks the changes that the trend before the action already explains (at least half of the change, same direction). */
export function markPrior(changes, slope, elapsed) {
  if (!slope) return changes;
  return changes.map(c => { const s = slope[c.k]; return s != null && Math.sign(s) === c.dir && Math.abs(s * elapsed) >= 0.5 * Math.abs(c.to - c.from) ? { ...c, before: true } : c; });
}

export class EffectWatcher {
  constructor(report) { this.report = report; this.items = []; this.hist = []; this.ward = []; }
  reset() { this.items = []; this.hist = []; this.acts = []; this.ward = []; this.wardActs = []; this.lastWard = null; }
  watch(ev, result, p, label) {
    if (result && result.ok === false) return;
    if (p?.ward && WARD_WATCH.has(ev.type)) {                          // a ward order is followed over the rounds, not over minutes
      // Some orders move the chart the instant they are given (fluids raise the pressure and drop the lactate at once), and
      // this runs AFTER the engine applied it, so reading the chart now would hide part of the order's own effect. The last
      // reading taken at this same hour, before the order, is the honest baseline; only fall back to now if there is none.
      const seen = this.lastWard && this.lastWard.h === p.ward.h ? this.lastWard.v : null;
      const base = seen || readWard(p); if (!base) return;
      (this.wardActs ??= []).push(p.ward.h); if (this.wardActs.length > 50) this.wardActs.shift();
      this.ward.push({ label, h0: p.ward.h, base, i: 0, said: false });
      if (this.ward.length > 6) this.ward.shift();
      return;
    }
    if (!WATCH.has(ev.type) || !p) return;
    (this.acts ??= []).push(p.t); if (this.acts.length > 50) this.acts.shift();
    this.items.push({ label, t0: p.t, base: readVitals(p), slope: trendOf(this.hist, p.t), i: 0, said: false });
    if (this.items.length > 6) this.items.shift();
  }
  /** The ward items, stepped on the stay's clock rather than the bedside one. */
  tickWard(p) {
    const h = p.ward?.h; if (h == null) return;
    const v = readWard(p); if (v) this.lastWard = { h, v };              // the chart as it stands before the next order
    for (const w of this.ward) {
      if (w.i >= WARD_CHECKS.length || h - w.h0 < WARD_CHECKS[w.i]) continue;
      // the learner can advance the stay by a day in one step, passing several checks at once. The chart can only be read
      // as it is now, so the line is stamped with the hours that REALLY passed, never with a check that was stepped over.
      while (w.i < WARD_CHECKS.length && h - w.h0 >= WARD_CHECKS[w.i]) w.i++;
      const now = readWard(p), at = h - w.h0, last = w.i >= WARD_CHECKS.length;
      const ch = diffWard(w.base, now), key = ch.map(c => `${c.k}${c.to}`).join(',');
      // other orders standing over the same hours: the change belongs to the treatment as a whole, not to this one line
      const others = (this.wardActs || []).filter(x => x >= w.h0 && x <= h).length - 1;
      if (ch.length && key !== w.lastKey) { this.report({ label: w.label, atH: at, changes: ch, others }); w.said = true; w.lastKey = key; }
      else if (last && !w.said) this.report({ label: w.label, atH: at, changes: [], others });
    }
    this.ward = this.ward.filter(w => w.i < WARD_CHECKS.length);
  }
  tick(p) {
    if (!p) return;
    if (p.ward) this.tickWard(p);
    const prev = this.hist[this.hist.length - 1];
    if (prev && p.t < prev.t) this.hist = [];                           // a new case
    if (!prev || p.t - prev.t >= 5 || p.t < prev.t) { this.hist.push({ t: p.t, v: readVitals(p) }); while (this.hist.length && p.t - this.hist[0].t > TREND_S + 30) this.hist.shift(); }
    for (const w of this.items) {
      while (w.i < CHECKS.length && p.t - w.t0 >= CHECKS[w.i]) {
        const now = readVitals(p), at = CHECKS[w.i], last = w.i === CHECKS.length - 1;
        if (!anyMonitored(now)) { if (!w.unmon) { w.unmon = true; this.report({ label: w.label, at, unmonitored: true }); } }
        else {
          const ch = markPrior(diffVitals(w.base, now), w.slope, at), key = ch.map(c => `${c.k}${c.to}`).join(',');
          const arrest = w.base.arrested === false && now.arrested === true, others = (this.acts || []).filter(x => x > w.t0 && x <= p.t).length;
          if (ch.length && key !== w.lastKey) { this.report({ label: w.label, at, changes: ch, arrest, others }); w.said = true; w.lastKey = key; }
          else if (last && !w.said) this.report({ label: w.label, at, changes: [], others });
        }
        w.i++;
      }
    }
    this.items = this.items.filter(w => w.i < CHECKS.length);
  }
}
