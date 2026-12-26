// The printed 12-lead ECG (src/web/ecg12-trace.js), read as a clinician reads it: find the QRS complexes and the P waves on the millivolts of the leads,
// count and measure them, then compare with the published criteria of each rhythm (REF surawicz2009, thygesen2018, erc2025) and with what the reading
// under the sheet says (clinical.js ecg12). Nothing here looks at the numbers the drawing is made from, but for the moments of the pacer's spikes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mk } from './helpers/bots.js';
import { ecg12 } from '../src/engine/clinical.js';
import { RHYTHMS } from '../src/engine/rhythm.js';
import { tracing, SHEET } from '../src/web/ecg12-trace.js';
import { EcgGen } from '../src/web/monitor.js';

const LEADS = SHEET.leads.flat(), DT = 0.002, N = SHEET.secs / DT, at = (s) => Math.round(s / DT);
const sample = (T) => Object.fromEntries(LEADS.map(l => [l, Float64Array.from({ length: N + 1 }, (_, i) => T.mv(l, i * DT))]));
const gaps = (t) => t.slice(1).map((x, i) => x - t[i]), mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, spread = (a) => Math.max(...a) - Math.min(...a);

/** Where the QRS complexes stand ({ on, off } in s): the steep parts, in any lead; a complex ends where every lead has become flat. */
function complexes(mv) {
  const a = new Float64Array(N + 1); for (const l of LEADS) { const v = mv[l]; for (let i = 1; i < N; i++) a[i] = Math.max(a[i], Math.abs(v[i + 1] - v[i - 1]) / (2 * DT)); }
  const top = a.reduce((x, y) => Math.max(x, y)), out = []; let last = -1e9;
  for (let i = 0; i <= N; i++) if (a[i] > top * 0.5) { if (i - last < at(0.12)) out.at(-1).j = i; else out.push({ i, j: i }); last = i; }
  return out.map(({ i, j }) => { while (i > 0 && a[i] > top * 0.09) i--; while (j < N && a[j] > top * 0.09) j++; return { on: i * DT, off: j * DT, whole: i > 0 && j < N }; }).filter(q => q.whole);
}
/** The P waves that are really there, also those hidden in a QRS or a T: what goes from lead II when the atria are silenced. */
function atrial(v, quiet) { const d = v.map((x, i) => x - quiet[i]), out = []; for (let i = 1; i < d.length - 1; i++) if (d[i] > 0.05 && d[i] >= d[i - 1] && d[i] > d[i + 1]) out.push(i); return out; }
const rhythm = (key) => (p) => (RHYTHMS[key].perfusing ? p.arrest.setRhythm(key, p.t) : p.arrest.arrest(key, p.t));
const pattern = (k) => (p) => { p.ecgx = [k]; }, block = (side) => (p) => { p.bbb = side; }, infarct = (where) => (p) => { p.stElevation = true; p.stTerritory = where; };
const pacer = (mA) => (p) => { p.arrest.setRhythm('AV_BLOCK3', p.t); p.dispatch({ type: 'defib.pads' }); p.dispatch({ type: 'pacing.set', on: true, rate: 70, mA }); };
/** The sheet of a patient who has been on the monitor for 20 s. */
function print(prep) {
  const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true } }); prep?.(p); p.run(20);
  const e = ecg12(p), T = tracing(e), mv = sample(T), quiet = sample(tracing({ ...e, morph: { ...e.morph, pAmp: 0 } })), qrs = complexes(quiet);   // measured without the P waves, one of which may fall on a QRS in complete block
  return { p, e, T, mv, qrs, on: qrs.map(q => q.on), P: atrial(mv.II, quiet.II).map(i => i * DT), wide: mean(qrs.map(q => q.off - q.on)) };
}
/** the PR interval of each beat: from the start of the last P wave before it (0.055 s before its top) to the start of the QRS */
const PR = (s) => s.on.map(t => t - (s.P.filter(x => x < t).at(-1) - 0.055)).filter(Number.isFinite);
const base = (s, l, q) => s.mv[l][at(q.on - 0.012)];                                    // the level just before the QRS, from which every height is measured
const tallest = (s, l, q) => { let hi = 0, lo = 0; for (let i = at(q.on); i <= at(q.off); i++) { const v = s.mv[l][i] - base(s, l, q); hi = Math.max(hi, v); lo = Math.min(lo, v); } return { r: hi, s: -lo }; };
const mid = (s) => s.qrs.find(q => q.on > 2);                                            // a whole beat well inside the sheet
const ST = (s, l) => { const q = mid(s); return 10 * (s.mv[l][at(q.off + 0.02)] - base(s, l, q)); };           // mm, just after the J point
/** T wave of a beat in a lead: its height and the QT, to where the tangent to its last slope meets the line */
function tWave(s, l, q) {
  const b = base(s, l, q), v = s.mv[l], from = at(q.off + 0.02), to = Math.min(N - 1, at(q.on + 0.62 * s.T.rr)); let k = from; for (let i = from; i <= to; i++) if (Math.abs(v[i] - b) > Math.abs(v[k] - b)) k = i;
  const up = Math.sign(v[k] - b); let m = k; for (let i = k; i < Math.min(N - 1, k + at(0.16)); i++) if (up * (v[i + 1] - v[i - 1]) < up * (v[m + 1] - v[m - 1])) m = i;
  return { h: v[k] - b, qt: m * DT + (b - v[m]) / ((v[m + 1] - v[m - 1]) / (2 * DT)) - q.on };
}

