// The log's wording of the notes (src/web/note-text.js): what the engine and the guided procedures record, in words, in both languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { measured, noteWords, engineNoteFr, CAUSE } from '../src/web/note-text.js';
import { describe } from '../src/web/handson-eval.js';
import { PROCEDURES } from '../src/web/procedures.js';
import { CAUSES } from '../src/engine/cpr.js';
import { SITES } from '../src/engine/surgical.js';

const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'engine');
const TOOLS = { scalpel: { en: 'Scalpel', fr: 'Bistouri' }, ivCannula: { en: 'IV cannula', fr: 'Cathéter IV' } };
const C = (fr) => ({ fr, procs: PROCEDURES, tools: TOOLS, level: (k) => ({ beginner: fr ? 'Débutant' : 'Beginner' })[k], crit: (id) => (id === 'epi_timing' ? (fr ? 'Adrénaline à temps' : 'Adrenaline on time') : null) });
const en = (s) => noteWords(s, C(false)), fr = (s) => noteWords(s, C(true));

/** A value for each expression the engine writes into a note: a new one has to be added here, with its French. */
const SAMPLE = { 'ev.site': 'ijv', fr: '28', side: 'R', site: 'mal5', needleMm: '80', 'ev.volumeMl': '10', technique: 'scalpel_bougie', approach: 'palpate', 'p.tube.depth': '22', 'ev.amount': '12.5', 'Math.round(ml)': '40', cause: 'hypoxia', 'cx.cause': 'local_anaesthetic' };
const sample = (x) => { const e = x.trim(); if (Object.hasOwn(SAMPLE, e)) return SAMPLE[e]; const q = /\?[^']*'([^']*)'/.exec(e); assert.ok(q, `a note of the engine contains \${${e}}: give a sample value here and its French in note-text.js`); return q[1]; };

test('every note the engine can write has its French words', () => {
  const seen = [];
  for (const f of fs.readdirSync(ENGINE).filter(f => f.endsWith('.js'))) for (const line of fs.readFileSync(path.join(ENGINE, f), 'utf8').split('\n')) for (const m of line.matchAll(/notes\.push\(\{ t(?:: [\w.]+)?, text: (?:'([^']*)'(?: \+ ([\w.]+))?|`((?:[^`\\]|\\.)*)`)/g)) {
    const s = m[1] != null ? m[1] + (m[2] ? (m[1] === 'instructor: ' ? 'x' : sample(m[2])) : '') : m[3].replace(/\$\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, e) => sample(e));
    if (s.startsWith('instructor: ')) continue;                                  // never shown to the learner (sim.js)
    seen.push(s); const x = engineNoteFr(s); assert.ok(x, `no French for the engine note "${s}" (${f})`); assert.equal(fr(s), x); assert.equal(en(s), s, 'the English is the engine\'s own');
  }
  assert.ok(seen.length >= 35, `the scan found the notes (${seen.length})`);
  for (const k of Object.keys(CAUSES)) assert.ok(CAUSE[k], `the cause "${k}" has no French name`);
  for (const k of Object.keys(SITES)) assert.ok(!engineNoteFr(`needle decompression L ${k} 80 mm: air released`).includes(k), `the needle site "${k}" has no French name`);
  for (const k of ['ijv', 'scv', 'fem']) assert.ok(!engineNoteFr(`central line (${k}) in place`).includes(k), k);
});

test('a guided step is named, not coded, in every procedure and in both languages', () => {
  for (const p of PROCEDURES) for (const st of p.steps) for (const [say, k] of [[en, 'en'], [fr, 'fr']]) for (const how of ['', ' (skipped)', ' (early)', ' (warn)', ' (already in place)', ' [hands-on: dist 1.2 cm, depth 4 cm, 2 failed attempt(s)]']) {
    const x = say(`guide ${p.id}: ${st.id}${how}`); assert.ok(x.includes(st[k]), `${p.id}.${st.id}${how}: ${x}`); assert.doesNotMatch(x, /guide |hands-on|\(skipped\)/);
  }
});

test('the wording of a guided procedure, from its start to its end', () => {
  const df = PROCEDURES.find(p => p.id === 'defib'); assert.equal(en('guide defib: start'), `Guided procedure: ${df.en}`); assert.equal(fr('guide defib: start'), `Geste guidé : ${df.fr}`);
  assert.match(en('guide defib: pads (skipped)'), /^– .+: skipped$/); assert.match(fr('guide defib: pads (skipped)'), /^– .+ : passé$/);
  assert.match(en('guide iv: insert [hands-on: dist 1.2 cm, depth 2 cm, 1 failed attempt(s)]'), /^✓ .+ \(after 1 missed attempt\)$/); assert.match(fr('guide iv: insert [hands-on: dist 1.2 cm, depth 2 cm, 3 failed attempt(s)]'), /\(après 3 essais ratés\)$/);
  assert.match(en('guide attempt defib: pads failed (wrong instrument scalpel)'), /^✗ .+: wrong instrument \(Scalpel\)$/); assert.match(fr('guide attempt defib: pads failed (wrong instrument scalpel)'), /^✗ .+ : mauvais instrument \(Bistouri\)$/);
  assert.match(en('guide attempt iv: insert failed (dist 6.5 cm, depth 0.4 cm)'), /missed \(off by 6\.5 cm, depth 0\.4 cm\)$/); assert.match(fr('guide attempt iv: insert failed (dist 6.5 cm, depth 0.4 cm)'), /raté \(écart 6,5 cm, profondeur 0,4 cm\)$/);
  assert.equal(en('guide defib: end 5/9 in order, 1 early, 0 with a problem, 3 skipped'), `${df.en}: finished, 5/9 steps in order, 1 too early, 0 with a problem, 3 skipped`); assert.match(fr('guide defib: end 5/9 in order, 1 early, 0 with a problem, 3 skipped'), /terminé, 5\/9 étapes dans l'ordre, 1 trop tôt/);
});

test('the level, the senior\'s hints and the pupils; an unknown note is shown as it is', () => {
  assert.equal(en('level: beginner'), 'Level: Beginner'); assert.equal(fr('level: beginner'), 'Niveau : Débutant');
  assert.equal(en('senior hint: epi_timing'), "Senior's hint: Adrenaline on time"); assert.equal(fr('senior hint (unprompted): epi_timing'), 'Conseil du senior : Adrénaline à temps');
  assert.equal(fr('exam: pupils'), 'Examen des pupilles'); assert.equal(fr('something new'), 'something new'); assert.equal(en('guide nosuch: step'), 'guide nosuch: step');
});

test('what a hands-on step measured is said in words on the step too; the recorded note keeps its form', () => {
  const all = describe({ distCm: 1.2, lengthCm: 3.4, angleDeg: 12, depthCm: 4, seconds: 2.5 });
  assert.equal(measured(all, false), 'off by 1.2 cm, length 3.4 cm, angle 12°, depth 4 cm, 2.5 s');
  assert.equal(measured(all, true), 'écart 1,2 cm, longueur 3,4 cm, angle 12°, profondeur 4 cm, 2,5 s');
  const ui = fs.readFileSync(path.join(ENGINE, '..', 'web', 'ui.js'), 'utf8');
  assert.match(ui, /said\.push\(\(\) => `\$\{hand\.res\.ok \? '✓' : '✗'\} \$\{measured\(hand\.note, getLang\(\) === 'fr'\)\}`\)/, 'said in words, and said again after a language switch');
  assert.match(ui, /\[hands-on: \$\{hand\.note\}/);
});

test('the log shows these words: main.js asks ui.js, and ui.js gives a criterion the name the coach uses', () => {
  const read = (f) => fs.readFileSync(path.join(ENGINE, '..', 'web', f), 'utf8'), ui = read('ui.js');
  assert.match(read('main.js'), /addEventListener\('note', \(e\) => ui\.log\(\(\) => ui\.noteText\(e\.detail\.text\)\)\)/, 'given as a function, so a language switch says the journal again');
  assert.match(ui, /import \{ measured, noteWords \} from '\.\/note-text\.js'/); const fn = /\n  noteText\(s\) \{([\s\S]*?)\n  \}\n/.exec(ui); assert.ok(fn, 'noteText in ui.js');
  assert.match(fn[1], /return noteWords\(s, \{ fr: getLang\(\) === 'fr', procs: PROCEDURES, tools: TOOLS, level: /); assert.match(fn[1], /this\.coach\?\.checklist\(/);
  assert.doesNotMatch(ui, /act\(\{ type: 'note', text: (?:this\.)?noteWords|dispatch\([^)]*noteWords/, 'only what is shown changes: the recorded note is what the score reads');
});
