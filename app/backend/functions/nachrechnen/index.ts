// Nachrechnen: startet die Daten-Aktualisierung (GitHub Actions, daten.yml) für eine Liga, sobald der Kommissar sie
// aktiviert oder eingerichtet hat – damit alle Geräte sofort fertige Daten vom Server bekommen, statt selbst zu rechnen.
// Aufruf: POST /functions/v1/nachrechnen  { "league": "<Liga-ID>" }  mit dem Anmelde-Token des Kommissars.
// Braucht das Secret GITHUB_DISPATCH_TOKEN (fein granularer GitHub-Token, nur „Actions: Read and write“ für das Repo).
const REPO = '5wfw5ng6dj-ship-it/Freak-Fantasy-Football';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Content-Type': 'application/json' };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { error: 'POST erwartet' });
  let league = '';
  try { league = String((await req.json()).league || ''); } catch { /* leer */ }
  if (!/^\d{6,25}$/.test(league)) return out(400, { error: 'Liga-ID fehlt' });
  // nur der Kommissar der Liga darf nachrechnen lassen (geprüft mit seinem eigenen Token)
  const auth = req.headers.get('Authorization') || '';
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/is_commish`, {
    method: 'POST', headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') || '', Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ l: league }),
  });
  if (!r.ok || (await r.json()) !== true) return out(403, { error: 'Nur für den Kommissar' });
  const token = Deno.env.get('GITHUB_DISPATCH_TOKEN');
  if (!token) return out(200, { started: false, reason: 'GITHUB_DISPATCH_TOKEN fehlt' });
  const g = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/daten.yml/dispatches`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'freak-ff', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: 'main', inputs: { liga: league } }),
  });
  return out(g.ok ? 200 : 502, { started: g.ok, status: g.status });
});
