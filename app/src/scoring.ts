// Ligaeigene Scoring-Regeln (Standard der App). Entspricht tools/scoring.py.
import { pyRound, PySum, pySum } from './pyround.js';

export type Sc = Record<string, number>;
export type Stats = Record<string, number>;

export const MISS_D: Record<string, number> = { fgmiss_0_19: 18, fgmiss_20_29: 25, fgmiss_30_39: 35, fgmiss_40_49: 45, fgmiss_50_59: 54.5, fgmiss_60p: 62 };
export const BP_CUSTOM: Sc = { int: 2, fum_rec: 2, ff: 1, safe: 4, blk_kick: 2, def_td: 6, st_td: 6 };

/** Liga-Scoring von Sleeper + eigene Regeln (FG nach Distanz, D/ST-TD 6, Punt-Return 0,1/Yd). */
export function customScoring(sc0: Sc): Sc {
  const sc: Sc = { ...sc0 };
  for (const k of Object.keys(sc)) if (k.startsWith('fgm_') || k.startsWith('fgmiss')) sc[k] = 0;
  Object.assign(sc, { fgm: 3.0, fgm_yds_over_30: 0.2, fgm_yds: 0.0 });
  for (const [k, d] of Object.entries(MISS_D)) sc[k] = pyRound(-8 + 0.1 * d, 2);
  Object.assign(sc, { idp_def_td: 6.0, def_td: 6.0, st_td: 6.0, def_st_td: 6.0, pr_yd: 0.1 });
  return sc;
}

/** Projektionen haben weder fgm_yds_over_30 noch fgmiss_50_59 → aus den Bereichen schätzen. */
export function normProj(s: Stats | undefined): Stats | undefined {
  if (!s || !Object.keys(s).length) return s;
  const o: Stats = { ...s };
  if (!('fgm_yds_over_30' in o) && o.fgm) o.fgm_yds_over_30 = 4.5 * (o.fgm_30_39 || 0) + 14.5 * (o.fgm_40_49 || 0) + 24 * (o.fgm_50p || 0);
  if (o.fgmiss_50p && !o.fgmiss_50_59 && !o.fgmiss_60p) o.fgmiss_50_59 = o.fgmiss_50p;
  return o;
}

/**
 * Ligaeigenes Scoring (Vorschlag beim Anlegen der Liga oder „Default Freak Scoring“): Änderungen gegenüber dem
 * Sleeper-Scoring der Liga. all = für alle Positionen (Offense- und IDP-Stats), DL/LB/DB = abweichende IDP-Werte
 * nur für diese Gruppe. Die Freak-Regeln (customScoring: FG nach Distanz, TDs, Return Yards …) gelten immer obendrauf.
 */
export interface ScoringOverride { all?: Sc; DL?: Sc; LB?: Sc; DB?: Sc }
export const IDP_GROUPS = ['DL', 'LB', 'DB'] as const;
const isIdpKey = (k: string) => k.startsWith('idp_');
/**
 * Wirksames Scoring:
 *  SCO = Offense (IDP-Änderungen gelten nicht für Offense-Spieler, z. B. Tackles nach einer Interception)
 *  SC  = IDP und Kicker, SCG = SC je IDP-Gruppe, DG = Abweichung je Gruppe gegenüber SC
 */
