/* ===== Beta II (ux3): neue Grafiken zum Testen =====
   Nur in der Beta-II-Variante gebaut (site/build.mjs ux3). Gilt, wenn <html> die Klasse ux3 trägt (Loader unter /beta2/).
   Nur die beiden neuen Grafiken; sonst gilt das Design der Live-App.
   N3 Drive-Zeilen: Duell-Flüsse einzeln einklappbar (Spieltag) · N5 Duell-Matrix über die Saison (Statistik) */

// G7 · N6: ein Satz je Duell, aus Sicht des angreifenden Teams
function ux3Satz(x){const o=x.lo,d=x.ld;
  if(x.direct)return L(`${o} punktet direkt: +${f1(x.val)}`,`${o} scores directly: +${f1(x.val)}`);
  if(!x.fg)return L(`${o} schlägt ${d} um ${f1(x.ex)}`,`${o} beats ${d} by ${f1(x.ex)}`);
  return L(`${d} stoppt ${o}, ${f1(x.O)} : ${f1(x.D)}`,`${d} stops ${o}, ${f1(x.O)} : ${f1(x.D)}`)}


// ===== N3: Drive-Chart – jeder Duell-Fluss lässt sich einzeln zu einer waagerechten Drive-Zeile einklappen =====
// Antippen der schwarzen Überschrift klappt ein (die Balken morphen zum Pfeil), Antippen der Zeile klappt wieder aus.
// Pfeillänge = Anteil der Defense-Punkte, den die Offense überwindet. Mehr Offense als Defense = TD, sonst Stop: FG je Duell oder Punt.
// Ausgeklappt ist bei jedem neuen Besuch des Spieltags der Standard; eingeklappte Zeilen merkt sich die App nur bis dahin.
const UX3W=360,UX3RH=40,UX3EZ=56;
// Standard (Einstellungen, auf dem Gerät): Drives ausgeklappt oder eingeklappt; jede Änderung an einem Drive merkt sich die Sitzung
const ux3Def=()=>{try{return localStorage.getItem('ffl-drv')==='col'}catch(_){return false}};
const UX3SES=(()=>{try{return JSON.parse(sessionStorage.getItem('ffl-ux3-col')||'{}')}catch(_){return {}}})();
const ux3Save=()=>{try{sessionStorage.setItem('ffl-ux3-col',JSON.stringify(UX3SES))}catch(_){}};
const UX3COL={has:k=>k in UX3SES?UX3SES[k]:ux3Def(),add:k=>{UX3SES[k]=true;ux3Save()},delete:k=>{UX3SES[k]=false;ux3Save()}};
document.addEventListener('click',e=>{if(!UX3)return;const b=e.target.closest('[data-setdrv]');if(!b)return;try{localStorage.setItem('ffl-drv',b.dataset.setdrv)}catch(_){}
  for(const k in UX3SES)delete UX3SES[k];ux3Save();b.parentNode.querySelectorAll('[data-setdrv]').forEach(x=>x.classList.toggle('on',x===b));try{render()}catch(_){}});
