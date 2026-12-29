// French coverage that the interface cannot check for itself: every case's own text, and the engine's refusals.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document ??= { documentElement: {} };                 // setLang() sets the page language
const { setLang, scenarioText, critName, CRITERION_FR, errText, t } = await import('../src/web/i18n.js');
const { SCENARIOS, scenarioList } = await import('../src/engine/scenarios.js');
const { Patient } = await import('../src/engine/patient.js');

test('every case has a French summary and as many French objectives as English ones', () => {
  setLang('fr');
  for (const s of scenarioList()) {
    const f = scenarioText(s);
    assert.notEqual(f.summary, s.summary, s.id + ': summary still in English');
    assert.equal(f.learning?.length, s.learning?.length, s.id + ': objectives');
  }
  setLang('en');
});

test("the label on every case card is in the learner's language", () => {
  const kinds = [...new Set(scenarioList().map(s => s.kind))], ui = fs.readFileSync(new URL('../src/web/ui.js', import.meta.url), 'utf8');
  assert.ok(kinds.length >= 6);
  for (const lang of ['en', 'fr']) { setLang(lang); for (const k of kinds) assert.ok(!t('kind_' + k).startsWith('kind_'), `${lang}: "${k}" has no label`); }
  assert.equal(t('kind_Anaesthesia'), 'Anesthésie'); assert.equal(t('kind_Emergency'), 'Urgences');
  assert.doesNotMatch(ui, /class: 'badge kind', text: s\.kind/, 'the card shows the label, not the word the code uses');
  setLang('en');
});

test('a case is named and explained in the language of the screen: no page reads its English texts straight from the engine', () => {
  const dir = new URL('../src/web/', import.meta.url), bad = []; let files = 0;
  for (const f of fs.readdirSync(dir, { recursive: true }).filter(x => x.endsWith('.js'))) { files++; for (const m of fs.readFileSync(new URL(f.replaceAll('\\', '/'), dir), 'utf8').matchAll(/SCENARIOS\[[^\]]+\]\??\.(title|summary|learning)\b/g)) bad.push(`${f}: ${m[0]}`); }
  assert.ok(files > 20); assert.deepEqual(bad, [], 'use scenarioText()');   // the coach listed the key points in English on a French screen
});

test("every refusal the engine or the client can give is translated", () => {
  setLang('fr');
  for (const file of ['engine/patient.js', 'engine/ett.js', 'engine/infection.js', 'web/sim.js', 'web/live.js']) {
    const src = fs.readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
    for (const m of src.matchAll(/ok: false, error: '([^']+)'/g)) assert.notEqual(errText(m[1]), m[1], `${file}: "${m[1]}"`);
  }
  assert.equal(errText('ceftriaxone is already prescribed'), 'ceftriaxone est déjà prescrit');
  assert.equal(errText('something new'), 'something new', 'unknown messages are shown as they are');
  setLang('en'); assert.equal(errText('not charged'), 'not charged');
});

