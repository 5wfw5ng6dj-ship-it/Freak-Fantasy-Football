// ---------- UX-Umbau (Phase 1 + 2 aus dem UX-Audit) ----------
// Gilt mit UX2 (in der App immer an). BETA (/beta/) ist dieselbe Bedienung als Testumgebung ohne Speichern.
// R1 untere Navigation · R2 Zurück-Taste je Ebene · R7 Glossar · R8 Matchup-Leiste · R9 Statistik-Liste · R10 Spieler-Start

// ===== R2: Verlaufseintrag je Ebene, damit „Zurück“ nur die oberste Ebene schließt =====
const UXH=[];let UXSKIP=0,UXCLOSING=false;
function uxPush(kind,close){if(!UX2)return;UXH.push({kind,close});try{history.pushState({ux:UXH.length},'',location.href)}catch(e){}}
// Ebene wurde in der Oberfläche geschlossen: ihren Verlaufseintrag (und alle darüber) wieder entfernen
function uxDrop(kind,all){if(!UX2||UXCLOSING)return;let n=0;
  if(all){while(UXH.length&&UXH.at(-1).kind===kind){UXH.pop();n++}}
  else if(UXH.length&&UXH.at(-1).kind===kind){UXH.pop();n=1}
  if(n){UXSKIP++;history.go(-n)}}
window.addEventListener('popstate',()=>{if(!UX2)return;if(UXSKIP>0){UXSKIP--;return}
  const top=UXH.pop();if(!top)return;UXCLOSING=true;try{top.close()}catch(e){}UXCLOSING=false});
// beim Wechsel des Reiters sind alle Ebenen weg
window.addEventListener('hashchange',()=>{if(UX2)UXH.length=0});

if(UX2)(()=>{
  // Detailansicht im Drive: jede tiefere Ebene (a, dann b) ein Eintrag; „Zurück“ = eine Ebene zurück
  const depth=()=>typeof DDET!=='undefined'&&DDET?(DDET.mode==='b'?2:1):0;
  const o1=ddOpen;ddOpen=function(card,st){const d0=depth();const r=o1.call(this,card,st);const d1=depth();for(let i=d0;i<d1;i++)uxPush('dd',()=>ddBack());return r};
  const o2=ddBack;ddBack=function(){const d0=depth();const r=o2.call(this);if(depth()<d0)uxDrop('dd');return r};
  const o3=ddClose;ddClose=function(){const r=o3.apply(this,arguments);uxDrop('dd',true);return r};
  // Fenster (Pop-up) und Einstellungen
  const p1=openPop;openPop=function(){const was=!$('#pop').hidden;const r=p1.apply(this,arguments);if(!was)uxPush('pop',()=>closePop());return r};
  const p2=closePop;closePop=function(){const was=!$('#pop').hidden;const r=p2.apply(this,arguments);if(was)uxDrop('pop');return r};
  const s1=openSettings;openSettings=function(){const was=!$('#setp').hidden;const r=s1.apply(this,arguments);if(!was&&!$('#setp').hidden)uxPush('set',()=>closeSettings());return r};
  const s2=closeSettings;closeSettings=function(){const was=!$('#setp').hidden;const r=s2.apply(this,arguments);if(was)uxDrop('set');return r};
  // aufgeklappter Kicker
  const k1=kToggle;kToggle=function(el,ball,kv){const o=KREG[el&&el.dataset.kc];const was=o&&KEXP.has(o.ek);const r=k1.apply(this,arguments);
    if(o&&!ball&&!kv){if(!was&&KEXP.has(o.ek))uxPush('kick',()=>{const e2=[...document.querySelectorAll('.kcw[data-kc]')].find(x=>{const q=KREG[x.dataset.kc];return q&&q.ek===o.ek});if(e2&&KEXP.has(o.ek))k1(e2)});
      else if(was&&!KEXP.has(o.ek))uxDrop('kick')}return r};
})();

