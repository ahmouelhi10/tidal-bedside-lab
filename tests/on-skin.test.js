// What is stuck on the patient (src/web/gl/on-skin.js): on the skin of every body, the right size, in the right place, and moving with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bay } from './helpers/bay.js';
import { PAD, ELECTRODE_R, LEAD_COLORS, SkinMap, patch, skinHit, padMesh, electrodeMesh, clipMesh } from '../src/web/gl/on-skin.js';
import { PAD_TURN } from '../src/web/gestures.js';
import { mk } from './helpers/bots.js';

const BODIES = { 'an average man': {}, 'a very small woman': { sex: 'F', heightCm: 145, weightKg: 38 }, 'a woman of 62 kg': { sex: 'F', heightCm: 165, weightKg: 62 }, 'a very tall man': { heightCm: 205, weightKg: 100 }, 'an obese man': { heightCm: 172, weightKg: 150 }, 'an old thin man': { age: 88, heightCm: 170, weightKg: 50 } };
const bays = Object.fromEntries(Object.entries(BODIES).map(([k, s]) => [k, bay(s)]));
const at = (A, i, n = 3) => Array.from(A.subarray(i * n, i * n + n)), sub = (a, b) => a.map((v, i) => v - b[i]), dist = (a, b) => Math.hypot(...sub(a, b)), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
/** heights of a mesh's points above the skin under them, in millimetres */
function heights(kit, m) {
  const u = kit.unit, N = m.pos.length / 3, c = [0, 1, 2].map(k => { let s = 0; for (let i = 0; i < N; i++) s += m.pos[i * 3 + k]; return s / N; }), P = patch(kit.body, c, 0.35 * u), out = [];
  for (let i = 0; i < N; i++) { const p = at(m.pos, i), n = at(m.skin, i), h = skinHit(P, p.map((v, k) => v + n[k] * 0.03 * u), n.map(v => -v)); if (h) out.push(dot(sub(p, h.p), n) / u * 1000); }
  return out.sort((a, b) => a - b);
}

test('the pads lie on the skin of every body: neither in it nor off it, and not stretched', () => {
  const flat = padMesh();
  for (const [who, { scene }] of Object.entries(bays)) {
    const kit = scene.kit, m = kit.pads(), h = heights(kit, m), q = (k) => h[Math.floor(k * (h.length - 1))]; assert.ok(h.length > m.pos.length / 3 * 0.9);
    assert.ok(q(0.01) > -0.6 && q(0.99) < 9, `${who}: ${q(0.01).toFixed(1)} to ${q(0.99).toFixed(1)} mm above the skin`);
    const n = flat.pos.length / 3, r = [];                                       // the foam's own grid, 7 mm a cell: how much longer than it was cut
    for (let pad = 0; pad < 2; pad++) for (let t = 0; t < 18 * 14 * 6; t += 3) { const [a, b] = [flat.idx[t], flat.idx[t + 1]]; r.push(dist(at(m.pos, pad * n + a), at(m.pos, pad * n + b)) / kit.unit / dist(at(flat.pos, a), at(flat.pos, b))); }
    r.sort((x, y) => x - y); assert.ok(r[Math.floor(r.length * 0.99)] < 1.3 && r.at(-1) < 1.6 && r[0] > 0.8, `${who}: cells ${r[0].toFixed(2)} to ${r.at(-1).toFixed(2)} times their size`);
  }
});

