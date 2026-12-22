function drive(r,me,op,scale,flip){
  const kst=stf(op.st),La=flip?op:me,Rb=flip?me:op,win=x=>(x.fg?!flip:flip)?'tb':'ta';
  return `<div class="drive"><div class="atk${flip?' atk-b':''}"><span class="atk-l"><span class="atk-t${flip?'':' on'}">${esc(nm(La.t))}</span></span><span class="atk-s">${flip?'':'◀ '}${L('im Angriff','on offense')}${flip?' ▶':''}</span><span class="atk-v${flip?' on':''}">${esc(nm(Rb.t))}</span></div>${lineup(me,op,flip?1:0)}
  ${state.look==='silver'?flowHTML(r,flip,me,op):r.duels.map((x,i)=>`<div class="duel"><span class="lab">${esc(flip?x.ld:x.lo)}</span><button class="tb" aria-expanded="false" title="${L('Antippen für Spieleranteile','Tap for player shares')}">${tug(x,flip)}</button><span class="res ${x.fg?'fg':'ow'} ${win(x)}" title="${x.fg?L('Field Goal (K-Floor)','Field goal (K floor)'):L('Überschuss','Surplus')}">${x.fg?'FG ':''}${f1(x.val)}${(()=>{const pd=projDuel(me,op,i);return pd?`<small class="pres ${win(pd)}">${L('Prog.','Proj.')} ${pd.fg?'FG ':'+'}${f1(pd.val)}</small>`:''})()}</span></div><div class="bk" hidden>${breakdown(x,flip)}</div>`).join('')}${kfgProj(me,op,r,flip,kst)}${(UX3R=r,UX3OP=op,'')}${tstRow(me,!flip)}
  ${`<div class="mp">
  <button class="bpt${UX3?' ux3olb':''}" aria-expanded="false">${UX3?ux3OLHead(me,r,flip,op):`<span class="bl">${olHead(me)}</span><span class="br"><span class="more">▾</span></span>`}</button><div class="bpx" hidden>${olList(me)}</div></div>`}</div>`;
}
const SL={opp_pu:'Erzwungene Punts (Gegner-DEF)',opp_fd:'4th-Down-Stops (Gegner-DEF)',opp_st:'Stops der Gegner-DEF',penalty_yd:'Penalty Yards',penalty_k:'Kicker-Strafen (pauschal)',ol_pass:'OL-Boost Passing',ol_rush:'OL-Boost Rushing',pass_yd:'Passing-Yards',pass_td:'Passing-Touchdowns',pass_cmp:'Completions',pass_inc:'Incompletions',pass_int:'Geworfene Interceptions',pass_sack:'Sacks kassiert',pass_2pt:'2-Point (Pass)',pass_td_40p:'Pass-TD 40+ Yards (Bonus)',pass_td_50p:'Pass-TD 50+ Yards (Bonus)',bonus_pass_yd_300:'300+ Pass-Yards (Bonus)',bonus_pass_yd_400:'400+ Pass-Yards (Bonus)',
rush_yd:'Rushing-Yards',rush_td:'Rushing-Touchdowns',rush_fd:'Rushing-First-Downs',rush_2pt:'2-Point (Lauf)',rush_td_40p:'Rush-TD 40+ Yards (Bonus)',rush_td_50p:'Rush-TD 50+ Yards (Bonus)',bonus_rush_yd_100:'100+ Rush-Yards (Bonus)',bonus_rush_yd_200:'200+ Rush-Yards (Bonus)',
rec:'Receptions',rec_yd:'Receiving-Yards',rec_td:'Receiving-Touchdowns',rec_fd:'Receiving-First-Downs',rec_2pt:'2-Point (Catch)',rec_td_40p:'Rec-TD 40+ Yards (Bonus)',rec_td_50p:'Rec-TD 50+ Yards (Bonus)',bonus_rec_yd_100:'100+ Rec-Yards (Bonus)',bonus_rec_yd_200:'200+ Rec-Yards (Bonus)',
fum:'Fumbles',fum_lost:'Fumbles verloren',fum_rec_td:'Fumble-Return-TD',kr_yd:'Kick-Return-Yards',pr_yd:'Punt-Return-Yards',st_td:'Special-Teams-TD',st_fum_rec:'ST Fumble Recovery',st_ff:'ST Forced Fumble',st_tkl_solo:'ST Solo-Tackles',
idp_tkl_solo:'Solo-Tackles',idp_tkl_ast:'Assisted Tackles',idp_tkl_loss:'Tackles for Loss',bonus_tkl_10p:'10+ Tackles (Bonus)',bonus_rec_rb:'PPR-Bonus RB (je Catch)',bonus_rec_te:'PPR-Bonus TE (je Catch)',bonus_rec_wr:'PPR-Bonus WR (je Catch)',idp_sack:'Sacks',bonus_sack_2p:'2+ Sacks (Bonus)',idp_qb_hit:'QB Hits',idp_int:'Interceptions',idp_int_ret_yd:'INT-Return-Yards',idp_pass_def:'Pässe abgewehrt',idp_pass_def_3p:'3+ Pässe abgewehrt (Bonus)',idp_ff:'Forced Fumbles',idp_fum_rec:'Fumble Recoveries',idp_fum_ret_yd:'Fumble-Return-Yards',idp_def_td:'Defense-Touchdowns',idp_safe:'Safeties',idp_blk_kick:'Geblockte Kicks',
xpm:'Extrapunkte',fgm:'Field Goals (je 3)',fgm_yds_over_30:'FG-Yards über 30 (je 0,2)',fgmiss_x:'FG verschossen',fgmiss:'FG verschossen (exakte Distanz)',xpmiss:'Extrapunkte verschossen',fgm_0_19:'FG 0–19 Yards',fgm_20_29:'FG 20–29 Yards',fgm_30_39:'FG 30–39 Yards',fgm_40_49:'FG 40–49 Yards',fgm_50_59:'FG 50–59 Yards',fgm_60p:'FG 60+ Yards',fgmiss_0_19:'FG verschossen 0–19',fgmiss_20_29:'FG verschossen 20–29',fgmiss_30_39:'FG verschossen 30–39',fgmiss_40_49:'FG verschossen 40–49',fgmiss_50_59:'FG verschossen 50–59',fgmiss_60p:'FG verschossen 60+'};
const SLE={opp_pu:'Forced punts (opp. DEF)',opp_fd:'4th-down stops (opp. DEF)',opp_st:'Opp. DEF stops',bonus_rec_rb:'PPR bonus RB (per catch)',bonus_rec_te:'PPR bonus TE (per catch)',bonus_rec_wr:'PPR bonus WR (per catch)',fgm:'Field goals (3 each)',fgm_yds_over_30:'FG yards over 30 (0.2 each)',penalty_yd:'Penalty yards',penalty_k:'Kicker penalties (flat)',pass_yd:'Passing yards',pass_td:'Passing touchdowns',pass_int:'Interceptions thrown',pass_sack:'Sacks taken',pass_2pt:'2-point (pass)',rush_yd:'Rushing yards',rush_td:'Rushing touchdowns',rush_fd:'Rushing first downs',rush_2pt:'2-point (run)',rec_yd:'Receiving yards',rec_td:'Receiving touchdowns',rec_fd:'Receiving first downs',fum_lost:'Fumbles lost',idp_tkl_solo:'Solo tackles',idp_pass_def:'Passes defended',idp_pass_def_3p:'3+ passes defended (bonus)',idp_def_td:'Defensive touchdowns',idp_blk_kick:'Blocked kicks',xpm:'Extra points',xpmiss:'Extra points missed',st_tkl_solo:'ST solo tackles',st_td:'Special teams TD',kr_yd:'Kick return yards',pr_yd:'Punt return yards',idp_int_ret_yd:'INT return yards',idp_fum_ret_yd:'Fumble return yards',fum_rec_td:'Fumble return TD'};
const slab=k=>{if(LANG==='en'){if(SLE[k])return SLE[k];const d=SL[k];if(d)return d.replace(/verschossen/,'missed').replace(/\(Bonus\)/,'(bonus)').replace(/-Yards/g,' yards').replace(/^Pass-TD/,'Pass TD').replace(/^Rush-TD/,'Rush TD').replace(/^Rec-TD/,'Rec TD');if(k.startsWith('Pass boost')||k.startsWith('Run boost'))return k;return k}
  if(k.startsWith('Pass boost '))return 'Pass-Boost '+k.slice(11);if(k.startsWith('Run boost '))return 'Run-Boost '+k.slice(10);return SL[k]||k};
