/**
 * Aufstellungs-Optimierer nach Duell-Wertung.
 * Ziel ist nicht die höchste Summe der Einzelpunkte (wie bei Sleeper), sondern der größte Vorsprung im Duell:
 *   eigene Punkte  = Σ Duelle max(eigene Offense − gegnerische IDP-Gruppe, eigener K-Floor) + eigene Big Plays
 *   Gegnerpunkte   = Σ Duelle max(gegnerische Offense − eigene IDP-Gruppe, gegnerischer K-Floor) + gegnerische Big Plays
 *   K-Floor        = max(0, Kicker/3 − Stops der verteidigenden Defense/3)
 * Die OL-Wahl (ganze Line) verstärkt Pass- und Laufpunkte von QB bzw. RB/TE mit den Faktoren fp/fr.
 * Suche: Start aus aktueller und aus gieriger Aufstellung, dann Tausch-Verbesserung bis nichts mehr hilft.
 */
export type Group = 'QB' | 'RBTE' | 'WR' | 'DL' | 'LB' | 'DB' | 'K';
import { DUEL_MODES, type DuelCount } from './duels.js';
export const DUELS: [Group, Group][] = [['QB', 'DL'], ['RBTE', 'LB'], ['WR', 'DB']];

export interface OptInput {
  slots: string[];
  start: string[];                               // aktuelle Starter ('0' = leer)
  pool: string[];                                // startberechtigte Spieler (inkl. DEF-Kürzel)
  locked: (pid: string) => boolean;              // Spiel hat begonnen
  eligible: (slot: string, pid: string) => boolean;
  groupOf: (slot: string, pid: string) => Group | null;  // null = DEF
  val: (pid: string) => number;                  // Prognose (IDP bereits mit Faktor)
  passPts: (pid: string) => number;              // positive Pass-Punkte (für OL-Boost)
  rushPts: (pid: string) => number;              // positive Lauf-Punkte (für OL-Boost)
  defStops: (def: string) => number;             // erwartete gewichtete Stops der eigenen Defense
  defBp: (def: string) => number;                // erwartete Big Plays der eigenen Defense
  opp: { g: Record<Group, number>; st: number; bp: number };
  ol: { team: string; fp: number; fr: number }[]; // wählbare ganze Lines (leer = OL nicht optimieren)
  olFixed?: { fp: number; fr: number } | null;   // feste OL (z. B. Einzelspieler-Wahl)
  olOf?: (st: string[]) => { fp: number; fr: number }; // OL ergibt sich aus der Aufstellung (Line des aufgestellten QB)
  duels?: DuelCount;                             // Anzahl Duelle der Liga (Standard 3)
}
export interface OptResult { starters: string[]; ol: string | null; margin: number; mine: number; theirs: number; before: { margin: number; mine: number; theirs: number; ol: string | null } }

export function evaluate(inp: OptInput, st: string[], ol: { fp: number; fr: number }) {
  const g: Record<Group, number> = { QB: 0, RBTE: 0, WR: 0, DL: 0, LB: 0, DB: 0, K: 0 };
  let def = '';
  st.forEach((pid, i) => {
    if (!pid || pid === '0') return;
    const gg = inp.groupOf(inp.slots[i], pid);
    if (!gg) { def = pid; return; }
    g[gg] += inp.val(pid);
    if (gg === 'QB') g.QB += (ol.fp - 1) * inp.passPts(pid) + (ol.fr - 1) * inp.rushPts(pid);
    else if (gg === 'RBTE') g.RBTE += (ol.fr - 1) * inp.rushPts(pid);
  });
  const myStops = def ? inp.defStops(def) : 0, myBp = def ? inp.defBp(def) : 0;
  const M = DUEL_MODES[inp.duels || 3], n = M.filter(x => x[1].length).length;
  const myFloor = Math.max(0, g.K / n - inp.opp.st / n), opFloor = Math.max(0, inp.opp.g.K / n - myStops / n);
  const sum = (r: Record<string, number>, gs: string[]) => gs.reduce((t, x) => t + (r[x] || 0), 0);
  let mine = myBp, theirs = inp.opp.bp;
  for (const [o, d] of M) {
    if (!d.length) { mine += sum(g, o); theirs += sum(inp.opp.g, o); continue; }
    mine += Math.max(sum(g, o) - sum(inp.opp.g, d), myFloor); theirs += Math.max(sum(inp.opp.g, o) - sum(g, d), opFloor);
  }
  return { margin: mine - theirs, mine, theirs };
}

function bestOl(inp: OptInput, st: string[]) {
  if (inp.olOf) { const r = evaluate(inp, st, inp.olOf(st)); return { ...r, ol: null as string | null }; }
  if (inp.olFixed || !inp.ol.length) { const r = evaluate(inp, st, inp.olFixed || { fp: 1, fr: 1 }); return { ...r, ol: null as string | null }; }
  let best = { margin: -Infinity, mine: 0, theirs: 0, ol: null as string | null };
  for (const o of inp.ol) { const r = evaluate(inp, st, o); if (r.margin > best.margin + 1e-9) best = { ...r, ol: o.team }; }
  return best;
}

export function optimize(inp: OptInput, currentOl: string | null): OptResult {
  const olCur = inp.olOf ? inp.olOf(inp.start) : inp.olFixed || inp.ol.find(o => o.team === currentOl) || { fp: 1, fr: 1 };
  const before = { ...evaluate(inp, inp.start, olCur), ol: currentOl };
  const isLocked = (i: number) => inp.locked(inp.start[i]);
  // gierige Startaufstellung: gesperrte Plätze bleiben, sonst feste Plätze vor Flex-Plätzen nach Prognose füllen
  const greedy = inp.start.map((p, i) => (isLocked(i) ? p : '0'));
  const used = new Set(greedy.filter(p => p !== '0'));
  const order = [...inp.pool].sort((a, b) => inp.val(b) - inp.val(a));
  const fillIdx = inp.slots.map((s, i) => i).filter(i => !isLocked(i)).sort((a, b) => Number(/FLEX/.test(inp.slots[a])) - Number(/FLEX/.test(inp.slots[b])));
  for (const i of fillIdx) { const c = order.find(p => !used.has(p) && !inp.locked(p) && inp.eligible(inp.slots[i], p)); if (c) { greedy[i] = c; used.add(c); } }
  let best: { st: string[]; r: ReturnType<typeof bestOl> } | null = null;
  for (const start of [inp.start.slice(), greedy]) {
    const st = start.slice(); let cur = bestOl(inp, st);
    for (let round = 0; round < 40; round++) {
      let improved = false;
      for (let i = 0; i < st.length; i++) {
        if (isLocked(i)) continue;
        for (const c of inp.pool) {
          if (c === st[i] || inp.locked(c) || !inp.eligible(inp.slots[i], c)) continue;
          const j = st.indexOf(c), next = st.slice();
          if (j >= 0) { if (isLocked(j)) continue; const old = st[i]; if (old !== '0' && !inp.eligible(inp.slots[j], old)) continue; next[j] = old; }
          next[i] = c;
          const r = bestOl(inp, next);
          if (r.margin > cur.margin + 1e-6) { st.splice(0, st.length, ...next); cur = r; improved = true; }
        }
      }
      if (!improved) break;
    }
    if (!best || cur.margin > best.r.margin + 1e-6) best = { st, r: cur };
  }
  return { starters: best!.st, ol: best!.r.ol ?? currentOl, margin: best!.r.margin, mine: best!.r.mine, theirs: best!.r.theirs, before };
}
