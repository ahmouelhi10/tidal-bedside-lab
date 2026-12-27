// The capnogram on the bedside monitor (src/web/monitor.js co2Wave, fed by src/engine/mechanics.js breathShape and the
// inspiratory share of src/web/breathing.js). The trace is read the way a clinician reads it off the screen: the slope of the
// alveolar plateau, the angle between the upstroke and that plateau, and when the trace is at zero. The bands come from
// measurements in patients (REF babik2012 ventilated adults, REF nikhisamuddin2009 acute asthma breathing alone, REF askanazi1979
// the share of the breath spent breathing in, REF tobin1983 that this share falls in obstruction) and never from the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Patient } from '../src/engine/patient.js';
import { SCENARIOS } from '../src/engine/scenarios.js';
import { ecg12 } from '../src/engine/clinical.js';
import { breathShape } from '../src/engine/mechanics.js';
import { co2Wave, rowBands, co2Scale, Monitor } from '../src/web/monitor.js';
import { breathTiming } from '../src/web/breathing.js';
import { mk } from './helpers/bots.js';

globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };
const ATTACH = { ecgLeads: true, spo2Probe: true, nibp: true, capnography: true };

/** An anaesthetised, paralysed, intubated adult on volume control, through the public dispatch API. */
function ventilated(spec = {}, rate = 12, set = {}) {
  const p = mk(spec); p.dispatch({ type: 'monitor.attach', items: ATTACH });
  p.dispatch({ type: 'iv.access' });
  p.dispatch({ type: 'drug.bolus', drug: 'propofol', amount: Math.round(2.5 * p.body.lbm) });
  p.dispatch({ type: 'drug.bolus', drug: 'rocuronium', amount: Math.round(1.2 * p.body.ibw) });
  for (let i = 0; i < 6 && !p.airway.intubated; i++) { p.run(30); p.dispatch({ type: 'airway.intubate' }); }
  for (let i = 0; i < 180 && !p.airway.intubated; i++) p.run(1);          // a heavy patient takes longer to intubate
  assert.ok(p.airway.intubated, 'intubated');
  p.dispatch({ type: 'vent.set', settings: { mode: 'ctrl', rate, vt: Math.round(7 * p.body.pbw), fio2: 0.5, peep: 5, ...set } });
  p.run(60); return p;
}
/** The breath as the render loop hands it to the monitor (main.js breathOf, without the scene's clock). */
const shape = (p) => ({ ...breathShape(p), iFrac: breathTiming(p).ti });
const parts = (b) => { const ti = b.iFrac * b.tTot, te = b.tTot - ti; return { ti, te, dead: Math.min(b.tau * b.vdFrac, 0.3 * te) }; };
/** Slope of the alveolar plateau as a share of the end-tidal value per second: least squares over the last 60 % of expiration,
 *  the way Babik 2012 normalises it (its figures are slopes of the CO2 signal divided by its own mean expired value). */
function plateauSlope(b) {
  const { ti, te } = parts(b), from = ti + 0.4 * te, N = 400;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < N; i++) { const s = from + (i + 0.5) / N * 0.6 * te * 0.999, y = co2Wave(s / b.tTot, b); sx += s; sy += y; sxx += s * s; sxy += s * y; }
  return (N * sxy - sx * sy) / (N * sxx - sx * sx);
}
/** The two slopes Nik Hisamuddin measured on the paper: phase II over the first 0.25 s above 4 mmHg, phase III over the 0.5 s
 *  ending 0.25 s before expiration ends. Returned as shares of the end-tidal value per second. */
function nik(b, et) {
  const { ti, te } = parts(b), y = (s) => co2Wave((ti + s) / b.tTot, b);
  let s0 = 0; while (y(s0) * et < 4 && s0 < te) s0 += 0.001;
  return { two: (y(s0 + 0.25) - y(s0)) / 0.25, three: (y(te - 0.25) - y(te - 0.75)) / 0.5 };
}

