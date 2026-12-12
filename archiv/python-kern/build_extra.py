#!/usr/bin/env python3
"""Zusatzdaten fuer Freak Fantasy Football.
Aufruf: python3 -I build_extra.py <raw-dir> <data.json> <out-dir>
raw-dir braucht: league.json, rosters.json, players.json, schedule.json, stats/w{w}.json,
season_2023.json, season_2024.json, season_2025.json, season_2026.json (Saison-Stats).
raw-dir optional: tx/w{w}.json (Liga-Transaktionen je Woche).
Erzeugt in out-dir: jn.json, pinfo.json, roster.json, extra.json, bye.json, sched.json, raw.json, hist.json, opp.json, live_meta.json
"""
import json, sys, os, collections

raw, dpath, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
ld = lambda p, d=None: (json.load(open(os.path.join(raw, p))) if os.path.exists(os.path.join(raw, p)) else d)
P = ld('players.json'); L = ld('league.json'); SC0 = L['scoring_settings']
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scoring.py')).read())
SC = custom_scoring(SC0)
R = ld('rosters.json'); D = json.load(open(dpath)); SCH = ld('schedule.json', [])
NW = len(D['weeks'])
ST = {w: (ld(f'stats/w{w}.json', {}) or {}) for w in range(1, NW + 1)}
SEAS = {y: (ld(f'season_{y}.json', {}) or {}) for y in (2023, 2024, 2025, 2026)}
M = {'QB':'QB','RB':'RBTE','FB':'RBTE','TE':'RBTE','WR':'WR','K':'K','DL':'DL','DE':'DL','DT':'DL','NT':'DL',
     'LB':'LB','ILB':'LB','OLB':'LB','DB':'DB','CB':'DB','S':'DB','SS':'DB','FS':'DB'}
SKILL = {**SC, 'fum':0, 'rush_fd':0.5, 'rec_fd':0.5, 'pass_fd':0}
QBS = {**SKILL, 'pass_sack':0, 'pass_inc':0, 'pass_int':-2}
pts = lambda st, sc: sum(v * st.get(k, 0) for k, v in sc.items())
spts = lambda s: round(sum(v * SC[k] for k, v in s.items() if k in SC and isinstance(v, (int, float))), 1)
def dump(name, obj): json.dump(obj, open(os.path.join(out, name), 'w'), ensure_ascii=False, separators=(',', ':'))
def num(x):
    try: return float(x)
    except Exception: return None

# --- Namen -> Player-ID (Kader zuerst, dann Aufstellungen) ---
names = {}
for r in R:
    for pid in r.get('players') or []:
        p = P.get(pid)
        if p and p.get('position') != 'DEF' and p.get('full_name'): names[p['full_name']] = pid
byname = collections.defaultdict(list)
for pid, p in P.items():
    if p.get('full_name'): byname[p['full_name']].append(pid)
lineup = {}
for ws in D['weeks'] + ([D['next']['games']] if D.get('next') else []):
    for g in ws:
        for sd in g:
            for p in sd['p']:
                if len(p) > 8 and p[8] == 'ol': continue
                lineup[p[0]] = p[1]
for n, pos in lineup.items():
    if n in names: continue
    c = [x for x in byname.get(n, []) if P[x].get('position') == pos] or byname.get(n, [])
    if c: names[n] = c[0]
started = [{p[0] for g in ws for sd in g for p in sd['p']} for ws in D['weeks']]

# --- jn.json + pinfo.json ---
jn, pinfo = {}, {}
for n, pid in names.items():
    p = P.get(pid, {})
    if p.get('number') is not None: jn[n] = str(p['number'])
    h, w = num(p.get('height')), num(p.get('weight'))
    s = {}
    for y in (2023, 2024, 2025):
        st = SEAS[y].get(pid)
        if st and st.get('gp'): s[str(y)] = [spts(st), int(st['gp'])]
    pinfo[n] = {'h': round(h * 2.54) if h else None, 'w': round(w * 0.4536) if w else None, 'hi': round(h) if h else None, 'wl': round(w) if w else None, 'age': p.get('age'),
                'exp': p.get('years_exp'), 'col': p.get('college'), 'tm': p.get('team'), 'num': p.get('number'), 's': s}
