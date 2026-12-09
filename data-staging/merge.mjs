// Merges data-staging/*.json into data/*.json: drops duplicates (id or brand+model+size), keeps the rest as-is.
// thrust_tests go to tests/thrust-tests.json. Run: node data-staging/merge.mjs [--write]
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url), write = process.argv.includes('--write');
const read = p => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const kinds = ['motors', 'props', 'batteries', 'escs', 'frames'];
const db = Object.fromEntries(kinds.map(k => [k, read(`data/${k}.json`)]));
const testsFile = 'tests/thrust-tests.json';
const tests = existsSync(new URL(testsFile, root)) ? read(testsFile) : [];
const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9.]/g, '');
const key = (k, p) => [norm(p.brand), norm(p.model), p.kv ?? '', p.diameter_in ?? '', p.pitch_in ?? '', p.blades ?? '', p.capacity_mAh ?? '', p.cells_s ?? ''].join('|');

const stats = {};
for (const f of readdirSync(new URL('data-staging/', root)).filter(f => f.endsWith('.json'))) {
  const src = read(`data-staging/${f}`);
  for (const k of kinds) for (const p of src[k] || []) {
    const ids = new Set(db[k].map(x => x.id)), keys = new Set(db[k].map(x => key(k, x)));
    const s = (stats[`${f} ${k}`] ??= { added: 0, dup: 0 });
    if (ids.has(p.id) || keys.has(key(k, p))) { s.dup++; continue; }
    db[k].push(p); s.added++;
  }
  const seen = new Set(tests.map(t => JSON.stringify(t)));
  for (const t of src.thrust_tests || []) if (!seen.has(JSON.stringify(t))) tests.push(t);
}
console.table(stats);
console.log('thrust_tests:', tests.length);
if (write) {
  for (const k of kinds) writeFileSync(new URL(`data/${k}.json`, root), JSON.stringify(db[k], null, 2) + '\n');
  writeFileSync(new URL(testsFile, root), JSON.stringify(tests, null, 1) + '\n');
  console.log('geschrieben.');
}
