// Kicker-Chart im Spieltag (silver): kompakter Feldstreifen (Distanz) mit PATs; Antippen klappt ihn 90° nach unten auf
// (Distanz senkrecht, Torstange oben) und die Zeitachse Q1–Q4 schiebt sich auf. Erneutes Antippen klappt zu.
// Distanz und Spielzeit je Kick kommen von ESPN (Play-by-Play); ohne ESPN werden sie aus den Sleeper-Stats geschätzt.
const KEXP=new Set(),KEV={},KEVT={},KREG={};let KCN=0;
const kSc=()=>(D.scoring||(typeof LM!=='undefined'&&LM&&LM.SC))||{};
const kBucket=(d,sc)=>d<20?'0_19':d<30?'20_29':d<40?'30_39':d<50?'40_49':(sc.fgm_50_59!=null||sc.fgmiss_50_59!=null)?(d<60?'50_59':'60p'):'50p';
function kPts(d,good,sc){const b=kBucket(d,sc);
  if(good)return (sc.fgm||0)+(sc['fgm_'+b]||0)+(sc.fgm_yds_over_30||0)*Math.max(0,d-30)+(sc.fgm_yds||0)*d;
  return sc.fgm_yds_over_30?Math.round((-8+0.1*d)*100)/100:(sc.fgmiss||0)+(sc['fgmiss_'+b]||0)}
/** Schätzung aus den Sleeper-Stats (auch für Projektionen mit Bruchzahlen) */
function kFromStats(p){const st={},pt={};(p&&p[7]||[]).forEach(x=>{st[x[0]]=(st[x[0]]||0)+(x[1]||0);pt[x[0]]=(pt[x[0]]||0)+(x[2]||0)});
  const MB={'0_19':18,'20_29':25,'30_39':35,'40_49':45,'50_59':54,'50p':53,'60p':61},ks=[],xp=[];
  const nm=Math.round(st.fgm||0),fromB=[];for(const b in MB){const n=Math.round(st['fgm_'+b]||0);for(let i=0;i<n;i++)fromB.push(MB[b])}
  const avg=30+(st.fgm_yds_over_30||0)/Math.max(1,st.fgm||1),made=nm&&fromB.length===nm?fromB:Array.from({length:nm},()=>avg);
  const mp=Object.keys(pt).filter(k=>k==='fgm'||/^fgm_/.test(k)).reduce((s,k)=>s+pt[k],0);
  made.forEach(d=>ks.push({d:Math.min(66,Math.round(d)),good:1,v:mp/nm}));
  for(const b in MB){const n=Math.round(st['fgmiss_'+b]||0);for(let i=0;i<n;i++)ks.push({d:MB[b],good:0,v:(pt['fgmiss_'+b]||0)/n})}
  {const n=Math.round(st.fgmiss||0);for(let i=0;i<n;i++)ks.push({d:40,good:0,v:(pt.fgmiss||0)/n})}
  const nx=Math.round(st.xpm||0),nxm=Math.round(st.xpmiss||0);
  for(let i=0;i<nx;i++)xp.push({good:1,v:(pt.xpm||0)/nx});for(let i=0;i<nxm;i++)xp.push({good:0,v:(pt.xpmiss||0)/nxm});
  return {ks,xp,timed:false}}
/** Genaue Kicks aus ESPN-Play-by-Play */
function kFromPlays(plays,name,sc){const NC=espnCore(name),ks=[],xp=[];
  for(const p of plays){let t=(p.text||'').trim();while(/^\([^)]*\)\s*/.test(t))t=t.replace(/^\([^)]*\)\s*/,'');if(/No Play/i.test(t))continue;
    const q=(p.period||{}).number||0,clk=(p.clock||{}).displayValue||'',m=clk.match(/(\d+):(\d+)/),rem=m?+m[1]*60+ +m[2]:0,ts=q<=4?(q-1)*900+900-rem:3600+(q-5)*600+600-rem;
    const fg=t.match(new RegExp(NC+'\\s+(\\d+)\\s+(?:yard|Yd) field goal is (GOOD|No Good|BLOCKED)','i'))||t.match(new RegExp(NC+'\\s+(\\d+)\\s+(?:yard|Yd) (Field Goal)(?! is)','i'));
    if(fg){const d=+fg[1],good=/^Field Goal$/i.test(fg[2])||/^GOOD$/i.test(fg[2]);ks.push({d,good:good?1:0,v:kPts(d,good,sc),q,clk,ts,blk:/BLOCKED/i.test(fg[2])});continue}
    if(new RegExp(NC+'\\s+extra point is GOOD','i').test(t))xp.push({good:1,v:sc.xpm||0,q,clk,ts});
    else if(new RegExp(NC+'\\s+extra point is (No Good|BLOCKED)','i').test(t))xp.push({good:0,v:sc.xpmiss||0,q,clk,ts})}
  return {ks,xp,timed:true}}

