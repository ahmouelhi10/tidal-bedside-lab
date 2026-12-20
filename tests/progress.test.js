// Learner progress (this browser only): spaced review picks what to practise again; level, profile and achievements.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dueOf, REVIEW, levelOf, profileOf, achievementsOf } from '../src/web/progress.js';

const NOW = Date.parse('2026-12-20T08:00:00Z');
const ago = (days) => new Date(NOW - days * 86400_000).toISOString();
const rec = (area, id, pct, days) => ({ at: ago(days), area, id, title: id, pct });

test('spaced review: a weak result comes back the next day, a good one after 30 days', () => {
  assert.deepEqual(REVIEW, { pass: 80, againAfterDays: 1, refreshAfterDays: 30 });
  const due = dueOf([rec('chal', 'svt', 45, 3), rec('resus', 'vf', 92, 40), rec('resus', 'pea', 95, 10), rec('chal', 'ptx', 30, 0.2)], NOW);
  assert.deepEqual(due.map(r => [r.id, r.why]), [['svt', 'again'], ['vf', 'refresh']]);
});

test('spaced review: only the latest attempt of a case counts', () => {
  assert.deepEqual(dueOf([rec('chal', 'svt', 40, 9), rec('chal', 'svt', 90, 2)], NOW), [], 'passed since: nothing due yet');
  assert.equal(dueOf([rec('chal', 'svt', 95, 60), rec('chal', 'svt', 50, 2)], NOW)[0].why, 'again', 'failed last time: again');
});

test('spaced review: weakest first, then the longest unpractised; at most three; free play and unscored never due', () => {
  const list = [rec('chal', 'a', 70, 2), rec('chal', 'b', 20, 2), rec('resus', 'c', 85, 31), rec('resus', 'd', 85, 90), rec('lab', 'free', 10, 5),
    { at: ago(5), area: 'skills', id: 'iv', pct: null }, rec('skills', 'e', 50, 4)];
  assert.deepEqual(dueOf(list, NOW).map(r => r.id), ['b', 'e', 'a']);
  assert.deepEqual(dueOf(list, NOW, 10).map(r => r.id), ['b', 'e', 'a', 'd', 'c']);
});

test('spaced review: odd entries do not break it', () => {
  assert.deepEqual(dueOf([], NOW), []);
  assert.deepEqual(dueOf([null, { area: 'chal', id: 'x', pct: 10, at: 'not a date' }, { area: 'chal', pct: 10, at: ago(3) }], NOW), []);
});

test('level, profile and achievements read the same history', () => {
  const list = [rec('resus', 'vf', 85, 1), rec('skills', 'iv', 100, 1)];
  assert.deepEqual(levelOf(list), { xp: 225, level: 1, into: 225, need: 400 });
  assert.equal(profileOf(list).resus.best, 85);
  const ach = Object.fromEntries(achievementsOf(list, { skillIds: ['iv'], challengeIds: [] }).map(a => [a.id, a.ok]));
  assert.equal(ach.first, true); assert.equal(ach.resus80, true); assert.equal(ach.allskills, true); assert.equal(ach.five, false);
});
