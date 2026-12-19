// Detailansicht im Angriffs-Abschnitt (an Ort und Stelle, Bildschirmhöhe, ohne Pop-up)
//  a: Balken antippen (oder zur Gegenseite wischen) → Balken fährt an die gegenüberliegende Seite, daneben nur der
//     Balken des Gegners; Flüsse zu den Spielern weit auseinander, je Spieler alle punktenden Stats; Anteile im Balken.
//  b: Spieler antippen (in der Übersicht oder in a) → Balken = Punkte des Spielers, Flüsse zu seinen Einzel-Stats,
//     oben gegenüber „Chronologisch“. Zurück: vom Balken zur Bildschirmmitte wischen (b → a → Übersicht), × schließt.
//  Gilt für die Duelle, den Kicker und Turnover & ST. Farbe bleibt die des Teams (links rot, rechts türkis).
let DDET=null;
const DDC={L:'#e0142a',R:'#13a897'};
const ddStats=p=>(p&&p[7]||[]).filter(x=>x[2]).map(x=>`${x[1]!=null?cnt(x[1])+' ':''}${slab(x[0])}`).join(' · ');
const ddWeek=()=>typeof CW==='number'?CW:(D.next&&D.next.week);

function ddCard(mk){return [...document.querySelectorAll('.car .slot:not(.clone) .card.mu, .car-list .card.mu')].find(c=>c.dataset.mk===mk)||null}

/** Daten für die Ansicht: Titel, Teamfarbe, Seite des Balkens (edge), Einträge, Gegenbalken */
function ddData(card,st){
  const drive=card.querySelectorAll('.drives2>.drive')[st.di];if(!drive)return null;
  if(st.kind==='flow'){
    const el=drive.querySelectorAll('.flow[data-fid]')[st.i],F=el&&FLOWD[el.dataset.fid];if(!F)return null;
    const own=F[st.side],opp=F[st.side==='L'?'R':'L'],col=DDC[st.side],edge=st.side==='L'?'R':'L';
    if(st.mode==='b'){const e=own.items.find(x=>x.p[0]===st.pn);if(!e)return null;return ddPlayer(e.p,e.v,e.pe,col,edge,st)}
    return {title:F.lab,col,edge,pct:true,total:own.tot,counter:{v:opp.tot,col:DDC[st.side==='L'?'R':'L']},
      items:own.items.map(e=>({key:e.p[0],name:e.p[8]==='ol'?e.p[0]:short(e.p[0]),v:e.v,pe:e.pe,sub:e.pe?L('noch nicht gespielt · Projektion','not played yet · projection'):ddStats(e.p),pl:true}))};
  }
  if(st.kind==='kick'){
    const el=drive.querySelector('.kfgw[data-kfg]'),o=el&&KFG[el.dataset.kfg];if(!o)return null;
    const k=((o.me.pe||o.me.p)||[]).find(p=>p[2]==='K'),side=o.flip?'R':'L',col=DDC[side],edge=side==='L'?'R':'L';
    const d=ddPlayer(k||['Kicker','K','K',o.r.K||0,'K','',1,[]],o.r.K||0,!!o.pp,col,edge,st);
    d.title=`Kicker · ${kName(o.me)}`;d.counter={v:o.op.st||0,col:DDC[side==='L'?'R':'L'],lab:L('Stops','Stops')};return d;
  }
  if(st.kind==='tst'){
    const el=drive.querySelector('.tstw[data-tid]'),o=el&&TSTD[el.dataset.tid];if(!o)return null;
    const sd=o.side,bx=sd.bx||{},side=o.flip?'L':'R',col=DDC[side],edge=side==='L'?'R':'L',pe=typeof defPend==='function'&&defPend(sd);
    const items=BPL.filter(([k])=>bx[k]).map(([k,l,v])=>({key:k,name:bl(l),v:bx[k]*v,pe,sub:`${cnt(bx[k])}×`})).filter(x=>x.v>0);
    if(st.chrono&&st.chi)return {title:`Turnover & ST · ${sd.def||'–'}`,col,edge,chrono:true,total:st.chi.reduce((s,x)=>s+Math.max(0,x.v),0),items:st.chi.map((x,i)=>({key:'c'+i,name:x.l,v:x.v,sub:x.c||''}))};
    return {title:`Turnover & ST · ${sd.def||'–'}`,col,edge,chrono:true,chp:{_bp:{def:sd.def}},total:items.reduce((s,x)=>s+x.v,0),items};
  }
  return null;
}
/** Ansicht b: Spieler-Balken mit Einzel-Stats (oder chronologisch) */
function ddPlayer(p,v,pe,col,edge,st){
  const base={title:`${short(p[0])} · ${f1(v)}`,col,edge,chrono:!pe,chp:p,total:Math.max(0,v)};
  if(st.chrono&&st.chi)return {...base,items:st.chi.map((x,i)=>({key:'c'+i,name:x.l,v:x.v,sub:x.c||''}))};
  const it=(p[7]||[]).filter(x=>x[2]).map((x,i)=>({key:'s'+i,name:slab(x[0]),v:x[2],sub:x[1]!=null?cnt(x[1])+'×':''}));
  return {...base,items:it.length?it:[{key:'pj',name:pe?L('Projektion','Projection'):L('Keine Stats','No stats'),v:Math.max(0,v),pe,sub:pe?L('Spiel noch nicht begonnen','Game not started'):''}]};
}