test('healthy ventilated adults: the plateau climbs as slowly as it does in patients, whatever the body and the rate', () => {
  // Babik 2012, mean (SE) of the phase III slope in time, divided by the mean expired CO2: 0.0135 /s at PEEP 3, 0.010 at PEEP 9,
  // SE about 0.001 with n = 29. Mean +/- 2 SD over that range is roughly 0.003-0.024 /s; none of our patients may leave it.
  for (const spec of [{}, { sex: 'F', heightCm: 160, weightKg: 55 }, { heightCm: 205, weightKg: 95 }, { sex: 'F', heightCm: 145, weightKg: 40 }, { weightKg: 150 }, { age: 82 }])
    for (const rate of [6, 12, 20]) {
      const p = ventilated(spec, rate), s = plateauSlope(shape(p));
      assert.ok(s > 0.003 && s < 0.024, `${JSON.stringify(spec)} at ${rate}/min: ${s.toFixed(4)} of the end-tidal value per second`);
    }
  const alone = mk(); alone.dispatch({ type: 'monitor.attach', items: ATTACH }); alone.run(30);
  assert.ok(alone.resp.rr > 8, 'breathing for themself');
  const s = plateauSlope(shape(alone)); assert.ok(s > 0.003 && s < 0.024, `breathing alone: ${s.toFixed(4)} /s`);
});

test('a narrowed airway tilts the plateau, by as much as it is narrowed, and never beyond the steepest patients', () => {
  // Babik 2012: groups with airway disease 0.024-0.062 /s, single patients up to about 0.17 /s (~6.5 mmHg/s)
  const at = (br) => { const p = ventilated({}, 12); p.crises.br = br; return plateauSlope(shape(p)); };
  const line = [0, 0.15, 0.3, 0.5, 0.75, 1].map(at);
  line.forEach((s, i) => { if (i) assert.ok(s > line[i - 1], `bronchospasm only steepens the plateau (${line.map(v => v.toFixed(3))})`); });
  assert.ok(at(0.3) > 0.024 && at(0.3) < 0.062, `ordinary airway disease: ${at(0.3).toFixed(3)} /s is a published group mean`);
  assert.ok(line.at(-1) > 0.062 && line.at(-1) < 0.18, `the worst bronchospasm: ${line.at(-1).toFixed(3)} /s, near the steepest patient published`);
  const sec = ventilated(); sec.tube.secr.trachea = 0.8;
  assert.ok(plateauSlope(shape(sec)) > 0.024, 'thick secretions in the tube tilt it too');
  const scope = ventilated(); scope.tube.scopeIn = true;
  assert.ok(plateauSlope(shape(scope)) > plateauSlope(shape(ventilated())) * 1.3, 'so does a bronchoscope down the tube');
});

test('the upstroke barely leans over when the airway narrows, as it fails to in asthma', () => {
  // Nik Hisamuddin 2009: from arrival to discharge the phase II slope hardly moved (2.61 -> 2.74 graph units, p = 0.35) while
  // phase III halved. Dos Santos Rocha 2019 (rabbits, airway resistance +55 %): phase III +37 %, phase II -10 % (SD 3).
  const p = ventilated(), b0 = shape(p), b1 = { ...b0, tau: 1.55 * b0.tau, slow: b0.slow + 0.55 * b0.tau };
  const a = nik(b0, p.resp.etco2), c = nik(b1, p.resp.etco2);
  const up = c.two / a.two - 1, plateau = c.three / a.three - 1;
  assert.ok(up > -0.19 && up < 0, `+55 % resistance moves the upstroke by ${(100 * up).toFixed(0)} %, published -10 % (SD 3)`);
  assert.ok(plateau > 0.3, `while the plateau steepens by ${(100 * plateau).toFixed(0)} %, published +37 %`);
  // and the whole shape of an attack: the two slopes of a severe attack are in the published ratio
  const asthma = ventilated(); asthma.crises.br = 0.75; const q = nik(shape(asthma), asthma.resp.etco2);
  assert.ok(q.three / q.two > 0.06 && q.three / q.two < 0.26, `severe attack: plateau/upstroke ${(q.three / q.two).toFixed(3)}, published 0.169 on arrival and 0.084 treated`);
});

