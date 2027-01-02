// What was done, in words: one line per event, in the learner's language. The action log, the instructor's feed, the team's
// read-back, the measured effects and the debrief timeline all take their words from here, so an engine code ("lab.order",
// "cath_lab") can never be what someone reads. Pure (no DOM): tests/event-text.test.js goes through every event type the
// engine accepts, with the values each may carry, in both languages.
import { t, num, pair, unitName, drugName } from './i18n.js';
import { DRUG_UI } from './drug-menu.js';
import { DRUGS } from '../engine/drugs.js';
import { TEAM_ACTS } from '../engine/team.js';
import { fluidVolumeMl } from '../engine/infection.js';
import { wardClock, abxName } from './ward.js';

const ORDERS = { aspirin: 'od_aspirin', call_help: 'od_call_help', cath_lab: 'od_cath', declare_cico: 'od_declare_cico', ecg12: 'od_ecg12', temperature_control: 'od_ttm', troponin: 'od_trop' };
const MONITOR = { ecgLeads: 'od_ecg', spo2Probe: 'od_spo2', nibp: 'od_nibp', aline: 'od_aline', capnography: 'od_capno', tempProbe: 'od_temp' };
const EQUIPMENT = { ...MONITOR, ivAccess: 'od_iv', nibp: 'lg_cuff', padsOn: 'lg_pads', o2: 'aw_o2' };
const BLOOD = { platelets: 'fl_plt' };                                   // the others are fl_<kind>
const DEVICE = { chin_lift: 'aw_chin', jaw_thrust: 'aw_jaw', opa: 'aw_opa', sga: 'aw_sga' };
const PROCEDURE = { pericardiocentesis: 'pr_pericardio', pci: 'pr_pci', thrombolysis: 'pr_lysis', treat_hyperkalemia: 'pr_hyperk', endoscopy: 'px_endoscopy', ng_tube: 'px_ng', urinary_catheter: 'px_uc' };
const INFUSED = Object.fromEntries(DRUG_UI.flatMap(g => g.items).filter(i => i.inf).map(i => [i.k, i.inf]));

/** An infusion as it was set: the engine keeps the drug's unit per minute, the learner chose mcg/kg/min, mg/kg/h or mL/h. */
export function infusionRate(drug, rate, body) {
  const inf = INFUSED[drug], one = inf && body ? inf.toEngine(1, body) : 0;    // what one of the displayed units is worth to the engine
  return one > 0 ? `${num(+(rate / one).toPrecision(3))} ${inf.unit}` : `${num(+Number(rate).toPrecision(3))} ${unitName(DRUGS[drug]?.unit ?? '')}/min`;
}
/** The hour of the stay that an advance led to. The ward's clock has moved on by the time a line is read again (a resumed case, the
 *  debrief), so it is counted from the log: the record itself, or the whole log for an event that has only just been done. */
const hourAfter = (p, ev) => { let h = 0; for (const e of p.log || []) { if (e.type === 'ward.advance' && !e.refused) h += e.hours; if (e === ev) break; } return h; };
const site = (k) => t('site_' + k).split(',')[0], side = (s) => t('lg_side_' + s);
const bare = (name) => name.replace(/ \([^)]*\)$/, '');                  // "Glucose (G30 %)" names the bolus: an infusion gives its own product
const list = (...x) => x.filter(Boolean).join(', ');

