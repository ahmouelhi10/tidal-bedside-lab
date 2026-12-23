#!/usr/bin/env node
// Checks a learner's record (the JSON they downloaded at the end of a case) without a server and without a network:
// it replays the log here and compares what comes out with what the record claims.
//
//   node scripts/verify-record.js tidal-stemi_vf-1a2b3c4d.json
//   CERT_SECRET=... node scripts/verify-record.js record.json      # also checks the signature of the server that issued it
//
// Exit code, so it can be used in a script:
//   0  genuine: the score replays and the signature is this server's
//   1  rejected: the replay or the signature does not match, or the file cannot be read
//   2  the score replays, but the origin is not proven (no signature, or no CERT_SECRET here to check it with)
import fs from 'node:fs';
import { SCENARIOS } from '../src/engine/scenarios.js';
import { validateRecord, compareRecord, replayInput, runReplay } from '../src/server/record.js';

const file = process.argv[2];
if (!file) { console.error('usage: node scripts/verify-record.js <record.json>   (CERT_SECRET=... to check the signature)'); process.exit(1); }

let rec;
try { rec = JSON.parse(fs.readFileSync(file, 'utf8')); }
catch (e) { console.error(`cannot read ${file}: ${e.message}`); process.exit(1); }

const v = validateRecord(rec);
if (!v.ok) { console.error(`not a record: ${v.error}`); process.exit(1); }

const scenario = rec.session?.scenario ?? null;
if (scenario !== null && !Object.hasOwn(SCENARIOS, scenario)) { console.error(`unknown scenario "${scenario}": this record was made by another version of the app`); process.exit(1); }

const out = runReplay(replayInput(rec));                      // exactly what the server's worker thread does
const r = compareRecord(rec, out, process.env.CERT_SECRET || null);

const pct = (x) => (x === null ? '-' : `${x} %`);
console.log(`record    ${file}`);
console.log(`case      ${r.scenario || 'custom patient'}${r.learner ? ` - ${r.learner}` : ''}${r.submittedAt ? ` - ${r.submittedAt}` : ''}`);
console.log(`claimed   ${pct(r.claimed.pct)} ${r.claimed.grade || ''}  hash ${r.claimed.hash || '-'}  ${r.claimed.verified ? 'verified by the server' : 'NOT verified by the server'}`);
console.log(`replayed  ${pct(r.replay.pct)} ${r.replay.grade || ''}  hash ${r.replay.hash}  ${Math.round(r.replay.simTimeS)} s of case`);
console.log(`signature ${r.signature}${r.signature === 'unchecked' ? ' (set CERT_SECRET to check it)' : ''}`);
console.log(r.verdict === 'genuine' ? 'GENUINE: the log earns this score and the server signed the record. The name is what the learner typed.'
  : r.verdict === 'origin-unproven' ? `ORIGIN NOT PROVEN: ${r.reason}.` : `REJECTED: ${r.reason}.`);
process.exitCode = { genuine: 0, 'origin-unproven': 2 }[r.verdict] ?? 1;
