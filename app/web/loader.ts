/**
 * Lädt die Website für eine beliebige Sleeper-Liga.
 * Wird vor dem Hauptskript der Website eingebunden: Ohne gewählte Liga erscheint eine Startmaske
 * (Liga-ID oder Sleeper-Benutzername). Danach rechnet der Kern alle Datendateien im Browser,
 * und Anfragen der Website nach data.json, jn.json … werden aus dem Ergebnis beantwortet.
 */
import { buildLeague } from '../src/build.js';
import { buildExtra } from '../src/extra.js';
import { picksToLegacy } from '../src/olpick.js';
import { openEditor, closeEditor, type LocalStore } from './editor.js';
import { Cloud, mailLinkFromHash, type Status } from './cloud.js';
import { suggestScoring, TOL, ADJ_IDP, ADJ_OFF, BONUS_IDP, BONUS_OFF, STAT_LABEL, type Suggestion, type DuelVal } from '../src/balance.js';
import { customScoring, fdBonus, freakDefault, type ScoringOverride, type Sc } from '../src/scoring.js';
import { FREAK_DEFAULT, freakOverride } from '../src/presets.js';
import { idpStarters, duelCount, DUEL_COUNTS, type DuelCount } from '../src/duels.js';
import { synthSource } from './synth.js';
import { categories, fieldLabel, fieldStep } from './scorefields.js';
import type { Source } from '../src/source.js';
import { T, LOC, isEn, setLang, tr, statLabel, authMsg } from './i18n.js';
import { getResult, putResult, dropResult, ENGINE, MAX_AGE } from './rescache.js';
import { BrowserSource } from './browsersource.js';
import { leagueSig } from '../src/sig.js';
import { isOwn, ownUrl, dbCall } from './ownapi.js';
import { playerDb } from './pd.js';
import { openOwn, closeOwn, createLeague, importLeague, sheet, toast, type OwnCtx } from './own.js';

/** Neue Bedienung aus dem UX-Audit (in der App immer an). Unter /beta/ läuft dieselbe App als Testumgebung, die nichts speichert. */
const UX2 = true;
const BETA = /\/beta2?\//.test(location.pathname);
/** Beta II (/beta2/): Testumgebung ohne Speichern. */
const BETA2 = /\/beta2\//.test(location.pathname);
document.documentElement.classList.add('ux2');
// Drive-Zeilen, Duell-Matrix, TO-&-ST-Karte, Glas-Knöpfe (zuerst in Beta II getestet) gelten jetzt überall in der App
document.documentElement.classList.add('ux3');
if (BETA) { document.documentElement.classList.add('ffl-beta'); (globalThis as any).FFL_BETA = true; }

const FILES = ['data', 'jn', 'pinfo', 'roster', 'extra', 'bye', 'sched', 'raw', 'opp', 'live_meta', 'hist'];
const KEY = 'ffl-liga', A = 'https://api.sleeper.app/v1';
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* privat */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* privat */ } },
};
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

// Links, die z. B. Reddit kaputt macht („&amp;“ statt „&“), reparieren; Liga-Link im Kurzformat ?beitritt=LIGA-TOKEN auflösen
{
  const u = new URL(location.href); let ch = false;
  if (/&amp;|%26amp%3B/i.test(u.search)) { u.search = u.search.replace(/%26amp%3B/gi, '&').replace(/&amp;/g, '&'); ch = true; }
  const b = u.searchParams.get('beitritt'), m = b && /^(\d{6,})[-.](\w+)$/.exec(b);
  if (m) { u.searchParams.set('liga', m[1]); u.searchParams.set('beitritt', m[2]); ch = true; }
  if (ch) history.replaceState(null, '', u.toString());
}
const qs = new URLSearchParams(location.search);
let leagueId = (qs.get('liga') || ls.get(KEY) || '').trim();
/** Eigene Ligen ohne Sleeper: gründen und übernehmen */
const OWN_NEW = true;
(globalThis as any).fflOwnLg = isOwn(leagueId);

// ---------- Ansichtszustand der Website pro Liga getrennt speichern ----------
const UIK = 'duell-ui';
const nsKey = () => `${UIK}:${leagueId}`;
try {
  const proto = Storage.prototype, g = proto.getItem, s = proto.setItem, r = proto.removeItem;
  proto.getItem = function (k: string) { return g.call(this, k === UIK ? nsKey() : k); };
  proto.setItem = function (k: string, v: string) { return s.call(this, k === UIK ? nsKey() : k, v); };
  proto.removeItem = function (k: string) { return r.call(this, k === UIK ? nsKey() : k); };
} catch { /* ohne localStorage */ }
// Sprache der Website für diese Liga aus der zuletzt gewählten (oder der Browsersprache) übernehmen
function seedLang() { try { const s = JSON.parse(localStorage.getItem(UIK) || '{}'); if (!s.lang) { s.lang = isEn() ? 'en' : 'de'; localStorage.setItem(UIK, JSON.stringify(s)); } } catch { /* egal */ } }
if (leagueId) seedLang();

// Fehlerprotokoll: unerwartete Skriptfehler (ohne Liga-Inhalte) an die eigene Datenbank, höchstens 5 je Besuch
{
  let n = 0; const seen = new Set<string>();
  const rep = (m: string, st = '') => { if (n >= 5 || !m || seen.has(m) || /ResizeObserver|Script error|Load failed|Failed to fetch|NetworkError/i.test(m) || location.hostname === 'localhost') return; seen.add(m); n++; void dbCall(fetch0, 'log_error', { m, s: st, u: location.pathname + location.search.replace(/beitritt=[^&]*/, 'beitritt=…'), a: navigator.userAgent }).catch(() => null); };
  const fetch0 = window.fetch.bind(window);
  addEventListener('error', e => rep(e.message, e.error?.stack)); addEventListener('unhandledrejection', e => rep(String(e.reason?.message || e.reason), e.reason?.stack));
}

// ---------- Datendateien aus dem Rechenergebnis beantworten ----------
let resolveFiles!: (f: Record<string, any>) => void, rejectFiles!: (e: unknown) => void;
const files = new Promise<Record<string, any>>((res, rej) => { resolveFiles = res; rejectFiles = rej; });
/** aktuelle Ergebnisdateien; nach einer Neuberechnung im Hintergrund ausgetauscht */
let filesP = files;
const nativeFetch = window.fetch.bind(window);
window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const u = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const m = u.match(/^(?:\.\/)?([a-z_]+)\.json(?:\?.*)?$/);
  if (m && FILES.includes(m[1])) return filesP.then(async f => { const v = f[m[1]]; return new Response(JSON.stringify(typeof v === 'function' ? await v() : v), { headers: { 'content-type': 'application/json' } }); });
  // eigene Liga: Live-Modus und Kaderabruf der Seite aus der eigenen Datenbank statt von Sleeper
  const o = ownUrl(u); if (o) return dbCall(nativeFetch, 'fl_api', { l: o.id, path: o.path }).then(v => new Response(JSON.stringify(v), { status: v ? 200 : 404, headers: { 'content-type': 'application/json' } }));
  if (/\/functions\/v1\/live\?l=99\d{12}&/.test(u)) return Promise.resolve(new Response('null', { status: 404 }));
  return nativeFetch(input as any, init);
}) as typeof fetch;

// Lokal gespeicherte Aufstellungen und OL-Wahl (bis Login und Datenbank stehen)
const storeKey = () => `ffl-lu:${leagueId}`;
function loadStore(): LocalStore { try { const s = JSON.parse(ls.get(storeKey()) || '{}'); return { lineups: s.lineups || {}, ol: s.ol || {} }; } catch { return { lineups: {}, ol: {} }; } }

