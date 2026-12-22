import subprocess,json,sys,random,threading,time
P=['psql','-h','/tmp/pg','-p','5499','-U','postgres','-d','t','-qtA','-v','ON_ERROR_STOP=1']
def q(sql,uid=None):
    c=P[:]
    if uid: c+=['-c','set role authenticated','-c',f"set request.uid='00000000-0000-0000-0000-0000000001{uid:02d}'"]
    r=subprocess.run(c+['-c',sql],capture_output=True,text=True)
    if r.returncode: raise Exception(r.stderr.split('ERROR:')[-1].strip().split('\n')[0])
    return r.stdout.strip()
def J(sql,uid=None): 
    v=q(sql,uid); return json.loads(v) if v else None
ok=0
def chk(n,c,x=''):
    global ok
    if c: ok+=1
    else: print('FEHLER',n,x)
def bad(n,sql,uid,part=''):
    try: q(sql,uid); chk(n,False,'keine Ablehnung')
    except Exception as e: chk(n,part in str(e),str(e))
q("create table if not exists t_off(o interval); delete from t_off; insert into t_off values('0'); create or replace function fl_now() returns timestamptz language sql volatile security definer set search_path=public as $$ select clock_timestamp()+(select o from t_off) $$")
def at(ts): q(f"update t_off set o='{ts}'::timestamptz-clock_timestamp()")
def tick(d): q(f"select fl_d_tick({d},true)")
def cron(): q("call fl_cron()")
RP=['QB','RB','RB','WR','WR','TE','FLEX','K','DEF','DL','DL','LB','LB','DB','DB','IDP_FLEX']+['BN']*8
sc=q("select scoring from fl_league where source_id is not null limit 1")
def mk(n=4,**k):
    p=dict(name='Test',team='Alpha',season=2026,teams=n,roster_positions=RP,scoring=json.loads(sc),taxi_slots=2,ir_slots=2); p.update(k)
    l=q("select fl_create('%s'::jsonb)"%json.dumps(p),1); t=q(f"select join_link('{l}')",1)
    for i in range(2,n+1): q(f"select join_league('{t}',{i})",i); q(f"select fl_team_edit('{l}',{i},'T{i}','M{i}')",i)
    return l
at('2026-12-22 10:00+01')
bad('ungerade',"select fl_create('%s'::jsonb)"%json.dumps(dict(name='x',teams=5,roster_positions=RP,scoring={},season=2026)),1,'gerade')
bad('kein IDP',"select fl_create('%s'::jsonb)"%json.dumps(dict(name='x',teams=4,roster_positions=['QB']+['BN']*9,scoring={},season=2026)),1,'IDP')
l=mk()
bad('fremder',f"select fl_state('{l}')",16,'Kein Team')
bad('kein commish',f"select fl_c_settings('{l}','{{}}')",2,'Kommissar')
bad('Tabelle zu',"select * from fl_player",1,'permission denied')
bad('intern zu',f"select fl_put('{l}','4984',1)",1,'permission denied')
bad('Protokoll',"update fl_log set type='x'",None,'Protokoll')
bad('add vor draft',f"select fl_add('{l}','4984')",1,'nach dem Draft')
# ---- Snake
d=q(f"select fl_d_create('{l}','{json.dumps(dict(kind='startup',mode='snake',ord=[2,1,4,3],secs=60))}')",1)
o=J(f"select jsonb_agg(roster_id order by no) from fl_draft_pick where draft_id={d} and no<=12"); chk('snake',o==[2,1,4,3,3,4,1,2,2,1,4,3],o)
q(f"select fl_d_ctl({d},'start')",1)
bad('nicht dran',f"select fl_d_pick({d},'4984',1)",3,'nicht dran')
q(f"select fl_d_pick({d},'4984',1)",2)
bad('doppelt',f"select fl_d_pick({d},'4984',2)",1,'nicht mehr')
# Pick-Trade im Startup: Team 1 (Pick 7) <-> Team 3 (Pick 5)
tr=q(f"""select fl_trade_propose('{l}','[{{"k":"dp","no":7,"from":1,"to":3}},{{"k":"dp","no":5,"from":3,"to":1}}]')""",1)
q(f"select fl_trade_answer('{l}',{tr},true)",3)
chk('dp trade',q(f"select roster_id from fl_draft_pick where draft_id={d} and no=7")=='3')
# gleichzeitig: 12 parallele Picks desselben Teams -> genau einer zaehlt
res=[]
def go(p):
    try: q(f"select fl_d_pick({d},'{p}',2)",1); res.append(p)
    except Exception as e: pass
