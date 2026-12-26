// Patient monitor: synthesises ECG / pleth / arterial / capnography waveforms from engine state and draws them as a sweeping
// bedside monitor. Waveforms run in real time (not sim time) so fast-forward does not turn them into noise.
// Each row has a line of text (name, scale, rhythm) and, under it, a band of its own for the trace: nothing is ever drawn over a
// trace. The text and the numbers are drawn again only when they change; each frame wipes and draws the few pixels of the sweep.
import { t as tr, rhythmName } from './i18n.js';
import { vitalAlarms } from './vitals-strip.js';

const TAU = Math.PI * 2;
// Same vital-sign colours as the --v-* tokens in styles.css. Numerics use the system UI font with tabular figures, like current monitors.
const COL = { hr: '#3ee08f', spo2: '#4cd7ff', abp: '#ff5d6c', nibp: '#f2f5f8', co2: '#ffd23d', temp: '#ff8fd0', off: '#2b3540', bg: '#04070a', grid: 'rgba(120,160,190,0.07)', line: 'rgba(255,255,255,0.07)', text2: '#8c99a6' };
const UI = '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
const g = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Small deterministic-per-instance PRNG for display noise only (never feeds the engine). */
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class EcgGen {
  constructor() { this.rnd = mulberry(7); this.strength = 1; this.t = 0; this.lastR = -1; this.nextR = 0.3; this.nextP = 0.2; this.vf = [0, 0, 0, 0]; this.vfF = [4.1, 5.3, 6.4, 7.7]; this.rBeat = false; this.pAt = -9; }
  /** returns mV-like value; sets this.rBeat true for the sample at which an R wave occurs */
  step(dt, c) {
    this.t += dt; this.rBeat = false; this.strength = 1; const rnd = this.rnd; let v = 0;
    const key = c.rhythm, hr = clamp(c.hr || 60, 20, 300), rr = 60 / hr, caught = !!c.pace?.captured;   // caught: every spike of the pacer starts a beat
    const wide = key === 'VT_PULSE' || key === 'VT_PULSELESS' || key === 'PEA' || key === 'AV_BLOCK3';
    if (key === 'VF') {
      const a = clamp(c.vfAmp ?? 0.8, 0.05, 1.4);
      for (let i = 0; i < 4; i++) { this.vf[i] += TAU * (this.vfF[i] + 0.9 * Math.sin(this.t * (0.7 + i * 0.31))) * dt; v += Math.sin(this.vf[i] + i) * (0.5 - i * 0.08); }
      v *= a * (0.6 + 0.4 * Math.sin(this.t * 1.7 + 1));
    } else if (key === 'TORSADES') {
      const f = 4.2; this.vf[0] += TAU * f * dt;
      v = 1.1 * Math.sin(this.vf[0]) * Math.sin(TAU * this.t / 2.2) + 0.15 * Math.sin(2 * this.vf[0] + 0.6);
      if (!this._vtLast || this.t - this._vtLast > 1 / f) { this._vtLast = this.t; this.rBeat = true; }
    } else if (key === 'AV_BLOCK2W' && !caught) {
      // 4:3 Wenckebach: P every pp, PR 160 -> 260 -> 340 ms, the fourth P is not conducted
      const pp = 0.75 * rr, cyc = 4 * pp, PR = [0.16, 0.26, 0.34], c0 = Math.floor(this.t / cyc) * cyc, qw = c.bbb ? 1.7 : 1;
      for (const base of [c0 - cyc, c0]) for (let i = 0; i < 4; i++) {
        const tp = base + i * pp; v += 0.12 * g(this.t - tp, 0, 0.025);
        if (i < 3) { const tau = this.t - (tp + PR[i]); v += 1.0 / Math.sqrt(qw) * g(tau, 0, 0.011 * qw) - 0.26 * g(tau, 0.026 * qw, 0.010 * qw) + 0.28 * g(tau, 0.24, 0.045); if (tau >= 0 && tau < dt) this.rBeat = true; }
      }
    } else if (key === 'ASYSTOLE' || !key) {
      v = 0.02 * Math.sin(this.t * 0.9) + 0.015 * (rnd() - 0.5);
    } else if (key === 'VT_PULSE' || key === 'VT_PULSELESS') {
      const f = hr / 60; v = 0.75 * Math.sin(TAU * f * this.t) + 0.25 * Math.sin(TAU * 2 * f * this.t + 0.8);
      if (!this._vtLast || this.t - this._vtLast > rr) { this._vtLast = this.t; this.rBeat = true; }
    } else {
      if (this.t >= this.nextR) {
        const before = this.nextR - this.lastR;
        this.lastR = this.nextR; this.rBeat = true;
        const jitter = key === 'AF' ? (rnd() - 0.5) * 0.7 * rr : 0;
        this.nextR = this.lastR + Math.max(0.2, rr + jitter);
        this.nBeat = (this.nBeat || 0) + 1;
        // how strong the pulse of this beat is: an extrasystole ejects little; in atrial fibrillation it follows the filling time before it
        this.strength = c.bigeminy && this.nBeat % 2 === 1 ? 0.3 : key === 'AF' ? clamp(0.35 + 0.65 * before / rr, 0.5, 1.15) : 1;
      }
      const tau = this.t - this.lastR - QRS_AT, tn = this.t - this.nextR - QRS_AT;   // the R wave peaks a moment after the beat starts, so its Q and its upstroke are drawn too
      if (c.bigeminy && this.nBeat % 2 === 1) {                     // ventricular bigeminy: every other beat a wide extrasystole without P wave
        v = -1.0 * g(tau, 0.05, 0.04) + 0.45 * g(tau, 0.32, 0.07);
      } else if (caught) {                                          // capture: a spike, then a wide QRS and a T wave the other way (lead II of ecg12-trace.js)
        v = -0.6 * g(tau, -0.014, 0.025) - 0.32 * g(tau, 0.027, 0.02) + 0.24 * g(tau, Math.min(0.3, 0.42 * rr), Math.min(0.055, 0.1 * rr)) + (tn >= -0.1 && tn < -0.1 + 2 * dt ? SPIKE : 0);
      } else if (wide) {
        const amp = key === 'PEA' ? 0.55 : 0.9;
        v = amp * g(tau, 0.03, 0.045) - 0.18 * g(tau, 0.12, 0.05) - 0.35 * amp * g(tau, 0.30, 0.07);
      } else {
        // electrolyte morphology (engine electrolytes.ecg()): peaked T, flat P / long PR, wide QRS, sine wave, U wave, long QT
        const M = c.morph || {}, qw = 1 + (M.qrsWide || 0) + (c.bbb ? 0.7 : 0), tA = (key === 'SVT' ? 0.10 : 0.28) * (M.tAmp ?? 1), tW = 0.045 * (1 - 0.45 * (M.tNarrow || 0)), qt = M.qt || 1;
        const tPos = Math.min(0.24 * qt, rr * 0.38 * qt);
        v = 1.0 / Math.sqrt(qw) * g(tau, 0, 0.011 * qw) - 0.12 * g(tau, -0.028 * qw, 0.008 * qw) - 0.26 * g(tau, 0.026 * qw, 0.010 * qw) + tA * g(tau, tPos, tW);
        if (M.u) v += 0.07 * M.u * g(tau, tPos + 0.12, 0.04);
        const prX = key === 'AV_BLOCK1' ? 0.14 : 0;
        if (key !== 'AF' && key !== 'SVT' && key !== 'FLUTTER') v += 0.12 * (M.pAmp ?? 1) * g(tn, -0.16 - (M.prS || 0) - prX, 0.025);
        if (key === 'AV_BLOCK2') v += 0.12 * (M.pAmp ?? 1) * g(tau, rr / 2 - 0.16 - (M.prS || 0), 0.025);   // the blocked P wave, half way between two conducted ones: the P waves are regular
        if (key === 'FLUTTER') { const ph = (this.t * 5) % 1; v += -0.16 * (ph < 0.75 ? ph / 0.75 : (1 - ph) / 0.25) + 0.08; }   // sawtooth, 300/min
        if (key === 'AF') v += 0.035 * Math.sin(TAU * 7.3 * this.t) + 0.03 * (rnd() - 0.5);
        if (M.sine) v = (1 - M.sine) * v + M.sine * 0.7 * Math.sin(TAU * (this.t - this.lastR) / rr);   // pre-terminal sine wave
      }
      if (key === 'AV_BLOCK3' || (caught && key.startsWith('AV_BLOCK'))) { const pr = this.t % 0.8; v += 0.14 * g(pr, 0.2, 0.025); }
    }
    if (c.pace && !caught) { const k = dt * c.pace.rate / 60; this.sp = ((this.sp || 0) + k) % 1; if (this.sp < 2 * k) v += SPIKE; }   // the current is too low: the spikes go by and no beat follows them
    v += 0.012 * (rnd() - 0.5) + 0.02 * Math.sin(TAU * 0.25 * this.t);
    if (c.seizure) v += 0.35 * (rnd() - 0.5) + 0.18 * Math.sin(TAU * 5.5 * this.t);   // muscle artefact while convulsing
    if (c.cprHz > 0) v += c.cprAmp * (Math.sin(TAU * c.cprHz * this.t) + 0.35 * Math.sin(TAU * 2 * c.cprHz * this.t + 1.1));
    if (c.shock > 0) v = c.shock * 3.0 * (c.shock > 0.5 ? 1 : -1) * (this.rnd() > 0.5 ? 1 : 0.4);
    return v;
  }
}