const sgn=v=>(v>0?'+':'')+f1(v);

function statFlow(p,items){if(!items)return statFlow1(p,null,12,130);
  // chronologisch: linke Seite dynamisch verkleinern, Ziel ≤ 1 Bildschirm, höchstens 1,5 Bildschirme
  const vh=(window.innerHeight||800),cw=Math.min((document.getElementById('pop')||document.body).clientWidth||360,560)-40,one=vh*.72,max=vh*1.3;let best=null;
  for(const [fs,kk] of [[12,170],[11,150],[10.5,130],[10,115],[9.5,100],[9,90],[8.5,80],[8,70]]){const r=statFlow1(p,items,fs,kk,true);const css=r.H*cw/r.vw;best=r;if(css<=one)break;if(fs<=9&&css<=max)break}
  return best.svg}
function statFlow1(p,items,FS,KK,ret){const sx=(items||(p[7]||[]).map(x=>({l:slab(x[0]),c:x[1]!=null?cnt(x[1]):'',v:x[2]}))).filter(x=>x.v);if(!sx.length)return ret?{svg:'',H:0,vw:1}:'';
  const chrono=!!items&&!(p&&p._nc),pos=sx.filter(x=>x.v>0),neg=sx.filter(x=>x.v<0);if(!chrono){pos.sort((a,b)=>b.v-a.v);neg.sort((a,b)=>a.v-b.v)}else{pos.reverse();neg.reverse()}
  const P=pos.reduce((s,x)=>s+x.v,0),N=-neg.reduce((s,x)=>s+x.v,0),tot=P-N,k=KK/Math.max(P,1),GR=!!(p&&(p._grey||(FLOWLIVE&&p.pend))),C=GR?'#b4b8c1':state.look==='silver'?'#e0142a':'var(--c1)',CN='#8a8f99';
  const fsL=FS,fsR=12,lhL=fsL*1.08,lhR=13;let lw=0,rw=0;
  const wrapF=(t,fs,MW)=>{const w=String(t).split(' '),out=[];let cur='';for(const x of w){const c=cur?cur+' '+x:x;if(cur&&tw(c,fs)>MW){out.push(cur);cur=x}else cur=c}if(cur)out.push(cur);return out};
  const l2=x=>`${x.c?x.c+' · ':''}${sgn(x.v)}`;
  pos.forEach(x=>{x._ln={a:wrapF(x.l,fsL,chrono?100:96),b:wrapF(l2(x),fsL,chrono?100:96),fs:fsL,lh:lhL};for(const t of x._ln.a.concat(x._ln.b))lw=Math.max(lw,tw(t,fsL))});
  neg.forEach(x=>{x._ln={a:wrapF(x.l,fsR,96),b:wrapF(l2(x),fsR,96),fs:fsR,lh:lhR};for(const t of x._ln.a.concat(x._ln.b))rw=Math.max(rw,tw(t,fsR))});
  const lay=a=>{let y=0;return a.map(x=>{const nl=x._ln.a.length+x._ln.b.length,h=Math.abs(x.v)*k,sl=Math.max(h,nl*x._ln.lh+1)+2,o={x,h,y,yc:y+sl/2};y+=sl;return o}).concat([{tot:y}])};
  const la=lay(pos),ra=lay(neg),lt=la.pop().tot,rt=ra.pop().tot,bh=P*k,top=8,colH=Math.max(lt,rt,bh,30),H=top+colH+34,bT=top+(colH-bh)/2;
  const vx=Math.min(106-lw-4,150),vx2=neg.length?230+rw+4:200,vw=vx2-vx;let s='',acc=bT;
  const rib=(x0,a0,b0,x1,a1,b1,c,o)=>{const m=(x0+x1)/2;return `<path d="M${x0},${a0} C${m},${a0} ${m},${a1} ${x1},${a1} L${x1},${b1} C${m},${b1} ${m},${b0} ${x0},${b0} Z" style="fill:${c};opacity:${o}"/>`};
  const offL=top+(colH-lt)/2,offR=top+(colH-rt)/2;
  const tlines=(x,X,an,yy,c1,c2)=>{const L1=x._ln.a,L2=x._ln.b,fs=x._ln.fs,lh=x._ln.lh,n=L1.length+L2.length,y0=yy-(n-1)*lh/2+fs*.33;let t='';L1.forEach((q,i)=>t+=`<text x="${X}" y="${y0+i*lh}" text-anchor="${an}" style="fill:${c1};font:600 ${fs}px var(--fbody)">${esc(q)}</text>`);L2.forEach((q,i)=>t+=`<text x="${X}" y="${y0+(L1.length+i)*lh}" text-anchor="${an}" style="fill:${c2};font:800 ${fs}px var(--fnum)">${esc(q)}</text>`);return t};
  la.forEach(o=>{const ny=offL+o.yc-o.h/2,yy=offL+o.yc;s+=tlines(o.x,106,'end',yy,GR?'var(--mute)':'var(--ink)',GR?'var(--mute)':'var(--ink)')+`<rect x="110" y="${ny}" width="4" height="${o.h}" style="fill:${C}"/>`});
  if(chrono){let accB=bT+bh;la.slice().reverse().forEach(o=>{const ny=offL+o.yc-o.h/2;accB-=o.h;s+=rib(114,ny,ny+o.h,168,accB,accB+o.h,C,.28)})}else la.forEach(o=>{const ny=offL+o.yc-o.h/2;s+=rib(114,ny,ny+o.h,168,acc,acc+o.h,C,.28);acc+=o.h});
  s+=`<rect x="168" y="${bT}" width="24" height="${Math.max(bh,1)}" rx="1.5" style="fill:${C}"/>`;
  let accN=bT;ra.forEach(o=>{const ny=offR+o.yc-o.h/2,yy=offR+o.yc;s+=rib(192,accN,accN+o.h,222,ny,ny+o.h,CN,.35)+`<rect x="222" y="${ny}" width="4" height="${o.h}" style="fill:${CN}"/>`+tlines(o.x,230,'start',yy,'var(--mute)',GR?'var(--mute)':'#c0392b');accN+=o.h});
  if(N>0)s+=`<rect x="168.5" y="${bT+.5}" width="23" height="${Math.max(0,N*k-1)}" style="fill:#fff;opacity:.8;stroke:${C};stroke-dasharray:2 1.5;stroke-width:.8"/>`;
  s+=`<text x="192" y="${top+colH+26}" text-anchor="end" style="fill:${C};font:900 22px var(--fnum)">${f1(tot)}</text>`;
  const svg=`<svg viewBox="${vx} 0 ${vw} ${H}" class="chart sflow" style="max-width:${Math.round(vw*1.3)}px;margin:0 auto;display:block">${s}</svg>`;return ret?{svg,H,vw}:svg}
