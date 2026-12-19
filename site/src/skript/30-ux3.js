/* ===== Beta II (ux3): Design-Audit Phase 1–3 =====
   Nur in der Beta-II-Variante gebaut (site/build.mjs ux3). Gilt, wenn <html> die Klasse ux3 trägt (Loader unter /beta2/).
   G2 Mindestgröße in Grafiken · G6 Trefferflächen · G7 Beschreibung für VoiceOver · G15 Anmelden in der Kopfzeile
   N3 Drive-Chart auf dem Spielfeld (Spieltag) · N5 Duell-Matrix über die Saison (Statistik) */

// G7 · N6: ein Satz je Duell, aus Sicht des angreifenden Teams
function ux3Satz(x){const o=x.lo,d=x.ld;
  if(x.direct)return L(`${o} punktet direkt: +${f1(x.val)}`,`${o} scores directly: +${f1(x.val)}`);
  if(!x.fg)return L(`${o} schlägt ${d} um ${f1(x.ex)}`,`${o} beats ${d} by ${f1(x.ex)}`);
  return L(`${d} stoppt ${o}, ${f1(x.O)} : ${f1(x.D)}`,`${d} stops ${o}, ${f1(x.O)} : ${f1(x.D)}`)}

// G2: Text in Grafiken nie kleiner als 11 px auf dem Bildschirm · G6: Trefferflächen um kleine Grafik-Ziele
function ux3Fix(root){root=root||document;
  root.querySelectorAll('svg text').forEach(t=>{const svg=t.ownerSVGElement;if(!svg||svg.closest('.wheel'))return;const m=svg.getScreenCTM();if(!m||!m.a)return;
    if(t.dataset.ux3fs==null)t.dataset.ux3fs=parseFloat(getComputedStyle(t).fontSize)||0;const fs=+t.dataset.ux3fs;if(!fs)return;
    if(fs*m.a<10.95)t.style.fontSize=(11/m.a).toFixed(2)+'px';else if(t.style.fontSize&&t.dataset.ux3fs)t.style.fontSize=''});
  root.querySelectorAll('svg g[data-kb]').forEach(g=>{if(g.querySelector('.ux3hit'))return;const svg=g.ownerSVGElement,m=svg&&svg.getScreenCTM();if(!m||!m.a)return;let b;try{b=g.getBBox()}catch(_){return}
    const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('class','ux3hit');c.setAttribute('cx',b.x+b.width/2);c.setAttribute('cy',b.y+b.height/2);c.setAttribute('r',(15/m.a).toFixed(1));c.setAttribute('style','fill:transparent;pointer-events:all');g.appendChild(c)})}

