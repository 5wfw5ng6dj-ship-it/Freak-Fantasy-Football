// Kicker-Chart im Spieltag (silver): kompakter Feldstreifen (Distanz) mit PATs; Antippen klappt ihn 90° nach unten auf
// (Distanz senkrecht, Torstange oben) und die Zeitachse Q1–Q4 schiebt sich auf. Erneutes Antippen klappt zu.
// Distanz und Spielzeit je Kick kommen von ESPN (Play-by-Play); ohne ESPN werden sie aus den Sleeper-Stats geschätzt.
const KEXP=new Set(),KEV={},KEVT={},KREG={};let KCN=0,KV=(()=>{try{return localStorage.getItem('fffKV')||'A'}catch(e){return 'A'}})();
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
const kPip=(x,y,k,col,ghost)=>`<g data-kb="${esc(kInfo(k,0))}"><circle cx="${x}" cy="${y}" r="5" style="${ghost?'fill:#9aa0aa;fill-opacity:.4':k.good?`fill:${col}`:`fill:none;stroke:${col};stroke-width:1.3;stroke-dasharray:2 1.5`}"/></g>`;
const kPost=(x,y,s)=>`<path d="M${x},${y+6*s} L${x},${y} M${x-7*s},${y} L${x+7*s},${y} M${x-7*s},${y} L${x-7*s},${y-9*s} M${x+7*s},${y} L${x+7*s},${y-9*s}" style="fill:none;stroke:#f2c200;stroke-width:2.4;stroke-linecap:round"/>`;

function kickW(me,op,r,flip,kst,pp,anim){
  const kp=(me.pe||me.p||[]).find(p=>p[2]==='K'),pend=!!pp||!!(kp&&FLOWLIVE&&kp.pend),sc=kSc(),w=typeof CW==='number'?CW:null;
  const key=(kp?kp[0]:'K')+'|'+w,dat=(!pend&&KEV[key])||kFromStats(kp);
  const col=pend?'#9aa0aa':(TCOL[state.look]||TCOL.silver)[flip?1:0],K=r.K||0,id='kc'+(KCN++),ek=me.t+'|'+w,ex=KEXP.has(ek);
  KREG[id]={me,op,r,flip,kst,pp,key,w,ek};
  const ocol=(TCOL[state.look]||TCOL.silver)[flip?0:1],st=op.st||0,side=KV==='S',nd=(r.duels&&r.duels.length)||3,svg=(side?'':kVar(KV,dat,K,st,col,ocol,pend,id,op,kst,!flip,ex,r.floor,nd))+(ex?kExp(dat,col,pend,K,kst,op,ocol,st,id,side):kComp(dat,col,pend,K,kst,op,!flip,ocol,st,id,side));
  const fresh=KEV[key]&&!(FLOWLIVE&&Date.now()-(KEVT[key]||0)>60000);
  return `<button class="kfgw kcw${ex?' kex':''}${anim?' kanim':''}" data-kc="${id}"${fresh||pend?' data-ko="1"':''}><span class="tsp">Kicker · ${esc(kName(me))}</span><span class="kfl" style="color:${col}">${L('FG je Duell','FG per duel')} ${f1(r.floor)}</span>${svg}${ex?`<span class="kvs">${[['A',L('Torlinie','Goal line')],['B',L('Rechnung','Equation')],['C',L('Tacho','Gauge')],['S',L('Seite','Side')]].map(([k,l])=>`<span role="button" data-kv="${k}" class="${KV===k?'on':''}">${k} · ${l}</span>`).join('')}</span>`:''}<span class="kinfo">${ex?(dat.timed?L('Ball antippen für Details','Tap a ball for details'):L('≈ Distanz geschätzt · Spielzeit folgt mit ESPN','≈ distance estimated · game time via ESPN')):''}</span></button>`}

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
  const W=360,X=x=>fromL?x:W-x,xg=side?246:338,yd=d=>xg-Math.min(66,d)*(side?3.45:4.75),y0=8,y1=44,yc=26;
  let o=`<rect x="${Math.min(X(yd(66)),X(xg))}" y="${y0}" width="${xg-yd(66)}" height="${y1-y0}" rx="4" style="fill:#1d9e75;fill-opacity:.09;stroke:#1d9e75;stroke-opacity:.3"/>`;
  {const a=X(yd(66)),b=X(yd(30));o+=`<rect x="${Math.min(a,b)}" y="${y0}" width="${Math.abs(b-a)}" height="${y1-y0}" style="fill:${col};fill-opacity:.07"/><line x1="${b}" y1="${y0}" x2="${b}" y2="${y1}" style="stroke:${col};stroke-dasharray:3 2"/>`}
  for(let d=10;d<=60;d+=10){const x=X(yd(d));o+=`<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" style="stroke:var(--mute);stroke-opacity:.25"/><text x="${x}" y="${y1+10}" text-anchor="middle" style="fill:var(--mute);font:700 8.5px var(--fnum)">${d}</text>`}
  o+=kPost(X(xg),yc+4,1);
  const ks=dat.ks.slice().sort((a,b)=>a.d-b.d);let last=-99,alt=0;
  ks.forEach(k=>{const x=X(yd(k.d));alt=Math.abs(x-last)<12?alt+1:0;last=x;o+=kBall(x,yc+(alt?(alt%2?-9:9):0),k,col,ghost)});
  {const yp=y1+21;o+=`<text x="${X(xg)}" y="${yp+3}" text-anchor="${fromL?'end':'start'}" style="fill:var(--mute);font:800 8.5px var(--fbody)">PAT</text>`;
    dat.xp.forEach((k,i)=>{o+=kPip(X(xg-30-i*13),yp,k,col,ghost)})}
  if(!side)return `<svg viewBox="0 0 ${W} 72" class="chart kcomp">${o}</svg>`;
  const bx=fromL?262:W-262-26;o+=kBars(dat,K,st,col,ocol,ghost,bx,4,66,uid,op);
  const tx=X(W-2),ta=fromL?'end':'start';
  o+=`<text x="${tx}" y="${y0+10}" text-anchor="${ta}" style="fill:${col};font:900 15px var(--fnum)">K ${f1(K)}</text><text x="${tx}" y="${y0+25}" text-anchor="${ta}" style="fill:var(--mute);font:800 9px var(--fbody)">Stops ${kst} · ${esc(op.def||'–')}</text>${kStopTxt(op,tx,y0+37,ta)}`;
  return `<svg viewBox="0 0 ${W} 72" class="chart kcomp">${o}</svg>`}