const ux3Key=(me,i)=>[typeof CW==='number'?CW:'p',me.t,i].join('|');
const ux3Lab=(x,flip)=>x.direct?[f1(x.O),x.lo,'','']:flip?[f1(x.D),x.ld,x.lo,f1(x.O)]:[f1(x.O),x.lo,x.ld,f1(x.D)];
const ux3Tw=a=>tw(a[0]+' '+a[3],10.5)+tw(a[1]+(a[2]?' · '+a[2]:''),11.5)*1.05+20;
// Breite des schwarzen Feldes links: je Drive gleich für alle Zeilen inkl. Kicker
function ux3PW(r,flip,op){const ws=r.duels.map(x=>ux3Tw(ux3Lab(x,flip)));ws.push(ux3Tw([f1(r.K||0),'K','DEF',kNum(op&&op.st||0)]),ux3Tw(['00,00','TO & ST','WAS','']));return Math.max(90,Math.min(156,Math.max(...ws)+12))}
const ux3Y='fill:#f2c200;stroke:#5c4a00;stroke-width:.8px;paint-order:stroke';
function ux3Geo(flip,PW){const W=UX3W,fx0=PW-2,fx1=W-UX3EZ,X=yd=>fx0+(fx1-fx0)*yd/100,P=v=>flip?W-v:v,Rx=(x,w)=>flip?W-x-w:x,an=a=>flip?(a==='start'?'end':a==='end'?'start':a):a;return {W,fx0,fx1,X,P,Rx,an,ezc:(fx1+W)/2+1}}
function ux3Pill(g,a,PW,y,chev){const [p1,l1,l2,p2]=a;return `<rect data-ux3m="P" x="${g.Rx(0,PW)}" y="${y-12}" width="${PW}" height="24" rx="6" style="fill:#0a0a0c"/>${chev?`<path d="M${g.P(7)},${y-2} l4,4 l4,-4" style="fill:none;stroke:#fff;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.8"/>`:''}<text x="${g.P(PW/2+(chev?5:0))}" y="${y+4}" text-anchor="middle" style="fill:#fff;font:800 11.5px var(--fbody)"><tspan style="font:600 10.5px var(--fnum);fill-opacity:.78">${esc(p1)}</tspan> ${esc(l1)}${l2?' · '+esc(l2):''} <tspan style="font:600 10.5px var(--fnum);fill-opacity:.78">${esc(p2)}</tspan></text>`}
function ux3Field(g,y0,y1,CA,CD){let s=`<rect x="${g.Rx(g.fx0,g.fx1-g.fx0)}" y="${y0}" width="${g.fx1-g.fx0}" height="${y1-y0}" style="fill:#1d9e75;fill-opacity:.09"/><rect data-ux3m="Z" x="${g.Rx(g.fx1,UX3EZ)}" y="${y0}" width="${UX3EZ}" height="${y1-y0}" style="fill:${CD};fill-opacity:.24"/>`;
  for(let d=10;d<=90;d+=10)s+=`<line x1="${g.P(g.X(d))}" x2="${g.P(g.X(d))}" y1="${y0}" y2="${y1}" style="stroke:var(--k-line2,#c9cdd5);stroke-width:${d===50?1.2:.6}"/>`;
  return s+`<line x1="${g.P(g.fx1)}" x2="${g.P(g.fx1)}" y1="${y0}" y2="${y1}" style="stroke:var(--mute);stroke-width:1"/>`}