/** The words for an event; '' or null for one that leaves no line of its own. p: the patient it was done to (weight, ward clock). */
export function eventText(ev, p = null) {
  const d = ev.drug && DRUGS[ev.drug] ? drugName(ev.drug, DRUGS[ev.drug].name) : ev.drug || '';
  switch (ev.type) {
    case 'note': case 'cpr.compress': return null;                       // notes reach the log through the engine's note stream
    case 'team.confirm': return '';                                      // the action itself follows in the journal
    // ---- drugs, fluids, blood
    case 'drug.bolus': return `${d} ${num(ev.amount)} ${unitName(DRUGS[ev.drug]?.unit ?? '')}${ev.route && ev.route !== 'iv' ? ' ' + t('route_' + ev.route) : ''}`;
    case 'drug.infusion': return t('lg_infusion', { d: bare(d), v: infusionRate(ev.drug, ev.rate, p?.body) });
    case 'drug.stop': return t('lg_inf_stop', { d: bare(d) });
    case 'bicarb.bolus': return t('lg_bicarb', { n: num(ev.mEq ?? 50) });
    case 'fluid.bolus': return `${t('fl_' + (ev.fluid ?? 'balanced'))} ${Math.round(ev.volumeL * 1000)} mL / ${num(ev.minutes)} min`;
    case 'blood.transfuse': return t(BLOOD[ev.kind] || 'fl_' + ev.kind);
    case 'bleed.set': return t('lg_bleed', { n: num(ev.mlPerMin) });
    case 'bleed.control': return t('fl_tourniquet');
    // ---- airway and breathing
    case 'airway.set': return DEVICE[ev.device] ? pair(t('aw_device'), t(DEVICE[ev.device]).toLowerCase()) : t('lg_device_off');
    case 'airway.intubate': return t(ev.scope === 'video' ? 'aw_intubate_vl' : ev.scope === 'direct' ? 'aw_intubate_dl' : 'aw_intubate') + (ev.depthCm ? ` ${num(ev.depthCm)} cm` : '');
    case 'airway.tube_adjust': return `${t('br_tube_depth')} ${ev.cm > 0 ? '+' : ''}${num(ev.cm)} cm`;
    case 'vent.set': {                                                   // only what was changed
      const v = ev.settings || {}, rest = list(v.rate != null && `${num(v.rate)}/min`, v.vt != null && `Vt ${Math.round(v.vt)} mL`, v.fio2 != null && `FiO2 ${num(v.fio2)}`, v.peep != null && `${t('lg_peep')} ${num(v.peep)}`);
      if (v.mode && v.mode !== 'ctrl' && !rest) return t('aw_vent_stop');
      return pair(t('aw_vent'), list(v.mode && t(v.mode === 'ctrl' ? 'lg_ctrl' : 'lg_spont'), rest));
    }
    case 'o2.mask': return ev.fio2 <= 0.21 ? pair(t('aw_o2'), t('aw_room').toLowerCase()) : `${t('aw_o2')} FiO2 ${num(ev.fio2)}`;
    case 'apox.set': return t('aw_apox') + (ev.on === false ? ` - ${t('stop')}` : '');
    case 'niv.set': return ev.mode === 'off' ? t('niv_off') : list(t('niv_' + ev.mode), ev.mode === 'hfno' ? ev.flow != null && `${num(ev.flow)} L/min` : ev.mode === 'bipap' ? ev.ipap != null && `${num(ev.ipap)}/${num(ev.epap ?? 0)} cmH2O` : ev.epap != null && `${num(ev.epap)} cmH2O`, ev.fio2 != null && `FiO2 ${num(ev.fio2)}`);
    case 'vaporizer.set': return `${t('va_' + (ev.agent || 'sevoflurane'))} ${num(ev.percent)} %`;
    case 'n2o.set': return `N₂O ${num(ev.percent)} %`;
    case 'bronch.insert': return t('br_title');
    case 'bronch.suction': return `${t('br_suction')} (${t('lg_seg_' + ev.where)})`;
    case 'bronch.remove': return t('br_removed');
    // ---- circulation and resuscitation
    case 'cpr.start': { if (ev.mode === 'manual') return t('cp_manual'); const o = ev.opts || {}, x = [o.ratio === 'continuous' ? t('lg_continuous') : o.ratio, o.rate && `${num(o.rate)}/min`, o.depth && `${num(o.depth)} cm`].filter(Boolean).join(' · '); return t('cp_cpr') + (x ? ` (${x})` : ''); }
    case 'cpr.stop': return t('cp_stopcpr');
    case 'cpr.switch': return t('cp_switch');
    case 'cpr.surface': return pair(t('cp_surface'), t(ev.surface === 'soft' ? 'cp_soft' : 'cp_hard').toLowerCase());
    case 'defib.pads': return t('cp_pads');
    case 'defib.setEnergy': return t('lg_energy', { n: num(ev.energy) });
    case 'defib.mode': return pair(t('cp_defib'), t(ev.mode === 'sync' ? 'lg_sync' : 'lg_async'));
    case 'defib.charge': return t('cp_charge');
    case 'defib.shock': return t('ev_shock');
    case 'pacing.set': return ev.on ? list(t('pc_title'), ev.rate != null && `${num(ev.rate)}/min`, ev.mA != null && `${num(ev.mA)} mA`) : `${t('pc_title')} - ${t('stop')}`;
    case 'procedure.vagal': return t(ev.technique === 'standard' ? 'px_vagal_std' : 'px_vagal_mod');
    // ---- lines, tubes, needles
    case 'iv.access': return t('od_iv');
    case 'io.access': return t('px_io');
    case 'procedure.arterial_line': return t('px_aline') + (ev.us ? ` (${t('lg_us')})` : '');
    case 'procedure.central_line': return `${t('px_cvc')} ${t('px_site_' + ev.site)}` + (ev.us ? ` (${t('lg_us')})` : '');
    case 'procedure.needle_decompression': return ev.side ? list(t('sg_needle_h'), side(ev.side), site(ev.site || 'mcl2'), ev.needleMm != null && `${num(ev.needleMm)} mm`) : t('pr_needle');
    case 'procedure.chest_tube': return list(t('sg_tube_h'), side(ev.side), `${num(ev.fr ?? 28)} Fr`);
    case 'procedure.cricothyroidotomy': return pair(t('sg_fona_h'), t('tech_' + (ev.technique || 'scalpel_bougie')));
    // ---- monitoring, examination, tests
    case 'monitor.attach': return Object.entries(ev.items || {}).map(([k, on]) => t(MONITOR[k] || k) + (on ? '' : ` - ${t('stop')}`)).join(', ');
    case 'nibp.cycle': return t('od_nibp');
    case 'exam.chest': return t('sg_chest_exam');
    case 'exam.pocus': return t('sg_pocus');
    case 'exam.neck': return ev.method === 'ultrasound' ? t('sg_neck_us') : t('sg_neck_palp');
    case 'exam.ecg12': return t('od_ecg12');
    case 'lab.order': return pair(t('lg_sample'), t('lab_' + ev.kind));
    case 'order': return ORDERS[ev.what] ? t(ORDERS[ev.what]) : pair(t('tm_order'), String(ev.what).replace(/_/g, ' '));
    case 'echo.view': return pair(t('lg_echo'), t('ec_v_' + ev.view));
    case 'echo.measure': return pair(`${t('lg_echo')}, ${t('ec_m_' + ev.what)}`, `${num(ev.value)} ${ev.what === 'lvef' ? '%' : 'mm'}`);
    case 'echo.report': return pair(t('lg_echo_report'), ['dx', 'lv', 'rv', 'rap', 'peri'].filter(k => ev[k] != null).map(k => t('lg_e_' + k, { x: t(`ec_r_${k}_${ev[k]}`).toLowerCase() })).join(' · ') || '-');
    // ---- position, temperature, the patient
    case 'position.set': return ev.headUp ? t('aw_headup') : t('aw_flat');
    case 'patient.talk': return t(ev.how === 'wake' ? 'pt_wake' : 'pt_reassure');
    case 'thermal.device': return ev.target == null ? t('od_cool') : ev.maxWatts != null ? t('od_warmer') : `${t('od_ttm')} ${num(ev.target)} °C`;
    case 'thermal.cover': return t('od_cover');
    case 'thermal.ambient': return t('lg_ambient', { n: num(ev.c) });
    case 'equipment.remove': return pair(t('lg_without'), (ev.items || []).map(k => t(EQUIPMENT[k] || k)).join(', '));
    // ---- regional anaesthesia
    case 'neuraxial.spinal': return `${t('px_spinal')} ${num(ev.amount)} mg`;
    case 'neuraxial.epidural': return ev.action === 'test' ? t('px_epi_test') : `${t('px_epi_topup')} ${num(ev.volumeMl)} mL`;
    case 'neuraxial.assess': return t('px_assess');
    // ---- the team and the instructor
    case 'team.order': return pair(`${t('tm_order')} → ${t('tm_role_' + (TEAM_ACTS[ev.act?.type] || 'nurse'))}`, eventText(ev.act || {}, p) || '-');
    case 'team.correct': return t('tm_corrected');
    case 'instructor.inject': return pair(t('lv_by'), ev.what === 'marker' ? ev.text : t('lv_w_' + ev.what) + (ev.mlPerMin ? ` ${num(ev.mlPerMin)} mL/min` : '') + (ev.side ? `, ${side(ev.side)}` : ''));
    // ---- the infectiology ward
    case 'ward.advance': return t('wd_log_adv', { h: ev.hours, when: p?.ward ? wardClock(hourAfter(p, ev)) : '' });
    case 'ward.sample': return t('wd_log_sample', { k: t('wd_s_' + ev.kind) });
    case 'ward.rx.start': return t('wd_log_rx', { d: abxName(ev.drug), r: t('wd_' + ev.route) + (ev.dose === 'high' ? ' · ' + t('wd_high') : '') });
    case 'ward.rx.stop': return t('wd_log_stop', { d: abxName(ev.drug) });
    case 'ward.order': return t('wd_o_' + ev.what, { ml: p ? fluidVolumeMl(p.body) : '', w: p?.spec.weightKg ?? '' });
    default: return t(PROCEDURE[String(ev.type).replace(/^procedure\./, '')] || String(ev.type));
  }
}