const kInfo=(k,fg)=>`${fg?`FG ${k.d} yds · ${k.good?L('verwandelt','good'):k.blk?L('geblockt','blocked'):L('verschossen','missed')}`:`PAT · ${k.good?L('verwandelt','good'):L('verschossen','missed')}`}${k.q?` · Q${k.q} ${k.clk}`:''} · ${k.v>0?'+':''}${f1(k.v)}`;
const kBall=(x,y,k,col,ghost,big)=>{const r=Math.max(4,Math.min(big?11:7,(big?4:3)+Math.abs(k.v)*(big?.75:.55))),info=esc(kInfo(k,1));
  if(ghost)return `<g data-kb="${info}"><circle cx="${x}" cy="${y}" r="${r}" style="fill:#9aa0aa;fill-opacity:.35;stroke:#9aa0aa;stroke-dasharray:2 2"/></g>`;
  if(k.good)return `<g data-kb="${info}"><circle cx="${x}" cy="${y}" r="${r}" style="fill:${col}"/></g>`;
  const a=r*.6;return `<g data-kb="${info}"><circle cx="${x}" cy="${y}" r="${r}" style="fill:${col};fill-opacity:.1;stroke:${col};stroke-width:1.5;stroke-dasharray:3 2"/><path d="M${x-a},${y-a} L${x+a},${y+a} M${x+a},${y-a} L${x-a},${y+a}" style="stroke:#c0392b;stroke-width:1.8"/></g>`};
const kPip=(x,y,k,col,ghost)=>`<g data-kb="${esc(kInfo(k,0))}"><circle cx="${x}" cy="${y}" r="5.8" style="${ghost?'fill:#9aa0aa;fill-opacity:.4':k.good?`fill:${col}`:`fill:none;stroke:${col};stroke-width:1.3;stroke-dasharray:2 1.5`}"/></g>`;
const kPost=(x,y,s)=>`<path d="M${x},${y+6*s} L${x},${y} M${x-7*s},${y} L${x+7*s},${y} M${x-7*s},${y} L${x-7*s},${y-9*s} M${x+7*s},${y} L${x+7*s},${y-9*s}" style="fill:none;stroke:#f2c200;stroke-width:2.4;stroke-linecap:round"/>`;

function kickW(me,op,r,flip,kst,pp,anim){
  const kp=(me.pe||me.p||[]).find(p=>p[2]==='K'),pend=!!pp||!!(kp&&FLOWLIVE&&kp.pend),sc=kSc(),w=typeof CW==='number'?CW:null;
  const key=(kp?kp[0]:'K')+'|'+w,dat=(!pend&&KEV[key])||kFromStats(kp);
  const col=pend?'#9aa0aa':(TCOL[state.look]||TCOL.silver)[flip?1:0],K=r.K||0,id='kc'+(KCN++),ek=me.t+'|'+w,ex=KEXP.has(ek);
  KREG[id]={me,op,r,flip,kst,pp,key,w,ek};
  const ocol=(TCOL[state.look]||TCOL.silver)[flip?0:1],st=op.st||0;
  let svg;if(ex){const [g,xG]=kGoal(dat,K,st,col,ocol,pend,id,op,!flip);svg=g+kExp(dat,col,pend,K,kst,op,ocol,st,id,false,xG)}else svg=kComp(dat,col,pend,K,kst,op,!flip,ocol,st,id,false);
  const fresh=KEV[key]&&!(FLOWLIVE&&Date.now()-(KEVT[key]||0)>60000);
  if(UX3&&!ex)return `<button class="kfgw kcw ux3k${anim?' kanim':''}" data-kc="${id}"${fresh||pend?' data-ko="1"':''}>${ux3KRow(dat,col,pend,K,st,op,flip,r,me)}</button>`;
  return `<button class="kfgw kcw${ex?' kex':''}${anim?' kanim':''}" data-kc="${id}"${fresh||pend?' data-ko="1"':''}><span class="tsp">Kicker · ${esc(kName(me))}</span><span class="kfl" style="color:${col}">${f1(r.floor)}</span>${ex?`<span class="kfd">${uxGl('fgd',L('FG je Duell','FG per duel'))}</span>`:''}${svg}<span class="kinfo">${ex?(dat.timed?L('Ball antippen für Details','Tap a ball for details'):L('≈ Distanz geschätzt · Spielzeit folgt mit ESPN','≈ distance estimated · game time via ESPN')):`<i class="ktap">${L('Tippen für mehr','Tap for more')}</i>`}</span></button>`}

