// Abfluss-Seite: Stops der gegnerischen Team-Defense (erzwungene Punts, 4th-Down-Stops) ziehen vom Kicker ab, bevor der Floor gedrittelt wird
function stopItems(op){if(!op)return [];const it=[];if(op.pu!=null||op.fd!=null){if(op.pu)it.push(['opp_pu',op.pu,-Math.round(STW.pu*op.pu*100)/100]);if(op.fd)it.push(['opp_fd',op.fd,-Math.round(STW.fd*op.fd*100)/100])}else if(op.st)it.push(['opp_st',null,-op.st]);return it}
function kickList(me,r,kst,op){const ks0=(me.pe||me.p).filter(p=>p[2]==='K'),si=stopItems(op);
  const ks=ks0.map((p,i)=>{if(i||!si.length||(p.pend&&!(p[7]||[]).length))return p;const q=p.slice();Object.assign(q,{pend:p.pend,pj:p.pj});q[7]=[...(p[7]||[]),...si];return q});
  return (ks.length?ks.map(p=>`<p style="margin:4px 0 2px"><b>${esc(p[0])}</b> · ${f1(p[3])} ${L('Pkt.','pts')}</p>${statList(p)}`).join(''):`<p class="orig">${L('Kein Kicker aufgestellt.','No kicker started.')}</p>`)+`<p class="orig" style="margin-top:6px">Floor = max(0; (${f1(r.K)} − ${kst}) / 3) = <b>${f1(r.floor)}</b></p>`}
function projDuel(me,op,i){if(!FLOWLIVE||!RNP||!D.next||!D.next.isLive)return null;const q=rnpOf(me.t,op.t);if(!q)return null;const r2=q.A.t===me.t?q.ra:q.rb;return r2&&r2.duels?r2.duels[i]:null}
function kName(me){const k=(me.pe||me.p||[]).filter(p=>p[2]==='K');if(!k.length)return 'Kicker';const w=String(k[0][0]).split(' ').filter(x=>!/^(Jr\.?|Sr\.?|II|III|IV|V)$/i.test(x));return w.length>1?w.slice(1).join(' '):w[0]}
const TCOL={silver:['#e0142a','#13a897'],grid:['#ff3b5c','#3d8bff'],vice:['#ff4fa3','#ffd36b']};
const TSTMAX=30;const TSTD={};
function tstBar(op,flip){const bx=op.bx||{},it=BPL.filter(([k])=>bx[k]).map(([k,l,v])=>({l:bl(l),c:bx[k],v:bx[k]*v})).filter(x=>x.v>0),tot=it.reduce((s,x)=>s+x.v,0),dp=defPend(op);
  const col=dp?'#9aa0aa':(TCOL[state.look]||TCOL.silver)[flip?0:1],pct=Math.max(tot>0?6:0,Math.min(100,tot/TSTMAX*100)),fromL=!!flip;
  const ab=t=>t.replace(/Interception/,'INT').replace(/Fumble Recovery/,'FR').replace(/Forced Fumble/,'FF').replace(/Geblockter Kick|Blocked kick/,'Block').replace(/Defense-Touchdown|Defensive touchdown/,'D-TD').replace(/Special-Teams-Touchdown|Special teams touchdown/,'ST-TD');
  const segs=it.map(x=>`<span class="tsg" style="flex:${x.v.toFixed(2)} 1 0" title="${esc(x.l)}: ${cnt(x.c)} · ${f1(x.v)}"><b>${esc(ab(x.l))}${x.c>1&&x.c%1===0?' ×'+x.c:''}</b><i>${f1(x.v)}</i></span>`).join('');
  const arr=`<span class="tsa" style="color:${col}">${(fromL?'›':'‹').repeat(Math.max(2,Math.round((100-pct)/9)))}</span>`;
  const bar=`<span class="tsb" style="width:${pct}%;min-width:${it.length*50}px;max-width:100%;background:${col}">${segs}</span>`;
  return {html:`<div class="tst ${fromL?'fl':'fr'}${dp?' pend':''}">${fromL?bar+arr:arr+bar}</div>`,tot,col,dp}}
