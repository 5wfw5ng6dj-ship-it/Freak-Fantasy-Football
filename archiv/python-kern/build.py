import json,collections,sys,datetime,os
d=sys.argv[1];out=sys.argv[2]
P=json.load(open(f'{d}/players.json'));L=json.load(open(f'{d}/league.json'));rp=[p for p in L['roster_positions'] if p!='BN'];SC0=L['scoring_settings']
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'scoring.py')).read())
SC=custom_scoring(SC0);print('nflverse-Kicker:',nfv_load(d,L['season']));CURW=0;DSC={k:SC[k]-SC0.get(k,0) for k in SC if k in('st_td','pr_yd','idp_def_td','def_st_td') and SC[k]!=SC0.get(k,0)}
U={u['user_id']:u for u in json.load(open(f'{d}/users.json'))};R=json.load(open(f'{d}/rosters.json'));state=json.load(open(f'{d}/state.json'))
M={'QB':'QB','RB':'RBTE','FB':'RBTE','TE':'RBTE','WR':'WR','K':'K','DL':'DL','DE':'DL','DT':'DL','NT':'DL','LB':'LB','ILB':'LB','OLB':'LB','DB':'DB','CB':'DB','S':'DB','SS':'DB','FS':'DB'}
OFF={'QB','RBTE','WR'};BP=BP_CUSTOM
SKILL={**SC,'fum':0,'rush_fd':0.5,'rec_fd':0.5,'pass_fd':0};QBS={**SKILL,'pass_sack':0,'pass_inc':0,'pass_int':-2}
pts=lambda st,sc:sum(v*st.get(k,0) for k,v in sc.items())
def offpos(pid):
    for f in [P[pid]['position']]+(P[pid].get('fantasy_positions') or []):
        if M.get(f) in OFF: return M[f]
def group(slot,pid):
    if slot in('FLEX','REC_FLEX'): return offpos(pid)
    if slot=='IDP_FLEX': return M[P[pid]['position']]
    return {'RB':'RBTE','TE':'RBTE'}.get(slot,slot)
def load(path):
    try: return json.load(open(path))
    except Exception: return None
# ---------- Aufstellungen aus der App (Server) ersetzen die Sleeper-Aufstellung; ohne App-Aufstellung bleibt Sleeper ----------
ELIG={'QB':['QB'],'RB':['RB'],'WR':['WR'],'TE':['TE'],'K':['K'],'DEF':['DEF'],'FLEX':['RB','WR','TE'],'REC_FLEX':['WR','TE'],'WRRB_FLEX':['WR','RB'],'SUPER_FLEX':['QB','RB','WR','TE'],
 'DL':['DL','DE','DT','NT'],'LB':['LB','ILB','OLB'],'DB':['DB','CB','S','SS','FS'],'IDP_FLEX':['DL','DE','DT','NT','LB','ILB','OLB','DB','CB','S','SS','FS'],
 'DE':['DE'],'DT':['DT','NT'],'NT':['NT','DT'],'ILB':['ILB','LB'],'OLB':['OLB','LB'],'CB':['CB'],'S':['S','SS','FS'],'SS':['SS','S'],'FS':['FS','S']}
def slot_ok(slot,p):
    if not p or slot not in ELIG: return False
    return any(x in ELIG[slot] for x in [p.get('position')]+(p.get('fantasy_positions') or []))
def app_data():
    pth=os.path.join(d,'app_lineups.json')
    try:
        import urllib.request as _u
        cfg=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','app','config.json')))
        rq=_u.Request(cfg['supabaseUrl'].rstrip('/')+'/rest/v1/rpc/public_lineups',data=json.dumps({'l':L['league_id'],'s':str(L['season'])}).encode(),
                      headers={'apikey':cfg['supabaseAnonKey'],'Content-Type':'application/json'},method='POST')
        x=json.loads(_u.urlopen(rq,timeout=30).read())
        if isinstance(x,dict): json.dump(x,open(pth,'w'))
    except Exception as e: print('App-Aufstellungen nicht neu geladen:',str(e)[:120])
    return load(pth) or {}
