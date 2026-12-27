// The bedside monitor's lead II (src/web/monitor.js EcgGen), read as a clinician reads the strip on the screen: find the complexes
// and the P waves in the millivolts, measure them, and compare with the published criteria of each rhythm (REF surawicz2009,
// thygesen2018, erc2025). Then the second rule, which is what keeps the two drawings honest: the screen and the printed 12-lead
// sheet are the same patient, so the monitor's lead II and the sheet's lead II must be the same tracing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mk } from './helpers/bots.js';
import { ecg12 } from '../src/engine/clinical.js';
import { RHYTHMS } from '../src/engine/rhythm.js';
import { tracing } from '../src/web/ecg12-trace.js';
import { EcgGen } from '../src/web/monitor.js';

const DT = 1 / 240, SECS = 14, at = (s) => Math.round(s / DT);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, gaps = (t) => t.slice(1).map((x, i) => x - t[i]), spread = (a) => Math.max(...a) - Math.min(...a);

/** SECS seconds of the trace this patient puts on the screen, after three seconds of running in. c: what ecg12() says of them,
 *  which is exactly what monitor.js hands the generator. */
function screen(c, secs = SECS) {
  const gen = new EcgGen(), v = [], beats = [], spikes = [];
  for (let i = 0; i < (secs + 3) / DT; i++) {
    const x = gen.step(DT, c), t = i * DT - 3;
    if (i >= 3 / DT) { v.push(x); if (gen.rBeat) beats.push(t); if (v.length > 1 && x - v[v.length - 2] > 0.8) spikes.push(t); }
  }
  return { v, beats, spikes, c };
}
const strip = (prep, run = 20) => { const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true } }); prep?.(p); p.run(run); return { p, e: ecg12(p), ...screen(ecg12(p)) }; };
/** Where the complexes are ({ on, off } in s): the steep parts of the trace, each one widened until the trace is flat again.
 *  Pacing spikes are stepped over: they are an artefact of the pacemaker, not part of the QRS. */
