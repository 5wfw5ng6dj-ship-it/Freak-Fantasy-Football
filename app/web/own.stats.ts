/** Spielerstatistiken je Position: Spalten der Wochenliste, Saisonwerte und Kurzzeile (Namen der Werte wie in der Sleeper-Statistik). */
import { T, LOC } from './i18n.js';
type St = Record<string, number>;
const n = (x: number, d = 0) => (x || 0).toLocaleString(LOC(), { minimumFractionDigits: 0, maximumFractionDigits: d });
export const sc = (k: string, s: St) => k.split('+').reduce((a, x) => a + (s[x] || 0), 0);
export interface Col { k: string; de: string; en: string; f: (s: St) => string; /** Zahlenwert zum Sortieren */ v: (s: St) => number; /** Verhältnis: wird nicht durch Spiele geteilt */ rel?: boolean; /** Wert für den Schnitt je Spiel */ pg?: string }
const c = (k: string, key: string, de: string, en: string, pg = true): Col => ({ k, de, en, v: s => sc(key, s), f: s => n(sc(key, s), 1), pg: pg ? key : undefined });
const of = (k: string, a: string, b: string, de: string, en: string): Col => ({ k, de, en, v: s => sc(a, s), f: s => `${n(sc(a, s))}/${n(sc(b, s))}` });
const pc = (k: string, a: string, b: string, de: string, en: string): Col => ({ k, de, en, rel: true, v: s => (sc(b, s) ? sc(a, s) / sc(b, s) : 0), f: s => (sc(b, s) ? `${Math.round(sc(a, s) / sc(b, s) * 100)} %` : '–') });
const OS = pc('Snap', 'off_snp', 'tm_off_snp', 'Anteil der Offense-Snaps', 'Share of offensive snaps'), RU = [c('RuAt', 'rush_att', 'Läufe', 'Carries'), c('RuYd', 'rush_yd', 'Rushing-Yards', 'Rushing yards'), c('RuTD', 'rush_td', 'Rushing-Touchdowns', 'Rushing touchdowns')];
const RE = [c('Tgt', 'rec_tgt', 'Targets', 'Targets'), c('Rec', 'rec', 'Gefangene Pässe', 'Receptions'), c('ReYd', 'rec_yd', 'Receiving-Yards', 'Receiving yards'), c('ReTD', 'rec_td', 'Receiving-Touchdowns', 'Receiving touchdowns')], FL = c('FL', 'fum_lost', 'Verlorene Fumbles', 'Fumbles lost', false);
const IDP = [pc('Snap', 'def_snp', 'tm_def_snp', 'Anteil der Defense-Snaps', 'Share of defensive snaps'), c('Solo', 'idp_tkl_solo', 'Solo-Tackles', 'Solo tackles'), c('Ast', 'idp_tkl_ast', 'Assist-Tackles', 'Assisted tackles'), c('TFL', 'idp_tkl_loss', 'Tackles mit Raumverlust', 'Tackles for loss'), c('Sack', 'idp_sack', 'Sacks', 'Sacks'), c('QBH', 'idp_qb_hit', 'QB-Hits', 'QB hits'), c('INT', 'idp_int', 'Interceptions', 'Interceptions', false), c('PD', 'idp_pass_def', 'Verteidigte Pässe', 'Passes defended'), c('FF', 'idp_ff', 'Erzwungene Fumbles', 'Forced fumbles', false), c('FR', 'idp_fum_rec', 'Eroberte Fumbles', 'Fumble recoveries', false), c('TD', 'idp_def_td', 'Touchdowns', 'Touchdowns', false)];
export const PST: Record<string, Col[]> = {
  QB: [OS, of('C/A', 'pass_cmp', 'pass_att', 'Angekommene Pässe/Versuche', 'Completions/attempts'), c('PaYd', 'pass_yd', 'Passing-Yards', 'Passing yards'), c('PaTD', 'pass_td', 'Passing-Touchdowns', 'Passing touchdowns'), c('INT', 'pass_int', 'Interceptions', 'Interceptions'), c('Sack', 'pass_sack', 'Kassierte Sacks', 'Sacks taken'), ...RU, FL],
  RB: [OS, ...RU, ...RE, FL], WR: [OS, ...RE, ...RU.slice(1), FL], TE: [OS, ...RE, FL],
  K: [of('FG', 'fgm', 'fga', 'Field Goals verwandelt/versucht', 'Field goals made/attempted'), c('0-39', 'fgm_0_19+fgm_20_29+fgm_30_39', 'Field Goals bis 39 Yards', 'Field goals up to 39 yards', false), c('40-49', 'fgm_40_49', 'Field Goals 40–49 Yards', 'Field goals 40–49 yards', false), c('50+', 'fgm_50p', 'Field Goals ab 50 Yards', 'Field goals 50+ yards', false), of('XP', 'xpm', 'xpa', 'Extrapunkte verwandelt/versucht', 'Extra points made/attempted')],
  DEF: [c('PA', 'pts_allow', 'Zugelassene Punkte', 'Points allowed'), c('YA', 'yds_allow', 'Zugelassene Yards', 'Yards allowed'), c('Sack', 'sack', 'Sacks', 'Sacks'), c('INT', 'int', 'Interceptions', 'Interceptions'), c('FR', 'fum_rec', 'Eroberte Fumbles', 'Fumble recoveries'), c('TD', 'def_td', 'Defense-Touchdowns', 'Defensive touchdowns', false), c('3&O', 'def_3_and_out', '3-and-outs', 'Three-and-outs')],
  DL: IDP, LB: IDP, DB: IDP,
};
/** wichtigste Werte einer Saison in einer Zeile */
export const keyLine = (g: string, s: St) => key0(g, s).split(' · ').map(x => x.replace(/ /g, '\u00a0')).join(' · ');
function key0(g: string, s: St): string {
  const v = (k: string) => n(sc(k, s), 1);
  switch (g) {
    case 'QB': return `${v('pass_yd')} Yds · ${v('pass_td+rush_td')} TD · ${v('pass_int')} INT`;
    case 'RB': return `${v('rush_yd+rec_yd')} Yds · ${v('rush_td+rec_td')} TD · ${v('rec')} Rec`;
    case 'WR': case 'TE': return `${v('rec')} Rec · ${v('rec_yd')} Yds · ${v('rec_td+rush_td')} TD`;
    case 'K': return `${v('fgm')}/${v('fga')} FG · ${v('fgm_50p')} ${T('ab', 'from')} 50+`;
    case 'DEF': return `${v('sack')} Sacks · ${v('int')} INT · ${v('fum_rec')} FR`;
    default: return `${v('idp_tkl_solo+idp_tkl_ast')} Tkl · ${v('idp_sack')} Sacks · ${v('idp_int')} INT`;
  }
}
const N: Record<string, [string, string]> = { bonus_rec_te: ['TE-Bonus je Fang', 'TE bonus per catch'], pass_fd: ['Passing First Downs', 'Passing first downs'], rush_fd: ['Rushing First Downs', 'Rushing first downs'], rec_fd: ['Receiving First Downs', 'Receiving first downs'], pass_cmp: ['Angekommene Pässe', 'Completions'], pass_inc: ['Unvollständige Pässe', 'Incompletions'], pass_2pt: ['Passing 2-Pt', 'Passing 2-pt'], rush_2pt: ['Rushing 2-Pt', 'Rushing 2-pt'], rec_2pt: ['Receiving 2-Pt', 'Receiving 2-pt'], fum: ['Fumbles', 'Fumbles'], fgm: ['Field Goals', 'Field goals'], st_td: ['Special-Teams-Touchdowns', 'Special teams touchdowns'], def_st_td: ['Special-Teams-Touchdowns', 'Special teams touchdowns'], def_td: ['Defense-Touchdowns', 'Defensive touchdowns'], def_pr_yd: ['Punt-Return-Yards', 'Punt return yards'], def_kr_yd: ['Kick-Return-Yards', 'Kick return yards'], idp_blk_kick: ['Geblockte Kicks', 'Blocked kicks'], st_fum_rec: ['Special-Teams-Fumbles erobert', 'Special teams fumble recoveries'], def_st_fum_rec: ['Special-Teams-Fumbles erobert', 'Special teams fumble recoveries'], st_ff: ['Special-Teams-Fumbles erzwungen', 'Special teams forced fumbles'], def_st_ff: ['Special-Teams-Fumbles erzwungen', 'Special teams forced fumbles'], fgmiss_60p: ['Verschossen ab 60 Yards', 'Missed from 60+ yards'], fum_rec_td: ['Fumble-Touchdowns', 'Fumble recovery touchdowns'], kr_yd: ['Kick-Return-Yards', 'Kick return yards'], pr_yd: ['Punt-Return-Yards', 'Punt return yards'], idp_pass_def_3p: ['Bonus: ab 3 verteidigte Pässe', 'Bonus: 3+ passes defended'], bonus_tkl_10p: ['Bonus: ab 10 Tackles', 'Bonus: 10+ tackles'], bonus_sack_2p: ['Bonus: ab 2 Sacks', 'Bonus: 2+ sacks'], fgm_yds_over_30: ['Field-Goal-Yards über 30', 'Field goal yards over 30'], idp_fum_ret_yd: ['Fumble-Return-Yards', 'Fumble return yards'], st_tkl_solo: ['Special-Teams-Tackles', 'Special teams tackles'], ff: ['Erzwungene Fumbles', 'Forced fumbles'], safe: ['Safeties', 'Safeties'], blk_kick: ['Geblockte Kicks', 'Blocked kicks'], xpm: ['Extrapunkte', 'Extra points'], fgm_yds: ['Field-Goal-Yards', 'Field goal yards'], fgmiss: ['Verschossene Field Goals', 'Missed field goals'], xpmiss: ['Verschossene Extrapunkte', 'Missed extra points'], penalty: ['Strafen', 'Penalties'], penalty_yd: ['Strafyards', 'Penalty yards'], idp_tkl: ['Tackles', 'Tackles'], idp_safe: ['Safeties', 'Safeties'], idp_sack_yd: ['Sack-Yards', 'Sack yards'], idp_int_ret_yd: ['INT-Return-Yards', 'INT return yards'] };
const BY = new Map<string, Col>(); for (const g in PST) for (const x of PST[g]) if (x.pg && !BY.has(x.pg)) BY.set(x.pg, x);
for (const [k, x] of Object.entries({ fum_lost: FL, idp_int: IDP[6], idp_ff: IDP[8], idp_fum_rec: IDP[9], idp_def_td: IDP[10] })) BY.set(k, x);
const TYP: Record<string, [string, string]> = { pass_td: ['Passing-TD', 'Passing TD'], rush_td: ['Rushing-TD', 'Rushing TD'], rec_td: ['Receiving-TD', 'Receiving TD'], pass_cmp: ['Pass', 'Completion'], rush: ['Lauf', 'Run'], rec: ['Fang', 'Catch'], pass_int_td: ['Pick Six', 'Pick six'], def_int_td: ['INT-Return-TD', 'INT return TD'], def_fum_td: ['Fumble-Return-TD', 'Fumble return TD'] };
const YD: Record<string, [string, string]> = { pass: ['Passing-Yards', 'passing yards'], rush: ['Rushing-Yards', 'rushing yards'], rec: ['Receiving-Yards', 'receiving yards'], rush_rec: ['Yards aus Lauf und Fang', 'rushing + receiving yards'] };
/** Boni und Weiten: „rec_td_50p“ → „Receiving-TD ab 50 Yards“, „bonus_rec_yd_100“ → „Bonus: ab 100 Receiving-Yards“ */
function long(k: string): string {
  let m;
  if ((m = k.match(/^bonus_(pass|rush|rec|rush_rec)_yd_(\d+)$/))) return `Bonus: ${T('ab', 'from')} ${m[2]} ${T(...YD[m[1]])}`;
  if ((m = k.match(/^(?:bonus_)?([a-z_]+?)_(\d+)p$/)) && TYP[m[1]]) return `${T(...TYP[m[1]])} ${T('ab', 'from')} ${m[2]} Yards`;
  if ((m = k.match(/^fgm_(\d+)_(\d+)$/))) return `Field Goals ${m[1]}–${m[2]} Yards`;
  if ((m = k.match(/^fgm_(\d+)p$/))) return `Field Goals ${T('ab', 'from')} ${m[1]} Yards`;
  if ((m = k.match(/^fgmiss_(\d+)_(\d+)$/))) return `${T('Verschossen', 'Missed')} ${m[1]}–${m[2]} Yards`;
  if ((m = k.match(/^pts_allow_(\d+)(?:_(\d+)|p)?$/))) return `${T('Zugelassene Punkte', 'Points allowed')} ${m[1]}${m[2] ? '–' + m[2] : k.endsWith('p') ? '+' : ''}`;
  if ((m = k.match(/^yds_allow_(\d+)(?:_(\d+)|p)?$/))) return `${T('Zugelassene Yards', 'Yards allowed')} ${m[1]}${m[2] ? '–' + m[2] : k.endsWith('p') ? '+' : ''}`;
  const t = k.replace(/^(idp|def)_/, '').replace(/_/g, ' '); return t[0].toUpperCase() + t.slice(1);
}
/** lesbarer Name einer Wertung */
export const rows = (k: string) => (N[k] ? T(...N[k]) : BY.has(k) ? T(BY.get(k)!.de, BY.get(k)!.en) : long(k));