test('the normal sheet: a P before every QRS, a PR of 120-200 ms, a narrow QRS, and the R wave grows from V1 to V5', () => {
  const s = print(); assert.deepEqual(s.e.findings, []);
  assert.ok(s.qrs.length >= 9 && spread(gaps(s.on)) < 0.01, 'regular'); assert.ok(Math.abs(60 / mean(gaps(s.on)) - s.e.rate) < 1.5, `${60 / mean(gaps(s.on))} on the paper, ${s.e.rate} in the reading`);
  for (const pr of PR(s)) assert.ok(pr >= 0.12 && pr <= 0.2, `PR ${pr}`); assert.ok(s.wide > 0.07 && s.wide < 0.11, `QRS ${s.wide}`);
  const q = mid(s), RS = Object.fromEntries(LEADS.map(l => [l, tallest(s, l, q)])), P = s.P.filter(x => x < q.on).at(-1), p = (l) => s.mv[l][at(P)] - s.mv[l][at(P - 0.075)];
  for (const l of ['I', 'II', 'aVF', 'V4', 'V5', 'V6']) assert.ok(RS[l].r > 2 * RS[l].s && tWave(s, l, q).h > 0.1 && p(l) > 0.04, `${l}: upright P, QRS and T`);
  assert.ok(RS.aVR.s > 3 * RS.aVR.r && tWave(s, 'aVR', q).h < -0.1 && p('aVR') < -0.04, 'aVR: everything upside down');
  assert.ok(RS.V1.s > 2 * RS.V1.r && RS.V2.s > 2 * RS.V2.r && RS.V1.r < RS.V2.r && RS.V2.r < RS.V3.r && RS.V3.r < RS.V4.r, 'the R wave grows'); assert.ok(RS.V3.r / RS.V3.s < 1.5 && RS.V3.r / RS.V3.s > 0.67, 'V3 is the zone of transition');
  assert.ok(RS.I.r + RS.II.r > 0.5 && RS.V1.s + RS.V5.r < 3.5, 'neither low voltage nor hypertrophy');
});

const ALL = { ...Object.fromEntries(Object.keys(RHYTHMS).map(k => [k, rhythm(k)])), lbbb: block('L'), rbbb: block('R'), anterior: infarct('anterior'), inferior: infarct('inferior'), lateral: infarct('lateral'), paced: pacer(120), 'no capture': pacer(30),
  ...Object.fromEntries(['bigeminy', 'wpw', 'lvh', 'lahb', 'pericarditis', 'nstemi', 'wellens'].map(k => [k, pattern(k)])), 'low K': (p) => { p.lytes.kBase = 2.2; }, 'high K': (p) => { p.lytes.kBase = 7.4; }, 'very high K': (p) => { p.lytes.kBase = 9; }, 'long QT': (p) => { p.crises.qtDrug = 150; } };
