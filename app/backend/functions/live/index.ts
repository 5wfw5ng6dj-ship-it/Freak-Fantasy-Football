// Live-Dienst: bündelt die Sleeper-Abrufe der Live-Anzeige. Statt dass jeder Browser jede Minute die NFL-weiten Stats (~1 MB)
// lädt, holt diese Funktion Spielstand, Spielplan, Matchups, Stats und Prognosen höchstens einmal je Zeitfenster und
// gibt nur die Einträge zurück, die für die Liga gebraucht werden (Kaderspieler, Teams, Strafen der OL).
// Aufruf: GET /functions/v1/live?l=<Liga-ID>&s=<Saison>
// Nur öffentliche Sleeper-Daten, kein Schreiben, keine Anmeldung nötig.
const SL = 'https://api.sleeper.app/v1';
const TTL = { state: 30_000, sched: 120_000, matchups: 45_000, stats: 45_000, proj: 900_000, rosters: 300_000 };
const mem = new Map<string, { t: number; v: Promise<any> }>();
function cached(key: string, ttl: number, url: string) {
  const e = mem.get(key);
  if (e && Date.now() - e.t < ttl) return e.v;
  const v = fetch(url).then(r => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); });
  mem.set(key, { t: Date.now(), v });
  v.catch(() => { if (mem.get(key)?.v === v) mem.delete(key); });
  return v;
}
const head = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=30' };
/** Rang- und ADP-Felder entfernen (für Punkte nicht gebraucht); bleibt nichts anderes übrig, bleibt der Eintrag leer bestehen. */
const strip = (s: any) => { if (!s || typeof s !== 'object') return s; const o: any = {}; for (const k in s) if (!/^(adp_|pos_adp_|rank_)/.test(k)) o[k] = s[k]; return Object.keys(o).length ? o : { gp: 0 }; };
/** Stats/Prognosen auf die Liga kürzen: Kaderspieler vollständig, Teams (DEF, TEAM_) vollständig, sonst nur Strafen-Yards. */
function trim(all: Record<string, any> | null, keep: Set<string>, pen: boolean) {
  const out: Record<string, any> = {};
  for (const [k, s] of Object.entries(all || {})) {
    if (keep.has(k) || !/^\d+$/.test(k)) out[k] = strip(s);
    else if (pen && s && s.penalty_yd) out[k] = { penalty_yd: s.penalty_yd };
  }
  return out;
}
/** Antwort selbst komprimieren (gzip, Standardstufe): die Plattform komprimiert nur mit schnellster Stufe, etwa halb so gut. */
function reply(req: Request, body: unknown, extra: Record<string, string> = {}) {
  const txt = JSON.stringify(body), h: Record<string, string> = { ...head, ...extra, Vary: 'Accept-Encoding' };
  if (!/\bgzip\b/.test(req.headers.get('accept-encoding') || '') || txt.length < 2048) return new Response(txt, { headers: h });
  return new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip')), { headers: { ...h, 'Content-Encoding': 'gzip' } });
}
/** Prognosen für die Waiver-Empfehlung: nur Stat-Werte ≠ 0, ohne Rang/ADP/Punkte-Felder, ohne leere Einträge (≈ 85 % kleiner). */
function lean(all: Record<string, any> | null) {
  const out: Record<string, any> = {};
  for (const [k, s] of Object.entries(all || {})) {
    if (!s || typeof s !== 'object') continue;
    const o: any = {}; let n = 0;
    for (const f in s) { const v = s[f]; if (!v || /^(adp_|pos_adp_|rank_|pts_)/.test(f)) continue; o[f] = v; if (!/^(gp|gs|gms_active)$/.test(f)) n++; }
    if (n) out[k] = o;
  }
  return out;
}
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: { ...head, 'Access-Control-Allow-Headers': '*' } });
  const u = new URL(req.url), l = u.searchParams.get('l') || '', s = u.searchParams.get('s') || '';
  if (!/^\d{6,25}$/.test(l) || !/^\d{4}$/.test(s)) return new Response(JSON.stringify({ error: 'l (Liga-ID) und s (Saison) angeben' }), { status: 400, headers: head });
  try {
    // Waiver-Modus: Prognosen der Zielwoche und der drei Wochen danach, gekürzt (für alle Ligen gleich)
    const ww = u.searchParams.get('waiver');
    if (ww) {
      const tw = +ww; if (!(tw >= 1 && tw <= 18)) return new Response(JSON.stringify({ error: 'waiver=1..18' }), { status: 400, headers: head });
      const ws = [tw, tw + 1, tw + 2, tw + 3].filter(w => w <= 18);
      const pj = await Promise.all(ws.map(w => cached(`pj:${s}:${w}`, TTL.proj, `${SL}/projections/nfl/regular/${s}/${w}`).catch(() => ({}))));
      const f: Record<string, any> = {}; ws.slice(1).forEach((w, i) => { f[w] = lean(pj[i + 1]); });
      return reply(req, { at: new Date().toISOString(), w: tw, d: lean(pj[0]), f }, { 'Cache-Control': 'public, max-age=300' });
    }
    const state = await cached('state', TTL.state, `${SL}/state/nfl`);
    const w = +(state.display_week || state.week) || 1;
    const [sched, matchups, rosters] = await Promise.all([
      cached(`sched:${s}`, TTL.sched, `https://api.sleeper.app/schedule/nfl/regular/${s}`),
      cached(`mu:${l}:${w}`, TTL.matchups, `${SL}/league/${l}/matchups/${w}`),
      cached(`ro:${l}`, TTL.rosters, `${SL}/league/${l}/rosters`),
    ]);
    const keep = new Set<string>();
    for (const r of rosters || []) for (const p of [...(r.players || []), ...(r.starters || [])]) keep.add(String(p));
    for (const m of matchups || []) for (const p of [...(m.players || []), ...(m.starters || [])]) keep.add(String(p));
    const [stats, proj] = await Promise.all([
      cached(`st:${s}:${w}`, TTL.stats, `${SL}/stats/nfl/regular/${s}/${w}`),
      cached(`pj:${s}:${w}`, TTL.proj, `${SL}/projections/nfl/regular/${s}/${w}`),
    ]);
    // Spielplan nur für diese Woche, Prognosen nur für Kaderspieler (auch App-Aufstellungen ziehen Bankspieler nach vorn)
    const body = { at: new Date().toISOString(), week: w, state, sched: (sched || []).filter((g: any) => g.week === w), matchups, rosters, stats: trim(stats, keep, true), proj: trim(proj, keep, false) };
    return reply(req, body);
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error)?.message || e).slice(0, 200) }), { status: 502, headers: head });
  }
});
