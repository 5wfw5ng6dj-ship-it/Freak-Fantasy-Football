/**
 * Aufstellungs-Editor im Playbook-Look: Spieler per Drag & Drop (oder Antippen) von der Bank auf die
 * Kaderplätze ziehen, dazu die OL-Wahl als ganze Line oder bis zu fünf einzelne OL-Spieler.
 * Gespeichert wird vorerst nur im Browser; mit Datenbank-Anbindung wandert das in save_lineup/save_ol_pick.
 */
import { customScoring, normProj, pts, type Sc } from '../src/scoring.js';
import { slotOk, validateLineup, type Lineups } from '../src/lineup.js';
import { olPlayers, validateOLPick, OL_MAX_PLAYERS, type OLPick, type OLPlayer } from '../src/olpick.js';
import type { Source } from '../src/source.js';

export interface LocalStore { lineups: Lineups; ol: Record<string, Record<string, OLPick>> }
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const f1 = (x: number) => x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const short = (n: string) => { const p = String(n).replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/, '').split(' '); return p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : n; };
const OFFC = '#ff1a2e', DEFC = '#14b3a1', W = 360, H = 388, S = 176;
const GROUP: Record<string, string> = { QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', K: 'K', DEF: 'DEF', DL: 'DL', DE: 'DL', DT: 'DL', NT: 'DL', LB: 'LB', ILB: 'LB', OLB: 'LB', DB: 'DB', CB: 'DB', S: 'DB', SS: 'DB', FS: 'DB' };
const GORDER = ['QB', 'RB', 'WR', 'TE', 'K', 'DL', 'LB', 'DB', 'DEF'];
const OFFSLOTS = new Set(['QB', 'RB', 'WR', 'TE', 'FLEX', 'SUPER_FLEX', 'WRRB_FLEX', 'REC_FLEX', 'K']);
const LABEL: Record<string, string> = { FLEX: 'Flex', SUPER_FLEX: 'SF', WRRB_FLEX: 'W/R', REC_FLEX: 'W/T', IDP_FLEX: 'IDP', DEF: 'DEF' };

/** Feste Plätze auf dem Spielfeld je Kaderplatz-Typ (Offense unten, Defense oben, wie die Aufstellungsanzeige der Website). */
function layout(slots: string[]): [number, number][] {
  const fixed: Record<string, [number, number][]> = {
    QB: [[180, S + 46]], SUPER_FLEX: [[130, S + 56]], RB: [[180, S + 88], [222, S + 64], [138, S + 64]],
    WR: [[30, S + 14], [330, S + 14], [72, S + 30], [288, S + 30], [110, S + 44]], TE: [[254, S + 18], [106, S + 18]],
    FLEX: [[296, S + 58], [64, S + 58], [250, S + 92]], WRRB_FLEX: [[110, S + 92], [250, S + 96]],
    REC_FLEX: [[62, H - 34], [112, H - 34]], K: [[298, H - 34], [248, H - 34]],
    DB: [[34, 150], [326, 150], [112, 62], [248, 62], [296, 124], [64, 124]], IDP_FLEX: [[180, 36], [140, 36]], DEF: [[322, 30]],
  };
  const used: Record<string, number> = {}, cnt = (t: string) => slots.filter(s => s === t).length;
  const spread = (n: number, i: number, y: number, gap: number): [number, number] => [180 + (i - (n - 1) / 2) * gap, y];
  return slots.map(s => {
    const i = used[s] = (used[s] ?? -1) + 1;
    if (s === 'DL') return spread(cnt('DL'), i, 152, Math.min(46, 220 / cnt('DL')));
    if (s === 'LB') return spread(cnt('LB'), i, 104, Math.min(66, 280 / cnt('LB')));
    return fixed[s]?.[i] ?? [180 + i * 30, OFFSLOTS.has(s) ? S + 120 : 70];
  });
}

export async function openEditor(o: {
  src: Source; data: any; leagueId: string; store: LocalStore; me: string | null;
  saveStore: (s: LocalStore) => void; onSaved: () => void;
}) {
  const { src, data } = o;
  const [P, L, R, SCH] = await Promise.all(['players', 'league', 'rosters', 'schedule'].map(p => src.json(p))) as any[];
  const nxt = data.next;
  const root = document.createElement('div'); root.id = 'ffe'; document.documentElement.appendChild(root);
  const close = () => { root.remove(); document.body.style.overflow = ''; };
  document.body.style.overflow = 'hidden';
  injectCss();
  if (!nxt) { root.innerHTML = `<div class="ffe-in"><div class="hd"><h2>Aufstellung</h2><button class="x" aria-label="Schließen">×</button></div><p class="note">Es gibt keine kommende Woche mehr, die Saison ist vorbei.</p></div>`; root.querySelector('.x')!.addEventListener('click', close); return; }
  const week = nxt.week, slots: string[] = L.roster_positions.filter((p: string) => p !== 'BN');
  const SC: Sc = customScoring(L.scoring_settings), SKILL: Sc = { ...SC, fum: 0, rush_fd: 0.5, rec_fd: 0.5, pass_fd: 0 }, QBS: Sc = { ...SKILL, pass_sack: 0, pass_inc: 0, pass_int: -2 };
  const [pj, mn] = await Promise.all([src.json(`proj/proj_w${week}`), src.json(`matchups/w${week}`)]) as any[];
  const proj = (pid: string) => { const p = P[pid]; if (!p || !pj) return null; const s = normProj(pj[pid]); if (!s || !Object.keys(s).length) return null; const g = GROUP[p.position]; return pts(s, g === 'QB' ? QBS : ['RB', 'WR', 'TE'].includes(g) ? SKILL : SC); };
  const playing = new Set<string>(); for (const g of SCH || []) if (g.week === week) { playing.add(g.home); playing.add(g.away); }
  // Spielstatus von ESPN (wie die Live-Ansicht der Website); ohne Antwort gibt es keine Sperren
  const started = new Set<string>(); let lockInfo = 'Sperren: Spielstatus wird geladen …';
  const teams = data.teams as any[];
  let rid: number | null = teams.find(t => t.mgr === o.me)?.id ?? null;

  let starters: string[] = [], ol: OLPick = { kind: 'team', team: '' }, sel: string | null = null, msg = '', olq = '';
  const OLALL: OLPlayer[] = olPlayers(P);
  const init = () => {
    if (rid == null) return;
    const saved = o.store.lineups[String(week)]?.[String(rid)];
    const x = (mn || []).find((x: any) => x.roster_id === rid);
    starters = (saved || x?.starters || slots.map(() => '0')).slice();
    while (starters.length < slots.length) starters.push('0');
    ol = o.store.ol[String(week)]?.[String(rid)] || (data.picks?.[String(week)]?.[String(rid)] ? { kind: 'team', team: data.picks[String(week)][String(rid)] } : { kind: 'team', team: '' });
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
  const PT = layout(slots);

  function fieldSvg() {
    let s = `<rect width="${W}" height="${H}" rx="14" fill="#eef1f4"/>`;
    for (let y = 20; y < H - 50; y += 26) s += `<line x1="8" x2="${W - 8}" y1="${y}" y2="${y}" stroke="rgba(10,10,12,.08)"/>`;
    s += `<line x1="8" x2="${W - 8}" y1="${S}" y2="${S}" stroke="#0a0a0c" stroke-width="1.6"/>`;
    s += `<line x1="8" x2="${W - 8}" y1="${H - 64}" y2="${H - 64}" stroke="rgba(10,10,12,.18)" stroke-dasharray="4 4"/>`;
    // OL-Plätze an der Line
    const olSel = ol.kind === 'players' ? ol.players : [];
    for (let i = 0; i < OL_MAX_PLAYERS; i++) {
      const x = 136 + i * 22, y = S + 12, pl = olSel[i], who = pl ? P[pl.id] : null;
      s += `<g class="z ol" data-ol="${i}"><rect x="${x - 10}" y="${y - 9}" width="20" height="18" rx="4" fill="${who ? '#3a3f49' : '#fff'}" stroke="#3a3f49" ${who ? '' : 'stroke-dasharray="3 2"'}/>`
        + `<text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="7.5" font-weight="800" fill="${who ? '#fff' : '#3a3f49'}">${who ? esc((who.last_name || '').slice(0, 4)) : ['LT', 'LG', 'C', 'RG', 'RT'][i]}</text></g>`;
    }
    if (ol.kind === 'team' && ol.team) s += `<text x="180" y="${S + 34}" text-anchor="middle" font-size="9" font-weight="800" fill="#3a3f49">OL: ${esc(ol.team)}</text>`;
    s += `<text x="12" y="${H - 52}" font-size="8" font-weight="800" fill="#0a0a0c" opacity=".55">Flex WR/TE</text><text x="${W - 12}" y="${H - 52}" text-anchor="end" font-size="8" font-weight="800" fill="#0a0a0c" opacity=".55">Kicker</text>`;
    slots.forEach((slot, i) => {
      const [x, y] = PT[i], pid = starters[i], empty = !pid || pid === '0', off = OFFSLOTS.has(slot), col = off ? OFFC : DEFC;
      const lk = !empty && locked(pid), selOk = sel && okFor(slot, sel) && !lk;
      const num = empty ? (LABEL[slot] || slot) : (P[pid]?.number ?? posOf(pid));
      const nm = empty || slot === 'DEF' ? '' : short(nameOf(pid)).slice(0, 13), tx = Math.max(30, Math.min(W - 30, x)), ty = off ? y + 26 : y - 20;
      s += `<g class="z s${selOk ? ' hint' : ''}${lk ? ' lk' : ''}" data-slot="${i}" tabindex="0" role="button" aria-label="${esc(slot)}: ${esc(empty ? 'leer' : nameOf(pid))}">`
        + (slot === 'DEF'
          ? `<rect x="${x - 22}" y="${y - 13}" width="44" height="26" rx="6" fill="${empty ? '#fff' : col}" stroke="${col}" stroke-width="2" ${empty ? 'stroke-dasharray="4 3"' : ''}/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" font-weight="900" fill="${empty ? col : '#fff'}">${esc(empty ? 'DEF' : pid)}</text>`
          : `<circle cx="${x}" cy="${y}" r="15" fill="${empty ? '#fff' : col}" stroke="${col}" stroke-width="2" ${empty ? 'stroke-dasharray="4 3"' : ''}/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="${empty ? 8.5 : 11}" font-weight="900" fill="${empty ? col : '#fff'}">${esc(num)}</text>`)
        +  (nm ? `<text x="${tx}" y="${ty}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#0a0a0c">${esc(nm)}</text>` : '')
        + (lk ? `<text x="${x + 13}" y="${y - 10}" font-size="10">🔒</text>` : '')
        + `</g>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" class="fld" role="img" aria-label="Aufstellung als Spielzug">${s}</svg>`;
  }

  function chip(pid: string, extraCls = '') {
    const p = P[pid] || {}, pos = posOf(pid), tm = teamOf(pid), pr = proj(pid), bye = tm && !playing.has(tm), lk = locked(pid);
    const inj = p.injury_status ? `<i class="inj">${esc(p.injury_status)}</i>` : '';
    return `<button class="chip${sel === pid ? ' on' : ''}${lk ? ' lk' : ''}${extraCls}" data-pid="${esc(pid)}"><b>${esc(pos === 'DEF' ? nameOf(pid) : short(nameOf(pid)))}</b><small>${esc(pos)} · ${esc(tm || 'FA')}${bye ? ' · BYE' : ''}${lk ? ' · läuft' : ''}</small>${inj}<span class="pr">${pr == null ? '–' : f1(pr)}</span></button>`;
  }

  function render() {
    if (rid == null) {
      root.innerHTML = `<div class="ffe-in"><div class="hd"><h2>Aufstellung · Woche ${week}</h2><button class="x" aria-label="Schließen">×</button></div>
        <label class="lbl">Welches Team gehört dir?<select id="ffe-team"><option value="">Team wählen</option>${teams.map(t => `<option value="${t.id}">${esc(t.mgr)}</option>`).join('')}</select></label></div>`;
      root.querySelector('.x')!.addEventListener('click', close);
      root.querySelector('#ffe-team')!.addEventListener('change', e => { rid = +(e.target as HTMLSelectElement).value || null; init(); render(); });
      return;
    }
    const me = teams.find(t => t.id === rid), on = new Set(starters);
    const bench = (roster().players || []).filter((p: string) => !on.has(p));
    const groups = GORDER.map(g => [g, bench.filter((p: string) => GROUP[posOf(p)] === g).sort((a: string, b: string) => (proj(b) ?? -99) - (proj(a) ?? -99))] as [string, string[]]).filter(([, a]) => a.length);
    const total = starters.reduce((a, p) => a + (p !== '0' ? proj(p) ?? 0 : 0), 0);
    const errs = validateLineup(starters, slots, roster(), P);
    const olErr = ol.kind === 'players' && ol.players.length ? validateOLPick(ol, P) : [];
    const olList = olq.trim().length >= 2 ? OLALL.filter(p => (p.name + ' ' + p.team).toLowerCase().includes(olq.trim().toLowerCase())).slice(0, 30) : [];
    const olTeams = Object.entries(data.olp || {}).sort((a: any, b: any) => (b[1].fp + b[1].fr) - (a[1].fp + a[1].fr)) as [string, any][];
    root.innerHTML = `<div class="ffe-in">
      <div class="hd"><h2>Aufstellung · Woche ${week}</h2><button class="x" aria-label="Schließen">×</button></div>
      <div class="meta"><span>${esc(me?.mgr)}</span><span>Prognose der Starter <b>${f1(total)}</b></span><span class="lock">${esc(lockInfo)}</span></div>
      <p class="hint">Spieler von der Bank auf einen Platz ziehen, vom Feld zurück auf die Bank ziehen, oder antippen und dann den Platz antippen.</p>
      <div class="grid">
        <div class="fwrap">${fieldSvg()}</div>
        <div class="side">
          <div class="bench z" data-bench="1"><h3>Bank</h3>${groups.map(([g, a]) => `<div class="grp"><span class="gl">${g}</span><div class="chips">${a.map(p => chip(p)).join('')}</div></div>`).join('') || '<p class="note">Alle Spieler stehen auf dem Feld.</p>'}${roster().ex.length ? `<p class="note">Taxi Squad und IR (nicht startberechtigt): ${roster().ex.map(p => esc(short(nameOf(p)))).join(', ')}</p>` : ''}</div>
          <div class="olbox"><h3>Offensive Line</h3>
            <div class="seg" role="tablist"><button data-olk="team" class="${ol.kind === 'team' ? 'on' : ''}">Ganze Line</button><button data-olk="players" class="${ol.kind === 'players' ? 'on' : ''}">Einzelne Spieler</button></div>
            ${ol.kind === 'team'
              ? `<select id="ffe-olt"><option value="">automatisch (OL des eigenen QB)</option>${olTeams.map(([t, g]) => `<option value="${t}"${ol.kind === 'team' && ol.team === t ? ' selected' : ''}>${t} · Pass ${f1(g.gp)} · Lauf ${f1(g.gr)}</option>`).join('')}</select>`
              : `<p class="note">Bis zu ${OL_MAX_PLAYERS} OL-Spieler aus beliebigen Teams auf die Plätze an der Line ziehen. Die Wertung dafür ist noch offen, bis dahin zählt die Wahl neutral.</p>
                 <input id="ffe-olq" placeholder="Name oder Team suchen, z. B. BUF" value="${esc(olq)}" autocomplete="off">
                 <div class="chips ol">${olList.map(p => `<button class="chip olc${sel === 'ol:' + p.id ? ' on' : ''}" data-olp="${esc(p.id)}"><b>${esc(short(p.name))}</b><small>${esc(p.role)} · ${esc(p.team)}${p.injury ? ' · ' + esc(p.injury) : ''}</small></button>`).join('') || (olq.trim().length >= 2 ? '<p class="note">Kein OL-Spieler gefunden.</p>' : '')}</div>`}
          </div>
        </div>
      </div>
      <div class="err">${esc([...errs, ...olErr].slice(0, 4).join(' · ') || msg)}</div>
      <footer><button class="sec" id="ffe-reset">Sleeper-Aufstellung übernehmen</button><button id="ffe-save"${errs.length || olErr.length ? ' disabled' : ''}>Speichern</button></footer>
      <p class="note">Gespeichert wird vorerst nur in diesem Browser. Mit Login und Datenbank gilt die Aufstellung dann für die ganze Liga.</p>
    </div>`;
    bind();
  }

  // ---------- Platzieren ----------
  function dropOnSlot(pid: string, j: number, from: number | null) {
    const slot = slots[j];
    if (locked(pid) || locked(starters[j])) { msg = 'Gesperrt: Das Spiel hat schon begonnen.'; return; }
    if (!okFor(slot, pid)) { msg = `${nameOf(pid)} passt nicht auf ${LABEL[slot] || slot}.`; return; }
    const prev = starters[j];
    if (from != null) starters[from] = prev && prev !== '0' && okFor(slots[from], prev) ? prev : '0';
    else { const k = starters.indexOf(pid); if (k >= 0) starters[k] = '0'; }
    starters[j] = pid; msg = '';
  }
  function dropOnBench(from: number) { if (locked(starters[from])) { msg = 'Gesperrt: Das Spiel hat schon begonnen.'; return; } starters[from] = '0'; msg = ''; }
  function dropOl(id: string, i: number) {
    const cur = ol.kind === 'players' ? ol.players.slice() : [];
    const k = cur.findIndex(p => p.id === id); if (k >= 0) cur.splice(k, 1);
    const role = OLALL.find(p => p.id === id)?.role || 'OL';
    cur.splice(Math.min(i, cur.length), 0, { id, role }); ol = { kind: 'players', players: cur.slice(0, OL_MAX_PLAYERS) };
  }

  // ---------- Drag & Drop mit Pointer-Events (Maus, Stift, Finger) ----------
  function bind() {
    root.querySelector('.x')!.addEventListener('click', close);
    root.querySelector('#ffe-reset')!.addEventListener('click', () => { const x = (mn || []).find((x: any) => x.roster_id === rid); starters = (x?.starters || slots.map(() => '0')).slice(); msg = 'Sleeper-Aufstellung übernommen (noch nicht gespeichert).'; render(); });
    root.querySelector('#ffe-save')!.addEventListener('click', () => {
      const w = String(week), r = String(rid);
      (o.store.lineups[w] ||= {})[r] = starters.slice();
      if (ol.kind === 'team' && !ol.team) { if (o.store.ol[w]) delete o.store.ol[w][r]; } else (o.store.ol[w] ||= {})[r] = ol;
      o.saveStore(o.store); o.onSaved();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-olk]').forEach(b => b.addEventListener('click', () => { ol = b.dataset.olk === 'team' ? { kind: 'team', team: '' } : { kind: 'players', players: [] }; render(); }));
    root.querySelector('#ffe-olt')?.addEventListener('change', e => { ol = { kind: 'team', team: (e.target as HTMLSelectElement).value }; render(); });
    const q = root.querySelector<HTMLInputElement>('#ffe-olq');
    q?.addEventListener('input', () => { olq = q.value; const pos = q.selectionStart; render(); const n = root.querySelector<HTMLInputElement>('#ffe-olq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } });

    const drags = root.querySelectorAll<HTMLElement | SVGElement>('[data-pid], [data-olp], g[data-slot], g[data-ol]');
    drags.forEach(el => el.addEventListener('pointerdown', (ev: Event) => startDrag(ev as PointerEvent, el)));
    root.querySelectorAll<SVGGElement>('g[data-slot]').forEach(g => g.addEventListener('keydown', e => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); tapTarget(g); } }));
  }
  type Src = { pid: string; from: number | null; ol: boolean; olFrom: number | null };
  function srcOf(el: Element): Src | null {
    const d = (el as HTMLElement).dataset;
    if (d.pid) return { pid: d.pid, from: null, ol: false, olFrom: null };
    if (d.olp) return { pid: d.olp, from: null, ol: true, olFrom: null };
    if (d.slot != null) { const i = +d.slot, p = starters[i]; return p && p !== '0' ? { pid: p, from: i, ol: false, olFrom: null } : null; }
    if (d.ol != null) { const i = +d.ol, p = ol.kind === 'players' ? ol.players[i] : undefined; return p ? { pid: p.id, from: null, ol: true, olFrom: i } : null; }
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
    if (!s) { tapTarget(el); return; }
    if (!s.ol && locked(s.pid)) { msg = 'Gesperrt: Das Spiel hat schon begonnen.'; render(); return; }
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
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      root.classList.remove('dragging');
      if (!ghost) { // kein Ziehen: antippen = auswählen bzw. Ausgewählten hier einsetzen
        if (sel && tapTarget(el)) return;
        sel = sel === (s.ol ? 'ol:' : '') + s.pid ? null : (s.ol ? 'ol:' : '') + s.pid; msg = sel ? 'Jetzt den Platz antippen.' : ''; render(); return;
      }
      const d = (over as HTMLElement | null)?.dataset;
      if (d?.slot != null && !s.ol) dropOnSlot(s.pid, +d.slot, s.from);
      else if (d?.ol != null && s.ol) dropOl(s.pid, +d.ol);
      else if (d?.bench && s.from != null) dropOnBench(s.from);
      else if (s.olFrom != null && ol.kind === 'players') { const cur = ol.players.slice(); cur.splice(s.olFrom, 1); ol = { kind: 'players', players: cur }; }
      sel = null; root.classList.remove('dragging'); render();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }

  render();
  // Spielstatus nachladen (Sperren)
  try {
    const season = L.season, sb = await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${season}`).then(r => r.json());
    for (const ev of sb.events || []) { const st = ev.status?.type?.state; if (st && st !== 'pre') for (const c of ev.competitions?.[0]?.competitors || []) { const a = c.team?.abbreviation; started.add(a === 'WSH' ? 'WAS' : a); } }
    lockInfo = started.size ? `${started.size / 2 | 0} Spiele laufen oder sind vorbei – deren Spieler sind gesperrt` : 'Noch kein Spiel dieser Woche hat begonnen';
  } catch { lockInfo = 'Spielstatus nicht erreichbar – keine Sperren'; }
  if (root.isConnected && !root.classList.contains('dragging')) render();
}

let cssDone = false;
function injectCss() {
  if (cssDone) return; cssDone = true;
  const st = document.createElement('style');
  st.textContent = `
#ffe{position:fixed;inset:0;z-index:99998;background:rgba(10,10,12,.45);overflow:auto;font:15px/1.45 Inter,system-ui,sans-serif;color:#0a0a0c;-webkit-user-select:none;user-select:none}
#ffe .ffe-in{max-width:1080px;margin:14px auto;background:#f7f8fa;border-radius:18px;padding:16px 16px 12px;box-shadow:0 20px 60px rgba(0,0,0,.25)}
#ffe .hd{display:flex;justify-content:space-between;align-items:center}#ffe h2{margin:0;font:900 italic 24px/1.1 Anton,Inter,sans-serif}
#ffe h3{margin:0 0 8px;font:800 italic 15px Inter,sans-serif}
#ffe .x{width:40px;height:40px;border-radius:50%;border:0;background:#e6e9ee;font-size:22px;cursor:pointer}
#ffe .meta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;color:#4b5260;margin:6px 0 2px}#ffe .meta b{color:#e0142a}
#ffe .hint{font-size:13px;color:#6b7280;margin:4px 0 10px}#ffe .note{font-size:12.5px;color:#6b7280;margin:6px 0}
#ffe .grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
@media(min-width:860px){#ffe .grid{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}}
#ffe .fwrap{position:sticky;top:0;z-index:2;align-self:start;background:#f7f8fa;padding-bottom:4px}
#ffe .fld{width:100%;max-width:520px;max-height:min(560px,52vh);display:block;margin:0 auto;touch-action:none}@media(min-width:860px){#ffe .fld{max-height:calc(100vh - 60px)}}
#ffe .z.s,#ffe .z.ol{cursor:grab}#ffe .z.lk{cursor:not-allowed;opacity:.75}
#ffe .z.hint circle,#ffe .z.hint rect{stroke-width:3.5}
#ffe.dragging .z.s:not(.ok),#ffe.dragging .z.ol:not(.ok){opacity:.3}
#ffe .z.ok circle,#ffe .z.ok rect{stroke-width:3}#ffe .z.over circle,#ffe .z.over rect{stroke:#ffb400;stroke-width:4.5}
#ffe .bench{border-radius:14px;padding:10px;background:#fff;border:2px solid transparent}#ffe .bench.ok{border-color:#ffb400}#ffe .bench.over{background:#fff8e6}
#ffe .grp{display:grid;grid-template-columns:38px minmax(0,1fr);gap:8px;margin-bottom:8px}#ffe .gl{font:800 12px Inter,sans-serif;color:#6b7280;padding-top:10px}
#ffe .chips{display:flex;flex-wrap:wrap;gap:6px}
#ffe .chip{position:relative;display:grid;grid-template-columns:1fr auto;column-gap:8px;text-align:left;min-height:44px;padding:6px 10px;border-radius:10px;border:1.5px solid #d7dbe2;background:#fff;font:inherit;cursor:grab;touch-action:none;min-width:150px;flex:1 1 150px;max-width:230px}
#ffe .chip b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ffe .chip small{grid-column:1;font-size:11px;color:#6b7280}
#ffe .chip .pr{grid-row:1/3;grid-column:2;align-self:center;font:900 italic 14px Inter,sans-serif}
#ffe .chip .inj{position:absolute;right:6px;top:-7px;font:800 9px Inter,sans-serif;font-style:normal;background:#e0142a;color:#fff;border-radius:4px;padding:1px 4px}
#ffe .chip.on{border-color:#e0142a;box-shadow:0 0 0 3px rgba(224,20,42,.15)}#ffe .chip.lk{opacity:.5;cursor:not-allowed}
#ffe .olbox{margin-top:12px;border-radius:14px;padding:10px;background:#fff}
#ffe .seg{display:inline-flex;border-radius:10px;background:#eef0f3;padding:3px;margin-bottom:8px}#ffe .seg button{border:0;background:none;padding:8px 12px;border-radius:8px;font:700 13px Inter,sans-serif;cursor:pointer;min-height:36px}#ffe .seg .on{background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.12)}
#ffe select,#ffe input{width:100%;font:16px Inter,sans-serif;padding:10px;border:1.5px solid #cfd4dc;border-radius:10px;background:#fff;-webkit-user-select:text;user-select:text}
#ffe .chips.ol{margin-top:8px;max-height:220px;overflow:auto}
#ffe .err{min-height:20px;margin:10px 0 0;color:#b4121f;font-weight:600;font-size:13.5px}
#ffe footer{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:6px}
#ffe footer button{font:800 15px Inter,sans-serif;padding:11px 16px;border-radius:10px;border:0;background:#e0142a;color:#fff;cursor:pointer;min-height:44px}#ffe footer .sec{background:#e6e9ee;color:#0a0a0c}#ffe footer button[disabled]{opacity:.45;cursor:not-allowed}
#ffe .lbl{display:grid;gap:6px;margin-top:12px;font-weight:700}
.ffe-ghost{position:fixed;left:0;top:0;z-index:99999;pointer-events:none;margin:-18px 0 0 -40px;padding:8px 12px;border-radius:99px;background:#0a0a0c;color:#fff;font:800 13px Inter,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);white-space:nowrap}
@media (prefers-reduced-motion:reduce){#ffe *{transition:none!important}}`;
  document.head.appendChild(st);
}
