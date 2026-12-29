// Patient behavioural state: calm, agitated (anxious, restless, fighting care) or in natural sleep.
// Separate from drug hypnosis (drugs.js): sedatives and hypnotics override it, cardiac arrest removes it.
// level runs from -1 (asleep) through 0 (calm) to +1 (fully agitated, RASS +3); the physiology reads only `eff`,
// which is the level left after drug calming. A calm patient (eff = 0) has no effect at all on the physiology.
import { lag } from './util.js';

export const AROUSAL_STATES = Object.freeze(['calm', 'agitated', 'asleep']);

// What wakes a sleeping patient: being touched, needled or moved (REF design).
const ROUSING = new Set(['iv.access', 'airway.set', 'airway.intubate', 'cpr.start', 'cpr.compress', 'defib.shock', 'position.set']);

// Agitation (sympathetic arousal, RASS +2/+3: REF sessler2002_rass) raises heart rate, vascular tone, oxygen consumption and
// ventilation; natural non-REM sleep lowers heart rate, blood pressure (sympathetic activity, REF somers1993) and ventilation
// (7.66 -> 7.18 L/min awake to non-REM, REF douglas1982), so arterial CO2 rises a little. How far is a design value: the
// measured rises are small (REF catterall1985) and co2Shift below sits above them. Sizes REF design (docs/VALIDATION.md).
const AGIT = { hrAdd: 30, svr: 0.15, mapSet: 0.08, vo2: 0.35, co2Shift: -5 };          // REF design
const SLEEP = { hrAdd: -6, svr: -0.05, mapSet: -0.1, vo2: -0.08, co2Shift: 4.5 };      // REF design
const TAU_UP = 30, TAU_SETTLE = 120, TAU_SLEEP = 90;                      // seconds to reach a new state (REF design)
const CALM_H50 = 0.012;             // hypnosis index (drugs.js) that halves agitation: anxiolytic doses sit far below the hypnotic ones,
                                    // e.g. midazolam 2-5 mg IV in an adult gives H ~0.003-0.03 (REF design)
const DROP_C50 = 0.012;             // droperidol (mg/L) halving agitation: 5-10 mg IM/IV in acute agitation (REF calver2015; c50 REF design)
const REASSURE = 0.5;               // verbal de-escalation halves agitation at best; it rarely ends it alone (REF nice_ng10; size REF design)

export class Arousal {
  constructor(state = 'calm') {
    this.state = AROUSAL_STATES.includes(state) ? state : 'calm';
    this.reassured = false;
    this.level = this._target();
    this.eff = 0;
  }
  _target() { return this.state === 'agitated' ? (this.reassured ? 1 - REASSURE : 1) : this.state === 'asleep' ? -1 : 0; }
  set(state) { if (!AROUSAL_STATES.includes(state)) return false; this.state = state; if (state !== 'agitated') this.reassured = false; return true; }
  /** The learner talks to the patient: wakes a sleeper, calms an agitated patient partly (once). */
  talk(how) {
    if (how === 'wake') { if (this.state === 'asleep') this.state = 'calm'; return true; }
    if (how === 'reassure') { if (this.state === 'agitated') this.reassured = true; return true; }
    return false;
  }
  /** An event that touches, needles or moves the patient wakes them from natural sleep. */
  rouseBy(type) { if (this.state === 'asleep' && (ROUSING.has(type) || type.startsWith('procedure.'))) this.state = 'calm'; }
  step(dt, { hyp = 0, loc = false, arrested = false, droperidol = 0 } = {}) {
    const tgt = this._target();
    this.level = lag(this.level, tgt, dt, tgt > this.level ? (tgt > 0 ? TAU_UP : TAU_SETTLE) : (tgt < 0 ? TAU_SLEEP : TAU_SETTLE));
    if (arrested || loc) { this.eff = 0; return; }
    const sed = hyp > 0 ? hyp / (hyp + CALM_H50) : 0;
    if (this.level > 0) { const tranq = droperidol > 0 ? droperidol / (droperidol + DROP_C50) : 0; this.eff = this.level * (1 - sed) * (1 - 0.9 * tranq); }
    else this.eff = this.level * (1 - sed);   // drug sedation takes over from sleep
  }
  /** Physiological effects of the current state (identity when calm). */
  effects() {
    const a = Math.max(0, this.eff), s = Math.max(0, -this.eff);
    // the baroreflex set point follows the arousal: lower in sleep, higher when agitated, so the reflex does not undo the change (REF somers1993; size REF design)
    return { hrAdd: AGIT.hrAdd * a + SLEEP.hrAdd * s, svr: 1 + AGIT.svr * a + SLEEP.svr * s, mapSet: 1 + AGIT.mapSet * a + SLEEP.mapSet * s, vo2: 1 + AGIT.vo2 * a + SLEEP.vo2 * s, co2Shift: AGIT.co2Shift * a + SLEEP.co2Shift * s };
  }
}

/** Richmond Agitation-Sedation Scale (REF sessler2002_rass) from drug hypnosis and agitation; null while naturally asleep
 *  (RASS is scored after waking the patient by voice). Drug-depth mapping REF design. */
export function rass(p, eff) {
  if (p.arrest.arrested) return -5;
  const H = eff.hyp ?? 0;
  if (eff.loc) return H > 0.45 ? -5 : -4;
  const a = p.arousal?.eff ?? 0;
  if (a > 0.05) return a > 0.7 ? 3 : a > 0.35 ? 2 : 1;
  if (H > 0.2) return -3; if (H > 0.1) return -2; if (H > 0.04) return -1;
  if (a < -0.5) return null;
  return 0;
}
