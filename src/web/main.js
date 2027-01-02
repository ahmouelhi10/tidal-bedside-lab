// Boot and render loop. Wires Sim (engine + server session), Monitor (2D), Scene (WebGL2) and the DOM UI.
import { Sim } from './sim.js';
import { bodyProblem } from '/engine/anthropometrics.js';
import { SCENARIOS } from '/engine/scenarios.js';
import { rhythmNews } from '/engine/rhythm.js';
import { ecg12 } from '/engine/clinical.js';
import { alarmState } from './vitals-strip.js';
import { mechanics, waveAt, breathShape } from '/engine/mechanics.js';
const SCEN_KIND = Object.fromEntries(Object.entries(SCENARIOS).map(([k, v]) => [k, v.kind]));
import { Monitor, MonitorSound } from './monitor.js';
import { Scene } from './scene.js';
import { PHONE_TIER } from './gl/renderer.js';
import { UI } from './ui.js';
import { initLang, t, errText, rhythmName } from './i18n.js';
import { Bronchoscope } from './bronchoscope.js';
import { HandsOn } from './handson.js';
import { EchoLab } from './echo.js';
import { selfAssess, askResume } from './debrief-ui.js';
import { LiveLink } from './live.js';

initLang();
const root = document.getElementById('app');
const glCanvas = Object.assign(document.createElement('canvas'), { id: 'gl', tabIndex: 0 });
glCanvas.setAttribute('aria-label', t('aria_stage'));
const monCanvas = Object.assign(document.createElement('canvas'), { id: 'monitor' });
monCanvas.setAttribute('aria-label', t('aria_monitor'));

const sim = new Sim();
const sound = new MonitorSound();
const monitor = new Monitor(monCanvas);
monitor.setSound(sound);
let scene, noGl = false;
try { scene = new Scene(glCanvas, monCanvas); } catch (e) {
  noGl = true; console.warn('WebGL2 unavailable:', e && e.message);
  scene = { hover: null, tone: 2, auto: false, pins: [], setCamera() {}, setPatient() {}, draw() {}, project() { return null; }, onHotspot: null };
}
scene.mech = { mechanics, waveAt };                       // for the curves on the ventilator's own screen
const ui = new UI(root, { sim, scene, monitor, sound, glCanvas, monCanvas });
ui.bronch = new Bronchoscope({ sim, scene, ui });
ui.echoLab = new EchoLab({ sim, scene, ui });
ui.liveLink = new LiveLink({ sim, ui });
scene.loadPatientAsset?.(); scene.loadInstruments?.();
if (!noGl) ui.handsOn = new HandsOn({ scene, ui });
scene.onAsset = () => { if (ui.panelOpen && ui.tab === 'tab_guide') ui.buildTabs(); };                          // realistic patient (assets/patient.glb); the procedural body stays until it is ready
if (!noGl && matchMedia('(pointer: coarse)').matches) scene.r.setTier(PHONE_TIER);       // touch screens start at a lighter picture; pace() below finds the right step
// iPhone Safari can take the 3D context back while the tab is in the background: the case is saved, and once the context is
// returned the page reloads and offers to resume it (resume.js rebuilds it by replay) instead of leaving a black picture
glCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); sim.setSpeed(0); sim.save(); });
glCanvas.addEventListener('webglcontextrestored', () => { sim.save(); location.reload(); });
// an iPhone on its side in a Safari tab keeps Safari's bars: once per device, say that the Home Screen app is full screen
{ const ios = /iPhone|iPod/.test(navigator.userAgent), app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, side = matchMedia('(orientation: landscape)');
  const once = () => { if (!side.matches) return; try { if (localStorage.getItem('tbl.a2hs')) return; localStorage.setItem('tbl.a2hs', '1'); } catch { return; } ui.toast(t('a2hs_hint')); };
  if (ios && !app) { side.addEventListener?.('change', once); setTimeout(once, 4000); } }
// ?fps in the address shows the frame rate and the picture quality step (checking a phone without its developer tools)
const fpsBox = new URLSearchParams(location.search).has('fps') ? document.body.appendChild(Object.assign(document.createElement('div'), { className: 'fpsbox' })) : null;
let fpsN = 0, fpsT = performance.now();
window.__tbl = { sim, scene, monitor, ui };         // debugging / automated UI tests

monitor.onBeat = (spo2) => sound.beep(spo2);
scene.onHotspot = (h, e) => ui.hotspot(h, e);
glCanvas.addEventListener('pointermove', (e) => ui.trackMouse(e));
glCanvas.addEventListener('pointerleave', () => { ui._mouse = null; });