test('twelve leads, one heart: II = I + III and aVR + aVL + aVF = 0 at every moment, in every rhythm and pattern', () => {
  for (const [k, prep] of Object.entries(ALL)) {
    const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true } }); prep(p); p.run(5); const T = tracing(ecg12(p));
    for (let s = 0; s <= SHEET.secs; s += 0.013) { const [I, II, III, R, L, F] = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF'].map(l => T.mv(l, s)); assert.ok(Math.abs(II - I - III) < 1e-9 && Math.abs(R + L + F) < 1e-9 && Math.abs(R + (I + II) / 2) < 1e-9, `${k} at ${s.toFixed(2)} s`); for (const v of [I, II, III]) assert.ok(Math.abs(v) < 3, `${k}: ${v} mV`); }
  }
});

test('what is measured on the paper is what the reading says: rate, QRS and QTc', () => {
  for (const [k, prep] of Object.entries(ALL)) {
    if (['VF', 'TORSADES', 'ASYSTOLE', 'VT_PULSE', 'VT_PULSELESS', 'bigeminy', 'very high K'].includes(k)) continue;   // no beat to measure, or one that melts into the next
    const s = print(prep), rate = 60 / mean(gaps(s.on)); assert.ok(Math.abs(rate - s.e.rate) <= 0.07 * s.e.rate, `${k}: ${rate.toFixed(0)}/min on the paper, ${s.e.rate} in the reading`);
    assert.ok(Math.abs(s.wide * 1000 - s.e.qrs) <= 22, `${k}: QRS ${(s.wide * 1000).toFixed(0)} ms on the paper, ${s.e.qrs} in the reading`);
    assert.equal(s.wide >= 0.115, ['AV_BLOCK3', 'PEA', 'lbbb', 'rbbb', 'paced', 'no capture', 'wpw'].includes(k), `${k}: wide or narrow (${(s.wide * 1000).toFixed(0)} ms)`);
    if (!s.e.conducted || ['AF', 'FLUTTER', 'SVT', 'low K', 'nstemi', 'lvh', 'wpw', 'anterior', 'inferior', 'lateral', 'pericarditis', 'AV_BLOCK2W'].includes(k)) continue;   // T waves too low, or lifted by the ST segment, for a ruler
    const l = k === 'wellens' ? 'V3' : k === 'lbbb' ? 'V2' : 'V4', q = mid(s), qtc = 1000 * tWave(s, l, q).qt / Math.sqrt(s.T.rr); assert.ok(Math.abs(qtc - s.e.qtc) <= 25, `${k}: QTc ${qtc.toFixed(0)} ms on the paper, ${s.e.qtc} in the reading`);
  }
});

test('the four AV blocks: a long PR, a PR that grows, every other P blocked, and no link at all', () => {
  const first = print(rhythm('AV_BLOCK1')); for (const pr of PR(first)) assert.ok(pr > 0.2 && pr < 0.4, `first degree: PR ${pr}`); assert.ok(spread(PR(first)) < 0.01 && Math.abs(first.P.length - first.qrs.length) <= 1, 'first degree: every P is conducted, with the same delay');
  const two = print(rhythm('AV_BLOCK2')); assert.ok(spread(gaps(two.P)) < 0.01, `2:1 block: the P waves are regular (${gaps(two.P).map(x => x.toFixed(2))})`); assert.ok(spread(PR(two)) < 0.01 && PR(two)[0] < 0.22, '2:1 block: the conducted P waves have one PR');
  assert.ok(Math.abs(mean(gaps(two.on)) / mean(gaps(two.P)) - 2) < 0.02, '2:1 block: two P waves for a QRS');
  const wen = print(rhythm('AV_BLOCK2W')), pr = PR(wen); assert.ok(spread(gaps(wen.P)) < 0.01, 'Wenckebach: the P waves are regular'); let grown = 0, dropped = 0;
  for (let i = 1; i < wen.on.length; i++) { const between = wen.P.filter(x => x > wen.on[i - 1] && x < wen.on[i]).length; if (between === 2) { dropped++; assert.ok(pr[i] < pr[i - 1], 'after the blocked P the PR is short again'); } else { assert.equal(between, 1); assert.ok(pr[i] > pr[i - 1] + 0.05, 'the PR grows'); grown++; } }
  assert.ok(grown >= 4 && dropped >= 2, `${grown} longer PR, ${dropped} blocked P`);
  const three = print(rhythm('AV_BLOCK3')), T3 = PR(three); assert.ok(spread(gaps(three.P)) < 0.01 && spread(gaps(three.on)) < 0.01, 'complete block: P waves regular, QRS regular'); assert.ok(three.P.length > 1.5 * three.qrs.length, 'complete block: more P waves than QRS');
  assert.ok(spread(T3) > 0.2, `complete block: no fixed PR (${T3.map(x => x.toFixed(2))})`); assert.ok(three.e.rate < 50 && three.wide >= 0.12, 'complete block: a slow, wide escape rhythm');
});

