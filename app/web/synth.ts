/**
 * Liga ohne gespielte Wochen (z. B. vor dem Draft): Für den Scoring-Vorschlag wird ein Draft simuliert.
 * Die nach dem Sleeper-Scoring der Liga besten Spieler der bisherigen Saison werden reihum (Snake) auf die
 * Kaderplätze aller Teams verteilt; jedes Team stellt diese Spieler in allen bisherigen Wochen auf.
 * Gemessen wird damit dasselbe wie in einer laufenden Liga: Ø Punkte der aufgestellten Spieler je Gruppe.
 */
import { slotOk } from '../src/lineup.js';

type Src = { json(path: string): Promise<any> };
const FLEXY = (s: string) => /FLEX/.test(s);

export async function synthSource<S extends Src>(src: S, L: any, R: any[], weeks: number): Promise<S> {
  const SC: Record<string, number> = L.scoring_settings || {};
  const [P, SEAS] = await Promise.all([src.json('players'), src.json(`season_${L.season}`)]);
  const val = (s: Record<string, number> | undefined) => { let v = 0; if (s) for (const k in SC) if (typeof s[k] === 'number') v += s[k] * SC[k]; return v; };
  const pool = Object.entries((SEAS || {}) as Record<string, Record<string, number>>)
    .filter(([id]) => P?.[id]).map(([id, s]) => [id, val(s)] as [string, number]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const rp: string[] = (L.roster_positions || []).filter((s: string) => s !== 'BN');
  const order = [...rp.keys()].sort((a, b) => Number(FLEXY(rp[a])) - Number(FLEXY(rp[b])));
  const n = R.length, used = new Set<string>(), starters: string[][] = R.map(() => rp.map(() => '0'));
  order.forEach((i, round) => {
    const teams = [...Array(n).keys()]; if (round % 2) teams.reverse();
    for (const t of teams) {
      const pick = pool.find(([id]) => !used.has(id) && slotOk(rp[i], P[id]));
      if (pick) { used.add(pick[0]); starters[t][i] = pick[0]; }
    }
  });
  const rosters = R.map((r, t) => ({ ...r, players: starters[t].filter(p => p !== '0'), starters: starters[t] }));
  const weekStats = new Map<number, Promise<any>>();
  const matchups = async (w: number) => {
    if (!weekStats.has(w)) weekStats.set(w, src.json(`stats/w${w}`));
    const st = (await weekStats.get(w)) || {};
    return rosters.map((r, t) => {
      const pp: Record<string, number> = {}; let sum = 0;
      for (const p of r.players) { const v = Math.round(val(st[p]) * 100) / 100; pp[p] = v; sum += v; }
      // Paarungen je Woche verschieben, damit jedes Team verschiedene Gegner hat
      const slot = (t + w) % n, mid = Math.floor(slot / 2) + 1;
      return { roster_id: r.roster_id, matchup_id: mid, starters: r.starters, players: r.players, players_points: pp, points: Math.round(sum * 100) / 100 || 0.01 };
    });
  };
  return new Proxy(src, {
    get(t, k) {
      if (k === 'json') return async (path: string) => {
        if (path === 'rosters') return rosters;
        const m = path.match(/^matchups\/w(\d+)$/);
        if (m && +m[1] <= weeks) return matchups(+m[1]);
        return t.json(path);
      };
      const v = (t as any)[k]; return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}