function complexes(s) {
  const v = s.v, n = v.length, a = new Float64Array(n), spike = (i) => s.spikes.some(t => Math.abs(i * DT - t) < 0.02);
  for (let i = 1; i < n - 1; i++) a[i] = spike(i) ? 0 : Math.abs(v[i + 1] - v[i - 1]) / (2 * DT);
  const top = [...a].sort((x, y) => y - x)[Math.floor(n * 0.004)], out = []; let last = -1e9;
  for (let i = 0; i < n; i++) if (a[i] > top * 0.35) { if (i - last < at(0.14)) out.at(-1).j = i; else out.push({ i, j: i }); last = i; }   // 0.35: an extrasystole is broader and less steep than the sinus beat it follows, and still a beat
  return out.map(({ i, j }) => { while (i > 0 && a[i] > top * 0.09) i--; while (j < n - 1 && a[j] > top * 0.09) j++; return { on: i * DT, off: j * DT, whole: i > 0 && j < n - 1 }; }).filter(q => q.whole);
}
const widths = (s) => complexes(s).map(q => q.off - q.on);
const qrsMs = (s) => { const w = widths(s).sort((a, b) => a - b); return 1000 * w[w.length >> 1]; };   // the middle one: a P wave riding on a T wave can look steep enough to count as a complex
/** The P waves that are really there, also those hidden in a QRS: what goes from the trace when the atria are silenced. */
function atrial(s, prep) {
  const quiet = screen({ ...s.c, morph: { ...s.c.morph, pAmp: 0 } }), out = [];
  for (let i = 1; i < s.v.length - 1; i++) { const d = s.v[i] - quiet.v[i], e = s.v[i - 1] - quiet.v[i - 1], f = s.v[i + 1] - quiet.v[i + 1]; if (d > 0.05 && d >= e && d > f) out.push(i * DT); }
  return out;
}
const base = (s, q) => s.v[at(q.on - 0.012)];
/** The ST segment in mm, read 75 ms after the tallest part of the complex, which for a narrow beat is just past the J point. */
function ST(s, q) { const b = base(s, q); let k = at(q.on); for (let i = at(q.on); i <= at(q.off); i++) if (Math.abs(s.v[i] - b) > Math.abs(s.v[k] - b)) k = i; return 10 * (s.v[k + at(0.075)] - b); }
/** T wave of one beat: its height and the QT, to where the tangent to its last slope meets the line */
function tWave(s, q, rr) {
  const b = base(s, q), v = s.v, from = at(q.off + 0.02), to = Math.min(v.length - 2, at(q.on + 0.62 * rr)); let k = from;
  for (let i = from; i <= to; i++) if (Math.abs(v[i] - b) > Math.abs(v[k] - b)) k = i;
  const up = Math.sign(v[k] - b); let m = k; for (let i = k; i < Math.min(v.length - 2, k + at(0.16)); i++) if (up * (v[i + 1] - v[i - 1]) < up * (v[m + 1] - v[m - 1])) m = i;
  return { h: v[k] - b, qt: m * DT + (b - v[m]) / ((v[m + 1] - v[m - 1]) / (2 * DT)) - q.on };
}
/** The first beat after the longest pause of the first seconds: the same beat of the pattern on the screen and on the paper, whether the beats are regular or come in groups */
function afterPause(t) { const u = t.filter(x => x > 1 && x < 6.5).sort((a, b) => a - b); let k = 1; for (let i = 1; i < u.length; i++) if (u[i] - u[i - 1] > u[k] - u[k - 1] + 0.02) k = i; return u[k]; }
const rhythm = (key) => (p) => (RHYTHMS[key].perfusing ? p.arrest.setRhythm(key, p.t) : p.arrest.arrest(key, p.t));
const pattern = (k) => (p) => { p.ecgx = [k]; }, block = (side) => (p) => { p.bbb = side; }, infarct = (w) => (p) => { p.stElevation = true; p.stTerritory = w; };
const pacer = (mA) => (p) => { p.arrest.setRhythm('AV_BLOCK3', p.t); p.dispatch({ type: 'defib.pads' }); p.dispatch({ type: 'pacing.set', on: true, rate: 70, mA }); };
const ALL = { ...Object.fromEntries(Object.keys(RHYTHMS).map(k => [k, rhythm(k)])), lbbb: block('L'), rbbb: block('R'), anterior: infarct('anterior'), inferior: infarct('inferior'), lateral: infarct('lateral'), paced: pacer(120), 'no capture': pacer(30),
  ...Object.fromEntries(['bigeminy', 'wpw', 'lvh', 'lahb', 'pericarditis', 'nstemi', 'wellens'].map(k => [k, pattern(k)])), 'low K': (p) => { p.lytes.kBase = 2.2; }, 'high K': (p) => { p.lytes.kBase = 7.4; }, 'long QT': (p) => { p.crises.qtDrug = 150; } };

test('the screen and the paper are the same patient: lead II of the monitor is lead II of the printed sheet', () => {
  for (const [k, prep] of Object.entries(ALL)) {
    if (['VF', 'TORSADES', 'ASYSTOLE', 'AF', 'AV_BLOCK3', 'paced', 'no capture'].includes(k)) continue;   // nothing to line up: no beat, an irregular one, atria of their own, or spikes the paper draws beside the tracing
    const s = strip(prep), T = tracing(s.e), mine = afterPause(s.beats), theirs = afterPause(T.beats.map(b => b.t));
    const apart = (sh) => { let w = 0; for (let i = at(Math.max(1, 0.3 - sh)); i < at(Math.min(12, 10 - sh)); i++) w = Math.max(w, Math.abs(s.v[i] - T.mv('II', i * DT + sh))); return w; };
    let worst = Infinity, off = 0;                                                     // line the two up on that beat, coarsely and then finely
    for (let d = -24; d <= 24; d++) { const sh = theirs - mine + d * DT, w = apart(sh); if (w < worst) { worst = w; off = sh; } }
    for (let d = -8; d <= 8; d++) { const sh = off + d * DT / 8, w = apart(sh); if (w < worst) { worst = w; off = sh; } }
    assert.ok(worst < 0.08, `${k}: up to ${worst.toFixed(3)} mV apart (shifted ${off.toFixed(3)} s)`);   // 0.8 mm on the paper, with the monitor's own noise in it
  }
});

