// The vital signs as one thin line, for phones (phone.js draws it): the numbers of the full monitor (monitor.js) with the
// same alarm limits, so the two can never disagree. Pure (no DOM), so it runs under node --test.

/** Alarm state of each number, from the values on the monitor (null: not measured, so no alarm). The one place that holds the limits. */
export function vitalAlarms(m, arrested = false) {
  return {
    hr: m.hr !== null && (m.hr < 50 || m.hr > 120), spo2: m.spo2 !== null && m.spo2 < 90, map: m.map !== null && m.map < 65,
    etco2: m.etco2 !== null && (m.etco2 > 50 || (m.etco2 < 25 && !arrested)),
  };
}

/** Something is plugged in: before that there is nothing to show, only the button that connects the monitor. */
export const monitorConnected = (f) => !!(f.ecgLeads || f.spo2Probe || f.capnography);
/** The rhythm, if anything shows it: electrodes, or the defibrillator's pads. null: an arrest can be seen at the bedside, its rhythm cannot. */
export const seenRhythm = (p) => (p.flags.ecgLeads || p.flags.padsOn ? p.arrest.key : null);

/** The four numbers of the strip, in the order of the monitor: { k, label (i18n key), v (text, or null: not measured), sub, alarm }.
 *  The pressure is the arterial line's when there is one, otherwise the cuff's; its mean stands beside the name. */
export function stripVitals(p) {
  const m = p.monitor, al = vitalAlarms(m, p.arrest.arrested), art = !!p.flags.aline, n = (x) => (x == null ? null : String(x));
  return [
    { k: 'hr', label: 'mon_hr', v: n(m.hr), sub: null, alarm: al.hr },
    { k: 'spo2', label: 'mon_spo2', v: n(m.spo2), sub: null, alarm: al.spo2 },
    { k: art ? 'abp' : 'nibp', label: art ? 'mon_abp' : 'mon_nibp', v: m.sbp == null ? null : `${m.sbp}/${m.dbp}`, sub: m.map == null ? null : `(${m.map})`, alarm: al.map },
    { k: 'co2', label: 'mon_etco2', v: n(m.etco2), sub: null, alarm: al.etco2 },
  ];
}
