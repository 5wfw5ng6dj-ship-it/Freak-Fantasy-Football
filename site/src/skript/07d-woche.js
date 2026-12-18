const RSHORT={'Viertelfinale':'VF','Halbfinale':'HF','Finale':'Finale','Achtelfinale':'AF','Quarterfinal':'QF','Semifinal':'SF','Final':'Final','Round of 16':'R16'};
function simOdds(N=20000){
  const ids=Object.keys(T).map(Number),n=PON(),regEnd=D.regEnd||14;
  const mean={},all=[];for(const id of ids){const lg=T[id].log;mean[id]=lg.length?lg.reduce((s,l)=>s+l.f,0)/lg.length:0;lg.forEach(l=>all.push(l.f-mean[id]))}
  const sd=Math.sqrt(all.reduce((s,x)=>s+x*x,0)/Math.max(1,all.length-ids.length))||25;
  const rem=[];const add=(list,wk)=>{if(list&&wk<=regEnd)list.forEach(g=>rem.push([g.A.t,g.B.t,.5*g.ra.total+.5*mean[g.A.t],.5*g.rb.total+.5*mean[g.B.t]]))};
  if(D.next)add(RN,D.next.week);(D.fut||[]).forEach((f,i)=>add(RF[i],f.week));
  let sd0=2463;const rnd=()=>{sd0=(sd0*16807)%2147483647;return sd0/2147483647};
  const gau=()=>{let u=0,v=0;while(!u)u=rnd();v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
  const po={},ch={},sd1={};ids.forEach(i=>{po[i]=0;ch[i]=0;sd1[i]=0});
  const div={};ids.forEach(i=>div[i]=T[i].div);
  for(let k=0;k<N;k++){const W={},P={};ids.forEach(i=>{W[i]=T[i].W+T[i].T/2;P[i]=T[i].PF});
    for(const [a,b,ma,mb] of rem){const sa=ma+sd*gau(),sb=mb+sd*gau();P[a]+=sa;P[b]+=sb;if(sa>sb)W[a]++;else W[b]++}
    const ord=(x,y)=>W[y]-W[x]||P[y]-P[x],arr=ids.slice().sort(ord),seen=new Set(),win=[],rest=[];
    for(const i of arr){if(!seen.has(div[i])){seen.add(div[i]);win.push(i)}else rest.push(i)}
    const multi=new Set(ids.map(i=>div[i]).filter(x=>x!=null)).size>1,all=multi?[...win.sort(ord),...rest.sort(ord)]:arr,seeds=all.slice(0,n);seeds.forEach(i=>po[i]++);sd1[all[0]]++;
    if(!n){ch[all[0]]++;continue}
    const pg=(a,b)=>(mean[a]+sd*gau())>(mean[b]+sd*gau())?a:b;
    // Turnierbaum nach Setzliste, Freilose für die besten Seeds (wie buildPO)
    let br=brPairs(n).flat().map(x=>x?seeds[x-1]:null);
    while(br.length>1){const nx=[];for(let j=0;j<br.length;j+=2){const a=br[j],b=br[j+1];nx.push(a==null?b:b==null?a:pg(a,b))}br=nx}
    ch[br[0]]++}
  const o={sd,rem:rem.length,N,mean};ids.forEach(i=>o[i]={po:po[i]/N,ch:ch[i]/N,s1:sd1[i]/N});return o}
const pctS=x=>x>=.9995?'100 %':x>.995?'>99 %':x<=0?'0 %':x<.005?'<1 %':Math.round(x*100)+' %';
function vWoche(){if(!D.next&&(state.week==null||state.week==='p')){const cp=(D.fut||[]).find(f=>f.po&&!f.final);if(cp)state.week='q'+cp.week}const fi=futOf(state.week);if(fi>=0){const f=D.fut[fi],rn0=RN;RN=RF[fi];try{return futCtx(f,()=>vWoche0(true))}finally{RN=rn0}}return vWoche0(false)}
function vWoche0(fut){
  const n=D.weeks.length;
  if(state.week==null)state.week=RN?'p':n;
  if(state.week==='p'&&!RN)state.week=n;
  if(state.week!=='p'&&!fut&&!(state.week>=1&&state.week<=n&&(D.weeks[state.week-1]||[]).length))state.week=RN&&!D.weeks.some(w=>w.length)?'p':n;
  const w=state.week,NX0=NEXT0;PROG=w==='p'||fut;CW=PROG?D.next.week:w;
  // laufende Woche: offene Spieler mit Projektion – auch in Playoff-Wochen (eigene Ansicht über futCtx)
  FLOWLIVE=PROG&&!!D.next&&(fut?(!!D.next.po&&!!D.next.isLive&&(markPend(D.next),!!D.next.started)):!!D.next.started);
  const myId=Object.values(T).find(t=>t.mgr===ME)?.id;
  const mine=g=>(g.A.t===myId||g.B.t===myId)?1:0;
  const gs=(PROG?RN:R[w-1]).slice().sort((a,b)=>mine(b)-mine(a));
  const fl=gs.filter(g=>g.flip).length;
  if(PROG&&D.next&&D.next.isLive&&(w==='p'||fut)){const nl=(D.next.live||[]).length/2,nd=(D.next.done||[]).length/2;var LHEAD=`<h2>${L('Woche','Week')} ${D.next.week}: Live</h2><p class="lead hint">${L(`Stand ${esc(D.next.asof)}, aktualisiert sich jede Minute. Laufende (${nl}) und beendete (${nd}) NFL-Spiele zählen mit ihren echten Stats, noch nicht begonnene mit 0. Klein unter dem Score: Prognose für das Endergebnis, wenn die restlichen Spieler ihre Sleeper-Projektion erreichen. Stops noch nicht gestarteter Teams zählen 0, OL-Boost nach Saisonschnitt.`,`As of ${esc(D.next.asof)}, refreshes every minute. Live (${nl}) and finished (${nd}) NFL games count with their actual stats, games not yet started with 0. Small under the score: projected final score if the remaining players hit their Sleeper projection. Stops of teams not yet playing count 0, OL boost by season average.`)}</p>`}
  const head=PROG?(LANG==='en'?`<h2>Week ${D.next.week}: forecast</h2><p class="lead hint">Calculated from Sleeper projections with the lineups currently set (as of ${esc(D.next.asof)}).${(D.next.done||[]).length?` Games already finished (${esc(D.next.done.join(', '))}) count with their actual stats, marked “Final”.`:''} Team defense stops = season average, because Sleeper does not project them. Note: projections clearly underrate IDP players, especially linebackers (about 13 points per team and week on average), because tackle bonuses are missing. In weeks 1–12 they picked the winner in only 57 % of games.</p>`:`<h2>Woche ${D.next.week}: Prognose</h2><p class="lead hint">Berechnet aus den Sleeper-Projektionen mit den aktuell gesetzten Aufstellungen (Stand ${esc(D.next.asof)}).${(D.next.done||[]).length?` Bereits beendete Spiele (${esc(D.next.done.join(', '))}) zählen mit ihren echten Stats, markiert mit „Endstand“.`:''} Stops der Team-Defense = Saisonschnitt, weil Sleeper sie nicht projiziert. Achtung: Die Projektionen unterschätzen IDP-Spieler deutlich, vor allem Linebacker (im Saisonschnitt rund 13 Punkte pro Team und Woche), weil Tackle-Boni fehlen. In Woche 1–12 lagen sie beim Sieger nur in 57 % der Spiele richtig.</p>`):`<h2>${L('Woche','Week')} ${w}</h2><p class="lead hint">${L('„FG“ = gestoppter Drive, der K-Floor zählt.','“FG” = stopped drive, the K floor counts.')}</p>`;
  const POH=fut&&D.next&&D.next.po?`<h2>${L('Woche','Week')} ${D.next.week} · Playoffs, ${esc(D.next.rnd)}${D.next.final?'':D.next.isLive?': Live':': '+L('Prognose','forecast')}</h2><p class="lead hint">${L(`Die Paarungen folgen der Freak-Tabelle (Setzliste), nicht Sleeper.${D.next.final?'':' Solange eine Runde noch nicht gespielt ist, rückt jeweils der laut Prognose stärkere Gewinner vor – die späteren Paarungen sind also eine Vorschau.'} Die Teams außerhalb der Playoffs spielen Platzierungsspiele.`,`Pairings follow the Freak standings (seeding), not Sleeper.${D.next.final?'':' Until a round is played, the projected stronger winner advances – later pairings are a preview.'} Teams outside the playoffs play placement games.`)}</p>`:'';
  return `${POH||(typeof LHEAD!=='undefined'&&LHEAD?LHEAD:head)}
  <div class="legend hint"><span class="lg-ov"><i class="lg-win"></i>${L('Offense überwiegt (über die Mitte nach rechts)','Offense ahead (past the middle to the right)')}</span><span class="lg-ov"><i class="lg-loss"></i>${L('Defense überwiegt (über die Mitte nach links)','Defense ahead (past the middle to the left)')}</span><span><i class="lg-o"></i>${L('Offense-Spieler','Offense players')}</span><span><i class="lg-d"></i>${L('Defense-Spieler','Defense players')}</span><span>${L('Mitte = 50/50 · Segmente = Anteil je Spieler · Balken antippen für Namen','Middle = 50/50 · segments = share per player · tap bar for names')}</span></div>
  <div class="bar"><div class="wk" id="wk">${D.weeks.map((wk,i)=>!wk.length?'':`<button data-w="${i+1}" class="${i+1===w?'on':''}" aria-pressed="${i+1===w}">${i+1}</button>`).join('')}${NX0?`<button data-w="p" class="prog ${w==='p'?'on':''}" aria-pressed="${w==='p'}">${NX0.week} · ${NX0.isLive?'Live':L('Prognose','Forecast')}</button>`:''}${(D.fut||[]).filter(f=>NX0||f.po).map(f=>`<button data-w="q${f.week}" class="prog ${w==='q'+f.week?'on':''}" aria-pressed="${w==='q'+f.week}" title="${esc(f.po?f.rnd+(f.final?'':' · '+L('Prognose','forecast')):L('Prognose','Forecast'))}">${f.week} · ${f.po?esc(RSHORT[f.rnd]||f.rnd):L('Prognose','Forecast')}</button>`).join('')}</div></div>
  ${true?`<div class="car-wrap"><div class="carnav"><button data-car="-1" aria-label="${L('Vorheriges Spiel','Previous game')}">◀</button><span class="cardots">${gs.map((_,i)=>`<i class="${i?'':'on'}"></i>`).join('')}</span><button data-car="1" aria-label="${L('Nächstes Spiel','Next game')}">▶</button></div><div class="car" id="car">${gs.length>1?`<div class="slot clone" aria-hidden="true" inert><div class="face">${card(gs[gs.length-1]).replace(/\sid="[^"]*"/g,'')}</div></div>`:''}${gs.map(g=>`<div class="slot"><div class="face">${card(g)}</div></div>`).join('')}${gs.length>1?`<div class="slot clone" aria-hidden="true" inert><div class="face">${card(gs[0]).replace(/\sid="[^"]*"/g,'')}</div></div>`:''}</div></div>`
  :`<div class="grid car-list" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr))">${gs.map(card).join('')}</div>`}`;
}
function nextLine(t){
  if(!RN)return '';const g=RN.find(g=>g.A.t===t.id||g.B.t===t.id);if(!g)return '';
  const me=g.A.t===t.id?0:1,r=me?g.rb:g.ra,ro=me?g.ra:g.rb,op=me?g.A:g.B;
  return `<p class="card" style="margin:0 0 16px">${L('Woche','Week')} ${D.next.week}: ${L('gegen','vs')} <a href="#woche" data-week="p" style="color:inherit;font-weight:600">${esc(nm(op.t))}</a>, ${L('Prognose','forecast')} <b>${f1(r.total)} : ${f1(ro.total)}</b> (${g.w===me?L('Sieg','win'):L('Niederlage','loss')} ${L('laut Projektion','per projection')}).</p>`;
}
function weekly(t,k,def,id){
  const p=PAIR[k];
  const rows=t.log.map(l=>{
    const x=def?l.ro.duels[k]:l.r.duels[k];
    const ok=def?x.ex<=0:x.ex>0;
    const res=def?(ok?`<span class="st ok">${L('gestoppt','stopped')}</span>`:`<span class="st no">+${f1(x.ex)}</span>`):(ok?`<span class="st ok">+${f1(x.ex)}</span>`:`<span class="st no">FG ${f1(x.val)}</span>`);
    return `<div class="wrow"><span class="wl"><b>${L('Wo.','Wk')} ${l.w}</b><a href="#woche" data-week="${l.w}">${esc(nm(l.op))}</a></span><button class="tb" aria-expanded="false" title="${L('Antippen für Spieleranteile','Tap for player shares')}">${tug(x,def)}</button><span class="wr">${res}</span></div><div class="bk" hidden>${breakdown(x,def)}</div>`;
  }).join('');
  const cnt=t.log.filter(l=>def?l.ro.duels[k].ex<=0:l.r.duels[k].ex>0).length;
  const title=def?L(`${esc(p[3])} gegen gegnerische ${esc(p[2])}`,`${esc(p[3])} vs opposing ${esc(p[2])}`):L(`${esc(p[2])} gegen gegnerische ${esc(p[3])}`,`${esc(p[2])} vs opposing ${esc(p[3])}`);
  const n=t.log.length,av=f=>t.log.reduce((s,l)=>s+f(l),0)/n;
  const ex=def?` · Ø ${f1(av(l=>l.ro.duels[k].D))} ${L('IDP-Pkt.','IDP pts')}, Ø ${f1(av(l=>Math.max(0,l.ro.duels[k].ex)))} ${L('Überschuss zugelassen','surplus allowed')}`:` · Ø ${f1(av(l=>l.r.duels[k].val))} ${L('Pkt.','pts')}`;
  return panel(id,title,`${cnt}/${n} ${def?L('gestoppt','stopped'):L('gewonnen','won')}${ex}`,rows);
}