test('electrodes: IEC colours on the right side, clear of the pads and of the sheet, on the skin', () => {
  assert.ok(LEAD_COLORS.RA[0] > 0.8 && LEAD_COLORS.RA[1] < 0.2 && LEAD_COLORS.LA[0] > 0.8 && LEAD_COLORS.LA[1] > 0.7 && LEAD_COLORS.LL[1] > 0.5 && LEAD_COLORS.LL[0] < 0.3, 'red right arm, yellow left arm, green left leg');
  for (const [who, { scene }] of Object.entries(bays)) {
    const kit = scene.kit, S = kit.leadSites(), u = kit.unit, ls = kit.ls;
    assert.ok(S.RA.p[2] < -0.08 && S.LA.p[2] > 0.08 && S.LL.p[2] > 0, `${who}: the patient's right is -z`); assert.ok(S.RA.p[0] > ls.R_mcl2[0] - 0.02 && S.LL.p[0] < ls.sternum[0], `${who}: two at the shoulders, one low on the chest`);
    for (const [k, s] of Object.entries(S)) { assert.ok(kit.padGap(s.p[0], s.p[2]) > (ELECTRODE_R + 0.002) * u, `${who}: ${k} beside the pads, not under them`); assert.ok(s.p[0] - ELECTRODE_R * u > kit.sheetTop, `${who}: ${k} above the sheet`); assert.ok(s.n[1] > 0.25, `${who}: ${k} on the front`); }
    const h = heights(kit, kit.leads()); assert.ok(h[Math.floor(h.length * 0.01)] > -1.2, `${who}: a lead ${h[0].toFixed(1)} mm into the skin`);
  }
});

test('the left pad lies lengthways along the body, off the breast, and the hand lays both the way they stay', () => {
  for (const [who, { scene }] of Object.entries(bays)) for (const [k, i] of [['padRight', 0], ['padLeft', 1]]) {
    const f = scene.kit.padFrame(k), ex = [f.n[1] * 0 - f.n[2] * 0, -f.n[2], f.n[1]], l = Math.hypot(...ex) || 1, e = ex.map(v => v / l), ez = [e[1] * f.n[2] - e[2] * f.n[1], e[2] * f.n[0] - e[0] * f.n[2], e[0] * f.n[1] - e[1] * f.n[0]];
    const wire = e.map((v, j) => v * Math.cos(PAD_TURN[i]) + ez[j] * Math.sin(PAD_TURN[i]));   // Scene._instrument: the wire leaves along +x of the instrument's frame
    assert.ok(dot(wire, f.t) < -0.93, `${who}: ${k}: the wire leaves on the same side in the hand and on the chest (${dot(wire, f.t).toFixed(2)})`);
    assert.ok(k === 'padLeft' ? Math.abs(f.t[0]) > 0.9 : Math.abs(f.t[0]) < 0.4, `${who}: ${k}`);
  }
});

test('the cuff goes round the arm above the elbow, the clip on a fingertip, and both follow the arm', () => {
  for (const [who, { scene }] of Object.entries(bays)) {
    const kit = scene.kit, F = kit.F, u = kit.unit, S = F.arm.slice(0, 3), D = F.armD.slice(0, 3), c = kit.cuff(), clip = kit.clip(); let lo = 9, hi = -9, wide = 0;
    for (let i = 0; i < c.pos.length / 3; i++) { const d = sub(at(c.pos, i), S), s = dot(d, D); lo = Math.min(lo, s / u); hi = Math.max(hi, s / u); wide = Math.max(wide, Math.hypot(...d.map((v, k) => v - D[k] * s)) / u); assert.deepEqual(at(c.jw, i), [1, 0, 0]); }
    assert.ok(lo > 0.05 && hi < F.arm[3] / u + 0.02 && hi - lo > 0.11 && hi - lo < 0.16, `${who}: from ${(lo * 100).toFixed(0)} to ${(hi * 100).toFixed(0)} cm below the shoulder, the elbow at ${(F.arm[3] / u * 100).toFixed(0)}`);
    assert.ok(wide > 0.03 && wide < 0.16, `${who}: ${(wide * 100).toFixed(1)} cm from the middle of the arm`); assert.ok(c.port.every(Number.isFinite));
    const m = kit.body; let tip = Infinity; for (let v = 0; v < m.region.length; v++) if (m.region[v] === 5 && m.pos[v * 3 + 2] > 0) tip = Math.min(tip, m.pos[v * 3]);
    let end = Infinity, base = -Infinity; for (let i = 0; i < clip.pos.length; i += 3) { end = Math.min(end, clip.pos[i]); base = Math.max(base, clip.pos[i]); } assert.ok(tip > end && tip < end + 0.03 * u && base > tip + 0.02 * u, `${who}: the fingertip is inside the clip`);
  }
  assert.ok(clipMesh().pos.length / 3 < 1200 && electrodeMesh([1, 0, 0]).pos.length / 3 < 400, 'light enough for a phone');
});

