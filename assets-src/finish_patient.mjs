// Last step of the patient build, after build_patient.py (Node, no packages, a few seconds):
//
//   node assets-src/finish_patient.mjs [in.glb in.json]      rewrites src/web/assets/patient.glb and patient.json
//
// The two weight shapes (`heavy`, `female_heavy`) are MakeHuman's heaviest bodies pushed further along the same line until
// they reach BMI 50 (morphScale: x1.48 for men, x1.80 for women). Small dents in the heaviest body become folds of skin that
// way: from about 85 kg a woman's chest was crumpled. This step
//   1. smooths how far each point of the skin moves (not the skin itself: every detail of the lean body stays), over a few
//      centimetres, on the trunk and the limbs. The head keeps its own movement, so eyes, brows and hair still fit;
//   2. lets a wide flank push the left arm, which lies along the body, outward;
//   3. scales the movement so that 1 is still BMI 50 for both sexes, and measures the BMI table again;
//   4. drops what the app now works out itself: the body's NORMAL deltas (patient-glb.js computes the normals of the blended
//      body, exact at every weight), the gown and the sheet (drape.js lays both on each patient's own body).
// It refuses to run on a file it has already finished.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGlb, splitGlb } from '../src/web/gl/gltf.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'web', 'assets'), [inGlb = path.join(OUT, 'patient.glb'), inJson = path.join(OUT, 'patient.json')] = process.argv.slice(2);
const SMOOTH = 0.034;         // m: wrinkles shorter than about twice this are taken out of the movement
const ARM_ASIDE = { M: 0.050, F: 0.050 };   // m at BMI 50: how far the elbow of the left arm is pushed outward
const raw = fs.readFileSync(inGlb), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), asset = parseGlb(buf), meta = JSON.parse(fs.readFileSync(inJson, 'utf8'));
if (meta.finished) throw new Error('this patient.glb is already finished: run build_patient.py first, or pass its output');

const body = asset.meshes.patient_body, nV = body.pos.length / 3, T = Object.fromEntries(body.targetNames.map((n, i) => [n, body.targets[i].pos]));
const region = Uint8Array.from({ length: nV }, (_, i) => Math.round(body.color.data[i * body.color.size + 2] * 10));
// the skin as one closed surface: vertices doubled along the texture seams are one node
const seen = new Map(), node = new Int32Array(nV), first = [];
for (let v = 0; v < nV; v++) { const k = [0, 1, 2].map(i => Math.round(body.pos[v * 3 + i] * 1e5)).join(); if (!seen.has(k)) { seen.set(k, first.length); first.push(v); } node[v] = seen.get(k); }
const N = first.length, tri = Uint32Array.from(body.idx, v => node[v]), reg = Uint8Array.from(first, v => region[v]);
const pick = (a) => { const o = new Float64Array(N * 3); for (let n = 0; n < N; n++) for (let i = 0; i < 3; i++) o[n * 3 + i] = a[first[n] * 3 + i]; return o; };
const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
const smooth01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function volume(p) { let s = 0; for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3]; s += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } return s / 6; }
const bmi = (p) => volume(p) * 1000 * meta.bmiCalibration.density_kg_per_L / meta.referenceHeight ** 2;

/** Low-pass filter of a vector field on the surface p: (M + (s^2/2)^2 L M^-1 L) x = M field, by conjugate gradients. mask 0..1: how much a node takes part. */
function lowPass(p, field, s, mask) {
  const m = new Float64Array(N), W = new Map();
  for (let t = 0; t < tri.length; t += 3) {
    const I = [tri[t], tri[t + 1], tri[t + 2]], e = (a, b) => [0, 1, 2].map(i => p[b * 3 + i] - p[a * 3 + i]), u = e(I[0], I[1]), w = e(I[0], I[2]), ar = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2 || 1e-12;
    for (let k = 0; k < 3; k++) { const o = I[k], a = I[(k + 1) % 3], b = I[(k + 2) % 3], x = e(o, a), y = e(o, b), cot = (x[0] * y[0] + x[1] * y[1] + x[2] * y[2]) / (2 * ar), key = a < b ? a * N + b : b * N + a; m[o] += ar / 3; W.set(key, (W.get(key) || 0) + Math.min(5, Math.max(0.05, cot)) / 2); }
  }
  const E = [...W].map(([k, w]) => { const j = k % N, i = (k - j) / N; return [i, j, w * Math.min(mask[i], mask[j]) * s * s / 2]; }).filter(e => e[2] > 0);
  const lap = (x) => { const y = new Float64Array(N); for (const [i, j, w] of E) { const d = w * (x[i] - x[j]); y[i] += d; y[j] -= d; } return y; };
  const mul = (x) => { const y = lap(lap(x).map((v, i) => v / m[i])); for (let i = 0; i < N; i++) y[i] += m[i] * x[i]; return y; };
  const dg = new Float64Array(N); { const d = new Float64Array(N); for (const [i, j, w] of E) { d[i] += w; d[j] += w; } for (let i = 0; i < N; i++) dg[i] = m[i] + d[i] * d[i] / m[i]; for (const [i, j, w] of E) { dg[i] += w * w / m[j]; dg[j] += w * w / m[i]; } }
  const dot = (a, b) => { let r = 0; for (let i = 0; i < N; i++) r += a[i] * b[i]; return r; }, out = new Float64Array(N * 3);
  for (let c = 0; c < 3; c++) {
    const x = Float64Array.from({ length: N }, (_, i) => field[i * 3 + c]), ax = mul(x), r = x.map((v, i) => v * m[i] - ax[i]); let z = r.map((v, i) => v / dg[i]), q = z.slice(), rz = dot(r, z); const stop = rz * 1e-12;
    for (let it = 0; it < 6000 && rz > stop; it++) { const aq = mul(q), al = rz / dot(q, aq); for (let i = 0; i < N; i++) { x[i] += al * q[i]; r[i] -= al * aq[i]; z[i] = r[i] / dg[i]; } const n2 = dot(r, z), be = n2 / rz; rz = n2; for (let i = 0; i < N; i++) q[i] = z[i] + be * q[i]; }
    for (let i = 0; i < N; i++) out[i * 3 + c] = x[i];
  }
  return out;
}

