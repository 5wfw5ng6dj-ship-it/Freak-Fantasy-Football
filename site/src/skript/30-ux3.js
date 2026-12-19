/* ===== Beta II (ux3): Design-Audit Phase 1–3 =====
   Nur in der Beta-II-Variante gebaut (site/build.mjs ux3). Gilt, wenn <html> die Klasse ux3 trägt (Loader unter /beta2/).
   G7/N6 Ergebnis-Satz · G8/N1 Duell-Balken als Ergebnis-Ebene · G2 Mindestgröße in Grafiken · G6 Trefferflächen
   G13 Spielverlauf · G14 Punkte-Brücke · G15 Anmelden in der Kopfzeile */
const UX3OPEN=new Set();
const ux3Pref=()=>{try{return localStorage.getItem('ffl-ux3-fl')==='1'}catch(_){return false}};

// G7 · N6: ein Satz je Duell, aus Sicht des angreifenden Teams
function ux3Satz(x){const o=x.lo,d=x.ld;
  if(x.direct)return L(`${o} punktet direkt: +${f1(x.val)}`,`${o} scores directly: +${f1(x.val)}`);
  if(!x.fg)return L(`${o} schlägt ${d} um ${f1(x.ex)}`,`${o} beats ${d} by ${f1(x.ex)}`);
  return L(`${d} stoppt ${o}, ${f1(x.O)} : ${f1(x.D)}`,`${d} stops ${o}, ${f1(x.O)} : ${f1(x.D)}`)}

// G8 · N1: Ergebnis-Ebene über den Duell-Flüssen. Balken auf gemeinsamer Nulllinie: links Team A, rechts Team B
function ux3Duels(r,flip,me,op){const mx=Math.max(1,UX3MX||0,...r.duels.map(x=>Math.abs(x.direct?x.val:x.ex)));
  const pendOf=x=>FLOWLIVE&&(x.op.concat(x.dp)).some(p=>p.pend);
  const rows=r.duels.map((x,i)=>{const amt=x.direct?x.val:Math.abs(x.ex),atkWins=x.direct||!x.fg,toLeft=flip?!atkWins:atkWins,w=Math.min(50,amt/mx*50),pe=pendOf(x);
    const winner=atkWins?x.lo:x.ld;
    return `<button type="button" class="ux3d${pe?' pend':''}" data-ux3i="${i}" aria-expanded="false" aria-label="${esc(ux3Satz(x)+'. '+L('Duell-Fluss zeigen','Show duel flow'))}">
      <span class="ux3l">${esc(flip?x.ld:x.lo)} · ${esc(flip?x.lo:x.ld)}</span>
      <span class="ux3s"><b class="${toLeft?'ta':'tb'}">✓ ${esc(winner)}</b> ${esc(ux3Satz(x).replace(new RegExp('^'+winner.replace(/[+]/g,'\\+')+'\\s*'),''))}${pe?` <em>· ${L('läuft','in play')}</em>`:''}</span>
      <span class="ux3v ${atkWins?(flip?'tb':'ta'):(flip?'ta':'tb')}">${x.fg?'FG ':'+'}${f1(x.val)}</span>
      <span class="ux3b"><i class="${toLeft?'l':'r'}" style="width:${w.toFixed(1)}%"></i></span></button>`}).join('');
  return `<div class="ux3res" role="group" aria-label="${L('Ergebnisse der Duelle','Duel results')}">${rows}<button type="button" class="ux3all-t" data-ux3all="1">${ux3Pref()?L('Duell-Flüsse ausblenden','Hide duel flows'):L('Alle Duell-Flüsse zeigen','Show all duel flows')}</button></div>`}

