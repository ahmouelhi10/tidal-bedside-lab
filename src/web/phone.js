// The phone screen. One rule: the patient and the vital signs stay in view, and one other thing is open at a time.
//   - one row on top: clock, pause, the speed in use, Finish, and one menu that holds the rest (log, briefing, new case, settings);
//   - the monitor as one line under it (vitals-strip.js); a tap opens the full monitor, another tap folds it again;
//   - a dock section, the briefing, the coach and the effects are sheets over the lower part of the screen, one at a time. The
//     head of a sheet is its handle: up for the whole height, down to half, down again to put it away;
//   - what the app says for a moment (CPR line, injection under way, the patient's words, notices) stacks in one band under the
//     strip instead of floating over the patient.
// Larger screens keep their layout: the elements go back to where ui.js built them, and the bar stays on one row whatever the
// width, the language and the case put in it (fitBar). Where the window is narrow, and beside the ward's wide panel, what is said
// for a moment stands under the monitor, in the right-hand column: over the patient there is no room for it (placeBand).
// Display only: it reads the engine and never changes it. The layout itself is in phone.css, under the same media conditions.
import { t, rhythmName } from './i18n.js';
import { el } from './dom.js';
import { stripVitals, monitorConnected, seenRhythm } from './vitals-strip.js';

export const PHONE = '(max-width: 600px), (max-height: 520px)';
export const ON_ITS_SIDE = '(max-height: 520px) and (min-width: 601px)';
/** A tablet or a narrow window: nothing fits between an open panel on the left and the column on the right. */
export const NARROW = '(min-width: 601px) and (max-width: 1100px) and (min-height: 521px)';
/** Cards of the right-hand column that a phone opens as a sheet, each from its own small button. */
const CARDS = ['coach', 'effects', 'teach'];

const put = (node, txt) => { if (node.textContent !== txt) node.textContent = txt; };

export class PhoneUI {
  constructor(ui) {
    this.ui = ui; this.card = null; this.tall = false; this.last = 1;
    this._mq = matchMedia(PHONE); this._side = matchMedia(ON_ITS_SIDE); this._narrow = matchMedia(NARROW);
    for (const q of [this._mq, this._side, this._narrow]) q.addEventListener?.('change', () => { this.place(); ui._dockKey = null; });
    document.addEventListener('pointerdown', (e) => { const s = ui.dom?.speed; if (s?.classList.contains('open') && !s.contains(e.target)) s.classList.remove('open'); });
  }
  get on() { return this._mq.matches; }
  get side() { return this._side.matches; }

  /** The phone's own elements, added once ui.init() has built the rest (again after a language switch). Larger screens hide them. */
  build() {
    const u = this.ui, d = u.dom, ecg = el('canvas', { class: 'vs-ecg', 'aria-hidden': 'true' });
    this._vals = Array.from({ length: 4 }, () => { const k = el('i'), v = el('b'), s = el('small'); return { box: el('span', { class: 'vs-v' }, k, v, s), k, v, s }; });
    d.strip = el('button', { type: 'button', class: 'vstrip', 'aria-expanded': 'false', onclick: () => this.tapStrip() },
      el('span', { class: 'vs-trace' }, ecg, this._rhythm = el('span', { class: 'vs-rhythm', hidden: true })), ...this._vals.map(x => x.box),
      el('span', { class: 'vs-off' }, el('b', { text: t('mon_attach') }), this._offSub = el('span', { text: t('mon_attach_sub') })));
    d.top.append(d.strip);
    if (u.monitor) { u.monitor.strip = { cv: ecg }; u.monitor.watch(ecg); }
    d.monFold = el('button', { type: 'button', class: 'x mon-fold', 'aria-label': t('ph_mon_fold'), title: t('ph_mon_fold'), onclick: () => this.bigMonitor(false) });   // a chevron drawn in CSS, not a character
    d.monWrap.append(d.monFold);
    // the cards: a small button each, and one sheet that shows the one asked for
    d.cardTabs = el('div', { class: 'card-tabs' }, ...CARDS.map(k => el('button', { type: 'button', class: 'card-tab', dataset: { k }, hidden: true, onclick: () => this.openCard(k) })));
    d.cardHead = el('div', { class: 'phead card-head' }, this._cardTitle = el('h3'), el('button', { type: 'button', class: 'x', 'aria-label': t('close'), title: t('close'), text: '×', onclick: () => this.openCard(null) }));
    d.right.prepend(d.cardHead); d.low = el('div', { class: 'hud-low' }, d.cardTabs); u.root.append(d.low);   // above the dock: the cards' buttons and the pointer's line (ui._dockPoint adds it)
    d.monWrap.addEventListener('click', () => { if (monitorConnected(u.sim.patient?.flags || {})) this.bigMonitor(false); });
    this._handle(d.left, () => { if (u.panelOpen) u.closePanel(); else u.toggleBrief(false); });
    this._handle(d.right, () => this.openCard(null));
    d.opts.addEventListener('toggle', () => { if (d.opts.open && this.on) this.bigMonitor(false); });   // the menu opens where the monitor hangs
    d.optActs.addEventListener('click', (e) => { if (e.target.closest('button')) d.opts.open = false; });   // the menu closes with the choice made in it
    this.place();
  }

