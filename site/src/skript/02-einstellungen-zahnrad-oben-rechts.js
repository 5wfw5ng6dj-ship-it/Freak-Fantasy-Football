// ---------- Einstellungen (Zahnrad oben rechts). Die App ergänzt eigene Punkte über window.fflSettings. ----------
window.fflSettings=window.fflSettings||[];
function openSettings(){
  const box=document.getElementById('setp');if(!box)return;
  const items=(window.fflSettings||[]).map((it,i)=>[it,i]).filter(([it])=>!it.show||it.show());
  const inApp=items.length>0;
  const teams=D?Object.values(T).sort((a,b)=>a.mgr.localeCompare(b.mgr)):[];
  box.innerHTML=`<div class="sp" role="dialog" aria-modal="true" aria-label="${L('Einstellungen','Settings')}"><div class="sph"><h2>${L('Einstellungen','Settings')}</h2><button class="x" aria-label="${L('Schließen','Close')}">×</button></div>
   <h3>${L('Ansicht','View')}</h3><div class="grp">
    <div class="it" style="cursor:default"><span class="tx"><b>${L('Sprache','Language')}</b></span><span class="seg" style="min-width:170px"><button data-setlang="de" class="${LANG!=='en'?'on':''}">Deutsch</button><button data-setlang="en" class="${LANG==='en'?'on':''}">English</button></span></div>
    <div class="it" style="cursor:default"><span class="tx"><b>${L('Darstellung','Appearance')}</b></span><span class="seg" style="min-width:210px"><button data-settheme="auto" class="${!state.theme||state.theme==='auto'?'on':''}">${L('Auto','Auto')}</button><button data-settheme="light" class="${state.theme==='light'?'on':''}">${L('Hell','Light')}</button><button data-settheme="dark" class="${state.theme==='dark'?'on':''}">${L('Dunkel','Dark')}</button></span></div>${UX3?`<div class="it" style="cursor:default"><span class="tx"><b>${L('Drives im Spieltag','Drives on match page')}</b><small>${L('Standard beim Öffnen','Default when opening')}</small></span><span class="seg" style="min-width:210px"><button data-setdrv="open" class="${(()=>{try{return localStorage.getItem('ffl-drv')!=='col'}catch(_){return true}})()?'on':''}">${L('Ausgeklappt','Expanded')}</button><button data-setdrv="col" class="${(()=>{try{return localStorage.getItem('ffl-drv')==='col'}catch(_){return false}})()?'on':''}">${L('Eingeklappt','Collapsed')}</button></span></div>`:''}
   </div>
   <h3>${L('Liga','League')}</h3><div class="grp">
    <a class="it" href="#regeln" data-setgo="1"><span class="tx"><b>${L('Regeln','Rules')}</b><small>${L('Duelle, Kicker, Stops, Big Plays','Duels, kicker, stops, big plays')}</small></span><span class="chev">›</span></a>
    <a class="it" href="#scoring" data-setgo="1"><span class="tx"><b>Scoring</b><small>${L('Punkte je Stat und Position','Points per stat and position')}</small></span><span class="chev">›</span></a>
   </div>
   ${inApp?`<h3>${L('App & Konto','App & account')}</h3><div class="grp">${items.map(([it,i])=>`<button class="it" data-setit="${i}"><span class="tx"><b>${esc(it.label)}</b>${it.sub?`<small>${esc(it.sub)}</small>`:''}</span><span class="chev">›</span></button>`).join('')}</div>`
    :`<h3>App</h3><div class="grp"><a class="it" href="app/"><span class="tx"><b>${L('Zur App','Open the app')}</b><small>${L('Aufstellen, Anmelden, andere Ligen','Lineups, sign-in, other leagues')}</small></span><span class="chev">›</span></a></div>`}
   ${LIVETXT?`<h3>Live</h3><div class="grp"><div class="it" style="cursor:default"><i class="gd ${LIVEON?'on':''}"></i><span class="tx"><b>${esc(LIVETXT)}</b><small>${L('Punkte aktualisieren sich jede Minute','Scores refresh every minute')}</small></span></div></div>`:''}
   <p class="foot">${D?`${esc(D.league||'')} · ${L('Datenstand','Data as of')} ${esc(D.asof||'')}`:''}</p></div>`;
  box.hidden=false;document.documentElement.style.overflow='hidden';
}
function closeSettings(){const box=document.getElementById('setp');if(box){box.hidden=true;box.innerHTML=''}document.documentElement.style.overflow=''}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.getElementById('setp').hidden)closeSettings()});
// Kopfzeile kompakt, sobald gescrollt wird
// zwei Schwellen (Hysterese): Das Verkleinern verschiebt den Inhalt um ~50 px – mit nur einer Schwelle schaltet das ständig hin und her
{let tk=false;addEventListener('scroll',()=>{if(tk)return;tk=true;requestAnimationFrame(()=>{tk=false;const h=document.documentElement,on=h.classList.contains('scrolled');if(!on&&scrollY>100)h.classList.add('scrolled');else if(on&&scrollY<4)h.classList.remove('scrolled')})},{passive:true})}

