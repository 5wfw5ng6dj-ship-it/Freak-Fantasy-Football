/* ---------- Live-Modus (nur außerhalb von Claude, z. B. GitHub Pages) ---------- */
const LIVEW=()=>(state.week==='p'||(typeof state.week==='string'&&state.week[0]==='q'))&&!!(D&&D.next&&D.next.isLive);let LM=null,LIVEAT=null,LPROJ=null,LPROJT=0,LSCH=null,LSCHT=0,RNP=null,LZERO=false;
async function liveStart(){if(window.claude&&window.claude.use)return;try{LM=await (await fetch('live_meta.json',{cache:'no-store'})).json()}catch(e){return}
  const pill=document.createElement('div');pill.id='livepill';pill.hidden=true;pill.innerHTML='<i></i><span>Live …</span>';document.body.appendChild(pill);
  liveLoop()}
let LTO=null,LLIVE=false;async function liveLoop(){clearTimeout(LTO);await liveTick();LTO=setTimeout(liveLoop,LLIVE?60000:600000)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&LM&&!(window.claude&&window.claude.use))liveLoop()});
function berlinNow(){const f=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',weekday:'short',hour:'2-digit',hour12:false}).formatToParts(new Date());const o={};f.forEach(x=>o[x.type]=x.value);return {d:o.weekday,h:+o.hour}}
/* Aufstellungen aus der App: zählen auch live (gleiche Prüfung wie bei der Daten-Aktualisierung); ohne App-Aufstellung bleibt Sleeper */
const LUEL={QB:['QB'],RB:['RB'],WR:['WR'],TE:['TE'],K:['K'],DEF:['DEF'],FLEX:['RB','WR','TE'],REC_FLEX:['WR','TE'],WRRB_FLEX:['WR','RB'],SUPER_FLEX:['QB','RB','WR','TE'],DL:['DL','DE','DT','NT'],LB:['LB','ILB','OLB'],DB:['DB','CB','S','SS','FS'],IDP_FLEX:['DL','DE','DT','NT','LB','ILB','OLB','DB','CB','S','SS','FS'],DE:['DE','DL'],DT:['DT','NT','DL'],NT:['NT','DT','DL'],ILB:['ILB','LB'],OLB:['OLB','LB'],CB:['CB','DB'],S:['S','SS','FS','DB'],SS:['SS','S','DB'],FS:['FS','S','DB']};
let APPLU=null,APPLUT=0;
async function appLineups(){if(window.fflAppLineups)return window.fflAppLineups;if(APPLU&&Date.now()-APPLUT<60000)return APPLU;
  try{const cfg=await liveCfg();if(!cfg)throw 0;
    APPLU=await fetch(cfg.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/public_lineups',{method:'POST',headers:{apikey:cfg.supabaseAnonKey,'Content-Type':'application/json'},body:JSON.stringify({l:String(LM.league),s:String(LM.season)})}).then(r=>r.ok?r.json():null)||{};APPLUT=Date.now()}catch(e){APPLU=APPLU||{}}return APPLU}
function applyAppLu(wk,mu,lu){const lw=((lu&&lu.lineups)||{})[String(wk)];if(!lw)return mu;const rp=(LM.rp||[]).filter(x=>x!=='BN'),P=LM.players||{};
  return mu.map(x=>{const st=lw[String(x.roster_id)];if(!st||st.length!==rp.length)return x;const own=new Set(x.players||[]),seen=new Set();
    const ok=st.every((pid,i)=>{if(pid==='0')return true;const sl=rp[i],q=sl==='DEF'?['','DEF','',['DEF']]:P[pid];if(!own.has(pid)||seen.has(pid))return false;seen.add(pid);if(!q)return true;const el=LUEL[sl]||[];return [q[1],...(q[3]||[])].some(v=>el.includes(v))});
    return ok?{...x,starters:st}:x})}
/* Live-Dienst (Supabase Edge Function „live“): ein gebündelter, auf die Liga gekürzter Abruf statt mehrerer großer Sleeper-Abrufe je Browser; Sleeper direkt bleibt Rückfall */
let LCFG=null;async function liveCfg(){if(LCFG===null&&window.fflConfig!==undefined)LCFG=window.fflConfig;if(LCFG!==null)return LCFG;try{const inApp=/\/app\//.test(location.pathname);LCFG=await fetch(inApp?'config.json':'app/config.json',{cache:'no-cache'}).then(r=>r.ok?r.json():false)}catch(e){LCFG=false}return LCFG}
async function liveFn(LG,Y){const c=await liveCfg();if(!c||!c.supabaseUrl||/liveDirekt/.test(location.search))return null;
  try{const r=await fetch(c.supabaseUrl.replace(/\/$/,'')+'/functions/v1/live?l='+encodeURIComponent(LG)+'&s='+encodeURIComponent(Y),{cache:'no-store'});if(!r.ok)return null;const d=await r.json();return d&&d.state&&Array.isArray(d.matchups)?d:null}catch(e){return null}}
async function liveTick(){const B='https://api.sleeper.app/v1',LG=LM.league,Y=LM.season;
  const J=u=>fetch(u,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()});
  try{const F=await liveFn(LG,Y),st=F?F.state:await J(B+'/state/nfl');const wk=+(st.display_week||st.week),FW=F&&F.week===wk?F:null;if(FW){LSCH=FW.sched;LSCHT=Date.now()}
    if(!LSCH||Date.now()-LSCHT>120000){LSCH=await J('https://api.sleeper.app/schedule/nfl/regular/'+Y);LSCHT=Date.now()}
    const startedWk=LSCH.some(x=>x.week===wk&&x.status&&x.status!=='pre_game');
    try{await liveRosters(J,B,wk);await liveWaiver(J,B,wk,startedWk)}catch(e){}
    LLIVE=false;
    // Playoff-Woche: Seiten aller Teams live rechnen; der Freak-Turnierbaum (buildPO) paart sie selbst
    const poI=st.season_type==='regular'&&wk>D.weeks.length?(D.po||[]).findIndex(p=>p.week===wk&&!p.done):-1;
    if(poI>=0){await livePO(J,B,LG,Y,wk,FW,poI);return}
    if(st.season_type!=='regular'||wk<=D.weeks.length||wk>(D.regEnd||14)){if(/^#(team|roster)/.test(location.hash)&&$('#pop').hidden){const y=scrollY;render();scrollTo(0,y)}livePill(L('keine laufende Woche','no live week'),false);return}
    const now=Date.now();
    if(!LSCH||now-LSCHT>120000){LSCH=await J('https://api.sleeper.app/schedule/nfl/regular/'+Y);LSCHT=now}
    if(FW){LPROJ={w:wk,d:FW.proj,trim:1};LPROJT=now}else if(!LPROJ||LPROJ.w!==wk||LPROJ.trim||now-LPROJT>900000){LPROJ={w:wk,d:await J(B+'/projections/nfl/regular/'+Y+'/'+wk)};LPROJT=now}
    const res=FW?[FW.matchups,FW.stats,await appLineups()]:await Promise.all([J(B+'/league/'+LG+'/matchups/'+wk),J(B+'/stats/nfl/regular/'+Y+'/'+wk),appLineups()]),mu=applyAppLu(wk,res[0],res[2]),sta=res[1];
    const done=new Set(),live=new Set();for(const x of LSCH){if(x.week!==wk)continue;if(x.status==='complete'){done.add(x.home);done.add(x.away)}else if(x.status&&x.status!=='pre_game'){live.add(x.home);live.add(x.away)}}
    LLIVE=live.size>0;const bn=berlinNow();LZERO=/livezero/.test(location.search)||live.size>0||done.size>0||(bn.d==='Sun'&&bn.h>=19)||bn.d==='Mon'||(bn.d==='Tue'&&bn.h<10);
    const by={};for(const x of mu)if(x.matchup_id!=null)(by[x.matchup_id]=by[x.matchup_id]||[]).push(x);
    const prs=Object.keys(by).sort((a,b)=>a-b).map(k=>by[k]).filter(a=>a.length===2);
    const mk=zero=>prs.map(a=>a.map(x=>liveSide(x,sta,LPROJ.d,done,live,zero)));
    const games=mk(LZERO),asof=new Date().toLocaleString(LANG==='en'?'en-US':'de-DE',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
    D.next={week:wk,games,asof,done:[...done].sort(),live:[...live].sort(),isLive:LZERO};D.fut=(D.fut||[]).filter(f=>f.week>wk);
    if(!D.olp0)D.olp0=D.olp||{};D.olp=Object.assign({},D.olp0,liveOL(wk,sta,done));
    LIVEAT=new Date();OPC=null;compute();
    RNP=LZERO?mk(false).map(g=>game(g,String(wk),true)):null;
    const y=scrollY,popOpen=!$('#pop').hidden;if(!popOpen&&/^#(woche|hub|tabelle|team|roster)?$/.test(location.hash)){const sx=$('#car')?$('#car').scrollLeft:0;render();scrollTo(0,y);const c=$('#car');if(c)c.scrollLeft=sx}
    livePill((live.size?'LIVE ':L('Stand ','Updated '))+LIVEAT.toLocaleTimeString(LANG==='en'?'en-US':'de-DE',{hour:'2-digit',minute:'2-digit'}),live.size>0)}
  catch(e){livePill(L('Live-Fehler – neuer Versuch in 1 Min.','Live error – retrying in 1 min'),false)}}
async function livePO(J,B,LG,Y,wk,FW,poI){const now=Date.now();
  if(FW){LPROJ={w:wk,d:FW.proj,trim:1};LPROJT=now}else if(!LPROJ||LPROJ.w!==wk||LPROJ.trim||now-LPROJT>900000){LPROJ={w:wk,d:await J(B+'/projections/nfl/regular/'+Y+'/'+wk)};LPROJT=now}
  const res=FW?[FW.matchups,FW.stats,await appLineups()]:await Promise.all([J(B+'/league/'+LG+'/matchups/'+wk),J(B+'/stats/nfl/regular/'+Y+'/'+wk),appLineups()]),mu=applyAppLu(wk,res[0]||[],res[2]),sta=res[1]||{};
  const done=new Set(),live=new Set();for(const x of LSCH){if(x.week!==wk)continue;if(x.status==='complete'){done.add(x.home);done.add(x.away)}else if(x.status&&x.status!=='pre_game'){live.add(x.home);live.add(x.away)}}
  LLIVE=live.size>0;const bn=berlinNow();LZERO=/livezero/.test(location.search)||live.size>0||done.size>0||(bn.d==='Sun'&&bn.h>=19)||bn.d==='Mon'||(bn.d==='Tue'&&bn.h<10);
  const sides=mu.filter(x=>(x.starters||[]).length).map(x=>liveSide(x,sta,LPROJ.d,done,live,LZERO));
  if(!sides.length){livePill(L('Playoffs: noch keine Aufstellungen','Playoffs: no lineups yet'),false);return}
  const asof=new Date().toLocaleString(LANG==='en'?'en-US':'de-DE',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
  // Hochrechnung wie in der regulären Saison: gestartete Spieler mit echten Stats, alle anderen (auch K und DEF) mit Projektion
  const sidesP=LZERO?mu.filter(x=>(x.starters||[]).length).map(x=>liveSide(x,sta,LPROJ.d,done,live,false)):null;
  D.po[poI]=Object.assign({},D.po[poI],{sides,sidesP,done:false,isLive:LZERO,liveT:[...live].sort(),doneT:[...done].sort(),asof});
  if(!D.olp0)D.olp0=D.olp||{};D.olp=Object.assign({},D.olp0,liveOL(wk,sta,done));
  LIVEAT=new Date();OPC=null;RNP=null;compute();
  // Paarungen kommen aus dem Freak-Turnierbaum (buildPO); dazu die Hochrechnung je Spiel (proj.-Zeile, K/DEF-Projektion im Flow)
  if(sidesP){const sp={};for(const s of sidesP)sp[s.t]=s;const fe=(D.fut||[]).find(f=>f.po&&f.week===wk);
    if(fe&&fe.games)RNP=fe.games.map(([A,B])=>sp[A.t]&&sp[B.t]?futCtx(fe,()=>game([sp[A.t],sp[B.t]],String(wk),true)):null).filter(Boolean)}
  const y=scrollY,popOpen=!$('#pop').hidden;if(!popOpen&&/^#(woche|hub|tabelle|team|roster)?$/.test(location.hash)){const sx=$('#car')?$('#car').scrollLeft:0;render();scrollTo(0,y);const c=$('#car');if(c)c.scrollLeft=sx}
  livePill((live.size?'LIVE ':L('Stand ','Updated '))+LIVEAT.toLocaleTimeString(LANG==='en'?'en-US':'de-DE',{hour:'2-digit',minute:'2-digit'})+' · '+L('Playoffs','Playoffs'),live.size>0)}
let LIVETXT='',LIVEON=false;
function livePill(t,on){LIVETXT=t;LIVEON=!!on;const p=document.getElementById('livepill');if(p){p.querySelector('span').textContent=t;p.classList.toggle('on',!!on)}const g=document.getElementById('gear');if(g)g.classList.toggle('live',LIVEON)}
function rnpOf(a,b){return RNP?RNP.find(x=>(x.A.t===a&&x.B.t===b)||(x.A.t===b&&x.B.t===a)):null}
const rnpTot=(q,t)=>q.A.t===t?q.ra.total:q.rb.total;
function liveProjLine(g,i){if(!PROG||!RNP||!D.next||!D.next.isLive)return '';const q=rnpOf(g.A.t,g.B.t);if(!q)return '';
  const mt=i?g.B.t:g.A.t,ot0=i?g.A.t:g.B.t,me=rnpTot(q,mt),ot=rnpTot(q,ot0);
  return `<div class="lproj${me>ot?' win '+(i?'tb':'ta'):''}">${L('Prognose','Projected')} ${f1(me)}</div>`}
function liveSide(x,STA,PRJ,DONE,LIVE,zero){PRJ=normPrj(PRJ);const SC=LM.SC,SCD=LM.SCD||{},SC0=LM.SC0||SC,P=LM.players,OVA=(LM.scoringOverride&&LM.scoringOverride.all)||{},OV=k=>OVA[k]!=null?OVA[k]:null,FDV=Number.isFinite(OVA.rush_fd)&&OVA.rush_fd>=0&&OVA.rush_fd<=5?OVA.rush_fd:.5,SKILL=Object.assign({},LM.SCO||SC,{fum:OV('fum')??0,rush_fd:FDV,rec_fd:FDV,pass_fd:OV('pass_fd')??0}),QBS=Object.assign({},SKILL,{pass_sack:OV('pass_sack')??0,pass_inc:OV('pass_inc')??0,pass_int:OV('pass_int')??-2});
  const M={QB:'QB',RB:'RBTE',FB:'RBTE',TE:'RBTE',WR:'WR',K:'K',DL:'DL',DE:'DL',DT:'DL',NT:'DL',LB:'LB',ILB:'LB',OLB:'LB',DB:'DB',CB:'DB',S:'DB',SS:'DB',FS:'DB'},OFF=new Set(['QB','RBTE','WR']);
  const BPS=(D&&D.bpw)||{int:2,fum_rec:2,ff:1,safe:4,blk_kick:2,def_td:6,st_td:6};
  const pts=(s,sc)=>{let v=0;for(const k in sc)if(s[k])v+=sc[k]*s[k];return v},r2=v=>Math.round(v*100)/100;
  const pi=pid=>P[pid]||[pid,'','',[],''];
  const offpos=pid=>{const p=pi(pid);for(const f of [p[1]].concat(p[3]))if(OFF.has(M[f]))return M[f]};
  const group=(slot,pid)=>(slot==='FLEX'||slot==='REC_FLEX'||slot==='SUPER_FLEX'||slot==='WRRB_FLEX')?offpos(pid):slot==='IDP_FLEX'?M[pi(pid)[1]]:({RB:'RBTE',TE:'RBTE'}[slot]||M[slot]||slot);
  // ligaeigenes IDP-Scoring je Position (ligaweite Werte stecken schon in LM.SC)
  const IPS=(LM.scoringOverride)||{},SCG={},DG={};for(const g of ['DL','LB','DB'])if(IPS[g]&&Object.keys(IPS[g]).length){SCG[g]=Object.assign({},SC,IPS[g]);DG[g]={};for(const k in IPS[g])DG[g][k]=IPS[g][k]-(SC[k]||0)}
  const pp=x.players_points||{},started=t=>DONE.has(t)||LIVE.has(t),pl=[];let dfn=null,qbt='';
  (x.starters||[]).forEach((pid,i)=>{const slot=LM.rp[i];if(!slot||pid==='0')return;if(slot==='DEF'){dfn=pid;return}
    const p=pi(pid),n=p[0],pos=p[1],tm=p[2],on=started(tm),s=on?(STA[pid]||{}):(zero?{}:(PRJ[pid]||{}));if(slot==='QB'&&!qbt)qbt=tm;
    let gg,v;if(slot==='K'){gg='K';v=pts(s,SC)}else{gg=group(slot,pid);v=OFF.has(gg)?pts(s,gg==='QB'?QBS:SKILL):(on?(pp[pid]||0)+pts(s,SCD)+(DG[gg]?pts(s,DG[gg]):0):pts(s,SCG[gg]||SC))}
    const sc=['DL','LB','DB'].includes(gg)?(SCG[gg]||SC):gg==='K'?SC:(gg==='QB'?QBS:SKILL);
    const sx=Object.keys(sc).filter(k=>sc[k]&&s[k]&&k.indexOf('pts_allow')!==0&&k.indexOf('yds_allow')!==0).map(k=>[k,r2(s[k]),r2(s[k]*sc[k])]);
    if(on){const py=s.penalty_yd||0,pc=s.penalty||0;if(py){sx.push(['penalty_yd',py,r2(-.1*py)]);v-=.1*py}else if(pc&&gg==='K'){sx.push(['penalty_k',pc,r2(-.5*pc)]);v-=.5*pc}}
    const e=[n,pos,gg,r2(v),slot,on?'':p[4],(on||zero)?1:(Object.keys(s).length?1:0),sx];if(on){e.push('fin');if(LIVE.has(tm))e.push('live')}
    else if(zero){const s2=PRJ[pid]||{};e.pj=r2(slot==='K'?pts(s2,SC):OFF.has(gg)?pts(s2,gg==='QB'?QBS:SKILL):pts(s2,SCG[gg]||SC))}pl.push(e)});
  const don=!!dfn&&started(dfn),ds=(dfn?(don?STA[dfn]:(zero?null:PRJ[dfn])):null)||{};
  let pu,fd;if(don){pu=ds.def_forced_punts||0;fd=ds.def_4_and_stop||0}else if(zero){pu=0;fd=0}else{const a=(LM.stopAvg||{})[dfn]||[0,0];pu=a[0];fd=a[1]}
  const orig=r2((x.starters||[]).filter(p=>p!=='0').reduce((t,pid)=>{const on=pid===dfn?don:started(pi(pid)[2]);return t+(on?(pp[pid]||0):(zero?0:pts(PRJ[pid]||{},SC0)))},0));
  const bx={};for(const k in BPS)if(ds[k])bx[k]=r2(ds[k]);
  return {t:x.roster_id,qbt:qbt,o:orig,p:pl,def:dfn||'',st:r2(STW.pu*pu+STW.fd*fd),pu:pu,fd:fd,bx:bx,bp:r2(Object.keys(BPS).reduce((t,k)=>t+BPS[k]*(ds[k]||0),0))}}