const ux3Post=(g,x,y,s)=>`<path d="M${g.P(x)},${y+9*s} L${g.P(x)},${y} M${g.P(x)-4.5*s},${y} L${g.P(x)+4.5*s},${y} M${g.P(x)-4.5*s},${y} L${g.P(x)-4.5*s},${y-7*s} M${g.P(x)+4.5*s},${y} L${g.P(x)+4.5*s},${y-7*s}" style="fill:none;stroke:#f2c200;stroke-width:2;stroke-linecap:round"/>`;
function ux3Row(x,flip,me,op,i,PW){const g=ux3Geo(flip,PW),y=UX3RH/2+2,y0=3,y1=UX3RH-1;
  const CA=flip?'#13a897':'#e0142a',CD=flip?'#e0142a':'#13a897',TA=flip?'var(--ux3tb)':'var(--ux3ta)';
  const td=x.direct||x.ex>0,prog=x.direct?1:x.O<=0?0:x.D<=0?1:Math.min(1,x.O/x.D),reach=td?100:Math.max(0,Math.min(99,Math.round(prog*100))),pe=FLOWLIVE&&(x.op.concat(x.dp)).some(p=>p.pend);
  let s=ux3Field(g,y0,y1,CA,CD)+ux3Pill(g,ux3Lab(x,flip),PW,y,true);
  const xe=g.X(reach),len=Math.max(0,xe-g.fx0-7);
  // Prognose (live): gestrichelte Verlängerung bis zur erwarteten Stelle
  const pd=pe&&typeof projDuel==='function'?projDuel(me,op,i):null;let ptd=null,pv=0;
  if(pd){ptd=pd.direct||pd.ex>0;pv=ptd?(pd.direct?pd.val:pd.ex):pd.val;const pp=pd.O<=0?0:pd.D<=0?1:Math.min(1,pd.O/pd.D),px=g.X(ptd?100:Math.round(pp*100));if(Math.abs(px-xe)>4)s+=`<line x1="${g.P(xe)}" x2="${g.P(px)}" y1="${y}" y2="${y}" style="stroke:${CA};stroke-width:2;stroke-dasharray:3 3;opacity:.6"/>`}
  if(reach>0||td)s+=`<rect data-ux3m="A" x="${g.Rx(g.fx0,len)}" y="${y-4}" width="${len}" height="8" rx="4" style="fill:${CA};opacity:${pe?.55:1}"/><path d="M${g.P(xe)},${y} L${g.P(xe-9)},${y-7} L${g.P(xe-9)},${y+7} Z" style="fill:${CA};opacity:${pe?.55:1}"/>`;
  else s+=`<rect data-ux3m="A" x="${g.Rx(g.fx0,3)}" y="${y-4}" width="3" height="8" rx="1.5" style="fill:${CA};opacity:.5"/>`;
  if(!td)s+=`<rect data-ux3m="D" x="${g.Rx(xe+1,4)}" y="${y-10}" width="4" height="20" rx="1.5" style="fill:${CD}"/>`;
  // Ergebnis in der Endzone; FG klein und gelb am Ende der Endzone, der gestrichelte Bogen geht nach oben
  const it=pe?';font-style:italic':'',ez=g.P(g.ezc),showTd=pe&&pd?ptd:td,val=pe&&pd?pv:td?(x.direct?x.val:x.ex):x.val;
  if(!td&&x.val>0&&!(pe&&pd)){const gx=g.W-5,mx=(xe+gx)/2;s+=`<path d="M${g.P(xe+3)},${y-10} Q${g.P(mx)},${-4} ${g.P(gx)},${y-11}" style="fill:none;stroke:#f2c200;stroke-width:1.6;stroke-dasharray:3 3"/>`+ux3Post(g,gx,y-6,.9)}
  const tcol=pe?'var(--mute)':showTd?TA:x.val>0?null:'var(--mute)';
  if(showTd)s+=`<text x="${ez}" y="${y-2}" text-anchor="middle" style="fill:${tcol};font:800 11px var(--fbody)${it}">TD</text><text x="${ez}" y="${y+11}" text-anchor="middle" style="fill:${tcol};font:800 11.5px var(--fnum)${it}">+${f1(val)}</text>`;
  else if(val>0){const ex2=g.P((g.fx1+g.W-12)/2);s+=`<text x="${ex2}" y="${y-2}" text-anchor="middle" style="${pe?'fill:var(--mute)':ux3Y};font:800 11px var(--fbody)${it}">FG</text><text x="${ex2}" y="${y+11}" text-anchor="middle" style="${pe?'fill:var(--mute)':ux3Y};font:800 11.5px var(--fnum)${it}">${f1(val)}</text>`}
  else s+=`<text x="${ez}" y="${y+4}" text-anchor="middle" style="fill:${pe?'var(--mute)':'var(--ink)'};font:800 11.5px var(--fbody)${it}">Punt</text>`;
  const tip=x.direct?ux3Satz(x):td?L(`${x.lo}: Touchdown, Überschuss ${f1(x.ex)}`,`${x.lo}: touchdown, surplus ${f1(x.ex)}`):L(`${x.lo} gestoppt bei ${Math.round(prog*100)} % der Defense-Punkte, ${x.val>0?'FG '+f1(x.val):'Punt'}`,`${x.lo} stopped at ${Math.round(prog*100)} % of defense points, ${x.val>0?'FG '+f1(x.val):'punt'}`);
  return `<div class="ux3row" role="button" tabindex="0" aria-label="${esc(tip+'. '+L('Antippen zum Ausklappen','Tap to expand'))}"><svg viewBox="0 0 ${UX3W} ${UX3RH}">${s}</svg></div>`}