test('the fast rhythms: fibrillation irregular without P, flutter without a flat line, SVT narrow and regular, VT wide, upright in aVR and regular', () => {
  const af = print(rhythm('AF')), g = gaps(af.on); assert.equal(af.P.length, 0, 'AF: no P wave'); assert.ok(Math.max(...g) / Math.min(...g) > 1.5 && af.wide < 0.12, `AF: RR from ${Math.min(...g).toFixed(2)} to ${Math.max(...g).toFixed(2)} s`);
  for (let i = 3; i < g.length; i++) assert.ok(new Set([g[i], g[i - 1], g[i - 2], g[i - 3]].map(x => x.toFixed(2))).size > 1, 'AF: no run of equal intervals');
  const still = (s) => { let n = 0; for (let i = 1; i < N; i++) if (Math.abs(s.mv.II[i + 1] - s.mv.II[i - 1]) / (2 * DT) < 0.25) n++; return n / N; };   // the part of the strip that is flat
  const fl = print(rhythm('FLUTTER')); assert.equal(fl.P.length, 0); assert.ok(spread(gaps(fl.on)) < 0.01 && fl.wide < 0.12); assert.ok(still(fl) < 0.12 && still(print()) > 0.3, `flutter: ${(100 * still(fl)).toFixed(0)} % of the strip is flat, ${(100 * still(print())).toFixed(0)} % in sinus rhythm`);
  const svt = print(rhythm('SVT')); assert.equal(svt.P.length, 0); assert.ok(spread(gaps(svt.on)) < 0.01 && svt.wide < 0.12 && svt.e.rate >= 140, 'SVT');
  const vt = print(rhythm('VT_PULSE')); assert.equal(vt.P.length, 0, 'VT: no P wave before the QRS');
  for (const l of ['II', 'V1', 'aVR']) {                                                 // the main wave, from one crossing of the line to the next
    const v = vt.mv[l], m = mean([...v]), up = Math.max(...v) - m > m - Math.min(...v) ? 1 : -1, w = []; let from = null; for (let i = 1; i <= N; i++) { const a = up * (v[i - 1] - m), b = up * (v[i] - m); if (a <= 0 && b > 0) from = i; else if (a > 0 && b <= 0 && from !== null) { w.push((i - from) * DT); from = null; } }
    assert.ok(Math.max(...w) >= 0.12, `VT, ${l}: a QRS of ${Math.max(...w).toFixed(2)} s`); if (l !== 'II') assert.equal(up, 1, `VT: upright in ${l}`); assert.ok(Math.abs(w.length / SHEET.secs * 60 - vt.e.rate) < 14, `VT: ${w.length} beats in 10 s, ${vt.e.rate}/min`); assert.ok(spread(w) < 0.03, 'VT: every beat like the last');
  }
});

test('cardiac arrest: pulseless electrical activity has slow wide complexes, asystole is a line, fibrillation has neither complex nor line, torsades swell and shrink', () => {
  const pea = print(rhythm('PEA')); assert.ok(pea.qrs.length >= 4 && pea.wide >= 0.12 && pea.P.length === 0, `PEA: ${pea.qrs.length} complexes`);
  const flat = print(rhythm('ASYSTOLE')); for (const l of LEADS) assert.ok(spread([...flat.mv[l]]) < 0.05, `asystole, ${l}`); assert.equal(flat.T.beats.length, 0);
  const vf = print(rhythm('VF')).mv.II; assert.ok(spread([...vf]) > 0.3); const half = (v, w) => { const a = []; for (let s = 0; s + w <= SHEET.secs; s += w) a.push(spread([...v.slice(at(s), at(s + w))])); return a; };
  assert.ok(Math.min(...half(vf, 0.5)) > 0.03, 'VF never becomes a line'); const td = half(print(rhythm('TORSADES')).mv.II, 0.25); assert.ok(Math.max(...td) > 2.5 * Math.min(...td) && Math.max(...td) > 1, `torsades: ${td.map(x => x.toFixed(1))} mV`);
  for (const k of ['VF', 'ASYSTOLE', 'TORSADES']) assert.ok(!print(rhythm(k)).e.conducted, `${k}: no QTc in the reading`);
});