function ddHeight(drive){const h=document.querySelector('header'),hb=h&&/sticky|fixed/.test(getComputedStyle(h).position)?h.getBoundingClientRect().bottom:0,a=drive.querySelector('.atk');
  return Math.max(380,Math.round((window.innerHeight||800)-hb-(a?a.offsetHeight:30)-26))}

/** Zeichnen: Balken am Rand (edge), Gegenbalken ganz außen, Flüsse zu den Einträgen über die ganze Höhe */
function ddDraw(d,W,H,anim){
  const top=74,bot=10,BH=H-top-bot,m=4,eR=d.edge==='R',cw=d.counter?12:0,gp=d.counter?6:0,bw=26;
  const xC=eR?W-m-cw:m,xB=eR?xC-gp-bw:m+cw+gp;
  const pos=d.items.filter(x=>x.v>0),tot=pos.reduce((s,x)=>s+x.v,0)||0,mx=Math.max(tot,d.counter?d.counter.v:0)||1;
  const bh=BH*tot/mx,ch=d.counter?BH*Math.max(0,d.counter.v)/mx:0,yb=top+BH;
  const n=Math.max(1,d.items.length),slot=BH/n,labW=Math.round((W-bw-cw-gp-2*m)*.52),lx0=eR?m:W-m-labW,lx1=eR?m+labW:W-m-labW,bx0=eR?xB:xB+bw;
  let s='',lab='',y=yb-bh;
  d.items.forEach((x,i)=>{const yc=top+(i+.5)*slot,h=x.v>0?bh*x.v/tot:0,c=d.col,op=x.pe?.35:1;
    if(h>0){const a=Math.max(2,Math.min(h,slot*.7)),xa=eR?lx1+4:lx1-4,mxp=(xa+bx0)/2;
      s+=`<path class="ddrib" d="M${xa},${yc-a/2} C${mxp},${yc-a/2} ${mxp},${y} ${bx0},${y} L${bx0},${y+h} C${mxp},${y+h} ${mxp},${yc+a/2} ${xa},${yc+a/2} Z" style="fill:${c};opacity:${x.pe?.14:.26}"/>`;
      s+=`<rect class="ddseg" x="${xB}" y="${y}" width="${bw}" height="${Math.max(.5,h-1)}" rx="2" style="fill:${c};opacity:${op}"/>`;
      if(d.pct&&h>=14)s+=`<text x="${xB+bw/2}" y="${y+h/2+3.5}" text-anchor="middle" style="fill:#fff;font:800 10px var(--fnum);pointer-events:none">${Math.round(x.v/(tot||1)*100)}%</text>`;
      y+=h}
    const neg=x.v<0;
    lab+=`<div class="ddl${eR?' r':''}${x.pe?' pe':''}" style="top:${yc}px;left:${lx0}px;width:${labW}px;--ln:${Math.max(1,Math.floor((slot-22)/13))}"${x.pl&&!x.pe?` data-ddp="${esc(x.key)}"`:x.pl?` data-ddp="${esc(x.key)}"`:''}><b>${esc(x.name)}</b> <span class="v${neg?' neg':''}">${f1(x.v)}</span>${x.sub?`<small>${esc(x.sub)}</small>`:''}</div>`});
  if(d.counter&&ch>0)s+=`<rect x="${xC}" y="${yb-ch}" width="${cw}" height="${ch}" rx="2" style="fill:${d.counter.col};opacity:.85"/><text x="${xC+cw/2}" y="${yb-ch-5}" text-anchor="middle" style="fill:${d.counter.col};font:800 10px var(--fnum)">${f1(d.counter.v)}</text>`;
  s+=`<text x="${xB+bw/2}" y="${yb-bh-6}" text-anchor="middle" style="fill:${d.col};font:900 13px var(--fnum)">${f1(tot)}</text>`;
  s+=`<rect data-ddbar="1" x="${eR?xB-14:0}" y="${top-10}" width="${bw+cw+gp+m+14}" height="${BH+20}" style="fill:transparent"/>`;
  const sh=eR?-(W*.42):W*.42;
  return `<svg class="ddsvg${anim?' anim':''}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="--ddx:${sh}px">${s}</svg><div class="ddlabs${anim?' anim':''}">${lab}</div>`;
}

