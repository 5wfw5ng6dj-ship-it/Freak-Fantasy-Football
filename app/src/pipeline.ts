// Daten-Pipeline (GitHub Actions): holt die Sleeper- und nflverse-Daten einmal für alle Ligen und berechnet
//  - die Website der Hauptliga (Dateien im Wurzelverzeichnis, wie bisher) und
//  - jede in der App aktivierte Liga unter ligen/<Liga-ID>/ (fertige Ergebnisse für die App, mit Prüfsumme in index.json).
// Aufruf im Wurzelverzeichnis der Website:  node tools/pipeline.mjs [--nur <Liga-ID>]
// Zwischenspeicher: .cache/ (globale Daten, Liga-Rohdaten, Wochen-Cache) – bleibt zwischen den Läufen erhalten.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLeague } from './build.js';
import { buildExtra } from './extra.js';
import { FileWeekCache } from './node.js';
import { SiteSource } from './sitesource.js';
import { leagueSig } from './sig.js';

declare const __ENGINE__: string;
const ENGINE = typeof __ENGINE__ === 'string' ? __ENGINE__ : 'dev';
const REF = '1389959398931070976';                    // Hauptliga: Website im Wurzelverzeichnis
const ROOT = process.cwd(), CACHE = join(ROOT, '.cache'), G = join(CACHE, 'global');
const here = dirname(fileURLToPath(import.meta.url));
const CONFIG = join(here, '..', 'app', 'config.json');
const SL = 'https://api.sleeper.app/v1';
const log = (...a: any[]) => console.log(...a);
const t0 = Date.now();

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
async function getJson(url: string, tries = 3): Promise<any> {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { if (i >= tries) throw e; await sleep(1500 * i); }
  }
}
const ageH = (f: string) => (existsSync(f) ? (Date.now() - statSync(f).mtimeMs) / 3.6e6 : Infinity);
const put = (f: string, v: unknown) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(v)); };
/** Ausgabedatei nur schreiben, wenn sich außer Zeitstempeln (asof) etwas geändert hat – sonst entstünde bei jedem Lauf ein Commit. */
const noAsof = (v: unknown) => JSON.stringify(v, (k, x) => (k === 'asof' ? undefined : x));
function putIfChanged(f: string, v: unknown): boolean {
  if (existsSync(f)) { try { if (noAsof(JSON.parse(readFileSync(f, 'utf8'))) === noAsof(v)) return false; } catch { /* neu schreiben */ } }
  put(f, v); return true;
}
/** Datei laden, wenn sie fehlt oder `fresh` false ist; Fehler zählen, alte Fassung bleibt. */
let calls = 0, errors = 0;
async function sync(file: string, url: string, fresh: boolean) {
  if (fresh && existsSync(file)) return;
  try { calls++; const v = await getJson(url); if (v !== null) put(file, v); }
  catch (e: any) { errors++; log('  Abruf fehlgeschlagen:', url.replace(SL, ''), String(e?.message || e).slice(0, 80)); }
}
async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

/** Liest globale Daten aus .cache/global, Liga-Daten aus .cache/ligen/<id>. */
class PipeSource extends SiteSource {
  constructor(private leagueDir: string) { super(leagueDir, CONFIG); }
  async nflverseCsv(season: string | number) { return NFL.nflverseCsv(season); }
  async nflverseRosterCsv(season: string | number) { return NFL.nflverseRosterCsv(season); }
  async json(path: string) {
    const glob = /^(players|state|schedule|stats\/|proj\/|season_)/.test(path);
    const f = join(glob ? G : this.leagueDir, path + '.json');
    if (!existsSync(f)) return null;
    try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; }
  }
}
// nflverse für alle Ligen gemeinsam (Zwischenspeicher im globalen Ordner)
class GlobalNfl extends SiteSource { constructor() { super(G, null); } }
const NFL = new GlobalNfl();