  /** Put the shared elements where this screen wants them; called at the start and whenever the phone is turned or a window resized. */
  place() {
    const d = this.ui.dom, on = this.on; if (!d?.strip) return;
    if (on) { d.optActs.append(d.btnLog, d.btnBrief, d.btnNew, d.liveChip); d.top.append(d.monWrap); d.band.append(d.toast); }
    else { d.cardHead.after(d.monWrap); this.ui.root.append(d.toast); d.speed.classList.remove('open'); this.card = null; this.setTall(false); }
    this._under = null; this.placeBand(); this._barKey = null; this._names(on); this.bigMonitor(false); this.sync();
  }

  /** What is said for a moment stands over the patient, or under the monitor where an open panel leaves no room for it there: in a narrow window, and beside the ward's wide panel. */
  placeBand() {
    const d = this.ui.dom, under = !this.on && (this._narrow.matches || d.left.classList.contains('ward-mode')); if (under === this._under) return;
    this._under = under; if (under) { d.monWrap.after(d.band); d.band.prepend(d.alarmText); } else { d.alarm.append(d.alarmText); d.alarm.after(d.band); }
  }
  /** The bar's short names: the clock without its word, Finish in one word. A phone always has them. */
  _names(short) { const d = this.ui.dom; d.top.classList.toggle('bar-short', short); put(d.btnFinish, t(short ? 'ph_finish' : 'finish')); d.btnFinish.title = t('finish'); }

  /** The bar of a larger screen stays on one row. While it leaves no free room: the short names, then into the menu, the least used first. */
  fitBar() {
    const d = this.ui.dom, row = [d.btnLog, d.btnBrief, d.liveChip, d.btnNew]; if (this.on) return;
    const key = [this._barW, d.clock.textContent.length, d.btnFinish.hidden, ...row.map(b => (b.hidden ? '-' : '+' + b.textContent))].join('|'); if (key === this._barKey) return;
    const had = document.activeElement, full = () => d.spacer.offsetWidth < 1;
    this._barKey = key; this._names(false); d.speed.after(...row);
    if (full()) this._names(true);
    for (const b of [d.btnNew, d.btnBrief, d.btnLog, d.liveChip]) if (!b.hidden && full()) d.optActs.prepend(b);
    if (row.includes(had)) had.focus({ preventScroll: true });
  }
  /** The bar has a new width (the window, or the tablet turned): from ui.js's observer. */
  barWidth(w) { if (w === this._barW) return; this._barW = w; this.sync(); }

  /** What is open, for the stylesheet: body[data-sheet] is '' | 'panel' | 'brief' | 'card'. */
  sync() {
    const u = this.ui, d = u.dom; if (!d?.strip) return;
    this.placeBand(); this.fitBar();
    const play = !!u.sim.patient && !u.menuOpen, inMenu = play && [...d.optActs.children].some(b => !b.hidden), open = !this.on || !play ? '' : !d.panelWrap.hidden ? 'panel' : !d.card.hidden ? 'brief' : this.card ? 'card' : '';
    if (document.body.dataset.sheet !== open) { document.body.dataset.sheet = open; if (!open) this.setTall(false); }
    d.strip.hidden = d.cardTabs.hidden = !play; d.optActs.hidden = !inMenu;
    put(d.optIcon, inMenu ? '☰' : '⚙');
  }

  /** One sheet at a time: what `keep` opens closes the others. Each opens at half height. */
  alone(keep) {
    if (!this.on) return;
    const u = this.ui, d = u.dom;
    if (keep !== 'panel' && u.panelOpen) u.closePanel();
    if (keep !== 'brief') d.card.hidden = true;
    if (keep !== 'card' && this.card) this.openCard(null);
    if (keep !== 'log') u.toggleLog(false);
    if (keep !== 'monitor' && !this.side) this.bigMonitor(false);                  // on its side the monitor and a sheet have a half of the screen each
    this.setTall(false); this.sync();
  }
  setTall(v) { this.tall = !!v; document.body.classList.toggle('sheet-tall', this.tall); }
  /** A card of the right-hand column as the sheet (null: none). */
  openCard(k) {
    this.card = k && this.card !== k ? k : null;
    if (this.card) { this.alone('card'); this._title(); }
    this.ui.dom.right.dataset.card = this.card || ''; this.sync();
  }
  _title() {
    const u = this.ui, k = this.card, txt = !k ? '' : k === 'coach' ? t(u.level === 'intermediate' ? 'sn_title' : 'co_title') : t(k === 'effects' ? 'eff_title' : 'teach_title');
    put(this._cardTitle, txt);
  }

