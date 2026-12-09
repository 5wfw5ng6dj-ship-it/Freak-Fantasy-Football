// Abgleich: TypeScript-Kern gegen tools/build.py auf denselben Rohdaten.
// Aufruf: node dist/test/compare.js <Rohdaten-Ordner> <data.json von build.py>
import { readFileSync } from 'node:fs';
import { buildLeague } from '../src/build.js';
import { FileSource } from '../src/node.js';

const [dir, ref] = process.argv.slice(2);
const want = JSON.parse(readFileSync(ref, 'utf8'));
const got = JSON.parse(JSON.stringify(await buildLeague(new FileSource(dir))));
const IGN = new Set(['asof']);
const diffs: string[] = [];
function cmp(a: any, b: any, p: string) {
  if (diffs.length > 40) return;
  if (typeof a === 'number' && typeof b === 'number') { if (a !== b) diffs.push(`${p}: py=${a} ts=${b}`); return; }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) { diffs.push(`${p}: Typ`); return; }
    if (a.length !== b.length) diffs.push(`${p}: Länge py=${a.length} ts=${b.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) cmp(a[i], b[i], `${p}[${i}]`);
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    for (const k of new Set([...ka, ...kb])) { if (IGN.has(k)) continue; if (!(k in a)) diffs.push(`${p}.${k}: fehlt in py`); else if (!(k in b)) diffs.push(`${p}.${k}: fehlt in ts`); else cmp(a[k], b[k], `${p}.${k}`); }
    if (ka.join() !== kb.join() && !diffs.length) diffs.push(`${p}: Schlüssel-Reihenfolge`);
    return;
  }
  if (a !== b) diffs.push(`${p}: py=${JSON.stringify(a)} ts=${JSON.stringify(b)}`);
}
cmp(want, got, 'data');
let players = 0; for (const w of got.weeks) for (const g of w) for (const s of g) players += s.p.length;
console.log(`Wochen ${got.weeks.length}, Spieler-Einträge ${players}, Prognose ${got.next?.week ?? '-'}, weitere ${got.fut.map((f: any) => f.week)}`);
console.log(diffs.length ? `ABWEICHUNGEN (${diffs.length}${diffs.length > 40 ? '+' : ''}):\n` + diffs.join('\n') : 'IDENTISCH mit tools/build.py');
process.exit(diffs.length ? 1 : 0);