test('a normal strip: a P wave before every QRS, a PR of 120-200 ms, a narrow QRS and an upright T', () => {
  const s = strip(), q = complexes(s), P = atrial(s);
  assert.ok(q.length >= 14 && spread(gaps(q.map(x => x.on))) < 0.02, `${q.length} complexes, regular`);
  assert.ok(Math.abs(60 / mean(gaps(q.map(x => x.on))) - s.e.rate) < 2, 'at the rate the monitor shows');
  assert.ok(Math.abs(P.length - q.length) <= 1, `${P.length} P waves for ${q.length} complexes`);
  for (const x of q.slice(1)) { const pr = x.on - (P.filter(y => y < x.on).at(-1) - 0.055); assert.ok(pr > 0.12 && pr < 0.2, `PR ${pr.toFixed(2)} s`); }
  assert.ok(qrsMs(s) > 60 && qrsMs(s) < 110, `QRS ${qrsMs(s).toFixed(0)} ms`);
  const t = tWave(s, q[2], 60 / s.e.rate); assert.ok(t.h > 0.1, `an upright T of ${t.h.toFixed(2)} mV`);
  assert.ok(Math.abs(1000 * t.qt / Math.sqrt(60 / s.e.rate) - s.e.qtc) < 25, 'with the QT the reading gives');
});

test('wide is wide and narrow is narrow: the beats that start in the ventricles are at least 120 ms on the screen too', () => {
  for (const k of ['VT_PULSE', 'VT_PULSELESS', 'AV_BLOCK3', 'PEA', 'paced', 'lbbb']) assert.ok(qrsMs(strip(ALL[k])) >= 120, `${k}: ${qrsMs(strip(ALL[k])).toFixed(0)} ms`);
  for (const k of ['NSR', 'SINUS_BRADY', 'AF', 'SVT', 'FLUTTER', 'AV_BLOCK1', 'AV_BLOCK2', 'AV_BLOCK2W', 'high K']) assert.ok(qrsMs(strip(ALL[k])) < 120, `${k}: ${qrsMs(strip(ALL[k])).toFixed(0)} ms`);
});

test('ventricular tachycardia without a pulse is a fast wide-complex rhythm, not a slow one', () => {
  const s = strip(rhythm('VT_PULSELESS')), q = complexes(s), rate = 60 / mean(gaps(q.map(x => x.on)));
  assert.ok(rate >= 150 && rate <= 250, `${rate.toFixed(0)}/min on the screen`);                                   // VT runs at 100-250/min and is usually fast when it leaves no pulse (REF erc2025)
  assert.ok(Math.abs(rate - s.p.monitor.hr) < 6, `the number says ${s.p.monitor.hr}`);
  assert.ok(spread(gaps(q.map(x => x.on))) < 0.03 && atrial(s).length === 0, 'regular, and no P waves');
  const pulse = strip(rhythm('VT_PULSE')); assert.ok(Math.abs(qrsMs(pulse) - qrsMs(s)) < 30, 'with a pulse or without, the complexes look the same');
});

test('the ST segment is on the screen too: an inferior infarct lifts lead II, an anterior one depresses it', () => {
  const i = strip(infarct('inferior')), q = complexes(i); assert.ok(ST(i, q[2]) >= 1, `inferior: ${ST(i, q[2]).toFixed(1)} mm in lead II`);   // >= 1 mm is where a STEMI is called (REF thygesen2018)
  const a = strip(infarct('anterior')); assert.ok(ST(a, complexes(a)[2]) <= -0.2, 'anterior: the mirror image, depressed');
  const n = strip(); assert.ok(Math.abs(ST(n, complexes(n)[2])) < 0.5, 'a normal heart sits on the line');
  for (const k of ['inferior', 'anterior', 'pericarditis', 'nstemi']) { const s = strip(ALL[k]), T = tracing(s.e); assert.ok(Math.abs(ST(s, complexes(s)[2]) - 10 * (T.mv('II', T.beats[3].t + 0.07) - T.mv('II', T.beats[3].t - 0.06))) < 1.2, `${k}: the screen and the paper shift the same way`); }
});

