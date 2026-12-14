/**
 * Faire Duelle für jede Liga. In jedem Duell verteidigen IDP-Gruppen gegen Offense-Gruppen. Fair ist es, wenn die
 * IDP-Seite im Verhältnis zur Offense etwa so viele Punkte holt wie in der Referenzliga „IDP Dynasty“.
 *
 * Ausgangspunkt ist immer das Scoring der Liga selbst. Der Vorschlag ändert so wenige Werte wie möglich
 * (Offense- oder IDP-Stats, immer in Schritten von 0,5), bis alle Duelle im Zielbereich liegen. Erst wenn
 * ligaweite Änderungen nicht reichen, kommen Werte nur für eine IDP-Position hinzu.
 *
 * Gemessen wird an den Stats der tatsächlich aufgestellten Spieler; dadurch ist automatisch berücksichtigt,
 * dass bei weniger Plätzen oder weniger Teams bessere Spieler starten. Die Punkte jeder Gruppe sind linear in den
 * Gewichten (Σ Stat × Gewicht), deshalb lässt sich jeder Vorschlag ohne Neuberechnung der Liga bewerten.
 *
 * Zielwerte aus dem Freak-Standard: Sleeper-Standard (0,5 PPR, IDP ohne Boni) plus QB-Boni (Passing-TD 6, je 3 Punkte
 * ab 300 und ab 400 Passing-Yards), gemessen im großen Format der Liga „IDP Dynasty“ (16 Teams; 3 DL, 3 LB, 4 DB +
 * IDP-Flex; Wochen 1–13 der Saison 2026): Ø QB 21,2 · RB+TE 36,4 · WR 35,0 · DL 34,8 · LB 46,9 · DB 45,2.
 * Je Duellmodus wird das Muster so skaliert, dass alle IDP zusammen 0,938 der beteiligten Offense holen (wie bisher):
 *   3 Duelle: QB↔DL 1,123 · RB+TE↔LB 0,882 · WR↔DB 0,885
 *   2 Duelle: RB+TE↔DL+LB 1,183 · WR↔DB 0,682
 *   1 Duell:  RB+TE+WR↔alle IDP 0,938
 */
import { DUEL_MODES, type DuelCount } from './duels.js';
import { fdBonus, FD_VALUES, scoringWith, type ScoringOverride, type Sc } from './scoring.js';

export const REF_LEAGUE = '1389959398931070976';
export const TARGETS: Record<DuelCount, number[]> = { 3: [1.123, 0.882, 0.885], 2: [1.183, 0.682], 1: [0.938] };
export const TOL = 0.10;          // ±10 % um das Referenzverhältnis gilt als fair
type G = 'DL' | 'LB' | 'DB';
type OG = 'QB' | 'RBTE' | 'WR';
const IDPG: G[] = ['DL', 'LB', 'DB'], OFFG: OG[] = ['QB', 'RBTE', 'WR'];
/** IDP-Stats, die der Vorschlag ändern darf (gewöhnliche Stats, keine TDs oder Bonusstufen). */
export const ADJ_IDP = ['idp_tkl_solo', 'idp_tkl_ast', 'idp_tkl_loss', 'idp_sack', 'idp_qb_hit', 'idp_pass_def', 'idp_int', 'idp_ff', 'idp_fum_rec'];
/** Offense-Stats, die der Vorschlag ändern darf (PPR und Touchdowns; Yards und First Downs bleiben). */
export const ADJ_OFF = ['rec', 'rec_td', 'rush_td', 'pass_td'];
/** Sleeper-Boni für IDP: gelten ligaweit, treffen aber vor allem eine Position (10+ Tackles → LB, 2+ Sacks → DL, 3+ PD → DB). */
export const BONUS_IDP = ['bonus_tkl_10p', 'bonus_sack_2p', 'idp_pass_def_3p'];
/** Obergrenze, falls die Liga den Bonus bisher gar nicht nutzt. */
const BONUS_MAX: Record<string, number> = { bonus_tkl_10p: 5, bonus_sack_2p: 4, idp_pass_def_3p: 5 };
/** Positionsabhängiges PPR von Sleeper (z. B. TE-Premium): Zusatzpunkte je Catch für eine Position. */
export const BONUS_OFF = ['bonus_rec_rb', 'bonus_rec_te', 'bonus_rec_wr', 'bonus_pass_yd_300', 'bonus_pass_yd_400'];
export const TRACK_KEYS = [...ADJ_IDP, ...ADJ_OFF, ...BONUS_IDP, ...BONUS_OFF];
export const STAT_LABEL: Record<string, string> = {
  idp_tkl_solo: 'Solo-Tackle', idp_tkl_ast: 'Assisted Tackle', idp_tkl_loss: 'Tackle for Loss', idp_sack: 'Sack', idp_qb_hit: 'QB-Hit',
  idp_pass_def: 'Pass verteidigt', idp_int: 'Interception', idp_ff: 'Forced Fumble', idp_fum_rec: 'Fumble Recovery',
  rec: 'Reception (PPR)', fd: 'First Down (RB, TE, WR)', rec_td: 'Receiving-TD', rush_td: 'Rushing-TD', pass_td: 'Passing-TD', bonus_pass_yd_300: 'QB-Bonus 300+ Passing-Yards', bonus_pass_yd_400: 'QB-Bonus 400+ Passing-Yards',
  bonus_tkl_10p: 'Bonus 10+ Tackles', bonus_sack_2p: 'Bonus 2+ Sacks', idp_pass_def_3p: 'Bonus 3+ Pässe verteidigt',
  bonus_rec_rb: 'PPR-Bonus RB', bonus_rec_te: 'PPR-Bonus TE', bonus_rec_wr: 'PPR-Bonus WR',
};
const LAB: Record<string, string> = { QB: 'QB', RBTE: 'RB+TE', WR: 'WR', DL: 'DL', LB: 'LB', DB: 'DB' };