// ===== R1: untere Navigationsleiste (Spieltag, Aufstellen, Team, Tabelle, Mehr) =====
const UXIC={
  woche:'<path d="M4 5h16v14H4z M4 9h16 M9 5v14" />',
  aufstellen:'<path d="M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5" />',
  team:'<circle cx="9" cy="9" r="3"/><circle cx="16" cy="10" r="2.4"/><path d="M3.5 19c.6-3.2 3-5 5.5-5s4.9 1.8 5.5 5 M14 14.5c2.4-.4 4.8 1 5.5 4.5" />',
  tabelle:'<path d="M4 6h16 M4 12h16 M4 18h16 M8 4v16" />',
  kader:'<circle cx="9" cy="8" r="3"/><path d="M3.5 18c.6-3.2 3-5 5.5-5 1.6 0 3.1.7 4.2 2 M16 12v7 M12.5 15.5h7" />',
  mehr:'<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>'};
const uxIcon=k=>`<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${UXIC[k]}</svg>`;
function uxNavHTML(){
  const it=(k,href,de,en)=>`<a class="uxn" data-ux="${k}" href="${href}">${uxIcon(k)}<span>${L(de,en)}</span>${k==='aufstellen'?'<i class="uxdot" hidden></i>':k==='kader'?'<i class="uxdot own" hidden></i>':''}</a>`;
  return it('woche','#woche','Spieltag','Matchups')+it('aufstellen','#aufstellen','Aufstellen','Lineup')+(window.fflOwnLg?it('kader','#kader','Kader','Roster'):it('team','#team','Team','Team'))+it('tabelle','#tabelle','Tabelle','Standings')
    +`<button type="button" class="uxn" data-ux="mehr" aria-haspopup="dialog">${uxIcon('mehr')}<span>${L('Mehr','More')}</span></button>`}
function uxNavMark(){const n=document.getElementById('uxnav');if(!n)return;const h=(location.hash||'#woche').slice(1).split('/')[0];
  const lu=!!document.querySelector('#navlu.on');
  const cur=document.getElementById('own')?'kader':lu?'aufstellen':['woche','team','tabelle'].includes(h)?h:['spieler','statistiken','ol','regeln','scoring','roster'].includes(h)?(h==='roster'?'team':'mehr'):'woche';
  n.querySelectorAll('.uxn').forEach(a=>{const on=a.dataset.ux===cur;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})}