// nach jedem Zeichnen: offene Flüsse wiederherstellen, Mindestgrößen, Anmelden-Knopf
function ux3After(){if(!UX3)return;
  requestAnimationFrame(()=>ux3Fix(document));
  const h=document.querySelector('header .hrow');if(h&&globalThis.fflLogin&&!document.getElementById('ux3login')){const b=document.createElement('button');b.id='ux3login';b.type='button';b.setAttribute('aria-label',L('Anmelden','Sign in'));b.title=L('Anmelden','Sign in');b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>';b.addEventListener('click',()=>globalThis.fflLogin());const tools=h.querySelector('.tools');if(tools)tools.prepend(b);else h.appendChild(b)}}
if(UX3){const _kt=kToggle;kToggle=function(){const r=_kt.apply(this,arguments);setTimeout(()=>ux3Fix(document),60);setTimeout(()=>ux3Fix(document),420);return r};
  addEventListener('resize',()=>{clearTimeout(ux3After._t);ux3After._t=setTimeout(()=>ux3Fix(document),200)})}

// G1: von fitNames verkleinerte Namen auf die Schrift-Skala setzen (nie unter 11 px), notfalls mit „…“
if(UX3){const SC=[34,28,22,17,15,13,11],snapDown=px=>SC.find(s=>s<=px+.01)||11;const _fn=fitNames;
  fitNames=function(){const r=_fn.apply(this,arguments);document.querySelectorAll('.card.mu .tm[style*="font-size"],.card.mu .atk-t[style*="font-size"],.card.mu .atk-v[style*="font-size"]').forEach(el=>{const fs=parseFloat(el.style.fontSize);if(fs)el.style.setProperty('font-size',snapDown(fs)+'px','important');if(el.scrollWidth>el.clientWidth+1){el.style.setProperty('overflow','hidden');el.style.setProperty('text-overflow','ellipsis');el.title=el.textContent}});return r}}

// G11: Matrix-Regen gehört zu einem entfernten Look; in Beta II fehlt der Teil, render() ruft ihn weiter auf
function rainSync(){}

// ===== N3: Drive-Chart – jedes Duell als Drive auf dem Spielfeld =====
// Länge des Drives = Anteil der Defense-Punkte, den die Offense überwindet (Offense ÷ Defense, höchstens 100 %).
// Mehr Offense- als Defense-Punkte = Touchdown (der Überschuss zählt). Sonst Stop an dieser Stelle: FG je Duell, wenn der Kicker-Floor > 0 ist, sonst Punt.
const UX3ANIM=new Set(),UX3FD={};let UX3FN=0;
const ux3Yd=y=>y<=50?L(`eigene ${y}`,`own ${y}`):L(`gegn. ${100-y}`,`opp ${100-y}`);
function ux3Field(r,flip,me,op){if(!r||!r.duels||!r.duels.length)return '';
  const W=360,EZ=36,x0=EZ,x1=W-EZ,YD=(x1-x0)/100,RH=40,top=6,n=r.duels.length,fy=top,fh=n*RH,H=top+fh+40;
  const CA=flip?'#13a897':'#e0142a',CD=flip?'#e0142a':'#13a897',TA=flip?'var(--ux3tb)':'var(--ux3ta)',TD=flip?'var(--ux3ta)':'var(--ux3tb)';
  const X=yd=>flip?x1-yd*YD:x0+yd*YD,ezA=flip?[0,x0]:[x1,W],ezO=flip?[x1,W]:[0,x0],mxEx=Math.max(1,UX3MX||0,...r.duels.map(x=>x.direct?x.val:Math.max(0,x.ex))),an=a=>flip?(a==='start'?'end':a==='end'?'start':a):a;
  const key=[me.t,op.t,typeof CW==='number'?CW:'',flip?1:0].join('|'),anim=!UX3ANIM.has(key);UX3ANIM.add(key);
  let s=`<rect x="${x0}" y="${fy}" width="${x1-x0}" height="${fh}" style="fill:#1d9e75;fill-opacity:.09"/><rect x="${ezA[0]}" y="${fy}" width="${EZ}" height="${fh}" style="fill:${CD};fill-opacity:.13"/><rect x="${ezO[0]}" y="${fy}" width="${EZ}" height="${fh}" style="fill:${CA};fill-opacity:.07"/>`;
  for(let y=10;y<100;y+=10)s+=`<line x1="${X(y)}" x2="${X(y)}" y1="${fy}" y2="${fy+fh}" style="stroke:var(--k-line2,#c9cdd5);stroke-width:${y===50?1.4:.8}"/>`;
  s+=`<line x1="${X(0)}" x2="${X(0)}" y1="${fy}" y2="${fy+fh}" style="stroke:var(--mute);stroke-width:1.2"/><line x1="${X(100)}" x2="${X(100)}" y1="${fy}" y2="${fy+fh}" style="stroke:var(--mute);stroke-width:1.2"/>`;
  for(let y=10;y<100;y+=10)s+=`<text x="${X(y)}" y="${fy+fh+14}" text-anchor="middle" style="fill:var(--mute);font:600 12px var(--fnum)">${y<=50?y:100-y}</text>`;
  s+=`<text x="${(ezA[0]+ezA[1])/2}" y="${fy+fh+14}" text-anchor="middle" style="fill:${TD};font:800 12px var(--fbody)">TD</text>`;
  const rows=r.duels.map((x,i)=>{const td=x.direct||x.ex>0,prog=x.direct?1:x.O<=0?0:x.D<=0?1:Math.min(1,x.O/x.D),reach=td?100:Math.max(0,Math.min(99,Math.round(prog*100)));
    const y=fy+i*RH+27,lab=`${flip?x.ld:x.lo} · ${flip?x.lo:x.ld}`,pe=FLOWLIVE&&(x.op.concat(x.dp)).some(p=>p.pend);
    const xs=X(0),xe=td?X(100)+(flip?-6:6):X(reach),dir=flip?-1:1,head=`M${xe},${y} l${-dir*9},-7 l0,14 Z`;
    let g=`<rect x="0" y="${fy+i*RH}" width="${W}" height="${RH}" style="fill:transparent"/>`;
    if(i)g+=`<line x1="${x0}" x2="${x1}" y1="${fy+i*RH}" y2="${fy+i*RH}" style="stroke:var(--card,#fff);stroke-width:1.5"/>`;
    // Prognose (live): gestrichelte Verlängerung bis zur erwarteten Stelle
    let pj='',plab='',pTD=null;const pd=pe&&typeof projDuel==='function'?projDuel(me,op,i):null;if(pd){const ptd=pd.direct||pd.ex>0;pTD=ptd;plab=L('Prog. ','Proj. ')+(ptd?'TD +'+f1(pd.direct?pd.val:pd.ex):pd.val>0?'FG '+f1(pd.val):'Punt');const pp=pd.O<=0?0:pd.D<=0?1:Math.min(1,pd.O/pd.D),pr=ptd?100:Math.round(pp*100);if(Math.abs(X(pr)-xe)>4)pj=`<line x1="${xe}" x2="${X(pr)}" y1="${y}" y2="${y}" style="stroke:${CA};stroke-width:2;stroke-dasharray:3 3;opacity:.6"/>`}
    g+=pj+(reach===0&&!td?'':`<g class="arr" style="animation-delay:${(i*.14).toFixed(2)}s;transform-origin:${flip?'right':'left'} center"><line x1="${xs}" x2="${xe-dir*8}" y1="${y}" y2="${y}" style="stroke:${CA};stroke-width:8;stroke-linecap:round;opacity:${pe?.55:1}"/><path d="${head}" style="fill:${CA};opacity:${pe?.55:1}"/></g>`);
    if(td){const bw=4+Math.min(1,(x.direct?x.val:x.ex)/mxEx)*(EZ-8);g+=`<rect x="${flip?X(100)-2-bw:X(100)+2}" y="${y-7}" width="${bw.toFixed(1)}" height="14" rx="3" style="fill:${CA};opacity:.45"/>`}
    if(!td){g+=`<rect x="${X(reach)+dir*3-2}" y="${y-10}" width="4" height="20" rx="1.5" style="fill:${CD}"/>`;
      if(x.val>0){const gx=X(100)+(flip?-EZ/2:EZ/2),mx=(X(reach)+gx)/2;g+=`<path d="M${X(reach)+dir*6},${y+5} Q${mx},${y+14} ${gx},${y+6}" style="fill:none;stroke:#f2c200;stroke-width:2;stroke-dasharray:3 3"/><path d="M${gx},${y+12} L${gx},${y+2} M${gx-4},${y+2} L${gx+4},${y+2}" style="stroke:#f2c200;stroke-width:2;stroke-linecap:round"/>`}}
    const res=x.direct?L(`direkt +${f1(x.val)}`,`direct +${f1(x.val)}`):td?`TD +${f1(x.val)}`:x.val>0?`FG ${f1(x.val)}`:'Punt';
    g+=`<text x="${X(1)}" y="${y-11}" text-anchor="${an('start')}" style="fill:var(--ink);font:600 12px var(--fbody)">${esc(lab)} <tspan style="fill:var(--mute);font-weight:400">${x.direct?'':f1(x.O)+' : '+f1(x.D)}</tspan></text>`;
    g+=`<text x="${X(99)}" y="${y-11}" text-anchor="${an('end')}" style="fill:${(pTD!=null?pTD:td)?TA:TD};font:800 12px var(--fnum)">${pe&&plab?plab:res+(pe?' · '+L('läuft','live'):'')}</text>`;
    const tip=x.direct?ux3Satz(x):td?L(`${lab}: Touchdown, Überschuss ${f1(x.ex)}`,`${lab}: touchdown, surplus ${f1(x.ex)}`):L(`${lab}: gestoppt an der ${ux3Yd(reach)} (${Math.round(prog*100)} % der Defense-Punkte), ${x.val>0?'FG '+f1(x.val):'Punt'}`,`${lab}: stopped at the ${ux3Yd(reach)} (${Math.round(prog*100)} % of defense points), ${x.val>0?'FG '+f1(x.val):'punt'}`);
    return `<g class="ux3fr" data-ux3fr="${i}" role="button" tabindex="0" aria-label="${esc(tip)}"><title>${esc(tip)}</title>${g}</g>`}).join('');
  const sum=r.duels.map(x=>{const td=x.direct||x.ex>0;return `${x.lo} ${td?'TD':x.val>0?'FG':'Punt'}`}).join(', ');
  return `<div class="ux3fd${anim?' ux3anim':''}"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(L('Drive-Chart: ','Drive chart: ')+sum)}">${s}${rows}<text x="${W/2}" y="${H-4}" text-anchor="middle" style="fill:var(--mute);font:400 12px var(--fbody)">${L('Länge = Offense ÷ Defense · TD-Balken = Überschuss','Length = offense ÷ defense · TD bar = surplus')}</text></svg></div>`}
document.addEventListener('click',e=>{if(!UX3)return;const g=e.target.closest('.ux3fr[data-ux3fr]');if(!g)return;const dr=g.closest('.drive'),f=dr&&dr.querySelectorAll('.flows>.flow')[+g.dataset.ux3fr];if(!f)return;
  f.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});f.classList.remove('ux3hl');void f.offsetWidth;f.classList.add('ux3hl')});