test('a long QT shows at the bedside, not only on the printed sheet', () => {
  const n = strip(), d = strip(ALL['long QT']), qtc = (s) => { const q = complexes(s), rr = 60 / s.e.rate; return 1000 * tWave(s, q[2], rr).qt / Math.sqrt(rr); };
  assert.ok(d.e.qtc > 500 && Math.abs(qtc(d) - d.e.qtc) < 30, `the drug gives a QTc of ${d.e.qtc} ms, the screen shows ${qtc(d).toFixed(0)} ms`);
  assert.ok(qtc(d) - qtc(n) > 100, `${(qtc(d) - qtc(n)).toFixed(0)} ms longer than the same heart without it`);
  const lo = strip(ALL['low K']); assert.ok(qtc(lo) > qtc(n) + 40, 'and low potassium lengthens it too');
});

test('ventricular bigeminy: every other beat comes early and wide, and the pause after it makes the time up', () => {
  const s = strip(pattern('bigeminy')), q = complexes(s), w = widths(s), g = gaps(q.map(x => x.on));
  assert.ok(q.length >= 14, `${q.length} beats`);
  const early = w.map((x, i) => [x, i]).filter(([x]) => x > 0.12).map(([, i]) => i);
  assert.ok(early.length >= 6 && early.every((i, k) => k === 0 || i - early[k - 1] === 2), 'one wide beat in two');
  for (const i of early.slice(1, -1)) { assert.ok(g[i - 1] < 0.9 * (60 / s.e.rate), `the extrasystole comes early (${g[i - 1].toFixed(2)} s)`); assert.ok(g[i] > 1.1 * (60 / s.e.rate), `and the pause follows (${g[i].toFixed(2)} s)`); }
  assert.ok(Math.abs(mean(g) - 60 / s.e.rate) < 0.03, 'the pair takes the time of two ordinary beats');
});

test('atrial flutter: saw teeth that stand still under the QRS, and never a flat line between the beats', () => {
  const s = strip(rhythm('FLUTTER')), q = complexes(s), rr = mean(gaps(q.map(x => x.on)));
  assert.equal(atrial(s).length, 0, 'no P waves');
  // the teeth are a whole number to each beat: every RR interval looks like the one before it. Teeth of their own rate would
  // creep through the beats instead, which is how a flutter strip gives itself away as a drawing.
  const inQrs = (t) => q.some(x => t > x.on - 0.03 && t < x.off + 0.03);
  let drift = 0; for (let i = at(2); i < at(10); i++) if (!inQrs(i * DT) && !inQrs(i * DT + rr)) drift = Math.max(drift, Math.abs(s.v[i] - s.v[i + Math.round(rr / DT)]));
  assert.ok(drift < 0.08, `the strip repeats itself every beat (up to ${drift.toFixed(3)} mV apart)`);
  // the quietest eighth of a second anywhere on the strip: in sinus rhythm the line rests between the T wave and the next P, in flutter it never does
  const quietest = (x) => { const w = at(0.12); let best = 9; for (let i = 0; i + w < x.v.length; i++) { let lo = 9, hi = -9; for (let k = i; k < i + w; k++) { lo = Math.min(lo, x.v[k]); hi = Math.max(hi, x.v[k]); } best = Math.min(best, hi - lo); } return best; };
  assert.ok(quietest(s) > 0.1, `flutter: the quietest moment still moves by ${quietest(s).toFixed(2)} mV`);
  assert.ok(quietest(strip()) < 0.03, 'while a sinus strip does come to rest');
  const tooth = q.slice(2, -2).map(x => { let lo = 9, hi = -9; for (let i = at(x.off + 0.02); i < at(x.on + rr - 0.03); i++) { lo = Math.min(lo, s.v[i]); hi = Math.max(hi, s.v[i]); } return hi - lo; });
  assert.ok(Math.min(...tooth) > 0.08, `a tooth of ${Math.min(...tooth).toFixed(2)} mV between every pair of beats`);
});

