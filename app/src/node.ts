// Nur für Node: Rohdaten-Ordner lesen und nflverse laden.
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { SleeperSource, type Source } from './source.js';

const NFV_URL = (season: string | number) => `https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_${season}.csv.gz`;

export async function fetchNflverse(season: string | number): Promise<string | null> {
  try { const r = await fetch(NFV_URL(season)); if (!r.ok) return null; return gunzipSync(Buffer.from(await r.arrayBuffer())).toString('utf8'); } catch { return null; }
}

/** Liest einen Rohdaten-Ordner im Format der bisherigen Aktualisierung (league.json, stats/w1.json, …). */
export class FileSource implements Source {
  constructor(readonly dir: string) {}
  async json(path: string) {
    const f = join(this.dir, path + '.json');
    if (!existsSync(f)) return null;
    try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; }
  }
  async nflverseCsv(_season?: string | number) {
    const f = join(this.dir, 'nflverse_week.csv.gz');
    return existsSync(f) ? gunzipSync(readFileSync(f)).toString('utf8') : null;
  }
  async appLineups() {
    const f = join(this.dir, 'app_lineups.json');
    return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
  }
  async nflverseRosterCsv(_season?: string | number) {
    const f = join(this.dir, 'nflverse_roster.csv.gz');
    return existsSync(f) ? gunzipSync(readFileSync(f)).toString('utf8') : null;
  }
}

/** Sleeper live per Liga-ID, plus nflverse direkt von GitHub. */
export class NodeSleeperSource extends SleeperSource {
  async nflverseCsv(season: string | number) { return fetchNflverse(season); }
  async nflverseRosterCsv(season: string | number) {
    try { const r = await fetch(`https://github.com/nflverse/nflverse-data/releases/download/weekly_rosters/roster_weekly_${season}.csv.gz`); if (!r.ok) return null; return gunzipSync(Buffer.from(await r.arrayBuffer())).toString('utf8'); } catch { return null; }
  }
}

/** Wochen-Cache als Dateien (Server, Daten-Aktualisierung). */
import { mkdirSync, writeFileSync } from 'node:fs';
import type { WeekCache } from './weekcache.js';
export class FileWeekCache implements WeekCache {
  hits = 0; misses = 0;
  constructor(readonly dir: string) {}
  get(k: string) {
    const f = join(this.dir, k + '.json');
    if (!existsSync(f)) { this.misses++; return null; }
    try { const v = JSON.parse(readFileSync(f, 'utf8')); this.hits++; return v; } catch { this.misses++; return null; }
  }
  set(k: string, v: any) { mkdirSync(this.dir, { recursive: true }); writeFileSync(join(this.dir, k + '.json'), JSON.stringify(v)); }
}
