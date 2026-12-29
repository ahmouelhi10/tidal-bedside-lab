// Structured debrief: moment detection on replayed timelines and self-assessment calibration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mk, scen } from './helpers/bots.js';
import { SCENARIOS } from '../src/engine/scenarios.js';
import { buildTimeline, keyActionTimes, wardKeyTimes } from '../src/engine/timeline.js';
import { findEpisodes, debriefMoments, calibration, MIN_EPISODE_S, MAX_MOMENTS, PEARLS_PHASES, LACTATE_HIGH } from '../src/engine/debrief.js';
import { wardExpert } from './helpers/ward.js';

const synth = (spo2) => ({ t: spo2.map((_, i) => i * 5), spo2, hr: spo2.map(() => 80), map: spo2.map(() => 80), arrested: spo2.map(() => 0), events: [] });

test('episodes: only runs below the threshold lasting at least a minute count, with their nadir', () => {
  const tl = synth([97, 97, 88, 85, 84, 86, 87, 88, 89, 88, 87, 86, 85, 88, 89, 95, 96, 89, 88, 97]);
  const ep = findEpisodes(tl, 'spo2', v => v < 90);
  assert.equal(ep.length, 1, 'the 10 s dip at the end is too short');
  assert.equal(ep[0].start, 10); assert.ok(ep[0].dur >= MIN_EPISODE_S); assert.equal(ep[0].extreme, 84);
});

test('a cardiac arrest case: the arrest is a moment, and low SpO2 / MAP during it are not raised separately', () => {
  const id = 'witnessed_vf';                          // collapses into VF about half a minute in
  const p = scen(id, 3);
  p.run(10); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true } });
  p.run(40); p.dispatch({ type: 'cpr.start' }); p.run(120);
  const tl = buildTimeline({ spec: p.spec, seed: 3, scenario: id, log: p.log, until: p.t }, SCENARIOS, 5);
  const m = debriefMoments(tl, keyActionTimes(tl.events));
  const arrest = m.find(x => x.kind === 'arrest');
  assert.ok(arrest, 'arrest raised: ' + JSON.stringify(m.map(x => x.kind)));
  assert.equal(arrest.action?.type, 'cpr.start', 'first action after the arrest began is reported');
  assert.ok(!m.some(x => x.kind === 'hypoxaemia' || x.kind === 'hypotension'), 'no duplicate moments inside the arrest');
});

test('a well-run healthy case raises nothing physiological; missing monitoring is raised', () => {
  const p = mk(); p.run(300);
  const tl = buildTimeline({ spec: p.spec, seed: 1, scenario: null, log: p.log, until: p.t }, SCENARIOS, 5);
  const m = debriefMoments(tl, keyActionTimes(tl.events));
  assert.deepEqual(m.map(x => x.kind), ['no_monitoring']);
});

test('haemorrhage without treatment: hypotension is raised with its nadir, at most a few moments', () => {
  const p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true } });
  p.dispatch({ type: 'bleed.set', mlPerMin: 250 }); p.run(900);
  const tl = buildTimeline({ spec: p.spec, seed: 1, scenario: null, log: p.log, until: p.t }, SCENARIOS, 5);
  const m = debriefMoments(tl, keyActionTimes(tl.events));
  const h = m.find(x => x.kind === 'hypotension');
  assert.ok(h && h.value < 65, JSON.stringify(m));
  assert.ok(m.length <= MAX_MOMENTS);
  for (let i = 1; i < m.length; i++) assert.ok(m[i].t >= m[i - 1].t, 'in time order');
});

test('calibration: within 10 points is accurate, otherwise over- or under-estimation', () => {
  assert.deepEqual(calibration(75, 70), { diff: 5, verdict: 'accurate' });
  assert.deepEqual(calibration(90, 55), { diff: 35, verdict: 'over' });
  assert.deepEqual(calibration(40, 72), { diff: -32, verdict: 'under' });
  assert.equal(calibration(NaN, 50), null);
  assert.deepEqual([...PEARLS_PHASES], ['reactions', 'description', 'analysis', 'summary']);
});