dump('jn.json', jn); dump('pinfo.json', pinfo)

# --- roster.json ---
ros = {}
for r in R:
    st = set(r.get('starters') or []); ir = set(r.get('reserve') or []); tx = set(r.get('taxi') or [])
    rows = []
    for pid in r.get('players') or []:
        p = P.get(pid, {}); s = SEAS[2026].get(pid, {}) or {}
        if p.get('position') == 'DEF' or not p: n, pos, tm = pid + ' DEF', 'DEF', pid
        else: n, pos, tm = p.get('full_name') or pid, p.get('position', ''), p.get('team') or 'FA'
        rows.append([n, pos, tm, p.get('age'), p.get('years_exp'),
                     'IR' if pid in ir else 'TX' if pid in tx else 'S' if pid in st else 'BN',
                     spts(s), int(s.get('gp', 0) or 0), p.get('injury_status') or '', p.get('number')])
    ros[r['roster_id']] = rows
dump('roster.json', ros)

# --- extra.json (Bankwochen nach Duell-Scoring) ---
extra = {}
for r in R:
    for pid in r.get('players') or []:
        pi = P.get(pid)
        if not pi or pi.get('position') == 'DEF': continue
        n = pi.get('full_name') or pid; pos = pi.get('position', ''); gg = M.get(pos)
        if gg is None:
            for f in pi.get('fantasy_positions') or []:
                if M.get(f): gg = M[f]; break
        if not gg: continue
        ent = {}
        for w in range(1, NW + 1):
            if n in started[w - 1]: continue
            s = ST[w].get(pid) if isinstance(ST[w], dict) else None
            if not s or not (s.get('gp') or s.get('off_snp') or s.get('def_snp')): continue
            sc = SC if gg in ('K', 'DL', 'LB', 'DB') else (QBS if gg == 'QB' else SKILL)
            v = pts(s, sc)
            sx = [[k, round(s[k], 2), round(s[k] * wt, 2)] for k, wt in sc.items() if wt and s.get(k) and not k.startswith(('pts_allow', 'yds_allow'))]
            py = s.get('penalty_yd', 0) or 0; pc = s.get('penalty', 0) or 0
            if py: sx.append(['penalty_yd', py, round(-0.1 * py, 2)]); v += -0.1 * py
            elif pc and gg == 'K': sx.append(['penalty_k', pc, round(-0.5 * pc, 2)]); v += -0.5 * pc
            ent[w] = [round(v, 2), sx]
        extra[n] = {'pos': pos, 'g': gg, 't': r['roster_id'], 'w': ent}
dump('extra.json', extra)

# --- bye.json + sched.json ---
teams = {g['home'] for g in SCH} | {g['away'] for g in SCH}
bye = {}
for t in teams:
    ws = {g['week'] for g in SCH if t in (g['home'], g['away'])}
    b = [w for w in range(1, 19) if w not in ws]
    if b: bye[t] = b[0]
sch = {}
for g in SCH: sch.setdefault(str(g['week']), []).append([g['away'], g['home'], g.get('date') or ''])
dump('bye.json', bye); dump('sched.json', sch)

# --- raw.json (alle Sleeper-Stats, Summen Wochen 1..NW) ---
rawo = {}
for n, pid in names.items():
    tot = {}; gp = 0
    for w in range(1, NW + 1):
        s = ST[w].get(pid) if isinstance(ST[w], dict) else None
        if not s: continue
        if s.get('gp'): gp += 1
        for k, v in s.items():
            if isinstance(v, (int, float)) and not k.startswith(('pos_rank', 'rank_')): tot[k] = tot.get(k, 0) + v
    if gp: rawo[n] = {'g': gp, 's': {k: round(v, 2) for k, v in tot.items() if v}}
dump('raw.json', rawo)