/** Seitenbalken: Segment je Kick/PAT (Fehlschüsse als ausgeraubter Teil oben), daneben der Stops-Pfeil, der an der
 *  Oberkante der K-Punkte ansetzt und nach unten zurückzeigt; der überdeckte Teil der K-Punkte ist blasser. */
function kBars(dat,K,st,col,ocol,ghost,x,yT,yB,uid,so){dat=Object.assign({},dat,{pu:so&&so.pu,fd:so&&so.fd});
  const items=(dat.timed?dat.ks.concat(dat.xp).sort((a,b)=>(a.ts||0)-(b.ts||0)):dat.xp.concat(dat.ks.slice().sort((a,b)=>a.d-b.d)));
  const pos=items.filter(k=>k.v>0).reduce((s,k)=>s+k.v,0),neg=items.filter(k=>k.v<0).reduce((s,k)=>s-k.v,0),f=pos-neg>0&&K>0?K/(pos-neg):1;
  const gross=pos*f,ng=neg*f,net=gross-ng,over=Math.max(0,st-net),sc=(yB-yT)/Math.max(.1,Math.max(gross,net+over)),base=yB-over*sc,bw=14,ax=x+bw+3,aw=9;
  const fl=ghost?'#9aa0aa':col,oc=ghost?'#9aa0aa':ocol,netTop=base-net*sc,ovB=Math.min(base,netTop+st*sc);
  let segs='',y=base;
  items.filter(k=>k.v>0).forEach(k=>{const h=k.v*f*sc;y-=h;segs+=`<g data-kb="${esc(kInfo(k,k.d!=null))}"><rect x="${x}" y="${y}" width="${bw}" height="${Math.max(.6,h-1)}" rx="1.5" style="fill:${fl}"/></g>`});
  let o=`<defs><clipPath id="kca${uid}"><rect x="${x-1}" y="${ovB}" width="${bw+2}" height="${yB+20-ovB}"/></clipPath><clipPath id="kcb${uid}"><rect x="${x-1}" y="${netTop}" width="${bw+2}" height="${Math.max(0,ovB-netTop)}"/></clipPath></defs>`;
  o+=`<g clip-path="url(#kca${uid})">${segs}</g><g clip-path="url(#kcb${uid})" style="opacity:.32">${segs}</g>`;
  // Fehlschüsse: hohler Teil oben
  let yn=netTop;items.filter(k=>k.v<0).forEach(k=>{const h=-k.v*f*sc;o+=`<g data-kb="${esc(kInfo(k,k.d!=null))}"><rect x="${x+.5}" y="${yn-h+.5}" width="${bw-1}" height="${Math.max(.5,h-1)}" rx="1.5" style="fill:${fl};fill-opacity:.08;stroke:${fl};stroke-dasharray:2.5 2"/></g>`;yn-=h});
  // Stops-Pfeil
  if(st>0){const yb=netTop+st*sc,ah=Math.min(8,st*sc*.6),ar=`M${ax},${netTop} L${ax+aw},${netTop} L${ax+aw},${yb-ah} L${ax+aw/2},${yb} L${ax},${yb-ah} Z`;
    // ein Segment je erzwungenem Punt (blasser) bzw. 4th-Down-Stop (kräftig), angetippt mit Info
    const u=[],add=(n,w,lab,op2)=>{let r=n;while(r>1e-6){const p=Math.min(1,r);u.push({v:p*w,lab,op:op2,part:p<1});r-=p}};
    if(dat.pu!=null||dat.fd!=null){add(dat.pu||0,STW.pu,L('Erzwungener Punt','Forced punt'),.55);add(dat.fd||0,STW.fd,L('4th-Down-Stop','4th-down stop'),1)}else u.push({v:st,lab:'Stops',op:.9});
    const tot=u.reduce((s,x)=>s+x.v,0)||1;let yy=netTop,ss='';
    u.forEach((x,i)=>{const h=(yb-netTop)*x.v/tot;ss+=`<g data-kb="${esc(`${x.lab}${x.part?L(' (anteilig)',' (partial)'):''} · −${f1(x.v)}`)}"><rect x="${ax-1}" y="${yy}" width="${aw+2}" height="${h}" style="fill:${oc};opacity:${x.op}"/>${i?`<line x1="${ax}" y1="${yy}" x2="${ax+aw}" y2="${yy}" style="stroke:var(--card,#fff);stroke-width:1.2"/>`:''}</g>`;yy+=h});
    o+=`<defs><clipPath id="kcs${uid}"><path d="${ar}"/></clipPath></defs><g clip-path="url(#kcs${uid})">${ss}</g>`}
  if(over>0)o+=`<line x1="${x-3}" y1="${base}" x2="${ax+aw+2}" y2="${base}" style="stroke:var(--mute);stroke-opacity:.6"/>`;
  return o}