export interface DuelDef { off: OG[]; def: G[]; label: string; ratio: number }
export interface DuelVal { O: number; I: number }
export interface Change { key: string; scope: 'all' | G; from: number; to: number }
export interface Suggestion {
  basis: string; n: number; count: DuelCount;
  duels: DuelDef[];                      // nur Duelle mit IDP-Gegner
  base: Sc;                              // Werte der Liga (Sleeper + Freak-Regeln) für die anpassbaren Stats
  before: DuelVal[]; after: DuelVal[]; current: DuelVal[];
  scoring: ScoringOverride;              // Vorschlag (nur geänderte Werte)
  changes: Change[];
  needed: boolean;                       // Scoring der Liga liegt außerhalb ±10 %
  balancedNow: boolean;                  // aktuell eingestelltes Scoring liegt innerhalb ±10 %
  evaluate: (ov: ScoringOverride | null) => DuelVal[];
  errors: (v: DuelVal[]) => number[];    // relative Abweichung je Duell vom Ziel
  cost: number;                          // Änderungspunkte des Vorschlags
  feasible: boolean;                     // Vorschlag liegt in allen Duellen innerhalb ±10 %
}

const snap = (x: number) => Math.round(x * 2) / 2;

export function duelDefs(count: DuelCount): DuelDef[] {
  return DUEL_MODES[count].filter(([, d]) => d.length).map(([o, d], i) => ({
    off: o as OG[], def: d as G[], label: `${o.map(x => LAB[x]).join('+')} ↔ ${d.map(x => LAB[x]).join('+')}`,
    ratio: TARGETS[count][i],
  }));
}

/** Gewichte je Gruppe so, wie build.ts sie anwendet (Offense mit den festen Duell-Regeln). */
function weights(sc0: Sc, ov: ScoringOverride | null): Record<string, Sc> {
  const { SC, SCO, SCG } = scoringWith(sc0, ov);
  const FD = fdBonus(ov), SKILL: Sc = { ...SCO, fum: 0, rush_fd: FD, rec_fd: FD, pass_fd: 0 };
  const QBS: Sc = { ...SKILL, pass_sack: 0, pass_inc: 0, pass_int: -2 };
  return { QB: QBS, RBTE: SKILL, WR: SKILL, DL: SCG.DL || SC, LB: SCG.LB || SC, DB: SCG.DB || SC };
}

interface Param { key: string; scope: 'all' | G; groups: string[]; lo: number; hi: number; b: number }

/** Stufen für die größte erlaubte Änderung je Wert: erst höchstens 1,5-fach, nur wenn nötig mehr. */
export const CAPS = [1.5, 2, 2.5, 3];

/**
 * Vorschlag für eine Liga. Die Zahl der Duelle steht fest (aus den IDP-Plätzen: ≥ 9 → 3, 5–8 → 2, ≤ 4 → 1).
 * Gesucht wird die Lösung mit den wenigsten geänderten Werten; dabei darf jeder Wert zuerst höchstens auf das
 * 1,5-Fache steigen. Reicht das nicht, wird die Grenze stufenweise gelockert – nur so weit wie nötig.
 */