/** One pulse of the arterial / pleth wave as a function of the time since its onset (s): upstroke, run-off and dicrotic wave. */
function onePulse(tau, rr) {
  if (tau <= 0) return 0;
  const s = clamp(Math.sqrt(rr), 0.62, 1.1);                                    // systole shortens as the heart speeds up, and the dicrotic wave comes earlier
  return 1.35 * (1 - Math.exp(-tau / 0.045)) * Math.exp(-tau / (0.22 + 0.12 * Math.min(rr, 1.2))) + 0.16 * g(tau, 0.36 * s, 0.05 * s);
}
/** Lowest and highest value of the wave when the pulses follow one another every rr seconds, so that it can be drawn from diastolic to systolic. */
function pulseRange(rr) {
  const at = (tau) => { let v = 0; for (let k = 0; k < 6; k++) v += onePulse(tau + k * rr, rr); return v; };
  let hi = 0; for (let k = 1; k <= 16; k++) hi = Math.max(hi, at(k * 0.016)); return [at(0), hi];
}
/** The wave at time t: every pulse runs off under the next one, so the trace falls to its diastolic value and rises from there without a step.
 *  pulses = [{ t, a }] (onset, strength), rr = the current interval. 0 = diastolic, 1 = systolic. */
export function pulseWave(pulses, t, rr, range = pulseRange(rr)) {
  let v = 0; for (const p of pulses) v += p.a * onePulse(t - p.t, rr);
  return clamp((v - range[0]) / Math.max(0.05, range[1] - range[0]), -0.15, 1.25);
}
/** Expired CO2 as a fraction of its end-tidal value, at a phase 0..1 of the breath (inspiration first). obstruction 0..1 = the "shark fin". */
export function co2Wave(ph, obstruction = 0) {
  const obs = clamp(obstruction, 0, 1), L = 0.06 + 0.32 * obs, a = 0.92 - 0.35 * obs;   // bronchospasm: slow upstroke and a rising plateau
  return ph < 0.38 ? 0 : ph < 0.38 + L ? a * (1 - Math.exp(-3 * (ph - 0.38) / L)) / (1 - Math.exp(-3)) : a + (1 - a) * (ph - 0.38 - L) / (0.62 - L);
}
/** Where each row puts its line of text and its trace (canvas px, d = px per CSS px). The trace has a band of its own under the
 *  text. A row with nothing attached (on[i] false) keeps its line of text only and leaves its height to the others. */
