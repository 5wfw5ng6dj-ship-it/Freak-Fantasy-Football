/* ---------- ESPN Play-by-Play: chronologische Einzelstats ---------- */
const ESPNAB={WAS:'WSH'},ESPNC={},SFC={};let SFCN=0;
async function espnPlays(team,week){const J=u=>fetch(u).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()});
  const t=ESPNAB[team]||team,yr=(typeof LM!=='undefined'&&LM&&LM.season)||D.season||'2026';
  const sb=ESPNC['w'+week]||(ESPNC['w'+week]=await J(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${yr}`));
  const ev=(sb.events||[]).find(e=>((e.competitions||[])[0]||{}).competitors.some(c=>c.team&&c.team.abbreviation===t));if(!ev)throw new Error('nogame');
  const done=((ev.status||{}).type||{}).completed;let sm=done?ESPNC[ev.id]:null;
  if(!sm){sm=await J(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${ev.id}`);if(done)ESPNC[ev.id]=sm}
  const dr=sm.drives||{},pl=[];const an=d=>(d.plays||[]).map(p=>{p._off=((d.team||{}).abbreviation)||'';return p});(dr.previous||[]).forEach(d=>pl.push(...an(d)));if(dr.current&&dr.current.plays)pl.push(...an(dr.current));
  const seen=new Set(),out=pl.filter(p=>p&&p.id&&!seen.has(p.id)&&seen.add(p.id));
  const st=((((sm.header||{}).competitions||[])[0]||{}).status)||ev.status||{};out.status={done:!!(st.type||{}).completed||done,live:((st.type||{}).state==='in'),q:st.period,clk:st.displayClock,det:(st.type||{}).shortDetail||''};return out}
function bpEvents(plays,T){const tE=ESPNAB[T]||T,ev=[],V=Object.fromEntries(BPL.map(([k,,v])=>[k,v])),N=k=>bl((BPL.find(x=>x[0]===k)||[,''])[1]);
  for(const p of plays){const t=(p.text||'').trim();if(!t||/No Play/i.test(t))continue;const off=p._off||'',opp=off&&off!==tE,q=(p.period||{}).number||0,clk=(p.clock||{}).displayValue||'',inc=[];
    const kick=/\bkicks\b|kickoff/i.test(t),punt=/\bpunts\b/i.test(t),fg=/field goal/i.test(t);
    if(opp&&/INTERCEPTED/i.test(t))inc.push('int');
    if(new RegExp('RECOVERED by '+tE+'-','i').test(t)&&(opp||kick))inc.push('fum_rec');
    if(opp&&(/Forced by/i.test(t)||/FUMBLES\s*\([^)]*[A-Z]\.\s?[A-Za-z]/.test(t))&&!/Aborted/i.test(t))inc.push('ff');
    if(opp&&/SAFETY/i.test(t))inc.push('safe');
    if(/BLOCKED/i.test(t)&&(punt||fg||/extra point/i.test(t))&&opp)inc.push('blk_kick');
    if(/TOUCHDOWN/i.test(t)){if((punt&&opp)||(kick&&off===tE))inc.push('st_td');else if(opp&&(inc.includes('int')||inc.includes('fum_rec')||/BLOCKED/i.test(t)))inc.push('def_td')}
    if(!inc.length)continue;const v=inc.reduce((s,k)=>s+(V[k]||0),0);ev.push({l:`Q${q} · ${clk}`,c:inc.map(N).join(', '),v})}
  return ev}
function espnCore(name){const sfx=/^(jr\.?|sr\.?|ii|iii|iv|v)$/i,parts=name.replace(/\s+/g,' ').trim().split(' ');while(parts.length>2&&sfx.test(parts[parts.length-1]))parts.pop();
  const ini=parts[0][0],last=parts.slice(1).join(' ').replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\\ /g,'\\s?');return `${ini}\\.\\s?${last}(?![a-z])`}
