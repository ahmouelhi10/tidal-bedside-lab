// Fixes for client audit run 5 (23 December 2026): statements swallowed by a comment on the same line, the keyboard
// shortcuts taking Ctrl+C and Space from dialogs, state left behind by one case in the next, and windows rebuilt
// without their renderer. Most are guards on the source: the behaviour itself needs a browser (npm run smoke).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
const JS = () => [...walk('src'), ...walk('scripts'), ...walk('tests')];

/** The text of every line comment in a file, skipping strings, template literals, regular expressions and block comments. */
function lineComments(src) {
  const out = [];
  let i = 0, prev = '';
  const before = () => prev;
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); out.push(src.slice(i + 2, e < 0 ? src.length : e)); i = e < 0 ? src.length : e; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; continue; }
    if (c === '"' || c === "'" || c === '`') {                      // a string: skip to its end, escapes included
      i++; while (i < src.length && src[i] !== c) i += src[i] === '\\' ? 2 : 1;
      i++; prev = 'x'; continue;
    }
    if (c === '/' && /[(,=:[!&|?{};+\n]/.test(before() || '\n')) {  // a regular expression, not a division
      i++; let cls = false;
      while (i < src.length && (cls || src[i] !== '/')) { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; i++; }
      i++; prev = 'x'; continue;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return out;
}

test('no comment has swallowed the statement that followed it on the same line', () => {
  // twice over: `// ... (REF design) opioidMax = Math.max(...)` in drugs.js and the troponin button in ui.js, both of
  // which stopped running without a syntax error. A comment tail that compiles as a statement is the signature.
  const bad = [];
  for (const f of JS()) {
    const src = read(f);
    src.split('\n').forEach((line, n) => {
      for (const c of lineComments(line)) {
        const txt = c.trim();
        if (!/[;,]$/.test(txt) || txt.length < 12) continue;                    // prose almost never ends in ; or ,
        if (!/[\w\]).]\s*(=[^=]|\()/.test(txt)) continue;                       // it has to assign or call something
        try { new Function(txt.replace(/,$/, ';')); } catch { continue; }       // and to be a statement a browser would run
        bad.push(`${f}:${n + 1}: ${txt.slice(0, 90)}`);
      }
    });
  }
  assert.deepEqual(bad, []);
});

test('the keyboard shortcuts leave Ctrl/Cmd, dialogs, the case menu and focused controls alone', () => {
  const src = read('src/web/main.js'), key = src.slice(src.indexOf("window.addEventListener('keydown'"));
  assert.match(key, /e\.ctrlKey \|\| e\.metaKey \|\| e\.altKey/, 'Ctrl+C must stay copy, not a chest compression');
  assert.match(key, /BUTTON\|SUMMARY/, 'Space on the settings button opens the settings, it does not pause the case');
  assert.match(key, /ui\.menuOpen \|\| document\.querySelector\('\.modal'\)/, 'a dialog or the case menu owns the keyboard');
  assert.ok(key.indexOf("e.key === 'Escape'") < key.indexOf("e.key === 'c'"), 'Escape is handled before the plain keys, which the dialog test skips');
  assert.match(key, /if \(typing\) \{ e\.target\.blur\(\); return; \}/, 'Escape in a text field must not throw away the debrief being written');
});

test('the echo window lets the dialogs on top of it have Enter and Escape', () => {
  const src = read('src/web/echo.js'), k = src.slice(src.indexOf('this._key = (e) =>'), src.indexOf("window.addEventListener('keydown', this._key, true)"));
  assert.match(k, /document\.querySelector\('\.modal'\)/);
  assert.match(k, /e\.key === 'Enter' && e\.target\.closest\?\.\('button'\)/);
});

test('a 12-lead is the same action wherever it is asked for (scored as an order, and the tracing shows)', () => {
  const src = read('src/web/ui.js');
  assert.match(src, /orderEcg12\(\) \{ const r = this\.act\(\{ type: 'order', what: 'ecg12' \}.*showEcg12\(this\)/);
  assert.equal((src.match(/u\.orderEcg12\(\)|this\.orderEcg12\(\)/g) || []).length, 2, 'the chest menu and the Orders section both use it');
  assert.ok(!/type: 'exam\.ecg12'/.test(src), 'nothing dispatches the display-only event any more');
  assert.match(src, /this\.btn\(t\('od_trop'\)/, 'the troponin button exists');
});

test('the CPR section shows the surface and the defibrillator mode that are set, not the defaults', () => {
  const circ = read('src/web/ui.js').match(/panelCirc\(P\) \{[\s\S]*?\n  \}/)[0];
  assert.match(circ, /value: 'soft'.*selected: pc\?\.cpr\?\.surface === 'soft'/);
  assert.match(circ, /value: 'sync'.*selected: pc\?\.defib\?\.mode === 'sync'/);
});

test('a window that rebuilds its canvas drops the renderer that drew on the old one', () => {
  const stop = read('src/web/bronchoscope.js').match(/\n  stop\(\) \{[\s\S]*?\n  \}/)[0];
  assert.match(stop, /this\.view = null/, 'the second opening would otherwise draw on the detached canvas');
  assert.match(stop, /loseContext/, 'the WebGL context of the closed window is released');
});

test('the stethoscope can be silenced, and its output gain is applied', () => {
  const src = read('src/web/body-sound.js');
  assert.match(src, /out\.gain\.value = 0\.9;/);
  assert.match(src, /stop\(\) \{[\s\S]*this\.out\?\.disconnect\(\)[\s\S]*this\.busyUntil = 0;/);
  assert.match(src, /auscultate\(a\) \{[\s\S]*this\.stop\(\);/, 'a second examination silences the first instead of overlapping it');
});

test('a new case starts clean: no instrument in hand, no old debrief, no warning timer, no stale team cards', () => {
  const src = read('src/web/ui.js'), start = src.match(/onSessionStart\(resumed = false\) \{[\s\S]*?\n  \}/)[0];
  for (const re of [/this\.handsOn\?\.end\(\)/, /this\._cprWarnT = null/, /this\.lastDebrief\?\.remove\(\)/]) assert.match(start, re);
  assert.match(start, /this\._teamId = Math\.max\(0, \.\.\.\(this\.sim\.patient\?\.team\?\.orders \|\| \[\]\)/, 'after a resume the order ids carry on');
  assert.match(src, /document\.querySelectorAll\('\.team-box'\)\.forEach\(b => b\.remove\(\)\)/, 'a language switch leaves no read-back card behind');
  assert.match(read('src/web/handson.js'), /'pointercancel'/, 'a touch the browser takes away puts the instrument back');
});

test('team mode and the teaching overlay belong to the case, not to the tab', () => {
  const src = read('src/web/ui.js'), main = read('src/web/main.js');
  assert.match(src, /setTeam\(on\) \{[\s\S]*this\.sim\.meta = \{ \.\.\.this\.sim\.meta, team: this\.teamMode \}/);
  assert.match(main, /sim\.meta = \{ tone: setup\.tone, mode: ui\._mode \?\? null, team: !!ui\.teamMode \}/);
  assert.match(main, /ui\.teamMode = !!c\.meta\?\.team/, 'a resumed case comes back in the mode it was run in');
  assert.match(src, /startMode\(view\)/, 'the mode a case starts in is set in one place');
});

test('a closed debrief can be opened again with what was typed in it', () => {
  assert.match(read('src/web/ui.js'), /this\.lastDebrief\?\.remove\(\); this\.lastDebrief = ov;/);
  assert.match(read('src/web/main.js'), /if \(sim\.finished\) \{ if \(ui\.lastDebrief\) document\.body\.append\(ui\.lastDebrief\); return; \}/);
});

test('the log sheet and the settings pop-over are never both over the view', () => {
  const src = read('src/web/ui.js');
  assert.match(src, /if \(this\.dom\.opts\) this\.dom\.opts\.open = false;/);
  assert.match(src, /d\.addEventListener\('toggle', \(\) => \{ if \(d\.open\) this\.toggleLog\(false\); \}\);/);
});

test('the patient state the learner picked survives choosing a case and switching section', () => {
  const src = read('src/web/ui.js');
  assert.match(src, /this\.setArousal\(sp\.arousal \?\? this\.inputs\.arousal\.value\)/, 'a case that names no state leaves the choice alone');
  assert.match(src, /this\.inputs\.arousal = \{ value: this\._arousal \|\| 'calm' \}/, 'and it survives the setup panel being rebuilt');
  assert.match(src, /this\._arousal = this\.inputs\.arousal\.value =/, 'setArousal is the one place that remembers it');
  assert.match(src, /arousal: this\.inputs\.arousal\.value/, 'and that is what the case is started with');
});

test('the page loads the phone stylesheet after the main one', () => {
  const html = read('src/web/index.html');
  assert.ok(html.indexOf('/styles.css') < html.indexOf('/phone.css'), 'phone.css overrides styles.css, so it comes second');
  assert.ok(fs.existsSync(path.join(ROOT, 'src/web/phone.css')));
});

// ----------------------------------------------------------------------------- server (audit run 5)
import os from 'node:os';
import { createServer, addressKey, ReplayPool } from '../src/server/server.js';
import { LIVE_LIMITS } from '../src/server/live.js';

const sessionBody = { spec: { age: 50, heightCm: 175, weightKg: 80, sex: 'M' } };
async function withServer(opts, fn) {
  const s = createServer({ port: 0, host: '127.0.0.1', quiet: true, dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-a5-')), ...opts });
  const base = `http://127.0.0.1:${(await s.listen()).port}`;
  try { return await fn(base, s); } finally { await s.close(); }
}

test('a zone id in X-Forwarded-For cannot stop the server (it ended the process before)', () => {
  // net.isIP accepts "::1%a:b:c:d:e:f:a:b:c": the key then asked for an array of negative length, outside any try
  for (const a of ['::1%a:b:c:d:e:f:a:b:c', 'fe80::1%eth0', '2001:db8::1', '::ffff:192.0.2.9', 'not-an-ip']) assert.equal(typeof addressKey(a), 'string');
  assert.equal(addressKey('fe80::1%eth0'), addressKey('fe80::1'), 'the zone is not part of the address');
  assert.equal(addressKey('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2::/64');
});

test('the server answers that header and keeps serving', async () => {
  await withServer({ trustProxy: true }, async (base) => {
    const bad = await fetch(base + '/api/health', { headers: { 'x-forwarded-for': '::1%a:b:c:d:e:f:a:b:c, 203.0.113.9' } });
    assert.ok(bad.status < 500, `health answered ${bad.status}`);
    assert.equal((await fetch(base + '/api/health')).status, 200, 'the next request is still served');
  });
});

test('a redeploy does not make a phone download the 3D models again: the ETag follows the content, not the date', async () => {
  const web = fs.mkdtempSync(path.join(os.tmpdir(), 'tbl-a5w-'));
  fs.writeFileSync(path.join(web, 'index.html'), '<!doctype html><title>t</title>');
  const big = Buffer.alloc(4096, 7); fs.writeFileSync(path.join(web, 'patient.glb'), big);
  await withServer({ webDir: web }, async (base) => {
    const r1 = await fetch(base + '/patient.glb');
    const tag = r1.headers.get('etag');
    assert.equal(r1.status, 200); assert.ok(tag);
    const future = new Date(Date.now() + 60_000);
    fs.utimesSync(path.join(web, 'patient.glb'), future, future);                 // a new checkout: same bytes, new date
    assert.equal((await fetch(base + '/patient.glb', { headers: { 'if-none-match': tag } })).status, 304);
    assert.equal((await fetch(base + '/patient.glb', { headers: { 'if-none-match': `W/${tag}` } })).status, 304, 'a proxy may weaken the tag');
    assert.equal((await fetch(base + '/patient.glb', { headers: { 'if-none-match': `"other", ${tag}` } })).status, 304, 'the header may be a list');
    fs.writeFileSync(path.join(web, 'patient.glb'), Buffer.alloc(4096, 8));       // the file really changes (and so does its date)
    assert.equal((await fetch(base + '/patient.glb', { headers: { 'if-none-match': tag } })).status, 200, 'changed content is sent, never a stale 304');
    assert.notEqual((await fetch(base + '/patient.glb')).headers.get('etag'), tag);
  });
  fs.rmSync(web, { recursive: true, force: true });
});

test('a replay worker that cannot be created fails its own job only', async () => {
  let n = 0;
  const pool = new ReplayPool({ concurrency: 1, maxQueue: 10, timeoutMs: 1000, spawn: () => { if (++n === 1) throw new Error('no threads'); return { once: (ev, fn) => { if (ev === 'message') setTimeout(() => fn({ ok: true, n }), 5); }, terminate: () => Promise.resolve() }; } });
  await assert.rejects(pool.run({}, 'ip'), (e) => e.status === 503);
  assert.equal((await pool.run({}, 'ip')).ok, true, 'the slot was not lost: the next case is replayed');
});

test('a class whose old cases are still open can still open a live one', async () => {
  await withServer({}, async (base) => {
    const open = async () => {
      const id = (await fetch(base + '/api/sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sessionBody) }).then(r => r.json())).id;
      return [id, await fetch(base + `/api/live/${id}/open`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })];
    };
    const codes = [];
    for (let i = 0; i < LIVE_LIMITS.maxChannelsPerAddress; i++) { const [, r] = await open(); codes.push((await r.json()).code); }
    const [, last] = await open();
    assert.equal(last.status, 200, 'the oldest case nobody is connected to makes room');
    assert.equal((await fetch(base + `/api/live/join/${codes[0]}`)).status, 404, 'and that one is the oldest, now closed');
  });
});

test('closing the server lets a request being answered finish, instead of cutting the learner off', async () => {
  // a deploy or a restart used to close every socket at once, so a submit being replayed never got its answer
  let sendRest;                                                        // the end of the body leaves only once the server holds the request, however slow the machine is
  const body = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"spec":{"age":50,')); sendRest = () => { c.enqueue(new TextEncoder().encode('"heightCm":175,"weightKg":80,"sex":"M"}}')); c.close(); }; } });
  await withServer({}, async (base, s) => {
    const req = fetch(base + '/api/sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body, duplex: 'half' });
    for (let i = 0; i < 400 && s.openRequests() < 1; i++) await new Promise(r => setTimeout(r, 25));
    assert.ok(s.openRequests() >= 1, 'the request is being answered');
    setTimeout(sendRest, 400);
    const t0 = Date.now(); await s.close(10_000); const took = Date.now() - t0;
    const res = await req;
    assert.equal(res.status, 201, 'the learner got their answer');
    assert.ok((await res.json()).id, 'and a usable session');
    assert.ok(took >= 250 && took < 9000, `close waited for it and then stopped (${took} ms)`);
  });
});

test('the drain does not wait for ever: the sockets are cut once the time is up', async () => {
  const stuck = () => new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"spec":{"age":50,')); } });   // a body that never ends
  await withServer({}, async (base, s) => {
    const req = fetch(base + '/api/sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: stuck(), duplex: 'half' }).then(() => 'answered', () => 'cut');
    await new Promise(r => setTimeout(r, 120));
    const t0 = Date.now(); await s.close(400); const took = Date.now() - t0;
    assert.equal(await req, 'cut');
    assert.ok(took < 4000, `close returned (${took} ms)`);
  });
});

// ----------------------------------------------------------------------------- engine (audit run 5)
import { replay } from '../src/engine/patient.js';
import { SCENARIOS, scoreSession } from '../src/engine/scenarios.js';
import { mk, scen, runScript } from './helpers/bots.js';

test('events that only the score reads cannot be slipped into a submitted log: the hash covers them', () => {
  // an order, a note, a laboratory sample, an echo view or a shock changes no vital sign, so the verification hash
  // used to stay the same while the score rose by tens of points
  const base = () => { const p = scen('stemi_vf', 3); runScript(p, [[10, { type: 'monitor.attach', items: { ecgLeads: true } }], [20, { type: 'iv.access' }]], 120); return p; };
  const honest = base(), log = honest.log.map(e => ({ ...e }));
  const cheated = [...log, { t: 60, type: 'order', what: 'ecg12' }, { t: 61, type: 'order', what: 'aspirin', mg: 300 }, { t: 62, type: 'order', what: 'cath_lab' },
    { t: 63, type: 'note', text: 'guide defib: clear' }, { t: 64, type: 'lab.order', kind: 'abg' }];
  const r1 = replay({ spec: honest.spec, seed: 3, scenario: 'stemi_vf', log, until: honest.t }, SCENARIOS);
  const r2 = replay({ spec: honest.spec, seed: 3, scenario: 'stemi_vf', log: cheated, until: honest.t }, SCENARIOS);
  assert.equal(r1.stateHash(), honest.stateHash(), 'the honest log still replays to the same hash');
  assert.notEqual(r2.stateHash(), honest.stateHash(), 'the added events change the hash, so the server sees them');
  assert.ok(scoreSession(r2, SCENARIOS.stemi_vf).pct > scoreSession(r1, SCENARIOS.stemi_vf).pct, 'they were worth points: that is why the hash must cover them');
  assert.equal(r1.physHash(), r2.physHash(), 'and none of them touched the physiology');
});

test('treating a reversible cause is what helps: declaring one is not treating it', () => {
  const p = mk({ causes: ['coronary_thrombosis'] });
  assert.equal(p.arrest.causes.coronary_thrombosis, true, 'present and untreated');
  p.dispatch({ type: 'procedure.pci' });
  assert.equal(p.arrest.causes.coronary_thrombosis, false, 'treated');
  // the spontaneous-ROSC hazard reads the treated causes, not the declared ones (cpr.js)
  assert.match(fs.readFileSync(path.join(ROOT, 'src/engine/cpr.js'), 'utf8'), /causeTreated = Object\.values\(this\.causes\)\.some\(v => v === false\)/);
});

test('taking a blood pressure does not change how the arrest goes', () => {
  for (const seed of [1, 5, 7, 11]) {
    const a = scen('witnessed_vf', seed), b = scen('witnessed_vf', seed);
    for (const p of [a, b]) runScript(p, [[10, { type: 'defib.pads' }], [20, { type: 'cpr.start', mode: 'auto', opts: { rate: 110, depth: 5.5 } }], [40, { type: 'defib.charge' }], [45, { type: 'defib.shock' }]], 60);
    for (let k = 0; k < 6; k++) { b.dispatch({ type: 'nibp.cycle' }); b.tick(100); a.tick(100); }
    a.run(120); b.run(120);
    assert.equal(a.physHash(), b.physHash(), `seed ${seed}: measuring changed the patient`);
  }
});

test('a drug the engine cannot infuse is refused, and a log holding one still replays', () => {
  const p = mk();
  p.dispatch({ type: 'iv.access' });
  assert.equal(p.dispatch({ type: 'drug.infusion', drug: 'sugammadex', rate: 1 }).ok, false, 'a reversal agent has no infusion model');
  assert.equal(p.dispatch({ type: 'drug.infusion', drug: 'insulin', rate: 0.1 }).ok, true, 'insulin runs from its own pump');
  const log = [{ t: 1, type: 'iv.access' }, { t: 2, type: 'drug.infusion', drug: 'sugammadex', rate: 1 }];
  const r = replay({ spec: p.spec, seed: 1, scenario: null, log, until: 5 }, SCENARIOS);   // threw before, and the submit answered 500
  assert.ok(r.t >= 5);
});

test('an hour of asystole leaves one futility marker, not twenty thousand', () => {
  const p = mk();
  p.dispatch({ type: 'instructor.inject', what: 'asystole' });
  p.run(3600);
  const f = p.arrest.events.filter(e => e.type === 'termination_futility');
  assert.equal(f.length, 1, `${f.length} markers`);
  assert.ok(p.arrest.events.length < 50, `${p.arrest.events.length} arrest events in all`);
});

test('a patient who bled to death does not score as well perfused', () => {
  const p = scen('hemorrhage', 42);
  p.dispatch({ type: 'instructor.inject', what: 'bleed', mlPerMin: 1000 });
  p.run(600);
  p.dispatch({ type: 'instructor.inject', what: 'pea' });                        // he bleeds out and arrests
  p.run(300);
  assert.equal(p.arrest.arrested, true);
  const item = scoreSession(p, SCENARIOS.hemorrhage).items.find(i => i.id === 'resus_target');
  assert.ok(item.points / item.weight < 0.25, `${item.points}/${item.weight} for "perfusion restored" in cardiac arrest (${item.detail})`);
});

test('the settings box shows the state that is really set, after a language switch too', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'src/web/ui.js'), 'utf8');
  const line = ui.split('\n').find(l => l.includes("id: 'chkSound'"));
  assert.ok(/checked: !!this\.sound\?\.on/.test(line), 'the sound box is built unchecked, so a language switch would say sound is off while it plays');
  for (const id of ['chkHints', 'chkTeam', 'chkTeach']) {
    const l = ui.split('\n').find(x => x.includes(`id: '${id}'`));
    assert.ok(/checked:/.test(l), `${id} is built without its state`);
  }
});

test('the trend graph is not drawn while it is hidden, and the monitor glow is off on a touch screen', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'src/web/ui.js'), 'utf8');
  assert.match(ui, /drawTrend\(\) \{\s*\n\s*const c = this\.dom\.trend; if \(!c \|\| !c\.clientWidth\) return;/, 'a hidden trend canvas was still repainted every frame');
  const mon = fs.readFileSync(path.join(ROOT, 'src/web/monitor.js'), 'utf8');
  assert.match(mon, /this\.glow = !\(typeof matchMedia === 'function' && matchMedia\('\(pointer: coarse\)'\)\.matches\)/);
  assert.match(mon, /glow: rows\[i\]\.on && this\.glow \? /);                       // what is really drawn is tested in tests/monitor.test.js
});