export function rowBands(H, d, on = [true, true, true, true]) {
  const n = on.filter(Boolean).length || 4, all = n === 4, short = H / 4 < 38 * d, lab = Math.round((short ? 11 : 17) * d), line = Math.max(1, Math.round(d)), each = (H - (4 - n) * lab) / n; let y = 0;
  return { short, lab, line, key: on.map(Number).join(''), rows: on.map((a) => { const y0 = Math.round(y); y += all || a ? each : lab; const end = Math.round(y) - line; return { y: y0, end, top: y0 + lab, h: Math.max(0, end - y0 - lab) }; }) };
}
/** Full scale of a pressure or CO2 row: the ordinary one while the value fits, the wide one above. */
export const abpScale = (sbp) => (sbp > 155 ? 240 : 160), co2Scale = (etco2) => (etco2 > 58 ? 120 : 60);

const SPIKE = 1.2, QRS_AT = 0.035, SAMPLE = 1 / 240, SWEEP_S = 5, SWEEP_CO2_S = 15;           // s across the screen: about 25 mm/s for the heart, a third of it for the breath, as on real monitors
const STRIP_PX_S = 54;                                                          // the phone's strip: CSS px per second

export class Monitor {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.ecg = new EcgGen(); this.t = 0; this.trace = { x: [0, 0, 0, 0], y: [null, null, null, null] };
    this.pulses = []; this.compressions = []; this.breathPhase = 0; this.lastComp = -1; this.shock = 0;
    this.buf = Array.from({ length: 4 }, () => new Float32Array(32)); this._rr = 0; this._range = null; this._textKey = this._numKey = null;
    this.sound = null; this.onBeat = null;
    // a canvas shadow under every trace, redrawn each frame, is what a phone struggles with: the glow is for mice and big screens
    this.glow = !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
    this.strip = null;                                                          // { cv }: a second, small canvas that shows the ECG alone (the phone's vital signs strip, phone.js)
    // Asking a canvas how wide it is on screen makes the browser lay the page out there and then. Done every frame, as
    // this used to be, a phone pays for a whole layout 60 times a second for a size that changes almost never, so the
    // box is watched instead and measured only when it really changes.
    this._boxed = true; this._dprSeen = -1;
    this._ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { this._boxed = true; }) : null;
    this._ro?.observe(this.cv);
  }
  setSound(s) { this.sound = s; }

  /** Watch a second canvas too (the phone's vital-signs strip), so its size is measured only when it changes. */
  watch(cv) { this._boxed = true; this._ro?.observe(cv); }

  resize(measure = true) {
    const dpr0 = Math.min(window.devicePixelRatio || 1, 2);
    if (!measure && dpr0 === this._dprSeen) return;                             // same box, same screen: no need to measure again
    this._dprSeen = dpr0;
    // not on screen (the case menu, a phone showing the strip): the 3D bedside screen still copies this canvas, so it keeps a readable size
    const c = this.cv, shown = c.clientWidth > 0, dpr = shown ? Math.min(window.devicePixelRatio || 1, 2) : 1, w = Math.max(200, Math.floor((shown ? c.clientWidth : 320) * dpr)), h = Math.max(120, Math.floor((shown ? c.clientHeight : 200) * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; this.trace.x = [0, 0, 0, 0]; this.trace.y = [null, null, null, null]; this.ctx.fillStyle = COL.bg; this.ctx.fillRect(0, 0, w, h); this._textKey = this._numKey = null; }
    this.dpr = dpr;
  }

  /** The strip's canvas at its size on screen, or null while it is not shown. measure false: the box has not changed since the last frame. */
  _stripSize(measure = true) {
    const S = this.strip, c = S?.cv; if (!c) return null;
    if (!measure) return S.ctx ? S : null;
    if (!c.clientWidth) { S.ctx = null; return null; }
    const d = Math.min(window.devicePixelRatio || 1, 2), w = Math.floor(c.clientWidth * d), h = Math.floor(c.clientHeight * d);
    if (!S.ctx || c.width !== w || c.height !== h) { c.width = w; c.height = h; S.ctx = c.getContext('2d'); S.x = 0; S.y = null; }   // a new size, or back at the old one after the full monitor was folded: a clean start either way
    S.d = d; return S;
  }

  /** One frame of a sweep: wipe ahead of the trace, put the faint grid back, then draw the n new samples (y in canvas px) as one line. */
  _sweep(ctx, T, i, ys, n, adv, W, band, d, { color, width, glow = 0, grid = 0 }) {
    const x0 = T.x[i], wipe = adv * n + 14 * d;
    ctx.save(); ctx.beginPath(); ctx.rect(0, band.top, W, band.h); ctx.clip();   // a glow or a tall wave never leaves its own band
    for (const [x, w] of x0 + wipe > W ? [[x0, W - x0], [0, x0 + wipe - W]] : [[x0, wipe]]) {
      ctx.fillStyle = COL.bg; ctx.fillRect(x, band.top, w, band.h); if (!grid) continue;
      ctx.fillStyle = COL.grid;
      for (let gx = Math.ceil(x / grid) * grid; gx < x + w; gx += grid) ctx.fillRect(gx, band.top, 1, band.h);
      for (let k = 1; k < 4; k++) ctx.fillRect(x, Math.round(band.top + (band.h * k) / 4), w, 1);
    }
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = ctx.lineCap = 'round'; if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
    ctx.beginPath(); let x = x0, pen = T.y[i] !== null; if (pen) ctx.moveTo(x, T.y[i]);
    for (let k = 0; k < n; k++) { x += adv; if (x >= W) { x -= W; pen = false; } if (pen) ctx.lineTo(x, ys[k]); else { ctx.moveTo(x, ys[k]); pen = true; } }
    ctx.stroke(); ctx.restore(); T.x[i] = x; T.y[i] = n ? ys[n - 1] : T.y[i];
  }

  /** Advance waveform time by realDt (s) and draw. p: Patient. */
  update(realDt, p) {
    const measure = !this._ro || this._boxed; this._boxed = false;             // a canvas is measured when its box changed, not every frame (it costs the browser a layout)
    this.resize(measure); const ctx = this.ctx, W = this.cv.width, H = this.cv.height, d = this.dpr, S = this._stripSize(measure);
    const m = p.monitor, f = p.flags, arrested = p.arrest.arrested, key = f.ecgLeads ? p.arrest.key : null;
    const numW = Math.floor(W * (H / d < 150 || W / d < 330 ? 0.36 : 0.32)), trW = W - numW - Math.round(2 * d), B = rowBands(H, d, [f.ecgLeads, f.spo2Probe, f.aline, f.capnography].map(Boolean));
    if (B.key !== this._rowsKey) { this._rowsKey = B.key; this.trace.x = [0, 0, 0, 0]; this.trace.y = [null, null, null, null]; this._textKey = null; ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, trW, H); }   // a sensor was attached or came off: new rows, a fresh sweep
    const n = Math.min(24, Math.round(clamp(realDt, 0, 0.1) / SAMPLE + (this._rest || 0))); this._rest = clamp(realDt, 0, 0.1) / SAMPLE + (this._rest || 0) - n;   // whole samples; what is left waits for the next frame
    const cprHz = p.cpr.stats && p.cpr.stats.lastAge < 1.5 && p.cpr.stats.rate > 0 && arrested ? p.cpr.stats.rate / 60 : 0;
    const perf = p.arrest.info.perfusing && p.circ.sbp > 40, sbp = p.circ.sbp, dbp = p.circ.dbp, rr = 60 / clamp(p.circ.hr || 70, 30, 250), etco2 = p.resp.etco2;
    // capnography breath rate: controlled ventilation during 30:2 CPR arrives as discrete breaths (display at the engine's effective rate)
    const capRR = p.resp.rr > 0.5 ? p.resp.rr : 0;
    // new compressions draw their own pulses on the pressure and pleth traces
    const evs = p.cpr.events, newest = evs.length ? evs[evs.length - 1].t : -1;
    if (arrested && newest > this.lastComp && cprHz > 0) this.compressions.push({ t: this.t + 0.02, a: 1 });
    this.lastComp = arrested && !(cprHz > 0) ? this.lastComp : newest;
    const shockT = p.shockLog.length ? p.shockLog[p.shockLog.length - 1].t : null;
    if (shockT !== null && this._lastShockT !== undefined && shockT !== this._lastShockT) { this.shock = 0.18; this.cv.animate?.([{ filter: 'brightness(2.4)' }, { filter: 'none' }], 220); }   // the flash is on the screen, never painted into the traces
    this._lastShockT = shockT;
    if (Math.abs(rr - this._rr) > 0.01) { this._rr = rr; this._range = pulseRange(rr); }

    const top = abpScale(sbp), ctop = co2Scale(etco2);
    const rows = [
      { color: COL.hr, on: f.ecgLeads, probe: f.ecgLeads, label: tr('mon_ii'), scale: 'x1' },
      { color: COL.spo2, on: f.spo2Probe && (perf || cprHz > 0), probe: f.spo2Probe, label: tr('mon_pleth'), scale: '' },
      { color: COL.abp, on: f.aline, probe: f.aline, label: tr('mon_abp'), scale: `0-${top}` },
      { color: COL.co2, on: f.capnography, probe: f.capnography, label: tr('mon_co2'), scale: `0-${ctop}` },
    ];
    // the heart beats whether or not the electrodes are on: the pulse waves follow the real rhythm, the first row shows it only through the leads
    const ctxE = { rhythm: p.arrest.key, hr: m.hr || p.circ.hr, vfAmp: p.arrest.vfAmp, cprHz, cprAmp: 0.55, shock: 0, morph: p.lytes?.ecg?.(), bbb: p.bbb && !p.crises?.captured ? p.bbb : null, seizure: p.crises?.seizure && !p.drugs.effects({ inArrest: arrested }).paralyzed, bigeminy: (p.ecgx || []).includes('bigeminy'), pace: p.crises?.pacing(m.hr ?? p.circ.hr) ?? null };
    const cprK = clamp(p.cpr.flow * 2.2, 0.15, 1), amp = perf ? clamp((sbp - dbp) / 40, 0.25, 1.3) : 0, [E, P, A, C] = this.buf;
    const put = (i, v) => B.rows[i].top + B.rows[i].h * clamp(v, 0.02, 0.98);      // 0 = top of the band, 1 = its foot
    for (let k = 0; k < n; k++) {
      this.t += SAMPLE; this.shock = Math.max(0, this.shock - SAMPLE); ctxE.shock = this.shock;
      const e = this.ecg.step(SAMPLE, ctxE);
      if (this.ecg.rBeat) { this.pulses.push({ t: this.t + QRS_AT + 0.18, a: this.ecg.strength }); if (this.onBeat && (f.ecgLeads ? perf || key === 'PEA' : f.spo2Probe && perf)) this.onBeat(m.spo2); }   // the pulse reaches the finger and the wrist about 0.2 s after the R wave
      const pulse = perf ? pulseWave(this.pulses, this.t, rr, this._range) : 0, press = cprHz > 0 ? cprK * clamp(pulseWave(this.compressions, this.t, 0.55), 0, 1) : 0;
      if (capRR > 0) this.breathPhase = (this.breathPhase + SAMPLE * capRR / 60) % 1;
      const abp = perf ? dbp + pulse * (sbp - dbp) : arrested ? Math.max(5, dbp) + press * Math.max(0, sbp - dbp) : 0, co2 = capRR > 0 ? co2Wave(this.breathPhase, p.crises?.br ?? 0) * etco2 : 0;
      E[k] = put(0, rows[0].on ? 0.58 - e * 0.44 : 0.5); P[k] = put(1, rows[1].on ? 0.86 - (perf ? pulse * amp : press * 0.5) * 0.6 : 0.5);
      A[k] = put(2, rows[2].on ? 0.97 - (abp / top) * 0.94 : 0.5); C[k] = put(3, rows[3].on ? 0.94 - (co2 / ctop) * 0.9 : 0.5);
      if (S) (this._stripBuf ||= new Float32Array(32))[k] = S.cv.height * (0.6 - (f.ecgLeads ? e : 0) * 0.36);
    }
    this.pulses = this.pulses.filter(b => this.t - b.t < 3); this.compressions = this.compressions.filter(b => this.t - b.t < 2);
    if (n) for (let i = 0; i < 4; i++) if (B.rows[i].h > 0) this._sweep(ctx, this.trace, i, this.buf[i], n, trW / (i === 3 ? SWEEP_CO2_S : SWEEP_S) * SAMPLE, trW, B.rows[i], d,
      { color: rows[i].on ? rows[i].color : COL.off, width: (rows[i].on ? 2 : 1.4) * d, glow: rows[i].on && this.glow ? 5 * d : 0, grid: 20 * d });
    if (S && n) { const T = S.T ||= { x: [0], y: [null] }; if (S.y === null) { T.x[0] = 0; T.y[0] = null; S.y = 0; } this._sweep(S.ctx, T, 0, this._stripBuf, n, STRIP_PX_S * S.d * SAMPLE, S.cv.width, { top: 0, h: S.cv.height }, S.d, { color: f.ecgLeads ? COL.hr : COL.off, width: 1.6 * S.d }); }
    this._labels(ctx, trW, d, B, rows, m, key, capRR, !!ctxE.pace?.captured);
    this._numbers(ctx, trW, numW, H, d, m, p);
  }

  /** The line of text above each trace: name, scale, then the rhythm, "not attached" or "apnoea". Drawn again only when one of them changes. */
  _labels(ctx, trW, d, B, rows, m, key, capRR, caught = false) {
    const rhythm = caught ? 'PACED' : m.rhythm || key, says = rows.map((r, i) => (!r.probe ? [tr('mon_off'), COL.text2] : i === 0 && key ? [rhythmName(rhythm), rhythm === 'NSR' || caught ? '#c9d6e2' : '#ff8b95'] : i === 3 && capRR === 0 ? [tr('mon_apnea'), '#ffb35c'] : null));   // sinus rhythm named by its rate (rhythmLabelKey)
    const k = [trW, B.key, B.lab, d, ...rows.map((r, i) => `${r.label}|${r.scale}|${r.on}|${r.probe}|${says[i]?.join()}`)].join('~'); if (k === this._textKey) return; this._textKey = k;
    const S = B.short, fs = S ? 9 : 11;
    rows.forEach((row, i) => {
      const { y, end } = B.rows[i]; let x = (S ? 5 : 8) * d;
      ctx.fillStyle = COL.bg; ctx.fillRect(0, y, trW, Math.min(B.lab, end - y)); ctx.fillRect(0, end, trW, B.line);   // wiped before the line is drawn, or it would whiten with every pass
      if (i < 3) { ctx.fillStyle = COL.line; ctx.fillRect(0, end, trW, B.line); }
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; const cy = y + B.lab / 2 + (S ? 0.5 : 1) * d;
      const say = (txt, font, color, gap) => { ctx.font = font; ctx.fillStyle = color; ctx.fillText(txt, x, cy); x += ctx.measureText(txt).width + gap * d; };
      say(row.label, `700 ${fs * d}px ${UI}`, row.on || row.probe ? row.color : COL.text2, 7);
      if (row.scale && row.probe) say(row.scale, `500 ${(fs - 1) * d}px ${UI}`, COL.text2, 9);
      if (says[i]) say(says[i][0], `600 ${(fs - 0.5) * d}px ${UI}`, says[i][1], 0);
    });
  }

  /** The numbers on the right. Drawn again only when a value, an alarm (which blinks twice a second) or the size changes. */
  _numbers(ctx, trW, numW, H, d, m, p) {
    const alarm = vitalAlarms(m, p.arrest.arrested), blink = Math.floor(this.t * 2) % 2 === 0, ibp = p.flags.aline;
    const nibpAge = p.nibp.t !== null && p.nibp.t !== undefined ? Math.max(0, Math.floor(p.t - p.nibp.t)) : null;
    const key = [trW, numW, H, d, m.hr, m.spo2, m.sbp, m.dbp, m.map, m.etco2, m.rr, m.temp?.toFixed(1), ibp, ibp ? '' : nibpAge, Object.values(alarm).some(Boolean) && blink, ...Object.values(alarm), tr('mon_hr')].join('~');
    if (key === this._numKey) return; this._numKey = key;
    ctx.fillStyle = COL.bg; ctx.fillRect(trW, 0, numW + 3 * d, H); ctx.fillStyle = COL.line; ctx.fillRect(trW, 0, Math.max(1, Math.round(d)), H);
    const x0 = trW + 1 * d, w = numW - 1 * d, gap = 2 * d, pad = 8 * d, tiles = [1.25, 1.05, 1.05, 1.05, 0.8], sum = 5.2; let y = 0;
    // one tile: on the left the name and, under it, what goes with it (the mean, the breathing rate, else the limits); on the right the number, as tall as the tile allows
    const tile = (k, { label, unit = '', color, big, under = [], lim = null, isAlarm }) => {
      const dim = big === null, hgt = (H * tiles[k]) / sum - gap, top = y + gap, right = x0 + w - pad, tight = hgt < 34 * d; big ??= '--';
      ctx.fillStyle = isAlarm ? (blink ? 'rgba(255,60,75,0.32)' : 'rgba(255,60,75,0.14)') : 'rgba(255,255,255,0.025)'; ctx.fillRect(x0 + gap, top, w - 2 * gap, hgt);
      if (isAlarm) { ctx.fillStyle = '#ff5d6c'; ctx.fillRect(x0 + gap, top, 3 * d, hgt); }
      ctx.textBaseline = 'top'; ctx.textAlign = 'left'; let left = 0;
      const say = (txt, size, weight, col, dy) => { ctx.font = `${weight} ${size * d}px ${UI}`; ctx.fillStyle = col; ctx.fillText(txt, x0 + pad, top + dy * d); left = Math.max(left, ctx.measureText(txt).width); };
      say(label, tight ? 9 : 10.5, 700, dim ? COL.text2 : color, tight ? 2 : 5);
      const lines = Math.max(0, Math.floor((hgt / d - 18) / 11.5)); (lim ? (lines > 1 ? lim : []) : under.filter(Boolean).slice(0, lines)).forEach((x, i) => say(x, 10, 600, dim ? '#3c4752' : COL.text2, 19 + i * 11.5));
      const fit = right - (x0 + pad) - left - 6 * d; let fs = Math.min(hgt * 0.78, 46 * d); ctx.font = `600 ${fs}px ${UI}`;
      const wide = ctx.measureText(big).width; if (wide > fit) fs = Math.max(11 * d, fs * fit / wide);
      const withUnit = unit && w > 118 * d && hgt / 2 - fs * 0.37 > 15 * d;     // the unit only where it stands clear of the number
      ctx.textAlign = 'right'; if (withUnit) { ctx.font = `500 ${9.5 * d}px ${UI}`; ctx.fillStyle = COL.text2; ctx.fillText(unit, right, top + 5 * d); }
      ctx.font = `600 ${fs}px ${UI}`; ctx.fillStyle = dim ? '#3c4752' : color; ctx.textBaseline = 'alphabetic'; ctx.fillText(big, right, top + hgt / 2 + fs * 0.36 + (withUnit ? 5 * d : 0));
      ctx.textAlign = 'left'; y += hgt + gap;
    };
    const n = (v) => (v == null ? null : String(v));
    tile(0, { label: tr('mon_hr'), unit: 'bpm', color: COL.hr, big: n(m.hr), lim: ['120', '50'], isAlarm: alarm.hr });
    tile(1, { label: tr('mon_spo2'), unit: '%', color: COL.spo2, big: n(m.spo2), lim: ['100', '90'], isAlarm: alarm.spo2 });
    tile(2, { label: ibp ? tr('mon_abp') : tr('mon_nibp'), unit: 'mmHg', color: ibp ? COL.abp : COL.nibp, big: m.sbp === null ? null : `${m.sbp}/${m.dbp}`,
      under: m.map === null ? [] : [`(${m.map})`, !ibp && nibpAge !== null ? `${Math.floor(nibpAge / 60)}:${String(nibpAge % 60).padStart(2, '0')}` : ''], isAlarm: alarm.map });
    tile(3, { label: tr('mon_etco2'), unit: 'mmHg', color: COL.co2, big: n(m.etco2), under: [m.rr !== null ? `${tr('mon_rr')} ${m.rr}` : ''], isAlarm: alarm.etco2 });
    tile(4, { label: tr('mon_temp'), unit: '°C', color: COL.temp, big: m.temp === null ? null : m.temp.toFixed(1) });
  }
}

/** Tiny WebAudio sound: pulse-oximeter beep (pitch follows SpO2) and a rhythm alarm. Created on first user gesture. */
export class MonitorSound {
  constructor() { this.ctx = null; this.on = false; this.lastAlarm = 0; }
  enable(v) { this.on = v; if (v && !this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; this.on = false; } } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  beep(spo2) { if (!this.on || !this.ctx) return; this.tone(spo2 == null ? 760 : 560 + clamp(spo2 - 70, 0, 30) * 12, 0.06, 0.05); }
  alarm(now) { if (!this.on || !this.ctx || now - this.lastAlarm < 2.0) return; this.lastAlarm = now; [0, 0.16, 0.32].forEach(dl => this.tone(1000, 0.1, 0.06, dl)); }
  tone(freq, dur, gain, delay = 0) {
    const a = this.ctx, o = a.createOscillator(), gnode = a.createGain(), t0 = a.currentTime + delay;
    o.type = 'sine'; o.frequency.value = freq; gnode.gain.setValueAtTime(0, t0); gnode.gain.linearRampToValueAtTime(gain, t0 + 0.005); gnode.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(gnode).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
}
