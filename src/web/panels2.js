// Extra panel sections: vascular access and invasive monitoring, pacing, 12-lead ECG, clinical scores, massive transfusion.
// They only dispatch engine events through ui.act and read engine state.
import { t, num, pair } from './i18n.js';
import { tracing, SHEET } from './ecg12-trace.js';
import { ecg12, scores, riskScores, trainOfFour, curb65 } from '/engine/clinical.js';
import { paceThreshold } from '/engine/crises.js';
import { el } from './dom.js';

const chk = (label) => { const i = el('input', { type: 'checkbox' }); return { i, node: el('label', { class: 'chk' }, i, ' ' + label) }; };

/** Procedures tab: intraosseous access, arterial line, central line, NG tube, urinary catheter. */
export function procExtra(ui, P) {
  const usA = chk(t('px_us')), usC = chk(t('px_us'));
  const site = el('select', { 'aria-label': t('px_site') }, ...['ijv', 'scv', 'fem'].map(s => el('option', { value: s, text: t('px_site_' + s) })));
  P.append(el('details', { open: true }, el('summary', { text: t('px_title') }),
    el('div', { class: 'stack' },
      ui.btn(t('px_io'), () => ui.act({ type: 'io.access' }, t('px_io')), 'act'),
      el('div', { class: 'row2' }, ui.btn(t('px_vagal_mod'), () => ui.act({ type: 'procedure.vagal', technique: 'modified' }, t('px_vagal_mod')), 'act', { title: t('px_vagal_t') }), ui.btn(t('px_vagal_std'), () => ui.act({ type: 'procedure.vagal', technique: 'standard' }, t('px_vagal_std')), 'act')),
      el('div', { class: 'row2' }, ui.btn(t('px_aline'), () => ui.act({ type: 'procedure.arterial_line', us: usA.i.checked }, t('px_aline')), 'act'), usA.node),
      el('div', { class: 'row2' }, ui.btn(t('px_cvc'), () => ui.act({ type: 'procedure.central_line', site: site.value, us: usC.i.checked }, t('px_cvc')), 'act'), el('div', {}, site, usC.node)),
      ui.btn(t('px_endoscopy'), () => { const r = ui.act({ type: 'procedure.endoscopy' }, t('px_endoscopy')); if (r) ui.toast(t(r.controlled ? 'px_endo_ok' : r.note ? 'px_endo_none' : 'px_endo_fail')); }, 'act'),
      el('div', { class: 'row2' }, ui.btn(t('px_ng'), () => ui.act({ type: 'procedure.ng_tube' }, t('px_ng')), 'act'), ui.btn(t('px_uc'), () => ui.act({ type: 'procedure.urinary_catheter' }, t('px_uc')), 'act')))));
  regionalExtra(ui, P);
}

/** Regional anaesthesia: spinal, epidural test dose and top-up, block height check (neuraxial.js). */
function regionalExtra(ui, P) {
  const dose = el('select', { 'aria-label': t('px_spinal_dose') }, ...[5, 7.5, 10, 12.5, 15].map(v => el('option', { value: v, text: `${v} mg`, selected: v === 10 })));
  const vol = el('select', { 'aria-label': t('px_epi_vol') }, ...[5, 10, 15, 20].map(v => el('option', { value: v, text: `${v} mL`, selected: v === 10 })));
  const blockTxt = (r) => (r.sensory === 'none' ? t('px_noblock') : t('px_block', { s: r.sensory, b: r.bromage }));
  P.append(el('details', {}, el('summary', { text: t('px_regional') }),
    el('div', { class: 'stack' },
      el('p', { class: 'muted small', text: t('px_regional_help') }),
      el('div', { class: 'row2' }, ui.btn(t('px_spinal'), () => ui.act({ type: 'neuraxial.spinal', amount: Number(dose.value) }, `${t('px_spinal')} ${dose.value} mg`), 'act'), el('label', { class: 'f' }, el('span', { text: t('px_spinal_dose') }), dose)),
      ui.btn(t('px_epi_test'), () => ui.act({ type: 'neuraxial.epidural', action: 'test' }, t('px_epi_test')), 'act', { title: t('px_epi_test_t') }),
      el('div', { class: 'row2' }, ui.btn(t('px_epi_topup'), () => ui.act({ type: 'neuraxial.epidural', action: 'topup', volumeMl: Number(vol.value) }, `${t('px_epi_topup')} ${vol.value} mL`), 'act'), el('label', { class: 'f' }, el('span', { text: t('px_epi_vol') }), vol)),
      ui.btn(t('px_assess'), () => { const r = ui.act({ type: 'neuraxial.assess' }); if (r?.ok) ui.toast(blockTxt(r)); }, 'act'))));
}

