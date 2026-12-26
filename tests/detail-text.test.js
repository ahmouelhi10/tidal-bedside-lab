// The line of detail under each scored criterion (debrief, printed record, coach) is written by the engine in short English, with its
// own identifiers. A French learner must read French, an English learner must not read "lv_failure" or "calciumGluconate".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { detailSentences, JOINED } from './helpers/detail-source.js';
import { PHRASES, STEPS_FR } from '../src/web/detail-text.js';
import { DEMARCHE } from '../src/engine/demarche.js';
import { DRUGS } from '../src/engine/drugs.js';
import { ABX } from '../src/engine/infection.js';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {} };
globalThis.document ??= { documentElement: {} };
const { setLang, detailText, resultText } = await import('../src/web/i18n.js');
const say = (lang, msg) => { setLang(lang); try { return detailText(msg); } finally { setLang('en'); } };
const ALL = [...detailSentences(), ...JOINED.map(x => [x, 'joined'])];
const words = (s) => s.toLowerCase().match(/[\p{L}\d]+/gu) || [];

/** Written the same way in both languages: units, abbreviations and shared words. Drug names that do not change are added below. */
const SAME = new Set(['min', 'mmhg', 'mmol', 'mcg', 'spo2', 'fio2', 'paco2', 'etco2', 'eto2', 'ccf', 'kcl', 'bipap', 'cpap', 'tapse', 'cico', 'max', 'scalpel',
  'compressions', 'dose', 'doses', 'nadir', 'ventilation', 'transfusion', 'minimum', 'site', 'incision', 'membrane', 'palpation', 'bolus', 'laryngoscope', 'direct', 'induction', 'index', 'air', 'drain', 'total', 'agent', 'stable',
  'infection', 'place', 'positive', 'tazobactam', 'capture', 'calcium', 'double', 'gram']);

test('every line of detail the engine can write is in French on a French screen', () => {
  assert.ok(ALL.length > 200, `only ${ALL.length} sentences were found in the engine: the reader of the source is broken`);
  const names = new Set([...Object.keys(DRUGS), ...Object.keys(ABX)].flatMap(words)), left = [];
  for (const [msg, where] of ALL) {
    const fr = say('fr', msg), en = new Set(words(msg));
    const same = words(fr).filter(w => w.length > 2 && !/\d/.test(w[0]) && en.has(w) && !SAME.has(w) && !names.has(w));
    if (same.length) left.push(`${where} "${msg}" -> "${fr}" keeps: ${same.join(', ')}`);
  }
  assert.deepEqual(left, []);
});

test('no identifier of the engine is left in a line of detail, in either language', () => {
  const left = [];
  for (const [msg, where] of ALL) for (const lang of ['en', 'fr']) {
    const out = say(lang, msg);
    if (/[a-z]_[a-z]|undefined|null|NaN/.test(out) || /\b[a-z]{4,}[A-Z]/.test(out) || /\b(plax|psax|a4c|lvef|tapse|ivc_m|mcl2|mal5|aal5|fona|sga|ett|cpap|po|iv)\b/.test(out)) left.push(`${where} ${lang}: "${out}"`);
  }
  assert.deepEqual(left, []);
});

test('a translated line of detail keeps every number', () => {
  const count = (s) => (s.match(/\d+(\.\d+)?/g) || []).filter(x => x === '7' || x.length > 1).sort().join(' ');
  const lost = [];
  for (const [msg, where] of ALL) {
    if (/^epinephrine /.test(msg)) continue;   // the amount is written twice there; the French and the English line write it once
    for (const lang of ['en', 'fr']) if (count(say(lang, msg)) !== count(msg)) lost.push(`${where} ${lang}: "${msg}" -> "${say(lang, msg)}"`);
  }
  assert.deepEqual(lost, []);
  assert.equal(say('en', 'epinephrine 50 30 s after onset, 50 mcg IV titrated'), 'epinephrine 30 s after onset, 50 mcg IV titrated');
});

test('no phrase of the dictionary is left over from a sentence the engine no longer writes', () => {
  const written = new Set(ALL.map(([x]) => x)); assert.deepEqual(Object.keys(PHRASES).filter(x => !written.has(x)), []);
});

test('every step of every procedure has its French name, and none is left over', () => {
  const labels = new Set(Object.values(DEMARCHE).flatMap(d => d.checks.map(c => c.label)));
  assert.deepEqual([...labels].filter(l => !STEPS_FR[l]), []);
  assert.deepEqual(Object.keys(STEPS_FR).filter(l => !labels.has(l)), []);
  assert.equal(say('fr', 'missed: IV access before induction; Capnography to confirm the tube (40%)'), "oublié : voie veineuse avant l'induction ; capnographie pour confirmer la position de la sonde (40\u00a0%)");
});

test('words with two meanings take the clinical one', () => {
  assert.match(say('fr', '2 pass(es) in the right bronchi, 3 in total'), /bronches droites/);            // the right side, not the correct bronchi
  assert.match(say('fr', '2 g reached 40 s after the first run'), /première salve/);                      // a run of torsades, not an infusion
  assert.match(say('fr', 'stopped at 5 min'), /convulsions/);                                             // "arrêt" alone reads as a cardiac arrest
});

test('what an order gives back is worded in both languages', () => {
  const src = fs.readFileSync(new URL('../src/engine/scenarios.js', import.meta.url), 'utf8'), lines = src.split('\n').filter(l => l.includes('orderResult:')).join('\n');
  const texts = [...lines.slice(lines.indexOf('orderResult:')).matchAll(/\b(?:findings|note): '([^']+)'/g)].map(m => m[1]);
  assert.ok(texts.length >= 2);
  for (const x of texts) for (const lang of ['en', 'fr']) { setLang(lang); const out = resultText(x); setLang('en'); assert.notEqual(out, x, `${lang}: ${x}`); assert.doesNotMatch(out, /design|or_/); if (lang === 'fr') assert.match(out, /antérieur|attente/); }
});

test('the debrief, the printed record and the coach show the translated line, never the raw one', () => {
  for (const f of ['ui.js', 'coach.js']) {
    const raw = fs.readFileSync(new URL('../src/web/' + f, import.meta.url), 'utf8').split('\n')
      .filter(l => /(text|title|detail): [^,}]*\b(i|c|nx)\.detail\b/.test(l.replace(/detailText\((i|nx)\.detail\)|\b(i|nx)\.detail \?/g, '')) && !/d\.criteria\.map/.test(l));
    assert.deepEqual(raw, [], f);
  }
});