function tstRow(op,flip){let t=tstBar(op,flip);
  // DEF noch nicht gestartet: projizierte Big Plays aus der Hochrechnung (grau), statt 0
  if(t.dp&&FLOWLIVE&&RNP){const q=RNP.find(x=>x.A.t===op.t||x.B.t===op.t),ps=q&&(q.A.t===op.t?q.A:q.B);if(ps&&ps.def===op.def){const t2=tstBar(ps,flip),c0=t2.col,g='#9aa0aa';t={...t2,side:ps,dp:true,col:g,html:t2.html.split(c0).join(g).replace('class="tst ','class="tst pend ')}}}
  const lab='Turnover & ST',pt=`${lab} · DEF ${op.def||'–'}`,body=bpList(op,typeof CW==='number'?CW:null),val=`${t.dp&&PROG?'':'+'}${f1(t.tot)}`;
  if(state.look==='silver'&&UX3&&typeof ux3TRow==='function'){const id='f'+(BKDN++);BKD[id]={h:body,t:pt};TSTD[id]={side:t.side||op,flip};return `<button class="flow tstw ux3t" data-tid="${id}" data-bkd="${id}">${ux3TRow(t.side||op,!flip,t.col,t.dp,UX3R,UX3OP)}</button>`}
  if(state.look==='silver'){const id='f'+(BKDN++);BKD[id]={h:body,t:pt};TSTD[id]={side:t.side||op,flip};return `<button class="flow tstw" data-tid="${id}" data-bkd="${id}"><span class="tsp">${lab} · ${esc(op.def||'–')}</span>${t.html}<span class="tsr" style="color:${t.col}">${val}</span></button>`}
  return `<div class="duel tsd"><span class="lab">T&amp;ST</span><button class="tb" data-pt="${esc(pt)}" aria-expanded="false">${t.html}</button><span class="res" style="color:${t.col}">${val}</span></div><div class="bk" hidden>${body}</div>`}

let KPN=0;
const KFG={},KFGO={};
async function kfgChrono(){if(window.claude&&window.claude.use)return;const els=[...document.querySelectorAll('.kfgw[data-kfg]:not([data-ko])')];
  for(const el of els){el.dataset.ko=1;const o=KFG[el.dataset.kfg];if(!o||!o.w)continue;const kp=(o.me.pe||o.me.p||[]).find(p=>p[2]==='K');if(!kp)continue;const tm=awTeam(kp[0]);if(!tm)continue;
    const key=kp[0]+'|'+o.w;try{if(!KFGO[key]){const SC=(typeof LM!=='undefined'&&LM&&LM.SC)||{};const plays=await espnPlays(tm,o.w);const ev=espnEvents(plays,kp[0],'K','K',tm,SC);
        KFGO[key]=ev.filter(e=>e.v>0&&/Field Goal|field goal|PAT/.test(e.c)).map(e=>({l:/PAT/.test(e.c)?'PAT':'FG '+f1(e.v).replace(/,00$/,'').replace(/\.00$/,''),pt:e.v}))}
      const ord=KFGO[key];if(!ord.length)continue;const sv=el.querySelector('svg');if(sv&&el.isConnected){const tmp=document.createElement('div');tmp.innerHTML=kfgRow(o.me,o.op,o.r,o.flip,o.kst,ord,o.pp);const ns=tmp.firstElementChild;if(ns){delete sv.dataset.gz;sv.replaceWith(ns)}}}catch(e){}}}
new MutationObserver(()=>{clearTimeout(kfgChrono._t);kfgChrono._t=setTimeout(kfgChrono,250)}).observe(document.documentElement,{childList:true,subtree:true});

