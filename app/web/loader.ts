/**
 * Lädt die Website für eine beliebige Sleeper-Liga.
 * Wird vor dem Hauptskript der Website eingebunden: Ohne gewählte Liga erscheint eine Startmaske
 * (Liga-ID oder Sleeper-Benutzername). Danach rechnet der Kern alle Datendateien im Browser,
 * und Anfragen der Website nach data.json, jn.json … werden aus dem Ergebnis beantwortet.
 */
import { buildLeague } from '../src/build.js';
import { buildExtra } from '../src/extra.js';
import { SleeperSource } from '../src/source.js';
import { picksToLegacy } from '../src/olpick.js';
import { openEditor, type LocalStore } from './editor.js';

const FILES = ['data', 'jn', 'pinfo', 'roster', 'extra', 'bye', 'sched', 'raw', 'opp', 'live_meta', 'hist'];
const KEY = 'ffl-liga', A = 'https://api.sleeper.app/v1';
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* privat */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* privat */ } },
};
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const qs = new URLSearchParams(location.search);
let leagueId = (qs.get('liga') || ls.get(KEY) || '').trim();

// ---------- Ansichtszustand der Website pro Liga getrennt speichern ----------
const UIK = 'duell-ui';
const nsKey = () => `${UIK}:${leagueId}`;
try {
  const proto = Storage.prototype, g = proto.getItem, s = proto.setItem, r = proto.removeItem;
  proto.getItem = function (k: string) { return g.call(this, k === UIK ? nsKey() : k); };
  proto.setItem = function (k: string, v: string) { return s.call(this, k === UIK ? nsKey() : k, v); };
  proto.removeItem = function (k: string) { return r.call(this, k === UIK ? nsKey() : k); };
} catch { /* ohne localStorage */ }

// ---------- Datendateien aus dem Rechenergebnis beantworten ----------
let resolveFiles!: (f: Record<string, any>) => void, rejectFiles!: (e: unknown) => void;
const files = new Promise<Record<string, any>>((res, rej) => { resolveFiles = res; rejectFiles = rej; });
const nativeFetch = window.fetch.bind(window);
window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const m = u.match(/^(?:\.\/)?([a-z_]+)\.json(?:\?.*)?$/);
  if (m && FILES.includes(m[1])) return files.then(f => new Response(JSON.stringify(f[m[1]]), { headers: { 'content-type': 'application/json' } }));
  return nativeFetch(input as any, init);
}) as typeof fetch;

// ---------- Spielerdatenbank (15 MB) einmal täglich im Browser-Cache ----------
async function cachedFetch(url: string): Promise<Response> {
  if (!url.endsWith('/players/nfl') || !('caches' in window)) return nativeFetch(url);
  try {
    const c = await caches.open('ffl-v1'), hit = await c.match(url);
    if (hit && Date.now() - Number(hit.headers.get('x-ffl-time') || 0) < 20 * 3600e3) return hit;
    const r = await nativeFetch(url);
    if (r.ok) { const b = await r.clone().blob(); await c.put(url, new Response(b, { headers: { 'content-type': 'application/json', 'x-ffl-time': String(Date.now()) } })); }
    return r;
  } catch { return nativeFetch(url); }
}

// Lokal gespeicherte Aufstellungen und OL-Wahl (bis Login und Datenbank stehen)
const storeKey = () => `ffl-lu:${leagueId}`;
function loadStore(): LocalStore { try { const s = JSON.parse(ls.get(storeKey()) || '{}'); return { lineups: s.lineups || {}, ol: s.ol || {} }; } catch { return { lineups: {}, ol: {} }; } }

class BrowserSource extends SleeperSource {
  /** Die Liga-Seite liefert die NFL-weiten Fehlschuss-Distanzen in ihrer live_meta.json mit (gleiche Herkunft, kein CORS-Problem). */
  async nflverseRows(season: string | number) {
    try { const m = await nativeFetch('../live_meta.json', { cache: 'no-cache' }).then(r => r.json()); return String(m.season) === String(season) && Array.isArray(m.fgmiss) ? m.fgmiss : null; } catch { return null; }
  }

}

