/**
 * Prüfsumme über alle Eingaben einer Liga-Berechnung. App und Daten-Pipeline rechnen sie gleich:
 * Stimmt sie überein, darf die App das vorberechnete Ergebnis vom Server übernehmen.
 */
import { hash64 } from './weekcache.js';

/** JSON mit sortierten Schlüsseln (Reihenfolge der Quelle spielt keine Rolle). */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  const o = v as Record<string, unknown>;
  return '{' + Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canonical(o[k])).join(',') + '}';
}

export interface SigInput {
  engine: string; leagueId: string; league: any; rosters: any; state: any;
  lineups?: Record<string, any> | null; ol?: Record<string, any> | null; scoringOverride?: unknown; duels?: number | null;
}
export function leagueSig(x: SigInput): string {
  const empty = (o: any) => (o && Object.keys(o).length ? o : null);
  return hash64(canonical([
    // nur die Liga-Einstellungen, die in die Berechnung eingehen – andere Sleeper-Änderungen (Draft-Runden, Waiver …)
    // machen die vorberechneten Daten nicht ungültig
    x.engine, x.leagueId, x.league?.scoring_settings, x.league?.roster_positions,
    [x.league?.name, x.league?.season, x.league?.settings?.playoff_week_start, x.league?.settings?.playoff_teams],
    x.rosters, x.state?.week, x.state?.season_type, empty(x.lineups), empty(x.ol), empty(x.scoringOverride as any),
    // nur wenn ligaeigen gewählt, damit bestehende Prüfsummen gleich bleiben
    ...(x.duels ? [x.duels] : []),
  ]));
}
