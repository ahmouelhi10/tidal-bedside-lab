// Patient monitor: synthesises ECG / pleth / arterial / capnography waveforms from engine state and draws them as a sweeping
// bedside monitor. Waveforms run in real time (not sim time) so fast-forward does not turn them into noise.
// Each row has a line of text (name, scale, rhythm) and, under it, a band of its own for the trace: nothing is ever drawn over a
// trace. The text and the numbers are drawn again only when they change; each frame wipes and draws the few pixels of the sweep.
import { t as tr, num, rhythmName } from './i18n.js';
import { vitalAlarms, FLASH_HZ, ALARM_COLOR } from './vitals-strip.js';
import { forms } from './ecg12-trace.js';
import { breathTiming } from './breathing.js';

const TAU = Math.PI * 2;
// Same vital-sign colours as the --v-* tokens in styles.css. Numerics use the system UI font with tabular figures, like current monitors.
const COL = { hr: '#3ee08f', spo2: '#4cd7ff', abp: '#ff5d6c', nibp: '#f2f5f8', co2: '#ffd23d', temp: '#ff8fd0', off: '#2b3540', bg: '#04070a', grid: 'rgba(120,160,190,0.07)', line: 'rgba(255,255,255,0.07)', text2: '#8c99a6' };
const UI = '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
const g = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Small deterministic-per-instance PRNG for display noise only (never feeds the engine). */
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class EcgGen {
  constructor() { this.rnd = mulberry(7); this.strength = 1; this.t = 0; this.lastR = -1; this.nextR = 0.3; this.rBeat = false; this.nBeat = 0; this.form = this.nextForm = this.pr = this.nextPr = null; this.v = this.gap = 0; }
  /** returns mV-like value; sets this.rBeat true for the sample at which an R wave occurs.
   *  c: what clinical.js ecg12() says of the patient, plus what only the bedside sees (CPR, a shock, a convulsion). */
  step(dt, c) {
    this.t += dt; this.rBeat = false; this.strength = 1; const rnd = this.rnd; let v = 0, spike = 0;
    if (c !== this._cx) { this._cx = c; this.F = forms(c); this.bigem = (c.x || []).includes('bigeminy'); }   // the waves of the printed sheet, read in lead II (ecg12-trace.js)
    const F = this.F, key = c.rhythm, rr = F.rr, caught = F.paced;   // caught: every spike of the pacer starts a beat
    const atria = key === 'AV_BLOCK3' || (caught && !!key?.startsWith('AV_BLOCK'));   // the atria beat on, at their own rate, with nothing coming down
    const hasP = key !== 'AF' && key !== 'SVT' && key !== 'FLUTTER', wen = key === 'AV_BLOCK2W' && !caught ? F.wen : null;
    /** one beat, x seconds after its R wave: its QRS, its T wave and, before it, its own P wave. f, pr: its form and its PR, where they are not the rhythm's own */
    const beat = (x, f, pr) => (x < -0.5 || x > 1 ? 0 : F.beat('II', x, f ?? F.form) + (hasP && (f ?? F.form) === 'narrow' ? F.p('II', x + (pr ?? F.pr)) : 0));
    if (key === 'VF') {
      v = F.fib('II', this.t);
    } else if (key === 'TORSADES') {
      v = F.torsades('II', this.t);
      if (!this._vtLast || this.t - this._vtLast > 1 / 4.2) { this._vtLast = this.t; this.rBeat = true; }
    } else if (key === 'ASYSTOLE' || !key) {
      v = 0.02 * Math.sin(this.t * 0.9) + 0.015 * (rnd() - 0.5);
    } else {
      // fibrillation, torsades and a flat line have no beats of this clock: a heart that beats after them starts afresh, it does not make up for every beat it missed
      if (this.t - this.nextR > 0.1) { this.lastR = this.t - 2; this.nextR = this.t + 0.4; }
      if (this.t >= this.nextR) {
        const before = this.nextR - this.lastR;
        this.lastR = this.nextR; this.rBeat = true; this.nBeat++;
        const pvc = this.bigem && this.nBeat % 2 === 1;              // ventricular bigeminy: every other beat an extrasystole, wide and without a P wave
        const jitter = key === 'AF' ? (rnd() - 0.5) * 0.7 * rr : 0, i = this.nBeat % 3, j = (i + 1) % 3;   // Wenckebach: this beat is the i-th of its three, the next one the j-th
        // bigeminy: the extrasystole comes early and the pause after it makes the time up, so the pair takes two ordinary beats. Wenckebach: the next
        // beat follows the next P wave, or after the third the one after it, by its own PR
        this.nextR = this.lastR + Math.max(0.2, wen ? (j ? 1 : 2) * wen.pp + wen.pr[j] - wen.pr[i] : this.bigem ? (pvc ? 1.22 : 0.78) * rr : rr + jitter);
        this.form = pvc ? 'pvc' : F.form; this.nextForm = this.bigem && !pvc ? 'pvc' : null; this.pr = this.nextPr; this.nextPr = wen ? wen.pr[j] : null;
        // how strong the pulse of this beat is: an extrasystole ejects little; in atrial fibrillation it follows the filling time before it
        this.strength = pvc ? 0.3 : key === 'AF' ? clamp(0.35 + 0.65 * before / rr, 0.5, 1.15) : 1;
      }
      const tau = this.t - this.lastR - QRS_AT, tn = this.t - this.nextR - QRS_AT;   // the R wave peaks a moment after the beat starts, so its Q and its upstroke are drawn too
      v = beat(tau, this.form, this.pr) + beat(tn, this.nextForm, this.nextPr);   // the beat that has been, and the one on its way in
      if (caught && tn >= -0.1 && tn < -0.1 + 2 * dt) spike = SPIKE; // capture: a spike, and the wide beat it starts
      if (wen && this.nBeat % 3 === 2) v += F.p('II', tau - wen.pp + wen.pr[2]);   // the fourth P wave, which nothing follows
      if (key === 'AV_BLOCK2') v += F.p('II', tau - rr / 2 + F.pr);  // the blocked P wave, half way between two conducted ones: the P waves are regular
      if (atria) v += F.p('II', (this.t % F.pFree) - 0.2);          // the atria keep their own rate, as on the printed sheet
      if (key === 'FLUTTER') v += F.saw('II', ((tau / F.flutterS + 0.35) % 1 + 1) % 1);   // saw teeth at about 300/min, a whole number of them to each beat, so they stand still under the QRS
      if (key === 'AF') v += F.af('II', this.t) + 0.03 * (rnd() - 0.5);
      if (F.sine) v = F.melt('II', v, (this.t - this.lastR) / rr);   // pre-terminal sine wave
    }
    if (c.pace && !caught) { const k = dt * c.pace.rate / 60; this.sp = ((this.sp || 0) + k) % 1; if (this.sp < 2 * k) spike = SPIKE; }   // the current is too low: the spikes go by and no beat follows them
    // a new rhythm takes the line over from where it is, within a tenth of a second: a step up or down in one sample looks like a pacing spike
    const now = key + F.form; if (now !== this._was) { if (this._was) this.gap = this.v - v; this._was = now; }
    this.gap *= Math.exp(-dt / 0.06); this.v = v += this.gap; v += spike;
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
/** The alveolar plateau climbs by this share of the end-tidal value every second in a healthy ventilated adult (REF babik2012: 0.010-0.0135),
 *  and by this much more for each second that a narrowed airway adds to the emptying of the lung: design, set so that ordinary
 *  airway disease lands in the 0.024-0.062 that paper gives and the worst bronchospasm near its steepest patients (about 0.17). */
const PLATEAU = 0.0135, PLATEAU_SLOW = 0.12;
/** How fast the trace can move, 10 to 90 %: what a sidestream capnograph needs by itself (s; the gas modules of anaesthesia monitors are sold
 *  with 0.24 to 0.26), and on the way up the time alveolar gas takes to push that of the airways out, as a share of the emptying time of
 *  the lung. Both design. LN9: an exponential goes from 10 to 90 % in ln 9 time constants. */
const SENSOR_S = 0.26, FRONT = 0.4, LN9 = Math.log(9);
/** One breath of the capnogram as a share of the end-tidal value, exactly 1 at the end of expiration, so the top of the trace is the
 *  number beside it. ph: 0..1 through the breath, from the moment the patient breathes in. b: the breath as the engine describes it
 *  (mechanics.js breathShape: tTot, tau, slow, vdFrac) and the share of it spent breathing in (iFrac).
 *  Phase 0: fresh gas washes the sensor. I: the dead space comes back first, with no CO2 in it. II: alveolar gas arrives. III: the plateau.
 *  When something narrows the airway - bronchospasm, secretions, a bronchoscope in the tube - the plateau tilts, the upstroke leans over a
 *  little (in acute asthma it hardly changes, REF nikhisamuddin2009), and the angle between them opens into the shark fin. */
export function co2Wave(ph, { tTot = 5, tau = 0.35, slow = 0, vdFrac = 0.3, iFrac = 1 / 3 } = {}) {
  const s = (((ph % 1) + 1) % 1) * tTot, ti = iFrac * tTot, te = tTot - ti; if (s < ti) return Math.exp(-s * LN9 / SENSOR_S);
  const dead = Math.min(tau * vdFrac, 0.3 * te), e = s - ti - dead, E = te - dead; if (e < 0) return 0;      // seconds since alveolar gas reached the sensor, of E
  const climb = Math.hypot(SENSOR_S, FRONT * tau) / LN9, up = (x) => 1 - Math.exp(-x / climb);
  return up(e) / up(E) * (1 - Math.min(0.5, (PLATEAU + PLATEAU_SLOW * slow) * E) * (1 - e / E));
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

  /** Advance waveform time by realDt (s) and draw. p: Patient. ecg: what clinical.js ecg12() says of this patient; the printed
   *  12-lead sheet reads the same description, so the screen and the paper cannot show two different hearts. Without it the
   *  trace still has the rhythm, but no ST shift and no drug QT. breath: what mechanics.js breathShape() says of the lung, which the
   *  ventilator's curves are drawn from too, and which breath the chest on screen is taking (cycles, scene.js breathNow), so that
   *  the CO2 falls as the chest rises. Without it the trace breathes at the engine's rate, with a healthy lung's shape. */
  update(realDt, p, ecg = null, breath = null) {
    // what this patient shows at the bedside: the physiology, or, in an infectiology ward case, the patient of the ward
    // chart (engine/patient.js `bedside`). The traces are drawn from the same description as the numbers in the boxes.
    const bs = p.bedside ?? { hr: p.circ.hr, sbp: p.circ.sbp, dbp: p.circ.dbp, map: p.circ.mapArt, sao2: p.resp.sao2, spo2: p.resp.spo2, rr: p.resp.rr, etco2: p.capno ?? p.resp.etco2, temp: p.therm?.tc, chart: false };
    const now = p.monitor.hrNow ?? p.monitor.hr ?? bs.hr;
    ecg ??= { rhythm: p.arrest.key, rate: Math.round(now), morph: p.lytes?.ecg?.(), pace: p.crises?.pacing(now) ?? null, vfAmp: p.arrest.vfAmp };
    const measure = !this._ro || this._boxed; this._boxed = false;             // a canvas is measured when its box changed, not every frame (it costs the browser a layout)
    this.resize(measure); const ctx = this.ctx, W = this.cv.width, H = this.cv.height, d = this.dpr, S = this._stripSize(measure);
    const m = p.monitor, f = p.flags, arrested = p.arrest.arrested, key = f.ecgLeads ? p.arrest.key : null;
    const numW = Math.floor(W * (H / d < 150 || W / d < 330 ? 0.36 : 0.32)), trW = W - numW - Math.round(2 * d), B = rowBands(H, d, [f.ecgLeads, f.spo2Probe, f.aline, f.capnography].map(Boolean));
    if (B.key !== this._rowsKey) { this._rowsKey = B.key; this.trace.x = [0, 0, 0, 0]; this.trace.y = [null, null, null, null]; this._textKey = null; ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, trW, H); }   // a sensor was attached or came off: new rows, a fresh sweep
    const n = Math.min(24, Math.round(clamp(realDt, 0, 0.1) / SAMPLE + (this._rest || 0))); this._rest = clamp(realDt, 0, 0.1) / SAMPLE + (this._rest || 0) - n;   // whole samples; what is left waits for the next frame
    const cprHz = p.cpr.stats && p.cpr.stats.lastAge < 1.5 && p.cpr.stats.rate > 0 && arrested ? p.cpr.stats.rate / 60 : 0;
    const perf = p.arrest.info.perfusing && bs.sbp > 40, sbp = bs.sbp, dbp = bs.dbp, rr = 60 / clamp(bs.hr || 70, 30, 250), etco2 = bs.etco2;   // what the capnograph at the tube reads: the lung's, or, with the tube in the oesophagus, the stomach's
    // capnography breath rate. After an apnoea no CO2 reaches the sensor until a breath has gone in: in 30:2 the first one can be 15 s away
    const capRR = bs.rr > 0.5 ? bs.rr : 0; if (!capRR) this._noBreath = true;
    // the breath follows the chest: the distance to it is spread over this frame's samples; a long way behind means another patient or another breath, so it goes straight there
    const br = { tTot: 60 / (capRR || 12), iFrac: breathTiming(p).ti, ...breath }, behind = br.cycles == null ? null : (((br.cycles - this.breathPhase) % 1) + 1) % 1;
    if (behind > 0.5) this.breathPhase = br.cycles % 1;
    const breathStep = behind === null ? SAMPLE * capRR / 60 : behind > 0.5 || !n ? 0 : behind / n;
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
    const ctxE = { ...ecg, cprHz, cprAmp: 0.55, shock: 0, seizure: p.crises?.seizure && !p.drugs.effects({ inArrest: arrested }).paralyzed };
    const cprK = clamp(p.cpr.flow * 2.2, 0.15, 1), amp = perf ? clamp((sbp - dbp) / 40, 0.25, 1.3) : 0, [E, P, A, C] = this.buf;
    const put = (i, v) => B.rows[i].top + B.rows[i].h * clamp(v, 0.02, 0.98);      // 0 = top of the band, 1 = its foot
    for (let k = 0; k < n; k++) {
      this.t += SAMPLE; this.shock = Math.max(0, this.shock - SAMPLE); ctxE.shock = this.shock;
      const e = this.ecg.step(SAMPLE, ctxE);
      if (this.ecg.rBeat) { this.pulses.push({ t: this.t + QRS_AT + 0.18, a: this.ecg.strength }); if (this.onBeat && (f.ecgLeads ? perf || key === 'PEA' : f.spo2Probe && perf)) this.onBeat(m.spo2); }   // the pulse reaches the finger and the wrist about 0.2 s after the R wave
      const pulse = perf ? pulseWave(this.pulses, this.t, rr, this._range) : 0, press = cprHz > 0 ? cprK * clamp(pulseWave(this.compressions, this.t, 0.55), 0, 1) : 0;
      this.breathPhase = (this.breathPhase + breathStep) % 1; if (capRR && this.breathPhase > br.iFrac / 2 && this.breathPhase < br.iFrac) this._noBreath = false;
      const abp = perf ? dbp + pulse * (sbp - dbp) : arrested ? Math.max(5, dbp) + press * Math.max(0, sbp - dbp) : 0, co2 = capRR && !this._noBreath ? co2Wave(this.breathPhase, br) * etco2 : 0;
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
    const alarm = vitalAlarms(m, p.arrest.arrested), ibp = p.flags.aline;
    // each priority flashes at its own rate (FLASH_HZ, from IEC 60601-1-8): a square blink, so half of each period is lit
    const blink = (pri) => !!pri && Math.floor(this.t * 2 * FLASH_HZ[pri]) % 2 === 0;
    const nibpAge = p.nibp.t !== null && p.nibp.t !== undefined ? Math.max(0, Math.floor(p.t - p.nibp.t)) : null;
    const key = [trW, numW, H, d, m.hr, m.spo2, m.sbp, m.dbp, m.map, m.etco2, m.rr, m.temp?.toFixed(1), ibp, ibp ? '' : nibpAge, ...Object.values(alarm), ...Object.values(alarm).map(blink), tr('mon_hr')].join('~');
    if (key === this._numKey) return; this._numKey = key;
    ctx.fillStyle = COL.bg; ctx.fillRect(trW, 0, numW + 3 * d, H); ctx.fillStyle = COL.line; ctx.fillRect(trW, 0, Math.max(1, Math.round(d)), H);
    const x0 = trW + 1 * d, w = numW - 1 * d, gap = 2 * d, pad = 8 * d, tiles = [1.25, 1.05, 1.05, 1.05, 0.8], sum = 5.2; let y = 0;
    // one tile: on the left the name and, under it, what goes with it (the mean, the breathing rate, else the limits); on the right the number, as tall as the tile allows
    const tile = (k, { label, unit = '', color, big, under = [], lim = null, isAlarm }) => {
      const dim = big === null, hgt = (H * tiles[k]) / sum - gap, top = y + gap, right = x0 + w - pad, tight = hgt < 34 * d; big ??= '--';
      const wash = isAlarm === 'high' ? ['rgba(255,60,75,0.32)', 'rgba(255,60,75,0.14)'] : ['rgba(255,178,31,0.30)', 'rgba(255,178,31,0.10)'];
      ctx.fillStyle = isAlarm ? wash[blink(isAlarm) ? 0 : 1] : 'rgba(255,255,255,0.025)'; ctx.fillRect(x0 + gap, top, w - 2 * gap, hgt);
      if (isAlarm) { ctx.fillStyle = ALARM_COLOR[isAlarm]; ctx.fillRect(x0 + gap, top, 3 * d, hgt); }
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
    tile(4, { label: tr('mon_temp'), unit: '°C', color: COL.temp, big: m.temp === null ? null : num(m.temp, 1) });
  }
}

/** One burst of an alarm, with the shape IEC 60601-1-8 gives its priority. The lengths are those measured on the signals
 *  published with the standard (Ferreira et al., PLoS One 2023;18(2):e0281680, from the IEC 60601-1-8:2020 supporting
 *  documentation): a high-priority burst is two identical blocks of five 50 ms pulses, 190 ms apart, 1110 ms in all, on
 *  440 Hz with its first five harmonics; a medium-priority burst is 595 ms of 155 ms pulses an octave below (three of
 *  them fit it exactly). The rhythm inside a block is the standard's uneven one, three pulses then two; the gaps that
 *  carry it (42 ms, and 84 ms at the pause) are chosen to add up to the published lengths, which the test checks.
 *  Returns [{ at, dur, freqs, ramp }] in seconds from the start of the burst. */
export function alarmBurst(priority = 'high') {
  const high = priority !== 'medium';
  const dur = high ? 0.05 : 0.155, ramp = high ? 0.005 : 0.01, base = high ? 440 : 220;
  const freqs = [1, 2, 3, 4, 5].map(k => base * k), at = [];
  if (high) for (const b0 of [0, 0.65]) { let t = b0; for (let i = 0; i < 5; i++) { at.push(t); t += dur + (i === 2 ? 0.084 : 0.042); } }
  else { let t = 0; for (let i = 0; i < 3; i++) { at.push(t); t += dur + 0.065; } }
  return at.map(a => ({ at: +a.toFixed(4), dur, freqs, ramp }));
}
/** How often a burst is repeated while the condition lasts: a high-priority alarm keeps asking, a medium one says it and
 *  waits (design; the standard sets the burst, not how often a monitor repeats it). */
export const ALARM_REPEAT_S = Object.freeze({ high: 2.5, medium: 12 });

/** Tiny WebAudio sound: pulse-oximeter beep (pitch follows SpO2) and the alarm bursts above. Created on first user gesture. */
export class MonitorSound {
  constructor() { this.ctx = null; this.on = false; this.lastAlarm = { high: -1e9, medium: -1e9 }; }
  enable(v) { this.on = v; if (v && !this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; this.on = false; } } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  beep(spo2) { if (!this.on || !this.ctx) return; this.tone(spo2 == null ? 760 : 560 + clamp(spo2 - 70, 0, 30) * 12, 0.06, 0.05); }
  /** Sound the worst thing the monitor has to say. A high-priority burst also resets the medium clock: while the heart
   *  has stopped, the learner is not told about the carbon dioxide on top of it. */
  alarm(now, priority = 'high') {
    if (!this.on || !this.ctx || !ALARM_REPEAT_S[priority]) return;
    if (now - this.lastAlarm[priority] < ALARM_REPEAT_S[priority]) return;
    this.lastAlarm[priority] = now; if (priority === 'high') this.lastAlarm.medium = now;
    for (const b of alarmBurst(priority)) this.tone(b.freqs, b.dur, 0.055, b.at, b.ramp);
  }
  /** freq: one frequency, or the harmonics of a pulse, which are played as one wave of equal partials. */
  tone(freq, dur, gain, delay = 0, ramp = 0.005) {
    const a = this.ctx, o = a.createOscillator(), gnode = a.createGain(), t0 = a.currentTime + delay;
    if (Array.isArray(freq)) { o.setPeriodicWave(this._wave(freq.length)); o.frequency.value = freq[0]; } else { o.type = 'sine'; o.frequency.value = freq; }
    gnode.gain.setValueAtTime(0, t0); gnode.gain.linearRampToValueAtTime(gain, t0 + ramp); gnode.gain.setValueAtTime(gain, t0 + Math.max(ramp, dur - ramp)); gnode.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(gnode).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  /** n partials of equal weight: the five components the standard's pulses are built from. */
  _wave(n) {
    const w = (this._waves ||= {}); if (w[n]) return w[n];
    const real = new Float32Array(n + 1), imag = new Float32Array(n + 1);
    for (let k = 1; k <= n; k++) imag[k] = 1 / n;
    return (w[n] = this.ctx.createPeriodicWave(real, imag, { disableNormalization: false }));
  }
}
