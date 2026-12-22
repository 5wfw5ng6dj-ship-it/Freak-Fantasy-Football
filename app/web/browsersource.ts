/** Sleeper-Datenquelle im Browser (Hauptseite und Web Worker): Spielerdatenbank einmal täglich im Cache, Kicker-Distanzen
 *  und OL-Positionen aus der live_meta.json der Liga-Seite. */
import { SleeperSource } from '../src/source.js';
import { ownPath, nflFallback, isOwn } from './ownapi.js';

/** fetch mit Tages-Cache für die 15 MB große Spielerdatenbank (Cache API, auch im Worker verfügbar). */
export function makeCachedFetch(f: typeof fetch): typeof fetch {
  return (async (input: any, init?: any) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!url.endsWith('/players/nfl') || typeof caches === 'undefined') return f(input, init);
    try {
      const c = await caches.open('ffl-v1'), hit = await c.match(url);
      if (hit && Date.now() - Number(hit.headers.get('x-ffl-time') || 0) < 20 * 3600e3) return hit;
      const r = await f(url);
      if (r.ok) { const b = await r.clone().blob(); await c.put(url, new Response(b, { headers: { 'content-type': 'application/json', 'x-ffl-time': String(Date.now()) } })); }
      return r;
    } catch { return f(input, init); }
  }) as typeof fetch;
}

export class BrowserSource extends SleeperSource {
  constructor(leagueId: string, private raw: typeof fetch, private metaUrl: string, extra: { picks?: any } = {}) { super(leagueId, makeCachedFetch(raw), extra); }
  async nflverseRows(season: string | number) {
    try { const m = await this.meta(); return String(m.season) === String(season) && Array.isArray(m.fgmiss) ? m.fgmiss : null; } catch { return null; }
  }
  async olPositions(season: string | number) {
    try { const m = await this.meta(); return String(m.season) === String(season) && m.olpos && Object.keys(m.olpos).length ? m.olpos : null; } catch { return null; }
  }
  /** Spieler: schlanke Liste vom eigenen Server (spieler.json neben live_meta.json), sonst Sleepers Gesamtliste. */
  private ownSeason = '';
  private ownP: Record<string, Promise<any>> = {};
  private playersP: Promise<any> | null = null;
  async json(path: string): Promise<any | null> {
    const own = ownPath(this.raw, this.leagueId, path);
    if (own) return (this.ownP[path] ||= own.catch(() => null));
    if (path !== 'players') {
      if (isOwn(this.leagueId) && !/^(state|schedule|picks)$/.test(path)) this.ownSeason ||= String((await this.json('league'))?.season || '');
      const v = await super.json(path);
      return v || !isOwn(this.leagueId) || !/^(stats|proj|season_)/.test(path) ? v : nflFallback(this.raw, this.ownSeason, path).catch(() => null);
    }
    return (this.playersP ||= this.raw(new URL('spieler.json', this.metaUrl).toString())
      .then(r => (r.ok ? r.json() : null)).catch(() => null)
      .then(p => (p && Object.keys(p).length > 1000 ? p : super.json('players'))));
  }
  private metaP: Promise<any> | null = null;
  private meta() { return (this.metaP ||= this.raw(this.metaUrl, { cache: 'no-cache' }).then(r => r.json())); }
}