/** CPR / defibrillator tab: transcutaneous pacing. */
export function pacingExtra(ui, P) {
  const p = ui.sim.patient, pc = p?.crises?.pace || { rate: 70, mA: 0 };
  const rate = el('input', { type: 'number', min: 30, max: 180, step: 5, value: pc.rate, 'aria-label': t('pc_rate') });
  const ma = el('input', { type: 'number', min: 0, max: 200, step: 5, value: pc.mA || 60, 'aria-label': 'mA' });
  const st = el('p', { class: 'small muted pc-status' });
  ui._paceStatus = () => { const q = ui.sim.patient; if (!q || !st.isConnected) return; st.textContent = !q.crises.pace.on ? t('pc_off') : q.crises.captured ? t('pc_capture', { r: q.crises.pace.rate }) : t('pc_nocapture'); st.className = 'small pc-status ' + (q.crises.captured ? 'good' : q.crises.pace.on ? 'warn' : 'muted'); };
  P.append(el('details', { open: true }, el('summary', { text: t('pc_title') }), el('p', { class: 'muted small', text: t('pc_help', { th: Math.round(paceThreshold(p?.body?.bmi ?? 25) / 10) * 10 }) }),
    el('div', { class: 'row2' }, el('label', { class: 'f' }, el('span', { text: t('pc_rate') }), rate), el('label', { class: 'f' }, el('span', { text: t('pc_ma') }), ma)),
    el('div', { class: 'row2' }, ui.btn('▶ ' + t('pc_start'), () => { ui.act({ type: 'pacing.set', on: true, rate: Number(rate.value), mA: Number(ma.value) }, t('pc_title')); ui._paceStatus(); }, 'act'),
      ui.btn('■ ' + t('stop'), () => { ui.act({ type: 'pacing.set', on: false }, t('pc_title') + ' - ' + t('stop')); ui._paceStatus(); }, 'ghost')), st));
  ui._paceStatus();
}

/** Airway tab: non-invasive ventilation (CPAP / BiPAP) and high-flow nasal oxygen for a spontaneously breathing patient. */
export function nivExtra(ui, P) {
  const mode = el('select', { id: 'nivMode', 'aria-label': t('niv_mode') }, ...['bipap', 'cpap', 'hfno'].map(m => el('option', { value: m, text: t('niv_' + m) })));
  const field = (v, min, max, step, l) => el('input', { type: 'number', value: v, min, max, step, 'aria-label': l });
  const fio2 = Object.assign(field(ui.sim.patient?.niv?.fio2 ?? 0.4, 0.21, 1, 0.05, 'FiO2'), { id: 'nivFio2' }), epap = field(5, 0, 20, 1, 'EPAP'), ipap = field(15, 0, 30, 1, 'IPAP'), flow = field(50, 10, 70, 5, t('niv_flow'));
  const f = (l, i) => el('label', { class: 'f' }, el('span', { text: l }), i);
  P.append(el('h4', { text: t('niv_title') }), el('p', { class: 'muted small', text: t('niv_help') }),
    el('div', { class: 'row2' }, f(t('niv_mode'), mode), f('FiO2', fio2)), el('div', { class: 'row3' }, f('EPAP / CPAP', epap), f('IPAP', ipap), f(t('niv_flow'), flow)),
    el('div', { class: 'row2' }, ui.btn(t('niv_start'), () => ui.act({ type: 'niv.set', mode: mode.value, fio2: Number(fio2.value), epap: Number(epap.value), ipap: Math.max(Number(ipap.value), Number(epap.value)), flow: Number(flow.value) }, t('niv_' + mode.value)), 'act primary'),
      ui.btn(t('niv_off'), () => ui.act({ type: 'niv.set', mode: 'off' }, t('niv_off')), 'act')));
}