test('the cuff sits on the arm of the heaviest patients too, 2 to 3 cm above the elbow: even edges, nothing caught in the armpit', () => {
  for (const [sex, weightKg, heightCm] of [['F', 120, 160], ['F', 127, 140], ['F', 150, 160], ['F', 250, 197], ['M', 166, 160], ['M', 250, 210]]) {
    const kit = bay({ sex, weightKg, heightCm }).scene.kit, F = kit.F, u = kit.unit, S = F.arm.slice(0, 3), D = F.armD.slice(0, 3), c = kit.cuff(), who = `${sex} ${heightCm} cm ${weightKg} kg`, rings = new Map(); let hi = -9;
    for (let i = 0; i < c.pos.length / 3; i++) { const d = sub(at(c.pos, i), S), s = dot(d, D); hi = Math.max(hi, s / u); }
    const gap = F.arm[3] / u - hi; assert.ok(gap > 0.015 && gap < 0.035, `${who}: its lower edge is ${(gap * 100).toFixed(1)} cm above the elbow`);
    for (let t = 0; t < c.idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = c.idx[t + e], b = c.idx[t + (e + 1) % 3], k = Math.min(a, b); if (!rings.has(k)) rings.set(k, 0); rings.set(k, Math.max(rings.get(k), dist(at(c.pos, a), at(c.pos, b)) / u)); }
    const long = Math.max(...rings.values()); assert.ok(long < 0.045, `${who}: one of its cells is ${(long * 100).toFixed(1)} cm long`);   // 1 to 2 cm as made
  }
});

test('the shoulder is the shoulder at every weight: the arm of a heavy patient does not turn about the elbow', () => {
  let ref = null;
  for (const weightKg of [55, 78, 100, 120, 150, 180]) {
    const s = bay({ heightCm: 175, weightKg }).scene, k = s.body.b.scale, F = s.body.bFrame, x = F.arm[0] * k, R = s.body.b.meshes.body; ref ??= x;
    assert.ok(Math.abs(x - ref) < 0.03, `${weightKg} kg: the pivot is ${((x - ref) * 100).toFixed(1)} cm away from where it is at 55 kg`);
    assert.ok(F.arm[3] * k > 0.24 && F.arm[3] * k < 0.34, `${weightKg} kg: upper arm ${(F.arm[3] * k * 100).toFixed(0)} cm`); assert.ok(R.region.length > 0);
  }
});

test('it breathes with the chest: the skin and what is stuck on it carry the same weights', () => {
  const { scene } = bays['an average man'], kit = scene.kit, m = kit.pads(); let worst = 0;
  const P = patch(kit.body, kit.ls.padRight, 0.2 * kit.unit); for (let i = 0; i < 300; i += 7) { const n = at(m.skin, i), h = skinHit(P, at(m.pos, i).map((v, k) => v + n[k] * 0.03), n.map(v => -v)); if (h) worst = Math.max(worst, Math.abs(h.w[0] - m.w[i * 2])); }
  assert.ok(worst < 0.08, `breathing weight off by ${worst.toFixed(3)}`);
  const map = new SkinMap(kit.body), s = map.under(kit.ls.sternum[0], kit.ls.sternum[2]); assert.ok(Math.abs(s.p[1] - kit.ls.sternum[1]) < 0.01 && s.w[1] > 0.8, 'the sternum is what is compressed'); assert.equal(map.under(5, 5), null, 'nothing beside the body');
});

