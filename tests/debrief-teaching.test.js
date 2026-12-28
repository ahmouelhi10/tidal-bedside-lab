// The debrief that teaches: a reason and a source for every criterion (EN, FR), practising a moment again,
// missed points coming back in the review, and the crisis checklists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scen } from './helpers/bots.js';
import { expertRun, idleRun } from './helpers/experts.js';
import { SCENARIOS, scoreSession } from '../src/engine/scenarios.js';
import { replay } from '../src/engine/patient.js';
import { buildTimeline } from '../src/engine/timeline.js';
import { REFERENCES } from '../src/engine/references.js';
import { DRUGS } from '../src/engine/drugs.js';
import { criterionWatcher, missedOf, logBefore, backTo, PASS } from '../src/engine/practice.js';
import { dueOf, missedIn, missedLast } from '../src/web/progress.js';
globalThis.document ??= { documentElement: {} };
const { setLang, CRITERION_FR } = await import('../src/web/i18n.js');
const { WHY, whyOf, sourceOf, shortCite } = await import('../src/web/why.js');
const { CARDS, cardText, cardsOpened, NOTE } = await import('../src/web/crisis-cards.js');

const criteria = Object.values(SCENARIOS).flatMap(s => s.score());

test('every criterion has a reason in English and in French, a French name and a source that can be shown', () => {
  for (const id of new Set([...criteria.map(c => c.id), 'closed_loop'])) {
    assert.equal(WHY[id]?.length, 2, id); assert.ok(WHY[id].every(s => s.length > 30), id); assert.notEqual(WHY[id][0], WHY[id][1], id);
    assert.ok(CRITERION_FR[id], id + ': French name');
  }
  for (const c of criteria) { const s = sourceOf(REFERENCES, c.ref); assert.ok(s.kind === 'own' || c.ref === 'textbook' || (s.cite.length > 10 && s.cite.length < 330), `${c.ref}: ${s.cite}`); }
  const ids = Object.keys(REFERENCES).filter(x => /[0-9_]/.test(x)); for (const c of criteria) { const s = sourceOf(REFERENCES, c.ref); assert.ok(!ids.some(x => s.cite?.includes(x)), `${c.ref}: shows a name only the code knows: ${s.cite}`); }
  setLang('fr'); assert.equal(whyOf('aspirin'), WHY.aspirin[1]); setLang('en'); assert.equal(whyOf('nope'), null); assert.equal(whyOf('constructor'), null);
});

test('every drug has a source short enough to read when hovering over it in the drug panel', () => {
  for (const [k, d] of Object.entries(DRUGS)) { const c = shortCite(REFERENCES[d.ref]?.cite); assert.ok(c.length > 10 && c.length < 330, `${k} (${d.ref}): ${c.length} characters`); }
  assert.equal(shortCite(undefined), '');
});

test('a source is never shown as stronger than it is', () => {
  assert.equal(sourceOf(REFERENCES, 'design').kind, 'own');
  assert.equal(sourceOf(REFERENCES, 'textbook').kind, 'unread');
  for (const [id, r] of Object.entries(REFERENCES)) assert.equal(sourceOf(REFERENCES, id).kind === 'read', r.status === 'VERIFIED', id);
});

test('watching the criteria does not change the replay, and an arrest point goes back to the arrest', () => {
  const p = scen('stemi_vf', 3); expertRun(p, 'stemi_vf');
  const w = criterionWatcher(SCENARIOS.stemi_vf.score(), 'ACLS'); let arrest = null;
  const tl = buildTimeline({ spec: SCENARIOS.stemi_vf.spec, seed: 3, scenario: 'stemi_vf', log: p.log, until: p.t }, SCENARIOS, 5, q => { w.sample(q); if (arrest === null && q.arrest.arrested) arrest = q.t; });
  assert.equal(tl.hash, p.stateHash());
  for (const id of ['t_first_shock', 't_first_compression', 'airway_vent']) { const b = w.backTo(id); assert.ok(b < arrest && b >= arrest - 40, `${id}: ${b}, arrest ${arrest}`); }
  assert.equal(w.backTo('aspirin'), 0);
});

