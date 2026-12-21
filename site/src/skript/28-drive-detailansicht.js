// Detailansicht im Angriffs-Abschnitt (an Ort und Stelle, Bildschirmhöhe, ohne Pop-up)
//  a: Balken antippen → Balken fährt an die gegenüberliegende Seite, daneben nur der
//     Balken des Gegners; Flüsse zu den Spielern weit auseinander, je Spieler alle punktenden Stats; Anteile im Balken.
//  b: Spieler antippen (in der Übersicht oder in a) → Balken = Punkte des Spielers, Flüsse zu seinen Einzel-Stats,
//     oben gegenüber „Chronologisch“. Balken antippen: in a → Spieler des Segments (b), in b → Stat/Chronologisch; ← eine Ebene zurück, × schließt;
//     in a wechselt ein Tipp auf den Gegnerbalken zur Ansicht a der Gegenseite.
//  Gilt für die Duelle, den Kicker und Turnover & ST. Farbe bleibt die des Teams (links rot, rechts türkis).
let DDET=null;
const DDC={L:'#e0142a',R:'#13a897'};
const ddStats=p=>(p&&p[7]||[]).filter(x=>x[2]).map(x=>({t:`${x[1]!=null?cnt(x[1])+' ':''}${slab(x[0])}`,v:x[2]}));
const ddWeek=()=>typeof CW==='number'?CW:(D.next&&D.next.week);

function ddCard(mk){return [...document.querySelectorAll('.car .slot:not(.clone) .card.mu, .car-list .card.mu')].find(c=>c.dataset.mk===mk)||null}