/** Kompakt: Feldstreifen, Angriffsrichtung zum Tor, PATs darunter, Balken an der Seite */
function kComp(dat,col,ghost,K,kst,op,fromL,ocol,st,uid,side){
  const W=360,X=x=>fromL?x:W-x,xg=side?246:338,yd=d=>xg-Math.min(66,d)*(side?3.45:4.75),y0=16,y1=52,yc=34;
  let o=`<rect x="${Math.min(X(yd(66)),X(xg))}" y="${y0}" width="${xg-yd(66)}" height="${y1-y0}" rx="4" style="fill:#1d9e75;fill-opacity:.09;stroke:#1d9e75;stroke-opacity:.3"/>`;
  {const a=X(yd(66)),b=X(yd(30));o+=`<rect x="${Math.min(a,b)}" y="${y0}" width="${Math.abs(b-a)}" height="${y1-y0}" style="fill:${col};fill-opacity:.07"/><line x1="${b}" y1="${y0}" x2="${b}" y2="${y1}" style="stroke:${col};stroke-dasharray:3 2"/>`}
  for(let d=10;d<=60;d+=10){const x=X(yd(d));o+=`<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" style="stroke:var(--mute);stroke-opacity:.25"/><text x="${x}" y="${y1+10}" text-anchor="middle" style="fill:var(--mute);font:700 ${UX2?11:8.5}px var(--fnum)">${d}</text>`}
  o+=kPost(X(xg),yc+4,1);
  const ks=dat.ks.slice().sort((a,b)=>a.d-b.d);let last=-99,alt=0;
  ks.forEach(k=>{const x=X(yd(k.d));alt=Math.abs(x-last)<12?alt+1:0;last=x;o+=kBall(x,yc+(alt?(alt%2?-9:9):0),k,col,ghost)});
  {const yp=y1+21;o+=`<text x="${X(xg)}" y="${yp+3}" text-anchor="${fromL?'end':'start'}" style="fill:var(--mute);font:800 ${UX2?11:8.5}px var(--fbody)">PAT</text>`;
    dat.xp.forEach((k,i)=>{o+=kPip(X(xg-30-i*13),yp,k,col,ghost)})}
  if(!side){const far=yd(66),res=K-st,fr=K>0?Math.max(0,Math.min(1,res/K)):0,xb=far+(xg-far)*fr,cK=ghost?'#9aa0aa':col,cS=ghost?'#9aa0aa':ocol;
    o+=`<line x1="${X(far)}" y1="${y0}" x2="${X(xb)}" y2="${y0}" style="stroke:${cK};stroke-width:3.5"/>`+(st>0?`<line x1="${X(xb)}" y1="${y0}" x2="${X(xg)}" y2="${y0}" style="stroke:${cS};stroke-width:3.5"/>`:'');
    o+=`<circle cx="${X(xb)}" cy="${y0}" r="4" style="fill:#f2c200;stroke:var(--card,#fff);stroke-width:1"/>`+kTx(X(xb),y0-6,f1(res),'middle',res<0?'#c0392b':cK,900,UX2?12:9.5);
    return `<svg viewBox="0 0 ${W} 80" class="chart kcomp">${o}</svg>`}
  const bx=fromL?262:W-262-26;o+=kBars(dat,K,st,col,ocol,ghost,bx,4,66,uid,op);
  const tx=X(W-2),ta=fromL?'end':'start';
  o+=`<text x="${tx}" y="${y0+10}" text-anchor="${ta}" style="fill:${col};font:900 15px var(--fnum)">K ${f1(K)}</text><text x="${tx}" y="${y0+25}" text-anchor="${ta}" style="fill:var(--mute);font:800 9px var(--fbody)">Stops ${kst} · ${esc(op.def||'–')}</text>${kStopTxt(op,tx,y0+37,ta)}`;
  return `<svg viewBox="0 0 ${W} 72" class="chart kcomp">${o}</svg>`}