function statList(p,wk){
  const sx=p[7];
  if(!sx)return `<p class="orig">${L('Keine Einzelstats in diesen Daten.','No individual stats in this data.')}</p>`;
  if(!sx.length&&p.pend&&p.pj!=null)return `<p class="orig pendnote">${L(`Spiel noch nicht begonnen – zählt aktuell 0. Projektion: ${f1(p.pj)} Pkt.`,`Game not started yet – counts 0 for now. Projection: ${f1(p.pj)} pts.`)}</p>`;
  if(!sx.length)return `<p class="orig">${PROG&&p[8]!=='fin'?L('Keine Projektion vorhanden.','No projection available.'):L('Keine punkterelevanten Stats in diesem Spiel.','No scoring stats in this game.')}</p>`;
  const rows=sx.slice().sort((a,b)=>Math.abs(b[2])-Math.abs(a[2])).map(([k,v,pt])=>`<li><span>${esc(slab(k))}</span><span class="sv">${v==null?'':cnt(v)}</span><b class="${pt<0?'neg':''}">${sgn(pt)}</b></li>`).join('');
  const sum=sx.reduce((s,x)=>s+x[2],0);
  const w0=wk||(typeof CW==='number'?CW:(D.next&&PROG?D.next.week:null));
  return `${state.look==='silver'?(w0?chronoToggle(p,w0)+statFlow(p)+'</div>':statFlow(p)):''}<ul class="sxl">${rows}<li class="sum"><span>${L('Summe','Total')}</span><span></span><b>${f1(sum)}</b></li></ul>${PROG&&p[8]!=='fin'?`<p class="orig pendnote">${p.pend?L('Spiel noch nicht begonnen – ','Game not started yet – '):''}${L('Projizierte Werte von Sleeper.','Projected values from Sleeper.')}</p>`:''}`;
}
function plist(side){
  const by={};for(const p of (side.pe||side.p))(by[p[2]]=by[p[2]]||[]).push(p);
  const order=[['QB','QB'],['RBTE','RB+TE'],['WR','WR'],['DL','DL'],['LB','LB'],['DB','DB'],['K','K']];
  return `<div><h4>${esc(nm(side.t))}</h4>${order.filter(([g])=>by[g]).map(([g,l])=>`<ul>${by[g].map(p=>`<li class="pli${p.pend&&state.look!=='grid'?' pend':''}"><div class="prow"><button class="pb" aria-expanded="false"><b>${p[8]==='ol'?'':jn(p[0],DEFG[p[2]]?'d':'o')}${esc(p[0])} <i>${p[8]==='ol'?'OL-Boost '+esc(l):esc(l)}${p[4].includes('FLEX')?' · '+esc(p[4]):''}</i>${p[8]==='fin'?` <span class="tag">${p[9]==='live'?'Live':L('Endstand','Final')}</span>`:''}${p[8]!=='ol'&&CW&&byeOf(p[0],CW)?' '+BYET:''}${p[5]?` <span class="inj">${esc(p[5])}</span>`:''}${PROG&&p.length>6&&!p[6]?` <span class="inj">${L('keine Projektion','no projection')}</span>`:''}</b><span>${f1(p[3])} <span class="car">▾</span></span></button>${p[8]==='ol'?'':`<button class="go" data-player="${esc(p[0])}" title="${L('Im Reiter Spieler öffnen','Open in Players tab')}" aria-label="${esc(p[0])}: ${L('im Reiter Spieler öffnen','open in Players tab')}">↗</button>`}</div><div class="sxw" hidden>${statList(p)}</div></li>`).join('')}</ul>`).join('')}</div>`;
}
let PROG=false;
function warn(side){
  if(!PROG)return '';
  const bad=side.p.filter(p=>['Out','IR','Doubtful','Sus','PUP'].includes(p[5])||!p[6]);
  const q=side.p.filter(p=>p[5]==='Questionable');
  return (bad.length?`<div class="inj" title="${esc(bad.map(p=>p[0]+(p[5]?' ('+p[5]+')':L(' (keine Projektion)',' (no projection)'))).join(', '))}">${bad.length} ${L('Starter fällt aus/ohne Projektion','starter(s) out/without projection')}</div>`:'')+(q.length?`<div class="orig">${q.length} ${L('fraglich','questionable')}</div>`:'');
}
// Kopf-Kasten: Übergang Rot→Türkis je Siegchance des linken Teams (5 % … 95 %), nur aus der Wochenprognose (live: Hochrechnung) (sicherer Sieg 75 %, sichere Niederlage 25 %)
// Siegchance des linken Teams (A): abgeschlossen 1/0, live mit Live-Stand + Restprognose, sonst Wochenprognose
// abgeschlossene Woche (auch eine beendete Playoff-Woche, die über futCtx gezeigt wird): Ergebnis statt Prognose
function wkFinal(){return !PROG||!!(D.next&&D.next.final)}
function wOf(g){if(g.w===0||g.w===1||g.w===-1)return g.w;const a=+g.ra.total,b=+g.rb.total;return a>b?0:a<b?1:-1}
function winP(g){let p=.5;try{const sd=(ODDS&&ODDS.sd)||25;p=wkFinal()?(wOf(g)===0?1:wOf(g)===1?0:.5):LIVEW()?winChance(g,g.A.t,true):PHI((g.ra.total-g.rb.total)/(sd*Math.SQRT2))}catch(e){}if(!(p>=0&&p<=1))p=.5;
  return p}