function espnEvents(plays,name,grp,pos,team,sc){sc=Object.assign({},sc||{});if(sc.fgm_yds_over_30){for(const k in sc)if(/^fgmiss_/.test(k))sc[k]=0;sc.fgmiss_x=1}const NC=espnCore(name),N='(^|[^A-Za-z])'+NC,R=new RegExp(N,'i'),ev=[],cum={},esc2=s=>s;const tmE=ESPNAB[team]||team;
  const bon=Object.keys(sc).filter(k=>(/^bonus_/.test(k)||/^idp_[a-z_]+_\d+p$/.test(k))&&sc[k]).map(k=>{const mi=k.match(/^(idp_[a-z_]+)_(\d+)p$/);if(mi)return {k,base:mi[1],n:+mi[2]};const m=k.match(/^bonus_(.+?)_(\d+)p?$/);if(m)return {k,base:m[1],n:+m[2]};const m2=k.match(/^bonus_rec_(te|rb|wr)$/);if(m2)return {k,per:'rec',pos:m2[1].toUpperCase()};return null}).filter(Boolean);
  const cv=b=>b==='tkl'?(cum.idp_tkl_solo||0)+(cum.idp_tkl_ast||0):b==='rush_rec_yd'?(cum.rush_yd||0)+(cum.rec_yd||0):(cum[b]!=null?cum[b]:(cum['idp_'+b]||0));
  const BLB={sack:'Sacks',tkl:'Tackles',idp_pass_def:L('abgewehrte Pässe','passes defended'),idp_sack:'Sacks',idp_tkl:'Tackles',rush_rec_yd:L('Rush+Rec-Yards','rush+rec yards'),pass_cmp:L('Completions','completions'),rush_att:L('Rush-Versuche','rush attempts')},blab=b=>BLB[b]||slab(b);
  for(const p of plays){let t=(p.text||'').trim();while(/^\([^)]*\)\s*/.test(t))t=t.replace(/^\([^)]*\)\s*/,'');if(!R.test(t))continue;
    const ty=((p.type||{}).text||''),q=(p.period||{}).number||0,clk=(p.clock||{}).displayValue||'',inc={};
    const ydm=t.match(/for (-?\d+) yards?/),yd=ydm?+ydm[1]:(/for no gain/i.test(t)?0:(p.statYardage||0)),dist=((p.start||{}).distance)||99,td=/TOUCHDOWN/i.test(t),noPlay=/No Play/i.test(t);
    const add=(k,v)=>{inc[k]=(inc[k]||0)+v};
    const pen=t.match(new RegExp(`PENALTY on [A-Z]{2,3}-${NC}[^,]*,[^,]+,\\s*(\\d+) yards`,'i'));if(pen)add('penalty_yd',+pen[pen.length-1]);
    if(!noPlay){
      const main=t.split(/\.\s+PENALTY|\s+PENALTY on/)[0];
      if(new RegExp(N+'\\s+pass\\b','i').test(main)){add('pass_att',1);if(/pass incomplete/i.test(main))add('pass_inc',1);else if(/INTERCEPTED/i.test(main))add('pass_int',1);else{add('pass_cmp',1);add('pass_yd',yd);if(td){add('pass_td',1);if(yd>=40)add('pass_td_40p',1);if(yd>=50)add('pass_td_50p',1)}}}
      else if(new RegExp(N+'\\s+sacked','i').test(main))add('pass_sack',1);
      else if(/\bpass\b/i.test(main)&&new RegExp('\\bto\\s+'+NC,'i').test(main)){add('rec_tgt',1);if(!/incomplete|INTERCEPTED/i.test(main)){add('rec',1);add('rec_yd',yd);if(td){add('rec_td',1);if(yd>=40)add('rec_td_40p',1);if(yd>=50)add('rec_td_50p',1)}else if(yd>=dist)add('rec_fd',1)}}
      else if(new RegExp('^'+NC+'\\s+(left|right|up|scrambles|middle|kneels|rushed|to|for|FUMBLES)','i').test(main)&&!/\bpass\b|punts|kicks|field goal|extra point/i.test(main)){add('rush_att',1);add('rush_yd',yd);if(td){add('rush_td',1);if(yd>=40)add('rush_td_40p',1);if(yd>=50)add('rush_td_50p',1)}else if(yd>=dist)add('rush_fd',1)}
      const fg=main.match(new RegExp(NC+'\\s+(\\d+)\\s+(?:yard|Yd) field goal is (GOOD|No Good|BLOCKED)','i'))||main.match(new RegExp(NC+'\\s+(\\d+)\\s+(?:yard|Yd) (Field Goal)(?! is)','i'));
      if(fg){const d=+fg[1],good=(/GOOD/.test(fg[2])||/^Field Goal$/i.test(fg[2]))&&!/No Good|BLOCKED/i.test(fg[2]),b=d<20?'0_19':d<30?'20_29':d<40?'30_39':d<50?'40_49':(sc.fgm_50_59||sc.fgmiss_50_59)?(d<60?'50_59':'60p'):'50p';add((good?'fgm_':'fgmiss_')+b,1);if(good){add('fgm',1);if(d>30)add('fgm_yds_over_30',d-30)}else{add('fgmiss',1);add('fgmiss_x',Math.round((-8+0.1*d)*100)/100)}}
      if(new RegExp(NC+'\\s+extra point is GOOD','i').test(main))add('xpm',1);
      if(new RegExp(NC+'\\s+extra point is No Good','i').test(main))add('xpmiss',1);
      if(new RegExp(N+'\\s+FUMBLES','i').test(main)){add('fum',1);const rc=main.match(/RECOVERED by ([A-Z]{2,3})-/);if(rc&&rc[1]!==tmE)add('fum_lost',1)}
      // Punt- und Kick-Returns: „… punts 45 yards to TEN 20, … C.Ridley to TEN 31 for 11 yards“
      if(/\b(punts|kicks)\b/i.test(main)&&!new RegExp(N+'\\s+(punts|kicks)','i').test(main)){const rr=main.match(new RegExp(NC+'\\s+(?:to|pushed ob at|ran ob at|MUFFS[^,]*,?)[^.]*?for (-?\\d+) yards?','i'))||(new RegExp(NC+'\\s+(?:to|pushed ob at|ran ob at)[^.]*?for no gain','i').test(main)?[0,'0']:null);
        if(rr){const k=/punts/i.test(main)?'pr':'kr';add(k,1);add(k+'_yd',+rr[1]);if(td&&new RegExp(NC+'.{0,80}TOUCHDOWN','i').test(main))add(k+'_td',1)}}
      // Defense
      const groups=[...main.matchAll(/\(([^()]*)\)/g)].map(m=>m[1]).filter(g=>/[A-Z]\.[A-Za-z]/.test(g)&&!/Shotgun|Huddle|Punt formation|kick formation/i.test(g));
      const ffm=main.match(/FUMBLES\s*\(([^)]*)\)/),ffg=ffm?ffm[1]:null;if(ffg&&R.test(ffg)&&!/Aborted/i.test(ffg))add('idp_ff',1);
      if(new RegExp('BLOCKED by\\s+(?:[A-Z]{2,3}-)?'+NC,'i').test(main))add('idp_blk_kick',1);
      for(const g of groups){if(g===ffg)continue;const names=g.split(/[;,]/).map(x=>x.trim()).filter(Boolean),hit=names.some(x=>R.test(x));if(!hit)continue;
        if(/sacked/i.test(main)){add('idp_sack',1/names.length);}
        else if(/pass incomplete/i.test(main))add('idp_pass_def',1);
        else{add(names.length>1?'idp_tkl_ast':'idp_tkl_solo',1);if(yd<0&&/Rush|Reception/i.test(ty))add('idp_tkl_loss',1)}}
      const br=main.match(/\[([^\]]*)\]/);if(br&&R.test(br[1]))add('idp_qb_hit',1);
      if(new RegExp('INTERCEPTED by\\s+'+NC,'i').test(main)){add('idp_int',1);if(td)add('idp_def_td',1)}
      if(/SAFETY/i.test(main)&&groups.some(g=>g!==ffg&&R.test(g)))add('idp_safe',1);
      if(new RegExp('RECOVERED by [A-Z]{2,3}-'+NC,'i').test(main)&&!new RegExp(N+'\\s+FUMBLES','i').test(main)){add('idp_fum_rec',1);if(td&&new RegExp(NC+'.{0,60}TOUCHDOWN','i').test(main.split(/RECOVERED by/i).pop()))add('idp_def_td',1)}
    }
    if(!Object.keys(inc).length)continue;
    let v=0;for(const k in inc)v+=(sc[k]||0)*inc[k];if(inc.penalty_yd)v-=0.1*inc.penalty_yd-((sc.penalty_yd||0)*inc.penalty_yd);
    const before={};bon.forEach(b=>{if(b.base)before[b.k]=cv(b.base)});for(const k in inc)cum[k]=(cum[k]||0)+inc[k];
    bon.forEach(b=>{if(b.per&&inc.rec&&pos===b.pos)v+=sc[b.k]*inc.rec});
    const lab=`Q${q} · ${clk}`,d=[];
    if(inc.pass_cmp)d.push(L(`Pass ${inc.pass_yd} Yds`,`pass ${inc.pass_yd} yds`));if(inc.pass_inc)d.push(L('Pass unvollständig','incomplete'));if(inc.pass_int)d.push('INT');if(inc.pass_td)d.push('TD');
    if(inc.rec)d.push(L(`Catch ${inc.rec_yd} Yds`,`catch ${inc.rec_yd} yds`));if(inc.rec_tgt&&!inc.rec)d.push('Target');if(inc.rec_td)d.push('TD');
    if(inc.rush_att)d.push(L(`Lauf ${inc.rush_yd} Yds`,`run ${inc.rush_yd} yds`));if(inc.rush_td)d.push('TD');if(inc.rush_fd||inc.rec_fd)d.push('1st Down');
    if(inc.idp_tkl_solo)d.push('Tackle');if(inc.idp_tkl_ast)d.push(L('Assisted Tackle','assisted tackle'));if(inc.idp_tkl_loss)d.push('TFL');if(inc.idp_sack)d.push(inc.idp_sack<1?'½ Sack':'Sack');if(inc.idp_qb_hit)d.push('QB-Hit');
    ['pass','rec','rush'].forEach(x=>{if(inc[x+'_td_50p'])d.push('Big Play 50+');else if(inc[x+'_td_40p'])d.push('Big Play 40+')});if(inc.idp_ff)d.push('Forced Fumble');if(inc.idp_blk_kick)d.push(L('Kick geblockt','blocked kick'));if(inc.idp_safe)d.push('Safety');if(inc.idp_def_td)d.push('Defense-TD');if(inc.idp_pass_def)d.push(L('Pass abgewehrt','pass defended'));if(inc.idp_int)d.push('INT');if(inc.idp_fum_rec)d.push(L('Fumble erobert','fumble rec.'));if(inc.fum_lost)d.push(L('Fumble verloren','fumble lost'));
    if(inc.fgm)d.push(L('Field Goal','field goal'));if(inc.fgmiss)d.push(L('FG verschossen','FG missed'));if(inc.xpm)d.push('PAT');if(inc.xpmiss)d.push(L('PAT verschossen','PAT missed'));if(inc.pr)d.push(L(`Punt-Return ${inc.pr_yd} Yds`,`punt return ${inc.pr_yd} yds`));if(inc.kr)d.push(L(`Kick-Return ${inc.kr_yd} Yds`,`kick return ${inc.kr_yd} yds`));if(inc.pr_td||inc.kr_td)d.push('Return-TD');if(inc.penalty_yd)d.push(L(`Strafe ${inc.penalty_yd} Yds`,`penalty ${inc.penalty_yd} yds`));
    if(Math.abs(v)>=0.05)ev.push({l:lab,c:d.join(', '),v:Math.round(v*100)/100});
    bon.forEach(b=>{if(!b.base)return;const a=cv(b.base);if(before[b.k]<b.n&&a>=b.n)ev.push({l:lab,c:L(`Bonus ${b.n}${/p$/.test(b.k)?'+':''} ${blab(b.base)} erreicht`,`bonus ${b.n}${/p$/.test(b.k)?'+':''} ${blab(b.base)} reached`),v:sc[b.k]})})}
  ev.cum=cum;return ev}
