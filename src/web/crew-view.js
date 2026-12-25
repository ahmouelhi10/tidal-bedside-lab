// The CPR rescuers and the camera (display only; plain functions, no WebGL).
// A guided step or a gesture is framed from where its operator would stand. During CPR somebody may already stand there: the
// compressor leans over the chest from the patient's right, another rescuer bags at the head, and the picture was then taken
// from inside their gown. So each rescuer is described by a few capsules (a line and a radius, metres), and
//  - crewParts() gives those capsules for the posture being drawn;
//  - clearView() keeps the operator's view when nobody is in it, else finds the nearest place to stand from which the site is
//    clear, starting across the bed, facing the compressor;
//  - bodyInWay() says when somebody still ends up in front of the lens (walking past at a switch): scene.js leaves that body
//    out of the picture, the gloved hands and the shadow stay.
// Radii and margins are design values judged on screen.
import { mat4, vec3 } from './gl/math.js';
import { flexPoint } from './rescuer-anim.js';

/** Free room (m) wanted round the line of sight, and round the lens itself. */
export const SIGHT = 0.07, LENS = 0.22;
const NEAR_SITE = 0.12;   // the last stretch to the site is not judged: hands at work there are the point of the picture

/** Shortest distance between the segments a-b and c-d. */
export function segDist(a, b, c, d) {
  const u = vec3.sub(b, a), v = vec3.sub(d, c), w = vec3.sub(a, c), A = vec3.dot(u, u), B = vec3.dot(u, v), C = vec3.dot(v, v), D = vec3.dot(u, w), E = vec3.dot(v, w);
  const cl = (x) => Math.max(0, Math.min(1, x)), den = A * C - B * B;
  let s = den > 1e-12 ? cl((B * E - C * D) / den) : 0, t = C > 1e-12 ? cl((B * s + E) / C) : 0;
  s = A > 1e-12 ? cl((B * t - D) / A) : 0; t = C > 1e-12 ? cl((B * s + E) / C) : 0;
  return vec3.len(vec3.sub(vec3.add(a, vec3.scale(u, s)), vec3.add(c, vec3.scale(v, t))));
}

/** One rescuer as capsules { a, b, r, limb }. m: rescuer.json person; F: rescuerFlex(); M: model matrix; hands: the world point
 *  the straight arms go down to (null: arms at the sides). */
export function crewParts(m, F, M, hands = null) {
  const at = (p, w) => mat4.transformPoint(M, w ? flexPoint(p, F, w) : p), hip = at(m.hip), neck = at(m.neck, [1, 0]);
  const out = [
    { a: at([0, 0.05, m.hip[2]]), b: hip, r: 0.17 }, { a: hip, b: neck, r: 0.2 },
    { a: neck, b: at([0, m.headTop - 0.08, m.neck[2] + 0.06], [1, 1]), r: 0.13 },
    { a: at(m.shoulderL, [1, 0]), b: at(m.shoulderR, [1, 0]), r: 0.09 },
  ];
  if (hands) for (const s of ['L', 'R']) { const e = at(m['elbow' + s], [1, 0]); out.push({ a: at(m['shoulder' + s], [1, 0]), b: e, r: 0.06, limb: true }, { a: e, b: hands, r: 0.05, limb: true }); }
  return out;
}

/** The eye of an orbit framing { yaw, pitch, dist, target }; zoom: how much further back a narrow screen stands. */
export function eyeOf(o, zoom = 1) {
  const D = o.dist * zoom, c = Math.cos(o.pitch);
  return [o.target[0] + D * c * Math.sin(o.yaw), o.target[1] + D * Math.sin(o.pitch), o.target[2] + D * c * Math.cos(o.yaw)];
}

/** How much room (m) is left round the view of `target` from `eye`: under 0, somebody stands in it. */
export function freeSight(eye, target, parts) {
  const d = vec3.sub(eye, target), L = vec3.len(d) || 1, end = vec3.add(target, vec3.scale(d, Math.min(1, NEAR_SITE / L)));
  let free = Infinity;
  for (const q of parts) free = Math.min(free, segDist(eye, end, q.a, q.b) - q.r - SIGHT, segDist(eye, eye, q.a, q.b) - q.r - (q.limb ? SIGHT : LENS));
  return free;
}

/** The framing itself when nobody is in the way, else the nearest one round the site that is clear (or, if none is, the one with
 *  the most room): the same height from across the bed first, then further round, a little lower or a little higher.
 *  n: outward skin normal of the site (a view from behind the body is no use); zoom: see eyeOf. */
export function clearView(o, parts, { n = null, zoom = 1 } = {}) {
  if (!parts.length || freeSight(eyeOf(o, zoom), o.target, parts) >= 0) return o;
  const across = Math.atan2(Math.sin(o.yaw), -Math.cos(o.yaw)), STEP = Math.PI / 12; let best = null;
  for (const up of [0, -0.2, 0.2, -0.4, 0.4]) for (let k = 0; k <= 12; k++) for (const s of k ? [1, -1] : [1]) {
    const q = { ...o, yaw: across + s * k * STEP, pitch: Math.max(0.4, Math.min(1.4, o.pitch + up)) }, eye = eyeOf(q, zoom);
    if (n && vec3.dot(n, vec3.norm(vec3.sub(eye, o.target))) < 0.25) continue;
    const free = freeSight(eye, o.target, parts), cost = k * STEP + 1.5 * Math.abs(up) + (free >= 0 ? 0 : 10 - 10 * free);
    if (!best || cost < best.cost) best = { cost, q };
  }
  return best ? best.q : o;
}

/** True when a rescuer's body (not their arms) is round the lens or between it and what it looks at. m: extra room (m); a wider
 *  one to come back into the picture than to leave it, so nobody flickers at the edge. */
export function bodyInWay(eye, target, parts, m = 0) {
  return parts.some(q => !q.limb && (segDist(eye, target, q.a, q.b) < q.r + m || segDist(eye, eye, q.a, q.b) < q.r + 0.1 + m));
}
