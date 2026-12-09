// Abgleich: TypeScript-Kern gegen tools/build.py + tools/build_extra.py auf denselben Rohdaten.
// Aufruf: node dist/test/compare.js <Rohdaten-Ordner> <Ordner mit den Python-Ergebnissen>
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildLeague } from '../src/build.js';
import { buildExtra } from '../src/extra.js';
import { FileSource } from '../src/node.js';

const [dir, refDir] = process.argv.slice(2);
const src = new FileSource(dir);
const data = JSON.parse(JSON.stringify(await buildLeague(src)));
const ex = JSON.parse(JSON.stringify(await buildExtra(src, data)));
const files: Record<string, any> = { data, ...ex };
const IGN = new Set(['asof']);
let total = 0;
for (const [name, got] of Object.entries(files)) {
  const f = join(refDir, name + '.json');
  if (!existsSync(f)) { console.log(`${name}: keine Referenz`); continue; }
  const want = JSON.parse(readFileSync(f, 'utf8'));
  const diffs: string[] = [];
  const cmp = (a: any, b: any, p: string): void => {
    if (diffs.length > 25) return;
    if (typeof a === 'number' && typeof b === 'number') { if (a !== b && !(isNaN(a) && isNaN(b))) diffs.push(`${p}: py=${a} ts=${b}`); return; }
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b)) { diffs.push(`${p}: Typ`); return; }
      if (a.length !== b.length) diffs.push(`${p}: Länge py=${a.length} ts=${b.length}`);
      for (let i = 0; i < Math.min(a.length, b.length); i++) cmp(a[i], b[i], `${p}[${i}]`);
      return;
    }
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (IGN.has(k)) continue; if (!(k in a)) diffs.push(`${p}.${k}: fehlt in py`); else if (!(k in b)) diffs.push(`${p}.${k}: fehlt in ts`); else cmp(a[k], b[k], `${p}.${k}`); }
      return;
    }
    if (a !== b) diffs.push(`${p}: py=${JSON.stringify(a)} ts=${JSON.stringify(b)}`);
  };
  cmp(want, got, name);
  total += diffs.length;
  console.log(`${name}.json: ${diffs.length ? 'ABWEICHUNGEN\n  ' + diffs.join('\n  ') : 'identisch'}`);
}
console.log(total ? 'NICHT identisch' : 'ALLES IDENTISCH mit tools/build.py + tools/build_extra.py');
process.exit(total ? 1 : 0);