  /** Escape (a keyboard on a small window): closes what this file opened. True when there was something to close. */
  escape() {
    if (this.card) { this.openCard(null); return true; }
    if (this.ui.dom.top.classList.contains('mon-full')) { this.bigMonitor(false); return true; }
    return false;
  }

  // ---- the monitor
  /** The strip is the monitor's button: it connects the monitor while nothing is plugged in, then opens and folds the full one. */
  tapStrip() {
    const u = this.ui; if (!monitorConnected(u.sim.patient?.flags || {})) { u.dom.monAttach.click(); return; }
    this.bigMonitor(!u.dom.top.classList.contains('mon-full'));
  }
  bigMonitor(v) {
    const d = this.ui.dom; if (v && !this.side) this.alone('monitor');
    d.top.classList.toggle('mon-full', !!v && this.on);
    d.strip.setAttribute('aria-expanded', String(!!v && this.on));
  }

  // ---- the speed
  /** A tap on a speed button. A phone shows pause (which also resumes) and the speed in use, whose tap lets the others out. Returns
   *  true when it was dealt with here. */
  tapSpeed(s) {
    if (!this.on) return false;
    const { sim, dom } = this.ui, seg = dom.speed;
    if (s === 0) { sim.setSpeed(sim.speed === 0 ? this.last : 0); seg.classList.remove('open'); }
    else if (!seg.classList.contains('open')) seg.classList.add('open');
    else { sim.setSpeed(s); seg.classList.remove('open'); }
    return true;
  }

  // ---- Finish
  /** On a phone the button sits next to the menu and ends the case for good: the first tap asks, a second one within 3 s ends it. */
  askFinish() {
    const u = this.ui, b = u.dom.btnFinish, armed = b.classList.contains('sure'); if (!this.on || u.sim.finished) return false;
    const rest = () => { clearTimeout(this._sureT); b.classList.remove('sure'); b.textContent = t(u.dom.top.classList.contains('bar-short') ? 'ph_finish' : 'finish'); };
    if (armed) { rest(); return false; }
    b.classList.add('sure'); b.textContent = t('ph_sure'); this._sureT = setTimeout(rest, 3000); return true;
  }

  // ---- ten times a second, from ui.refresh()
  tick(p) {
    if (!this.on) { this.sync(); return; }                        // the log's count or a live code may have widened the bar
    const u = this.ui, d = u.dom, sp = u.sim.speed; if (sp > 0) this.last = sp;
    for (const b of d.speedBtns) { const s = Number(b.dataset.speed); b.classList.toggle('cur', s === this.last); if (s === 0) put(b, sp === 0 ? '▶︎' : '❚❚'); }
    this._strip(p); this._tabs(p); this.sync(); this.placeWords();
  }
  _strip(p) {
    const d = this.ui.dom, on = monitorConnected(p.flags); d.strip.classList.toggle('unplugged', !on);
    const tip = t(on ? 'ph_mon_open' : 'mon_attach_sub'); if (d.strip.title !== tip) d.strip.title = tip;
    const key = seenRhythm(p), rh = !p.arrest.arrested ? '' : !key ? t('alarm_arrest') : `${t('ph_arrest')} · ${rhythmName(key)}`;   // no electrodes yet: the arrest, not its rhythm
    if (this._rhythm.textContent !== rh) { this._rhythm.textContent = rh; this._rhythm.hidden = !rh; d.strip.classList.toggle('arrested', !!rh); }
    if (!on) { put(this._offSub, rh || t('mon_attach_sub')); if (d.top.classList.contains('mon-full')) this.bigMonitor(false); return; }
    stripVitals(p).forEach((x, i) => {
      const e = this._vals[i]; put(e.k, t(x.label)); put(e.v, x.v ?? '--'); put(e.s, x.sub ?? '');
      if (e.box.dataset.k !== x.k) e.box.dataset.k = x.k; const st = x.v == null ? 'off' : x.alarm ? 'alarm' : ''; if (e.box.dataset.st !== st) e.box.dataset.st = st;
    });
  }
  /** The small buttons above the dock: what the coach or the senior has, how many effects were seen, the hidden physiology. */
  _tabs(p) {
    const u = this.ui, c = u.coach, id = u.sim.scenarioId, n = u.effLines.length;
    let coach = '';
    if (c && !c.box.hidden && id) { if (u.level === 'beginner') { const it = c.checklist(p, id); coach = `${t('co_title')} ${it.filter(i => i.state === 'done').length}/${it.length}`; } else coach = t('ph_senior'); }
    const txt = { coach, effects: n ? `${t('ph_effects')} ${n}` : '', teach: u.teach ? t('ph_teach') : '' };
    for (const b of u.dom.cardTabs.children) { const x = txt[b.dataset.k]; put(b, x); if (b.hidden !== !x) b.hidden = !x; }
    if (this.card && !txt[this.card]) this.openCard(null);                         // what it showed is gone (another case, the overlay switched off)
  }

