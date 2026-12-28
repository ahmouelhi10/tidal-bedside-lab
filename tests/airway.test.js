import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTree, buildOesophagus, buildAirwayMesh, buildTubeMesh, lumenSdf, regionOf, Scope, V } from '../src/web/gl/airway.js';

const tree = buildTree({ heightCm: 175, sex: 'M' });

/** steer like a bronchoscopist: rotate the frame toward the next branch, bend the tip just enough, advance */
function drive(target) {
  const sc = new Scope(tree);
  for (let guard = 0; guard < 500; guard++) {
    const nextId = target.find(id => !sc.path().includes(id)); if (!nextId) break;
    const c = tree.by[nextId];
    const near = sc.b.id === c.parent && (c.at >= 0.99 ? sc.s > sc.b.len - 1.2 : Math.abs(sc.s - c.at * sc.b.len) < 0.8);
    if (near) {
      let bestA = 0, bd = -2;
      for (let a = 0; a < 6.28; a += 0.05) { const f = sc.fwd, u = sc.up, s = V.cross(f, u), uu = V.add(V.scale(u, Math.cos(a)), s, Math.sin(a)), d = V.dot(uu, c.d); if (d > bd) { bd = d; bestA = a; } }
      sc.roll(bestA); sc.bend = Math.min(1.3, Math.acos(Math.max(-1, Math.min(1, V.dot(sc.fwd, c.d)))));
    } else sc.bend = 0;
    sc.move(0.2); sc.update(0.1);
  }
  return sc;
}

test('the tree has every lobe and scales with the patient', () => {
  for (const id of ['T', 'RMB', 'RUL', 'BI', 'RML', 'RLL', 'LMB', 'LUL', 'LING', 'LLL', 'RB6', 'LB6']) assert.ok(tree.by[id], id);
  const short = buildTree({ heightCm: 150, sex: 'F' });
  assert.ok(short.by.T.len < tree.by.T.len && short.by.T.r1 < tree.by.T.r1);
  assert.ok(tree.by.RMB.len < tree.by.LMB.len, 'the right main bronchus is shorter');
  assert.ok(Math.acos(V.dot(tree.by.T.d, tree.by.RMB.d)) < Math.acos(V.dot(tree.by.T.d, tree.by.LMB.d)), 'and more vertical');
  assert.equal(regionOf('BI'), 'R'); assert.equal(regionOf('LING'), 'L'); assert.equal(regionOf('T'), 'trachea');
});

test('the lumen mesh and the tube mesh are built', () => {
  const m = buildAirwayMesh(tree);
  assert.ok(m.pos.length / 3 > 5000 && m.idx.length > 3 * 10000, `${m.pos.length / 3} vertices`);
  for (let i = 0; i < m.pos.length; i++) assert.ok(Number.isFinite(m.pos[i]));
  const ok = buildTubeMesh(tree, 4), deep = buildTubeMesh(tree, -1.5);
  assert.equal(ok.path.length, 2); assert.equal(deep.path.length, 3, 'a tube past the carina bends into the right main bronchus');
});

test('the scope can be steered into every lobe and back up to the trachea', () => {
  for (const t of [['T', 'LMB', 'LLL'], ['T', 'LMB', 'LUL', 'LING'], ['T', 'RMB', 'RUL'], ['T', 'RMB', 'BI', 'RML'], ['T', 'RMB', 'BI', 'RLL', 'RB6']]) {
    const sc = drive(t); assert.deepEqual(sc.path(), t);
    sc.bend = 0; for (let i = 0; i < 200; i++) sc.move(-0.3);
    assert.equal(sc.b.id, 'T'); assert.equal(sc.msg, 'top');
  }
});

test('going straight down follows the more vertical right side; a segment is a dead end; without aiming the scope stops at a fork', () => {
  const sc = new Scope(tree);
  for (let i = 0; i < 300 && sc.msg !== 'end'; i++) { sc.move(0.3); sc.update(0.1); }
  assert.equal(sc.path()[1], 'RMB'); assert.equal(sc.msg, 'end');
  const lmb = drive(['T', 'LMB']); lmb.bend = 0;
  for (let i = 0; i < 40; i++) { lmb.roll(0.4); lmb.bend = 0; lmb.move(0.3); lmb.update(0.1); }
  assert.ok(['LMB', 'LLL', 'LB8', 'LB9', 'LB10'].includes(lmb.b.id));
});

// A tube in the oesophagus: the scope goes down it and finds no airway, which is one of the ways PUMA 2022 accepts for
// excluding oesophageal intubation (the rule itself is cited in the engine, patient.js bronch.insert). These hold the
// geometry to the three absences that are the whole teaching point: no cartilage rings, no carina, no branches.

