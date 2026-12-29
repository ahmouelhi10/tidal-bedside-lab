// Debrief timeline: replays a recorded session exactly as replay() does (same spec, seed, scenario and ordered log) and
// samples the true physiology every few seconds, so the debrief curves are what actually happened. Sampling only reads
// the state, so the final hash equals the session's.
import { Patient } from './patient.js';

const SKIP = new Set(['note', 'nibp.cycle']);          // instructor changes stay in the events (drawn in their own colour)          // not shown as learner actions (notes are guided-step declarations; the cuff cycles automatically)

/** watch(p), if given, is called at every sample and may only read the patient (practice.js).
 *  @returns {{t:number[], hr:number[], map:number[], spo2:number[], etco2:number[], rr:number[], arrested:number[], events:object[], hash:string, end:number}} */
export function buildTimeline({ spec, seed, scenario, log, until }, scenarios, stepS = 5, watch = null) {
  const sc = scenario ? scenarios[scenario] : null;
  const p = new Patient(spec, { seed, scenario: sc });
  const out = { t: [], hr: [], map: [], spo2: [], etco2: [], rr: [], arrested: [], events: [] };
  const every = Math.max(1, Math.round(stepS / p.dt));
  let next = 0;
  // the curves are the patient the bedside showed (patient.js `bedside`), so an infectiology ward case is drawn as its own
  // chart and not as the resting body the bedside engine carries under it
  const sample = () => { const s = p.snapshot(), b = p.bedside;
    out.t.push(s.t); out.hr.push(b.chart ? b.hr : s.hr); out.map.push(b.chart ? b.map : s.map); out.spo2.push(b.chart ? b.sao2 * 100 : s.spo2True);
    out.etco2.push(b.chart ? b.etco2 : s.etco2); out.rr.push(b.chart ? b.rr : s.rr); out.arrested.push(s.arrested ? 1 : 0);
    // the stay's own course under those samples: the two together say what the bedside added to it (debrief.js)
    if (out.chart) { const v = p.ward.vitals(); out.chart.hr.push(v.hr); out.chart.map.push(v.dbp + (v.sbp - v.dbp) / 3); out.chart.spo2.push(v.spo2); }
    watch?.(p); };
  if (p.ward) out.chart = { hr: [], map: [], spo2: [] };
  const tickTo = (n) => { while (p.n < n) { if (p.n >= next) { sample(); next += every; } p.tick(1); } };
  for (const ev of log) {
    tickTo(Math.round(ev.t / p.dt));
    const { t, ...rest } = ev;
    const h = p.ward ? p.ward.h : null;                  // the hour of the stay this was done at, before the event itself moves the ward clock
    const r = p.dispatch(rest);
    if (!SKIP.has(rest.type)) out.events.push({ t, h, type: rest.type, ok: !(r && r.ok === false), ev: rest });
  }
  const endT = until ?? (log.length ? log[log.length - 1].t : 0);
  tickTo(Math.round(endT / p.dt)); sample();
  // a ward case has a second, much longer clock of its own: its recorded round-by-round observations are the course to debrief
  if (p.ward) out.ward = { h: p.ward.h, obs: p.ward.obs.map(o => ({ ...o })) };
  out.hash = p.stateHash(); out.end = p.t;
  return out;
}

/** First time each key action happened (seconds), for the competency record. */
export function keyActionTimes(events) {
  const first = (pred) => { const e = events.find(x => x.ok && pred(x.ev)); return e ? e.t : null; };
  return {
    monitoring: first(e => e.type === 'monitor.attach'),
    ivAccess: first(e => e.type === 'iv.access' || e.type === 'io.access'),
    oxygen: first(e => e.type === 'o2.mask' || (e.type === 'vent.set' && e.settings?.mode === 'ctrl') || e.type === 'apox.set'),
    firstDrug: first(e => e.type === 'drug.bolus' || e.type === 'drug.infusion'),
    airwaySecured: first(e => e.type === 'airway.intubate' || e.type === 'procedure.cricothyroidotomy'),
    cprStart: first(e => e.type === 'cpr.start'),
    firstShock: first(e => e.type === 'defib.shock'),
    firstLab: first(e => e.type === 'lab.order'),
  };
}

/** The same for an infectiology ward stay, in hours since admission: the moments the guidelines put a clock on.
 *  REF ssc2026 (cultures before antibiotics, antibiotics within the hour, source control), REF barlam2016 (review and
 *  narrowing at 48-72 h). null = never done. */
export function wardKeyTimes(events) {
  const first = (pred) => { const e = events.find(x => x.ok && pred(x.ev)); return e ? e.h : null; };
  return {
    cultures: first(e => e.type === 'ward.sample' && e.kind === 'blood'),
    firstAbx: first(e => e.type === 'ward.rx.start'),
    lactate: first(e => e.type === 'ward.order' && (e.what === 'lactate' || e.what === 'labs')),
    fluids: first(e => e.type === 'ward.order' && e.what === 'fluids30'),
    source: first(e => e.type === 'ward.order' && (e.what === 'remove_line' || e.what === 'renal_us')),
    stopped: first(e => e.type === 'ward.rx.stop'),
  };
}
