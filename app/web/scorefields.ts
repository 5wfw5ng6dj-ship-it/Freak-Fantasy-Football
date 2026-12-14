/**
 * Alle Scoring-Felder von Sleeper, nach Kategorien, für das Fenster „Eigene Werte“ bei der Einrichtung.
 * fixed = in Freak FF durch eine feste Regel ersetzt (der Sleeper-Wert wirkt nicht); der Text sagt, was gilt.
 */
import { T } from './i18n.js';

export interface Field { key: string; label: string; fixed?: string }
export interface Cat { id: string; label: () => string; note?: () => string; fields: Field[] }

const RANGE = (r: string) => r.replace(/^(\d+)_(\d+)$/, '$1–$2').replace(/^(\d+)p$/, '$1+');
/** Lesbare Bezeichnung aus dem Sleeper-Schlüssel (Sleeper-Bezeichnungen sind englisch). */
const NAMES: Record<string, string> = {
  pass_yd: 'Passing yards', pass_td: 'Passing TD', pass_int: 'Interception thrown', pass_2pt: '2-pt conversion (pass)', pass_att: 'Pass attempt',
  pass_cmp: 'Completion', pass_inc: 'Incompletion', pass_sack: 'Sacked', pass_fd: 'Passing first down', pass_int_td: 'Pick-six thrown',
  pass_cmp_40p: 'Completion 40+ yds', pass_td_40p: 'Passing TD 40+ yds (bonus)', pass_td_50p: 'Passing TD 50+ yds (bonus)',
  bonus_pass_yd_300: 'Bonus 300–399 passing yds', bonus_pass_yd_400: 'Bonus 400+ passing yds', bonus_pass_cmp_25: 'Bonus 25+ completions',
  bonus_fd_qb: 'First down bonus QB', bonus_rush_td_qb: 'Rushing TD bonus QB',
  rush_yd: 'Rushing yards', rush_td: 'Rushing TD', rush_2pt: '2-pt conversion (rush)', rush_att: 'Rush attempt', rush_fd: 'Rushing first down',
  rush_40p: 'Rush 40+ yds', rush_td_40p: 'Rushing TD 40+ yds (bonus)', rush_td_50p: 'Rushing TD 50+ yds (bonus)',
  bonus_rush_yd_100: 'Bonus 100–199 rushing yds', bonus_rush_yd_200: 'Bonus 200+ rushing yds', bonus_rush_att_20: 'Bonus 20+ rush attempts',
  bonus_fd_rb: 'First down bonus RB', bonus_rush_rec_yd_100: 'Bonus 100–199 rush+rec yds', bonus_rush_rec_yd_200: 'Bonus 200+ rush+rec yds',
  rec: 'Reception (PPR)', rec_yd: 'Receiving yards', rec_td: 'Receiving TD', rec_2pt: '2-pt conversion (rec)', rec_fd: 'Receiving first down',
  rec_40p: 'Reception 40+ yds', rec_td_40p: 'Receiving TD 40+ yds (bonus)', rec_td_50p: 'Receiving TD 50+ yds (bonus)',
  bonus_rec_rb: 'PPR bonus RB', bonus_rec_te: 'PPR bonus TE', bonus_rec_wr: 'PPR bonus WR', bonus_fd_te: 'First down bonus TE', bonus_fd_wr: 'First down bonus WR',
  bonus_rec_yd_100: 'Bonus 100–199 receiving yds', bonus_rec_yd_200: 'Bonus 200+ receiving yds',
  fum: 'Fumble', fum_lost: 'Fumble lost', fum_rec_td: 'Fumble recovery TD', kr_yd: 'Kick return yards', pr_yd: 'Punt return yards',
  st_td: 'Special teams TD', st_ff: 'Special teams forced fumble', st_fum_rec: 'Special teams fumble recovery', st_tkl_solo: 'Special teams solo tackle',
  fgm: 'FG made', fgmiss: 'FG missed', fgm_yds: 'FG made (per yard)', fgm_yds_over_30: 'FG made (per yard over 30)', xpm: 'PAT made', xpmiss: 'PAT missed',
  idp_tkl: 'Tackle', idp_tkl_solo: 'Solo tackle', idp_tkl_ast: 'Assisted tackle', idp_tkl_loss: 'Tackle for loss', idp_sack: 'Sack', idp_sack_yd: 'Sack yards',
  idp_qb_hit: 'QB hit', idp_int: 'Interception', idp_int_ret_yd: 'INT return yards', idp_ff: 'Forced fumble', idp_fum_rec: 'Fumble recovery',
  idp_fum_ret_yd: 'Fumble return yards', idp_pass_def: 'Pass defended', idp_safe: 'Safety', idp_blk_kick: 'Blocked kick', idp_def_td: 'Defensive TD',
  bonus_tkl_10p: 'Bonus 10+ tackles', bonus_sack_2p: 'Bonus 2+ sacks', idp_pass_def_3p: 'Bonus 3+ passes defended',
  pts_allow: 'Points allowed (per point)', yds_allow: 'Yards allowed (per yard)', def_td: 'Defense TD', def_st_td: 'DEF special teams TD', def_2pt: 'Defensive 2-pt return',
  def_3_and_out: '3-and-out', def_4_and_stop: '4th-down stop', def_forced_punts: 'Forced punt', def_pass_def: 'Pass defended (DEF)', def_kr_yd: 'Kick return yards (DEF)',
  def_pr_yd: 'Punt return yards (DEF)', def_st_ff: 'ST forced fumble (DEF)', def_st_fum_rec: 'ST fumble recovery (DEF)', def_st_tkl_solo: 'ST solo tackle (DEF)',
  sack: 'Sack (DEF)', sack_yd: 'Sack yards (DEF)', int: 'Interception (DEF)', int_ret_yd: 'INT return yards (DEF)', fum_rec: 'Fumble recovery (DEF)',
  fum_ret_yd: 'Fumble return yards (DEF)', ff: 'Forced fumble (DEF)', safe: 'Safety (DEF)', blk_kick: 'Blocked kick (DEF)', blk_kick_ret_yd: 'Blocked kick return yds',
  fg_ret_yd: 'Missed FG return yds', qb_hit: 'QB hit (DEF)', tkl: 'Tackle (DEF)', tkl_ast: 'Assisted tackle (DEF)', tkl_loss: 'Tackle for loss (DEF)', tkl_solo: 'Solo tackle (DEF)',
  bonus_def_fum_td_50p: 'Fumble return TD 50+ yds (bonus)', bonus_def_int_td_50p: 'INT return TD 50+ yds (bonus)',
};
export function fieldLabel(k: string): string {
  if (NAMES[k]) return NAMES[k];
  let m: RegExpMatchArray | null;
  if ((m = k.match(/^fgm_(.+)$/))) return `FG made ${RANGE(m[1])} yds`;
  if ((m = k.match(/^fgmiss_(.+)$/))) return `FG missed ${RANGE(m[1])} yds`;
  if ((m = k.match(/^pts_allow_(.+)$/))) return `Points allowed ${RANGE(m[1])}`;
  if ((m = k.match(/^yds_allow_(.+)$/))) return `Yards allowed ${RANGE(m[1])}`;
  if ((m = k.match(/^rec_(\d+_\d+|\d+p)$/))) return `Reception ${RANGE(m[1])} yds`;
  return k;
}