// ----------------------------------------------------- an infectiology ward stay is debriefed on its own clock (hours)
test('a ward stay carries its recorded course, and the curves are the chart, not a resting body', () => {
  const p = scen('inf_esbl');
  wardExpert(p, 'inf_esbl');
  const tl = buildTimeline({ spec: p.spec, seed: 1, scenario: 'inf_esbl', log: p.log, until: p.t }, SCENARIOS, 5);
  assert.ok(tl.ward, 'the timeline carries the stay');
  assert.ok(tl.ward.obs.length > 24, `the recorded observations: ${tl.ward.obs.length}`);
  assert.equal(tl.ward.h, p.ward.h);
  const first = tl.ward.obs[0], last = tl.ward.obs[tl.ward.obs.length - 1];
  assert.ok(first.hr > 100 && last.hr < first.hr - 15, `treated over the stay: ${first.hr} -> ${last.hr}`);
  // the bedside samples are the chart's patient too (a stay spends almost no bedside time, so there are few of them)
  assert.equal(Math.round(tl.hr.at(-1)), last.hr, 'the last bedside sample is the chart, not a resting 72');
  assert.equal(Math.round(tl.spo2.at(-1)), last.spo2);
  // every order is stamped with the hour of the stay it was given at
  const orders = tl.events.filter(e => e.type.startsWith('ward.'));
  assert.ok(orders.length > 5 && orders.every(e => Number.isInteger(e.h)), 'each ward action carries its hour');
});

test('ward moments are hours of the stay, and the monitor is never the complaint', () => {
  const p = scen('inf_esbl');
  p.dispatch({ type: 'ward.advance', hours: 24 });                       // nothing done for a day
  const tl = buildTimeline({ spec: p.spec, seed: 1, scenario: 'inf_esbl', log: p.log, until: p.t }, SCENARIOS, 5);
  const m = debriefMoments(tl, keyActionTimes(tl.events));
  assert.ok(m.length, 'an untreated day is worth discussing');
  assert.ok(m.every(x => x.ward === true), 'every moment is on the ward clock');
  assert.ok(!m.some(x => x.kind === 'no_monitoring' || x.kind === 'late_monitoring'), 'a ward round needs no monitor');
  const lac = m.find(x => x.kind === 'lactate');
  assert.ok(lac && lac.value > LACTATE_HIGH, `the lactate is raised: ${lac && lac.value}`);
  assert.ok(m.every(x => x.action === null), 'letting the hours go by is not an action');
  assert.ok(m.every(x => x.t <= 24 && (x.dur ?? 0) <= 24), 'times are hours of the stay, not seconds');
  const k = wardKeyTimes(tl.events);
  assert.equal(k.firstAbx, null, 'no antibiotic was given');
  assert.equal(k.cultures, null);
});

test('a ward moment names what was done about it, and a lactate of exactly 2 is not raised (REF singer2016)', () => {
  const p = scen('inf_esbl');
  p.dispatch({ type: 'ward.advance', hours: 6 });
  p.dispatch({ type: 'ward.sample', kind: 'blood' });
  p.dispatch({ type: 'ward.advance', hours: 12 });
  const tl = buildTimeline({ spec: p.spec, seed: 1, scenario: 'inf_esbl', log: p.log, until: p.t }, SCENARIOS, 5);
  const lac = debriefMoments(tl).find(x => x.kind === 'lactate');
  assert.equal(lac.action.type, 'ward.sample', 'the cultures, not the hours before them');
  assert.equal(lac.action.t, 6, 'at the hour of the stay they were taken');
  const stay = (lactate) => debriefMoments({ events: [], ward: { h: 8, obs: [0, 4, 8].map(h => ({ h, spo2: 97, sbp: 120, dbp: 72, lactate })) } });
  assert.deepEqual(stay(2), []);
  assert.deepEqual(stay(2.1).map(x => [x.kind, x.t, x.dur, x.value]), [['lactate', 0, 8, 2.1]]);
});