test('in the bay: everything attached is drawn once, and freed with the patient', () => {
  const B = bay({}), p = mk(); p.dispatch({ type: 'monitor.attach', items: { ecgLeads: true, spo2Probe: true, nibp: true } }); p.dispatch({ type: 'defib.pads', on: true }); p.dispatch({ type: 'iv.access' }); p.run(12);
  for (let i = 0; i < 90; i++) B.frame(p, 0.1); const list = B.frame(p), S = B.scene.body.stuck;
  assert.deepEqual(Object.keys(S).sort(), ['clip', 'cuff', 'film_iv', 'leads', 'padCables', 'pads'], Object.keys(S).join()); for (const [k, g] of Object.entries(S)) { assert.equal(list.filter(d => d.g === g).length, 1, k); assert.ok(g.stuck, `${k} moves along the skin's normal`); }
  const old = Object.values(S); B.scene.setPatient({ sex: 'F', age: 30, heightCm: 165, weightKg: 60 }); assert.ok(old.every(g => g.vao === null), 'nothing of the last patient stays on the graphics card'); assert.equal(B.scene.body.stuck, undefined);
});

test('the hairline fades: the fringe is solid exactly where the hair that hides the scalp stops, and gone where the hair ends', () => {
  const src = readFileSync(new URL('../src/web/gl/renderer.js', import.meta.url), 'utf8'), out = /o = vec4\(col, ([^;]+)\);/.exec(src)[1], cut = /if \(tx\.a < uAlphaCut\) discard;/; assert.match(src, cut);
  const seen = new Function('texA', 'uAlphaCut', 'uAlpha', 'min', `return texA < uAlphaCut ? 0 : ${out.replace(/(\d)\.0/g, '$1')};`), alpha = (a, d) => seen(a, d.o.alphaCut, 1, Math.min);   // the shader's own two lines
  for (const sex of ['F', 'M']) {
    const d = bay({ sex }).frame(mk({ sex })), hair = d.filter(q => /^hair/.test(q.mesh)); assert.equal(hair.length, 2, 'drawn twice');
    const [solid, fringe] = hair; assert.ok(solid.o.alphaCut > 0 && solid.o.depthWrite !== false, 'first the solid hair, which hides what is behind it'); assert.ok(fringe.o.alphaCut < 0 && fringe.o.depthWrite === false, 'then what that left out');
    const edge = solid.o.alphaCut; assert.equal(alpha(edge, solid), 1); assert.equal(alpha(edge - 0.001, solid), 0, 'on its own this is a sawtooth');
    assert.ok(alpha(edge - 0.001, fringe) > 0.99, 'no step where one stops and the other takes over'); assert.ok(alpha(0.02, fringe) < 0.05, 'nothing left at the tip'); for (let a = 0; a < 0.99; a += 0.01) assert.ok(alpha(a + 0.01, fringe) >= alpha(a, fringe));
    for (const k of ['eyebrows', 'eyelashes']) { const q = d.find(x => x.mesh.startsWith(k)); assert.ok(Math.abs(alpha(0.4, q) - 0.4) < 1e-9, `${k} keep the fine hairs as painted`); }
  }
});

test('a tube in the front of the neck goes through the cut and stands up from the windpipe, whatever way the skin faces there', () => {
  for (const [who, { scene, frame }] of Object.entries({ ...bays, 'the woman of the failed airway case': bay({ sex: 'F', age: 56, heightCm: 165, weightKg: 98 }) })) {
    const p = mk({}); p.neck.fona = { kind: 'tube', t: 0 }; frame(p);
    const h = frame(p).find(d => d.o.hose?.r === 0.0052)?.o.hose, site = scene.siteFrame('neck').p; assert.ok(h, `${who}: no tube drawn`);
    const on = (t) => [0, 1, 2].map(k => (1 - t) ** 2 * h.a[k] + 2 * (1 - t) * t * h.b[k] + t * t * h.c[k]), near = Math.min(...Array.from({ length: 101 }, (_, i) => dist(on(i / 100), site)));
    const out = sub(h.c, site), lean = Math.atan2(-out[0], out[1]) * 180 / Math.PI;
    assert.ok(near < 0.002, `${who}: the tube passes ${(near * 1000).toFixed(0)} mm beside the cut`);
    assert.ok(Math.abs(lean) <= 25, `${who}: the outer end leans ${lean.toFixed(0)} degrees toward the feet`);
    assert.ok(h.a[1] < site[1] - 0.03 && h.a[0] < site[0] - 0.01, `${who}: inside, the tube does not run down the windpipe`);
  }
});
