/**
 * Ausgeglichene Duelle für jede Liga: In jedem Duell verteidigt eine IDP-Gruppe gegen eine Offense-Gruppe
 * (DL ↔ QB, LB ↔ RB+TE, DB ↔ WR). Ausgeglichen ist es, wenn die IDP-Gruppe etwa so viele Punkte holt
 * wie die Offense, gegen die sie verteidigt. Weniger IDP-Plätze, weniger Manager oder ein sparsames
 * IDP-Scoring verschieben dieses Verhältnis. Statt eines Faktors schlägt die App deshalb beim Anlegen
 * der Liga ein IDP-Scoring vor: einzelne Stats werden höher (oder niedriger) gewichtet, nur in Schritten
 * von 0,5. Reicht ein ligaweites Scoring nicht, kommen positionsabhängige Werte hinzu.
 *
 * Gemessen wird an den Stats der tatsächlich aufgestellten Spieler; dadurch ist automatisch berücksichtigt,
 * dass bei weniger Plätzen oder weniger Teams bessere Spieler starten.
 *
 * Referenz „IDP Dynasty“ (16 Teams; 3 DL, 3 LB, 4 DB + IDP-Flex), Wochen 1–13 der Saison 2026:
 *   Ø DL 27,50 / Ø QB 28,16 = 0,976 · Ø LB 40,35 / Ø RB+TE 44,81 = 0,901 · Ø DB 36,47 / Ø WR 38,26 = 0,953
 */
import { customScoring, type IdpScoring, type Sc } from './scoring.js';

export const REF_LEAGUE = '1389959398931070976';
export const REF_RATIO = { DL: 0.976, LB: 0.901, DB: 0.953 } as const;
export const DUELS = [['QB', 'DL'], ['RBTE', 'LB'], ['WR', 'DB']] as const;
type G = 'DL' | 'LB' | 'DB';
const GS: G[] = ['DL', 'LB', 'DB'];
/** Stats, deren Gewicht angepasst werden darf (gewöhnliche IDP-Stats, keine Touchdowns oder Bonusstufen). */
export const ADJ = ['idp_tkl_solo', 'idp_tkl_ast', 'idp_tkl_loss', 'idp_sack', 'idp_qb_hit', 'idp_pass_def', 'idp_int', 'idp_ff', 'idp_fum_rec'];
export const TOL = 0.10;      // ±10 % um das Referenzverhältnis gilt als ausgeglichen
const LAMBDA = 0.02;          // wie stark das Scoring seine Form verlieren darf (Verhältnis der Stats zueinander)

export interface IdpSuggestion {
  basis: string; n: number;
  off: Record<G, number>;               // Ø Punkte der Offense-Gegengruppe je Team-Woche
  target: Record<G, number>;            // Ziel-Ø der IDP-Gruppe
  before: Record<G, number>;            // Ø mit Sleeper-Scoring (ohne ligaeigene IDP-Werte)
  after: Record<G, number>;             // Ø mit Vorschlag
  current: Record<G, number>;           // Ø mit dem aktuell eingestellten Scoring
  base: Sc;                             // Sleeper-Werte der anpassbaren Stats
  scoring: IdpScoring;                  // Vorschlag (nur geänderte Werte)
  mode: 'keine' | 'liga' | 'position';
  needed: boolean;                      // Sleeper-Scoring liegt außerhalb ±10 %
  balancedNow: boolean;                 // aktuelles Scoring liegt innerhalb ±10 %
  /** Ø je IDP-Gruppe für ein beliebiges IDP-Scoring (für die Live-Vorschau beim Bearbeiten) */
  evaluate: (s: IdpScoring | null) => Record<G, number>;
}

const snap = (x: number) => Math.round(x * 2) / 2;

/** Koordinatensuche auf dem 0,5-Raster: ändert immer den einen Wert, der das Ziel am meisten verbessert. */
function descend(start: Sc, keys: string[], J: (x: Sc) => number, lo: (k: string) => number, hi: (k: string) => number) {
  const w: Sc = { ...start }; let cur = J(w);
  for (let it = 0; it < 400; it++) {
    let best: [string, number, number] | null = null;
    for (const k of keys) for (const d of [-0.5, 0.5]) {
      const v = Math.min(hi(k), Math.max(lo(k), snap(w[k]) + d)); if (v === w[k]) continue;
      const j = J({ ...w, [k]: v });
      if (j < cur - 1e-12 && (!best || j < best[2])) best = [k, v, j];
    }
    if (!best) break;
    w[best[0]] = best[1]; cur = best[2];
  }
  return w;
}