// Verlauf im Kopf bleibt fest bei 50/50; die Siegchance zeigt die schmale Linie darunter
function gradVars(g){return '--gm:50%'}
function winLine(g){const p=winP(g),a=Math.round(p*100),pc=(p*100).toFixed(1);
  if(typeof wpSnapPut==='function')try{wpSnapPut(g,p)}catch(e){}
  const bx=UX3&&typeof wpKey==='function'?wpKey(g):null;if(bx)WPG[bx]=g;
  return `<div class="wpl${bx&&WPX.has(bx)?' open':''}" style="--wp:${pc}%" title="${L('Siegchance','Win probability')}"${bx?` data-wpx="${esc(bx)}" role="button" aria-label="${L('Siegchance im Verlauf zeigen','Show win chance over time')}"`:''}><i></i><b>${a}/${100-a} <em>W%</em>${bx?'<span class="wpchev" aria-hidden="true"></span>':''}</b></div>${bx?wpPanel(g):''}`}

// Verletzungen als Kürzel (Q, D, O, IR …) mit Anzahl statt „x fraglich“
function injAb(side){if(!PROG)return '';const A={Questionable:'Q',Doubtful:'D',Out:'O',IR:'IR',Sus:'SUS',PUP:'PUP'},c={};
  for(const p of side.p){const k=A[p[5]]||(!p[6]?'–':null);if(k)c[k]=(c[k]||0)+1}
  const ks=Object.keys(c);return ks.length?`<div class="hb-inj" title="${esc(side.p.filter(p=>A[p[5]]||!p[6]).map(p=>p[0]+' ('+(p[5]||L('keine Projektion','no projection'))+')').join(', '))}">${ks.map(k=>`<span>${c[k]}<i>${k}</i></span>`).join('')}</div>`:''}