test('nothing while the breath goes in, exactly the end-tidal value at the end of it, and never a step backwards', () => {
  for (const [name, b] of [['healthy', shape(ventilated())], ['bronchospasm', (() => { const p = ventilated(); p.crises.br = 1; return shape(p); })()], ['defaults', undefined]]) {
    const q = b ?? { tTot: 5, tau: 0.35, slow: 0, vdFrac: 0.3, iFrac: 1 / 3 };
    // fresh gas washes the sensor as the breath goes in: the trace is down within the time the capnograph itself needs, and stays there
    assert.ok(co2Wave(0.4 / q.tTot, b) < 0.1, `${name}: the fall takes no longer than the capnograph does (${co2Wave(0.4 / q.tTot, b).toFixed(3)} of the end-tidal value after 0.4 s)`);
    for (let ph = 0.6 / q.tTot; ph < q.iFrac * 0.98; ph += 0.005) assert.ok(co2Wave(ph, b) < 0.01, `${name}: the trace is at zero while the breath goes in (${ph.toFixed(3)})`);
    assert.ok(Math.abs(co2Wave(0.9999, b) - 1) < 0.005, `${name}: the top of the trace is the number beside it`);
    let up = -1; for (let ph = q.iFrac; ph < 1; ph += 0.002) { const v = co2Wave(ph, b); assert.ok(v >= up - 1e-5 && v <= 1.001, `${name}: never falls during expiration (${ph.toFixed(3)})`); up = v; }
    assert.equal(co2Wave(1.25, b), co2Wave(0.25, b), `${name}: one breath repeats`);
  }
  const p = ventilated(); p.crises.br = 1;
  assert.ok(co2Wave(0.44, shape(p)) < 0.4 * co2Wave(0.44, shape(ventilated())), 'the shark fin is still climbing where a healthy trace has levelled off');
});

test('the breath goes in during the share of it that patients spend breathing in', () => {
  // Askanazi 1979: TI/TTOT 0.40-0.46 in acutely ill adults breathing for themselves. REF tobin1983: less with a narrowed airway.
  const alone = mk(); alone.run(30);
  const ti = breathTiming(alone).ti; assert.ok(ti >= 0.40 && ti <= 0.46, `breathing alone: ${ti.toFixed(2)} of the breath`);
  const tight = mk(); tight.run(30); tight.crises.br = 0.8;              // the crises module drives br, so it is set on the patient as it stands
  assert.ok(breathTiming(tight).ti < ti, 'a narrowed airway shortens it');
  assert.ok(Math.abs(breathTiming(ventilated()).ti - 1 / 3) < 1e-9, 'the ventilator breathes at its set 1:2');
});

/** The capnogram as it reaches the glass: one frame at a time through the real Monitor, onto a canvas that only remembers the
 *  points. Returns the trace in (x px, CO2 mmHg) and how many pixels a second is worth. */
