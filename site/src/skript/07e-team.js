function panel(id,title,sub,rows){
  return `<div class="card pnl" id="p-${id}" hidden><div class="ph"><b>${title}</b><span class="orig">${sub}</span></div><div class="wbody">${rows}</div></div>`;
}
function bigplays(t,id){
  const mx=Math.max(1,...t.log.map(l=>l.r.bp));
  const rows=t.log.map(l=>`<div class="wrow"><span class="wl"><b>${L('Wo.','Wk')} ${l.w}</b><a href="#woche" data-week="${l.w}">${esc(nm(l.op))}</a></span><button class="tb" aria-expanded="false" title="${L('Antippen für die einzelnen Big Plays','Tap for the individual big plays')}"><span class="bpb"><span style="width:${l.r.bp/mx*100}%"></span><em>DEF ${esc(l.def||'–')}</em></span></button><span class="wr"><span class="st ${l.r.bp>0?'ok':'no'}">+${f1(l.r.bp)}</span></span></div><div class="bk" hidden>${bpList(l.me)}</div>`).join('');
  const tot=t.log.reduce((s,l)=>s+l.r.bp,0);
  return panel(id,L('Big Plays der eigenen Team-Defense','Big plays of own team defense'),`Ø ${f1(tot/t.log.length)} ${L('pro Woche','per week')}`,rows);
}
function allstops(t,id){
  const rows=t.log.map(l=>{const n=l.ro.duels.filter(x=>!x.direct&&x.ex<=0).length;return `<div class="wrow"><span class="wl"><b>${L('Wo.','Wk')} ${l.w}</b><a href="#woche" data-week="${l.w}">${esc(nm(l.op))}</a></span><span class="dots">${PAIR.map((p,k)=>p[1]?`<span class="${l.ro.duels[k].ex<=0?'on':''}">${esc(p[3])}</span>`:'').join('')}</span><span class="wr"><span class="st ${n===NS()?'ok':'no'}">${n}/${NS()}</span></span></div>`}).join('');
  const all=t.log.filter(l=>l.ro.duels.every(x=>x.direct||x.ex<=0)).length,tot=x=>x.log.reduce((s,l)=>s+l.ro.duels.filter(d=>!d.direct&&d.ex<=0).length,0),rk=1+Object.values(T).filter(x=>tot(x)>tot(t)).length;
  return panel(id,L('Stops pro Woche','Stops per week'),`${all}/${t.log.length} ${NS()>1?L(`Wochen alle ${NW(NS())} gestoppt`,`weeks all ${NW(NS())} stopped`):L('Wochen gestoppt','weeks stopped')} · ${tot(t)} ${L('Stops gesamt','stops total')} (${L('Platz','rank')} ${rk}/${Object.keys(T).length}) · ${L('markiert = Duell gestoppt','marked = duel stopped')}`,rows);
}

function tnav(id,key){const list=Object.values(T).sort((a,b)=>a.mgr.localeCompare(b.mgr)),i=list.findIndex(x=>x.id===id),p=list[(i-1+list.length)%list.length],n=list[(i+1)%list.length];
  return `<div class="tnav gonly"><button data-tstep="-1" aria-label="${esc(p.mgr)}">◀ ${esc(p.mgr)}</button><span>${i+1}/${list.length}</span><button data-tstep="1" aria-label="${esc(n.mgr)}">${esc(n.mgr)} ▶</button></div><div class="rdots gonly">${list.map(x=>`<i class="${x.id===id?'on':''}"></i>`).join('')}</div>`}
function stepTeam(d){const v=location.hash.slice(1),key='team';if(v!=='team'&&v!=='roster')return;const list=Object.values(T).sort((a,b)=>a.mgr.localeCompare(b.mgr));
  const cur=state[key]&&T[state[key]]?state[key]:(list.find(t=>t.mgr===ME)||list[0]).id,i=list.findIndex(x=>x.id===cur);state[key]=list[(i+d+list.length)%list.length].id;render();scrollTo(0,0);const a=$('#app');a.classList.remove('sl','sr');void a.offsetWidth;a.classList.add(d>0?'sl':'sr')}
(()=>{let sx=0,sy=0,ok=false;const can=t=>(location.hash==='#statistiken'||state.look==='grid'&&/^#(team|roster)$/.test(location.hash))&&!t.closest('.scroll,.rchips,.stabs,select,input,#pop,.looks,#nav,.radar')&&!(t.closest('.zsc')&&(t.closest('.zsc').style.touchAction==='none'||!('ontouchstart' in window)));
  document.addEventListener('touchstart',e=>{const t=e.touches[0];ok=e.touches.length===1&&can(e.target);sx=t.clientX;sy=t.clientY},{passive:true});
  document.addEventListener('touchend',e=>{if(!ok)return;ok=false;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.6)(location.hash==='#statistiken'?stepStat:stepTeam)(dx<0?1:-1)},{passive:true});
  let md=false;document.addEventListener('mousedown',e=>{md=can(e.target);sx=e.clientX;sy=e.clientY});
  document.addEventListener('mouseup',e=>{if(!md)return;md=false;const dx=e.clientX-sx,dy=e.clientY-sy;if(Math.abs(dx)>80&&Math.abs(dx)>Math.abs(dy)*1.6)(location.hash==='#statistiken'?stepStat:stepTeam)(dx<0?1:-1)});})();