const base = pick(body.pos), female = pick(T.female), S = { M: base, F: add(base, female) }, D = { M: pick(T.heavy), F: add(pick(T.heavy), pick(T.female_heavy)) };
// the head keeps its movement; the filter comes in down the neck, over 8 cm to the collarbones
const mask = Float64Array.from({ length: N }, (_, i) => reg[i] === 1 ? 0 : smooth01(-0.24, -0.32, base[i * 3]));
const SHOULDER = -0.33, ELBOW = -0.62, HAND = -0.95, done = {};                             // x along the left arm (it lies 12 degrees off the body's axis)
for (const s of ['M', 'F']) {
  let d = lowPass(S[s], D[s], SMOOTH, mask);
  const aside = new Float64Array(N * 3);                                                   // the left arm, bowed outward: nothing at the shoulder, most at the elbow, less at the hand
  for (let i = 0; i < N; i++) if (reg[i] === 5 && S[s][i * 3 + 2] > 0) { const x = S[s][i * 3]; aside[i * 3 + 2] = ARM_ASIDE[s] * smooth01(SHOULDER, ELBOW, x) * (1 - 0.75 * smooth01(ELBOW, HAND, x)); }
  d = add(d, lowPass(S[s], aside, 0.03, mask));
  const goal = bmi(add(S[s], D[s])); let lo = 0.8, hi = 1.4;                               // 1 stays the BMI it was
  for (let it = 0; it < 40; it++) { const k = (lo + hi) / 2, q = d.map((v, i) => v * (1 + (k - 1) * mask[(i / 3) | 0])); if (bmi(add(S[s], q)) < goal) lo = k; else hi = k; }
  done[s] = d.map((v, i) => v * (1 + (lo - 1) * mask[(i / 3) | 0]));
  console.log(s, 'BMI at 1:', goal.toFixed(2), '->', bmi(add(S[s], done[s])).toFixed(2), ' scale', lo.toFixed(3));
}
const spread = (x) => { const o = new Float32Array(nV * 3); for (let v = 0; v < nV; v++) for (let i = 0; i < 3; i++) o[v * 3 + i] = x[node[v] * 3 + i]; return o; };
const heavy = spread(done.M), femaleHeavy = spread(add(done.F, done.M, -1));

// the BMI table, measured again on the finished shapes
const old = pick(T.old), femaleOld = pick(T.female_old), corner = { male_25y: base, male_90y: add(base, old), female_25y: S.F, female_90y: add(add(S.F, old), femaleOld) };
for (const [k, p] of Object.entries(corner)) {
  const before = meta.bmiCalibration.table[k].heavy, d = k.startsWith('male') ? D.M : D.F, check = Math.abs(bmi(add(p, d, 0.5)) - before[5]); if (check > 0.05) throw new Error(`${k}: the table of build_patient.py is not reproduced (${check.toFixed(2)} apart)`);
  meta.bmiCalibration.table[k].heavy = meta.bmiCalibration.weights.map(w => +bmi(add(p, k.startsWith('male') ? done.M : done.F, w)).toFixed(2));
}