// Kicker eingeklappt: dieselbe Zeile wie die Duelle; Kicks an ihrer Distanz, Tor an der Goal Line, FG je Duell dahinter, PATs darunter
function ux3KRow(dat,col,pend,K,st,op,flip,r,me){const PW=ux3PW(r,flip,op),g=ux3Geo(flip,PW),y=UX3RH/2+2,y0=3,y1=UX3RH-1,CD=flip?'#e0142a':'#13a897';
  let s=ux3Field(g,y0,y1,col,CD)+ux3Pill(g,[f1(K),'K','DEF',kNum(st)],PW,y);
  const ks=dat.ks.slice().sort((a,b)=>a.d-b.d);let last=-99,alt=0;
  ks.forEach(k=>{const x=g.X(Math.max(1,100-Math.min(99,k.d)));alt=Math.abs(x-last)<9?alt+1:0;last=x;const yy=y+(alt?(alt%2?-6:6):0),rr=4.2;
    s+=`<g data-kb="${esc(kInfo(k,1))}"><circle cx="${g.P(x)}" cy="${yy}" r="${rr}" style="${pend?'fill:#9aa0aa;fill-opacity:.5':k.v>0?`fill:${col}`:`fill:none;stroke:${col};stroke-width:1.3;stroke-dasharray:2 1.5`}"/></g>`});
  // K gegen Stops: Balken an der Oberkante, gelber Punkt bei K − Stops
  {const res=K-st,fr=K>0?Math.max(0,Math.min(1,res/K)):0,xb=g.X(fr*100),cK=pend?'#9aa0aa':col,cS=pend?'#9aa0aa':CD,yb=y0+2;
    s+=`<line x1="${g.P(g.fx0+3)}" x2="${g.P(xb)}" y1="${yb}" y2="${yb}" style="stroke:${cK};stroke-width:3.5"/>`+(st>0?`<line x1="${g.P(xb)}" x2="${g.P(g.fx1)}" y1="${yb}" y2="${yb}" style="stroke:${cS};stroke-width:3.5"/>`:'')+`<circle cx="${g.P(xb)}" cy="${yb}" r="3.6" style="fill:#f2c200;stroke:var(--card,#fff);stroke-width:1"/>`}
  s+=ux3Post(g,g.fx1,y-4,1);
  const ez=g.P(g.ezc+3);s+=`<text x="${ez}" y="${y+1}" text-anchor="middle" style="${pend?'fill:var(--mute);font-style:italic':ux3Y};font:800 11.5px var(--fnum)">${f1(r.floor)}</text>`;
  if(dat.xp.length){const n=dat.xp.length,pw=tw('PAT',9)+3,tot=pw+n*6,x0=g.ezc+3-tot/2;s+=`<text x="${g.P(x0)}" y="${y+14}" text-anchor="${g.an('start')}" style="fill:var(--mute);font:800 9px var(--fbody)">PAT</text>`;
    dat.xp.forEach((k,i)=>{const px=g.P(x0+pw+3+i*6);s+=`<circle cx="${px}" cy="${y+11.5}" r="2.4" style="${pend?'fill:#9aa0aa':k.good?`fill:${col}`:`fill:none;stroke:${col};stroke-width:1`}"/>`})}
  return `<svg viewBox="0 0 ${UX3W} ${UX3RH}" class="ux3kr" role="img" aria-label="${esc(L(`Kicker ${kName(me)}: ${f1(K)} Punkte, Stops der DEF ${kNum(st)}, FG je Duell ${f1(r.floor)}. Antippen für mehr`,`Kicker ${kName(me)}: ${f1(K)} points, DEF stops ${kNum(st)}, FG per duel ${f1(r.floor)}. Tap for more`))}">${s}</svg>`}

