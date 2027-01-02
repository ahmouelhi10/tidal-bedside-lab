// The client's modules fit together. `node --check` reads one file at a time, so it cannot see an import of a name that the other
// file no longer exports (the page then does not start at all), nor a local variable that hides an imported one (the page starts,
// and the call goes to the wrong function). The browser finds both, but only on the screen that happens to run that line.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src'), WEB = path.join(SRC, 'web');
const files = ['web', 'engine', 'server'].flatMap(d => fs.readdirSync(path.join(SRC, d), { recursive: true }).filter(f => f.endsWith('.js')).map(f => path.join(SRC, d, f)));
const text = new Map(files.map(f => [f, fs.readFileSync(f, 'utf8')])), name = (f) => path.relative(SRC, f).replaceAll('\\', '/');
/** Comments and the text of strings taken out, so that a word in a sentence is never read as code. */
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''");
/** Where an import leads. The server serves src/web at / and src/engine at /engine/, and a path cannot climb above /. */
function target(from, spec) {
  if (spec.startsWith('node:')) return null;
  if (spec.startsWith('/engine/')) return path.join(SRC, 'engine', spec.slice(8));
  if (spec.startsWith('/')) return path.join(WEB, spec);
  return path.resolve(path.dirname(from), spec);
}
const importsOf = (s) => [...s.matchAll(/^(?:import|export)\s+(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\}|\*\s+as\s+([\w$]+))?\s*from\s+['"]([^'"]+)['"]/gm)].map(m => ({
  spec: m[4], star: m[3], names: (m[2] || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const [a, b] = x.split(/\s+as\s+/); return { from: a, as: b || a }; }), reexport: m[0].startsWith('export') }));
const exportsOf = (s) => new Set([...s.matchAll(/^export\s+(?:\/\*[\s\S]*?\*\/\s*)?(?:async\s+)?(?:const|let|var|function\*?|class)\s+([\w$]+)/gm)].map(m => m[1])
  .concat([...s.matchAll(/^export\s+(?:const|let|var)\s+[^{\n][^\n]*/gm)].flatMap(m => [...m[0].matchAll(/,\s*([\w$]+)\s*=(?![=>])/g)].map(x => x[1])))      // export const A = 1, B = 2;
  .concat([...s.matchAll(/^export\s+(?:const|let)\s+\{([^}]*)\}/gm)].flatMap(m => m[1].split(',').map(x => x.split(':').pop().trim())))
  .concat([...s.matchAll(/^export\s*\{([^}]*)\}/gm)].flatMap(m => m[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()))).filter(Boolean));

test('every import leads to a file that exports that name', () => {
  const bad = []; let n = 0;
  for (const f of files) for (const i of importsOf(text.get(f))) {
    const to = target(f, i.spec); if (!to) continue;
    if (!text.has(to)) { bad.push(`${name(f)}: ${i.spec} is not a file`); continue; }
    const out = exportsOf(text.get(to)); for (const x of i.names) { n++; if (!out.has(x.from)) bad.push(`${name(f)}: ${i.spec} does not export ${x.from}`); }
  }
  assert.ok(n > 500, `only ${n} imported names read`); assert.deepEqual(bad, []);
});

test('no local name hides an imported one', () => {
  const bad = [];
  for (const f of files) {
    const s = bare(text.get(f).replace(/^import [^\n]*$/gm, ''));
    for (const { as } of importsOf(text.get(f)).filter(i => !i.reexport).flatMap(i => i.names.concat(i.star ? [{ as: i.star }] : []))) {
      const v = as.replace(/\$/g, '\\$&');
      if (new RegExp(`\\b(?:const|let|var)\\s+${v}\\b|\\b(?:function|class)\\s+${v}\\b|\\b(?:const|let|var)\\s[^;\\n]*?,\\s*${v}\\s*=[^=]`).test(s)) bad.push(`${name(f)}: ${as}`);
    }
  }
  assert.deepEqual(bad, [], 'rename the local one');               // "num" was once both the number format and a field builder: the patient chooser broke
});

test('nothing is imported for nothing', () => {
  const bad = [];
  for (const f of files) {
    const all = text.get(f), s = all.replace(/^import [^\n]*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ' ');
    for (const i of importsOf(all)) if (!i.reexport) for (const x of i.names.concat(i.star ? [{ as: i.star }] : [])) if (!new RegExp(`(?:^|\\.\\.\\.|[^\\w$.])${x.as.replace(/\$/g, '\\$&')}(?![\\w$])`).test(s)) bad.push(`${name(f)}: ${x.as}`);
  }
  assert.deepEqual(bad, []);
});
