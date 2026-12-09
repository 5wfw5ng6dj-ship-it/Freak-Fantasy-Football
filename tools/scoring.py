# Ligaeigene Scoring-Anpassungen (gilt fuer build.py und build_extra.py; per exec geladen, da die Skripte mit -I laufen)
# Field Goals: 3 Punkte bis 30 Yards, +0,2 je Yard ueber 30  ->  fgm*3 + fgm_yds_over_30*0,2 (exakt aus Sleeper)
# Verschossene FG: -3 bei 50 Yards, je Yard weiter 0,1 weniger, je Yard naeher 0,1 mehr Abzug  ->  -8 + 0,1*Distanz
#   Sleeper liefert keine Distanz verschossener FGs, nur Bereiche -> Bereichsmitte
# Defense-TD 6, Special-Teams-TD 6, Punt-Return-Yards 0,1 je Yard
MISS_D = {'fgmiss_0_19': 18, 'fgmiss_20_29': 25, 'fgmiss_30_39': 35, 'fgmiss_40_49': 45, 'fgmiss_50_59': 54.5, 'fgmiss_60p': 62}
def custom_scoring(sc0):
    sc = dict(sc0)
    for k in list(sc):
        if k.startswith('fgm_') or k.startswith('fgmiss'): sc[k] = 0
    sc.update({'fgm': 3.0, 'fgm_yds_over_30': 0.2, 'fgm_yds': 0.0})
    for k, d in MISS_D.items(): sc[k] = round(-8 + 0.1 * d, 2)
    sc.update({'idp_def_td': 6.0, 'def_td': 6.0, 'st_td': 6.0, 'def_st_td': 6.0, 'pr_yd': 0.1})
    return sc
def norm_proj(s):
    """Projektionen haben weder fgm_yds_over_30 noch fgmiss_50_59 -> aus den Bereichen schaetzen."""
    if not s: return s
    s = dict(s)
    if 'fgm_yds_over_30' not in s and s.get('fgm'):
        s['fgm_yds_over_30'] = 4.5 * s.get('fgm_30_39', 0) + 14.5 * s.get('fgm_40_49', 0) + 24 * s.get('fgm_50p', 0)
    if s.get('fgmiss_50p') and not s.get('fgmiss_50_59') and not s.get('fgmiss_60p'):
        s['fgmiss_50_59'] = s['fgmiss_50p']
    return s
BP_CUSTOM = {'int': 2, 'fum_rec': 2, 'ff': 1, 'safe': 4, 'blk_kick': 2, 'def_td': 6, 'st_td': 6}

# --- Exakte Distanzen verschossener/geblockter FGs aus nflverse (stats_player_week_<saison>.csv.gz im Rohdaten-Ordner) ---
import csv as _csv, gzip as _gzip, os as _os, re as _re
_NFV = None
def _nk(n): return _re.sub(r'[^a-z]', '', _re.sub(r'\s+(jr|sr|ii|iii|iv|v)\.?$', '', (n or '').lower()))
def nfv_load(d, season=None):
    """Laedt die nflverse-Wochenstatistik frisch von GitHub (falls erreichbar), sonst die vorhandene Datei im Rohdaten-Ordner."""
    global _NFV
    _NFV = {}
    p = _os.path.join(d, 'nflverse_week.csv.gz')
    if season:
        try:
            import urllib.request as _u
            raw = _u.urlopen(f'https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_{season}.csv.gz', timeout=90).read()
            if raw[:2] == b'\x1f\x8b': open(p, 'wb').write(raw)
        except Exception as e:
            print('nflverse nicht geladen:', e)
    if not _os.path.exists(p): return 0
    for r in _csv.DictReader(_gzip.open(p, 'rt')):
        if r.get('season_type') != 'REG' or not (r.get('fg_att') or '').strip() or r['fg_att'] in ('0', '0.0'): continue
        ds = [int(float(x)) for k in ('fg_missed_list', 'fg_blocked_list') for x in (r.get(k) or '').split(';') if x.strip()]
        _NFV[(int(r['week']), {'LA': 'LAR'}.get(r['team'], r['team']), _nk(r['player_display_name']))] = ds
    return len(_NFV)
OLROLE = {'OT': 'T', 'T': 'T', 'OG': 'G', 'G': 'G', 'C': 'C'}
OLPOS_ALL = {'OL', 'OT', 'OG', 'G', 'T', 'C'}
def nfv_olpos(d, P, season=None):
    """Position (T/G/C) jedes OL-Spielers: aus den nflverse-Wochenkadern (gsis-ID, sonst Name+Team, sonst Name), sonst Sleeper-Position."""
    p = _os.path.join(d, 'nflverse_roster.csv.gz')
    if season:
        try:
            import urllib.request as _u
            raw = _u.urlopen(f'https://github.com/nflverse/nflverse-data/releases/download/weekly_rosters/roster_weekly_{season}.csv.gz', timeout=90).read()
            if raw[:2] == b'\x1f\x8b': open(p, 'wb').write(raw)
        except Exception as e:
            print('nflverse-Kader nicht geladen:', e)
    rows = list(_csv.DictReader(_gzip.open(p, 'rt'))) if _os.path.exists(p) else []
    byg, byn, byn0 = {}, {}, {}
    for r in sorted(rows, key=lambda r: int(r.get('week') or 0)):
        pos = r.get('depth_chart_position')
        if r.get('position') != 'OL' or pos not in ('T', 'G', 'C'): continue
        t = {'LA': 'LAR'}.get(r['team'], r['team']); k = _nk(r['full_name'])
        if (r.get('gsis_id') or '').strip(): byg[r['gsis_id'].strip()] = pos
        byn[(k, t)] = pos; byn0[k] = pos
    out = {}
    for sid, pl in P.items():
        if not pl or pl.get('position') not in OLPOS_ALL or not pl.get('team'): continue
        k = _nk(pl.get('full_name') or '')
        r = byg.get((pl.get('gsis_id') or '').strip()) or byn.get((k, pl['team'])) or byn0.get(k) or OLROLE.get(pl['position'])
        if r: out[sid] = r
    return out
def miss_exact(s, w, team, name, sc):
    """Ersetzt die Bereichs-Schaetzung verschossener FGs durch die exakte Distanz. Rueckgabe (Punktdifferenz, neue Items) oder None."""
    n = s.get('fgmiss', 0) or 0
    if not n or not _NFV: return None
    key = _nk(name); ds = _NFV.get((w, team, key))
    if ds is None:
        c = [v for (ww, tt, k), v in _NFV.items() if ww == w and k == key]
        ds = c[0] if len(c) == 1 else None
    if ds is None:
        last = key[-6:]
        c = [v for (ww, tt, k), v in _NFV.items() if ww == w and tt == team and k.endswith(last)]
        ds = c[0] if len(c) == 1 else None
    if ds is None or len(ds) != round(n): return None
    est = sum((s.get(k, 0) or 0) * v for k, v in sc.items() if k.startswith('fgmiss'))
    ex = round(sum(-8 + 0.1 * d for d in ds), 2)
    return ex - est, [['fgmiss', len(ds), ex, ds]]