sim.addEventListener('note', (e) => ui.log(() => ui.noteText(e.detail.text)));                 // lines are given as functions: a language switch says them again (ui.log)
sim.addEventListener('engineEvent', (e) => {
  const x = e.detail;
  if (x.type === 'rhythm') {
    ui.log(() => `${rhythmName(x.from)} → ${rhythmName(x.to)}`);
    const news = rhythmNews(x.from, x.to);
    if (news === 'rosc') ui.toast(t('ev_rosc')); else if (news === 'arrest') ui.toast(t('ev_arrest') + ': ' + rhythmName(x.to), true);
  } else ui.log(() => t('ev_' + x.type));
});
sim.addEventListener('action', (e) => { try { scene.gesture?.(e.detail.event, e.detail.result, { arrested: !!sim.patient?.arrest?.arrested, speed: sim.speed }); } catch (err) { console.warn('gesture skipped:', err && err.message); }
   const ev = e.detail.event, p = sim.patient, rec = p?.log.at(-1)?.type === ev.type ? p.log.at(-1) : ev;   // its record in the log: what it says does not depend on when it is read
   const r = e.detail.result, no = r && r.ok === false, say = () => (no && ev.type === 'defib.shock' ? t('ev_shock_try') : ui.describe(rec, p));   // a refused shock was not delivered
   if (say()) ui.log(() => (no ? '✗ ' + t('ev_not_done', { what: say(), why: errText(r.error) || t('err_generic') }) : say())); });
sim.addEventListener('speed', () => ui.refresh());

// the case menu shows the patient being built (a resting throw-away copy); closing it restores the live patient
ui.onPreview = (setup) => {
  if (bodyProblem(setup.spec)) return;                           // ignore half-typed values (empty field, 3 kg ...)
  try { sim.setPreview(setup.spec); scene.setPatient(setup.spec, setup.tone); scene.auto = true; } catch (e) { console.warn('preview skipped:', e && e.message); }
};
ui.onResume = () => { scene.setPatient(sim.session.spec, ui.liveTone); scene.setCamera('default'); ui.syncPins(); };
ui.onStart = async (setup) => {
  if (ui.finishing) { ui.toast(t('db_wait'), true); return; }        // the previous case's debrief is still on its way: it must not land on the new case
  ui.bronch.stop(); ui.echoLab.stop(); ui.liveLink.stop();
  try { await sim.start({ scenarioId: setup.scenarioId, spec: setup.spec, learner: setup.learner }); }
  catch (e) { ui.toast(e?.bodyField ? t('body_' + e.bodyField) : String(e?.message || e), true); return; }   // a body outside the tested range never starts
  ui.liveTone = setup.tone; sim.meta = { tone: setup.tone, mode: ui._mode ?? null, team: !!ui.teamMode }; sim.save();   // kept with the case, for a resume after a reload
  scene.setPatient(sim.session.spec, setup.tone);
  scene.setCamera('default');
  ui.onSessionStart();
  scene.loadHands(); if (SCEN_KIND[setup.scenarioId] === 'ACLS') scene.loadRescuers();   // the hands for the gestures; the rescuers ahead of an arrest case
  if (!sim.online) ui.toast(t('offline_note'));
  glCanvas.focus();
};
ui.onFinish = async () => {
  if (!sim.patient) return;
  if (sim.finished) { if (ui.lastDebrief) document.body.append(ui.lastDebrief); return; }   // the debrief was closed: open it again, with the reflections already typed
  ui.bronch.stop(); ui.echoLab.stop(); ui.liveLink.stop(); ui.handsOn?.end();
  sim.setSpeed(0);
  const done = { scenarioId: sim.scenarioId, patient: sim.patient, session: sim.session };   // the case being ended, whatever opens next
  ui.finishing = true;
  let out, self;
  try { [out, self] = await Promise.all([sim.finish(), selfAssess()]); }   // the learner rates themselves before seeing the score
  finally { ui.finishing = false; }
  done.playedT = sim.playedT; done.practice = sim.practice;
  if (self && out?.server && sim.session?.id) fetch(`/api/sessions/${sim.session.id}/self`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(self) }).catch(() => {});   // kept for validity studies
  ui.showDebrief(out, self, done);
};
// practise one moment of a finished case again: the same patient a little before it, paused, on this device only
ui.onRetry = (S, from, focus) => {
  if (ui.finishing) return;
  ui.bronch.stop(); ui.echoLab.stop(); ui.liveLink.stop(); ui.handsOn?.end();
  const back = ui.lastDebrief, meta = { tone: ui.liveTone, mode: ui._mode ?? null, team: !!ui.teamMode, practice: { from, ...focus } };
  try { sim.retry(S, from, meta); } catch (e) { console.warn('practice failed:', e && e.message); ui.toast(t('rt_failed'), true); return; }
  ui.pendingSkill = null;
  scene.setPatient(sim.session.spec, ui.liveTone); scene.setCamera('default');
  ui.onSessionStart(true); sim.setSpeed(0); scene.loadHands();
  ui.practiceOf = back;                                              // the full case's debrief, offered again at the end
  ui.toast(t('rt_started', { at: mmss(from) }));
  glCanvas.focus();
};
// a case under way is saved as it runs (sim.save) and offered again after a reload; the browser still asks before leaving (its own wording)
window.addEventListener('pagehide', () => sim.save());
window.addEventListener('beforeunload', (e) => { if (sim.patient && !sim.finished && sim.patient.log.length) { e.preventDefault(); e.returnValue = ''; } });
ui.onLang = () => { if (noGl) ui.dom.noGl.hidden = false; };