/** Aufgeklappt: Distanz senkrecht (Tor oben), Zeit waagerecht Q1–Q4 (OT bei Bedarf), PAT-Spur unten, Balken rechts */
function kExp(dat,col,ghost,K,kst,op,ocol,st,uid,side,xG){
  const W=360,top=xG!=null?4:24,yd=d=>top+Math.min(66,d)*3.5,yB=yd(66),xa=30,xb=side?282:350,nq=Math.max(4,...dat.ks.concat(dat.xp).map(k=>k.q||0)),Tm=3600+(nq-4)*600,xt=s=>xa+(xb-xa)*Math.max(0,Math.min(1,s/Tm)),H=yB+44;
  let o=`<rect x="${xa}" y="${top}" width="${xb-xa}" height="${yB-top}" rx="4" style="fill:#1d9e75;fill-opacity:.09;stroke:#1d9e75;stroke-opacity:.3"/><rect x="${xa}" y="${yd(30)}" width="${xb-xa}" height="${yB-yd(30)}" style="fill:${col};fill-opacity:.07"/><line x1="${xa}" y1="${yd(30)}" x2="${xb}" y2="${yd(30)}" style="stroke:${col};stroke-dasharray:4 3"/><text x="${xa+4}" y="${yd(30)-4}" style="fill:${col};font:800 8.5px var(--fbody)">30 yds · Bonus</text>`;
  for(let d=10;d<=60;d+=10)o+=`<line x1="${xa}" y1="${yd(d)}" x2="${xb}" y2="${yd(d)}" style="stroke:var(--mute);stroke-opacity:.22"/><text x="${xa-5}" y="${yd(d)+3}" text-anchor="end" style="fill:var(--mute);font:700 8.5px var(--fnum)">${d}</text>`;
  o+=xG!=null?`<line x1="${xG}" y1="0" x2="${xG}" y2="${top+6}" style="stroke:#f2c200;stroke-width:2.6;stroke-linecap:round"/>`:kPost((xa+xb)/2,top-2,1.5);
  let g='';
  if(dat.timed){for(let q=1;q<=nq;q++){const s0=q<=4?(q-1)*900:3600+(q-5)*600,s1=q<=4?q*900:s0+600;if(q>1)g+=`<line x1="${xt(s0)}" y1="${top}" x2="${xt(s0)}" y2="${yB+18}" style="stroke:var(--mute);stroke-opacity:.3"/>`;g+=`<text x="${(xt(s0)+xt(s1))/2}" y="${yB+36}" text-anchor="middle" style="fill:var(--mute);font:800 9px var(--fbody)">${q<=4?'Q'+q:'OT'}</text>`}}
  const ks=dat.timed?dat.ks:dat.ks.slice().sort((a,b)=>a.d-b.d),n=ks.length;
  ks.forEach((k,i)=>{const x=dat.timed?xt(k.ts):xa+(xb-xa)*(i+1)/(n+1),y=yd(k.d);g+=kBall(x,y,k,col,ghost,1);g+=`<text x="${x+13}" y="${y+4}" style="fill:${k.v<0?'#c0392b':'var(--ink)'};font:800 10px var(--fnum);pointer-events:none">${f1(k.v)}</text>`});
  g+=`<text x="${xa-5}" y="${yB+20}" text-anchor="end" style="fill:var(--mute);font:800 8.5px var(--fbody)">PAT</text>`;
  dat.xp.forEach((k,i)=>{g+=kPip(dat.timed?xt(k.ts):xa+9+i*13,yB+17,k,col,ghost)});
  o+=`<g class="kti">${g}</g>`;
  if(!side)return `<svg viewBox="0 0 ${W} ${H}" class="chart kx">${o}</svg>`;
  o+=kBars(dat,K,st,col,ocol,ghost,312,top+60,yB,uid,op);
  o+=`<text x="${W-4}" y="${top+6}" text-anchor="end" style="fill:${col};font:900 15px var(--fnum)">K ${f1(K)}</text><text x="${W-4}" y="${top+21}" text-anchor="end" style="fill:var(--mute);font:800 9px var(--fbody)">Stops ${kst}</text><text x="${W-4}" y="${top+33}" text-anchor="end" style="fill:var(--mute);font:600 8.5px var(--fbody)">DEF ${esc(op.def||'–')}</text>${kStopTxt(op,W-4,top+45,'end')}`;
  return `<svg viewBox="0 0 ${W} ${H}" class="chart kx">${o}</svg>`}

