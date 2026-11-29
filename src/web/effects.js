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
  constructor(report) { this.report = report; this.items = []; this.hist = []; }
  reset() { this.items = []; this.hist = []; this.acts = []; }
  watch(ev, result, p, label) {
    if (!WATCH.has(ev.type) || (result && result.ok === false) || !p) return;
    (this.acts ??= []).push(p.t); if (this.acts.length > 50) this.acts.shift();
    this.items.push({ label, t0: p.t, base: readVitals(p), slope: trendOf(this.hist, p.t), i: 0, said: false });
    if (this.items.length > 6) this.items.shift();
  }
  tick(p) {
    if (!p) return;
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