function lineup(X,Y,i){return `<details class="lu"><summary>Starting Lineup</summary>${state.look!=='vice'?`<div class="fields">${i?fieldHTML(X,Y,{swap:1}):fieldHTML(X,Y)}</div>`:`<div class="pl">${plist(X)}</div>`}</details>`}
// R6 (Beta): je Spielzustand eine eigene Hauptzahl – vor Anpfiff Prognose, live Stand + Prognose, danach Ergebnis
function hbState(){if(wkFinal())return 'final';if(LIVEW()&&D.next&&D.next.started)return 'live';return 'pre'}
function hbScore(g,i){const st=hbState(),r=i?g.rb:g.ra,o=i?g.ra:g.rb,mt=i?g.B.t:g.A.t,ot=i?g.A.t:g.B.t;
  if(st==='pre'){let v=r.total,w=o.total;const q=LIVEW()&&typeof rnpOf==='function'?rnpOf(g.A.t,g.B.t):null;if(q){v=rnpTot(q,mt);w=rnpTot(q,ot)}
    return `<div class="score ux-pre${v>w?' win':''}">${f1(v)}</div><div class="ux-lab">${L('Prognose','Projected')}</div>`}
  if(st==='live')return `<div class="score ${r.total>o.total?'win':''}">${f1(r.total)}</div>${liveProjLine(g,i)}`;
  const gw=wOf(g),c=gw===-1?'t':gw===i?'w':'l';return `<div class="score ${gw===i?'win':''}">${f1(r.total)}</div><span class="ux-res ${c}">${c==='t'?L('Unentschieden','Tie'):c==='w'?L('Sieg','Win'):L('Niederlage','Loss')}</span>`}