const kStopTxt=(op,x,y,ta)=>op.pu==null&&op.fd==null?'':`<text x="${x}" y="${y}" text-anchor="${ta}" style="fill:var(--mute);font:700 8.5px var(--fbody)">P ${cnt(op.pu||0)} · 4th ${cnt(op.fd||0)}</text>`;
/** Gemeinsame Teile der drei Varianten: Segmente der K-Punkte (auf Sleeper-K skaliert) und der Stops */
function kParts(dat,K,st,op){
  const items=(dat.timed?dat.ks.concat(dat.xp).sort((a,b)=>(a.ts||0)-(b.ts||0)):dat.xp.concat(dat.ks.slice().sort((a,b)=>a.d-b.d)));
  const pos=items.filter(k=>k.v>0).reduce((s,k)=>s+k.v,0),neg=items.filter(k=>k.v<0).reduce((s,k)=>s-k.v,0),f=pos-neg>0&&K>0?K/(pos-neg):1;
  const P=items.filter(k=>k.v>0).map(k=>({v:k.v*f,info:kInfo(k,k.d!=null)})),N=items.filter(k=>k.v<0).map(k=>({v:-k.v*f,info:kInfo(k,k.d!=null)}));
  const U=[],add=(n,w,lab,o2)=>{let r=n;while(r>1e-6){const p=Math.min(1,r);U.push({v:p*w,info:`${lab}${p<1?L(' (anteilig)',' (partial)'):''} · −${f1(p*w)}`,op:o2});r-=p}};
  if(op&&(op.pu!=null||op.fd!=null)){add(op.pu||0,STW.pu,L('Erzwungener Punt','Forced punt'),.55);add(op.fd||0,STW.fd,L('4th-Down-Stop','4th-down stop'),1)}else if(st>0)U.push({v:st,info:'Stops · −'+f1(st),op:.9});
  const gross=pos*f,net=K,res=K-st;return {P,N,U,gross,net,res}}
const kTx=(x,y,s,anc,fill,fw,fs)=>`<text x="${x}" y="${y}" text-anchor="${anc||'start'}" style="fill:${fill||'var(--mute)'};font:${fw||800} ${fs||9}px var(--fbody);pointer-events:none">${s}</text>`;
// waagerechte Segmentreihe von x0 nach rechts (dir=1) bzw. links (dir=-1)
function kRow(list,x0,y,h,s,dir,fill,pale){let o='',x=x0;list.forEach((u,i)=>{const w=u.v*s,xa=dir>0?x:x-w;o+=`<g data-kb="${esc(u.info)}"><rect x="${xa}" y="${y}" width="${Math.max(.6,w-(i<list.length-1?1:0))}" height="${h}" rx="1.5" style="fill:${fill};opacity:${u.op!=null?u.op:1}${pale?';opacity:.3':''}"/></g>`;x+=dir*w});return o}
/** Torlinie (nur aufgeklappt): K läuft von 0 aufs Tor zu, der segmentierte Stops-Pfeil zieht zurück. Das Tor steht dort, wo
 *  K − Stops ankommt (nie unter 0); sein Pfosten läuft bis ins Feld darunter und ist zugleich das Tor des Kick-Charts.
 *  Liefert [svg, x des Tors]. */