/** A visible clinical sign over the scene: a generalised seizure (hidden by neuromuscular block, as at the bedside). */
export function signsTick(ui) {
  const p = ui.sim.patient; if (!p) return;
  let b = document.getElementById('signsBanner');
  if (!b) { b = el('div', { id: 'signsBanner', class: 'signs', role: 'status', 'aria-live': 'polite', hidden: true }); (ui.dom.band || document.body).append(b); }   // hidden while empty
  const fx = p.drugs.effects({ inArrest: p.arrest.arrested }), seizing = p.crises?.seizure && !fx.paralyzed, out = [];
  if (seizing) out.push(t('sg_seizure'));
  if (!p.arrest.arrested && !fx.paralyzed) {
    const v = p.ponv?.vomits ?? [];
    if (v.length && p.t - v[v.length - 1] < 25) out.push(t('sg_vomit')); else if ((p.ponv?.nausea ?? 0) > 0.5) out.push(t('sg_nausea'));
    if ((p.therm?.shivering ?? 0) > 0.25) out.push(t('sg_shiver'));
    const n = p.neuraxial; if (n?.active && n.seg < 9 && !n.out.loc) out.push(t('sg_breath'));
  }
  const txt = out.join(' · ');
  if (b.textContent !== txt) { b.textContent = txt; b.hidden = !txt; }
}

/** Airway tab: sevoflurane vaporiser and the anaesthetic gas read-out (FI, end-tidal, MAC multiple). */
export function vaporizerExtra(ui, P) {
  const dial = el('input', { type: 'number', min: 0, max: 18, step: 0.5, value: ui.sim.patient?.volatile?.dial || 2, 'aria-label': t('va_dial') });
  const agent = el('select', { 'aria-label': t('va_agent') }, ...['sevoflurane', 'isoflurane', 'desflurane'].map(a => el('option', { value: a, text: t('va_' + a), selected: ui.sim.patient?.volatile?.agent === a })));
  const n2o = el('input', { type: 'number', min: 0, max: 70, step: 10, value: 0, 'aria-label': t('va_n2o') });
  ui.dom.volBox = el('p', { class: 'small vol-read' });
  P.append(el('h4', { text: t('va_title') }), el('p', { class: 'muted small', text: t('va_help') }),
    el('div', { class: 'row2' }, el('label', { class: 'f' }, el('span', { text: t('va_dial') }), dial), ui.btn(t('va_set'), () => ui.act({ type: 'vaporizer.set', agent: agent.value, percent: Number(dial.value) }, `${t('va_' + agent.value)} ${num(dial.value)} %`), 'act primary')), el('label', { class: 'f' }, el('span', { text: t('va_agent') }), agent),
    el('div', { class: 'row2' }, el('label', { class: 'f' }, el('span', { text: t('va_n2o') }), n2o), ui.btn(t('va_n2o_set'), () => ui.act({ type: 'n2o.set', percent: Number(n2o.value) }, t('va_n2o') + ' ' + n2o.value + ' %'), 'act')),
    el('div', { class: 'row2' }, ui.btn(t('va_off'), () => ui.act({ type: 'vaporizer.set', agent: agent.value, percent: 0 }, t('va_off')), 'act'), ui.btn(t('va_mask'), () => ui.act({ type: 'o2.mask', fio2: 1, seal: 0.97 }, t('va_mask')), 'act')), ui.dom.volBox);
  volTick(ui);
}
export function volTick(ui) {
  const box = ui.dom?.volBox, p = ui.sim.patient; if (!box || !box.isConnected || !p) return;
  const v = p.volatile, txt = pair(t('va_' + v.agent), t('va_read', { fi: num(v.fi, 1), et: num(v.fa, 1), mac: num(v.totalEtMac, 2), age: num(v.mac, 1) })) + (v.st.n2o.on ? ` · N₂O ${v.n2oFi.toFixed(0)} / ${v.st.n2o.fa.toFixed(0)} %` : '');
  if (box.textContent !== txt) box.textContent = txt;
}

