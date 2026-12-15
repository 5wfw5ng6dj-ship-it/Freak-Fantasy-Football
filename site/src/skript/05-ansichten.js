/* ---------- Ansichten ---------- */
/* Tabelle sortieren: state.tsort = {k, dir}; ohne Sortierung die Reihenfolge der Liga (Seed bzw. Divisionsplatz) */
function TH(k,label,cls){const o=state.tsort||{},on=o.k===k;return `<th class="${cls}${on?' on':''}" data-tsort="${k}" aria-sort="${on?(o.dir>0?'ascending':'descending'):'none'}">${label}${on?(o.dir>0?' ▲':' ▼'):''}</th>`}
function tsortFn(d){const o=state.tsort,pct=t=>(t.W+(t.T||0)/2)/Math.max(1,t.W+t.L+(t.T||0)),od=t=>(ODDS&&ODDS[t.id])||{po:0,ti:0};
  const KEY={team:t=>t.mgr.toLowerCase(),rec:t=>pct(t)*1e4+t.PF/1e4,pf:t=>t.PF,orig:t=>t.oW/Math.max(1,t.oW+t.oL),seed:t=>-t.seed,po:t=>od(t).po,ti:t=>od(t).ti};
  if(!o||!KEY[o.k])return (a,b)=>d==null?a.seed-b.seed:a.dpos-b.dpos;
  const f=KEY[o.k];return (a,b)=>{const x=f(a),y=f(b);const c=typeof x==='string'?x.localeCompare(y):x-y;return (o.k==='team'?c:-c)*(o.dir>0?-1:1)||a.seed-b.seed}}