# --- opp.json (Volumen/Opportunity je Spieler und Woche, auch Free Agents mit Stammrolle) ---
OPG = {'QB':'QB','RB':'RB','FB':'RB','TE':'TE','WR':'WR','DE':'DL','DT':'DL','NT':'DL','DL':'DL','LB':'LB','ILB':'LB','OLB':'LB','CB':'DB','S':'DB','SS':'DB','FS':'DB','DB':'DB'}
def tplays(w, t):
    a = ST[w].get('TEAM_' + t) if t else None
    return (a.get('rush_att', 0) + a.get('pass_att', 0)) if a else 0
cand = set(names.values())
for w in range(1, NW + 1):
    for pid, s in ST[w].items():
        if pid.startswith('TEAM_') or pid in cand: continue
        p = P.get(pid) or {}
        g = OPG.get(p.get('position'))
        if not g: continue
        sn, tm = (s.get('off_snp', 0), s.get('tm_off_snp', 0)) if g in ('QB','RB','WR','TE') else (s.get('def_snp', 0), s.get('tm_def_snp', 0))
        if tm and sn / tm >= 0.5: cand.add(pid)
oppo = {}
# Kaderspieler zuerst; ein gleichnamiger Free Agent ueberschreibt sie nicht (vorher hing das von der Set-Reihenfolge ab)
_ids = set(names.values())
for pid in sorted(cand, key=lambda x: x not in _ids):
    p = P.get(pid) or {}
    g = OPG.get(p.get('position')); n = p.get('full_name')
    if not g or not n: continue
    if n in oppo and pid not in _ids: continue
    t = p.get('team') or ''
    rows = []
    for w in range(1, NW + 1):
        s = ST[w].get(pid)
        if not s or not s.get('gp'): continue
        off = g in ('QB','RB','WR','TE')
        sn, tm = (s.get('off_snp', 0), s.get('tm_off_snp', 0)) if off else (s.get('def_snp', 0), s.get('tm_def_snp', 0))
        if not sn: continue
        sc = QBS if g == 'QB' else (SKILL if off else SC)
        pt = round(sum(v * s.get(k, 0) for k, v in sc.items()), 1)
        G = lambda k: round(s.get(k, 0) or 0, 1)
        if off: rows.append([w, pt, sn, tm, G('rush_att') + G('rec_tgt'), tplays(w, t), G('rush_rz_att'), G('rec_rz_tgt'), G('rec_tgt'), G('rush_td'), G('rec_td'), G('pass_att') + G('pass_sack'), G('pass_td'), G('pass_rz_att')])
        else: rows.append([w, pt, sn, tm, G('idp_qb_hit'), G('idp_sack'), G('idp_pass_def'), G('idp_int'), G('idp_tkl_solo') + G('idp_tkl_ast')])
    if len(rows) >= 2:
        oppo[n] = {'p': g, 't': t, 'w': rows}
        if pid not in set(names.values()):
            # Free Agent: Einzelstats je Woche für Profil und Stat-Spinne
            xs = {}
            for w in range(1, NW + 1):
                s = ST[w].get(pid)
                if not s or not s.get('gp'): continue
                sc = QBS if g == 'QB' else (SKILL if g in ('RB','WR','TE') else SC)
                sx = [[k, round(s[k], 2), round(s[k] * wt, 2)] for k, wt in sc.items() if wt and s.get(k) and not k.startswith(('pts_allow', 'yds_allow'))]
                if sx: xs[w] = sx
            if xs: oppo[n]['x'] = xs
dump('opp.json', oppo)


# --- live_meta.json (fuer die Live-Webseite ausserhalb von Claude) ---
lids = set()
for r in R:
    for k in ('players', 'starters', 'reserve', 'taxi'): lids |= set(r.get(k) or [])
lpl = {}
for pid in lids:
    p = P.get(pid)
    if p: lpl[pid] = [p.get('full_name') or pid, p.get('position') or '', p.get('team') or '', list(p.get('fantasy_positions') or []), p.get('injury_status') or '', p.get('age'), p.get('years_exp')]
