/* ---------- Karussell (Grid) ---------- */
let CAR_I=0;
function carSetup(){
  const c=document.getElementById('car');if(!c)return;
  const slots=[...c.children],dots=[...document.querySelectorAll('.cardots i')],hasCl=slots[0]&&slots[0].classList.contains('clone'),n=slots.length-(hasCl?2:0);
  const ctr=s=>s.offsetLeft+s.offsetWidth/2-c.clientWidth/2;
  if(hasCl&&!c.dataset.init){c.dataset.init=1;requestAnimationFrame(()=>{if(c.scrollLeft<slots[1].offsetLeft-c.clientWidth/2)c.scrollLeft=ctr(slots[1])})}
  const upd=()=>{const mid=c.scrollLeft+c.clientWidth/2;let best=0,bd=1e9;
    slots.forEach((s,i)=>{const d=(s.offsetLeft+s.offsetWidth/2-mid)/s.offsetWidth,ad=Math.min(Math.abs(d),1.6);
      const f=s.firstElementChild;f.style.transform=`rotateY(${(-Math.max(-1.6,Math.min(1.6,d))*28).toFixed(1)}deg) scale(${(1-ad*.12).toFixed(3)})`;f.style.opacity=String((1-ad*.45).toFixed(2));
      if(Math.abs(d)<bd){bd=Math.abs(d);best=i}});
    const ri=hasCl?(best===0?n-1:best===slots.length-1?0:best-1):best;
    CAR_I=ri;dots.forEach((x,i)=>x.classList.toggle('on',i===ri));return [best,bd]};
  const wrap=()=>{if(!hasCl)return;const [best,bd]=upd();if(bd>.04)return;if(best===0){c.style.scrollSnapType='none';c.scrollLeft=ctr(slots[n]);c.style.scrollSnapType=''}else if(best===slots.length-1){c.style.scrollSnapType='none';c.scrollLeft=ctr(slots[1]);c.style.scrollSnapType=''}};
  let raf=0,to=0;c.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;upd()});clearTimeout(to);to=setTimeout(wrap,140)},{passive:true});
  if('onscrollend' in c)c.addEventListener('scrollend',wrap);
  window.addEventListener('resize',upd,{passive:true});
  upd();
}
function carGo(dir){const c=document.getElementById('car');if(!c)return;const slots=c.children,hasCl=slots[0]&&slots[0].classList.contains('clone');const i=hasCl?CAR_I+1+dir:Math.max(0,Math.min(slots.length-1,CAR_I+dir));const s=slots[Math.max(0,Math.min(slots.length-1,i))];c.scrollTo({left:s.offsetLeft+s.offsetWidth/2-c.clientWidth/2,behavior:'smooth'})}