const FG = () => T('Freak-Regel: FG 3 Punkte bis 30 Yards, +0,2 je Yard darüber; Fehlschuss nach Distanz', 'Freak rule: FG 3 points up to 30 yards, +0.2 per yard beyond; misses by distance');
const fixed = (de: string, en: string) => () => T(de, en);
/** Felder, die Freak FF durch eigene Regeln ersetzt (Wert = was in der App gilt). */
const FIXED: Record<string, () => string> = {
  fum: fixed('0 (Freak-Regel)', '0 (Freak rule)'), pass_inc: fixed('0 für QB (Freak-Regel)', '0 for QB (Freak rule)'), pass_sack: fixed('0 für QB (Freak-Regel)', '0 for QB (Freak rule)'),
  pass_int: fixed('−2 für QB (Freak-Regel)', '−2 for QB (Freak rule)'), pass_fd: fixed('0 (Freak-Regel)', '0 (Freak rule)'),
  rush_fd: fixed('über „First Down“ (unten)', 'via “First down” (below)'), rec_fd: fixed('über „First Down“ (unten)', 'via “First down” (below)'),
  idp_def_td: fixed('6 (Freak-Regel)', '6 (Freak rule)'), st_td: fixed('6 (Freak-Regel)', '6 (Freak rule)'), pr_yd: fixed('0,1 (Freak-Regel)', '0.1 (Freak rule)'),
};