test('complete heart block: P waves of their own, more of them than complexes, and no fixed PR', () => {
  const s = strip(rhythm('AV_BLOCK3')), q = complexes(s), P = atrial(s);
  assert.ok(P.length > 1.5 * q.length, `${P.length} P waves for ${q.length} complexes`);
  assert.ok(spread(gaps(P)) < 0.02 && spread(gaps(q.map(x => x.on))) < 0.02, 'both regular, each at its own rate');
  const pr = q.map(x => x.on - (P.filter(y => y < x.on).at(-1) ?? NaN)).filter(Number.isFinite);
  assert.ok(spread(pr) > 0.2, `no fixed PR (${pr.map(x => x.toFixed(2))})`);
  assert.ok(tWave(s, q[2], 60 / s.e.rate).h < 0, 'the T wave of a wide beat points the other way');
});

test('the blocks on the screen: first degree a long but fixed PR, 2:1 regular blocked P waves, Wenckebach a PR that grows', () => {
  const one = strip(rhythm('AV_BLOCK1')), oq = complexes(one), oP = atrial(one);
  const opr = oq.slice(1).map(x => x.on - (oP.filter(y => y < x.on).at(-1) - 0.055)).filter(Number.isFinite);
  assert.ok(Math.min(...opr) > 0.2, `first degree: PR ${Math.min(...opr).toFixed(2)}-${Math.max(...opr).toFixed(2)} s`);   // > 200 ms, every beat conducted (REF surawicz2009)
  assert.ok(spread(opr) < 0.02 && Math.abs(oP.length - oq.length) <= 1, 'the same PR before every QRS, and a QRS for every P wave');
  const two = strip(rhythm('AV_BLOCK2')), P = atrial(two), q = complexes(two);
  assert.ok(P.length >= 2 * q.length - 2, `${P.length} P waves for ${q.length} complexes`);
  for (const x of gaps(P)) assert.ok(Math.abs(x - mean(gaps(P))) < 0.02, `the P waves are regular (${gaps(P).map(y => y.toFixed(2))} s)`);
  const wen = strip(rhythm('AV_BLOCK2W')), wq = complexes(wen).map(x => x.on), wp = atrial(wen);
  assert.ok(spread(gaps(wp)) < 0.02, 'Wenckebach: the P waves are regular');
  const pr = wq.map(t => t - (wp.filter(x => x < t).at(-1) - 0.055)).filter(Number.isFinite); let grown = 0, dropped = 0;
  for (let i = 1; i < wq.length; i++) { const between = wp.filter(x => x > wq[i - 1] && x < wq[i]).length; if (between === 2) dropped++; else if (pr[i] > pr[i - 1] + 0.05) grown++; }
  assert.ok(grown >= 4 && dropped >= 2, `${grown} longer PR, ${dropped} blocked P waves`);
});

test('cardiac arrest on the screen: fibrillation never becomes a line, torsades swell and shrink, asystole is a line', () => {
  const half = (v, w) => { const a = []; for (let i = 0; i + w / DT <= v.length; i += w / DT) a.push(spread(v.slice(i, i + w / DT))); return a; };
  const vf = strip(rhythm('VF')).v; assert.ok(Math.min(...half(vf, 0.5)) > 0.03 && spread(vf) > 0.3, 'fibrillation');
  const td = half(strip(rhythm('TORSADES')).v, 0.25); assert.ok(Math.max(...td) > 2.5 * Math.min(...td) && Math.max(...td) > 1, `torsades: ${td.map(x => x.toFixed(1))} mV`);
  assert.ok(spread(strip(rhythm('ASYSTOLE')).v) < 0.1, 'asystole');
  const pea = strip(rhythm('PEA')), q = complexes(pea); assert.ok(q.length >= 10 && 60 / mean(gaps(q.map(x => x.on))) < 70, 'electrical activity, slow and wide');
});