/** The numbers a text gives: doses, limits, delays, years. Gas names (SpO2, CO2) and ranks (2nd, 5e) are not numbers here, and "an hour" or "l'heure" is 1 h. */
const numbersOf = (s) => [...new Set([...s.replace(/\b[A-Za-z]*O2\b/g, ' ').replace(/\b\d+(?:st|nd|rd|th|er|re|e)\b/g, ' ').replace(/\b60 min\b/g, '1 h')
  .replace(/\b(?:an?|one|the) (hour|minute)\b|\b(?:une |la |l['’])(heure|minute)\b/gi, (m, en, fr) => (/^h/i.test(en || fr) ? '1 h' : '1 min'))
  .replace(/(\d),(?=\d)/g, '$1.').matchAll(/\d+(?:\.\d+)?/g)].map(m => Number(m[0])))].sort((a, b) => a - b);

test('a French learner reads the same numbers as an English one, in every case text and every line of the score', () => {
  assert.deepEqual(numbersOf('dans l’heure, 0,25 mL/kg/min, SpO2 >= 90 %, 5e espace'), [0.25, 1, 90]); assert.deepEqual(numbersOf('within an hour, 0.25 mL/kg/min, SaO2 >= 90 %, 5th space'), [0.25, 1, 90]);
  let n = 0; const bad = [];
  const same = (where, en, fr) => { n++; const a = numbersOf(en).join(' '), b = numbersOf(fr).join(' '); if (a !== b) bad.push(`${where}: [${a}] ${en} / [${b}] ${fr}`); };
  setLang('fr');
  for (const [id, sc] of Object.entries(SCENARIOS)) {
    const f = scenarioText({ id, title: sc.title, summary: sc.summary, learning: sc.learning });
    same(`${id} title`, sc.title, f.title); same(`${id} summary`, sc.summary, f.summary); sc.learning.forEach((x, i) => same(`${id} key point ${i + 1}`, x, f.learning[i]));
    for (const c of sc.score()) { assert.notEqual(critName(c), c.label, `${id} ${c.id}: still in English`); same(`${id} ${c.id}`, c.label, critName(c)); }
  }
  setLang('en');
  assert.ok(n > 400, `only ${n} pairs compared`); assert.deepEqual(bad, []);   // doses were once corrected in English only: lipid over 2-3 min, adrenaline "within 5 min"
});

test("a ward patient's text gives the numbers that their chart opens with", () => {
  const READ = { temp: /(\d+(?:[.,]\d+)?) °?C\b/, rr: /\b(?:RR|FR) (\d+)/, spo2: /SpO2 (\d+) %/, bp: /\b(?:BP|PA) (\d+\/\d+)/ }; let n = 0;
  for (const lang of ['en', 'fr']) {
    setLang(lang);
    for (const [id, sc] of Object.entries(SCENARIOS)) if (sc.ward) for (const seed of [1, 2, 3]) {
      const text = scenarioText({ id, title: sc.title, summary: sc.summary, learning: sc.learning }).summary, v = new Patient({ ...sc.spec }, { seed, scenario: sc }).ward.vitals();
      const chart = { ...v, bp: `${v.sbp}/${v.dbp}` };
      for (const [k, re] of Object.entries(READ)) { const m = text.match(re); if (m) { n++; assert.equal(m[1].replace(',', '.'), String(chart[k]), `${id}, ${lang}: ${k}`); } }
    }
  }
  assert.ok(n >= 30, `only ${n} numbers compared`);                    // the pneumonia text said 30 breaths a minute beside a chart that showed 27
  for (const [lang, lobes] of [['en', /lower and middle lobe/], ['fr', /lobes inférieur et moyen/]]) { setLang(lang); assert.match(t('wd_f_' + SCENARIOS.inf_cap.ward.cxr), lobes); }
  setLang('en');
});

test('a score line whose target changes from case to case changes in French too', () => {
  const lines = Object.values(SCENARIOS).flatMap(sc => sc.score()), labels = new Set(lines.map(c => c.label)), byId = new Map();
  for (const c of lines) byId.set(c.id, (byId.get(c.id) ?? new Map()).set(c.label, c));
  setLang('fr'); let many = 0;
  for (const [id, m] of byId) if (m.size > 1) { many++; assert.equal(new Set([...m.values()].map(critName)).size, m.size, `${id}: ${[...m.keys()].join(' / ')}`); }
  setLang('en');
  assert.ok(many >= 6, `${many} score lines with more than one target`);
  assert.deepEqual(Object.keys(CRITERION_FR).filter(k => !/^[a-z][a-z0-9_]*$/.test(k) && !labels.has(k)), [], 'a French name filed under an English label that no case uses');
});

test('nothing in the app names an edition it has replaced', () => {
  // Add the old name here when a reference is refreshed: the French texts once kept the previous edition.
  const OLD = /Rudski|Nagueh et al\., 2016|DAS 2015|Surviving Sepsis(?: Campaign)?(?: guidelines)? 2021|GOLD 202[0-6]|GINA 202[0-5]/;
  const dir = new URL('../src/', import.meta.url), bad = []; let files = 0;
  for (const f of fs.readdirSync(dir, { recursive: true }).map(x => x.replaceAll('\\', '/')).filter(x => x.endsWith('.js') && x !== 'engine/references.js')) {
    files++; fs.readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((line, i) => { const m = line.match(OLD); if (m) bad.push(`${f}:${i + 1} ${m[0]}`); });
  }
  assert.ok(files > 50, `only ${files} files read`); assert.deepEqual(bad, []);
});
