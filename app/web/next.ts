/**
 * Nächster Gegner eines Spielers: Spiel, Anpfiff und wie viele Punkte der Gegner gegen die Positionsgruppe zulässt.
 * Grundlage: defpos.json (Daten-Pipeline, Rohwerte je NFL-Team und Position), Spielplan und Anpfiffzeiten von ESPN.
 */
import { T, LOC } from './i18n.js';
import { scoringWith, skillScoring, pts } from '../src/scoring.js';
type Sc = Record<string, number>;
export const NFL: Record<string, string> = { ARI: 'Arizona Cardinals', ATL: 'Atlanta Falcons', BAL: 'Baltimore Ravens', BUF: 'Buffalo Bills', CAR: 'Carolina Panthers', CHI: 'Chicago Bears', CIN: 'Cincinnati Bengals', CLE: 'Cleveland Browns', DAL: 'Dallas Cowboys', DEN: 'Denver Broncos', DET: 'Detroit Lions', GB: 'Green Bay Packers', HOU: 'Houston Texans', IND: 'Indianapolis Colts', JAX: 'Jacksonville Jaguars', KC: 'Kansas City Chiefs', LAC: 'Los Angeles Chargers', LAR: 'Los Angeles Rams', LV: 'Las Vegas Raiders', MIA: 'Miami Dolphins', MIN: 'Minnesota Vikings', NE: 'New England Patriots', NO: 'New Orleans Saints', NYG: 'New York Giants', NYJ: 'New York Jets', PHI: 'Philadelphia Eagles', PIT: 'Pittsburgh Steelers', SEA: 'Seattle Seahawks', SF: 'San Francisco 49ers', TB: 'Tampa Bay Buccaneers', TEN: 'Tennessee Titans', WAS: 'Washington Commanders' };
const nf = (x: number) => x.toLocaleString(LOC(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Wertung je Positionsgruppe, wie sie auch der Spieltag benutzt (Strafyards −0,1 außer bei DEF) */
export function scoreFor(league: any, ov: any): (g: string) => Sc {
  const w = scoringWith(league.scoring_settings, ov), sk = skillScoring(w.SCO, ov), c: Record<string, Sc> = {};
  return g => (c[g] ||= { ...(g === 'QB' ? sk.QBS : ['RB', 'WR', 'TE'].includes(g) ? sk.SKILL : w.SCG[g] || w.SC), ...(g === 'DEF' ? {} : { penalty_yd: -0.1 }) });
}
const once = <X>(f: () => Promise<X>) => { let p: Promise<X> | null = null; return () => (p ||= f().catch(e => { p = null; throw e; })); };
const root = (f: string) => fetch(new URL('../' + f, location.href).toString()).then(r => (r.ok ? r.json() : null));
const defpos = once(() => root('defpos.json')), sched = once(() => root('sched.json') as Promise<Record<string, [string, string, string][]> | null>);
const state = once(() => fetch('https://api.sleeper.app/v1/state/nfl').then(r => r.json()));
const AB: Record<string, string> = { WSH: 'WAS', JAC: 'JAX', LA: 'LAR' };
interface Ev { kick: string; state: string; fixed: boolean }
const WK = new Map<string, { t: number; p: Promise<Map<string, Ev> | null> }>();
/** Anpfiffzeiten und Spielstand einer Woche, höchstens alle 5 Minuten neu */
function espn(y: string, w: number) {
  const k = `${y}/${w}`, c = WK.get(k); if (c && Date.now() - c.t < 3e5) return c.p;
  const p = fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${w}&dates=${y}`).then(r => r.json()).then(j => { const m = new Map<string, Ev>(); for (const e of j.events || []) for (const x of e.competitions?.[0]?.competitors || []) m.set(AB[x.team.abbreviation] || x.team.abbreviation, { kick: e.date, state: e.status?.type?.state || 'pre', fixed: e.competitions[0].timeValid !== false }); return m; }).catch(() => { WK.delete(k); return null; });
  WK.set(k, { t: Date.now(), p }); return p;
}
export interface Next { week: number; opp: string; home: boolean; kick: string | null; date: string; live: boolean; bye: number | null }
export async function nextGame(team: string): Promise<Next | null> {
  const [S, ST] = await Promise.all([sched(), state()]); if (!S || !ST) return null; const cw = ST.season_type === 'regular' ? Math.max(1, +ST.week || 1) : ST.season_type === 'pre' ? 1 : 19; let bye: number | null = null;
  for (let w = cw; w <= 18; w++) {
    const g = (S[w] || []).find(x => x[0] === team || x[1] === team); if (!g) { if (w === cw) bye = w; continue; }
    const e = (await espn(String(ST.season), w))?.get(team); if (e ? e.state === 'post' : g[2] && Date.parse(g[2]) < Date.now() - 36 * 3600e3) continue;
    const kick = e ? (e.fixed ? e.kick : null) : (await defpos().catch(() => null))?.kick?.[w]?.[team] || null; if (!e && kick && Date.parse(kick) < Date.now() - 4 * 3600e3) continue;
    return { week: w, opp: g[0] === team ? g[1] : g[0], home: g[1] === team, kick, date: g[2], live: e?.state === 'in', bye };
  }
  return null;
}
/** Punkte je Spiel, die der Gegner gegen eine Positionsgruppe zulässt, im Vergleich zum Schnitt aller Teams */
export async function allowed(opp: string, g: string, sc: Sc): Promise<{ v: number; avg: number; rank: number; n: number; games: number } | null> {
  const D = await defpos(); if (!D?.d?.[opp]) return null;
  const l = Object.keys(D.d).filter(t => D.g[t] > 0).map(t => [t, pts(D.d[t][g] || {}, sc) / D.g[t]] as [string, number]).sort((a, b) => b[1] - a[1]), i = l.findIndex(x => x[0] === opp); if (i < 0) return null;
  return { v: l[i][1], avg: l.reduce((a, x) => a + x[1], 0) / l.length, rank: i + 1, n: l.length, games: D.g[opp] };
}
const GN: Record<string, [string, string]> = { QB: ['Quarterbacks', 'quarterbacks'], RB: ['Running Backs', 'running backs'], WR: ['Wide Receiver', 'wide receivers'], TE: ['Tight Ends', 'tight ends'], K: ['Kicker', 'kickers'], DEF: ['Team-Defenses', 'team defenses'], DL: ['Defensive Line', 'defensive linemen'], LB: ['Linebacker', 'linebackers'], DB: ['Defensive Backs', 'defensive backs'] };
const CACHE = new Map<string, string>();
/** fertiger Block für das Spielerprofil */
export async function nextHtml(team: string, g: string, sc: Sc): Promise<string> {
  if (!team) return `<p>${T('Ohne NFL-Team, kein nächstes Spiel.', 'No NFL team, no upcoming game.')}</p>`;
  const n = await nextGame(team); if (!n) return `<p>${T('In dieser Saison steht kein Spiel mehr an.', 'No more games this season.')}</p>`;
  const a = await allowed(n.opp, g, sc).catch(() => null), dt = n.kick ? new Date(n.kick) : null, day = (d: Date) => d.toLocaleDateString(LOC(), { weekday: 'short', day: '2-digit', month: '2-digit' });
  const t = n.live ? `<b class="lv">${T('läuft gerade', 'live now')}</b>` : dt ? `${day(dt)}, ${dt.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}${T(' Uhr', '')}` : n.date ? `${day(new Date(n.date + 'T12:00'))}, ${T('Uhrzeit offen', 'time TBD')}` : '';
  const d = a && a.avg ? (a.v / a.avg - 1) * 100 : 0, up = d >= 0, gn = GN[g] ? T(...GN[g]) : g;
  return `${n.bye ? `<p class="by">${T(`Woche ${n.bye} spielfrei. Danach:`, `Bye in week ${n.bye}. Then:`)}</p>` : ''}<div class="g"><span>${T('Woche', 'Week')} ${n.week}</span><b>${n.home ? T('gegen', 'vs') : T('bei', 'at')} ${NFL[n.opp] || n.opp}</b><span>${t}</span></div>${a ? `<div class="a"><span class="d ${Math.abs(d) < 3 ? '' : up ? 'up' : 'dn'}">${up ? '▲ +' : '▼ −'}${Math.abs(Math.round(d))} %</span><span>${T(`<b>${nf(a.v)}</b> Punkte je Spiel gegen ${gn} zugelassen, Schnitt ${nf(a.avg)}`, `<b>${nf(a.v)}</b> points per game allowed to ${gn}, average ${nf(a.avg)}`)}<small>${T(`Platz ${a.rank} von ${a.n} (1 = am meisten)`, `Rank ${a.rank} of ${a.n} (1 = most)`)}</small></span></div>` : ''}`;
}
/** Block füllen; beim erneuten Zeichnen steht der letzte Stand sofort da */
export function fillNext(el: HTMLElement, team: string, g: string, sc: Sc) {
  css(); const k = `${team}/${g}/${T('de', 'en')}`; el.classList.add('nxg'); el.innerHTML = CACHE.get(k) || `<p>${T('Nächstes Spiel wird geladen …', 'Loading next game …')}</p>`;
  nextHtml(team, g, sc).then(h => { CACHE.set(k, h); if (el.isConnected) el.innerHTML = h; }).catch(() => { if (el.isConnected && !CACHE.has(k)) el.innerHTML = `<p>${T('Das nächste Spiel konnte nicht geladen werden.', 'The next game could not be loaded.')}</p>`; });
}
function css() {
  if (document.getElementById('nxg-css')) return; const s = document.createElement('style'); s.id = 'nxg-css';
  s.textContent = `.phead>.nxg{flex:1 0 100%!important;order:9;font-style:normal;text-transform:none;letter-spacing:0}.pbx>summary.phead:has(>.nxg){flex-wrap:wrap!important}.nxg{min-height:84px;box-sizing:border-box;border-top:1px solid var(--k-line,#dde0e6);padding:8px 0 2px;margin-top:8px;font:14px/1.35 Inter,system-ui,sans-serif;color:var(--k-ink,#13161b);text-align:left}.nxg p{margin:0!important;color:var(--k-mute,#5f6672);font-size:13px}.nxg .g{display:flex;flex-wrap:wrap;gap:1px 8px;align-items:baseline}.nxg .g b{font-weight:800}.nxg .g span{color:var(--k-mute,#5f6672);font-size:13px}.nxg .lv{color:#e0142a}
.nxg .a{display:flex;gap:9px;align-items:center;margin-top:5px;font-size:13px}.nxg .a small{color:var(--k-mute,#5f6672);font-size:12px;display:block}.nxg .d{flex:none;padding:4px 8px;border-radius:7px;font:800 13px/1.2 Inter,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap;background:var(--k-chip,#eceef1)}.nxg .d.up{background:var(--k-def-soft,rgba(11,143,128,.14));color:var(--k-def,#0b7a6e)}.nxg .d.dn{background:var(--k-acc-soft,rgba(224,20,42,.1));color:var(--k-acc,#c8102e)}`;
  document.head.appendChild(s);
}