/** Misst je IDP-Gruppe die Stats der Aufgestellten und rechnet einen Scoring-Vorschlag. */
export function suggestIdpScoring(data: any, sc0: Sc, current: IdpScoring | null = null, leagueId = ''): IdpSuggestion {
  let sides: any[] = (data.weeks || []).flat(2), basis = `Wochen 1–${(data.weeks || []).length}`;
  if (!sides.length && data.next) { sides = data.next.games.flat(); basis = `Prognose Woche ${data.next.week}`; }
  const n = sides.length || 1;
  const base0 = customScoring(sc0);
  const keys = ADJ.filter(k => (base0[k] ?? 0) > 0);
  const A: Record<G, Record<string, number>> = { DL: {}, LB: {}, DB: {} }, rest: Record<G, number> = { DL: 0, LB: 0, DB: 0 };
  const offSum: Record<string, number> = { QB: 0, RBTE: 0, WR: 0 };
  for (const s of sides) for (const p of s.p) {
    if (p[2] in offSum) { offSum[p[2]] += p[3]; continue; }
    const g = p[2] as G; if (!GS.includes(g)) continue;
    let adj = 0;
    for (const [k, st, pt] of p[7] || []) if (keys.includes(k)) { A[g][k] = (A[g][k] || 0) + st; adj += pt; }
    rest[g] += p[3] - adj;
  }
  for (const g of GS) { rest[g] /= n; for (const k in A[g]) A[g][k] /= n; }
  const off = { DL: offSum.QB / n, LB: offSum.RBTE / n, DB: offSum.WR / n };
  const target = { DL: REF_RATIO.DL * off.DL, LB: REF_RATIO.LB * off.LB, DB: REF_RATIO.DB * off.DB };
  const base: Sc = Object.fromEntries(keys.map(k => [k, base0[k]]));
  const tot = (g: G, w: Sc) => rest[g] + keys.reduce((t, k) => t + (A[g][k] || 0) * w[k], 0);
  const err = (g: G, w: Sc) => (target[g] > 0 ? (tot(g, w) - target[g]) / target[g] : 0);
  // quadratischer Abstand zum Ziel
  const pen = (e: number) => Math.max(0, Math.abs(e) - 0) ** 2;
  const lo = (k: string) => Math.max(0.5, snap(base[k] * 0.5)), hi = (k: string) => Math.max(1, snap(base[k] * 3));
  // Form erhalten: alle Stats sollen möglichst um denselben Faktor steigen, damit z. B. ein Sack weiterhin
  // mehr zählt als ein Tackle. Bestraft wird die Streuung der log-Verhältnisse, nicht die Höhe.
  const reg = (w: Sc, ref: Sc, ks = keys) => {
    const l = ks.map(k => Math.log(w[k] / ref[k])), m = l.reduce((a, b) => a + b, 0) / (l.length || 1);
    return l.reduce((t, x) => t + (x - m) ** 2, 0) + 0.05 * m * m;
  };
  // Startpunkt: ein gemeinsamer Faktor auf alle Stats, auf 0,5 gerundet (Suche über das Raster)
  const scaled = (x: number): Sc => Object.fromEntries(keys.map(k => [k, Math.min(hi(k), Math.max(lo(k), snap(base[k] * x)))]));

  // 1) ligaweit
  const J0 = (x: Sc) => GS.reduce((t, g) => t + pen(err(g, x)), 0) + LAMBDA * reg(x, base);
  let start = base;
  for (let x = 1; x <= 3.001; x += 0.05) if (J0(scaled(x)) < J0(start)) start = scaled(x);
  const w = descend(start, keys, J0, lo, hi);
  const sug: IdpScoring = {};
  const allDiff = Object.fromEntries(keys.filter(k => w[k] !== base[k]).map(k => [k, w[k]]));
  if (Object.keys(allDiff).length) sug.all = allDiff;
  // 2) positionsabhängig, wo ligaweit nicht reicht
  let mode: IdpSuggestion['mode'] = sug.all ? 'liga' : 'keine';
  for (const g of GS) {
    if (Math.abs(err(g, w)) <= TOL) continue;
    const rel = keys.filter(k => (A[g][k] || 0) > 0);
    const wg = descend(w, rel, x => pen(err(g, x)) + LAMBDA * reg(x, w, rel), lo, hi);
    const diff = Object.fromEntries(rel.filter(k => wg[k] !== w[k]).map(k => [k, wg[k]]));
    if (Object.keys(diff).length) { sug[g] = diff; mode = 'position'; }
  }
  const eff = (s: IdpScoring | null, g: G): Sc => ({ ...base, ...(s?.all || {}), ...(s?.[g] || {}) });
  const per = (s: IdpScoring | null) => Object.fromEntries(GS.map(g => [g, tot(g, eff(s, g))])) as Record<G, number>;
  const outside = (t: Record<G, number>) => GS.some(g => target[g] > 0 && Math.abs(t[g] / target[g] - 1) > TOL);
  const before = per(null), currentT = per(current);
  return {
    basis, n: sides.length, off, target, before, after: per(sug), current: currentT, base, scoring: sug, mode,
    needed: leagueId !== REF_LEAGUE && outside(before), balancedNow: !outside(currentT), evaluate: per,
  };
}
