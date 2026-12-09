// Aufruf: node dist/src/cli.js <Liga-ID> [Ausgabe.json] [picks.json]
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { buildLeague } from './build.js';
import { NodeSleeperSource } from './node.js';

const [id, out = 'data.json', picksFile] = process.argv.slice(2);
if (!id || !/^\d+$/.test(id)) { console.error('Bitte eine Sleeper-Liga-ID angeben, z. B. node dist/src/cli.js 1389959398931070976'); process.exit(1); }
const picks = picksFile && existsSync(picksFile) ? JSON.parse(readFileSync(picksFile, 'utf8')) : undefined;
const t0 = Date.now();
const data = await buildLeague(new NodeSleeperSource(id, fetch, { picks }), { log: (...a) => console.log(...a) });
writeFileSync(out, JSON.stringify(data));
console.log(`${data.league} (${data.season}): ${data.teams.length} Teams → ${out} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