function ddRender(card,st,anim){
  const drive=card&&card.querySelectorAll('.drives2>.drive')[st.di];if(!drive){DDET=null;return}
  const d=ddData(card,st);if(!d){ddClose();return}
  drive.classList.add('ddon');let box=drive.querySelector(':scope>.ddet');
  if(!box){box=document.createElement('div');box.className='ddet';drive.appendChild(box)}
  const H=ddHeight(drive);box.style.height=H+'px';const W=box.clientWidth||drive.clientWidth-16;
  const eR=d.edge==='R',cr=d.chrono?`<button class="ddch ${eR?'l':'r'}" data-ddch="1">${st.chrono?L('Nach Stat','By stat'):L('Chronologisch','Chronological')}</button>`:'';
  box.innerHTML=`<div class="ddhd"><span class="tsp">${esc(d.title)}</span></div><button class="ddx ${eR?'r':'l'}" data-ddx="1" aria-label="${L('Schließen','Close')}">×</button>${cr}${st.load?`<p class="ddload">${L('Lade Play-by-Play von ESPN …','Loading play-by-play from ESPN …')}</p>`:''}${st.err?`<p class="ddload">${esc(st.err)}</p>`:''}${ddDraw(d,W,H,anim)}`;
}
function ddOpen(card,st){
  const was=DDET;DDET=st;const drive=card.querySelectorAll('.drives2>.drive')[st.di];
  // andere Ansicht im selben Kasten schließen
  card.querySelectorAll('.drives2>.drive.ddon').forEach(dv=>{if(dv!==drive){dv.classList.remove('ddon');dv.querySelector(':scope>.ddet')?.remove()}});
  ddRender(card,st,!was||was.mode!==st.mode||was.i!==st.i||was.kind!==st.kind);
  // Abschnitt bündig unter die Kopfzeile scrollen, damit die Bildschirmhöhe genutzt wird
  if(drive){const h=document.querySelector('header'),hb=h&&/sticky|fixed/.test(getComputedStyle(h).position)?h.getBoundingClientRect().bottom:0;
    window.scrollTo({top:Math.max(0,drive.getBoundingClientRect().top+scrollY-hb-4),behavior:'smooth'})}
}
function ddClose(){if(!DDET)return;const card=ddCard(DDET.mk);DDET=null;
  if(card)card.querySelectorAll('.drives2>.drive.ddon').forEach(dv=>{const b=dv.querySelector(':scope>.ddet');if(b){b.classList.add('out');setTimeout(()=>{b.remove();dv.classList.remove('ddon')},170)}else dv.classList.remove('ddon')})}
function ddBack(){if(!DDET)return;const card=ddCard(DDET.mk);if(!card){DDET=null;return}
  if(DDET.mode==='b'&&DDET.from==='a'){ddOpen(card,{...DDET,mode:'a',pn:null,chrono:false,chi:null,from:null});return}
  ddClose()}
function ddRestore(){if(!DDET)return;const card=ddCard(DDET.mk);if(!card){DDET=null;return}ddRender(card,DDET,false)}

async function ddChrono(){const st=DDET;if(!st)return;const card=ddCard(st.mk);if(!card)return;
  if(st.chrono){DDET={...st,chrono:false,chi:null,err:null};ddRender(card,DDET,false);return}
  const d=ddData(card,{...st,chrono:false});if(!d||!d.chp)return;
  DDET={...st,load:true,err:null};ddRender(card,DDET,false);
  try{const ev=await chronoItems(d.chp,ddWeek());if(DDET!==null&&DDET.mk===st.mk){DDET={...st,chrono:true,chi:ev.slice().reverse(),load:false,err:ev.length?null:L('Keine punkterelevanten Plays bei ESPN gefunden.','No scoring plays found at ESPN.')};if(!ev.length)DDET.chrono=false;ddRender(card,DDET,false)}}
  catch(e){DDET={...st,load:false,err:L('ESPN-Daten sind gerade nicht abrufbar.','ESPN data is not available right now.')};ddRender(card,DDET,false)}}

