// Aufruf: node dist/src/cli.js <Liga-ID> [Ausgabe-Ordner] [picks.json]
// Schreibt alle Datendateien der Website (data.json, jn.json, …, live_meta.json) in den Ausgabe-Ordner.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildLeague } from './build.js';
import { buildExtra } from './extra.js';
import { NodeSleeperSource } from './node.js';

const [id, out = 'out', picksFile] = process.argv.slice(2);
if (!id || !/^\d+$/.test(id)) { console.error('Bitte eine Sleeper-Liga-ID angeben, z. B. node dist/src/cli.js 1389959398931070976 out'); process.exit(1); }
const picks = picksFile && existsSync(picksFile) ? JSON.parse(readFileSync(picksFile, 'utf8')) : undefined;
const t0 = Date.now(), log = (...a: any[]) => console.log(...a);
const src = new NodeSleeperSource(id, fetch, { picks });
const data = await buildLeague(src, { log });
const extra = await buildExtra(src, data, { log });
mkdirSync(out, { recursive: true });
for (const [n, v] of Object.entries({ data, ...extra })) writeFileSync(join(out, n + '.json'), JSON.stringify(v));
console.log(`${data.league} (${data.season}): ${data.teams.length} Teams → ${out}/ in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