FAPOS = {'QB','RB','WR','TE','K','DL','DE','DT','NT','LB','ILB','OLB','DB','CB','S','SS','FS'}
for pid, p in P.items():
    if pid in lpl or not p.get('team') or p.get('position') not in FAPOS or p.get('status') != 'Active' or not p.get('full_name'): continue
    lpl[pid] = [p['full_name'], p.get('position') or '', p.get('team') or '', list(p.get('fantasy_positions') or []), p.get('injury_status') or '', p.get('age'), p.get('years_exp')]
olm = {pid: p['team'] for pid, p in P.items() if p.get('position') in ('OL','OT','OG','G','T','C') and p.get('team')}
linj = {pid: [P[pid].get('injury_status') or '', P[pid].get('injury_body_part') or '', P[pid].get('injury_start_date') or '', (P[pid].get('injury_notes') or '')[:160], P[pid].get('practice_participation') or '', P[pid].get('news_updated') or 0]
        for pid in lpl if P.get(pid) and (P[pid].get('injury_status') or P[pid].get('injury_body_part'))}
sto = collections.defaultdict(list)
for w in range(1, NW + 1):
    for tm, s in ST[w].items():
        if tm.isalpha() and len(tm) <= 3 and s.get('gp'): sto[tm].append((s.get('def_forced_punts', 0), s.get('def_4_and_stop', 0)))
dump('live_meta.json', {'league': L['league_id'], 'season': L['season'], 'rp': [x for x in L['roster_positions'] if x != 'BN'], 'rpAll': L['roster_positions'], 'SC': SC, 'SC0': SC0, 'SCD': {k: round(SC[k] - SC0.get(k, 0), 4) for k in ('st_td', 'pr_yd', 'idp_def_td', 'def_st_td') if SC[k] != SC0.get(k, 0)}, 'players': lpl, 'ol': olm, 'inj': linj,
     'stopAvg': {k: [round(sum(a for a, b in v) / len(v), 2), round(sum(b for a, b in v) / len(v), 2)] for k, v in sto.items() if v},
     # Distanzen verschossener FGs aus nflverse (NFL-weit), damit auch die Liga-App im Browser exakt rechnet
     'fgmiss': [[w, t, k, ds] for (w, t, k), ds in _NFV.items()] if nfv_load(raw) else [],
     # Position T/G/C der OL-Spieler (für die Einzel-OL-Wahl: je ein T, G, C)
     'olpos': nfv_olpos(raw, P, L['season'])})

# --- hist.json (Transaktionen der Saison je Spieler) ---
hist = {}
for w in range(0, 19):
    T = ld(f'tx/w{w}.json', []) or []
    for t in T:
        if t.get('status') != 'complete': continue
        ty = t.get('type'); ts = t.get('status_updated') or t.get('created') or 0
        bid = (t.get('settings') or {}).get('waiver_bid')
        for act, d in (('add', t.get('adds') or {}), ('drop', t.get('drops') or {})):
            for pid, rid in d.items():
                p = P.get(pid)
                if not p: continue
                n = p.get('full_name') or (pid + ' DEF' if p.get('position') == 'DEF' else pid)
                other = None
                if ty == 'trade':
                    o = (t.get('drops') or {}).get(pid) if act == 'add' else (t.get('adds') or {}).get(pid)
                    other = o
                hist.setdefault(n, []).append([w, ts, ty, act, rid, other, bid if act == 'add' else None])
for n in hist: hist[n].sort(key=lambda x: x[1])
dump('hist.json', hist)

print(f"Zusatzdaten: {len(jn)} Rueckennummern, {len(pinfo)} Profile, {sum(len(v) for v in ros.values())} Kaderspieler, "
      f"{sum(len(v['w']) for v in extra.values())} Bankwochen, {len(bye)} Bye-Teams, {len(rawo)} Spieler mit Roh-Stats (Wochen 1-{NW}), {len(hist)} Spieler mit Transaktionen")
