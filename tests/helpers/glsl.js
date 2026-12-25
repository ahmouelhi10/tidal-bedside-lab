// Runs a function of the vertex shader in Node, from the shader's own text. Several modules repeat the shader's maths in JavaScript
// (where a hose leaves something the shader has moved, for instance); with this a test can ask both the same question instead of
// comparing constants by eye. Only the part of GLSL those functions use: float, vec2-4 and mat3 values, declarations,
// assignments, if/else, return, inout and out parameters.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = readFileSync(fileURLToPath(new URL('../../src/web/gl/renderer.js', import.meta.url)), 'utf8').replace(/\/\/[^\n]*/g, '');
const TYPES = new Set(['float', 'int', 'bool', 'vec2', 'vec3', 'vec4', 'mat3', 'void']), isV = Array.isArray;
const zip = (a, b, f) => (isV(a) ? a.map((x, i) => zip(x, isV(b) ? b[i] : b, f)) : isV(b) ? b.map(y => zip(a, y, f)) : f(a, b)), each = (a, f) => (isV(a) ? a.map(x => each(x, f)) : f(a));
const smooth = (lo, hi, x) => { const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); }, dot = (a, b) => (isV(a) ? a.reduce((s, x, i) => s + x * b[i], 0) : a * b), len = (a) => Math.sqrt(dot(a, a));
const vec = (n) => (...a) => { const f = a.flat(); return f.length === 1 ? new Array(n).fill(f[0]) : f.slice(0, n); };
const LIB = {
  float: Number, int: Math.trunc, vec2: vec(2), vec3: vec(3), vec4: vec(4), dot, length: len, normalize: (a) => { const l = len(a); return a.map(x => x / l); },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix: (a, b, k) => zip(a, zip(b, a, (y, x) => (y - x) * k), (x, d) => x + d),
  smoothstep: (a, b, x) => each(x, v => smooth(a, b, v)), step: (e, x) => each(x, v => (v < e ? 0 : 1)), clamp: (x, a, b) => each(x, v => Math.max(a, Math.min(b, v))), min: (a, b) => zip(a, b, Math.min), max: (a, b) => zip(a, b, Math.max),
  ...Object.fromEntries(['sin', 'cos', 'exp', 'sqrt', 'abs', 'floor', 'sign'].map(k => [k, (a) => each(a, Math[k])])), fract: (a) => each(a, x => x - Math.floor(x)), pow: (a, b) => zip(a, b, Math.pow),
};
const OPS = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/']];
const eq = (a, b) => (isV(a) ? a.every((x, i) => eq(x, b[i])) : a === b);
const DO = { '+': (a, b) => zip(a, b, (x, y) => x + y), '-': (a, b) => zip(a, b, (x, y) => x - y), '*': (a, b) => zip(a, b, (x, y) => x * y), '/': (a, b) => zip(a, b, (x, y) => x / y), '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b, '==': eq, '!=': (a, b) => !eq(a, b) };
const SW = { x: 0, y: 1, z: 2, w: 3, r: 0, g: 1, b: 2, a: 3 };

function find(name) {
  const m = new RegExp(`\\b(float|vec2|vec3|vec4|void)\\s+${name}\\s*\\(([^)]*)\\)\\s*\\{`).exec(SRC); if (!m) throw new Error(`${name} is not in the shader`);
  let i = m.index + m[0].length, depth = 1; const from = i; while (depth) { const c = SRC[i++]; if (c === '{') depth++; else if (c === '}') depth--; }
  const params = m[2].split(',').map(p => p.trim().split(/\s+/)).filter(p => p[0]).map(p => ({ name: p.at(-1), out: p[0] === 'inout' || p[0] === 'out' }));
  return { params, tok: SRC.slice(from, i - 1).match(/\d+\.\d*(?:e-?\d+)?|\.\d+|\d+(?:e-?\d+)?|[A-Za-z_]\w*|&&|\|\||[<>=!+\-*/]=|[^\s]/g) };
}

/** glsl(name, uniforms): the shader's function as a JavaScript one. inout parameters are given as { v: value } and changed in place. */
export function glsl(name, uniforms = {}) {
  const { params, tok } = find(name);
  return (...args) => {
    const env = Object.create(uniforms); params.forEach((p, i) => { const a = args[i]; env[p.name] = p.out ? a.v ?? [0, 0, 0] : a; });
    let i = 0, ret, done = false, live = true;                                    // live: false while reading past a branch not taken
    const eat = (t) => { if (tok[i] !== t) throw new Error(`${name}: expected ${t}, got ${tok.slice(i, i + 6).join(' ')}`); i++; };
    const get = (r) => (r.sw ? (r.sw.length === 1 ? env[r.id][SW[r.sw]] : [...r.sw].map(c => env[r.id][SW[c]])) : env[r.id]);
    const set = (r, v) => { if (!live) return; if (r.sw) { const w = env[r.id].slice(); [...r.sw].forEach((c, k) => { w[SW[c]] = r.sw.length === 1 ? v : v[k]; }); env[r.id] = w; } else env[r.id] = v; };
    const atom = () => {                                                         // returns { v } and, for a variable or part of one, { ref }
      const t = tok[i++]; let r;
      if (t === '(') { r = { v: expr() }; eat(')'); } else if (t === '-') return { v: live ? each(atom().v, x => -x) : (atom(), 0) }; else if (t === '!') return { v: !atom().v }; else if (/^[\d.]/.test(t)) r = { v: parseFloat(t) };
      else if (tok[i] === '(') {
        i++; const a = []; while (tok[i] !== ')') { const s = i, x = expr(); a.push({ v: x, ref: /^[A-Za-z_]\w*$/.test(tok[s]) && (i === s + 1 || (i === s + 3 && tok[s + 1] === '.')) ? { id: tok[s], sw: i === s + 3 ? tok[s + 2] : null } : null }); if (tok[i] === ',') i++; } i++;
        if (!live) r = { v: 0 };
        else if (uniforms[t]) r = { v: uniforms[t](...a.map(x => x.v)) };
        else if (LIB[t]) r = { v: LIB[t](...a.map(x => x.v)) };
        else { const f = glsl(t, uniforms), ps = find(t).params, box = a.map((x, k) => (ps[k].out ? { v: x.v } : x.v)); r = { v: f(...box) }; ps.forEach((p, k) => { if (p.out) set(a[k].ref, box[k].v); }); }
      } else { if (live && !(t in env)) throw new Error(`${name}: ${t} has no value`); r = { v: env[t], ref: { id: t, sw: null } }; }
      for (;;) {
        if (tok[i] === '.') { const sw = tok[i + 1]; i += 2; r = { v: live ? (sw.length === 1 ? r.v[SW[sw]] : [...sw].map(c => r.v[SW[c]])) : 0, ref: r.ref && !r.ref.sw ? { id: r.ref.id, sw } : null }; }
        else if (tok[i] === '[') { i++; const k = expr(); eat(']'); r = { v: live ? r.v[k] : 0 }; } else return r;
      }
    };
    const bin = (lv) => { if (lv === OPS.length) return atom().v; let a = bin(lv + 1); while (OPS[lv].includes(tok[i])) { const op = tok[i++]; if (op === '||' || op === '&&') { const was = live, skip = op === '||' ? a : !a; if (skip) live = false; const b = bin(lv + 1); live = was; if (!skip) a = b; } else { const b = bin(lv + 1); if (live) a = DO[op](a, b); } } return a; };
    const expr = () => { const c = bin(0); if (tok[i] !== '?') return c; i++; const was = live; live = was && !!c; const a = expr(); eat(':'); live = was && !c; const b = expr(); live = was; return c ? a : b; };
    const stmt = () => {
      if (tok[i] === '{') { i++; while (tok[i] !== '}') stmt(); i++; return; }
      if (tok[i] === 'if') { i++; eat('('); const c = expr(), was = live; eat(')'); live = was && !!c && !done; stmt(); live = was && !c && !done; if (tok[i] === 'else') { i++; stmt(); } live = was && !done; return; }
      if (tok[i] === 'return') { i++; const v = expr(); eat(';'); if (live) { ret = v; done = true; live = false; } return; }
      if (TYPES.has(tok[i]) && tok[i + 1] !== '(') { i++; do { if (tok[i] === ',') i++; const id = tok[i++]; let v = 0; if (tok[i] === '=') { i++; v = expr(); } if (live) env[id] = v; } while (tok[i] === ','); eat(';'); return; }
      const { ref, v } = atom(), op = tok[i]; if (op === ';') { i++; return; } i++; const x = expr(); eat(';'); if (live) set(ref, op === '=' ? x : DO[op[0]](v, x));
    };
    while (i < tok.length) stmt();
    params.forEach((p, k) => { if (p.out) args[k].v = env[p.name]; }); return ret;
  };
}
/** the axes of a body frame (breathing.js) as the mat3 the shader sees */
export const axes = (a) => [a.slice(0, 3), a.slice(3, 6), a.slice(6, 9)];