// keyboard: C = one manual compression, Space = pause/resume, 1-5 = speed, Esc closes the debrief, the panel or the menu
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;                  // Ctrl+C copies, Ctrl+2 is the browser's: a shortcut here never takes them
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  if (e.key === 'Escape') {
    if (typing) { e.target.blur(); return; }                       // Escape in a text field leaves the field; what was typed stays
    const m = document.querySelector('.modal'); if (m) (m._close || (() => m.remove()))(); else ui.escape();   // a modal that someone waits on closes through its own answer
    return;
  }
  if (typing || /^(BUTTON|SUMMARY)$/.test(e.target.tagName)) return;   // Space presses the focused button or opens the settings
  if (ui.menuOpen || document.querySelector('.modal')) return;         // the case menu and dialogs own the keyboard
  if (e.key === 'c' || e.key === 'C') { ui.manualCompress(); e.preventDefault(); }
  else if (e.key === ' ') { sim.setSpeed(sim.speed === 0 ? 1 : 0); e.preventDefault(); }
  else if (/^[1-5]$/.test(e.key)) sim.setSpeed([1, 2, 5, 10, 30][Number(e.key) - 1]);
});

/** The breath the monitor draws: how this lung empties (the ventilator's curves read the same), and which breath the chest on screen is taking.
 *  Fast-forwarded, the breaths of 30:2 go by too quickly to be drawn, so the trace keeps a pace of its own. */
const breathOf = (p) => ({ ...breathShape(p), ...(scene.bag?.cpr && sim.speed > 1 ? null : scene.breathNow) });
let last = performance.now(), uiAcc = 0, alarmCheck = 0, insetAcc = 0;
function loop(now) {
  const ms = now - last, dt = Math.min(0.25, ms / 1000); last = now;
  if (!noGl && !document.hidden) scene.r.pace(ms, now);
  if (fpsBox && ++fpsN && now - fpsT > 500) { fpsBox.textContent = `${Math.round(fpsN * 1000 / (now - fpsT))} fps · q${scene.r?.tier} · ${scene.r?.w}×${scene.r?.h}`; fpsN = 0; fpsT = now; }
  const live = sim.patient;
  insetAcc += dt; if (insetAcc > 0.2) { insetAcc = 0; ui.updateInsets?.(); }
  try {
    if (ui.menuOpen) {                                          // case menu: slowly orbit the patient being built
      if (sim.previewPatient) { monitor.update(dt, sim.previewPatient, ecg12(sim.previewPatient), breathOf(sim.previewPatient)); scene.draw(dt, sim.previewPatient); }
    } else if (live) {
      const p = live;
      sim.frame(dt);
      monitor.update(dt, p, ecg12(p), breathOf(p));             // the monitor draws what the 12-lead sheet reads and the breath the chest takes: one description, two drawings
      scene.draw(dt, p);
      ui.updatePins();
      uiAcc += dt; if (uiAcc > 0.1) { uiAcc = 0; ui.refresh(); }
      // the monitor says out loud whatever it is alarming about, not only an arrest: a desaturation, a pressure that has gone, a circuit that came apart
      alarmCheck += dt; if (alarmCheck > 0.5) { alarmCheck = 0; const al = alarmState(p); if (al.priority && sim.speed > 0) sound.alarm(now / 1000, al.priority); }
    }
  } catch (err) { console.error(err); sim.setSpeed(0); ui.toast(String(err && err.message || err), true); }
  requestAnimationFrame(loop);
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** A case saved in this tab before a reload: resume it (rebuilt by replay, same server session) or start over. */
async function resumeOffer() {
  const c = sim.savedCase(); if (!c) return;
  const sc = c.scenarioId ? ui.scenarios.find(s => s.id === c.scenarioId) : null;
  const ans = await askResume(sc ? ui.caseTextOf(sc).title : t('free_play'), mmss(c.t));
  if (ans === 'new') { sim.forgetSaved(); return; }
  if (ans !== 'resume' || sim.patient) return;                  // Escape: decide later (the case stays saved); a case started meanwhile wins
  try { sim.restore(c); } catch (e) { console.warn('resume failed:', e && e.message); sim.forgetSaved(); ui.toast(t('rs_failed'), true); return; }
  ui._mode = c.meta?.mode ?? undefined; ui.liveTone = c.meta?.tone ?? ui.liveTone; ui.teamMode = !!c.meta?.team;   // team mode is part of the case, not of the tab
  scene.setPatient(sim.session.spec, ui.liveTone); scene.setCamera('default');
  ui.onSessionStart(true); sim.setSpeed(0); scene.loadHands();                     // paused: the learner finds their bearings first
  ui.toast(t('rs_done', { at: mmss(c.t) }));
  glCanvas.focus();
}

(async function boot() {
  await sim.probeServer();
  await ui.init();
  if (noGl) ui.dom.noGl.hidden = false;
  ui.queuePreview(true);                                        // first screen: case menu over a live 3D preview of the default patient
  resumeOffer();
  requestAnimationFrame(loop);
})();