test('a pacer: with enough current every spike starts a wide QRS; with too little the spikes go by and the slow rhythm stays', () => {
  const ok = print(pacer(120)); assert.ok(ok.e.findings.includes('paced') && !ok.e.findings.includes('pace_no_capture')); assert.ok(Math.abs(ok.e.rate - 70) <= 2, `rate ${ok.e.rate}`); assert.ok(ok.wide >= 0.12);
  for (const q of ok.on) assert.equal(ok.T.spikes.filter(t => q - t > -0.005 && q - t < 0.04).length, 1, `one spike just before the QRS at ${q.toFixed(2)} s`); assert.ok(spread(gaps(ok.P)) < 0.01, 'the atria go on by themselves');
  const no = print(pacer(30)), spikes = no.T.spikes.filter(t => t < SHEET.secs); assert.ok(no.e.findings.includes('pace_no_capture') && !no.e.findings.includes('paced')); assert.ok(no.e.rate < 50 && Math.abs(60 / mean(gaps(spikes)) - 70) < 1, 'spikes at the rate of the pacer, QRS at their own');
  assert.ok(spikes.filter(t => !no.on.some(q => q - t > -0.02 && q - t < 0.06)).length >= spikes.length * 0.6, 'most spikes are followed by nothing');
  const quick = print((p) => { p.dispatch({ type: 'defib.pads' }); p.dispatch({ type: 'pacing.set', on: true, rate: 40, mA: 120 }); }); assert.equal(quick.e.pace, null, 'a demand pacer set below the patient\'s own rate stays silent'); assert.equal(quick.T.spikes.length, 0);
});

test('potassium and the QT: low gives U waves after flat T waves, high gives tall narrow T waves and small P waves', () => {
  const n = print(), lo = print(ALL['low K']), hi = print(ALL['high K']), q = mid(n);
  const hump = (s, l) => { const b = mid(s), end = s.P.filter(x => x > b.off + 0.1)[0] - 0.07, v = s.mv[l]; let best = 0, dip = Infinity; const from = at(b.on + tWave(n, l, q).qt); for (let i = from; i < at(end); i++) { dip = Math.min(dip, v[i]); best = Math.max(best, v[i] - dip); } return best; };   // a second hump after the T wave of a normal heart has ended, before the next P
  for (const l of ['V2', 'V3']) { assert.ok(hump(lo, l) > 0.05, `low K, ${l}: a U wave of ${hump(lo, l).toFixed(2)} mV`); assert.ok(hump(n, l) < 0.02, `normal, ${l}: none`); assert.ok(tWave(hi, l, mid(hi)).h > 1.5 * tWave(n, l, q).h, `high K, ${l}: tall T`); }
  assert.ok(lo.e.findings.includes('u_waves') && hi.e.findings.includes('peaked_t')); const p = (s) => { const x = s.P[2] ?? 0; return s.mv.II[at(x)] - s.mv.II[at(x - 0.075)]; }; assert.ok(!hi.P.length || p(hi) < 0.7 * p(n), 'high K: the P waves shrink');
});

