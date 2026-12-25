// The trolley mesh (src/web/gl/trolley.js): one mesh, every part where a trolley's is, nothing in the patient's way.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { trolleyMesh, deckBack, TROLLEY } from '../src/web/gl/trolley.js';

const bounds = (m, pick = () => true) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.pos.length; i += 3) { if (!pick([m.pos[i], m.pos[i + 1], m.pos[i + 2]], m.tint.slice(i, i + 3))) continue; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.pos[i + k]); hi[k] = Math.max(hi[k], m.pos[i + k]); } }
  return { lo, hi };
};

test('one mesh, well formed, with a colour on every vertex', () => {
  const m = trolleyMesh(1), n = m.pos.length / 3;
  assert.equal(m.nrm.length, m.pos.length); assert.equal(m.tint.length, m.pos.length); assert.equal(m.w.length, n * 2);
  assert.ok(m.idx.length > 0 && m.idx.length % 3 === 0);
  assert.ok(Math.max(...m.idx) < n, 'no index past the end');
  for (let i = 0; i < m.pos.length; i++) assert.ok(Number.isFinite(m.pos[i]) && Number.isFinite(m.nrm[i]), 'no NaN');
  for (let i = 0; i < m.nrm.length; i += 3) assert.ok(Math.abs(Math.hypot(m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]) - 1) < 1e-3, 'unit normals');
  for (let i = 0; i < m.tint.length; i++) assert.ok(m.tint[i] > 0.05 && m.tint[i] <= 1, 'a real colour, never black');
  assert.ok(n < 4000, `${n} vertices: small enough for a phone`);
});

test('it is the size of a trolley and the deck top is at y = 0, where the mattress starts', () => {
  const span = (pick) => { const a = bounds(trolleyMesh(1), pick), b = bounds(deckBack(1), pick);   // the trolley is drawn as two meshes: the fixed part and the back section that rises
    return { lo: a.lo.map((v, k) => Math.min(v, b.lo[k])), hi: a.hi.map((v, k) => Math.max(v, b.hi[k])) }; };
  const { lo, hi } = span();
  { const isDeck = (p, c) => Math.abs(c[0] - TROLLEY.colors.deck[0]) < 1e-3 && Math.abs(c[2] - TROLLEY.colors.deck[2]) < 1e-3;   // the deck, by its own colour
    const f = bounds(trolleyMesh(1), isDeck), d = bounds(deckBack(), isDeck);       // the back section, drawn apart so it rises with the head of the bed, carries on where the fixed deck stops
    assert.ok(Math.abs(f.hi[0] - TROLLEY.hinge) < 1e-6 && Math.abs(d.lo[0] - TROLLEY.hinge) < 1e-6, `${f.hi[0].toFixed(3)} then ${d.lo[0].toFixed(3)}: no gap and no overlap at the hinge`);
    assert.ok(Math.abs(d.hi[0] - TROLLEY.len / 2) < 1e-6 && Math.abs(f.lo[0] + TROLLEY.len / 2) < 1e-6, 'the two together are the length of the deck');
    assert.ok(Math.abs(f.hi[1]) < 1e-6 && Math.abs(d.hi[1]) < 1e-6, 'both tops at y = 0, under the mattress'); }
  assert.ok(Math.abs(hi[0] - TROLLEY.len / 2) < 0.1 && Math.abs(lo[0] + TROLLEY.len / 2) < 0.1, `${lo[0].toFixed(2)}..${hi[0].toFixed(2)} m long`);
  assert.ok(hi[1] > 0.2 && hi[1] < 0.35, `rails ${hi[1].toFixed(2)} m above the mattress`);
  assert.ok(lo[1] < -0.6 && lo[1] > -0.75, `the floor is ${(-lo[1]).toFixed(2)} m below the deck`);
  assert.ok(hi[2] <= TROLLEY.wide / 2 + 0.01 && lo[2] >= -TROLLEY.wide / 2 - 0.01, 'nothing sticks out sideways');
  { const head = bounds(deckBack(1), (p) => p[1] > 0.05), foot = bounds(trolleyMesh(1), (p) => p[1] > 0.05 && p[0] > TROLLEY.hinge);
    assert.ok(head.hi[1] > 0.2 && head.lo[0] > -0.5, 'the head-end rail is part of the back section, so it rises when the patient sits up');
    assert.ok(!Number.isFinite(foot.hi[1]), 'and the fixed part has nothing standing beyond the hinge'); }
});

test('nothing rises through the mattress where the patient lies, and the near side is left clear', () => {
  const m = trolleyMesh(1);
  for (let i = 0; i < m.pos.length; i += 3) {
    const [x, y, z] = [m.pos[i], m.pos[i + 1], m.pos[i + 2]];
    if (y > 0.001) assert.ok(Math.abs(z) > TROLLEY.wide / 2 - 0.12 || x < -TROLLEY.len / 2 + 0.12, `a part at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)} is in the patient's place`);
    if (z > 0.2 && x > -TROLLEY.len / 2 + 0.2) assert.ok(y < 0.001, 'beside the patient the near rail is folded down, so the camera and the team can reach them');
  }
  const far = bounds(m, (p) => p[2] < -0.3 && p[1] > 0.05); assert.ok(far.hi[1] > 0.2, 'the far rail is up');
});

test('the side it is folded on follows the near side given', () => {
  const other = trolleyMesh(-1); let up = 0;
  for (let i = 0; i < other.pos.length; i += 3) if (other.pos[i + 1] > 0.05 && other.pos[i + 2] > 0.3) up++;
  assert.ok(up > 20, 'with the team on the other side, the raised rail is the +z one');
});