function chronoToggle(p,w){const k='s'+(SFCN++);SFC[k]={p,w};return `<div class="sfmode" data-sfk="${k}"><button data-sfm="stat" class="on">${L('Nach Stat','By stat')}</button><button data-sfm="chrono">${L('Chronologisch','Chronological')}</button></div><div class="sfbox" id="sfb-${k}">`}
async function chronoShow(k,btn){const o=SFC[k];if(!o)return;const sm=btn.closest('.sfmode'),nb=sm&&sm.nextElementSibling,box=nb&&nb.classList.contains('sfbox')?nb:document.getElementById('sfb-'+k);if(!box)return;const p=o.p,n=p[0];
  btn.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b===btn));
  const lst=box.parentElement&&box.parentElement.querySelector('.sxl');if(lst)lst.hidden=btn.dataset.sfm==='chrono';
  if(p&&p._bp){if(btn.dataset.sfm==='stat'){box.innerHTML=p._fl;return}box.innerHTML=`<p class="orig">${L('Lade Play-by-Play von ESPN …','Loading play-by-play from ESPN …')}</p>`;
    try{const T=p._bp.def,plays=await espnPlays(T,o.w),ev=bpEvents(plays,T);const gs=plays.status,ts=gs&&!gs.done&&gs.live?`<p class="chts"><span class="dot"></span>Live · ${/half/i.test(gs.det)?L('Halbzeit','Halftime'):(gs.q>4?'OT':'Q'+gs.q)+' · '+esc(gs.clk||'')}</p>`:'';
      if(!ev.length){box.innerHTML=ts+`<p class="orig">${L('Bisher keine Big Plays laut ESPN-Play-by-Play.','No big plays so far per ESPN play-by-play.')}</p>`;return}
      box.innerHTML=ts+statFlow({_nc:0},ev)+`<p class="orig hint">${L('Aus dem ESPN-Play-by-Play rekonstruiert, unten das erste Play, oben das letzte.','Rebuilt from ESPN play-by-play, first play at the bottom, last at the top.')}</p>`}
    catch(e){box.innerHTML=`<p class="orig">${L('ESPN-Daten sind gerade nicht abrufbar (oder der Browser blockiert den Abruf).','ESPN data is not available right now (or the browser blocks the request).')}</p>`}return}
  if(btn.dataset.sfm==='stat'){box.innerHTML=statFlow(p);return}
  box.innerHTML=`<p class="orig">${L('Lade Play-by-Play von ESPN …','Loading play-by-play from ESPN …')}</p>`;
  const pi=PINFO[n]||{},lm=(typeof LM!=='undefined'&&LM&&LM.players)?Object.values(LM.players).find(x=>x[0]===n):null,tm=pi.tm||(lm&&lm[2])||(OPP[n]||{}).t;
  const SC=(D.scoring||(typeof LM!=='undefined'&&LM&&LM.SC))||{},g=p[2],SK=Object.assign({},SC,{fum:0,rush_fd:.5,rec_fd:.5,pass_fd:0}),QB=Object.assign({},SK,{pass_sack:0,pass_inc:0,pass_int:-2});
  const sc=g==='QB'?QB:(g==='RBTE'||g==='WR')?SK:SC;
  try{if(!tm)throw new Error('team');const plays=await espnPlays(tm,o.w);const ev=espnEvents(plays,n,g,p[1],tm,sc);
    if(!ev.length){box.innerHTML=`<p class="orig">${L('Keine punkterelevanten Plays bei ESPN gefunden.','No scoring plays found at ESPN.')}</p>`;return}
    const tot=ev.reduce((s,x)=>s+x.v,0);
    const gs=plays.status,ts=gs&&!gs.done&&gs.live?`<p class="chts"><span class="dot"></span>Live · ${/half/i.test(gs.det)?L('Halbzeit','Halftime'):(gs.q>4?'OT':'Q'+gs.q)+' · '+esc(gs.clk||'')} <em>${L('Stand','as of')} ${new Date().toLocaleTimeString(LANG==='en'?'en-US':'de-DE',{hour:'2-digit',minute:'2-digit'})}</em></p>`:'';
    box.innerHTML=ts+statFlow(p,ev)+`<p class="orig hint">${L(`Aus dem ESPN-Play-by-Play rekonstruiert, unten das erste Play, oben das letzte. Summe ${f1(tot)} gegenüber ${f1(p[3])} laut Sleeper – Abweichungen entstehen durch unklare Spielzüge im Text (z. B. geteilte Tackles) und Stats, die ESPN anders zählt. Boni sind dem Play zugeordnet, mit dem die Schwelle erreicht wurde.`,`Rebuilt from ESPN play-by-play, first play at the bottom, last at the top. Total ${f1(tot)} vs ${f1(p[3])} per Sleeper – differences come from ambiguous play text (e.g. shared tackles) and stats ESPN counts differently. Bonuses are attached to the play that reached the threshold.`)}</p>`}
  catch(e){box.innerHTML=`<p class="orig">${L('ESPN-Daten sind gerade nicht abrufbar (oder der Browser blockiert den Abruf).','ESPN data is not available right now (or the browser blocks the request).')}</p>`}}

