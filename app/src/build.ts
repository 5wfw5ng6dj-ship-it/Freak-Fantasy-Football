/**
 * Rechenkern: erzeugt aus einer Sleeper-Liga das Datenobjekt der Website (data.json).
 * 1:1-Portierung von tools/build.py, damit beide Ergebnisse identisch sind.
 */
import { pyRound, PySum, pySum } from './pyround.js';
import { duelCount, type DuelCount } from './duels.js';
import { olAutoFrom } from './olpick.js';
import { REF_LEAGUE, TRACK_KEYS } from './balance.js';
import { BP_CUSTOM, isDefKey, STOP_KEYS, defWeights, stopWeights, skillScoring, scoringWith, type ScoringOverride, missExact, missesFromRows, nflverseMisses, normProj, pts, type NflverseMisses, type Sc, type Stats } from './scoring.js';
import type { Source } from './source.js';
import { applyLineups, type Lineups } from './lineup.js';
import { hash64, type WeekCache } from './weekcache.js';

const M: Record<string, string> = { QB: 'QB', RB: 'RBTE', FB: 'RBTE', TE: 'RBTE', WR: 'WR', K: 'K', DL: 'DL', DE: 'DL', DT: 'DL', NT: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', DB: 'DB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB' };
const OFF = new Set(['QB', 'RBTE', 'WR']);
const OLPOS = new Set(['OL', 'OT', 'OG', 'G', 'T', 'C']);
const REF = { pm: 0.145, ps: 0.067, tm: 0.089, ts: 0.060, ym: 2.41, ys: 0.94, cs: 0.80 };
const B_ = 0.5, S_ = 1.1;
const curve = (z: number) => 50 + 50 * Math.tanh((z + B_) / S_);
const clampF = (x: number) => Math.min(1.2, Math.max(0.8, x));
const isAlpha = (s: string) => /^[A-Za-z]+$/.test(s);

export interface BuildOptions { now?: Date; log?: (...a: any[]) => void; /** in der App gesetzte Aufstellungen (ersetzen die Sleeper-Starter) */ lineups?: Lineups;
  /** ligaeigenes Scoring (ligaweit und/oder je IDP-Position) */ scoringOverride?: ScoringOverride | null;
  /** ligaeigene Zahl der Duelle (sonst der Vorschlag aus den Kaderplätzen) */ duels?: DuelCount | null;
  /** zusätzlich mitgezählte Stats (Einrichtung: alle bearbeitbaren Felder, damit jede Änderung messbar ist) */ track?: string[];
  /** abgeschlossene Wochen nur neu berechnen, wenn sich ihre Eingaben ändern */ weekCache?: WeekCache;
  /** Version des Rechenkerns (Teil jedes Cache-Schlüssels) */ engine?: string }

export async function buildLeague(src: Source, opt: BuildOptions = {}) {
  const log = opt.log ?? (() => {});
  const now = opt.now ?? new Date();
  const [P, L, users, R, state, picksRaw] = await Promise.all(['players', 'league', 'users', 'rosters', 'state', 'picks'].map(p => src.json(p)));
  // Aufstellungen aus der App: übergeben (App) oder vom Server zwischengespeichert (Daten-Aktualisierung); sonst Sleeper
  const appData: any = opt.lineups === undefined && src.appLineups ? await src.appLineups() : null;
  const LU = opt.lineups ?? appData?.lineups ?? undefined;
  const picksAll: any = JSON.parse(JSON.stringify(picksRaw || {}));
  for (const [w, v] of Object.entries((appData?.ol || {}) as Record<string, Record<string, any>>)) for (const [rid, pk] of Object.entries(v)) if (pk && pk.kind === 'team' && pk.team) (picksAll[w] ||= {})[rid] = pk.team;
  // keine OL-Wahl mehr ab olAutoFrom: dann zählt immer die Line des aufgestellten QB
  const OLA = olAutoFrom(L.season); for (const w of Object.keys(picksAll)) if (+w >= OLA) delete picksAll[w];
  if (!L) throw new Error('Liga nicht gefunden – Liga-ID prüfen');
  const rp: string[] = L.roster_positions.filter((p: string) => p !== 'BN');
  const SC0: Sc = L.scoring_settings;
  const { SC, SCO, SCG, DG, extraKeys } = scoringWith(SC0, opt.scoringOverride);
  const DC = opt.duels || duelCount(L.roster_positions);  // ligaeigene Wahl, sonst Vorschlag aus den Kaderplätzen
  // Stats mit Gewicht 0 mitführen, damit der Scoring-Vorschlag sie messen kann (nicht in der Referenzliga: identisch zu build.py)
  const TRACK = opt.scoringOverride || opt.track || L.league_id !== REF_LEAGUE ? [...new Set([...TRACK_KEYS, ...(opt.track || []), ...Object.values(opt.scoringOverride || {}).flatMap(o => Object.keys(o || {}))])] : null;
  let nfv: NflverseMisses | null = null;
  nfv = await loadMisses(src, L.season);
  log('nflverse-Kicker:', nfv ? nfv.size : 0);
  let CURW = 0;
  const DSC: Sc = {};
  // Abweichung vom Sleeper-Scoring für Spieler, deren Punkte aus Sleeper kommen (IDP in abgeschlossenen Wochen)
  for (const k in SC) if ((['st_td', 'pr_yd', 'idp_def_td', 'def_st_td'].includes(k) || k.startsWith('idp_') || extraKeys.includes(k)) && SC[k] !== (SC0[k] ?? 0)) DSC[k] = SC[k] - (SC0[k] ?? 0);
  const U: Record<string, any> = Object.fromEntries((users as any[]).map(u => [u.user_id, u]));
  const BP = defWeights(opt.scoringOverride), STW = stopWeights(opt.scoringOverride);
  const { SKILL, QBS } = skillScoring(SCO, opt.scoringOverride);
  const offpos = (pid: string) => { for (const f of [P[pid].position, ...(P[pid].fantasy_positions || [])]) if (OFF.has(M[f])) return M[f]; return undefined; };
  const group = (slot: string, pid: string): string | undefined => {
    if (slot === 'FLEX' || slot === 'REC_FLEX' || slot === 'SUPER_FLEX' || slot === 'WRRB_FLEX') return offpos(pid);
    if (slot === 'IDP_FLEX') return M[P[pid].position];
    // Einzelpositionen anderer Ligen (DE, DT, CB, S …) auf die Duellgruppen abbilden
    return ({ RB: 'RBTE', TE: 'RBTE' } as Record<string, string>)[slot] ?? M[slot] ?? slot;
  };
  // Teams ohne Manager (Liga noch nicht voll): Platzhaltername, damit die Liga trotzdem lädt
  const teams = (R as any[]).map(r => { const u = U[r.owner_id]; return { id: r.roster_id, mgr: u?.display_name || `Team ${r.roster_id}`, name: (u?.metadata || {}).team_name || '', div: r.settings?.division }; });
  const done = state.season_type !== 'regular' ? 99 : state.week - 1;
  const DONE = new Set<string>();
  const ACT: Record<string, Stats> = {};

  function sideOf(x: any, st: Record<string, Stats>, proj: boolean, stopavg: Record<string, [number, number]> | null = null, slots: string[] | null = null): any {
    const pl: any[] = []; let dfn: string | null = null;
    const sl = slots || rp, starters: string[] = x.starters || [];
    for (let i = 0; i < Math.min(sl.length, starters.length); i++) {
      const slot = sl[i], pid = starters[i];
      if (pid === '0') continue;
      if (slot === 'DEF') { dfn = pid; continue; }
      const pinfo = P[pid] || {}; const n: string = pinfo.full_name || pid; const pos: string = pinfo.position || '';
      const fin = proj && DONE.has(pinfo.team);
      if (fin) {
        const e = sideOf({ starters: [pid], players_points: x.players_points || {}, roster_id: x.roster_id, points: 0 }, ACT, false, null, [slot]).p;
        if (e.length) { e[0].push('fin'); pl.push(e[0]); }
        continue;
      }
      let s: Stats = st[pid] || {};
      if (proj) s = normProj(s)!;
      let v: number, gg: string | undefined, mx: [number, any[]] | null = null;
      if (slot === 'K') {
        v = pts(s, SC); gg = 'K';
        mx = proj ? null : missExact(nfv, s, CURW, pinfo.team, n, SC);
        if (mx) v += mx[0];
      } else {
        gg = group(slot, pid);
        v = OFF.has(gg!) ? pts(s, gg === 'QB' ? QBS : SKILL) : (proj ? pts(s, SCG[gg!] || SC) : (x.players_points[pid] ?? 0) + pts(s, DSC) + (DG[gg!] ? pts(s, DG[gg!]) : 0));
      }
      const sc = ['DL', 'LB', 'DB'].includes(gg!) ? (SCG[gg!] || SC) : gg === 'K' ? SC : (gg === 'QB' ? QBS : SKILL);
      let sx: any[] = [];
      for (const k in sc) { const w = sc[k]; if (w && s[k] && !k.startsWith('pts_allow') && !k.startsWith('yds_allow')) sx.push([k, pyRound(s[k], 2), pyRound(s[k] * w, 2)]); }
      // bei ligaeigenem Scoring auch Stats mit Gewicht 0 mitführen, damit der Vorschlag sie weiter messen kann
      if (TRACK) for (const k of TRACK) if (!sc[k] && s[k]) sx.push([k, pyRound(s[k], 2), 0]);
      if (slot === 'K' && mx) sx = sx.filter(e => !e[0].startsWith('fgmiss')).concat(mx[1]);
      if (!proj) {
        const py = s.penalty_yd || 0, pc = s.penalty || 0;
        if (py) { sx.push(['penalty_yd', py, pyRound(-0.1 * py, 2)]); v += -0.1 * py; }
        else if (pc && gg === 'K') { sx.push(['penalty_k', pc, pyRound(-0.5 * pc, 2)]); v += -0.5 * pc; }
      }
      pl.push([n, pos, gg, pyRound(v, 2), slot, proj ? (pinfo.injury_status || '') : '', proj ? (Object.keys(s).length ? 1 : 0) : 1, sx]);
    }
    let ds: Stats = dfn ? (st[dfn] || {}) : {};
    if (proj && dfn !== null && DONE.has(dfn)) ds = ACT[dfn] || {};
    let pu = 0, fd = 0, orig: number;
    if (proj && !(dfn !== null && DONE.has(dfn))) { const a = (stopavg || {})[dfn as string] || [0, 0]; pu = pyRound(a[0], 2); fd = pyRound(a[1], 2); }
    else if (proj) { pu = ds.def_forced_punts ?? 0; fd = ds.def_4_and_stop ?? 0; }
    if (proj) {
      const pp = x.players_points || {}; const t = new PySum();
      for (const pid of (x.starters || []) as string[]) { if (pid === '0') continue; t.add((DONE.has((P[pid] || {}).team) || (pid === dfn && DONE.has(dfn))) ? (pp[pid] ?? 0) : pts(st[pid] || {}, SC0)); }
      orig = pyRound(t.value, 2);
    } else { pu = ds.def_forced_punts ?? 0; fd = ds.def_4_and_stop ?? 0; orig = pyRound(x.points, 2); }
    const bx: Record<string, number> = {}; for (const k in BP) if (ds[k]) bx[k] = pyRound(ds[k], 2);
    let qbt = '';
    for (let i = 0; i < Math.min(sl.length, starters.length); i++) {
      const slot = sl[i], pid = starters[i];
      if (slot === 'QB' && pid !== '0') {
        const cur: string = (P[pid] || {}).team || '';
        const qs: Stats = (!proj || DONE.has(cur)) ? ((proj && DONE.has(cur) ? ACT : st)[pid] || {}) : {};
        qbt = cur;
        if (qs.pass_att) {
          const cand = Object.entries(st).filter(([k, v]) => k.startsWith('TEAM_') && (v.pass_att ?? 0) >= (qs.pass_att ?? 0) && (v.pass_yd ?? 0) >= (qs.pass_yd ?? 0)).map(([k]) => k.slice(5));
          if (!cand.includes(cur)) {
            const ex = Object.entries(st).filter(([k, v]) => k.startsWith('TEAM_') && v.pass_att === qs.pass_att && v.pass_yd === qs.pass_yd).map(([k]) => k.slice(5));
            if (ex.length === 1) qbt = ex[0];
          }
        }
        break;
      }
    }
    const bps = new PySum(); for (const k in BP) bps.add(BP[k] * (ds[k] ?? 0)); const bp = bps.value;
    return { t: x.roster_id, qbt, o: orig, p: pl, def: dfn || '', st: pyRound(STW.pu * pu + STW.fd * fd, 2), pu, fd, bx, bp: pyRound(bp, 2) };
  }

  // Schlüssel einer abgeschlossenen Woche: alles, was sideOf(…, proj = false) liest – Scoring, Plätze, Matchups (mit Startern und
  // Sleeper-Punkten), Stats der Starter und der Teams, Spielerdaten der Starter und die Kicker-Distanzen dieser Woche.
  const SKEY = hash64(JSON.stringify([opt.engine ?? '', SC, SCO, SCG, DG, DSC, rp, TRACK, SKILL, QBS]));
  function weekKey(w: number, st: Record<string, Stats>, m: any[]): string {
    const ids = new Set<string>(); for (const x of m) for (const p of x.starters || []) if (p !== '0') ids.add(p);
    const pl: any[] = [], ss: any[] = [];
    for (const p of [...ids].sort()) { const q = P[p] || {}; pl.push([p, q.full_name, q.position, q.fantasy_positions, q.team]); ss.push([p, st[p] || null]); }
    const tm = Object.keys(st).filter(k => k.startsWith('TEAM_')).sort().map(k => [k, st[k].pass_att, st[k].pass_yd]);
    const mm = m.map(x => [x.roster_id, x.matchup_id, x.starters, x.players_points, x.points]);
    const nf = nfv ? [...nfv.entries()].filter(([k]) => k.startsWith(w + '|')) : null;
    return `w${w}-` + hash64(JSON.stringify([SKEY, w, mm, pl, ss, tm, nf]));
  }

  const pairs = (m: any[]) => {
    const g = new Map<number, any[]>();
    for (const x of m) if (x.matchup_id !== null && x.matchup_id !== undefined) { if (!g.has(x.matchup_id)) g.set(x.matchup_id, []); g.get(x.matchup_id)!.push(x); }
    return [...g.keys()].sort((a, b) => a - b).map(k => g.get(k)!).filter(v => v.length === 2);
  };

  // Playoff-Start 0 = Liga ohne Playoffs: reguläre Saison bis Woche 18
  const NOPO = L.settings.playoff_week_start === 0;
  const REG = NOPO ? 18 : (L.settings.playoff_week_start ?? 15) - 1;   // letzte Woche der regulären Saison
  // Playoff-Wochen wie bei Sleeper: Runden des Turnierbaums bzw. der Trostrunde (bis zu 8 schlechteste Teams),
  // Option „2-Wochen-Finale“ (playoff_round_type 1) bzw. „2 Wochen je Runde“ (2) verlängert entsprechend
  const POT = L.settings.playoff_teams ?? 8, NLB = Math.min(8, Math.max(0, (L.total_rosters ?? 0) - POT));
  const RND = Math.max(1, Math.ceil(Math.log2(Math.max(2, POT))), NLB > 1 ? Math.ceil(Math.log2(NLB)) : 0);
  const PRT = L.settings.playoff_round_type ?? 0;
  const NPO = NOPO ? 0 : Math.min(18 - REG, PRT === 2 ? 2 * RND : PRT === 1 ? RND + 1 : RND);   // Playoff-Wochen
  const weeks: any[] = []; const stops: Record<string, [number, number][]> = {};
  for (let w = 1; w <= Math.min(REG, done); w++) {
    const [st, m0] = await Promise.all([src.json(`stats/w${w}`), src.json(`matchups/w${w}`)]);
    const m = m0 && applyLineups(w, m0, LU, rp, R, P, log);
    // Liga startet mitten in der Saison: Wochen vor ihrem ersten Spieltag (keine Begegnungen) bleiben leer, gezählt wird weiter
    // Ebenso Wochen, die Sleeper nach einem späten Draft mit Begegnungen, aber ohne einen einzigen Punkt führt (abgeschlossene NFL-Woche)
    if (st && Array.isArray(m0) && (!m0.some((x: any) => x.matchup_id != null) || !m0.some((x: any) => x.points)) && weeks.every(x => !x.length)) {
      for (const [tm, s] of Object.entries(st as Record<string, Stats>)) if (isAlpha(tm) && tm.length <= 3 && s.gp) (stops[tm] ||= []).push([s.def_forced_punts ?? 0, s.def_4_and_stop ?? 0]);
      weeks.push([]); continue;
    }
    if (!st || !m || !(m as any[]).some(x => x.points)) break;
    for (const [tm, s] of Object.entries(st as Record<string, Stats>)) if (isAlpha(tm) && tm.length <= 3 && s.gp) (stops[tm] ||= []).push([s.def_forced_punts ?? 0, s.def_4_and_stop ?? 0]);
    CURW = w;
    const key = opt.weekCache ? weekKey(w, st, m as any[]) : '';
    let res = key ? await opt.weekCache!.get(key) : null;
    if (!res) { res = pairs(m).map(pr => pr.map(x => sideOf(x, st, false))); if (key) await opt.weekCache!.set(key, res); }
    weeks.push(res);
  }

  let nxt: any = null; let nw = weeks.length + 1;
  // noch kein Spieltag der Liga: nächste Woche = erste Woche mit Begegnungen (z. B. Start nach dem Draft mitten in der Saison)
  if (weeks.every(x => !x.length)) {
    for (let w = nw; w <= REG; w++) {
      const mw = await src.json(`matchups/w${w}`);
      if (Array.isArray(mw) && mw.some((x: any) => x.matchup_id != null)) { while (weeks.length < w - 1) weeks.push([]); nw = w; break; }
    }
  }
  const [pj, mn0, SCH0, actNw] = await Promise.all([src.json(`proj/proj_w${nw}`), src.json(`matchups/w${nw}`), src.json('schedule'), src.json(`stats/w${nw}`)]);
  const mn = mn0 && applyLineups(nw, mn0, LU, rp, R, P, log);
  for (const g of (SCH0 || []) as any[]) if (g.week === nw && g.status === 'complete') { DONE.add(g.home); DONE.add(g.away); }
  Object.assign(ACT, actNw || {});
  if (!Object.keys(ACT).length) DONE.clear();
  CURW = nw;
  const avg: Record<string, [number, number]> = {};
  const asof = fmtDT(now);
  for (const [k, v] of Object.entries(stops)) if (v.length) avg[k] = [pySum(v.map(x => x[0])) / v.length, pySum(v.map(x => x[1])) / v.length];
  if (pj && mn && nw <= REG) {
    const games = pairs(mn).map(pr => pr.map(x => sideOf(x, pj, true, avg)));
    if (games.length) nxt = { week: nw, games, asof, done: [...DONE].sort() };
  }
  // vor dem Draft (keine Begegnungen in keiner Woche): wie bisher ohne Wochen
  if (!nxt && weeks.every(x => !x.length)) weeks.length = 0;
  const fut: any[] = [];
  if (nxt) {
    const _D = new Set(DONE), _A = { ...ACT }; DONE.clear(); for (const k of Object.keys(ACT)) delete ACT[k];
    for (let w = nw + 1; w <= REG; w++) {
      const [pjw, mnw0] = await Promise.all([src.json(`proj/proj_w${w}`), src.json(`matchups/w${w}`)]);
      const mnw = mnw0 && applyLineups(w, mnw0, LU, rp, R, P, log);
      if (!pjw || !mnw) break;
      const gw = pairs(mnw).map(pr => pr.map(x => sideOf(x, pjw, true, avg)));
      if (gw.length) fut.push({ week: w, games: gw, asof: nxt.asof, done: [] });
    }
    _D.forEach(t => DONE.add(t)); Object.assign(ACT, _A);
  }
  // Playoff-Wochen: je Team die Seite ohne Paarung – die Website paart nach dem Freak-Bracket (eigene Tabelle, nicht Sleeper)
  const po: any[] = [];
  {
    const _D = new Set(DONE), _A = { ...ACT }, _C = CURW; DONE.clear(); for (const k of Object.keys(ACT)) delete ACT[k];
    for (let w = REG + 1; w <= REG + NPO; w++) {
      const [mw0, stw] = await Promise.all([src.json(`matchups/w${w}`), src.json(`stats/w${w}`)]);
      if (!mw0) break;
      const mw = (applyLineups(w, mw0, LU, rp, R, P, log) as any[]).slice().sort((a, b) => a.roster_id - b.roster_id);
      // fertig erst, wenn alle NFL-Spiele der Woche beendet sind (vorher: Prognose, die der Live-Modus überlagert)
      const gw = ((SCH0 || []) as any[]).filter(g => g.week === w), allDone = !gw.length || gw.every(g => g.status === 'complete');
      const played = !!stw && mw.some(x => x.points) && allDone;
      if (played) { CURW = w; po.push({ week: w, done: true, sides: mw.map(x => sideOf(x, stw, false)) }); }
      else {
        const pjw = await src.json(`proj/proj_w${w}`);
        if (!pjw) break;
        po.push({ week: w, done: false, sides: mw.map(x => sideOf(x, pjw, true, avg)) });
      }
    }
    _D.forEach(t => DONE.add(t)); Object.assign(ACT, _A); CURW = _C;
  }

  // ---------- OL-Noten ----------
  const SCH: any[] = SCH0 || [];
  async function olweek(w: number) {
    const st: Record<string, Stats> = (await src.json(`stats/w${w}`)) || {};
    const pen = new Map<string, number>();
    for (const [pid, s] of Object.entries(st)) { const p = P[pid]; if (p && OLPOS.has(p.position) && p.team && s.penalty_yd) pen.set(p.team, (pen.get(p.team) || 0) + s.penalty_yd); }
    const rows: Record<string, any> = {};
    for (const g of SCH.filter(g => g.week === w)) for (const [t, o] of [[g.home, g.away], [g.away, g.home]] as [string, string][]) {
      const a = st['TEAM_' + t], b = st['TEAM_' + o] || {};
      if (!a) continue;
      const sk = a.pass_sack ?? 0, db = (a.pass_att ?? 0) + sk, hit = b.qb_hit ?? 0, ra = a.rush_att ?? 0, tfl = a.rush_tkl_loss ?? 0, ybc = (a.rush_yd ?? 0) - (a.rush_yac ?? 0);
      if (!db || !ra) continue;
      rows[t] = { opp: o, db, sk, hit, ra, tfl, ybc, pen: pen.get(t) || 0, press: (sk + 0.75 * Math.max(0, hit - sk)) / db, tflr: tfl / ra, ybca: ybc / ra };
    }
    const out: Record<string, any> = {};
    for (const [t, r] of Object.entries(rows)) {
      const zp = -(r.press - REF.pm) / REF.ps;
      const zr = (0.5 * (-(r.tflr - REF.tm) / REF.ts) + 0.5 * ((r.ybca - REF.ym) / REF.ys)) / REF.cs;
      const gp = curve(zp), gr = curve(zr);
      const fp = clampF(pyRound(0.8 + 0.004 * gp - 0.001 * r.pen, 2)), fr = clampF(pyRound(0.8 + 0.004 * gr - 0.001 * r.pen, 2));
      out[t] = { opp: r.opp, db: r.db, sk: r.sk, hit: r.hit, ra: r.ra, tfl: r.tfl, ybc: r.ybc, pen: r.pen, gp: pyRound(gp, 1), gr: pyRound(gr, 1), fp, fr };
    }
    return out;
  }
  const ol: Record<string, any> = {};
  for (let w = 1; w <= weeks.length; w++) ol[String(w)] = await olweek(w);
  for (const p of po) if (p.done) ol[String(p.week)] = await olweek(p.week);
  let olproj: any = null;
  // OL-Prognose auch für offene Playoff-Wochen (nach der regulären Saison gibt es kein „next“)
  const nxtW = nxt ? nxt.week : po.find(p => !p.done)?.week;
  if (nxtW != null) {
    const acc: Record<string, any[]> = {};
    for (const w of Object.values(ol)) for (const [t, r] of Object.entries(w as Record<string, any>)) (acc[t] ||= []).push(r);
    olproj = {};
    for (const [t, v] of Object.entries(acc)) {
      const s = (k: string) => pySum(v.map(r => r[k]));
      olproj[t] = { gp: pyRound(s('gp') / v.length, 1), gr: pyRound(s('gr') / v.length, 1), pen: pyRound(s('pen') / v.length, 1), n: v.length };
    }
    for (const r of Object.values(olproj) as any[]) { r.fp = clampF(pyRound(0.8 + 0.004 * r.gp - 0.001 * r.pen, 2)); r.fr = clampF(pyRound(0.8 + 0.004 * r.gr - 0.001 * r.pen, 2)); }
    const olall = { ...olproj };
    for (const f of [...fut, ...po.filter(p => !p.done)]) {
      const pl = new Set<string>(); for (const x of SCH) if (x.week === f.week) { pl.add(x.home); pl.add(x.away); }
      f.olp = Object.fromEntries(Object.entries(olall).filter(([t]) => pl.has(t)));
    }
    const byes = new Set<string>(); for (const x of SCH) if (x.week === nxtW) { byes.add(x.home); byes.add(x.away); }
    olproj = Object.fromEntries(Object.entries(olproj).filter(([t]) => byes.has(t)));
    if (nxt && DONE.size) { const cur = await olweek(nxt.week); for (const t of DONE) if (t in cur) olproj[t] = { ...cur[t], fin: 1 }; }
  }
  const data = {
    scoring: SC, rp, ...(opt.scoringOverride ? { scoringOverride: opt.scoringOverride } : {}), ...(DC !== 3 ? { duels: DC } : {}), ...(opt.scoringOverride?.all && Object.keys(opt.scoringOverride.all).some(k => isDefKey(k) || STOP_KEYS.includes(k)) ? { bpw: BP, stw: STW } : {}), olp: olproj, ol, picks: picksAll, olAutoFrom: OLA, league: L.name, season: L.season, asof: now.toISOString().slice(0, 10),
    playoffTeams: NOPO ? 0 : L.settings.playoff_teams, poCfg: { type: L.settings.playoff_type ?? 0, seed: L.settings.playoff_seed_type ?? 0, round: PRT }, teams, weeks, next: nxt, fut, po, regEnd: REG,
  };
  log(weeks.length, 'Wochen; Prognose', nxt && nxt.week, 'weitere', fut.map(f => f.week));
  return data;
}

/** Exakte FG-Distanzen: erst nflverse-CSV, sonst fertige Zeilen (Browser). Ergebnis je Quelle zwischengespeichert. */
const MISS_CACHE = new WeakMap<Source, Promise<NflverseMisses | null>>();
export function loadMisses(src: Source, season: string | number): Promise<NflverseMisses | null> {
  if (!MISS_CACHE.has(src)) MISS_CACHE.set(src, (async () => {
    if (src.nflverseCsv) { const t = await src.nflverseCsv(season).catch(() => null); if (t) return nflverseMisses(t); }
    if (src.nflverseRows) { const r = await src.nflverseRows(season).catch(() => null); if (r && r.length) return missesFromRows(r); }
    return null;
  })());
  return MISS_CACHE.get(src)!;
}

function fmtDT(d: Date) { const z = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; }
