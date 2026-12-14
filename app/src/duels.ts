/**
 * Duell-Varianten. Ligen mit wenigen IDP-Plätzen spielen weniger Duelle, damit die Defense nicht künstlich
 * aufgepumpt werden muss:
 *   3 Duelle (≥ 9 IDP-Starter): QB ↔ DL, RB+TE ↔ LB, WR ↔ DB
 *   2 Duelle (5–8, mehr DB- als reine WR-Plätze): QB punktet direkt, RB+TE ↔ DL+LB, WR ↔ DB
 *     (sonst stünden mehr WR gegen weniger DB, WR ↔ DB wäre nur mit extremen Werten fair → 1 Duell;
 *      Flex-Plätze verteilen sich im Schnitt etwa gleich auf beide Seiten)
 *   1 Duell  (≤ 4, oder 5–8 mit DB-Plätzen ≤ WR-Plätzen): QB punktet direkt, RB+TE+WR ↔ DL+LB+DB
 * „Direkt“ = volle Punkte inkl. OL-Boost, ohne K-Boden. Der K-Boden verteilt sich auf die echten Duelle:
 * max(0, (K − Stops) / Anzahl Duelle), der Kicker ist also insgesamt gleich viel wert.
 */
export type Grp = 'QB' | 'RBTE' | 'WR' | 'DL' | 'LB' | 'DB';
export type DuelCount = 1 | 2 | 3;
/** [Offense-Gruppen, IDP-Gruppen] – leere IDP-Liste = punktet direkt */
export const DUEL_MODES: Record<DuelCount, [Grp[], Grp[]][]> = {
  3: [[['QB'], ['DL']], [['RBTE'], ['LB']], [['WR'], ['DB']]],
  2: [[['QB'], []], [['RBTE'], ['DL', 'LB']], [['WR'], ['DB']]],
  1: [[['QB'], []], [['RBTE', 'WR'], ['DL', 'LB', 'DB']]],
};
const IDP_SLOTS = new Set(['DL', 'DE', 'DT', 'NT', 'LB', 'ILB', 'OLB', 'DB', 'CB', 'S', 'SS', 'FS', 'IDP_FLEX']);
/** Zahl der IDP-Starter einer Liga (IDP-Flex zählt mit). */
export const idpStarters = (rp: string[]) => rp.filter(s => IDP_SLOTS.has(s)).length;
const DB_SLOTS = new Set(['DB', 'CB', 'S', 'SS', 'FS']);
/** Reine DB-Plätze (ohne IDP-Flex). */
export const dbSlots = (rp: string[]) => rp.filter(s => DB_SLOTS.has(s)).length;
/** Reine WR-Plätze (ohne Flex). */
export const wrSlots = (rp: string[]) => rp.filter(s => s === 'WR').length;
/** Anzahl der Duelle streng aus den Kaderplätzen. */
export function duelCount(rp: string[]): DuelCount {
  const n = idpStarters(rp);
  return n >= 9 ? 3 : n >= 5 && dbSlots(rp) > wrSlots(rp) ? 2 : 1;
}