APP=app_data();LU=APP.get('lineups') or {};RM={r['roster_id']:r for r in R}
print('App-Aufstellungen:',{w:sorted(v) for w,v in LU.items()})
def apply_lu(w,m):
    lw=LU.get(str(w))
    if not lw or not m: return m
    out=[]
    for x in m:
        st=lw.get(str(x['roster_id']))
        if not st: out.append(x);continue
        own=set(x['players'] if x.get('players') is not None else (RM.get(x['roster_id'],{}).get('players') or []))
        ok=len(st)==len(rp);seen=set()
        for pid,slot in zip(st,rp):
            if pid=='0': continue
            p={'position':'DEF'} if slot=='DEF' else P.get(pid)
            if pid not in own or pid in seen or not slot_ok(slot,p): ok=False
            seen.add(pid)
        if ok: out.append(dict(x,starters=st))
        else: print(f'App-Aufstellung Woche {w}, Team {x["roster_id"]} ungültig – Sleeper-Aufstellung bleibt');out.append(x)
    return out
teams=[]
for r in R:
    u=U[r['owner_id']];teams.append({'id':r['roster_id'],'mgr':u['display_name'],'name':(u.get('metadata') or {}).get('team_name') or '','div':r['settings']['division']})
done=99 if state.get('season_type')!='regular' else state['week']-1
DONE=set();ACT={}
def side_of(x,st,proj,stopavg=None,slots=None):
    pl=[];dfn=None
    for slot,pid in zip(slots or rp,x['starters']):
        if pid=='0': continue
        if slot=='DEF': dfn=pid;continue
        pinfo=P.get(pid,{});n=pinfo.get('full_name') or pid;pos=pinfo.get('position','')
        fin=proj and pinfo.get('team') in DONE
        if fin:
            e=side_of({'starters':[pid],'players_points':x.get('players_points') or {},'roster_id':x['roster_id'],'points':0},ACT,False,None,[slot])['p']
            if e: e[0].append('fin');pl.append(e[0])
            continue
        s=st.get(pid,{})
        if proj: s=norm_proj(s)
        if slot=='K':
            v=pts(s,SC);gg='K'
            mx=None if proj else miss_exact(s,CURW,pinfo.get('team'),n,SC)
            if mx: v+=mx[0]
        else:
            gg=group(slot,pid)
            v=pts(s,QBS if gg=='QB' else SKILL) if gg in OFF else (pts(s,SC) if proj else x['players_points'].get(pid,0)+pts(s,DSC))
        sc=SC if gg in('K','DL','LB','DB') else (QBS if gg=='QB' else SKILL)
        sx=[[k,round(s[k],2),round(s[k]*w,2)] for k,w in sc.items() if w and s.get(k) and not k.startswith(('pts_allow','yds_allow'))]
        if slot=='K' and mx: sx=[e for e in sx if not e[0].startswith('fgmiss')]+mx[1]
        if not proj:
            py=s.get('penalty_yd',0) or 0;pc=s.get('penalty',0) or 0
            if py: sx.append(['penalty_yd',py,round(-0.1*py,2)]);v+=-0.1*py
            elif pc and gg=='K': sx.append(['penalty_k',pc,round(-0.5*pc,2)]);v+=-0.5*pc
        e=[n,pos,gg,round(v,2),slot,(pinfo.get('injury_status') or '') if proj else '',(1 if s else 0) if proj else 1,sx]
        pl.append(e)
    ds=st.get(dfn,{}) if dfn else {}
    if proj and dfn in DONE: ds=ACT.get(dfn,{})
    if proj and dfn not in DONE:
        pu,fd=(stopavg or {}).get(dfn,(0,0));pu,fd=round(pu,2),round(fd,2)
    elif proj:
        pu,fd=ds.get('def_forced_punts',0),ds.get('def_4_and_stop',0)
    if proj:
        pp=x.get('players_points') or {}
        orig=round(sum((pp.get(pid,0) if (P.get(pid,{}).get('team') in DONE or pid==dfn and dfn in DONE) else pts(st.get(pid,{}),SC0)) for pid in x['starters'] if pid!='0'),2)
    else:
        pu,fd=ds.get('def_forced_punts',0),ds.get('def_4_and_stop',0);orig=round(x['points'],2)
    bx={k:round(ds.get(k,0),2) for k in BP if ds.get(k,0)}
    qbt=''
    for slot,pid in zip(slots or rp,x['starters']):
        if slot=='QB' and pid!='0':
            cur=P.get(pid,{}).get('team') or '';qs=(ACT if proj and cur in DONE else st).get(pid,{}) if not proj or cur in DONE else {}
            qbt=cur
            if qs.get('pass_att'):
                cand=[k[5:] for k,v in st.items() if k.startswith('TEAM_') and v.get('pass_att',0)>=qs.get('pass_att',0) and v.get('pass_yd',0)>=qs.get('pass_yd',0)]
                if cur not in cand:
                    ex=[k[5:] for k,v in st.items() if k.startswith('TEAM_') and v.get('pass_att')==qs.get('pass_att') and v.get('pass_yd')==qs.get('pass_yd')]
                    if len(ex)==1: qbt=ex[0]
            break
    return {'t':x['roster_id'],'qbt':qbt,'o':orig,'p':pl,'def':dfn or '','st':round(0.5*pu+1.0*fd,2),'pu':pu,'fd':fd,'bx':bx,'bp':round(sum(v*ds.get(k,0) for k,v in BP.items()),2)}