/** Was jedes NFL-Team gegen jede Positionsgruppe zugelassen hat (Summen der Rohwerte, nur beendete Spiele).
 *  Die App rechnet daraus Punkte nach dem Scoring der jeweiligen Liga: defpos.json */
const DGRP: Record<string, string> = { QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', K: 'K', DEF: 'DEF', DL: 'DL', DE: 'DL', DT: 'DL', NT: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', DB: 'DB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB' };
async function defPos(season: string, cw: number) {
  const sch: any[] = JSON.parse(readFileSync(join(G, 'schedule.json'), 'utf8')), done = new Set<string>();
  for (const g of sch) if (g.status === 'complete') { done.add(`${g.week}/${g.home}`); done.add(`${g.week}/${g.away}`); }
  const d: Record<string, Record<string, Record<string, number>>> = {}, g: Record<string, number> = {};
  for (const k of done) { const t = k.split('/')[1]; g[t] = (g[t] || 0) + 1; }
  for (let w = 1; w <= Math.min(cw, 18); w++) {
    const f = join(G, `gegner/w${w}.json`);
    if (!(w < cw - 1 && existsSync(f))) {
      try { calls++; const v: any[] = await getJson(`https://api.sleeper.com/stats/nfl/${season}/${w}?season_type=regular`);
        if (Array.isArray(v)) put(f, v.map(x => [x.player?.fantasy_positions?.[0] || x.player?.position || '', x.opponent || '', x.stats || {}]).filter(x => DGRP[x[0]] && x[1])); }
      catch (e: any) { errors++; log('  Gegnerwerte nicht geladen: Woche', w, String(e?.message || e).slice(0, 60)); }
    }
    if (!existsSync(f)) return;
    for (const [pos, opp, s] of JSON.parse(readFileSync(f, 'utf8')) as [string, string, Record<string, number>][]) {
      if (!done.has(`${w}/${opp}`)) continue;
      const o = ((d[opp] ||= {})[DGRP[pos]] ||= {});
      for (const k in s) if (!/^(pts_(std|ppr|half|idp)|rank|pos_rank|gp$|gs$|gms_|tm_)|_snp$|_lng$|_ypa$|_ypc$|_ypt$|_ypr$|_rtg|_pct$|_per_/.test(k) && typeof s[k] === 'number') o[k] = (o[k] || 0) + s[k];
    }
  }
  for (const t in d) for (const p in d[t]) for (const k in d[t][p]) { const v = Math.round(d[t][p][k] * 100) / 100; if (v) d[t][p][k] = v; else delete d[t][p][k]; }
  // Anpfiffzeiten dieser und der nächsten Woche (Rückfall der App, wenn ESPN dort nicht antwortet)
  const kick: Record<string, Record<string, string>> = {}, AB: Record<string, string> = { WSH: 'WAS', JAC: 'JAX', LA: 'LAR' };
  for (const w of [cw, cw + 1].filter(x => x <= 18)) {
    const j = await getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${w}&dates=${season}`, 2).catch(() => null);
    for (const e of j?.events || []) if (e.competitions?.[0]?.timeValid !== false) for (const x of e.competitions?.[0]?.competitors || []) (kick[w] ||= {})[AB[x.team.abbreviation] || x.team.abbreviation] = e.date;
  }
  if (Object.keys(d).length >= 30 && putIfChanged(join(ROOT, 'defpos.json'), { season, g, kick, d })) log('Gegnerwerte je Position aktualisiert');
}

async function main() {
  const only = process.argv.includes('--nur') ? process.argv[process.argv.indexOf('--nur') + 1] : null;
  mkdirSync(G, { recursive: true });
  // ---------- globale Daten ----------
  const state = await getJson(`${SL}/state/nfl`); put(join(G, 'state.json'), state); calls++;
  const season = String(state.league_season || state.season), cw = +(state.week || 1);
  log(`NFL ${season}, Woche ${cw} (${state.season_type})`);
  await sync(join(G, 'players.json'), `${SL}/players/nfl`, ageH(join(G, 'players.json')) < 20);
  // schlanke Spielerliste für die App (statt ~15 MB von Sleeper): nur die Felder, die Engine, Editor und Website nutzen
  {
    const KEEP = ['full_name', 'first_name', 'last_name', 'position', 'fantasy_positions', 'team', 'number', 'status', 'active', 'injury_status', 'injury_body_part',
      'injury_notes', 'injury_start_date', 'practice_participation', 'news_updated', 'years_exp', 'age', 'height', 'weight', 'college', 'gsis_id', 'depth_chart_order', 'depth_chart_position', 'search_rank'];
    const P = JSON.parse(readFileSync(join(G, 'players.json'), 'utf8')) as Record<string, Record<string, unknown>>, slim: Record<string, Record<string, unknown>> = {};
    for (const [id, p] of Object.entries(P)) { const o: Record<string, unknown> = {}; for (const k of KEEP) if (p[k] != null && p[k] !== '') o[k] = p[k]; slim[id] = o; }
    putIfChanged(join(ROOT, 'spieler.json'), slim);
  }
  await sync(join(G, 'schedule.json'), `https://api.sleeper.app/schedule/nfl/regular/${season}`, false);
  const weeks = Array.from({ length: 18 }, (_, i) => i + 1);
  // abgeschlossene Wochen ändern sich nach den Stat-Korrekturen nicht mehr: nur die letzten zwei und alles ab jetzt neu laden
  await pool(weeks, 6, async w => {
    await sync(join(G, `stats/w${w}.json`), `${SL}/stats/nfl/regular/${season}/${w}`, w < cw - 1);
    await sync(join(G, `proj/proj_w${w}.json`), `${SL}/projections/nfl/regular/${season}/${w}`, w < cw - 1);
  });
  for (const y of [+season - 3, +season - 2, +season - 1, +season])
    await sync(join(G, `season_${y}.json`), `${SL}/stats/nfl/regular/${y}?season_type=regular`, y < +season && existsSync(join(G, `season_${y}.json`)));
  await NFL.nflverseCsv(season); await NFL.nflverseRosterCsv(season);
  if (state.season_type === 'regular' || cw > 1) await defPos(season, cw).catch(e => log('Gegnerwerte: Fehler', String(e?.message || e).slice(0, 100)));

  // ---------- Ligen ----------
  let leagues: { league_id: string; scoring_override: any; duels?: any }[] = [];
  try {
    const cfg = JSON.parse(readFileSync(CONFIG, 'utf8'));
    const r = await fetch(cfg.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/public_leagues', { method: 'POST', headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' }, body: '{}' });
    if (r.ok) leagues = await r.json();
  } catch (e: any) { log('Aktivierte Ligen nicht geladen:', String(e?.message || e).slice(0, 80)); }
  leagues = leagues.filter(l => !/^99\d{12}$/.test(l.league_id)); // eigene Ligen (ohne Sleeper) rechnen die Geräte aus der Datenbank
  if (!leagues.some(l => l.league_id === REF)) leagues.unshift({ league_id: REF, scoring_override: null });
  if (only) leagues = leagues.filter(l => l.league_id === only);
  log(`${leagues.length} Liga(en):`, leagues.map(l => l.league_id).join(', '));

  const index: any[] = [];
  for (const lg of leagues) {
    const id = lg.league_id, dir = join(CACHE, 'ligen', id);
    try {
      await sync(join(dir, 'league.json'), `${SL}/league/${id}`, false);
      const L = JSON.parse(readFileSync(join(dir, 'league.json'), 'utf8'));
      if (String(L.season) !== season) { log(`${id}: Saison ${L.season}, übersprungen`); continue; }
      await sync(join(dir, 'users.json'), `${SL}/league/${id}/users`, false);
      await sync(join(dir, 'rosters.json'), `${SL}/league/${id}/rosters`, false);
      await pool(weeks, 6, async w => { await sync(join(dir, `matchups/w${w}.json`), `${SL}/league/${id}/matchups/${w}`, w < cw - 1); });
      await pool([0, ...weeks], 6, async w => { await sync(join(dir, `tx/w${w}.json`), `${SL}/league/${id}/transactions/${w}`, w < cw - 1); });
      // frühere OL-Wahl der Hauptliga (aus der Claude-App) bleibt aus der veröffentlichten data.json erhalten
      if (id === REF && !existsSync(join(dir, 'picks.json')) && existsSync(join(ROOT, 'data.json'))) put(join(dir, 'picks.json'), JSON.parse(readFileSync(join(ROOT, 'data.json'), 'utf8')).picks || {});
      const src = new PipeSource(dir);
      const app = (await src.appLineups()) || {};
      const weekCache = new FileWeekCache(join(CACHE, 'wochen', id));
      const R = await src.json('rosters'), ST = await src.json('state');
      const runOne = async (outDir: string, override: any, duels: any = null) => {
        const data = await buildLeague(src, { log: () => {}, weekCache, engine: ENGINE, scoringOverride: override || null, duels: [1, 3].includes(duels) ? duels : null });
        const extra = await buildExtra(src, data, { log: () => {} });
        const files = { data, ...extra };
        let changed = 0; for (const [n, v] of Object.entries(files)) if (putIfChanged(join(outDir, n + '.json'), v)) changed++;
        return { data, names: Object.keys(files), changed };
      };
      // Website der Hauptliga im Wurzelverzeichnis (ohne ligaeigenes Scoring, wie bisher)
      if (id === REF) { const r = await runOne(ROOT, null); log(`Website: ${r.data.weeks.length} Wochen, Prognose ${r.data.next?.week ?? '–'}`); }
      // App-Fassung jeder aktivierten Liga
      const out = join(ROOT, 'ligen', id);
      const r = await runOne(out, lg.scoring_override, lg.duels);
      const sig = leagueSig({ engine: ENGINE, leagueId: id, league: L, rosters: R, state: ST, lineups: app.lineups, ol: app.ol, scoringOverride: lg.scoring_override, duels: [1, 3].includes(lg.duels) ? lg.duels : null });
      // asof bleibt, solange sich keine Datei geändert hat (dient der App auch als Versionsnummer der Dateien)
      const old = existsSync(join(out, 'index.json')) ? JSON.parse(readFileSync(join(out, 'index.json'), 'utf8')) : null;
      const asof = r.changed || !old?.asof ? new Date().toISOString() : old.asof;
      const meta = { league: id, name: L.name, season, sig, engine: ENGINE, asof, weeks: r.data.weeks.length, next: r.data.next?.week ?? null, files: r.names };
      putIfChanged(join(out, 'index.json'), meta); index.push({ league: id, name: L.name, asof, sig });
      log(`${L.name} (${id}): ${r.data.weeks.length} Wochen, ${r.changed} Dateien geändert, Wochen-Cache ${weekCache.hits} aus dem Cache / ${weekCache.misses} neu`);
    } catch (e: any) { errors++; log(`${id}: FEHLER`, String(e?.stack || e).slice(0, 300)); }
  }
  if (!only) putIfChanged(join(ROOT, 'ligen', 'index.json'), { asof: new Date().toISOString(), engine: ENGINE, leagues: index });
  // alte Wochen-Cache-Einträge (älter als 30 Tage) aufräumen
  for (const d of existsSync(join(CACHE, 'wochen')) ? readdirSync(join(CACHE, 'wochen')) : [])
    for (const f of readdirSync(join(CACHE, 'wochen', d))) if (ageH(join(CACHE, 'wochen', d, f)) > 720) rmSync(join(CACHE, 'wochen', d, f));
  log(`fertig in ${((Date.now() - t0) / 1000).toFixed(1)} s · ${calls} Abrufe · ${errors} Fehler`);
  if (errors && !index.length) process.exit(1);
}
main().catch(e => { console.error('Fehler:', e?.stack || e); process.exit(1); });
