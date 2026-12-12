// Rohdaten-Ordner plus frische Zusatzquellen (nflverse, App-Aufstellungen vom Server), für Daten-Aktualisierung und Pipeline.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { FileSource } from './node.js';

const NFV = (season: string | number) => `https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_${season}.csv.gz`;
const NFV_ROSTER = (season: string | number) => `https://github.com/nflverse/nflverse-data/releases/download/weekly_rosters/roster_weekly_${season}.csv.gz`;

async function freshGz(url: string, file: string, what: string): Promise<string | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(90_000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const txt = gunzipSync(buf).toString('utf8');
    writeFileSync(file, buf);
    return txt;
  } catch (e: any) {
    console.log(`${what} nicht geladen:`, String(e?.message || e).slice(0, 120));
    return existsSync(file) ? gunzipSync(readFileSync(file)).toString('utf8') : null;
  }
}

/** Rohdaten-Ordner plus frische Zusatzquellen (nflverse, App-Aufstellungen). */
export class SiteSource extends FileSource {
  constructor(dir: string, private configFile: string | null) { super(dir); }
  private nfv: Promise<string | null> | null = null;
  private ros: Promise<string | null> | null = null;
  private app: Promise<any> | null = null;
  async nflverseCsv(season: string | number) { return (this.nfv ||= freshGz(NFV(season), join(this.dir, 'nflverse_week.csv.gz'), 'nflverse')); }
  async nflverseRosterCsv(season: string | number) { return (this.ros ||= freshGz(NFV_ROSTER(season), join(this.dir, 'nflverse_roster.csv.gz'), 'nflverse-Kader')); }
  async appLineups() {
    return (this.app ||= (async () => {
      const file = join(this.dir, 'app_lineups.json');
      try {
        if (!this.configFile || !existsSync(this.configFile)) throw new Error('keine app/config.json');
        const cfg = JSON.parse(readFileSync(this.configFile, 'utf8'));
        const L = await this.json('league');
        const r = await fetch(cfg.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/public_lineups', {
          method: 'POST', headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ l: L.league_id, s: String(L.season) }), signal: AbortSignal.timeout(30_000),
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const x = await r.json();
        if (x && typeof x === 'object') writeFileSync(file, JSON.stringify(x));
      } catch (e: any) { console.log('App-Aufstellungen nicht neu geladen:', String(e?.message || e).slice(0, 120)); }
      try { return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}; } catch { return {}; }
    })());
  }
}