function hbVs(g){const st=hbState();return `<span class="vs vsb">VS</span><span class="ux-st ${st}">${st==='pre'?L('Vor Anpfiff','Pre-game'):st==='live'?'Live':L('Endstand','Final')}</span>${st==='final'&&g.tie?`<div class="orig">${uxGl('tie','Tiebreak Offense')}</div>`:''}`}
function card(g){
  const {A,B,ra,rb,w}=g;
  const sc=Math.max(10,...[ra,rb].flatMap(r=>r.duels.flatMap(x=>[x.O,x.D])));
  return `<div class="card mu" data-mk="${A.t}-${B.t}" style="${gradVars(g)}">${typeof weekNav==='function'?weekNav():''}${g.lab?`<div class="polab">${esc(g.lab)}</div>`:''}
   <div class="sb hbox"><div class="hb hb-a" data-sol="0" role="button" tabindex="0"><div class="tm">${esc(nm(A.t))}</div>${UX2?hbScore(g,0):`<div class="score ${w===0?'win':''}">${f1(ra.total)}</div>${liveProjLine(g,0)}`}${injAb(A)}<span class="hb-so">Starting Offense ›</span></div>
   <div class="vsc">${UX2?hbVs(g):state.look==='grid'?(PROG?`<span class="vs">${(LIVEW()?'Live':L('Prognose','Forecast'))}</span>`:g.flip?'<span class="flip">Flip</span>':'<span class="vs">vs</span>'):`<span class="vs vsb">VS</span>${PROG?`<span class="vsub">${(LIVEW()?'Live':L('Prognose','Forecast'))}</span>`:g.flip?'<span class="flip">Flip</span>':''}`}${!UX2&&g.tie?'<div class="orig">Tiebreak Offense</div>':''}</div>
   <div class="hb hb-b" data-sol="1" role="button" tabindex="0"><div class="tm">${esc(nm(B.t))}</div>${UX2?hbScore(g,1):`<div class="score ${w===1?'win':''}">${f1(rb.total)}</div>${liveProjLine(g,1)}`}${injAb(B)}<span class="hb-so">‹ Starting Offense</span></div></div>${winLine(g)}
   <div class="drives2">${(FLOWHALF=Math.max(flowHalf(ra,false),flowHalf(rb,true)),FLOWMX=Math.max(flowMax(ra,false),flowMax(rb,true)),UX3MX=Math.max(...[ra,rb].flatMap(r=>r.duels.map(x=>Math.abs(x.direct?x.val:x.ex)))),'')}${drive(ra,A,B,sc,false)}${drive(rb,B,A,sc,true)}${(FLOWHALF=0,FLOWMX=0,UX3MX=0,'')}</div><button class="wfbtn vonly" data-wf="${A.t}-${B.t}">💬 ${L('Wie kam das Ergebnis zustande?','How did this score happen?')}</button></div>`;
}