/**
 * Aufstellungs-Editor im Playbook-Look: Spieler per Drag & Drop (oder Antippen) von der Bank auf die
 * Kaderplätze ziehen, dazu die OL-Wahl als ganze Line oder bis zu fünf einzelne OL-Spieler.
 * Gespeichert wird vorerst nur im Browser; mit Datenbank-Anbindung wandert das in save_lineup/save_ol_pick.
 */
import { normProj, pts, scoringWith, type Sc } from '../src/scoring.js';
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

/** Ein Platz im Spielzug: Koordinate, Kennbuchstabe (Defense wie im Playbook: E/T/N, W/M/S, C/N, F/S) und Laufweg der Offense */
interface Spot { x: number; y: number; mark?: string; route?: 'go' | 'slant' | 'seam' | 'flat' | 'drop' | null; dir?: number }

/**
 * Formation aus den echten Positionen der aufgestellten Spieler (nicht aus dem Kaderplatz): Ein Flex mit TE steht an der Line,
 * mit RB im Backfield, mit WR außen. Offense unten (Line of Scrimmage bei S), Defense oben, Cornerbacks gegenüber den äußeren
 * Receivern, Safeties tief. Leere Plätze stehen dort, wo ihr Kaderplatz-Typ normalerweise spielt.
 */