export function suggestScoring(data: any, sc0: Sc, current: ScoringOverride | null = null, leagueId = ''): Suggestion {
  const count = (data.duels || 3) as DuelCount;
  let last: Suggestion | null = null;
  for (const cap of CAPS) {
    const s = solveFor(data, sc0, current, leagueId, count, cap);
    if (!s.needed || s.feasible) return s;
    last = s;
  }
  return last!;
}

function solveFor(data: any, sc0: Sc, current: ScoringOverride | null, leagueId: string, count: DuelCount, cap: number): Suggestion {
  const duels = duelDefs(count);
  let sides: any[] = (data.weeks || []).flat(2), basis = `Wochen 1–${(data.weeks || []).length}`;
  if (!sides.length && data.next) { sides = data.next.games.flat(); basis = `Prognose Woche ${data.next.week}`; }
  const n = sides.length || 1;
  // Ø Stats je Gruppe und Team-Woche; rest = Punkte, die nicht aus einzelnen Stats stammen
  const GR: string[] = [...OFFG, ...IDPG];
  const C: Record<string, Record<string, number>> = Object.fromEntries(GR.map(g => [g, {}]));
  const rest: Record<string, number> = Object.fromEntries(GR.map(g => [g, 0]));
  for (const s of sides) for (const p of s.p) {
    const g = p[2]; if (!(g in C)) continue;
    let sum = 0;
    for (const [k, st, pt] of p[7] || []) { C[g][k] = (C[g][k] || 0) + st; sum += pt; }
    rest[g] += p[3] - sum;
  }
  for (const g of GR) { rest[g] /= n; for (const k in C[g]) C[g][k] /= n; }
  const totals = (ov: ScoringOverride | null) => {
    const W = weights(sc0, ov), t: Record<string, number> = {};
    for (const g of GR) { let v = rest[g]; for (const k in C[g]) v += C[g][k] * (W[g][k] ?? 0); t[g] = v; }
    return t;
  };
  const toDuels = (t: Record<string, number>): DuelVal[] => duels.map(d => ({ O: d.off.reduce((a, g) => a + t[g], 0), I: d.def.reduce((a, g) => a + t[g], 0) }));
  const evaluate = (ov: ScoringOverride | null) => toDuels(totals(ov));
  const errors = (v: DuelVal[]) => v.map((x, i) => (x.O > 0 ? x.I / (duels[i].ratio * x.O) - 1 : 0));

  // ---- Suche im linearen Modell um das Scoring der Liga ----
  const W0 = weights(sc0, null), T0 = totals(null), TL = T0;
  const base: Sc = {};
  const params: Param[] = [], posParams: Param[] = [];
  for (const k of ADJ_IDP) {
    const b = W0.DL[k] ?? 0; if (!(b > 0)) continue;
    base[k] = b;
    // höchstens das cap-Fache (mindestens +0,5), damit sich kein Stat fremd anfühlt (Stufe 1: Sack 6,5 → max. 10)
    // nach unten genauso stufenweise gelockert wie nach oben (Stufe 1: halber Wert)
    // nach oben höchstens das Doppelte, damit kein Wert fremd wirkt
    const lo = Math.max(0.5, snap(b / (cap + 0.5))), hi = Math.max(b + 0.5, snap(b * Math.min(cap, 2)));
    if (IDPG.some(g => C[g][k])) params.push({ key: k, scope: 'all', groups: IDPG, lo, hi, b });
    for (const g of IDPG) if (C[g][k]) posParams.push({ key: k, scope: g, groups: [g], lo, hi, b });
  }
  // Offense: nur PPR, und nur zwischen 0, 0,5 und 1 (Non-PPR, Half-PPR, Full-PPR); alle anderen Offense-Werte bleiben
  {
    const k = 'rec', b = W0.RBTE[k] ?? 0, gs = OFFG.filter(g => C[g][k]);
    if (gs.length && [0, 0.5, 1].includes(b)) { base[k] = b; params.push({ key: k, scope: 'all', groups: gs, lo: 0, hi: 1, b }); }
  }
  // QB-Boni (nur der QB): Passing-TD höchstens 6, je höchstens 3 Punkte ab 300 und ab 400 Passing-Yards
  for (const [k, top] of [['pass_td', 6], ['bonus_pass_yd_300', 3], ['bonus_pass_yd_400', 3]] as [string, number][]) {
    const b = W0.QB[k] ?? 0; if (!C.QB[k] || b >= top) continue;
    base[k] = b; params.push({ key: k, scope: 'all', groups: ['QB'], lo: b, hi: top, b });
  }
  // First Down (Rush und Receiving zusammen) für RB, TE und WR: 0, 0,5 oder höchstens 1
  {
    for (const g of OFFG) { C[g].fd = (C[g].rush_fd || 0) + (C[g].rec_fd || 0); W0[g].fd = W0[g].rush_fd ?? 0; }
    const b = W0.RBTE.fd, gs = OFFG.filter(g => C[g].fd);
    if (gs.length && FD_VALUES.includes(b)) { base.fd = b; params.push({ key: 'fd', scope: 'all', groups: gs, lo: Math.min(...FD_VALUES), hi: Math.max(...FD_VALUES), b }); }
  }
  // Boni: dürfen auf 0 fallen oder steigen (bis cap-fach bzw. eine feste Obergrenze, wenn die Liga sie nicht nutzt)
  for (const k of BONUS_IDP) {
    const b = W0.DL[k] ?? 0;
    if (!IDPG.some(g => C[g][k])) continue;
    base[k] = b;
    params.push({ key: k, scope: 'all', groups: IDPG, lo: 0, hi: Math.max(snap(b * cap), BONUS_MAX[k]), b });
  }
  // Wert eines Stats je Gruppe: Positionswert vor ligaweitem Wert vor Liga-Wert
  const pts = (vals: Map<Param, number>) => {
    const eff: Record<string, Record<string, number>> = {};
    for (const [p, v] of vals) if (p.scope === 'all') for (const g of p.groups) (eff[g] ||= {})[p.key] = v;
    for (const [p, v] of vals) if (p.scope !== 'all') (eff[p.scope] ||= {})[p.key] = v;
    const t = { ...T0 };
    for (const g in eff) for (const k in eff[g]) t[g] += (C[g][k] || 0) * (eff[g][k] - (W0[g][k] ?? 0));
    return t;
  };
  const errOf = (vals: Map<Param, number>) => errors(toDuels(pts(vals)));
  // Solo-Tackle zählt bei jeder IDP-Position immer mehr als ein Assisted Tackle
  const effOf = (vals: Map<Param, number>, g: string, k: string) => {
    let v = W0[g]?.[k] ?? 0;
    for (const [p, x] of vals) if (p.key === k && p.scope === 'all' && p.groups.includes(g as G)) v = x;
    for (const [p, x] of vals) if (p.key === k && p.scope === g) v = x;
    return v;
  };
  const soloOk = (vals: Map<Param, number>) => IDPG.every(g => !C[g].idp_tkl_solo || effOf(vals, g, 'idp_tkl_solo') > effOf(vals, g, 'idp_tkl_ast'));
  const J = (vals: Map<Param, number>) => {
    let j = errOf(vals).reduce((a, x) => a + x * x, 0) + (soloOk(vals) ? 0 : 1e3);
    for (const [p, v] of vals) j += 0.002 * ((v - p.b) / Math.max(p.b, 1)) ** 2;
    return j;
  };
  const maxErr = (vals: Map<Param, number>) => Math.max(0, ...errOf(vals).map(Math.abs));
  const descend = (vals: Map<Param, number>) => {
    let cur = J(vals);
    for (let it = 0; it < 300; it++) {
      let best: [Param, number, number] | null = null;
      for (const [p, v] of vals) for (const d of [-0.5, 0.5]) {
        const nv = Math.min(p.hi, Math.max(p.lo, v + d)); if (nv === v) continue;
        vals.set(p, nv); const j = J(vals); vals.set(p, v);
        if (j < cur - 1e-12 && (!best || j < best[2])) best = [p, nv, j];
      }
      if (!best) break;
      vals.set(best[0], best[1]); cur = best[2];
    }
    return cur;
  };
  // Kleinste Menge an Änderungen: alle Kombinationen aus 1, 2, 3 … Werten durchprobieren und die erste Größe
  // nehmen, mit der alle Duelle im Zielbereich liegen (innerhalb einer Größe gewinnt die genaueste).
  const subsets = function* (arr: Param[], k: number, from = 0, acc: Param[] = []): Generator<Param[]> {
    if (acc.length === k) { yield acc; return; }
    for (let i = from; i <= arr.length - (k - acc.length); i++) yield* subsets(arr, k, i + 1, [...acc, arr[i]]);
  };
  /**
   * Kosten einer Lösung: jede geänderte Zahl zählt 1 (Offense und IDP gleich), Werte nur für eine Position 1,5.
   * Gewählt wird die günstigste Lösung, mit der alle Duelle im Zielbereich liegen; bei gleichen Kosten die genaueste.
   */
  const costOf = (m: Map<Param, number>) => {
    let c = 0;
    for (const [p, v] of m) if (v !== p.b) c += p.scope === 'all' ? 1 : 1.5;
    return c;
  };
  type Found = { m: Map<Param, number>; cost: number; j: number };
  const evalAll = (cands: Param[], k: number, start: Map<Param, number>, keep: (f: Found) => void) => {
    let best: Found | null = null;
    for (const sub of subsets(cands.filter(c => !start.has(c)), k)) {
      const m = new Map(start); for (const p of sub) m.set(p, p.b);
      const j = descend(m);
      for (const [p, v] of [...m]) if (v === p.b) m.delete(p);
      const f = { m, cost: costOf(m), j };
      if (maxErr(m) <= TOL && soloOk(m)) keep(f);
      if (!best || j < best.j) best = f;
    }
    return best;
  };
  // Referenzliga mit ihren drei Duellen ist die Messlatte; mit anderer Duellzahl braucht auch sie einen Vorschlag
  const needed = (leagueId !== REF_LEAGUE || count !== 3) && Math.max(0, ...errors(toDuels(TL)).map(Math.abs)) > TOL;
  let vals = new Map<Param, number>();
  if (needed) {
    const box: { f: Found | null } = { f: null };
    const keep = (f: Found) => { const b = box.f; if (!b || f.cost < b.cost - 1e-9 || (Math.abs(f.cost - b.cost) < 1e-9 && f.j < b.j)) box.f = f; };
    const tops: Map<Param, number>[] = [new Map()];
    for (let k = 1; k <= Math.min(4, params.length); k++) {
      if (box.f && k >= box.f.cost) break;            // jede Änderung kostet mindestens 1
      const b = evalAll(params, k, new Map(), keep); if (!b) break;
      tops.push(b.m);
    }
    // ligaweit nicht erreichbar: zusätzlich Werte nur für einzelne IDP-Positionen
    // Startpunkte: beste ligaweite Kombinationen, zusätzlich die besten nur aus steigenden IDP-Stats
    if (!box.f) {
      const idpOnly = params.filter(p => p.key.startsWith('idp_'));
      for (let k = 1; k <= Math.min(3, idpOnly.length); k++) { const b = evalAll(idpOnly, k, new Map(), keep); if (b) tops.push(b.m); }
      // nur Positionen der Duelle, die mit dem Liga-Scoring außerhalb des Zielbereichs liegen
      const e0 = errors(toDuels(T0)), bad = new Set(duels.flatMap((d, i) => (Math.abs(e0[i]) > TOL ? d.def : [])));
      const pc = posParams.filter(p => bad.has(p.scope as G));
      // günstigste Kombinationen zuerst; was nicht mehr billiger werden kann, wird übersprungen
      const runs = tops.flatMap(t => Array.from({ length: t.size ? 2 : (pc.length <= 12 ? 4 : 3) }, (_, i) => ({ t, q: i + 1, lb: costOf(t) + 1.5 * (i + 1) }))).sort((x, y) => x.lb - y.lb);
      for (const r of runs) { const bf = box.f as Found | null; if (bf && r.lb >= bf.cost - 1e-9) continue; evalAll(pc, r.q, r.t, keep); }
    }
    vals = box.f ? box.f.m : tops.reduce((a, m) => (J(m) < J(a) ? m : a));
  }
  const scoring: ScoringOverride = {};
  const changes: Change[] = [];
  const order = [...vals].sort((a, b) => (a[0].scope === 'all' ? 0 : 1) - (b[0].scope === 'all' ? 0 : 1));
  for (const [p, v] of order) {
    const from = p.scope === 'all' ? p.b : (scoring.all?.[p.key] ?? p.b);
    if (v === from) continue;
    if (p.key === 'fd') { (scoring.all ||= {}).rush_fd = v; scoring.all.rec_fd = v; }
    else (scoring[p.scope] ||= {})[p.key] = v;
    changes.push({ key: p.key, scope: p.scope, from, to: v });
  }
  const before = toDuels(TL), cur = evaluate(current);
  const after = evaluate(scoring);
  return {
    basis, n: sides.length, count, duels, base, before, after, current: cur, scoring, changes,
    needed, balancedNow: errors(cur).every(e => Math.abs(e) <= TOL), evaluate, errors,
    cost: costOf(vals), feasible: errors(after).every(e => Math.abs(e) <= TOL),
  };
}
