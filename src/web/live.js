// Live instructor control.
// LiveLink (learner's browser): opens the case's live channel, shows the join code and whether an instructor is watching,
// streams a state summary every second, and applies the instructor's changes as ordinary logged engine events.
// LiveConsole (instructor's browser): joins with the code, shows the true physiology and the learner's actions, and sends
// changes (vf, bleed, tension pneumothorax ...) and debrief markers.
import { t, num, errText, rhythmName } from './i18n.js';
import { rhythmLabelKey } from '/engine/rhythm.js';
import { el } from './dom.js';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const SKIP = new Set(['note', 'nibp.cycle', 'instructor.inject']);

export class LiveLink {
  constructor({ sim, ui }) { this.sim = sim; this.ui = ui; this.es = null; this.timer = null; this.code = null; this.watchers = 0; this.acks = []; this.lastSeq = 0; }
  async start() {
    this.stop(); const token = this._token = {};                          // a newer start() supersedes this one
    const id = this.sim.session?.id; if (!id) return;                        // offline sessions have no live channel
    try {
      const r = await fetch(`/api/live/${id}/open`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      if (!r.ok) return; this.code = (await r.json()).code;
    } catch { return; }
    if (this._token !== token || this.sim.session?.id !== id) return;       // a new case started meanwhile
    this.es = new EventSource(`/api/live/${id}/stream`);
    this.es.addEventListener('watchers', (e) => { this.watchers = JSON.parse(e.data).watchers; this.chip(); });
    this.es.addEventListener('cmd', (e) => this._apply(JSON.parse(e.data)));
    this.timer = setInterval(() => this._push(id), 1000);
    this.chip();
  }
  stop() { this.acks = []; this.lastSeq = 0; this._token = null; this.es?.close(); this.es = null; clearInterval(this.timer); this.timer = null; this.code = null; this.watchers = 0; this.chip(); }
  _apply(c) {
    const { seq, ...cmd } = c;
    if (seq != null) { if (seq <= this.lastSeq) return; this.lastSeq = seq; }          // a dropped stream is resent what it missed: apply each change once, or the log stops matching
    if (!this.sim.patient || this.sim.finished) { this._ack(seq, { ok: false, error: 'no active session' }); return; }
    this._ack(seq, this.sim.act({ type: 'instructor.inject', ...cmd }));     // logged like any event: the session still replays
  }
  /** What became of each change, sent back with the next state so the instructor sees it applied or refused (and why). */
  _ack(seq, r) { this.acks.push({ seq, ok: r?.ok !== false, error: r?.ok === false ? String(r.error || '') : undefined }); if (this.acks.length > 10) this.acks.shift(); }
  _push(id) {
    const p = this.sim.patient; if (!p || this.sim.session?.id !== id) return;
    const s = p.snapshot(), m = p.monitor, b = p.bedside;
    const feed = p.log.filter(e => !SKIP.has(e.type)).slice(-10).map(e => ({ t: e.t, text: this.ui.describe(e) || e.type }));
    // the truth of an infectiology ward case is its own course, not the resting body the bedside engine carries (engine/patient.js
    // `bedside`): the instructor must see the same patient as the learner, with the ward clock that explains it
    const truth = b.chart
      ? { hr: Math.round(b.hr), sbp: Math.round(b.sbp), dbp: Math.round(b.dbp), map: Math.round(b.map), spo2: Math.round(b.sao2 * 100), etco2: Math.round(b.etco2), rr: Math.round(b.rr), temp: +b.temp.toFixed(1), k: s.k, lost: Math.round(s.fractionLost * 100) }
      : { hr: Math.round(s.hr), sbp: Math.round(s.sbp), dbp: Math.round(s.dbp), map: Math.round(s.map), spo2: Math.round(s.spo2True), etco2: Math.round(s.etco2), rr: Math.round(s.rr), temp: s.core, k: s.k, lost: Math.round(s.fractionLost * 100) };
    const body = { t: +p.t.toFixed(0), finished: this.sim.finished, speed: this.sim.speed, rhythm: rhythmLabelKey(s.rhythm, truth.hr), arrested: s.arrested,   // named from the rate shown beside it
      ward: p.ward ? { h: p.ward.h, lactate: p.ward.vitals().lactate } : null, truth,
      shown: { hr: m.hr, sbp: m.sbp, dbp: m.dbp, spo2: m.spo2, etco2: m.etco2, rr: m.rr, temp: m.temp }, feed, acks: this.acks };
    fetch(`/api/live/${id}/state`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => { if (r.status === 404 && this.sim.session?.id === id) this.stop(); }).catch(() => {});   // channel gone (server restarted)
  }
  /** The join code on the learner's bar: its words, and whether it shows (during a case, never over the case menu). A language switch
   *  builds the bar again, so ui.syncChrome() calls this as well: the new button stayed empty and the code could no longer be read. */
  chip() {
    const c = this.ui.dom?.liveChip; if (!c) return;
    c.hidden = !this.code || !this.sim.patient || !!this.ui.menuOpen;
    if (!this.code) return;
    c.replaceChildren((this.watchers ? '👁 ' : ''), Object.assign(document.createElement('span'), { className: 'lv-w', textContent: t('lv_chip', { code: '' }).trim() + ' ' }), this.code);   // on a phone this button is in the menu (phone.js)
    c.title = this.watchers ? t('lv_watched', { n: this.watchers }) : t('lv_chip_t');
    c.classList.toggle('on', this.watchers > 0);
  }
}

/** Instructor's live console (full-window overlay). */
export class LiveConsole {
  constructor(ui) { this.ui = ui; this.es = null; this.root = null; }
  open(code) {
    code = String(code || '').trim().toUpperCase(); if (!code) return;
    this.close(); this.code = code;
    const d = this.d = {};
    d.status = el('span', { class: 'lv-status', text: t('lv_connecting') });
    d.title = el('b', { text: t('lv_title') + ' · ' + code });
    d.vit = el('div', { class: 'lv-vitals' }); d.feed = el('ol', { class: 'lv-feed small' }); d.sent = el('ol', { class: 'lv-sent small' });
    d.info = el('p', { class: 'muted small' });
    const B = (label, cmd, cls = '') => el('button', { class: 'lv-btn ' + cls, type: 'button', onclick: () => this.send(cmd()), text: label });
    const ml = el('input', { type: 'number', min: 20, max: 1000, step: 10, value: 300, 'aria-label': 'mL/min' });
    const side = el('select', { 'aria-label': t('lv_side') }, el('option', { value: 'R', text: t('lv_right') }), el('option', { value: 'L', text: t('lv_left') }));
    const note = el('input', { type: 'text', maxlength: 200, placeholder: t('lv_marker_ph') });
    const sendNote = () => { if (note.value.trim()) { this.send({ what: 'marker', text: note.value.trim() }); note.value = ''; } };
    note.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendNote(); });
    d.tok = el('input', { type: 'password', autocomplete: 'off', placeholder: 'API_TOKEN', 'aria-label': t('lv_token'), value: this.ui._apiToken || '', oninput: (e) => { this.ui._apiToken = e.target.value; if (this.ui.dom?.instTok) this.ui.dom.instTok.value = e.target.value; } });
    d.tokBox = el('div', { class: 'lv-tok', hidden: true }, el('h4', { text: t('lv_token') }), el('p', { class: 'muted small', text: t('lv_token_t') }), el('div', { class: 'lv-row' }, d.tok));
    const controls = el('div', { class: 'lv-ctl' }, d.tokBox,
      el('h4', { text: t('lv_rhythm') }), el('div', { class: 'lv-grid' }, B(t('lv_vf'), () => ({ what: 'vf' }), 'bad'), B(t('lv_pea'), () => ({ what: 'pea' }), 'bad'), B(t('lv_asys'), () => ({ what: 'asystole' }), 'bad'), B(t('lv_svt'), () => ({ what: 'svt' })), B(t('lv_af'), () => ({ what: 'af' })), B(t('lv_brady'), () => ({ what: 'brady' })), B(t('lv_avb3'), () => ({ what: 'avblock3' })), B(t('lv_tdp'), () => ({ what: 'torsades' }), 'bad'), B(t('lv_flutter'), () => ({ what: 'flutter' })), B(t('lv_avb1'), () => ({ what: 'avblock1' })), B(t('lv_avb2'), () => ({ what: 'avblock2' })), B(t('lv_wenck'), () => ({ what: 'wenckebach' })), B(t('lv_lbbb'), () => ({ what: 'lbbb' })), B(t('lv_rbbb'), () => ({ what: 'rbbb' })), B(t('lv_bbb_off'), () => ({ what: 'bbb_off' }))),
      el('h4', { text: t('lv_ecgx') }), el('div', { class: 'lv-grid' }, ...['wpw', 'lvh', 'lahb', 'nstemi', 'pericarditis', 'wellens', 'bigeminy', 'clear'].map(k => B(t('lv_ecg_' + k), () => ({ what: 'ecg_' + k })))),
      el('h4', { text: t('lv_events') }),
      el('div', { class: 'lv-row' }, B(t('lv_bleed'), () => ({ what: 'bleed', mlPerMin: Number(ml.value) })), ml, el('span', { class: 'muted small', text: 'mL/min' }), B(t('lv_bleed_stop'), () => ({ what: 'bleed_stop' }))),
      el('div', { class: 'lv-row' }, B(t('lv_ptx'), () => ({ what: 'tension_ptx', side: side.value })), side),
      el('div', { class: 'lv-grid' }, B(t('lv_hyperk'), () => ({ what: 'hyperkalaemia' })), B(t('lv_seizure'), () => ({ what: 'seizure' }), 'bad'), B(t('lv_airway'), () => ({ what: 'airway_obstruction' })), B(t('lv_ana'), () => ({ what: 'anaphylaxis' }), 'bad'), B(t('lv_bronch'), () => ({ what: 'bronchospasm' })), B(t('lv_mh'), () => ({ what: 'mh' }), 'bad'), B(t('lv_hypo'), () => ({ what: 'hypoglycaemia' })), B(t('lv_ponv'), () => ({ what: 'ponv' })), B(t('lv_high_spinal'), () => ({ what: 'high_spinal' }), 'bad'), B(t('lv_oeso'), () => ({ what: 'oesophageal' }), 'bad')),
      el('h4', { text: t('lv_state') }), el('div', { class: 'lv-grid' }, B(t('lv_agitation'), () => ({ what: 'agitation' })), B(t('lv_calm'), () => ({ what: 'calm' })), B(t('lv_sleep'), () => ({ what: 'sleep' }))),
      el('h4', { text: t('lv_marker') }), el('p', { class: 'muted small', text: t('lv_marker_t') }),
      el('div', { class: 'lv-row' }, note, el('button', { class: 'primary', type: 'button', onclick: sendNote, text: t('lv_send') })),
      el('h4', { text: t('lv_sent') }), d.sent);
    this.root = el('div', { class: 'live', role: 'dialog', 'aria-label': t('lv_title') },
      el('header', { class: 'lv-head' }, d.title, d.status, el('button', { class: 'x', 'aria-label': t('close'), onclick: () => this.close(), text: '×' })),
      el('div', { class: 'lv-body' }, el('div', { class: 'lv-mon' }, d.info, d.vit, el('h4', { text: t('lv_feed') }), d.feed), controls));
    document.body.append(this.root);
    this.watcher = null; this._retries = 0; this.sentLi = new Map(); this._connect();
  }
  /** Opens the instructor stream. After the first join the server's watcher token goes with every reconnect and change,
   *  so a wrong-code limit tripped by someone on the same network cannot lock this instructor out. */
  _connect() {
    const d = this.d, w = this.watcher ? `?w=${encodeURIComponent(this.watcher)}` : '';
    this.es = new EventSource(`/api/live/join/${encodeURIComponent(this.code)}${w}`);
    this.es.addEventListener('hello', (e) => { const h = JSON.parse(e.data); this.hello = h; this.watcher = h.watcher || this.watcher; this._retries = 0; d.tokBox.hidden = !h.needsToken; this._info(); this._status(h.learnerOnline); });
    this.es.addEventListener('learner', (e) => this._status(JSON.parse(e.data).online));
    this.es.addEventListener('state', (e) => this._state(JSON.parse(e.data)));
    this.es.addEventListener('sent', (e) => {
      const c = JSON.parse(e.data); if (this.sentLi.has(c.seq)) return;      // a reconnect replays the list
      const ack = el('span', { class: 'lv-ack muted', text: ' · ' + t('lv_ack_wait') }), li = el('li', {}, `#${c.seq} ${c.what === 'marker' ? '📍 ' + c.text : t('lv_w_' + c.what) + (c.mlPerMin ? ` ${c.mlPerMin} mL/min` : '') + (c.side ? `, ${t('lg_side_' + c.side)}` : '')}`, ack);
      this.sentLi.set(c.seq, ack); d.sent.prepend(li);
    });
    this.es.onerror = () => {
      if (this.es?.readyState === EventSource.CLOSED) {
        // the browser gives up on a refused stream (e.g. 429); retry with the watcher token a few times before saying the case is gone
        if (this.watcher && this._retries < 5 && this.root) { this._retries++; this.es.close(); setTimeout(() => { if (this.root) this._connect(); }, 2000 * this._retries); return; }
        d.status.textContent = t('lv_nocase'); d.status.className = 'lv-status bad';
      } else { d.status.textContent = t('lv_connecting'); d.status.className = 'lv-status'; }
    };
  }
  close() { this.es?.close(); this.es = null; this.root?.remove(); this.root = null; }
  async send(cmd) {
    try {
      const headers = { 'content-type': 'application/json' };
      if (this.watcher) headers['x-live-watcher'] = this.watcher;
      if (this.ui._apiToken) headers.authorization = 'Bearer ' + this.ui._apiToken;   // required by the server when it has an API_TOKEN
      const r = await fetch(`/api/live/join/${encodeURIComponent(this.code)}/cmd`, { method: 'POST', headers, body: JSON.stringify(cmd) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) { this.ui.toast(r.status === 403 ? t('lv_needtoken') : b.error || `HTTP ${r.status}`, true); if (r.status === 403 && this.d) { this.d.tokBox.hidden = false; this.d.tok.focus(); } } else if (!b.delivered) this.ui.toast(t('lv_offline'), true);
    } catch { this.ui.toast(t('offline'), true); }
  }
  _status(online) {
    this.d.status.textContent = online ? t('lv_online') : t('lv_learner_off'); this.d.status.className = 'lv-status ' + (online ? 'good' : 'warn');
    for (const b of this.root?.querySelectorAll('.lv-ctl button') || []) b.disabled = !online;   // nothing can reach an offline learner
  }
  _info() {
    const h = this.hello; if (!h) return;
    const sc = h.scenario ? this.ui.scenarios.find(s => s.id === h.scenario) : null, x = sc ? this.ui.caseTextOf?.(sc) : null;
    const sp = h.spec ? `${h.spec.sex === 'F' ? t('female') : t('male')}, ${h.spec.age} ${t('rec_years')}, ${h.spec.weightKg} kg` : '';
    this.d.info.textContent = `${x ? x.title : t('free_play')} · ${h.learner || t('lv_anon')} · ${sp}`;
  }
  _state(s) {
    for (const a of s.acks || []) {                                      // the learner's engine answered: applied, or refused and why
      const x = this.sentLi?.get(a.seq); if (!x || x.dataset.done) continue;
      x.dataset.done = '1'; x.textContent = ' · ' + (a.ok ? t('lv_ack_ok') : t('lv_ack_no', { why: errText(a.error || '') })); x.className = 'lv-ack ' + (a.ok ? 'good' : 'bad');
      if (!a.ok) this.ui.toast(t('lv_ack_no', { why: errText(a.error || '') }), true);
    }
    const T = s.truth || {}, S = s.shown || {};
    const tile = (label, v, shown, cls = '') => el('div', { class: 'lv-tile ' + cls }, el('i', { text: label }), el('b', { text: v }), el('span', { class: 'small muted', text: shown === undefined ? t('lv_truth_only') : shown == null ? t('lv_not_shown') : t('lv_shown', { v: shown }) }));
    this.d.vit.replaceChildren(
      el('div', { class: 'lv-tile wide ' + (s.arrested ? 'bad' : '') }, el('i', { text: t('lv_rhythm') }), el('b', { text: rhythmName(s.rhythm) + (s.arrested ? ' · ' + t('lv_arrest') : '') }), el('span', { class: 'small muted', text: `${t('lv_time')} ${mmss(s.t)}${s.speed === 0 ? ' · ' + t('paused') : s.speed > 1 ? ` · ${s.speed}×` : ''}${s.finished ? ' · ' + t('lv_finished') : ''}` })),
      // a ward case moves in days, and the numbers below are that chart's course, not a resting body's
      ...(s.ward ? [el('div', { class: 'lv-tile wide' }, el('i', { text: t('lv_ward') }), el('b', { text: t('wd_hours', { h: s.ward.h }) }), el('span', { class: 'small muted', text: t('lv_ward_note') })),
        tile(t('lab_lactate'), num(s.ward.lactate), undefined)] : []),
      tile(t('mon_hr'), T.hr, S.hr, 'hr'), tile(t('ec_bp'), `${T.sbp}/${T.dbp}`, S.sbp == null ? null : `${S.sbp}/${S.dbp}`, 'co'), tile('SpO₂', T.spo2 + ' %', S.spo2 == null ? null : S.spo2 + ' %', 'sp'),
      tile('EtCO₂', T.etco2, S.etco2), tile(t('ec_rr'), T.rr, S.rr), tile('T°', num(T.temp, 1), S.temp == null ? null : num(S.temp, 1)),
      tile('K⁺', num(T.k, 1), undefined), tile(t('lv_lost'), (T.lost ?? 0) + ' %', undefined));
    this.d.feed.replaceChildren(...(s.feed || []).slice().reverse().map(f => el('li', {}, el('span', { class: 'muted', text: mmss(f.t) + ' ' }), f.text)));
    if (!(s.feed || []).length) this.d.feed.append(el('li', { class: 'muted', text: t('lv_nofeed') }));
  }
}