/** Orders tab: 12-lead ECG, scores, invasive readings. */
export function ordersExtra(ui, P) {
  ui.dom.scoreBox = el('div', { class: 'score-box small' });
  const pe = chk(t('sc_pe_likely')); pe.i.checked = !!ui._peLikely; pe.i.addEventListener('change', () => { ui._peLikely = pe.i.checked; scoresTick(ui); });
  ui.dom.riskBox = el('div', { class: 'score-box small' });
  P.append(el('h4', { text: t('sc_title') }), ui.dom.scoreBox, el('h4', { text: t('sc_risk') }), pe.node, ui.dom.riskBox, el('p', { class: 'muted small', text: t('sc_risk_help') }));
  scoresTick(ui);
}
export function scoresTick(ui) {
  const box = ui.dom?.scoreBox, p = ui.sim.patient; if (!box || !box.isConnected || !p) return;
  const s = scores(p), f = (v) => (v == null ? '—' : num(v));
  const uo = p.flags.urineCath && p.t > (p.urineT0 ?? 0) + 60 ? Math.round((p.vol.urine + p.vol.urineBasal - (p.urine0 ?? 0)) * 1000 / ((p.t - p.urineT0) / 3600) / p.body.weightKg * 10) / 10 : null;
  const rass = s.rass == null ? (s.arousal === 'asleep' && s.gcs != null ? t('sc_rass_asleep') : '—') : (s.rass > 0 ? '+' + s.rass : String(s.rass));
  const rows = [['GCS', f(s.gcs)], ['RASS', rass], [t('sc_state'), t('ar_' + s.arousal)], ['NEWS2', f(s.news2)], ['qSOFA', f(s.qsofa)], [t('sc_si'), f(s.shockIndex)], [t('sc_cvp'), p.flags.cvc ? Math.round(p.circ.rap) + ' mmHg' : '—'], [t('sc_uo'), uo == null ? '—' : num(uo) + ' mL/kg/h']];
  const ap = p.ponv?.apfel(p.drugs); if (ap) rows.push([t('sc_apfel'), `${ap.score}/4 · ${Math.round(ap.risk * 100)} %`]);
  if (p.neuraxial?.active) rows.push([t('sc_block'), `${p.neuraxial.sensory} · Bromage ${p.neuraxial.bromage}`]);
  const tof = trainOfFour(p); rows.push([t('sc_tof'), tof.count + '/4' + (tof.ratio != null && !tof.depolarising ? ' · ' + Math.round(tof.ratio * 100) + ' %' : '')]);
  const sig = rows.map(r => r[1]).join('|'); if (box.dataset.sig === sig) return; box.dataset.sig = sig;
  box.replaceChildren(el('div', { class: 'score-grid' }, ...rows.map(([k, v]) => el('div', {}, el('i', { text: k }), el('b', { text: String(v) })))));
  riskTick(ui);
}
function riskTick(ui) {
  const box = ui.dom?.riskBox, p = ui.sim.patient; if (!box || !box.isConnected || !p) return;
  const r = riskScores(p, { peLikely: !!ui._peLikely });
  const rows = [
    ['Wells', r.wells == null ? '—' : num(r.wells), r.wells == null ? '' : t(r.wellsLikely ? 'sc_wells_likely' : 'sc_wells_unlikely')],
    ['PERC', r.perc == null ? '—' : r.percNegative ? t('sc_perc_neg') : r.perc + '/8', r.percPositive.map(k => t('sc_perc_' + k)).join(', ')],
    ['CRB-65 / CURB-65', (c => c.crb65 == null ? '—' : c.crb65 + ' / ' + (c.curb65 ?? '—'))(curb65(p)), t('sc_curb_t')],
    ['CHA₂DS₂-VA', r.cha2ds2va, t(r.cha2ds2va >= 2 ? 'sc_va_hi' : r.cha2ds2va === 1 ? 'sc_va_mid' : 'sc_va_lo')],
  ];
  const sig = JSON.stringify(rows); if (box.dataset.sig === sig) return; box.dataset.sig = sig;
  box.replaceChildren(el('div', { class: 'score-grid' }, ...rows.map(([k, v, note]) => el('div', { title: note }, el('i', { text: k }), el('b', { text: String(v) }), note ? el('small', { class: 'muted', text: note }) : null))));
}