/** Freak-Regel: RB, TE und WR bekommen Punkte pro First Down (Rush und Receiving); Standard 0,5, je Liga 0, 0,5 oder 1. */
export const FD_VALUES = [0, 0.5, 1];
/** First-Down-Bonus: Freak-Standard 0,5; eigene Werte der Liga 0–5 (Vorschlag nutzt nur FD_VALUES) */
export function fdBonus(ov?: ScoringOverride | null): number { const v = ov?.all?.rush_fd; return v != null && Number.isFinite(v) && v >= 0 && v <= 5 ? v : 0.5; }
/** Stats der Team-Defense (in Freak FF nur direkt, nicht in den Duellen); Stopps gegen den Kicker extra. */
export const STOP_KEYS = ['def_forced_punts', 'def_4_and_stop'];
const DEF_EXTRA = ['sack', 'sack_yd', 'int', 'int_ret_yd', 'fum_rec', 'fum_ret_yd', 'ff', 'safe', 'blk_kick', 'blk_kick_ret_yd', 'fg_ret_yd', 'qb_hit', 'tkl', 'tkl_ast', 'tkl_loss', 'tkl_solo', 'fum_rec_td', 'def_td', 'st_td'];
export const isDefKey = (k: string) => !STOP_KEYS.includes(k) && (/^(pts_allow|yds_allow|def_|bonus_def_)/.test(k) || DEF_EXTRA.includes(k));
/** Big Plays der Team-Defense: Freak-Werte, eigene Werte der Liga ersetzen bzw. ergänzen sie. */
export function defWeights(ov?: ScoringOverride | null): Sc {
  const w: Sc = { ...BP_CUSTOM };
  for (const [k, v] of Object.entries(ov?.all || {})) if (isDefKey(k)) { if (v) w[k] = v; else delete w[k]; }
  return w;
}
/** Gewichte der Stopps gegen den Kicker (erzwungener Punt, gestoppter 4th Down). */
export const stopWeights = (ov?: ScoringOverride | null) => ({ pu: ov?.all?.def_forced_punts ?? 0.5, fd: ov?.all?.def_4_and_stop ?? 1 });
/** Scoring für RB/TE/WR und QB: Freak-Regeln (Fumble 0, Passing-FD 0, QB: Sack/Incompletion 0, INT −2), eigene Werte gehen vor. */
export function skillScoring(SCO: Sc, ov?: ScoringOverride | null): { SKILL: Sc; QBS: Sc } {
  const a = ov?.all || {}, FD = fdBonus(ov);
  const SKILL: Sc = { ...SCO, fum: a.fum ?? 0, rush_fd: FD, rec_fd: FD, pass_fd: a.pass_fd ?? 0 };
  const QBS: Sc = { ...SKILL, pass_sack: a.pass_sack ?? 0, pass_inc: a.pass_inc ?? 0, pass_int: a.pass_int ?? -2 };
  return { SKILL, QBS };
}
/** Werte, die Freak FF ohne eigene Angaben verwendet (für die Anzeige der Felder mit Freak-Regel). */
export function freakDefault(k: string, sc0: Sc): number | undefined {
  const fixed: Sc = { fum: 0, pass_fd: 0, pass_sack: 0, pass_inc: 0, pass_int: -2, def_forced_punts: 0.5, def_4_and_stop: 1 };
  if (k in fixed) return fixed[k];
  if (isDefKey(k)) return BP_CUSTOM[k] ?? 0;
  const c = customScoring(sc0);
  if (/^(fg|xp)/.test(k) || ['idp_def_td', 'def_st_td', 'pr_yd'].includes(k)) return (c[k] ?? 0) !== (sc0[k] ?? 0) ? c[k] ?? 0 : undefined;
  return undefined;
}
export function scoringWith(sc0: Sc, ov?: ScoringOverride | null) {
  const all = ov?.all || {}, off: Sc = {}, idp: Sc = {};
  for (const k in all) (isIdpKey(k) ? idp : off)[k] = all[k];
  // Freak-Regeln (customScoring) gelten, eigene Werte der Liga gehen vor
  const SCO: Sc = { ...customScoring({ ...sc0, ...off }), ...off }, SC: Sc = { ...SCO, ...idp };
  const SCG: Record<string, Sc> = {}, DG: Record<string, Sc> = {};
  for (const g of IDP_GROUPS) {
    const o = ov?.[g]; if (!o || !Object.keys(o).length) continue;
    SCG[g] = { ...SC, ...o }; DG[g] = {};
    for (const k in o) if (o[k] !== (SC[k] ?? 0)) DG[g][k] = o[k] - (SC[k] ?? 0);
  }
  /** Stats, deren Abweichung auf Sleeper-Punkte (IDP, K) aufgeschlagen wird – FG/PAT regelt customScoring selbst. */
  const extraKeys = Object.keys(all).filter(k => !/^(fg|xp)/.test(k) && !isDefKey(k) && !STOP_KEYS.includes(k));
  return { SC, SCO, SCG, DG, extraKeys };
}

/** Punkte = Σ Gewicht × Stat. Gleiche Reihenfolge und gleiche Neumaier-Summe wie PySum, aber ohne Objekt je Aufruf;
 *  Summanden 0 werden übersprungen (ändern eine Neumaier-Summe nicht). Spart den Großteil der Rechenzeit. */