/** Daten für die Ansicht: Titel, Teamfarbe, Seite des Balkens (edge), Einträge, Gegenbalken */
function ddData(card,st){
  const drive=card.querySelectorAll('.drives2>.drive')[st.di];if(!drive)return null;
  if(st.kind==='flow'){
    const el=drive.querySelectorAll('.flow[data-fid]')[st.i],F=el&&FLOWD[el.dataset.fid];if(!F)return null;
    const own=F[st.side],opp=F[st.side==='L'?'R':'L'],col=DDC[st.side],edge=st.side==='L'?'R':'L';
    if(st.mode==='b'){const e=own.items.find(x=>x.p[0]===st.pn);if(!e)return null;return ddPlayer(e.p,e.v,e.pe,col,edge,st)}
    return {title:F.lab,col,edge,pct:true,flip:true,total:own.tot,counter:{v:opp.tot,col:DDC[st.side==='L'?'R':'L']},
      items:own.items.map(e=>({key:e.p[0],name:e.p[8]==='ol'?e.p[0]:short(e.p[0]),v:e.v,pe:e.pe,list:e.pe?[{t:L('noch nicht gespielt · Projektion','not played yet · projection'),v:null}]:ddStats(e.p),pl:true}))};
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
  const base={title:`${short(p[0])} · ${f1(v)}`,pname:p[8]==='ol'||p[0]==='Kicker'?null:p[0],col,edge,chrono:!pe,chp:p,total:Math.max(0,v)};
  if(st.chrono&&st.chi)return {...base,items:st.chi.map((x,i)=>({key:'c'+i,name:x.l,v:x.v,sub:x.c||'',miss:x.miss}))};
  const it=(p[7]||[]).filter(x=>x[2]).map((x,i)=>({key:'s'+i,name:slab(x[0]),v:x[2],sub:x[1]!=null?cnt(x[1])+'×':''}));
  return {...base,items:it.length?it:[{key:'pj',name:pe?L('Projektion','Projection'):L('Keine Stats','No stats'),v:Math.max(0,v),pe,sub:pe?L('Spiel noch nicht begonnen','Game not started'):''}]};
}

function ddHeight(drive){const h=document.querySelector('header'),hb=h&&/sticky|fixed/.test(getComputedStyle(h).position)?h.getBoundingClientRect().bottom:0,a=drive.querySelector('.atk');
  return Math.max(380,Math.round((window.innerHeight||800)-hb-(a?a.offsetHeight:30)-26))}

/** Zeichnen: Balken am Rand (edge), Gegenbalken ganz außen, Flüsse zu den Einträgen.
 *  Höhe je Eintrag nach Platzbedarf (Kopfzeile + Stat-Liste); reicht die Bildschirmhöhe nicht, wird erst enger
 *  gesetzt, dann einzeilig, und erst zuletzt wird der Kasten höher (Scrollen nur, wenn unvermeidbar). */
function ddDraw(d,W,H0,anim){
  const top=74,bot=10,m=1,eR=d.edge==='R',bw=26,cw=d.counter?bw:0,gp=d.counter?5:0,n=Math.max(1,d.items.length);
  const nl=x=>x.list?x.list.length:(x.sub?1:0);
  const need=(hd,lh,pd,one)=>d.items.reduce((s,x)=>s+(one?hd:hd+nl(x)*lh)+pd,0);
  let BH=H0-top-bot,cfg={hd:18,lh:14,pd:8,cls:''};
  if(need(18,14,8)>BH)cfg={hd:16,lh:12,pd:4,cls:' tight'};
  if(need(cfg.hd,cfg.lh,cfg.pd)>BH&&!d.items.some(x=>x.list&&x.list.length>1))cfg={hd:15,lh:0,pd:2,cls:' one',one:true};
  const nd=need(cfg.hd,cfg.lh,cfg.pd,cfg.one);if(nd>BH)BH=nd;const H=BH+top+bot,extra=(BH-nd)/n;
  const pos=d.items.filter(x=>x.v>0),tot=pos.reduce((s,x)=>s+x.v,0)||0,mx=Math.max(tot,d.counter?d.counter.v:0)||1;
  const xC=eR?W-m-cw:m,xB=eR?xC-gp-bw:m+cw+gp;
  const bh=BH*tot/mx,ch=d.counter?BH*Math.max(0,d.counter.v)/mx:0,yb=top+BH;
  const labW=Math.round((W-bw-cw-gp-2*m)*(cfg.one?.6:.66)),lx0=eR?m:W-m-labW,lx1=eR?m+labW:W-m-labW,bx0=eR?xB:xB+bw;
  const negs=d.items.filter(x=>x.v<0),ng=negs.reduce((s,x)=>s-x.v,0),nh=Math.min(bh,bh*ng/(tot||1));
  let s0=`<rect data-ddbar="1" x="${xB-6}" y="${top-24}" width="${bw+12}" height="${BH+30}" style="fill:transparent;cursor:pointer"/>`;
  let s='',lab='',y=yb-bh,y0=top,yn=yb-bh,cut='';
  if(nh>0)s+=`<defs><mask id="ddm"><rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/><rect x="${xB+1.5}" y="${yb-bh+1.5}" width="${bw-3}" height="${Math.max(0,nh-3)}" rx="1.5" fill="#000"/></mask></defs><g mask="url(#ddm)">`;
  d.items.forEach(x=>{const hb=(cfg.one?cfg.hd:cfg.hd+nl(x)*cfg.lh)+cfg.pd+extra,yc=y0+hb/2,h=x.v>0?bh*x.v/tot:0,c=d.col;
    if(x.v<0&&nh>0){const hn=nh*(-x.v)/ng,a=Math.max(2,Math.min(hn,hb*.75)),xa=eR?lx1+4:lx1-4,mxp=(xa+bx0)/2;
      cut+=`<path class="ddrib" d="M${xa},${yc-a/2} C${mxp},${yc-a/2} ${mxp},${yn} ${bx0},${yn} L${bx0},${yn+hn} C${mxp},${yn+hn} ${mxp},${yc+a/2} ${xa},${yc+a/2} Z" style="fill:${c};fill-opacity:.08;stroke:${c};stroke-opacity:.75;stroke-width:1;stroke-dasharray:3 2"/>`;
      cut+=`<rect x="${xB+.5}" y="${yn+.5}" width="${bw-1}" height="${Math.max(.5,hn-1)}" rx="2" style="fill:${c};fill-opacity:.1;stroke:${c};stroke-width:1;stroke-dasharray:3 2"${x.pl?` data-ddp="${esc(x.key)}"`:''}/>`;
      yn+=hn}
    if(h>0){const a=Math.max(2,Math.min(h,hb*.75)),xa=eR?lx1+4:lx1-4,mxp=(xa+bx0)/2;
      s+=`<path class="ddrib" d="M${xa},${yc-a/2} C${mxp},${yc-a/2} ${mxp},${y} ${bx0},${y} L${bx0},${y+h} C${mxp},${y+h} ${mxp},${yc+a/2} ${xa},${yc+a/2} Z" style="${x.miss?`fill:${c};fill-opacity:.07;stroke:${c};stroke-opacity:.7;stroke-dasharray:3 2`:`fill:${c};opacity:${x.pe?.2:.5}`}"/>`;
      s+=`<rect class="ddseg" x="${xB}" y="${y}" width="${bw}" height="${Math.max(.5,h-1)}" rx="2" style="${x.miss?`fill:${c};fill-opacity:.12;stroke:${c};stroke-width:1.2;stroke-dasharray:3 2`:`fill:${c};opacity:${x.pe?.35:1}`};cursor:pointer"${x.pl?` data-ddp="${esc(x.key)}"`:''}/>`;
      if(d.pct&&h>=14)s+=`<text x="${xB+bw/2}" y="${y+h/2+3.5}" text-anchor="middle" style="fill:#fff;font:800 10px var(--fnum);pointer-events:none">${Math.round(x.v/(tot||1)*100)}%</text>`;
      y+=h}
    const neg=x.v<0,v=`<span class="v${neg?' neg':''}">${f1(x.v)}</span>`;
    const body=cfg.one?`<div class="hd"><b>${esc(x.name)}</b>${x.sub?`<small>${esc(x.sub)}</small>`:''}${v}</div>`
      :`<div class="hd"><b>${esc(x.name)}</b>${v}</div>`+(x.list?`<ul>${x.list.map(z=>`<li><span>${esc(z.t)}</span>${z.v!=null?`<i class="${z.v<0?'neg':''}">${f1(z.v)}</i>`:''}</li>`).join('')}</ul>`:x.sub?`<small>${esc(x.sub)}</small>`:'');
    lab+=`<div class="ddl${eR?' r':''}${x.pe?' pe':''}${cfg.cls}" style="top:${y0+cfg.pd/2+extra/2}px;left:${lx0}px;width:${labW}px;--lh:${cfg.lh}px"${x.pl?` data-ddp="${esc(x.key)}"`:''}>${body}</div>`;
    y0+=hb});
  if(nh>0)s+='</g>'+cut;
  if(d.counter&&ch>0)s+=`<rect x="${xC}" y="${yb-ch}" width="${cw}" height="${ch}" rx="2" style="fill:${d.counter.col};opacity:.85"/><text x="${xC+cw/2}" y="${yb-ch-5}" text-anchor="middle" style="fill:${d.counter.col};font:800 10px var(--fnum)">${f1(d.counter.v)}</text>`;
  s+=`<text x="${xB+bw/2}" y="${yb-bh-6}" text-anchor="middle" style="fill:${d.col};font:900 13px var(--fnum)">${f1(tot-ng)}</text>`;
  // Tippflächen: eigener Balken = zurück, Gegnerbalken (nur Ansicht a) = Seite wechseln
  if(d.counter&&d.flip)s+=`<rect data-ddcb="1" x="${eR?xC-3:0}" y="${top-24}" width="${cw+m+3}" height="${BH+30}" style="fill:transparent;cursor:pointer"/>`;
  const sh=eR?-(W*.42):W*.42;
  return [`<svg class="ddsvg${anim?' anim':''}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="--ddx:${sh}px">${s0}${s}</svg><div class="ddlabs${anim?' anim':''}">${lab}</div>`,H];
}

function ddRender(card,st,anim){
  const drive=card&&card.querySelectorAll('.drives2>.drive')[st.di];if(!drive){DDET=null;return}
  const d=ddData(card,st);if(!d){ddClose();return}
  drive.classList.add('ddon');let box=drive.querySelector(':scope>.ddet');
  if(!box){box=document.createElement('div');box.className='ddet';drive.appendChild(box)}
  const W=box.clientWidth||drive.clientWidth-16,[html,H]=ddDraw(d,W,ddHeight(drive),anim);box.style.height=H+'px';
  const eR=d.edge==='R',cr=d.chrono?`<button class="ddch ${eR?'l':'r'}" data-ddch="1" style="--c:${d.col}">${st.chrono?L('Stats','Stats'):L('Chron.','Chron.')}</button>`:'';
  box.innerHTML=`<div class="ddhd"><span class="tsp${d.pname?' ddpl':''}"${d.pname?` data-player="${esc(d.pname)}" role="link"`:''}>${esc(d.title)}${d.pname?' ›':''}</span></div><button class="ddx ${eR?'r':'l'}" data-ddx="1" aria-label="${L('Schließen','Close')}">×</button><button class="ddbk ${eR?'r':'l'}" data-ddbk="1" aria-label="${L('Zurück','Back')}">←</button>${cr}${st.load?`<p class="ddload">${L('Lade Play-by-Play von ESPN …','Loading play-by-play from ESPN …')}</p>`:''}${st.err?`<p class="ddload">${esc(st.err)}</p>`:''}${html}${st.mode==='a'&&d.flip?`<div class="ddhint">${L('Spieler antippen für mehr Infos','tap player for more info')}</div>`:''}`;
}
function ddOpen(card,st){
  const was=DDET;DDET=st;const drive=card.querySelectorAll('.drives2>.drive')[st.di];
  // andere Ansicht im selben Kasten schließen
  card.querySelectorAll('.drives2>.drive.ddon').forEach(dv=>{if(dv!==drive){dv.classList.remove('ddon');dv.querySelector(':scope>.ddet')?.remove()}});
  ddRender(card,st,!was||was.mode!==st.mode||was.i!==st.i||was.kind!==st.kind||was.side!==st.side);
  // Abschnitt bündig unter die Kopfzeile scrollen, damit die Bildschirmhöhe genutzt wird
  if(drive){const h=document.querySelector('header'),hb=h&&/sticky|fixed/.test(getComputedStyle(h).position)?h.getBoundingClientRect().bottom:0;
    window.scrollTo({top:Math.max(0,drive.getBoundingClientRect().top+scrollY-hb-4),behavior:'smooth'})}
}
function ddClose(){if(!DDET)return;const card=ddCard(DDET.mk);DDET=null;
  if(card)card.querySelectorAll('.drives2>.drive.ddon').forEach(dv=>{const b=dv.querySelector(':scope>.ddet');if(b){b.classList.add('out');setTimeout(()=>{b.remove();dv.classList.remove('ddon')},170)}else dv.classList.remove('ddon')})}
function ddBack(){if(!DDET)return;const card=ddCard(DDET.mk);if(!card){DDET=null;return}
  if(DDET.mode==='b'&&DDET.kind==='flow'){ddOpen(card,{...DDET,mode:'a',pn:null,chrono:false,chi:null,from:null});return}
  ddClose()}
function ddRestore(){if(!DDET)return;if((location.hash||'#woche')!=='#woche'){if(!DDET.ret)DDET=null;return}const card=ddCard(DDET.mk);if(!card){DDET=null;return}ddRender(card,DDET,false);
  if(DDET.ret){DDET.ret=0;const dv=card.querySelectorAll('.drives2>.drive')[DDET.di],h=document.querySelector('header'),hb=h&&/sticky|fixed/.test(getComputedStyle(h).position)?h.getBoundingClientRect().bottom:0;if(dv)setTimeout(()=>window.scrollTo({top:Math.max(0,dv.getBoundingClientRect().top+scrollY-hb-4)}),60)}}

/** Abgeschlossenes Spiel: stimmt die Play-by-Play-Summe mit den Sleeper-Punkten überein? Die Differenz wird als
 *  gestrichelter Block gezeigt, mit den Stats, die bei ESPN fehlen (Sleeper-Anzahl minus erkannte Anzahl). */
function ddMissing(p,ev){if(!p||p._bp||p.pend||!Array.isArray(p))return null;
  const fin=!FLOWLIVE||(p[8]==='fin'&&p[9]!=='live');if(!fin)return null;
  const sum=ev.reduce((s,x)=>s+(x.v||0),0),diff=Math.round(((p[3]||0)-sum)*100)/100;if(Math.abs(diff)<.05)return null;
  const cum=ev.cum||{},cand=(p[7]||[]).filter(x=>x[2]&&x[1]).map(x=>{const m=x[1]-(cum[x[0]]||0);return {k:x[0],m,pt:Math.round(m*x[2]/x[1]*100)/100}}).filter(x=>Math.abs(x.pt)>=.05&&Math.abs(x.m)>.01).sort((a,b)=>Math.abs(b.pt)-Math.abs(a.pt)).slice(0,3);
  return {l:L('Fehlt im Play-by-Play','Not in play-by-play'),c:cand.length?cand.map(x=>`${slab(x.k)} ${x.m>0?'+':''}${cnt(Math.round(x.m*100)/100)} · ${f1(x.pt)}`).join(', '):L('Differenz zu Sleeper','difference to Sleeper'),v:diff,miss:true}}
async function ddChrono(){const st=DDET;if(!st)return;const card=ddCard(st.mk);if(!card)return;
  if(st.chrono){DDET={...st,chrono:false,chi:null,err:null};ddRender(card,DDET,false);return}
  const d=ddData(card,{...st,chrono:false});if(!d||!d.chp)return;
  DDET={...st,load:true,err:null};ddRender(card,DDET,false);
  try{const ev=await chronoItems(d.chp,ddWeek());if(DDET!==null&&DDET.mk===st.mk){const chi=ev.slice().reverse(),ms=ddMissing(d.chp,ev);if(ms)chi.unshift(ms);DDET={...st,chrono:true,chi,load:false,err:ev.length?null:L('Keine punkterelevanten Plays bei ESPN gefunden.','No scoring plays found at ESPN.')};if(!ev.length)DDET.chrono=false;ddRender(card,DDET,false)}}
  catch(e){DDET={...st,load:false,err:L('ESPN-Daten sind gerade nicht abrufbar.','ESPN data is not available right now.')};ddRender(card,DDET,false)}}

/** Klicks im Spieltag: true = erledigt (dann kein Pop-up) */
// liegt der Tipp auf dem Text (nicht nur im Kasten daneben)?
function ddOnText(el,e){try{const r=document.createRange();r.selectNodeContents(el);return [...r.getClientRects()].some(q=>q.width>0&&e.clientX>=q.left-6&&e.clientX<=q.right+6&&e.clientY>=q.top-4&&e.clientY<=q.bottom+4)}catch(x){return true}}
function ddClick(e){
  if(state.look!=='silver')return false;
  const kc=e.target.closest('.kcw[data-kc]');if(kc){kToggle(kc,e.target.closest('[data-kb]'),e.target.closest('[data-kv]'));return true}
  const box=e.target.closest('.ddet');if(box&&e.target.closest('[data-player]')){if(DDET)DDET.ret=1;return false}
  if(box){if(e.target.closest('[data-ddx]')){ddClose();return true}
    if(e.target.closest('[data-ddch]')){ddChrono();return true}
    if(e.target.closest('[data-ddcb]')&&DDET&&DDET.mode==='a'){const card=ddCard(DDET.mk);if(card)ddOpen(card,{...DDET,side:DDET.side==='L'?'R':'L'});return true}
    if(e.target.closest('[data-ddbk]')){ddBack();return true}
    const it=e.target.closest('[data-ddp]');
    if(DDET&&DDET.mode==='b'&&(e.target.closest('[data-ddbar],.ddseg,.ddsvg rect')||it)){{const card=ddCard(DDET.mk),d=card&&ddData(card,{...DDET,chrono:false});if(d&&d.chrono)ddChrono()}return true}
    if(it&&DDET&&DDET.mode==='a'&&DDET.kind==='flow'&&(!UX3||ddOnText(it,e))){const card=ddCard(DDET.mk);if(card)ddOpen(card,{...DDET,mode:'b',pn:it.dataset.ddp,from:'a',chrono:false,chi:null});return true}
    // UX3: Tipp auf freie Fläche (Rand gegenüber den Balken, unter den Spielern, neben dem Text) = eine Ebene zurück
    if(UX3&&!e.target.closest('[data-ddbar],.ddseg,.ddrib,button,.ddhd')&&!(e.target.closest('.ddsvg rect')&&!e.target.closest('.ddbg'))&&!(e.target.closest('.ddl')&&ddOnText(e.target.closest('.ddl'),e)))ddBack();
    return true}
  const card=e.target.closest('.card.mu');if(!card)return false;
  const drive=e.target.closest('.drives2>.drive');if(!drive)return false;const di=[...drive.parentNode.children].indexOf(drive);
  const fl=e.target.closest('.flow[data-fid]');
  if(fl){const i=[...drive.querySelectorAll('.flow[data-fid]')].indexOf(fl),ps=e.target.closest('[data-ps]'),db=e.target.closest('[data-db]');
    // UX3: Tipp neben Spieler und Balken klappt den Drive zu
    if(UX3&&!ps&&!db){const w=fl.closest('.ux3fw');if(w&&typeof ux3Morph==='function'&&!w.classList.contains('col')){UX3COL.add(w.dataset.ux3k);ux3Morph(w,true);return true}}
    if(ps){const p=BKP[ps.dataset.fbkp];if(p){ddOpen(card,{mk:card.dataset.mk,di,kind:'flow',i,side:ps.dataset.ps,mode:'b',pn:p[0],from:null});return true}}
    const r=fl.getBoundingClientRect(),side=db?db.dataset.db:(e.clientX<r.left+r.width/2?'L':'R');
    ddOpen(card,{mk:card.dataset.mk,di,kind:'flow',i,side,mode:'a'});return true}
  if(e.target.closest('.kfgw[data-kfg]')){ddOpen(card,{mk:card.dataset.mk,di,kind:'kick',i:0,mode:'b'});return true}
  if(e.target.closest('.tstw[data-tid]')){ddOpen(card,{mk:card.dataset.mk,di,kind:'tst',i:0,mode:'b'});return true}
  return false}

window.addEventListener('resize',()=>{if(DDET)ddRestore()});
