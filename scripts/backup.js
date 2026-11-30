// Backup of every session, with its event log, from a running server, with no dependency. It uses the instructor API
// (GET /api/sessions, then GET /api/sessions/:id?log=1), paced under the server's limit of 120 API requests a minute, and
// writes one JSON file. The token is read from the environment and never printed or written.
// Usage: API_TOKEN=<instructor token> node scripts/backup.js https://your-server [out-dir]     (default out-dir: backups/)
// The file holds pseudonymous learner IDs, scores and logs: keep it as carefully as the server data, under your retention policy.
import fs from 'node:fs';
import path from 'node:path';

const PACE_MS = 600;                                         // 100 requests a minute: under the 120/min per-address API limit
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export async function backup({ base, token, outDir = 'backups', pace = PACE_MS, fetchImpl = fetch, log = console.log }) {
  if (!token) throw new Error('API_TOKEN is not set: the session list needs the instructor token');
  base = String(base || '').replace(/\/$/, ''); if (!/^https?:\/\//.test(base)) throw new Error('give the server address, e.g. https://example.org');
  const get = async (p) => {
    for (let attempt = 0; ; attempt++) {
      const r = await fetchImpl(base + p, { headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(60_000) });
      if (r.status === 429 && attempt < 5) { await sleep(Math.max(2000, Number(r.headers.get('retry-after')) * 1000 || 0)); continue; }
      if (!r.ok) throw new Error(`${p.split('?')[0]}: HTTP ${r.status}${r.status === 401 || r.status === 403 ? ' (wrong or missing instructor token)' : ''}`);
      return r.json();
    }
  };
  const list = await get('/api/sessions');
  const out = [];
  for (const [i, s] of list.entries()) {
    out.push(await get(`/api/sessions/${s.id}?log=1`));
    if ((i + 1) % 50 === 0) log(`backup: ${i + 1}/${list.length}`);
    if (i + 1 < list.length) await sleep(pace);
  }
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `sessions-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify({ server: base, takenAt: new Date().toISOString(), count: out.length, sessions: out }));
  log(`backup: ${out.length} sessions, ${(fs.statSync(file).size / 1024).toFixed(0)} KB -> ${file}`);
  return { file, count: out.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  backup({ base: process.argv[2], token: process.env.API_TOKEN, outDir: process.argv[3] || 'backups' })
    .catch((e) => { console.error('backup failed:', e.message); process.exit(1); });
}