document.addEventListener('click',e=>{if(!UX3)return;
  const row=e.target.closest('.ux3d[data-ux3i]');
  if(row){const dr=row.closest('.drive'),i=+row.dataset.ux3i,f=dr&&dr.querySelectorAll('.flows>.flow')[i];if(!f)return;const card=row.closest('.card.mu'),key=(card&&card.dataset.mk)+'|'+[...dr.parentNode.children].indexOf(dr)+'|'+i;
    const on=!f.classList.contains('ux3o');f.classList.toggle('ux3o',on);row.setAttribute('aria-expanded',String(on));if(on)UX3OPEN.add(key);else UX3OPEN.delete(key);if(on)requestAnimationFrame(()=>ux3Fix(f));return}
  const all=e.target.closest('[data-ux3all]');
  if(all){const on=!ux3Pref();try{localStorage.setItem('ffl-ux3-fl',on?'1':'0')}catch(_){}document.querySelectorAll('.drive').forEach(d=>d.classList.toggle('ux3all',on));document.querySelectorAll('[data-ux3all]').forEach(b=>b.textContent=on?L('Duell-Flüsse ausblenden','Hide duel flows'):L('Alle Duell-Flüsse zeigen','Show all duel flows'));if(on)requestAnimationFrame(()=>ux3Fix(document));return}
},true);

// G2: Text in Grafiken nie kleiner als 11 px auf dem Bildschirm · G6: Trefferflächen um kleine Grafik-Ziele
function ux3Fix(root){root=root||document;
  root.querySelectorAll('svg text').forEach(t=>{const svg=t.ownerSVGElement;if(!svg||svg.closest('.wheel'))return;const m=svg.getScreenCTM();if(!m||!m.a)return;
    if(t.dataset.ux3fs==null)t.dataset.ux3fs=parseFloat(getComputedStyle(t).fontSize)||0;const fs=+t.dataset.ux3fs;if(!fs)return;
    if(fs*m.a<10.95)t.style.fontSize=(11/m.a).toFixed(2)+'px';else if(t.style.fontSize&&t.dataset.ux3fs)t.style.fontSize=''});
  root.querySelectorAll('svg g[data-kb]').forEach(g=>{if(g.querySelector('.ux3hit'))return;const svg=g.ownerSVGElement,m=svg&&svg.getScreenCTM();if(!m||!m.a)return;let b;try{b=g.getBBox()}catch(_){return}
    const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('class','ux3hit');c.setAttribute('cx',b.x+b.width/2);c.setAttribute('cy',b.y+b.height/2);c.setAttribute('r',(15/m.a).toFixed(1));c.setAttribute('style','fill:transparent;pointer-events:all');g.appendChild(c)})}