// Kicker oder gegnerische DEF noch nicht gestartet (live): Werte aus der Hochrechnung, grau
function kfgProj(me,op,r,flip,kst){const ks=(me.p||[]).filter(p=>p[2]==='K'),pend=FLOWLIVE&&(ks.some(p=>p.pend)||(typeof defPend==='function'&&defPend(op)));
  if(pend&&RNP){const q=rnpOf(me.t,op.t);if(q){const mA=q.A.t===me.t,m2=mA?q.A:q.B,o2=mA?q.B:q.A,r2=mA?q.ra:q.rb;if(r2)return kfgRow(m2,o2,r2,flip,stf(o2.st),undefined,true)}}
  return kfgRow(me,op,r,flip,kst)}
function kfgRow(me,op,r,flip,kst,ord,pp){if(state.look==='silver'&&!ord)return kickW(me,op,r,flip,kst,pp);const ks=(me.pe||me.p||[]).filter(p=>p[2]==='K'),K=r.K||0,st=op.st||0,rest=K-st,fromL=!flip,pend=!!pp||ks.some(p=>FLOWLIVE&&p.pend);
  const col=pend?'#9aa0aa':(TCOL[state.look]||TCOL.silver)[flip?1:0],gold='#f2c200',ink=state.look==='silver'?'#0a0a0c':'#fff',mute=state.look==='silver'?'#6b7080':'rgba(255,255,255,.65)',txt=state.look==='vice'?'#160a22':'#fff';
  const W=360,G=118,CB=26,k=5.2,X=x=>fromL?x:W-x;
  // Segmente: jedes FG einzeln, PATs zusammen
  const segs=[];let pat=0,mfg=0,mpat=0;
  for(const p of ks){const it=p[7]||[],nF=it.filter(x=>x[0]==='fgm').reduce((a,x)=>a+x[1],0),bon=it.filter(x=>x[0]==='fgm_yds_over_30').reduce((a,x)=>a+x[2],0);if(nF>0){const n=Math.max(1,Math.round(nF)),each=(3*nF+bon)/n;for(let i=0;i<n;i++)segs.push({l:'FG '+f1(each).replace(/,00$/,''),pt:each})}
  for(const [kk,v,pt] of it){if(kk==='fgm'||kk==='fgm_yds_over_30')continue;if(/^fgm_/.test(kk)&&pt>0){const n=Math.max(1,Math.round(v));for(let i=0;i<n;i++)segs.push({l:'FG '+f1(pt/n).replace(/,00$/,''),pt:pt/n})}else if(kk==='xpm'&&pt>0)pat+=pt;else if(/^fgmiss/.test(kk))mfg+=pt;else if(kk==='xpmiss')mpat+=pt;else if(pt>0)segs.push({l:slab(kk),pt})}}
  if(pat>0)segs.unshift({l:'PAT',pt:pat});if(ord&&ord.length){segs.length=0;ord.forEach(x=>segs.push(x))}const P=segs.reduce((a,x)=>a+x.pt,0),miss=mfg+mpat;
  // Die Weite zeigt den Rest-Floor (Kicker-Punkte minus Stops): > 0 fliegt der Ball über das Tor hinaus (je mehr, desto weiter),
  // 0 trifft die Querlatte, < 0 landet der Kick vor dem Tor – je weiter der Drive gestoppt wurde, desto kürzer.
  const xs=56,x0=xs,xg=236,xe=334,cpx=7;
  const xl=rest>0?Math.min(xe,xg+25+rest*cpx):rest===0?xg+30:Math.max(xs+40,xg-12+rest*cpx),R=xl-xs,tg=Math.min(.999,(xg-xs)/R);
  const Hh=rest>0?Math.min(100,Math.max(.32*R,(CB+6)/(4*tg*(1-tg)))):rest===0?Math.min(100,CB/(4*tg*(1-tg))):Math.max(14,.32*R);
  const hg=rest>0?4*Hh*tg*(1-tg):CB;
  const ht=t=>4*Hh*t*(1-t),PX=t=>x0+R*t,PY=t=>G-ht(t),wd=t=>9+8*Math.sin(Math.PI*Math.max(0,Math.min(1,t)));
  const band=(ta,tb)=>{const n=Math.max(3,Math.round((tb-ta)*48)),up=[],dn=[];for(let i=0;i<=n;i++){const t=ta+(tb-ta)*i/n,x=X(PX(t)),y=PY(t),w=wd(t)/2;up.push([x,y-w]);dn.push([x,y+w])}return up.concat(dn.reverse()).map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' ')};
  let o=`<line x1="0" y1="${G}" x2="${W}" y2="${G}" style="stroke:${mute};stroke-width:1;opacity:.5"/>`;
  // Flugbahn
  const tEnd=rest>0?.97:rest===0?tg:.985;o+=`<polygon points="${band(0,tEnd)}" style="fill:${col}"/>`;
  if(P>0){let acc=0;segs.forEach((x,i)=>{const ta=acc/P*tEnd,tb=(acc+x.pt)/P*tEnd;acc+=x.pt;if(i)o+=`<line x1="${X(PX(ta))}" y1="${PY(ta)-wd(ta)/2}" x2="${X(PX(ta))}" y2="${PY(ta)+wd(ta)/2}" style="stroke:${txt};stroke-width:1.2;opacity:.55"/>`;
    const lb=x.l,n=16,pts=[];for(let j=0;j<=n;j++){const tt=ta+(tb-ta)*j/n;pts.push([X(PX(tt)),PY(tt)])}if(pts[0][0]>pts[n][0])pts.reverse();
      let len=0;for(let j=1;j<pts.length;j++)len+=Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]);
      if(len>=tw(lb,8.5)+4){const pid='kp'+(KPN++);o+=`<path id="${pid}" d="M${pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' L')}" style="fill:none;stroke:none"/><text style="fill:${txt};font:800 8.5px var(--fbody)" dy="3"><textPath href="#${pid}" startOffset="50%" text-anchor="middle">${esc(lb)}</textPath></text>`}})}
  // Pfeilspitze
  {const t=tEnd,x=PX(t),y=PY(t),dx=R,dy=-4*Hh*(1-2*t),l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,L2=14,wh=wd(t)/2+4,bx=x,by=y,tx=x+ux*L2,ty=y+uy*L2;o+=`<polygon points="${X(tx)},${ty} ${X(bx-uy*wh)},${by+ux*wh} ${X(bx+uy*wh)},${by-ux*wh}" style="fill:${col}"/>`}
  // Tor
  o+=`<line x1="${X(xg)}" y1="${G}" x2="${X(xg)}" y2="${G-CB}" style="stroke:${gold};stroke-width:3"/><line x1="${X(xg)-6}" y1="${G-CB}" x2="${X(xg)+6}" y2="${G-CB}" style="stroke:${gold};stroke-width:3"/><line x1="${X(xg)}" y1="${G-CB}" x2="${X(xg)}" y2="${G-106}" style="stroke:${gold};stroke-width:2.2"/>`;
  // Durchgang
  if(rest>0)o+=`<circle cx="${X(xg)}" cy="${G-hg}" r="3.2" style="fill:${gold};stroke:${ink};stroke-width:1"/>`;
  else if(rest===0){const cx=X(xg),cy=G-CB;o+=`<g style="stroke:#c0392b;stroke-width:1.8;stroke-linecap:round">${[0,45,90,135,180,225,270,315].map(a=>{const r1=6,r2=11,c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);return `<line x1="${(cx+c*r1).toFixed(1)}" y1="${(cy+s*r1).toFixed(1)}" x2="${(cx+c*r2).toFixed(1)}" y2="${(cy+s*r2).toFixed(1)}"/>`}).join('')}</g><circle cx="${cx}" cy="${cy}" r="3.4" style="fill:${gold};stroke:${ink};stroke-width:1"/>`}
  else{const cx=X(xl),cy=G-7;o+=`<g style="stroke:#c0392b;stroke-width:2.4;stroke-linecap:round"><line x1="${cx-5}" y1="${cy-5}" x2="${cx+5}" y2="${cy+5}"/><line x1="${cx-5}" y1="${cy+5}" x2="${cx+5}" y2="${cy-5}"/></g><text x="${cx}" y="${G-16}" text-anchor="middle" style="fill:#c0392b;font:800 8.5px var(--fbody)">${L('zu kurz','short')} ${f1(rest)}</text>`}
  {const lowArc=Hh<34,ly=lowArc?G-Hh-14:G-6;o+=`<text x="${X(lowArc?PX(.42):PX(.5))}" y="${ly}" text-anchor="middle" style="fill:${col};font:900 14px var(--fnum)">K ${f1(K)}</text>`}
  // Fehlschüsse: ein Pfeil unter der Grundlinie nach hinten, nur die Summe
  if(miss<0){const la=Math.min(46,10+(-miss)*4),xa=xs,xb=Math.max(6,xs-la),y=G+9;o+=`<line x1="${X(xa)}" y1="${y}" x2="${X(xb+6)}" y2="${y}" style="stroke:#c0392b;stroke-width:3"/><polygon points="${X(xb)},${y} ${X(xb+8)},${y-5} ${X(xb+8)},${y+5}" style="fill:#c0392b"/><text x="${X(4)}" y="${y+14}" text-anchor="${fromL?'start':'end'}" style="fill:#c0392b;font:800 9px var(--fbody)">Missed ${f1(miss)}</text>`}
  o+=`<text x="${X(xg)}" y="${G+12}" text-anchor="middle" style="fill:${mute};font:800 9px var(--fbody)">Stops ${kst}${op.pu!=null?` · P ${cnt(op.pu)} · 4th ${cnt(op.fd)}`:''}</text>`;
  {const sy=G+23;o+=`<text x="${X(xg)}" y="${sy}" text-anchor="middle" style="fill:${mute};font:600 8.5px var(--fbody)">DEF ${esc(op.def||'–')} · ${esc(nm(op.t))}</text>`}
  {const fx=X(x0),fy=G-4;o+=`<g transform="translate(${fx},${fy}) rotate(${fromL?-30:30})"><ellipse rx="7" ry="4.3" style="fill:#8b4a1e;stroke:#4a2408;stroke-width:.8"/><line x1="-3" y1="0" x2="3" y2="0" style="stroke:#fff;stroke-width:.9"/>${[-2,-1,0,1,2].map(i=>`<line x1="${i*1.2}" y1="-1.1" x2="${i*1.2}" y2="1.1" style="stroke:#fff;stroke-width:.6"/>`).join('')}<line x1="-6.2" y1="-1.6" x2="-6.2" y2="1.6" style="stroke:#fff;stroke-width:.7"/><line x1="6.2" y1="-1.6" x2="6.2" y2="1.6" style="stroke:#fff;stroke-width:.7"/></g>`}
  if(ord)return `<svg viewBox="0 ${G-122} ${W} ${miss<0?162:152}" class="chart">${o}</svg>`;
  const id='f'+(BKDN++);BKD[id]={h:kickList(me,r,kst,op),t:`Kicker · ${kName(me)}`};const kid='k'+(KPN++);KFG[kid]={me,op,r,flip,kst,pp,w:typeof CW==='number'?CW:null};
  return `<button class="kfgw" data-kfg="${kid}" data-bkd="${id}" title="${L('Antippen für Details','Tap for details')}"><span class="tsp">Kicker · ${esc(kName(me))}</span><span class="kfl" style="color:${col}">Floor ${f1(r.floor)}</span><svg viewBox="0 ${G-122} ${W} ${miss<0?162:152}" class="chart">${o}</svg></button>`}