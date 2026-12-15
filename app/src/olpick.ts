/**
 * OL-Wahl pro Team und Woche.
 * Bisher: eine komplette NFL-Offensive-Line (Team-Kürzel).
 * Neu:    alternativ drei einzelne OL-Spieler – je ein Tackle, ein Guard und ein Center, auch aus verschiedenen NFL-Teams.
 * Die Position (T/G/C) kommt aus den nflverse-Wochenkadern, weil Sleeper die meisten O-Liner nur als „OL“ führt.
 * Das Scoring für einzelne Spieler ist noch offen; bis dahin liefert olFactor() für diese Wahl neutrale Faktoren.
 */
import { nk } from './scoring.js';
export type OLRole = 'T' | 'G' | 'C' | 'OL';
/** Die drei Plätze der Einzel-OL in dieser Reihenfolge. */
export const OL_SLOTS: OLRole[] = ['T', 'G', 'C'];
export const OL_SLOT_NAME: Record<string, string> = { T: 'Tackle', G: 'Guard', C: 'Center' };
export type OLPick =
  | { kind: 'team'; team: string }
  | { kind: 'players'; players: { id: string; role: OLRole }[] };

export const OL_MAX_PLAYERS = 3;
/** Einzel-OL vorerst abgeschaltet: Es gibt keine öffentlichen Blocking-Daten je Spieler (nur Team-Werte). */
export const OL_PLAYERS_ENABLED = false;
/**
 * Ab dieser Woche gibt es keine OL-Wahl mehr: jedes Team bekommt automatisch die Line seines aufgestellten QB.
 * Bis dahin gespeicherte Wahlen bleiben für die gespielten Wochen gültig (Saison 2026 bis Woche 14).
 */
export function olAutoFrom(season: string | number): number { const s = +season; return s > 2026 ? 1 : s === 2026 ? 15 : 99; }
const OLPOS = new Set(['OL', 'OT', 'OG', 'G', 'T', 'C']);
const ROLE: Record<string, OLRole> = { OT: 'T', T: 'T', OG: 'G', G: 'G', C: 'C', OL: 'OL' };

export interface OLPlayer { id: string; name: string; team: string; role: OLRole; depth: number | null; injury: string }

/**
 * Position T/G/C je OL-Spieler (Sleeper-ID): nflverse-Wochenkader per gsis-ID, sonst Name+Team, sonst Name
 * (jeweils letzte Woche gewinnt), sonst Sleeper-Position. Gleiche Logik wie nfv_olpos() in tools/scoring.py.
 */
export function olPositionsFrom(rows: Record<string, string>[], players: Record<string, any>): Record<string, string> {
  const byg = new Map<string, string>(), byn = new Map<string, string>(), byn0 = new Map<string, string>();
  const sorted = rows.map((r, i) => [r, i] as const).sort((a, b) => (parseInt(a[0].week) || 0) - (parseInt(b[0].week) || 0) || a[1] - b[1]);
  for (const [r] of sorted) {
    const pos = r.depth_chart_position;
    if (r.position !== 'OL' || !['T', 'G', 'C'].includes(pos)) continue;
    const t = r.team === 'LA' ? 'LAR' : r.team, k = nk(r.full_name);
    if ((r.gsis_id || '').trim()) byg.set(r.gsis_id.trim(), pos);
    byn.set(k + '|' + t, pos); byn0.set(k, pos);
  }
  const out: Record<string, string> = {};
  for (const [sid, p] of Object.entries(players)) {
    if (!p || !OLPOS.has(p.position) || !p.team) continue;
    const k = nk(p.full_name || '');
    const r = byg.get((p.gsis_id || '').trim()) || byn.get(k + '|' + p.team) || byn0.get(k) || ({ OT: 'T', T: 'T', OG: 'G', G: 'G', C: 'C' } as Record<string, string>)[p.position];
    if (r) out[sid] = r;
  }
  return out;
}

/** Alle OL-Spieler mit NFL-Team, nach Team und Tiefenposition sortiert. Position aus olpos (nflverse), sonst Sleeper. */
export function olPlayers(players: Record<string, any>, olpos: Record<string, string> = {}): OLPlayer[] {
  const out: OLPlayer[] = [];
  for (const [id, p] of Object.entries(players)) {
    if (!p || !OLPOS.has(p.position) || !p.team) continue;
    out.push({ id, name: p.full_name || id, team: p.team, role: (olpos[id] as OLRole) || ROLE[p.position] || 'OL', depth: p.depth_chart_order ?? null, injury: p.injury_status || '' });
  }
  return out.sort((a, b) => a.team.localeCompare(b.team) || (a.depth ?? 99) - (b.depth ?? 99) || a.name.localeCompare(b.name));
}

/** Prüft eine Wahl und gibt Fehlermeldungen zurück (leer = gültig). Einzel-OL: höchstens je ein T, G, C. */
export function validateOLPick(pick: OLPick, players: Record<string, any>, olpos: Record<string, string> = {}): string[] {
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
    const pos = olpos[x.id] || ROLE[p?.position] || 'OL';
    if (!OL_SLOTS.includes(x.role)) err.push(`Unbekannter OL-Platz: ${x.role}`);
    else if (pos !== x.role) err.push(`${p?.full_name || x.id} ist ${OL_SLOT_NAME[pos] || 'ohne feste Position'}, nicht ${OL_SLOT_NAME[x.role]}`);
  }
  for (const r of OL_SLOTS) if (pick.players.filter(x => x.role === r).length > 1) err.push(`Nur ein ${OL_SLOT_NAME[r]} erlaubt`);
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