// G13: Spielverlauf – Vorsprung nach jedem NFL-Anstoßblock (echte Duell-Wertung zum jeweiligen Zwischenstand)
const UX3TR={};
function ux3Trend(g){try{const w=typeof CW==='number'?CW:null;if(!w||typeof awTimeline!=='function'||!g.A||!g.A.p)return '';
  const tl=awTimeline(w),now=new Date().toISOString(),keys=tl.keys.filter(k=>k&&k<=now);if(keys.length<2)return '';
  const ck=[w,g.A.t,g.B.t,f1(g.ra.total),f1(g.rb.total),keys.length,tl.exact].join('|');
  if(!UX3TR[ck]){const done=new Set(),pts=[];for(const k of keys){for(const t in tl.km)if(tl.km[t]&&tl.km[t]<=k)done.add(t);const sc=awPartial(g,w,done);pts.push({k,d:sc[g.A.t]-sc[g.B.t]})}UX3TR[ck]=pts}
  const pts=UX3TR[ck],n=pts.length,W=340,H=78,x0=14,x1=W-14,yc=34,mx=Math.max(5,...pts.map(p=>Math.abs(p.d))),X=i=>x0+(x1-x0)*i/(n-1),Y=d=>yc-d/mx*24;
  const CA='#e0142a',CB='#0b7d70';let s=`<line x1="${x0}" x2="${x1}" y1="${yc}" y2="${yc}" style="stroke:var(--line,#dde0e6);stroke-width:1"/>`;
  s+=`<polyline points="${pts.map((p,i)=>X(i).toFixed(1)+','+Y(p.d).toFixed(1)).join(' ')}" style="fill:none;stroke:var(--mute);stroke-width:1.5"/>`;
  let lastDay='';pts.forEach((p,i)=>{const c=p.d>0?CA:p.d<0?CB:'#9aa0aa';s+=`<circle cx="${X(i).toFixed(1)}" cy="${Y(p.d).toFixed(1)}" r="3.5" style="fill:${c}"><title>${esc(awSlotLab(p.k,tl.exact))}: ${p.d>0?esc(nm(g.A.t))+' +'+f1(p.d):p.d<0?esc(nm(g.B.t))+' +'+f1(-p.d):L('gleich','level')}</title></circle>`;
    const day=new Date(p.k).toLocaleDateString(LOC(),{weekday:'short'});if(day!==lastDay){s+=`<text x="${X(i).toFixed(1)}" y="${H-4}" text-anchor="middle" style="fill:var(--mute);font:600 12px var(--fbody)">${esc(day)}</text>`;lastDay=day}});
  const last=pts[n-1].d,lead=last>0?nm(g.A.t):last<0?nm(g.B.t):null;
  const title=lead?L(`${lead} führt mit ${f1(Math.abs(last))}`,`${lead} leads by ${f1(Math.abs(last))}`):L('Gleichstand','Level');
  return `<div class="ux3tr"><div class="ux3trh"><b>${L('Spielverlauf','Game flow')}</b><span>${esc(title)} · ${L('nach','after')} ${n} ${L('Anstoßblöcken','kickoff windows')}</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L('Spielverlauf: ','Game flow: ')+title)}">${s}</svg></div>`}catch(e){console.warn(e);return ''}}

// G14 · N2: Punkte-Brücke – woraus sich der Endstand eines Teams zusammensetzt
function ux3Bridge(r,tid){if(!r||!r.duels)return '';const steps=r.duels.map(x=>({l:x.lo,v:x.val,fg:x.fg})).concat([{l:'DEF',v:r.bp||0,def:1}]),tot=r.total;
  const W=340,H=176,base=136,y0=28,n=steps.length+1,bw=Math.min(36,(W-24)/n-8),X=i=>12+i*((W-24)/n)+((W-24)/n-bw)/2,mxv=Math.max(1,tot,steps.reduce((s,x)=>s+Math.max(0,x.v),0)),Y=v=>base-v/mxv*(base-y0);
  let s=`<line x1="8" x2="${W-8}" y1="${base}" y2="${base}" style="stroke:var(--line,#dde0e6)"/>`,run=0;
  steps.forEach((st,i)=>{const a=run,b=run+st.v;run=b;const yT=Y(Math.max(a,b)),h=Math.max(1,Math.abs(Y(a)-Y(b)));
    s+=`<rect x="${X(i).toFixed(1)}" y="${yT.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" style="fill:${st.v<0?'#c0392b':'#16a34a'};opacity:${st.fg?.35:.6}"><title>${esc(st.l)}: ${st.fg?'FG ':''}${f1(st.v)}</title></rect>`;
    s+=`<text x="${(X(i)+bw/2).toFixed(1)}" y="${(yT-5).toFixed(1)}" text-anchor="middle" style="fill:var(--ink);font:600 12px var(--fnum)">${st.fg?'FG ':''}${f1(st.v)}</text><text x="${(X(i)+bw/2).toFixed(1)}" y="${base+16}" text-anchor="middle" style="fill:var(--mute);font:600 12px var(--fbody)">${esc(st.l)}</text>`});
  const i=steps.length;s+=`<rect x="${X(i).toFixed(1)}" y="${Y(tot).toFixed(1)}" width="${bw.toFixed(1)}" height="${(base-Y(tot)).toFixed(1)}" rx="2" style="fill:#9aa0aa"/><text x="${(X(i)+bw/2).toFixed(1)}" y="${(Y(tot)-5).toFixed(1)}" text-anchor="middle" style="fill:var(--ink);font:800 13px var(--fnum)">${f1(tot)}</text><text x="${(X(i)+bw/2).toFixed(1)}" y="${base+16}" text-anchor="middle" style="fill:var(--mute);font:600 12px var(--fbody)">${L('Summe','Total')}</text>`;
  s+=`<text x="12" y="${H-6}" style="fill:var(--mute);font:500 11.5px var(--fbody)">${L('grün = Überschuss, blass = FG je Duell, grau = Summe','green = surplus, pale = FG per duel, grey = total')}</text>`;
  return `<div class="ux3br"><div class="ux3trh"><b>${L('Punkte-Brücke','Points bridge')}</b><span>${esc(nm(tid))}: ${L('woher die','where the')} ${f1(tot)} ${L('Punkte kommen','points come from')}</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L(`Punkte-Brücke ${nm(tid)}: ${steps.map(x=>x.l+' '+f1(x.v)).join(', ')}, Summe ${f1(tot)}`,`Points bridge ${nm(tid)}: ${steps.map(x=>x.l+' '+f1(x.v)).join(', ')}, total ${f1(tot)}`))}">${s}</svg></div>`}