function drawn(p, [w, h, dpr], secs = 14) {
  const calls = [], ctx = new Proxy({ measureText: (s) => ({ width: String(s).length * 6 }) }, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push([k, ...a]); }), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.window = { devicePixelRatio: dpr }; globalThis.matchMedia = () => ({ matches: false });
  const cv = { width: 0, height: 0, clientWidth: w, clientHeight: h, getContext: () => ctx, animate() {} };
  const m = new Monitor(cv), frame = () => m.update(1 / 60, p, ecg12(p), shape(p));
  frame();
  const W = cv.width, H = cv.height, d = m.dpr, numW = Math.floor(W * (H / d < 150 || W / d < 330 ? 0.36 : 0.32));
  const trW = W - numW - Math.round(2 * d), row = rowBands(H, d, [true, true, false, true]).rows[3], top = co2Scale(p.resp.etco2);
  const pts = []; let wrap = 0, last = 0;
  calls.length = 0;
  for (let i = 0; i < secs * 60; i++) {
    frame();
    for (const c of calls) if ((c[0] === 'moveTo' || c[0] === 'lineTo') && c[2] >= row.top - 1 && c[2] <= row.end + 1) {
      if (c[1] < last - trW / 2) wrap++; last = c[1];
      pts.push([c[1] + wrap * trW, (0.94 - (c[2] - row.top) / row.h) * top / 0.9]);
    }
    calls.length = 0;
  }
  return { pts, pps: trW / 15 };          // SWEEP_CO2_S: fifteen seconds across the trace
}
/** The angle between the upstroke and the plateau, measured on the drawn trace with a protractor, as it is defined on paper. */
function alphaAngle({ pts, pps }, p) {
  const et = p.resp.etco2, te = (60 / p.resp.rr) * (1 - breathTiming(p).ti);
  let k = Math.floor(pts.length / 3);                                        // a whole breath in the middle of the strip
  while (pts[k][1] > 0.1 * et) k++; while (pts[k][1] < 0.25 * et) k++;
  const a = pts[k]; while (pts[k][1] < 0.75 * et) k++; const b = pts[k];
  let e = k; while (pts[e + 1][1] >= pts[e][1] - 0.2) e++;                   // the end of expiration: where it drops away
  const P = pts.slice(k, e + 1).filter(q => q[0] >= pts[e][0] - 0.6 * te * pps);
  const mx = P.reduce((s, q) => s + q[0], 0) / P.length, my = P.reduce((s, q) => s + q[1], 0) / P.length;
  const slope = P.reduce((s, q) => s + (q[0] - mx) * (q[1] - my), 0) / P.reduce((s, q) => s + (q[0] - mx) ** 2, 0);
  return 180 - (Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan(slope)) * 180 / Math.PI;
}
/** A canvas that remembers nothing, for the tests that read the monitor's own numbers instead of the drawing. */
const blind = (w = 418, h = 261) => ({ width: 0, height: 0, clientWidth: w, clientHeight: h, animate() {},
  getContext: () => new Proxy({ measureText: () => ({ width: 6 }) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true }) });
/** Frames of the real render loop: the engine steps in its own 0.1 s, the monitor is drawn every frame, as main.js does it. */
function frames(p, m, n, dt, breath, each = null) { let acc = p._acc || 0;
  for (let i = 0; i < n; i++) { acc += dt; while (acc >= 0.1 - 1e-9) { p.run(0.1); acc -= 0.1; } m.update(dt, p, ecg12(p), breath(i)); each?.(i); }
  p._acc = acc;
}
const SIZES = { desktop: [418, 261, 1], 'a sharp desktop': [418, 261, 2], laptop: [358, 223, 1.25], '1024 px': [347, 216, 1], 'the small pane': [218, 136, 1.25], 'the phone full screen': [366, 229, 3] };

test('on the glass the angle between the upstroke and the plateau is the one a clinician is taught to see', () => {
  // About 108 degrees on a manufacturer's reference card for a normal capnogram; it opens as the airway narrows, and in acute
  // asthma it was 134 degrees on arrival and 123 after treatment (REF nikhisamuddin2009). The trace is measured as drawn, so a
  // small monitor and a sharp one must teach the same shape.
  for (const [name, size] of Object.entries(SIZES)) {
    const healthy = alphaAngle(drawn(ventilated(), size), ventilated());
    assert.ok(healthy > 95 && healthy < 112, `${name}: a healthy trace draws ${healthy.toFixed(0)} degrees`);
  }
  const size = SIZES.desktop, open = [0, 0.3, 0.6, 1].map(br => { const p = ventilated(); p.crises.br = br; return alphaAngle(drawn(p, size), p); });
  open.forEach((v, i) => { if (i) assert.ok(v > open[i - 1] + 4, `the angle opens with the obstruction (${open.map(x => x.toFixed(0))})`); });
  assert.ok(open[1] > 105 && open[1] < 125, `moderate bronchospasm draws ${open[1].toFixed(0)} degrees`);
  assert.ok(open.at(-1) > 140, `the worst draws a shark fin at ${open.at(-1).toFixed(0)} degrees`);
});