const has = (keys: string[], k: string) => keys.includes(k);
/** Kategorien aus allen Feldern, die Sleeper führt (Liga-Scoring plus bekannte Felder). */
export function categories(leagueKeys: string[]): Cat[] {
  const all = [...new Set([...Object.keys(NAMES), ...leagueKeys])];
  const take = (pred: (k: string) => boolean) => all.filter(pred).sort((a, b) => fieldLabel(a).localeCompare(fieldLabel(b)));
  const used = new Set<string>();
  const cat = (id: string, label: () => string, pred: (k: string) => boolean, note?: () => string, fix?: (k: string) => string | undefined): Cat => {
    const keys = take(k => !used.has(k) && pred(k)); keys.forEach(k => used.add(k));
    return { id, label, note, fields: keys.map(k => ({ key: k, label: fieldLabel(k), fixed: fix?.(k) ?? FIXED[k]?.() })) };
  };
  const qb = (k: string) => k.startsWith('pass_') || /^bonus_pass_/.test(k) || has(['bonus_fd_qb', 'bonus_rush_td_qb'], k);
  const ru = (k: string) => k.startsWith('rush_') || /^bonus_rush_/.test(k) || k === 'bonus_fd_rb';
  const re = (k: string) => k === 'rec' || /^rec_/.test(k) || /^bonus_rec/.test(k) || has(['bonus_fd_te', 'bonus_fd_wr'], k);
  const ki = (k: string) => /^(fg|xp)/.test(k) && k !== 'fg_ret_yd';
  const idp = (k: string) => k.startsWith('idp_') || has(['bonus_tkl_10p', 'bonus_sack_2p'], k);
  const misc = (k: string) => has(['fum', 'fum_lost', 'kr_yd', 'pr_yd', 'st_td', 'st_ff', 'st_fum_rec', 'st_tkl_solo'], k);
  return [
    cat('qb', () => T('Passing', 'Passing'), qb),
    cat('rush', () => T('Rushing', 'Rushing'), ru),
    cat('rec', () => T('Receiving', 'Receiving'), re),
    cat('misc', () => T('Sonstiges', 'Misc'), misc),
    cat('idp', () => 'IDP', idp, () => T('Leere Felder bei DL, LB oder DB = gleicher Wert wie „Alle“. IDP-Werte nur in Schritten von 0,5.', 'Empty DL, LB or DB fields = same value as “All”. IDP values in steps of 0.5 only.')),
    cat('k', () => T('Kicker', 'Kicking'), ki, () => FG(), k => (/^fg/.test(k) ? T('Freak-Regel', 'Freak rule') : undefined)),
    cat('def', () => T('Team-Defense', 'Team defense'), () => true,
      () => T('In Freak FF zählt die Team-Defense nur Big Plays mit festen Werten: INT 2, Fumble Recovery 2, Forced Fumble 1, Safety 4, Blocked Kick 2, TD 6. Dazu Stopps gegen den Kicker.', 'In Freak FF the team defense only counts big plays with fixed values: INT 2, fumble recovery 2, forced fumble 1, safety 4, blocked kick 2, TD 6. Plus stops against the kicker.'),
      () => T('Freak-Regel', 'Freak rule')),
  ];
}
/** Schrittweite je Feld: IDP 0,5 (außer Yards), Yards 0,01, sonst 0,1. */
export const fieldStep = (k: string) => (/_yd$|_yds$|^yds_allow$|^pts_allow$|yd_|_yd_/.test(k) && !/^bonus_/.test(k) ? 0.01 : k.startsWith('idp_') || /^bonus_(tkl|sack)/.test(k) || k === 'idp_pass_def_3p' ? 0.5 : 0.1);