// ===== N5: Duell-Matrix – jedes Team gegen jede Duell-Art über die Saison =====
const UX3DM={};let UX3DMN=0;
function sDmat(){const o=so(),mode=o.dmk==='avg'?'avg':'rate',me=myId();
  const pairs=PAIR.map((p,k)=>({p,k})).filter(x=>x.p[1]),cols=pairs.map(x=>({lab:x.p[2],k:x.k,def:false})).concat(pairs.map(x=>({lab:x.p[3],k:x.k,def:true})));
  const teams=Object.values(T).filter(t=>t.log&&t.log.length);if(!teams.length)return `<p class="orig">${L('Noch keine gespielten Wochen.','No weeks played yet.')}</p>`;
  const cell=(t,c)=>{const lg=t.log.filter(l=>(c.def?l.ro:l.r).duels[c.k]);const n=lg.length;if(!n)return null;const d=l=>(c.def?l.ro:l.r).duels[c.k];
    const won=lg.filter(l=>c.def?d(l).ex<=0:d(l).ex>0).length,avg=lg.reduce((s,l)=>s+(c.def?Math.max(0,d(l).ex):d(l).val),0)/n;return {n,won,rate:won/n,avg,lg,t,c}};
  const M=teams.map(t=>({t,cs:cols.map(c=>cell(t,c))})),NW=Math.max(...M.flatMap(m=>m.cs.map(x=>x?x.n:0)));
  // Farbe je Spalte: dunkler = besser für das Team (Angriff: viele Siege bzw. Punkte, Defense: viele Stops bzw. wenig zugelassen)
  const good=(x)=>!x?null:mode==='rate'?x.rate:(x.c.def?-x.avg:x.avg);
  const rng=cols.map((c,j)=>{const v=M.map(m=>good(m.cs[j])).filter(v=>v!=null);return [Math.min(...v),Math.max(...v)]});
  const score=m=>m.cs.reduce((s,x)=>s+(x?x.rate:0),0);M.sort((a,b)=>score(b)-score(a));
  const hd=cols.map((c,j)=>`<th class="${j===pairs.length?'dmsep':''}">${esc(c.lab)}</th>`).join('');
  const rows=M.map(m=>`<tr class="${m.t.id===me?'me':''}"><th class="dmt"><a href="#team" data-team="${m.t.id}" class="tm">${esc(m.t.mgr)}</a></th>${m.cs.map((x,j)=>{if(!x)return `<td class="${j===pairs.length?'dmsep':''}">–</td>`;const [lo,hi]=rng[j],q=hi>lo?(good(x)-lo)/(hi-lo):.5,id='m'+(UX3DMN++);UX3DM[id]=x;
      const txt=mode==='rate'?(x.n===NW?String(x.won):`${x.won}/${x.n}`):f1(x.avg);return `<td class="${j===pairs.length?'dmsep':''}" data-ux3dm="${id}" style="--q:${q.toFixed(2)}" role="button" tabindex="0" aria-label="${esc(`${m.t.mgr}, ${x.c.def?L('Defense ','defense ')+x.c.lab:L('Angriff ','offense ')+x.c.lab}: ${x.won} ${x.c.def?L('Stops','stops'):L('Siege','wins')} in ${x.n} ${L('Wochen','weeks')}, Ø ${f1(x.avg)}`)}">${txt}</td>`}).join('')}</tr>`).join('');
  return `<div class="ssels">${sel('dmk',[['rate',L('Siege / Stops','Wins / stops')],['avg',L('Ø Punkte','Avg points')]],L('Wert','Value'))}</div>
  <div class="dmwrap"><table class="dmat"><thead><tr><th></th><th colspan="${pairs.length}">${L('Angriff gewinnt','Offense wins')}</th><th colspan="${pairs.length}" class="dmsep">${L('Defense stoppt','Defense stops')}</th></tr><tr><th></th>${hd}</tr></thead><tbody>${rows}</tbody></table></div>
  <p class="orig">${mode==='rate'?L(`Zahl = gewonnene Duelle bzw. Stops in ${NW} Wochen.`,`Number = duels won or stops in ${NW} weeks.`):L('Angriff: Ø Duell-Punkte inkl. FG · Defense: Ø zugelassener Überschuss.','Offense: avg duel points incl. FG · Defense: avg surplus allowed.')} ${L('Dunkler = besser fürs Team. Zelle antippen für die Wochen.','Darker = better for the team. Tap a cell for the weeks.')}</p>`}