/** Radius of the lumen around the circle at s cm down the root branch (the scope's own cross-section). */
function around(tree, s, n = 32) {
  const f = lumenSdf(tree), b = tree.root, c = V.add(b.a, b.d, s), out = [];
  for (let k = 0; k < n; k++) {
    const th = (k / n) * Math.PI * 2; let r = 0;
    while (r < 2 && f(c[0] + Math.sin(th) * r, c[1], c[2] + Math.cos(th) * r) < 0) r += 0.005;
    out.push(r);
  }
  return out;
}

test('the oesophagus the scope finds instead: one collapsed lumen, no rings, no carina, no branches', () => {
  const oe = buildOesophagus({ heightCm: 178 });
  assert.equal(oe.oeso, true);
  assert.equal(oe.list.length, 1, 'nothing branches off it');
  assert.equal(oe.root.children.length, 0, 'so there is no carina and no fork to aim at');
  assert.equal(oe.root.ringed, false, 'and no cartilage rings');
  assert.ok(oe.root.name.en && oe.root.name.fr && oe.root.name.fr !== oe.root.name.en, 'named in both languages');
  const short = buildOesophagus({ heightCm: 150 });
  assert.ok(short.root.len < oe.root.len && short.tracheaLen < oe.tracheaLen, 'length scales with the patient');
  // every patient's oesophagus is far narrower than any patient's trachea: that alone tells the two views apart
  for (const h of [150, 178, 205]) {
    const t2 = buildOesophagus({ heightCm: h }), aw = buildTree({ heightCm: h, sex: 'M' });
    for (const s of [2, t2.root.len * 0.5, t2.root.len - 3]) assert.ok(Math.max(...around(t2, s)) < 0.65, `height ${h}, ${s.toFixed(0)} cm: lumen ${Math.max(...around(t2, s)).toFixed(2)} cm`);
    assert.ok(Math.min(...around(aw, 3)) > 0.7, `the trachea is wide open by comparison (${Math.min(...around(aw, 3)).toFixed(2)} cm)`);
  }
});

test('the folds run the length of it and close in with depth, where nothing holds the lumen open', () => {
  const oe = buildOesophagus({ heightCm: 178 }), spread = (s) => { const r = around(oe, s); return Math.max(...r) - Math.min(...r); };
  const top = spread(1), mid = spread(oe.root.len * 0.5), low = spread(oe.root.len - 2);
  assert.ok(top < 0.03, `the tube holds the top of it open and round (${top.toFixed(2)} cm)`);
  assert.ok(mid > 0.04 && low > mid, `and it folds in further the deeper the scope goes (${top.toFixed(2)} -> ${mid.toFixed(2)} -> ${low.toFixed(2)} cm)`);
  assert.ok(Math.min(...around(oe, oe.root.len - 2)) < Math.min(...around(oe, 1)) - 0.1, 'the lumen is narrowing, not just rippling');
  // the lumen never closes under the tube's own radius, where the tube itself is
  const tube = buildTubeMesh(oe, 3), deep = V.len(V.sub(tube.tip, oe.root.a));
  assert.equal(tube.path.length, 2, 'the tube runs straight down the one lumen');
  assert.ok(deep > 4 && deep < oe.root.len - 2, `its tip sits in the middle of it (${deep.toFixed(1)} cm of ${oe.root.len.toFixed(1)})`);
  for (let s = 0.5; s < deep; s += 1) assert.ok(Math.min(...around(oe, s)) > 0.4, `the tube (radius 0.38) fits at ${s.toFixed(1)} cm: ${Math.min(...around(oe, s)).toFixed(2)} cm`);
  assert.ok(V.len(V.sub(buildTubeMesh(oe, 1).tip, oe.root.a)) > deep, 'a tube pushed deeper reaches further down it');
});

test('the oesophageal wall meshes, and the scope goes down it to a dead end and back', () => {
  const oe = buildOesophagus({ heightCm: 178 });
  const m = buildAirwayMesh(oe, 0.07);
  assert.ok(m.pos.length / 3 > 3000 && m.idx.length > 3000, `${m.pos.length / 3} vertices`);
  for (let i = 0; i < m.pos.length; i++) assert.ok(Number.isFinite(m.pos[i]));
  const sc = new Scope(oe, 0.4);
  assert.equal(sc.where('en'), 'Oesophagus'); assert.equal(sc.where('fr'), 'Œsophage');
  for (let i = 0; i < 300 && sc.msg !== 'oe_end'; i++) { sc.move(0.3); sc.update(0.1); }
  assert.equal(sc.msg, 'oe_end', 'it ends in a lumen that shuts, not in a segmental bronchus');
  assert.deepEqual(sc.path(), ['OE'], 'and there was never anywhere else to go');
  for (let i = 0; i < 200; i++) sc.move(-0.3);
  assert.equal(sc.msg, 'top');
});
