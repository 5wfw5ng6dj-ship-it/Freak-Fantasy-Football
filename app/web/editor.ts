/**
 * Aufstellungs-Editor im Playbook-Look: Spieler per Drag & Drop (oder Antippen) von der Bank auf die
 * Kaderplätze ziehen, dazu die OL-Wahl als ganze Line oder bis zu fünf einzelne OL-Spieler.
 * Gespeichert wird vorerst nur im Browser; mit Datenbank-Anbindung wandert das in save_lineup/save_ol_pick.
 */
import { normProj, pts, scoringWith, defWeights, type Sc } from '../src/scoring.js';
import { slotOk, validateLineup, type Lineups } from '../src/lineup.js';
import { optimize, type Group, type OptInput } from '../src/optimize.js';
import { olPlayers, validateOLPick, OL_SLOTS, OL_SLOT_NAME, OL_PLAYERS_ENABLED, type OLPick, type OLPlayer } from '../src/olpick.js';
import type { Source } from '../src/source.js';
import { T, LOC, trList } from './i18n.js';

export interface LocalStore { lineups: Lineups; ol: Record<string, Record<string, OLPick>> }
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const f1 = (x: number) => x.toLocaleString(LOC(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const f2 = (x: number) => x.toLocaleString(LOC(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const short = (n: string) => { const p = String(n).replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/, '').split(' '); return p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : n; };
const OFFC = '#ff1a2e', DEFC = '#14b3a1', W = 360, H = 440, S = 214;
const GROUP: Record<string, string> = { QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', K: 'K', DEF: 'DEF', DL: 'DL', DE: 'DL', DT: 'DL', NT: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', DB: 'DB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB' };
const GORDER = ['QB', 'RB', 'WR', 'TE', 'K', 'DL', 'LB', 'DB', 'DEF'];
const OFFSLOTS = new Set(['QB', 'RB', 'WR', 'TE', 'FLEX', 'SUPER_FLEX', 'WRRB_FLEX', 'REC_FLEX', 'K']);
/** Kaderplatz in der Beschriftung: zeigt, ob ein Spieler auf RB, WR, Flex oder im IDP-Flex steht */
const SPOT: Record<string, string> = { FLEX: 'FLEX', SUPER_FLEX: 'SF', WRRB_FLEX: 'W/R FLEX', REC_FLEX: 'W/T FLEX', IDP_FLEX: 'IDP' };
const LABEL: Record<string, string> = { FLEX: 'Flex', SUPER_FLEX: 'SF', WRRB_FLEX: 'W/R', REC_FLEX: 'W/T', IDP_FLEX: 'IDP', DEF: 'DEF' };

/** Ein Platz im Spielzug: Koordinate, Kennbuchstabe der Defense, Laufweg und maximale Beschriftungsbreite */
interface Spot { x: number; y: number; mark?: string; route?: 'go' | 'seam' | null; lw: number }

/**
 * Playbook-Diagramm mit festen Plätzen: Jeder Kaderplatz hat immer denselben Punkt, wer auch dort steht (keine Sprünge beim Tauschen).
 * Offense: X links an der Line, Y-TE neben dem Right Tackle, zweiter TE neben dem Left Tackle, Slots und Z abgesetzt,
 * QB unter Center, Tailback dahinter, zweiter Back versetzt. Defense 4-3 gegenüber: E T T E vor der O-Line, W M S dahinter,
 * Corner gegenüber X und Z, Nickel gegenüber dem Slot, Safeties tief. Die Abstände sind so gewählt, dass jede Beschriftung
 * (Breite lw) direkt unter bzw. über ihrem Kreis steht, ohne etwas zu überdecken.
 */
function formation(slots: string[]): Spot[] {
  const O: Record<string, Spot> = {
    X: { x: 30, y: S + 14, route: 'go', lw: 46 }, Y: { x: 250, y: S + 14, route: 'seam', lw: 40 }, Y2: { x: 110, y: S + 14, route: 'seam', lw: 40 },
    SR: { x: 292, y: S + 32, lw: 40 }, Z: { x: 334, y: S + 32, route: 'go', lw: 40 }, SL: { x: 70, y: S + 32, lw: 40 },
    QB: { x: 180, y: S + 30, lw: 56 }, RB: { x: 180, y: S + 94, lw: 56 }, FB: { x: 226, y: S + 64, lw: 40 },
    X1: { x: 100, y: S + 150, lw: 70 }, X2: { x: 260, y: S + 150, lw: 70 }, X3: { x: 30, y: S + 104, lw: 50 },
  };
  const D: Record<string, Spot> = {
    E1: { x: 112, y: S - 16, mark: 'E', lw: 42 }, T1: { x: 157, y: S - 16, mark: 'T', lw: 42 }, T2: { x: 203, y: S - 16, mark: 'T', lw: 42 }, E2: { x: 248, y: S - 16, mark: 'E', lw: 42 },
    W: { x: 120, y: S - 80, mark: 'W', lw: 56 }, M: { x: 180, y: S - 80, mark: 'M', lw: 56 }, SAM: { x: 240, y: S - 80, mark: 'S', lw: 56 },
    C1: { x: 30, y: S - 30, mark: 'C', lw: 46 }, C2: { x: 334, y: S - 30, mark: 'C', lw: 44 }, N: { x: 292, y: S - 44, mark: 'N', lw: 40 },
    FS: { x: 130, y: S - 142, mark: 'F', lw: 54 }, SS: { x: 230, y: S - 142, mark: 'S', lw: 54 },
    D1: { x: 72, y: S - 142, mark: '★', lw: 46 }, D2: { x: 288, y: S - 142, mark: '★', lw: 40 }, D3: { x: 40, y: S - 96, mark: '★', lw: 44 },
  };
  // Fester Punkt je Kaderplatz (nach Typ und Reihenfolge), unabhängig vom Spieler: Tauschen lässt keinen Kreis springen.
  // Flex-Plätze nehmen die typischen Flex-Rollen (Flanker, Slot, versetzter Back, zweiter TE), sobald die festen Plätze vergeben sind.
  const ORD: Record<string, string[]> = {
    QB: ['QB'], RB: ['RB', 'FB'], WR: ['X', 'Z', 'SR', 'SL'], TE: ['Y', 'Y2'],
    FLEX: ['Z', 'SR', 'FB', 'Y', 'SL', 'Y2'], WRRB_FLEX: ['FB', 'Z', 'SR', 'SL'], REC_FLEX: ['SR', 'Z', 'Y', 'SL', 'Y2'], SUPER_FLEX: ['X1', 'X2'],
    DL: ['E1', 'E2', 'T1', 'T2'], DE: ['E1', 'E2'], DT: ['T1', 'T2'], LB: ['M', 'W', 'SAM'], ILB: ['M'], OLB: ['W', 'SAM'],
    DB: ['C1', 'C2', 'FS', 'SS', 'N'], CB: ['C1', 'C2', 'N'], S: ['FS', 'SS'], SS: ['SS'], FS: ['FS'], IDP_FLEX: ['N', 'D1', 'D2', 'T1', 'SAM', 'SS'],
  };
  const used = new Set<string>(), out: Spot[] = [];
  let kx = 0;
  const order = slots.map((_, i) => i).sort((a, b) => (/FLEX/.test(slots[a]) ? 1 : 0) - (/FLEX/.test(slots[b]) ? 1 : 0));
  for (const i of order) {
    const sl = slots[i];
    if (sl === 'K') { out[i] = [{ x: 334, y: S + 150, lw: 46 }, { x: 334, y: S + 104, lw: 46 }][kx++] || { x: 180, y: S + 150, lw: 60 }; continue; }
    if (sl === 'DEF') { out[i] = { x: 334, y: 22, lw: 0 }; continue; }
    const off = OFFSLOTS.has(sl), T = off ? O : D, fb = off ? ['X1', 'X2', 'X3'] : ['D1', 'D2', 'D3'];
    const k = [...(ORD[sl] || []), ...fb].find(n => T[n] && !used.has(n)) || Object.keys(T).find(n => !used.has(n));
    if (k) { used.add(k); out[i] = { ...T[k] }; } else out[i] = off ? { x: 180, y: S + 150, lw: 60 } : { x: 180, y: S - 142, mark: '★', lw: 40 };
  }
  return out;
}

/** Aktuell offener Editor (zum Schließen von außen, z. B. beim Reiterwechsel) */
let current: (() => void) | null = null;
export function closeEditor() { current?.(); }

export async function openEditor(o: {
  src: Source; data: any; leagueId: string; store: LocalStore; me: string | null;
  saveStore: (s: LocalStore) => void; onSaved: () => void;
  /** Gemeinsames Speichern: eigenes Team steht fest, Speichern geht an den Server (Rückgabe: Fehlermeldung oder null) */
  cloud?: { rid: number; save: (week: number, starters: string[], ol: OLPick) => Promise<string | null> };
  /** live_meta der Liga (stopAvg für Defense-Stops) */
  meta?: any;
  /** als eigener Reiter unter der festen Kopfzeile statt als Fenster; onClose meldet das Schließen */
  asTab?: boolean; onClose?: () => void;
}) {
  const { src, data } = o;
  const [P, L, R, SCH] = await Promise.all(['players', 'league', 'rosters', 'schedule'].map(p => src.json(p))) as any[];
  // nach der regulären Saison: erste offene Playoff-Woche (Paarungen baut die Website nach den Sleeper-Regeln in D.fut)
  let nxt = data.next;
  if (!nxt) { const fe = (((window as any).fflData?.()?.fut || []) as any[]).filter(f => f.po && !f.final).sort((a, b) => a.week - b.week)[0];
    // Playoffs live: Seiten der Hochrechnung (beendete Spiele echt, alle anderen mit Projektion – auch K-Stops und DEF)
    const pe = fe ? ((((window as any).fflData?.()?.po || []) as any[]).find(p => p.week === fe.week)) : null;
    const sp: Record<number, any> = {}; for (const s of (pe?.sidesP || []) as any[]) sp[s.t] = s;
    if (fe) nxt = { week: fe.week, games: (fe.games || []).map((g: any[]) => g.map(s => sp[s.t] || s)), done: fe.done || [], asof: fe.asof, olp: fe.olp }; }
  const OLP: Record<string, any> = (data.next ? data.olp : nxt?.olp) || data.olp || {};
  closeEditor();
  const root = document.createElement('div'); root.id = 'ffe'; document.documentElement.appendChild(root);
  if (o.asTab) { root.classList.add('tab'); const h = document.querySelector('header'); root.style.setProperty('--ffe-top', `${h ? Math.max(0, Math.round(h.getBoundingClientRect().bottom)) : 0}px`); }
  const reallyClose = () => { if (!root.isConnected) return; root.remove(); document.body.style.overflow = ''; if (current === close) current = null; window.removeEventListener('pagehide', onHide); o.onClose?.(); };
  // Änderungen werden automatisch gespeichert; beim Verlassen nur noch Ausstehendes abschicken und danach im Hintergrund neu rechnen
  let dirty = () => false, flush: () => Promise<void> = async () => {}, savedAny = false;
  const onHide = () => { void flush(); };
  window.addEventListener('pagehide', onHide);
  const close = () => {
    if (!root.isConnected) return;
    const f = flush(); reallyClose();
    void f.then(() => { if (savedAny) o.onSaved(); });
  };
  current = close;
  document.body.style.overflow = 'hidden';
  injectCss();
  if (!nxt) { root.innerHTML = `<div class="ffe-in"><div class="hd"><h2>${T('Aufstellung', 'Lineup')}</h2>${o.asTab ? '' : `<button class="x" aria-label="${T('Schließen', 'Close')}">×</button>`}</div><p class="note">${(L.status === 'pre_draft' || L.status === 'drafting' || !(data.weeks || []).some((w: any) => w && w.length) ? T('Noch keine Begegnungen. Nach dem Draft, sobald Sleeper die Spielpaarungen angelegt hat, stellst du hier auf.', 'No matchups yet. After the draft, once Sleeper has created the matchups, you set your lineup here.') : T('Es gibt keine kommende Woche mehr, die Saison ist vorbei.', 'There is no upcoming week, the season is over.'))}</p></div>`; root.querySelector('.x')?.addEventListener('click', close); return; }
  const week = nxt.week, slots: string[] = L.roster_positions.filter((p: string) => p !== 'BN');
  const { SC, SCO, SCG } = scoringWith(L.scoring_settings, data.scoringOverride);
  const SKILL: Sc = { ...SCO, fum: 0, rush_fd: 0.5, rec_fd: 0.5, pass_fd: 0 }, QBS: Sc = { ...SKILL, pass_sack: 0, pass_inc: 0, pass_int: -2 };
  const [pj, mn] = await Promise.all([src.json(`proj/proj_w${week}`), src.json(`matchups/w${week}`)]) as any[];
  const proj = (pid: string) => { const p = P[pid]; if (!p || !pj) return null; const s = normProj(pj[pid]); if (!s || !Object.keys(s).length) return null; const g = GROUP[p.position]; return pts(s, g === 'QB' ? QBS : ['RB', 'WR', 'TE'].includes(g) ? SKILL : SCG[g] || SC); };
  const ACT = (await src.json(`stats/w${week}`)) || {}, DONE = new Set<string>(nxt.done || []);
  const scOf = (pid: string) => { const g = GROUP[posOf(pid)]; return g === 'QB' ? QBS : ['RB', 'WR', 'TE'].includes(g) ? SKILL : SCG[g] || SC; };
  /** Erzielte Punkte, wenn das Spiel vorbei ist, sonst Prognose. DEF: nur Big Plays (zählen direkt), mit den Gewichten der Liga wie in der Berechnung */
  const BPW = defWeights(data.scoringOverride);
  const defPts = (s: any) => s ? pts(normProj(s) as any, BPW) : null;
  const ptsOf = (pid: string): { v: number; act: boolean } | null => {
    if (!pid || pid === '0') return null;
    if (posOf(pid) === 'DEF') { const tm = teamOf(pid); if (DONE.has(tm)) return { v: defPts(ACT[pid] || ACT[tm]) ?? 0, act: true }; const v = pj ? defPts(pj[pid] || pj[tm]) : null; return v == null ? null : { v, act: false }; }
    if (DONE.has(teamOf(pid))) return { v: ACT[pid] ? pts(ACT[pid], scOf(pid)) : 0, act: true };
    const v = proj(pid); return v == null ? null : { v, act: false };
  };
  const playing = new Set<string>(); for (const g of SCH || []) if (g.week === week) { playing.add(g.home); playing.add(g.away); }
  // NFL-Gegner der Woche: „vs“ bei Heimspiel, „@“ auswärts
  const NFLOPP: Record<string, string> = {}; for (const g of (SCH || []) as any[]) if (g.week === week) { NFLOPP[g.home] = `vs ${g.away}`; NFLOPP[g.away] = `@ ${g.home}`; }
  const matchTxt = (tm: string) => !tm ? 'FA' : NFLOPP[tm] ? `${tm} ${NFLOPP[tm]}` : `${tm} · ${T('Bye', 'Bye')}`;
  // Spielstatus von ESPN (wie die Live-Ansicht der Website); ohne Antwort gibt es keine Sperren
  const started = new Set<string>(), KICK: Record<string, { t: number; st: string }> = {}; let lockInfo = () => T('Sperren: Spielstatus wird geladen …', 'Locks: loading game status …');
  const teams = data.teams as any[];
  let rid: number | null = o.cloud ? o.cloud.rid : teams.find(t => t.mgr === o.me)?.id ?? null;

  let starters: string[] = [], ol: OLPick = { kind: 'team', team: '' }, sel: string | null = null, msg = '', olq = '';
  const OLPOS: Record<string, string> = o.meta?.olpos || {};
  const OLALL: OLPlayer[] = olPlayers(P, OLPOS);
  const init = () => {
    if (rid == null) return;
    const saved = o.store.lineups[String(week)]?.[String(rid)];
    const x = (mn || []).find((x: any) => x.roster_id === rid);
    starters = (saved || x?.starters || slots.map(() => '0')).slice();
    while (starters.length < slots.length) starters.push('0');
    ol = o.store.ol[String(week)]?.[String(rid)] || (data.picks?.[String(week)]?.[String(rid)] ? { kind: 'team', team: data.picks[String(week)][String(rid)] } : { kind: 'team', team: '' });
    if (!OL_PLAYERS_ENABLED && ol.kind === 'players') ol = { kind: 'team', team: '' };
    // keine OL-Wahl mehr ab olAutoFrom: immer die Line des aufgestellten QB
    if (week >= (data.olAutoFrom ?? 99)) ol = { kind: 'team', team: '' };
    sel = null; msg = '';
    // Spieler, die nicht mehr im Kader sind (gedroppt, getradet, IR/Taxi), fliegen aus der gemerkten Aufstellung;
    // die Lücke füllt Sleepers aktuelle Aufstellung, sonst bleibt der Platz leer
    const rr = (R as any[]).find(r => r.roster_id === rid) || {}, bad = new Set<string>([...(rr.taxi || []), ...(rr.reserve || [])]);
    const own = new Set<string>((rr.players || []).filter((p: string) => !bad.has(p)));
    const gone = starters.filter(p => p && p !== '0' && !own.has(p));
    if (gone.length) {
      starters = starters.map((p, i) => { if (!p || p === '0' || own.has(p)) return p; const q = x?.starters?.[i]; return q && q !== '0' && own.has(q) && !starters.includes(q) ? q : '0'; });
      msg = T(`Nicht mehr in deinem Kader und aus der Aufstellung genommen: ${gone.map(p => P[p]?.full_name || p).join(', ')}. Bitte prüfen.`, `No longer on your roster and removed from the lineup: ${gone.map(p => P[p]?.full_name || p).join(', ')}. Please check.`);
    }
  };
  init();
  let base = JSON.stringify([starters, ol]);
  dirty = () => rid != null && JSON.stringify([starters, ol]) !== base;
  // Startberechtigt: Kader ohne Taxi Squad und IR
  const roster = () => { const r = (R as any[]).find(r => r.roster_id === rid) || { players: [] }, ex = new Set([...(r.taxi || []), ...(r.reserve || [])]); return { players: (r.players || []).filter((p: string) => !ex.has(p)), ex: [...ex] as string[] }; };
  const teamOf = (pid: string) => (/^[A-Z]{2,3}$/.test(pid) ? pid : P[pid]?.team) || '';
  const locked = (pid: string) => pid !== '0' && started.has(teamOf(pid));
  const nameOf = (pid: string) => P[pid]?.position === 'DEF' || /^[A-Z]{2,3}$/.test(pid) ? `${pid} DEF` : P[pid]?.full_name || pid;
  const posOf = (pid: string) => /^[A-Z]{2,3}$/.test(pid) ? 'DEF' : P[pid]?.position || '';
  const okFor = (slot: string, pid: string) => slot === 'DEF' ? posOf(pid) === 'DEF' : slotOk(slot, P[pid]);
  const PT: Spot[] = formation(slots);

  function fieldSvg() {
    // Playbook-Blatt: Papier (hell) bzw. Kreidetafel (dunkel) über CSS-Variablen, Yard-Linien, Hash-Marks, Line of Scrimmage
    let s = `<defs><marker id="pbA" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--pb-route)"/></marker></defs>`;
    s += `<rect width="${W}" height="${H}" rx="14" style="fill:var(--pb-bg)"/>`;
    for (let y = S % 26; y < H - 50; y += 26) if (Math.abs(y - S) > 2) s += `<line x1="8" x2="${W - 8}" y1="${y}" y2="${y}" style="stroke:var(--pb-grid)"/>`;
    for (let y = S % 13; y < H - 50; y += 13) s += `<line x1="146" x2="152" y1="${y}" y2="${y}" style="stroke:var(--pb-grid2)"/><line x1="208" x2="214" y1="${y}" y2="${y}" style="stroke:var(--pb-grid2)"/>`;
    s += `<line x1="8" x2="${W - 8}" y1="${S}" y2="${S}" style="stroke:var(--pb-ink)" stroke-width="2"/>`;
    s += `<text class="fx" x="12" y="${S - 5}" font-size="7" font-weight="800" letter-spacing=".08em" style="fill:var(--pb-mute)">LOS</text>`;
    // Laufwege der Offense (unter den Spielern): kurze Pfeile der Außen-Receiver und Tight Ends über die Line
    let rt = '';
    slots.forEach((slot, i) => { const p = PT[i], pid = starters[i]; if (p.route && pid && pid !== '0') rt += `M${p.x} ${p.y - 13}L${p.x} ${S - 4} `; });
    if (rt) s += `<path class="rt" d="${rt}" style="stroke:var(--pb-route)" stroke-width="1.8" fill="none" stroke-linecap="round" marker-end="url(#pbA)"/>`;
    // Offensive Line wie im Playbook: fünf Blöcke an der Line (LT, LG, C, RG, RT), Center über dem QB
    if (!OL_PLAYERS_ENABLED || ol.kind === 'team') {
      const qi = slots.indexOf('QB'), team = ol.kind === 'team' && ol.team ? ol.team : (qi >= 0 ? teamOf(starters[qi]) : '');
      const g = team ? OLP[team] : null;
      const lab = ['LT', 'LG', '', 'RG', 'RT'];
      s += week >= (data.olAutoFrom ?? 99) ? `<g class="olt" aria-label="${T('Offensive Line deines Quarterbacks', 'Your quarterback\'s offensive line')}">` : `<g class="olt" style="cursor:pointer" role="button" aria-label="${T('Offensive Line wählen', 'Pick offensive line')}">`;
      for (let i = 0; i < 5; i++) {
        const x = 180 + (i - 2) * 23, y = S + 12;
        s += `<rect x="${x - 10}" y="${y - 9}" width="20" height="18" rx="2" style="fill:${i === 2 && team ? 'var(--pb-ink)' : 'var(--pb-bg)'};stroke:var(--pb-ink)" stroke-width="2" ${team ? '' : 'stroke-dasharray="3 2"'}/>`
          + `<text x="${x}" y="${y + 3}" text-anchor="middle" font-size="${i === 2 ? 7.5 : 6.5}" font-weight="800" style="fill:${i === 2 && team ? 'var(--pb-bg)' : 'var(--pb-ink)'}">${i === 2 ? esc(team || 'C') : lab[i]}</text>`;
      }
      if (g) s += `<text class="fx" x="8" y="${H - 7}" font-size="7.5" font-weight="700" style="fill:var(--pb-mute)">O-Line ${esc(team)}: Pass ×${f2(g.fp)} · ${T('Lauf', 'Run')} ×${f2(g.fr)}</text>`;
      s += `</g>`;
    }
    for (let i = 0; i < (OL_PLAYERS_ENABLED && ol.kind === 'players' ? OL_SLOTS.length : 0); i++) {
      const x = 136 + i * 22, y = S + 12, pl = ol.kind === 'players' ? ol.players.find(p => p.role === OL_SLOTS[i]) : null, who = pl ? P[pl.id] : null;
      s += `<g class="z ol" data-ol="${i}"><rect x="${x - 10}" y="${y - 9}" width="20" height="18" rx="2" style="fill:${who ? 'var(--pb-ink)' : 'var(--pb-bg)'};stroke:var(--pb-ink)" ${who ? '' : 'stroke-dasharray="3 2"'}/>`
        + `<text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="7.5" font-weight="800" style="fill:${who ? 'var(--pb-bg)' : 'var(--pb-ink)'}">${who ? esc((who.last_name || '').slice(0, 4)) : OL_SLOTS[i]}</text></g>`;
    }
    // Spieler: Offense als O mit Rückennummer, Defense als Buchstabe (E/T/N, W/M/S, C/N, F/S), Team-Defense als Kasten
    slots.forEach((slot, i) => {
      const { x, y, mark } = PT[i], pid = starters[i], empty = !pid || pid === '0', off = OFFSLOTS.has(slot), col = off ? OFFC : DEFC;
      const lk = !empty && locked(pid), selOk = sel && !sel.startsWith('ol:') && okFor(slot, sel) && !lk;
      const num = empty ? (LABEL[slot] || slot) : (P[pid]?.number ?? posOf(pid));
      s += `<g class="z s ${off ? 'o' : 'd'}${selOk ? ' hint' : ''}${lk ? ' lk' : ''}${empty ? ' e' : ''}" data-slot="${i}" tabindex="0" role="button" aria-label="${esc(LABEL[slot] || slot)}: ${esc(empty ? T('leer', 'empty') : nameOf(pid))}">`;
      if (slot === 'DEF') s += `<rect x="${x - 22}" y="${y - 13}" width="44" height="26" rx="5" style="fill:${empty ? 'var(--pb-bg)' : col}" stroke="${col}" stroke-width="2" ${empty ? 'stroke-dasharray="4 3"' : ''}/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" font-weight="900" style="fill:${empty ? col : '#fff'}">${esc(empty ? 'DEF' : pid)}</text>`;
      else if (off || empty) s += `<circle cx="${x}" cy="${y}" r="11" style="fill:var(--pb-bg)" stroke="${col}" stroke-width="${empty ? 1.6 : 2.2}" ${empty ? 'stroke-dasharray="3 2.5"' : ''}/><text x="${x}" y="${y + 3.4}" text-anchor="middle" font-size="${empty ? 6.5 : 9.5}" font-weight="900" fill="${col}">${esc(num)}</text>`;
      else s += `<circle class="hit" cx="${x}" cy="${y}" r="11" fill="transparent" stroke="${col}" stroke-opacity="0" stroke-width="2"/><text x="${x}" y="${y + 5.5}" text-anchor="middle" font-size="16" font-weight="800" fill="${col}">${esc(mark || 'X')}</text>`;
      s += `</g>`;
    });
    // Beschriftungen fest direkt unter (Offense) bzw. über (Defense) dem Kreis: Name, Kaderplatz · Position · Team, Punkte
    let lab = '';
    slots.forEach((slot, i) => {
      const pid = starters[i]; if (!pid || pid === '0' || slot === 'DEF') return;
      const { x, y } = PT[i], off = OFFSLOTS.has(slot), nm = short(nameOf(pid)), pt = ptsOf(pid);
      const done = !!pt?.act, tint = done ? (off ? '#d1001f' : '#0b8f80') : 'var(--pb-mute)';
      const info = `${posOf(pid) !== slot ? ' · ' + posOf(pid) : ''}${teamOf(pid) ? ' · ' + teamOf(pid) : ''}`;
      lab += `<g class="lb" transform="translate(${x},${off ? y + 13 : y - 40})" data-lw="${PT[i].lw}" data-s="${esc(nm.replace(/^.\. /, ''))}">`
        + `<text class="ln" x="0" y="8" text-anchor="middle" font-size="8.2" font-weight="${done ? 800 : 700}" style="fill:${done ? tint : 'var(--pb-ink)'}">${esc(nm)}</text>`
        + `<text class="ln" x="0" y="16.5" text-anchor="middle" font-size="6.4"><tspan font-weight="900" fill="${off ? OFFC : DEFC}">${esc(SPOT[slot] || slot)}</tspan><tspan font-weight="700" style="fill:var(--pb-mute)">${esc(info)}</tspan></text>`
        + (pt ? `<text x="0" y="25.5" text-anchor="middle" font-size="7.8" font-weight="900" font-style="${pt.act ? 'normal' : 'italic'}" style="fill:${tint}">${f1(pt.v)}</text>` : '') + `</g>`;
    });
    s += `<g class="labs" pointer-events="none" style="paint-order:stroke;stroke:var(--pb-bg);stroke-width:2.8px;stroke-linejoin:round">${lab}</g>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="fld" role="img" aria-label="${T('Aufstellung als Spielzug', 'Lineup as a play')}">${s}</svg><p class="leg"><span style="color:var(--k-mute,#6b7280)"><i>${T('Grau', 'Gray')}</i> = ${T('Prognose', 'projection')}</span> · <b style="color:#d1001f">${T('Farbig', 'Colored')}</b> = ${T('gespielt, echte Punkte', 'played, actual points')} · ${T('Defense 4-3: E/T End/Tackle, W/M/S Linebacker, C/N Corner/Nickel, F/S Safety, ★ Zusatzplatz', 'Defense 4-3: E/T end/tackle, W/M/S linebackers, C/N corner/nickel, F/S safeties, ★ extra spot')} · ${T('Spieler antippen für Alternativen', 'tap a player for alternatives')}</p>`;
  }

  /** Beschriftungen stehen fest unter/über ihrem Kreis; zu breite Zeilen werden auf 64 px begrenzt (erst Nachname, dann gestaucht),
   *  damit sie nie in den Nachbarplatz ragen (Plätze liegen mindestens 66 px auseinander). */
  function placeLabels() {
    const svg = root.querySelector<SVGSVGElement>('.fld'); if (!svg) return;
    for (const g of svg.querySelectorAll<SVGGElement>('g.lb')) {
      const ts = g.querySelectorAll<SVGTextElement>('text.ln'), lw = +(g.dataset.lw || 60) - 2;
      if (ts[0] && ts[0].getComputedTextLength() > lw && g.dataset.s) ts[0].textContent = g.dataset.s;
      for (const t of ts) if (t.getComputedTextLength() > lw) { t.setAttribute('textLength', String(lw)); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
    }
  }

  // ---------- Optimierer ----------
  const OFFG: Record<string, Group> = { QB: 'QB', RB: 'RBTE', FB: 'RBTE', TE: 'RBTE', WR: 'WR' };
  const groupOfSlot = (slot: string, pid: string): Group | null => {
    if (slot === 'DEF' || posOf(pid) === 'DEF') return null;
    const g = GROUP[posOf(pid)];
    if (g === 'K') return 'K';
    if (['DL', 'LB', 'DB'].includes(g)) return g as Group;
    return OFFG[posOf(pid)] || OFFG[(P[pid]?.fantasy_positions || []).find((f: string) => OFFG[f])] || null;
  };
  const posPts = (pid: string, re: RegExp) => {
    if (DONE.has(teamOf(pid))) return 0;
    const s = pj ? normProj(pj[pid]) : null; if (!s) return 0; const sc = scOf(pid); let t = 0;
    for (const k in sc) if (re.test(k)) { const v = sc[k] * (s[k] || 0); if (v > 0) t += v; }
    return t;
  };
  /** Zeile über dem Spielfeld: wie viele RB/TE/WR und DL/LB/DB der Gegner diese Woche aufgestellt hat (App-Aufstellung vor Sleeper) */
  function oppRow() {
    const op = oppSide(); if (!op || !Array.isArray(op.p)) return '';
    const G: Record<string, string> = { QB: 'QB', RB: 'RB', FB: 'RB', TE: 'TE', WR: 'WR', DL: 'DL', DE: 'DL', DT: 'DL', NT: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', DB: 'DB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB' };
    const c: Record<string, number> = {}; for (const q of op.p as any[]) { const g = G[q[1]] || G[q[2]]; if (g) c[g] = (c[g] || 0) + 1; }
    const nm = teams.find(t => t.id === op.t)?.mgr || T('Gegner', 'Opponent');
    const chip = (g: string, off: boolean) => `<button type="button" class="oc ${off ? 'o' : 'd'}" data-oppg="${g}" aria-label="${T('Gegner-Spieler', 'Opponent players')} ${g}"><b>${c[g] || 0}</b> ${g}</button>`;
    return `<div class="opprow" aria-label="${T('Aufstellung des Gegners', 'Opponent lineup')}"><span class="on">${T('Gegner', 'Opp.')} <b>${esc(nm)}</b></span><span class="ochips">${['QB', 'RB', 'TE', 'WR'].map(g => chip(g, true)).join('')}${['DL', 'LB', 'DB'].map(g => chip(g, false)).join('')}</span></div>`;
  }
  // Positionsgruppe eines Eintrags [name, pos, gruppe, pkt, …] fein (RB und TE getrennt) bzw. Duell-Gruppe
  const GF: Record<string, string> = { RB: 'RB', FB: 'RB', TE: 'TE', WR: 'WR', QB: 'QB', DL: 'DL', DE: 'DL', DT: 'DL', NT: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', DB: 'DB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB' };
  /** Punkte eines Gegner-Eintrags: im Live-Modus zählen noch nicht gestartete Spieler 0 – dann gilt ihre Projektion */
  const qv = (q: any) => (q && q.pend && q.pj != null ? +q.pj : +q[3]) || 0;
  const fineOf = (q: any[]) => GF[q[1]] || ({ RBTE: 'RB', WR: 'WR', QB: 'QB', DL: 'DL', LB: 'LB', DB: 'DB' } as Record<string, string>)[q[2]] || '';
  const duelOf = (q: any[]) => ({ QB: 'QB', RBTE: 'RBTE', WR: 'WR', DL: 'DL', LB: 'LB', DB: 'DB' } as Record<string, string>)[q[2]] || GRP[GROUP[q[1]] || ''] || '';
  /** schmales Pop-up an einem Element (Gegnerkasten oder Positions-Chip) */
  function popAt(anchor: HTMLElement, key: string, color: string, html: string, alignRight = false, full = false) {
    const was = root.querySelector('.opp-pop') as HTMLElement | null; was?.remove(); if (was && was.dataset.k === key) return;
    const pop = document.createElement('div'); pop.className = 'opp-pop'; pop.dataset.k = key; pop.style.setProperty('--pc', color); pop.innerHTML = html;
    const host = root.querySelector('.ffe-in') as HTMLElement, hr = host.getBoundingClientRect(), br = anchor.getBoundingClientRect();
    host.appendChild(pop);
    const w = full ? hr.width - 16 : Math.min(290, hr.width - 16), left = full ? 8 : alignRight ? Math.max(8, br.right - hr.left - w) : Math.max(8, Math.min(br.left - hr.left + br.width / 2 - w / 2, hr.width - w - 8));
    pop.style.width = w + 'px'; pop.style.left = left + 'px'; pop.style.top = (br.bottom - hr.top + 6) + 'px';
    // Tippen daneben schließt nur das Pop-up (löst nichts darunter aus)
    const swallow = (e: Event) => { e.stopPropagation(); e.preventDefault(); document.removeEventListener('click', swallow, true); };
    const off = (e: Event) => { if (!pop.isConnected) return document.removeEventListener('pointerdown', off, true); if (pop.contains(e.target as Node)) return;
      pop.remove(); document.removeEventListener('pointerdown', off, true); if (!(e.target as Element)?.closest?.('[data-oppg],[data-oppbox]')) { e.stopPropagation(); document.addEventListener('click', swallow, true); setTimeout(() => document.removeEventListener('click', swallow, true), 600); } };
    setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
  }
  const oppTeamOf = (op: any) => { const ids = ((R as any[]).find(r => r.roster_id === op.t)?.players || []) as string[];
    return (n: string) => { for (const id of ids) { const x = P[id]; if (x && (x.full_name === n || `${x.first_name} ${x.last_name}` === n)) return x.team || ''; } return ''; }; };
  // aufgeklappte Duelle (Gegnerkasten fährt nach links auf), bleibt über Neuzeichnen erhalten
  /** Name in zwei Zeilen: Vorname / Nachname (DEF einzeilig) */
  const two = (n: string, one = false) => { if (one) return `<span>${esc(n)}</span>`; const k = n.indexOf(' '); return k < 0 ? `<span>${esc(n)}</span>` : `<span>${esc(n.slice(0, k))}</span><span>${esc(n.slice(k + 1))}</span>`; };
  const oppId = (op: any) => { const ids = ((R as any[]).find(r => r.roster_id === op.t)?.players || []) as string[];
    return (n: string) => ids.find(id => { const x = P[id]; return x && (x.full_name === n || `${x.first_name} ${x.last_name}` === n); }) || ''; };
  const openD = new Set<string>();
  /** Positions-Chip oben antippen: Wie stark ist diese Position beim Gegner grundsätzlich? (nur Gegner-Daten) */
  function oppAnalysis(btn: HTMLElement) {
    const op = oppSide(); if (!op || !Array.isArray(op.p)) return;
    const g = btn.dataset.oppg!, team = oppTeamOf(op), nmOf = (id: number) => teams.find(x => x.id === id)?.mgr || '?';
    const sumG = (side: any) => ((side?.p || []) as any[]).filter(q => fineOf(q) === g).reduce((x, q) => x + (+q[3] || 0), 0);
    const rankOf = (vals: Record<number, number>, id: number) => 1 + Object.values(vals).filter(v => v > (vals[id] ?? 0) + 1e-9).length;
    const lgAvg = (vals: Record<number, number>) => { const v = Object.values(vals); return v.reduce((a, b) => a + b, 0) / (v.length || 1); };
    const list = (op.p as any[]).filter(q => fineOf(q) === g).sort((a, b) => qv(b) - qv(a));
    // Saison: Ø Punkte der Aufgestellten je gespielter Woche, Form der letzten 3 Wochen
    const per: Record<number, number[]> = {};
    for (const w of (data.weeks || []) as any[][][]) for (const gm of w || []) for (const s of gm) (per[s.t] ||= []).push(sumG(s));
    const avg = (a: number[] | undefined) => a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    const sAvg: Record<number, number> = {}; for (const k in per) sAvg[+k] = avg(per[+k]);
    const mine = per[op.t] || [], hasS = mine.length > 0, last3 = avg(mine.slice(-3));
    // Kader: alle Spieler der Position (Prognose dieser Woche), Ø aller und Ø der aktuellen Starter
    // Saisonwerte: Freak-Punkte pro Spiel aller Spiele, auch der auf der Bank (als hätten sie gespielt)
    const RA = (((window as any).fflRosAvg?.(op.t) || []) as { n: string; pos: string; ppg: number | null }[]).filter(x => GF[x.pos] === g);
    const pv = RA.map(x => x.ppg).filter(v => v != null) as number[], avgAll = pv.length ? pv.reduce((a, b) => a + b, 0) / pv.length : 0;
    const sv = list.map(q => RA.find(x => x.n === q[0])?.ppg).filter(v => v != null) as number[], avgSt = sv.length ? sv.reduce((a, b) => a + b, 0) / sv.length : 0;
    // Ligavergleich: Saison-Ø-Rang und Duelle gewonnen/gestoppt (aus der Seite) samt Rang
    const rkS = hasS ? rankOf(sAvg, op.t) : null, nS = Object.keys(sAvg).length;
    const PD = (window as any).fflPosDuels?.(g) as { off: boolean; o: Record<number, { w: number; n: number; m?: number | null; l3?: boolean[] }> } | null;
    const dw: Record<number, number> = {}; if (PD) for (const k in PD.o) dw[+k] = PD.o[+k].w;
    const me = PD?.o[op.t], rkD = PD ? rankOf(dw, op.t) : null, nD = Object.keys(dw).length;
    // Beta II: Ø-Vorsprung im Duell (aus der Duell-Matrix) als dritter Baustein der Stärke
    const UX3 = document.documentElement.classList.contains('ux3'), dm: Record<number, number> = {};
    if (UX3 && PD) for (const k in PD.o) if (PD.o[+k].m != null) dm[+k] = PD.o[+k].m as number;
    const rkM = UX3 && me?.m != null ? rankOf(dm, op.t) : null, nM = Object.keys(dm).length;
    // Urteil: Saison-Rang und Duell-Rang (oberes Viertel stark, unteres schwach)
    const pc = (rk: number, n: number) => (rk - 1) / Math.max(1, n - 1), parts = [rkS != null ? pc(rkS, nS) : null, rkD != null ? pc(rkD, nD) : null, rkM != null ? pc(rkM, nM) : null].filter(x => x != null) as number[];
    const score = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : .5;
    const verdict = score <= .25 ? [T('stark', 'strong'), 's'] : score >= .75 ? [T('schwach', 'weak'), 'w'] : [T('Durchschnitt', 'average'), 'm'];
    // spätester aufgestellter Spieler dieser Position
    const open = list.map(q => ({ q, k: KICK[team(q[0])] })).filter(x => x.k && x.k.st !== 'post').sort((a, b) => (b.k.st === 'in' ? -1 : b.k.t) - (a.k.st === 'in' ? -1 : a.k.t));
    const lastTxt = !list.length ? T('niemand aufgestellt', 'nobody starting') : open.length ? `${short(open[0].q[0])} · ${kickTxt(team(open[0].q[0]))}` : T('alle haben schon gespielt', 'all have played');
    const row = (k: string, v: string, s = '') => `<li><span class="n">${k}${s ? `<small>${s}</small>` : ''}</span><b class="act">${v}</b></li>`;
    popAt(btn, 'an:' + g, PCOL[g] || '#c9ced6', `<div class="h"><b>${g}</b> ${esc(nmOf(op.t))}<span class="vd ${verdict[1]}">${verdict[0]}</span></div><ul>
      ${row(T('Kader-Stärke', 'Roster strength'), f1(avgSt), `${RA.length} ${T('im Kader', 'on roster')} · Ø ${f1(avgAll)} ${T('alle', 'all')} · Ø ${f1(avgSt)} ${T('Starter', 'starters')} (${T('Saison, pro Spiel', 'season, per game')})`)}
      ${row(T('Ligavergleich', 'League comparison'), rkS != null ? `${rkS}/${nS}` : '–', `${T('Ø-Rang', 'Avg rank')} ${rkS != null ? `${rkS}/${nS}` : '–'}${me ? ` · ${me.w}/${me.n} ${PD!.off ? T('Duelle gewonnen', 'duels won') : T('gestoppt', 'stopped')} (${T('Rang', 'rank')} ${rkD}/${nD})` : ''}`)}
      ${rkM != null && me?.m != null ? row(T('Duell-Matrix', 'Duel matrix'), `${me.m >= 0 ? '+' : ''}${f1(me.m)}`, `${PD!.off ? T('Ø Vorsprung im Duell', 'avg duel margin') : T('Ø Stop-Vorsprung', 'avg stop margin')} · ${T('Rang', 'rank')} ${rkM}/${nM}${me.l3?.length ? ` · ${T('zuletzt', 'last')} ${me.l3.map(b => b ? '✓' : '✗').join('')}` : ''}`) : ''}
      ${row(T('Spätester Spieler', 'Plays last'), '', esc(lastTxt))}
      </ul>`, false, true);
  }
  function oppSide() {
    for (const g of nxt.games as any[][]) { const i = g.findIndex(sd => sd.t === rid); if (i >= 0) return g[1 - i]; }
    return null;
  }
  function openOptimizer() {
    const op = oppSide();
    if (!op) { msg = T('Kein Gegner in dieser Woche gefunden.', 'No opponent found this week.'); render(); return; }
    const og: Record<Group, number> = { QB: 0, RBTE: 0, WR: 0, DL: 0, LB: 0, DB: 0, K: 0 };
    for (const p of op.p) if (p[2] in og) og[p[2] as Group] += p[3];
    const oteam = data.picks?.[String(week)]?.[String(op.t)] || op.qbt, og2 = OLP[oteam];
    if (og2) for (const p of op.p) for (const [k, , pt] of p[7] || []) { if (pt <= 0) continue; if (p[2] === 'QB' && /^(pass_|bonus_pass)/.test(k)) og.QB += (og2.fp - 1) * pt; if ((p[2] === 'QB' || p[2] === 'RBTE') && /^(rush_|bonus_rush)/.test(k)) og[p[2] as Group] += (og2.fr - 1) * pt; }
    const stopAvg = o.meta?.stopAvg || {};
    const olAuto = week >= (data.olAutoFrom ?? 99), qbIdx = slots.indexOf('QB'), curOl = ol.kind === 'team' ? (ol.team || (qbIdx >= 0 ? teamOf(starters[qbIdx]) : '')) : null;
    const inp: OptInput = {
      slots, start: starters.slice(), pool: roster().players, locked, eligible: okFor, groupOf: groupOfSlot,
      val: p => ptsOf(p)?.v ?? 0, passPts: p => posPts(p, /^(pass_|bonus_pass)/), rushPts: p => posPts(p, /^(rush_|bonus_rush)/),
      defStops: d => { const a = stopAvg[d]; return a ? 0.5 * a[0] + 1 * a[1] : 0; },
      defBp: d => { const s = pj?.[d] || {}; let t = 0; for (const k in BPW) t += BPW[k] * (s[k] || 0); return t; },
      opp: { g: og, st: op.st || 0, bp: op.bp || 0 },
      olOf: olAuto ? (st: string[]) => { const g = qbIdx >= 0 ? OLP[teamOf(st[qbIdx])] : null; return g ? { fp: g.fp, fr: g.fr } : { fp: 1, fr: 1 }; } : undefined,
      ol: olAuto ? [] : ol.kind === 'team' ? Object.entries(OLP).map(([team, g]: [string, any]) => ({ team, fp: g.fp, fr: g.fr })) : [],
      olFixed: ol.kind === 'players' ? { fp: 1, fr: 1 } : null, duels: data.duels || 3,
    };
    const r = optimize(inp, curOl);
    const ch = slots.map((sl, i) => [sl, starters[i], r.starters[i]] as [string, string, string]).filter(([, a, b]) => a !== b);
    const nmx = (p: string) => !p || p === '0' ? T('leer', 'empty') : (posOf(p) === 'DEF' ? nameOf(p) : short(nameOf(p)));
    const sh = document.createElement('div'); sh.className = 'sheet-bg';
    const opN = teams.find(t => t.id === op.t)?.mgr || T('Gegner', 'Opponent');
    sh.innerHTML = `<div class="sheet" role="dialog" aria-label="${T('Beste Aufstellung', 'Best lineup')}"><div class="hd"><h3>${T('Beste Aufstellung gegen', 'Best lineup vs')} ${esc(opN)}</h3><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
      <p class="note">${T(`Gerechnet nach Duell-Wertung: eigene Offense gegen die IDP-Gruppen von ${esc(opN)}, eigene IDP gegen deren Offense, Kicker-Floor gegen Stops und die passende Offensive Line. Grundlage sind die Prognosen; bereits gelaufene Spiele zählen mit ihren echten Punkten.`, `Calculated with duel scoring: your offense against ${esc(opN)}'s IDP groups, your IDP against their offense, kicker floor against stops and the best offensive line. Based on projections; games already played count with their actual points.`)}</p>
      <div class="optsum"><div><small>${T('Jetzt', 'Now')}</small><b>${f2(r.before.mine)} : ${f2(r.before.theirs)}</b><i class="${r.before.margin >= 0 ? 'pos' : 'neg'}">${r.before.margin >= 0 ? '+' : ''}${f2(r.before.margin)}</i></div><span>→</span><div><small>${T('Vorschlag', 'Suggested')}</small><b>${f2(r.mine)} : ${f2(r.theirs)}</b><i class="${r.margin >= 0 ? 'pos' : 'neg'}">${r.margin >= 0 ? '+' : ''}${f2(r.margin)}</i></div></div>
      ${ch.length || (r.ol && r.ol !== curOl) ? `<h4>${T('Änderungen', 'Changes')}</h4><ul class="optch">${ch.map(([sl, a, b]) => `<li><span>${esc(LABEL[sl] || sl)}</span>${esc(nmx(a))} → <b>${esc(nmx(b))}</b></li>`).join('')}${r.ol && r.ol !== curOl ? `<li><span>OL</span>${esc(curOl || T('automatisch', 'automatic'))} → <b>${esc(r.ol)}</b></li>` : ''}</ul>` : `<p><b>${T('Deine Aufstellung ist bereits die beste nach Duell-Wertung.', 'Your lineup is already the best under duel scoring.')}</b></p>`}
      <div class="row2">${ch.length || (r.ol && r.ol !== curOl) ? `<button id="opt-take">${T('Übernehmen', 'Apply')}</button>` : ''}<button class="sec" id="opt-no">${T('Schließen', 'Close')}</button></div></div>`;
    root.appendChild(sh);
    const done = () => { sh.remove(); render(); };
    sh.querySelector('.x')!.addEventListener('click', done); sh.querySelector('#opt-no')!.addEventListener('click', done);
    sh.addEventListener('click', e => { if (e.target === sh) done(); });
    sh.querySelector('#opt-take')?.addEventListener('click', () => {
      starters = r.starters.slice(); if (r.ol && ol.kind === 'team') ol = { kind: 'team', team: r.ol };
      msg = T('Vorschlag übernommen – zum Festhalten noch speichern.', 'Suggestion applied – save to keep it.'); done();
    });
  }

  /** Auswahl aller passenden Alternativen für einen Platz (Bank und andere Starter zum Tauschen). */
  function openPicker(j: number) {
    const slot = slots[j], cur = starters[j];
    if (cur && cur !== '0' && locked(cur)) { msg = T('Gesperrt: Das Spiel hat schon begonnen.', 'Locked: the game has already started.'); render(); return; }
    const on = new Set(starters), r = roster();
    const benchOk = (r.players as string[]).filter(p => !on.has(p) && okFor(slot, p) && !locked(p));
    const swapOk = starters.map((p, i) => [p, i] as [string, number]).filter(([p, i]) => i !== j && p !== '0' && okFor(slot, p) && !locked(p));
    const val = (p: string) => ptsOf(p)?.v ?? -99;
    // Positionen farbig wie in der Aufstellung; sortiert nach Position (Reihenfolge der Aufstellung), darin nach Punkten
    const ORD = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL', 'LB', 'DB'];
    const grps = (p: string) => { const g = (/^[A-Z]{2,3}$/.test(p) && !P[p] ? ['DEF'] : posList(p).map(x => GROUP[x] || x)).filter((x, k, a) => a.indexOf(x) === k); return g.length ? g : [GROUP[posOf(p)] || posOf(p)]; };
    const prim = (p: string) => grps(p)[0];
    const byPos = (a: string, b: string) => { const d = (ORD.indexOf(prim(a)) + 1 || 99) - (ORD.indexOf(prim(b)) + 1 || 99); return d || val(b) - val(a); };
    const list = <X,>(xs: X[], pidOf: (x: X) => string, row: (x: X) => string) => {
      const many = new Set(xs.map(x => prim(pidOf(x)))).size > 1; let last = '';
      return xs.map(x => { const g = prim(pidOf(x)), h = many && g !== last ? `<div class="pkg" style="--pc:${PCOL[g] || '#c9ced6'}">${esc(g)}</div>` : ''; last = g; return h + row(x); }).join('');
    };
    const item = (p: string, note: string, data: string) => {
      const pt = ptsOf(p), tm = teamOf(p), inj = P[p]?.injury_status, gs = grps(p);
      return `<button class="pk" style="--pc:${PCOL[gs[0]] || '#c9ced6'}" ${data}><span><b>${esc(posOf(p) === 'DEF' ? nameOf(p) : short(nameOf(p)))}</b><small>${gs.map(g => `<i class="pkpos" style="--pc:${PCOL[g] || '#c9ced6'}">${esc(g)}</i>`).join('')} ${esc(matchTxt(tm))}${tm && !playing.has(tm) ? ' · BYE' : kickShort(tm) ? ' · ' + esc(kickShort(tm)) : ''}${note ? ' · ' + esc(note) : ''}</small></span><span class="rt">${inj ? `<i class="inj">${esc(inj)}</i>` : ''}<span class="pr${pt?.act ? ' act' : ''}">${pt ? f1(pt.v) : '–'}</span></span></button>`;
    };
    const sh = document.createElement('div'); sh.className = 'sheet-bg';
    sh.innerHTML = `<div class="sheet" role="dialog" aria-label="${T('Alternativen', 'Alternatives')}"><div class="hd"><h3>${esc(LABEL[slot] || slot)} · ${cur && cur !== '0' ? esc(nameOf(cur)) : T('leer', 'empty')}</h3><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
      ${cur && cur !== '0' ? `<div class="pkcur">${item(cur, T('aktuell', 'current'), 'disabled')}</div>` : ''}
      <h4>${T('Von der Bank', 'From the bench')}</h4>${list(benchOk.sort(byPos), p => p, p => item(p, '', `data-pick="${esc(p)}"`)) || `<p class="note">${T('Kein passender Spieler auf der Bank.', 'No eligible player on the bench.')}</p>`}
      ${swapOk.length ? `<h4>${T('Tauschen mit', 'Swap with')}</h4>${list(swapOk.sort((a, b) => byPos(a[0], b[0])), x => x[0], ([p, i]) => item(p, `${LABEL[slots[i]] || slots[i]}${cur && cur !== '0' && !okFor(slots[i], cur) ? T(', Platz wird frei', ', slot becomes empty') : ''}`, `data-pick="${esc(p)}" data-from="${i}"`))}` : ''}
      ${cur && cur !== '0' ? `<button class="pk clr" data-clear="1">${T('Platz leeren', 'Clear slot')}</button>` : ''}</div>`;
    root.appendChild(sh);
    const done = () => { sh.remove(); render(); };
    sh.addEventListener('click', e => {
      const t = (e.target as HTMLElement).closest('button, .sheet');
      if (!t) return done();
      const d = (t as HTMLElement).dataset;
      if (t.classList.contains('x')) return done();
      if (d.clear) { starters[j] = '0'; msg = ''; return done(); }
      if (d.pick) { dropOnSlot(d.pick, j, d.from != null ? +d.from : null); return done(); }
    });
    (sh.querySelector('[data-pick]') as HTMLElement | null)?.focus();
  }

  function chip(pid: string, extraCls = '') {
    const p = P[pid] || {}, pos = posOf(pid), tm = teamOf(pid), pr = proj(pid), bye = tm && !playing.has(tm), lk = locked(pid);
    const inj = p.injury_status ? `<i class="inj">${esc(p.injury_status)}</i>` : '';
    const gs = pos === 'DEF' ? ['DEF'] : posList(pid).map(x => GROUP[x] || x).filter((x, k, a) => a.indexOf(x) === k), pt = ptsOf(pid);
    return `<button class="chip${sel === pid ? ' on' : ''}${lk ? ' lk' : ''}${extraCls}" style="--pc:${PCOL[gs[0]] || '#c9ced6'}" data-pid="${esc(pid)}"><b class="cn">${esc(pos === 'DEF' ? nameOf(pid) : short(nameOf(pid)))}</b><small>${gs.map(g => `<i class="pkpos" style="--pc:${PCOL[g] || '#c9ced6'}">${esc(g)}</i>`).join('')} ${esc(matchTxt(tm))}${bye ? ' · BYE' : kickShort(tm) ? ' · ' + esc(kickShort(tm)) : ''}</small>${inj}<span class="pr">${pt ? f1(pt.v) : pr == null ? '–' : f1(pr)}</span></button>`;
  }

  /** Automatisch speichern (Server oder Browser), kurz nach jeder Änderung; keine Neuberechnung währenddessen */
  let timer: ReturnType<typeof setTimeout> | null = null, inflight: Promise<void> | null = null, saving = false, saveErr = '', hasErr = false;
  const stText = () => (document.documentElement.classList.contains('ffl-beta') && !(globalThis as any).fflOwnLg && !saveErr) ? T('Beta: Änderungen gelten nur in dieser Ansicht – es wird nichts gespeichert', 'Beta: changes apply to this view only – nothing is saved') : saveErr || (saving || timer ? T('Speichert …', 'Saving …') : hasErr ? T('Nicht gespeichert – erst den Hinweis oben beheben', 'Not saved – fix the issue above first') : T('✓ Änderungen werden automatisch gespeichert', '✓ Changes are saved automatically'));
  const setSt = () => { const s = root.querySelector('#ffe-st'); if (s) { s.className = 'ast' + (saveErr ? ' bad' : saving || timer ? ' busy' : ''); s.textContent = stText(); } };
  async function saveOnce(): Promise<void> {
    if (rid == null || !dirty() || hasErr) return;
    const snap = JSON.stringify([starters, ol]), st0 = starters.slice(), ol0 = ol;
    saving = true; setSt();
    let err: string | null = null, offline = false;
    if (o.cloud) {
      // Netzabbruch (Safari: „Load failed“, sonst „Failed to fetch“) trotz gespeicherter Daten möglich: Speichern ist wiederholbar
      const net = (e: string | null) => !!e && /load failed|failed to fetch|networkerror|network request failed|typeerror/i.test(e);
      err = await o.cloud.save(week, st0, ol0);
      for (let k = 0; k < 2 && net(err); k++) { await new Promise(r => setTimeout(r, 700 * (k + 1))); err = await o.cloud.save(week, st0, ol0); }
      if (net(err)) { offline = true; err = T('keine Verbindung zum Server – wird bei der nächsten Änderung erneut versucht', 'no connection to the server – will retry with the next change'); }
    }
    saving = false;
    if (err) {
      saveErr = `${T('Nicht gespeichert', 'Not saved')}: ${err.replace(/(Spieler|Player) (\S+)/, (_m, w, id) => `${w} ${nameOf(id)}`)}`;
      // vom Server abgelehnt (z. B. gesperrt): zurück auf den zuletzt gespeicherten Stand, damit Anzeige und Liga übereinstimmen
      if (!offline) { const b = JSON.parse(base); starters = b[0]; ol = b[1]; }
      if (root.isConnected) render(); else window.alert(saveErr);
      return;
    }
    saveErr = '';
    const w = String(week), r = String(rid);
    (o.store.lineups[w] ||= {})[r] = st0.slice();
    if (ol0.kind === 'team' && !ol0.team) { if (o.store.ol[w]) delete o.store.ol[w][r]; } else (o.store.ol[w] ||= {})[r] = ol0;
    if (!o.cloud) o.saveStore(o.store);
    base = snap; savedAny = true;
    if (dirty()) return saveOnce();  // während des Speicherns weiter geändert
    setSt();
  }
  flush = async () => {
    if (timer) { clearTimeout(timer); timer = null; }
    while (inflight) await inflight;
    if (dirty() && !hasErr) { inflight = saveOnce().finally(() => { inflight = null; }); await inflight; }
  };
  const queueSave = () => {
    if (!dirty() || hasErr) { setSt(); return; }
    if (timer) clearTimeout(timer);
    saveErr = '';
    timer = setTimeout(() => { timer = null; void flush(); }, o.cloud ? 500 : 0); setSt();
  };

  /** Spielerprofil als Ebene über der Aufstellung; einziger Weg zurück ist „Zurück zur Aufstellung“ (Änderungen bleiben erhalten) */
  function openProfile(pid: string) {
    const name = P[pid]?.full_name || nameOf(pid), fn = (window as any).fflPlayerHtml as ((n: string) => string) | undefined;
    const html = fn ? fn(name) : '';
    const ov = document.createElement('div'); ov.className = 'ffe-prof'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', name);
    ov.innerHTML = `<div class="pf-top"><button type="button" class="pf-back">← ${T('Zurück zur Aufstellung', 'Back to lineup')}</button></div><div class="pf-body">${html || `<h2>${esc(name)}</h2><p class="note">${esc(posOf(pid))} · ${esc(teamOf(pid) || 'FA')}</p>`}</div>`;
    ov.querySelector('.psearch')?.remove(); ov.querySelectorAll('.retbar,.ret').forEach(e => e.remove());
    // Klicks im Profil nicht an die Website weiterreichen (keine Navigation weg von der Aufstellung)
    const body = ov.querySelector<HTMLElement>('.pf-body')!;
    body.addEventListener('click', e => { e.stopPropagation(); if ((e.target as Element).closest('a[href],[data-player],[data-goto],[data-team],[data-rteam]')) e.preventDefault(); });
    const back = () => { ov.remove(); document.removeEventListener('keydown', esc1); };
    const esc1 = (e: KeyboardEvent) => { if (e.key === 'Escape') back(); };
    ov.querySelector('.pf-back')!.addEventListener('click', back); document.addEventListener('keydown', esc1);
    root.appendChild(ov); ov.scrollTop = 0; (ov.querySelector('.pf-back') as HTMLElement).focus();
  }

  /** Farbe je echter Position (Text dunkel auf hellem Grund, gut lesbar in hell und dunkel) */
  const PCOL: Record<string, string> = { QB: '#ff6b8b', RB: '#2ecc8f', WR: '#5aa9ff', TE: '#ffa94d', K: '#b48cff', DEF: '#b9a08f', DL: '#ffd43b', LB: '#4dd4d4', DB: '#a9e34b' };
  /** Anstoß bzw. Spielstatus des NFL-Teams; ab Anstoß ist der Spieler gesperrt */
  const kickTxt = (tm: string) => {
    if (!tm) return ''; if (!playing.has(tm)) return 'BYE';
    const k = KICK[tm]; if (!k) return '';
    if (k.st === 'post') return T('beendet', 'final');
    if (k.st === 'in') return T('läuft', 'live');
    if (!Number.isFinite(k.t)) return '';
    const d = new Date(k.t), wd = d.toLocaleDateString(T('de-DE', 'en-US'), { weekday: 'short' }).replace('.', ''), hm = d.toLocaleTimeString(T('de-DE', 'en-US'), { hour: '2-digit', minute: '2-digit' });
    return `${wd} ${hm}`;
  };
  /** Kurzform für Bank und Auswahl: „Fr 02:15“, „läuft“, „vorbei“ */
  const kickShort = (tm: string) => {
    if (!tm || !playing.has(tm)) return ''; const k = KICK[tm]; if (!k) return '';
    if (k.st === 'post') return T('vorbei', 'final'); if (k.st === 'in') return T('läuft', 'live');
    if (!Number.isFinite(k.t)) return '';
    const d = new Date(k.t); return `${d.toLocaleDateString(T('de-DE', 'en-US'), { weekday: 'short' }).replace('.', '')} ${d.toLocaleTimeString(T('de-DE', 'en-US'), { hour: '2-digit', minute: '2-digit' })}`;
  };
  /** Duell-Gruppe nach echter Position (leere Plätze nach Kaderplatz-Typ) */
  const GRP: Record<string, string> = { QB: 'QB', RB: 'RBTE', TE: 'RBTE', WR: 'WR', DL: 'DL', LB: 'LB', DB: 'DB', K: 'K', DEF: 'DEF' };
  const SLOTGRP: Record<string, string> = { QB: 'QB', SUPER_FLEX: 'QB', RB: 'RBTE', TE: 'RBTE', WRRB_FLEX: 'RBTE', FLEX: 'RBTE', WR: 'WR', REC_FLEX: 'WR', K: 'K', DEF: 'DEF', IDP_FLEX: 'LB' };
  const OFFGS = new Set(['QB', 'RBTE', 'WR']);
  const posList = (pid: string) => [P[pid]?.position, ...((P[pid]?.fantasy_positions || []) as string[])].filter((x, k, a) => x && a.indexOf(x) === k) as string[];
  // wie die Berechnung (build.ts group): fester Platz zählt für die Gruppe des Platzes, Flex-Plätze für die Position des Spielers
  const grpOf = (i: number) => {
    const pid = starters[i], sl = slots[i], filled = !!pid && pid !== '0';
    if (filled && /^(FLEX|REC_FLEX|SUPER_FLEX|WRRB_FLEX)$/.test(sl)) { for (const f of posList(pid)) { const g = GRP[GROUP[f] || '']; if (g && OFFGS.has(g)) return g; } }
    if (filled && sl === 'IDP_FLEX') { const g = GRP[GROUP[posOf(pid)] || '']; if (g) return g; }
    return SLOTGRP[sl] || GRP[GROUP[sl] || ''] || 'LB';
  };
  const GNAME: Record<string, [string, string]> = { QB: ['QB', 'QB'], RBTE: ['RB + TE', 'RB + TE'], WR: ['WR', 'WR'], DL: ['DL', 'DL'], LB: ['LB', 'LB'], DB: ['DB', 'DB'] };
  // Streuung je Spieler (Faustregel): 55 % der Projektion, mindestens 2,5 Punkte; laufendes Spiel halb, beendetes 0
  const sdOf = (v: number, st: string) => st === 'post' ? 0 : Math.max(2.5, .55 * Math.max(0, v)) * (st === 'in' ? .5 : 1);
  const PHI = (z: number) => { const s = z < 0 ? -1 : 1, x = Math.abs(z) / Math.SQRT2, k = 1 / (1 + .3275911 * x); return .5 * (1 + s * (1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - .284496736) * k + .254829592) * k * Math.exp(-x * x))); };
  function oppCounts() {
    // Zahl je Gruppe und Punkte: beendete Spiele mit echten Punkten (Kennung 'fin'), sonst Prognose
    // Spielstatus je Gegnerspieler über sein NFL-Team (ESPN): post = gespielt, in = läuft, pre = spielt noch
    const op = oppSide(), c: Record<string, number> = {}, pt: Record<string, number> = {}, fin: Record<string, number> = {}, sts: Record<string, string[]> = {}, vr: Record<string, number> = {};
    const ids = new Set<string>(((R as any[]).find(r => r.roster_id === op?.t)?.players || []) as string[]);
    const teamByName = (n: string) => { for (const id of ids) { const x = P[id]; if (x && (x.full_name === n || `${x.first_name} ${x.last_name}` === n)) return x.team || ''; } for (const id in P) if (P[id]?.full_name === n) return P[id].team || ''; return ''; };
    for (const q of (op && Array.isArray(op.p) ? op.p : []) as any[]) {
      const g = ({ QB: 'QB', RBTE: 'RBTE', WR: 'WR', DL: 'DL', LB: 'LB', DB: 'DB' } as Record<string, string>)[q[2]] || GRP[GROUP[q[1]] || '']; if (!g) continue;
      const st = KICK[teamByName(q[0])]?.st || 'pre';
      c[g] = (c[g] || 0) + 1; pt[g] = (pt[g] || 0) + qv(q); vr[g] = (vr[g] || 0) + sdOf(qv(q), st) ** 2; if (st === 'post') fin[g] = (fin[g] || 0) + 1; (sts[g] ||= []).push(st);
    }
    return { c, pt, fin, sts, vr, has: !!op };
  }

  /** Aufstellungsliste, nach Duellen sortiert: je Duell deine Offense-Spieler und deine IDP-Spieler; rechts die Leiste mit der Zahl der Gegner im Duell */
  function listHtml() {
    const row = (i: number) => {
      const sl = slots[i], pid = starters[i], empty = !pid || pid === '0', pt = empty ? null : ptsOf(pid), lk = !empty && locked(pid);
      const p: any = empty ? {} : (P[pid] || {}), tm = empty ? '' : teamOf(pid), gg = grpOf(i);
      const g = gg === 'RBTE' ? (empty ? (GROUP[sl] === 'TE' ? 'TE' : 'RB') : (GROUP[posOf(pid)] === 'TE' ? 'TE' : 'RB')) : gg, col = PCOL[g] || '#c9ced6';
      const pl = empty ? '' : posList(pid).filter(x => x !== 'DEF').join('/') || posOf(pid);
      const flex = /FLEX/.test(sl), selOk = !!sel && !sel.startsWith('ol:') && okFor(sl, sel) && !lk, kt = empty ? '' : kickTxt(tm);
      return `<div class="lrow${selOk ? ' hint' : ''}${lk ? ' lk' : ''}${empty ? ' e' : ''}" style="--pc:${col}" data-slot="${i}" tabindex="0" role="button" aria-label="${esc(LABEL[sl] || sl)}: ${esc(empty ? T('leer', 'empty') : nameOf(pid))}">`
        + `<span class="sb${flex ? ' fx' : ''}"><b>${esc(empty ? (SPOT[sl] || LABEL[sl] || sl) : (g === 'K' || g === 'DEF' ? posOf(pid) : g))}</b>${flex && !empty ? `<small>${esc(SPOT[sl] || 'FLEX')}</small>` : ''}</span>`
        + `<span class="pn">${empty ? `<i>${T('Leer · antippen', 'Empty · tap')}</i>` : `<b><span class="fnm">${esc(nameOf(pid))}</span><span class="snm">${two(nameOf(pid), posOf(pid) === 'DEF')}</span></b><small>${esc(matchTxt(tm))}${p.injury_status ? ` · <em class="lu-inj">${esc(p.injury_status)}</em>` : ''}${kt ? ` · <span class="kt${lk ? ' on' : ''}">${esc(kt)}</span>` : ''}</small>`}</span>`
        + `<span class="pp${pt?.act || KICK[teamOf(pid)]?.st === 'post' ? ' act' : ''}">${pt ? f1(pt.v) : ''}</span></div>`;
    };
    const { c, pt, fin, sts, vr, has } = oppCounts();
    const bar = (gs: string[]) => {
      if (!has) return '';
      const n = gs.reduce((a, g) => a + (c[g] || 0), 0), nm = gs.map(g => GNAME[g]?.[0] || g).join(' / ');
      const sum = gs.reduce((a, g) => a + (pt[g] || 0), 0), nf = gs.reduce((a, g) => a + (fin[g] || 0), 0);
      const lab = nf === 0 ? T('Prog.', 'proj.') : nf >= n ? T('Pkt.', 'pts') : T('Pkt.+Prog.', 'pts+proj');
      return `<div class="lu-ob" role="button" tabindex="0" data-oppbox="${gs.join(',')}" style="--pc:${PCOL[gs[0] === 'RBTE' ? 'RB' : gs[0]] || '#c9ced6'}" title="${T('Antippen: Gegner-Spieler aufklappen', 'Tap: show opponent players')}"><span class="lu-cn"><span class="lu-on">${T('Gegner', 'Opp.')}</span><b>${n}</b><span class="lu-og">${esc(nm)}</span></span><span class="lu-dots" title="${T('● gespielt · ◐ läuft · ○ spielt noch', '● played · ◐ live · ○ to play')}">${gs.flatMap(g => sts[g] || []).sort((a, b) => ['post', 'in', 'pre'].indexOf(a) - ['post', 'in', 'pre'].indexOf(b)).slice(0, 8).map(st => `<i class="s-${st}"></i>`).join('')}</span>${n ? `<span class="lu-pt"><b>${f1(sum)}</b><small>${lab}</small></span>` : ''}</div>`;
    };
    const idx = (gs: string[]) => slots.map((_, i) => i).filter(i => gs.includes(grpOf(i)));
    // Strich links vom Gegnerkasten: eigene Punkte (erzielt bzw. Prognose) im Verhältnis zum Gegner; voll = du punktest bzw. stoppst ihn
    // Summe über dem Strich: aufgeklappt kleiner und ab dreistellig ohne Nachkommastelle
    const fS = (v: number) => Math.abs(v) >= 100 ? String(Math.round(v)) : f1(v);
    const fS2 = (v: number) => `<span class="l">${f1(v)}</span><span class="s">${fS(v)}</span>`;
    const meter = (a: number[], opp: string[]) => {
      if (!has) return '';
      const me = a.reduce((x, i) => x + (ptsOf(starters[i])?.v || 0), 0), ov = opp.reduce((x, g) => x + (pt[g] || 0), 0);
      // grün: vorn · gelb: hinten, Chance mindestens 30 % · rot: Chance unter 30 %
      const v2 = a.reduce((x, i) => { const q = ptsOf(starters[i]); return q ? x + sdOf(q.v, q.act ? 'post' : KICK[teamOf(starters[i])]?.st || 'pre') ** 2 : x; }, 0) + opp.reduce((x, g) => x + (vr[g] || 0), 0);
      const sd = Math.sqrt(v2), win = me >= ov, pw = sd > 0 ? PHI((me - ov) / sd) : win ? 1 : 0, cls = win ? 'win' : pw >= .3 ? 'close' : 'lose';
      const fr = ov > 0 ? Math.min(1, me / ov) : 1;
      return `<div class="lu-me ${cls}" title="${T('Deine Punkte', 'Your points')} ${f1(me)} · ${T('Gegner', 'Opponent')} ${f1(ov)} · ${T('Streuung', 'Std. dev.')} ±${f1(sd)} · ${T('Chance', 'Chance')} ${Math.round(pw * 100)} %"><small>${fS2(me)}</small><span class="tr"><i style="height:${(fr * 100).toFixed(1)}%"></i></span></div>`;
    };
    // Gegner-Spalte (aufgeklappt): Strich mit seinen Punkten in der Mitte, dann seine Spieler gespiegelt (Punkte · Name · Position)
    const oppPanel = (a: number[], gs: string[]) => {
      const op = oppSide(); if (!op || !Array.isArray(op.p)) return '';
      const team = oppTeamOf(op), idOf = oppId(op), ORD = ['QB', 'RB', 'TE', 'WR', 'DL', 'LB', 'DB'];
      const list = (op.p as any[]).filter(q => gs.includes(duelOf(q))).sort((x, y) => ORD.indexOf(fineOf(x)) - ORD.indexOf(fineOf(y)) || qv(y) - qv(x));
      const me = a.reduce((x, i) => x + (ptsOf(starters[i])?.v || 0), 0), ov = list.reduce((x, q) => x + qv(q), 0), fr = me > 0 ? Math.min(1, ov / me) : 1;
      const rows = list.map(q => { const fg = fineOf(q), done = KICK[team(q[0])]?.st === 'post';
        const pid = idOf(q[0]);
        return `<div class="orow" style="--pc:${PCOL[fg] || '#c9ced6'}"><span class="pp${done ? ' act' : ''}">${f1(qv(q))}</span><span class="pn"${pid ? ` data-opid="${esc(pid)}"` : ''}><b>${two(q[0])}</b></span><span class="sb"><b>${esc(fg)}</b></span></div>`; }).join('');
      return `<div class="lu-op" role="button" tabindex="0" aria-label="${T('Gegner zuklappen', 'Close opponent')}"><div class="lu-me opm"><small>${fS(ov)}</small><span class="tr"><i style="height:${(fr * 100).toFixed(1)}%"></i></span></div><div class="lst opl">${rows || `<div class="orow e"><span class="pn"><i>${T('niemand', 'nobody')}</i></span></div>`}</div></div>`;
    };
    const blk = (t: string, mine: string[], opp: string[]) => { const a = idx(mine), m = opp.length > 0 && has, k = opp.join(','); return a.length ? `<div class="lu-b"><div class="lu-bt">${t}</div><div class="lu-bw${m ? ' m' : ''}${m && openD.has(k) ? ' open' : ''}" data-duel="${k}"><div class="lst">${a.map(row).join('')}</div>${opp.length ? `<div class="lu-side">${meter(a, opp)}${bar(opp)}</div>` : ''}${m ? oppPanel(a, opp) : ''}</div></div>` : ''; };
    const MODES: Record<number, [string[], string[], string, string][]> = {
      3: [[['QB'], ['DL'], T('Duell 1 · Passspiel', 'Duel 1 · Pass game'), 'QB ↔ DL'], [['RBTE'], ['LB'], T('Duell 2 · Laufspiel', 'Duel 2 · Ground game'), 'RB+TE ↔ LB'], [['WR'], ['DB'], T('Duell 3 · Passempfänger', 'Duel 3 · Receivers'), 'WR ↔ DB']],
      1: [[['RBTE', 'WR'], ['DL', 'LB', 'DB'], T('Duell · Offense gegen IDP', 'Duel · Offense vs IDP'), 'RB+TE+WR ↔ DL+LB+DB']],
    };
    const mode = MODES[(data.duels || 3) === 1 ? 1 : 3];
    // erst die ganze Offense (je Duell), dann die ganze Defense (je Duell), dann Kicker & Team-Defense
    let h = `<h2 class="lu-s">Offense</h2>`;
    if ((data.duels || 3) === 1) h += `<div class="lu-d"><h3 class="lu-h">${T('Quarterback · punktet direkt', 'Quarterback · scores directly')}</h3>${blk('', ['QB'], [])}</div>`;
    for (const [off, idp, t, sub] of mode) h += `<div class="lu-d"><h3 class="lu-h">${t} <span>${sub}</span></h3>${blk('', off, idp)}</div>`;
    h += `<h2 class="lu-s">Defense</h2>`;
    for (const [off, idp, t, sub] of mode) h += `<div class="lu-d"><h3 class="lu-h">${t} <span>${sub}</span></h3>${blk('', idp, off)}</div>`;
    const kIdx = idx(['K']), dIdx = idx(['DEF']), op0 = oppSide();
    const kOpp = op0 && has ? (() => { const pu = +op0.pu || 0, fd = +op0.fd || 0, n = pu + fd;
      return `<div class="lu-side"><div class="lu-ob kdef" style="--pc:${PCOL.DEF}" title="${T('Projizierte Stops der gegnerischen DEF', 'Projected stops of the opposing DEF')}: ${f1(pu)} ${T('erzwungene Punts', 'forced punts')} + ${f1(fd)} ${T('4th-Down-Stops', '4th-down stops')} = ${f1(+op0.st || 0)} ${T('Pkt.', 'pts')}"><span class="lu-cn"><span class="lu-on">${T('Gegner-DEF', 'Opp. DEF')}</span><b>${esc(op0.def || '–')}</b></span><span class="lu-pt"><b>${f1(n)}</b><small>${T('proj. Stops', 'proj. stops')}</small></span></div></div>`; })() : '';
    const kMe = kIdx.reduce((x, i) => x + (ptsOf(starters[i])?.v || 0), 0), kSt = op0 ? +op0.st || 0 : 0;
    const kMeter = op0 && has ? `<div class="lu-me ${kMe >= kSt ? 'win' : kMe >= .7 * kSt ? 'close' : 'lose'}" title="${T('Kicker', 'Kicker')} ${f1(kMe)} · ${T('Stop-Punkte der Gegner-DEF', 'opp. DEF stop points')} ${f1(kSt)}"><small>${f1(kMe)}</small><span class="tr"><i style="height:${(kSt > 0 ? Math.min(1, kMe / kSt) * 100 : 100).toFixed(1)}%"></i></span></div>` : '';
    const kBlk = kIdx.length || dIdx.length ? `<div class="lu-b"><div class="lu-bw m"><div class="lst">${kIdx.concat(dIdx).map(row).join('')}</div>${kOpp.replace('<div class="lu-side">', `<div class="lu-side">${kMeter}`)}</div></div>` : '';
    h += `<div class="lu-d"><h3 class="lu-h">${T('Kicker & Team-Defense', 'Kicker & team defense')}</h3>${kBlk}</div>`;
    return `<div class="lineup">${h}</div>`;
  }

  function render() {
    if (rid == null) {
      root.innerHTML = `<div class="ffe-in"><div class="hd"><h2>${T('Aufstellung · Woche', 'Lineup · Week')} ${week}</h2>${o.asTab ? '' : `<button class="x" aria-label="${T('Schließen', 'Close')}">×</button>`}</div>
        <label class="lbl">${T('Welches Team gehört dir?', 'Which team is yours?')}<select id="ffe-team"><option value="">${T('Team wählen', 'Pick team')}</option>${teams.map(t => `<option value="${t.id}">${esc(t.mgr)}</option>`).join('')}</select></label></div>`;
      root.querySelector('.x')?.addEventListener('click', close);
      root.querySelector('#ffe-team')!.addEventListener('change', e => { rid = +(e.target as HTMLSelectElement).value || null; init(); base = JSON.stringify([starters, ol]); render(); });
      return;
    }
    const me = teams.find(t => t.id === rid), on = new Set(starters);
    const bench = (roster().players || []).filter((p: string) => !on.has(p));
    const groups = GORDER.map(g => [g, bench.filter((p: string) => GROUP[posOf(p)] === g).sort((a: string, b: string) => (proj(b) ?? -99) - (proj(a) ?? -99))] as [string, string[]]).filter(([, a]) => a.length);
    const total = starters.reduce((a, p) => a + (p !== '0' ? proj(p) ?? 0 : 0), 0);
    const errs = validateLineup(starters, slots, roster(), P);
    const olErr = ol.kind === 'players' && ol.players.length ? validateOLPick(ol, P, OLPOS) : [];
    hasErr = errs.length + olErr.length > 0;
    const olList = olq.trim().length >= 2 ? OLALL.filter(p => (p.name + ' ' + p.team).toLowerCase().includes(olq.trim().toLowerCase())).slice(0, 30) : [];
    const olTeams = Object.entries(OLP).sort((a: any, b: any) => (b[1].fp + b[1].fr) - (a[1].fp + a[1].fr)) as [string, any][];
    root.innerHTML = `<div class="ffe-in">
      <div class="hd"><h2>${T('Aufstellung · Woche', 'Lineup · Week')} ${week}</h2>${o.asTab ? '' : `<button class="x" aria-label="${T('Schließen', 'Close')}">×</button>`}</div>
      <div class="meta"><span>${esc(me?.mgr)}</span><span>${T('Prognose der Starter', 'Starters projected')} <b>${f1(total)}</b></span></div>
      <div class="grid">
        <div class="main">${oppRow()}${listHtml()}</div>
        <div class="side">
          <div class="bench z" data-bench="1"><h3>${T('Bank', 'Bench')}</h3>${groups.map(([g, a]) => `<div class="grp"><span class="gl" style="--pc:${PCOL[g] || '#c9ced6'}">${g}</span><div class="chips">${a.map(p => chip(p)).join('')}</div></div>`).join('') || `<p class="note">${T('Alle Spieler stehen auf dem Feld.', 'All players are on the field.')}</p>`}${roster().ex.length ? `<p class="note">${T('Taxi Squad und IR (nicht startberechtigt)', 'Taxi squad and IR (not eligible)')}: ${roster().ex.map(p => esc(short(nameOf(p)))).join(', ')}</p>` : ''}</div>
          <div class="olbox"><h3>Offensive Line</h3>
            ${week >= (data.olAutoFrom ?? 99) ? (() => { const qi = slots.indexOf('QB'), t = qi >= 0 ? teamOf(starters[qi]) : '', g = t ? OLP[t] : null; return `<p class="note">${t ? T(`Automatisch die Line deines Quarterbacks: <b>${esc(t)}</b>`, `Automatically your quarterback's line: <b>${esc(t)}</b>`) + (g ? ` · Pass ${f1(g.gp)} · ${T('Lauf', 'Run')} ${f1(g.gr)}` : '') : T('Automatisch die Line deines Quarterbacks – stell einen QB auf.', 'Automatically your quarterback\'s line – start a QB.')}</p>`; })() : `${OL_PLAYERS_ENABLED ? `<div class="seg" role="tablist"><button data-olk="team" class="${ol.kind === 'team' ? 'on' : ''}">${T('Ganze Line', 'Whole line')}</button><button data-olk="players" class="${ol.kind === 'players' ? 'on' : ''}">${T('Einzelne Spieler', 'Single players')}</button></div>` : ''}
            ${ol.kind === 'team'
              ? `<select id="ffe-olt"><option value="">${T('automatisch (OL des eigenen QB)', 'automatic (your QB\'s OL)')}</option>${olTeams.map(([t, g]) => `<option value="${t}"${ol.kind === 'team' && ol.team === t ? ' selected' : ''}>${t} · Pass ${f1(g.gp)} · ${T('Lauf', 'Run')} ${f1(g.gr)}</option>`).join('')}</select>`
              : `<p class="note">${T('Je einen Tackle (T), Guard (G) und Center (C) aus beliebigen Teams auf die drei Plätze an der Line ziehen. Die Wertung dafür ist noch offen, bis dahin zählt die Wahl neutral.', 'Drag one tackle (T), guard (G) and center (C) from any teams onto the three spots on the line. Scoring for this is not final yet; until then the pick counts as neutral.')}</p>
                 <input id="ffe-olq" placeholder="${T('Name oder Team suchen, z. B. BUF', 'Search name or team, e.g. BUF')}" value="${esc(olq)}" autocomplete="off">
                 <div class="chips ol">${olList.map(p => `<button class="chip olc${sel === 'ol:' + p.id ? ' on' : ''}" data-olp="${esc(p.id)}"${OL_SLOTS.includes(p.role) ? '' : ` disabled title="${T('Position unbekannt', 'Position unknown')}"`}><b>${esc(short(p.name))}</b><small>${esc(p.role)} · ${esc(p.team)}${p.injury ? ' · ' + esc(p.injury) : ''}</small></button>`).join('') || (olq.trim().length >= 2 ? `<p class="note">${T('Kein OL-Spieler gefunden.', 'No OL player found.')}</p>` : '')}</div>`}`}
          </div>
        </div>
      </div>
      <div class="err">${esc(trList([...errs, ...olErr]).slice(0, 4).join(' · ') || msg)}</div>
      <footer><button class="opt" id="ffe-opt" title="${T('Beste Aufstellung nach Duell-Wertung', 'Best lineup under duel scoring')}">${T('Optimal', 'Optimize')}</button><button class="sec" id="ffe-reset"${(globalThis as any).fflOwnLg ? ' style="display:none"' : ''} title="${T('Sleeper-Aufstellung übernehmen', 'Use Sleeper lineup')}">${T('Wie Sleeper', 'From Sleeper')}</button></footer><p id="ffe-st" class="ast">${esc(stText())}</p>
      <p class="note">${o.cloud ? T('Jede Änderung gilt sofort für die ganze Liga. Punkte und Prognosen der Seite werden aktualisiert, sobald du die Aufstellung verlässt.', 'Every change counts for the whole league right away. Points and forecasts on the site update once you leave the lineup.') : T('Gespeichert wird nur in diesem Browser. Mit Anmeldung gilt die Aufstellung für die ganze Liga.', 'Saved only in this browser. Sign in to make the lineup count for the whole league.')}</p>
    </div>`;
    bind();
    queueSave();
  }

  // ---------- Platzieren ----------
  function dropOnSlot(pid: string, j: number, from: number | null) {
    const slot = slots[j];
    if (locked(pid) || locked(starters[j])) { msg = T('Gesperrt: Das Spiel hat schon begonnen.', 'Locked: the game has already started.'); return; }
    if (!okFor(slot, pid)) { msg = T(`${nameOf(pid)} passt nicht auf ${LABEL[slot] || slot}.`, `${nameOf(pid)} does not fit ${LABEL[slot] || slot}.`); return; }
    const prev = starters[j];
    if (from != null) starters[from] = prev && prev !== '0' && okFor(slots[from], prev) ? prev : '0';
    else { const k = starters.indexOf(pid); if (k >= 0) starters[k] = '0'; }
    starters[j] = pid; msg = '';
  }
  function dropOnBench(from: number) { if (locked(starters[from])) { msg = T('Gesperrt: Das Spiel hat schon begonnen.', 'Locked: the game has already started.'); return; } starters[from] = '0'; msg = ''; }
  function dropOl(id: string, i: number) {
    const slot = OL_SLOTS[i], pl = OLALL.find(p => p.id === id);
    if (!pl || pl.role !== slot) { msg = T(`${pl ? pl.name : id} ist ${OL_SLOT_NAME[pl?.role || ''] || 'ohne feste Position'} und passt nicht auf den ${OL_SLOT_NAME[slot]}-Platz.`, `${pl ? pl.name : id} is ${pl?.role || 'without a fixed position'} and does not fit the ${slot} spot.`); return; }
    const cur = (ol.kind === 'players' ? ol.players : []).filter(p => p.id !== id && p.role !== slot);
    cur.push({ id, role: slot }); cur.sort((a, b) => OL_SLOTS.indexOf(a.role) - OL_SLOTS.indexOf(b.role));
    ol = { kind: 'players', players: cur }; msg = '';
  }

  // ---------- Drag & Drop mit Pointer-Events (Maus, Stift, Finger) ----------
  function bind() {
    root.querySelector('.x')?.addEventListener('click', close);
    root.querySelector('#ffe-opt')!.addEventListener('click', () => openOptimizer());
    root.querySelectorAll<HTMLElement>('[data-oppg]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); oppAnalysis(b); }));
    root.querySelectorAll<HTMLElement>('[data-oppbox], .lu-op').forEach(b => b.addEventListener('click', e => { e.stopPropagation();
      const nm = (e.target as Element)?.closest?.('[data-opid]') as HTMLElement | null; if (nm) { openProfile(nm.dataset.opid!); return; }
      const w = b.closest('.lu-bw') as HTMLElement | null; if (!w) return; const k = w.dataset.duel || ''; const on = !w.classList.contains('open');
      w.classList.toggle('open', on); if (on) openD.add(k); else openD.delete(k); }));
    root.querySelector('#ffe-reset')!.addEventListener('click', () => { const x = (mn || []).find((x: any) => x.roster_id === rid); starters = (x?.starters || slots.map(() => '0')).slice(); msg = T('Sleeper-Aufstellung übernommen.', 'Sleeper lineup applied.'); render(); });
    root.querySelectorAll<HTMLButtonElement>('[data-olk]').forEach(b => b.addEventListener('click', () => { ol = b.dataset.olk === 'team' ? { kind: 'team', team: '' } : { kind: 'players', players: [] }; render(); }));
    root.querySelector('#ffe-olt')?.addEventListener('change', e => { ol = { kind: 'team', team: (e.target as HTMLSelectElement).value }; render(); });
    // OL-Blöcke auf dem Feld antippen → OL-Auswahl öffnen
    if (week < (data.olAutoFrom ?? 99)) root.querySelector('.olt')?.addEventListener('click', () => { const sel = root.querySelector<HTMLSelectElement>('#ffe-olt'); if (!sel) return; sel.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => { sel.focus(); try { (sel as any).showPicker?.(); } catch { /* nicht überall erlaubt */ } }, 350); });
    const q = root.querySelector<HTMLInputElement>('#ffe-olq');
    q?.addEventListener('input', () => { olq = q.value; const pos = q.selectionStart; render(); const n = root.querySelector<HTMLInputElement>('#ffe-olq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } });

    const drags = root.querySelectorAll<HTMLElement | SVGElement>('[data-pid], [data-olp], [data-slot], g[data-ol]');
    drags.forEach(el => el.addEventListener('pointerdown', (ev: Event) => startDrag(ev as PointerEvent, el)));
    root.querySelectorAll<HTMLElement>('[data-slot]').forEach(g => g.addEventListener('keydown', e => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); if (!tapTarget(g)) openPicker(+g.dataset.slot!); } }));
  }
  type Src = { pid: string; from: number | null; ol: boolean; olFrom: number | null };
  function srcOf(el: Element): Src | null {
    const d = (el as HTMLElement).dataset;
    if (d.pid) return { pid: d.pid, from: null, ol: false, olFrom: null };
    if (d.olp) return { pid: d.olp, from: null, ol: true, olFrom: null };
    if (d.slot != null) { const i = +d.slot, p = starters[i]; return p && p !== '0' ? { pid: p, from: i, ol: false, olFrom: null } : null; }
    if (d.ol != null) { const i = +d.ol, p = ol.kind === 'players' ? ol.players.find(x => x.role === OL_SLOTS[i]) : undefined; return p ? { pid: p.id, from: null, ol: true, olFrom: i } : null; }
    return null;
  }
  function tapTarget(el: Element) {
    const d = (el as HTMLElement).dataset;
    if (sel && d.slot != null && !sel.startsWith('ol:')) { const from = starters.indexOf(sel); dropOnSlot(sel, +d.slot, from >= 0 ? from : null); sel = null; render(); return true; }
    if (sel && d.ol != null && sel.startsWith('ol:')) { dropOl(sel.slice(3), +d.ol); sel = null; render(); return true; }
    return false;
  }
  function startDrag(ev: PointerEvent, el: Element) {
    if (ev.button > 0) return;
    const s = srcOf(el);
    if (!s) { if (!tapTarget(el) && (el as HTMLElement).dataset.slot != null) openPicker(+(el as HTMLElement).dataset.slot!); return; }
    // gesperrt: Profil über den Namen bleibt erreichbar, nur Tauschen und Ziehen sind gesperrt
    if (!s.ol && locked(s.pid)) { if ((ev.target as Element | null)?.closest?.('.lrow .pn, .chip .cn')) { const x1 = ev.clientX, y1 = ev.clientY; window.addEventListener('pointerup', e => { if (Math.hypot(e.clientX - x1, e.clientY - y1) < 8) setTimeout(() => openProfile(s.pid), 0); }, { once: true }); return; } msg = T('Gesperrt: Das Spiel hat schon begonnen.', 'Locked: the game has already started.'); render(); return; }
    ev.preventDefault();
    const x0 = ev.clientX, y0 = ev.clientY; let ghost: HTMLDivElement | null = null, over: Element | null = null;
    const zones = () => root.querySelectorAll(s.ol ? 'g[data-ol]' : '[data-slot]');
    const ok = (z: Element) => s.ol ? true : (() => { const j = +(z as HTMLElement).dataset.slot!; return okFor(slots[j], s.pid) && !locked(starters[j]); })();
    const move = (e: PointerEvent) => {
      if (!ghost && Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return;
      if (!ghost) {
        ghost = document.createElement('div'); ghost.className = 'ffe-ghost'; ghost.textContent = short(s.ol ? (P[s.pid]?.full_name || s.pid) : nameOf(s.pid));
        root.appendChild(ghost); root.classList.add('dragging');
        zones().forEach(z => z.classList.toggle('ok', ok(z)));
        if (s.from != null) root.querySelector('[data-bench]')?.classList.add('ok');
      }
      ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
      if (e.clientY > innerHeight - 50) root.scrollBy(0, 14); else if (e.clientY < 50) root.scrollBy(0, -14);
      const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot],g[data-ol],[data-bench]') || null;
      if (t !== over) { over?.classList.remove('over'); over = t; over?.classList.add('over'); }
    };
    const off = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); };
    // Browser übernimmt die Geste (Scrollen): nichts auswählen, nichts verschieben
    const cancel = () => { off(); ghost?.remove(); over?.classList.remove('over'); root.classList.remove('dragging'); zones().forEach(z => z.classList.remove('ok')); root.querySelector('[data-bench]')?.classList.remove('ok'); };
    const up = () => {
      off();
      root.classList.remove('dragging');
      if (!ghost) { // kein Ziehen: antippen = auswählen bzw. Ausgewählten hier einsetzen
        if (sel && tapTarget(el)) return;
        if ((ev.target as Element | null)?.closest?.('.chip .cn')) { openProfile(s.pid); return; }
        if (s.from != null) { if ((ev.target as Element | null)?.closest?.('.lrow .pn')) openProfile(s.pid); else openPicker(s.from); return; }
        sel = sel === (s.ol ? 'ol:' : '') + s.pid ? null : (s.ol ? 'ol:' : '') + s.pid; msg = sel ? T('Jetzt den Platz antippen.', 'Now tap the slot.') : ''; render(); return;
      }
      const d = (over as HTMLElement | null)?.dataset;
      if (d?.slot != null && !s.ol) dropOnSlot(s.pid, +d.slot, s.from);
      else if (d?.ol != null && s.ol) dropOl(s.pid, +d.ol);
      else if (d?.bench && s.from != null) dropOnBench(s.from);
      else if (s.olFrom != null && ol.kind === 'players') { const r = OL_SLOTS[s.olFrom]; ol = { kind: 'players', players: ol.players.filter(x => x.role !== r) }; }
      sel = null; root.classList.remove('dragging'); render();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel);
  }

  render();
  // Sprache gewechselt (Zahnrad): neu zeichnen, wenn gerade nichts gezogen wird
  const onLang = () => { if (!root.isConnected) return window.removeEventListener('ffl-lang', onLang); if (!root.classList.contains('dragging') && !root.querySelector('.sheet-bg')) render(); };
  window.addEventListener('ffl-lang', onLang);
  // Spielstatus nachladen (Sperren)
  try {
    const season = L.season, sb = await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${season}`).then(r => r.json());
    for (const ev of sb.events || []) { const t0 = Date.parse(ev.date || ''), st0 = ev.status?.type?.state || 'pre'; for (const c of ev.competitions?.[0]?.competitors || []) { const a = c.team?.abbreviation; if (a) KICK[a === 'WSH' ? 'WAS' : a] = { t: t0, st: st0 }; } }
    for (const ev of sb.events || []) { const st = ev.status?.type?.state; if (st && st !== 'pre') for (const c of ev.competitions?.[0]?.competitors || []) { const a = c.team?.abbreviation; started.add(a === 'WSH' ? 'WAS' : a); } }
    const ns = started.size / 2 | 0;
    lockInfo = () => (ns ? T(`${ns} Spiele laufen oder sind vorbei – deren Spieler sind gesperrt`, `${ns} games live or final – their players are locked`) : T('Noch kein Spiel dieser Woche hat begonnen', 'No game this week has started yet'));
  } catch { lockInfo = () => T('Spielstatus nicht erreichbar – keine Sperren', 'Game status unavailable – no locks'); }
  // nicht neu zeichnen, solange gezogen wird oder die Auswahl offen ist; dann übernimmt das nächste render() die Sperren
  if (root.isConnected && !root.classList.contains('dragging') && !root.querySelector('.sheet-bg')) render();
}

let cssDone = false;
function injectCss() {
  if (cssDone) return; cssDone = true;
  const st = document.createElement('style');
  st.textContent = `
#ffe{position:fixed;inset:0;z-index:99998;background:rgba(10,10,12,.45);overflow:auto;font:15px/1.45 Inter,system-ui,sans-serif;color:var(--k-ink,#0a0a0c);-webkit-user-select:none;user-select:none}
#ffe.tab{top:var(--ffe-top,0px);z-index:59;background:var(--k-sunk,#e9ebef)}#ffe.tab .ffe-in{margin-top:8px;box-shadow:none}
@media(max-width:700px){#ffe.tab .fwrap{position:static}#ffe.tab .ffe-in{margin:0;border-radius:0;padding:12px 6px 10px}#ffe .ffe-in{margin-left:4px;margin-right:4px;padding-left:8px;padding-right:8px}}
#ffe .ffe-in{max-width:1080px;margin:14px auto;background:var(--k-surface2,#f7f8fa);border-radius:18px;padding:16px 16px 12px;box-shadow:0 20px 60px rgba(0,0,0,.25)}
#ffe .hd{display:flex;justify-content:space-between;align-items:center}#ffe h2{margin:0;font:900 italic 24px/1.1 Anton,Inter,sans-serif}
#ffe h3{margin:0 0 8px;font:800 italic 15px Inter,sans-serif}
#ffe .x{width:40px;height:40px;border-radius:50%;border:0;background:var(--k-chip,#e6e9ee);font-size:22px;cursor:pointer}
#ffe .meta .lock{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
#ffe .meta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;color:var(--k-mute,#4b5260);margin:6px 0 2px}#ffe .meta b{color:#e0142a}
#ffe .hint{font-size:13px;color:var(--k-mute,#6b7280);margin:4px 0 10px}#ffe .note{font-size:12.5px;color:var(--k-mute,#6b7280);margin:6px 0}
#ffe .grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
#ffe .ffe-prof{position:fixed;inset:var(--ffe-top,0) 0 0 0;z-index:30;overflow:auto;background:var(--k-bg,#eef0f3);padding:0 14px 40px;-webkit-overflow-scrolling:touch}
#ffe .ffe-prof .pf-top{position:sticky;top:0;z-index:2;padding:10px 0;background:var(--k-bg,#eef0f3)}
#ffe .ffe-prof .pf-back{min-height:44px;padding:0 16px;border-radius:10px;border:0;background:var(--k-ink,#14171c);color:var(--k-bg,#fff);font:800 15px Inter,system-ui,sans-serif;cursor:pointer}
#ffe .lrow .pn{cursor:pointer}#ffe .lrow .pn b{text-decoration:underline;text-decoration-color:color-mix(in srgb,currentColor 30%,transparent);text-underline-offset:3px}
#ffe .lu-s{display:block;margin:18px 0 2px;font:900 italic 20px/1.1 Inter,system-ui,sans-serif;color:var(--k-ink,#14171c)}
#ffe .lu-d{display:block;margin:14px 0 4px}
#ffe .lu-h{display:block;margin:0 0 6px;font:800 13px/1.2 system-ui,sans-serif;color:var(--k-ink,#14171c)}
#ffe .lu-h span{font-weight:700;color:var(--k-mute,#6b7280);margin-left:6px}
#ffe .lu-b{display:block;margin:6px 0 10px}
#ffe .lu-bt{font:800 11px system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--k-mute,#6b7280);margin:0 0 4px 2px}
#ffe .lu-bt:empty{display:none}
#ffe .lu-bw.m{display:flex;align-items:stretch}
#ffe .lu-bw.m>.lst{flex:1 1 0;min-width:0}
#ffe .lu-op{display:flex;gap:4px;flex:0 1 0;min-width:0;width:0;margin-left:-8px;overflow:hidden;opacity:0;cursor:pointer;transition:flex-grow .35s ease,opacity .25s ease,margin .35s ease}
#ffe .lu-bw.open>.lu-op{flex:1 1 25px;opacity:1;margin-left:-4px}
#ffe .lu-op .lst{flex:1 1 0;min-width:0;align-self:start}
#ffe .lu-ob{transition:width .35s ease,opacity .2s ease,padding .35s ease,border-width .35s ease}
#ffe .lu-bw.open .lu-ob{width:0;padding:0;border-width:0;opacity:0;overflow:hidden}
#ffe .lu-bw.open .lu-side{min-height:0}
#ffe .lrow{transition:grid-template-columns .35s ease,gap .35s ease,padding .35s ease}
#ffe .lu-bw.open .lrow{grid-template-columns:30px minmax(0,1fr) auto;gap:6px;padding-right:8px}
#ffe .lu-bw.open .lrow .pn small,#ffe .lu-bw.open .lrow .sb small{display:none}#ffe .lrow .snm,#ffe .lu-bw.open .lrow .fnm{display:none}#ffe .lu-bw.open .lrow .snm{display:block}
#ffe .lu-bw.open .lrow .sb{min-height:26px;padding:1px 2px}#ffe .lu-bw.open .lrow .sb b{font-size:10.5px}
#ffe .lu-bw.open .lrow .pn b,#ffe .orow .pn b{font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
#ffe .lu-bw.open .lrow .pp,#ffe .orow .pp{font-size:14.5px}
#ffe .orow{display:grid;grid-template-columns:auto minmax(0,1fr) 30px;align-items:center;gap:6px;min-height:44px;padding:3px 6px 3px 8px;border-top:1px solid var(--k-line,#dde0e6);border-right:5px solid var(--pc);white-space:nowrap}
#ffe .orow:first-child{border-top:0}#ffe .orow .pn{min-width:0;text-align:right}#ffe .orow .pn i{color:var(--k-mute,#6b7280)}
#ffe .orow .sb{display:flex;align-items:center;justify-content:center;min-height:26px;border-radius:7px;background:var(--pc);color:#14171c}#ffe .orow .sb b{font:900 10.5px system-ui,sans-serif}
#ffe .orow .pp{font:800 14.5px system-ui,sans-serif;font-style:italic;color:var(--k-mute,#6b7280);font-variant-numeric:tabular-nums}#ffe .orow .pp.act{font-style:normal;color:var(--k-ink,#14171c)}
#ffe .lu-me.opm .tr i{background:var(--k-mute,#8a919c)}
#ffe .lu-bw.open .lu-side{gap:0}#ffe .lu-bw.open .lu-me small{font-size:8.5px}#ffe .lu-me small .s,#ffe .lu-bw.open .lu-me small .l{display:none}#ffe .lu-bw.open .lu-me small .s{display:inline}#ffe .lu-bw.open>.lu-op{margin-left:-4px;gap:4px}

#ffe .lu-bw.open .lrow{gap:4px;padding-right:4px}#ffe .orow{gap:4px;padding-left:4px}
#ffe .lu-bw.open .lrow .snm span,#ffe .orow .pn b span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ffe .lu-bw.open .lrow .pn b,#ffe .orow .pn b{font-size:13px;line-height:1.15}
#ffe .lu-bw.open .lrow .snm span:first-child,#ffe .orow .pn b span:first-child{font-weight:600;font-size:11.5px;color:var(--k-mute,#6b7280)}
#ffe .lrow .pp.act,#ffe .orow .pp.act{color:color-mix(in srgb,var(--pc) 78%,#000)}html[data-mode=dark] #ffe .lrow .pp.act,html[data-mode=dark] #ffe .orow .pp.act{color:var(--pc)!important}
#ffe .orow .pn[data-opid]{cursor:pointer}#ffe .orow .pn[data-opid] b span:last-child{text-decoration:underline;text-decoration-color:color-mix(in srgb,currentColor 30%,transparent);text-underline-offset:3px}
#ffe .lu-bw.m>.lst{align-self:start}
/* Kasten und Strich: mindestens so hoch wie ihr Inhalt, sonst so hoch wie die Spielerliste daneben */
#ffe .lu-side{display:flex;gap:4px;align-items:stretch;align-self:stretch;min-height:88px}
#ffe .lu-side .lu-ob{justify-content:space-evenly}#ffe .lu-ob .lu-cn{display:flex;flex-direction:column;align-items:center;gap:1px}
#ffe .lu-me{display:flex;flex-direction:column;align-items:center;gap:3px;min-height:0}
#ffe .lu-me small{font:800 9.5px/1 system-ui,sans-serif;color:var(--k-ink,#14171c);font-variant-numeric:tabular-nums;white-space:nowrap}
#ffe .lu-me .tr{position:relative;flex:1;width:5px;border-radius:3px;background:var(--k-line,#dde0e6);overflow:hidden}
#ffe .lu-me .tr i{position:absolute;left:0;right:0;bottom:0;border-radius:3px;background:var(--k-mute,#8a919c)}
#ffe .lu-me.win .tr i{background:#16a34a}#ffe .lu-me.close .tr i{background:#f5b400}#ffe .lu-me.lose .tr i{background:#e0142a}
#ffe .lu-bw{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:stretch}
#ffe .lst{display:flex;flex-direction:column;border:1px solid var(--k-line,#dde0e6);border-radius:12px;overflow:hidden;background:var(--k-surface,#fff)}
#ffe .lrow{display:grid;grid-template-columns:58px minmax(0,1fr) auto;align-items:center;gap:10px;min-height:44px;padding:3px 12px 3px 8px;border-top:1px solid var(--k-line,#dde0e6);border-left:5px solid var(--pc);cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:pan-y}
#ffe .lrow:first-child{border-top:0}
#ffe .lrow:hover{background:var(--k-surface2,#f5f6f8)}
#ffe .lrow:focus-visible{outline:3px solid var(--k-ink,#14171c);outline-offset:-3px}
#ffe .lrow .sb{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:30px;padding:1px 4px;border-radius:7px;background:var(--pc);color:#14171c;text-align:center;line-height:1.05}
#ffe .lrow .sb b{font:900 13px/1.05 system-ui,sans-serif;margin:0!important}#ffe .lrow .sb.fx{justify-content:center!important;gap:3px;align-self:center;padding:4px 4px!important}
#ffe .lrow .sb small{display:block;font:800 8px/1.1 system-ui,sans-serif;letter-spacing:.04em;margin:1px 0 0!important;padding:1px 4px;border-radius:4px;background:rgba(20,23,28,.85);color:#fff}
#ffe .lrow.e .sb{background:transparent;border:2px dashed var(--pc);color:var(--k-ink,#14171c)}
#ffe .lrow .pn{display:flex;flex-direction:column;min-width:0;gap:0;line-height:1.2}
#ffe .lrow .pn b{font-size:14.5px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--k-ink,#14171c)}
#ffe .lrow .pn small{font-size:12px;color:var(--k-mute,#6b7280);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ffe .lrow .pn .kt{font-size:11.5px}
#ffe .lrow .pn .kt.on{color:var(--k-ink,#14171c);font-weight:700}
#ffe .lrow .pn i{color:var(--k-mute,#6b7280)}
#ffe .lrow .lu-inj{color:#b42318;background:none;font-style:normal;font-weight:800;padding:0}
html[data-mode=dark] #ffe .lrow .lu-inj{color:#ff9b8f}
#ffe .lrow .pp{font:800 17px system-ui,sans-serif;font-style:italic;color:var(--k-mute,#6b7280);font-variant-numeric:tabular-nums}
#ffe .lrow .pp.act{font-style:normal;color:color-mix(in srgb,var(--pc) 78%,#000)}
#ffe .lrow.lk{background:var(--k-surface2,#f5f6f8)}
#ffe .lrow.hint,#ffe .lrow.ok{background:color-mix(in srgb,var(--pc) 22%,transparent)}
#ffe .lrow.over{background:color-mix(in srgb,var(--pc) 40%,transparent)}
#ffe .lu-ob{width:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:3px 3px;border-radius:12px;border:2px solid var(--pc);background:color-mix(in srgb,var(--pc) 16%,var(--k-surface,#fff));color:var(--k-ink,#14171c);text-align:center}
#ffe .lu-ob .lu-on{font:700 8.5px/1 system-ui,sans-serif;color:var(--k-mute,#6b7280)}
#ffe .lu-ob b{font:900 15px/1 system-ui,sans-serif}
#ffe .lu-ob .lu-og{font:800 9.5px/1 system-ui,sans-serif}
#ffe .lu-ob .lu-dots{display:flex;flex-wrap:wrap;justify-content:center;gap:2px;margin-top:2px;max-width:46px}
#ffe .lu-ob .lu-pt{display:flex;flex-direction:column;align-items:center;margin-top:3px;padding-top:3px;border-top:1px solid color-mix(in srgb,var(--pc) 60%,transparent);width:100%}
#ffe .lu-ob .lu-pt b{font:900 12.5px/1 system-ui,sans-serif;font-variant-numeric:tabular-nums}
#ffe .lu-ob .lu-pt small{font:700 8px/1 system-ui,sans-serif;color:var(--k-mute,#6b7280);margin-top:1px}
#ffe .lu-ob .lu-dots i.s-pre{background:transparent;border:1.6px solid var(--pc)}
#ffe .lu-ob .lu-dots i.s-in{background:linear-gradient(90deg,var(--pc) 50%,transparent 50%);border:1.6px solid var(--pc)}
#ffe .lu-ob .lu-dots i{width:9px;height:9px;border-radius:50%;background:var(--pc);border:1.6px solid var(--pc);box-sizing:border-box}
@media(min-width:860px){#ffe .grid{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}}
#ffe .fwrap{position:sticky;top:0;z-index:2;align-self:start;background:var(--k-surface2,#f7f8fa);padding-bottom:4px}
#ffe .fld{width:100%;max-width:520px;max-height:min(520px,56vh);display:block;margin:0 auto;touch-action:pan-y}
#ffe .opprow{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:4px auto 8px;max-width:520px;font-size:13px}
#ffe .opprow .on{flex:1 1 100%;color:var(--k-mute,#6b7280)}#ffe .opprow .on b{color:var(--k-ink,#14171c)}
#ffe .opprow .grp{display:flex;gap:6px}
#ffe .opprow .oc{display:inline-flex;align-items:baseline;gap:4px;min-height:30px;padding:4px 10px;border-radius:8px;font-weight:700;font-size:12.5px;background:var(--k-surface2,#f1f3f6);color:var(--k-ink,#14171c);border:1px solid var(--k-line,#dde0e6)}
#ffe .opprow .oc{cursor:pointer;font-family:inherit}#ffe .opprow .oc:hover{border-color:var(--k-ink,#14171c)}
#ffe .ffe-in{position:relative}#ffe .opp-pop{position:absolute;z-index:4;background:var(--k-surface,#fff);color:var(--k-ink,#14171c);border:1px solid var(--k-line,#dde0e6);border-top:4px solid var(--pc);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.22);padding:8px 10px;font-size:13px}
#ffe .opp-pop .h{display:flex;align-items:baseline;gap:5px;font-weight:700;margin-bottom:4px}#ffe .opp-pop .h b{padding:1px 6px;border-radius:5px;background:var(--pc);color:#14171c;font-size:12px}#ffe .opp-pop .h span{margin-left:auto;font:800 14px Inter,sans-serif}
#ffe .opp-pop ul{list-style:none;margin:0;padding:0}#ffe .opp-pop li{display:flex;align-items:center;gap:8px;padding:4px 0;border-top:1px solid var(--k-line,#eceef2)}#ffe .opp-pop li:first-child{border-top:0}
#ffe .opp-pop .n{flex:1;min-width:0;font-weight:700;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ffe .opp-pop .n small{display:block;font-weight:500;font-size:11px;color:var(--k-mute,#6b7280)}#ffe .opp-pop li b{font:900 italic 14px Inter,sans-serif;color:var(--k-mute,#6b7280);font-variant-numeric:tabular-nums}#ffe .opp-pop li b.act{font-style:normal;color:var(--k-ink,#14171c)}
#ffe .lu-ob{cursor:pointer}#ffe .opp-pop .n .pkpos{display:inline-block;font-style:normal;font-weight:800;font-size:9.5px;line-height:1.1;padding:1px 4px;margin:0 5px 0 0!important;border-radius:4px;background:var(--pc);color:#14171c;vertical-align:1px}#ffe .opp-pop .vd{font:800 11px Inter,sans-serif!important;padding:2px 7px;border-radius:6px}#ffe .opp-pop .vd.s{background:#fde2e4;color:#b3001b}#ffe .opp-pop .vd.m{background:var(--k-surface2,#eef0f3);color:var(--k-ink,#14171c)}#ffe .opp-pop .vd.w{background:#dcf5e6;color:#0b7a3e}
#ffe .opp-pop p{margin:4px 0 0;font-size:11px;color:var(--k-mute,#6b7280)}
#ffe .opprow .oc b{font-size:15px}
#ffe .opprow .ochips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) repeat(3,minmax(0,1fr));gap:5px;width:100%}
#ffe .opprow .ochips .oc{justify-content:center;width:100%;padding:4px 2px!important;min-width:0}
#ffe .opprow .ochips .oc.d:nth-child(5){margin-left:6px;width:calc(100% - 6px)}#ffe .opprow{gap:6px 8px}#ffe .opprow .grp{gap:4px;flex-wrap:nowrap}#ffe .opprow .oc{padding:4px 6px;gap:3px;font-size:12px;min-height:28px}#ffe .opprow .oc b{font-size:14px}#ffe .opprow .oc.o b{color:#d1001f}#ffe .opprow .oc.d b{color:#0b8f80}
#ffe .fld{--pb-bg:#f7f4ea;--pb-grid:rgba(40,70,120,.13);--pb-grid2:rgba(40,70,120,.22);--pb-ink:#1b2431;--pb-mute:#667083;--pb-route:rgba(209,0,31,.55)}
html[data-mode=dark] #ffe .fld{--pb-bg:#18261f;--pb-grid:rgba(235,245,238,.09);--pb-grid2:rgba(235,245,238,.18);--pb-ink:#eef3ef;--pb-mute:#a9b6ae;--pb-route:rgba(255,120,130,.6)}
#ffe .z.d.hint circle.hit,#ffe .z.d.ok circle.hit,#ffe .z.d.over circle.hit{stroke-opacity:1}
#ffe .fld .z,#ffe .fld .olt{touch-action:none}@media(min-width:860px){#ffe .fld{max-height:calc(100vh - 60px)}}
#ffe .z.s,#ffe .z.ol{cursor:grab}#ffe .z.lk{cursor:not-allowed}
#ffe .z.hint circle,#ffe .z.hint rect{stroke-width:3.5}
#ffe.dragging .z.s:not(.ok),#ffe.dragging .z.ol:not(.ok){opacity:.3}
#ffe .z.ok circle,#ffe .z.ok rect{stroke-width:3}#ffe .z.over circle,#ffe .z.over rect{stroke:#ffb400;stroke-width:4.5}
#ffe .bench{border-radius:14px;padding:10px;background:var(--k-surface,#fff);border:2px solid transparent}#ffe .bench.ok{border-color:#ffb400}#ffe .bench.over{background:var(--k-surface,#fff)8e6}
#ffe .grp{display:grid;grid-template-columns:38px minmax(0,1fr);gap:8px;margin-bottom:8px}#ffe .gl{font:800 12px Inter,sans-serif;color:var(--k-mute,#6b7280);padding-top:10px}
#ffe .chips{display:flex;flex-direction:column;gap:6px}
#ffe .gl{align-self:start;justify-self:start;margin-top:8px;padding:3px 6px!important;border-radius:6px;background:var(--pc);color:#14171c!important;line-height:1.1}
#ffe .chip{border-left:5px solid var(--pc)!important}#ffe .chip .cn{cursor:pointer;text-decoration:underline;text-decoration-color:color-mix(in srgb,currentColor 30%,transparent);text-underline-offset:3px}#ffe .chip .pkpos{display:inline-block;font-style:normal;font-weight:800;font-size:9.5px;line-height:1.1;padding:1px 4px;margin:0 3px 0 0!important;border-radius:4px;background:var(--pc);color:#14171c;vertical-align:1px}
#ffe .chip{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto auto;column-gap:8px;text-align:left;min-height:44px;padding:6px 10px;border-radius:10px;border:1.5px solid #d7dbe2;background:var(--k-surface,#fff);font:inherit;cursor:grab;touch-action:pan-y;width:100%;box-sizing:border-box}
#ffe .chip b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ffe .chip small{grid-column:1;font-size:11px;color:var(--k-mute,#6b7280)}
#ffe .chip .pr{grid-row:1/3;grid-column:3;align-self:center;font:900 italic 14px Inter,sans-serif}
#ffe .inj{font:800 10px Inter,sans-serif;font-style:normal;background:#e0142a;color:#fff;border-radius:6px 2px 6px 2px;padding:2px 5px;white-space:nowrap}
#ffe .chip .inj{grid-row:1/3;grid-column:2;align-self:center}
#ffe .pk .rt{display:flex;align-items:center;gap:8px;flex:none}
#ffe .chip.on{border-color:#e0142a;box-shadow:0 0 0 3px rgba(224,20,42,.15)}#ffe .chip.lk{opacity:.5;cursor:not-allowed}
#ffe .olbox{margin-top:12px;border-radius:14px;padding:10px;background:var(--k-surface,#fff)}
#ffe .seg{display:inline-flex;border-radius:10px;background:var(--k-chip,#eef0f3);padding:3px;margin-bottom:8px}#ffe .seg button{border:0;background:none;padding:8px 12px;border-radius:8px;font:700 13px Inter,sans-serif;cursor:pointer;min-height:36px}#ffe .seg .on{background:var(--k-surface,#fff);box-shadow:0 1px 3px rgba(0,0,0,.12)}
#ffe select,#ffe input{width:100%;font:16px Inter,sans-serif;padding:10px;border:1.5px solid var(--k-line2,#cfd4dc);border-radius:10px;background:var(--k-surface,#fff);-webkit-user-select:text;user-select:text}
#ffe .chips.ol{margin-top:8px;max-height:220px;overflow:auto}
#ffe .err{min-height:38px;margin:10px 0 0;color:#b4121f;font-weight:600;font-size:13.5px;line-height:19px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#ffe .ast{margin:8px 0 0;text-align:center;font:600 13px/1.3 Inter,system-ui,sans-serif;color:var(--k-mute,#6b7280)}#ffe .ast.busy{color:var(--k-ink,#14171c)}#ffe .ast.bad{color:#e0142a;font-weight:700}
#ffe footer{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:6px}
#ffe footer button{width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ffe footer button,#ffe .row2 button{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:46px;min-height:0;padding:0 16px;line-height:1.15;box-shadow:none;vertical-align:middle;margin:0}
#ffe footer button{font:800 15px Inter,sans-serif;padding:11px 16px;border-radius:10px;border:0;background:#e0142a;color:#fff;cursor:pointer;min-height:44px}#ffe footer .sec{background:var(--k-chip,#e6e9ee);color:var(--k-ink,#0a0a0c)}#ffe footer .opt{background:#0a0a0c;margin-right:auto}
#ffe .optsum{display:flex;align-items:center;justify-content:space-around;gap:8px;margin:10px 0;padding:10px;border-radius:12px;background:var(--k-surface2,#f3f4f6);text-align:center}#ffe .optsum small{display:block;font-size:11px;color:var(--k-mute,#6b7280)}#ffe .optsum b{display:block;font:900 italic 18px Inter,sans-serif}#ffe .optsum i{font:800 13px Inter,sans-serif}#ffe .optsum .pos{color:#0b6f63}#ffe .optsum .neg{color:#b4121f}
#ffe .optch{list-style:none;padding:0;margin:0;display:grid;gap:4px}#ffe .optch li{display:flex;gap:8px;align-items:baseline;font-size:14px}#ffe .optch span{min-width:42px;font:800 12px Inter,sans-serif;color:var(--k-mute,#6b7280)}
#ffe .row2{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}#ffe .row2 button{font:800 15px Inter,sans-serif;padding:11px 16px;border-radius:10px;border:0;background:#e0142a;color:#fff;cursor:pointer;min-height:44px}#ffe .row2 .sec{background:var(--k-chip,#e6e9ee);color:var(--k-ink,#0a0a0c)}#ffe footer button[disabled]{opacity:.45;cursor:not-allowed}
#ffe .lbl{display:grid;gap:6px;margin-top:12px;font-weight:700}
#ffe .leg{margin:4px 0 0;text-align:center;font-size:11.5px;color:var(--k-mute,#6b7280)}#ffe .leg i{font-weight:800}#ffe .leg b{color:#b3001b}
#ffe .sheet-bg{position:fixed;inset:0;z-index:5;background:rgba(10,10,12,.4);display:flex;align-items:flex-end;justify-content:center}
#ffe .sheet{width:min(520px,100%);max-height:78vh;overflow:auto;background:var(--k-surface,#fff);border-radius:18px 18px 0 0;padding:14px 14px 18px;box-shadow:0 -10px 40px rgba(0,0,0,.25)}
@media(min-width:700px){#ffe .sheet-bg{align-items:center}#ffe .sheet{border-radius:18px}}
#ffe .sheet h3{margin:0;font:900 italic 18px Inter,sans-serif}#ffe .sheet h4{margin:12px 0 6px;font:800 12px Inter,sans-serif;color:var(--k-mute,#6b7280);text-transform:none}
#ffe .pk{display:flex;width:100%;justify-content:space-between;align-items:center;gap:10px;text-align:left;min-height:48px;padding:8px 12px;margin-bottom:6px;border-radius:10px;border:1.5px solid #d7dbe2;background:var(--k-surface,#fff);font:inherit;cursor:pointer}
#ffe .pk small{display:block;font-size:11.5px;color:var(--k-mute,#6b7280)}#ffe .pk .pr{font:900 italic 15px Inter,sans-serif;color:var(--k-mute,#6b7280)}#ffe .pk .pr.act{color:#b3001b;font-style:normal}
#ffe .pk{border-left:6px solid var(--pc,#d7dbe2)}#ffe .pk .pkpos{display:inline-block;font-style:normal;font-weight:800;font-size:10.5px;line-height:1;padding:3px 5px;margin-right:3px;border-radius:5px;background:var(--pc);color:#14171c;vertical-align:1px}#ffe .pkg{margin:10px 0 4px;padding-left:8px;border-left:4px solid var(--pc);font:800 12px/1.2 Inter,system-ui,sans-serif;letter-spacing:.04em;color:var(--k-mute,#6b7280)}
#ffe .sheet .pk{min-height:0!important;height:auto!important;padding:2px 10px!important;margin:0 0 3px!important;line-height:1.1!important;border-radius:8px!important;border-width:1px 1px 1px 5px!important}#ffe .sheet .pk b{font-size:14px;line-height:1.1}#ffe .sheet .pk small{margin-top:1px;line-height:1.1;font-size:11px}#ffe .sheet .pk .pkpos{padding:1px 4px;font-size:9.5px}#ffe .sheet .pk .pr{font-size:14px}#ffe .sheet .pkg{margin:6px 0 2px;font-size:11px}#ffe .sheet h4{margin:8px 0 3px!important}
#ffe .pk:hover{border-top-color:#e0142a;border-right-color:#e0142a;border-bottom-color:#e0142a}#ffe .pkcur .pk{background:var(--k-surface2,#f3f4f6);cursor:default}#ffe .pk.clr{justify-content:center;color:#b4121f;font-weight:800}
.ffe-ghost{position:fixed;left:0;top:0;z-index:99999;pointer-events:none;margin:-18px 0 0 -40px;padding:8px 12px;border-radius:99px;background:var(--k-chip-on,#0a0a0c);color:var(--k-chip-on-ink,#fff);font:800 13px Inter,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);white-space:nowrap}
@media (prefers-reduced-motion:reduce){#ffe *{transition:none!important}}`;
  document.head.appendChild(st);
}