// TO & ST · Team: Big Plays der eigenen DEF als Zeile; die Segmente (INT, FR, FF, Block, TD) bilden den Pfeil, die Punkte stehen in der Endzone
function ux3TRow(side,flipDrive,col,dp,r,op){const PW=ux3PW(r,flipDrive,op),g=ux3Geo(flipDrive,PW),y=UX3RH/2+2,y0=3,y1=UX3RH-1,CD=flipDrive?'#e0142a':'#13a897';
  const bx=side.bx||{},AB={Interception:'INT','Fumble Recovery':'FR','Forced Fumble':'FF'},ab=t=>String(t).replace(/Interception/,'INT').replace(/Fumble Recovery/,'FR').replace(/Forced Fumble/,'FF').replace(/Geblockter Kick|Blocked kick/,'Block').replace(/Defense-Touchdown|Defensive touchdown/,'D-TD').replace(/Special-Teams-Touchdown|Special teams touchdown/,'ST-TD');
  const it=BPL.filter(([k])=>bx[k]).map(([k,l,v])=>({l:ab(bl(l)),c:bx[k],v:bx[k]*v})).filter(x=>x.v>0),tot=it.reduce((a,x)=>a+x.v,0);
  let s=ux3Field(g,y0,y1,col,CD)+ux3Pill(g,[f1(tot),'TO & ST',side.def||'–',''],PW,y,false);
  const L0=g.fx0+2,full=g.fx1-L0-2,len=Math.min(full,tot/Math.max(1,TSTMAX)*full);let x=L0;
  it.forEach((q,i)=>{const w=q.v/Math.max(tot,.01)*len,last=i===it.length-1;s+=`<g><title>${esc(q.l)}: ${cnt(q.c)} · ${f1(q.v)}</title><rect x="${g.Rx(x,Math.max(1,w-(last?0:1.2)))}" y="${y-6}" width="${Math.max(1,w-(last?0:1.2))}" height="12" rx="3" style="fill:${col}"/>${w>tw(q.l,9)+6?`<text x="${g.P(x+w/2)}" y="${y+3.2}" text-anchor="middle" style="fill:#fff;font:800 9px var(--fbody);pointer-events:none">${esc(q.l)}</text>`:''}</g>`;x+=w});
  if(len>0)s+=`<path d="M${g.P(L0+len+7)},${y} L${g.P(L0+len)},${y-6} L${g.P(L0+len)},${y+6} Z" style="fill:${col}"/>`;
  const ez=g.P(g.ezc);s+=`<text x="${ez}" y="${y+4}" text-anchor="middle" style="fill:${dp?'var(--mute)':tot>0?col:'var(--ink)'};font:800 11.5px var(--fnum)${dp?';font-style:italic':''}">${dp&&PROG?'':'+'}${f1(tot)}</text>`;
  return `<svg viewBox="0 0 ${UX3W} ${UX3RH}" class="ux3tr" role="img" aria-label="${esc(`TO & ST ${side.def||''}: ${it.map(q=>q.l+' '+f1(q.v)).join(', ')||L('keine Big Plays','no big plays')}, ${L('zusammen','total')} ${f1(tot)}`)}">${s}</svg>`}

// Schließen und Zurück: aus der Seite genommen, als schwebende Glas-Knöpfe unten rechts
(()=>{if(!UX3)return;const CTX=[{c:'#pop .pop-x'},{c:'#ffe .x'},{c:'.hd2 .x'},{c:'#setp .sph .x'},{c:'[data-ddx]',b:'[data-ddbk]'},{b:'.uxback'}];
  const vis=e=>e&&e.getClientRects().length>0&&!e.closest('[hidden]');
  const lastVis=sel=>{const a=[...document.querySelectorAll(sel)].filter(vis);return a.at(-1)||null};
  let fab=null,tc=null,tb=null;
  const mk=()=>{fab=document.createElement('div');fab.id='ux3fab';fab.innerHTML=`<button type="button" class="b" aria-label="${L('Zurück','Back')}"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M15 5l-7 7 7 7" style="fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round"/></svg></button><button type="button" class="c" aria-label="${L('Schließen','Close')}"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" style="fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round"/></svg></button>`;
    fab.querySelector('.b').addEventListener('click',e=>{e.stopPropagation();tb&&tb.click()});fab.querySelector('.c').addEventListener('click',e=>{e.stopPropagation();tc&&tc.click()});document.body.appendChild(fab)};
  const upd=()=>{if(!document.body)return;if(!fab)mk();tc=tb=null;for(const x of CTX){const c=x.c?lastVis(x.c):null,b=x.b?lastVis(x.b):null;if(c||b){tc=c;tb=b;break}}
    fab.classList.toggle('on',!!(tc||tb));fab.querySelector('.c').hidden=!tc;fab.querySelector('.b').hidden=!tb};
  let q=0;new MutationObserver(()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;upd()})}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','style','open']});
  addEventListener('hashchange',()=>setTimeout(upd,50))})();