// Stats mit 0 Punkten (nur für den Scoring-Vorschlag der App mitgeführt) nicht anzeigen
function stripZero(D){const f=p=>{if(Array.isArray(p)&&Array.isArray(p[7]))p[7]=p[7].filter(e=>e[2]!==0)};for(const w of D.weeks||[])for(const g of w)for(const sd of g)(sd.p||[]).forEach(f);if(D.next)for(const g of D.next.games||[])for(const sd of g)(sd.p||[]).forEach(f)}
const NW=n=>LANG==='en'?(['','one','two','three'][n]||n):(['','ein','zwei','drei'][n]||n);
/** eigenes Team: kommt allein aus dem Konto (Liga-App setzt es über fflSetMe); ohne Konto nichts hervorgehoben */
let ME='';const MEID=()=>((D&&D.teams||[]).find(t=>t.mgr===ME)||{}).id;
let D,T={},R=[],RN=null,RF=[],ODDS=null,NEXT0=null,state={week:null,team:null};
function futCtx(f,fn){const n0=D.next,o0=D.olp;D.next=f;D.olp=f.olp||{};try{return fn()}finally{D.next=n0;D.olp=o0}}
const isQ=w=>typeof w==='string'&&w[0]==='q',futOf=w=>isQ(w)?(D.fut||[]).findIndex(f=>'q'+f.week===w):-1;
function curList(){let w=state.week;if(isQ(w)&&futOf(w)<0){w=state.week=RN?'p':null}if(w!=null&&w!=='p'&&!isQ(w)&&!(+w>=1&&+w<=D.weeks.length))w=state.week=RN?'p':null;if(w==='p'&&!RN)w=state.week=null;if(w==='p')return RN;const i=futOf(w);if(i>=0)return RF[i];return R[(+w||D.weeks.length)-1]||R[R.length-1]}
try{const s=JSON.parse(localStorage.getItem('duell-ui')||'{}');state={...state,...s}}catch(e){}
if(!state.lang){try{const g=localStorage.getItem('ffl-lang');if(g)state.lang=g}catch(_){}}if(state.lang==='en')LANG='en';delete state.me;
if(!/\/app\//.test(location.pathname))try{localStorage.setItem('ffl-root','1')}catch(_){} // Besucher der Liga-Seite: Startseite leitet künftig direkt weiter
const LOOKS=['silver'];if(!LOOKS.includes(state.look))state.look='silver';document.documentElement.dataset.look=state.look;
let JN={};const jn=(n,c='')=>JN[n]?`<span class="jn ${c}">${esc(JN[n])}</span>`:'';const DEFG={DL:1,LB:1,DB:1};let PINFO={};
const save=()=>{try{localStorage.setItem('duell-ui',JSON.stringify(state))}catch(e){}};

window.fflSetMe=m=>{m=m||'';if(m===ME)return;ME=m;state.team=null;state.rteam=null;state.player=null;try{if(window.__ready)render()}catch(e){console.error(e)}};