function vTabelle(){
  const all=Object.values(T),n=PON(),nd=NDIV();
  const divs=nd?[...new Set(all.map(t=>t.div))].sort():[null];
  const seeds=all.slice().sort((a,b)=>a.seed-b.seed);
  const pairs=n?brPairs(n).map(([a,b])=>[a?seeds[a-1]:null,b?seeds[b-1]:null]):[];
  const me=all.find(t=>t.mgr===ME);
  const flips=R.flat().filter(g=>g.flip).length,games=R.flat().length;
  return `<h2>${L(`${esc(seeds[0].mgr)} führt nach Woche ${D.weeks.length}`,`${esc(seeds[0].mgr)} leads after week ${D.weeks.length}`)}</h2>
  <p class="lead">${L('Stand in Freak Fantasy Football.','Freak Fantasy Football standings.')}</p>
  ${me?`<div class="kpis">
    <div class="card kpi"><div class="v num">${me.W}-${me.L}${me.T?'-'+me.T:''}</div><div class="k">${L('Bilanz','Record')} ${esc(ME)} · Original ${me.oW}-${me.oL}</div></div>
    <div class="card kpi"><div class="v num">#${me.seed}</div><div class="k">Seed ${esc(ME)}</div></div>
  </div>`:''}
  ${nd>1?`<div class="seg" style="margin:6px 0 12px;display:inline-flex;gap:6px"><button type="button" data-tview="div" class="${state.tview!=='all'?'on':''}">${L('Divisionen','Divisions')}</button><button type="button" data-tview="all" class="${state.tview==='all'?'on':''}">${L('Gesamt','Overall')}</button></div>`:''}
  <div class="dgrid">${(state.tview==='all'?[null]:divs).map(d=>`<div class="card"><h3 style="margin:0 0 6px">${d==null?L('Tabelle','Standings'):'Division '+esc(d)}</h3>
    <table><thead><tr>${TH('team','Team','')}${TH('rec',L('Bilanz','Record'),'r')}${TH('pf',L('Punkte','Points'),'r')}${TH('orig','Orig.','r hide-s')}${n?TH('seed','Seed','r')+TH('po','PO','r odd'):''}${TH('ti',L('Titel','Title'),'r odd')}</tr></thead><tbody>
    ${all.filter(t=>d==null||t.div===d).sort(tsortFn(d)).map(t=>`<tr class="${t.mgr===ME?'me':''}"><td><a href="#team" data-team="${t.id}" class="tm" style="color:inherit">${esc(t.mgr)}</a>${tname(t)}</td>
      <td class="r num" style="font-size:18px">${t.W}-${t.L}${t.T?'-'+t.T:''}</td><td class="r">${f1(t.PF)}</td><td class="r hide-s">${t.oW}-${t.oL}</td>
      ${n?`<td class="r">${t.seed<=n?`<span class="seed ${nd&&t.dpos===1?'w':''}">${t.seed}</span>`:''}</td>`:''}${(()=>{const o=ODDS&&ODDS[t.id];return o?`${n?`<td class="r odd"><span class="pbar" style="--p:${Math.round(o.po*100)}%">${pctS(o.po)}</span></td>`:''}<td class="r odd"><span class="pbar c" style="--p:${Math.round(o.ch*100)}%">${pctS(o.ch)}</span></td>`:(n?'<td class="r odd">–</td>':'')+'<td class="r odd">–</td>'})()}</tr>`).join('')}
    </tbody></table></div>`).join('')}</div>
  ${ODDS?`<p class="orig hint" style="margin-top:8px">${L(`PO = Wahrscheinlichkeit für die Playoffs (Top ${n}), Titel = Meisterschaft. ${ODDS.N.toLocaleString('de-DE')} simulierte Saisons: Die restlichen ${ODDS.rem} Spiele der regulären Saison je zur Hälfte aus der Prognose der App und dem Saisonschnitt des Teams, Playoff-Spiele aus dem Saisonschnitt, Streuung je Spiel ± ${f1(ODDS.sd)} Punkte (Schwankung der bisherigen Wochen). Seeding und Turnierbaum wie unten, ohne Neu-Setzen. Nur Freak-Wertung, nicht das Original.`,`PO = playoff probability (top ${n}), Title = championship. ${ODDS.N.toLocaleString('en-US')} simulated seasons: remaining ${ODDS.rem} regular-season games use half the app forecast and half the team's season average, playoff games the season average, spread per game ± ${f1(ODDS.sd)} points (week-to-week variation so far). Seeding and bracket as below, no reseeding. Freak scoring only, not the original.`)}</p>`:''}
  ${R1()}`;
  function R1(){
    if(!n)return `<p class="lead hint" style="margin-top:20px">${poRule()}</p>`;
    const sd=t=>`<span class="seed ${nd&&t.dpos===1?'w':''}">${t.seed}</span>`;
    return `<h2 style="margin-top:28px">${L('Playoffs, Runde 1','Playoffs, round 1')}</h2>
  <p class="lead hint">${poRule()}${nd?' '+L('Divisionssieger sind orange markiert.','Division winners are marked orange.'):''}</p>
  <div class="grid">${pairs.map(([a,b])=>{const x=a||b,y=a&&b?b:null;return `<div class="card sb"><div>${sd(x)} <span class="tm">${esc(x.mgr)}</span></div><span class="vs">vs</span><div class="t2">${y?`<span class="tm">${esc(y.mgr)}</span> ${sd(y)}`:`<span class="tm orig">${L('Freilos','Bye')}</span>`}</div></div>`}).join('')}</div>`}
}
function tug(x,flip){
  /* Mitte = 50/50. Offense füllt von links, Defense von rechts. Live: Breite aus erzielt + Projektion; erzielt außen kräftig, Projektion innen blass. */
  const pe=p=>FLOWLIVE&&!!p.pend,pv=p=>pe(p)?(p.pj!=null?p.pj:p[3]):p[3];
  const pos=ps=>ps.filter(p=>pv(p)>0),A=ps=>pos(ps).filter(p=>!pe(p)).sort((a,b)=>pv(b)-pv(a)),Q=ps=>pos(ps).filter(pe).sort((a,b)=>pv(b)-pv(a));
  const O0=flip?x.dp:x.op,D0=flip?x.op:x.dp,op=A(O0).concat(Q(O0)),dp=Q(D0).concat(A(D0).reverse());
  const So=op.reduce((s,p)=>s+pv(p),0),Sd=dp.reduce((s,p)=>s+pv(p),0),tot=So+Sd;
  const share=tot>0?So/tot*100:50;
  const seg=(p,cls,i)=>`<div class="sg ${cls}${i%2?' a':''}${pe(p)?' pq':''}" style="width:${tot>0?pv(p)/tot*100:0}%" title="${esc(p[0])}: ${f1(pv(p))} ${L('Pkt.','pts')}${pe(p)?' ('+L('Projektion','projection')+')':''} (${tot>0?Math.round(pv(p)/tot*100):0} %)"></div>`;
  const segs=tot>0?op.map((p,i)=>seg(p,'so',i)).join('')+dp.map((p,i)=>seg(p,'sd',i)).join(''):'';
  const ov=share>50.05?`<div class="ov win" style="left:50%;width:${share-50}%"></div>`:share<49.95?`<div class="ov loss" style="left:${share}%;width:${50-share}%"></div>`:'';
  const cuts=[];let acc=0;if(tot>0){for(const p of op.slice(0,-1)){acc+=pv(p);cuts.push(acc/tot*100)}acc=So;for(const p of dp.slice(0,-1)){acc+=pv(p);cuts.push(acc/tot*100)}}
  const bd=cuts.map(c=>`<div class="bd" style="left:${c}%"></div>`).join('');
  const lv=FLOWLIVE&&tot>0&&[...op,...dp].some(pe),qa=op.filter(p=>!pe(p)).reduce((t,p)=>t+pv(p),0),qd=dp.filter(pe).reduce((t,p)=>t+pv(p),0);
  const bq=lv?[qa/tot*100,share+qd/tot*100].filter(c=>c>0.5&&c<99.5).map(c=>`<div class="bd q" style="left:${c}%"></div>`).join(''):'';
  const pct=Math.round(share);
  return `<div class="tug${lv?' live':''}" role="img" aria-label="${esc(x.lo)} ${f1(x.O)} ${L('gegen','vs')} ${esc(x.ld)} ${f1(x.D)}, ${L('Offense-Anteil','offense share')} ${pct} %">${tot>0?`<div class="gso" style="width:${share}%"></div><div class="gsd" style="left:${share}%"></div>`:''}${segs}${ov}${bd}${bq}<div class="mid"></div><div class="lx">${flip?`<span>${esc(x.ld)} ${f1(x.D)}</span><span>${f1(x.O)} ${esc(x.lo)}</span>`:`<span>${esc(x.lo)} ${f1(x.O)}</span><span>${f1(x.D)} ${esc(x.ld)}</span>`}</div></div>`;
}
let BKP={},BKN=0;
function breakdown(x,flip){
  const tot=[...x.op,...x.dp].reduce((s,p)=>s+Math.max(0,p[3]),0);
  const li=(p,c)=>{const k='b'+(BKN++);BKP[k]=p;const sh=tot>0&&p[3]>0?Math.round(p[3]/tot*100):0;return `<li data-bkp="${k}" class="${p[8]==='fin'||p.olfin?'fin':''}${p.pend&&state.look!=='grid'?' pend':''}"${p[8]==='fin'?` title="${L('Endstand','Final')}"`:''}><span class="bkn">${p[8]==='ol'?'':jn(p[0],c)}<span class="bkt">${esc(p[8]==='ol'&&!/^OL/.test(p[0])?'OL '+p[0]:p[0])}${p[8]==='fin'?` <small>${p[9]==='live'?'Live':L('Endstand','Final')}</small>`:p[8]==='ol'&&FLOWLIVE&&!p.pend?` <small>${p.olfin?L('fix','final'):L('läuft','running')}</small>`:''}</span></span><b>${p.pend&&p.pj!=null&&state.look!=='grid'?f1(p.pj):f1(p[3])}</b><span class="bkp">${sh?sh+' %':''}</span><i class="sh" style="width:${sh}%"></i><span class="bkg-go">›</span></li>`};
  const grp=(lab,ps,c,sum)=>`<div class="bkg ${c}${flip?' fl':''}"><div class="bkh"><em>${esc(lab)}</em><b>${f1(sum)}</b></div><ul>${[...ps].sort((a,b)=>b[3]-a[3]).map(p=>li(p,c)).join('')||'<li class="none">–</li>'}</ul></div>`;
  const go=grp(x.lo,x.op,flip?'d':'o',x.O),gd=grp(x.ld,x.dp,flip?'o':'d',x.D);
  return `<div class="bkx">${flip?gd+go:go+gd}</div>`;
}
const BPL=[['int','Interception',2],['fum_rec','Fumble Recovery',2],['ff','Forced Fumble',1],['safe','Safety',4],['blk_kick','Geblockter Kick|Blocked kick',2],['def_td','Defense-Touchdown|Defensive touchdown',6],['st_td','Special-Teams-Touchdown|Special teams touchdown',6]];
const bl=l=>{const [d,e]=l.split('|');return LANG==='en'&&e?e:d};
const cnt=v=>Number.isInteger(v)?String(v):f1(v);
function stopTxt(side){
  const pre=PROG?'Ø ':'';
  if(side.pu==null)return `${pre}${PROG?f1(side.st):side.st} (Punts + 4th Downs)`;
  return `${pre}${cnt(side.pu)} Punts · ${pre}${cnt(side.fd)} 4th Downs`;
}
function defPend(side){const n=D.next||{};if(!FLOWLIVE||!side||!side.def||!(n.games||[]).flat().includes(side))return false;const on=t=>(n.done||[]).includes(t)||(n.live||[]).includes(t);return !on(side.def)}
function bpList(side,wk){
  const bx=side.bx||{};
  const items=BPL.filter(([k])=>bx[k]).map(([k,l,v])=>`<li><span>${cnt(bx[k])} × ${esc(bl(l))}</span><b>+${f1(bx[k]*v)}</b></li>`);
  if(!side.bx)return `<p class="orig">${L('Für diese Daten liegt keine Aufschlüsselung vor.','No breakdown available for this data.')}</p>`;
  const dp=defPend(side);if(state.look==='silver'&&wk&&side.def&&!dp&&(!PROG||FLOWLIVE)){const fl=items.length?statFlow1({_nc:1},BPL.filter(([k])=>bx[k]).map(([k,l,v])=>({l:bl(l),c:cnt(bx[k]),v:bx[k]*v})),12,130):`<p class="orig">${L('Keine Big Plays in dieser Woche.','No big plays this week.')}</p>`;return chronoToggle({_bp:side,_fl:fl},wk)+fl+'</div>'}
  if(items.length&&state.look==='silver')return statFlow1({_nc:1,_grey:dp},BPL.filter(([k])=>bx[k]).map(([k,l,v])=>({l:bl(l),c:cnt(bx[k]),v:bx[k]*v})),12,130)+(PROG?`<p class="orig${dp?' pendnote':''}">${dp?L('Spiel noch nicht begonnen – ','Game not started yet – '):''}${L('Projizierte Werte, daher Kommazahlen.','Projected values, hence decimals.')}</p>`:'');
  return items.length?`<ul class="bpl">${items.join('')}</ul>${PROG?`<p class="orig">${L('Projizierte Werte, daher Kommazahlen.','Projected values, hence decimals.')}</p>`:''}`:`<p class="orig">${L('Keine Big Plays in dieser Woche.','No big plays this week.')}</p>`;
}
const f2=v=>Number(v).toLocaleString(LOC(),{minimumFractionDigits:2,maximumFractionDigits:2});
const pct=v=>(Math.round(v*1000)/10).toLocaleString(LOC())+' %';
function olPop(pl){const o=pl.ol||{},it=pl[7]||[],ps=it.filter(x=>/^Pass boost /.test(x[0])),rs=it.filter(x=>/^Run boost /.test(x[0])),sm=a=>a.reduce((s,x)=>s+x[2],0);
  const st=FLOWLIVE&&!pl.pend?(pl.olfin?L('fix – OL und alle einbezogenen Spieler haben gespielt','final – OL and all included players have played'):L('läuft – Wert kann sich noch ändern','running – value can still change')):pl.pend?L('OL hat noch nicht gespielt (Projektion)','OL has not played yet (projection)'):'';
  const sec=(lab,a,f)=>a.length?`<div class="olsec"><p class="pwhd"><span>${lab}${f?` · ×${f2(f)}`:''}</span><b>${f1(sm(a))}</b></p><ul class="bpl">${a.map(x=>`<li><span>${esc(x[0].replace(/^(Pass|Run) boost /,''))}</span><b>${sgn(x[2])}</b></li>`).join('')}</ul></div>`:'';
  return `<p class="pwhd"><span>${L('Gesamter OL-Boost','Total OL boost')}</span><b>${f1(pl[3])}</b></p>${st?`<p class="orig${pl.olfin?'':' pendnote'}">${st}</p>`:''}${sec(L('Pass-Anteil','Pass share'),ps,o.fp)}${sec(L('Run-Anteil','Run share'),rs,o.fr)}<p class="orig">${L('Boost = (Faktor − 1) × positive Pass- bzw. Lauf-Punkte des Spielers.','Boost = (factor − 1) × the player’s positive passing or rushing points.')}</p>`}