const kNum=v=>Math.abs(v-Math.round(v))<.005?String(Math.round(v)):f1(v);
function kGoal(dat,K,st,col,ocol,ghost,uid,op,fromL){
  // Angriffsrichtung: das rechte Team läuft gespiegelt (Spiegelachse = Feldmitte, damit es bündig bleibt)
  const M=x=>fromL===false?380-x:x,A=a=>fromL===false?(a==='end'?'start':a==='start'?'end':a):a;let tx='';const T=(x,y,s2,an,fi,fw,fs)=>{tx+=kTx(M(x),y,s2,A(an),fi,fw,fs);return ''};
  const c=ghost?'#9aa0aa':col,oc=ghost?'#9aa0aa':ocol,R=kParts(dat,K,st,op),W=360,neg=R.res<0,bh=12,yK=14,yS=yK+bh+4;
  const over=Math.max(0,-R.res),s=(350-30)/Math.max(.1,R.gross+over),x0=30+over*s,xN=x0+R.net*s,xR=x0+R.res*s,xG=Math.max(x0,xR),xe=xN-st*s;
  const two=op&&(op.pu!=null||op.fd!=null),dn=op&&op.def?op.def+' ':'',l1=`${dn}−${kNum(st)} Stops`,l2=two?`P ${cnt(op.pu||0)} · 4th ${cnt(op.fd||0)}`:'',one=two?`${l1} · ${l2}`:l1;
  const fits=one.length*4.7<=Math.max(st*s,0)+16,yT=yS+bh+8.5;
  // Stops-Text in der Pfeilzeile (hinter dem Pfeil, sonst vor der Spitze), sonst darunter ein-/zweizeilig rechtsbündig, sonst linksbündig rechts vom Tor, sonst einzeilig über das Tor
  let KM=null;if(UX3&&st>0){const wt=t=>tw(t,8.5)*1.1,FR=356,pd=4,w1=wt(one),w2=Math.max(wt(l1),two?wt(l2):0);
    KM=xN+pd+w1<=FR?'b':xe-pd-w1>=xG+10?'f':xN-w1>=xG+pd?'r1':two&&xN-w2>=xG+pd?'r2':xG+pd+w1<=FR?'l1':two&&xG+pd+w2<=FR?'l2':'o'}
  const H=KM?(KM==='b'||KM==='f'?yS+bh+6:KM==='r2'||KM==='l2'?yT+18:yT+8):fits||!two?yT+8:yT+18;
  let o=`<line x1="${x0}" y1="12" x2="${x0}" y2="${yS+bh+2}" style="stroke:var(--mute);stroke-opacity:.35;stroke-dasharray:2 2"/>${neg||xG<64?'':T(x0-4,10,'0','end')}`;
  const segs=kRow(R.P,x0,yK,bh,s,1,c);
  o+=`<defs><clipPath id="kva${uid}"><rect x="0" y="0" width="${xG}" height="${yS}"/></clipPath><clipPath id="kvb${uid}"><rect x="${xG}" y="0" width="${Math.max(0,xN-xG)}" height="${yS}"/></clipPath></defs><clipPath id="kvk${uid}"><path d="M${x0},${yK} L${xN-Math.min(8,R.net*s*.5)},${yK} L${xN},${yK+bh/2} L${xN-Math.min(8,R.net*s*.5)},${yK+bh} L${x0},${yK+bh} Z"/></clipPath><g clip-path="url(#kvk${uid})"><g clip-path="url(#kva${uid})">${segs}</g><g clip-path="url(#kvb${uid})" style="opacity:.3">${segs}</g></g>`;
  let xn=xN;R.N.forEach(u=>{const w=u.v*s;o+=`<g data-kb="${esc(u.info)}"><rect x="${xn+.5}" y="${yK+.5}" width="${Math.max(.5,w-1)}" height="${bh-1}" rx="1.5" style="fill:${c};fill-opacity:.08;stroke:${c};stroke-dasharray:2.5 2"/></g>`;xn+=w});
  // Stops-Pfeil in Segmenten, gleich hoch wie der K-Balken
  if(st>0){const ah=Math.min(8,st*s*.5),ym=yS+bh/2;let sep='',x=xN;R.U.forEach((u,i)=>{x-=u.v*s;if(i<R.U.length-1)sep+=`<line x1="${x}" y1="${yS}" x2="${x}" y2="${yS+bh}" style="stroke:var(--card,#fff);stroke-width:1.3"/>`});
    o+=`<defs><clipPath id="kvs${uid}"><path d="M${xN},${yS} L${xN},${yS+bh} L${xe+ah},${yS+bh} L${xe},${ym} L${xe+ah},${yS} Z"/></clipPath></defs><g clip-path="url(#kvs${uid})">${kRow(R.U,xN,yS,bh,s,-1,oc)}${sep}</g>`;
    // Beschriftung rechtsbündig mit dem Pfeil, immer in der Farbe der stoppenden DEF
    const tc=ocol;if(KM){const lx=xG+4;o+=KM==='b'?T(xN+4,yS+bh-2.5,one,'start',tc,800,8.5):KM==='f'?T(xe-4,yS+bh-2.5,one,'end',tc,800,8.5):KM==='r1'||KM==='o'?T(xN,yT,one,'end',tc,800,8.5):KM==='r2'?T(xN,yT,l1,'end',tc,800,8.5)+T(xN,yT+10,l2,'end',tc,700,8.5):KM==='l1'?T(lx,yT,one,'start',tc,800,8.5):T(lx,yT,l1,'start',tc,800,8.5)+T(lx,yT+10,l2,'start',tc,700,8.5)}else o+=fits||!two?T(xN,yT,one,'end',tc,800,8.5):T(xN,yT,l1,'end',tc,800,8.5)+T(xN,yT+10,l2,'end',tc,700,8.5)}
  // K-Wert möglichst in derselben Zeile hinter der Pfeilspitze (hinter evtl. Fehlschuss-Kästchen); sonst wie bisher darüber
  {const kl=`K ${f1(K)}`,kw=tw(kl,10)*1.1,kx=Math.max(xn,xN)+4,kx2=neg?Math.max(kx,xG+10):xG<64?Math.max(kx,xG+12+tw(f1(R.res),11)*1.1+6):kx;if(UX3&&kx2+kw<=356&&(kx2>=xG+10||kx2+kw<=xG-10))T(kx2,yK+bh-2,kl,'start',c,900,10);else if(UX3&&neg&&xG-10-kw>=0)T(xG-10,yK+bh-2,kl,'end',c,900,10);else{const hit=UX3&&xN-kw<xG+10&&xN>xG-10;if(hit&&xG-10-kw>=0)T(xG-10,10,kl,'end',c,900,10);else if(hit&&xG+10+kw<=356)T(xG+10,10,kl,'start',c,900,10);else T(xN,10,kl,'end',c,900,10)}}
  const sl=f1(R.res);o+=neg?T(xG-12,11,sl,'end','#c0392b',900,11):xG<64?T(xG+12,11,sl,'start',c,900,11):T(xG-6,yS+bh-1,sl,'end',c,900,11);
  o+=`<path d="M${xG},${H} L${xG},22 M${xG-8},22 L${xG+8},22 M${xG-8},22 L${xG-8},4 M${xG+8},22 L${xG+8},4" style="fill:none;stroke:#f2c200;stroke-width:2.6;stroke-linecap:round"/>`;
  return [`<svg viewBox="0 0 ${W} ${H}" class="chart kvar"><g${fromL===false?' transform="translate(380,0) scale(-1,1)"':''}>${o}</g>${tx}</svg>`,M(xG)]}

