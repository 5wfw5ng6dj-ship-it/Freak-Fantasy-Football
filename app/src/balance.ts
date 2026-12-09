/**
 * Duell-Balance für andere Ligen: Die Duelle (QB↔DL, RB+TE↔LB, WR↔DB) funktionieren nur, wenn die IDP-Gruppe
 * etwa so viele Punkte holt wie die Offense-Gruppe, gegen die sie verteidigt. Ligen mit weniger IDP-Plätzen
 * (oder sparsamerem IDP-Scoring) bekommen deshalb einen IDP-Faktor je Gruppe vorgeschlagen.
 *
 * Referenz ist „IDP Dynasty“ (3 DL, 3 LB, 4 DB + IDP-Flex), Wochen 1–13 der Saison 2026:
 *   Ø DL 27,50 / Ø QB 28,16 = 0,976 · Ø LB 40,35 / Ø RB+TE 44,81 = 0,901 · Ø DB 36,47 / Ø WR 38,26 = 0,953
 */
export const REF_LEAGUE = '1389959398931070976';
export const REF_RATIO = { DL: 0.976, LB: 0.901, DB: 0.953 } as const;
export const DUELS = [['QB', 'DL'], ['RBTE', 'LB'], ['WR', 'DB']] as const;
export type IdpScale = Partial<Record<'DL' | 'LB' | 'DB', number>>;

export interface Balance {
  basis: string;                      // woraus gemessen wurde
  n: number;                          // Anzahl Team-Wochen
  avg: Record<string, number>;        // Ø Punkte je Gruppe (ohne Faktor)
  ratio: Record<'DL' | 'LB' | 'DB', number>;
  suggest: Record<'DL' | 'LB' | 'DB', number>;
  needed: boolean;                    // weicht mindestens eine Gruppe um mehr als 10 % ab?
}

const round05 = (x: number) => Math.round(x * 20) / 20;

/**
 * Misst das Verhältnis IDP- zu Offense-Gruppe aus den abgeschlossenen Wochen (ersatzweise aus der Prognose)
 * und schlägt Faktoren vor, die es auf das Niveau der Referenzliga bringen.
 * `applied` = bereits angewendeter Faktor; er wird herausgerechnet, damit der Vorschlag stabil bleibt.
 */
export function balanceOf(data: any, applied: IdpScale = {}, leagueId = ''): Balance {
  let sides: any[] = (data.weeks || []).flat(2), basis = `Wochen 1–${(data.weeks || []).length}`;
  if (!sides.length && data.next) { sides = data.next.games.flat(); basis = `Prognose Woche ${data.next.week}`; }
  const sum: Record<string, number> = { QB: 0, RBTE: 0, WR: 0, DL: 0, LB: 0, DB: 0 };
  for (const s of sides) for (const p of s.p) if (p[2] in sum) sum[p[2]] += p[3] / ((applied as any)[p[2]] || 1);
  const n = sides.length || 1;
  const avg = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v / n]));
  const ratio = {} as Balance['ratio'], suggest = {} as Balance['suggest'];
  let needed = false;
  for (const [o, d] of DUELS) {
    const r = avg[o] > 0 ? avg[d] / avg[o] : 0;
    ratio[d] = r;
    const f = r > 0 ? Math.min(5, Math.max(0.5, round05(REF_RATIO[d] / r))) : 1;
    suggest[d] = f;
    if (Math.abs(f - 1) > 0.1) needed = true;
  }
  return { basis, n: sides.length, avg, ratio, suggest, needed: needed && leagueId !== REF_LEAGUE };
}
