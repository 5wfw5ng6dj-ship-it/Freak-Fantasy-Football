// Einstieg für die Daten-Aktualisierung der Website (ersetzt die früheren Python-Skripte tools/build.py und tools/build_extra.py).
// Gebündelt als tools/engine.mjs; die Python-Dateien in tools/ rufen nur noch diese Datei auf.
//   node tools/engine.mjs league <Rohdaten-Ordner> <Ausgabe data.json>
//   node tools/engine.mjs extra  <Rohdaten-Ordner> <data.json> <Ausgabe-Ordner>
//   node tools/engine.mjs all    <Rohdaten-Ordner> <Ausgabe-Ordner>
// Frische Daten von nflverse und die App-Aufstellungen vom Server werden geladen und im Rohdaten-Ordner zwischengespeichert;
// ist eine Quelle nicht erreichbar, gilt die zwischengespeicherte Fassung.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLeague } from './build.js';
import { buildExtra } from './extra.js';
import { FileWeekCache } from './node.js';
import { SiteSource } from './sitesource.js';

declare const __ENGINE__: string;
const ENGINE = typeof __ENGINE__ === 'string' ? __ENGINE__ : 'dev';
const here = dirname(fileURLToPath(import.meta.url));
const CONFIG = join(here, '..', 'app', 'config.json');
const write = (f: string, v: unknown) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(v)); };

async function main() {
  const [mode, raw, a, b] = process.argv.slice(2);
  if (!mode || !raw || !existsSync(raw)) {
    console.error('Aufruf: engine.mjs league <raw> <data.json> | extra <raw> <data.json> <ordner> | all <raw> <ordner>');
    process.exit(2);
  }
  const t0 = Date.now(), log = (...x: any[]) => console.log(...x);
  const src = new SiteSource(raw, CONFIG);
  const weekCache = new FileWeekCache(join(raw, '.wochen'));
  if (mode === 'league' || mode === 'all') {
    const out = mode === 'all' ? join(a, 'data.json') : a;
    const data = await buildLeague(src, { log, weekCache, engine: ENGINE });
    console.log(`Wochen-Cache: ${weekCache.hits} aus dem Cache, ${weekCache.misses} neu berechnet`);
    const lu = (await src.appLineups())?.lineups || {};
    console.log('App-Aufstellungen:', Object.fromEntries(Object.entries(lu).map(([w, v]) => [w, Object.keys(v as object).map(Number).sort((x, y) => x - y)])));
    write(out, data);
    if (mode === 'all') { const extra = await buildExtra(src, data, { log }); for (const [n, v] of Object.entries(extra)) write(join(a, n + '.json'), v); }
  } else if (mode === 'extra') {
    const data = JSON.parse(readFileSync(a, 'utf8'));
    const extra = await buildExtra(src, data, { log });
    for (const [n, v] of Object.entries(extra)) write(join(b, n + '.json'), v);
    console.log('Zusatzdaten:', Object.keys(extra).join(', '));
  } else { console.error('Unbekannter Modus:', mode); process.exit(2); }
  console.log(`fertig in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
main().catch(e => { console.error('Fehler:', e?.stack || e); process.exit(1); });