function uxNavInit(){if(!UX2||document.getElementById('uxnav'))return;
  const n=document.createElement('nav');n.id='uxnav';n.setAttribute('aria-label',L('Hauptnavigation','Main navigation'));n.innerHTML=uxNavHTML();document.body.appendChild(n);
  n.addEventListener('click',e=>{const a=e.target.closest('.uxn');if(!a)return;
    if(a.dataset.ux==='mehr'){e.preventDefault();uxMore();return}
    if(a.dataset.ux==='aufstellen'){e.preventDefault();if(window.fflOwnClose)window.fflOwnClose();const t=document.getElementById('navlu');if(t&&!window.fflLogin){const was=!!document.querySelector('#navlu.on');t.click();setTimeout(uxNavMark,50);if(!was)uxPush('lu',()=>{const w=document.querySelector('#nav a[data-v="woche"]');if(w)w.click()})}else uxLoginCard();return}
    if(a.dataset.ux==='kader'){e.preventDefault();const w=document.querySelector('#navlu.on');if(w){const z=document.querySelector('#nav a[data-v="woche"]');if(z)z.click()}uxMoreClose('nav');if(window.fflOwnOpen)window.fflOwnOpen();return}
    if(window.fflOwnClose)window.fflOwnClose();
    // über die (versteckte) alte Leiste navigieren: schließt den Aufstellungs-Editor auch bei gleicher Adresse
    uxMoreClose('nav');const o=document.querySelector(`#nav a[data-v="${a.dataset.ux}"]`);if(o){e.preventDefault();o.click()}});
  window.addEventListener('hashchange',()=>setTimeout(uxNavMark,0));
  window.addEventListener('ffl-lang',()=>{n.innerHTML=uxNavHTML();uxNavMark();uxLuDot()});
  // Aufstellen-Reiter des Loaders: aktiv-Markierung übernehmen
  new MutationObserver(()=>uxNavMark()).observe(document.getElementById('nav')||document.body,{attributes:true,subtree:true,attributeFilter:['class']});
  uxNavMark();
  // Beta-Kennzeichen im Kopf
  const h=document.querySelector('header .hrow h1');if(BETA&&h&&!document.getElementById('uxbeta')){const b=document.createElement('a');b.id='uxbeta';b.href='#';b.textContent=/\/beta2\//.test(location.pathname)?'BETA II':'BETA';b.title=L('Testumgebung – es wird nichts gespeichert','Test environment – nothing is saved');b.addEventListener('click',e=>{e.preventDefault();uxBetaInfo()});h.after(b)}}
function uxBetaInfo(){if(window.fflOwnLg){openPop(`<p>${L('Ligen ohne Sleeper gibt es zuerst in dieser Beta. <b>In deiner eigenen Liga wird alles echt gespeichert</b>: Kader, Draft, Trades und Aufstellungen.','Leagues without Sleeper start in this beta. <b>Everything in your own league is really saved</b>: rosters, draft, trades and lineups.')}</p>`,L('Über diese Beta','About this beta'));return}openPop(`${/\/beta2\//.test(location.pathname)?`<p>${L('<b>Beta II</b> testet zwei neue Grafiken: den Drive-Chart je Duell im Spieltag und die Duell-Matrix in den Statistiken.','<b>Beta II</b> tests two new charts: the drive chart per duel on the matchup page and the duel matrix in the stats.')}</p>`:''}<p>${L('Das ist die <b>Testumgebung</b> mit der neuen Bedienung aus dem UX-Audit. Alle Daten sind echt, aber <b>hier wird nichts gespeichert</b>: Änderungen an Aufstellung oder OL-Wahl gelten nur in dieser Ansicht.','This is the <b>test environment</b> with the new navigation from the UX audit. All data is real, but <b>nothing is saved here</b>: lineup or OL changes only apply to this view.')}</p><p><a href="${location.href.replace(/\/beta2?\//,'/app/').replace(/([?&])ux2=1&?/,'$1')}">${L('Zur Live-App','Open the live app')} ›</a></p>`,UX3?L('Beta II · Design-Audit','Beta II · design audit'):L('Beta-Testumgebung','Beta test environment'))}

// rotes Pünktchen bei „Aufstellen“: eigener Starter ist Out/IR/Doubtful in der offenen Woche
function uxLuDot(){const d=document.querySelector('#uxnav .uxdot');if(!d)return;let bad=0;
  try{const me=Object.values(T||{}).find(t=>t.mgr===ME);const nx=D&&D.next;if(me&&nx)for(const g of nx.games||[])for(const sd of g)if(sd.t===me.id)for(const p of (sd.p||[]))if(['O','IR','D','PUP','Sus'].includes(p[5]))bad++}catch(e){}
  d.hidden=!bad;d.title=bad?L(`${bad} Starter fraglich oder verletzt`,`${bad} starter(s) doubtful or injured`):''}

// ===== „Mehr“: Spieler, Statistik, Regeln, Scoring, OL-Wahl, Einstellungen =====
function uxMore(){if(document.getElementById('uxmore')){uxMoreClose();return}
  const ol=document.getElementById('navol'),olOn=ol&&!ol.hidden;
  const row=(href,de,en,sde,sen,extra)=>`<a class="it" href="${href}"${extra||''}><span class="tx"><b>${L(de,en)}</b><small>${L(sde,sen)}</small></span><span class="chev">›</span></a>`;
  const s=document.createElement('div');s.id='uxmore';s.innerHTML=`<div class="uxm-bg"></div><div class="uxm-sheet" role="dialog" aria-modal="true" aria-label="${L('Mehr','More')}"><div class="uxm-grip"></div>
    <div class="grp">${window.fflOwnLg?row('#team','Teams','Teams','Kader und Bilanz aller Teams','Rosters and records of all teams'):''}${row('#spieler','Spieler','Players','Alle NFL-Spieler: suchen, filtern, nach Stats sortieren','All NFL players: search, filter, sort by stats')}${row('#statistiken','Statistik','Stats','Power-Ranking und 13 weitere Auswertungen','Power ranking and 13 more')}${olOn?row('#ol','OL-Wahl','OL pick','Offensive Line je Team eintragen','Set each team’s offensive line'):''}</div>
    <div class="grp">${row('#regeln','Regeln','Rules','Duelle, Kicker, Stops, Big Plays','Duels, kicker, stops, big plays')}${row('#scoring','Scoring','Scoring','Punkte je Stat und Position','Points per stat and position')}<button class="it" data-uxset="1"><span class="tx"><b>${L('Einstellungen','Settings')}</b><small>${L('Sprache, Darstellung, Konto, Liga','Language, appearance, account, league')}</small></span><span class="chev">›</span></button></div>
    ${BETA?`<div class="grp"><button class="it" data-uxbeta="1"><span class="tx"><b>${L('Über diese Beta','About this beta')}</b><small>${window.fflOwnLg?L('Eigene Liga: Änderungen werden gespeichert','Own league: changes are saved'):L('Testumgebung – es wird nichts gespeichert','Test environment – nothing is saved')}</small></span><span class="chev">›</span></button></div>`:''}</div>`;
  document.body.appendChild(s);requestAnimationFrame(()=>s.classList.add('on'));uxPush('more',()=>uxMoreClose(true));
  s.addEventListener('click',e=>{if(e.target.closest('.uxm-bg')){uxMoreClose();return}
    if(e.target.closest('[data-uxset]')){uxMoreClose('nav');openSettings();return}
    if(e.target.closest('[data-uxbeta]')){uxMoreClose('nav');uxBetaInfo();return}
    if(e.target.closest('a.it')){if(e.target.closest('a[href="#spieler"]')){state.player=null;if(location.hash==='#spieler')setTimeout(render,0)}if(window.fflOwnClose)window.fflOwnClose();uxMoreClose('nav')}})}
// mode: true = durch „Zurück“ geschlossen · 'nav' = es wird gleich weiternavigiert (Eintrag nur vergessen, kein history.go,
// sonst würde der Rücksprung die neue Seite gleich wieder verlassen) · leer = in der Oberfläche geschlossen
function uxMoreClose(mode){const s=document.getElementById('uxmore');if(!s)return;s.remove();if(mode==='nav'){if(UXH.length&&UXH.at(-1).kind==='more')UXH.pop()}else if(!mode)uxDrop('more')}

// ===== R3: Gast tippt auf „Aufstellen“ =====
function uxLoginCard(){openPop(`<p>${L('Hier stellst du dein Team für den Spieltag auf. Dafür musst du angemeldet und in dieser Liga einem Team zugeordnet sein.','This is where you set your lineup. You need to be signed in and assigned to a team in this league.')}</p><p><button class="uxbtn" data-uxlogin="1">${L('Anmelden','Sign in')}</button></p>`,L('Aufstellen','Lineup'))}
document.addEventListener('click',e=>{if(!UX2)return;const b=e.target.closest('[data-uxlogin]');if(!b)return;closePop();if(window.fflLogin)window.fflLogin();else{const g=document.querySelector('#ffl-act button:not(.x)');if(g)g.click()}});

// ===== R7: Glossar – Fachbegriffe antippen =====
const UXGL={
  fgd:['FG je Duell','FG per duel','Wenn ein Duell verloren geht, bekommt die Offense trotzdem diesen Wert: Kicker-Punkte minus Stops der gegnerischen DEF, geteilt durch die Zahl der Duelle (nie unter 0).','When a duel is lost, the offense still gets this value: kicker points minus the opposing DEF’s stops, divided by the number of duels (never below 0).'],
  stops:['Stops','Stops','Erzwungene Punts (je 0,5) und gestoppte 4th Downs (je 1) der DEF. Sie werden von den Kicker-Punkten des Gegners abgezogen.','Forced punts (0.5 each) and 4th-down stops (1 each) by the DEF. They are subtracted from the opponent’s kicker points.'],
  bp:['Big Plays','Big Plays','Interceptions, Fumbles, Safeties, geblockte Kicks und Touchdowns der Team-DEF. Sie zählen direkt zur Punktzahl.','Interceptions, fumbles, safeties, blocked kicks and touchdowns by the team DEF. They count directly.'],
  ueb:['Überschuss','Surplus','Was die Offense-Gruppe mehr erzielt als die gegenüberstehende IDP-Gruppe. Nur dieser Überschuss zählt.','What the offense group scores beyond the opposing IDP group. Only this surplus counts.'],
  po:['Playoff-Chance','Playoff chance','Anteil von 10.000 simulierten Saisonverläufen, in denen das Team die Playoffs erreicht.','Share of 10,000 simulated seasons in which the team reaches the playoffs.'],
  titel:['Titel-Chance','Title chance','Anteil der simulierten Saisonverläufe, in denen das Team den Titel holt.','Share of simulated seasons in which the team wins the title.'],
  seed:['Seed','Seed','Setzplatz für die Playoffs nach Bilanz, bei Gleichstand nach Punkten.','Playoff seed by record, ties broken by points.'],
  wp:['W%','W%','Siegchance links/rechts. Vor dem Anpfiff aus der Wochenprognose, live aus Stand plus Restprognose; die Unsicherheit schrumpft mit jedem beendeten Spiel dieses Matchups.','Win probability left/right. Before kickoff from the weekly projection, live from score plus remaining projection.'],
  tie:['Tiebreak Offense','Tiebreak Offense','Bei Punktgleichheit gewinnt das Team mit mehr Offense-Punkten.','On equal points the team with more offense points wins.']};
const uxGl=(k,txt)=>UX2&&UXGL[k]?`<span class="uxgl" data-gl="${k}" role="button" tabindex="0">${txt}</span>`:txt;
document.addEventListener('click',e=>{if(!UX2)return;const g=e.target.closest('.uxgl[data-gl]');if(!g)return;e.preventDefault();e.stopPropagation();const x=UXGL[g.dataset.gl];if(x)openPop(`<p>${L(x[2],x[3])}</p><p class="uxglr"><a href="#regeln">${L('Alle Regeln','All rules')} ›</a></p>`,L(x[0],x[1]))},true);

// ===== R8: Woche per Tipp wählen + Leiste aller Matchups =====
document.addEventListener('click',e=>{if(!UX2)return;const w=e.target.closest('.wkl');if(!w||e.target.closest('.wkm'))return;
  if(typeof wkMenu==='function'){e.preventDefault();e.stopPropagation();wkMenu(w)}},true);
function uxMatchStrip(){if(!UX2)return;const h=(location.hash||'#woche').slice(1);if(h&&h!=='woche')return;
  const car=document.getElementById('car');if(!car)return;
  const cards=[...car.querySelectorAll('.slot:not(.clone) .card.mu')];if(cards.length<2)return;
  let s=document.getElementById('uxms');if(!s){s=document.createElement('div');s.id='uxms';s.setAttribute('role','tablist')}
  const meId=(Object.values(T||{}).find(t=>t.mgr===ME)||{}).id;
  s.innerHTML=cards.map((c,i)=>{const [a,b]=(c.dataset.mk||'').split('-').map(Number);const sa=c.querySelector('.hb-a .score'),sb=c.querySelector('.hb-b .score');const mine=a===meId||b===meId;
    return `<button type="button" class="uxm${mine?' me':''}" data-i="${i}" role="tab"><b>${esc(nm(a))}</b><i>${sa?sa.textContent:''} : ${sb?sb.textContent:''}</i><b>${esc(nm(b))}</b></button>`}).join('');
  if(s.nextElementSibling!==car)car.parentNode.insertBefore(s,car);
  if(!car.dataset.uxms){car.dataset.uxms=1;let to=0;car.addEventListener('scroll',()=>{clearTimeout(to);to=setTimeout(uxMatchMark,120)},{passive:true})}
  uxMatchMark()}
function uxMatchMark(){const s=document.getElementById('uxms');if(!s)return;const cur=typeof CAR_I==='number'?CAR_I:0;
  s.querySelectorAll('.uxm').forEach((b,i)=>{const on=i===cur;b.classList.toggle('on',on);b.setAttribute('aria-selected',on?'true':'false');if(on&&s.scrollWidth>s.clientWidth){const l=b.offsetLeft-s.clientWidth/2+b.offsetWidth/2;s.scrollTo({left:l,behavior:'smooth'})}})}
document.addEventListener('click',e=>{if(!UX2)return;const b=e.target.closest('#uxms .uxm');if(!b)return;const i=+b.dataset.i;if(typeof carGo==='function')carGo(i-CAR_I);setTimeout(uxMatchMark,350)});

// nach jedem Rendern: Navigation, Pünktchen, Matchup-Leiste
function uxAfter(){if(!UX2)return;uxNavInit();uxNavMark();uxLuDot();uxMatchStrip();if(typeof uxStatsIndex==='function')uxStatsIndex();if(typeof uxPlayerStart==='function')uxPlayerStart()}

// ===== R9: Statistik als Liste, jede Statistik mit eigener Adresse (#statistiken/3) =====
var UXSTATD=false;
function uxStatsList(){const first=s=>{s=String(s||'').split(/(?<=\.)\s/)[0];return s.length>110?s.slice(0,105).replace(/\s\S*$/,'')+' …':s};
  return `<h2>${L('Statistiken','Stats')}</h2><p class="lead uxsl">${L(`${SPAGES.length} Auswertungen zur Liga. Antippen zum Öffnen.`,`${SPAGES.length} league charts. Tap to open.`)}</p><div class="uxlist">${SPAGES.map(([id,tl],j)=>{const d=SDESC[id];const s=d?first(LANG==='en'?d[3]:d[0]):'';
    return `<a class="uxli" href="#statistiken/${j+1}"><span class="n">${j+1}</span><span class="tx"><b>${esc(tl())}</b>${s?`<small>${esc(s)}</small>`:''}</span><span class="chev">›</span></a>`}).join('')}</div>`}
if(UX2){const vs0=V.statistiken;V.statistiken=function(){if(!UXSTATD)return uxStatsList();const i=+state.sp||0,n=SPAGES.length;
    return `<div class="uxstnav"><a class="uxback" href="#statistiken">‹ ${L('Alle Statistiken','All stats')}</a><span>${i+1} / ${n}</span></div>`+vs0()};
  const st0=stepStat;stepStat=function(d){const n=SPAGES.length,i=((+state.sp||0)+d+n)%n;location.replace('#statistiken/'+(i+1))}
  document.addEventListener('click',e=>{const b=e.target.closest('[data-sstep]');if(!b||!UXSTATD)return;e.preventDefault();e.stopPropagation();stepStat(+b.dataset.sstep)},true)}

// ===== R10: Spieler-Startseite – eigener Kader, zuletzt angesehen, Top der Woche =====
const UXRK='ffl-ux-recent';
function uxRecent(){try{return JSON.parse(sessionStorage.getItem(UXRK)||'[]')}catch(e){return []}}
function uxRecentAdd(n){if(!n)return;const r=uxRecent().filter(x=>x!==n);r.unshift(n);try{sessionStorage.setItem(UXRK,JSON.stringify(r.slice(0,6)))}catch(e){}}
function uxPlayerRows(ps){return `<div class="uxlist">${ps.map(p=>`<button class="uxli uxpl" data-player="${esc(p[0])}"><span class="n">${esc(p[1]||'')}</span><span class="tx"><b>${esc(p[0])}</b>${p.sub?`<small>${esc(p.sub)}</small>`:''}</span><span class="v">${p[3]!=null?f1(p[3]):''}</span></button>`).join('')}</div>`}
function uxPlayerStart(){const P=window.fflPd;if(!P)return;
  const nx=document.querySelector('[data-nxt]');if(nx)P.next(nx,nx.dataset.nxt,nx.dataset.ng);
  const db=document.getElementById('pdb');if(db)P.mount(db,(n,pre)=>{if(pre){(window.PXT=window.PXT||{})[n]=pre;PIDX=null}else if(!playerIndex().some(e=>e.n===n))return;
    state.player=n;RET=null;uxPush('pl',()=>uxAllPlayers());render();scrollTo(0,0)},n=>!!(OPP[n]||EX[n]||D.weeks.some(w=>findP(w,n)[0])))}
// zurück zur Spielerdatenbank: Filter, Sortierung und Listenposition bleiben
function uxAllPlayers(){state.player=null;state.psq='';render()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-allpl]');if(!b)return;if(UXH.length&&UXH.at(-1).kind==='pl')history.back();else uxAllPlayers()});
if(UX2){const vp0=V.spieler;let shown=false;
  V.spieler=function(){if(state.player){uxRecentAdd(state.player);return vp0()}
    if(window.fflPd)return `<h2>${L('Spieler','Players')}</h2><div id="pdb"></div>`;
    const meId=MEID(),wk=D.weeks.map((ws,i)=>[ws,i+1]).filter(([ws])=>ws.length).at(-1);let mine=[],top=[];
    if(wk){const [ws,w]=wk;for(const g of ws)for(const sd of g){for(const p of sd.p||[]){const q=Object.assign([...p],{sub:`${nm(sd.t)} · W ${w}`});if(sd.t===meId)mine.push(q);top.push(q)}}}
    mine.sort((a,b)=>b[3]-a[3]);top=top.filter(p=>p[8]!=='ol').sort((a,b)=>b[3]-a[3]).slice(0,10);
    const rec=uxRecent().map(n=>{const e=playerIndex().find(x=>x.n===n);return e?[n,e.pos,'',null]:null}).filter(Boolean);
    const search=`<div class="psearch"><input id="psq" type="search" autocomplete="off" placeholder="${L('Spieler suchen …','Search players …')}" aria-label="${L('Spieler suchen','Search players')}"><div class="psres" id="psres"></div></div>`;
    return `<h2>${L('Spieler','Players')}</h2>${search}${rec.length?`<h3 class="sec">${L('Zuletzt angesehen','Recently viewed')}</h3>${uxPlayerRows(rec)}`:''}${mine.length?`<h3 class="sec">${L('Dein Team',`Your team`)} · W ${wk[1]}</h3>${uxPlayerRows(mine)}`:''}<h3 class="sec">${L('Top-Spieler',`Top players`)} · W ${wk?wk[1]:''}</h3>${uxPlayerRows(top)}`}}

// ===== R7 + R5: Tabelle – Begriffe erklären, ganze Zeile antippbar =====
if(UX2){const vt0=V.tabelle;V.tabelle=function(){const h=vt0();return h+`<p class="uxleg">${uxGl('seed','Seed')} = ${L('Setzplatz','seed')} · ${uxGl('po','PO')} = ${L('Playoff-Chance','playoff chance')} · ${uxGl('titel',L('Titel','Title'))} = ${L('Titel-Chance','title chance')}</p>`};
  document.addEventListener('click',e=>{const tr=e.target.closest('tr');if(!tr||e.target.closest('a,button,th'))return;const a=tr.querySelector('a[data-team]');if(a){e.preventDefault();a.click()}})}

// ===== R12: Platzhalter statt leerer Seite beim ersten Laden =====
if(UX2){const a=document.getElementById('app');if(a&&!window.__ready&&/Lade/.test(a.textContent||'')){
  a.innerHTML=`<div class="uxsk" aria-busy="true" aria-label="${L('Lade Ligadaten …','Loading league data …')}"><div class="uxsk-strip"><i></i><i></i><i></i></div><div class="uxsk-card"><div class="uxsk-wk"></div><div class="uxsk-hb"></div><div class="uxsk-ln"></div><div class="uxsk-dr"></div><div class="uxsk-dr"></div></div><p class="uxsk-t">${L('Lade Ligadaten …','Loading league data …')}</p></div>`}
  uxNavInit()}

// ===== R15: nach der Anmeldung per E-Mail-Link zur Ansicht zurück, in der sie begonnen hat =====
if(UX2){try{const r=localStorage.getItem('ffl-ret');if(r&&!/access_token/.test(location.hash)){localStorage.removeItem('ffl-ret');if(r!==location.hash&&/^#[a-z]/.test(r))setTimeout(()=>{if(!/access_token/.test(location.hash))location.hash=r},800)}}catch(e){}}
