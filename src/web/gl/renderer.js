// WebGL2 renderer: physically-flavoured lighting (GGX, soft shadow map, skin subsurface wrap, hair/fabric/wet-eye materials),
// 4x MSAA HDR render target, multi-scale bloom, ACES tone mapping, vignette and a touch of sharpening.
import { mat4, vec3, screenRay } from './math.js';

const GLSL_NOISE = `
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

const GLSL_FRAME = `
uniform mat3 uBAxes; uniform vec3 uBRef; uniform vec4 uCprRef;
uniform vec4 uSkinA;   // skin state: sweat, mottling, central cyanosis, peripheral cyanosis (0..1)
uniform vec4 uSkinB;   // skin state: urticaria, distended neck veins, unused, unused
uniform vec3 uMouth;   // the lips, mesh space
// external jugular vein (both sides): from below the angle of the jaw obliquely down to the middle of the clavicle
// (uCprRef.x is the neck landmark at the base of the neck)
float jugular(vec3 p){
  float c = dot(p, uBAxes[0]) - uCprRef.x, l = abs(dot(p, uBAxes[2]) - uBRef.z);
  vec2 A = vec2(0.085, 0.04), B = vec2(-0.012, 0.072), q = vec2(c, l), ab = B - A;
  float t = clamp(dot(q - A, ab) / dot(ab, ab), 0.0, 1.0), d = length(q - (A + ab * t));
  return (1.0 - smoothstep(0.0022, 0.0055, d)) * smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.85, 1.0, t));
}`;

const GLSL_BREATH = `
${GLSL_FRAME}
uniform vec4 uFace;   // face expression weights (blink, jaw, pain, gaze), deltas in aF0..aF3
uniform float uStuck; // 1: something stuck on the skin (on-skin.js): aF0 is then the normal of the skin under it, along which breathing moves it
uniform vec4 uBreath; uniform float uCloth;
uniform vec4 uCpr;      // CPR follow-through: head angle (rad), sink (m), arm jiggle (m), belly bulge (m)
// uCprRef: neck level along the cranial axis, neck depth along the anterior axis, arm threshold (lateral m), soles level
uniform vec3 uCompPt;   // compression point (lower sternum), mesh space
uniform vec4 uTremor;   // limb shake (m), head shake (rad), frequency (Hz), fasciculation (m)
uniform float uTime;
${GLSL_NOISE}
// chest compressions: the sternum with the ribs around it (wider than the asset's sternum weight), the body sinking into the
// mattress, the head rocking about the neck, the arms and the belly following
// waking movements (wake-anim.js, which repeats this maths for things attached to the body): smooth weighted joint rotations
uniform vec4 uMove;    // head turn, left shoulder's swing (about uArmK), left elbow bend, left upper arm's turn about its own length (rad)
uniform vec4 uMove2;   // left knee, right knee drawn up (rad)
uniform vec4 uArm;     // left shoulder pivot (mesh space), upper-arm length
uniform vec4 uArmD;    // left upper arm direction, shoulder toward the elbow (unit)
uniform vec3 uArmK;    // the axis the left shoulder swings about (unit), this patient's own
uniform vec4 uLeg;     // hip and knee levels along the cranial axis, hip and knee depth (anterior)
// head of the bed raised (bed.js, which repeats this maths): world-space turn about a hinge at the hips, spread over the hips,
// further for what stands high above the hinge, only on the bed (not to the side of it, not below the mattress)
uniform vec4 uBend;    // hinge x, pivot y, angle (rad)
vec3 bendW(vec3 w, inout vec3 n){
  if (uBend.z == 0.0) return w;
  float z = 0.12 + 0.55 * max(0.0, w.y - uBend.y - 0.2);
  float k = smoothstep(uBend.x - z, uBend.x + z, w.x) * smoothstep(0.62, 0.70, w.y) * (1.0 - smoothstep(0.70, 0.80, abs(w.z)));
  float th = uBend.z * k, c = cos(th), s = sin(th); vec2 d = w.xy - uBend.xy;
  n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z);
  return vec3(uBend.x + d.x * c - d.y * s, uBend.y + d.x * s + d.y * c, w.z);
}
// a cable, a giving set, a breathing limb: the straight unit tube (hose.js, which repeats this maths) laid along the quadratic
// curve A, B, C. The curve lies in one plane, so that plane's normal is the tube's frame all the way along: it never twists.
uniform vec4 uHoseA;   // start, radius (0: not a hose)
uniform vec4 uHoseB;   // control point, how many rings (corrugated tubing)
uniform vec3 uHoseC;   // end
vec3 hoseP(vec3 p, inout vec3 n){
  vec3 A = uHoseA.xyz, B = uHoseB.xyz, C = uHoseC, d = C - A; float t = p.y, s = 1.0 - t, dd = dot(d, d), r = uHoseA.w, slope = 0.0;
  vec3 N = cross(B - A, d); if (dot(N, N) < 1e-8 * dd * dd) N = cross(d, abs(d.y) > 0.95 * sqrt(dd) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0));
  N = normalize(N);
  vec3 T = s * (B - A) + t * (C - B); float len = length(T); T = len > 1e-6 ? T / len : normalize(d);
  vec3 S = cross(N, T);
  if (uHoseB.w > 0.0) { float w = 6.2831853 * uHoseB.w; slope = r * 0.07 * w * cos(w * t) / max(2.0 * len, 1e-4); r *= 1.0 + 0.07 * sin(w * t); }
  n = normalize(N * n.x + T * (n.y - slope * (1.0 - abs(n.y))) + S * n.z);
  return s * s * A + 2.0 * s * t * B + t * t * C + (N * p.x + S * p.z) * r;
}
// a person bending (the CPR rescuers, rescuer-anim.js flexPoint repeats this maths): in the mesh's own frame (+y up, facing +z),
// the head nods about the base of the neck, then the trunk bends forward about the base of the spine (positive = further forward)
uniform vec4 uFlex;    // hip hinge y, z, trunk angle, head angle (rad)
uniform vec4 uFlex2;   // neck hinge y, z, head direction (y, z): what lies beyond the neck along it is the head
uniform vec4 uFlex3;   // x = 1: how much each vertex follows the trunk and the head comes from the mesh (aJ.x, aJ.y: its skinning)
vec3 flexX(vec3 p, inout vec3 n, vec2 c, float a){ float cs = cos(a), sn = sin(a); vec2 d = p.yz - c; p.yz = c + vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs); n.yz = vec2(n.y * cs - n.z * sn, n.y * sn + n.z * cs); return p; }
vec3 flexP(vec3 p, inout vec3 n, vec3 j){
  if (uFlex.z == 0.0 && uFlex.w == 0.0) return p;
  vec3 p0 = p;
  float wh = uFlex3.x > 0.5 ? j.y : smoothstep(-0.02, 0.05, dot(p0.yz - uFlex2.xy, uFlex2.zw));
  float wt = uFlex3.x > 0.5 ? j.x : smoothstep(uFlex.x - 0.05, uFlex.x + 0.12, p0.y);
  if (uFlex.w != 0.0) p = flexX(p, n, uFlex2.xy, uFlex.w * wh);
  if (uFlex.z != 0.0) p = flexX(p, n, uFlex.xy, uFlex.z * wt);
  return p;
}
vec3 rotA(vec3 v, vec3 k, float th){ float c = cos(th), s = sin(th); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
// j: how much the vertex belongs to the left arm, the left leg, the right leg (body regions, smoothed; Scene.jointWeights)
// g: how j.x changes along the surface there (slopeOf in scene.js). Where it does, the turning arm shears the skin and tilts it: without
// that tilt the light took it for skin seen edge-on, a pale band round the shoulder
vec3 moveP(vec3 p, inout vec3 n, vec3 j, vec3 g){
  if (uMove == vec4(0.0) && uMove2 == vec4(0.0)) return p;
  vec3 cr = uBAxes[0], an = uBAxes[1], lf = uBAxes[2];
  float c = dot(p, cr);
  if (uMove.y != 0.0 || uMove.z != 0.0 || uMove.w != 0.0) {
    vec3 S = uArm.xyz, D = uArmD.xyz, k = normalize(cross(D, an)); float t = dot(p - S, D);
    float aw = j.x, fw = aw * smoothstep(uArm.w - 0.03, uArm.w + 0.04, t), tw = aw * smoothstep(0.1 * uArm.w, 0.9 * uArm.w, t);
    vec3 E = S + D * uArm.w; float th = uMove.z * fw;
    p = E + rotA(p - E, k, th); n = rotA(n, k, th);
    th = uMove.w * tw; p = S + rotA(p - S, D, th); n = rotA(n, D, th);
    vec3 u = cross(uArmK, p - S) * uMove.y; n = normalize(n - g * (dot(u, n) / max(1.0 + dot(u, g), 0.25)));
    th = uMove.y * aw; p = S + rotA(p - S, uArmK, th); n = rotA(n, uArmK, th);
  }
  if (uMove2.x != 0.0 || uMove2.y != 0.0) {
    float phi = uMove2.x * j.y + uMove2.y * j.z;
    float hw = 1.0 - smoothstep(uLeg.x - 0.08, uLeg.x, c), kw = 1.0 - smoothstep(uLeg.y - 0.04, uLeg.y + 0.04, c), l = dot(p, lf);
    vec3 K = cr * uLeg.y + an * uLeg.w + lf * l, H = cr * uLeg.x + an * uLeg.z + lf * l, k = -lf; float th = -2.0 * phi * kw;
    p = K + rotA(p - K, k, th); n = rotA(n, k, th);
    th = phi * hw; p = H + rotA(p - H, k, th); n = rotA(n, k, th);
  }
  if (uMove.x != 0.0) {
    float hw = smoothstep(uCprRef.x - 0.03, uCprRef.x + 0.04, c); vec3 O = cr * uCprRef.x + an * uCprRef.y + lf * uBRef.z; float th = uMove.x * hw;
    p = O + rotA(p - O, cr, th); n = rotA(n, cr, th);
  }
  return p;
}
vec3 cprDisp(vec3 p, vec3 n, float wb, float wc, out float wcomp){
  wcomp = wc;
  if (uCpr == vec4(0.0) && uTremor == vec4(0.0) && wc <= 0.0) return vec3(0.0);
  vec3 cr = uBAxes[0], an = uBAxes[1];
  float c = dot(p, cr), a = dot(p, an), l = abs(dot(p, uBAxes[2]) - uBRef.z);
  vec3 dc = p - uCompPt; wcomp = max(wc, wb * exp(-dot(dc, dc) / (2.0 * 0.15 * 0.15)));
  vec3 d = -an * uCpr.y;
  float hw = smoothstep(uCprRef.x - 0.03, uCprRef.x + 0.04, c), w2 = 6.2831853 * uTremor.z * uTime;
  float hshake = uTremor.y * (sin(w2 * 1.07 + 1.3) + 0.4 * sin(w2 * 1.9));
  if (hw > 0.0) { float th = (uCpr.x + hshake) * hw, qx = c - uCprRef.x, qy = a - uCprRef.y; d += cr * (cos(th) * qx + sin(th) * qy - qx) + an * (-sin(th) * qx + cos(th) * qy - qy); }
  float arm = smoothstep(uCprRef.z, uCprRef.z + 0.05, l) * (1.0 - hw) * step(uBRef.x - 0.45, c);
  d += an * (uCpr.z * arm);
  if (uTremor.x > 0.0) {                       // limbs shaking (seizure, shivering): each limb out of phase with the others
    float leg = 1.0 - smoothstep(uBRef.x - 0.5, uBRef.x - 0.42, c), ph = dot(p, vec3(7.0, 3.0, 11.0));
    d += an * (uTremor.x * (arm + leg) * (sin(w2 + ph) + 0.35 * sin(w2 * 2.3 + ph * 1.7)));
  }
  if (uTremor.w > 0.0) {                       // fasciculations: brief local twitches under the skin
    float z = vnoise(p * 38.0 + vec3(0.0, uTime * 3.1, 0.0)), tw = max(0.0, z - 0.62) / 0.38;
    d += n * (uTremor.w * tw * tw * sin(uTime * 47.0 + z * 20.0)) * (1.0 - hw);
  }
  float tc = smoothstep(uBRef.x - 0.035, uBRef.x + 0.045, c);
  d += an * (uCpr.w * wb * (1.0 - tc) * smoothstep(uBRef.x - 0.3, uBRef.x - 0.05, c));
  return d;
}
// breathing wall: left / right chest (pump handle: anterior and a little cranial, most at the lower sternum) and abdomen. The rib margin
// slopes, so one gives way to the other over 15 cm; over 8 the points of a very heavy body lay too far apart for it, and skin came through the gown
vec3 breathDisp(vec3 p, vec3 n, float w){
  if (w <= 0.0) return vec3(0.0);
  float c = dot(p, uBAxes[0]), lat = dot(p, uBAxes[2]) - uBRef.z;
  float tc = smoothstep(uBRef.x - 0.1, uBRef.x + 0.05, c), side = smoothstep(-0.04, 0.04, lat);
  float g = mix(1.0, 0.45, smoothstep(uBRef.x, uBRef.y, c));
  if (uCloth > 0.5) return w * (tc * mix(uBreath.y, uBreath.x, side) + (1.0 - tc) * uBreath.z) * uBAxes[1];   // draped cloth: lifted straight up by the body under it
  vec3 dC = normalize(n + 0.3 * uBAxes[0]), dA = normalize(uBAxes[1] + 0.35 * n);   // mostly anterior: the draped sheet's normals are not consistently outward
  return w * (tc * mix(uBreath.y, uBreath.x, side) * g * dC + (1.0 - tc) * uBreath.z * dA);
}`;

const NOBLOOD = new Float32Array(4), FACE0 = [0, 0, 0, 0], FALL = [0, 0, 0, 0], CPR0 = [0, 0, 0, 0], CPRREF0 = [99, 0, 99, 0], COMPPT0 = [0, 0, 99];
const BFRAME0 = { axes: [0, 1, 0, 0, 0, 1, 1, 0, 0], ref: [-9, 99, 0] };   // default: everything counts as chest

const VS = `#version 300 es
in vec3 aPos; in vec3 aNorm; in vec2 aW; in vec3 aTint; in vec2 aUV; in vec3 aF0; in vec3 aF1; in vec3 aF2; in vec3 aF3; in vec3 aJ; in vec3 aG;
uniform mat4 uModel; uniform mat4 uVP; uniform float uCompress; uniform float uInflate; uniform vec3 uCompDir;
${GLSL_BREATH}
out vec3 vN; out vec3 vWP; out vec3 vTint; out vec2 vUV; out vec3 vMP;
void main(){
  vec3 f = aPos + uFace.x * aF0 + uFace.y * aF1 + uFace.z * aF2 + uFace.w * aF3; vec3 sk = uStuck > 0.5 ? aF0 : aNorm; float wcomp; vec3 cd = cprDisp(aPos, sk, aW.x, aW.y, wcomp); vec3 p = f + aNorm * uInflate + breathDisp(aPos, sk, aW.x) + cd;
  p -= uCompDir * (uCompress * wcomp);
  vec3 mn = aNorm; p += moveP(f, mn, aJ, aG) - f; p = flexP(p, mn, aJ); if (uHoseA.w > 0.0) { mn = aNorm; p = hoseP(aPos, mn); }
  if (uSkinB.y > 0.0) p += aNorm * (0.0035 * uSkinB.y * jugular(aPos) * step(-0.2, dot(aNorm, uBAxes[1])));   // distended neck veins stand out
  vMP = aPos;
  vec4 wp = uModel * vec4(p, 1.0); vec3 wn = transpose(inverse(mat3(uModel))) * mn; wp.xyz = bendW(wp.xyz, wn);
  vWP = wp.xyz; vTint = aTint; vUV = aUV;
  vN = wn;
  gl_Position = uVP * wp;
}`;

const VS_SHADOW = `#version 300 es
in vec3 aPos; in vec3 aNorm; in vec2 aW; in vec3 aF0; in vec3 aF1; in vec3 aF2; in vec3 aF3; in vec3 aJ;
uniform mat4 uModel; uniform mat4 uVP; uniform float uCompress; uniform float uInflate; uniform vec3 uCompDir;
${GLSL_BREATH}
void main(){ vec3 f = aPos + uFace.x * aF0 + uFace.y * aF1 + uFace.z * aF2 + uFace.w * aF3; vec3 sk = uStuck > 0.5 ? aF0 : aNorm; float wcomp; vec3 cd = cprDisp(aPos, sk, aW.x, aW.y, wcomp); vec3 p = f + aNorm * uInflate + breathDisp(aPos, sk, aW.x) + cd; p -= uCompDir * (uCompress * wcomp); vec3 mn = aNorm; p += moveP(f, mn, aJ, vec3(0.0)) - f; p = flexP(p, mn, aJ); if (uHoseA.w > 0.0) { mn = aNorm; p = hoseP(aPos, mn); } vec4 wp = uModel * vec4(p, 1.0); wp.xyz = bendW(wp.xyz, mn); gl_Position = uVP * wp; }`;
const FS_SHADOW = `#version 300 es
precision mediump float; out vec4 o; void main(){ o = vec4(1.0); }`;

const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vN; in vec3 vWP; in vec3 vTint; in vec2 vUV; in vec3 vMP;
uniform sampler2D uAlbedo; uniform sampler2D uNormalMap; uniform int uTexMode; uniform float uAlphaCut;
uniform vec3 uColor; uniform vec3 uEmissive; uniform float uSpec; uniform float uAlpha;
uniform int uPattern; uniform vec3 uEye; uniform vec3 uLightPos; uniform vec3 uLightDir; uniform float uLightK;
uniform mat4 uLightVP; uniform sampler2DShadow uShadow; uniform int uDirect; uniform vec4 uMove;
out vec4 o;
const float PI = 3.14159265;
${GLSL_NOISE}
${GLSL_FRAME}
float shadowAt(vec3 wp, vec3 n){
  vec4 lp = uLightVP * vec4(wp + n * 0.014, 1.0);
  vec3 pc = lp.xyz / lp.w * 0.5 + 0.5;
  if (pc.x < 0.0 || pc.x > 1.0 || pc.y < 0.0 || pc.y > 1.0 || pc.z > 1.0) return 1.0;
  float ang = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float cs = cos(ang), sn = sin(ang);
  float s = 0.0, rad = 2.6 / 2048.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i) + 0.5, r = sqrt(fi / 12.0), a = fi * 2.39996;
    vec2 d = vec2(cos(a), sin(a)) * r; d = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs) * rad;
    s += texture(uShadow, vec3(pc.xy + d, pc.z - 0.0009));
  }
  return s / 12.0;
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
// tangent-space normal map without stored tangents: cotangent frame from screen-space derivatives
vec3 perturb(vec3 N, vec3 p, vec2 uv, vec3 m){
  vec3 dp1 = dFdx(p), dp2 = dFdy(p); vec2 du1 = dFdx(uv), du2 = dFdy(uv);
  vec3 a = cross(dp2, N), b = cross(N, dp1);
  vec3 T = a * du1.x + b * du2.x, B = a * du1.y + b * du2.y;
  float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  return normalize(mat3(T * k, B * k, N) * m);
}
// pupils (patient eyes texture, MakeHuman brown: two eyeballs, each a 4 mm pupil in a ~12 mm iris): the texture coordinates
// inside the iris are remapped radially so the pupil takes any diameter while the iris pattern keeps its outer edge
uniform float uPupil;   // pupil diameter, mm
// blood (blood.js): up to two stains in the mesh's own space (centre xyz, radius w; w = 0: none) on the skin and the sheet;
// a ragged edge, darker at the centre, spreading further downhill (local -y: toward the bed), wet when fresh, brown and matt dry
uniform vec4 uBloodA; uniform vec4 uBloodB; uniform float uBloodDry;
float bloodW(vec3 p, vec4 s) {
  if (s.w <= 0.0) return 0.0;
  vec3 d = p - s.xyz; d.y *= d.y > 0.0 ? 1.6 : 0.55;
  float r = length(d) / s.w, edge = 0.78 + 0.32 * vnoise(p * 38.0) + 0.12 * vnoise(p * 140.0);
  return clamp((1.0 - smoothstep(edge - 0.1, edge, r)) * (0.82 + 0.18 * smoothstep(0.0, 0.6, edge - r)), 0.0, 1.0);
}
const vec2 EYE_A = vec2(0.7043, 0.2949); const vec2 EYE_B = vec2(0.2879, 0.7070); const float PUP0 = 0.0371; const float IRIS = 0.104;
vec2 pupilUV(vec2 uv, out float irisW) {
  float dA = distance(uv, EYE_A), dB = distance(uv, EYE_B); vec2 c = dA < dB ? EYE_A : EYE_B; float d = min(dA, dB);
  irisW = 1.0 - smoothstep(IRIS - 0.004, IRIS + 0.004, d);
  if (d >= IRIS) return uv;
  float pr = clamp(PUP0 * uPupil / 4.0, 0.012, IRIS - 0.02);
  float s = d < pr ? d * PUP0 / pr : PUP0 + (d - pr) * (IRIS - PUP0) / (IRIS - pr);
  return c + (uv - c) * (s / max(d, 1e-5));
}
void main(){
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 V = uEye - vWP; float dist = length(V); V /= dist;
  vec3 base = pow(clamp(uColor * vTint, 0.0, 1.0), vec3(2.2));
  float texA = 1.0;
  if (uTexMode > 0) {                                       // albedo texture (sRGB) tinted by uColor (skin tone / pallor / cyanosis ratio)
    float irisW = 0.0; vec2 tuv = uPattern == 6 ? pupilUV(vUV, irisW) : vUV;
    vec4 tx = texture(uAlbedo, tuv); texA = tx.a;
    if (tx.a < uAlphaCut) discard;
    base = pow(tx.rgb, vec3(2.2)) * clamp(uColor, 0.0, 2.0);
    if (irisW > 0.0) { float l = dot(base, vec3(0.6, 0.3, 0.1)); base = mix(base, l * vec3(3.5, 1.4, 0.5), irisW); }   // the texture's iris is too red: a natural brown
    if (uTexMode > 1) n = perturb(n, vWP, vUV, texture(uNormalMap, vUV).xyz * 2.0 - 1.0);
  }
  if (uPattern == 7 && uMove.y != 0.0) {                    // a lifted arm folds the skin of the shoulder: a crease faces the way it lies, or it would shine like skin seen edge-on
    vec3 gn = normalize(cross(dFdx(vWP), dFdy(vWP))); float gv = dot(gn, V); gn *= sign(gv);
    n = normalize(mix(n, gn, smoothstep(0.4, 0.05, dot(n, V)) * smoothstep(0.1, 0.4, abs(gv))));
  }
  float rough = clamp(1.0 - uSpec * 1.7, 0.2, 0.95), f0 = 0.04, wrap = 0.0, sss = 0.0, spMul = 1.0;
  vec3 em = pow(uEmissive * vTint, vec3(2.2)) * 3.2;                // the tint is the light's own colour, so lamps of several colours are one mesh
  float gloss = 0.0;
  if (uPattern == 1) { // seamless hospital vinyl: fine speckle, faint welded seams every 2 m, scuffs, satin sheen
    float sp = vnoise(vWP * 140.0), sp2 = vnoise(vWP * 37.0), scuff = smoothstep(0.62, 0.9, vnoise(vec3(vWP.x * 1.3, 0.0, vWP.z * 4.0)));
    float seam = 1.0 - 0.18 * smoothstep(0.494, 0.5, abs(fract(vWP.x * 0.5) - 0.5));
    base *= (0.93 + 0.10 * sp2) * (0.96 + 0.08 * step(0.78, sp)) * seam * (1.0 - 0.07 * scuff);
    rough = mix(0.34, 0.55, scuff); f0 = 0.04; gloss = 1.0;
  } else if (uPattern == 2) { // painted wall: soft lower wainscot band, chair rail, slight orange-peel
    float band = step(vWP.y, 1.05), rail = smoothstep(0.03, 0.0, abs(vWP.y - 1.07));
    base = mix(base, base * vec3(0.86, 0.93, 0.92), band) * (0.97 + 0.04 * vnoise(vWP * 26.0)) * (1.0 - 0.18 * rail); rough = mix(0.82, 0.55, band);
  } else if (uPattern == 7) { // photographic skin (patient.glb): texture carries the detail; keep the scattering
    float mott = vnoise(vWP * 22.0) - 0.5;
    base *= vec3(1.0 + 0.04 * mott, 1.0 - 0.02 * mott, 1.0 - 0.04 * mott);
    rough = 0.5; f0 = 0.028; wrap = 0.42; sss = 1.0; spMul = 0.65;
    if (uSkinA != vec4(0.0) || uSkinB != vec4(0.0)) {       // the state the skin shows (skin.js)
      vec3 cr = uBAxes[0], an = uBAxes[1], lf = uBAxes[2];
      float c = dot(vMP, cr), l = abs(dot(vMP, lf) - uBRef.z), lum = dot(base, vec3(0.299, 0.587, 0.114));
      // central cyanosis: the lips
      vec3 dm = vMP - uMouth; float lip = (1.0 - smoothstep(0.011, 0.024, length(vec2(dot(dm, cr) * 1.7, dot(dm, lf))))) * step(-0.015, dot(dm, an));
      base = mix(base, vec3(0.34, 0.27, 0.46) * lum * 2.2, uSkinA.z * lip * 0.85);
      // peripheral cyanosis: hands and feet, strongest at the tips
      float hand = smoothstep(uCprRef.z + 0.03, uCprRef.z + 0.08, l) * (1.0 - smoothstep(uBRef.x - 0.32, uBRef.x - 0.2, c));
      float foot = 1.0 - smoothstep(uCprRef.w + 0.1, uCprRef.w + 0.28, c);
      base = mix(base, vec3(0.26, 0.25, 0.52) * lum * 2.0, uSkinA.w * max(hand, foot) * 0.85);
      // mottling: a lacy purple network starting at the knees, spreading up the thighs as it gets worse
      float knee = uCprRef.w + 0.5, spread = 0.07 + 0.5 * uSkinA.y;
      float region = 1.0 - smoothstep(spread, spread + 0.1, max(knee - c - 0.06, c - knee));
      float net = 1.0 - abs(2.0 * vnoise(vMP * 24.0) - 1.0); net = smoothstep(0.6, 0.92, net) * (0.55 + 0.45 * vnoise(vMP * 6.0));
      base = mix(base, vec3(0.45, 0.24, 0.40) * lum * 2.0, uSkinA.y * region * net * 0.75);
      // urticaria: raised wheals, pale centre and red flare, on the trunk and limbs
      if (uSkinB.x > 0.0) {
        float hv = vnoise(vMP * 15.0 + 3.7), wheal = smoothstep(0.6, 0.7, hv), flare = smoothstep(0.48, 0.6, hv) - wheal;
        float body = 1.0 - smoothstep(uCprRef.x - 0.02, uCprRef.x + 0.06, c) * 0.7;
        base = mix(base, base * vec3(1.4, 0.72, 0.7), uSkinB.x * body * (flare * 0.9 + wheal * 0.3));
        base = mix(base, base * vec3(1.1, 0.95, 0.93), uSkinB.x * wheal * body);
        n = normalize(n + n * 0.0 + (vec3(vnoise(vMP * 15.0 + 4.0), vnoise(vMP * 15.0 + 9.0), vnoise(vMP * 15.0 + 2.0)) - 0.5) * 0.25 * wheal * uSkinB.x);
      }
      // sweat: a wet sheen with beads, most on the face, chest and arms
      if (uSkinA.x > 0.0) {
        float sw = uSkinA.x * mix(0.45, 1.0, smoothstep(uCprRef.w + 0.6, uCprRef.w + 0.85, c));
        float dz = vnoise(vMP * 210.0), drop = smoothstep(0.72, 0.8, dz);
        n = normalize(n + (vec3(vnoise(vMP * 210.0 + 1.3), vnoise(vMP * 210.0 + 7.1), vnoise(vMP * 210.0 + 3.3)) - 0.5) * 0.5 * drop * sw);
        rough = mix(rough, 0.2, sw); spMul = mix(spMul, 2.0, sw) + 2.5 * drop * sw; gloss = max(gloss, sw);
      }
      // distended neck veins: a bluish cord that catches the light
      if (uSkinB.y > 0.0) {
        float e = 0.002, j = jugular(vMP);
        vec2 dj = vec2(jugular(vMP + cr * e) - jugular(vMP - cr * e), jugular(vMP + lf * e) - jugular(vMP - lf * e)) / (2.0 * e);
        base = mix(base, vec3(0.40, 0.45, 0.62) * lum * 1.9, j * uSkinB.y * 0.5);
        n = normalize(n - (cr * dj.x + lf * dj.y) * 0.006 * uSkinB.y);
      }
    }
  } else if (uPattern == 3) { // skin
    float fadeP = 1.0 - smoothstep(1.2, 3.8, dist);
    vec3 pn = vec3(vnoise(vWP * 900.0), vnoise(vWP * 900.0 + 17.3), vnoise(vWP * 900.0 + 41.7)) - 0.5;
    vec3 mn = vec3(vnoise(vWP * 38.0), vnoise(vWP * 38.0 + 9.1), vnoise(vWP * 38.0 + 23.9)) - 0.5;
    n = normalize(n + pn * 0.035 * fadeP + mn * 0.018);
    float mott = vnoise(vWP * 22.0) - 0.5;
    base *= vec3(1.0 + 0.10 * mott, 1.0 - 0.06 * mott, 1.0 - 0.10 * mott);
    rough = 0.52; f0 = 0.028; wrap = 0.42; sss = 1.0; spMul = 0.7;
  } else if (uPattern == 4) { // hair
    float st = vnoise(vWP * vec3(260.0, 90.0, 260.0)), st2 = vnoise(vWP * 700.0);
    base *= 0.7 + 0.6 * st; base += 0.015 * st2; rough = 0.62; f0 = 0.03; wrap = 0.3; spMul = 0.45;
    n = normalize(n + (vec3(vnoise(vWP * 400.0), vnoise(vWP * 400.0 + 5.0), vnoise(vWP * 400.0 + 11.0)) - 0.5) * 0.12);
  } else if (uPattern == 5 || uPattern == 9) { // fabric: faint weave and soft sheen; 9: a hospital gown, printed with rows of small diamonds (vUV in metres along the cloth)
    float w = sin(vWP.x * 520.0) * sin(vWP.z * 520.0) + sin(vWP.y * 480.0) * sin(vWP.x * 480.0);
    base *= 0.97 + 0.03 * w; rough = 0.9; wrap = 0.25; spMul = 0.4;
    if (uPattern == 9) {
      vec2 q = vUV * 38.0; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 c = abs(fract(q) - 0.5); float px = max(length(dFdx(vUV)), length(dFdy(vUV))) * 38.0;   // px: one pixel, in cells
      base *= mix(vec3(1.0), vec3(0.50, 0.62, 0.78), 0.55 * (1.0 - smoothstep(0.13 - px, 0.13 + px, c.x + c.y)) * (1.0 - smoothstep(0.12, 0.35, px)));
    }
  } else if (uPattern == 6) { // wet eye
    rough = 0.08; f0 = 0.06; spMul = 2.5;
  } else if (uPattern == 8) { // nitrile glove: satin rubber, fine stipple (textured grip), thin enough to let a little light through
    float fadeP = 1.0 - smoothstep(0.6, 2.4, dist);
    vec3 st = vec3(vnoise(vWP * 1400.0), vnoise(vWP * 1400.0 + 13.1), vnoise(vWP * 1400.0 + 29.7)) - 0.5;
    n = normalize(n + st * 0.05 * fadeP);
    base *= 0.95 + 0.07 * vnoise(vWP * 60.0);
    base = mix(base, vec3(dot(base, vec3(0.2126, 0.7152, 0.0722))), 0.14);   // real nitrile is a slightly muted cobalt, not an electric blue
    rough = 0.46; f0 = 0.035; wrap = 0.22; spMul = 0.8; sss = 0.35; gloss = 1.0;   // satin sheen at grazing angles
  }
  if (uBloodA.w > 0.0 || uBloodB.w > 0.0) {
    float bw = max(bloodW(vMP, uBloodA), bloodW(vMP, uBloodB));
    if (bw > 0.0) {
      vec3 bc = mix(vec3(0.17, 0.005, 0.009), vec3(0.07, 0.018, 0.012), uBloodDry) * (0.75 + 0.35 * vnoise(vMP * 90.0));
      base = mix(base, bc, bw); rough = mix(rough, mix(0.12, 0.6, uBloodDry), bw); f0 = mix(f0, 0.03, bw);
      spMul = mix(spMul, mix(1.6, 0.6, uBloodDry), bw); wrap = mix(wrap, 0.1, bw); sss *= 1.0 - bw;
    }
  }
  // key light: ceiling spot with a soft shadow
  vec3 toL = uLightPos - vWP; float ld = length(toL); vec3 L = toL / ld;
  float spot = smoothstep(0.30, 0.78, dot(-L, uLightDir));
  float sh = shadowAt(vWP, n);
  float att = uLightK * 2.3 / (1.0 + 0.10 * ld * ld) * spot;
  vec3 keyCol = vec3(1.0, 0.955, 0.90);
  float nl = dot(n, L), dif = max((nl + wrap) / (1.0 + wrap), 0.0);
  vec3 col = base * keyCol * dif * att * sh;
  if (sss > 0.0) { float t = smoothstep(-0.35, 0.15, nl) * (1.0 - smoothstep(0.15, 0.65, nl)); col += base * (uPattern == 8 ? vec3(0.55, 0.6, 1.0) : vec3(0.95, 0.30, 0.18)) * t * att * sh * 0.55 * sss; }
  // panel lights (no shadow): the other two ceiling fixtures
  for (int i = 0; i < 2; i++) {
    vec3 lp = i == 0 ? vec3(-1.5, 2.95, -0.8) : vec3(-1.2, 2.95, 1.7);
    vec3 d = lp - vWP; float dd = length(d); vec3 l2 = d / dd; float nl2 = max((dot(n, l2) + wrap) / (1.0 + wrap), 0.0);
    col += base * vec3(0.9, 0.95, 1.0) * nl2 * 1.1 / (1.0 + 0.18 * dd * dd);
  }
  // fill: neutral sky/ground ambient (bounce off a light floor), occlusion near the floor, in room corners and under the bed
  float hh = n.y * 0.5 + 0.5;
  vec3 amb = mix(vec3(0.24, 0.23, 0.22), vec3(0.47, 0.49, 0.52), hh);
  float corner = smoothstep(0.0, 0.45, min(min(vWP.x + 3.0, 1.95 - vWP.x), min(vWP.z + 2.6, 3.7 - vWP.z)));
  float underBed = 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.7, vWP.y)) * (1.0 - smoothstep(0.25, 0.75, max(abs(vWP.x + 0.1) - 0.95, abs(vWP.z) - 0.25)));
  float ao = mix(0.5, 1.0, smoothstep(0.0, 0.55, vWP.y)) * mix(0.72, 1.0, hh) * mix(0.62, 1.0, corner) * underBed;
  col += base * amb * ao * 0.58;
  col += base * vec3(0.55, 0.65, 0.8) * max(dot(n, normalize(vec3(-0.6, 0.25, 0.7))), 0.0) * 0.16;
  // specular (GGX)
  vec3 H = normalize(L + V); float a = rough * rough, a2 = a * a, nh = max(dot(n, H), 0.0), nv = max(dot(n, V), 0.001), lh = max(dot(L, H), 0.0);
  float D = a2 / (PI * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  float F = f0 + (1.0 - f0) * pow(1.0 - lh, 5.0);
  float spec = D * F * 0.25 / max(lh * lh, 0.12) * max(nl, 0.0) * (uSpec * 2.6 + 0.25) * spMul;
  col += keyCol * spec * att * sh;
  float fr = pow(1.0 - nv, 5.0);
  col += (vec3(0.5, 0.6, 0.7) * (0.04 + uSpec * 0.5) * fr + (gloss > 0.5 ? vec3(0.35, 0.40, 0.42) * fr * (1.0 - rough) : vec3(0.0))) * ao;   // environment sheen at grazing angles
  if (uPattern == 3 || uPattern == 7) col += vec3(0.9, 0.55, 0.45) * pow(1.0 - nv, 3.0) * 0.07 * base;   // soft rim: blood-warm scatter at silhouettes
  col += em;
  // gentle depth haze toward the room colour
  col = mix(col, vec3(0.07, 0.09, 0.11), clamp((dist - 5.0) * 0.04, 0.0, 0.35));
  if (uDirect == 1) col = pow(aces(col * 0.8), vec3(1.0 / 2.2));
  o = vec4(col, uAlpha * (uAlphaCut < 0.0 ? min(1.0, texA / -uAlphaCut) : 1.0));   // negative cut -k: blended, and already solid where the texture's alpha reaches k
}`;

const VS_TEX = `#version 300 es
in vec3 aPos; in vec2 aUV;
uniform mat4 uModel; uniform mat4 uVP;
out vec2 vUV;
void main(){ vUV = aUV; gl_Position = uVP * uModel * vec4(aPos, 1.0); }`;
const FS_TEX = `#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uTex; uniform float uGlow; uniform int uDirect;
out vec4 o;
void main(){ vec4 t = texture(uTex, vUV); vec3 c = pow(t.rgb, vec3(2.2)) * uGlow * 1.7; if (uDirect == 1) c = pow(c / (1.0 + c), vec3(1.0 / 2.2)); o = vec4(c, 1.0); }`;

const VS_FS = `#version 300 es
out vec2 vUV; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const FS_BRIGHT = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uTex; out vec4 o;
void main(){ vec3 c = vec3(0.0); vec2 t = 1.0 / vec2(textureSize(uTex, 0));
  for (int i = 0; i < 4; i++) { vec2 d = vec2(float(i & 1) - 0.5, float(i >> 1) - 0.5) * 2.0 * t; c += texture(uTex, vUV + d).rgb; } c *= 0.25;
  float l = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(1.4, 3.2, l), 1.0); }`;
const FS_BLUR = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uTex; uniform vec2 uDir; out vec4 o;
void main(){ vec2 t = uDir / vec2(textureSize(uTex, 0)); vec3 c = texture(uTex, vUV).rgb * 0.2270270;
  c += (texture(uTex, vUV + t * 1.3846).rgb + texture(uTex, vUV - t * 1.3846).rgb) * 0.3162162;
  c += (texture(uTex, vUV + t * 3.2308).rgb + texture(uTex, vUV - t * 3.2308).rgb) * 0.0702703; o = vec4(c, 1.0); }`;
const FS_COMP = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uScene; uniform sampler2D uBloom1; uniform sampler2D uBloom2; uniform float uTime; out vec4 o;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 px = 1.0 / vec2(textureSize(uScene, 0));
  vec3 c = texture(uScene, vUV).rgb;
  vec3 bl = (texture(uBloom1, vUV).rgb * 0.55 + texture(uBloom2, vUV).rgb * 0.75);
  vec3 nb = (texture(uScene, vUV + vec2(px.x, 0.0)).rgb + texture(uScene, vUV - vec2(px.x, 0.0)).rgb + texture(uScene, vUV + vec2(0.0, px.y)).rgb + texture(uScene, vUV - vec2(0.0, px.y)).rgb) * 0.25;
  c += (c - nb) * 0.18;                                   // light unsharp mask (strong sharpening reads as CG)
  c += bl * 0.35;
  vec2 q = vUV - 0.5; float vig = 1.0 - dot(q, q) * 0.6; c *= vig;
  c = aces(c * 0.92);
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.94);   // slightly muted, like a real clinical photograph
  c = c * vec3(1.0, 0.995, 0.975) + vec3(0.004, 0.005, 0.008); // neutral-warm grade, lifted blacks
  c = pow(c, vec3(1.0 / 2.2));
  float n = fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453); c += (n - 0.5) / 255.0;
  o = vec4(c, 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
  return s;
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aNorm'); gl.bindAttribLocation(p, 2, 'aW'); gl.bindAttribLocation(p, 3, 'aTint'); gl.bindAttribLocation(p, 4, 'aUV'); for (let i = 0; i < 4; i++) gl.bindAttribLocation(p, 5 + i, 'aF' + i); gl.bindAttribLocation(p, 9, 'aJ'); gl.bindAttribLocation(p, 10, 'aG');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
  return p;
}
const uniforms = (gl, p, names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(p, n)]));

// picture quality steps, best first: pixel density cap, the HDR pipeline (4x MSAA, bloom, tone mapping), how often the shadow map is redrawn
const T4 = new Float32Array(4);
const QUALITY = [
  { dpr: 2, post: true, shadowEvery: 1 }, { dpr: 1.5, post: true, shadowEvery: 1 }, { dpr: 1.25, post: true, shadowEvery: 2 },
  { dpr: 1, post: true, shadowEvery: 2 }, { dpr: 1, post: false, shadowEvery: 3 }, { dpr: 1, post: false, shadowEvery: 6 },   // never under one pixel per CSS pixel: a blocky picture is worse than a slower one
];
export const PHONE_TIER = 1;   // where touch screens start: phones have 2-3x pixel density and a smaller GPU; pace() steps down if that is too much

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, stencil: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    this.gl = gl; this.canvas = canvas;
    // Asking the canvas how big it is on screen makes the browser lay the whole page out. Every frame, on a phone with a
    // busy interface, that costs more than the drawing, so the box is watched and measured only when it really changes.
    this.cssW = canvas.clientWidth || 0; this.cssH = canvas.clientHeight || 0; this._boxed = true;
    this._ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { this._boxed = true; }) : null;
    this._ro?.observe(canvas);
    this.prog = program(gl, VS, FS); this.progShadow = program(gl, VS_SHADOW, FS_SHADOW); this.progTex = program(gl, VS_TEX, FS_TEX);
    this.u = uniforms(gl, this.prog, ['uModel', 'uVP', 'uBreath', 'uCompress', 'uColor', 'uEmissive', 'uSpec', 'uAlpha', 'uPattern', 'uEye', 'uLightPos', 'uLightDir', 'uLightK', 'uLightVP', 'uShadow', 'uDirect', 'uAlbedo', 'uNormalMap', 'uTexMode', 'uAlphaCut', 'uInflate', 'uCompDir', 'uBAxes', 'uBRef', 'uCloth', 'uFace', 'uStuck', 'uCpr', 'uCprRef', 'uCompPt', 'uTremor', 'uTime', 'uSkinA', 'uSkinB', 'uMouth', 'uPupil', 'uBloodA', 'uBloodB', 'uBloodDry', 'uMove', 'uMove2', 'uArm', 'uArmD', 'uArmK', 'uLeg', 'uBend', 'uHoseA', 'uHoseB', 'uHoseC', 'uFlex', 'uFlex2', 'uFlex3']);
    this.us = uniforms(gl, this.progShadow, ['uModel', 'uVP', 'uBreath', 'uBAxes', 'uBRef', 'uCloth', 'uFace', 'uStuck', 'uCpr', 'uCprRef', 'uCompPt', 'uTremor', 'uTime', 'uSkinA', 'uSkinB', 'uMouth', 'uMove', 'uMove2', 'uArm', 'uArmD', 'uArmK', 'uLeg', 'uBend', 'uHoseA', 'uHoseB', 'uHoseC', 'uFlex', 'uFlex2', 'uFlex3', 'uCompress', 'uInflate', 'uCompDir']);
    this.ut = uniforms(gl, this.progTex, ['uModel', 'uVP', 'uTex', 'uGlow', 'uDirect']);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.clear = [0.05, 0.06, 0.08];
    this.vp = mat4.identity(); this.eye = [0, 2, 4];
    this.lightPos = [0, 2.6, 0]; this.lightTarget = [0, 0.8, 0.1]; this.lightK = 1.6;
    this.quad = this._quad(); this.mode = 'main'; this.frame = 0;
    this._initShadow(); this._initPost();
    this._uc = new Map(); this._cur = null;
    this.tier = 0; this.setTier(0); this._pace = { ema: 16, slow: 0, fast: 0, block: -1, blockUntil: 0 };
  }
  // iPhone Safari pays dearly for each WebGL call; most uniforms are the same from one draw to the next, so a value already set is not sent again
  _use(p) { if (this._cur !== p) { this.gl.useProgram(p); this._cur = p; } }
  _f(l, v) { const c = this._uc; if (c.get(l) !== v) { c.set(l, v); this.gl.uniform1f(l, v); } }
  _i(l, v) { const c = this._uc; if (c.get(l) !== v) { c.set(l, v); this.gl.uniform1i(l, v); } }
  _v(l, a, n) {   // n floats from array a (3, 4 or 9 for a mat3)
    const c = this._uc; let k = c.get(l), same = !!k;
    if (k) { for (let i = 0; i < n; i++) if (k[i] !== a[i]) { same = false; k[i] = a[i]; } } else { k = new Float32Array(n); for (let i = 0; i < n; i++) k[i] = a[i]; c.set(l, k); }
    if (same) return; const gl = this.gl; if (n === 3) gl.uniform3fv(l, k); else if (n === 4) gl.uniform4fv(l, k); else gl.uniformMatrix3fv(l, false, k);
  }
  _v3(l, a) { this._v(l, a, 3); } _v4(l, a) { this._v(l, a, 4); } _m3(l, a) { this._v(l, a, 9); }
  _4(l, a, b, c2, d) { T4[0] = a; T4[1] = b; T4[2] = c2; T4[3] = d; this._v(l, T4, 4); }
  /** Picture quality, lowered while frames come too slowly (phones) and raised again when there is room. */
  setTier(i) {
    this.tier = Math.max(0, Math.min(QUALITY.length - 1, i)); this.q = QUALITY[this.tier]; this._shN = 0;
  }
  /** Called once per frame with the time since the last one (ms). Under ~26 frames/s for over a second (pauses over 120 ms ignored): one step down.
   *  Over ~45 frames/s for 5 s: one step up, but not back to a step that was too slow in the last minute. */
  pace(ms, now) {
    const P = this._pace;
    P.long = ms > 120 ? (P.long || 0) + 1 : 0; if (P.long && P.long <= 4) return false;   // a few long frames in a row are a pause (loading the patient, compiling, the tab coming back), not the picture's cost
    P.ema += (Math.min(ms, 250) - P.ema) * 0.1;
    if (P.ema > 38) { P.slow += ms; P.fast = 0; } else if (P.ema < 22) { P.fast += ms; P.slow = 0; } else { P.slow = 0; P.fast = 0; }
    if (P.slow > 1200 && this.tier < QUALITY.length - 1) { P.block = this.tier; P.blockUntil = now + 60000; this.setTier(this.tier + 1); P.slow = 0; P.ema = 30; return true; }
    if (P.fast > 5000 && this.tier > 0 && (this.tier - 1 !== P.block || now > P.blockUntil)) { this.setTier(this.tier - 1); P.fast = 0; return true; }
    return false;
  }
  _initShadow() {
    const gl = this.gl, S = 2048;
    try {
      this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      this.shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      this.shOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; this.shSize = S;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    } catch { this.shOk = false; }
    this.lightVP = mat4.identity();
  }
  _initPost() {
    const gl = this.gl;
    this.floatOk = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    this.post = null;
    if (!this.floatOk) return;
    try {
      this.pBright = program(gl, VS_FS, FS_BRIGHT); this.pBlur = program(gl, VS_FS, FS_BLUR); this.pComp = program(gl, VS_FS, FS_COMP);
      this.ub = uniforms(gl, this.pBright, ['uTex']); this.ubl = uniforms(gl, this.pBlur, ['uTex', 'uDir']); this.uc = uniforms(gl, this.pComp, ['uScene', 'uBloom1', 'uBloom2', 'uTime']);
      this.emptyVao = gl.createVertexArray();
      this.post = { w: 0, h: 0 };
    } catch (e) { this.post = null; console.warn('post-processing disabled:', e && e.message); }
  }
  _tex(w, h) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }
  _sizePost(w, h) {
    const gl = this.gl, P = this.post; if (!P || (P.w === w && P.h === h)) return;
    for (const k of ['scene', 'a1', 'b1', 'a2', 'b2']) if (P[k]) { gl.deleteTexture(P[k].t); gl.deleteFramebuffer(P[k].f); }
    if (P.msFbo) { gl.deleteFramebuffer(P.msFbo); gl.deleteRenderbuffer(P.msColor); gl.deleteRenderbuffer(P.msDepth); }
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    P.msFbo = gl.createFramebuffer(); P.msColor = gl.createRenderbuffer(); P.msDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, P.msColor); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, P.msDepth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.msFbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, P.msColor); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, P.msDepth);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    P.scene = this._tex(w, h); P.a1 = this._tex(Math.max(2, w >> 2), Math.max(2, h >> 2)); P.b1 = this._tex(Math.max(2, w >> 2), Math.max(2, h >> 2));
    P.a2 = this._tex(Math.max(2, w >> 3), Math.max(2, h >> 3)); P.b2 = this._tex(Math.max(2, w >> 3), Math.max(2, h >> 3));
    P.w = w; P.h = h; P.ok = ok && [P.scene, P.a1, P.b1, P.a2, P.b2].every(x => { gl.bindFramebuffer(gl.FRAMEBUFFER, x.f); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  upload(mesh) {
    const gl = this.gl, vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
    const mk = (data, loc, size) => {
      const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    mk(mesh.pos, 0, 3); mk(mesh.nrm, 1, 3); mk(mesh.w, 2, 2);
    if (mesh.tint) mk(mesh.tint, 3, 3); else gl.disableVertexAttribArray(3);
    if (mesh.uv) mk(mesh.uv, 4, 2); else gl.disableVertexAttribArray(4);
    for (let i = 0; i < 4; i++) { const d = i || !mesh.skin ? mesh.face?.[i] : mesh.skin; if (d) mk(d, 5 + i, 3); else { gl.disableVertexAttribArray(5 + i); gl.vertexAttrib3f(5 + i, 0, 0, 0); } }   // face expression deltas (patient)
    if (mesh.jw) mk(mesh.jw, 9, 3); else { gl.disableVertexAttribArray(9); gl.vertexAttrib3f(9, 0, 0, 0); }   // joint weights (waking movements)
    if (mesh.jg) mk(mesh.jg, 10, 3); else { gl.disableVertexAttribArray(10); gl.vertexAttrib3f(10, 0, 0, 0); }   // and how the arm's changes along the skin
    const ib = gl.createBuffer(); bufs.push(ib); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, bufs, count: mesh.idx.length, ref: mesh, hasTint: !!mesh.tint, hasUV: !!mesh.uv, stuck: !!mesh.skin };
  }
  /** Frees a mesh for good: its buffers too, or every patient seen stays on the graphics card (an iPhone then takes the 3D context back). */
  release(gm) {
    if (!gm?.vao) return; const gl = this.gl;
    gl.deleteVertexArray(gm.vao); for (const b of gm.bufs || []) gl.deleteBuffer(b); gm.vao = null; gm.bufs = [];
  }
  _quad() {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const pos = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
    const uv = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);
    const mk = (d, loc, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
    mk(pos, gl.getAttribLocation(this.progTex, 'aPos'), 3); mk(uv, gl.getAttribLocation(this.progTex, 'aUV'), 2);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: 6 };
  }
  createTexture(canvas2d) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas2d);
    return t;
  }
  /** Texture from a decoded image (ImageBitmap), with mipmaps and anisotropic filtering when available. */
  imageTexture(img) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  updateTexture(t, canvas2d) { if (this.mode === 'shadow') return; const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas2d); }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr), c = this.canvas;
    if (!this._ro || this._boxed) { this._boxed = false; this.cssW = c.clientWidth; this.cssH = c.clientHeight; }   // only when the box changed: see the constructor
    const w = Math.max(2, Math.floor(this.cssW * dpr)), h = Math.max(2, Math.floor(this.cssH * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.w = w; this.h = h; this.aspect = w / h;
  }

  // ---- shadow pass: scene.draw() is run once in 'shadow' mode (casters only), then again for the picture
  beginShadow() {
    if (!this.shOk || (this._shN++ % this.q.shadowEvery !== 0)) { this.mode = 'skip'; return; }   // lower steps redraw the shadow map every 2nd-4th frame (the light never moves)
    const gl = this.gl; this.mode = 'shadow';
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.viewport(0, 0, this.shSize, this.shSize);
    gl.colorMask(false, false, false, false); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.0, 4.0);
    const proj = mat4.perspective(1.25, 1, 0.6, 9), view = mat4.lookAt(this.lightPos, this.lightTarget, [0, 0, 1]);
    this.lightVP = mat4.multiply(proj, view);
    this._use(this.progShadow); gl.uniformMatrix4fv(this.us.uVP, false, this.lightVP);
  }
  endShadow() {
    const gl = this.gl;
    if (this.mode === 'shadow') { gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    this.mode = 'main';
  }

  begin(camera) {
    const gl = this.gl; this.resize(); this.mode = 'main';
    const P = this.post; let target = null;
    if (P && this.q.post) { this._sizePost(this.w, this.h); if (P.ok) { target = P.msFbo; this.postActive = true; } else this.postActive = false; } else this.postActive = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(...this.clear.map(v => Math.pow(v, 2.2)), 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let proj = mat4.perspective(camera.fov || 0.9, this.aspect, 0.05, 80);
    if (this.shiftX || this.shiftY) proj = mat4.multiply(mat4.translation(this.shiftX || 0, this.shiftY || 0, 0), proj);   // lens shift: centre the picture in the space left free by the side panels
    const view = mat4.lookAt(camera.eye, camera.target, [0, 1, 0]);
    this.vp = mat4.multiply(proj, view); this.invVP = mat4.invert(this.vp); this.eye = camera.eye;
    this._use(this.prog);
    gl.uniformMatrix4fv(this.u.uVP, false, this.vp);
    gl.uniform3fv(this.u.uEye, this.eye); gl.uniform3fv(this.u.uLightPos, this.lightPos); gl.uniform1f(this.u.uLightK, this.lightK);
    const ld = vec3.norm(vec3.sub(this.lightTarget, this.lightPos)); gl.uniform3fv(this.u.uLightDir, ld);
    gl.uniformMatrix4fv(this.u.uLightVP, false, this.lightVP); gl.uniform1i(this.u.uDirect, this.postActive ? 0 : 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shOk ? this.shTex : null); gl.uniform1i(this.u.uShadow, 1); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(this.u.uAlbedo, 2); gl.uniform1i(this.u.uNormalMap, 3);
  }
  /** Resolve the HDR target, build the bloom chain and write the tone-mapped picture to the canvas. */
  end() {
    const gl = this.gl, P = this.post; if (!this.postActive) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, P.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.scene.f);
    gl.blitFramebuffer(0, 0, P.w, P.h, 0, 0, P.w, P.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.emptyVao); this._cur = null;
    const pass = (prog, dst, bind) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : P.w, dst ? dst.h : P.h); gl.useProgram(prog); bind(); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const tex = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
    pass(this.pBright, P.a1, () => { tex(0, P.scene.t); gl.uniform1i(this.ub.uTex, 0); });
    pass(this.pBlur, P.b1, () => { tex(0, P.a1.t); gl.uniform1i(this.ubl.uTex, 0); gl.uniform2f(this.ubl.uDir, 1, 0); });
    pass(this.pBlur, P.a1, () => { tex(0, P.b1.t); gl.uniform1i(this.ubl.uTex, 0); gl.uniform2f(this.ubl.uDir, 0, 1); });
    pass(this.pBright, P.a2, () => { tex(0, P.a1.t); gl.uniform1i(this.ub.uTex, 0); });
    for (let i = 0; i < 2; i++) {
      pass(this.pBlur, P.b2, () => { tex(0, P.a2.t); gl.uniform1i(this.ubl.uTex, 0); gl.uniform2f(this.ubl.uDir, 1.6, 0); });
      pass(this.pBlur, P.a2, () => { tex(0, P.b2.t); gl.uniform1i(this.ubl.uTex, 0); gl.uniform2f(this.ubl.uDir, 0, 1.6); });
    }
    pass(this.pComp, null, () => { tex(0, P.scene.t); tex(1, P.a1.t); tex(2, P.a2.t); gl.uniform1i(this.uc.uScene, 0); gl.uniform1i(this.uc.uBloom1, 1); gl.uniform1i(this.uc.uBloom2, 2); gl.uniform1f(this.uc.uTime, (this.frame++ % 997) * 0.37); });
    gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }

  /** breathing uniforms: o.breath = [left chest, right chest, abdomen] in metres (or one number for all), o.bFrame = breathFrame();
   *  o.fall: how far a cloth has fallen to its second shape (mesh.face[1]) */
  _breath(u, o, stuck = false) {
    const gl = this.gl, b = o.breath || 0, f = o.bFrame || BFRAME0;
    this._4(u.uBreath, Array.isArray(b) ? b[0] : b, Array.isArray(b) ? b[1] : b, Array.isArray(b) ? b[2] : b, 0);
    this._m3(u.uBAxes, f.axes); this._v3(u.uBRef, f.ref); this._f(u.uCloth, o.cloth ? 1 : 0); const fw = o.fall != null ? (FALL[1] = o.fall, FALL) : stuck ? FACE0 : o.face || FACE0; this._f(u.uStuck, stuck ? 1 : 0); this._4(u.uFace, fw[0], fw[1], fw[2], fw[3]);
    const cp = o.cpr || CPR0; this._4(u.uCpr, cp[0], cp[1], cp[2], cp[3]); this._v4(u.uCprRef, f.cprRef || CPRREF0); this._v3(u.uCompPt, f.compPt || COMPPT0); const tr = o.tremor || CPR0; this._4(u.uTremor, tr[0], tr[1], tr[2], tr[3]); this._f(u.uTime, o.time || 0);
    const mv = o.move; this._v4(u.uMove, mv?.move || CPR0); this._v4(u.uMove2, mv?.move2 || CPR0); this._v4(u.uArm, f.arm || CPR0); this._v4(u.uArmD, f.armD || CPR0); this._v3(u.uArmK, f.armK || CPR0); this._v4(u.uLeg, f.leg || CPR0);   // waking movements
    this._v4(u.uBend, (o.bend !== false && this.bend) || CPR0);
    const h = o.hose; if (h) { this._4(u.uHoseA, h.a[0], h.a[1], h.a[2], h.r); this._4(u.uHoseB, h.b[0], h.b[1], h.b[2], h.rings || 0); this._v3(u.uHoseC, h.c); } else this._v4(u.uHoseA, CPR0);   // a tube along a curve (hose.js)
    this._v4(u.uFlex, o.flex?.a || CPR0); this._v4(u.uFlex2, o.flex?.b || CPR0); this._v4(u.uFlex3, o.flex?.c || CPR0);   // a rescuer bending at the hips and neck   // head of the bed raised (the scene sets this.bend around the bed and the patient)
    const ka = o.skinA || CPR0, kb = o.skinB || CPR0; this._4(u.uSkinA, ka[0], ka[1], ka[2], ka[3]); this._4(u.uSkinB, kb[0], kb[1], kb[2], kb[3]); this._v3(u.uMouth, f.mouth || COMPPT0);
  }

  /** opts: color, emissive, spec, alpha, pattern, breath, bFrame, compress, noShadow */
  draw(gm, model, o = {}) {
    const gl = this.gl;
    if (this.mode === 'skip') return;
    if (this.mode === 'shadow') {
      if ((o.alpha ?? 1) < 0.9 || o.noShadow || (o.pattern || 0) === 1 || (o.pattern || 0) === 2) return;
      gl.uniformMatrix4fv(this.us.uModel, false, model); this._breath(this.us, o, gm.stuck); this._f(this.us.uCompress, o.compress || 0); this._f(this.us.uInflate, o.inflate || 0); this._v3(this.us.uCompDir, o.compDir || [0, 0, 1]);
      gl.bindVertexArray(gm.vao); gl.drawElements(gl.TRIANGLES, gm.count, gl.UNSIGNED_INT, 0); return;
    }
    this._use(this.prog);
    gl.uniformMatrix4fv(this.u.uModel, false, model);
    this._v3(this.u.uColor, o.color || [0.7, 0.7, 0.7]);
    this._v3(this.u.uEmissive, o.emissive || [0, 0, 0]);
    this._f(this.u.uSpec, o.spec ?? 0.15);
    this._f(this.u.uAlpha, o.alpha ?? 1);
    this._i(this.u.uPattern, o.pattern || 0); this._f(this.u.uPupil, o.pupil ?? 4);
    { const b = o.blood; this._v4(this.u.uBloodA, b?.a || NOBLOOD); this._v4(this.u.uBloodB, b?.b || NOBLOOD); this._f(this.u.uBloodDry, b?.dry || 0); }
    this._breath(this.u, o, gm.stuck);
    this._f(this.u.uCompress, o.compress || 0);
    this._f(this.u.uInflate, o.inflate || 0); this._v3(this.u.uCompDir, o.compDir || [0, 0, 1]);
    const tm = o.albedo ? (o.normalMap ? 2 : 1) : 0;
    this._i(this.u.uTexMode, tm); this._f(this.u.uAlphaCut, o.alphaCut ?? 0);
    if (tm) {
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, o.albedo); this._i(this.u.uAlbedo, 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, o.normalMap || o.albedo); this._i(this.u.uNormalMap, 3);
      gl.activeTexture(gl.TEXTURE0);
    }
    if (o.cull === false) gl.disable(gl.CULL_FACE);
    if (o.depthWrite === false) gl.depthMask(false);
    gl.bindVertexArray(gm.vao);
    if (!gm.hasTint) gl.vertexAttrib3f(3, 1, 1, 1);
    if (!gm.hasUV) gl.vertexAttrib2f(4, 0, 0);
    gl.drawElements(gl.TRIANGLES, gm.count, gl.UNSIGNED_INT, 0);
    if (o.cull === false) gl.enable(gl.CULL_FACE);
    if (o.depthWrite === false) gl.depthMask(true);
  }
  /** Retained for compatibility: shadows now come from the shadow map. */
  drawShadow() {}
  clearStencil() {}
  drawQuad(tex, model, glow = 1) {
    const gl = this.gl; if (this.mode !== 'main') return;
    this._use(this.progTex);
    gl.uniformMatrix4fv(this.ut.uModel, false, model); gl.uniformMatrix4fv(this.ut.uVP, false, this.vp);
    gl.uniform1f(this.ut.uGlow, glow); gl.uniform1i(this.ut.uDirect, this.postActive ? 0 : 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(this.ut.uTex, 0);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -8);        // decal: wins the depth test against the surface it is painted on
    gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  rayFromClient(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const nx = ((clientX - r.left) / r.width) * 2 - 1, ny = -(((clientY - r.top) / r.height) * 2 - 1);
    return screenRay(this.invVP, nx, ny);
  }
}
export { mat4, vec3 };
