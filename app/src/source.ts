/**
 * Datenquellen. Der Rechenkern fragt nur logische Pfade ab:
 *   league, users, rosters, state, players, schedule, picks,
 *   stats/w{n}, matchups/w{n}, proj/proj_w{n}, season_{jahr}, tx/w{n}
 * SleeperSource holt sie live per Liga-ID (Browser oder Node), FileSource liest einen Rohdaten-Ordner
 * wie ihn die bisherige Aktualisierung anlegt (für den Abgleich mit tools/build.py).
 */
export interface Source {
  json(path: string): Promise<any | null>;
  /** nflverse stats_player_week als CSV-Text (optional, für exakte FG-Distanzen). */
  nflverseCsv?(season: string | number): Promise<string | null>;
  /** Alternative ohne CSV: fertige Zeilen [woche, team, name, distanzen], z. B. aus live_meta.json der Liga-Seite. */
  nflverseRows?(season: string | number): Promise<[number, string, string, number[]][] | null>;
  /** nflverse roster_weekly als CSV-Text (optional, für die OL-Position T/G/C). */
  nflverseRosterCsv?(season: string | number): Promise<string | null>;
  /** Alternative ohne CSV: fertige Zuordnung Sleeper-ID → T/G/C, z. B. aus live_meta.json der Liga-Seite. */
  olPositions?(season: string | number): Promise<Record<string, string> | null>;
  /** In der App gespeicherte Aufstellungen und OL-Wahl ({lineups, ol}), z. B. vom Server zwischengespeichert. */
  appLineups?(): Promise<{ lineups?: any; ol?: any } | null>;
}

export class SleeperSource implements Source {
  private season: string | null = null;
  private cache = new Map<string, Promise<any | null>>();
  constructor(readonly leagueId: string, private fetchFn: typeof fetch = fetch, private extra: { picks?: any } = {}) {}
  /** OL-Wahl nachträglich setzen (die Quelle entsteht beim Start vor den Aufstellungen). */
  setPicks(picks: any) { this.extra.picks = picks; }
  private get(url: string) {
    if (!this.cache.has(url)) this.cache.set(url, this.fetchFn(url).then(r => (r.ok ? r.json() : null)).catch(() => null));
    return this.cache.get(url)!;
  }
  async json(path: string): Promise<any | null> {
    const A = 'https://api.sleeper.app/v1', L = `${A}/league/${this.leagueId}`;
    if (path === 'picks') return this.extra.picks ?? null;
    if (path === 'league') { const l = await this.get(L); if (l) this.season = l.season; return l; }
    if (path === 'users' || path === 'rosters') return this.get(`${L}/${path}`);
    if (path === 'state') return this.get(`${A}/state/nfl`);
    if (path === 'players') return this.get(`${A}/players/nfl`);
    const season = this.season ?? (await this.json('league'))?.season;
    if (path === 'schedule') return this.get(`https://api.sleeper.app/schedule/nfl/regular/${season}`);
    let m;
    if ((m = path.match(/^season_(\d{4})$/))) return this.get(`${A}/stats/nfl/regular/${m[1]}?season_type=regular`);
    if ((m = path.match(/^tx\/w(\d+)$/))) return this.get(`${L}/transactions/${m[1]}`);
    if ((m = path.match(/^stats\/w(\d+)$/))) return this.get(`${A}/stats/nfl/regular/${season}/${m[1]}`);
    if ((m = path.match(/^matchups\/w(\d+)$/))) return this.get(`${L}/matchups/${m[1]}`);
    if ((m = path.match(/^proj\/proj_w(\d+)$/))) return this.get(`${A}/projections/nfl/regular/${season}/${m[1]}`);
    return null;
  }
}
