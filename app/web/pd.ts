/**
 * Spielerdatenbank im Reiter „Spieler“: alle NFL-Spieler durchsuchen, filtern und nach jeder Statistik sortieren.
 * Zustand (Suche, Filter, Sortierung, Position in der Liste) bleibt beim Öffnen eines Profils und zurück erhalten.
 */
import { T, LOC } from './i18n.js';
import { PST, keyLine, sc as sum, type Col } from './own.stats.js';
import { GRPS, GMAP, PCOL, norm, seg, bindSeg, css, toast } from './own.js';
import { NFL, scoreFor, fillNext } from './next.js';
import { pts } from '../src/scoring.js';
export interface PdCtx { json: (p: string) => Promise<any | null>; league: any; override: any; rosters: any[]; teamName: (rid: number) => string; me: () => number | null }
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const nf = (x: number, d = 1) => x.toLocaleString(LOC(), { minimumFractionDigits: d, maximumFractionDigits: d });
interface Row { id: string; n: string; g: string; t: string; s: Record<string, number>; gp: number; p: number; own: number | null; age: number; q: string; sub: string }
const all = (k: string, key: string, de: string, en: string): Col => ({ k, de, en, v: s => sum(key, s), f: s => nf(sum(key, s), 0), pg: key });
/** ohne gewählte Position: Werte, die über Positionen hinweg vergleichbar sind */
const ALL: Col[] = [all('TD', 'pass_td+rush_td+rec_td+idp_def_td', 'Touchdowns', 'Touchdowns'), all('Yds', 'rush_yd+rec_yd', 'Yards aus Lauf und Fang', 'Rushing + receiving yards'), all('PaYd', 'pass_yd', 'Passing-Yards', 'Passing yards'), all('Tgt', 'rec_tgt', 'Targets', 'Targets'), all('Rec', 'rec', 'Gefangene Pässe', 'Receptions'), all('Tkl', 'idp_tkl_solo+idp_tkl_ast', 'Tackles', 'Tackles'), all('Sack', 'idp_sack', 'Sacks', 'Sacks'), all('INT', 'idp_int', 'Interceptions (Defense)', 'Interceptions (defense)')];
const st = { q: '', pos: '', sort: 'pts', per: 'tot', own: 'all', y: 0, n: 40, scroll: 0 };
export function playerDb(C: PdCtx) {
  const sc = scoreFor(C.league, C.override), grp = (p: any) => { const x = (p?.fantasy_positions || [])[0] || p?.position || ''; return GMAP[x] || x; };
  const owner = new Map<string, number>(); for (const r of C.rosters || []) for (const id of r.players || []) owner.set(id, r.roster_id);
  const cache = new Map<number, Promise<Row[] | null>>(); let cur = 0, box: HTMLElement | null = null;
  const load = (y: number) => { if (!cache.has(y)) cache.set(y, (async () => {
    const [P, S] = await Promise.all([C.json('players'), C.json(`season_${y}`)]); if (!P || !S) { cache.delete(y); return null; } const out: Row[] = [];
    for (const id in P) { const p = P[id], g = grp(p), s = S[id]; if (!PST[g] || (!(s?.gp > 0) && !(p.active && p.team))) continue; const n = p.full_name || [p.first_name, p.last_name].filter(Boolean).join(' ') || NFL[id] || id;
      out.push({ id, n, g, t: p.team || '', s: s || {}, gp: s?.gp || 0, p: s?.gp ? pts(s, sc(g)) : 0, own: owner.get(id) ?? null, age: p.age || 99, q: ' ' + norm(`${n} ${p.team || ''} ${NFL[p.team] || ''} ${g}`), sub: p.injury_status || '' }); }
    return out; })().catch(() => { cache.delete(y); return null; })); return cache.get(y)!; };
  const cols = () => (st.pos ? PST[st.pos] : ALL), col = () => cols().find(c => c.k === st.sort);
  const value = (r: Row) => { const c = col(), d = st.per === 'pg' ? Math.max(1, r.gp) : 1; return st.sort === 'age' ? -r.age : c ? c.v(r.s) / (c.rel ? 1 : d) : r.p / d; };
  const shown = (r: Row) => { const c = col(); if (st.sort === 'age') return [r.age < 99 ? String(r.age) : '–', T('Jahre', 'years')]; if (!r.gp) return ['–', c ? c.k : T('Punkte', 'points')]; const pg = st.per === 'pg' && !c?.rel; return [c ? (pg ? nf(c.v(r.s) / r.gp) : c.f(r.s)) : nf(value(r)), `${c ? c.k : T('Punkte', 'points')}${pg ? T(' je Sp.', ' /game') : ''}`]; };
  const list = (R: Row[]) => {
    const q = norm(st.q).split(/\s+/).filter(Boolean), me = C.me(), max = R.reduce((a, r) => Math.max(a, r.gp), 0), min = st.per === 'pg' && !q.length ? Math.min(4, Math.ceil(max / 3)) : 0;
    const l = R.filter(r => (!st.pos || r.g === st.pos) && (st.own === 'all' || (st.own === 'free' ? r.own == null : r.own === me && me != null)) && (q.length ? q.every(w => r.q.includes(' ' + w)) : r.gp > 0) && r.gp >= min).map(r => [r, value(r)] as [Row, number]).sort((a, b) => b[1] - a[1] || b[0].p - a[0].p || a[0].n.localeCompare(b[0].n));
    const on = st.q || st.pos || st.own !== 'all';
    return `<p class="ow-m" aria-live="polite">${l.length.toLocaleString(LOC())} ${T('Spieler', 'players')}${min ? T(` · ab ${min} Spielen`, ` · ${min}+ games`) : ''}${on ? ` · <button type="button" class="pd-r" data-pd="reset">${T('Filter zurücksetzen', 'Reset filters')}</button>` : ''}</p>` + (l.length ? `<div class="ow-l">${l.slice(0, st.n).map(([r], i) => { const [v, u] = shown(r), k = r.gp ? keyLine(r.g, r.s) : T(`keine Spiele ${st.y}`, `no games in ${st.y}`);
      const inner = `<span class="pd-n">${i + 1}</span><span class="ow-p" style="--pc:${PCOL[r.g]}">${r.g}</span><span class="nm"><b>${esc(r.n)}</b><small>${esc(r.t || T('ohne Team', 'no team'))} · ${r.own == null ? `<span class="pd-f">${T('frei', 'free')}</span>` : esc(C.teamName(r.own))}${r.gp ? ` · ${r.gp} ${T('Sp.', 'G')}` : ''}</small><small class="k">${k}</small></span><span class="v">${v}<small>${esc(u)}</small></span>`;
      return r.g === 'DEF' ? `<div class="ow-r pd">${inner}</div>` : `<button type="button" class="ow-r pd" data-pid="${esc(r.id)}">${inner}</button>`; }).join('')}</div>${l.length > st.n ? `<button type="button" class="ow-b sec w" data-pd="more">${T('Mehr laden', 'Load more')} (${st.n} ${T('von', 'of')} ${l.length.toLocaleString(LOC())})</button>` : ''}` : `<div class="ow-c"><b>${T('Kein Spieler passt zu diesen Filtern.', 'No player matches these filters.')}</b><p class="ow-m">${T('Prüfe die Schreibweise oder setze die Filter zurück.', 'Check the spelling or reset the filters.')}</p></div>`);
  };
  const paint = async (keep = false) => {
    const el = box; if (!el) return; if (!st.y) { const s = await C.json('state'); st.y = +(s?.season || C.league.season); cur = st.y; } if (!cur) cur = +C.league.season;
    if (!cols().some(c => c.k === st.sort) && !['pts', 'age'].includes(st.sort)) st.sort = 'pts';
    const o = (v: string, t: string) => `<option value="${esc(v)}"${st.sort === v ? ' selected' : ''}>${esc(t)}</option>`, me = C.me();
    el.innerHTML = `<div class="ow-x2"><label class="ow-f"><span>${T('Name oder NFL-Team', 'Name or NFL team')}</span><input type="search" data-pq value="${esc(st.q)}" autocomplete="off" enterkeyhint="search"></label><label class="ow-f"><span>${T('Sortieren nach', 'Sort by')}</span><select data-ps>${o('pts', T('Fantasy-Punkte', 'Fantasy points'))}${cols().map(c => o(c.k, T(c.de, c.en))).join('')}${o('age', T('Alter, jung zuerst', 'Age, young first'))}</select></label></div>
      <div class="ow-ch" role="group" aria-label="Position">${['', ...GRPS].map(g => `<button type="button" data-pg="${g}" aria-pressed="${st.pos === g}">${g || T('Alle', 'All')}</button>`).join('')}</div>
      <div class="pd-s">${seg('pown', st.own, [['all', T('Alle', 'All')], ['free', T('Freie', 'Free')], ...(me != null ? [['mine', T('Meine', 'Mine')] as [string, string]] : [])])}${seg('pper', st.per, [['tot', T('Gesamt', 'Total')], ['pg', T('Je Spiel', 'Per game')]])}<label class="ow-f"><span class="pd-h">${T('Saison', 'Season')}</span><select data-py aria-label="${T('Saison', 'Season')}">${[0, 1, 2, 3].map(i => `<option${st.y === cur - i ? ' selected' : ''}>${cur - i}</option>`).join('')}</select></label></div>
      <div data-pl><p class="ow-m" role="status">${T('Spieler werden geladen …', 'Loading players …')}</p></div>`;
    bindSeg(el, (n, v) => { if (n === 'pown') st.own = v; else st.per = v; st.n = 40; void fill(); }); await fill(); if (keep && st.scroll) scrollTo(0, st.scroll);
  };
  const fill = async () => { const el = box?.querySelector('[data-pl]') as HTMLElement | null, y = st.y; if (!el) return; const R = await load(y); if (!el.isConnected || y !== st.y) return; el.innerHTML = R ? list(R) : `<div class="ow-c"><b>${T('Die Spieler konnten nicht geladen werden.', 'Players could not be loaded.')}</b><p class="ow-m">${T('Prüfe deine Verbindung.', 'Check your connection.')}</p><button type="button" class="ow-b sec" data-pd="again">${T('Erneut versuchen', 'Try again')}</button></div>`; };
  /** Wochenwerte für Spieler ohne Einträge im Liga-Datensatz nachladen (Form wie opp.json: [Woche, Punkte], Einzelwerte) */
  const prep = async (r: Row) => {
    const s = await C.json('state'), d = await fetch(`https://api.sleeper.com/stats/nfl/player/${r.id}?season_type=regular&season=${s?.season || cur}&grouping=week`).then(x => (x.ok ? x.json() : null)).catch(() => null); if (!d) return null; const S = sc(r.g), w: [number, number][] = [], x: Record<string, any[]> = {};
    for (const i in d) { const a = d[i]?.stats; if (!(a?.gp > 0)) continue; w.push([+i, Math.round(pts(a, S) * 10) / 10]); x[i] = Object.keys(a).filter(k => S[k] && a[k]).map(k => [k, a[k], Math.round(a[k] * S[k] * 100) / 100]); }
    return { p: r.g, t: r.t, w, x };
  };
  return {
    mount(el: HTMLElement, open: (n: string, pre: any, g: string) => void, known: (n: string) => boolean) {
      if (el.dataset.on) return; el.dataset.on = '1'; css(); pcss(); box = el;
      el.addEventListener('input', e => { const i = e.target as HTMLInputElement; if (i.matches('[data-pq]')) { st.q = i.value; st.n = 40; void fill(); } });
      el.addEventListener('change', e => { const i = e.target as HTMLSelectElement; if (i.matches('[data-ps]')) { st.sort = i.value; st.n = 40; void fill(); } if (i.matches('[data-py]')) { st.y = +i.value; st.n = 40; void fill(); } });
      el.addEventListener('click', async e => {
        const t = e.target as HTMLElement, g = (t.closest('[data-pg]') as HTMLElement | null)?.dataset.pg, a = (t.closest('[data-pd]') as HTMLElement | null)?.dataset.pd, b = t.closest('[data-pid]') as HTMLButtonElement | null;
        if (g !== undefined) { st.pos = g; st.n = 40; const x = (el.querySelector('.ow-ch') as HTMLElement).scrollLeft; await paint(); (el.querySelector('.ow-ch') as HTMLElement).scrollLeft = x; }
        if (a === 'more') { st.n += 40; void fill(); } if (a === 'again') void fill(); if (a === 'reset') { Object.assign(st, { q: '', pos: '', own: 'all', n: 40 }); void paint(); }
        if (b) { const r = (await load(st.y))?.find(x => x.id === b.dataset.pid); if (!r) return; st.scroll = scrollY; let pre = null; if (!known(r.n)) { b.setAttribute('aria-busy', 'true'); pre = await prep(r); if (!pre) { b.removeAttribute('aria-busy'); return toast(T('Das Profil konnte nicht geladen werden. Bitte noch einmal versuchen.', 'The profile could not be loaded. Please try again.')); } } open(r.n, pre, r.g); }
      });
      void paint(true);
    },
    next(el: HTMLElement, team: string, g: string) { fillNext(el, team, GMAP[g] || g, sc(GMAP[g] || g)); },
  };
}
function pcss() {
  if (document.getElementById('pd-css')) return; const s = document.createElement('style'); s.id = 'pd-css';
  s.textContent = `#pdb{font:15px/1.4 Inter,system-ui,sans-serif;color:var(--k-ink,#13161b)}#pdb *{box-sizing:border-box}#pdb .ow-f{margin:0 0 8px}#pdb .ow-ch{margin:0;padding-left:0;padding-right:0}#pdb .ow-ch button{min-width:40px}
#pdb .pd-s{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) auto;gap:8px;align-items:end;margin-bottom:6px}#pdb .pd-s .ow-f{margin:0}#pdb .pd-s select{min-height:44px;width:auto}#pdb .pd-h{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#pdb .ow-r.pd{grid-template-columns:22px 40px minmax(0,1fr) auto;gap:8px;padding-left:6px}#pdb .ow-r.pd{padding-right:12px}#pdb .pd-n{text-align:right;color:var(--k-mute,#5f6672);font:600 12px Inter,sans-serif;font-variant-numeric:tabular-nums}#pdb .pd-f{color:var(--k-def,#0b7a6e);font-weight:700}#pdb .pd-r{border:0;background:none;color:#e0142a;font:700 13px Inter,sans-serif;text-decoration:underline;padding:8px 4px;cursor:pointer;min-height:0;width:auto}#pdb [aria-busy=true]{opacity:.5}#pdb .ow-m{margin:4px 0 6px}
@media(max-width:560px){#pdb{font-size:14px}#pdb .ow-r.pd{grid-template-columns:20px 32px minmax(0,1fr) auto;gap:6px}#pdb .ow-ch{padding:3px 0 7px}#pdb .pd-s{gap:5px}#pdb .pd-s select{min-height:38px;padding:4px 6px}#pdb .pd-s .ow-sg{gap:3px}#pdb .pd-s .ow-sg button{padding:3px 2px;font-size:12px}}`;
  document.head.appendChild(s);
}