/** Nur für Tests auf localhost: Rohdaten-Ordner (league.json, stats/w1.json …) statt Sleeper, z. B. künstliche Kaderaufbauten. */
class StaticSource implements Source {
  constructor(private base: string, private picks: any = null) {}
  setPicks(p: any) { this.picks = p; }
  json(path: string) { if (path === 'picks' && this.picks) return Promise.resolve(this.picks); return nativeFetch(`${this.base}/${path}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null); }
  nflverseRows() { return Promise.resolve(null); }
  olPositions() { return nativeFetch('../live_meta.json').then(r => r.json()).then(m => m.olpos || null).catch(() => null); }
}
const RAWDIR = location.hostname === 'localhost' ? new URLSearchParams(location.search).get('rohdaten') : null;

// Liga-Einstellungen (ligaeigenes IDP-Scoring): lokal je Liga oder vom Server
interface LeagueCfg { scoringOverride?: ScoringOverride | null; /** geänderte Werte, noch nicht angewendet */ scoringDraft?: ScoringOverride | null; scoringDecided?: boolean; /** ligaeigene Zahl der Duelle; null = Vorschlag aus den Kaderplätzen */ duels?: DuelCount | null }

let quickShown = false;
const markNav = (lineup: boolean) => document.querySelectorAll<HTMLAnchorElement>('#nav a').forEach(a => a.classList.toggle('on', lineup ? a.id === 'navlu' : a.dataset.v === (location.hash || '#woche').slice(1)));
// Reiter „Aufstellen“ sofort zeigen; geöffnet wird, sobald Anmeldung und Aufstellungen geladen sind
/** Aufstellen ist offen: für diesen Tab merken, damit ein Neuladen in der Aufstellung bleibt */
const luFlag = (on: boolean) => { try { if (on) sessionStorage.setItem('ffl-lu', '1'); else sessionStorage.removeItem('ffl-lu'); } catch { /* egal */ } };
let setLineupOpener!: (f: () => unknown) => void;
const lineupOpener = new Promise<() => unknown>(r => { setLineupOpener = r; });
function addLineupTab() {
  const nav = document.getElementById('nav');
  if (!nav || document.getElementById('navlu')) return;
  const tab = document.createElement('a'); tab.id = 'navlu'; tab.href = '#aufstellen'; tab.dataset.v = 'aufstellen'; tab.textContent = T('Aufstellen', 'Lineup');
  window.addEventListener('ffl-lang', () => { tab.textContent = T('Aufstellen', 'Lineup'); });
  (nav.querySelector('[data-v="woche"]') || nav.firstElementChild)?.after(tab);
  tab.addEventListener('click', async e => { e.preventDefault(); e.stopPropagation(); markNav(true); luFlag(true); (await lineupOpener)(); });
  nav.addEventListener('click', e => { if (!(e.target as Element).closest('#navlu')) { luFlag(false); closeEditor(); } }, true);
  window.addEventListener('hashchange', () => { luFlag(false); closeEditor(); });
}
/** Nach eigener Änderung (Aufstellung, Scoring): gespeicherte Berechnung verwerfen und neu laden. */
async function reloadFresh() { await dropResult(leagueId); location.reload(); }
/** Hinweis auf neuere Daten. apply übernimmt sie ohne Neuladen; ohne apply wird neu geladen. */
function updateToast(apply?: () => Promise<void>) {
  document.getElementById('ffl-upd')?.remove();
  const d = document.createElement('div'); d.id = 'ffl-upd';
  d.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99998;display:flex;gap:10px;align-items:center;padding:10px 12px 10px 16px;border-radius:14px 4px 14px 4px;background:var(--k-chip-on,#0a0a0c);color:var(--k-chip-on-ink,#fff);font:600 14px Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3);max-width:calc(100% - 24px)';
  d.innerHTML = `<span style="min-width:0">${T('Neue Daten verfügbar', 'New data available')}</span><button style="flex:none;width:auto!important;min-width:max-content!important;height:auto!important;min-height:36px!important;white-space:nowrap!important;overflow:visible!important;font:800 13px/1.2 Inter,sans-serif!important;border:0;border-radius:10px!important;padding:8px 14px!important;background:#e0142a!important;color:#fff!important;cursor:pointer">${T('Aktualisieren', 'Refresh')}</button>`;
  const b = d.querySelector('button')!;
  b.addEventListener('click', async () => { if (!apply) return location.reload(); b.disabled = true; b.textContent = T('Einen Moment …', 'One moment …'); try { await apply(); d.remove(); } catch (e) { console.warn('Aktualisieren:', e); location.reload(); } });
  document.body.appendChild(d);
}
/** Alle Dateien vollständig (nachzuladende werden jetzt geholt). */
async function materialize(f: Record<string, any>) {
  const out: Record<string, any> = {};
  await Promise.all(Object.entries(f).map(async ([k, v]) => { out[k] = typeof v === 'function' ? await v() : v; }));
  return out;
}
/** Selbst rechnen: im Web Worker (Oberfläche bleibt bedienbar), ohne Worker-Unterstützung im Hauptthread. */
async function computeLeague(src: any, o: { lineups: any; scoringOverride: any; picks: any; duels: DuelCount | null }, step: (p: number, t: string) => void): Promise<Record<string, any>> {
  const label: Record<number, string> = { 20: T('Spielerdatenbank laden (beim ersten Mal ca. 15 MB)', 'Loading player database (about 15 MB the first time)'), 45: T('Wochen und Prognose berechnen', 'Calculating weeks and forecast'), 75: T('Kader, Profile und Statistiken aufbereiten', 'Preparing rosters, profiles and stats') };
  if (!RAWDIR && typeof Worker !== 'undefined') {
    try {
      return await new Promise((res, rej) => {
        const w = new Worker(new URL('worker.js', location.href).toString());
        w.onmessage = (e: MessageEvent) => { const m = e.data; if (m.step) step(m.step, label[m.step] || ''); else { w.terminate(); m.ok ? res(m.files) : rej(new Error(m.error)); } };
        w.onerror = ev => { w.terminate(); rej(new Error(ev.message || 'Worker')); };
        w.postMessage({ leagueId, metaUrl: new URL('../live_meta.json', location.href).toString(), picks: o.picks, lineups: o.lineups, scoringOverride: o.scoringOverride, duels: o.duels });
      });
    } catch (e) { console.warn('Worker nicht nutzbar, rechne im Hauptthread:', e); }
  }
  step(20, label[20]); await src.json('players');
  step(45, label[45]); const data = await buildLeague(src, { lineups: o.lineups, scoringOverride: o.scoringOverride, duels: o.duels });
  step(75, label[75]); const extra = await buildExtra(src, data);
  return { data, ...extra };
}

// ---------- Vorberechnete Liga vom Server (Daten-Pipeline, ligen/<id>/) ----------
function precomputedIndex(id: string): Promise<any | null> {
  return nativeFetch(new URL(`../ligen/${id}/index.json`, location.href).toString(), { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
}
/** Pflichtdateien sofort, große Zusatzdateien (opp, raw, hist, live_meta) erst wenn die Seite sie anfragt. */
const LAZY = new Set(['opp', 'raw', 'hist', 'live_meta']);
async function precomputed(id: string, meta: any): Promise<Record<string, any> | null> {
  try {
    if (!Array.isArray(meta.files)) return null;
    const base = new URL(`../ligen/${id}/`, location.href).toString(), v = meta.asof ? '?v=' + encodeURIComponent(meta.asof) : '';
    const get = (f: string) => nativeFetch(base + f + '.json' + v).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
    const out: Record<string, any> = {};
    const now = meta.files.filter((f: string) => !LAZY.has(f));
    const parts = await Promise.all(now.map(get));
    now.forEach((f: string, i: number) => { out[f] = parts[i]; });
    for (const f of meta.files) if (LAZY.has(f)) { let p: Promise<any> | null = null; out[f] = () => (p ||= get(f)); }
    return out;
  } catch { return null; }
}

// ---------- Oberfläche ----------
const CSS = `
#ffl{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:20px;background:var(--k-bg,#f4f5f7);font:16px/1.5 Inter,system-ui,sans-serif;color:var(--k-ink,#14171c);overflow:auto}
#ffl .box{width:min(460px,100%);background:var(--k-surface,#fff);border-radius:18px;box-shadow:0 18px 50px rgba(20,23,28,.16);padding:26px 24px}
#ffl h1{margin:0 0 4px;font:900 italic 30px/1.05 Anton,Inter,sans-serif;letter-spacing:.01em}#ffl h1 b{color:#e0142a}
#ffl p{margin:6px 0 14px;color:var(--k-mute,#5b6270);font-size:14.5px}
#ffl label{display:block;font-weight:700;font-size:13px;margin:14px 0 6px}
#ffl input{width:100%;font:16px Inter,sans-serif;padding:11px 12px;border:1.5px solid var(--k-line2,#cfd4dc);border-radius:10px;outline:none}#ffl input:focus{border-color:#e0142a}
#ffl button{font:800 15px Inter,sans-serif;padding:11px 16px;border-radius:10px;border:0;background:#e0142a;color:#fff;cursor:pointer;min-height:44px}
#ffl button.sec{background:var(--k-chip,#eef0f3);color:var(--k-ink,#14171c)}
#ffl .row{display:flex;gap:8px;margin-top:8px}#ffl .row input{flex:1}
#ffl .or{text-align:center;color:var(--k-mute,#8a909c);font-size:12.5px;margin:16px 0 0}
#ffl .lg,#ffl-acc-p .lg{display:grid;gap:8px;margin-top:12px}
#ffl-acc-p .lg button{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;background:var(--k-surface2,#f6f7f9)!important;color:var(--k-ink,#14171c)!important;border:1.5px solid #e3e6eb!important;box-shadow:none!important;font-weight:700;width:100%;min-height:52px}#ffl-acc-p .lg button[disabled]{opacity:.55}#ffl-acc-p .lg button.cur{border-color:#e0142a!important}#ffl-acc-p .lg button small,#ffl-acc-p .lg button[disabled]{font-weight:500;color:var(--k-mute,#6b7280)}
#ffl .lg button{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;background:var(--k-surface2,#f6f7f9);color:var(--k-ink,#14171c);font-weight:700}
#ffl .lg button small{font-weight:500;color:var(--k-mute,#6b7280)}#ffl .lg button[disabled]{opacity:.55;cursor:not-allowed}
#ffl .err{color:#b4121f;font-weight:600;font-size:14px;margin-top:10px}
#ffl .bar{height:6px;border-radius:3px;background:var(--k-chip,#eef0f3);overflow:hidden;margin:16px 0 8px}#ffl .bar i{display:block;height:100%;width:8%;background:#e0142a;transition:width .3s}
#ffl .st{font-size:14px;color:var(--k-mute,#5b6270)}
#ffl .lng{display:flex;justify-content:flex-end;gap:4px;margin:-8px -6px 4px 0}#ffl .lng button{min-height:30px;padding:4px 9px;font-size:12px;background:var(--k-chip,#eef0f3);color:var(--k-ink,#14171c)}#ffl .lng button.on{background:var(--k-chip-on,#14171c);color:var(--k-chip-on-ink,#fff)}
#ffl-acc-p .ok{color:#0b6f63;font-weight:700}#ffl-acc-p .pwr{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}#ffl-acc-p .pwr input{flex:1 1 180px}
#ffl-acc-p{position:fixed;inset:0;z-index:99997;background:rgba(10,10,12,.45);display:grid;place-items:center;padding:16px;font:15px/1.5 Inter,system-ui,sans-serif;color:var(--k-ink,#14171c)}#ffl-acc-p.top{z-index:100001}#ffl-acc-p.gate{background:var(--k-bg,#f4f5f7)}
#ffl-acc-p .box{width:min(520px,100%);max-height:88vh;overflow:auto;background:var(--k-surface,#fff);border-radius:18px;padding:18px 18px 12px;box-shadow:0 20px 60px rgba(0,0,0,.25)}
#ffl-acc-p .hd2{display:flex;justify-content:space-between;align-items:center}#ffl-acc-p h2{margin:0;font:900 italic 24px Anton,Inter,sans-serif}#ffl-acc-p h3{margin:14px 0 6px;font:800 italic 15px Inter,sans-serif}
#ffl-acc-p .x{width:40px;height:40px;border-radius:50%;border:0;background:var(--k-chip,#e6e9ee);font-size:22px;cursor:pointer}
#ffl-acc-p label{display:block;font-weight:700;font-size:13px;margin:12px 0 6px}#ffl-acc-p input,#ffl-acc-p select{width:100%;font:16px Inter,sans-serif;padding:10px;border:1.5px solid var(--k-line2,#cfd4dc);border-radius:10px;background:var(--k-surface,#fff)}
#ffl-acc-p .dn{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#ffl-acc-p .dn button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:52px;white-space:nowrap;padding:6px 4px;background:var(--k-surface2,#f6f7f9)!important;color:var(--k-ink,#14171c)!important;border:1.5px solid #e3e6eb!important;box-shadow:none!important}#ffl-acc-p .dn button.cur{border-color:#e0142a!important;background:var(--k-surface,#fff)!important}#ffl-acc-p.ffl-ed2{z-index:99998}#ffl-acc-p.ffl-ed2 .scroll{overflow-x:auto}#ffl-acc-p.ffl-ed2 .ed td:first-child{min-width:130px;overflow-wrap:normal;word-break:normal}#ffl-acc-p.ffl-ed2 .ed input{width:62px;padding:6px 4px}#ffl-acc-p .pmw{display:inline-flex;align-items:center;gap:3px}#ffl-acc-p button.pm{min-height:34px!important;min-width:30px;padding:0 6px!important;font-size:15px!important;background:var(--k-chip,#eef0f3)!important;color:var(--k-ink,#14171c)!important;border-radius:8px}#ffl-acc-p .tabs{display:flex;gap:6px;overflow-x:auto;margin:8px 0;padding-bottom:2px}#ffl-acc-p .tabs button{flex:none;min-height:36px!important;padding:6px 12px!important;font-size:13px!important;background:var(--k-chip,#eef0f3)!important;color:var(--k-ink,#14171c)!important;white-space:nowrap}#ffl-acc-p .tabs button.cur{background:var(--k-chip-on,#14171c)!important;color:var(--k-chip-on-ink,#fff)!important}#ffl-acc-p .ed tr.chg td:first-child{color:#e0142a;font-weight:700}#ffl-acc-p .ed tr.fx td{color:var(--k-mute,#6b7280)}#ffl-acc-p .ed select{width:72px;padding:6px;font-size:15px}
#ffl-acc-p .dn3{grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:10px}#ffl-acc-p .dn3 button{white-space:normal;font-size:12px;line-height:1.2}#ffl-acc-p .ed b.chg{color:#e0142a}#ffl-acc-p .ed input{width:72px;padding:6px;font-size:15px}
#ffl-acc-p .dn small{font:600 11px Inter,sans-serif;color:var(--k-mute,#6b7280);min-height:14px}
#ffl-acc-p .lgsw{display:flex;gap:4px;margin:0 8px 0 auto}#ffl-acc-p .lgsw button{min-height:32px!important;padding:4px 10px!important;font-size:12px!important;background:var(--k-chip,#eef0f3)!important;color:var(--k-ink,#14171c)!important}#ffl-acc-p .lgsw button.on{background:var(--k-chip-on,#14171c)!important;color:var(--k-chip-on-ink,#fff)!important}
#ffl-start .chos{display:flex;flex-direction:column;gap:10px;margin:10px 0 14px}
#ffl-start .cho{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;min-height:64px;padding:12px 40px 12px 16px;border:1.5px solid #d6dae1;border-radius:14px;background:#fff;color:#14171c;text-align:left;cursor:pointer;font:inherit}
#ffl-start .cho b{font:800 16px/1.25 Inter,system-ui,sans-serif}#ffl-start .cho small{font:500 13px/1.35 Inter,system-ui,sans-serif;color:#5f6672}
#ffl-start .cho span{position:absolute;right:16px;top:50%;transform:translateY(-50%);font-size:22px;color:#e0142a}
#ffl-start .cho:hover{border-color:#e0142a}
#ffl-start .todo{margin:6px 0 12px;padding-left:20px;line-height:1.5}#ffl-start .todo li{margin:4px 0}
#ffl-start code{font-size:12px;word-break:break-all;background:#eef0f3;padding:1px 4px;border-radius:4px}
#ffl-start details.alt{margin:10px 0}#ffl-start details.alt summary{cursor:pointer;color:#5f6672;font-size:14px}
.stp{margin:12px 0 0;font:800 11px Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#e0142a}.stt{margin:2px 0 8px;font:900 italic 19px/1.2 Inter,system-ui,sans-serif}
button.lnk{background:none!important;border:0!important;padding:0!important;min-height:0!important;color:#e0142a!important;font:700 14px Inter,system-ui,sans-serif!important;text-decoration:underline;cursor:pointer}
#ffl-act{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99990;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none}#ffl-act .gt{pointer-events:auto;width:min(480px,100%);box-sizing:border-box;padding:10px 14px;border-radius:12px;background:#14171c;color:#fff;font:600 14px/1.35 Inter,system-ui,sans-serif;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.25)}#ffl-act button{pointer-events:auto;width:min(480px,100%);min-height:52px;border:0;border-radius:14px;background:#e0142a;color:#fff;font:800 16px Inter,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer}
body.ffl-actpad{padding-bottom:84px}
#ffl-acc-p .row{display:flex;gap:8px;margin-top:10px}#ffl-acc-p .row input{flex:1}
#ffl-acc-p button:not(.x){font:800 14px Inter,sans-serif;padding:10px 14px;min-height:44px;border-radius:10px;border:0;background:#e0142a;color:#fff;cursor:pointer}#ffl-acc-p button.lnk:not(.x){background:none;color:#e0142a;padding:10px 4px;font-weight:700;text-decoration:underline;text-underline-offset:3px}#ffl-acc-p button.sec{background:var(--k-chip,#eef0f3);color:var(--k-ink,#14171c)}
#ffl-acc-p .mem{display:grid;gap:6px}#ffl-acc-p .mr{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--k-line,#eef0f3)}#ffl-acc-p .mr small{display:block;color:var(--k-mute,#6b7280);font-size:12px;overflow-wrap:anywhere}#ffl-acc-p .mr>span:first-child{min-width:0}#ffl-acc-p .mra{display:flex;gap:6px;align-items:center;flex:none}#ffl-acc-p .mra select{width:118px;padding:8px 6px;font-size:13px;min-height:40px}
#ffl-acc-p table.bal{width:100%;border-collapse:collapse;font-size:13px;margin:8px 0}#ffl-acc-p .bal th,#ffl-acc-p .bal td{padding:6px 4px;border-bottom:1px solid var(--k-line,#eef0f3);text-align:right;white-space:nowrap}#ffl-acc-p .bal th:first-child,#ffl-acc-p .bal td:first-child{text-align:left}#ffl-acc-p .bal input{width:72px;padding:6px;font-size:15px;text-align:right}#ffl-acc-p .note{font-size:12.5px;color:var(--k-mute,#6b7280)}#ffl-acc-p .scroll{overflow-x:auto;margin:0 -4px}#ffl-acc-p td.sub{font:800 11px Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--k-mute,#6b7280);padding-top:10px}#ffl-acc-p .bal.sh td{vertical-align:top}#ffl-acc-p .bal.sh small{color:var(--k-mute,#6b7280)}#ffl-acc-p ul.chg{list-style:none;padding:0;margin:6px 0}#ffl-acc-p ul.chg li{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--k-line,#eef0f3)}#ffl-acc-p ul.chg small{color:var(--k-mute,#6b7280);font-weight:700}#ffl-acc-p .bal.ed td,#ffl-acc-p .bal.ed th{padding:4px 2px}#ffl-acc-p .bal.ed input{width:52px;padding:7px 4px;font-size:15px;text-align:center}#ffl-acc-p .bal.ed td:first-child{white-space:normal;font-size:12.5px;line-height:1.2}@media(max-width:520px){#ffl-acc-p .bal.sh th:nth-child(5),#ffl-acc-p .bal.sh td:nth-child(5){display:none}}
#ffl-acc-p .err{color:var(--k-mute,#5b6270);font-size:13.5px;overflow-wrap:anywhere;min-height:18px}
#ffl .inst{margin:16px 0 0;font-size:13px;color:var(--k-mute,#5b6270);text-align:center}.ffl-toast{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:99999;max-width:min(92vw,420px);background:var(--k-chip-on,#14171c);color:var(--k-chip-on-ink,#fff);padding:12px 16px;border-radius:12px;font:600 14px Inter,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)}#ffl-bar2 [hidden]{display:none}
#ffl-bar2{position:fixed;left:max(10px,env(safe-area-inset-left));right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));z-index:9999;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px 0 6px;pointer-events:none}#ffl-bar2::-webkit-scrollbar{display:none}#ffl-bar2 button{pointer-events:auto;flex:0 0 auto;white-space:nowrap;font:700 12.5px Inter,sans-serif;padding:9px 13px;min-height:38px;border-radius:99px;border:1px solid rgba(0,0,0,.12);background:rgba(255,255,255,.94);color:var(--k-ink,#14171c);cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.1)}#ffl-bar2 #ffl-lu{background:#e0142a;color:#fff;border-color:#e0142a}@media(max-width:430px){#ffl-bar2{gap:5px}#ffl-bar2 button{padding:8px 10px;font-size:12px}}
@media (prefers-reduced-motion:reduce){#ffl .bar i{transition:none}}`;
function shell(inner: string) {
  let el = document.getElementById('ffl');
  if (!el) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'ffl'; document.documentElement.appendChild(el);
  }
  el.innerHTML = `<div class="box"><div class="lng"><button data-lng="de" class="${isEn() ? '' : 'on'}">DE</button><button data-lng="en" class="${isEn() ? 'on' : ''}">EN</button></div><h1><b>F</b>reak Fantasy Football</h1>${inner}</div>`;
  return el;
}
const isIdp = (l: any) => (l.roster_positions || []).some((p: string) => ['DL', 'LB', 'DB', 'IDP_FLEX', 'DE', 'DT', 'CB', 'S'].includes(p));

const UKEY = 'ffl-sleeper-user';
/** Ligen eines Sleeper-Benutzers in der aktuellen Saison (IDP-Ligen zuerst); merkt sich den Namen. */
async function findLeagues(un: string): Promise<{ u: any; lgs: any[] } | string> {
  try {
    const u = await nativeFetch(`${A}/user/${encodeURIComponent(un)}`).then(r => r.json());
    if (!u || !u.user_id) return T('Diesen Sleeper-Benutzer gibt es nicht.', 'This Sleeper user does not exist.');
    ls.set(UKEY, un);
    const st = await nativeFetch(`${A}/state/nfl`).then(r => r.json());
    const seasons = [st.league_season || st.season, st.season].filter((x: any, i: number, a: any[]) => x && a.indexOf(x) === i);
    let lgs: any[] = [];
    for (const s of seasons) { lgs = await nativeFetch(`${A}/user/${u.user_id}/leagues/nfl/${s}`).then(r => r.json()); if (lgs && lgs.length) break; }
    lgs = lgs || [];
    // Sleeper listet manche Ligen nicht mehr (z. B. in den Playoffs, Status post_season). Ergänzen: zuletzt geöffnete Ligen
    // und Freak-Ligen vom Server, sofern der Nutzer laut Sleeper Mitglied ist.
    try {
      const have = new Set(lgs.map((l: any) => l.league_id)), extra: string[] = [];
      try { for (const id of JSON.parse(ls.get('ffl-recent') || '[]')) if (!have.has(id)) extra.push(id); } catch { /* leer */ }
      const cfg = (window as any).fflConfig || await nativeFetch('config.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
      if (cfg?.supabaseUrl && cfg?.supabaseAnonKey) {
        const r = await nativeFetch(`${cfg.supabaseUrl}/rest/v1/rpc/public_leagues`, { method: 'POST', headers: { apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${cfg.supabaseAnonKey}`, 'Content-Type': 'application/json' }, body: '{}' }).then(r => (r.ok ? r.json() : [])).catch(() => []);
        for (const x of r || []) if (x?.league_id && !have.has(x.league_id) && !extra.includes(x.league_id)) extra.push(x.league_id);
      }
      const more = await Promise.all(extra.slice(0, 12).map(async id => {
        const [lg, us] = await Promise.all([nativeFetch(`${A}/league/${id}`).then(r => r.json()).catch(() => null), nativeFetch(`${A}/league/${id}/users`).then(r => r.json()).catch(() => [])]);
        return lg && (us || []).some((x: any) => x.user_id === u.user_id) ? lg : null;
      }));
      for (const lg of more) if (lg) lgs.push(lg);
    } catch { /* Ergänzung ist optional */ }
    if (!lgs.length) return T('Keine Ligen für diese Saison gefunden.', 'No leagues found for this season.');
    lgs.sort((a, b) => Number(isIdp(b)) - Number(isIdp(a)));
    return { u, lgs };
  } catch { return T('Sleeper ist gerade nicht erreichbar.', 'Sleeper is currently unreachable.'); }
}
const leagueButtons = (lgs: any[], cur = '') => lgs.map(l => `<button data-id="${esc(l.league_id)}" class="${l.league_id === cur ? 'cur' : ''}"${isIdp(l) ? '' : ' disabled'}><span>${esc(l.name)}<br><small>${esc(l.total_rosters)} Teams · ${esc(l.season)}${l.league_id === cur ? T(' · aktuell', ' · current') : ''}${isIdp(l) ? '' : T(' · ohne IDP, keine Duelle möglich', ' · no IDP, duels not possible')}</small></span><span>›</span></button>`).join('');
/** Eigenes Team in der neuen Liga vormerken (Übersicht und Hervorhebungen). */
function rememberMe(id: string, user: any) {
  if (!user) return;
  try { const s = JSON.parse(Storage.prototype.getItem.call(localStorage, `${UIK}:${id}`) || '{}'); s.me = user.display_name; if (!s.lang) s.lang = isEn() ? 'en' : 'de'; Storage.prototype.setItem.call(localStorage, `${UIK}:${id}`, JSON.stringify(s)); } catch { /* egal */ }
}
/** Liga wechseln, ohne die aktuelle zu verlassen: Liste der eigenen Ligen (Sleeper-Name gemerkt), sonst Liga-ID. */
function leaguePanel(curName: string) {
  const me = (() => { try { return JSON.parse(localStorage.getItem(UIK) || '{}').me || ''; } catch { return ''; } })();
  const un0 = ls.get(UKEY) || me;
  const { box, q } = overlay(`<div class="hd2"><h2>${T('Liga wechseln', 'Switch league')}</h2><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
    <p class="note">${T('Aktuell', 'Current')}: <b>${esc(curName)}</b></p>
    <form id="lp-u"><label for="lp-un">${T('Sleeper-Benutzername', 'Sleeper username')}</label><div class="row"><input id="lp-un" autocomplete="username" value="${esc(un0)}"><button>${T('Ligen zeigen', 'Show leagues')}</button></div></form>
    <div id="lp-lg" class="lg"></div>
    <form id="lp-i"><label for="lp-id">${T('Oder Liga-ID', 'Or league ID')}</label><div class="row"><input id="lp-id" inputmode="numeric"><button>${T('Laden', 'Load')}</button></div></form>
    <p class="err" id="lp-err"></p>`);
  const go = (id: string, user: any) => { rememberMe(id, user); ls.set(KEY, id); const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('liga', id); location.href = u.toString(); };
  const search = async () => {
    const un = (q('#lp-un') as HTMLInputElement).value.trim(); if (!un) return;
    q('#lp-err').textContent = ''; q('#lp-lg').innerHTML = `<p class="note">${T('Suche …', 'Searching …')}</p>`;
    const r = await findLeagues(un);
    if (typeof r === 'string') { q('#lp-lg').innerHTML = ''; q('#lp-err').textContent = r; return; }
    q('#lp-lg').innerHTML = leagueButtons(r.lgs, leagueId);
    q('#lp-lg').querySelectorAll<HTMLButtonElement>('button[data-id]').forEach(b => b.addEventListener('click', () => { if (b.dataset.id === leagueId) box.remove(); else go(b.dataset.id!, r.u); }));
  };
  q('#lp-u').addEventListener('submit', e => { e.preventDefault(); void search(); });
  q('#lp-i').addEventListener('submit', e => { e.preventDefault(); const v = (q('#lp-id') as HTMLInputElement).value.trim(); if (!/^\d{6,}$/.test(v)) { q('#lp-err').textContent = T('Die Liga-ID besteht nur aus Ziffern.', 'The league ID consists of digits only.'); return; } go(v, null); });
  if (un0) void search();
}

/**
 * Startbildschirm ohne gespeicherte Liga: eine klare Frage „Was möchtest du tun?“ mit drei Wegen –
 * anmelden (eigene Ligen), eingeladen (Liga-Link öffnen) oder als Commissioner die Sleeper-Liga verbinden.
 * Wer schon angemeldet ist, sieht direkt seine Ligen.
 */
function startScreen(msg = '') {
  const el = shell(`<div id="ffl-start"><p class="st">${T('Lade …', 'Loading …')}</p></div><div class="err" id="ffl-err">${esc(tr(msg))}</div>${installHint()}`);
  el.querySelectorAll<HTMLButtonElement>('[data-lng]').forEach(b => b.addEventListener('click', () => { setLang(b.dataset.lng as 'de' | 'en'); startScreen(msg); }));
  void startFlow(el.querySelector('#ffl-start') as HTMLElement);
}

async function startFlow(host: HTMLElement) {
  const cfg = await nativeFetch('config.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const cloud = await Cloud.create('', cfg).catch(() => null);
  const back = `<p><button type="button" class="lnk" data-back>← ${T('Zurück', 'Back')}</button></p>`;
  const bindBack = () => host.querySelector('[data-back]')?.addEventListener('click', () => menu());
  const big = (k: string, t: string, sub: string) => `<button type="button" class="cho" data-c="${k}"><b>${t}</b><small>${sub}</small><span aria-hidden="true">›</span></button>`;
  // Hauptmenü
  const menu = () => {
    host.innerHTML = `<h2>${T('Willkommen!', 'Welcome!')}</h2><p>${T('Was möchtest du tun?', 'What would you like to do?')}</p><div class="chos">
      ${big('login', T('Ich habe schon ein Konto', 'I already have an account'), T('Anmelden und zu meiner Liga', 'Sign in and go to my league'))}
      ${big('invite', T('Ich wurde zu einer Liga eingeladen', 'I was invited to a league'), T('Mein Commissioner hat mir einen Liga-Link geschickt', 'My commissioner sent me a league link'))}
      ${OWN_NEW && cloud ? big('own', T('Ich will eine neue Liga gründen', 'I want to start a new league'), T('Ohne Sleeper: mit Draft, Waivers und Trades in der App', 'Without Sleeper: draft, waivers and trades in the app')) : ''}
      ${big('connect', T('Ich will meine Sleeper-Liga verbinden', 'I want to connect my Sleeper league'), T('Für Commissioner: Liga einrichten und Mitspieler einladen', 'For commissioners: set up the league and invite your leaguemates'))}
    </div>`;
    host.querySelectorAll<HTMLButtonElement>('[data-c]').forEach(b => b.addEventListener('click', () => ({ login, invite, connect, own: () => { ls.set('ffl-new', '1'); login(); } } as Record<string, () => void>)[b.dataset.c!]()));
  };
  // Weg 1: anmelden → eigene Ligen
  const login = () => {
    if (!cloud) return connect();
    host.innerHTML = `<h2>${T('Anmelden', 'Sign in')}</h2><div id="st-si"></div>${back}`; bindBack();
    signInSteps(cloud, host.querySelector('#st-si') as HTMLElement, { total: 3, onDone: () => void leagues() });
  };
  const leagues = async () => {
    host.innerHTML = `<h2>${T('Deine Ligen', 'Your leagues')}</h2><p class="st">${T('Lade …', 'Loading …')}</p>`;
    const lgs = cloud ? await cloud.myLeagues() : [];
    host.innerHTML = `<h2>${T('Deine Ligen', 'Your leagues')}</h2><p class="note">${T('Angemeldet als', 'Signed in as')} <b>${esc(cloud?.user?.email || '')}</b></p>`
      + (lgs.length ? `<p>${T('Tippe auf deine Liga:', 'Tap your league:')}</p><div class="lg">${lgs.map(l => `<button data-id="${esc(l.league_id)}"><span>${esc(l.name || l.league_id)}<br><small>${l.commish ? T('Du bist Commissioner', 'You are commissioner') : T('Du spielst mit', 'You play in it')}</small></span><b>›</b></button>`).join('')}</div>`
        : `<p>${T('Dein Konto ist noch in keiner Liga.', 'Your account is not in any league yet.')}</p><ul class="todo"><li>${T('<b>Mitspieler:</b> Öffne den Liga-Link deines Commissioners – du landest dann direkt bei der Teamwahl.', '<b>Player:</b> Open your commissioner\'s league link – it takes you straight to picking your team.')}</li><li>${T('<b>Commissioner:</b> Verbinde unten deine Sleeper-Liga.', '<b>Commissioner:</b> Connect your Sleeper league below.')}</li></ul>`)
      + `<div class="chos">${OWN_NEW ? big('own', T('Neue Liga gründen', 'Start a new league'), T('Ohne Sleeper: mit Draft, Waivers und Trades in der App', 'Without Sleeper: draft, waivers and trades in the app')) + big('imp', T('Liga aus Sleeper übernehmen', 'Import a league from Sleeper'), T('Kader, Picks und Ergebnisse kopieren, dann hier weiterspielen', 'Copy rosters, picks and results, then continue here')) : ''}${big('invite', T('Liga-Link einfügen', 'Paste a league link'), T('Ich habe einen Link bekommen', 'I received a link'))}${big('connect', T('Weitere Sleeper-Liga verbinden', 'Connect another Sleeper league'), T('Für Commissioner', 'For commissioners'))}</div>
      <p><button type="button" class="lnk" id="st-out">${T('Abmelden', 'Sign out')}</button></p>`;
    host.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach(b => b.addEventListener('click', () => choose(b.dataset.id!, null)));
    host.querySelectorAll<HTMLButtonElement>('[data-c]').forEach(b => b.addEventListener('click', () => ({ invite, connect, own: () => void newOwn(cloud!), imp: () => void newOwn(cloud!, '') } as Record<string, () => void>)[b.dataset.c!]()));
    if (OWN_NEW && ls.get('ffl-new')) { ls.del('ffl-new'); void newOwn(cloud!); }
    homeScreenHint();
    host.querySelector('#st-out')!.addEventListener('click', async () => { await cloud?.signOut(); menu(); });
  };
  // Weg 2: eingeladen → Liga-Link öffnen
  const invite = () => {
    host.innerHTML = `<h2>${T('Eingeladen?', 'Invited?')}</h2>
      <ol class="todo"><li>${T('Öffne den <b>Liga-Link</b>, den dir dein Commissioner geschickt hat (z. B. im Sleeper-Liga-Chat). Er sieht so aus: <code>freakfantasyfootball.com/app/?beitritt=…</code>', 'Open the <b>league link</b> your commissioner sent you (e.g. in the Sleeper league chat). It looks like <code>freakfantasyfootball.com/app/?beitritt=…</code>')}</li>
      <li>${T('Die App führt dich dann in vier Schritten durch: E-Mail, Code aus der E-Mail, Passwort, dein Team.', 'The app then guides you through four steps: email, code from the email, password, your team.')}</li></ol>
      <form id="st-link"><label for="st-l">${T('Link hier einfügen', 'Paste the link here')}</label><input id="st-l" inputmode="url" placeholder="https://freakfantasyfootball.com/app/?beitritt=…"><div class="row"><button>${T('Link öffnen', 'Open link')}</button></div></form>
      <p class="note">${T('Kein Link? Frag deinen Commissioner danach – er findet ihn in der App unter Zahnrad → Manage League.', 'No link? Ask your commissioner – it is in the app under gear → Manage League.')}</p><p class="err"></p>${back}`;
    bindBack();
    host.querySelector('#st-link')!.addEventListener('submit', ev => {
      ev.preventDefault(); const v = (host.querySelector('#st-l') as HTMLInputElement).value.trim().replace(/&amp;/g, '&');
      const m = v.match(/beitritt=([0-9]+-[0-9a-f]+|[0-9a-f]{16,})/i), lg = v.match(/liga=(\d{6,})/);
      if (!m) { (host.querySelector('.err') as HTMLElement).textContent = T('Das ist kein Liga-Link. Er enthält „?beitritt=“.', 'That is not a league link. It contains “?beitritt=”.'); return; }
      const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('beitritt', m[1]); if (lg) u.searchParams.set('liga', lg[1]); location.href = u.toString();
    });
  };
  // Weg 3: Commissioner → Sleeper-Liga suchen und wählen
  const connect = () => {
    host.innerHTML = `<h2>${T('Sleeper-Liga verbinden', 'Connect your Sleeper league')}</h2>
      <ol class="todo"><li>${T('Gib deinen <b>Sleeper-Benutzernamen</b> ein und tippe auf „Ligen suchen“.', 'Enter your <b>Sleeper username</b> and tap “Find leagues”.')}</li><li>${T('Tippe auf deine Liga.', 'Tap your league.')}</li><li>${T('Melde dich an und richte die Liga ein (Duelle, Scoring). Danach lädst du deine Mitspieler mit einem Liga-Link ein.', 'Sign in and set up the league (duels, scoring). Then invite your leaguemates with a league link.')}</li></ol>
      <form id="ffl-u"><label for="ffl-un">${T('Sleeper-Benutzername', 'Sleeper username')}</label><div class="row"><input id="ffl-un" autocomplete="username" placeholder="${T('z. B.', 'e.g.')} Corv29" value="${esc(ls.get(UKEY) || '')}"><button>${T('Ligen suchen', 'Find leagues')}</button></div></form>
      <div id="ffl-lg" class="lg"></div>
      <details class="alt"><summary>${T('Benutzername unbekannt? Liga-ID eingeben', 'Don\'t know the username? Enter the league ID')}</summary>
      <form id="ffl-i"><label for="ffl-id">${T('Liga-ID (Sleeper → Liga → Einstellungen, oder die Zahl in der Liga-Adresse)', 'League ID (Sleeper → League → Settings, or the number in the league address)')}</label><div class="row"><input id="ffl-id" inputmode="numeric" placeholder="1389959398931070976"><button>${T('Laden', 'Load')}</button></div></form></details>
      <p class="err"></p>${back}`;
    bindBack();
    const err = (m: string) => { (host.querySelector('.err') as HTMLElement).textContent = m; };
    host.querySelector('#ffl-i')!.addEventListener('submit', e => {
      e.preventDefault(); const v = (host.querySelector('#ffl-id') as HTMLInputElement).value.trim();
      if (!/^\d{6,}$/.test(v)) return err(T('Die Liga-ID besteht nur aus Ziffern.', 'The league ID consists of digits only.'));
      choose(v, null);
    });
    host.querySelector('#ffl-u')!.addEventListener('submit', async e => {
      e.preventDefault(); const un = (host.querySelector('#ffl-un') as HTMLInputElement).value.trim(); if (!un) return;
      err(''); const box = host.querySelector('#ffl-lg')!; box.innerHTML = `<p class="st">${T('Suche …', 'Searching …')}</p>`;
      const r = await findLeagues(un);
      if (typeof r === 'string') { box.innerHTML = ''; return err(r); }
      box.innerHTML = `<p>${T('Tippe auf deine Liga:', 'Tap your league:')}</p>` + leagueButtons(r.lgs);
      box.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach(b => b.addEventListener('click', () => choose(b.dataset.id!, r.u)));
    });
  };
  if (cloud?.user) void leagues(); else menu();
}

/** Liga gründen (src fehlt) oder aus Sleeper übernehmen (src = vorausgefüllte Liga-ID), danach öffnen */
async function newOwn(cloud: Cloud, src?: string) {
  const go = (id: string) => { ls.set(KEY, id); const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('liga', id); location.href = u.toString(); };
  if (src !== undefined) return importLeague(cloud, src, p => nativeFetch(`${A}/${p}`).then(r => (r.ok ? r.json() : null)).catch(() => null), go);
  createLeague(cloud, await nativeFetch(`${A}/state/nfl`).then(r => r.json()).catch(() => null), go);
}

function choose(id: string, user: any) {
  if (isOwn(id) !== !!(globalThis as any).fflOwnLg) { ls.set(KEY, id); const u = new URL(location.href); u.searchParams.set('liga', id); location.href = u.toString(); return; }
  leagueId = id; ls.set(KEY, id);
  try { const rc = JSON.parse(ls.get('ffl-recent') || '[]').filter((x: string) => x !== id); rc.unshift(id); ls.set('ffl-recent', JSON.stringify(rc.slice(0, 10))); } catch { /* privat */ }
  rememberMe(id, user);
  seedLang();
  const u = new URL(location.href); u.searchParams.set('liga', id); history.replaceState(null, '', u.toString());
  run();
}

const goStart = () => { ls.del(KEY); const u = new URL(location.href); u.search = ''; u.hash = ''; location.href = u.toString(); };
async function shareLink(cloud: Cloud) {
  const r = await cloud.joinLink(false); if (r.error || !r.data) return void alertBox(r.error || T('kein Link erhalten', 'no link received'));
  const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('beitritt', `${leagueId}-${r.data}`);
  try { await navigator.clipboard.writeText(u.toString()); toast(T('Liga-Link kopiert. Schick ihn deinen Mitspielern.', 'League link copied. Send it to your managers.')); }
  catch { sheet(T('Liga-Link', 'League link'), `<label class="ow-f"><span>${T('Zum Kopieren antippen und halten', 'Tap and hold to copy')}</span><input readonly value="${esc(u.toString())}"></label>`); }
}
/** Eigene Liga ohne Spieltag (vor Draft oder Saison): Beitritt, Anmeldung oder die Verwaltung im Vollbild */
async function ownSolo(cloud: Cloud, L: any, src: any, el: HTMLElement) {
  const [R, U, status] = await Promise.all([src.json('rosters'), src.json('users'), cloud.user ? cloud.status() : Promise.resolve(null as Status | null)]);
  const names = new Map((U as any[]).map(u => [u.user_id, u])), data = { league: L.name, teams: (R as any[]).map(r => ({ id: r.roster_id, mgr: names.get(r.owner_id)?.metadata?.team_name || names.get(r.owner_id)?.display_name || `Team ${r.roster_id}` })) };
  document.title = `${L.name} · Freak Fantasy Football`; document.documentElement.classList.add('own-solo');
  const JK = 'ffl-join', q = new URLSearchParams(location.search), ut = q.get('beitritt'); if (ut) ls.set(JK, JSON.stringify({ l: leagueId, t: ut, ts: Date.now() }));
  let tok = ut; if (!tok) { try { const p = JSON.parse(ls.get(JK) || 'null'); if (p && p.l === leagueId && Date.now() - p.ts < 7 * 864e5) tok = p.t; } catch { /* egal */ } }
  if (!cloud.user || !status?.roster_id) {
    const e2 = shell(`<h2>${esc(L.name)}</h2><p>${tok ? T('Du bist zu dieser Liga eingeladen.', 'You are invited to this league.') : T('Diese Liga sehen nur ihre Mitglieder. Bist du dabei, melde dich an. Sonst frag den Kommissar nach dem Liga-Link.', 'Only members can see this league. Sign in if you are one, or ask the commissioner for the league link.')}</p><div class="row"><button id="os-in">${tok ? T('Liga beitreten', 'Join league') : cloud.user ? T('Zu meinen Ligen', 'My leagues') : T('Anmelden', 'Sign in')}</button></div>`);
    const st = document.createElement('style'); st.textContent = '#ffl-acc-p{z-index:100001}'; document.head.appendChild(st);
    const go = () => (tok ? void joinFlow(cloud, status, data, tok) : cloud.user ? goStart() : void accountPanel(cloud, status, data)); e2.querySelector('#os-in')!.addEventListener('click', go); if (tok) go(); return;
  }
  el.remove();
  void openOwn({ cloud, leagueId, solo: true, players: () => src.json('players'), json: (x: string) => src.json(x), changed: () => { location.reload(); }, leave: goStart, manage: () => void accountPanel(cloud, status, data, false, true), share: () => shareLink(cloud), removed: goStart }, (q.get('ansicht') as any) || undefined);
}

async function run() {
  const el = shell(`<p>${T('Liga wird berechnet …', 'Calculating league …')}</p><div class="bar"><i id="ffl-bar"></i></div><div class="st" id="ffl-st">${T('Liga laden', 'Loading league')}</div>`);
  el.querySelectorAll<HTMLButtonElement>('[data-lng]').forEach(b => b.addEventListener('click', () => { setLang(b.dataset.lng as 'de' | 'en'); el.querySelectorAll('[data-lng]').forEach(x => x.classList.toggle('on', x === b)); }));
  const step = (pct: number, t: string) => { (el.querySelector('#ffl-bar') as HTMLElement).style.width = pct + '%'; el.querySelector('#ffl-st')!.textContent = t; };
  try {
    step(5, T('Anmeldung prüfen', 'Checking sign-in'));
    const fresh = new URLSearchParams(location.search).has('neu');
    // Alles Unabhängige gleichzeitig starten: Gerätespeicher, Server-Konfiguration, Liga, Kader, NFL-Woche, Vorberechnung
    const hitP = fresh || RAWDIR ? Promise.resolve(null) : getResult(leagueId);
    const src: any = RAWDIR ? new StaticSource(RAWDIR) : new BrowserSource(leagueId, nativeFetch, new URL('../live_meta.json', location.href).toString());
    const cfgP = nativeFetch('config.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
    const LP = src.json('league'), RP = src.json('rosters'), SP = src.json('state');
    const idxP = RAWDIR || fresh ? Promise.resolve(null) : precomputedIndex(leagueId);
    // Gespeicherte Ergebnisse dieser Kernversion sofort zeigen; geprüft wird danach im Hintergrund
    const hit = await hitP;
    const quick = !!(hit && hit.engine === ENGINE && hit.files && Date.now() - hit.ts < 7 * 24 * 3600e3);
    if (quick) { quickShown = true; resolveFiles(hit!.files); el.remove(); addLineupTab(); }
    const cfg = await cfgP; (window as any).fflConfig = cfg || false;
    const cloud = await Cloud.create(leagueId, cfg).catch(() => null);
    if (cloud) await confirmMailLink(cloud);
    // Ohne Passwort geht es nicht weiter zur Liga (auch nach „Passwort vergessen“)
    if (cloud?.user) await passwordGate(cloud);
    step(10, T('Liga laden', 'Loading league'));
    const L = await LP;
    const own = isOwn(leagueId);
    if (!L) throw new Error(own ? T('Diese Liga gibt es nicht mehr.', 'This league no longer exists.') : T('Diese Liga-ID gibt es bei Sleeper nicht.', 'This league ID does not exist on Sleeper.'));
    if (own && cloud) {
      const ST = await SP;
      // vor dem Draft und vor Saisonbeginn gibt es keinen Spieltag: nur die Liga-Verwaltung zeigen
      if (L.fl_status === 'predraft' || L.fl_status === 'drafting' || +L.season > +(ST?.season || 0)) { await ownSolo(cloud, L, src, el); return; }
    }
    if (!isIdp(L)) throw new Error(T(`„${L.name}“ hat keine IDP-Positionen. Die Duell-Wertung braucht DL, LB und DB.`, `“${L.name}” has no IDP positions. Duel scoring needs DL, LB and DB.`));
    let notice = '';
    const [status, pub, pubCfg] = await Promise.all([
      cloud?.user ? (async () => {
        const tok = new URLSearchParams(location.search).get('einladung');
        if (tok) {
          const r = await cloud.redeem(tok);
          notice = r.error ? `${T('Einladung', 'Invite')}: ${r.error}` : T('Einladung angenommen – du bist jetzt deinem Team zugeordnet.', 'Invite accepted – you are now assigned to your team.');
          const u = new URL(location.href); u.searchParams.delete('einladung'); history.replaceState(null, '', u.toString());
        }
        return cloud.status();
      })() : Promise.resolve(null as Status | null),
      // App-Aufstellungen der Liga (öffentlich, für Mitglieder und alle anderen gleich)
      cloud ? cloud.publicLineups(String(L.season)).catch(() => null) : Promise.resolve(null),
      // Duelle und Scoring, wie sie der Kommissar festgelegt hat (für alle, die nicht Mitglied sind)
      cloud ? cloud.publicSettings().catch(() => undefined) : Promise.resolve(undefined),
    ]);
    const member = !!(cloud && status?.roster_id);
    const store = pub || (member ? { lineups: {}, ol: {} } : loadStore());
    src.setPicks(picksToLegacy(store.ol));
    // Duelle und Scoring legt nur der Kommissar beim Einrichten fest; alle anderen sehen die Liga so (sonst Vorschlag und Sleeper-Scoring)
    const lcfg: LeagueCfg = (member ? status?.settings : pubCfg ?? null) || {};
    const scoringOverride = lcfg.scoringOverride && Object.keys(lcfg.scoringOverride).length ? lcfg.scoringOverride : null;
    // Liga in der App noch nicht aktiviert (angemeldet: Status vom Server; sonst Liste der aktivierten Ligen)
    const unclaimed = !!cloud && (cloud.user ? !!status && !status.claimed : pubCfg === null);
    const sugN = duelCount(L.roster_positions), duels: DuelCount | null = lcfg.duels && [1, 3].includes(lcfg.duels) && lcfg.duels !== sugN ? lcfg.duels : null;
    const canEdit = member && !!status?.commish;
    // nach dem Festlegen gleich auf dem Server nachrechnen lassen (Duelle und Scoring der Liga)
    const saveCfg = async (c: LeagueCfg): Promise<string | undefined> => { const e = await cloud!.setSettings(c as Record<string, unknown>); if (!e) await cloud!.recompute(); return e || undefined; };
    const [R0, ST0] = await Promise.all([RP, SP]);
    const sig = leagueSig({ engine: ENGINE, leagueId, league: L, rosters: R0, state: ST0, lineups: store.lineups, ol: store.ol, scoringOverride, duels });
    // 1. Gerätespeicher (Prüfsumme gleich), 2. vom Server vorberechnet (Prüfsumme gleich), 3. selbst rechnen (im Hintergrund-Thread)
    let files: Record<string, any>;
    if (hit && hit.sig === sig && Date.now() - hit.ts < MAX_AGE) files = hit.files;
    else {
      const meta = await idxP;
      const pre = meta && meta.sig === sig ? await precomputed(leagueId, meta) : null;
      if (pre) { step(90, T('Fertige Berechnung vom Server geladen', 'Loaded precomputed data from the server')); files = pre; }
      else files = await computeLeague(src, { lineups: store.lineups, scoringOverride, picks: picksToLegacy(store.ol), duels }, step);
      // vollständig (inkl. nachgeladener Dateien) im Gerät speichern
      // erst nach dem ersten Bild, damit die nachzuladenden Dateien nicht mit den Pflichtdateien um die Leitung konkurrieren
      const f0 = files, saved = new Promise<void>(r => setTimeout(() => void materialize(f0).then(full => putResult(leagueId, { sig, engine: ENGINE, ts: Date.now(), files: full })).then(() => r(), () => r()), 2500));
      // Hinweis nur, wenn sich sichtbar etwas geändert hat; übernommen wird direkt aus dem Speicher. Früher wurde neu geladen –
      // war die Berechnung da noch nicht gespeichert, kam der alte Stand und mit ihm derselbe Hinweis zurück.
      if (quick) {
        const same = (a: any, b: any) => { const j = (v: any) => JSON.stringify(v, (k, x) => (k === 'asof' ? undefined : x)); return j(a) === j(b); };
        const apply = async () => { filesP = Promise.resolve(f0); const re = (window as any).fflReloadData; if (re) await re(); else { await saved; location.reload(); } };
        if (same(f0.data, hit!.files.data) && (typeof f0.roster === 'function' || same(f0.roster, hit!.files.roster))) filesP = Promise.resolve(f0); else updateToast(apply);
      }
    }
    const fileOf = (n: string) => Promise.resolve(typeof files[n] === 'function' ? files[n]() : files[n]);
    const data: any = quick ? hit!.files.data : files.data;
    // Spielerdatenbank und „nächster Gegner“ im Reiter Spieler
    (window as any).fflPd = playerDb({ json: (p: string) => src.json(p), league: L, override: scoringOverride, rosters: R0 as any[], teamName: rid => { const t = data.teams.find((x: any) => x.id === rid); return t ? t.name || t.mgr : `Team ${rid}`; }, me: () => status?.roster_id ?? (() => { try { const m = JSON.parse(localStorage.getItem(UIK) || '{}').me; return data.teams.find((x: any) => x.mgr === m)?.id ?? null; } catch { return null; } })() });
    if (/^#spieler/.test(location.hash) && (window as any).__ready) (window as any).fflRerender?.();
    // dieselben Aufstellungen gelten auch für die Live-Punkte der Seite
    (window as any).fflAppLineups = { lineups: store.lineups || {}, ol: store.ol || {} };
    step(100, T('Fertig', 'Done'));
    document.title = `${data.league} · Freak Fantasy Football`;
    try { const s = JSON.parse(localStorage.getItem(UIK) || '{}'); if (s.me && !data.teams.some((t: any) => t.mgr === s.me)) { delete s.me; localStorage.setItem(UIK, JSON.stringify(s)); } } catch { /* egal */ }
    if (!quick) { resolveFiles(files); el.remove(); addLineupTab(); }

    // Punktevorschlag nur für die Einrichtung; ohne gespielte Wochen an einem simulierten Draft gemessen
    const mkCtx = (d: any, simulated: boolean): Ctx => {
      const sug = suggestScoring(d, L.scoring_settings, null, leagueId);
      return { b: sug, sc0: L.scoring_settings, idpN: idpStarters(L.roster_positions), league: member, save: saveCfg, cfg: lcfg, sugN, n: sug.count, simulated, teams: (R0 as any[]).length,
        forN: n => (n === sug.count ? sug : suggestScoring({ ...d, duels: n }, L.scoring_settings, null, leagueId)) };
    };
    const W = window as any;
    // Beschriftungen als Getter, damit sie beim Sprachwechsel im Zahnrad-Menü mitwechseln
    W.fflSettings = [
      ...(cloud ? [{ get label() { return cloud.user ? T('Konto', 'Account') : T('Anmelden', 'Sign in'); }, get sub() { return cloud.user ? `${cloud.user.email || ''}${member ? (status?.commish ? T(' · Kommissar', ' · commissioner') : T(' · Team zugeordnet', ' · team assigned')) : ''}` : T('Aufstellungen für die ganze Liga speichern', 'Save lineups for the whole league'); }, onClick: () => accountPanel(cloud, status, data) }] : []),
      { label: 'Manage League', get sub() { return T('Teams, Zuordnung, Einladungen und Liga-Link', 'Teams, assignments, invites and league link'); }, show: () => !!(cloud?.user && status?.commish), onClick: () => accountPanel(cloud!, status, data, false, true) },
      // Kommissar: Liga-Link jederzeit kopieren (vorhandener Link, wird nur beim allerersten Mal angelegt)
      { get label() { return T('Liga-Link kopieren', 'Copy league link'); }, get sub() { return T('Ein Link für alle Manager, z. B. für den Sleeper-Chat', 'One link for all managers, e.g. for the Sleeper chat'); }, show: () => !!(cloud?.user && status?.commish), onClick: async () => {
        const r = await cloud!.joinLink(false); if (r.error || !r.data) return alertBox(`${T('Liga-Link', 'League link')}: ${r.error || T('kein Link erhalten', 'no link received')}`);
        const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('beitritt', `${leagueId}-${r.data}`);
        try { await navigator.clipboard.writeText(u.toString()); alertBox(T('Liga-Link kopiert.', 'League link copied.')); } catch { alertBox(`${T('Liga-Link', 'League link')}: ${u.toString()}`); }
      } },
      // Scoring bleibt änderbar: erst als Entwurf, angewendet (Drives neu berechnet) nur auf Knopfdruck; die Zahl der Duelle bleibt fest
      { get label() { return T('Scoring ändern', 'Edit scoring'); }, get sub() { return lcfg.scoringDraft ? T('Entwurf gespeichert – noch nicht angewendet', 'Draft saved – not applied yet') : T('Punktwerte anpassen; neu berechnet wird erst auf Knopfdruck', 'Adjust point values; recalculated only on demand'); }, show: () => canEdit && !!lcfg.scoringDecided, onClick: () => editScoring() },
      { get label() { return T('Scoring anwenden und Drives neu berechnen', 'Apply scoring and recalculate drives'); }, get sub() { return T('Der Entwurf gilt danach für die ganze Saison', 'The draft then applies to the whole season'); }, show: () => canEdit && !!lcfg.scoringDraft, onClick: () => applyDraft() },
      { get label() { return T('Liga entfernen', 'Remove league'); }, get sub() { return T('Neu einrichten: Aufstellungen und Mitglieder werden gelöscht', 'Set up again: lineups and members are deleted'); }, show: () => canEdit && !!lcfg.scoringDecided, onClick: () => removeLeague(cloud!) },
      { get label() { return T('Daten neu berechnen', 'Recalculate data'); }, get sub() { return T('Gespeicherte Berechnung auf diesem Gerät verwerfen', 'Discard the saved calculation on this device'); }, onClick: async () => { await dropResult(leagueId); location.reload(); } },
      ...(OWN_NEW && cloud ? [{ get label() { return T('Neue Liga gründen', 'Start a new league'); }, get sub() { return T('Ohne Sleeper, mit Draft, Waivers und Trades', 'Without Sleeper, with draft, waivers and trades'); }, show: () => !!cloud.user, onClick: () => void newOwn(cloud) },
        { get label() { return T('Diese Liga aus Sleeper übernehmen', 'Import this league from Sleeper'); }, get sub() { return T('Kopie anlegen, die Sleeper-Liga bleibt unverändert', 'Creates a copy, your Sleeper league stays unchanged'); }, show: () => !!cloud.user && !own, onClick: () => void newOwn(cloud, leagueId) }] : []),
      { get label() { return T('Liga wechseln', 'Switch league'); }, sub: data.league, onClick: () => leaguePanel(data.league) },
      { get label() { return T('App installieren', 'Install app'); }, get sub() { return isIos ? T('Safari: Teilen → Zum Home-Bildschirm', 'Safari: Share → Add to Home Screen') : T('Als App auf dem Startbildschirm', 'As an app on your home screen'); }, show: () => !!installEvt || (isIos && !standalone()), onClick: () => (isIos ? alertBox(T('Als App nutzen: in Safari unten auf Teilen tippen und dann „Zum Home-Bildschirm“.', 'Use as an app: in Safari tap Share at the bottom, then “Add to Home Screen”.')) : install()) },
    ];
    if (own && cloud) {
      const ctx: OwnCtx = { cloud, leagueId, players: () => src.json('players'), json: (x: string) => src.json(x), changed: () => { void dropResult(leagueId); updateToast(); }, manage: () => void accountPanel(cloud, status, data, false, true), share: () => shareLink(cloud), removed: goStart };
      if (member) W.fflOwnOpen = (v?: any) => { void openOwn({ ...ctx, ...(canEdit ? { editScoring: () => { closeOwn(); void editScoring(); } } : {}) }, v); };
      else W.fflOwnOpen = () => (cloud.user ? alertBox(T('Du bist in dieser Liga noch keinem Team zugeordnet.', 'You are not assigned to a team in this league yet.')) : void accountPanel(cloud, status, data));
      W.fflOwnClose = closeOwn;
      const want = new URLSearchParams(location.search).get('ansicht'); if (member && want) { const u = new URL(location.href); u.searchParams.delete('ansicht'); history.replaceState(null, '', u.toString()); setTimeout(() => W.fflOwnOpen(want), 300); }
      if (member) void cloud.own<any>('fl_state', { l: leagueId }).then(r => { const d = document.querySelector('#uxnav .uxdot.own') as HTMLElement | null; if (d && r.data) d.hidden = !r.data.unread; });
    }
    const applyDraft = () => {
      const o = overlay(`<div class="hd2"><h2>${T('Scoring anwenden', 'Apply scoring')}</h2><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
        <p>${T('Die geänderten Punktwerte gelten dann für alle Wochen der Saison. Alle Drives und Ergebnisse werden neu berechnet; das kann Siege und Tabelle ändern.', 'The changed point values then apply to every week of the season. All drives and results are recalculated; this can change wins and standings.')}</p>
        <div class="row" style="flex-wrap:wrap;align-items:center"><button id="ad-go">${T('Anwenden und neu berechnen', 'Apply and recalculate')}</button><button class="sec" id="ad-drop">${T('Entwurf verwerfen', 'Discard draft')}</button></div><p class="err" id="ad-err"></p>`);
      o.box.querySelector('#ad-go')!.addEventListener('click', async () => {
        const e = await cloud!.setSettings({ ...lcfg, scoringOverride: lcfg.scoringDraft, scoringDraft: null } as Record<string, unknown>);
        if (e) { o.box.querySelector('#ad-err')!.textContent = e; return; }
        await cloud!.recompute(); reloadFresh();
      });
      o.box.querySelector('#ad-drop')!.addEventListener('click', async () => {
        const e = await cloud!.setSettings({ ...lcfg, scoringDraft: null } as Record<string, unknown>);
        if (e) { o.box.querySelector('#ad-err')!.textContent = e; return; }
        lcfg.scoringDraft = null; o.box.remove(); alertBox(T('Entwurf verworfen.', 'Draft discarded.'));
      });
    };
    const editScoring = async () => {
      const track = [...categories(Object.keys(L.scoring_settings || {})).flatMap(k => k.fields).filter(x => !x.fixed).map(x => x.key), 'rush_fd', 'rec_fd'];
      const wait = overlay(`<div class="hd2"><h2>${T('Scoring ändern', 'Edit scoring')}</h2></div><p>${T('Berechne die Werte der Liga …', 'Calculating the league values …')}</p>`);
      let ctx: Ctx;
      try { ctx = mkCtx(await buildLeague(src, { lineups: store.lineups, scoringOverride: null, duels, track }), false); } catch { ctx = mkCtx(data, false); }
      wait.box.remove();
      customEditor(ctx, lcfg.scoringDraft || lcfg.scoringOverride || {}, async ov => {
        const empty = !Object.values(ov || {}).some(g => g && Object.keys(g).length);
        const e = await cloud!.setSettings({ ...lcfg, scoringDraft: empty ? null : ov } as Record<string, unknown>);
        if (e) return alertBox(e);
        lcfg.scoringDraft = empty ? null : ov;
        const o = overlay(`<div class="hd2"><h2>${T('Entwurf gespeichert', 'Draft saved')}</h2><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
          <p>${T('Die neuen Werte sind gespeichert, gelten aber noch nicht. Erst „Anwenden“ berechnet alle Drives neu – jetzt oder später über Zahnrad → „Scoring anwenden und Drives neu berechnen“.', 'The new values are saved but not active yet. Only “Apply” recalculates all drives – now or later via gear → “Apply scoring and recalculate drives”.')}</p>
          <div class="row" style="flex-wrap:wrap;align-items:center"><button id="sd-now">${T('Jetzt anwenden', 'Apply now')}</button><button class="sec" id="sd-later">${T('Später', 'Later')}</button></div>`);
        o.box.querySelector('#sd-now')!.addEventListener('click', () => { o.box.remove(); applyDraft(); });
        o.box.querySelector('#sd-later')!.addEventListener('click', () => o.box.remove());
      });
    };
    // Erstes Anlegen der Liga: einmalig ein ausgeglichenes IDP-Scoring vorschlagen
    const setupOpen = !lcfg.scoringDecided && canEdit;
    if (setupOpen) {
      // eigene Berechnung mit allen bearbeitbaren Stats, damit jede Änderung im Verhältnis sichtbar wird
      const track = [...categories(Object.keys(L.scoring_settings || {})).flatMap(k => k.fields).filter(x => !x.fixed).map(x => x.key), 'rush_fd', 'rec_fd'];
      const sim = !(data.weeks || []).length;
      const wait = overlay(`<div class="hd2"><h2>${T('Scoring für eure Liga', 'Scoring for your league')}</h2></div><p>${sim ? T('Noch keine gespielten Wochen in dieser Liga – der Vorschlag wird an einem simulierten Draft mit den bisherigen Spielwochen der Saison berechnet …', 'No games played in this league yet – the suggestion is calculated from a simulated draft using this season\'s games so far …') : T('Der Vorschlag wird berechnet …', 'Calculating the suggestion …')}</p>`, true);
      try {
        const weeksSoFar = ST0?.season_type === 'regular' ? Math.max(0, (ST0.week || 1) - 1) : 17;
        const sd = sim ? await buildLeague(await synthSource(src, L, R0 as any[], weeksSoFar), { lineups: {}, scoringOverride: null, duels: null, track })
          : await buildLeague(src, { lineups: store.lineups, scoringOverride: null, duels: null, track });
        wait.box.remove(); setupDialog(mkCtx(sd, sim));
      } catch (e) { console.warn('Berechnung für die Einrichtung fehlgeschlagen:', e); wait.box.remove(); setupDialog(mkCtx(data, false)); }
    }
    if (notice) alertBox(notice);
    // Nach geänderter Aufstellung (beim Verlassen des Reiters): im Hintergrund-Thread neu rechnen und die Seite ohne Neuladen aktualisieren
    let refreshGen = 0;
    const refreshLineups = async () => {
      const gen = ++refreshGen;
      try {
        let st: LocalStore = member ? store : loadStore();
        if (member) { const pub2 = await cloud!.publicLineups(String(L.season)).catch(() => null); if (pub2) { store.lineups = pub2.lineups; store.ol = pub2.ol; } st = store; }
        src.setPicks(picksToLegacy(st.ol));
        const sig2 = leagueSig({ engine: ENGINE, leagueId, league: L, rosters: R0, state: ST0, lineups: st.lineups, ol: st.ol, scoringOverride, duels });
        const f2 = await computeLeague(src, { lineups: st.lineups, scoringOverride, picks: picksToLegacy(st.ol), duels }, () => {});
        if (gen !== refreshGen) return;  // inzwischen erneut geändert: die spätere Rechnung gewinnt
        filesP = Promise.resolve(f2);
        (window as any).fflAppLineups = { lineups: st.lineups || {}, ol: st.ol || {} };
        setTimeout(() => void materialize(f2).then(full => putResult(leagueId, { sig: sig2, engine: ENGINE, ts: Date.now(), files: full })), 2500);
        const re = (window as any).fflReloadData; if (re) await re(); else updateToast();
      } catch (e) { console.warn('Neuberechnung im Hintergrund fehlgeschlagen:', e); await dropResult(leagueId); updateToast(); }
    };
    // Aufstellen als eigener Reiter in der festen Kopfzeile (der Editor öffnet sich darunter)
    const openLineup = async () => {
      let me: string | null = null; try { me = JSON.parse(localStorage.getItem(UIK) || '{}').me || null; } catch { /* egal */ }
      const common = { src, data, leagueId, me, meta: await fileOf('live_meta'), onSaved: () => void refreshLineups(), asTab: true, onClose: () => { markNav(false); luFlag(false); } };
      if (member) {
        const me2 = data.teams.find((t: any) => t.id === status!.roster_id); if (me2) common.me = me2.mgr;
        void openEditor({ ...common, store, saveStore: () => {},
          cloud: { rid: status!.roster_id!, save: BETA && !isOwn(leagueId) ? async () => null : async (week, starters, ol) => (await cloud!.saveLineup(String(data.season), week, starters)) || (week < (data.olAutoFrom ?? 99) ? await cloud!.saveOl(String(data.season), week, ol) : null) } });
      } else void openEditor({ ...common, store: loadStore(), saveStore: s => ls.set(storeKey(), JSON.stringify(s)) });
      markNav(true); scrollTo(0, 0);
    };
    setLineupOpener(openLineup);
    // nach dem Neuladen wieder in der Aufstellung, wenn sie vorher offen war
    try { if (sessionStorage.getItem('ffl-lu') === '1') { void openLineup().then(() => { for (const t of [0, 300, 1200]) setTimeout(() => { if (sessionStorage.getItem('ffl-lu') === '1') { markNav(true); (window as any).uxNavMark?.(); } }, t); }); } } catch { /* egal */ }
    if (unclaimed && cloud) activateBar(() => accountPanel(cloud, status, data));
    // nach der Anmeldung aus „Liga einrichten“ heraus direkt mit der Einrichtung weitermachen
    if (ls.get('ffl-after-login') === leagueId) { ls.del('ffl-after-login'); if (unclaimed && cloud?.user) void accountPanel(cloud, status, data); }
    // hervorgehobenes Team = das dem Konto zugeordnete (ohne Konto oder Team: keins)
    (window as any).fflSetMe?.(status?.roster_id ? (data.teams as any[]).find(t => t.id === status.roster_id)?.mgr || '' : '');
    // Liga-Link merken: überlebt Abmelden, Konto-Wechsel und Anmelde-Links ohne Parameter
    const JK = 'ffl-join', urlTok = new URLSearchParams(location.search).get('beitritt');
    if (urlTok) ls.set(JK, JSON.stringify({ l: leagueId, t: urlTok, ts: Date.now() }));
    let joinTok = urlTok;
    if (!joinTok) { try { const p = JSON.parse(ls.get(JK) || 'null'); if (p && p.l === leagueId && Date.now() - p.ts < 7 * 864e5) joinTok = p.t; } catch { /* egal */ } }
    if (joinTok && cloud && !setupOpen) void joinFlow(cloud, status, data, joinTok);
    else if (cloud && !unclaimed && !status?.roster_id) guestBar(!!cloud.user, () => accountPanel(cloud, status, data));
    // angemeldet in Safari auf dem iPhone: einmal auf die Home-Bildschirm-App hinweisen (nur wenn kein anderes Fenster offen ist)
    if (cloud?.user) setTimeout(() => { if (!document.getElementById('ffl-acc-p')) homeScreenHint(); }, 1500);
  } catch (e: any) {
    if (quickShown) { console.warn('Hintergrund-Prüfung fehlgeschlagen:', e); return; }
    ls.del(KEY);
    startScreen(e?.message || T('Die Liga konnte nicht berechnet werden.', 'The league could not be calculated.'));
  }
}

/** Schwebende Leiste unten, solange die Liga in der App nicht aktiviert ist: führt zur Anmeldung bzw. Aktivierung. */
function activateBar(open: () => void) {
  if (document.getElementById('ffl-act')) return;
  const d = document.createElement('div'); d.id = 'ffl-act';
  const paint = () => { d.innerHTML = `<span class="gt">${T('Diese Liga ist noch nicht eingerichtet. Bist du der Commissioner?', 'This league is not set up yet. Are you the commissioner?')}</span><button type="button">${T('Liga einrichten', 'Set up league')}</button>`; d.querySelector('button')!.addEventListener('click', open); };
  paint(); window.addEventListener('ffl-lang', paint);
  document.body.appendChild(d); document.body.classList.add('ffl-actpad');
}

/** Leiste für Gäste: Wer die Liga ohne eigenes Team sieht, erfährt das klar und kommt mit einem Tipp zur Anmeldung */
function guestBar(signedIn: boolean, open: () => void) {
  if (document.getElementById('ffl-act')) return;
  (globalThis as any).fflLogin = open;
  try { if (UX2 && !signedIn && sessionStorage.getItem('ffl-guest-x')) return; } catch { /* egal */ }
  const d = document.createElement('div'); d.id = 'ffl-act';
  const paint = () => {
    d.innerHTML = signedIn
      ? `<span class="gt">${T('Du bist angemeldet, aber in dieser Liga noch keinem Team zugeordnet. Öffne den Liga-Link deines Commissioners, um dein Team zu wählen.', 'You are signed in but not assigned to a team in this league. Open your commissioner\'s league link to pick your team.')}</span>`
      : UX2 ? `<span class="gt">${T('Gast-Ansicht', 'Guest view')}</span><button type="button">${T('Anmelden', 'Sign in')}</button><button type="button" class="x" aria-label="${T('Ausblenden', 'Hide')}">×</button>`
      : `<span class="gt">${T('Gast-Ansicht – du bist nicht angemeldet.', 'Guest view – you are not signed in.')}</span><button type="button">${T('Anmelden', 'Sign in')}</button>`;
    d.querySelector('button:not(.x)')?.addEventListener('click', open);
    d.querySelector('button.x')?.addEventListener('click', () => { d.remove(); document.body.classList.remove('ffl-actpad'); try { sessionStorage.setItem('ffl-guest-x', '1'); } catch { /* egal */ } });
  };
  paint(); window.addEventListener('ffl-lang', paint);
  document.body.appendChild(d); document.body.classList.add('ffl-actpad');
}

// ---------- Konto: Anmelden, Liga aktivieren, Mitglieder verwalten ----------
/**
 * Pflicht-Passwort: Wer per Code oder Link angemeldet ist und (noch) kein Passwort hat – oder es gerade
 * über „Passwort vergessen“ zurücksetzt – muss eins festlegen, bevor die Liga lädt. Einziger anderer Weg: Abmelden.
 * Geprüft wird beim Server (account_state), danach merkt sich das Gerät das Ergebnis.
 */
async function passwordGate(cloud: Cloud): Promise<void> {
  const u = cloud.user!, key = `ffl-haspw:${u.id}`, reset = !!ls.get('ffl-pwreset');
  if (ls.get(key) && !reset) return;
  if (!reset) {
    const st = await cloud.accountState(u.email || '');
    if (st === 'pw') { ls.set(key, '1'); return; }
    if (st === null) return; // Server nicht erreichbar: nicht aussperren, beim nächsten Laden erneut prüfen
  }
  return new Promise(done => {
    const box = document.createElement('div'); box.id = 'ffl-acc-p'; box.className = 'top gate';
    const paint = (note = '') => {
      box.innerHTML = `<div class="box"><div class="hd2"><h2>${reset ? T('Neues Passwort', 'New password') : T('Passwort festlegen', 'Set a password')}</h2>${langBar()}</div>
        <p>${reset ? T('Lege ein neues Passwort fest, um weiter zu deiner Liga zu kommen.', 'Set a new password to continue to your league.') : T('Bevor es zu deiner Liga geht, lege ein Passwort fest. Damit meldest du dich künftig ohne E-Mail an – auf jedem Gerät und in der installierten App.', 'Before you continue to your league, set a password. You will use it to sign in from now on – on any device and in the installed app, no email needed.')}</p>
        <p class="note">${T('Konto', 'Account')}: <b>${esc(u.email || '')}</b></p>
        <form id="gate-f"><input type="email" autocomplete="username" value="${esc(u.email || '')}" hidden>
          <label for="gate-p1">${T('Passwort (mind. 8 Zeichen)', 'Password (8+ characters)')}</label><input id="gate-p1" type="password" autocomplete="new-password" minlength="8" required>
          <label for="gate-p2">${T('Passwort wiederholen', 'Repeat password')}</label><input id="gate-p2" type="password" autocomplete="new-password" minlength="8" required>
          <div class="row" style="flex-wrap:wrap;align-items:center"><button>${T('Speichern und weiter', 'Save and continue')}</button><button class="sec" id="gate-out" type="button">${T('Abmelden', 'Sign out')}</button></div></form>
        <p class="err" id="gate-err">${note}</p></div>`;
      bindLang(box, () => paint());
      const err = (t: string) => { const e = box.querySelector('#gate-err') as HTMLElement; e.textContent = t; e.scrollIntoView({ block: 'nearest' }); };
      box.querySelector('#gate-f')!.addEventListener('submit', async e => {
        e.preventDefault();
        const p1 = (box.querySelector('#gate-p1') as HTMLInputElement).value, p2 = (box.querySelector('#gate-p2') as HTMLInputElement).value;
        if (p1.length < 8) return err(T('Das Passwort braucht mindestens 8 Zeichen.', 'The password needs at least 8 characters.'));
        if (p1 !== p2) return err(T('Die beiden Passwörter stimmen nicht überein.', 'The two passwords do not match.'));
        err(T('Speichern …', 'Saving …'));
        const r = authMsg(await cloud.setPassword(p1));
        if (r) return err(r);
        ls.set(key, '1'); ls.del('ffl-pwreset'); box.remove(); done();
      });
      box.querySelector('#gate-out')!.addEventListener('click', async () => { ls.del('ffl-pwreset'); await cloud.signOut(); location.reload(); });
    };
    paint(); document.body.appendChild(box);
    (box.querySelector('#gate-p1') as HTMLInputElement).focus();
  });
}

/**
 * Gemeinsamer Liga-Link (?beitritt=…): ohne Anmeldung erst anmelden (der Parameter bleibt erhalten),
 * danach ein freies Team wählen. Wer schon ein Team hat, bekommt nur einen Hinweis.
 */
async function joinFlow(cloud: Cloud, status: Status | null, data: any, tok: string) {
  const strip = () => { ls.del('ffl-join'); const u = new URL(location.href); u.searchParams.delete('beitritt'); history.replaceState(null, '', u.toString()); };
  const teams: any[] = data.teams;
  const box = document.createElement('div'); box.id = 'ffl-acc-p';
  const shell = (inner: string) => { box.innerHTML = `<div class="box"><div class="hd2"><h2>${T('Liga beitreten', 'Join league')}</h2>${langBar()}<button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>${inner}<p class="err" id="jn-err"></p></div>`; box.querySelector('.x')!.addEventListener('click', () => box.remove()); };
  if (!cloud.user) {
    const paint = () => {
      shell(`<div id="jn-steps"></div>`);
      bindLang(box, paint);
      signInSteps(cloud, box.querySelector('#jn-steps') as HTMLElement, {
        total: 4,
        intro: `<p>${T(`Du bist eingeladen, bei <b>${esc(data.league)}</b> mitzuspielen. In vier kurzen Schritten bist du dabei: E-Mail, Code aus der E-Mail, Passwort, dein Team.`, `You are invited to play in <b>${esc(data.league)}</b>. Four quick steps: email, code from the email, password, your team.`)}</p>`,
        onDone: () => location.reload(),
      });
    };
    paint(); document.body.appendChild(box); return;
  }
  if (status?.roster_id) {
    // schon Mitglied: z. B. der Kommissar testet den Link im eigenen Browser → anderes Konto anbieten
    const tn = teams.find(t => t.id === status.roster_id)?.mgr || String(status.roster_id);
    const paint0 = () => {
      shell(`<p>${T(`Du bist als <b>${esc(cloud.user!.email || '')}</b> angemeldet und in dieser Liga schon Team <b>${esc(tn)}</b>.`, `You are signed in as <b>${esc(cloud.user!.email || '')}</b> and already team <b>${esc(tn)}</b> in this league.`)}</p>
        <p class="note">${T('Willst du mit einem anderen Konto beitreten? Dann meldest du dich hier ab und mit der anderen E-Mail-Adresse an – der Liga-Link bleibt dabei erhalten.', 'Want to join with a different account? Sign out here and sign in with the other email address – the league link is kept.')}</p>
        <div class="row" style="flex-wrap:wrap;align-items:center"><button id="jn-keep">${T('Passt so', 'That\'s fine')}</button><button class="sec" id="jn-other">${T('Mit anderem Konto beitreten', 'Join with another account')}</button></div>`);
      bindLang(box, paint0);
      box.querySelector('#jn-keep')!.addEventListener('click', () => { strip(); box.remove(); });
      box.querySelector('.x')!.addEventListener('click', strip);
      box.querySelector('#jn-other')!.addEventListener('click', async () => { await cloud.signOut(); const u = new URL(location.href); u.searchParams.set('beitritt', tok); location.href = u.toString(); });
    };
    paint0(); document.body.appendChild(box); return;
  }
  const info = await cloud.joinInfo(tok);
  if (info.error || !info.data) { strip(); alertBox(`${T('Liga-Link', 'League link')}: ${info.error || T('ungültig', 'invalid')}`); return; }
  // frische Sleeper-Namen: wer gerade erst in Sleeper beigetreten ist, steht in den gespeicherten Daten noch als „Team N“
  let fresh: Record<number, { mgr: string; name: string; owned: boolean }> = {};
  try {
    const [ro, us] = await Promise.all([fetch(`https://api.sleeper.app/v1/league/${leagueId}/rosters`).then(r => r.json()), fetch(`https://api.sleeper.app/v1/league/${leagueId}/users`).then(r => r.json())]);
    const U = new Map((us as any[]).map(u => [u.user_id, u]));
    for (const r of ro as any[]) { const u: any = U.get(r.owner_id); fresh[r.roster_id] = { mgr: u?.display_name || `Team ${r.roster_id}`, name: u?.metadata?.team_name || '', owned: !!u }; }
  } catch { fresh = {}; }
  const taken = new Set(info.data.taken || []);
  const free = teams.filter(t => !taken.has(t.id)).map(t => ({ ...t, ...(fresh[t.id] || {}) }))
    .sort((a: any, b: any) => Number(b.owned ?? true) - Number(a.owned ?? true) || String(a.mgr).localeCompare(String(b.mgr), undefined, { numeric: true }));
  const paint = () => {
    shell(`<p class="stp">${T('Schritt 4 von 4', 'Step 4 of 4')}</p><h3 class="stt">${T('Dein Team', 'Your team')}</h3><p>${T(`Welches Team gehört dir in <b>${esc(data.league)}</b>?${isOwn(leagueId) ? ' Deinen Teamnamen kannst du danach ändern.' : ' Wähle deinen Namen wie bei Sleeper.'}`, `Which team is yours in <b>${esc(data.league)}</b>?${isOwn(leagueId) ? ' You can rename it afterwards.' : ' Pick your name as on Sleeper.'}`)}</p>
      ${free.length ? `<label for="jn-team">${isOwn(leagueId) ? T('Dein Team', 'Your team') : T('Dein Team (Name wie bei Sleeper)', 'Your team (name as on Sleeper)')}</label><select id="jn-team"><option value="">${T('Team wählen', 'Pick team')}</option>${free.map((t: any) => `<option value="${t.id}">${esc(t.mgr)}${t.name ? ' · ' + esc(t.name) : ''}${t.owned === false ? T(' (bei Sleeper noch frei)', ' (still open on Sleeper)') : ''}</option>`).join('')}</select>
      <p class="note">${T('Wähle nur dein eigenes Team. Der Kommissar sieht die Zuordnung und kann sie ändern.', 'Only pick your own team. The commissioner sees the assignment and can change it.')}</p>
      <div class="row"><button id="jn-ok">${T('Beitreten', 'Join')}</button></div>` : `<p class="note">${T('Alle Teams sind schon vergeben. Wende dich an den Kommissar.', 'All teams are taken. Please contact the commissioner.')}</p>`}`);
    bindLang(box, paint);
    box.querySelector('#jn-ok')?.addEventListener('click', async () => {
      const v = +(box.querySelector('#jn-team') as HTMLSelectElement).value; const err = box.querySelector('#jn-err')!;
      if (!v) { err.textContent = T('Bitte dein Team wählen.', 'Please pick your team.'); return; }
      err.textContent = T('Beitreten …', 'Joining …');
      const r = await cloud.joinLeague(tok, v);
      if (r.error) { err.textContent = r.error; return; }
      strip(); location.reload();
    });
  };
  paint(); document.body.appendChild(box);
}

/**
 * Geführte Anmeldung, ein Schritt pro Bildschirm: E-Mail → (Passwort | Code aus der E-Mail) → beim ersten Mal Passwort festlegen.
 * Die App erkennt selbst, ob es das Konto schon gibt und ob es ein Passwort hat; neue Konten entstehen über den Code.
 * total/offset: Schrittzählung im Rahmen (z. B. Liga-Link: 4 Schritte inkl. Teamwahl). intro: Text über Schritt 1.
 */
function signInSteps(cloud: Cloud, host: HTMLElement, o: { total: number; intro?: string; onDone: () => void }) {
  const head = (n: number, t: string) => `<p class="stp">${T(`Schritt ${n} von ${o.total}`, `Step ${n} of ${o.total}`)}</p><h3 class="stt">${t}</h3>`;
  const errEl = () => host.querySelector('.err') as HTMLElement | null;
  const err = (m: string) => { const e = errEl(); if (e) { e.textContent = m; e.scrollIntoView({ block: 'nearest' }); } };
  const busy = (b: HTMLButtonElement | null, on: boolean, txt?: string) => { if (!b) return; b.disabled = on; if (txt) b.textContent = txt; };
  const sendCode = async (email: string, create: boolean) => { const r = authMsg(await cloud.signIn(email, create)); if (!r) ls.set(OTPK, JSON.stringify({ m: email, t: Date.now() })); return r; };
  const stepMail = (pre = '') => {
    host.innerHTML = `${o.intro || ''}${head(1, T('Deine E-Mail-Adresse', 'Your email address'))}
      <form id="si-f"><label for="si-e">${T('E-Mail', 'Email')}</label><input id="si-e" type="email" autocomplete="email" required value="${esc(pre)}">
      <div class="row"><button>${T('Weiter', 'Continue')}</button></div></form>
      <p class="note">${T('Neu hier? Einfach deine E-Mail eingeben – wir schicken dir einen Code, ein Konto entsteht dabei automatisch.', 'New here? Just enter your email – we send you a code and create your account automatically.')}</p><p class="err"></p>`;
    (host.querySelector('#si-e') as HTMLInputElement).focus();
    host.querySelector('#si-f')!.addEventListener('submit', async ev => {
      ev.preventDefault(); const email = (host.querySelector('#si-e') as HTMLInputElement).value.trim().toLowerCase(), b = host.querySelector('#si-f button') as HTMLButtonElement;
      busy(b, true, T('Prüfe …', 'Checking …'));
      const st = await cloud.accountState(email);
      if (st === null) { busy(b, false, T('Weiter', 'Continue')); return err(T('Der Server ist gerade nicht erreichbar. Bitte gleich noch einmal versuchen.', 'The server is not reachable right now. Please try again shortly.')); }
      if (st === 'pw') return stepPw(email);
      const r = await sendCode(email, true);
      if (r) { busy(b, false, T('Weiter', 'Continue')); return err(r); }
      stepCode(email, true);
    });
  };
  const stepPw = (email: string) => {
    host.innerHTML = `${head(2, T('Dein Passwort', 'Your password'))}<p class="note">${T('Konto', 'Account')}: <b>${esc(email)}</b></p>
      <form id="si-p"><input type="email" autocomplete="username" value="${esc(email)}" hidden><label for="si-pw">${T('Passwort', 'Password')}</label><input id="si-pw" type="password" autocomplete="current-password" required>
      <div class="row"><button>${T('Anmelden', 'Sign in')}</button></div></form>
      <p class="note"><button type="button" class="lnk" id="si-forgot">${T('Passwort vergessen? Code per E-Mail schicken', 'Forgot your password? Email me a code')}</button> · <button type="button" class="lnk" id="si-back">${T('Andere E-Mail', 'Different email')}</button></p><p class="err"></p>`;
    (host.querySelector('#si-pw') as HTMLInputElement).focus();
    host.querySelector('#si-p')!.addEventListener('submit', async ev => {
      ev.preventDefault(); const b = host.querySelector('#si-p button') as HTMLButtonElement; busy(b, true, T('Anmelden …', 'Signing in …'));
      const r = authMsg(await cloud.signInPassword(email, (host.querySelector('#si-pw') as HTMLInputElement).value));
      if (r) { busy(b, false, T('Anmelden', 'Sign in')); return err(r); }
      if (cloud.user) ls.set(`ffl-haspw:${cloud.user.id}`, '1');
      o.onDone();
    });
    host.querySelector('#si-forgot')!.addEventListener('click', async () => { const r = await sendCode(email, false); if (r) return err(r); ls.set('ffl-pwreset', '1'); stepCode(email, true); });
    host.querySelector('#si-back')!.addEventListener('click', () => stepMail(email));
  };
  const stepCode = (email: string, needPw: boolean) => {
    host.innerHTML = `${head(2, T('Code aus der E-Mail', 'Code from the email'))}
      <p>${T(`Wir haben dir eine E-Mail an <b>${esc(email)}</b> geschickt. Gib hier den Code aus der E-Mail ein.`, `We sent an email to <b>${esc(email)}</b>. Enter the code from that email here.`)}</p>
      <form id="si-c"><label for="si-code">${T('Code', 'Code')}</label><input id="si-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]*" required>
      <div class="row"><button>${T('Bestätigen', 'Confirm')}</button></div></form>
      <p class="note">${T('Keine E-Mail da? Schau im Spam-Ordner nach – sie kommt von Freak Fantasy Football bzw. Supabase.', 'No email? Check your spam folder – it comes from Freak Fantasy Football / Supabase.')}<br><button type="button" class="lnk" id="si-again">${T('Code neu senden', 'Send code again')}</button> · <button type="button" class="lnk" id="si-back">${T('Andere E-Mail', 'Different email')}</button></p><p class="err"></p>`;
    (host.querySelector('#si-code') as HTMLInputElement).focus();
    host.querySelector('#si-c')!.addEventListener('submit', async ev => {
      ev.preventDefault(); const b = host.querySelector('#si-c button') as HTMLButtonElement; busy(b, true, T('Prüfe …', 'Checking …'));
      const r = authMsg(await cloud.verifyCode(email, (host.querySelector('#si-code') as HTMLInputElement).value));
      if (r) { busy(b, false, T('Bestätigen', 'Confirm')); return err(r); }
      ls.del(OTPK);
      const st = ls.get('ffl-pwreset') ? 'reset' : await cloud.accountState(email);
      if (needPw && st !== 'pw') stepSetPw(email); else { if (cloud.user) ls.set(`ffl-haspw:${cloud.user.id}`, '1'); o.onDone(); }
    });
    host.querySelector('#si-again')!.addEventListener('click', async () => { const r = await sendCode(email, true); err(r || T('Neuer Code ist unterwegs.', 'A new code is on its way.')); });
    host.querySelector('#si-back')!.addEventListener('click', () => { ls.del(OTPK); stepMail(email); });
  };
  const stepSetPw = (email: string) => {
    host.innerHTML = `${head(3, T('Passwort festlegen', 'Set a password'))}<p>${T('Damit meldest du dich künftig auf jedem Gerät mit E-Mail und Passwort an – ohne Code.', 'From now on you sign in on any device with email and password – no code needed.')}</p>
      <form id="si-s"><input type="email" autocomplete="username" value="${esc(email)}" hidden>
      <label for="si-p1">${T('Passwort (mind. 8 Zeichen)', 'Password (8+ characters)')}</label><input id="si-p1" type="password" autocomplete="new-password" minlength="8" required>
      <label for="si-p2">${T('Passwort wiederholen', 'Repeat password')}</label><input id="si-p2" type="password" autocomplete="new-password" minlength="8" required>
      <div class="row"><button>${T('Speichern und weiter', 'Save and continue')}</button></div></form><p class="err"></p>`;
    (host.querySelector('#si-p1') as HTMLInputElement).focus();
    host.querySelector('#si-s')!.addEventListener('submit', async ev => {
      ev.preventDefault(); const p1 = (host.querySelector('#si-p1') as HTMLInputElement).value, p2 = (host.querySelector('#si-p2') as HTMLInputElement).value;
      if (p1.length < 8) return err(T('Das Passwort braucht mindestens 8 Zeichen.', 'The password needs at least 8 characters.'));
      if (p1 !== p2) return err(T('Die beiden Passwörter stimmen nicht überein.', 'The two passwords do not match.'));
      const b = host.querySelector('#si-s button') as HTMLButtonElement; busy(b, true, T('Speichern …', 'Saving …'));
      const r = authMsg(await cloud.setPassword(p1));
      if (r) { busy(b, false, T('Speichern und weiter', 'Save and continue')); return err(r); }
      if (cloud.user) ls.set(`ffl-haspw:${cloud.user.id}`, '1'); ls.del('ffl-pwreset'); o.onDone();
    });
  };
  const pend = pendingOtp();
  if (pend) stepCode(pend, true); else stepMail();
}

/** angeforderter Code: E-Mail merken, damit das Codefeld nach dem Wechsel in die Mail-App wieder da ist */
const OTPK = 'ffl-otp';
function pendingOtp(): string | null { try { const p = JSON.parse(ls.get(OTPK) || 'null'); return p && Date.now() - p.t < 3600e3 ? p.m : null; } catch { return null; } }
/** manage = „Manage League“ (nur Kommissar): Liga-Link, Teams und Zuordnung; sonst das Konto-Fenster */
async function accountPanel(cloud: Cloud, status: Status | null, data: any, askPw = false, manage = false) {
  const box = document.createElement('div'); box.id = 'ffl-acc-p';
  const teams: any[] = data.teams, tname = (id: number | null) => teams.find(t => t.id === id)?.mgr || '–';
  const close = () => box.remove();
  const joinUrl = (tok: string) => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('beitritt', `${leagueId}-${tok}`); return u.toString(); };
  const joinLinkHtml = async () => {
    const st = await cloud.joinLinkState();
    if (st.error && /does not exist|Could not find/i.test(st.error)) return '';
    return `<h3>${T('Liga-Link für alle', 'League link for everyone')}</h3><p class="note">${T('Ein Link für die ganze Liga, z. B. für den Sleeper-Liga-Chat: Wer ihn öffnet, meldet sich an und wählt sein Team aus den freien Teams. Vergebene Teams kannst du unten umsortieren. Zurückziehen macht den Link sofort ungültig.', 'One link for the whole league, e.g. for the Sleeper league chat: whoever opens it signs in and picks their team from the free teams. You can reassign taken teams below. Revoking makes the link invalid immediately.')}</p>
      ${st.data ? `<input class="jl" readonly value="${esc(joinUrl(st.data))}">` : `<p class="note"><b>${T('Kein Liga-Link aktiv.', 'No league link active.')}</b></p>`}
      <div class="row" style="flex-wrap:wrap;align-items:center"><button id="jl-copy">${st.data ? T('Link kopieren', 'Copy link') : T('Liga-Link erstellen', 'Create league link')}</button>${st.data ? `<button class="sec" id="jl-new">${T('Neuer Link', 'New link')}</button><button class="sec" id="jl-off">${T('Zurückziehen', 'Revoke')}</button>` : ''}</div>`;
  };
  if (!cloud.user && !manage) {
    box.innerHTML = `<div class="box"><div class="hd2"><h2>${T('Anmelden', 'Sign in')}</h2>${langBar()}<button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div><div id="acc-steps"></div></div>`;
    box.querySelector('.x')!.addEventListener('click', close); box.addEventListener('click', e => { if (e.target === box) close(); });
    signInSteps(cloud, box.querySelector('#acc-steps') as HTMLElement, { total: 3, intro: `<p class="note">${T('Mit Anmeldung gilt deine Aufstellung für die ganze Liga.', 'When signed in, your lineup counts for the whole league.')}</p>`, onDone: () => { ls.set('ffl-after-login', leagueId); location.reload(); } });
    document.body.appendChild(box); return;
  }
  const paint = async (note = '') => {
    let body = '';
    const who = () => `<p>${T('Angemeldet als', 'Signed in as')} <b>${esc(cloud.user!.email || '')}</b>`;
    const pend = cloud.user ? null : pendingOtp();
    if (!cloud.user) {
      body = `<p>${T('Mit Anmeldung gilt deine Aufstellung für die ganze Liga.', 'When signed in, your lineup counts for the whole league.')}</p>
        <form id="acc-login"><label for="acc-mail">${T('E-Mail', 'Email')}</label><input id="acc-mail" type="email" autocomplete="email" required value="${esc(pend || '')}">
        <label for="acc-pw">${T('Passwort', 'Password')}</label><input id="acc-pw" type="password" autocomplete="current-password">
        <div class="row" style="flex-wrap:wrap"><button id="acc-pwin">${T('Mit Passwort anmelden', 'Sign in with password')}</button><button class="lnk" id="acc-forgot" type="button">${T('Passwort vergessen?', 'Forgot password?')}</button><button class="sec" id="acc-link" type="button">${T('Code per E-Mail senden', 'Email me a code')}</button></div></form>
        <p class="note" style="margin:.6em 0 .2em">${T('Code aus der E-Mail:', 'Code from the email:')}</p><form id="acc-code" class="pwr"><input id="acc-otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,12}" maxlength="12" placeholder="${T('Code aus der E-Mail', 'Code from the email')}" required><button>${T('Code bestätigen', 'Confirm code')}</button></form>
        <p class="note">${T('Neu hier? Beim ersten Mal meldest du dich mit dem Code oder Link aus der E-Mail an und legst danach ein Passwort fest. Ab dann meldest du dich mit E-Mail und Passwort an – auf jedem Gerät und in der installierten App. Passwort vergessen? Tippe auf „Passwort vergessen?“.', 'New here? The first time you sign in with the code or link from the email and then set a password. From then on you sign in with email and password – on any device and in the installed app. Forgot your password? Tap “Forgot password?”.')}</p>
        <p class="note">${T('Wie wir mit deinen Daten umgehen: <a href="/datenschutz.html" target="_blank" rel="noopener">Datenschutzerklärung</a>.', 'How we handle your data: <a href="/datenschutz.html" target="_blank" rel="noopener">privacy policy</a>.')}</p>`;
    } else if (!status?.claimed) {
      body = `${who()}.</p><p>${T(`„${esc(data.league)}“ ist in der App noch nicht aktiviert. Wer aktiviert, wird Kommissar und lädt die anderen per Link ein.`, `“${esc(data.league)}” is not activated in the app yet. Whoever activates it becomes commissioner and invites the others by link.`)}</p>
        <label for="acc-team">${T('Dein Team', 'Your team')}</label><select id="acc-team">${teams.map(t => `<option value="${t.id}">${esc(t.mgr)}</option>`).join('')}</select>
        <div class="row"><button id="acc-claim">${T('Liga aktivieren', 'Activate league')}</button></div>`;
    } else if (!status.roster_id) {
      body = `${who()}.</p><p>${T('Diese Liga ist aktiviert, aber deinem Konto ist noch kein Team zugeordnet. Öffne den Liga-Link oder deinen Einladungslink vom Kommissar.', 'This league is activated, but no team is assigned to your account yet. Open the league link or your invite link from the commissioner.')}</p>
        <details class="tko"><summary>${T('Ich bin Kommissar dieser Sleeper-Liga, aber jemand anderes hat sie hier aktiviert', 'I am commissioner of this Sleeper league, but someone else activated it here')}</summary>
          <p class="note">${T('Du kannst die Liga übernehmen. Dafür weist du einmal nach, dass du bei Sleeper Kommissar bist: Tippe auf „Prüfcode anzeigen“, setze den Code bei Sleeper in dieser Liga als deinen Teamnamen und tippe dann auf „Übernehmen“. Danach kannst du den Teamnamen zurücksetzen. Die Einrichtung (Duelle, Scoring) beginnt dann neu.', 'You can take over the league. Prove once that you are commissioner on Sleeper: tap “Show code”, set it as your team name in this league on Sleeper, then tap “Take over”. Afterwards you can change the team name back. Setup (duels, scoring) then starts over.')}</p>
          <div class="row" style="flex-wrap:wrap;align-items:center"><button class="sec" id="tko-code">${T('Prüfcode anzeigen', 'Show code')}</button><b id="tko-c" style="font-size:1.15em;letter-spacing:.04em"></b><button id="tko-go">${T('Übernehmen', 'Take over')}</button></div></details>`;
    } else if (manage && status.commish) {
      body = `<p class="note">${T('Nur für dich als Kommissar sichtbar.', 'Only visible to you as commissioner.')}</p>`;
      {
        const m = await cloud.members(), by = new Map(m.data.map(x => [x.roster_id, x]));
        body += `${await joinLinkHtml()}<h3>${T('Teams und Zuordnung', 'Teams and assignments')}</h3><p class="note">${T(`${m.data.filter(x => x.email).length} von ${teams.length} Teams haben ein Konto.`, `${m.data.filter(x => x.email).length} of ${teams.length} teams have an account.`)}</p><div class="mem">${teams.map(t => { const x = by.get(t.id); return `<div class="mr"><span><b>${esc(t.mgr)}</b><small>${x?.email && t.mgr === `Team ${t.id}` ? `<b style="color:#e0142a">${T('Bei Sleeper kein Manager mehr – entfernen?', 'No manager on Sleeper anymore – remove?')}</b><br>` : ''}${x?.email ? esc(x.email) : x?.invited ? T('eingeladen, noch nicht angenommen', 'invited, not accepted yet') : T('noch niemand', 'nobody yet')}</small></span>${x?.email ? `<span class="mra"><select data-mv="${t.id}" aria-label="${T('Anderem Team zuordnen', 'Assign to another team')}" title="${T('Anderem Team zuordnen', 'Assign to another team')}">${teams.map(o => `<option value="${o.id}"${o.id === t.id ? ' selected' : ''}>${esc(o.mgr)}</option>`).join('')}</select>${t.id === status!.roster_id ? '' : `<button class="sec" data-rm="${t.id}">${T('Entfernen', 'Remove')}</button>`}</span>` : `<button data-inv="${t.id}">${T('Einladungslink', 'Invite link')}</button>`}</div>`; }).join('')}</div>
        <p class="note">${T('Falsches Team? Über die Auswahl ordnest du ein Konto einem anderen Team zu. Ist das Team schon vergeben, tauschen beide Konten. „Entfernen“ nimmt einen Manager komplett aus der Liga, z. B. wenn er auch die Sleeper-Liga verlassen hat.', 'Wrong team? Use the dropdown to assign an account to another team. If that team is taken, the two accounts swap. “Remove” takes a manager out of the league completely, e.g. when they also left the Sleeper league.')}</p>${m.error ? `<p class="err">${esc(m.error)}</p>` : ''}`;
        // Konto ohne Team direkt zuordnen: wartende Konten (Liga-Link geöffnet) und per E-Mail
        const free = teams.filter(t => !by.get(t.id)?.email), wait = await cloud.waiting().catch(() => []);
        const opts = `<option value="">${T('Team wählen', 'Pick team')}</option>${free.map(t => `<option value="${t.id}">${esc(t.mgr)}</option>`).join('')}`;
        body += `<h3>${T('Konto einem Team zuordnen', 'Assign an account to a team')}</h3>
          ${wait.length ? `<p class="note">${T('Haben den Liga-Link geöffnet, aber noch kein Team gewählt:', 'Opened the league link but have not picked a team yet:')}</p><div class="mem">${wait.map(w => `<div class="mr"><span><b>${esc(w.email)}</b></span><span class="mra"><select data-wt="${esc(w.email)}" aria-label="${T('Team zuordnen', 'Assign team')}">${opts}</select></span></div>`).join('')}</div>` : ''}
          ${free.length ? `<form id="as-f" class="pwr"><input id="as-mail" type="email" placeholder="${T('E-Mail des Kontos', 'Account email')}" required><select id="as-team" required>${opts}</select><button>${T('Zuordnen', 'Assign')}</button></form>
          <p class="note">${T('Die Person muss sich vorher einmal in der App angemeldet haben (E-Mail und Code). Ein eigenes Team wählen muss sie nicht.', 'The person must have signed in to the app once (email and code). They do not need to pick a team themselves.')}</p>` : `<p class="note">${T('Alle Teams sind vergeben.', 'All teams are taken.')}</p>`}`;
      }
    }
    else {
      body = `${who()} · Team <b>${esc(tname(status.roster_id))}</b>${status.commish ? T(' · Kommissar', ' · commissioner') : ''}</p>${status.commish ? `<p class="note">${T('Teams, Zuordnung und Liga-Link: Zahnrad → Manage League.', 'Teams, assignments and league link: gear → Manage League.')}</p>` : ''}`;
    }
    if (cloud.user && !manage) body += `<h3 id="acc-pwh">${T('Passwort', 'Password')}</h3><p class="note">${askPw ? `<b>${T('Du bist angemeldet. Lege jetzt ein Passwort fest – dann brauchst du beim nächsten Mal keine E-Mail.', 'You are signed in. Set a password now – then you won\'t need an email next time.')}</b> ` : ''}${T('Mit Passwort kommst du auf jedem Gerät und in der installierten App ohne E-Mail-Link in dein Konto.', 'With a password you can sign in on any device and in the installed app without an email link.')}</p>
      <form id="acc-setpw" class="pwr"><input type="email" autocomplete="username" value="${esc(cloud.user.email || '')}" hidden><input id="acc-npw" type="password" autocomplete="new-password" minlength="8" placeholder="${T('Neues Passwort, mind. 8 Zeichen', 'New password, 8+ characters')}" required><button>${T('Passwort speichern', 'Save password')}</button></form>
      <div class="row" style="flex-wrap:wrap"><button class="sec" id="acc-out">${T('Abmelden', 'Sign out')}</button><button class="sec" id="acc-outall">${T('Auf allen Geräten abmelden', 'Sign out on all devices')}</button></div>
      <p class="note">${T('„Auf allen Geräten abmelden“ beendet jede Anmeldung mit diesem Konto, z. B. wenn ein Handy verloren ging. Danach meldest du dich überall neu mit E-Mail und Passwort an.', '“Sign out on all devices” ends every session of this account, e.g. if a phone got lost. Afterwards you sign in again everywhere with email and password.')}</p>`;
    box.innerHTML = `<div class="box"><div class="hd2"><h2>${manage ? 'Manage League' : T('Konto', 'Account')}</h2>${langBar()}<button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>${body}<p class="err" id="acc-err">${note}</p></div>`;
    box.querySelector('.x')!.addEventListener('click', close);
    box.addEventListener('click', e => { if (e.target === box) close(); });
    bindLang(box, () => void paint());
    const err = (t: string, ok = false) => { const e = box.querySelector('#acc-err')! as HTMLElement; e.textContent = t; e.classList.toggle('ok', ok); if (t) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    const mail = () => (box.querySelector('#acc-mail') as HTMLInputElement).value.trim();
    box.querySelector('#acc-login')?.addEventListener('submit', async e => {
      e.preventDefault(); const pw = (box.querySelector('#acc-pw') as HTMLInputElement).value;
      if (!pw) return err(T('Bitte Passwort eingeben – oder den Link per E-Mail anfordern.', 'Please enter your password – or request the email link.'));
      err(T('Anmelden …', 'Signing in …'));
      const r = authMsg(await cloud.signInPassword(mail(), pw));
      if (r) return err(isEn() && /invalid login/i.test(r) ? 'Wrong email or password. Forgot it or never set one? Tap “Forgot password?” – you get a code and then set a new one.' : r);
      ls.set(`ffl-haspw:${cloud.user!.id}`, '1'); location.reload();
    });
    box.querySelector('#acc-link')?.addEventListener('click', async () => {
      const m = mail(); if (!/.+@.+\..+/.test(m)) return err(T('Bitte zuerst die E-Mail-Adresse eingeben.', 'Please enter your email address first.'));
      // Konto mit Passwort: keine Mail schicken, sondern zur Anmeldung mit Passwort führen
      if ((await cloud.accountState(m)) === 'pw') {
        (box.querySelector('#acc-pw') as HTMLInputElement).focus();
        return err(T('Zu dieser Adresse gibt es schon ein Konto mit Passwort. Melde dich oben mit deinem Passwort an – oder tippe auf „Passwort vergessen?“.', 'This address already has an account with a password. Sign in with your password above – or tap “Forgot password?”.'));
      }
      const r = authMsg(await cloud.signIn(m)); err(r ? `${T('Fehler', 'Error')}: ${r}` : T(`E-Mail an ${m} gesendet. Gib den Code hier ein – oder öffne den Link auf diesem Gerät.`, `Email sent to ${m}. Enter the code here – or open the link on this device.`), !r);
      if (!r) { ls.set(OTPK, JSON.stringify({ m, t: Date.now() })); showCode(); }
    });
    box.querySelector('#acc-forgot')?.addEventListener('click', async () => {
      const m = mail(); if (!/.+@.+\..+/.test(m)) { (box.querySelector('#acc-mail') as HTMLInputElement).focus(); return err(T('Bitte zuerst die E-Mail-Adresse eingeben.', 'Please enter your email address first.')); }
      if ((await cloud.accountState(m)) === 'none') return err(T('Zu dieser Adresse gibt es noch kein Konto. Mit „Code per E-Mail senden“ legst du eins an.', 'There is no account for this address yet. Use “Email me a code” to create one.'));
      const r = authMsg(await cloud.signIn(m, false));
      if (r) return err(`${T('Fehler', 'Error')}: ${r}`);
      ls.set(OTPK, JSON.stringify({ m, t: Date.now() })); ls.set('ffl-pwreset', '1'); showCode();
      err(T(`Code an ${m} gesendet. Gib ihn unten ein (oder öffne den Link) – danach legst du ein neues Passwort fest.`, `Code sent to ${m}. Enter it below (or open the link) – then set a new password.`), true);
    });
    const showCode = () => (box.querySelector('#acc-otp') as HTMLInputElement).focus();
    box.querySelector('#acc-code')?.addEventListener('submit', async e => {
      e.preventDefault(); const code = (box.querySelector('#acc-otp') as HTMLInputElement).value.replace(/\s+/g, '');
      if (!/.+@.+\..+/.test(mail())) return err(T('Bitte oben die E-Mail-Adresse eingeben, an die der Code ging.', 'Please enter the email address the code was sent to above.'));
      if (!/^\d{6,10}$/.test(code)) return err(T('Bitte den Code aus der E-Mail eingeben.', 'Please enter the code from the email.'));
      err(T('Anmelden …', 'Signing in …'));
      const r = authMsg(await cloud.verifyCode(mail(), code));
      if (r) return err(r);
      ls.del(OTPK); location.reload();
    });
    box.querySelector('#acc-setpw')?.addEventListener('submit', async e => {
      e.preventDefault(); const pw = (box.querySelector('#acc-npw') as HTMLInputElement).value;
      if (pw.length < 8) return err(T('Das Passwort braucht mindestens 8 Zeichen.', 'The password needs at least 8 characters.'));
      const r = authMsg(await cloud.setPassword(pw));
      if (r) return err(r);
      ls.set(`ffl-haspw:${cloud.user!.id}`, '1'); (box.querySelector('#acc-npw') as HTMLInputElement).value = '';
      err(T('Passwort gespeichert. Ab jetzt kannst du dich überall mit E-Mail und Passwort anmelden.', 'Password saved. From now on you can sign in anywhere with email and password.'), true);
    });
    box.querySelector('#tko-code')?.addEventListener('click', async () => { const r = await cloud.claimCode(); if (r.error) return err(r.error); box.querySelector('#tko-c')!.textContent = r.data || ''; });
    box.querySelector('#tko-go')?.addEventListener('click', async () => {
      err(T('Prüfe bei Sleeper …', 'Checking with Sleeper …'));
      const r = await cloud.takeover(data.league); if (r) return err(r);
      await cloud.recompute(); location.reload();
    });
    box.querySelector('#acc-claim')?.addEventListener('click', async () => {
      const r = await cloud.claim(data.league, +(box.querySelector('#acc-team') as HTMLSelectElement).value);
      if (r) return err(r);
      await cloud.recompute();
      location.reload();
    });
    const copyJoin = async (renew: boolean) => {
      const r = await cloud.joinLink(renew); if (r.error || !r.data) return paint(esc(r.error || T('Kein Link erhalten', 'No link received')));
      const link = joinUrl(r.data); let ok = true; try { await navigator.clipboard.writeText(link); } catch { ok = false; }
      await paint(ok ? T('Liga-Link kopiert. Poste ihn z. B. im Sleeper-Liga-Chat.', 'League link copied. Post it e.g. in the Sleeper league chat.') : T('Liga-Link erstellt – bitte aus dem Feld kopieren.', 'League link created – please copy it from the field.'));
    };
    box.querySelector('#jl-copy')?.addEventListener('click', () => void copyJoin(false));
    box.querySelector('#jl-new')?.addEventListener('click', () => void copyJoin(true));
    box.querySelector('#jl-off')?.addEventListener('click', async () => { const e = await cloud.revokeJoinLink(); await paint(esc(e || T('Liga-Link zurückgezogen. Der alte Link funktioniert nicht mehr.', 'League link revoked. The old link no longer works.'))); });
    box.querySelector('.jl')?.addEventListener('focus', e => (e.target as HTMLInputElement).select());
    box.querySelector('#acc-out')?.addEventListener('click', async () => { await cloud.signOut(); location.reload(); });
    box.querySelector('#acc-outall')?.addEventListener('click', async () => {
      if (!window.confirm(T('Wirklich auf allen Geräten abmelden? Du musst dich danach überall neu anmelden.', 'Really sign out on all devices? You will have to sign in again everywhere.'))) return;
      const r = await cloud.signOutAll(); if (r) { alertBox(r); return; } location.reload();
    });
    box.querySelectorAll<HTMLButtonElement>('[data-inv]').forEach(b => b.addEventListener('click', async () => {
      const r = await cloud.createInvite(+b.dataset.inv!);
      if (r.error || !r.data) return err(r.error || T('Kein Link erhalten', 'No link received'));
      const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('liga', leagueId); u.searchParams.set('einladung', String(r.data));
      const link = u.toString(), nm = tname(+b.dataset.inv!);
      try { await navigator.clipboard.writeText(link); err(T(`Link für ${nm} kopiert (14 Tage gültig): ${link}`, `Link for ${nm} copied (valid for 14 days): ${link}`), true); } catch { err(T(`Link für ${nm} (14 Tage gültig): ${link}`, `Link for ${nm} (valid for 14 days): ${link}`)); }
    }));
    const assign = async (mail: string, r: number) => { const e = await cloud.assignMember(mail, r); await paint(esc(e || T(`${mail} ist jetzt ${tname(r)}.`, `${mail} is now ${tname(r)}.`))); };
    box.querySelectorAll<HTMLSelectElement>('[data-wt]').forEach(sel => sel.addEventListener('change', () => { if (sel.value) void assign(sel.dataset.wt!, +sel.value); }));
    box.querySelector('#as-f')?.addEventListener('submit', e => { e.preventDefault(); const m = (box.querySelector('#as-mail') as HTMLInputElement).value.trim(), r = +(box.querySelector('#as-team') as HTMLSelectElement).value; if (!m || !r) return; void assign(m, r); });
    box.querySelectorAll<HTMLSelectElement>('[data-mv]').forEach(sel => sel.addEventListener('change', async () => {
      const from = +sel.dataset.mv!, to = +sel.value; if (from === to) return;
      sel.disabled = true;
      const r = await cloud.moveMember(from, to);
      if (!r && from === status!.roster_id) { location.reload(); return; }  // eigenes Team geändert: alles neu laden
      await paint(esc(r || T(`Konto von ${tname(from)} jetzt bei ${tname(to)}.`, `Account moved from ${tname(from)} to ${tname(to)}.`)));
    }));
    box.querySelectorAll<HTMLButtonElement>('[data-rm]').forEach(b => b.addEventListener('click', async () => {
      // zweistufig: erst nachfragen, dann komplett entfernen (Konto-Zuordnung, Einladung, gespeicherte Aufstellungen für kommende Wochen)
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = T('Wirklich entfernen?', 'Really remove?'); b.classList.remove('sec'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = T('Entfernen', 'Remove'); b.classList.add('sec'); } }, 5000); return; }
      const id = +b.dataset.rm!, po = (((window as any).fflData?.()?.fut || []) as any[]).filter(f => f.po && !f.final).map(f => f.week).sort((a, b) => a - b)[0];
      const r = await cloud.removeMember(id, data.next?.week ?? po ?? null, String(data.season));
      await paint(esc(r || T(`${tname(id)} entfernt: Das Konto hat keinen Zugriff mehr auf das Team, offene Einladungen und gespeicherte Aufstellungen für kommende Wochen sind gelöscht. Das Team ist wieder frei.`, `${tname(id)} removed: the account no longer has access to the team, open invites and saved lineups for upcoming weeks are deleted. The team is free again.`)));
    }));
  };
  document.body.appendChild(box);
  await paint();
  if (askPw) { (box.querySelector('#acc-pwh') as HTMLElement | null)?.scrollIntoView({ block: 'center' }); (box.querySelector('#acc-npw') as HTMLInputElement | null)?.focus(); }
}

// ---------- Installierbare App ----------
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker?.register('sw.js').catch(() => { /* ohne Offline-Speicher weiter */ });
let installEvt: any = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
window.addEventListener('beforeinstallprompt', (e: Event) => { e.preventDefault(); installEvt = e; });
const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installHint(): string {
  if (standalone()) return '';
  return isIos ? `<p class="inst">${T('Als App nutzen: in Safari <b>Teilen</b> → <b>Zum Home-Bildschirm</b>.', 'Use as an app: in Safari tap <b>Share</b> → <b>Add to Home Screen</b>.')}</p>` : '<p class="inst" id="ffl-insthint" hidden></p>';
}
/**
 * Safari auf dem iPhone löscht gespeicherte Daten (und damit die Anmeldung) einer Website nach 7 Tagen ohne Besuch;
 * die App auf dem Home-Bildschirm ist davon ausgenommen. Daher nach der Anmeldung einmal darauf hinweisen.
 * „Später“ fragt nach 14 Tagen erneut, „Verstanden“ nie wieder.
 */
function homeScreenHint() {
  if (!isIos || standalone() || document.getElementById('ffl-a2hs')) return;
  try { const v = ls.get('ffl-a2hs'); if (v === 'done' || (v && Date.now() - +v < 14 * 864e5)) return; } catch { return; }
  const box = document.createElement('div'); box.id = 'ffl-acc-p'; box.className = 'a2hs top';
  const paint = () => {
    box.innerHTML = `<div class="box" id="ffl-a2hs"><div class="hd2"><h2>${T('Dauerhaft angemeldet bleiben', 'Stay signed in')}</h2>${langBar()}</div>
      <p>${T('Safari meldet dich nach 7 Tagen ohne Besuch automatisch ab. Als App auf dem Home-Bildschirm bleibst du angemeldet – und startest mit einem Tipp.', 'Safari signs you out after 7 days without a visit. As an app on your home screen you stay signed in – and start with one tap.')}</p>
      <ol class="todo"><li>${T('Unten in Safari auf <b>Teilen</b> tippen (Quadrat mit Pfeil nach oben).', 'In Safari tap <b>Share</b> at the bottom (square with an arrow up).')}</li><li>${T('<b>Zum Home-Bildschirm</b> wählen, dann <b>Hinzufügen</b>.', 'Choose <b>Add to Home Screen</b>, then <b>Add</b>.')}</li><li>${T('Die App über das neue Symbol öffnen und <b>einmal</b> mit E-Mail und Passwort anmelden – sie hat einen eigenen Speicher.', 'Open the app from the new icon and sign in <b>once</b> with email and password – it has its own storage.')}</li></ol>
      <div class="row" style="flex-wrap:wrap"><button id="a2hs-ok">${T('Verstanden', 'Got it')}</button><button class="sec" id="a2hs-later">${T('Später', 'Later')}</button></div></div>`;
    bindLang(box, paint);
    box.querySelector('#a2hs-ok')!.addEventListener('click', () => { ls.set('ffl-a2hs', 'done'); box.remove(); });
    box.querySelector('#a2hs-later')!.addEventListener('click', () => { ls.set('ffl-a2hs', String(Date.now())); box.remove(); });
  };
  paint(); document.body.appendChild(box);
}
async function install() {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice.catch(() => null); installEvt = null; }
  else if (isIos) alertBox(T('Als App nutzen: in Safari unten auf Teilen tippen und „Zum Home-Bildschirm“ wählen.', 'Use as an app: in Safari tap Share at the bottom and choose “Add to Home Screen”.'));
}
/**
 * Bestätigungslink aus der E-Mail (#ffl-th=…): erst nach Klick auf „Anmelden“ einlösen.
 * Link-Scanner öffnen den Link nur, klicken aber nicht – der Token bleibt für den Menschen gültig.
 * Query-Parameter wie ?einladung=… bleiben erhalten und werden danach wie gewohnt eingelöst.
 */
function confirmMailLink(cloud: Cloud): Promise<void> {
  const link = mailLinkFromHash(location.hash);
  if (!link) return Promise.resolve();
  const clearHash = () => { const u = new URL(location.href); u.hash = ''; history.replaceState(null, '', u.toString()); };
  return new Promise(done => {
    // über dem Ladebildschirm (#ffl), sonst ist „Anmelden“ auf einem neuen Gerät verdeckt
    const box = document.createElement('div'); box.id = 'ffl-acc-p'; box.className = 'top';
    const finish = () => { clearHash(); box.remove(); done(); };
    const invite = new URLSearchParams(location.search).has('einladung');
    box.innerHTML = `<div class="box"><div class="hd2"><h2>${T('Anmelden', 'Sign in')}</h2><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
      <p>${invite ? T('Bestätige die Anmeldung, dann wirst du deinem Team zugeordnet.', 'Confirm to sign in, then you will be assigned to your team.') : T('Bestätige die Anmeldung bei Freak Fantasy Football.', 'Confirm signing in to Freak Fantasy Football.')}</p>
      <div class="row"><button id="ml-ok">${T('Anmelden', 'Sign in')}</button><button class="sec" id="ml-no" type="button">${T('Abbrechen', 'Cancel')}</button></div><p class="err" id="ml-err"></p></div>`;
    box.querySelector('.x')!.addEventListener('click', finish);
    box.querySelector('#ml-no')!.addEventListener('click', finish);
    const ok = box.querySelector('#ml-ok') as HTMLButtonElement;
    ok.addEventListener('click', async () => {
      ok.disabled = true; box.querySelector('#ml-err')!.textContent = T('Anmelden …', 'Signing in …');
      const r = authMsg(await cloud.verifyLink(link.tokenHash, link.type));
      if (r) { ok.disabled = false; box.querySelector('#ml-err')!.textContent = r; return; }
      finish();
    });
    document.body.appendChild(box);
  });
}

function alertBox(t: string, onClick?: () => void) { const d = document.createElement('div'); d.className = 'ffl-toast'; d.textContent = t; if (onClick) { d.style.cursor = 'pointer'; d.addEventListener('click', () => { d.remove(); onClick(); }); } document.body.appendChild(d); setTimeout(() => d.remove(), onClick ? 12000 : 6000); }

// ---------- Ligaeigenes Scoring: Vorschlag beim Anlegen, später änderbar ----------
interface Ctx {
  b: Suggestion; sc0: Sc; idpN: number; league: boolean; save: (c: LeagueCfg) => Promise<string | undefined>;
  /** gespeicherte Einstellungen, Vorschlag und gewählte Zahl der Duelle, Punktevorschlag für eine Zahl */
  cfg: LeagueCfg; sugN: DuelCount; n: DuelCount; forN: (n: DuelCount) => Suggestion;
  /** Vorschlag an einem simulierten Draft gemessen (Liga ohne gespielte Wochen); Zahl der Teams */
  simulated: boolean; teams: number;
}
const DUELW = (n: number) => [['', ''], ['1 Duell', '1 duel'], ['2 Duelle', '2 duels'], ['3 Duelle', '3 duels']][n][isEn() ? 1 : 0];
/** Auswahl der Duellzahl: der Vorschlag ist markiert, jede Zahl ist wählbar. */
function duelPicker(c: Ctx, n: DuelCount) {
  return `<h3>${T('Zahl der Duelle (Drives)', 'Number of duels (drives)')}</h3>
    <div class="dn">${(DUEL_COUNTS).map(k => `<button type="button" data-dn="${k}" class="${k === n ? 'cur' : ''}">${DUELW(k)}<small>${k === c.sugN ? T('Vorschlag', 'Suggested') : ''}</small></button>`).join('')}</div>
    <p class="note">${T('Die Zahl der Duelle ist nur ein Vorschlag aus euren Kaderplätzen. Jede Liga kann sie selbst wählen. Der Punktevorschlag wird anschließend für die gewählte Zahl berechnet.', 'The number of duels is only a suggestion based on your roster slots. Every league can choose its own. The scoring suggestion is then calculated for the chosen number.')}</p>`;
}
const pickN = (c: Ctx, n: DuelCount): Pick<LeagueCfg, 'duels'> => ({ duels: n === c.sugN ? null : n });
const nf = (x: number, d = 1) => x.toLocaleString(LOC(), { minimumFractionDigits: d, maximumFractionDigits: d });
const half = (x: number) => Math.min(30, Math.max(-10, Math.round(x * 2) / 2));
const lab = (k: string) => statLabel(k, STAT_LABEL[k]);
const WHY = () => T('In jedem Duell verteidigen IDP-Spieler gegen Offense-Spieler. Fair ist ein Duell, wenn die IDP-Seite im Schnitt rund 95 % der Punkte der Offense-Seite holt. Die Offense hat dann im Schnitt einen kleinen Vorsprung, und jeder Verteidiger zählt. Wie viele Punkte jede Seite holt, hängt von der Zahl der Plätze, der Zahl der Manager und dem Scoring ab.', 'In every duel IDP players defend against offensive players. A duel is fair when the IDP side scores about 95 % of the offense side\'s points on average. The offense then has a small edge on average, and every defender matters. How many points each side scores depends on the number of slots, the number of managers and the scoring.');
function modeText(c: Ctx, n: DuelCount = c.b.count) {
  const shape = (m: number) => m === 3 ? T('QB gegen DL, RB+TE gegen LB, WR gegen DB.', 'QB vs DL, RB+TE vs LB, WR vs DB.')
    : T('RB+TE+WR gegen alle IDP. Der QB punktet direkt (volle Punkte und OL-Boost).', 'RB+TE+WR vs all IDP. The QB scores directly (full points plus OL boost).');
  const why = c.sugN === 3 ? T(`Eure Liga hat ${c.idpN} IDP-Starter und Plätze für DL, LB und DB; wir schlagen deshalb 3 Duelle vor.`, `Your league has ${c.idpN} IDP starters and slots for DL, LB and DB; we therefore suggest 3 duels.`)
    : T(`Eure Liga hat ${c.idpN} IDP-Starter, aber nicht für DL, LB und DB je einen Platz; wir schlagen deshalb 1 Duell vor.`, `Your league has ${c.idpN} IDP starters, but not a slot for each of DL, LB and DB; we therefore suggest 1 duel.`);
  const play = n === c.sugN ? T(`Gespielt wird: ${shape(n)}`, `Played: ${shape(n)}`)
    : T(`Eure Liga spielt abweichend mit ${n === 3 ? '3 Duellen' : '1 Duell'}: ${shape(n)}`, `Your league plays with ${DUELW(n)} instead: ${shape(n)}`);
  return `${why} ${play}`;
}
/** Sprachumschaltung in Dialogen: schaltet App und Website um und zeichnet den Dialog neu. */
const langBar = () => `<div class="lgsw"><button type="button" data-lsw="de" class="${isEn() ? '' : 'on'}">DE</button><button type="button" data-lsw="en" class="${isEn() ? 'on' : ''}">EN</button></div>`;
function bindLang(root: ParentNode, repaint: () => void) {
  root.querySelectorAll<HTMLButtonElement>('[data-lsw]').forEach(b => b.addEventListener('click', () => {
    const l = b.dataset.lsw as 'de' | 'en'; setLang(l); (window as any).fflSetLang?.(l); repaint();
  }));
}
function overlay(html: string, wide = false) {
  const box = document.createElement('div'); box.id = 'ffl-acc-p'; box.innerHTML = `<div class="box"${wide ? ' style="width:min(640px,100%)"' : ''}>${html}</div>`; document.body.appendChild(box);
  box.querySelector('.x')?.addEventListener('click', () => box.remove());
  box.addEventListener('click', e => { if (e.target === box && box.querySelector('.x')) box.remove(); });
  return { box, q: (s: string) => box.querySelector(s) as HTMLElement };
}
/** Je Duell Ø Offense : Ø IDP und Anteil am Ziel, für mehrere Scorings nebeneinander. */
function shareTable(b: Suggestion, cols: [string, DuelVal[]][]) {
  return `<table class="bal sh"><thead><tr><th>${T('Duell', 'Duel')}</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}<th>${T('Ziel', 'Target')}</th></tr></thead><tbody>
  ${b.duels.map((d, i) => `<tr><td>${d.label}</td>${cols.map(([, v]) => { const e = b.errors(v)[i], ok = Math.abs(e) <= TOL; return `<td${ok ? '' : ' style="color:#c2410c"'}>${nf(v[i].O)} : ${nf(v[i].I)}<br><small>IDP ${Math.round((v[i].I / v[i].O) * 100)} %</small></td>`; }).join('')}<td>${Math.round(d.ratio * 100)} %</td></tr>`).join('')}
  </tbody></table><p class="note">${T(`Ø Punkte je Team und Woche: Offense : IDP (${esc(b.basis)}). Ziel = IDP-Seite holt rund 95 % der Offense-Punkte, ±10 % gelten als fair.`, `Avg points per team and week: offense : IDP (${esc(tr(b.basis))}). Target = IDP side scores about 95 % of the offense points; ±10 % counts as fair.`)}</p>`;
}
function changeList(c: Ctx, ov: ScoringOverride) {
  const rows = c.b.changes.length ? c.b.changes : [];
  if (ov !== c.b.scoring) return '';
  return `<ul class="chg">${rows.map(x => `<li><span>${lab(x.key)}${x.scope === 'all' ? '' : ` <small>${T('nur', 'only')} ${x.scope}</small>`}</span><b>${nf(x.from)} → ${nf(x.to)}</b></li>`).join('')}</ul>`;
}
/** Eine Zeile der Scoring-Tabelle: Stat (ligaweit oder nur eine IDP-Position), Sleeper-Wert, Schrittweite. */
interface SRow { key: string; scope: 'all' | 'DL' | 'LB' | 'DB'; sleeper: number; step: number }
const STEP = (k: string) => (k === 'pass_cmp' ? 0.1 : 0.5);
const r1 = (x: number) => Math.round(x * 10) / 10;
/** Zeilen: alle IDP-Werte der Liga, die Offense-Stellschrauben und alles, was der Vorschlag ändert. */
function scoringRows(c: Ctx, b: Suggestion): SRow[] {
  const sv = (k: string) => (k === 'fd' ? fdBonus(null) : c.sc0[k] ?? 0);
  const keys = [...ADJ_IDP, ...BONUS_IDP].filter(k => sv(k));
  for (const k of ['rec', 'fd', 'pass_td', 'pass_cmp']) keys.push(k);
  for (const x of b.changes) if (x.scope === 'all' && !keys.includes(x.key)) keys.push(x.key);
  const rows: SRow[] = keys.map(k => ({ key: k, scope: 'all', sleeper: sv(k), step: STEP(k) }));
  for (const x of b.changes) if (x.scope !== 'all') rows.push({ key: x.key, scope: x.scope as SRow['scope'], sleeper: sv(x.key), step: STEP(x.key) });
  return rows;
}
/** Werte eines Scorings je Zeile (Positionswert vor ligaweitem Wert vor Sleeper). */
function rowValue(r: SRow, ov: ScoringOverride | null): number {
  const k = r.key === 'fd' ? 'rush_fd' : r.key;
  if (r.scope !== 'all' && ov?.[r.scope]?.[k] != null) return ov[r.scope]![k];
  if (ov?.all?.[k] != null) return ov.all[k];
  return r.sleeper;
}
/** Zusätzliche Zeilen für alles, was ein Scoring über die Grundzeilen hinaus ändert. */
function extraRows(c: Ctx, rows: SRow[], ov: ScoringOverride | null): SRow[] {
  const out = [...rows], has = (k: string, sc: SRow['scope']) => out.some(r => r.key === k && r.scope === sc);
  for (const [k] of Object.entries(ov?.all || {})) { const kk = k === 'rush_fd' || k === 'rec_fd' ? 'fd' : k; if (!has(kk, 'all')) out.push({ key: kk, scope: 'all', sleeper: kk === 'fd' ? fdBonus(null) : c.sc0[k] ?? 0, step: fieldStep(k) }); }
  for (const g of ['DL', 'LB', 'DB'] as const) for (const k of Object.keys(ov?.[g] || {})) if (!has(k, g)) out.push({ key: k, scope: g, sleeper: c.sc0[k] ?? 0, step: fieldStep(k) });
  return out;
}
const anyLabel = (k: string) => (STAT_LABEL[k] || k === 'fd' ? lab(k) : fieldLabel(k));

/**
 * Fenster „Eigene Werte“: alle Scoring-Felder von Sleeper in Reitern. Beim Schließen (× oder „Fertig“) gelten die
 * Werte und die Einrichtung zeigt das Verhältnis der Duelle damit.
 */
function customEditor(c: Ctx, start: ScoringOverride, done: (ov: ScoringOverride) => void) {
  const cats = categories(Object.keys(c.sc0));
  const sv = (k: string) => c.sc0[k] ?? 0;
  // Ausgangswert in Freak FF: Freak-Regel (Kicker, Team-Defense, Fumble …), sonst der Sleeper-Wert
  const base = (k: string) => freakDefault(k, c.sc0) ?? sv(k);
  const allV: Record<string, number> = { ...(start.all || {}) };
  let fd = fdBonus(start); delete allV.rush_fd; delete allV.rec_fd;
  const pos: Record<'DL' | 'LB' | 'DB', Record<string, number>> = { DL: { ...(start.DL || {}) }, LB: { ...(start.LB || {}) }, DB: { ...(start.DB || {}) } };
  const cur = (k: string) => allV[k] ?? base(k);
  let tab = cats[0].id;
  const box = document.createElement('div'); box.id = 'ffl-acc-p'; box.className = 'ffl-ed2'; document.body.appendChild(box);
  const snap = (k: string, v: number) => { const st = fieldStep(k); return Math.min(50, Math.max(-50, Math.round(Math.round(v / st) * st * 100) / 100)); };
  const result = (): ScoringOverride => {
    const ov: ScoringOverride = {};
    for (const [k, v] of Object.entries(allV)) if (v !== base(k)) (ov.all ||= {})[k] = v;
    if (fd !== fdBonus(null)) { (ov.all ||= {}).rush_fd = fd; ov.all.rec_fd = fd; }
    for (const g of ['DL', 'LB', 'DB'] as const) for (const [k, v] of Object.entries(pos[g])) if (v !== cur(k)) (ov[g] ||= {})[k] = v;
    return ov;
  };
  const finish = () => { box.remove(); done(result()); };
  const paint = () => {
    const ct = cats.find(x => x.id === tab)!, idp = tab === 'idp';
    const nChg = Object.keys(result().all || {}).length + (['DL', 'LB', 'DB'] as const).reduce((a, g) => a + Object.keys(result()[g] || {}).length, 0);
    // Texteingabe statt Zahlenfeld: die Zahlentastatur am iPhone hat kein Minus; ± dreht das Vorzeichen um
    const inp = (k: string, g: string, v: number | undefined, ph = '') => `<span class="pmw">${g === 'all' ? `<button type="button" class="pm" data-pm="${k}" aria-label="${T('Vorzeichen umdrehen', 'Flip sign')}">±</button>` : ''}<input type="text" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-k="${k}" data-g="${g}" value="${v ?? ''}" placeholder="${ph}"></span>`;
    const row = (f: { key: string; label: string; fixed?: string }) => {
      const chg = !f.fixed && cur(f.key) !== base(f.key), fr = freakDefault(f.key, c.sc0) !== undefined;
      if (f.fixed) return `<tr class="fx"><td>${esc(f.label)}</td><td>${nf(sv(f.key), 2)}</td><td colspan="${idp ? 4 : 1}"><small>${esc(f.fixed)}</small></td></tr>`;
      return `<tr${chg ? ' class="chg"' : ''}><td>${esc(f.label)}${fr ? ` <small>${T('Freak-Standard', 'Freak default')} ${nf(base(f.key), 2)}</small>` : ''}</td><td>${nf(sv(f.key), 2)}</td><td>${inp(f.key, 'all', cur(f.key))}</td>${idp ? (['DL', 'LB', 'DB'] as const).map(g => `<td>${f.key.startsWith('idp_') ? inp(f.key, g, pos[g][f.key], '=') : ''}</td>`).join('') : ''}</tr>`;
    };
    box.innerHTML = `<div class="box" style="width:min(680px,100%)"><div class="hd2"><h2>${T('Eigene Werte', 'Custom values')}</h2>${langBar()}<button class="x" aria-label="${T('Fertig', 'Done')}">×</button></div>
      <p class="note">${T('Alle Scoring-Felder von Sleeper. „Sleeper“ = Wert eurer Liga bei Sleeper, daneben der Wert in Freak FF. Wo Freak FF eine eigene Regel hat, steht dort der Freak-Standard.', 'All Sleeper scoring fields. “Sleeper” = your league\'s value on Sleeper, next to it the value in Freak FF. Where Freak FF has its own rule, it starts from the Freak default.')} <b>${T(`${nChg} Abweichungen`, `${nChg} changes`)}</b></p>
      <div class="tabs">${cats.map(x => `<button type="button" data-tab="${x.id}" class="${x.id === tab ? 'cur' : ''}">${x.label()}</button>`).join('')}</div>
      ${ct.note ? `<p class="note">${esc(ct.note())}</p>` : ''}
      <div class="scroll"><table class="bal ed"><thead><tr><th>Stat</th><th>Sleeper</th><th>${idp ? T('Alle', 'All') : 'Freak FF'}</th>${idp ? '<th>DL</th><th>LB</th><th>DB</th>' : ''}</tr></thead><tbody>
      ${ct.fields.map(row).join('')}
      ${tab === 'misc' ? `<tr${fd !== fdBonus(null) ? ' class="chg"' : ''}><td>${lab('fd')} <small>${T('Freak-Regel', 'Freak rule')}</small></td><td>–</td><td><span class="pmw"><input type="text" inputmode="decimal" autocomplete="off" data-fd value="${fd}" aria-label="First Down"></span></td></tr>` : ''}
      </tbody></table></div>
      <div class="row" style="flex-wrap:wrap"><button id="ce-done">${T('Fertig – Verhältnis ansehen', 'Done – show the effect')}</button><button class="sec" id="ce-reset">${T('Reiter auf Sleeper zurücksetzen', 'Reset tab to Sleeper')}</button></div></div>`;
    box.querySelector('.x')!.addEventListener('click', finish);
    box.querySelector('#ce-done')!.addEventListener('click', finish);
    bindLang(box, paint);
    box.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(x => x.addEventListener('click', () => { tab = x.dataset.tab!; paint(); }));
    box.querySelector('#ce-reset')!.addEventListener('click', () => { for (const f of ct.fields) { delete allV[f.key]; for (const g of ['DL', 'LB', 'DB'] as const) delete pos[g][f.key]; } if (tab === 'misc') fd = fdBonus(null); paint(); });
    box.querySelector<HTMLInputElement>('[data-fd]')?.addEventListener('change', e => { const v = Number((e.target as HTMLInputElement).value.trim().replace(',', '.')); if (Number.isFinite(v) && v >= 0 && v <= 5) fd = Math.round(v * 10) / 10; setTimeout(paint); });
    box.querySelectorAll<HTMLButtonElement>('[data-pm]').forEach(bt => bt.addEventListener('click', () => { const k = bt.dataset.pm!; allV[k] = snap(k, -cur(k)); paint(); }));
    box.querySelectorAll<HTMLInputElement>('input[data-k]').forEach(i => i.addEventListener('change', () => {
      const k = i.dataset.k!, g = i.dataset.g!, raw = i.value.trim().replace(',', '.').replace(/[−–]/g, '-');
      const v = Number(raw), ok = raw !== '' && Number.isFinite(v);  // ungültige Eingabe: alter Wert bleibt
      if (g === 'all') { if (raw === '') delete allV[k]; else if (ok) allV[k] = snap(k, v); }
      else { const P = pos[g as 'DL' | 'LB' | 'DB']; if (raw === '') delete P[k]; else if (ok) P[k] = snap(k, v); }
      setTimeout(paint);  // nicht mitten im Eingabe-Ereignis neu zeichnen
    }));
  };
  paint();
}
/**
 * Einmal beim ersten Anlegen der Liga (Kommissar nach dem Aktivieren): erst die Zahl der Duelle, dann das Scoring.
 * Die Tabelle zeigt jeden Wert mit Sleeper-Wert und neuem Wert; gewählt wird ausdrücklich zwischen Vorschlag,
 * Sleeper-Scoring und eigenen Werten (Fenster mit allen Feldern), gespeichert erst nach einer Bestätigung.
 */
function setupDialog(c: Ctx) {
  const { box, q } = overlay('<div id="su-body"></div>', true);
  let n = c.n, mode: 'sug' | 'sleeper' | 'own' = 'sug', own: ScoringOverride | null = null, confirm = false;
  const paint = () => {
    const b = c.forN(n), nch = b.needed ? b.changes.length : 0;
    const ov: ScoringOverride = mode === 'sug' ? b.scoring : mode === 'sleeper' ? {} : (own ||= JSON.parse(JSON.stringify(b.scoring)));
    const rows = extraRows(c, scoringRows(c, b), ov), vals = rows.map(r => rowValue(r, ov));
    const empty = !Object.keys(ov).some(g => Object.keys((ov as any)[g] || {}).length);
    const ev = b.evaluate(empty ? null : ov);
    const diffRows = rows.filter((r, i) => vals[i] !== r.sleeper);
    const fdef = (k: string) => (k === 'fd' ? undefined : freakDefault(k, c.sc0));
    const label = (r: SRow) => `${anyLabel(r.key)}${r.scope === 'all' ? '' : ` <small>${T('nur', 'only')} ${r.scope}</small>`}${r.key === 'fd' ? ` <small>${T('Freak-Regel, Standard 0,5', 'Freak rule, default 0.5')}</small>` : fdef(r.key) !== undefined ? ` <small>${T('Freak-Standard', 'Freak default')} ${nf(fdef(r.key)!, 2)}</small>` : ''}`;
    const modeTxt = { sug: T('Fairer Vorschlag', 'Fair suggestion'), sleeper: T('Sleeper-Scoring unverändert', 'Keep Sleeper scoring'), own: T('Eigene Werte', 'Custom values') };
    q('#su-body').innerHTML = `<div class="hd2"><h2>${T('Scoring für eure Liga', 'Scoring for your league')}</h2>${langBar()}</div>
    ${confirm ? `<p>${T('Bitte prüfen und bestätigen. <b>Danach stehen Duelle und Scoring fest</b> – ändern geht nur, wenn die Liga entfernt und neu eingerichtet wird.', 'Please check and confirm. <b>The duels and scoring are then fixed</b> – they can only be changed by removing the league and setting it up again.')}</p>
      <ul class="chg"><li><span>${T('Duelle', 'Duels')}</span><b>${DUELW(n)}</b></li><li><span>${T('Scoring', 'Scoring')}</span><b>${modeTxt[mode]}</b></li><li><span>${T('Abweichungen von Sleeper', 'Changes from Sleeper')}</span><b>${diffRows.length}</b></li></ul>
      ${diffRows.length ? `<ul class="chg">${rows.map((r, i) => vals[i] !== r.sleeper ? `<li><span>${label(r)}</span><b>${r.key === 'fd' ? '' : `${nf(r.sleeper, 2)} → `}${nf(vals[i], 2)}</b></li>` : '').join('')}</ul>` : ''}
      <div class="row" style="flex-wrap:wrap"><button id="su-fix">${T('Endgültig festlegen', 'Confirm and lock')}</button><button class="sec" id="su-back">${T('Zurück', 'Back')}</button></div>`
    : `<p>${WHY()}</p><p>${modeText(c, n)}</p>${duelPicker(c, n)}
    <h3>${T('Scoring', 'Scoring')}</h3>
    <p>${c.simulated ? T(`Noch keine gespielten Wochen in eurer Liga: Gemessen wird an einem simulierten Draft – die besten Spieler der bisherigen Saison, reihum auf die Kaderplätze aller ${c.teams} Teams verteilt (${esc(b.basis)}).`, `No games played in your league yet: measured with a simulated draft – this season's best players, spread snake-style across the roster slots of all ${c.teams} teams (${esc(tr(b.basis))}).`) + ' ' : ''}${nch ? T(`Mit dem Sleeper-Scoring eurer Liga wären die Duelle unausgeglichen. Der faire Vorschlag ändert <b>${nch === 1 ? 'einen Wert' : `${nch} Werte`}</b>.`, `With your league's Sleeper scoring the duels would be unbalanced. The fair suggestion changes <b>${nch === 1 ? 'one value' : `${nch} values`}</b>.`) : T('Mit dem Sleeper-Scoring eurer Liga sind die Duelle schon ausgeglichen.', 'With your league\'s Sleeper scoring the duels are already balanced.')}</p>
    <div class="dn dn3">${(['sug', 'sleeper', 'own'] as const).map(m => `<button type="button" data-md="${m}" class="${m === mode ? 'cur' : ''}">${modeTxt[m]}</button>`).join('')}</div>
    ${mode === 'own' ? `<div class="row" style="margin:0 0 8px"><button type="button" id="su-edit">${T('Eigene Werte bearbeiten (alle Felder)', 'Edit custom values (all fields)')}</button></div>` : ''}
    <div class="scroll"><table class="bal ed"><thead><tr><th>Stat</th><th>Sleeper</th><th>Freak FF</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr><td>${label(r)}</td><td>${r.key === 'fd' ? '–' : nf(r.sleeper, r.step < 0.1 ? 2 : 1)}</td><td><b${vals[i] !== r.sleeper ? ' class="chg"' : ''}>${nf(vals[i], r.step < 0.1 ? 2 : 1)}</b></td></tr>`).join('')}
    </tbody></table></div>
    <p class="note">${T('„Sleeper“ = euer Scoring bei Sleeper, „Freak FF“ = so wird in der App gezählt. Geänderte Werte sind rot. Alles, was hier nicht steht, bleibt wie bei Sleeper.', '“Sleeper” = your scoring on Sleeper, “Freak FF” = how the app counts. Changed values are red. Everything not listed stays as on Sleeper.')}</p>
    <h3>${T('So wirken die Werte', 'The effect')}</h3>${shareTable(b, [[T('Sleeper', 'Sleeper'), b.before], [modeTxt[mode], ev]])}
    <p class="note">${T('Es gilt für alle Teams der Liga.', 'It applies to all teams in the league.')}</p>
    <div class="row"><button id="su-next">${T('Weiter zur Bestätigung', 'Continue to confirm')}</button></div>`}
    <p class="err" id="su-err"></p>`;
    bindLang(q('#su-body'), paint);
    const edit = () => customEditor(c, own || {}, o => { own = o; paint(); });
    box.querySelectorAll<HTMLButtonElement>('[data-dn]').forEach(x => x.addEventListener('click', () => { n = +x.dataset.dn! as DuelCount; own = null; paint(); }));
    box.querySelectorAll<HTMLButtonElement>('[data-md]').forEach(x => x.addEventListener('click', () => { const was = mode; mode = x.dataset.md as typeof mode; paint(); if (mode === 'own' && was !== 'own') edit(); }));
    q('#su-edit')?.addEventListener('click', edit);
    q('#su-next')?.addEventListener('click', () => { confirm = true; paint(); q('#su-body').scrollIntoView(); });
    q('#su-back')?.addEventListener('click', () => { confirm = false; paint(); });
    q('#su-fix')?.addEventListener('click', async () => {
      const e = await c.save({ scoringDecided: true, scoringOverride: empty ? null : ov, ...pickN(c, n) }); if (e) { q('#su-err').textContent = e; return; } reloadFresh();
    });
  };
  paint();
}
/** Liga entfernen (nur Kommissar): löscht Liga samt Mitgliedern, Aufstellungen, Duellen und Scoring; danach neu aktivierbar. */
function removeLeague(cloud: Cloud) {
  const { box, q } = overlay(`<div class="hd2"><h2>${T('Liga entfernen', 'Remove league')}</h2><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
    <p>${T('Die Liga wird aus der App entfernt: Mitglieder, Einladungen, gespeicherte Aufstellungen, OL-Wahl, Duelle und Scoring werden gelöscht. Danach kannst du sie neu aktivieren und Duelle und Scoring neu festlegen.', 'The league is removed from the app: members, invites, saved lineups, OL picks, duels and scoring are deleted. Afterwards you can activate it again and set the duels and scoring anew.')}</p>
    <div class="row" style="flex-wrap:wrap"><button id="rl-ok">${T('Endgültig entfernen', 'Remove permanently')}</button><button class="sec" id="rl-no">${T('Abbrechen', 'Cancel')}</button></div>
    <p class="err" id="rl-err"></p>`);
  q('#rl-no').addEventListener('click', () => box.remove());
  q('#rl-ok').addEventListener('click', async () => { const e = await cloud.deleteLeague(); if (e) { q('#rl-err').textContent = e; return; } reloadFresh(); });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => (leagueId ? run() : startScreen()));
else leagueId ? run() : startScreen();
void rejectFiles;