test('the trace keeps to the chest: the same breath, after a change of patient, a stall and a fast-forward', () => {
  const p = ventilated({}, 12);
  globalThis.window = { devicePixelRatio: 1 }; globalThis.matchMedia = () => ({ matches: false });
  const m = new Monitor(blind());
  // the scene's clock, as scene.js keeps it: the breath the chest on screen is taking
  let cycles = 0; const run = (dt, q, n) => frames(q, m, n, dt, () => { cycles += dt * q.resp.rr / 60; return { ...shape(q), cycles }; });
  const apart = () => { const d = Math.abs(((m.breathPhase - cycles) % 1 + 1.5) % 1 - 0.5); return d; };
  run(1 / 60, p, 600); assert.ok(apart() < 0.02, `ordinary frames: ${apart().toFixed(3)} of a breath apart`);
  run(0.22, p, 8); assert.ok(apart() < 0.02, `after eight stalled frames: ${apart().toFixed(3)}`);
  run(0.1, p, 300); assert.ok(apart() < 0.02, 'and it stays with it afterwards');
  const other = ventilated({ weightKg: 140 }, 24); cycles = 0;
  run(1 / 60, other, 2); assert.ok(apart() < 0.1, 'another patient: the trace jumps to their breath instead of drifting there');
  run(1 / 60, other, 300); assert.ok(apart() < 0.02, `and holds it at 24/min: ${apart().toFixed(3)}`);
});

test('an apnoeic patient has a flat trace, and nothing is drawn before the first breath after it', () => {
  const sc = SCENARIOS.witnessed_vf, p = new Patient(sc.spec, { seed: 1, scenario: sc });
  p.dispatch({ type: 'monitor.attach', items: ATTACH }); p.run(40);
  assert.equal(p.resp.rr, 0, 'collapsed, not breathing');
  globalThis.window = { devicePixelRatio: 1 }; globalThis.matchMedia = () => ({ matches: false });
  const cv = blind(), m = new Monitor(cv), buf = () => m.buf[3].slice(0, 4);     // the four samples a frame of 1/60 s puts on the trace
  let lo = Infinity, hi = -Infinity; const watch = () => { for (const v of buf()) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }, swept = () => { const r = hi - lo; lo = Infinity; hi = -Infinity; return r; };
  frames(p, m, 120, 1 / 60, () => shape(p));
  const flat = buf(); assert.ok(flat.every(v => Math.abs(v - flat[0]) < 1e-9), 'apnoea draws a flat line');
  // what a pixel of the trace is worth, to say the rest in mmHg
  const row = rowBands(cv.height, m.dpr, [true, true, false, true]).rows[3], mmHg = (px) => px / (0.9 * row.h) * co2Scale(p.resp.etco2);
  // compressions alone: still nobody breathing, so the trace stays flat
  p.dispatch({ type: 'cpr.start', mode: 'auto', opts: { ratio: '30:2' } }); p.run(40);
  frames(p, m, 60, 1 / 60, () => shape(p), watch);
  assert.equal(p.resp.rr, 0, 'compressions are not breaths'); assert.ok(mmHg(swept()) < 0.01, 'and the trace is still flat');
  // the bag is connected: the engine has an end-tidal value at once, but no gas has come back from the lungs yet
  p.dispatch({ type: 'vent.set', settings: { mode: 'ctrl', rate: 10, vt: 500, fio2: 1, peep: 0 } }); p.run(0.1);
  assert.ok(p.resp.rr > 0 && p.resp.etco2 > 1.5, `the engine now counts breaths and reads ${p.resp.etco2.toFixed(1)} mmHg`);
  let cycles = 0;                                                // the bag starts its first squeeze: a breath lasts three seconds
  const bag = () => ({ ...shape(p), cycles: (cycles += 1 / 60 / 3) });
  frames(p, m, 50, 1 / 60, bag, watch);
  assert.ok(cycles < 1 / 3, 'the gas is still going in');
  const moved = swept(); assert.ok(mmHg(moved) < 0.5, `the first breath is still going in: the trace has not left the baseline (${mmHg(moved).toFixed(2)} mmHg)`);
  frames(p, m, 600, 1 / 60, bag, watch); const out = swept();
  assert.ok(p.resp.etco2 > 5, `the compressions carry CO2 to the lungs (${p.resp.etco2.toFixed(0)} mmHg end-tidal)`);
  assert.ok(mmHg(out) > 5, `once the breath is in, the CO2 comes back (${mmHg(out).toFixed(0)} mmHg)`);
});
