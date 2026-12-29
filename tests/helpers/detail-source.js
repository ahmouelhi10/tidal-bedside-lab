// Every line of detail the engine can write under a scored criterion, read out of its source. A criterion says `detail:` and then an
// expression (`note:` for the end of one); each string or template in it is one sentence. A value put into a template is written as 7, unless it is a word (a drug,
// a side, a site): those are listed in WORDS with the words they can be. The few details joined from a list are in JOINED, whole.
import fs from 'node:fs';
import { SITES } from '../../src/engine/surgical.js';

const FILES = ['scenarios.js', 'demarche.js', 'team.js'];
const WORDS = {
  'f.side': ['L', 'R'], 'f.site': Object.keys(SITES), 'f.kind': ['tube', 'cannula'], 'w.def.source': ['urine', 'sputum'], 'daysTxt(days)': ['7 days'],
  'po.drug': ['amoxicillin', 'tmpsmx'], 'd.key': ['epinephrine', 'midazolam', 'calciumGluconate'], 'q.note': [''], fixedBy: ['oxygenate and ventilate'],
  k: ['lv'], "r[k] ?? '-'": ['-', 'hypokinetic'], 'key[k]': ['severely_hypokinetic'], want: ['lv_failure'], "r.dx ?? '-'": ['-', 'normal', 'rv_failure'],
};
const isQuote = (c) => c === "'" || c === '"' || c === '`';

/** The string or template that starts at s[i]: the sentences it can be, and the index after it. */
function literal(s, i) {
  let out = [''], j = i + 1;
  const add = (choices) => { out = out.flatMap(a => choices.map(b => a + b)); };
  while (s[j] !== s[i]) {
    if (s[j] === '\\') { add([s[j + 1]]); j += 2; }
    else if (s[i] === '`' && s.startsWith('${', j)) { const end = endOf(s, j + 2), inner = s.slice(j + 2, end); add(values(inner)); j = end + 1; }
    else add([s[j++]]);
  }
  return [out, j + 1];
}
/** Where the expression that starts at s[i] ends: at the bracket that closes around it, or at a comma or semicolon of its own level. */
function endOf(s, i) {
  for (let depth = 0; i < s.length; i++) {
    if (isQuote(s[i])) i = literal(s, i)[1] - 1;
    else if ('([{'.includes(s[i])) depth++;
    else if (')]}'.includes(s[i])) { if (depth-- === 0) return i; }
    else if (depth === 0 && (s[i] === ',' || s[i] === ';')) return i;
  }
  return i;
}
/** The strings an expression can give. One that is compared with something, or passed to a function, is not a text. */
function strings(x) {
  const out = [];
  for (let i = 0; i < x.length; i++) {
    if (!isQuote(x[i])) continue;
    const [all, end] = literal(x, i), before = x.slice(0, i).trimEnd();
    if (!/[=!]==?$|\w\($|\w\([^()]*,$/.test(before)) out.push(...all);
    i = end - 1;
  }
  return out;
}
function values(x) { const w = WORDS[x.trim()]; if (w) return w; const s = strings(x); return s.length ? s : ['7']; }

/** [sentence, where it is written] for every detail in the engine. */
export function detailSentences() {
  const out = new Map();
  for (const f of FILES) {
    const s = fs.readFileSync(new URL('../../src/engine/' + f, import.meta.url), 'utf8');
    for (const m of s.matchAll(/\b(detail|note): /g)) {
      const at = m.index + m[0].length, line = s.slice(0, at).split('\n').length;
      for (const x of strings(s.slice(at, endOf(s, at)))) if (/[a-z]{2}/i.test(x) && (m[1] === 'detail' || /^[ ,]/.test(x))) out.set(x, `${f}:${line}`);
    }
  }
  return [...out];
}

/** Details the engine joins from a list, as it writes them. */
export const JOINED = [
  '- SpO2 100%; + PaCO2 40; + MAP 90; + 12-lead done; + temperature control started; + cath lab activated',
  '+ SpO2 96%; - PaCO2 61; - MAP 41; - 12-lead missing; - temperature control not started; - cath lab activated',
  'given: vasopressin, calciumChloride, calciumGluconate, sodiumBicarbonate',
  '5/5: plax, psax, a4c, subcostal, ivc', '2/5: plax, ivc', 'plax > psax > a4c > subcostal > ivc',
  'lvef 15 (14.8), tapse 20 (20.1), ivc_max 18 (18.3), ivc_min 13 (13.2)', 'lvef -, tapse -, ivc_max -, ivc_min -, effusion -', 'lvef 83 (83), tapse -, ivc_max 19 (18.8), ivc_min 14 (14.2), effusion 13 (13.1)',
  'lv hyperkinetic, rv normal, rap 8, peri tamponade', 'lv severely_hypokinetic (expected hyperkinetic), rv dilated (expected normal), rap na (expected 3), peri effusion (expected none)', 'lv - (expected normokinetic), rv - (expected dilated), rap - (expected 15), peri - (expected tamponade)',
  'ceftriaxone iv + clarithromycin iv: active, atypical cover', 'levofloxacin iv: active, atypical cover, no active beta-lactam', 'piptazo iv: NOT active on the isolate, no atypical cover, unneeded MRSA cover, unneeded double Gram-negative cover, broader than the risk profile needs',
  'epinephrine 500 30 s after onset, 0.5 mg IM', 'epinephrine 200 30 s after onset, 200 mcg IM (0.5 mg is the dose)', 'epinephrine 50 30 s after onset, 50 mcg IV titrated', 'epinephrine 1000 30 s after onset, 1000 mcg IV in one bolus (titrate 20-50 mcg, or give 0.5 mg IM)',
  'lipid 83 21 s after onset (1.5 mL/kg)', 'phenylephrine 15 s after the fall', 'cpap at 1 min', 'glucose 20 at 2 min', 'glucagon 1 at 3 min', 'calciumGluconate 6.6 mmol at 1 min', '1 doses',
  'missed: IV access before induction; Pre-oxygenation FiO2 >= 0.9 for 3 min before induction (40%); Capnography to confirm the tube',
];
