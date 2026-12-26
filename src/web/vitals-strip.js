// The vital signs as one thin line, for phones (phone.js draws it): the numbers of the full monitor (monitor.js) with the
// same alarm limits, so the two can never disagree. Pure (no DOM), so it runs under node --test.
//
// Alarms have the two priorities of IEC 60601-1-8: 'high' is a condition that needs an answer at once, 'medium' one that
// needs a prompt answer. The standard gives each a colour and a flashing rate (FLASH_HZ below, drawn by monitor.js and
// phone.css) and a shape of sound (alarmBurst in monitor.js). Which reading falls in which band is a teaching choice
// (design: the usual default limits of an adult bedside monitor, listed in docs/VALIDATION.md and UNVERIFIED), not a
// number from a published trial. The standard's own values are the colours, the rates and the sound.

/** Flashing rate of the alarm light, per priority: IEC 60601-1-8 asks for 1.4-2.8 Hz in red for high priority and
 *  0.4-0.8 Hz in yellow for medium, at a duty cycle of 20-60 % (the square blink below is 50 %). phone.css repeats these
 *  as animation durations, and a test keeps the two in step. */
export const FLASH_HZ = Object.freeze({ high: 2, medium: 0.6 });
/** Red for high priority, yellow for medium (IEC 60601-1-8). phone.css holds the same two colours. */
export const ALARM_COLOR = Object.freeze({ high: '#ff5d6c', medium: '#ffb21f' });

/** Where each number stops being normal. lo/hi are the medium-priority limits, loHigh/hiHigh the high-priority ones
 *  (design, docs/VALIDATION.md). The one place that holds them: the full monitor, the phone strip and the screen edge
 *  all read this. */
export const LIMITS = Object.freeze({
  hr: { lo: 50, loHigh: 40, hi: 120, hiHigh: 150 },
  spo2: { lo: 90, loHigh: 85 },
  map: { lo: 65, loHigh: 50 },
  etco2: { lo: 25, loHigh: 10, hi: 50 },     // under 10 mmHg in a patient who is not in arrest: the circuit is apart, or the tube is not in the trachea
});

/** 'high', 'medium' or null for one value against its limits; a value that was not measured never alarms. */
export function band(v, lim) {
  if (v === null || v === undefined || !lim) return null;
  if ((lim.loHigh !== undefined && v < lim.loHigh) || (lim.hiHigh !== undefined && v > lim.hiHigh)) return 'high';
  if ((lim.lo !== undefined && v < lim.lo) || (lim.hi !== undefined && v > lim.hi)) return 'medium';
  return null;
}

/** Alarm priority of each number, from the values on the monitor: 'high', 'medium', or null (in range, or not measured). */
export function vitalAlarms(m, arrested = false) {
  const low = arrested ? { hi: LIMITS.etco2.hi } : LIMITS.etco2;   // during CPR a low CO2 is the expected state, not an alarm of its own
  return { hr: band(m.hr, LIMITS.hr), spo2: band(m.spo2, LIMITS.spo2), map: band(m.map, LIMITS.map), etco2: band(m.etco2, low) };
}

/** Everything the monitor is alarming about and how loudly: { priority: 'high' | 'medium' | null, items: [{ k, priority }] }.
 *  A monitor alarms on what it measures, so an arrest counts only once something reads the rhythm, and apnoea only with a
 *  capnograph on. What the room can see without a monitor (a patient with no pulse) is the screen edge's business, in ui.js. */
export function alarmState(p) {
  const m = p.monitor, arrested = p.arrest.arrested, items = [];
  if (arrested && seenRhythm(p)) items.push({ k: 'arrest', priority: 'high' });
  if (p.flags.capnography && !arrested && m.rr === 0) items.push({ k: 'apnoea', priority: 'high' });   // no breath at all: a disconnection until proved otherwise
  const al = vitalAlarms(m, arrested);
  for (const k of ['hr', 'spo2', 'map', 'etco2']) if (al[k]) items.push({ k, priority: al[k] });
  return { items, priority: items.some(x => x.priority === 'high') ? 'high' : items.length ? 'medium' : null };
}

/** Something is plugged in: before that there is nothing to show, only the button that connects the monitor. */
export const monitorConnected = (f) => !!(f.ecgLeads || f.spo2Probe || f.capnography);
/** The rhythm, if anything shows it: electrodes, or the defibrillator's pads. null: an arrest can be seen at the bedside, its rhythm cannot. */
export const seenRhythm = (p) => (p.flags.ecgLeads || p.flags.padsOn ? p.arrest.key : null);

/** The four numbers of the strip, in the order of the monitor: { k, label (i18n key), v (text, or null: not measured), sub, alarm }.
 *  The pressure is the arterial line's when there is one, otherwise the cuff's; its mean stands beside the name.
 *  alarm is the priority ('high' / 'medium') or null, so it still reads as true when something is wrong. */
export function stripVitals(p) {
  const m = p.monitor, al = vitalAlarms(m, p.arrest.arrested), art = !!p.flags.aline, n = (x) => (x == null ? null : String(x));
  return [
    { k: 'hr', label: 'mon_hr', v: n(m.hr), sub: null, alarm: al.hr },
    { k: 'spo2', label: 'mon_spo2', v: n(m.spo2), sub: null, alarm: al.spo2 },
    { k: art ? 'abp' : 'nibp', label: art ? 'mon_abp' : 'mon_nibp', v: m.sbp == null ? null : `${m.sbp}/${m.dbp}`, sub: m.map == null ? null : `(${m.map})`, alarm: al.map },
    { k: 'co2', label: 'mon_etco2', v: n(m.etco2), sub: null, alarm: al.etco2 },
  ];
}
