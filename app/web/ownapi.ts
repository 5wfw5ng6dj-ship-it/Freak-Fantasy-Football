/** Eigene Ligen (ohne Sleeper): Liga-ID 99 + 12 Ziffern. Die Datenbank antwortet im Sleeper-Format, der Rechenkern bleibt gleich. */
export const isOwn = (id: string) => /^99\d{12}$/.test(id);
let cfgP: Promise<any> | null = null;
const cfg = (f: typeof fetch) => (cfgP ||= f(new URL('config.json', location.href).toString(), { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => { cfgP = null; return null; }));
/** Öffentliche Funktion der Datenbank ohne Anmeldung aufrufen. */
export async function dbCall(f: typeof fetch, fn: string, args: Record<string, unknown>, strict = false): Promise<any | null> {
  const c = await cfg(f); if (!c?.supabaseUrl) { if (strict) throw new Error('Der Server ist gerade nicht erreichbar'); return null; }
  const r = await f(`${c.supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: c.supabaseAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify(args), cache: 'no-store' });
  if (!r.ok && strict) throw new Error('Der Server ist gerade nicht erreichbar');
  return r.ok ? r.json() : null;
}
const PATH = /^(league|users|rosters|matchups\/w?\d+|(?:tx|transactions)\/w?\d+)$/;
/** Pfad der Datenquelle (league, rosters, matchups/w3 …) → Antwort der eigenen Datenbank; undefined = nicht zuständig */
export function ownPath(f: typeof fetch, id: string, path: string): Promise<any | null> | undefined {
  return isOwn(id) && PATH.test(path) ? dbCall(f, 'fl_api', { l: id, path }, true) : undefined;
}
/** Sleeper-Adresse einer eigenen Liga → Pfad (für Live-Modus und Kaderabruf der Website) */
export function ownUrl(url: string): { id: string; path: string } | null {
  const m = /^https:\/\/api\.sleeper\.app\/v1\/league\/(99\d{12})(?:\/([^?]+))?/.exec(url);
  return m ? { id: m[1], path: m[2] || 'league' } : null;
}
/** Statistik- und Prognosepfade: Rückfall auf die eigene Datenbank, wenn Sleeper nicht antwortet */
export async function nflFallback(f: typeof fetch, season: string, path: string): Promise<any | null> {
  let m;
  if ((m = path.match(/^stats\/w(\d+)$/))) return dbCall(f, 'nfl_week', { s: +season, w: +m[1], k: 's' });
  if ((m = path.match(/^proj\/proj_w(\d+)$/))) return dbCall(f, 'nfl_week', { s: +season, w: +m[1], k: 'p' });
  if ((m = path.match(/^season_(\d{4})$/))) return dbCall(f, 'nfl_week', { s: +m[1], w: 0, k: 's' });
  return null;
}