const V={hub:vHub,tabelle:vTabelle,woche:vWoche,team:vTeam,roster:vRoster,spieler:vSpieler,statistiken:vStats,regeln:vRegeln,scoring:vScoring,ol:vOl};
function render(){if(!window.__ready)return;CW=null;
  PROG=false;
  document.documentElement.dataset.look=state.look;document.documentElement.lang=LANG;
  {const g=$('#gear');if(g){g.title=g.ariaLabel=L('Einstellungen','Settings')}const px=document.querySelector('.pop-x');if(px)px.ariaLabel=L('Schließen','Close')}
  document.querySelectorAll('.looks button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.look===state.look)));
  let v=(location.hash||'#woche').slice(1);if(UX2){const m=/^statistiken(?:\/(\d+))?$/.exec(v);UXSTATD=!!(m&&m[1]);if(UXSTATD){state.sp=+m[1]-1;v='statistiken'}}if(!V[v]||v==='hub')v='woche';
  $('#crumb').innerHTML=crumb(v);
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===v));
  document.documentElement.lang=LANG;
  const NV={hub:['Übersicht','Overview'],tabelle:['Tabelle','Standings'],woche:['Spieltag','Matchups'],team:['Team','Team'],roster:['Roster','Roster'],spieler:['Spieler','Players'],statistiken:['Statistik','Stats'],regeln:['Regeln','Rules'],scoring:['Scoring','Scoring'],ol:['OL-Wahl','OL picks']};
  document.querySelectorAll('#nav a').forEach(a=>{const x=NV[a.dataset.v];if(x)a.textContent=L(x[0],x[1])});
  const lb=$('#lang');if(lb){lb.textContent=LANG==='en'?'DE':'EN';lb.setAttribute('aria-label',LANG==='en'?'Auf Deutsch wechseln':'Switch to English')}
  $('#asof').textContent=`${D.league} · ${L('Saison','Season')} ${D.season} · ${L('Woche','Weeks')} 1–${D.weeks.length}`;
  $('#app').innerHTML=(v==='regeln'?rulesFold(LANG==='en'?vRulesEN():vRegeln()):V[v]())+`<p class="foot">${L(`Quelle: Sleeper-API, Liga ${esc(D.league)}, Saison ${esc(D.season)}, Woche 1–${D.weeks.length}, Stand ${esc(D.asof)}. Offense-Punkte im Duell-Scoring nachgerechnet; IDP-, K-Punkte aus Sleeper.`,`Source: Sleeper API, league ${esc(D.league)}, season ${esc(D.season)}, weeks 1–${D.weeks.length}, as of ${esc(D.asof)}. Offense points recalculated with duel scoring; IDP and K points from Sleeper.`)} <span id="inst"><button class="pri" id="instb">${L('Als App installieren','Install as app')}</button></span></p>`;
  save();installHook();carSetup();wheelInit();zInit();document.querySelectorAll('.rchips').forEach(c=>{const o=c.querySelector('.on');if(o)c.scrollLeft=o.offsetLeft-c.clientWidth/2+o.offsetWidth/2});hintify();rainSync();holoStart();fitNames();if(v!=='spieler')RET=null;afterRender();
  const q=$('#psq');if(q&&state.psq){q.value=state.psq;$('#psres').innerHTML=hitList(state.psq)}
}
document.addEventListener('click',e=>{
  if(typeof ddClick==='function'&&ddClick(e))return;
  const lk=e.target.closest('.looks [data-look]');if(lk){state.look=lk.dataset.look;render();try{document.fonts.ready.then(()=>fitNames())}catch(_){}setTimeout(fitNames,400);return}
  if(e.target.closest('.pop-x')){if(POPSTACK.length){const o=POPSTACK.pop(),pp=$('#pop');pp.className=o.c;POPSRC=o.src;pp.querySelector('.pop-t').innerHTML=o.t;pp.querySelector('.pop-body').innerHTML=o.b;pp.querySelector('.pop-scroll').scrollTop=0}else closePop();return}
  if(state.look!=='grid'){const sm=e.target.closest('summary');if(sm&&sm.closest('.card.mu details.lu')){e.preventDefault();openLineup(sm.closest('.card.mu'),sm.closest('details'));return}}
  const rl=e.target.closest('[data-rlg]');if(rl){RADLG=!RADLG;RADOPEN=true;stepRW(0);return}
  const qf=e.target.closest('[data-qfa]');if(qf){so().qfa=!so().qfa;save();render();return}
  const qo=e.target.closest('[data-qown]');if(qo){so().qown=!so().qown;save();render();return}
  const om=e.target.closest('.olmore');if(om){const x=om.nextElementSibling;if(x){x.hidden=!x.hidden;om.setAttribute('aria-expanded',String(!x.hidden));om.textContent=L('Details','Details')+(x.hidden?' ▾':' ▴')}return}
  const sfm=e.target.closest('[data-sfm]');if(sfm){const k=sfm.parentElement.dataset.sfk;chronoShow(k,sfm);return}
  const fbk=e.target.closest('[data-fbkp]');if(fbk&&BKP[fbk.dataset.fbkp]){POPSRC=fbk.closest('.card.mu')?.dataset.mk;$('#pop').hidden||closePop();}
  const bkd=e.target.closest('[data-bkd]');if(bkd&&BKD[bkd.dataset.bkd]&&!fbk){const o=BKD[bkd.dataset.bkd];openPop(o.h,esc(o.t),'sheet',bkd.closest('.card.mu')?.dataset.mk);return}
  const tds=e.target.closest('[data-tds]');if(tds){const o=so(),k=tds.dataset.tds;if(o.tds===k||(!o.tds&&k==='td'))o.tdd=-(o.tdd||-1);else{o.tds=k;o.tdd=-1}render();return}
  const bkp=e.target.closest('li[data-bkp],[data-fbkp]');if(bkp&&(bkp.dataset.bkp||bkp.dataset.fbkp)){const pl=BKP[bkp.dataset.bkp||bkp.dataset.fbkp];if(pl){const pp=$('#pop'),inP=!pp.hidden;if(inP)POPSTACK.push({t:pp.querySelector('.pop-t').innerHTML,b:pp.querySelector('.pop-body').innerHTML,c:pp.className,src:POPSRC});else POPSTACK.length=0;
    const back=POPSTACK.length?`<button class="popback" data-popback>◀ ${L('Zurück','Back')}</button>`:'';
    if(pl[8]==='ol'){openPop(back+olPop(pl),esc(pl[0])+' · '+(pl[2]==='QB'?'QB':'RB+TE'),state.look==='vice'?'ann':'sheet',POPSRC);return}
    openPop(`${back}<p class="pwhd"><span>${esc(pl[4]||pl[2]||'')}${pl[8]==='fin'?' · '+(pl[9]==='live'?'Live':L('Endstand','Final')):''}</span><b>${f1(pl[3])}</b></p>${statList(pl)}<p style="margin:10px 0 0"><button class="pri" data-player="${esc(pl[0])}">↗ ${L('Spielerprofil öffnen','Open player profile')}</button></p>`,esc(pl[0]),state.look==='vice'?'ann':'sheet',POPSRC);}return}
  if(e.target.closest('[data-popback]')){const o=POPSTACK.pop();if(o){const pp=$('#pop');pp.className=o.c;POPSRC=o.src;pp.querySelector('.pop-t').innerHTML=o.t;pp.querySelector('.pop-body').innerHTML=o.b;pp.querySelector('.pop-scroll').scrollTop=0}return}
  const tip=e.target.closest('[data-tip]');if(tip){const t=$('#stip');if(t)t.innerHTML=tip.dataset.tiph||fmtTip(tip.dataset.tip);
    if(tip.tagName==='circle'&&tip.dataset.lab!=='1'){const svg=tip.ownerSVGElement,vis=tip.classList.contains('hit')?tip.previousElementSibling:tip;if(tip._lab){tip._lab.remove();tip._lab=null}else{const cx=+tip.getAttribute('cx'),cy=+tip.getAttribute('cy'),vb=svg.viewBox.baseVal,right=cx>vb.width-75;const tx=document.createElementNS('http://www.w3.org/2000/svg','text');tx.setAttribute('x',right?cx-6:cx+6);tx.setAttribute('y',cy+3);tx.setAttribute('text-anchor',right?'end':'start');tx.setAttribute('class','tlab zl');tx.dataset.vx=tip.dataset.vx;tx.dataset.vy=tip.dataset.vy;tx.textContent=tip.dataset.sl;(svg.querySelector('g.zp')||svg).appendChild(tx);tip._lab=tx;vis.style.stroke='var(--ink)';vis.style.strokeWidth='1.6'}if(!tip._lab){vis.style.stroke='';vis.style.strokeWidth=''}}
    return}
  const wf=e.target.closest('[data-wf]');if(wf){const [a,b]=wf.dataset.wf.split('-').map(Number),list=curList(),g=(list||[]).find(x=>x.A.t===a&&x.B.t===b);if(g)openPop(`${fallSide(g.ra,g.A,`${nm(g.A.t)}: ${f1(g.ra.total)}${g.w===0?' ✓':''}`)}${fallSide(g.rb,g.B,`${nm(g.B.t)}: ${f1(g.rb.total)}${g.w===1?' ✓':''}`)}<p class="orig" style="margin-top:6px">${L('Offense ohne OL-Boost und Penalties · Gegner-D = gegnerische Defense in den Duellen · Kicker-Floor = was er in verlorenen Duellen auffängt.','Offense without OL boost and penalties · opp. D = opposing defense in the duels · K floor = what it saves in lost duels.')}</p>`,L('So kam das Ergebnis zustande','How the score happened'),'ann');return}
  const ws=e.target.closest('[data-wstep]');if(ws){wheelStep(ws.closest('.wheel'),+ws.dataset.wstep);return}
  const fp=e.target.closest('[data-fp]');if(fp){const p=FPD[fp.dataset.fp];{const pp=$('#pop');if(p&&!pp.hidden)POPSTACK.push({t:pp.querySelector('.pop-t').innerHTML,b:pp.querySelector('.pop-body').innerHTML,c:pp.className,src:POPSRC});else POPSTACK.length=0}const fbk=POPSTACK.length?`<button class="popback" data-popback>◀ ${L('Zurück','Back')}</button>`:'';if(p&&p.ap){openPop(fbk+p.ap,esc(p[0]),'sheet');return}if(p){openPop(`${fbk}<p style="margin:0 0 6px"><b>${esc(p[0])}</b> · ${esc(p[1])} · ${f1(p[3])} ${L('Pkt.','pts')}</p>${statList(p)}<p style="margin:10px 0 0"><button class="pri" data-player="${esc(p[0])}">↗ ${L('Spielerprofil öffnen','Open player profile')}</button></p>`,esc(p[0]),'sheet',fp.closest('.card.mu')?.dataset.mk)}return}
  const hs=e.target.closest('[data-hist]');if(hs){openPop(histHTML(hs.dataset.hist),`${esc(hs.dataset.hist)} · ${L('Historie','History')}`,'sheet');return}
  const scb=state.look==='silver'&&e.target.closest('.card.mu .sb .score');if(scb){const mk=scb.closest('.card.mu').dataset.mk,[a,b]=mk.split('-').map(Number),list=curList(),g=(list||[]).find(x=>x.A.t===a&&x.B.t===b);if(g){const lab=['QB','RB+TE','WR'],cell=(r,i)=>{const d=r.duels[i];return `${d.fg?'<span class="orig">FG</span> ':''}${f1(d.val)}`};
    openPop(`<table class="sumt"><thead><tr><th></th><th class="r">${esc(nm(a))}</th><th class="r">${esc(nm(b))}</th></tr></thead><tbody>${lab.map((l,i)=>`<tr><td>${l}-Drive</td><td class="r">${cell(g.ra,i)}</td><td class="r">${cell(g.rb,i)}</td></tr>`).join('')}<tr><td>Big Plays</td><td class="r">${f1(g.ra.bp)}</td><td class="r">${f1(g.rb.bp)}</td></tr><tr class="tot"><td>${L('Gesamt','Total')}</td><td class="r${g.w===0?' w':''}">${f1(g.ra.total)}</td><td class="r${g.w===1?' w':''}">${f1(g.rb.total)}</td></tr></tbody></table><p class="orig" style="margin-top:8px">${L('FG = Duell gestoppt, es zählt der Kicker-Floor.','FG = duel stopped, the kicker floor counts.')}</p>`,`${esc(nm(a))} vs ${esc(nm(b))}`,'sheet',mk)}return}
  const ss=e.target.closest('[data-sstep]');if(ss){stepStat(+ss.dataset.sstep);return}
  const sp=e.target.closest('[data-spage]');if(sp){const d=+sp.dataset.spage-(+state.sp||0);if(d){state.sp=+sp.dataset.spage;render();const a=$('#spage');a&&a.classList.add(d>0?'sl':'sr');const t=$('.stabs .on');t&&t.scrollIntoView({inline:'center',block:'nearest'})}return}
  const ts=e.target.closest('[data-tstep]');if(ts){stepTeam(+ts.dataset.tstep);return}
  const pw=e.target.closest('[data-pw]');if(pw){stepPW(+pw.dataset.pw);return}
  const rw=e.target.closest('[data-rw]');if(rw){stepRW(+rw.dataset.rw);return}
  const wk=e.target.closest('[data-wk]');if(wk){openPW(+wk.dataset.wk);return}
  const hb=e.target.closest('[data-hint]');if(hb){const h=HINTS[+hb.dataset.hint]||'';if(state.look==='vice')openPop(h,L('Kurz erklärt','Quick explainer'),'ann');else if(state.look==='grid'){openPop(h,'README','sheet')}else openPop(h,L('Hinweis','Note'),'sheet');return}
  const go=e.target.closest('[data-player]');if(go){e.preventDefault();
    const card=go.closest('.card.mu'),mk=card?card.dataset.mk:(go.closest('#pop')&&POPSRC);
    if(mk&&(location.hash||'#woche')==='#woche'){RET={mk,week:state.week,y:scrollY,vp:$('#vp')?.scrollTop,keep:true}}else if(!go.closest('#psres'))RET=null;
    closePop();state.player=go.dataset.player;state.psq='';if(location.hash==='#spieler'){render();scrollTo(0,0)}else location.hash='#spieler';return}
  if(e.target.closest('[data-ret]')&&RET){const r=RET;RET=null;state.week=r.week;RESTORE={mk:r.mk,y:r.y,vp:r.vp,open:true};location.hash='#woche';return}
  if(e.target.closest('[data-openlu]')){e.preventDefault();e.stopPropagation();const t=document.getElementById('navlu');if(t)t.click();return}
  const wl=e.target.closest('[data-goto]');if(wl){e.preventDefault();closePop();state.week=/^[pq]/.test(wl.dataset.goto)?wl.dataset.goto:+wl.dataset.goto;RET=null;RESTORE={mk:wl.dataset.mk,flash:true};if(location.hash==='#woche')render();else location.hash='#woche';return}
  const inPop=!!e.target.closest('#pop');
  if(!inPop&&POPLOOK()){
    const ann=state.look==='vice'?'ann':'sheet';
    const tb0=e.target.closest('.tb');if(tb0){const bk=tb0.parentElement.nextElementSibling;if(bk&&bk.classList.contains('bk')){const lab=tb0.parentElement.querySelector('.lab,.wl b');openPop(tb0.dataset.pt?bk.innerHTML:`<div class="bk">${bk.innerHTML}</div>`,tb0.dataset.pt||((lab?lab.textContent+' · ':'')+L('Spieleranteile','Player shares')),ann,tb0.closest('.card.mu')?.dataset.mk);return}}
    const bt0=e.target.closest('.bpt');if(bt0){const x=bt0.nextElementSibling;const t=bt0.cloneNode(true);t.querySelector('.more')?.remove();t.querySelectorAll('.br').forEach(q=>{if(!q.textContent.trim())q.remove()});openPop(`<div class="bpx">${x.innerHTML}</div>`,t.innerHTML,ann,bt0.closest('.card.mu')?.dataset.mk);return}
    const pb0=e.target.closest('.pb');if(pb0){const li=pb0.closest('li'),x=li.querySelector('.sxw'),gb=li.querySelector('.go');openPop(`<div class="sxw">${x.innerHTML}</div>${gb?`<p style="margin:10px 0 0"><button class="pri" data-player="${gb.dataset.player}">↗ ${L('Spielerprofil öffnen','Open player profile')}</button></p>`:''}`,pb0.querySelector('b').innerHTML,ann,pb0.closest('.card.mu')?.dataset.mk);return}
    if(state.look==='silver'){

      const kb0=e.target.closest('.kb');if(kb0){const p=document.getElementById('p-'+kb0.dataset.panel);if(p){const h=p.querySelector('.ph');openPop(`<div class="pnl">${p.querySelector('.wbody').outerHTML}</div>`,h?h.innerHTML:'','sheet');return}}
    }
  }
  const tp=e.target.closest('[data-tp]');if(tp&&!inPop){const p=document.getElementById('p-'+tp.dataset.tp);if(p){const h=p.querySelector('.ph');const hb=h&&h.querySelector('b'),hs=h&&h.querySelector('.orig');openPop(`${hs?`<p class="orig" style="margin:0 0 8px">${hs.innerHTML}</p>`:''}<div class="pnl">${p.querySelector('.wbody').outerHTML}</div>`,hb?hb.innerHTML:'',state.look==='vice'?'ann':'sheet');return}}
  if(e.target.closest('[data-back]')){if(history.length>1)history.back();else location.hash='#woche';return}
  const cg=e.target.closest('[data-car]');if(cg){carGo(+cg.dataset.car);return}
  const so=e.target.closest('[data-sol]');if(so){const c=so.closest('.card.mu'),d=c&&c.querySelectorAll('details.lu')[+so.dataset.sol];if(d)openLineup(c,d);return}
  const wm=e.target.closest('[data-wmenu]');if(wm){if(WKLP){WKLP=false;return}wkMenu(wm);return}
  if(!e.target.closest('.wkm'))document.querySelectorAll('.wkm').forEach(x=>x.remove());
  const pb=e.target.closest('.pb');if(pb){const x=pb.closest('li')?.querySelector('.sxw');if(x){x.hidden=!x.hidden;pb.setAttribute('aria-expanded',String(!x.hidden))}return}
  const bt=e.target.closest('.bpt');if(bt){const x=bt.nextElementSibling;if(x){x.hidden=!x.hidden;bt.setAttribute('aria-expanded',String(!x.hidden))}return}
  const kb=e.target.closest('.kb');if(kb){const sec=kb.parentElement,id=kb.dataset.panel,open=kb.getAttribute('aria-expanded')==='true';sec.querySelectorAll('.kb').forEach(b=>{b.setAttribute('aria-expanded','false');const p=document.getElementById('p-'+b.dataset.panel);if(p)p.hidden=true});if(!open){kb.setAttribute('aria-expanded','true');const p=document.getElementById('p-'+id);if(p){p.hidden=false;p.scrollIntoView({block:'nearest',behavior:'smooth'})}}return}
  const tb=e.target.closest('.tb');if(tb){const bk=tb.parentElement.nextElementSibling;if(bk&&bk.classList.contains('bk')){bk.hidden=!bk.hidden;tb.setAttribute('aria-expanded',String(!bk.hidden))}return}
  if(e.target.closest('#lang')){LANG=LANG==='en'?'de':'en';state.lang=LANG;if(D)render();return}
  if(e.target.closest('#gear')){openSettings();return}
  if(e.target.closest('[data-setgo]')){closeSettings();return}
  if(e.target.closest('#setp .x')||e.target.id==='setp'){closeSettings();return}
  const sl=e.target.closest('[data-setlang]');if(sl){LANG=state.lang=sl.dataset.setlang;save();try{localStorage.setItem('ffl-lang',LANG)}catch(_){}window.dispatchEvent(new Event('ffl-lang'));if(D)render();openSettings();return}
  const si=e.target.closest('[data-setit]');if(si){const it=(window.fflSettings||[])[+si.dataset.setit];closeSettings();if(it&&it.onClick)it.onClick();return}
  const b=e.target.closest('[data-w]');if(b){state.week=/^[pq]/.test(b.dataset.w)?b.dataset.w:+b.dataset.w;const sx=$('#wk')?.scrollLeft||0;render();const wk=$('#wk');if(wk)wk.scrollLeft=sx;return}
  const tw=e.target.closest('[data-week]');if(tw){state.week=tw.dataset.week==='p'?'p':+tw.dataset.week}
  const tt=e.target.closest('[data-team]');if(tt){state.team=+tt.dataset.team}
  const tte=e.target.closest('[data-tteam]');if(tte){state.team=+tte.dataset.tteam;render();return}
  const ro=e.target.closest('[data-roster]');if(ro){e.preventDefault();state.team=state.rteam=+ro.dataset.roster;location.hash='#roster';return}
  const rt=e.target.closest('[data-rteam]');if(rt){state.team=state.rteam=+rt.dataset.rteam;if(location.hash==='#roster'){e.preventDefault();render()}}
});
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('summary.phead button,summary.phead a'))e.preventDefault()},true);
document.addEventListener('change',e=>{if(e.target.id==='mesel'||e.target.id==='setme'){ME=state.me=e.target.value;state.team=null;state.rteam=null;state.player=null;if(state.so){delete state.so.hl;delete state.so.qhl;state.so.fgAuto=null}OPC=null;compute();save();render();return}if(e.target.dataset&&e.target.dataset.so){const k=e.target.dataset.so,v=e.target.value;so()[k]=/^(fw|fg)$/.test(k)?+v:v;if(k==='fw')so().fgAuto=null;render();return}if(e.target.id==='tsel'){state.team=+e.target.value;render()}if(e.target.id==='rsel'){state.rteam=+e.target.value;render()}if(e.target.id==='olw'){state.olw=e.target.value;SAVEMSG='';render()}});
document.addEventListener('click',async e=>{
  if(e.target.id!=='olsave'||!DB)return;
  const wk=state.olw,obj={};document.querySelectorAll('.olsel').forEach(s=>{if(s.value)obj[s.dataset.rid]=s.value});
  e.target.disabled=true;$('#olmsg').textContent=L('Speichere …','Saving …');
  try{await DB.doc('picks/w'+wk).set({picks:obj});PICKS[wk]=obj;SAVEMSG=L('Gespeichert. Die App rechnet sofort neu; öffentlich sichtbar nach dem nächsten Daten-Update.','Saved. The app recalculates right away; publicly visible after the next data update.');compute();render()}
  catch(err){SAVEMSG=L('Speichern fehlgeschlagen','Saving failed')+' ('+(err&&err.code||'error')+').';e.target.disabled=false;$('#olmsg').textContent=SAVEMSG}
});
window.addEventListener('hashchange',()=>{closePop();FOCUSME=false;if(!RESTORE)scrollTo(0,0);render()});
document.addEventListener('input',e=>{if(e.target.id==='psq'){state.psq=e.target.value;$('#psres').innerHTML=hitList(e.target.value)}});
let desk=null;
async function installHook(){try{if(!desk)return;const s=await desk.install?.state?.();const el=$('#inst');if(!el)return;
  if(s==='available'){el.style.display='inline';$('#instb').onclick=()=>desk.install.request().catch(()=>{})}}catch(e){}}
