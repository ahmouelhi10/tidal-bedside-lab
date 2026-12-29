// Simulation runtime: owns the Patient, the fixed-step clock (with fast-forward), the event log and the server session.
import { Patient, DT, replay } from '/engine/patient.js';
import { SCENARIOS, scoreSession } from '/engine/scenarios.js';
import { bodyProblem } from '/engine/anthropometrics.js';
import { logBefore } from '/engine/practice.js';
import { sendWithRetry, WAKING } from './retry.js';
import { packCase, saveCase, loadCase, clearCase } from './resume.js';
const store = () => { try { return window.sessionStorage; } catch { return null; } };

export const SPEEDS = [0, 1, 2, 5, 10, 30];

export class Sim extends EventTarget {
  constructor() {
    super();
    this.patient = null; this.scenarioId = null; this.session = null; this.speed = 1; this.acc = 0;
    this.online = null; this.previewPatient = null; this.feed = []; this.trend = []; this._trendT = -1; this.finished = false; this.maxStepsPerFrame = 600;
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  async probeServer() {
    try { const r = await fetch('/api/health', { cache: 'no-store' }); this.online = r.ok; } catch { this.online = false; }
    return this.online;
  }
  async scenarios() {
    if (this.online) { try { const r = await fetch('/api/scenarios'); if (r.ok) return await r.json(); } catch { /* fall through */ } }
    return Object.values(SCENARIOS).map(({ id, title, difficulty, durationS, kind, summary, spec, learning }) => ({ id, title, difficulty, durationS, kind, summary, spec, learning }));
  }

  /** Start a session. The server issues the seed when reachable; offline it is drawn locally. */
  async start({ scenarioId = null, spec = {}, learner = '' } = {}) {
    let seed, bodySpec, sessionId = null;
    const base = scenarioId ? SCENARIOS[scenarioId].spec : { sex: 'M', age: 45, heightCm: 175, weightKg: 80 };
    const bad = bodyProblem({ ...base, ...spec });                          // checked here too: a refused body must not fall back to a local case
    if (bad) throw Object.assign(new Error(`body outside the tested range (${bad})`), { bodyField: bad });
    if (this.online) {
      try {
        // a host that was asleep answers 502 for a second or two: two short tries before the case falls back to an unverified local one
        const r = await sendWithRetry(() => fetch('/api/sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scenario: scenarioId, spec, learner }) }),
          { delays: [1, 3], statuses: WAKING, retryOnError: true });
        if (r.ok) { const s = await r.json(); seed = s.seed; bodySpec = s.spec; sessionId = s.id; }
      } catch { this.online = false; }
    }
    if (seed === undefined) { seed = (crypto.getRandomValues(new Uint32Array(1))[0] % 2147483646) + 1; bodySpec = { ...base, ...spec }; }
    this.scenarioId = scenarioId; this.session = { id: sessionId, seed, spec: bodySpec }; this.learner = learner; this.practice = null;
    this.patient = new Patient(bodySpec, { seed, scenario: scenarioId ? SCENARIOS[scenarioId] : null });
    this._reset(); this.save();
    this.emit('started', { scenarioId });
    return this.patient;
  }
  _reset() {
    this.acc = 0; this.feed = []; this.trend = []; this._trendT = -1; this.finished = false; this.playedT = null; this.speed = 1; this.lastNoteIdx = 0; this._seenEvents = 0; this._savedT = this.patient ? this.patient.t : 0;
  }

  /** Keeps the running case in this tab's sessionStorage (resume.js), so a reload can rebuild it by replay. */
  save() {
    const p = this.patient, st = store(); if (!p || !st) return;
    if (this.finished) { clearCase(st); return; }
    saveCase(st, packCase({ session: this.session, scenarioId: this.scenarioId, learner: this.learner, patient: p, meta: this.meta })); this._savedT = p.t;
  }
  /** A saved case of this tab that can be rebuilt, or null. */
  savedCase() { const st = store(); if (!st) return null; const c = loadCase(st); return c && Date.now() - (c.savedAt || 0) < 12 * 3600_000 && (c.scenarioId === null || Object.hasOwn(SCENARIOS, c.scenarioId)) ? c : null; }
  forgetSaved() { const st = store(); if (st) clearCase(st); }
  /** Rebuilds a saved case by replaying its log to the time it had reached: the same patient, hash and server session as before the reload. */
  restore(c) {
    this.scenarioId = c.scenarioId; this.session = { id: c.id, seed: c.seed, spec: c.spec }; this.learner = c.learner; this.meta = c.meta; this.practice = c.meta?.practice ?? null;
    this.patient = replay({ spec: c.spec, seed: c.seed, scenario: c.scenarioId, log: c.log, until: c.t }, SCENARIOS);
    this._reset(); this.speed = 0; this._seenEvents = this.patient.arrest.events.length; this.lastNoteIdx = this.patient.notes.length;   // what happened before the reload is not announced again
    this.emit('started', { scenarioId: c.scenarioId, resumed: true });
    return this.patient;
  }

  /** Practise a moment again: the finished case S rebuilt up to `from` seconds, then the learner takes over. It has no server
   *  session, so it is never submitted, verified or recorded as a result; the case it comes from is not touched. */
  retry(S, from, meta = {}) {
    this.restore({ id: null, seed: S.session.seed, spec: S.session.spec, scenarioId: S.scenarioId, log: logBefore(S.patient.log, from), t: from, learner: '', meta });
    this.save();
    return this.patient;
  }

  /** Throw-away resting patient used only to show the body being built in the case menu (never scored, never sent to the server). */
  setPreview(spec) {
    try { const q = new Patient({ sex: 'M', age: 45, heightCm: 175, weightKg: 80, ...spec }, { seed: 1 }); q.run(8); this.previewPatient = q; return q; }
    catch { return this.previewPatient; }
  }
  get t() { return this.patient ? this.patient.t : 0; }
  setSpeed(i) { this.speed = SPEEDS.includes(i) ? i : 1; this.emit('speed', this.speed); }

  /** Advance by a real elapsed time (s). */
  frame(realDt) {
    const p = this.patient; if (!p || this.finished || this.speed === 0) return 0;
    this.acc += Math.min(realDt, 0.25) * this.speed;
    let steps = Math.floor(this.acc / DT); if (steps > this.maxStepsPerFrame) { steps = this.maxStepsPerFrame; this.acc = steps * DT; }
    if (steps > 0) { p.tick(steps); this.acc -= steps * DT; this._afterTicks(); if (p.t - (this._savedT ?? 0) >= 2) this.save(); }
    return steps;
  }
  _afterTicks() {
    const p = this.patient;
    if (p.t - this._trendT >= 2) {
      this._trendT = p.t;
      const b = p.bedside;                                 // the curves follow the same patient as the monitor (engine/patient.js `bedside`)
      this.trend.push({ t: p.t, hr: b.hr, map: b.map, spo2: b.spo2, etco2: b.etco2, ce: p.drugs.ce('propofol') });
      if (this.trend.length > 400) this.trend.shift();
    }
    // surface engine notes and arrest events once
    while (this.lastNoteIdx < p.notes.length) { const n = p.notes[this.lastNoteIdx++]; if (!n.text.startsWith('instructor:')) this.emit('note', n); }   // the instructor's changes and markers stay hidden from the learner
    const ev = p.arrest.events;
    while (this._seenEvents < ev.length) { const e = ev[this._seenEvents++]; this.emit('engineEvent', e); }
  }

  /** The only way the UI changes the patient. */
  act(event) {
    const p = this.patient; if (!p || this.finished) return { ok: false, error: 'no active session' };
    const r = p.dispatch(event);
    if (event.type !== 'cpr.compress' || p.t - (this._savedT ?? 0) >= 1) this.save();   // an instructor's change or a learner's act is kept at once (a run of compressions, once a second)
    if (event.type !== 'instructor.inject') this.emit('action', { event, result: r, t: p.t });   // not announced to the learner: the patient simply changes
    return r;
  }

  score() { return this.patient && this.patient.scenario ? scoreSession(this.patient) : null; }

  /** End the session; submit the log for authoritative verification if a server session exists. */
  async finish() {
    const p = this.patient; if (!p) return null;
    this.finished = true; this.forgetSaved();                 // an ended case is not offered again
    const out = { local: null, server: null, online: Boolean(this.session.id) };
    // the log and hash are taken at the moment the learner ended; the submit runs while the rest of the case plays out here
    this.playedT = p.t;
    const body = JSON.stringify({ log: p.log, until: +p.t.toFixed(3), hash: p.stateHash() });
    const submit = this.session.id ? (async () => {
      try {
        const r = await sendWithRetry(() => fetch(`/api/sessions/${this.session.id}/submit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body }));   // a busy server (a whole class finishing at once): try again
        if (r.ok) out.server = (await r.json()).result; else out.error = (await r.json().catch(() => ({}))).error || String(r.status);
      } catch (e) { out.error = String(e && e.message || e); out.online = false; }
    })() : Promise.resolve();
    out.playedOutS = await this._playOut(p);                  // ended early: the rest of the case runs without the learner, as on the server
    out.local = this.score();
    await submit;
    this.emit('finished', out);
    return out;
  }
  /** Runs the patient to the end of the case in slices, so the page stays responsive (a 4-hour case takes a few seconds). */
  async _playOut(p) {
    const end = p.scenario?.durationS ? Math.round(p.scenario.durationS / p.dt) : 0, start = p.n;
    while (p.n < end) { p.tick(Math.min(3000, end - p.n)); await new Promise(r => setTimeout(r, 0)); }
    return end > start ? +((end - start) * p.dt).toFixed(1) : 0;
  }
}