// write the file again: new deltas, without the parts the app works out itself
const { json, bin } = splitGlb(buf), parts = [];
const kept = json.nodes.filter(n => !['patient_gown', 'patient_sheet'].includes(n.name)), nodeMap = new Map(kept.map((n) => [json.nodes.indexOf(n), kept.indexOf(n)]));
const meshIds = [...new Set(kept.map(n => n.mesh).filter(m => m != null))]; json.meshes = meshIds.map(i => json.meshes[i]); for (const n of kept) { if (n.mesh != null) n.mesh = meshIds.indexOf(n.mesh); if (n.children) n.children = n.children.filter(c => nodeMap.has(c)).map(c => nodeMap.get(c)); }
json.nodes = kept; for (const s of json.scenes) s.nodes = s.nodes.filter(n => nodeMap.has(n)).map(n => nodeMap.get(n));
const bodyPrim = json.meshes[kept.find(n => n.name === 'patient_body').mesh].primitives[0], names = body.targetNames;
bodyPrim.targets.forEach(t => { delete t.NORMAL; });
for (const [name, data] of [['heavy', heavy], ['female_heavy', femaleHeavy]]) {
  const a = json.accessors[bodyPrim.targets[names.indexOf(name)].POSITION], v = json.bufferViews[a.bufferView]; if (a.sparse || a.componentType !== 5126 || v.byteStride) throw new Error('unexpected accessor layout');
  new Float32Array(bin, (v.byteOffset || 0) + (a.byteOffset || 0), data.length).set(data);
  a.min = [0, 1, 2].map(i => data.reduce((m, x, k) => k % 3 === i ? Math.min(m, x) : m, Infinity)); a.max = [0, 1, 2].map(i => data.reduce((m, x, k) => k % 3 === i ? Math.max(m, x) : m, -Infinity));
}
const accs = new Set(); for (const m of json.meshes) for (const p of m.primitives) { Object.values(p.attributes).forEach(a => accs.add(a)); if (p.indices != null) accs.add(p.indices); for (const t of p.targets || []) Object.values(t).forEach(a => accs.add(a)); }
const accList = [...accs].sort((a, b) => a - b), am = new Map(accList.map((a, i) => [a, i])), re = (o) => Object.fromEntries(Object.entries(o).map(([k, a]) => [k, am.get(a)]));
json.accessors = accList.map(a => json.accessors[a]);
for (const m of json.meshes) for (const p of m.primitives) { p.attributes = re(p.attributes); if (p.indices != null) p.indices = am.get(p.indices); if (p.targets) p.targets = p.targets.map(re); }
const matIds = [...new Set(json.meshes.flatMap(m => m.primitives.map(p => p.material)).filter(m => m != null))].sort((a, b) => a - b); json.materials = matIds.map(i => json.materials[i]); for (const m of json.meshes) for (const p of m.primitives) if (p.material != null) p.material = matIds.indexOf(p.material);
const views = new Set(); for (const a of json.accessors) { if (a.bufferView != null) views.add(a.bufferView); if (a.sparse) { views.add(a.sparse.indices.bufferView); views.add(a.sparse.values.bufferView); } } for (const im of json.images || []) views.add(im.bufferView);
const vm = new Map(); let size = 0;
json.bufferViews = [...views].sort((a, b) => a - b).map((o, i) => { const v = json.bufferViews[o]; vm.set(o, i); size = Math.ceil(size / 4) * 4; parts.push([size, new Uint8Array(bin, v.byteOffset || 0, v.byteLength)]); const n = { ...v, byteOffset: size }; size += v.byteLength; return n; });
for (const a of json.accessors) { if (a.bufferView != null) a.bufferView = vm.get(a.bufferView); if (a.sparse) { a.sparse.indices.bufferView = vm.get(a.sparse.indices.bufferView); a.sparse.values.bufferView = vm.get(a.sparse.values.bufferView); } }
for (const im of json.images || []) im.bufferView = vm.get(im.bufferView);
size = Math.ceil(size / 4) * 4; json.buffers = [{ byteLength: size }];
let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]);
const out = Buffer.alloc(12 + 8 + text.length + 8 + size); out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8); out.writeUInt32LE(text.length, 12); out.writeUInt32LE(0x4e4f534a, 16); text.copy(out, 20);
const b0 = 20 + text.length; out.writeUInt32LE(size, b0); out.writeUInt32LE(0x004e4942, b0 + 4); for (const [o, bytes] of parts) out.set(bytes, b0 + 8 + o);
for (const k of ['patient_gown', 'patient_sheet']) delete meta.meshes[k];
meta.triangles = json.meshes.reduce((n, m) => n + m.primitives.reduce((k, p) => k + json.accessors[p.indices].count / 3, 0), 0);
meta.finished = { by: 'assets-src/finish_patient.mjs', smoothM: SMOOTH, armAsideM: ARM_ASIDE };
fs.writeFileSync(path.join(OUT, 'patient.glb'), out); fs.writeFileSync(path.join(OUT, 'patient.json'), JSON.stringify(meta, null, 1));
console.log('patient.glb', (raw.length / 1e6).toFixed(2), 'MB ->', (out.length / 1e6).toFixed(2), 'MB, triangles', meta.triangles);