test('infarction: the elevation is where the reading says, above the published thresholds, with the mirror image opposite', () => {
  const a = print(infarct('anterior')); for (const l of ['V1', 'V4']) assert.ok(ST(a, l) >= 1, `anterior, ${l}: ${ST(a, l).toFixed(1)} mm`); for (const l of ['V2', 'V3']) assert.ok(ST(a, l) >= 2, `anterior, ${l}: ${ST(a, l).toFixed(1)} mm`); for (const l of ['III', 'aVF']) assert.ok(ST(a, l) <= -0.5, `anterior, ${l}: ${ST(a, l).toFixed(1)} mm`);
  const i = print(infarct('inferior')); for (const l of ['II', 'III', 'aVF']) assert.ok(ST(i, l) >= 1, `inferior, ${l}: ${ST(i, l).toFixed(1)} mm`); for (const l of ['I', 'aVL']) assert.ok(ST(i, l) <= -0.5, `inferior, ${l}: ${ST(i, l).toFixed(1)} mm`); assert.ok(ST(i, 'III') > ST(i, 'II') && ST(i, 'aVL') < ST(i, 'I'), 'inferior: III above II, the mirror deepest in aVL');
  const l = print(infarct('lateral')); for (const x of ['I', 'aVL', 'V5', 'V6']) assert.ok(ST(l, x) >= 1, `lateral, ${x}: ${ST(l, x).toFixed(1)} mm`); assert.ok(ST(l, 'III') <= -0.5);
  const n = print(pattern('nstemi')); for (const x of ['I', 'aVL', 'V4', 'V5', 'V6']) { assert.ok(ST(n, x) <= -0.5, `NSTEMI, ${x}: ${ST(n, x).toFixed(1)} mm`); assert.ok(tWave(n, x, mid(n)).h < -0.1, `NSTEMI, ${x}: T inverted`); }
  const c = print(pattern('pericarditis')); for (const x of ['I', 'II', 'aVF', 'V2', 'V3', 'V4', 'V5', 'V6']) assert.ok(ST(c, x) >= 0.5, `pericarditis, ${x}: ${ST(c, x).toFixed(1)} mm`); assert.ok(ST(c, 'aVR') <= -0.5); const w = print(pattern('wellens')); for (const x of ['V2', 'V3']) assert.ok(tWave(w, x, mid(w)).h < -0.4, `Wellens, ${x}`);
});

test('the other patterns show their own criteria', () => {
  const h = print(pattern('lvh')), q = mid(h); assert.ok(tallest(h, 'V1', q).s + tallest(h, 'V5', q).r > 3.5, 'hypertrophy: S in V1 + R in V5 above 3.5 mV'); assert.ok(tWave(h, 'V6', q).h < -0.1, 'with strain');
  const w = print(pattern('wpw')); for (const pr of PR(w)) assert.ok(pr < 0.12, `WPW: PR ${pr}`); assert.ok(w.wide >= 0.11, 'WPW: wide');
  const x = print(pattern('lahb')), k = mid(x), net = (l) => tallest(x, l, k).r - tallest(x, l, k).s; assert.ok(net('I') > 0 && net('II') < 0 && net('aVF') < 0 && net('aVL') > 0, 'left anterior hemiblock: the axis is left of -30 degrees'); assert.ok(x.wide < 0.12);
  const r = print(block('R')), b = mid(r), v = r.mv.V1; let tops = 0; for (let i = at(b.on); i < at(b.off); i++) if (v[i] > v[i - 1] && v[i] >= v[i + 1] && v[i] - base(r, 'V1', b) > 0.1) tops++; assert.equal(tops, 2, "right bundle: rsR' in V1"); assert.ok(tallest(r, 'I', b).s > 0.25 && tallest(r, 'V6', b).s > 0.25, 'right bundle: a deep S in I and V6');
  const L = print(block('L')), d = mid(L); assert.ok(tallest(L, 'V1', d).r < 0.15 && tallest(L, 'V1', d).s > 0.8, 'left bundle: QS in V1'); for (const y of ['I', 'V6']) assert.ok(tallest(L, y, d).s < 0.05 && tWave(L, y, d).h < 0, `left bundle: only an R in ${y}, T the other way`);
  const two = print(pattern('bigeminy')), sp = two.mv.II, low = []; for (let i = 1; i < N; i++) if (sp[i] < -0.6 && sp[i] < sp[i - 1] && sp[i] <= sp[i + 1]) low.push(i * DT); assert.ok(low.length >= 5 && spread(gaps(low)) < 0.02, `bigeminy: ${low.length} early wide beats, one after each normal one`); assert.ok(Math.abs(mean(gaps(low)) - 2 * two.T.rr) < 0.02);
});

test('the paper: four columns of 2.5 s side by side that never run into one another, and the strip shows the same beats at the same place', () => {
  const S = 25 * SHEET.mm; assert.ok(SHEET.left + 4 * SHEET.lead * S <= SHEET.width && SHEET.strip + 50 <= SHEET.height); assert.equal(new Set(LEADS).size, 12); assert.equal(4 * SHEET.lead, SHEET.secs);
  const src = fs.readFileSync(new URL('../src/web/panels2.js', import.meta.url), 'utf8'); assert.match(src, /trace\(lead, left \+ c \* secs \* S, SHEET\.rows\[r\], c \* secs, secs\)/, 'each column starts where the one before it ends, on the paper and in time'); assert.match(src, /trace\('II', left, SHEET\.strip, 0, SHEET\.secs\)/);
});