test('an arrest during a ward stay is still debriefed, in bedside minutes beside the hours of the stay', () => {
  const p = scen('inf_cap');
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true } });
  p.dispatch({ type: 'ward.advance', hours: 8 }); p.run(30);
  p.dispatch({ type: 'instructor.inject', what: 'vf' }); p.run(10);
  p.dispatch({ type: 'defib.pads' }); p.dispatch({ type: 'cpr.start' }); p.run(120);
  const tl = buildTimeline({ spec: p.spec, seed: 1, scenario: 'inf_cap', log: p.log, until: p.t }, SCENARIOS, 5);
  const m = debriefMoments(tl, keyActionTimes(tl.events));
  const ar = m.find(x => x.kind === 'arrest');
  assert.ok(ar, `the arrest is raised: ${m.map(x => x.kind)}`);
  assert.ok(!ar.ward, 'in bedside seconds, so it reads in minutes and can be practised again');
  const inj = tl.events.find(e => e.type === 'instructor.inject');
  assert.ok(ar.t >= inj.t && ar.t <= inj.t + 5, `at the second it happened (sampled every 5 s): ${ar.t} vs ${inj.t}`);
  assert.equal(ar.action.type, 'defib.pads', 'what was done about it');
  assert.equal(m[0], ar, 'and it is the first thing discussed');
  assert.ok(m.slice(1).every(x => x.ward === true), 'the rest of the stay stays on the ward clock');
  assert.ok(m.length <= MAX_MOMENTS);
});

test('during a stay, what the bedside added is raised in minutes; the stay itself is not raised twice', () => {
  const stay = (bedside) => {
    const p = scen('inf_cap');
    p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true } });
    p.dispatch({ type: 'ward.advance', hours: 8 }); p.run(60);
    if (bedside) p.dispatch(bedside);
    p.run(240);
    const tl = buildTimeline({ spec: p.spec, seed: 1, scenario: 'inf_cap', log: p.log, until: p.t }, SCENARIOS, 5);
    return { tl, m: debriefMoments(tl, keyActionTimes(tl.events)) };
  };
  const quiet = stay(null);
  assert.ok(quiet.m.length, 'the stay itself is still discussed');
  assert.ok(quiet.m.every(x => x.ward === true), `nothing was done at the bedside, so nothing is raised in seconds: ${JSON.stringify(quiet.m.map(x => [x.kind, x.ward]))}`);
  assert.ok(quiet.tl.chart && quiet.tl.chart.spo2.length === quiet.tl.spo2.length, 'the stay course is carried beside the bedside samples');
  assert.ok(quiet.tl.spo2.at(-1) < 90, 'even though the chart itself reads below 90');

  const blocked = stay({ type: 'instructor.inject', what: 'airway_obstruction' });
  const hyp = blocked.m.find(x => x.kind === 'hypoxaemia' && !x.ward);
  assert.ok(hyp, `an obstructed airway is raised: ${JSON.stringify(blocked.m.map(x => [x.kind, x.ward]))}`);
  assert.ok(hyp.value < 60, `far below the chart's own saturation: ${hyp.value}`);
  assert.ok(hyp.t >= 60 && hyp.dur > 60, `in bedside seconds: at ${hyp.t} for ${hyp.dur}`);
  assert.equal(blocked.m[0], hyp, 'and discussed before the hours of the stay');
  assert.ok(blocked.m.some(x => x.ward === true), 'the stay is still there too');
  assert.ok(blocked.m.length <= MAX_MOMENTS);
});

test('the key hours of a well-run stay: cultures before the antibiotic, both on the first day', () => {
  const p = scen('inf_pyelo');
  wardExpert(p, 'inf_pyelo');
  const tl = buildTimeline({ spec: p.spec, seed: 1, scenario: 'inf_pyelo', log: p.log, until: p.t }, SCENARIOS, 5);
  const k = wardKeyTimes(tl.events);
  assert.equal(k.cultures, 0, 'cultures at admission');
  assert.ok(k.firstAbx !== null && k.firstAbx <= 1, `antibiotic within the hour: ${k.firstAbx}`);
  assert.ok(k.cultures <= k.firstAbx, 'cultures before the antibiotic (REF ssc2026)');
  assert.ok(k.stopped !== null && k.stopped > k.firstAbx, 'therapy was narrowed or stopped later');
});

test('a case with no ward course has no ward timeline and keeps the monitoring moments', () => {
  const p = scen('hemorrhage'); p.run(200);
  const tl = buildTimeline({ spec: p.spec, seed: 1, scenario: 'hemorrhage', log: p.log, until: p.t }, SCENARIOS, 5);
  assert.equal(tl.ward, undefined);
  const m = debriefMoments(tl, keyActionTimes(tl.events));
  assert.ok(m.some(x => x.kind === 'no_monitoring'), 'the monitor still matters at the bedside');
  assert.ok(m.every(x => !x.ward));
});
