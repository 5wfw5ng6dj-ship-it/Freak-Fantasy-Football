/**
 * Zusatzdaten der Website (jn, pinfo, roster, extra, bye, sched, raw, opp, live_meta, hist).
 * 1:1-Portierung von tools/build_extra.py.
 */
import { pyRound, PySum, pySum } from './pyround.js';
import { olPositionsFrom } from './olpick.js';
import { skillScoring, scoringWith, missRows, parseCsv, pts, type Sc, type Stats } from './scoring.js';
import { loadMisses } from './build.js';
import type { Source } from './source.js';

const M: Record<string, string> = { QB: 'QB', RB: 'RBTE', FB: 'RBTE', TE: 'RBTE', WR: 'WR', K: 'K', DL: 'DL', DE: 'DL', DT: 'DL', NT: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', DB: 'DB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB' };
const OPG: Record<string, string> = { QB: 'QB', RB: 'RB', FB: 'RB', TE: 'TE', WR: 'WR', DE: 'DL', DT: 'DL', NT: 'DL', DL: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB', DB: 'DB' };
const FAPOS = new Set(['QB', 'RB', 'WR', 'TE', 'K', 'DL', 'DE', 'DT', 'NT', 'LB', 'ILB', 'OLB', 'DB', 'CB', 'S', 'SS', 'FS']);
const OLP = new Set(['OL', 'OT', 'OG', 'G', 'T', 'C']);
const isAlpha = (s: string) => /^[A-Za-z]+$/.test(s);
const isNum = (v: unknown): v is number => typeof v === 'number';
/** Pythons float(x): None/Fehler → null. */
function num(x: unknown): number | null {
  if (x === null || x === undefined) return null;
  if (typeof x === 'number') return x;
  if (typeof x === 'boolean') return x ? 1 : 0;
  if (typeof x !== 'string') return null;
  const t = x.trim().replace(/_/g, '');
  if (!t || !/^[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?|inf(inity)?|nan)$/i.test(t)) return null;
  return /inf/i.test(t) ? (t.startsWith('-') ? -Infinity : Infinity) : /nan/i.test(t) ? NaN : Number(t);
}

export type ExtraFiles = Record<'jn' | 'pinfo' | 'roster' | 'extra' | 'bye' | 'sched' | 'raw' | 'opp' | 'live_meta' | 'hist', any>;

export async function buildExtra(src: Source, D: any, opt: { log?: (...a: any[]) => void } = {}): Promise<ExtraFiles> {
  const log = opt.log ?? (() => {});
  const [P, L, R, SCH0] = await Promise.all(['players', 'league', 'rosters', 'schedule'].map(p => src.json(p)));
  const SCH: any[] = SCH0 || [];
  const SC0: Sc = L.scoring_settings, { SC, SCO, SCG, extraKeys } = scoringWith(SC0, D.scoringOverride);
  const NW: number = D.weeks.length;
  const ST: Record<number, Record<string, Stats>> = {};
  await Promise.all(Array.from({ length: NW }, (_, i) => i + 1).map(async w => { ST[w] = (await src.json(`stats/w${w}`)) || {}; }));
  const SEAS: Record<number, Record<string, Stats>> = {};
  await Promise.all([2023, 2024, 2025, 2026].map(async y => { SEAS[y] = (await src.json(`season_${y}`)) || {}; }));
  const { SKILL, QBS } = skillScoring(SCO, D.scoringOverride);
  const spts = (s: Stats) => { const t = new PySum(); for (const k in s) { const v = s[k]; if (k in SC && isNum(v)) t.add(v * SC[k]); } return pyRound(t.value, 1); };
  const sxOf = (s: Stats, sc: Sc) => { const o: any[] = []; for (const k in sc) { const wt = sc[k]; if (wt && s[k] && !k.startsWith('pts_allow') && !k.startsWith('yds_allow')) o.push([k, pyRound(s[k], 2), pyRound(s[k] * wt, 2)]); } return o; };

  // --- Namen → Player-ID (Kader zuerst, dann Aufstellungen) ---
  const names = new Map<string, string>();
  for (const r of R) for (const pid of r.players || []) { const p = P[pid]; if (p && p.position !== 'DEF' && p.full_name) names.set(p.full_name, pid); }
  const byname = new Map<string, string[]>();
  for (const pid in P) { const p = P[pid]; if (p.full_name) { if (!byname.has(p.full_name)) byname.set(p.full_name, []); byname.get(p.full_name)!.push(pid); } }
  const lineup = new Map<string, string>();
  for (const ws of D.weeks.concat(D.next ? [D.next.games] : [])) for (const g of ws) for (const sd of g) for (const p of sd.p) { if (p.length > 8 && p[8] === 'ol') continue; lineup.set(p[0], p[1]); }
  for (const [n, pos] of lineup) {
    if (names.has(n)) continue;
    const all = byname.get(n) || [], c0 = all.filter(x => P[x].position === pos), c = c0.length ? c0 : all;
    if (c.length) names.set(n, c[0]);
  }
  const started: Set<string>[] = D.weeks.map((ws: any[]) => new Set(ws.flatMap(g => g.flatMap((sd: any) => sd.p.map((p: any) => p[0])))));

  // --- jn + pinfo ---
  const jn: Record<string, string> = {}, pinfo: Record<string, any> = {};
  for (const [n, pid] of names) {
    const p = P[pid] || {};
    if (p.number !== null && p.number !== undefined) jn[n] = String(p.number);
    const h = num(p.height), w = num(p.weight);
    const s: Record<string, any> = {};
    for (const y of [2023, 2024, 2025]) { const st = SEAS[y][pid]; if (st && st.gp) s[String(y)] = [spts(st), Math.trunc(st.gp)]; }
    pinfo[n] = { h: h ? pyRound(h * 2.54) : null, w: w ? pyRound(w * 0.4536) : null, hi: h ? pyRound(h) : null, wl: w ? pyRound(w) : null, age: p.age ?? null, exp: p.years_exp ?? null, col: p.college ?? null, tm: p.team ?? null, num: p.number ?? null, s };
  }

  // --- roster ---
  const ros: Record<string, any[]> = {};
  for (const r of R) {
    const st = new Set(r.starters || []), ir = new Set(r.reserve || []), tx = new Set(r.taxi || []);
    const rows: any[] = [];
    for (const pid of r.players || []) {
      const p = P[pid] || {}, s: Stats = SEAS[2026][pid] || {};
      let n: string, pos: string, tm: string;
      if (p.position === 'DEF' || !Object.keys(p).length) { n = pid + ' DEF'; pos = 'DEF'; tm = pid; }
      else { n = p.full_name || pid; pos = 'position' in p ? p.position : ''; tm = p.team || 'FA'; }
      rows.push([n, pos, tm, p.age ?? null, p.years_exp ?? null, ir.has(pid) ? 'IR' : tx.has(pid) ? 'TX' : st.has(pid) ? 'S' : 'BN', spts(s), Math.trunc(s.gp || 0), p.injury_status || '', p.number ?? null]);
    }
    ros[r.roster_id] = rows;
  }

  // --- extra (Bankwochen nach Duell-Scoring) ---
  const extra: Record<string, any> = {};
  for (const r of R) for (const pid of r.players || []) {
    const pi = P[pid];
    if (!pi || pi.position === 'DEF') continue;
    const n: string = pi.full_name || pid, pos: string = 'position' in pi ? pi.position : '';
    let gg: string | undefined = M[pos];
    if (gg === undefined) for (const f of pi.fantasy_positions || []) if (M[f]) { gg = M[f]; break; }
    if (!gg) continue;
    const ent: Record<number, any> = {};
    for (let w = 1; w <= NW; w++) {
      if (started[w - 1].has(n)) continue;
      const s = ST[w][pid];
      if (!s || !(s.gp || s.off_snp || s.def_snp)) continue;
      const sc = ['DL', 'LB', 'DB'].includes(gg) ? (SCG[gg] || SC) : gg === 'K' ? SC : (gg === 'QB' ? QBS : SKILL);
      let v = pts(s, sc);
      const sx = sxOf(s, sc);
      const py = s.penalty_yd || 0, pc = s.penalty || 0;
      if (py) { sx.push(['penalty_yd', py, pyRound(-0.1 * py, 2)]); v += -0.1 * py; }
      else if (pc && gg === 'K') { sx.push(['penalty_k', pc, pyRound(-0.5 * pc, 2)]); v += -0.5 * pc; }
      ent[w] = [pyRound(v, 2), sx];
    }
    extra[n] = { pos, g: gg, t: r.roster_id, w: ent };
  }

  // --- bye + sched ---
  const teams = new Set<string>(); for (const g of SCH) { teams.add(g.home); teams.add(g.away); }
  const bye: Record<string, number> = {};
  for (const t of teams) { const ws = new Set(SCH.filter(g => g.home === t || g.away === t).map(g => g.week)); for (let w = 1; w <= 18; w++) if (!ws.has(w)) { bye[t] = w; break; } }
  const sch: Record<string, any[]> = {};
  for (const g of SCH) (sch[String(g.week)] ||= []).push([g.away, g.home, g.date || '']);

  // --- raw (Summen Wochen 1..NW) ---
  const rawo: Record<string, any> = {};
  for (const [n, pid] of names) {
    const tot: Record<string, number> = {}; let gp = 0;
    for (let w = 1; w <= NW; w++) {
      const s = ST[w][pid]; if (!s) continue;
      if (s.gp) gp++;
      for (const k in s) { const v = s[k]; if (isNum(v) && !k.startsWith('pos_rank') && !k.startsWith('rank_')) tot[k] = (tot[k] ?? 0) + v; }
    }
    if (gp) { const o: Record<string, number> = {}; for (const k in tot) if (tot[k]) o[k] = pyRound(tot[k], 2); rawo[n] = { g: gp, s: o }; }
  }

  // --- opp (Volumen je Spieler und Woche, auch Free Agents mit Stammrolle) ---
  const tplays = (w: number, t: string) => { const a = t ? ST[w]['TEAM_' + t] : undefined; return a ? (a.rush_att ?? 0) + (a.pass_att ?? 0) : 0; };
  const nameIds = new Set(names.values());
  const cand = new Set(nameIds);
  for (let w = 1; w <= NW; w++) for (const pid in ST[w]) {
    if (pid.startsWith('TEAM_') || cand.has(pid)) continue;
    const s = ST[w][pid], p = P[pid] || {}, g = OPG[p.position];
    if (!g) continue;
    const [sn, tm] = ['QB', 'RB', 'WR', 'TE'].includes(g) ? [s.off_snp ?? 0, s.tm_off_snp ?? 0] : [s.def_snp ?? 0, s.tm_def_snp ?? 0];
    if (tm && sn / tm >= 0.5) cand.add(pid);
  }
  const oppo: Record<string, any> = {};
  // Kaderspieler zuerst; ein gleichnamiger Free Agent überschreibt sie nicht (in build_extra.py hing das von der Set-Reihenfolge ab)
  const candOrd = [...cand].sort((a, b) => Number(nameIds.has(b)) - Number(nameIds.has(a)));
  for (const pid of candOrd) {
    const p = P[pid] || {}, g = OPG[p.position], n = p.full_name;
    if (!g || !n) continue;
    if (oppo[n] && !nameIds.has(pid)) continue;
    const t: string = p.team || '';
    const rows: any[] = [];
    for (let w = 1; w <= NW; w++) {
      const s = ST[w][pid];
      if (!s || !s.gp) continue;
      const off = ['QB', 'RB', 'WR', 'TE'].includes(g);
      const [sn, tm] = off ? [s.off_snp ?? 0, s.tm_off_snp ?? 0] : [s.def_snp ?? 0, s.tm_def_snp ?? 0];
      if (!sn) continue;
      const sc = g === 'QB' ? QBS : (off ? SKILL : SCG[g] || SC);
      const pt = pyRound(pts(s, sc), 1);
      const G = (k: string) => pyRound(s[k] || 0, 1);
      if (off) rows.push([w, pt, sn, tm, G('rush_att') + G('rec_tgt'), tplays(w, t), G('rush_rz_att'), G('rec_rz_tgt'), G('rec_tgt'), G('rush_td'), G('rec_td'), G('pass_att') + G('pass_sack'), G('pass_td'), G('pass_rz_att')]);
      else rows.push([w, pt, sn, tm, G('idp_qb_hit'), G('idp_sack'), G('idp_pass_def'), G('idp_int'), G('idp_tkl_solo') + G('idp_tkl_ast')]);
    }
    if (rows.length >= 2) {
      oppo[n] = { p: g, t, w: rows };
      if (!nameIds.has(pid)) {
        const xs: Record<number, any[]> = {};
        for (let w = 1; w <= NW; w++) {
          const s = ST[w][pid]; if (!s || !s.gp) continue;
          const sc = g === 'QB' ? QBS : (['RB', 'WR', 'TE'].includes(g) ? SKILL : SCG[g] || SC);
          const sx = sxOf(s, sc); if (sx.length) xs[w] = sx;
        }
        if (Object.keys(xs).length) oppo[n].x = xs;
      }
    }
  }

  // --- live_meta ---
  const lids = new Set<string>(); for (const r of R) for (const k of ['players', 'starters', 'reserve', 'taxi']) for (const x of r[k] || []) lids.add(x);
  const lpl: Record<string, any> = {};
  // [7] = Sleeper-Rang (search_rank, ADP-nah); 9999999 = ohne Rang
  const rank = (p: any) => Number.isFinite(p.search_rank) && p.search_rank < 9999 ? p.search_rank : null;
  const row = (pid: string, p: any) => [p.full_name || pid, p.position || '', p.team || '', [...(p.fantasy_positions || [])], p.injury_status || '', p.age ?? null, p.years_exp ?? null, rank(p)];
  for (const pid of lids) { const p = P[pid]; if (p) lpl[pid] = row(pid, p); }
  // Free Agents: aktive Spieler; verletzte (IR, PUP …) nur mit gutem Rang – für Redraft-Empfehlungen (kommt er zurück?)
  for (const pid in P) { const p = P[pid]; if (pid in lpl || !p.team || !FAPOS.has(p.position) || !p.full_name) continue; if (p.status !== 'Active' && !(p.injury_status && (rank(p) ?? 99999) <= 400)) continue; lpl[pid] = row(pid, p); }
  const olm: Record<string, string> = {}; for (const pid in P) { const p = P[pid]; if (OLP.has(p.position) && p.team) olm[pid] = p.team; }
  const linj: Record<string, any> = {};
  for (const pid in lpl) { const p = P[pid]; if (p && (p.injury_status || p.injury_body_part)) linj[pid] = [p.injury_status || '', p.injury_body_part || '', p.injury_start_date || '', (p.injury_notes || '').slice(0, 160), p.practice_participation || '', p.news_updated || 0]; }
  const sto: Record<string, [number, number][]> = {};
  for (let w = 1; w <= NW; w++) for (const tm in ST[w]) { const s = ST[w][tm]; if (isAlpha(tm) && tm.length <= 3 && s.gp) (sto[tm] ||= []).push([s.def_forced_punts ?? 0, s.def_4_and_stop ?? 0]); }
  const SCD: Sc = {}; for (const k of Object.keys(SC).filter(k => ['st_td', 'pr_yd', 'idp_def_td', 'def_st_td'].includes(k) || k.startsWith('idp_') || extraKeys.includes(k))) if (SC[k] !== (SC0[k] ?? 0)) SCD[k] = pyRound(SC[k] - (SC0[k] ?? 0), 4);
  const stopAvg: Record<string, number[]> = {}; for (const k in sto) { const v = sto[k]; if (v.length) stopAvg[k] = [pyRound(pySum(v.map(x => x[0])) / v.length, 2), pyRound(pySum(v.map(x => x[1])) / v.length, 2)]; }
  const nfv = await loadMisses(src, L.season);
  let olpos = src.olPositions ? await src.olPositions(L.season) : null;
  if (!olpos) { const t = src.nflverseRosterCsv ? await src.nflverseRosterCsv(L.season) : null; olpos = olPositionsFrom(t ? parseCsv(t) : [], P); }
  const live_meta = { league: L.league_id, season: L.season, ltype: L.settings?.type ?? 2, rp: L.roster_positions.filter((x: string) => x !== 'BN'), rpAll: L.roster_positions, SC, SC0, SCD, players: lpl, ol: olm, inj: linj, stopAvg, fgmiss: nfv ? missRows(nfv) : [], olpos, ...(D.scoringOverride ? { scoringOverride: D.scoringOverride, SCO } : {}) };

  // --- hist (Transaktionen je Spieler) ---
  const hist: Record<string, any[]> = {};
  const TX = await Promise.all(Array.from({ length: 19 }, (_, w) => src.json(`tx/w${w}`)));
  TX.forEach((T, w) => {
    for (const t of (T || []) as any[]) {
      if (t.status !== 'complete') continue;
      const ty = t.type, ts = t.status_updated || t.created || 0, bid = (t.settings || {}).waiver_bid;
      for (const [act, d] of [['add', t.adds || {}], ['drop', t.drops || {}]] as [string, Record<string, any>][]) for (const pid in d) {
        const rid = d[pid], p = P[pid];
        if (!p) continue;
        const n = p.full_name || (p.position === 'DEF' ? pid + ' DEF' : pid);
        const other = ty === 'trade' ? ((act === 'add' ? (t.drops || {})[pid] : (t.adds || {})[pid]) ?? null) : null;
        (hist[n] ||= []).push([w, ts, ty, act, rid, other, act === 'add' ? (bid ?? null) : null]);
      }
    }
  });
  for (const n in hist) hist[n].sort((a, b) => a[1] - b[1]);

  log(`Zusatzdaten: ${Object.keys(jn).length} Rückennummern, ${Object.keys(pinfo).length} Profile, ${Object.values(ros).reduce((a, v) => a + v.length, 0)} Kaderspieler, ${Object.values(extra).reduce((a: number, v: any) => a + Object.keys(v.w).length, 0)} Bankwochen, ${Object.keys(bye).length} Bye-Teams, ${Object.keys(rawo).length} Spieler mit Roh-Stats, ${Object.keys(hist).length} Spieler mit Transaktionen`);
  return { jn, pinfo, roster: ros, extra, bye, sched: sch, raw: rawo, opp: oppo, live_meta, hist };
}
