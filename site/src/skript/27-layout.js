/* ---------- Layout: Hell/Dunkel, zwei Ansichten nebeneinander, eigene Übersicht (Widgets) ---------- */

/* Hell / Dunkel: state.theme = 'auto' (System) | 'light' | 'dark' */
const MQD=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){
  const m=state.theme==='dark'||(state.theme!=='light'&&MQD.matches)?'dark':'light';
  document.documentElement.dataset.mode=m;
  let mt=document.querySelector('meta[name=theme-color]');if(!mt){mt=document.createElement('meta');mt.name='theme-color';document.head.appendChild(mt)}
  mt.content=m==='dark'?'#12151a':'#ffffff';
}
try{MQD.addEventListener('change',applyTheme)}catch(_){}
applyTheme();

/* Zwei Ansichten nebeneinander (nur breite Bildschirme). Rechte Seite: state.v2 */
const VNAMES={hub:['Übersicht','Overview'],woche:['Spieltag','Matchups'],tabelle:['Tabelle','Standings'],roster:['Roster','Roster'],team:['Team','Team'],spieler:['Spieler','Players'],statistiken:['Statistik','Stats'],regeln:['Regeln','Rules'],scoring:['Scoring','Scoring']};
const SPLITMQ=matchMedia('(min-width:1100px)');
(function initPanes(){
  const app=document.getElementById('app');if(!app||document.getElementById('panes'))return;
  const panes=document.createElement('div');panes.id='panes';app.before(panes);panes.append(app);
  const dv=document.createElement('div');dv.className='pdiv';const a2=document.createElement('main');a2.id='app2';a2.setAttribute('aria-label',L('Zweite Ansicht','Second view'));
  panes.append(dv,a2);
  const tools=document.querySelector('header .tools');
  if(tools){const b=document.createElement('button');b.className='splitbtn gear';b.id='splitbtn';b.type='button';b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M3 5h18v14H3zM12 5v14"/></svg>';tools.prepend(b)}
  const hh=()=>{const h=document.querySelector('header');if(h)document.documentElement.style.setProperty('--hh',h.offsetHeight+'px')};
  addEventListener('resize',()=>{hh();syncSplit()},{passive:true});hh();
  try{SPLITMQ.addEventListener('change',()=>{syncSplit();render()})}catch(_){}
})();
function splitOn(){return !!state.split&&SPLITMQ.matches}
function syncSplit(){
  const on=splitOn(),h=document.documentElement;
  if(on)h.dataset.split='1';else delete h.dataset.split;
  const b=document.getElementById('splitbtn');if(b){b.title=b.ariaLabel=on?L('Eine Ansicht','Single view'):L('Zwei Ansichten nebeneinander','Two views side by side');b.setAttribute('aria-pressed',String(on))}
  const hd=document.querySelector('header');if(hd)h.style.setProperty('--hh',hd.offsetHeight+'px');
}
function v1(){let v=(location.hash||'#woche').slice(1);return V[v]&&v!=='hub'?v:'woche'}
function renderPane2(){
  syncSplit();const a2=document.getElementById('app2');if(!a2)return;
  if(!splitOn()){if(a2.innerHTML)a2.innerHTML='';return}
  const main=v1();let v=state.v2&&V[state.v2]?state.v2:(main==='woche'?'tabelle':'woche');
  if(v===main||v==='hubo')v=Object.keys(VNAMES).find(k=>k!==main&&k!=='hubo'&&V[k]);
  state.v2=v;
  const bar=`<div id="pane2bar" role="tablist">${Object.keys(VNAMES).filter(k=>V[k]&&k!=='hubo').map(k=>`<button type="button" data-v2="${k}" class="${k===v?'on':''}" ${k===main?'disabled':''}>${L(VNAMES[k][0],VNAMES[k][1])}</button>`).join('')}<span style="flex:1"></span><button type="button" data-v2swap title="${L('Seiten tauschen','Swap sides')}">⇄</button></div>`;
  let body='';try{body=v==='regeln'?rulesFold(LANG==='en'?vRulesEN():vRegeln()):V[v]()}catch(e){console.error(e);body=`<p class="lead">${L('Ansicht nicht verfügbar.','View not available.')}</p>`}
  a2.innerHTML=bar+body;
  const on=a2.querySelector('#pane2bar .on');if(on)on.parentElement.scrollLeft=on.offsetLeft-60;
  try{hintify();fitNames()}catch(_){}
}

/* Eigene Übersicht: Widgets. Erlaubt sind nur: die Flächen der bisherigen Übersicht, jede einzelne Statistik-Seite,
   die eigene Roster-Empfehlung (Waiver) und die eigenen Durchschnittspunkte je Position. state.w2 = ['h:hero','s:power','waiv',…] */
const vHubOrig=vHub;
if(state.wid)delete state.wid; // altes Format (beliebige Karten) verwerfen
const HUBW=[['hero',['Mein Matchup','My matchup']],['tab',['Tabelle','Standings']],['form',['Form','Form']],['rev',['Rückblick','Recap']],['sm',['Verlinkungen','Shortcuts']]];
function wCatalog(){
  const g=[[L('Übersicht','Overview'),HUBW.map(([k,t])=>['h:'+k,L(t[0],t[1])])],
    [L('Mein Team','My team'),[['waiv',L('Roster-Empfehlung (Waiver)','Roster recommendation (waivers)')],['pavg',L('Durchschnittspunkte je Position','Average points by position')]]],
    [L('Statistik','Stats'),(typeof SPAGES!=='undefined'?SPAGES:[]).map(([id,t])=>['s:'+id,t()])]];
  return g}
const wValid=k=>k.startsWith('h:')?HUBW.some(([x])=>'h:'+x===k):k.startsWith('s:')?typeof SFN!=='undefined'&&!!SFN[k.slice(2)]:k==='waiv'||k==='pavg';
const wHead=(t,href,attr='')=>`<a class="dh" href="${href}" ${attr}><span>${t}</span><span class="ar">›</span></a>`;
function wNoTeam(t){return `<div class="card">${wHead(t,'#hub')}<p class="orig">${L('Nur mit einem Team, das deinem Konto zugeordnet ist.','Only with a team assigned to your account.')}</p></div>`}
function wBody(k){
  if(k.startsWith('h:'))return HUBP[k.slice(2)]||'';
  const me=HUBP.me;
  if(k==='waiv'){const t=L('Roster-Empfehlung','Roster recommendation');if(!me)return wNoTeam(t);
    const h=typeof waiverCard==='function'?waiverCard(me):'';
    const m=h.match(/^<h3 class="sec">([\s\S]*?)<\/h3>/);
    return h?(m?h.slice(m[0].length).replace('<div class="card wv">','<div class="card wv">'+wHead(m[1],'#team',`data-team="${me}"`)):h):`<div class="card">${wHead(t,'#team',`data-team="${me}"`)}<p class="orig">${L('Für diese Woche gibt es keine Empfehlung.','No recommendation for this week.')}</p></div>`}
  if(k==='pavg'){const t=L('Durchschnittspunkte je Position','Average points by position');if(!me)return wNoTeam(t);
    const h=typeof posAvgCard==='function'?posAvgCard(me):'';
    return h?h.replace(/<h3 class="sec"[^>]*>([\s\S]*?)<\/h3>/,(m,x)=>wHead(x,'#roster',`data-rteam="${me}"`)):`<div class="card">${wHead(t,'#roster')}<p class="orig">${L('Noch keine gespielten Wochen.','No weeks played yet.')}</p></div>`}
  if(k.startsWith('s:')){const id=k.slice(2),j=SPAGES.findIndex(x=>x[0]===id);if(j<0)return '';
    let h='';try{h=SFN[id]().replace(/<p class="orig hint">[\s\S]*?<\/p>/g,'')}catch(e){console.error(e)}
    return `<div class="card wstat">${wHead(esc(SPAGES[j][1]()),'#statistiken',`data-wstat="${j}"`)}${h}</div>`}
  return ''}
function vDash(){
  const edit=!!state.wedit;let list=Array.isArray(state.w2)?state.w2.filter(wValid):null;if(list)state.w2=list;
  const bar=`<div class="wbar">${list||edit?`<h2 style="margin:0">${L('Meine Übersicht','My overview')}</h2>`:''}<span class="sp"></span>
    ${edit?`<button type="button" data-wadd>＋ ${L('Widget hinzufügen','Add widget')}</button><button type="button" data-wreset>${L('Standard','Default')}</button><button type="button" class="pri" data-wedit>${L('Fertig','Done')}</button>`
      :`<button type="button" data-wedit>${L('Übersicht anpassen','Customize overview')}</button>`}</div>`;
  const orig=vHubOrig();
  if(!list)return bar+orig;
  const cells=list.map((k,i)=>{const b=wBody(k);if(!b)return '';
    return `<div class="wcell${k==='h:sm'?' wsm':''}">${edit?`<div class="wtools"><button type="button" data-wmv="${i}:-1" aria-label="${L('Nach vorn','Move up')}" ${i===0?'disabled':''}>↑</button><button type="button" data-wmv="${i}:1" aria-label="${L('Nach hinten','Move down')}" ${i===list.length-1?'disabled':''}>↓</button><button type="button" data-wrm="${i}" aria-label="${L('Entfernen','Remove')}">✕</button></div>`:''}<div class="dash dash1">${b}</div></div>`}).join('');
  return bar+(cells?`<div class="wgrid">${cells}</div>`:`<p class="lead">${L('Noch keine Widgets. Tippe auf „Widget hinzufügen“.','No widgets yet. Tap “Add widget”.')}</p>`);
}
V.hub=vDash;
function openWidgetPicker(){
  const sel=new Set(state.w2||[]);
  const html=`<p class="orig" style="margin:0 0 8px">${L('Häkchen setzen, um ein Widget auf der Übersicht zu zeigen.','Tick to show a widget on the overview.')}</p><div class="wpick">${wCatalog().map(([g,ws])=>ws.length?`<h4>${esc(g)}</h4>${ws.map(([k,t])=>`<label><input type="checkbox" data-wpk="${esc(k)}" ${sel.has(k)?'checked':''}> <span>${esc(t)}</span></label>`).join('')}`:'').join('')}</div>`;
  openPop(html,L('Widget hinzufügen','Add widget'),'sheet');
}

/* Klicks: Hell/Dunkel, Teilung, Widgets */
document.addEventListener('click',e=>{
  const th=e.target.closest('[data-settheme]');if(th){state.theme=th.dataset.settheme;save();applyTheme();openSettings();return}
  const ts=e.target.closest('th[data-tsort]');if(ts){const k=ts.dataset.tsort,o=state.tsort;state.tsort=o&&o.k===k?(o.dir<0?{k,dir:1}:null):{k,dir:-1};save();const y=scrollY;render();scrollTo(0,y);return}
  const tv=e.target.closest('[data-tview]');if(tv){state.tview=tv.dataset.tview;save();render();return}
  if(e.target.closest('#splitbtn')){state.split=!state.split;save();render();return}
  const b2=e.target.closest('[data-v2]');if(b2){state.v2=b2.dataset.v2;save();renderPane2();document.getElementById('app2').scrollTop=0;return}
  if(e.target.closest('[data-v2swap]')){const m=v1(),o=state.v2;state.v2=m;save();location.hash='#'+o;return}
  if(e.target.closest('[data-wedit]')){if(!state.wedit&&!Array.isArray(state.w2)){vHubOrig();state.w2=HUBW.map(([k])=>'h:'+k).filter(k=>HUBP[k.slice(2)])}state.wedit=!state.wedit;save();render();return}
  if(e.target.closest('[data-wreset]')){delete state.w2;state.wedit=false;save();render();return}
  const wst=e.target.closest('[data-wstat]');if(wst){state.sp=+wst.dataset.wstat;save()}
  if(e.target.closest('[data-wadd]')){openWidgetPicker();return}
  const mv=e.target.closest('[data-wmv]');if(mv){const [k,d]=mv.dataset.wmv.split(':').map(Number),l=state.w2,j=k+d;if(l&&l[j]){[l[k],l[j]]=[l[j],l[k]];save();render()}return}
  const rm=e.target.closest('[data-wrm]');if(rm){state.w2.splice(+rm.dataset.wrm,1);save();render();return}
},true);
document.addEventListener('change',e=>{
  const pk=e.target.closest&&e.target.closest('[data-wpk]');if(!pk)return;
  const k=pk.dataset.wpk,l=state.w2=Array.isArray(state.w2)?state.w2:[];
  const at=l.indexOf(k);if(pk.checked&&at<0)l.push(k);if(!pk.checked&&at>=0)l.splice(at,1);
  save();render();
});

/* render() um die zweite Ansicht ergänzen */
function wkFocus(){document.querySelectorAll('.wk').forEach(w=>{const o=w.querySelector('.on');if(o)w.scrollLeft=o.offsetLeft-w.offsetLeft-(w.clientWidth-o.offsetWidth)/2})}
{const r0=render;render=function(){r0();try{renderPane2()}catch(e){console.error(e)}try{wkFocus()}catch(_){}}}

/* Spielerprofil als HTML für die Aufstellungs-App (Ebene über der Aufstellung, ohne Suche und Zurück-Leiste) */
window.fflPlayerHtml=name=>{const o=state.player;try{state.player=name;return vSpieler()}catch(e){console.error(e);return ''}finally{state.player=o}};
