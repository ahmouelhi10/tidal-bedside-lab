// French coverage that the interface cannot check for itself: every case's own text, and the engine's refusals.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document ??= { documentElement: {} };                 // setLang() sets the page language
const { setLang, scenarioText, errText, t } = await import('../src/web/i18n.js');
const { scenarioList } = await import('../src/engine/scenarios.js');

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
