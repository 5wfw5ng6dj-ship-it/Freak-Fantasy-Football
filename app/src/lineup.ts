/**
 * Eigene Aufstellungen: In der App gesetzte Starter ersetzen für die Duell-Wertung die Sleeper-Aufstellung.
 * Format: { "<woche>": { "<roster_id>": ["<player_id je Kaderplatz, '0' = leer>", …] } } in der Reihenfolge von roster_positions (ohne BN).
 */
export type Lineups = Record<string, Record<string, string[]>>;

const ELIG: Record<string, string[]> = {
  QB: ['QB'], RB: ['RB'], WR: ['WR'], TE: ['TE'], K: ['K'], DEF: ['DEF'],
  FLEX: ['RB', 'WR', 'TE'], REC_FLEX: ['WR', 'TE'], WRRB_FLEX: ['WR', 'RB'], SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'],
  DL: ['DL', 'DE', 'DT', 'NT'], LB: ['LB', 'ILB', 'OLB'], DB: ['DB', 'CB', 'S', 'SS', 'FS'],
  IDP_FLEX: ['DL', 'DE', 'DT', 'NT', 'LB', 'ILB', 'OLB', 'DB', 'CB', 'S', 'SS', 'FS'],
  // Einzelpositionen mancher Ligen
  DE: ['DE'], DT: ['DT', 'NT'], NT: ['NT', 'DT'], ILB: ['ILB', 'LB'], OLB: ['OLB', 'LB'], CB: ['CB'], S: ['S', 'SS', 'FS'], SS: ['SS', 'S'], FS: ['FS', 'S'],
};
export const slotOk = (slot: string, p: any) => {
  if (!p) return false;
  const el = ELIG[slot]; if (!el) return false;
  return [p.position, ...(p.fantasy_positions || [])].some((x: string) => el.includes(x));
};

/** Prüft eine Aufstellung gegen Kader und Kaderplätze. Leere Liste = gültig. */
export function validateLineup(starters: string[], slots: string[], roster: { players?: string[] | null }, players: Record<string, any>): string[] {
  const err: string[] = [];
  if (starters.length !== slots.length) err.push(`Erwartet ${slots.length} Plätze, erhalten ${starters.length}`);
  const own = new Set(roster.players || []), seen = new Set<string>();
  starters.forEach((pid, i) => {
    if (pid === '0') return;
    const slot = slots[i], p = slot === 'DEF' ? { position: 'DEF' } : players[pid];
    if (!own.has(pid)) err.push(`${players[pid]?.full_name || pid} ist nicht im Kader`);
    if (seen.has(pid)) err.push(`${players[pid]?.full_name || pid} doppelt aufgestellt`);
    seen.add(pid);
    if (!slotOk(slot, p)) err.push(`${players[pid]?.full_name || pid} passt nicht auf ${slot}`);
  });
  return err;
}

/** Wendet gespeicherte Aufstellungen auf die Matchups einer Woche an (ungültige werden ignoriert und gemeldet). */
export function applyLineups(week: number, matchups: any[], lineups: Lineups | undefined, slots: string[], rosters: any[], players: Record<string, any>, log: (...a: any[]) => void = () => {}): any[] {
  const rmap = new Map(rosters.map(r => [r.roster_id, r]));
  // Sleeper führt nach einem späten Draft Matchups ohne Aufstellung (starters: null): dann gilt die aktuelle Kader-Aufstellung
  const base = matchups.map(x => { const r = x && x.starters == null ? rmap.get(x.roster_id) : null; return r && r.starters ? { ...x, starters: r.starters, players: x.players ?? r.players } : x; });
  const lw = lineups?.[String(week)];
  if (!lw) return base;
  return base.map(x => {
    const st = lw[String(x.roster_id)];
    if (!st) return x;
    // Kader der jeweiligen Woche (aus dem Matchup), sonst der aktuelle Kader
    const err = validateLineup(st, slots, x.players ? { players: x.players } : rmap.get(x.roster_id) || {}, players);
    if (err.length) { log(`Aufstellung Woche ${week}, Team ${x.roster_id} ignoriert:`, err.join('; ')); return x; }
    return { ...x, starters: st };
  });
}