// Einklappen/Ausklappen mit Morph: die beiden Säulen des Flusses werden zum Pfeil und zur Stopp-Linie (und umgekehrt)
function ux3Morph(w,collapse){const flow=w.querySelector('.flow'),row=w.querySelector('.ux3row');if(!flow||!row)return;
  const set=c=>w.classList.toggle('col',c);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!w.animate){set(collapse);return}
  const uni=els=>{let r=null;els.forEach(e=>{const b=e.getBoundingClientRect();if(!b.width&&!b.height)return;r=r?{l:Math.min(r.l,b.left),t:Math.min(r.t,b.top),r:Math.max(r.r,b.right),b:Math.max(r.b,b.bottom)}:{l:b.left,t:b.top,r:b.right,b:b.bottom}});return r};
  const parts=root=>['A','D','P'].map(k=>{const els=[...root.querySelectorAll(`[data-ux3m="${k}"]`)];return {r:uni(els),c:els[0]?getComputedStyle(els[0]).fill:'#888'}});
  const src=collapse?flow:row,dst=collapse?row:flow,h0=w.getBoundingClientRect().height,S=parts(src),gb=src.getBoundingClientRect();
  const ghost=src.cloneNode(true);ghost.removeAttribute('data-fid');Object.assign(ghost.style,{position:'fixed',left:gb.left+'px',top:gb.top+'px',width:gb.width+'px',height:gb.height+'px',margin:0,pointerEvents:'none',zIndex:9998,display:'block'});document.body.appendChild(ghost);
  set(collapse);const h1=w.getBoundingClientRect().height,T=parts(dst);
  // ohne Stopp-Linie (TD) läuft die Defense-Säule in die Endzone
  if(!T[1].r&&collapse){const z=row.querySelector('[data-ux3m="Z"]');if(z){const b=z.getBoundingClientRect();T[1]={r:{l:b.left,t:b.top,r:b.right,b:b.bottom},c:S[1].c}}}
  if(!S[1].r&&!collapse){const z=row.querySelector('[data-ux3m="Z"]');if(z){const b=z.getBoundingClientRect();S[1]={r:{l:b.left,t:b.top,r:b.right,b:b.bottom},c:T[1].c}}}
  const D=520,E='cubic-bezier(.3,.7,.2,1)',ovs=[];
  [0,1,2].forEach(k=>{const a=S[k].r,b=T[k].r;if(!a||!b)return;const o=document.createElement('div');Object.assign(o.style,{position:'fixed',left:0,top:0,zIndex:9999,pointerEvents:'none',background:k===2?'#0a0a0c':(collapse?T[k].c:S[k].c)});document.body.appendChild(o);ovs.push(o);
    const f=(q,rad)=>({transform:`translate(${q.l}px,${q.t}px)`,width:(q.r-q.l)+'px',height:(q.b-q.t)+'px',borderRadius:rad});
    o.animate([f(a,k===2?(collapse?'10px':'6px'):'2px'),f(b,k===2?(collapse?'6px':'10px'):'2px')],{duration:D,easing:E,fill:'forwards'})});
  w.style.overflow='hidden';w.animate([{height:h0+'px'},{height:h1+'px'}],{duration:D,easing:E});
  ghost.animate([{opacity:1},{opacity:0}],{duration:D*.35,fill:'forwards'});
  dst.animate([{opacity:0},{opacity:0,offset:.7},{opacity:1}],{duration:D});
  setTimeout(()=>{ghost.remove();ovs.forEach(o=>o.remove());w.style.overflow=''},D+30)}
addEventListener('click',e=>{if(!UX3)return;const c=e.target.closest&&(e.target.closest('[data-ux3c]')||e.target.closest('.ux3row'));if(!c)return;const w=c.closest('.ux3fw');if(!w)return;
  e.preventDefault();e.stopPropagation();const col=!w.classList.contains('col');if(col)UX3COL.add(w.dataset.ux3k);else UX3COL.delete(w.dataset.ux3k);ux3Morph(w,col)},true);
addEventListener('keydown',e=>{if(!UX3||(e.key!=='Enter'&&e.key!==' '))return;const rw=e.target.closest&&e.target.closest('.ux3row');if(!rw)return;e.preventDefault();rw.click()});

