/* ---------- Rücksprung Spieler → Aufstellung ---------- */
let RET=null,RESTORE=null,FOCUSME=false;
function retBar(){return RET?`<div class="retbar on"><button class="pri" data-ret>◀ ${L('Zurück zum Matchup','Back to matchup')}</button></div>`:''}
function focusCard(mk,open){
  const el=document.querySelector(`.slot:not(.clone) .card.mu[data-mk="${mk}"]`)||document.querySelector(`.card.mu[data-mk="${mk}"]`);if(!el)return null;
  const slot=el.closest('.slot'),vs=el.closest('.vslot');
  if(slot){const go=()=>{const c=$('#car'),e2=document.querySelector(`.slot:not(.clone) .card.mu[data-mk="${mk}"]`),s2=e2&&e2.closest('.slot');if(c&&s2&&s2.offsetWidth)c.scrollLeft=s2.offsetLeft+s2.offsetWidth/2-c.clientWidth/2};go();requestAnimationFrame(go);setTimeout(go,150);setTimeout(go,700)}
  if(vs){$('#vp').scrollTop=vs.offsetTop}
  if(open&&state.look==='grid')el.querySelectorAll('details.lu').forEach(d=>d.open=true)
  return el;
}
function afterRender(){
  if(typeof uxAfter==='function')setTimeout(uxAfter,0);
  if(typeof ddRestore==='function')setTimeout(ddRestore,0);
  if(!RESTORE&&FOCUSME&&location.hash==='#woche'){const id=Object.values(T).find(t=>t.mgr===ME)?.id;const c=id==null?null:[...document.querySelectorAll('.card.mu[data-mk]')].find(c=>c.dataset.mk.split('-').includes(String(id)));if(c){FOCUSME=false;RESTORE={mk:c.dataset.mk,flash:true,me:true}}}
  if(!RESTORE)return;const r=RESTORE;RESTORE=null;
  const el=focusCard(r.mk,r.open);  // Karte noch nicht gezeichnet (z. B. erster Aufbau): beim nächsten Zeichnen erneut versuchen
  if(!el&&(r.tries||0)<6){r.tries=(r.tries||0)+1;RESTORE=r;return}
  if(el){const fix=()=>{if(r.y!=null&&!el.closest('.vslot'))scrollTo(0,r.y);else if(!el.closest('.vslot')){if(r.me){const h=document.querySelector('header'),hb=h&&getComputedStyle(h).position.match(/sticky|fixed/)?h.getBoundingClientRect().bottom:0;scrollTo(0,Math.max(0,el.getBoundingClientRect().top+scrollY-hb-8))}else el.scrollIntoView({block:'start'})}else scrollTo(0,0);
      if(r.vp!=null&&$('#vp')){const vp=$('#vp');vp.style.scrollSnapType='none';vp.scrollTop=r.vp;setTimeout(()=>{vp.style.scrollSnapType=''},400)}};fix();requestAnimationFrame(fix);
    if(r.flash){el.classList.add('mfocus');setTimeout(()=>el.classList.remove('mfocus'),1700)}
    if(r.open&&state.look!=='grid')openLineup(el)}
}
function openLineup(card,det){const ds=det?[det]:[...card.querySelectorAll('details.lu')];if(!ds.length)return;openPop(ds.map(d=>{const x=d.querySelector('.fields,.pl');return x?x.outerHTML:''}).join(''),det?'Starting Lineup '+((det.closest('.drive')||{}).querySelector?.('.atk-t.on,.atk-v.on')||{textContent:''}).textContent:'Starting Lineup','sheet',card.dataset.mk)}

