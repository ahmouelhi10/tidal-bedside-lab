// The mattress, and the pillow under this patient's own head (display only). Both bend with the back section of the bed (the
// vertex shader turns what lies beyond the hips), so they are meshes with slices enough to curve.
import { roundBox } from './geometry.js';
import { clothNormals, gridOf, survey } from './drape.js';

export const MATTRESS = Object.freeze({ x: -0.10, len: 2.10, thick: 0.12, wide: 0.80 });      // x: its middle along the bay
export const PILLOW = Object.freeze({ back: 0.13, halfLen: 0.17, halfWide: 0.26, press: 0.035 });   // back: its middle, from the crown toward the feet; press: how deep the head sinks into it

/** The mattress around its own middle. Sliced finely over the hips, where the bed bends. */
export function mattressMesh() {
  const cuts = []; for (let x = -0.95; x < 0.99; x += x > -0.15 && x < 0.52 ? 0.03 : 0.16) cuts.push(x);
  return roundBox(MATTRESS.len, MATTRESS.thick, MATTRESS.wide, 0.028, 3, cuts);
}

/** How high the underside of the body is above the mattress: (x, z) from the crown, in metres, to metres; Infinity beside the body. */
export function undersideOf(body, scale = 1) {
  const c = 0.008, G = gridOf(0.05 / scale, -0.45 / scale, 0.30 / scale, c / scale), { lo } = survey(body, new Uint8Array(body.pos.length / 3).fill(2), G), { nx, nz } = G;
  return (x, z) => {
    const fi = (G.x0 - x / scale) / (G.x0 - G.x1) * (nx - 1), fk = (z / scale + G.E) / (2 * G.E) * (nz - 1), i = Math.floor(fi), k = Math.floor(fk); if (i < 0 || k < 0 || i >= nx - 1 || k >= nz - 1) return Infinity;
    const q = [lo[i * nz + k], lo[i * nz + k + 1], lo[(i + 1) * nz + k], lo[(i + 1) * nz + k + 1]], u = fi - i, v = fk - k;
    return (q.every(Number.isFinite) ? (q[0] * (1 - v) + q[1] * v) * (1 - u) + (q[2] * (1 - v) + q[3] * v) * u : Math.min(...q)) * scale;
  };
}

/** A pillow, plump where nothing lies on it and pressed in under the head, the neck and the shoulders. under(x, z): as undersideOf
 *  returns it. Its origin is on the mattress under its middle (PILLOW.back from the crown). A heavy patient's head lies higher (the
 *  back is thicker), and the pillow is that much thicker. */
export function pillowMesh(under = null) {
  const { back, halfLen: A, halfWide: B, press } = PILLOW, nu = 26, nv = 36, U = (i, n) => Math.sin((i / n - 0.5) * Math.PI), P = [], UV = [], I = [], row = nv + 1, body = (x, z) => (under ? under(x - back, z) : Infinity);
  let low = Infinity; for (let x = -A; x <= A; x += 0.01) for (let z = -0.12; z <= 0.12; z += 0.01) if (x > -0.02) low = Math.min(low, body(x, z));                  // the back of the head
  const H = Number.isFinite(low) ? Math.max(0.075, Math.min(0.19, low + press)) : 0.05, seam = Math.min(0.03, 0.32 * H);
  const smin = (a, b, k) => { if (b === Infinity) return a; const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; };
  for (const face of [1, 0]) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = U(i, nu), v = U(j, nv), x = A * u * Math.sqrt(1 - 0.24 * v * v), z = B * v * Math.sqrt(1 - 0.24 * u * u), t = Math.sqrt((1 - Math.abs(u) ** 3) * (1 - Math.abs(v) ** 3.5));
    const crease = 0.0022 * Math.sin(17 * u * v + 5 * v) * 4 * t * (1 - t), top = Math.max(0.005, smin(seam + (H - seam) * t + crease, body(x, z) - 0.001, 0.02));
    const y = face ? top : Math.min(top - 0.004, seam * (1 - Math.min(1, 2.4 * t))); P.push(x, t < 1e-6 ? Math.min(seam, top) : Math.max(0.0005, y), z); UV.push(x, z);
  }
  for (const f of [0, 1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = f * (nu + 1) * row + i * row + j, b = a + row; I.push(...(f ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])); }
  const n = P.length / 3, half = n / 2, N = clothNormals(P, I, (v) => { const x = P[v * 3] / A, z = P[v * 3 + 2] / B, e = Math.max(Math.abs(x), Math.abs(z)) ** 6; return [x * e, v < half ? 1 : -1, z * e]; });
  return { pos: Float32Array.from(P), nrm: N, uv: Float32Array.from(UV), w: new Float32Array(n * 2), idx: Uint32Array.from(I) };
}