(async()=>{
  try{
    // Pflichtdateien gleichzeitig laden; opp/hist/raw (Statistiken, Profile, Historie, Waiver) folgen nach dem ersten Bild
    const get=(f,d)=>fetch(f+'.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(f);return r.json()}).catch(()=>d);
    const loadLazy=()=>window.__lazyP=Promise.all([get('opp',{}),get('hist',{}),get('raw',{})]).then(([o,h,r])=>{OPP=o||{};RAW=r||{};
      // live nachgetragene Transaktionen behalten
      const cur=HIST;HIST=h||{};for(const n in cur)for(const e of cur[n]){const a=HIST[n]=HIST[n]||[];if(!a.some(x=>x[1]===e[1]&&x[3]===e[3]&&x[4]===e[4]))a.push(e)}
      OPC=null;window.__lazy=true;if(window.__ready&&$('#pop').hidden){const y=scrollY;try{render()}catch(e){console.error(e)}scrollTo(0,y)}});
    const core=async()=>{const [d0,jn,pi,sch,bye,ex,ros]=await Promise.all([fetch('data.json',{cache:'no-cache'}).then(r=>r.json()),get('jn',{}),get('pinfo',{}),get('sched',{}),get('bye',{}),get('extra',{}),get('roster',{})]);
      D=d0;stripZero(D);stopW(D);setSlots(D.rp);setDuels(D.duels);JN=jn||{};PINFO=pi||{};SCH=sch||{};BYE=bye||{};EX=ex||{};ROS=ros||{};for(const k in ROS)for(const p of ROS[k])if(p[9]!=null&&!JN[p[0]])JN[p[0]]=String(p[9]);
      PICKS=JSON.parse(JSON.stringify(D.picks||{}))};
    await core();
    // neue Rechenergebnisse der Liga-App (z. B. nach geänderter Aufstellung) ohne Neuladen übernehmen: Ansicht, Woche und Scrollstand bleiben
    window.fflRerender=()=>{if(!$('#pop').hidden)return;const y=scrollY;try{render()}catch(e){console.error(e)}scrollTo(0,y)};
    window.fflReloadData=async()=>{await core();compute();OPC=null;APC=null;RGC=null;PSC=null;OWNC=null;TWC=null;PTEAM=null;WPF=null;RNP=null;APPLU=null;
      try{await loadLazy()}catch(e){}
      if($('#pop').hidden){const y=scrollY,c=$('#car'),sx=c?c.scrollLeft:0;try{render()}catch(e){console.error(e)}scrollTo(0,y);const c2=$('#car');if(c2)c2.scrollLeft=sx}
      try{if(LM&&D.next&&D.next.isLive)await liveTick()}catch(e){}};
    compute();window.__ready=true;if(!location.hash||location.hash==='#'||location.hash==='#hub'&&!sessionStorage.getItem('ffl-sess')){state.week=null;FOCUSME=true;try{history.replaceState(null,'',location.pathname+location.search+'#woche')}catch(_){}}try{sessionStorage.setItem('ffl-sess','1')}catch(_){}try{render()}catch(e1){console.error(e1);try{localStorage.removeItem('duell-ui')}catch(_){}const lk=state.look,lg=state.lang,me=state.me;state={week:null,team:null,look:lk,lang:lg,me};try{render()}catch(e2){throw e2}}liveStart();
    // Zusatzdateien erst nach dem ersten Bild (sie werden für Statistiken, Profile, Historie und Waiver gebraucht)
    setTimeout(loadLazy,0);
  }catch(e){console.error(e);$('#app').innerHTML=`<p class="lead">${L('Die Ligadaten konnten nicht geladen werden.','The league data could not be loaded.')}</p><p class="orig" style="font-family:monospace;font-size:12px;white-space:pre-wrap">${esc(String(e&&e.message||e))}\n${esc(String(e&&e.stack||'').split('\n').slice(0,3).join('\n'))}</p><p><button onclick="try{localStorage.clear()}catch(_){}location.reload()">${L('Ansicht zurücksetzen und neu laden','Reset view and reload')}</button></p>`}
  try{if(window.claude?.use){desk=await window.claude.use('desktop');installHook()}}catch(e){}
  try{
    if(window.claude?.use){
      const u=await window.claude.use('user');OWNER=!!(await u?.isOwner?.());if(OWNER){$('#navol').hidden=false;if(location.hash==='#ol')render()}
      DB=await window.claude.use('db');
      if(DB){DB.collection('picks').onSnapshot(snap=>{let ch=false;for(const d of snap.docs){const wk=d.id.replace(/^w/,'');const v=(d.data()||{}).picks;if(v&&typeof v==='object'){const clean={};for(const [k,t] of Object.entries(v))if(/^[A-Z]{2,3}$/.test(String(t)))clean[k]=String(t);PICKS[wk]=clean;ch=true}}if(ch){compute();APC=null;RGC=null;render()}},()=>{})}
    }
  }catch(e){}
})();
// Sprache von außen umschalten (Dialoge der Liga-App)
window.fflSetLang=l=>{LANG=state.lang=l;save();try{localStorage.setItem('ffl-lang',l)}catch(_){}window.dispatchEvent(new Event('ffl-lang'));if(D)render()};
// Ligadaten für die Liga-App (z. B. Playoff-Paarungen für die Aufstellung)
window.fflData=()=>D;

// Wochenauswahl unter der roten Wochenzeile im Kasten (Antippen oder Gedrückthalten)
let WKLP=false,WKLT=null;
function wkMenu(btn){const open=btn.parentNode.querySelector('.wkm');document.querySelectorAll('.wkm').forEach(x=>x.remove());if(open)return;
  const m=document.createElement('div');m.className='wkm';m.innerHTML=WNAV.map(x=>`<button data-w="${x.v}" class="${x.v===WCUR?'on':''}">${esc(x.l)}</button>`).join('');btn.parentNode.appendChild(m);
  const on=m.querySelector('.on');if(on)m.scrollTop=on.offsetTop-m.clientHeight/2}
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('[data-wmenu]');if(!b)return;clearTimeout(WKLT);WKLT=setTimeout(()=>{WKLP=true;wkMenu(b)},420)},true);
['pointerup','pointercancel','pointerleave'].forEach(ev=>document.addEventListener(ev,()=>clearTimeout(WKLT),true));