test('a pacer: with enough current every spike starts a wide beat; with too little the spikes go by and the slow rhythm stays', () => {
  const on = strip(pacer(120)), after = (s, t) => { let m = 0; for (let i = at(t + 0.02); i < at(t + 0.13); i++) m = Math.max(m, Math.abs(s.v[i] ?? 0)); return m; };
  assert.ok(Math.abs(60 / mean(gaps(on.spikes)) - 70) < 1 && spread(gaps(on.spikes)) < 0.02, `spikes at ${(60 / mean(gaps(on.spikes))).toFixed(0)}/min`);
  for (const t of on.spikes.slice(1, -1)) assert.ok(after(on, t) > 0.45, `a wide beat after the spike at ${t.toFixed(2)} s`);
  const paced = complexes(on).filter(x => x.off - x.on >= 0.12);                     // the beats the pacer makes, not the P waves of the atria underneath
  assert.ok(qrsMs(on) >= 120 && Math.abs(60 / mean(gaps(paced.map(x => x.on))) - 70) < 2, 'the paced rhythm is the pacer\'s');
  const off = strip(pacer(30));
  assert.ok(Math.abs(60 / mean(gaps(off.spikes)) - 70) < 1, 'no capture: the pacer keeps its rate');
  assert.ok(off.spikes.filter(t => after(off, t) < 0.3).length >= off.spikes.length * 0.5, 'and most spikes are followed by nothing');
  assert.ok(Math.abs(60 / mean(gaps(off.beats.slice(1))) - 36) < 2, 'while the escape rhythm goes on underneath');
  assert.equal(screen({ ...ecg12(mk()), rhythm: 'AV_BLOCK3' }).spikes.length, 0, 'no pacer, no spikes');
});

test('a demand pacer with the ECG leads off is still silent while the patient beats faster than it', () => {
  const p = mk(); p.dispatch({ type: 'defib.pads' }); p.dispatch({ type: 'pacing.set', on: true, rate: 50, mA: 120 }); p.run(20);   // sinus rhythm at ~72/min, pacer set to 50
  assert.equal(p.monitor.hr, null, 'the leads are not attached');
  const e = ecg12(p); assert.equal(e.pace, null, 'nothing is sent'); assert.equal(screen(e).spikes.length, 0, 'and nothing is drawn');
});

test('what the monitor draws is what the reading says: the render loop hands it the same description', () => {
  const main = fs.readFileSync(new URL('../src/web/main.js', import.meta.url), 'utf8');
  assert.match(main, /monitor\.update\(dt, p, ecg12\(p\), breathOf\(p\)\)/, 'the bedside trace and the printed sheet read one description, and the capnogram the breath the chest takes');
  assert.match(main, /breathOf = \(p\) => \(\{ \.\.\.breathShape\(p\), [^\n]*scene\.breathNow/, 'which is the lung the ventilator curves use and the scene\'s own breath clock');
  const mon = fs.readFileSync(new URL('../src/web/monitor.js', import.meta.url), 'utf8');
  assert.match(mon, /import \{ forms \} from '\.\/ecg12-trace\.js'/, 'and the beats are drawn from the same shapes');
});

test('what only the bedside sees: compressions, a convulsion and a shock are drawn over the rhythm, never into it', () => {
  const quiet = screen(ecg12(mk())), cpr = screen({ ...ecg12(mk()), cprHz: 110 / 60, cprAmp: 0.55 });
  assert.ok(spread(cpr.v) > spread(quiet.v) + 0.5, 'compressions put their own wave on the trace');
  assert.deepEqual(cpr.beats.map(x => +x.toFixed(3)), quiet.beats.map(x => +x.toFixed(3)), 'without moving a single beat');
  const fit = screen({ ...ecg12(mk()), seizure: true }); assert.ok(spread(fit.v) > spread(quiet.v), 'a convulsion adds muscle artefact');
  const shocked = screen({ ...ecg12(mk()), shock: 0.18 }); assert.ok(Math.min(...shocked.v) < -0.5 || Math.max(...shocked.v) > 1.5, 'a shock blanks the trace while it lasts');
});

// ---- the patient is never frozen: the rate drifts, drugs work, one rhythm becomes another

test('Wenckebach while atropine works: the rate climbs and the pattern holds, beat by beat', () => {
  const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true } }); p.dispatch({ type: 'iv.access', site: 'arm' }); p.arrest.setRhythm('AV_BLOCK2W', p.t); p.run(20);
  assert.ok(p.dispatch({ type: 'drug.bolus', drug: 'atropine', amount: 1000 }).ok, 'atropine 1 mg is given');
  const gen = new EcgGen(), beats = [], first = ecg12(p).rate; let t = 0;
  for (let i = 0; i < 1200; i++) { p.run(0.1); const e = ecg12(p); for (let j = 0; j < 24; j++) { gen.step(DT, e); t += DT; if (gen.rBeat) beats.push(t); } }   // two minutes, the reading taken again ten times a second
  assert.ok(ecg12(p).rate > first + 15, `the rate climbs from ${first} to ${ecg12(p).rate}`);
  const g = gaps(beats).slice(3), k = g.findIndex((x, i) => i < 3 && x === Math.max(...g.slice(0, 3))); let groups = 0;
  for (let i = k + 1; i + 2 < g.length; i += 3) { groups++;                                                       // two conducted intervals, then the pause of the dropped beat
    const [a, b, pause] = g.slice(i, i + 3).map(x => +x.toFixed(3));
    assert.ok(b <= a + 0.01 && pause > a && pause < 2 * b, `the RR shortens (${a}, ${b}) and the pause (${pause}) is less than two of them`); }   // REF surawicz2009
  assert.ok(groups > 30, `${groups} groups of three`);
});