function fitAtk(){document.querySelectorAll('.atk').forEach(a=>{const t=a.querySelector('.atk-t'),v=a.querySelector('.atk-v');if(!t)return;t.style.fontSize='';t.style.whiteSpace='';t.style.overflowWrap='';if(v){v.style.fontSize='';v.style.whiteSpace='';v.style.overflowWrap=''}let fs=parseFloat(getComputedStyle(t).fontSize),vs=v?parseFloat(getComputedStyle(v).fontSize):0;let n=0;while((t.scrollWidth>t.clientWidth+1||(v&&v.scrollWidth>v.clientWidth+1))&&n<40){n++;let ch=false;if(t.scrollWidth>t.clientWidth+1&&fs>11){fs-=.5;t.style.fontSize=fs+'px';ch=true}if(v&&v.scrollWidth>v.clientWidth+1&&vs>10){vs-=.5;v.style.fontSize=vs+'px';ch=true}if(!ch)break}if(t.scrollWidth>t.clientWidth+1){t.style.whiteSpace='normal';t.style.overflowWrap='anywhere'}if(v&&v.scrollWidth>v.clientWidth+1){v.style.whiteSpace='normal';v.style.overflowWrap='anywhere'}})}
function fitNames(){fitAtk();
  // Teamnamen im Kopf-Kasten: bis 13 px verkleinern, damit sie in eine Zeile passen (darunter „…“)
  document.querySelectorAll('.card.mu .hbox .tm').forEach(el=>{el.textContent=el.textContent;el.style.removeProperty('font-size');el.style.removeProperty('overflow-wrap');el.style.removeProperty('white-space');let fs=parseFloat(getComputedStyle(el).fontSize);while(el.scrollWidth>el.clientWidth+2&&fs>13){fs-=.5;el.style.setProperty('font-size',fs+'px','important')}
    // passt auch bei 14 px nicht: zweizeilig statt abgeschnitten
    if(el.scrollWidth>el.clientWidth+2){el.innerHTML=esc(el.textContent).replace(/([a-z0-9])([A-Z])/g,'$1<wbr>$2');el.style.setProperty('white-space','normal','important');el.style.setProperty('overflow-wrap','break-word','important')}});if(true){document.querySelectorAll('.card.mu .sb:not(.hbox) .tm').forEach(el=>{el.style.fontSize='';el.removeAttribute('title');let fs=parseFloat(getComputedStyle(el).fontSize);const lh=()=>parseFloat(getComputedStyle(el).lineHeight)||fs*1.15;const long=el.textContent.length>11;if(long){fs=Math.min(fs,13);el.style.fontSize=fs+'px'}while(el.scrollHeight>lh()*2+2&&fs>9){fs-=.5;el.style.fontSize=fs+'px'}});return}
  document.querySelectorAll('.card.mu .sb:not(.hbox) .tm').forEach(el=>{el.style.fontSize='';el.style.whiteSpace='';const w=el.clientWidth;if(!w||el.scrollWidth<=w)return;let fs=parseFloat(getComputedStyle(el).fontSize);while(el.scrollWidth>el.clientWidth&&fs>7.5){fs-=.5;el.style.fontSize=fs+'px'}el.title=el.textContent;})}
try{document.fonts&&document.fonts.ready.then(()=>fitNames())}catch(e){}
addEventListener('resize',()=>fitNames(),{passive:true});
/* ---------- Neuladen: in der aktuellen Ansicht bleiben (Matchup, Scrollstand) – nur für diesen Tab ---------- */
function viewNow(){const h=location.hash||'#woche';let mk=null;const c=$('#car');
  if(h==='#woche'&&c){const mid=c.scrollLeft+c.clientWidth/2;let bd=1e9;c.querySelectorAll('.slot:not(.clone)').forEach(s=>{const d=Math.abs(s.offsetLeft+s.offsetWidth/2-mid),m=s.querySelector('.card.mu');if(m&&d<bd){bd=d;mk=m.dataset.mk}})}
  if(!mk&&h==='#woche'){const e=document.elementFromPoint(innerWidth/2,Math.min(innerHeight-140,320)),m=e&&e.closest&&e.closest('.card.mu');if(m)mk=m.dataset.mk}
  return {h,mk,y:Math.round(scrollY),t:Date.now()}}
function viewSave(){try{if(window.__ready)sessionStorage.setItem('ffl-view',JSON.stringify(viewNow()))}catch(e){}}
addEventListener('pagehide',viewSave);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')viewSave()});addEventListener('beforeunload',viewSave);
try{const v=JSON.parse(sessionStorage.getItem('ffl-view')||'null');sessionStorage.removeItem('ffl-view');
  if(v&&v.h===(location.hash||'#woche')&&Date.now()-v.t<6*3600e3){
    if(v.h==='#woche'&&v.mk)RESTORE={mk:v.mk,y:v.y};
    else if(v.y){const t0=Date.now(),iv=setInterval(()=>{if(window.__ready||Date.now()-t0>20000){clearInterval(iv);setTimeout(()=>scrollTo(0,v.y),250)}},100)}}}catch(e){}