// nach jedem Zeichnen: offene Flüsse wiederherstellen, Mindestgrößen, Anmelden-Knopf
function ux3After(){if(!UX3)return;const pref=ux3Pref();
  document.querySelectorAll('.card.mu').forEach(card=>{const ds=[...card.querySelectorAll('.drives2>.drive')];ds.forEach((dr,j)=>{dr.classList.toggle('ux3all',pref);dr.querySelectorAll('.flows>.flow').forEach((f,i)=>{if(UX3OPEN.has(card.dataset.mk+'|'+j+'|'+i)){f.classList.add('ux3o');const b=dr.querySelector(`.ux3d[data-ux3i="${i}"]`);if(b)b.setAttribute('aria-expanded','true')}})})});
  requestAnimationFrame(()=>ux3Fix(document));
  const h=document.querySelector('header .hrow');if(h&&globalThis.fflLogin&&!document.getElementById('ux3login')){const b=document.createElement('button');b.id='ux3login';b.type='button';b.setAttribute('aria-label',L('Anmelden','Sign in'));b.title=L('Anmelden','Sign in');b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>';b.addEventListener('click',()=>globalThis.fflLogin());const tools=h.querySelector('.tools');if(tools)tools.prepend(b);else h.appendChild(b)}}
if(UX3){const _kt=kToggle;kToggle=function(){const r=_kt.apply(this,arguments);setTimeout(()=>ux3Fix(document),60);setTimeout(()=>ux3Fix(document),420);return r};
  addEventListener('resize',()=>{clearTimeout(ux3After._t);ux3After._t=setTimeout(()=>ux3Fix(document),200)})}

// G1: von fitNames verkleinerte Namen auf die Schrift-Skala setzen (nie unter 11 px), notfalls mit „…“
if(UX3){const SC=[34,28,22,17,15,13,11],snapDown=px=>SC.find(s=>s<=px+.01)||11;const _fn=fitNames;
  fitNames=function(){const r=_fn.apply(this,arguments);document.querySelectorAll('.card.mu .tm[style*="font-size"],.card.mu .atk-t[style*="font-size"],.card.mu .atk-v[style*="font-size"]').forEach(el=>{const fs=parseFloat(el.style.fontSize);if(fs)el.style.setProperty('font-size',snapDown(fs)+'px','important');if(el.scrollWidth>el.clientWidth+1){el.style.setProperty('overflow','hidden');el.style.setProperty('text-overflow','ellipsis');el.title=el.textContent}});return r}}

// G11: Matrix-Regen gehört zu einem entfernten Look; in Beta II fehlt der Teil, render() ruft ihn weiter auf
function rainSync(){}
