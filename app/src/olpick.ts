/**
 * OL-Wahl pro Team und Woche.
 * Bisher: eine komplette NFL-Offensive-Line (Team-Kürzel).
 * Neu:    alternativ einzelne OL-Spieler (bis zu fünf, auch aus verschiedenen NFL-Teams).
 * Das Scoring für einzelne Spieler ist noch offen; bis dahin liefert olFactor() für diese Wahl neutrale Faktoren.
 */
export type OLRole = 'T' | 'G' | 'C' | 'OL';
export type OLPick =
  | { kind: 'team'; team: string }
  | { kind: 'players'; players: { id: string; role: OLRole }[] };

export const OL_MAX_PLAYERS = 5;
const OLPOS = new Set(['OL', 'OT', 'OG', 'G', 'T', 'C']);
const ROLE: Record<string, OLRole> = { OT: 'T', T: 'T', OG: 'G', G: 'G', C: 'C', OL: 'OL' };

export interface OLPlayer { id: string; name: string; team: string; role: OLRole; depth: number | null; injury: string }

/** Alle OL-Spieler mit NFL-Team, nach Team und Tiefenposition sortiert. Sleeper führt die meisten nur als „OL“. */
export function olPlayers(players: Record<string, any>): OLPlayer[] {
  const out: OLPlayer[] = [];
  for (const [id, p] of Object.entries(players)) {
    if (!p || !OLPOS.has(p.position) || !p.team) continue;
    out.push({ id, name: p.full_name || id, team: p.team, role: ROLE[p.position] || 'OL', depth: p.depth_chart_order ?? null, injury: p.injury_status || '' });
  }
  return out.sort((a, b) => a.team.localeCompare(b.team) || (a.depth ?? 99) - (b.depth ?? 99) || a.name.localeCompare(b.name));
}

/** Prüft eine Wahl und gibt Fehlermeldungen zurück (leer = gültig). */
export function validateOLPick(pick: OLPick, players: Record<string, any>): string[] {
  const err: string[] = [];
  if (pick.kind === 'team') {
    if (!/^[A-Z]{2,3}$/.test(pick.team)) err.push(`Unbekanntes Team-Kürzel: ${pick.team}`);
    return err;
  }
  if (!pick.players.length) err.push('Keine OL-Spieler gewählt');
  if (pick.players.length > OL_MAX_PLAYERS) err.push(`Höchstens ${OL_MAX_PLAYERS} OL-Spieler`);
  const seen = new Set<string>();
  for (const x of pick.players) {
    const p = players[x.id];
    if (!p || !OLPOS.has(p.position)) err.push(`Kein OL-Spieler: ${x.id}`);
    if (seen.has(x.id)) err.push(`Doppelt gewählt: ${p?.full_name || x.id}`);
    seen.add(x.id);
  }
  return err;
}

/** Bisheriges Speicherformat {"<woche>": {"<roster_id>": "BUF"}} in das neue Modell übersetzen. */
export function picksFromLegacy(legacy: Record<string, Record<string, string>>): Record<string, Record<string, OLPick>> {
  const out: Record<string, Record<string, OLPick>> = {};
  for (const [w, m] of Object.entries(legacy || {})) {
    out[w] = {};
    for (const [rid, t] of Object.entries(m)) out[w][rid] = { kind: 'team', team: t };
  }
  return out;
}

/** Für die heutige Website: nur Team-Wahlen in das alte Format zurückschreiben (Spieler-Wahlen fehlen dort noch). */
export function picksToLegacy(picks: Record<string, Record<string, OLPick>>): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const [w, m] of Object.entries(picks)) for (const [rid, p] of Object.entries(m)) if (p.kind === 'team') (out[w] ||= {})[rid] = p.team;
  return out;
}

/**
 * OL-Faktoren (Pass fp, Lauf fr) einer Wahl.
 * team:    wie bisher aus den OL-Noten des Teams (ol[woche][team] bzw. olp[team]).
 * players: Scoring noch offen → neutral 1,00 und pending=true, damit die Oberfläche es kennzeichnen kann.
 */
export function olFactor(pick: OLPick | undefined, teamGrades: Record<string, { fp: number; fr: number }> | null | undefined): { fp: number; fr: number; pending?: boolean } {
  if (!pick) return { fp: 1, fr: 1 };
  if (pick.kind === 'team') { const g = teamGrades?.[pick.team]; return g ? { fp: g.fp, fr: g.fr } : { fp: 1, fr: 1 }; }
  return { fp: 1, fr: 1, pending: true };
}