document.addEventListener('click',e=>{if(!UX3)return;const td=e.target.closest('[data-ux3dm]');if(!td)return;e.preventDefault();e.stopPropagation();const x=UX3DM[td.dataset.ux3dm];if(!x)return;
  const li=x.lg.map(l=>{const d=(x.c.def?l.ro:l.r).duels[x.c.k],ok=x.c.def?d.ex<=0:d.ex>0;return `<li><span>${L('Wo.','Wk')} ${l.w}</span><span class="sv" style="white-space:nowrap">${f1(d.O)} : ${f1(d.D)}</span><b class="${ok?'':'neg'}" style="white-space:nowrap">${ok?'✓':'✗'} ${x.c.def?(ok?L('Stop','stop'):'+'+f1(d.ex)):(d.fg?'FG ':'+')+f1(d.val)}</b><small>${L('gegen','vs')} ${esc((T[l.op]||{}).mgr||nm(l.op))}</small></li>`}).join('');
  openPop(`<ul class="ux3wk">${li}</ul>`,`${x.t.mgr} · ${x.c.def?L('Defense ','Defense ')+x.c.lab:L('Angriff ','Offense ')+x.c.lab}`)},true);
if(UX3){SPAGES.push(['dmat',()=>L('Duell-Matrix','Duel matrix')]);SFN.dmat=sDmat;
  SDESC.dmat=[`Jedes Team gegen jede Duell-Art über die ganze Saison. Links, wie oft der eigene Angriff sein Duell gewinnt (QB gegen DL usw.), rechts, wie oft die eigene Defense stoppt.`,`Die Matrix zeigt Stärken und Löcher eines Kaders auf einen Blick: ein Team mit vielen Siegen, aber einer hellen DL-Spalte gewinnt trotz schwacher Pass-Defense.`,`Grundlage: Duell-Scoring aller gespielten Wochen. Gewonnen = Überschuss größer als 0, Stop = gegnerischer Überschuss höchstens 0. Färbung je Spalte vom schwächsten zum stärksten Team.`,`Every team against every duel type over the whole season. Left: how often the team's offense wins its duel (QB vs DL etc.), right: how often its defense gets the stop.`,`The matrix shows a roster's strengths and holes at a glance: a team with many wins but a pale DL column wins despite a weak pass defense.`,`Basis: duel scoring of all played weeks. Won = surplus above 0, stop = opponent's surplus at most 0. Shading per column from the weakest to the strongest team.`]}