/** Fluids tab: massive transfusion pack (1:1:1). */
export function fluidsExtra(ui, P) {
  P.append(el('div', { class: 'stack' }, ui.btn(t('fl_mtp'), () => { for (const k of ['prbc', 'ffp', 'platelets']) ui.act({ type: 'blood.transfuse', kind: k }); ui.toast(t('fl_mtp')); }, 'act', { title: t('fl_mtp_t') })));
}

/** 12-lead ECG sheet (25 mm/s, 10 mm/mV): 3 x 4 layout plus a lead II rhythm strip. The tracing itself is in ecg12-trace.js. */
export function showEcg12(ui) {
  document.querySelectorAll('.ecg12-modal').forEach(m => m.remove());   // a new tracing replaces the last one
  const p = ui.sim.patient; if (!p) return;
  const e = ecg12(p), T = tracing(e), { mm, left, lead: secs, width: W, height: H } = SHEET, K = 2, cv = el('canvas', { width: W * K, height: H * K, class: 'ecg12' }), g = cv.getContext('2d'); g.scale(K, K);   // twice as fine as the page: sharp on a phone
  g.fillStyle = '#fff6f6'; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += mm) { g.fillStyle = x % (5 * mm) ? 'rgba(240,120,120,.18)' : 'rgba(220,80,80,.45)'; g.fillRect(x, 0, 1, H); }
  for (let y = 0; y < H; y += mm) { g.fillStyle = y % (5 * mm) ? 'rgba(240,120,120,.18)' : 'rgba(220,80,80,.45)'; g.fillRect(0, y, W, 1); }
  const S = 25 * mm, trace = (lead, x0, y0, from, n) => {                                      // n seconds of one lead, from the moment `from` of the sheet
    g.strokeStyle = '#111'; g.lineWidth = 1.3; g.beginPath(); for (let i = 0; i <= n * S * K; i++) { const s = i / (S * K); g.lineTo(x0 + s * S, y0 - T.mv(lead, from + s) * 10 * mm); } g.stroke();
    g.lineWidth = 1; g.beginPath(); for (const at of T.spikes) if (at > from && at < from + n) { g.moveTo(x0 + (at - from) * S, y0 + mm); g.lineTo(x0 + (at - from) * S, y0 - 8 * mm); } g.stroke();   // the pacer's spikes
    g.fillStyle = '#111'; g.font = '600 13px system-ui'; g.fillText(lead, x0 + 4, y0 - 40);
  };
  SHEET.leads.forEach((row, r) => row.forEach((lead, c) => trace(lead, left + c * secs * S, SHEET.rows[r], c * secs, secs))); trace('II', left, SHEET.strip, 0, SHEET.secs);
  const ov = el('div', { class: 'modal ecg12-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('od_ecg12') });
  const read = el('details', { class: 'small' }, el('summary', { text: t('e12_reading') }), el('p', { text: `${T.beats.length ? `${t('e12_rate')} ${e.rate}/min · QRS ${e.qrs} ms · ` : ''}${e.qtReadable ? `QTc ${e.qtc} ms · ` : ''}${e.findings.length ? e.findings.map(f => t('e12_' + f) || f).join(', ') : t('e12_normal')}` }));
  const wrap = el('div', { class: 'ecg12-wrap', tabindex: 0, role: 'group', 'aria-label': t('od_ecg12') }, cv), swipe = el('p', { class: 'small ecg12-swipe', hidden: true, text: t('e12_swipe') });
  ov.append(el('div', { class: 'box ecg12-box' }, el('div', { class: 'phead' }, el('h2', { text: t('od_ecg12') }), el('button', { class: 'x', 'aria-label': t('close'), onclick: () => ov.remove(), text: '×' })),
    el('p', { class: 'muted small', text: t('e12_help') }), swipe, wrap, read));
  ov.addEventListener('click', ev => { if (ev.target === ov) ov.remove(); });
  document.body.append(ov); swipe.hidden = wrap.scrollWidth <= wrap.clientWidth + 1;            // a narrow screen shows the limb leads first: say that V1-V6 are to the right
}