  // ---- the handle of a sheet
  _handle(sheet, close) {
    let s = null;
    sheet.addEventListener('pointerdown', (e) => {
      const head = e.target.closest?.('.phead'); if (!this.on || this.side || !head || e.target.closest('button')) return;
      s = { y: e.clientY, h: sheet.getBoundingClientRect().height, id: e.pointerId }; try { sheet.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
    });
    sheet.addEventListener('pointermove', (e) => { if (!s || e.pointerId !== s.id) return; sheet.style.height = `${Math.max(48, s.h - (e.clientY - s.y))}px`; sheet.classList.add('pulled'); });
    const end = (e) => {
      if (!s || e.pointerId !== s.id) return; const dy = e.clientY - s.y; s = null; sheet.style.height = ''; sheet.classList.remove('pulled');
      if (e.type === 'pointercancel') return;
      if (Math.abs(dy) < 8) this.setTall(!this.tall); else if (dy < -24) this.setTall(true); else if (dy > 24) { if (this.tall) this.setTall(false); else close(); }
    };
    sheet.addEventListener('pointerup', end); sheet.addEventListener('pointercancel', end);
  }

  /** The part of the screen that nothing covers, as distances from its edges: the 3D view centres the patient in it (ui.updateInsets). */
  insets() {
    const d = this.ui.dom, W = innerWidth, H = innerHeight, box = (e) => (e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null);
    const row = box(d.strip) || box(d.top), sheets = [d.panelWrap, d.card, this.card ? d.right : null].map(box).filter(Boolean), dock = box(d.dock), mon = box(d.monWrap), cpr = box(d.cprBar);
    let top = Math.max(row ? row.bottom : 0, this.side ? 0 : mon ? mon.bottom : 0, this.side ? 0 : cpr ? cpr.bottom : 0);
    if (this.side) return { l: Math.max(0, dock ? dock.right : 0, ...sheets.map(b => b.right)), r: mon ? W - mon.left : 0, t: top, b: 0 };
    let b = H - Math.min(H, dock ? dock.top : H, ...sheets.map(x => x.top));
    if (H - top - b < H * 0.2) b = Math.max(0, H * 0.8 - top);                     // never squeeze the view below a fifth of the screen
    return { l: 0, r: 0, t: top, b };
  }
  /** How far up the free part begins, for the stylesheet: with a sheet or the full monitor open the patient's words stand at its foot,
   *  over the legs, above the sheet or above what the dock says (.hud-low, gone while a sheet is open). */
  setFoot(b) { const low = this.ui.dom.low, r = low?.getClientRects().length ? low.getBoundingClientRect() : null, said = r?.height ? innerHeight - r.top : 0, v = `${Math.round(Math.max(b, said) + 7)}px`; if (v !== this._foot) { this._foot = v; document.documentElement.style.setProperty('--foot', v); } }
  /** Upright with a sheet open, the patient's words take the end of the free part that is farther from the face: its foot, or its top where a closer view
   *  shows the head low (CPR, procedures and orders on the smallest iPhone). Judged where the face comes to rest once the view has slid to the free part (Scene.draw). */
  placeWords() {
    const S = this.ui.scene, sheet = document.body.dataset.sheet; if (sheet && (S?.tw || !S?.world?.airway)) return;   // the camera is on its way: wait and see
    let up = false; const f = sheet && !this.side && S.project(S.world.airway);
    if (f?.visible) { const H = innerHeight, { t: top, b } = S.inset, y = f.y - (Math.max(-0.7, Math.min(0.7, (b - top) / H)) - S.shiftY) * H / 2; up = (y - top) / (H - top - b) > (this._up ? 0.47 : 0.53); }
    if (up !== !!this._up) { this._up = up; document.body.classList.toggle('words-up', up); }
  }
}