def pairs(m):
    g=collections.defaultdict(list)
    for x in m:
        if x.get('matchup_id') is not None: g[x['matchup_id']].append(x)
    return [g[k] for k in sorted(g) if len(g[k])==2]
REG=L['settings'].get('playoff_week_start',15)-1   # letzte Woche der regulären Saison
import math as _m
NPO=max(1,_m.ceil(_m.log2(max(2,L['settings'].get('playoff_teams',8)))))   # Playoff-Runden (je eine Woche)
weeks=[];stops=collections.defaultdict(list)
for w in range(1,min(REG,done)+1):
    st=load(f'{d}/stats/w{w}.json');m=apply_lu(w,load(f'{d}/matchups/w{w}.json'))
    if not st or not m or not any(x.get('points') for x in m): break
    for tm,s in st.items():
        if tm.isalpha() and len(tm)<=3 and s.get('gp'): stops[tm].append((s.get('def_forced_punts',0),s.get('def_4_and_stop',0)))
    CURW=w
    weeks.append([[side_of(x,st,False) for x in pr] for pr in pairs(m)])
nxt=None;nw=len(weeks)+1
pj=load(f'{d}/proj/proj_w{nw}.json');mn=apply_lu(nw,load(f'{d}/matchups/w{nw}.json'))
SCH0=load(f'{d}/schedule.json') or []
DONE|={t for g in SCH0 if g.get('week')==nw and g.get('status')=='complete' for t in (g['home'],g['away'])}
ACT.update(load(f'{d}/stats/w{nw}.json') or {})
if not ACT: DONE.clear()
CURW=nw
avg={k:(sum(a for a,b in v)/len(v),sum(b for a,b in v)/len(v)) for k,v in stops.items() if v}
if pj and mn and nw<=REG:
    games=[[side_of(x,pj,True,avg) for x in pr] for pr in pairs(mn)]
    if games: nxt={'week':nw,'games':games,'asof':datetime.datetime.now().strftime('%Y-%m-%d %H:%M'),'done':sorted(DONE)}
# weitere kommende Wochen der regulaeren Saison (ohne beendete Spiele)
fut=[]
if nxt:
    _D,_A=set(DONE),dict(ACT);DONE.clear();ACT.clear()
    for w in range(nw+1,L['settings'].get('playoff_week_start',15)):
        pjw=load(f'{d}/proj/proj_w{w}.json');mnw=apply_lu(w,load(f'{d}/matchups/w{w}.json'))
        if not pjw or not mnw: break
        gw=[[side_of(x,pjw,True,avg) for x in pr] for pr in pairs(mnw)]
        if gw: fut.append({'week':w,'games':gw,'asof':nxt['asof'],'done':[]})
    DONE|=_D;ACT.update(_A)
# Playoff-Wochen: je Team die Seite ohne Paarung – die Website paart nach dem Freak-Bracket (eigene Tabelle, nicht Sleeper)
po=[]
_D,_A,_C=set(DONE),dict(ACT),CURW;DONE.clear();ACT.clear()
for w in range(REG+1,REG+NPO+1):
    mw=apply_lu(w,load(f'{d}/matchups/w{w}.json'));stw=load(f'{d}/stats/w{w}.json')
    if not mw: break
    mw=sorted(mw,key=lambda x:x['roster_id'])
    played=bool(stw) and any(x.get('points') for x in mw)
    if played:
        CURW=w;po.append({'week':w,'done':True,'sides':[side_of(x,stw,False) for x in mw]})
    else:
        pjw=load(f'{d}/proj/proj_w{w}.json')
        if not pjw: break
        po.append({'week':w,'done':False,'sides':[side_of(x,pjw,True,avg) for x in mw]})