function vTeam(){
  const list=Object.values(T).sort((a,b)=>a.mgr.localeCompare(b.mgr));
  const id=state.team&&T[state.team]?state.team:(list.find(t=>t.mgr===ME)||list[0]).id;state.team=id;
  const t=T[id],n=t.log.length;
  const avg=k=>t.log.reduce((s,l)=>s+l.r.duels[k].val,0)/n;
  const won=k=>t.log.filter(l=>l.r.duels[k].ex>0).length;
  const stop=k=>t.log.filter(l=>l.ro.duels[k].ex<=0).length;
  const allowed=k=>t.log.reduce((s,l)=>s+Math.max(0,l.ro.duels[k].ex),0)/n;
  const held=k=>t.log.reduce((s,l)=>s+l.ro.duels[k].D,0)/n;
  const allStop=t.log.filter(l=>l.ro.duels.every(x=>x.direct||x.ex<=0)).length;
  const tot=x=>x.log.reduce((s,l)=>s+l.ro.duels.filter(d=>!d.direct&&d.ex<=0).length,0);
  const rank=1+Object.values(T).filter(x=>tot(x)>tot(t)).length;
  // Aufbau: Team-Leiste · Roster-Button (Name, Bilanz) · Live-Matchup · Waiver-Empfehlung · Duell-Analyse (je eigener Kasten, kompakt)
  const hero=typeof vHub==='function'?vHub(id):'';
  return `<div class="rchips tchips">${list.map(x=>`<button data-tteam="${x.id}" class="${x.id===id?'on':''}${x.mgr===ME?' me':''}">${esc(x.mgr)}</button>`).join('')}</div>${tnav(id,'team')}
  <button class="troster" data-roster="${id}"><span class="tn">Roster · ${esc(t.name||t.mgr)}</span><span class="rec">${t.W}-${t.L}${t.T?'-'+t.T:''}</span><span class="ar">›</span></button>
  ${hero?(()=>{const m=hero.match(/<div class="dtag">([\s\S]*?)<\/div>/),tag=m?m[1].replace(/<[^>]+>/g,'').trim():'';return `<div class="card tcard"><h3 class="sec">${L('Matchup','Matchup')}${tag?` <span class="mtag">· ${tag}</span>`:''}</h3>${m?hero.replace(m[0],''):hero}</div>`})():''}
  ${waiverCard(id)?`<div class="card tcard twv">${waiverCard(id)}</div>`:''}
  <div class="card tcard tduel"><h3 class="sec">${L('Duell-Analyse','Duel analysis')}</h3>
  <p class="lead hint" style="margin-bottom:10px">${L('Antippen eines Duells zeigt es Woche für Woche. Gestoppt = die gegnerische Offense-Gruppe kam nicht über die eigene IDP-Gruppe hinaus; der Gegner bekam in diesem Duell nur seinen K-Floor.','Tap a duel to see it week by week. Stopped = the opposing offense group did not get past your IDP group; the opponent only got its K floor in that duel.')}</p>
  ${teamViz(t,won,stop,n)}
  ${PAIR.map((p,k)=>weekly(t,k,false,'o'+k)).join('')}${bigplays(t,'o3')}
  ${PAIR.map((p,k)=>p[1]?weekly(t,k,true,'d'+k):'').join('')}${allstops(t,'d3')}
  <div class="card scroll"><table><thead><tr><th>${L('Wo.','Wk')}</th><th>${L('Gegner','Opponent')}</th><th class="r">Score</th>${PAIR.map(p=>`<th class="r hide-s">${esc(p[2])}</th>`).join('')}<th class="r">Stops</th><th class="r">${L('Erg.','Res.')}</th></tr></thead><tbody>
  ${t.log.map(l=>`<tr><td class="num" style="font-size:18px">${l.w}</td><td><a href="#woche" data-week="${l.w}" style="color:inherit">${esc(nm(l.op))}</a> ${l.flip?'<span class="tag">Flip</span>':''}</td>
   <td class="r">${f1(l.f)} : ${f1(l.a)}</td>${l.r.duels.map(x=>`<td class="r hide-s" style="${x.fg?'color:var(--mute)':''}">${x.fg?'FG ':''}${f1(x.val)}</td>`).join('')}<td class="r" title="${SPAIR().map(p=>p[3]).join(' / ')}: ${L('gestoppt (●) oder durchgelassen (○)','stopped (●) or allowed (○)')}">${l.ro.duels.filter(x=>!x.direct).map(x=>x.ex<=0?'●':'○').join('')}</td><td class="r" style="font-weight:700;color:${l.res==='S'?'var(--acc)':'var(--mute)'}">${LANG==='en'?{S:'W',N:'L',U:'T'}[l.res]:l.res}</td></tr>`).join('')}
  </tbody></table></div></div>`;
}

