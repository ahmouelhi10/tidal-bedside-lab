// Regressions from the full app test of 2026-11-29: the body envelope, the sinus rhythm label, effect reports,
// compressions with a pulse and points for doing nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BODY_LIMITS, bodyProblem } from '../src/engine/anthropometrics.js';
import { LIMITS } from '../src/server/server.js';
import { rhythmLabelKey } from '../src/engine/rhythm.js';
import { Patient } from '../src/engine/patient.js';
import { SCENARIOS, scoreSession, criteria, treated } from '../src/engine/scenarios.js';
import { EffectWatcher, markPrior } from '../src/web/effects.js';

test('body envelope: every out-of-range or missing field is caught, and the server uses the same limits', () => {
  const ok = { age: 45, heightCm: 175, weightKg: 80 };
  assert.equal(bodyProblem(ok), null);
  assert.equal(bodyProblem({ ...ok, weightKg: 0 }), 'weightKg');        // the case that drew NaN everywhere
  assert.equal(bodyProblem({ ...ok, weightKg: 900 }), 'weightKg');
  assert.equal(bodyProblem({ ...ok, age: -5 }), 'age');
  assert.equal(bodyProblem({ ...ok, age: 250 }), 'age');
  assert.equal(bodyProblem({ ...ok, heightCm: 30 }), 'heightCm');
  assert.equal(bodyProblem({ ...ok, age: NaN }), 'age');                 // an empty field
  assert.equal(bodyProblem({ ...ok, weightKg: 35, heightCm: 210 }), 'bmi');
  assert.deepEqual(LIMITS.body, { age: BODY_LIMITS.age, heightCm: BODY_LIMITS.heightCm, weightKg: BODY_LIMITS.weightKg });
  assert.equal(LIMITS.bmi, BODY_LIMITS.bmi);
});

test('a sinus rhythm is named by its rate; other rhythms keep their name', () => {
  assert.equal(rhythmLabelKey('NSR', 200), 'SINUS_TACH');
  assert.equal(rhythmLabelKey('NSR', 45), 'SINUS_BRADY');
  assert.equal(rhythmLabelKey('SINUS_TACH', 80), 'NSR');
  assert.equal(rhythmLabelKey('VF', 300), 'VF');
  assert.equal(rhythmLabelKey('AF', 150), 'AF');
});

test('tension pneumothorax: the monitor never shows NSR while the heart rate is above 100', () => {
  const sc = SCENARIOS.tension_ptx, p = new Patient(sc.spec, { seed: 3, scenario: sc });
  p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true } });
  let fast = 0;
  for (let s = 0; s < 600; s += 5) {
    p.run(5);
    if (p.arrest.arrested || p.monitor.hr == null) continue;
    if (p.monitor.hr > 100) { fast++; assert.equal(p.monitor.rhythm, 'SINUS_TACH', `HR ${p.monitor.hr} at ${p.t.toFixed(0)} s`); }
  }
  assert.ok(fast > 0, 'the case reaches a tachycardia');
});

test('effects: a change already under way before the action is marked, an arrest in the window is said', () => {
  const ch = [{ k: 'map', from: 80, to: 60, dir: -1 }, { k: 'hr', from: 80, to: 110, dir: 1 }];
  const m = markPrior(ch, { map: -0.4, hr: 0 }, 60);                     // MAP was falling 0.4/s before: 24 mmHg in 60 s explains the fall
  assert.equal(m[0].before, true); assert.equal(m[1].before, undefined);

  const reports = [], w = new EffectWatcher(r => reports.push(r));
  const pat = (t, arrested, map) => ({ t, flags: { ecgLeads: true }, arrest: { arrested, key: arrested ? 'PEA' : 'NSR' }, monitor: { hr: 80, map, spo2: 95, etco2: 35, rr: 12 } });
  w.tick(pat(0, false, 75));
  w.watch({ type: 'drug.bolus' }, { ok: true }, pat(0, false, 75), 'Naloxone 400 mcg');
  w.watch({ type: 'fluid.bolus' }, { ok: true }, pat(10, false, 75), 'Fluid');
  w.tick(pat(31, true, 11));
  const r = reports.find(x => x.label === 'Naloxone 400 mcg');
  assert.ok(r && r.arrest, 'the arrest is reported as such');
  assert.equal(r.others, 1, 'the other action since is counted');
});