/** n seconds of the bedside monitor's lead II */
const strip = (c, secs = 12) => { const g = new EcgGen(), dt = 1 / 240, v = [], beats = []; for (let i = 0; i < secs / dt; i++) { v.push(g.step(dt, c)); if (g.rBeat) beats.push(i * dt); } return { v, dt, beats }; };
const spikesOf = ({ v, dt }) => { const t = []; for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] > 0.8) t.push(i * dt); return t; };
test('the bedside monitor: a spike before every beat when the pacer captures, spikes without a beat when it does not, none without a pacer', () => {
  const morph = {}, on = strip({ rhythm: 'AV_BLOCK3', hr: 70, morph, pace: { rate: 70, captured: true } }), sp = spikesOf(on), after = (t, s) => { let m = 0; for (let i = Math.round((t + 0.02) / s.dt); i < (t + 0.13) / s.dt; i++) m = Math.max(m, Math.abs(s.v[i] ?? 0)); return m; };
  assert.ok(Math.abs(60 / mean(gaps(sp)) - 70) < 1 && spread(gaps(sp)) < 0.02, `spikes at ${(60 / mean(gaps(sp))).toFixed(0)}/min`); for (const t of sp.slice(1, -1)) assert.ok(after(t, on) > 0.45, `a wide QRS after the spike at ${t.toFixed(2)} s`);
  const off = strip({ rhythm: 'AV_BLOCK3', hr: 36, morph, pace: { rate: 70, captured: false } }), so = spikesOf(off); assert.ok(Math.abs(60 / mean(gaps(so)) - 70) < 1, 'no capture: the pacer keeps its rate'); assert.ok(so.filter(t => after(t, off) < 0.3).length >= so.length * 0.5, 'no capture: most spikes are followed by nothing'); assert.ok(Math.abs(60 / mean(gaps(off.beats.slice(1))) - 36) < 2);
  assert.equal(spikesOf(strip({ rhythm: 'AV_BLOCK3', hr: 36, morph })).length, 0); assert.equal(spikesOf(strip({ rhythm: 'NSR', hr: 72, morph, pace: null })).length, 0);
});

test('the bedside monitor: in a 2:1 block the blocked P waves stand half way between the conducted ones', () => {
  const c = (pAmp) => ({ rhythm: 'AV_BLOCK2', hr: 40, morph: { pAmp } }), a = strip(c(1)), P = atrial(a.v, strip(c(0)).v).map(i => i * a.dt), g = gaps(P);
  assert.ok(P.length >= 14 && a.beats.length >= 7, `${P.length} P waves, ${a.beats.length} beats`); for (const x of g) assert.ok(Math.abs(x - 0.75) < 0.01, `P waves ${g.map(y => y.toFixed(2))} s apart`);
});

test('the bedside monitor: a demand pacer with the ECG leads off is still silent while the patient beats faster than it', () => {
  const p = mk(); p.dispatch({ type: 'defib.pads' }); p.dispatch({ type: 'pacing.set', on: true, rate: 50, mA: 120 }); p.run(20);   // sinus rhythm at ~72/min, pacer set to 50
  assert.equal(p.monitor.hr, null, 'the leads are not attached'); assert.equal(p.crises.pacing(p.monitor.hr ?? p.circ.hr), null, 'nothing is sent');
  const src = fs.readFileSync(new URL('../src/web/monitor.js', import.meta.url), 'utf8');
  assert.match(src, /pace: p\.crises\?\.pacing\(m\.hr \?\? p\.circ\.hr\)/, 'the monitor asks with the heart the patient really has');
});

test('a hyperkalaemic sine wave: the reading keeps the wide QRS but claims no QT, which cannot be measured', () => {
  const p = mk(); p.lytes.kBase = 8.9; p.run(1); const e = ecg12(p);   // K 8.9 mmol/L: the complexes are merging into a sine wave (higher still and the heart stops within the second)
  assert.ok(e.findings.includes('sine_wave'), 'the sine wave is named'); assert.ok(e.qrs > 140, `wide QRS, got ${e.qrs}`);
  assert.equal(e.qtReadable, false, 'no QTc is printed'); assert.equal(ecg12(mk()).qtReadable, true, 'a normal heart still prints one');
});