DONE|=_D;ACT.update(_A);CURW=_C
import math
SCH=load(f'{d}/schedule.json') or []
OLPOS={'OL','OT','OG','G','T','C'}
B_,S_=0.5,1.1
# feste Referenzwerte (Team-Spiele Woche 1-12 2026), NICHT pro Woche neu berechnet
REF=dict(pm=0.145,ps=0.067,tm=0.089,ts=0.060,ym=2.41,ys=0.94,cs=0.80)
curve=lambda z:50+50*math.tanh((z+B_)/S_)
def olweek(w):
    st=load(f'{d}/stats/w{w}.json') or {}
    pen=collections.Counter()
    for pid,s in st.items():
        p=P.get(pid)
        if p and p.get('position') in OLPOS and p.get('team') and s.get('penalty_yd'): pen[p['team']]+=s['penalty_yd']
    rows={}
    for g in [g for g in SCH if g.get('week')==w]:
        for t,o in((g['home'],g['away']),(g['away'],g['home'])):
            a=st.get('TEAM_'+t);b=st.get('TEAM_'+o,{})
            if not a: continue
            sk=a.get('pass_sack',0);db=a.get('pass_att',0)+sk;hit=b.get('qb_hit',0);ra=a.get('rush_att',0);tfl=a.get('rush_tkl_loss',0);ybc=a.get('rush_yd',0)-a.get('rush_yac',0)
            if not db or not ra: continue
            rows[t]=dict(opp=o,db=db,sk=sk,hit=hit,ra=ra,tfl=tfl,ybc=ybc,pen=pen.get(t,0),press=(sk+0.75*max(0,hit-sk))/db,tflr=tfl/ra,ybca=ybc/ra)
    out={}
    for t,r in rows.items():
        zp=-(r['press']-REF['pm'])/REF['ps']
        zr=(0.5*(-(r['tflr']-REF['tm'])/REF['ts'])+0.5*((r['ybca']-REF['ym'])/REF['ys']))/REF['cs']
        gp=curve(zp);gr=curve(zr)
        fp=min(1.2,max(0.8,round(0.8+0.004*gp-0.001*r['pen'],2)));fr=min(1.2,max(0.8,round(0.8+0.004*gr-0.001*r['pen'],2)))
        out[t]=dict(opp=r['opp'],db=r['db'],sk=r['sk'],hit=r['hit'],ra=r['ra'],tfl=r['tfl'],ybc=r['ybc'],pen=r['pen'],gp=round(gp,1),gr=round(gr,1),fp=fp,fr=fr)
    return out
ol={str(w):olweek(w) for w in range(1,len(weeks)+1)}
for p_ in po:
    if p_['done']: ol[str(p_['week'])]=olweek(p_['week'])
olproj=None
if nxt:
    acc=collections.defaultdict(list)
    for w in ol.values():
        for t,r in w.items(): acc[t].append(r)
    olproj={t:dict(gp=round(sum(r['gp'] for r in v)/len(v),1),gr=round(sum(r['gr'] for r in v)/len(v),1),pen=round(sum(r['pen'] for r in v)/len(v),1),n=len(v)) for t,v in acc.items()}
    for t,r in olproj.items():
        r['fp']=min(1.2,max(0.8,round(0.8+0.004*r['gp']-0.001*r['pen'],2)));r['fr']=min(1.2,max(0.8,round(0.8+0.004*r['gr']-0.001*r['pen'],2)))
    olall=dict(olproj)
    for f in fut+[p_ for p_ in po if not p_['done']]:
        pl={x['home'] for x in SCH if x.get('week')==f['week']}|{x['away'] for x in SCH if x.get('week')==f['week']}
        f['olp']={t:r for t,r in olall.items() if t in pl}
    byes={x['home'] for x in SCH if x.get('week')==nxt['week']}|{x['away'] for x in SCH if x.get('week')==nxt['week']}
    olproj={t:r for t,r in olproj.items() if t in byes}
    if DONE:
        cur=olweek(nxt['week'])
        for t in DONE:
            if t in cur: olproj[t]=dict(cur[t],fin=1)
picks=load(f'{d}/picks.json') or {}
for w_,v_ in (APP.get('ol') or {}).items():
    for rid_,pk_ in v_.items():
        if isinstance(pk_,dict) and pk_.get('kind')=='team' and pk_.get('team'): picks.setdefault(w_,{})[rid_]=pk_['team']
data={'scoring':SC,'rp':rp,'olp':olproj,'ol':ol,'picks':picks,'league':L['name'],'season':L['season'],'asof':datetime.date.today().isoformat(),'playoffTeams':L['settings']['playoff_teams'],'teams':teams,'weeks':weeks,'next':nxt,'fut':fut,'po':po,'regEnd':REG}
open(out,'w').write(json.dumps(data,ensure_ascii=False,separators=(',',':')));print(len(weeks),'Wochen; Prognose',nxt and nxt['week'],'weitere',[f['week'] for f in fut],len(json.dumps(data))//1024,'KB')