// ---------- Oberfläche ----------
const CSS = `
#ffl{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:20px;background:linear-gradient(160deg,#f4f5f7,#e6e9ee);font:16px/1.5 Inter,system-ui,sans-serif;color:#14171c;overflow:auto}
#ffl .box{width:min(460px,100%);background:#fff;border-radius:18px;box-shadow:0 18px 50px rgba(20,23,28,.16);padding:26px 24px}
#ffl h1{margin:0 0 4px;font:900 italic 30px/1.05 Anton,Inter,sans-serif;letter-spacing:.01em}#ffl h1 b{color:#e0142a}
#ffl p{margin:6px 0 14px;color:#5b6270;font-size:14.5px}
#ffl label{display:block;font-weight:700;font-size:13px;margin:14px 0 6px}
#ffl input{width:100%;font:16px Inter,sans-serif;padding:11px 12px;border:1.5px solid #cfd4dc;border-radius:10px;outline:none}#ffl input:focus{border-color:#e0142a}
#ffl button{font:800 15px Inter,sans-serif;padding:11px 16px;border-radius:10px;border:0;background:#e0142a;color:#fff;cursor:pointer;min-height:44px}
#ffl button.sec{background:#eef0f3;color:#14171c}
#ffl .row{display:flex;gap:8px;margin-top:8px}#ffl .row input{flex:1}
#ffl .or{text-align:center;color:#8a909c;font-size:12.5px;margin:16px 0 0}
#ffl .lg{display:grid;gap:8px;margin-top:12px}
#ffl .lg button{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;background:#f6f7f9;color:#14171c;font-weight:700}
#ffl .lg button small{font-weight:500;color:#6b7280}#ffl .lg button[disabled]{opacity:.55;cursor:not-allowed}
#ffl .err{color:#b4121f;font-weight:600;font-size:14px;margin-top:10px}
#ffl .bar{height:6px;border-radius:3px;background:#eef0f3;overflow:hidden;margin:16px 0 8px}#ffl .bar i{display:block;height:100%;width:8%;background:#e0142a;transition:width .3s}
#ffl .st{font-size:14px;color:#5b6270}
#ffl .inst{margin:16px 0 0;font-size:13px;color:#5b6270;text-align:center}.ffl-toast{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:99999;max-width:min(92vw,420px);background:#14171c;color:#fff;padding:12px 16px;border-radius:12px;font:600 14px Inter,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)}#ffl-bar2 [hidden]{display:none}
#ffl-bar2{position:fixed;left:max(10px,env(safe-area-inset-left));bottom:max(10px,env(safe-area-inset-bottom));z-index:9999;display:flex;gap:6px}#ffl-bar2 button{font:700 12.5px Inter,sans-serif;padding:9px 13px;min-height:38px;border-radius:99px;border:1px solid rgba(0,0,0,.12);background:rgba(255,255,255,.94);color:#14171c;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.1)}#ffl-bar2 #ffl-lu{background:#e0142a;color:#fff;border-color:#e0142a}
@media (prefers-reduced-motion:reduce){#ffl .bar i{transition:none}}`;
function shell(inner: string) {
  let el = document.getElementById('ffl');
  if (!el) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'ffl'; document.documentElement.appendChild(el);
  }
  el.innerHTML = `<div class="box"><h1><b>F</b>reak Fantasy Football</h1>${inner}</div>`;
  return el;
}
const isIdp = (l: any) => (l.roster_positions || []).some((p: string) => ['DL', 'LB', 'DB', 'IDP_FLEX', 'DE', 'DT', 'CB', 'S'].includes(p));

function startScreen(msg = '') {
  const el = shell(`<p>Duell-Wertung für deine Sleeper-Liga. Gib deinen Sleeper-Benutzernamen oder direkt die Liga-ID ein.</p>
    <form id="ffl-u"><label for="ffl-un">Sleeper-Benutzername</label><div class="row"><input id="ffl-un" autocomplete="username" placeholder="z. B. Corv29"><button>Ligen suchen</button></div></form>
    <div id="ffl-lg" class="lg"></div>
    <p class="or">oder</p>
    <form id="ffl-i"><label for="ffl-id">Liga-ID</label><div class="row"><input id="ffl-id" inputmode="numeric" placeholder="z. B. 1389959398931070976"><button>Laden</button></div></form>
    <div class="err" id="ffl-err">${esc(msg)}</div>${installHint()}`);
  const err = (m: string) => { el.querySelector('#ffl-err')!.textContent = m; };
  el.querySelector('#ffl-i')!.addEventListener('submit', e => {
    e.preventDefault();
    const v = (el.querySelector('#ffl-id') as HTMLInputElement).value.trim();
    if (!/^\d{6,}$/.test(v)) return err('Die Liga-ID besteht nur aus Ziffern. Du findest sie in Sleeper unter Liga → Einstellungen oder in der Adresse der Liga.');
    choose(v, null);
  });
  el.querySelector('#ffl-u')!.addEventListener('submit', async e => {
    e.preventDefault();
    const un = (el.querySelector('#ffl-un') as HTMLInputElement).value.trim();
    if (!un) return;
    err(''); const box = el.querySelector('#ffl-lg')!; box.innerHTML = '<p class="st">Suche …</p>';
    try {
      const u = await nativeFetch(`${A}/user/${encodeURIComponent(un)}`).then(r => r.json());
      if (!u || !u.user_id) { box.innerHTML = ''; return err('Diesen Sleeper-Benutzer gibt es nicht.'); }
      const st = await nativeFetch(`${A}/state/nfl`).then(r => r.json());
      const seasons = [st.league_season || st.season, st.season].filter((x, i, a) => x && a.indexOf(x) === i);
      let lgs: any[] = [];
      for (const s of seasons) { lgs = await nativeFetch(`${A}/user/${u.user_id}/leagues/nfl/${s}`).then(r => r.json()); if (lgs && lgs.length) break; }
      if (!lgs || !lgs.length) { box.innerHTML = ''; return err('Keine Ligen für diese Saison gefunden.'); }
      lgs.sort((a, b) => Number(isIdp(b)) - Number(isIdp(a)));
      box.innerHTML = lgs.map(l => `<button data-id="${esc(l.league_id)}"${isIdp(l) ? '' : ' disabled'}><span>${esc(l.name)}<br><small>${esc(l.total_rosters)} Teams · ${esc(l.season)}${isIdp(l) ? '' : ' · ohne IDP, keine Duelle möglich'}</small></span><span>›</span></button>`).join('');
      box.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach(b => b.addEventListener('click', () => choose(b.dataset.id!, u)));
    } catch { box.innerHTML = ''; err('Sleeper ist gerade nicht erreichbar.'); }
  });
}