let ZCN=0;
function fmtTip(s){const seg=String(s).split(' · ');let head=seg.shift(),first=null;const ci=head.indexOf(': ');if(ci>0&&ci<60){first=head.slice(ci+2);head=head.slice(0,ci)}if(first!=null)seg.unshift(first);
  const kv=seg.map(x=>{const m=x.match(/^(.*?[^\d\s,.+−-])\s+([+−-]?[\d.,]+\s?%?)$/);return m?`<span>${esc(m[1])}</span><b>${esc(m[2])}</b>`:`<span style="grid-column:1/-1;opacity:1">${esc(x)}</span>`}).join('');
  return `<div class="stipt">${esc(head)}</div>${seg.length?`<div class="stipx">${kv}</div>`:''}`}
function zApply(sv){const [x0,x1,y0,y1,mx,my]=sv.dataset.dom.split(',').map(Number),[ml,mr,mt,mb,W,H]=sv.dataset.m.split(',').map(Number),z=sv._z||{a:x0,b:x1,c:y0,d:y1};
  const X=v=>ml+(v-z.a)/(z.b-z.a)*(W-ml-mr),Y=v=>H-mb-(v-z.c)/(z.d-z.c)*(H-mt-mb);
  sv.querySelectorAll('[data-vx]').forEach(e=>{const x=X(+e.dataset.vx),y=Y(+e.dataset.vy);if(e.tagName==='circle'){e.setAttribute('cx',x);e.setAttribute('cy',y)}else{const rt=x>W-75;e.setAttribute('x',rt?x-6:x+6);e.setAttribute('y',y+3);e.setAttribute('text-anchor',rt?'end':'start')}});
  const zf=sv.querySelector('.zfit');if(zf){const a=+zf.dataset.a,b=+zf.dataset.b;zf.setAttribute('x1',X(z.a));zf.setAttribute('y1',Y(a+b*z.a));zf.setAttribute('x2',X(z.b));zf.setAttribute('y2',Y(a+b*z.b))}
  const lx=sv.querySelector('.zmx'),ly=sv.querySelector('.zmy');if(lx){lx.setAttribute('x1',X(mx));lx.setAttribute('x2',X(mx))}if(ly){ly.setAttribute('y1',Y(my));ly.setAttribute('y2',Y(my))}
  const q=sv.querySelector('.zq');if(q){const qx=Math.max(ml,Math.min(W-mr,X(mx))),qy=Math.max(mt,Math.min(H-mb,Y(my)));q.setAttribute('x',qx);q.setAttribute('width',W-mr-qx);q.setAttribute('height',qy-mt)}
  sv.querySelectorAll('.ztk').forEach(t=>{t.textContent=f1([z.a,z.b,z.c,z.d][+t.dataset.i])});
  const k=(x1-x0)/(z.b-z.a);sv.style.touchAction=k>1.01?'none':'pan-y';const rb=sv.parentElement.querySelector('[data-zr]');if(rb)rb.hidden=!(k>1.01)}