function kToggle(el,ball,kv){const o=KREG[el.dataset.kc];if(!o)return;
  if(ball){const inf=el.querySelector('.kinfo');if(inf)inf.textContent=ball.dataset.kb;el.querySelectorAll('[data-kb].on').forEach(b=>b.classList.remove('on'));ball.classList.add('on');return}
  const open=!KEXP.has(o.ek);
  const swap=()=>{if(open)KEXP.add(o.ek);else KEXP.delete(o.ek);const t=document.createElement('div');t.innerHTML=kickW(o.me,o.op,o.r,o.flip,o.kst,o.pp,open);const n=t.firstElementChild;if(n&&el.isConnected)el.replaceWith(n)};
  if(open)swap();else{el.classList.add('kclose');setTimeout(swap,260)}}

// ESPN: genaue Distanz und Spielzeit nachladen und das Widget neu zeichnen
async function kickEspn(){if(window.claude&&window.claude.use)return;
  for(const el of [...document.querySelectorAll('.kcw[data-kc]:not([data-ko])')]){el.dataset.ko=1;const o=KREG[el.dataset.kc];if(!o||o.w==null||o.pp)continue;
    const kp=(o.me.pe||o.me.p||[]).find(p=>p[2]==='K');if(!kp||kp.pend)continue;
    try{if(!(o.key in KEV)||(FLOWLIVE&&Date.now()-(KEVT[o.key]||0)>60000)){KEVT[o.key]=Date.now();const tm=awTeam(kp[0]);if(!tm)continue;if(!(o.key in KEV))KEV[o.key]=null;const res=kFromPlays(await espnPlays(tm,o.w),kp[0],kSc());KEV[o.key]=res.ks.length||res.xp.length?res:null}
      if(KEV[o.key]&&el.isConnected){const t=document.createElement('div');t.innerHTML=kickW(o.me,o.op,o.r,o.flip,o.kst,o.pp);const n=t.firstElementChild;n.dataset.ko=1;el.replaceWith(n)}}catch(e){KEV[o.key]=null}}}
// einheitliche Größe der Punkteanzeigen im Drive: gleiche Pixelgröße wie das Duell-Ergebnis (19 Einheiten im Flow-SVG)
function kDfs(){document.querySelectorAll('.card.mu').forEach(c=>{const s=c.querySelector('.flow svg');if(!s||!s.viewBox||!s.viewBox.baseVal||!s.viewBox.baseVal.width)return;const k=s.getBoundingClientRect().width/s.viewBox.baseVal.width;if(k>0){const v=(19*k).toFixed(1)+'px';if(c.style.getPropertyValue('--dfs')!==v)c.style.setProperty('--dfs',v)}})}
window.addEventListener('resize',()=>setTimeout(kDfs,50));
new MutationObserver(()=>{clearTimeout(kickEspn._t);kickEspn._t=setTimeout(()=>{kDfs();kickEspn()},120)}).observe(document.documentElement,{childList:true,subtree:true});