function olGain(side){let a=0,b=0;for(const p of (side.pe||[])){if(p[8]==='ol'){if(p[2]==='QB')a+=p[3];else b+=p[3]}}return [a,b]}
function olHead(side){const o=side._ol;if(o&&FLOWLIVE&&!o.fin)return `<span class="olpend">${olHead0(side)} · ${L('vorläufig (Saisonschnitt)','provisional (season avg)')}</span>`;return olHead0(side)}
function olHead0(side){const o=side._ol;if(!o)return `OL: ${L('keine','none')} · ×${f2(1)}`;return `OL ${esc(o.team)}${o.auto?` <span class="orig">(${L('QB-Team','QB team')})</span>`:''}: Pass <b>×${f2(o.fp)}</b> · Run <b>×${f2(o.fr)}</b>`}
function olList(side){
  const o=side._ol;
  if(!o)return `<p class="orig">${L('Keine OL: Ohne aufgestellten Quarterback bleiben Pass- und Run-Faktor bei 1,00.','No OL: without a starting quarterback, pass and run factors stay at 1.00.')}</p>`;
  const [ga,gb]=olGain(side);
  if(o.missing)return `<p class="orig">${L(`${esc(o.team)} hat in dieser Woche keine Daten (Bye oder Spiel fehlt). Faktor 1,00.`,`${esc(o.team)} has no data this week (bye or missing game). Factor 1.00.`)}</p>`;
  const vals=`<ul class="olv"><li><span>Pass</span><b>×${f2(o.fp)}</b><em>${L('Note','Grade')} ${f1(o.gp)}</em></li><li><span>Run</span><b>×${f2(o.fr)}</b><em>${L('Note','Grade')} ${f1(o.gr)}</em></li><li><span>QB vs DL</span><b>${sgn(ga)}</b><em></em></li><li><span>RB+TE vs LB</span><b>${sgn(gb)}</b><em></em></li></ul>`;
  return vals+`<button class="olmore" aria-expanded="false">${L('Details','Details')} ▾</button><div class="olx" hidden>${olDet(side)}</div>`;
}
function olDet(side){
  const o=side._ol;
  const [ga,gb]=olGain(side);
  const autoTxt=o.auto?`<p class="orig">${L(`Keine Wahl eingetragen, deshalb automatisch die Line des eigenen Quarterbacks (${esc(o.team)}).`,`No pick entered, so the own quarterback's line (${esc(o.team)}) is used automatically.`)}</p>`:'';
  const gain=`<p class="orig">${L('Der Boost zählt als Teil der Offense im jeweiligen Duell, nicht zusätzlich.','The boost counts as part of the offense in that duel, not on top.')}</p>`;
  const a0=L('0,80 + 0,004','0.80 + 0.004'),a1=L('0,001','0.001');const fpTxt=`${a0} × ${f1(o.gp)} − ${a1} × ${cnt(o.pen)} = ${f2(o.fp)}`,frTxt=`${a0} × ${f1(o.gr)} − ${a1} × ${cnt(o.pen)} = ${f2(o.fr)}`;
  if(o.proj&&!o.fin)return autoTxt+`<p class="orig">${L(`Prognose aus dem Saisonschnitt der ${esc(o.team)}-Line (${o.n} Spiele).`,`Forecast from the ${esc(o.team)} line's season average (${o.n} games).`)}</p><ul class="bpl"><li><span>Ø ${L('Pass-Protection-Note','pass protection grade')}</span><b>${f1(o.gp)}</b></li><li><span>Ø ${L('Run-Block-Note','run block grade')}</span><b>${f1(o.gr)}</b></li><li><span>Ø ${L('Penalty Yards der Linemen','linemen penalty yards')}</span><b>${f1(o.pen)}</b></li></ul><p class="orig">Pass: ${fpTxt}<br>Run: ${frTxt}</p>${gain}`;
  return autoTxt+`<ul class="bpl"><li><span>${L('Gegner','Opponent')}</span><b>${esc(o.opp)}</b></li>
   <li><span>${L('Dropbacks (Pässe + Sacks)','Dropbacks (passes + sacks)')}</span><b>${o.db}</b></li><li><span>${L('Sacks kassiert','Sacks allowed')}</span><b>${o.sk}</b></li><li><span>${L('QB-Hits des Gegners (inkl. Sacks)','Opponent QB hits (incl. sacks)')}</span><b>${o.hit}</b></li>
   <li><span>${L('Druck pro Dropback (Sacks + 0,75 × übrige Hits)','Pressure per dropback (sacks + 0.75 × other hits)')}</span><b>${pct((o.sk+0.75*Math.max(0,o.hit-o.sk))/o.db)}</b></li><li><span>${L('Pass-Protection-Note','Pass protection grade')}</span><b>${f1(o.gp)}</b></li>
   <li><span>${L('Läufe','Runs')}</span><b>${o.ra}</b></li><li><span>${L('Läufe mit Raumverlust','Runs for a loss')}</span><b>${o.tfl}</b></li><li><span>${L('Yards before Contact pro Lauf','Yards before contact per run')}</span><b>${f1(o.ybc/o.ra)}</b></li><li><span>${L('Run-Block-Note','Run block grade')}</span><b>${f1(o.gr)}</b></li>
   <li><span>${L('Penalty Yards der Linemen','Linemen penalty yards')}</span><b>${cnt(o.pen)}</b></li></ul>
   <p class="orig">Pass: ${fpTxt}<br>Run: ${frTxt}<br>${L('Noten: 50 = fester Referenzwert (durchschnittliches Team-Spiel der Saison 2026 bis Woche 12), Extremwerte werden flach angenähert.','Grades: 50 = fixed reference (average team game of the 2026 season through week 12); extremes are approached gradually.')}</p>${gain}`;
}