test('a heart that beats again after an arrest starts afresh: it does not make up for every beat it missed', () => {
  const nsr = ecg12(mk()), rr = 60 / nsr.rate;
  for (const k of ['VF', 'TORSADES', 'ASYSTOLE']) {
    const gen = new EcgGen(), beats = []; for (let i = 0; i < 2 / DT; i++) gen.step(DT, nsr);
    for (let i = 0; i < 180 / DT; i++) gen.step(DT, { ...nsr, rhythm: k, vfAmp: 0.8 });                              // three minutes without a beat
    for (let i = 0; i < 6 / DT; i++) { gen.step(DT, nsr); if (gen.rBeat) beats.push(i * DT); }
    assert.ok(beats[0] < 1, `${k}: the first beat after ${beats[0]?.toFixed(2)} s`);
    assert.ok(gaps(beats).every(x => Math.abs(x - rr) < 0.02), `${k}: then at the rate of the heart (${gaps(beats).slice(0, 6).map(x => x.toFixed(2))} s)`);
  }
});

test('one rhythm becomes another without a step in the line: a jump in one sample would read as a pacing spike', () => {
  const E = Object.fromEntries(Object.keys(RHYTHMS).map(k => [k, strip(rhythm(k)).e]));
  for (const a of Object.keys(E)) for (const b of Object.keys(E)) if (a !== b) for (const phase of [0, 0.2, 0.45, 0.7]) {
    const gen = new EcgGen(); let last = 0, worst = 0;
    for (let i = 0; i < (4 + phase) / DT; i++) last = gen.step(DT, E[a]);
    for (let i = 0; i < 1.2 / DT; i++) { const v = gen.step(DT, E[b]); worst = Math.max(worst, Math.abs(v - last)); last = v; }
    assert.ok(worst < 0.4, `${a} -> ${b}: ${worst.toFixed(2)} mV in one sample`);                                   // the steepest QRS moves by 0.3 mV a sample
  }
});

test('the trace runs at the rate the heart has now: the box may average the last beats, the complexes may not', () => {
  for (const [to, lo, hi] of [['VT_PULSE', 140, 200], ['SVT', 150, 200], ['AV_BLOCK3', 30, 45]]) {
    const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true } }); p.run(10);
    const gen = new EcgGen(); for (let i = 0; i < 3 / DT; i++) gen.step(DT, ecg12(p));
    p.arrest.setRhythm(to, p.t); const beats = []; let t = 0;
    for (let i = 0; i < 60; i++) { p.run(0.1); const e = ecg12(p); for (let j = 0; j < 24; j++) { t += DT; gen.step(DT, e); if (gen.rBeat) beats.push(t); } }
    const first = 60 / gaps(beats)[0], all = gaps(beats).map(x => 60 / x);
    assert.ok(first > lo && first < hi, `${to}: the very first interval drawn is ${first.toFixed(0)}/min, the heart is at ${Math.round(p.circ.hr)}`);
    assert.ok(all.every(r => r > lo && r < hi), `${to}: and every one after it (${all.slice(0, 5).map(r => r.toFixed(0))})`);
  }
});