/** Aufgeklappt: Distanz senkrecht (Tor oben), Zeit waagerecht Q1–Q4 (OT bei Bedarf), PAT-Spur unten, Balken rechts */
function kExp(dat,col,ghost,K,kst,op,ocol,st,uid,side){
  const W=360,top=24,yd=d=>top+Math.min(66,d)*3.5,yB=yd(66),xa=30,xb=side?282:350,nq=Math.max(4,...dat.ks.concat(dat.xp).map(k=>k.q||0)),Tm=3600+(nq-4)*600,xt=s=>xa+(xb-xa)*Math.max(0,Math.min(1,s/Tm)),H=yB+44;
  let o=`<rect x="${xa}" y="${top}" width="${xb-xa}" height="${yB-top}" rx="4" style="fill:#1d9e75;fill-opacity:.09;stroke:#1d9e75;stroke-opacity:.3"/><rect x="${xa}" y="${yd(30)}" width="${xb-xa}" height="${yB-yd(30)}" style="fill:${col};fill-opacity:.07"/><line x1="${xa}" y1="${yd(30)}" x2="${xb}" y2="${yd(30)}" style="stroke:${col};stroke-dasharray:4 3"/><text x="${xa+4}" y="${yd(30)-4}" style="fill:${col};font:800 8.5px var(--fbody)">30 yds · Bonus</text>`;
  for(let d=10;d<=60;d+=10)o+=`<line x1="${xa}" y1="${yd(d)}" x2="${xb}" y2="${yd(d)}" style="stroke:var(--mute);stroke-opacity:.22"/><text x="${xa-5}" y="${yd(d)+3}" text-anchor="end" style="fill:var(--mute);font:700 8.5px var(--fnum)">${d}</text>`;
  o+=kPost((xa+xb)/2,top-2,1.5);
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
function kVar(v,dat,K,st,col,ocol,ghost,uid,op,kst,fromL,ex,fl,nd){
  const c=ghost?'#9aa0aa':col,oc=ghost?'#9aa0aa':ocol,R=kParts(dat,K,st,op),W=360,stl=op&&(op.pu!=null||op.fd!=null)?` · P ${cnt(op.pu||0)} · 4th ${cnt(op.fd||0)}`:'',neg=R.res<0;
  const rq=`${f1(Math.max(0,R.res))} ÷ ${nd} = ${f1(fl||0)}`;
  if(v==='A'){// Torlinie: K läuft aufs Tor zu, der Stops-Pfeil zieht zurück; das Tor steht dort, wo K − Stops ankommt (nie unter 0)
    const over=Math.max(0,-R.res),s=(W-40)/Math.max(.1,R.gross+over),x0=20+over*s,xN=x0+R.net*s,xR=x0+R.res*s,xG=Math.max(x0,xR),H=66;
    let o=`<line x1="${x0}" y1="12" x2="${x0}" y2="46" style="stroke:var(--mute);stroke-opacity:.35;stroke-dasharray:2 2"/>${kTx(x0-4,10,'0','end')}`;
    const segs=kRow(R.P,x0,14,13,s,1,c);
    o+=`<defs><clipPath id="kva${uid}"><rect x="0" y="0" width="${xG}" height="40"/></clipPath><clipPath id="kvb${uid}"><rect x="${xG}" y="0" width="${Math.max(0,xN-xG)}" height="40"/></clipPath></defs><g clip-path="url(#kva${uid})">${segs}</g><g clip-path="url(#kvb${uid})" style="opacity:.3">${segs}</g>`;
    let xn=xN;R.N.forEach(u=>{const w=u.v*s;o+=`<g data-kb="${esc(u.info)}"><rect x="${xn+.5}" y="14.5" width="${Math.max(.5,w-1)}" height="12" rx="1.5" style="fill:${c};fill-opacity:.08;stroke:${c};stroke-dasharray:2.5 2"/></g>`;xn+=w});
    const xe=xN-st*s;
    if(st>0){const ah=Math.min(8,st*s*.5);o+=`<defs><clipPath id="kvs${uid}"><path d="M${xN},31 L${xN},41 L${xe+ah},41 L${xe},36 L${xe+ah},31 Z"/></clipPath></defs><g clip-path="url(#kvs${uid})">${kRow(R.U,xN,31,10,s,-1,oc)}</g>`;
      o+=kTx(4,60,`−${f1(st)} Stops${stl}`,'start',oc,800,8.5)}
    o+=kTx(Math.min(W-30,xN),10,`K ${f1(K)}`,'middle',c,900,10);
    const gx=xG;o+=`<path d="M${gx},46 L${gx},22 M${gx-8},22 L${gx+8},22 M${gx-8},22 L${gx-8},5 M${gx+8},22 L${gx+8},5" style="fill:none;stroke:#f2c200;stroke-width:2.6;stroke-linecap:round"/>`;
    o+=kTx(W-4,60,`K − Stops = ${rq}`,'end',neg?'#c0392b':c,900,10);
    return `<svg viewBox="0 0 ${W} ${H}" class="chart kvar">${o}</svg>`}
  if(v==='B'){// Rechnung: K − Stops = FG je Duell, drei Zeilen auf gemeinsamer Skala
    const over=Math.max(0,-R.res),lx=64,rx=252,s=(rx-lx)/Math.max(.1,R.gross+over),x0=lx+over*s,xN=x0+R.net*s,xR=x0+R.res*s,H=66;
    let o=`<line x1="${x0}" y1="2" x2="${x0}" y2="62" style="stroke:var(--mute);stroke-opacity:.35;stroke-dasharray:2 2"/>`;
    o+=kTx(lx-6,14,'K','end',c,900,10)+`<defs><clipPath id="kvk${uid}"><rect x="0" y="0" width="${xN}" height="20"/></clipPath></defs><g clip-path="url(#kvk${uid})">${kRow(R.P,x0,5,12,s,1,c)}</g>`;
    let xn=xN;R.N.forEach(u=>{const w=u.v*s;o+=`<g data-kb="${esc(u.info)}"><rect x="${xn+.5}" y="5.5" width="${Math.max(.5,w-1)}" height="11" rx="1.5" style="fill:${c};fill-opacity:.08;stroke:${c};stroke-dasharray:2.5 2"/></g>`;xn+=w});
    o+=kTx(rx+6,14,f1(K),'start',c,900,11);
    o+=kTx(lx-6,35,'− Stops','end',oc,900,9.5);
    if(st>0){const xe=xN-st*s,ah=Math.min(7,st*s*.5);o+=`<line x1="${xN}" y1="17" x2="${xN}" y2="26" style="stroke:var(--mute);stroke-dasharray:2 2"/><defs><clipPath id="kvs${uid}"><path d="M${xN},26 L${xN},38 L${xe+ah},38 L${xe},32 L${xe+ah},26 Z"/></clipPath></defs><g clip-path="url(#kvs${uid})">${kRow(R.U,xN,26,12,s,-1,oc)}</g>`}
    o+=kTx(rx+6,35,`−${f1(st)}${stl}`,'start',oc,800,8.5);
    o+=`<line x1="${lx-50}" y1="44" x2="${W-4}" y2="44" style="stroke:var(--mute);stroke-opacity:.5"/>`;
    o+=kTx(lx-6,59,'=','end',neg?'#c0392b':c,900,11);
    if(R.res>0)o+=`<rect x="${x0}" y="49" width="${R.res*s}" height="12" rx="2" style="fill:${c}"/>`;else if(R.res<0)o+=`<rect x="${xR}" y="49" width="${x0-xR}" height="12" rx="2" style="fill:#c0392b;fill-opacity:.12;stroke:#c0392b;stroke-dasharray:3 2"/>`;
    o+=kTx(rx+6,59,`${f1(R.res)}`,'start',neg?'#c0392b':c,900,11)+kTx(W-4,59,`÷ ${nd} = ${f1(fl||0)}`,'end',neg?'#c0392b':c,800,9);
    return `<svg viewBox="0 0 ${W} ${H}" class="chart kvar">${o}</svg>`}
  // C · Tacho: äußerer Bogen = K-Segmente (über K − Stops blass), innerer Bogen = Stops zurück, gelber Zeiger auf K − Stops
  const over=Math.max(0,-R.res),mn=-over,mx=Math.max(.1,R.gross),cx=180,cy=74,r1=62,r2=46,H=112,ang=v2=>Math.PI*(1-(v2-mn)/(mx-mn)),pt=(a,r)=>[cx+r*Math.cos(a),cy-r*Math.sin(a)];
  const arc=(v0,v1,r,w,sty,info)=>{if(v1-v0<=1e-6)return '';const a0=ang(v0),a1=ang(v1),[x0,y0]=pt(a0,r),[x1,y1]=pt(a1,r),lg=Math.abs(a0-a1)>Math.PI?1:0;return `<g${info?` data-kb="${esc(info)}"`:''}><path d="M${x0},${y0} A${r},${r} 0 ${lg} 1 ${x1},${y1}" style="fill:none;stroke-width:${w};${sty}"/></g>`};
  let o=arc(mn,mx,r1,14,'stroke:var(--mute);stroke-opacity:.12')+arc(mn,mx,r2,9,'stroke:var(--mute);stroke-opacity:.08');
  const cut=Math.max(0,R.res);let v0=0;
  R.P.forEach(u=>{const a=v0,b=Math.min(v0+u.v,R.net),gp=Math.min(.03,u.v*.1);o+=arc(a,Math.min(b,cut)-(b<=cut?gp:0),r1,14,`stroke:${c}`,u.info)+arc(Math.max(a,cut),b-gp,r1,14,`stroke:${c};opacity:.3`,u.info);v0+=u.v});
  let vn=R.net;R.N.forEach(u=>{o+=arc(vn,vn+u.v,r1,14,`stroke:${c};stroke-opacity:.25;stroke-dasharray:3 2`,u.info);vn+=u.v});
  let vs=R.net;R.U.forEach(u=>{o+=arc(vs-u.v+Math.min(.03,u.v*.1),vs,r2,9,`stroke:${oc};opacity:${u.op}`,u.info);vs-=u.v});
  if(st>0){const a=ang(R.res),[px,py]=pt(a,r2),tx=Math.sin(a),ty=Math.cos(a),nx=Math.cos(a),ny=-Math.sin(a);o+=`<path d="M${px+nx*6},${py+ny*6} L${px-nx*6},${py-ny*6} L${px+tx*7},${py+ty*7} Z" style="fill:${oc}"/>`}
  {const [z1,z2]=[pt(ang(0),r1+9),pt(ang(0),r2-7)];o+=`<line x1="${z1[0]}" y1="${z1[1]}" x2="${z2[0]}" y2="${z2[1]}" style="stroke:var(--mute);stroke-opacity:.7"/>`;const [zl,zy]=pt(ang(0),r1+16);o+=kTx(zl,zy+3,'0','middle')}
  {const a=ang(Math.max(mn,R.res)),[nx,ny]=pt(a,r2-8);o+=`<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" style="stroke:#f2c200;stroke-width:3;stroke-linecap:round"/><circle cx="${cx}" cy="${cy}" r="4.5" style="fill:#f2c200"/>`}
  {const [kx,ky]=pt(ang(R.net),r1+10);o+=kTx(kx+(ky<cy-30?0:4),ky,`K ${f1(K)}`,ky<cy-30?'middle':'start',c,900,10)}
  o+=kTx(cx,cy+20,`K − Stops = ${rq}`,'middle',neg?'#c0392b':c,900,10.5)+kTx(cx,cy+33,`−${f1(st)} Stops${stl}`,'middle',oc,800,8.5);
  return `<svg viewBox="0 0 ${W} ${H}" class="chart kvar">${o}</svg>`}

function kToggle(el,ball,kv){const o=KREG[el.dataset.kc];if(!o)return;
  if(kv){KV=kv.dataset.kv;try{localStorage.setItem('fffKV',KV)}catch(e){}const t=document.createElement('div');t.innerHTML=kickW(o.me,o.op,o.r,o.flip,o.kst,o.pp);const n=t.firstElementChild;if(n)el.replaceWith(n);return}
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
