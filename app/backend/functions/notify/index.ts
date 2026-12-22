// Versendet Mitteilungen der eigenen Ligen als Web-Push. Aufgerufen vom Zeitplaner der Datenbank (fl_cron) mit einem Zufallstoken,
// das nur in der Tabelle fl_secret steht. Die Funktion nutzt den öffentlichen Schlüssel; Zugriff geben allein die token-geprüften Funktionen fl_n_*.
import webpush from 'npm:web-push@3.6.7';
const URL_ = Deno.env.get('SUPABASE_URL')!, KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const rpc = async (fn: string, a: Record<string, unknown>) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(a) });
  if (!r.ok) throw new Error(`${fn} ${r.status}`); const t = await r.text(); return t ? JSON.parse(t) : null;
};
Deno.serve(async req => {
  let t = ''; try { t = String((await req.json()).token || ''); } catch { /* leer */ }
  let keys; try { keys = await rpc('fl_n_keys', { t }); } catch { return new Response('nein', { status: 403 }); }
  // Schlüsselpaar für Web-Push beim ersten Aufruf erzeugen; der private Teil verlässt die Datenbank nur hierher
  if (!keys.pub) { const k = webpush.generateVAPIDKeys(); keys = await rpc('fl_n_keys', { t, pub: k.publicKey, priv: k.privateKey }); }
  webpush.setVapidDetails('mailto:kontakt@freakfantasyfootball.com', keys.pub, keys.priv);
  const list = await rpc('fl_n_take', { t }); let ok = 0, gone = 0, bad = 0;
  await Promise.all(list.map(async (n: any) => {
    try { await webpush.sendNotification({ endpoint: n.endpoint, keys: { p256dh: n.p256dh, auth: n.auth } }, JSON.stringify({ title: n.title, text: n.text, league: n.league, view: n.view, tag: n.tag }), { TTL: 7200, urgency: n.tag === 'turn' ? 'high' : 'normal', timeout: 8000 }); ok++; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) { gone++; await rpc('fl_n_fail', { t, ep: n.endpoint }).catch(() => null); } else bad++; }
  }));
  return new Response(JSON.stringify({ ok, gone, bad }), { headers: { 'Content-Type': 'application/json' } });
});