function choose(id: string, user: any) {
  leagueId = id; ls.set(KEY, id);
  if (user) {
    // eigenes Team vormerken, damit Übersicht und Hervorhebungen passen
    try { const k = nsKey(), s = JSON.parse(localStorage.getItem(UIK) || '{}'); s.me = user.display_name; Storage.prototype.setItem.call(localStorage, k, JSON.stringify(s)); } catch { /* egal */ }
  }
  const u = new URL(location.href); u.searchParams.set('liga', id); history.replaceState(null, '', u.toString());
  run();
}

async function run() {
  const el = shell(`<p>Liga wird berechnet …</p><div class="bar"><i id="ffl-bar"></i></div><div class="st" id="ffl-st">Liga laden</div>`);
  const step = (pct: number, t: string) => { (el.querySelector('#ffl-bar') as HTMLElement).style.width = pct + '%'; el.querySelector('#ffl-st')!.textContent = t; };
  try {
    const store = loadStore();
    const src = new BrowserSource(leagueId, cachedFetch as typeof fetch, { picks: picksToLegacy(store.ol) });
    step(10, 'Liga und Spielerdatenbank laden (beim ersten Mal ca. 15 MB)');
    const L = await src.json('league');
    if (!L) throw new Error('Diese Liga-ID gibt es bei Sleeper nicht.');
    if (!isIdp(L)) throw new Error(`„${L.name}“ hat keine IDP-Positionen. Die Duell-Wertung braucht DL, LB und DB.`);
    await src.json('players');
    step(45, 'Wochen und Prognose berechnen');
    const data = await buildLeague(src, { lineups: store.lineups });
    step(75, 'Kader, Profile und Statistiken aufbereiten');
    const extra = await buildExtra(src, data);
    step(100, 'Fertig');
    document.title = `${data.league} · Freak Fantasy Football`;
    try { const s = JSON.parse(localStorage.getItem(UIK) || '{}'); if (s.me && !data.teams.some((t: any) => t.mgr === s.me)) { delete s.me; localStorage.setItem(UIK, JSON.stringify(s)); } } catch { /* egal */ }
    resolveFiles({ data, ...extra });
    el.remove();
    const bar = document.createElement('div'); bar.id = 'ffl-bar2';
    bar.innerHTML = `<button id="ffl-lu">Aufstellen</button><button id="ffl-sw">Liga wechseln</button><button id="ffl-inst"${installEvt || (isIos && !standalone()) ? '' : ' hidden'}>App installieren</button>`;
    bar.querySelector('#ffl-inst')!.addEventListener('click', install);
    document.body.appendChild(bar);
    bar.querySelector('#ffl-sw')!.addEventListener('click', () => { ls.del(KEY); const u = new URL(location.href); u.searchParams.delete('liga'); location.href = u.toString(); });
    bar.querySelector('#ffl-lu')!.addEventListener('click', () => {
      let me: string | null = null; try { me = JSON.parse(localStorage.getItem(UIK) || '{}').me || null; } catch { /* egal */ }
      openEditor({ src, data, leagueId, store: loadStore(), me, saveStore: s => ls.set(storeKey(), JSON.stringify(s)), onSaved: () => location.reload() });
    });
  } catch (e: any) {
    ls.del(KEY);
    startScreen(e?.message || 'Die Liga konnte nicht berechnet werden.');
  }
}

// ---------- Installierbare App ----------
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => { /* ohne Offline-Speicher weiter */ });
let installEvt: any = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
window.addEventListener('beforeinstallprompt', (e: Event) => { e.preventDefault(); installEvt = e; document.getElementById('ffl-inst')?.removeAttribute('hidden'); });
const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installHint(): string {
  if (standalone()) return '';
  return isIos ? '<p class="inst">Als App nutzen: in Safari <b>Teilen</b> → <b>Zum Home-Bildschirm</b>.</p>' : '<p class="inst" id="ffl-insthint" hidden></p>';
}
async function install() {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice.catch(() => null); installEvt = null; document.getElementById('ffl-inst')?.setAttribute('hidden', ''); }
  else if (isIos) alertBox('Als App nutzen: in Safari unten auf Teilen tippen und „Zum Home-Bildschirm“ wählen.');
}
function alertBox(t: string) { const d = document.createElement('div'); d.className = 'ffl-toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 6000); }

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => (leagueId ? run() : startScreen()));
else leagueId ? run() : startScreen();
void rejectFiles;