test('compressions with a pulse: scored once the pulse is back, not applicable before', () => {
  const c = criteria.cprOnPulse();
  assert.equal(c.eval({ arrest: { roscCount: 0 }, cprOnPulse: 0 }), null);
  assert.equal(c.eval({ arrest: { roscCount: 1 }, cprOnPulse: 0 }).frac, 1);
  assert.equal(c.eval({ arrest: { roscCount: 1 }, cprOnPulse: 240 }).frac, 0);
  const p = new Patient({}, { seed: 2 });                                  // a beating heart: every compression counts
  p.dispatch({ type: 'cpr.start', mode: 'auto' }); p.run(30);
  assert.ok(p.cprOnPulse > 30, `${p.cprOnPulse} compressions counted`);
});

test('no points for doing nothing: an untreated case scores 0', () => {
  for (const id of ['witnessed_vf', 'torsades', 'svt', 'hypoglycaemia']) {
    const sc = SCENARIOS[id], p = new Patient(sc.spec, { seed: 5, scenario: sc });
    p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true } });   // looking is not treating
    p.run(Math.min(sc.durationS, 600));
    assert.equal(treated(p), false);
    assert.equal(scoreSession(p, sc).total, 0, id);
  }
  const p = new Patient({}, { seed: 1 }); p.dispatch({ type: 'o2.mask', fio2: 0.6, seal: 0.6 });
  assert.equal(treated(p), true);
});

test('audit run 3 hardening: preparation alone is not treatment; inherited names are refused, not crashes', () => {
  const sc = SCENARIOS.witnessed_vf, p = new Patient(sc.spec, { seed: 5, scenario: sc });
  for (const e of [{ type: 'position.set', headUp: false }, { type: 'defib.mode', mode: 'async' }, { type: 'cpr.surface', surface: 'hard' }, { type: 'defib.pads' }]) p.dispatch(e);
  p.run(300);
  assert.equal(treated(p), false); assert.equal(scoreSession(p, sc).total, 0);
  const q = new Patient({}, { seed: 1 });
  assert.equal(q.dispatch({ type: 'echo.report', constructor: 'x' }).ok, false);           // refused, no TypeError
  assert.equal(q.dispatch({ type: 'vent.set', settings: { toString: 1 } }).ok, false);
});

test('a part that is missing is not handed to the DOM as null: append() and the like would write the word "null"', () => {
  const quote = (c) => c === "'" || c === '"' || c === '`';
  /** The index after the string or template that starts at s[i]. */
  const past = (s, i) => {
    const q = s[i++];
    while (s[i] !== q) {
      if (s[i] === '\\') i += 2;
      else if (q === '`' && s.startsWith('${', i)) for (let d = 1, k = (i += 2); d; i = k) { if (quote(s[k])) k = past(s, k); else { d += s[k] === '{' ? 1 : s[k] === '}' ? -1 : 0; k++; } }
      else i++;
    }
    return i + 1;
  };
  const dir = new URL('../src/web/', import.meta.url), bad = []; let calls = 0;
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) {
    const s = fs.readFileSync(new URL(f, dir), 'utf8');
    for (const m of s.matchAll(/\.(append|prepend|replaceChildren|replaceWith|before|after)\(/g)) {
      let own = ''; calls++;                                            // the arguments, without what stands in strings or in further brackets
      for (let i = m.index + m[0].length, d = 0; i < s.length;) {
        if (quote(s[i])) { i = past(s, i); continue; }
        if (')]}'.includes(s[i]) && d-- === 0) break;
        if ('([{'.includes(s[i])) d++; else if (d === 0) own += s[i];
        i++;
      }
      if (/[?:]\s*(null|undefined)\b/.test(own)) bad.push(`${f}:${s.slice(0, m.index).split('\n').length}`);
    }
  }
  assert.ok(calls > 100, `only ${calls} calls were read`); assert.deepEqual(bad, []);
});