// ===== N5: Duell-Matrix – Heatmap wie „Jeder gegen jeden“: Teams × Wochen, je Duell-Art oder alle zugleich =====
// Einzelne Duell-Art: Zelle = Vorsprung des Zeilen-Teams in dieser Woche (Angriff: Offense minus gegnerische IDP; Defense: wie weit der gegnerische Angriff gestoppt wurde).
// Alle: jede Zelle ist in die Duelle geteilt (links Angriff, rechts Defense), Zahl = gewonnene Duelle bzw. Stops der Woche.
function sDmat(){const o=so(),pairs=PAIR.map((p,k)=>({p,k})).filter(x=>x.p[1]),me=myId();
  const opts=[['all',L('Alle Duelle','All duels')]].concat(pairs.map(x=>['o'+x.k,`${L('Angriff','Offense')} ${x.p[2]} – ${x.p[3]}`]),pairs.map(x=>['d'+x.k,`${L('Defense','Defense')} ${x.p[3]} – ${x.p[2]}`]));
  if(!opts.some(x=>x[0]===o.dmk))o.dmk='all';const mode=o.dmk;
  const ids=Object.values(T).sort((a,b)=>a.seed-b.seed).map(t=>t.id),wks=[...new Set(Object.values(T).flatMap(t=>(t.log||[]).map(l=>l.w)))].sort((a,b)=>a-b);
  if(!wks.length)return `<p class="orig">${L('Noch keine gespielten Wochen.','No weeks played yet.')}</p>`;
  const cols=mode==='all'?pairs.map(x=>({k:x.k,def:false,lab:x.p[2]})).concat(pairs.map(x=>({k:x.k,def:true,lab:x.p[3]}))):[{k:+mode.slice(1),def:mode[0]==='d',lab:''}];
  const win=(v,c)=>c.def?v>=0:v>0,val=(l,c)=>{const d=(c.def?l.ro:l.r).duels[c.k];return d?(c.def?-d.ex:d.ex):null};
  const all=[];for(const id of ids)for(const l of T[id].log||[])for(const c of cols){const v=val(l,c);if(v!=null)all.push(Math.abs(v))}
  all.sort((a,b)=>a-b);const S=Math.max(1,all[Math.floor(all.length*.75)]||1);
  const cs=19,lw=70,W=lw+wks.length*cs+28,H=18+ids.length*cs;let s='';
  wks.forEach((w,j)=>s+=`<text x="${lw+j*cs+cs/2}" y="12" text-anchor="middle" style="fill:var(--mute);font:700 8.5px var(--fnum)">${w}</text>`);
  s+=`<text x="${lw+wks.length*cs+14}" y="12" text-anchor="middle" style="fill:var(--mute);font:700 8.5px var(--fbody)">%</text>`;
  ids.forEach((a,i)=>{const t=T[a],y=16+i*cs;let won=0,tot=0;s+=`<text x="${lw-4}" y="${y+13}" text-anchor="end" style="fill:var(--ink);font:${a===me?800:600} 9px var(--fbody)">${t.seed}. ${esc(t.mgr.slice(0,9))}</text>`;
    wks.forEach((w,j)=>{const l=(t.log||[]).find(x=>x.w===w),x0=lw+j*cs;if(!l){s+=`<rect x="${x0}" y="${y}" width="${cs-1}" height="${cs-1}" style="fill:var(--line);opacity:.4"/>`;return}
      const vs=cols.map(c=>val(l,c)),ok=vs.filter((v,q)=>v!=null&&win(v,cols[q])).length,nn=vs.filter(v=>v!=null).length;won+=ok;tot+=nn;const sw=(cs-1)/cols.length;
      const tip=`${t.mgr} · ${L('Woche','week')} ${w} ${L('gegen','vs')} ${(T[l.op]||{}).mgr||nm(l.op)}: `+cols.map((c,q)=>{const v=vs[q];return v==null?'':`${mode==='all'?(c.def?L('Def. ','Def. '):'')+c.lab+' ':''}${win(v,c)?'✓':'✗'} ${v>0?'+':''}${f1(v)}`}).filter(Boolean).join(' · ');
      s+=`<g data-tip="${esc(tip)}" style="cursor:pointer">`+vs.map((v,q)=>v==null?'':`<rect x="${(x0+q*sw).toFixed(2)}" y="${y}" width="${(sw-(cols.length>1&&q<cols.length-1?.4:0)).toFixed(2)}" height="${cs-1}" style="fill:${win(v,cols[q])?'var(--c1)':'var(--c2)'};opacity:${(.15+Math.min(1,Math.abs(v)/S)*.75).toFixed(2)}"/>`).join('');
      if(cols.length>1)s+=`<line x1="${x0+sw*pairs.length}" x2="${x0+sw*pairs.length}" y1="${y}" y2="${y+cs-1}" style="stroke:var(--card,#fff);stroke-width:1.2"/>`;
      s+=`<text x="${x0+cs/2-.5}" y="${y+12.5}" text-anchor="middle" style="fill:var(--ink);font:700 8.5px var(--fnum);pointer-events:none;paint-order:stroke;stroke:var(--card,#fff);stroke-width:${cols.length>1?2:0}px">${cols.length>1?ok:Math.round(vs[0])}</text></g>`});
    s+=`<text x="${lw+wks.length*cs+14}" y="${y+13}" text-anchor="middle" style="fill:var(--ink);font:800 9px var(--fnum)">${tot?Math.round(won/tot*100):'–'}</text>`});
  const legend=mode==='all'?L(`Zeile = Team, Spalte = Woche. Jede Zelle ist in die ${cols.length} Duelle geteilt: links der eigene Angriff (${pairs.map(x=>x.p[2]).join(', ')}), rechts die eigene Defense (${pairs.map(x=>x.p[3]).join(', ')}). Rot = gewonnen bzw. gestoppt, türkis = verloren, kräftiger = deutlicher. Zahl = gewonnene Duelle der Woche. % = Quote der Saison.`,`Row = team, column = week. Each cell is split into the ${cols.length} duels: left the team's offense (${pairs.map(x=>x.p[2]).join(', ')}), right its defense (${pairs.map(x=>x.p[3]).join(', ')}). Red = won or stopped, teal = lost, stronger = clearer. Number = duels won that week. % = season rate.`)
    :L(`Zeile = Team, Spalte = Woche. Zahl = Vorsprung im Duell ${cols[0].def?'der eigenen Defense (gegnerische Offense-Punkte unter den eigenen IDP-Punkten)':'des eigenen Angriffs (Offense-Punkte minus gegnerische IDP-Punkte)'}. Rot = gewonnen, türkis = verloren. % = Siegquote.`,`Row = team, column = week. Number = margin in the duel ${cols[0].def?'of the team\'s defense (opposing offense points below its IDP points)':'of the team\'s offense (offense points minus opposing IDP points)'}. Red = won, teal = lost. % = win rate.`);
  return `<div class="ssels">${sel('dmk',opts,L('Duell','Duel'))}</div><div class="scroll"><svg viewBox="0 0 ${W} ${H}" class="chart" style="min-width:340px">${s}</svg></div><p class="orig stip" id="stip"></p><p class="orig">${legend}</p>`}