export const pts = (st: Stats, sc: Sc): number => {
  let f = 0, c = 0;
  for (const k in sc) {
    const v = st[k]; if (!v) continue;
    const x = sc[k] * v; if (!x) continue;
    const t = f + x; if (Math.abs(f) >= Math.abs(x)) c += (f - t) + x; else c += (x - t) + f; f = t;
  }
  return c && isFinite(c) ? f + c : f;
};

// ---------- exakte Distanzen verschossener FGs (nflverse stats_player_week) ----------
export type NflverseMisses = Map<string, number[]>; // Schlüssel: `${woche}|${team}|${name}`
export const nk = (n: string) => (n || '').toLowerCase().replace(/\s+(jr|sr|ii|iii|iv|v)\.?$/, '').replace(/[^a-z]/g, '');
const pyStr = (s: string | undefined) => (s ?? '').trim();

/** CSV (RFC 4180) → Zeilen-Objekte. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift() || [];
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}

export function nflverseMisses(csvText: string): NflverseMisses {
  const m: NflverseMisses = new Map();
  for (const r of parseCsv(csvText)) {
    if (r.season_type !== 'REG' || !pyStr(r.fg_att) || r.fg_att === '0' || r.fg_att === '0.0') continue;
    const ds: number[] = [];
    for (const k of ['fg_missed_list', 'fg_blocked_list']) for (const x of (r[k] || '').split(';')) if (x.trim()) ds.push(Math.trunc(parseFloat(x)));
    const tm = r.team === 'LA' ? 'LAR' : r.team;
    m.set(`${parseInt(r.week)}|${tm}|${nk(r.player_display_name)}`, ds);
  }
  return m;
}

/** Zeilen [woche, team, name, distanzen] ↔ Nachschlagetabelle (so steht es in live_meta.json → fgmiss). */
export type MissRow = [number, string, string, number[]];
export const missRows = (m: NflverseMisses): MissRow[] => [...m.entries()].map(([k, ds]) => { const [w, t, n] = k.split('|'); return [+w, t, n, ds]; });
export const missesFromRows = (rows: MissRow[]): NflverseMisses => new Map(rows.map(([w, t, n, ds]) => [`${w}|${t}|${n}`, ds]));

/** Einträge je Woche (für die Suche nach Name ohne Team), einmal je Tabelle aufgebaut; Reihenfolge wie in der Tabelle. */
const WEEK_IDX = new WeakMap<NflverseMisses, Map<number, [number, string, string, number[]][]>>();
function weekIndex(m: NflverseMisses) {
  let ix = WEEK_IDX.get(m);
  if (!ix) { ix = new Map(); for (const [k, ds] of m) { const [w, t, n] = k.split('|'); const ww = +w; if (!ix.has(ww)) ix.set(ww, []); ix.get(ww)!.push([ww, t, n, ds]); } WEEK_IDX.set(m, ix); }
  return ix;
}
/** Ersetzt die Bereichs-Schätzung verschossener FGs durch die exakte Distanz. */
export function missExact(nfv: NflverseMisses | null, s: Stats, w: number, team: string | undefined, name: string, sc: Sc): [number, any[]] | null {
  const n = s.fgmiss || 0;
  if (!n || !nfv || !nfv.size) return null;
  const key = nk(name);
  let ds = nfv.get(`${w}|${team}|${key}`);
  const byWeek = weekIndex(nfv).get(w) || [];
  if (ds === undefined) {
    const c = byWeek.filter(([, , kk]) => kk === key);
    ds = c.length === 1 ? c[0][3] : undefined;
  }
  if (ds === undefined) {
    const last = key.slice(-6);
    const c = byWeek.filter(([, tt, kk]) => tt === team && kk.endsWith(last));
    ds = c.length === 1 ? c[0][3] : undefined;
  }
  if (ds === undefined || ds.length !== pyRound(n)) return null;
  const e = new PySum(); for (const k in sc) if (k.startsWith('fgmiss')) e.add((s[k] || 0) * sc[k]);
  const est = e.value;
  const ex = pyRound(pySum(ds.map(d => -8 + 0.1 * d)), 2);
  return [ex - est, [['fgmiss', ds.length, ex, ds]]];
}
