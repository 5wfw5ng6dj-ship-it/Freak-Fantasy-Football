/**
 * Duell-Varianten: 3 Duelle (QB ↔ DL, RB+TE ↔ LB, WR ↔ DB) für jede IDP-Liga, die für DL, LB und DB je einen
 * eigenen Platz oder einen IDP-Flex hat; sonst 1 Duell (QB punktet direkt, RB+TE+WR ↔ DL+LB+DB), weil einem
 * Duell der Gegner fehlen würde. Jede Liga kann die Zahl beim Einrichten selbst wählen (1 oder 3).
 * „Direkt“ = volle Punkte inkl. OL-Boost, ohne K-Boden. Der K-Boden verteilt sich auf die echten Duelle:
 * max(0, (K − Stops) / Anzahl Duelle), der Kicker ist also insgesamt gleich viel wert.
 */
export type Grp = 'QB' | 'RBTE' | 'WR' | 'DL' | 'LB' | 'DB';
export type DuelCount = 1 | 3;
export const DUEL_COUNTS: DuelCount[] = [1, 3];
/** [Offense-Gruppen, IDP-Gruppen] – leere IDP-Liste = punktet direkt */
export const DUEL_MODES: Record<DuelCount, [Grp[], Grp[]][]> = {
  3: [[['QB'], ['DL']], [['RBTE'], ['LB']], [['WR'], ['DB']]],
  1: [[['QB'], []], [['RBTE', 'WR'], ['DL', 'LB', 'DB']]],
};
const IDP_SLOTS = new Set(['DL', 'DE', 'DT', 'NT', 'LB', 'ILB', 'OLB', 'DB', 'CB', 'S', 'SS', 'FS', 'IDP_FLEX']);
/** Zahl der IDP-Starter einer Liga (IDP-Flex zählt mit). */
export const idpStarters = (rp: string[]) => rp.filter(s => IDP_SLOTS.has(s)).length;
const GROUP_SLOTS: Record<'DL' | 'LB' | 'DB', string[]> = { DL: ['DL', 'DE', 'DT', 'NT'], LB: ['LB', 'ILB', 'OLB'], DB: ['DB', 'CB', 'S', 'SS', 'FS'] };
/** Vorschlag: 3 Duelle, wenn DL, LB und DB je einen eigenen Platz oder einen IDP-Flex haben, sonst 1. */
export function duelCount(rp: string[]): DuelCount {
  const flex = rp.includes('IDP_FLEX');
  return Object.values(GROUP_SLOTS).every(g => flex || rp.some(s => g.includes(s))) ? 3 : 1;
}