test('a retry point is a whole second inside the time the learner played', () => {
  assert.equal(backTo(100), 80); assert.equal(backTo(5), 0); assert.equal(backTo(1000, 300), 280); assert.equal(backTo(100.7, 300), 80);
});

test('the kept log rebuilds the very same patient, for every case', () => {
  for (const id of Object.keys(SCENARIOS)) {
    const p = scen(id, 5); p.dispatch({ type: 'note', text: 'level: beginner' }); p.run(40); p.dispatch({ type: 'iv.access' }); p.run(20);
    const at = p.stateHash(), t = p.t, n = p.log.length;
    p.dispatch({ type: 'o2.mask', fio2: 1 }); p.run(30);
    const kept = logBefore(p.log, t); assert.equal(kept.length, n, id);
    const q = replay({ spec: SCENARIOS[id].spec, seed: 5, scenario: id, log: kept, until: t }, SCENARIOS);
    assert.equal(q.stateHash(), at, id);
    assert.deepEqual(logBefore(p.log, 0).map(e => e.text), ['level: beginner'], id + ': from the start only the level stays');
  }
});

test('the missed points are those under the pass mark, most points lost first, and come back in the review', () => {
  const p = scen('anaphylaxis', 2); idleRun(p, 'anaphylaxis'); const sc = scoreSession(p), m = missedOf(sc);
  assert.ok(m.length); assert.ok(m.every(i => i.points / i.weight < PASS));
  for (let i = 1; i < m.length; i++) assert.ok(m[i - 1].weight - m[i - 1].points >= m[i].weight - m[i].points);
  assert.deepEqual(missedOf(null), []);
  const day = 86400_000, now = Date.UTC(2026, 11, 23), at = (d) => new Date(now - d * day).toISOString();
  const r = (id, d, pct, missed) => ({ at: at(d), area: 'chal', id, title: id, pct, ...(missed ? { missed } : {}) });
  assert.deepEqual(dueOf([r('a', 8, 85, ['x']), r('b', 6, 85, ['x']), r('c', 8, 85, []), r('d', 8, 85)], now).map(x => x.id), ['a']);
  assert.deepEqual(dueOf([r('p', 8, 85, ['x']), r('f', 40, 90), r('w', 2, 50)], now).map(x => x.why), ['again', 'points', 'refresh']);
  assert.deepEqual(missedLast([r('a', 9, 50, ['x', 'y']), r('a', 2, 85, ['y'])], 'a'), ['y']);
  assert.deepEqual(missedLast([], 'a'), []); assert.deepEqual(missedIn({ missed: 'junk' }), []); assert.deepEqual(missedIn({ missed: [1, 'x', null] }), ['x']);
});

test('the crisis checklists are complete in both languages, cite known references, and only leave a note', () => {
  assert.equal(new Set(CARDS.map(c => c.id)).size, CARDS.length);
  for (const c of CARDS) {
    assert.ok(c.refs.length && c.refs.every(r => REFERENCES[r]), c.id); assert.ok(c.steps.length >= 4 && c.steps.length <= 8, c.id);
    for (const [en, fr] of [c.title, ...c.steps]) { assert.ok(en && fr, c.id); }
  }
  setLang('fr'); assert.equal(cardText(CARDS[0]).title, 'Arrêt cardiaque'); setLang('en');
  const run = (cards) => { const p = scen('hyperkalaemia', 4); p.run(30); if (cards) { p.dispatch({ type: 'note', text: NOTE + 'hyperk' }); p.dispatch({ type: 'note', text: NOTE + 'hyperk' }); p.dispatch({ type: 'note', text: NOTE + 'nope' }); } p.run(60); return p; };
  const a = run(true), b = run(false);
  assert.equal(a.circ.hr, b.circ.hr); assert.equal(scoreSession(a).pct, scoreSession(b).pct);
  assert.deepEqual(cardsOpened(a.log), [{ id: 'hyperk', t: 30 }]);
});