if(UX3){SPAGES.push(['dmat',()=>L('Duell-Matrix','Duel matrix')]);SFN.dmat=sDmat;
  SDESC.dmat=[`Jede Duell-Art Woche für Woche: Zeilen sind die Teams, Spalten die Wochen. Wahlweise eine Paarung (z. B. Angriff QB gegen DL) mit dem Vorsprung als Zahl oder alle Duelle zugleich in geteilten Zellen.`,`So sieht man, ob ein Team seine Duelle dauerhaft gewinnt oder nur in einzelnen Wochen, und welche Position bei wem wackelt. Dieselben Werte nutzt die Aufstellung für die Stärke der Gegner-Positionen.`,`Grundlage: Duell-Scoring aller gespielten Wochen. Gewonnen = Überschuss größer als 0, Stop = gegnerischer Überschuss höchstens 0. Farbstärke relativ zum oberen Viertel aller Vorsprünge.`,`Every duel type week by week: rows are teams, columns are weeks. Pick one pairing (e.g. offense QB vs DL) with the margin as number, or all duels at once in split cells.`,`It shows whether a team wins its duels consistently or only in single weeks, and which position wobbles for whom. The lineup uses the same values for the strength of opposing positions.`,`Basis: duel scoring of all played weeks. Won = surplus above 0, stop = opponent's surplus at most 0. Shading relative to the upper quartile of all margins.`]}
