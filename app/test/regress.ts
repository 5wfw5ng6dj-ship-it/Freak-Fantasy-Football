// Regressionstest des Rechenkerns gegen gespeicherte Referenz-Ergebnisse (früher: Abgleich mit dem Python-Kern).
// Aufruf: node dist/test/regress.js <Rohdaten-Ordner> <Referenz-Ordner>      → rechnet neu und vergleicht
//         node dist/test/regress.js --dirs <Ordner A> <Ordner B>            → vergleicht zwei fertige Ergebnis-Ordner
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildLeague } from '../src/build.js';
import { buildExtra } from '../src/extra.js';
import { FileSource } from '../src/node.js';

const a = process.argv.slice(2);
let files: Record<string, any>, refDir: string;
if (a[0] === '--dirs') {
  refDir = a[1];
  files = Object.fromEntries(readdirSync(a[2]).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), JSON.parse(readFileSync(join(a[2], f), 'utf8'))]));
} else {
  refDir = a[1];
  const src = new FileSource(a[0]);
  const data = JSON.parse(JSON.stringify(await buildLeague(src)));
  files = { data, ...JSON.parse(JSON.stringify(await buildExtra(src, data))) };
}
const IGN = new Set(['asof', 'poCfg', 'olAutoFrom']);  // poCfg: Playoff-Einstellungen von Sleeper (neues Feld)
let total = 0;
for (const [name, got] of Object.entries(files)) {
  const f = join(refDir, name + '.json');
  if (!existsSync(f)) { console.log(`${name}: keine Referenz`); continue; }
  const want = JSON.parse(readFileSync(f, 'utf8'));
  const diffs: string[] = [];
  const cmp = (x: any, y: any, p: string): void => {
    if (diffs.length > 25) return;
    if (typeof x === 'number' && typeof y === 'number') { if (x !== y && !(isNaN(x) && isNaN(y))) diffs.push(`${p}: ref=${x} neu=${y}`); return; }
    if (Array.isArray(x) || Array.isArray(y)) {
      if (!Array.isArray(x) || !Array.isArray(y)) { diffs.push(`${p}: Typ`); return; }
      if (x.length !== y.length) diffs.push(`${p}: Länge ref=${x.length} neu=${y.length}`);
      for (let i = 0; i < Math.min(x.length, y.length); i++) cmp(x[i], y[i], `${p}[${i}]`);
      return;
    }
    if (x && y && typeof x === 'object' && typeof y === 'object') {
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { if (IGN.has(k)) continue; if (!(k in x)) diffs.push(`${p}.${k}: fehlt in ref`); else if (!(k in y)) diffs.push(`${p}.${k}: fehlt neu`); else cmp(x[k], y[k], `${p}.${k}`); }
      return;
    }
    if (x !== y) diffs.push(`${p}: ref=${JSON.stringify(x)} neu=${JSON.stringify(y)}`);
  };
  cmp(want, got, name);
  total += diffs.length;
  console.log(`${name}.json: ${diffs.length ? 'ABWEICHUNGEN\n  ' + diffs.join('\n  ') : 'identisch'}`);
}
console.log(total ? 'NICHT identisch' : 'ALLES IDENTISCH mit der Referenz');
process.exit(total ? 1 : 0);