c=J(f"select jsonb_agg(player_id) from (select player_id from fl_value where league_id='{l}' order by val desc offset 5 limit 12) q")
ts=[threading.Thread(target=go,args=(x,)) for x in c]; [t.start() for t in ts]; [t.join() for t in ts]
chk('ein Pick bei 12 parallelen',len(res)==1,res)
q(f"select fl_d_queue({d},array['7564'])",4); q(f"update t_off set o=o+interval '61 seconds'"); 
ts=[threading.Thread(target=lambda:q(f"select fl_d_state({d},0)",2)) for _ in range(10)]; [t.start() for t in ts]; [t.join() for t in ts]
x=J(f"select jsonb_build_array(player_id,auto) from fl_draft_pick where draft_id={d} and no=3"); chk('Autopick aus Warteschlange',x==['7564',True],x)
q(f"select fl_d_ctl({d},'undo')",1); x=J(f"select jsonb_build_object('s',status,'c',cur) from fl_draft where id={d}"); chk('undo',x=={'s':'paused','c':3},x)
q(f"select fl_d_ctl({d},'resume')",1)
for i in range(1,5): q(f"select fl_d_auto('{l}',true)",i)
for i in range(60):
    q("update t_off set o=o+interval '70 seconds'"); tick(d)
    if q(f"select status from fl_draft where id={d}")=='done': break