/** Klicks im Spieltag: true = erledigt (dann kein Pop-up) */
function ddClick(e){
  if(state.look!=='silver')return false;
  const box=e.target.closest('.ddet');
  if(box){if(e.target.closest('[data-ddx]')){ddClose();return true}
    if(e.target.closest('[data-ddch]')){ddChrono();return true}
    const it=e.target.closest('[data-ddp]');if(it&&DDET&&DDET.mode==='a'&&DDET.kind==='flow'){const card=ddCard(DDET.mk);if(card)ddOpen(card,{...DDET,mode:'b',pn:it.dataset.ddp,from:'a',chrono:false,chi:null});return true}
    return true}
  const card=e.target.closest('.card.mu');if(!card||DDSWIPED){DDSWIPED=false;return !!card&&!!e.target.closest('.flow,.kfgw')}
  const drive=e.target.closest('.drives2>.drive');if(!drive)return false;const di=[...drive.parentNode.children].indexOf(drive);
  const fl=e.target.closest('.flow[data-fid]');
  if(fl){const i=[...drive.querySelectorAll('.flow[data-fid]')].indexOf(fl),ps=e.target.closest('[data-ps]'),db=e.target.closest('[data-db]');
    if(ps){const p=BKP[ps.dataset.fbkp];if(p){ddOpen(card,{mk:card.dataset.mk,di,kind:'flow',i,side:ps.dataset.ps,mode:'b',pn:p[0],from:null});return true}}
    const r=fl.getBoundingClientRect(),side=db?db.dataset.db:(e.clientX<r.left+r.width/2?'L':'R');
    ddOpen(card,{mk:card.dataset.mk,di,kind:'flow',i,side,mode:'a'});return true}
  if(e.target.closest('.kfgw[data-kfg]')){ddOpen(card,{mk:card.dataset.mk,di,kind:'kick',i:0,mode:'b'});return true}
  if(e.target.closest('.tstw[data-tid]')){ddOpen(card,{mk:card.dataset.mk,di,kind:'tst',i:0,mode:'b'});return true}
  return false}

// Wischen: Balken in der Übersicht zur Gegenseite → a; in der Detailansicht vom Balken zur Mitte → zurück
let DDSW=null,DDSWIPED=false;
document.addEventListener('pointerdown',e=>{if(state.look!=='silver'||!e.target.closest)return;
  const db=e.target.closest('.flow [data-db]'),bar=e.target.closest('.ddet [data-ddbar]');
  if(db||bar)DDSW={x:e.clientX,y:e.clientY,db:db?db.dataset.db:null,bar:!!bar,el:e.target};else DDSW=null},true);
document.addEventListener('pointermove',e=>{if(!DDSW)return;const dx=e.clientX-DDSW.x,dy=e.clientY-DDSW.y;if(Math.abs(dy)>Math.abs(dx)*1.2&&Math.abs(dy)>14){DDSW=null;return}
  if(Math.abs(dx)<46)return;const s=DDSW;DDSW=null;DDSWIPED=true;setTimeout(()=>DDSWIPED=false,450);
  if(s.db){if((s.db==='L'&&dx>0)||(s.db==='R'&&dx<0)){const fl=s.el.closest('.flow[data-fid]'),card=fl&&fl.closest('.card.mu'),drive=fl&&fl.closest('.drives2>.drive');if(!card||!drive)return;
      ddOpen(card,{mk:card.dataset.mk,di:[...drive.parentNode.children].indexOf(drive),kind:'flow',i:[...drive.querySelectorAll('.flow[data-fid]')].indexOf(fl),side:s.db,mode:'a'})}return}
  if(s.bar&&DDET){const card=ddCard(DDET.mk),d=card&&ddData(card,DDET);if(d&&((d.edge==='R'&&dx<0)||(d.edge==='L'&&dx>0)))ddBack()}},true);
['pointerup','pointercancel'].forEach(ev=>document.addEventListener(ev,()=>{DDSW=null},true));
window.addEventListener('resize',()=>{if(DDET)ddRestore()});
