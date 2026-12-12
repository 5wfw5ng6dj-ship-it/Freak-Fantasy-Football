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
  return panel(id,L('Stopps pro Woche','Stops per week'),`${all}/${t.log.length} ${NS()>1?L(`Wochen alle ${NW(NS())} gestoppt`,`weeks all ${NW(NS())} stopped`):L('Wochen gestoppt','weeks stopped')} · ${tot(t)} ${L('Stopps gesamt','stops total')} (${L('Platz','rank')} ${rk}/${Object.keys(T).length}) · ${L('markiert = Duell gestoppt','marked = duel stopped')}`,rows);
}

function tnav(id,key){const list=Object.values(T).sort((a,b)=>a.mgr.localeCompare(b.mgr)),i=list.findIndex(x=>x.id===id),p=list[(i-1+list.length)%list.length],n=list[(i+1)%list.length];
  return `<div class="tnav gonly"><button data-tstep="-1" aria-label="${esc(p.mgr)}">◀ ${esc(p.mgr)}</button><span>${i+1}/${list.length}</span><button data-tstep="1" aria-label="${esc(n.mgr)}">${esc(n.mgr)} ▶</button></div><div class="rdots gonly">${list.map(x=>`<i class="${x.id===id?'on':''}"></i>`).join('')}</div>`}
function stepTeam(d){const v=location.hash.slice(1),key=v==='roster'?'rteam':'team';if(v!=='team'&&v!=='roster')return;const list=Object.values(T).sort((a,b)=>a.mgr.localeCompare(b.mgr));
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
  return `<div class="rchips tchips">${list.map(x=>`<button data-tteam="${x.id}" class="${x.id===id?'on':''}${x.mgr===ME?' me':''}">${esc(x.mgr)}</button>`).join('')}</div>${tnav(id,'team')}<h2>${esc(t.mgr)}: ${t.W}-${t.L}${t.T?'-'+t.T:''}, Seed ${t.seed}</h2>
  <p class="lead">${t.name?esc(t.name)+' · ':''}Division ${esc(t.div)} · Original ${t.oW}-${t.oL} · ${f1(t.PF)} ${L('Duell-Punkte','duel points')}, ${f1(t.PA)} ${L('kassiert','against')}.</p>
  ${nextLine(t)}${waiverCard(id)}
  <p class="lead hint" style="margin-bottom:10px">${L('Antippen eines Duells zeigt es Woche für Woche. Gestoppt = die gegnerische Offense-Gruppe kam nicht über die eigene IDP-Gruppe hinaus; der Gegner bekam in diesem Duell nur seinen K-Boden.','Tap a duel to see it week by week. Stopped = the opposing offense group did not get past your IDP group; the opponent only got its K floor in that duel.')}</p>
  ${teamViz(t,won,stop,n)}
  ${PAIR.map((p,k)=>weekly(t,k,false,'o'+k)).join('')}${bigplays(t,'o3')}
  ${PAIR.map((p,k)=>p[1]?weekly(t,k,true,'d'+k):'').join('')}${allstops(t,'d3')}
  <div class="card scroll"><table><thead><tr><th>${L('Wo.','Wk')}</th><th>${L('Gegner','Opponent')}</th><th class="r">Score</th>${PAIR.map(p=>`<th class="r hide-s">${esc(p[2])}</th>`).join('')}<th class="r">Stops</th><th class="r">${L('Erg.','Res.')}</th></tr></thead><tbody>
  ${t.log.map(l=>`<tr><td class="num" style="font-size:18px">${l.w}</td><td><a href="#woche" data-week="${l.w}" style="color:inherit">${esc(nm(l.op))}</a> ${l.flip?'<span class="tag">Flip</span>':''}</td>
   <td class="r">${f1(l.f)} : ${f1(l.a)}</td>${l.r.duels.map(x=>`<td class="r hide-s" style="${x.fg?'color:var(--mute)':''}">${x.fg?'FG ':''}${f1(x.val)}</td>`).join('')}<td class="r" title="${SPAIR().map(p=>p[3]).join(' / ')}: ${L('gestoppt (●) oder durchgelassen (○)','stopped (●) or allowed (○)')}">${l.ro.duels.filter(x=>!x.direct).map(x=>x.ex<=0?'●':'○').join('')}</td><td class="r" style="font-weight:700;color:${l.res==='S'?'var(--acc)':'var(--mute)'}">${LANG==='en'?{S:'W',N:'L',U:'T'}[l.res]:l.res}</td></tr>`).join('')}
  </tbody></table></div>${sunCard(id)}`;
}
