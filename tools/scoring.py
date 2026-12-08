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