function zSet(sv,a,b,c,d){const [x0,x1,y0,y1]=sv.dataset.dom.split(',').map(Number);const kmax=25;
  let w=Math.min(x1-x0,Math.max((x1-x0)/kmax,b-a)),h=Math.min(y1-y0,Math.max((y1-y0)/kmax,d-c));const cx=(a+b)/2,cy=(c+d)/2;
  a=cx-w/2;c=cy-h/2;a=Math.max(x0,Math.min(x1-w,a));c=Math.max(y0,Math.min(y1-h,c));sv._z={a,b:a+w,c,d:c+h};zApply(sv)}

/** Chronologische Einzelpunkte für die Detailansicht: Spieler (espnEvents) oder DEF-Big-Plays (bpEvents). Frühestes Play zuerst. */
async function chronoItems(p,w){
  if(p&&p._bp){const T=p._bp.def,plays=await espnPlays(T,w);return bpEvents(plays,T)}
  const n=p[0],pi=PINFO[n]||{},lm=(typeof LM!=='undefined'&&LM&&LM.players)?Object.values(LM.players).find(x=>x[0]===n):null,tm=pi.tm||(lm&&lm[2])||(OPP[n]||{}).t;
  const SC=(D.scoring||(typeof LM!=='undefined'&&LM&&LM.SC))||{},g=p[2],SK=Object.assign({},SC,{fum:0,rush_fd:.5,rec_fd:.5,pass_fd:0}),QB=Object.assign({},SK,{pass_sack:0,pass_inc:0,pass_int:-2});
  const sc=g==='QB'?QB:(g==='RBTE'||g==='WR')?SK:SC;if(!tm)throw new Error('team');
  const plays=await espnPlays(tm,w);return espnEvents(plays,n,g,p[1],tm,sc)}