chk('Draft fertig',q(f"select status from fl_league where league_id='{l}'")=='active',i)
chk('alle Plaetze',J(f"select jsonb_agg(c) from (select count(*) c from fl_player where league_id='{l}' group by roster_id) q")==[24]*4)
chk('Startplaetze besetzt',J(f"select jsonb_agg(cardinality(fl_open_slots('{l}',i))) from generate_series(1,4) i")==[0]*4,J(f"select jsonb_agg(fl_open_slots('{l}',i)) from generate_series(1,4) i"))
print('Autokader:',q(f"select string_agg(g||c,' ') from (select grp g,count(*) c from fl_player f join nfl_player p on p.id=f.player_id where league_id='{l}' and roster_id=1 group by 1 order by 1) q"))
chk('Startwoche',q(f"select start_week from fl_league where league_id='{l}'")=='16',q(f"select start_week from fl_league where league_id='{l}'"))
m=J(f"select fl_api('{l}','matchups/16')"); chk('Begegnungen',len(m)==4 and all('0' not in x['starters'] for x in m),m and m[0])
# ---- Transfers
mine=J(f"select jsonb_agg(player_id) from fl_player where league_id='{l}' and roster_id=1"); free=J(f"select jsonb_agg(player_id) from (select player_id from fl_value v where league_id='{l}' and not exists(select 1 from fl_player f where f.league_id=v.league_id and f.player_id=v.player_id) order by val desc limit 30) q")
bad('Kader voll',f"select fl_add('{l}','{free[0]}')",1,'voll')
r=J(f"select fl_add('{l}','{free[0]}','{mine[0]}')",1); chk('sofort frei',r=={'done':True},r)
r=J(f"select fl_add('{l}','{mine[0]}','{J(f'''select to_jsonb(min(player_id)) from fl_player where league_id='{l}' and roster_id=2''')}',7)",2); chk('Entlassener auf Waivers',r['done']==False,r)
d3=J(f"select to_jsonb(min(player_id)) from fl_player where league_id='{l}' and roster_id=3"); J(f"select fl_add('{l}','{mine[0]}','{d3}',12)",3)
bad('zu hohes Gebot',f"select fl_add('{l}','{mine[0]}','{J(f'''select to_jsonb(min(player_id)) from fl_player where league_id='{l}' and roster_id=4''')}',101)",4,'FAAB')
# Sonntag: Spieler gesperrt
at('2026-12-27 22:30+01'); lu=J(f"select to_jsonb(fl_lineup('{l}',16,1))"); lk=[p for p in lu if q(f"select fl_locked(2026,'{p}')")=='t']; chk('gesperrte Starter',len(lk)>0)
bad('drop gesperrt',f"select fl_drop('{l}','{lk[0]}')",1,'gesperrt')
fr=[p for p in free[1:] if q(f"select fl_locked(2026,'{p}')")=='t'][0]; r=J(f"select fl_add('{l}','{fr}','{[p for p in mine[1:] if q(f'''select fl_locked(2026,'{p}')''')=='f'][0]}',3)",1); chk('gespielter Spieler auf Waivers',not r['done'],r)
# Trade mit gesperrtem Spieler wartet
q(f"select fl_c_settings('{l}','{{\"trade_review\":\"none\"}}')",1); b2=J(f"select to_jsonb(min(player_id)) from fl_player where league_id='{l}' and roster_id=2")
tr=q(f"""select fl_trade_propose('{l}','[{{"k":"player","id":"{lk[0]}","from":1,"to":2}},{{"k":"player","id":"{b2}","from":2,"to":1}},{{"k":"pick","season":2027,"round":1,"orig":2,"from":2,"to":1}}]')""",1)
bad('Unbeteiligter',f"select fl_trade_answer('{l}',{tr},true)",3,'nicht gefunden')
x=q(f"select fl_trade_answer('{l}',{tr},true)",2); chk('Trade wartet',x=='review' and q(f"select msg from fl_trade where id={tr}")=='wait',x)
at('2026-12-30 09:01+01'); cron()
chk('Trade ausgefuehrt',q(f"select status from fl_trade where id={tr}")=='done',q(f"select status||coalesce(msg,'') from fl_trade where id={tr}")); chk('Pick gewandert',q(f"select owner from fl_pick where league_id='{l}' and season=2027 and round=1 and orig=2")=='1')
chk('hoechstes Gebot gewinnt',q(f"select roster_id from fl_player where league_id='{l}' and player_id='{mine[0]}'")=='3',J(f"select jsonb_agg(to_jsonb(c)) from fl_claim c where league_id='{l}'"))
chk('FAAB abgezogen',q(f"select faab from fl_team where league_id='{l}' and roster_id=3")=='88'); chk('Verlierer',q(f"select note from fl_claim where league_id='{l}' and roster_id=2")=='überboten')
chk('Woche eingefroren',q(f"select count(*) from fl_week where league_id='{l}' and week=16")=='4'); chk('Punkte',J(f"select fl_api('{l}','matchups/16')")[0]['points'] is not None)
# Rueckgaengig
i=q(f"select max(id) from fl_log where league_id='{l}' and type='waiver' and roster_id=3"); q(f"select fl_c_undo('{l}',{i})",1); chk('undo Waiver',q(f"select faab from fl_team where league_id='{l}' and roster_id=3")=='100' and q(f"select count(*) from fl_player where league_id='{l}' and player_id='{d3}' and roster_id=3")=='1')
bad('undo doppelt',f"select fl_c_undo('{l}',{i})",1,'Schon')
# IR/Taxi
hl=q(f"select f.player_id from fl_player f join nfl_player p on p.id=f.player_id where league_id='{l}' and roster_id=1 and p.injury is null and coalesce(p.exp,9)>1 limit 1")
bad('IR gesund',f"select fl_move('{l}','{hl}','ir')",1,'nicht verletzt'); bad('Taxi alt',f"select fl_move('{l}','{hl}','taxi')",1,'junge')
# Aufstellung
st=J(f"select to_jsonb(fl_lineup('{l}',17,1))"); arr="array["+",".join(f"'{x}'" for x in st)+"]"; q(f"select save_lineup('{l}','2026',17,{arr})",1)
s2=st[:]; s2[0],s2[1]=s2[1],s2[0]; bad('falscher Platz',f"select save_lineup('{l}','2026',17,array[{','.join(repr(x) for x in s2)}])",1,'passt nicht')
bad('fremder Spieler',f"select save_lineup('{l}','2026',17,array[{','.join(repr(x) for x in [b2 if False else free[5]]+st[1:])}])",1,'aktiven Kader')
# Backup
q(f"select fl_snapshot('{l}')"); q(f"select fl_drop('{l}','{hl}')",1); q(f"select fl_c_restore('{l}',(select max(day) from fl_backup where league_id='{l}'))") if False else None
day=J(f"select fl_c_backups('{l}')",1)[0]; q(f"select fl_c_restore('{l}','{day}')",1); chk('Sicherung',q(f"select count(*) from fl_player where league_id='{l}' and player_id='{hl}'")=='1')
# neue Saison + Rookie-Draft
bad('Saison laeuft',f"select fl_c_newseason('{l}')",1,'läuft noch'); at('2027-02-01 10:00+01'); cron(); q(f"select fl_c_newseason('{l}')",1)
chk('Saison 2027',q(f"select season from fl_league where league_id='{l}'")=='2027'); chk('Kader bleiben',int(q(f"select count(*) from fl_player where league_id='{l}'"))>=94)
d=q(f"select fl_d_create('{l}','{json.dumps(dict(kind='rookie',mode='linear',ord=[1,2,3,4],secs=28800,quiet_from=23,quiet_to=8))}')",1)
chk('Rookie-Pick gehandelt',q(f"select roster_id from fl_draft_pick where draft_id={d} and no=2")=='1'); at('2027-05-01 20:00+02'); q(f"select fl_d_ctl({d},'start')",1)
chk('Nachtruhe',q(f"select to_char(deadline at time zone 'Europe/Berlin','DD HH24') from fl_draft where id={d}") in ('03 13','02 13','01 23'),q(f"select to_char(deadline at time zone 'Europe/Berlin','DD HH24:MI') from fl_draft where id={d}")+' auto? '+q(f"select autopick from fl_team where league_id='{l}' and roster_id=1"))
for i in range(1,5): q(f"select fl_d_auto('{l}',false)",i)
print('Nachtruhe-Ende:',q(f"select to_char(deadline at time zone 'Europe/Berlin','DD.MM. HH24:MI') from fl_draft where id={d}"))
rk=q("select id from nfl_player where exp=0 and active and grp='WR' and team is not null and not exists(select 1 from fl_player where player_id=id and league_id='%s') limit 1"%l); vt=q("select id from nfl_player where exp>3 and active and grp='WR' and not exists(select 1 from fl_player where player_id=id and league_id='%s') limit 1"%l)
bad('Veteran im Rookie-Draft',f"select fl_d_pick({d},'{vt}',1)",1,'nicht mehr'); q(f"select fl_d_pick({d},'{rk}',1)",1); chk('Taxi',q(f"select slot from fl_player where league_id='{l}' and player_id='{rk}'")=='taxi')
# ---- Auktion
at('2026-12-22 10:00+01'); l=mk(name='Auktion'); d=q(f"select fl_d_create('{l}','{json.dumps(dict(kind='startup',mode='auction',ord=[1,2,3,4],secs=30,budget=200,rounds=24))}')",1); q(f"select fl_d_ctl({d},'start')",1)
bad('Budgetgrenze',f"select fl_d_bid({d},'4984',178)",1,'höchstens 177'); q(f"select fl_d_bid({d},'4984',10)",1); bad('niedriger',f"select fl_d_bid({d},'4984',10)",2,'höher'); q(f"select fl_d_bid({d},'4984',50)",2); bad('gegen sich selbst',f"select fl_d_bid({d},'4984',51)",2,'schon')
res=[]
def b(i,a):
    try: q(f"select fl_d_bid({d},'4984',{a})",i); res.append((a,i))
    except Exception: pass
ts=[threading.Thread(target=b,args=(i,a)) for i in (1,3,4) for a in range(51,60)]; [t.start() for t in ts]; [t.join() for t in ts]
x=J(f"select jsonb_build_array(nom_bid,nom_team) from fl_draft where id={d}"); chk('parallele Gebote',x==list(max(res)),(x,max(res)))
q("update t_off set o=o+interval '45 seconds'"); tick(d); chk('verkauft',q(f"select amount from fl_draft_pick where draft_id={d} and no=1")==str(x[0]))
for i in range(260):
    q("update t_off set o=o+interval '40 seconds'"); tick(d)
    if q(f"select status from fl_draft where id={d}")=='done': break
chk('Auktion fertig',q(f"select status from fl_league where league_id='{l}'")=='active',i); chk('24 je Team',J(f"select jsonb_agg(c) from (select count(*) c from fl_player where league_id='{l}' group by roster_id) q")==[24]*4)
q(f"select delete_league('{l}')",1); chk('Liga geloescht',q(f"select count(*) from fl_log where league_id='{l}'")=='0')
print('bestanden:',ok,'| Fehlerprotokoll:',q("select string_agg(msg,' ; ') from app_error"),'| Notizen:',q("select count(*) from fl_note"))