/* Team-Seite: Durchschnittspunkte je Position (alle aufgestellten Spieler, Freak-Scoring inkl. OL-Boost; DEF = Big Plays) */
function posAgg(t){const A={},W={n:0};
  R.forEach((ws,wi)=>{const S=sides(wi)[t];if(!S)return;W.n++;
    for(const p of S.p){if(p[8]==='ol')continue;const rp=RPOS(p[1]);A[rp]=A[rp]||{v:0,st:0};A[rp].v+=p[3];A[rp].st++}
    if(S.bp!=null){A.DEF=A.DEF||{v:0,st:0};A.DEF.v+=S.bp;A.DEF.st++}});
  return {A,W:W.n}}
function posAvgStats(id){
  const ids=Object.keys(T).map(Number),all={};for(const t of ids)all[t]=posAgg(t);
  const me=all[id];if(!me||!me.W)return null;const pw=(x,g)=>x&&x.W&&x.A[g]?x.A[g].v/x.W:null,out={};
  for(const g in me.A){const v=pw(me,g),lv=ids.map(t=>pw(all[t],g)).filter(x=>x!=null),la=lv.reduce((s,x)=>s+x,0)/(lv.length||1);out[g]={v,st:me.A[g].v/me.A[g].st,la,rk:1+lv.filter(x=>x>v+1e-9).length,n:lv.length}}
  return out;
}
// Duelle je Position für die Liga-App: gewonnen (Offense) bzw. gestoppt (Defense) je Team
window.fflPosDuels=g=>{const G={RB:'RBTE',TE:'RBTE',WR:'WR',QB:'QB'}[g],off=!!G;
  const k=PAIR.findIndex(p=>off?inG(G,p[0]):p[1]&&inG(g,p[1]));if(k<0||(!off&&!PAIR[k][1]))return null;const o={};
  for(const t of Object.values(T)){const lg=t.log||[],mv=l=>{const d=off?l.r.duels[k]:l.ro.duels[k];return d?(off?d.ex:-d.ex):null},ms=lg.map(mv).filter(v=>v!=null);o[t.id]={w:lg.filter(l=>off?l.r.duels[k]&&l.r.duels[k].ex>0:l.ro.duels[k]&&l.ro.duels[k].ex<=0).length,n:lg.length,m:ms.length?ms.reduce((a,b)=>a+b,0)/ms.length:null,l3:ms.slice(-3).map(v=>off?v>0:v>=0)}}
  return {off,o}};
function posAvgCard(id){
  const ORD=['QB','RB','WR','TE','K','DL','LB','DB','DEF'],ids=Object.keys(T).map(Number),all={};
  for(const t of ids)all[t]=posAgg(t);
  const me=all[id];if(!me||!me.W)return '';
  const pw=(x,g)=>x&&x.W&&x.A[g]?x.A[g].v/x.W:null;
  const rows=ORD.filter(g=>me.A[g]).map(g=>{const v=pw(me,g),lv=ids.map(t=>pw(all[t],g)).filter(x=>x!=null),la=lv.reduce((s,x)=>s+x,0)/(lv.length||1),rk=1+lv.filter(x=>x>v+1e-9).length;
    const d=v-la,cl=d>=0?'pos':'neg';
    return `<tr><td><b>${g}</b></td><td class="r num"><b>${f1(v)}</b></td><td class="r num">${f1(me.A[g].v/me.A[g].st)}</td><td class="r num">${f1(la)}</td><td class="r num ${cl}">${d>=0?'+':''}${f1(d)}</td><td class="r num">${rk}/${lv.length}</td></tr>`}).join('');
  return `<div class="card scroll" style="margin:12px 0"><h3 class="sec" style="margin:0 0 6px">${L('Durchschnittspunkte je Position','Average points by position')}</h3>
  <table><thead><tr><th>Pos.</th><th class="r">${L('Ø/Woche','Avg/week')}</th><th class="r">${L('Ø/Start','Avg/start')}</th><th class="r">${L('Liga-Ø','League avg')}</th><th class="r">±</th><th class="r">${L('Rang','Rank')}</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="orig hint">${L(`Punkte aller aufgestellten Spieler je Position nach Freak-Scoring (inkl. OL-Boost), über ${me.W} ${me.W===1?'Woche':'Wochen'}. Ø/Woche = alle Starter der Position zusammen (Flex-Spieler zählen bei ihrer Position), Ø/Start = pro aufgestelltem Spieler. DEF = Big Plays der Team-Defense. Liga-Ø und Rang im Vergleich zu allen Teams.`,`Points of all started players per position under Freak scoring (incl. OL boost), over ${me.W} ${me.W===1?'week':'weeks'}. Avg/week = all starters at that position combined (flex players count at their position), avg/start = per started player. DEF = team defense big plays. League avg and rank compared with all teams.`)}</p></div>`}