function formation(slots: string[], starters: string[], posOf: (pid: string) => string, depthOf: (pid: string) => string): Spot[] {
  const ROWG: Record<string, string> = { QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', K: 'K', DEF: 'DEF', DL: 'DL', DE: 'DL', DT: 'DL', NT: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', MLB: 'LB', DB: 'DB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB' };
  const SLOTG: Record<string, string> = { QB: 'QB', SUPER_FLEX: 'QB', RB: 'RB', WRRB_FLEX: 'RB', FLEX: 'WR', WR: 'WR', REC_FLEX: 'WR', TE: 'TE', K: 'K', DEF: 'DEF', DL: 'DL', DE: 'DL', DT: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', DB: 'DB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB', IDP_FLEX: 'LB' };
  const grp = slots.map((sl, i) => { const pid = starters[i]; const g = pid && pid !== '0' ? ROWG[posOf(pid)] : null; return g || SLOTG[sl] || (OFFSLOTS.has(sl) ? 'WR' : 'LB'); });
  const idx = (g: string) => grp.map((x, i) => x === g ? i : -1).filter(i => i >= 0);
  const out: Spot[] = slots.map(() => ({ x: 180, y: S + 120 }));
  const qb = idx('QB'), rb = idx('RB'), wr = idx('WR'), te = idx('TE'), k = idx('K'), dl = idx('DL'), lb = idx('LB'), db = idx('DB'), df = idx('DEF');
  // Offense: Shotgun bei drei und mehr Receivern oder ohne Running Back, sonst unter Center
  const gun = wr.length >= 3 || !rb.length;
  qb.forEach((i, j) => { out[i] = j === 0 ? { x: 180, y: gun ? S + 50 : S + 32, route: 'drop' } : { x: 132, y: S + 58 }; });
  const RBG: [number, number, number][] = gun ? [[214, S + 52, 1], [146, S + 52, -1], [180, S + 86, 1]] : rb.length >= 2 ? [[180, S + 62, 1], [180, S + 94, -1], [228, S + 72, 1]] : [[180, S + 88, 1], [228, S + 72, 1], [132, S + 72, -1]];
  rb.forEach((i, j) => { const p = RBG[j] || [180 + (j - 2) * 40, S + 110, 1]; out[i] = { x: p[0], y: p[1], route: j < 2 ? 'flat' : null, dir: p[2] }; });
  const TEG: [number, number][] = [[251, S + 14], [109, S + 14], [274, S + 36], [86, S + 36]];
  te.forEach((i, j) => { const p = TEG[j] || [180, S + 120]; out[i] = { x: p[0], y: p[1], route: j < 2 ? 'seam' : null, dir: p[0] > 180 ? 1 : -1 }; });
  // Receiver: X links an der Line, Z rechts abgesetzt, dann Slots; Slot neben einem TE rückt nach außen
  const WRG: [number, number, string][] = [[24, S + 14, 'go'], [336, S + 30, 'go'], [te.length >= 1 ? 300 : 286, S + 30, 'slant'], [te.length >= 2 ? 60 : 72, S + 30, 'slant'], [64, S + 56, ''], [300, S + 58, ''], [180, S + 118, '']];
  wr.forEach((i, j) => { const p = WRG[j] || [180, S + 120, '']; out[i] = { x: p[0], y: p[1], route: (p[2] || null) as Spot['route'], dir: p[0] > 180 ? -1 : 1 }; });
  k.forEach((i, j) => { out[i] = { x: W - 34 - j * 46, y: H - 30 }; });
  // Defense: D-Line in den Gaps, Linebacker dahinter, Corner gegenüber den äußersten Receivern, Safeties tief
  const sp = (n: number, j: number, gap: number) => 180 + (j - (n - 1) / 2) * gap;
  dl.forEach((i, j) => { const n = dl.length, d = posOf(starters[i]) + " " + depthOf(starters[i]); out[i] = { x: sp(n, j, Math.min(38, 230 / n)), y: S - 16, mark: n === 1 ? 'N' : /DT|NT/.test(d) ? 'T' : /DE/.test(d) ? 'E' : (j === 0 || j === n - 1) ? 'E' : 'T' }; });
  const LBM = (n: number, j: number) => n === 1 ? 'M' : n === 2 ? ['W', 'M'][j] : j === 0 ? 'W' : j === n - 1 ? 'S' : 'M';
  lb.forEach((i, j) => { const n = lb.length, d = depthOf(starters[i]) || posOf(starters[i]); out[i] = { x: sp(n, j, Math.min(58, 230 / n)), y: S - 58, mark: /MLB|ILB/.test(d) ? 'M' : /WLB/.test(d) ? 'W' : /SLB/.test(d) ? 'S' : LBM(n, j) }; });
  const wx = wr.map(i => out[i].x).sort((a, b) => a - b), lo = wx.length ? wx[0] : 40, hi = wx.length > 1 ? wx[wx.length - 1] : 320, mids = wx.slice(1, -1);
  const isS = (pid: string) => /^(FS|SS|S)$/.test(depthOf(pid) || posOf(pid)), isC = (pid: string) => /CB|NB|NCB/.test(depthOf(pid) || posOf(pid));
  const cs = db.filter(i => isC(starters[i])), ss = db.filter(i => isS(starters[i])), rest = db.filter(i => !cs.includes(i) && !ss.includes(i));
  for (const i of rest) (cs.length < 2 || (cs.length < 2 + mids.length && ss.length >= 2) ? cs : ss).push(i);
  const CP: [number, number, string][] = [[lo, S - 34, 'C'], [hi, S - 34, 'C'], ...mids.map(x => [x, S - 46, 'N'] as [number, number, string]), [180, S - 44, 'N'], [140, S - 40, 'N']];
  cs.forEach((i, j) => { const p = CP[j] || [180, S - 90, 'C']; out[i] = { x: p[0], y: p[1], mark: p[2] }; });
  const SP: [number, number, string][] = ss.length === 1 ? [[180, S - 132, 'F']] : [[128, S - 120, 'F'], [234, S - 120, 'S'], [180, S - 154, 'F'], [80, S - 100, 'S']];
  ss.forEach((i, j) => { const p = SP[j] || [180, S - 100, 'S']; out[i] = { x: p[0], y: p[1], mark: p[2] }; });
  df.forEach((i, j) => { out[i] = { x: W - 34 - j * 52, y: 26 }; });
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
  if (!nxt) { const fe = (((window as any).fflData?.()?.fut || []) as any[]).filter(f => f.po && !f.final).sort((a, b) => a.week - b.week)[0]; if (fe) nxt = { week: fe.week, games: fe.games || [], done: fe.done || [], asof: fe.asof, olp: fe.olp }; }
  const OLP: Record<string, any> = (data.next ? data.olp : nxt?.olp) || data.olp || {};
  closeEditor();
  const root = document.createElement('div'); root.id = 'ffe'; document.documentElement.appendChild(root);
  if (o.asTab) { root.classList.add('tab'); const h = document.querySelector('header'); root.style.setProperty('--ffe-top', `${h ? Math.max(0, Math.round(h.getBoundingClientRect().bottom)) : 0}px`); }
  const close = () => { if (!root.isConnected) return; root.remove(); document.body.style.overflow = ''; if (current === close) current = null; o.onClose?.(); };
  current = close;
  document.body.style.overflow = 'hidden';
  injectCss();
  if (!nxt) { root.innerHTML = `<div class="ffe-in"><div class="hd"><h2>${T('Aufstellung', 'Lineup')}</h2><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div><p class="note">${(L.status === 'pre_draft' || L.status === 'drafting' || !(data.weeks || []).some((w: any) => w && w.length) ? T('Noch keine Begegnungen. Nach dem Draft, sobald Sleeper die Spielpaarungen angelegt hat, stellst du hier auf.', 'No matchups yet. After the draft, once Sleeper has created the matchups, you set your lineup here.') : T('Es gibt keine kommende Woche mehr, die Saison ist vorbei.', 'There is no upcoming week, the season is over.'))}</p></div>`; root.querySelector('.x')!.addEventListener('click', close); return; }
  const week = nxt.week, slots: string[] = L.roster_positions.filter((p: string) => p !== 'BN');
  const { SC, SCO, SCG } = scoringWith(L.scoring_settings, data.scoringOverride);
  const SKILL: Sc = { ...SCO, fum: 0, rush_fd: 0.5, rec_fd: 0.5, pass_fd: 0 }, QBS: Sc = { ...SKILL, pass_sack: 0, pass_inc: 0, pass_int: -2 };
  const [pj, mn] = await Promise.all([src.json(`proj/proj_w${week}`), src.json(`matchups/w${week}`)]) as any[];
  const proj = (pid: string) => { const p = P[pid]; if (!p || !pj) return null; const s = normProj(pj[pid]); if (!s || !Object.keys(s).length) return null; const g = GROUP[p.position]; return pts(s, g === 'QB' ? QBS : ['RB', 'WR', 'TE'].includes(g) ? SKILL : SCG[g] || SC); };
  const ACT = (await src.json(`stats/w${week}`)) || {}, DONE = new Set<string>(nxt.done || []);
  const scOf = (pid: string) => { const g = GROUP[posOf(pid)]; return g === 'QB' ? QBS : ['RB', 'WR', 'TE'].includes(g) ? SKILL : SCG[g] || SC; };
  /** Erzielte Punkte, wenn das Spiel vorbei ist, sonst Prognose. DEF zeigt keine Punkte (zählt nur über Stops und Big Plays). */
  const ptsOf = (pid: string): { v: number; act: boolean } | null => {
    if (!pid || pid === '0' || posOf(pid) === 'DEF') return null;
    if (DONE.has(teamOf(pid))) return { v: ACT[pid] ? pts(ACT[pid], scOf(pid)) : 0, act: true };
    const v = proj(pid); return v == null ? null : { v, act: false };
  };
  const playing = new Set<string>(); for (const g of SCH || []) if (g.week === week) { playing.add(g.home); playing.add(g.away); }
  // Spielstatus von ESPN (wie die Live-Ansicht der Website); ohne Antwort gibt es keine Sperren
  const started = new Set<string>(); let lockInfo = () => T('Sperren: Spielstatus wird geladen …', 'Locks: loading game status …');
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
  };
  init();
  // Startberechtigt: Kader ohne Taxi Squad und IR
  const roster = () => { const r = (R as any[]).find(r => r.roster_id === rid) || { players: [] }, ex = new Set([...(r.taxi || []), ...(r.reserve || [])]); return { players: (r.players || []).filter((p: string) => !ex.has(p)), ex: [...ex] as string[] }; };
  const teamOf = (pid: string) => (/^[A-Z]{2,3}$/.test(pid) ? pid : P[pid]?.team) || '';
  const locked = (pid: string) => pid !== '0' && started.has(teamOf(pid));
  const nameOf = (pid: string) => P[pid]?.position === 'DEF' || /^[A-Z]{2,3}$/.test(pid) ? `${pid} DEF` : P[pid]?.full_name || pid;
  const posOf = (pid: string) => /^[A-Z]{2,3}$/.test(pid) ? 'DEF' : P[pid]?.position || '';
  const okFor = (slot: string, pid: string) => slot === 'DEF' ? posOf(pid) === 'DEF' : slotOk(slot, P[pid]);
  const depthOf = (pid: string) => String(P[pid]?.depth_chart_position || '');
  let PT: Spot[] = formation(slots, starters, posOf, depthOf);

  function fieldSvg() {
    PT = formation(slots, starters, posOf, depthOf);
    // Playbook-Blatt: Papier (hell) bzw. Kreidetafel (dunkel) über CSS-Variablen, Yard-Linien, Hash-Marks, Line of Scrimmage
    let s = `<defs><marker id="pbA" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--pb-route)"/></marker></defs>`;
    s += `<rect width="${W}" height="${H}" rx="14" style="fill:var(--pb-bg)"/>`;
    for (let y = S % 26; y < H - 50; y += 26) if (Math.abs(y - S) > 2) s += `<line x1="8" x2="${W - 8}" y1="${y}" y2="${y}" style="stroke:var(--pb-grid)"/>`;
    for (let y = S % 13; y < H - 50; y += 13) s += `<line x1="146" x2="152" y1="${y}" y2="${y}" style="stroke:var(--pb-grid2)"/><line x1="208" x2="214" y1="${y}" y2="${y}" style="stroke:var(--pb-grid2)"/>`;
    s += `<line x1="8" x2="${W - 8}" y1="${S}" y2="${S}" style="stroke:var(--pb-ink)" stroke-width="2"/>`;
    s += `<text class="fx" x="12" y="${S - 5}" font-size="7" font-weight="800" letter-spacing=".08em" style="fill:var(--pb-mute)">LOS</text>`;
    s += `<line x1="8" x2="${W - 8}" y1="${H - 58}" y2="${H - 58}" style="stroke:var(--pb-grid2)" stroke-dasharray="4 4"/>`;
    // Laufwege der Offense (unter den Spielern)
    let rt = '';
    slots.forEach((slot, i) => {
      const p = PT[i], pid = starters[i]; if (!p.route || !pid || pid === '0') return;
      const { x, y } = p, d = p.dir || 1;
      if (p.route === 'go') rt += `M${x} ${y - 16}L${x} ${S - 128}`;
      else if (p.route === 'slant') rt += `M${x} ${y - 16}L${x} ${S - 18}L${x + d * 54} ${S - 74}`;
      else if (p.route === 'seam') rt += `M${x} ${y - 16}L${x} ${S - 70}Q${x} ${S - 104} ${x + d * 18} ${S - 118}`;
      else if (p.route === 'flat') rt += `M${x + d * 15} ${y}Q${x + d * 62} ${y} ${x + d * 72} ${S + 8}`;
      if (p.route !== 'drop') rt += ' ';
    });
    const q0 = slots.findIndex((_, i) => PT[i].route === 'drop' && starters[i] && starters[i] !== '0');
    if (q0 >= 0) s += `<path class="rt" d="M180 ${PT[q0].y + 16}L180 ${PT[q0].y + 30}" style="stroke:var(--pb-route)" stroke-width="1.6" stroke-dasharray="3 3" fill="none" marker-end="url(#pbA)"/>`;
    if (rt) s += `<path class="rt" d="${rt}" style="stroke:var(--pb-route)" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#pbA)"/>`;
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
      if (g) s += `<text class="fx" x="146" y="${S + 32}" text-anchor="middle" font-size="7.5" font-weight="700" style="fill:var(--pb-mute)">Pass ×${f2(g.fp)}</text><text class="fx" x="214" y="${S + 32}" text-anchor="middle" font-size="7.5" font-weight="700" style="fill:var(--pb-mute)">${T('Lauf', 'Run')} ×${f2(g.fr)}</text>`;
      s += `</g>`;
    }
    for (let i = 0; i < (OL_PLAYERS_ENABLED && ol.kind === 'players' ? OL_SLOTS.length : 0); i++) {
      const x = 136 + i * 22, y = S + 12, pl = ol.kind === 'players' ? ol.players.find(p => p.role === OL_SLOTS[i]) : null, who = pl ? P[pl.id] : null;
      s += `<g class="z ol" data-ol="${i}"><rect x="${x - 10}" y="${y - 9}" width="20" height="18" rx="2" style="fill:${who ? 'var(--pb-ink)' : 'var(--pb-bg)'};stroke:var(--pb-ink)" ${who ? '' : 'stroke-dasharray="3 2"'}/>`
        + `<text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="7.5" font-weight="800" style="fill:${who ? 'var(--pb-bg)' : 'var(--pb-ink)'}">${who ? esc((who.last_name || '').slice(0, 4)) : OL_SLOTS[i]}</text></g>`;
    }
    if (slots.includes('K')) s += `<text class="fx" x="${W - 12}" y="${H - 64}" text-anchor="end" font-size="7.5" font-weight="800" letter-spacing=".06em" style="fill:var(--pb-mute)">SPECIAL TEAMS</text>`;
    // Spieler: Offense als O mit Rückennummer, Defense als Buchstabe (E/T/N, W/M/S, C/N, F/S), Team-Defense als Kasten
    slots.forEach((slot, i) => {
      const { x, y, mark } = PT[i], pid = starters[i], empty = !pid || pid === '0', off = OFFSLOTS.has(slot), col = off ? OFFC : DEFC;
      const lk = !empty && locked(pid), selOk = sel && !sel.startsWith('ol:') && okFor(slot, sel) && !lk;
      const num = empty ? (LABEL[slot] || slot) : (P[pid]?.number ?? posOf(pid));
      s += `<g class="z s ${off ? 'o' : 'd'}${selOk ? ' hint' : ''}${lk ? ' lk' : ''}${empty ? ' e' : ''}" data-slot="${i}" tabindex="0" role="button" aria-label="${esc(LABEL[slot] || slot)}: ${esc(empty ? T('leer', 'empty') : nameOf(pid))}">`;
      if (slot === 'DEF') s += `<rect x="${x - 22}" y="${y - 13}" width="44" height="26" rx="5" style="fill:${empty ? 'var(--pb-bg)' : col}" stroke="${col}" stroke-width="2" ${empty ? 'stroke-dasharray="4 3"' : ''}/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" font-weight="900" style="fill:${empty ? col : '#fff'}">${esc(empty ? 'DEF' : pid)}</text>`;
      else if (off || empty) s += `<circle cx="${x}" cy="${y}" r="14" style="fill:var(--pb-bg)" stroke="${col}" stroke-width="${empty ? 2 : 2.6}" ${empty ? 'stroke-dasharray="4 3"' : ''}/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="${empty ? 8.5 : 11}" font-weight="900" fill="${col}">${esc(num)}</text>`;
      else s += `<circle class="hit" cx="${x}" cy="${y}" r="14" fill="transparent" stroke="${col}" stroke-opacity="0" stroke-width="2"/><text x="${x}" y="${y + 7}" text-anchor="middle" font-size="21" font-weight="900" font-style="italic" fill="${col}">${esc(mark || 'X')}</text>`;
      s += `</g>`;
    });
    // Beschriftungen (Name + Punkte): Platzierung erst nach dem Zeichnen mit echten Textmaßen (placeLabels)
    let lab = '';
    slots.forEach((slot, i) => {
      const pid = starters[i]; if (!pid || pid === '0' || slot === 'DEF') return;
      const { x, y } = PT[i], off = OFFSLOTS.has(slot), nm = short(nameOf(pid)).slice(0, 14), pt = ptsOf(pid);
      // gespielt (echte Punkte): Name und Punkte farbig (Offense rot, IDP grün); sonst grau mit Prognose
      const done = !!pt?.act, tint = done ? (off ? '#d1001f' : '#0b8f80') : 'var(--pb-mute)';
      lab += `<g class="lb" data-x="${x}" data-y="${y}" data-off="${off ? 1 : 0}" data-s="${esc(nm.replace(/^.\. /, '').slice(0, 10))}"><text x="0" y="10" text-anchor="middle" font-size="9.5" font-weight="${done ? 800 : 700}" style="fill:${done ? tint : 'var(--pb-ink)'}">${esc(nm)}</text>`
        + `<text x="0" y="21" text-anchor="middle"><tspan font-size="7.5" font-weight="900" fill="${off ? OFFC : DEFC}">${esc(SPOT[slot] || slot)}</tspan><tspan font-size="7.5" font-weight="700" style="fill:var(--pb-mute)">${posOf(pid) !== slot ? ' · ' + esc(posOf(pid)) : ''}${teamOf(pid) ? ' · ' + esc(teamOf(pid)) : ''}</tspan>`
        + (pt ? `<tspan dx="4" font-size="9.5" font-weight="900" font-style="${pt.act ? 'normal' : 'italic'}" style="fill:${tint}">${f1(pt.v)}</tspan>` : '') + `</text></g>`;
    });
    s += `<g class="labs" pointer-events="none" style="paint-order:stroke;stroke:var(--pb-bg);stroke-width:2.8px;stroke-linejoin:round">${lab}</g>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="fld" role="img" aria-label="${T('Aufstellung als Spielzug', 'Lineup as a play')}">${s}</svg><p class="leg"><span style="color:var(--k-mute,#6b7280)"><i>${T('Grau', 'Gray')}</i> = ${T('Prognose', 'projection')}</span> · <b style="color:#d1001f">${T('Farbig', 'Colored')}</b> = ${T('gespielt, echte Punkte', 'played, actual points')} · ${T('Defense: E/T End/Tackle, W/M/S Linebacker, C/N Corner/Nickel, F/S Safety', 'Defense: E/T end/tackle, W/M/S linebackers, C/N corner/nickel, F/S safeties')} · ${T('Spieler antippen für Alternativen', 'tap a player for alternatives')}</p>`;
  }

  /** Setzt jede Beschriftung an die Stelle mit der geringsten Überdeckung (gemessen, nicht geschätzt). */
  function placeLabels() {
    const svg = root.querySelector<SVGSVGElement>('.fld'); if (!svg) return;
    type Box = [number, number, number, number];
    const bb = (e: SVGGraphicsElement): Box => { const b = e.getBBox(); return [b.x, b.y, b.x + b.width, b.y + b.height]; };
    const pad = (b: Box, p: number): Box => [b[0] - p, b[1] - p, b[2] + p, b[3] + p];
    const area = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const obst: Box[] = [...svg.querySelectorAll<SVGGraphicsElement>('g[data-slot] circle, g[data-slot] rect, g[data-ol] rect, g.olt rect, text.fx')].map(e => pad(bb(e), 1.5));
    // Laufwege als Kette kleiner Kästchen, damit keine Linie durch einen Namen läuft
    for (const pth of svg.querySelectorAll<SVGPathElement>('path.rt')) { const L = pth.getTotalLength(); for (let d = 0; d <= L; d += 4) { const q = pth.getPointAtLength(d); obst.push([q.x - 2, q.y - 2, q.x + 2, q.y + 2]); } }
    const placed: Box[] = []; let ldr = '';
    for (const g of svg.querySelectorAll<SVGGElement>('g.lb')) {
      const x = +g.dataset.x!, y = +g.dataset.y!, off = g.dataset.off === '1';
      // Kandidaten rund um den Spieler; zulässig ist nur ein Platz ohne jede Überdeckung mit Spielern, Texten oder anderen
      // Beschriftungen. Reihenfolge der Notlösungen: nur Nachname → kleinere Schrift → weiter weg.
      const fit = (radii: number[]) => {
        const b0 = bb(g), w = b0[2] - b0[0], h = b0[3] - b0[1];
        let best: [number, number] | null = null, cost = Infinity, soft: [number, number] = [x, y + 18], sc = Infinity;
        for (const r of radii) for (let k = 0; k < 24; k++) {
          const a = k * Math.PI / 12, ca = Math.cos(a), sa = Math.sin(a);
          let cx = x + ca * (r + w / 2), cy = y + sa * (r + h / 2) - h / 2;
          cx = Math.max(4 + w / 2, Math.min(W - 4 - w / 2, cx)); cy = Math.max(2, Math.min(H - 2 - h, cy));
          const box: Box = pad([cx - w / 2, cy, cx + w / 2, cy + h], 1);
          const ov = obst.reduce((t, o) => t + area(box, o), 0) + placed.reduce((t, o) => t + area(box, o), 0);
          const c = (off ? (1 - sa) : (1 + sa)) * 0.6 + (r - 16) * 0.06;
          if (ov === 0 && c < cost) { cost = c; best = [cx, cy]; }
          if (ov * 4 + c < sc) { sc = ov * 4 + c; soft = [cx, cy]; }
        }
        return { best, soft, w, h };
      };
      const near = [16, 22, 30], far = [16, 22, 30, 40, 52, 66, 82];
      let r = fit(near);
      const t0 = g.querySelector('text');
      if (!r.best && g.dataset.s && t0) { t0.textContent = g.dataset.s; r = fit(near); }
      if (!r.best) { g.querySelectorAll('text').forEach(t => t.setAttribute('transform', 'scale(.86)')); r = fit(near); }
      if (!r.best) r = fit(far);
      const pos = r.best || r.soft, { w, h } = r;
      g.setAttribute('transform', `translate(${pos[0].toFixed(1)},${pos[1].toFixed(1)})`);
      placed.push(pad([pos[0] - w / 2, pos[1], pos[0] + w / 2, pos[1] + h], 1));
      // weit weg vom Spieler: feine Verbindungslinie vom Spieler zum nächsten Punkt der Beschriftung
      const nx = Math.max(pos[0] - w / 2, Math.min(pos[0] + w / 2, x)), ny = Math.max(pos[1], Math.min(pos[1] + h, y)), dd = Math.hypot(nx - x, ny - y);
      if (dd > 26) { const ux = (nx - x) / dd, uy = (ny - y) / dd; ldr += `<line x1="${(x + ux * 16).toFixed(1)}" y1="${(y + uy * 16).toFixed(1)}" x2="${(nx - ux * 2).toFixed(1)}" y2="${(ny - uy * 2).toFixed(1)}"/>`; }
    }
    svg.querySelector('g.ldr')?.remove();
    if (ldr) { const labs = svg.querySelector('g.labs'); labs?.insertAdjacentHTML('beforebegin', `<g class="ldr" pointer-events="none" style="stroke:var(--pb-mute)" stroke-width=".8" stroke-dasharray="2 2" opacity=".8">${ldr}</g>`); }
  }

  // ---------- Optimierer ----------
  const BPW: Record<string, number> = { int: 2, fum_rec: 2, ff: 1, safe: 4, blk_kick: 2, def_td: 6, st_td: 6 };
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
    const item = (p: string, note: string, data: string) => {
      const pt = ptsOf(p), tm = teamOf(p), inj = P[p]?.injury_status;
      return `<button class="pk" ${data}><span><b>${esc(posOf(p) === 'DEF' ? nameOf(p) : short(nameOf(p)))}</b><small>${esc(posOf(p))} · ${esc(tm || 'FA')}${tm && !playing.has(tm) ? ' · BYE' : ''}${note ? ' · ' + esc(note) : ''}</small></span><span class="rt">${inj ? `<i class="inj">${esc(inj)}</i>` : ''}<span class="pr${pt?.act ? ' act' : ''}">${pt ? f1(pt.v) : '–'}</span></span></button>`;
    };
    const sh = document.createElement('div'); sh.className = 'sheet-bg';
    sh.innerHTML = `<div class="sheet" role="dialog" aria-label="${T('Alternativen', 'Alternatives')}"><div class="hd"><h3>${esc(LABEL[slot] || slot)} · ${cur && cur !== '0' ? esc(nameOf(cur)) : T('leer', 'empty')}</h3><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
      ${cur && cur !== '0' ? `<div class="pkcur">${item(cur, T('aktuell', 'current'), 'disabled')}</div>` : ''}
      <h4>${T('Von der Bank', 'From the bench')}</h4>${benchOk.sort((a, b) => val(b) - val(a)).map(p => item(p, '', `data-pick="${esc(p)}"`)).join('') || `<p class="note">${T('Kein passender Spieler auf der Bank.', 'No eligible player on the bench.')}</p>`}
      ${swapOk.length ? `<h4>${T('Tauschen mit', 'Swap with')}</h4>${swapOk.sort((a, b) => val(b[0]) - val(a[0])).map(([p, i]) => item(p, `${LABEL[slots[i]] || slots[i]}${cur && cur !== '0' && !okFor(slots[i], cur) ? T(', Platz wird frei', ', slot becomes empty') : ''}`, `data-pick="${esc(p)}" data-from="${i}"`)).join('')}` : ''}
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
    return `<button class="chip${sel === pid ? ' on' : ''}${lk ? ' lk' : ''}${extraCls}" data-pid="${esc(pid)}"><b>${esc(pos === 'DEF' ? nameOf(pid) : short(nameOf(pid)))}</b><small>${esc(pos)} · ${esc(tm || 'FA')}${bye ? ' · BYE' : ''}${lk ? T(' · läuft', ' · live') : ''}</small>${inj}<span class="pr">${pr == null ? '–' : f1(pr)}</span></button>`;
  }

  function render() {
    if (rid == null) {
      root.innerHTML = `<div class="ffe-in"><div class="hd"><h2>${T('Aufstellung · Woche', 'Lineup · Week')} ${week}</h2><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
        <label class="lbl">${T('Welches Team gehört dir?', 'Which team is yours?')}<select id="ffe-team"><option value="">${T('Team wählen', 'Pick team')}</option>${teams.map(t => `<option value="${t.id}">${esc(t.mgr)}</option>`).join('')}</select></label></div>`;
      root.querySelector('.x')!.addEventListener('click', close);
      root.querySelector('#ffe-team')!.addEventListener('change', e => { rid = +(e.target as HTMLSelectElement).value || null; init(); render(); });
      return;
    }
    const me = teams.find(t => t.id === rid), on = new Set(starters);
    const bench = (roster().players || []).filter((p: string) => !on.has(p));
    const groups = GORDER.map(g => [g, bench.filter((p: string) => GROUP[posOf(p)] === g).sort((a: string, b: string) => (proj(b) ?? -99) - (proj(a) ?? -99))] as [string, string[]]).filter(([, a]) => a.length);
    const total = starters.reduce((a, p) => a + (p !== '0' ? proj(p) ?? 0 : 0), 0);
    const errs = validateLineup(starters, slots, roster(), P);
    const olErr = ol.kind === 'players' && ol.players.length ? validateOLPick(ol, P, OLPOS) : [];
    const olList = olq.trim().length >= 2 ? OLALL.filter(p => (p.name + ' ' + p.team).toLowerCase().includes(olq.trim().toLowerCase())).slice(0, 30) : [];
    const olTeams = Object.entries(OLP).sort((a: any, b: any) => (b[1].fp + b[1].fr) - (a[1].fp + a[1].fr)) as [string, any][];
    root.innerHTML = `<div class="ffe-in">
      <div class="hd"><h2>${T('Aufstellung · Woche', 'Lineup · Week')} ${week}</h2><button class="x" aria-label="${T('Schließen', 'Close')}">×</button></div>
      <div class="meta"><span>${esc(me?.mgr)}</span><span>${T('Prognose der Starter', 'Starters projected')} <b>${f1(total)}</b></span><span class="lock">${esc(lockInfo())}</span></div>
      <p class="hint">${T('Spieler ziehen (Bank ↔ Feld) oder einen Spieler auf dem Feld antippen und aus den passenden Alternativen wählen.', 'Drag players (bench ↔ field) or tap a player on the field and choose from the eligible alternatives.')}</p>
      <div class="grid">
        <div class="fwrap">${fieldSvg()}</div>
        <div class="side">
          <div class="bench z" data-bench="1"><h3>${T('Bank', 'Bench')}</h3>${groups.map(([g, a]) => `<div class="grp"><span class="gl">${g}</span><div class="chips">${a.map(p => chip(p)).join('')}</div></div>`).join('') || `<p class="note">${T('Alle Spieler stehen auf dem Feld.', 'All players are on the field.')}</p>`}${roster().ex.length ? `<p class="note">${T('Taxi Squad und IR (nicht startberechtigt)', 'Taxi squad and IR (not eligible)')}: ${roster().ex.map(p => esc(short(nameOf(p)))).join(', ')}</p>` : ''}</div>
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
      <footer><button class="opt" id="ffe-opt" title="${T('Beste Aufstellung nach Duell-Wertung', 'Best lineup under duel scoring')}">${T('Optimal', 'Optimize')}</button><button class="sec" id="ffe-reset" title="${T('Sleeper-Aufstellung übernehmen', 'Use Sleeper lineup')}">${T('Wie Sleeper', 'From Sleeper')}</button><button id="ffe-save"${errs.length || olErr.length ? ' disabled' : ''}>${T('Speichern', 'Save')}</button></footer>
      <p class="note">${o.cloud ? T('Gespeichert wird für die ganze Liga. Spieler, deren Spiel begonnen hat, prüft auch der Server.', 'Saved for the whole league. The server also checks players whose game has started.') : T('Gespeichert wird nur in diesem Browser. Mit Anmeldung gilt die Aufstellung für die ganze Liga.', 'Saved only in this browser. Sign in to make the lineup count for the whole league.')}</p>
    </div>`;
    bind();
    placeLabels();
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
    root.querySelector('.x')!.addEventListener('click', close);
    root.querySelector('#ffe-opt')!.addEventListener('click', () => openOptimizer());
    root.querySelector('#ffe-reset')!.addEventListener('click', () => { const x = (mn || []).find((x: any) => x.roster_id === rid); starters = (x?.starters || slots.map(() => '0')).slice(); msg = T('Sleeper-Aufstellung übernommen (noch nicht gespeichert).', 'Sleeper lineup applied (not saved yet).'); render(); });
    root.querySelector('#ffe-save')!.addEventListener('click', async () => {
      if (o.cloud) {
        const b = root.querySelector<HTMLButtonElement>('#ffe-save')!; b.disabled = true; b.textContent = T('Speichert …', 'Saving …');
        const err = await o.cloud.save(week, starters.slice(), ol);
        if (err) { msg = `${T('Nicht gespeichert', 'Not saved')}: ${err.replace(/(Spieler|Player) (\S+)/, (_m, w, id) => `${w} ${nameOf(id)}`)}`; render(); return; }
        return o.onSaved();
      }
      const w = String(week), r = String(rid);
      (o.store.lineups[w] ||= {})[r] = starters.slice();
      if (ol.kind === 'team' && !ol.team) { if (o.store.ol[w]) delete o.store.ol[w][r]; } else (o.store.ol[w] ||= {})[r] = ol;
      o.saveStore(o.store); o.onSaved();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-olk]').forEach(b => b.addEventListener('click', () => { ol = b.dataset.olk === 'team' ? { kind: 'team', team: '' } : { kind: 'players', players: [] }; render(); }));
    root.querySelector('#ffe-olt')?.addEventListener('change', e => { ol = { kind: 'team', team: (e.target as HTMLSelectElement).value }; render(); });
    // OL-Blöcke auf dem Feld antippen → OL-Auswahl öffnen
    if (week < (data.olAutoFrom ?? 99)) root.querySelector('.olt')?.addEventListener('click', () => { const sel = root.querySelector<HTMLSelectElement>('#ffe-olt'); if (!sel) return; sel.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => { sel.focus(); try { (sel as any).showPicker?.(); } catch { /* nicht überall erlaubt */ } }, 350); });
    const q = root.querySelector<HTMLInputElement>('#ffe-olq');
    q?.addEventListener('input', () => { olq = q.value; const pos = q.selectionStart; render(); const n = root.querySelector<HTMLInputElement>('#ffe-olq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } });

    const drags = root.querySelectorAll<HTMLElement | SVGElement>('[data-pid], [data-olp], g[data-slot], g[data-ol]');
    drags.forEach(el => el.addEventListener('pointerdown', (ev: Event) => startDrag(ev as PointerEvent, el)));
    root.querySelectorAll<SVGGElement>('g[data-slot]').forEach(g => g.addEventListener('keydown', e => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); if (!tapTarget(g)) openPicker(+g.dataset.slot!); } }));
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
    if (!s.ol && locked(s.pid)) { msg = T('Gesperrt: Das Spiel hat schon begonnen.', 'Locked: the game has already started.'); render(); return; }
    ev.preventDefault();
    const x0 = ev.clientX, y0 = ev.clientY; let ghost: HTMLDivElement | null = null, over: Element | null = null;
    const zones = () => root.querySelectorAll(s.ol ? 'g[data-ol]' : 'g[data-slot]');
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
      const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('g[data-slot],g[data-ol],[data-bench]') || null;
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
        if (s.from != null) { openPicker(s.from); return; }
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
@media(min-width:860px){#ffe .grid{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}}
#ffe .fwrap{position:sticky;top:0;z-index:2;align-self:start;background:var(--k-surface2,#f7f8fa);padding-bottom:4px}
#ffe .fld{width:100%;max-width:520px;max-height:min(520px,56vh);display:block;margin:0 auto;touch-action:pan-y}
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
#ffe footer{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:6px}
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
#ffe .pk:hover{border-color:#e0142a}#ffe .pkcur .pk{background:var(--k-surface2,#f3f4f6);cursor:default}#ffe .pk.clr{justify-content:center;color:#b4121f;font-weight:800}
.ffe-ghost{position:fixed;left:0;top:0;z-index:99999;pointer-events:none;margin:-18px 0 0 -40px;padding:8px 12px;border-radius:99px;background:var(--k-chip-on,#0a0a0c);color:var(--k-chip-on-ink,#fff);font:800 13px Inter,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);white-space:nowrap}
@media (prefers-reduced-motion:reduce){#ffe *{transition:none!important}}`;
  document.head.appendChild(st);
}
