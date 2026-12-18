/* ---------- Waiver-Empfehlung ---------- */
async function liveWaiver(J,B,wk,started){const now=Date.now();if(WAIV&&now-WAIVT<600000)return;
  const gw=LSCH.filter(x=>x.week===wk),allDone=gw.length&&gw.every(x=>x.status==='complete'),tw=allDone?wk+1:wk;if(tw>18)return;
  const LOCK=new Set();if(tw===wk)gw.forEach(x=>{if(x.status&&x.status!=='pre_game'){LOCK.add(x.home);LOCK.add(x.away)}});
  // Waiver-Prognosen gekürzt über den Live-Dienst (vier Wochen in einem Abruf); ohne Dienst direkt von Sleeper
  if((!LPRJN||LPRJN.w!==tw)&&!/liveDirekt/.test(location.search)){try{const c=await liveCfg();if(c&&c.supabaseUrl){const r=await fetch(c.supabaseUrl.replace(/\/$/,'')+'/functions/v1/live?l='+encodeURIComponent(LM.league)+'&s='+encodeURIComponent(LM.season)+'&waiver='+tw);if(r.ok){const x=await r.json();if(x&&x.d&&x.f)LPRJN={w:tw,d:x.d,f:x.f}}}}catch(e){}}
  if(!LPRJN||LPRJN.w!==tw){LPRJN={w:tw,d:tw===wk&&LPROJ&&LPROJ.w===wk&&!LPROJ.trim?LPROJ.d:await J(B+'/projections/nfl/regular/'+LM.season+'/'+tw),f:{}}}
  for(const w of [tw+1,tw+2,tw+3])if(w<=18&&!LPRJN.f[w]){try{LPRJN.f[w]=await J(B+'/projections/nfl/regular/'+LM.season+'/'+w)}catch(e){LPRJN.f[w]={}}}
  WAIV=calcWaiver(tw,LPRJN.d,LOCK,LPRJN.f);WAIVT=now}
let WPF=null;
function calcWaiver(tw,PRJ,LOCK,FUT){PRJ=normPrj(PRJ);LOCK=LOCK||new Set();FUT=FUT||{};const SC=LM.SC,P=LM.players,SKILL=Object.assign({},LM.SCO||SC,(()=>{const A=(LM.scoringOverride&&LM.scoringOverride.all)||{},F=Number.isFinite(A.rush_fd)&&A.rush_fd>=0&&A.rush_fd<=5?A.rush_fd:.5;return {fum:A.fum??0,rush_fd:F,rec_fd:F,pass_fd:A.pass_fd??0}})()),QBS=Object.assign({},SKILL,{pass_sack:0,pass_inc:0,pass_int:-2});
  const PG={QB:'QB',RB:'RB',FB:'RB',TE:'TE',WR:'WR',K:'K',DL:'DL',DE:'DL',DT:'DL',NT:'DL',LB:'LB',ILB:'LB',OLB:'LB',DB:'DB',CB:'DB',S:'DB',SS:'DB',FS:'DB',DEF:'DEF'};
  const pts=(s,sc)=>{let v=0;for(const k in sc)if(s[k])v+=sc[k]*s[k];return v};
  // Redraft (Sleeper type 0): Alter zählt nicht. Wert = erwartete Punkte bis Saisonende, bei Verletzten mit Rückkehr-Chance und ADP (Sleeper-Rang)
  const RED=LM.ltype===0,END=Math.max(tw,...((D.fut||[]).map(f=>+f.week||0)),D.next?+D.next.week||0:0)||17;
  const OA=oppAll(),rostered=new Set();const ridOf={};for(const r of (LROS||[]))for(const pid of (r.players||[])){rostered.add(pid);ridOf[pid]=r.roster_id}
  const info=pid=>{const p=P[pid];if(!p)return null;const g=PG[p[1]];if(!g||g==='DEF')return null;const s=PRJ[pid]||{},sc=g==='QB'?QBS:['RB','TE','WR'].includes(g)?SKILL:Object.assign({},SC,((LM.scoringOverride||{})[g])||{});
    const out=/^(Out|IR|PUP|Sus|Doubtful)/i.test(p[4]||''),bye=BYE[p[2]]===tw,o0=OA.get(p[0]),o=o0&&o0.g===g&&(!o0.t||o0.t===p[2])?o0:null;
    let ppg=o?o.ppg:0;if(!o&&ridOf[pid]){for(const r of (ROS[ridOf[pid]]||[]))if(r[0]===p[0]&&r[7])ppg=r[6]/r[7]}
    const rp=pts(s,sc),gp=o?o.gp:0,ppgS=o?ppg*gp/(gp+2):ppg,lc=D.weeks.length;
    // Einsätze: letzte Woche mit Stats, verpasste Spiele seitdem (ohne Bye)
    const ws=(OPP[p[0]]&&o)?OPP[p[0]].w.map(r=>r[0]):[],last=ws.length?Math.max(...ws):0;let missed=0;if(last)for(let w=last+1;w<=lc;w++)if(BYE[p[2]]!==w)missed++;
    let ret=null;if(!(rp>1)){for(const w of [tw+1,tw+2,tw+3]){const f=(FUT[w]||{})[pid];if(f&&pts(f,sc)>1){ret=w;break}}}else ret=tw;
    const ij=(LM.inj||{})[pid]||null,locked=LOCK.has(p[2]);
    const inactive=!bye&&rp<0.5,soon=ret&&ret<=tw+2,ppgE=inactive?ppgS*(soon?.8:.35):(missed>=2?ppgS*.7:ppgS);
    const projW=locked?(rostered.has(pid)?1000+rp:0):((out||bye)?0:rp);
    const x={pid,n:p[0],g,tm:p[2],age:p[5]||null,rk:p[7]||null,inj:p[4]||'',out,bye,proj:projW,rawProj:rp,ppg:ppgE,ppgRaw:ppg,o,last,missed,ret,ij,locked};
    if(RED)rosOf(x,s,sc);return x};
  // ADP → Punkte: Der n-beste Spieler der Position nach Sleeper-Rang wird so bewertet wie der n-beste nach Ø-Punkten dieser Saison
  const ADPV={};if(RED){const by={},rk={};for(const [nm,o] of OA){if(o&&o.gp>=3&&o.g)(by[o.g]=by[o.g]||[]).push(o.ppg)}for(const g in by)by[g].sort((a,b)=>b-a);
    for(const pid in P){const p=P[pid],g=PG[p[1]];if(g&&p[7])(rk[g]=rk[g]||[]).push([p[7],pid])}
    for(const g in rk){rk[g].sort((a,b)=>a[0]-b[0]);const pp=by[g]||[];rk[g].forEach(([r,pid],i)=>{ADPV[pid]={pos:i+1,v:pp.length?pp[Math.min(i,pp.length-1)]:0}})}}
  function rosOf(x,s,sc){
    // gesund: Projektionen der nächsten Wochen und Saisonschnitt gemischt; verletzt: Rückkehrwoche × Wahrscheinlichkeit × erwartete Punkte danach
    const gp=x.o?x.o.gp:0,adp=ADPV[x.pid],q=gp/(gp+4),base=adp?q*x.ppgRaw+(1-q)*adp.v:x.ppgRaw;
    const pw=[];for(let w=tw;w<=Math.min(END,tw+3);w++){const f=w===tw?s:(FUT[w]||{})[x.pid];pw.push(f?pts(f,sc):0)}
    const st=(x.inj||'').toLowerCase();let retW=tw,pr=1;
    if(!(x.rawProj>0.5)&&!x.bye){if(x.ret){retW=x.ret;pr=.9}
      else if(/^(out|doubtful)/.test(st)){retW=tw+1;pr=.7}
      else if(/^ir/.test(st)){const d=x.ij?(x.ij[2]?Date.parse(x.ij[2]):x.ij[5]?+x.ij[5]:NaN):NaN,wk=Number.isFinite(d)?Math.ceil((d+28*864e5-Date.now())/(7*864e5)):3;retW=tw+Math.max(1,Math.min(6,wk));pr=.5}
      else if(/^(pup|nfi|sus|cov)/.test(st)){retW=tw+4;pr=.3}
      else{retW=tw+2;pr=.5}}
    let tot=0,n=0;for(let w=tw;w<=END;w++){n++;if(BYE[x.tm]===w||w<retW)continue;const j=w-tw,pj=j<pw.length&&pw[j]>0.5?pw[j]:null;tot+=pr*(pj!=null?.6*pj+.4*base:base)}
    x.ros=n?tot/n:0;x.retW=retW;x.retP=pr;x.adp=adp||null;x.base=base;x.injured=!(x.rawProj>0.5)&&!x.bye&&!!st}
  // Verletzte, die voraussichtlich vor Saisonende zurückkommen und dann klar besser sind als der Neuzugang, werden nicht gedroppt
  const keepInj=(y,c)=>y.injured&&y.retW<=END&&y.retP>=.5&&y.base>1.3*Math.max(c.ros,c.ppgRaw);
  const slots=LM.rp.filter(s=>s!=='DEF'),FX={FLEX:['RB','WR','TE'],REC_FLEX:['WR','TE'],WRRB_FLEX:['RB','WR'],SUPER_FLEX:['QB','RB','WR','TE'],IDP_FLEX:['DL','LB','DB']};
  const lineup=(pl,key)=>{const avail=pl.slice().sort((a,b)=>b[key]-a[key]),used=new Set(),st=[];let tot=0;
    const fill=(ok)=>{const c=avail.find(x=>!used.has(x.pid)&&ok(x.g));if(c){used.add(c.pid);tot+=c[key];st.push(c);return c}return null};
    for(const s of slots)if(!FX[s])fill(g=>g===s);for(const s of slots)if(FX[s])fill(g=>FX[s].includes(g));return {tot,st,used}};
  const fa=[];for(const pid in P){if(rostered.has(pid))continue;const x=info(pid);if(!x||!x.tm)continue;if(RED){if(x.ros<=0.5&&x.rawProj<=0.5)continue}else{if(x.out)continue;if(x.rawProj<=0.5&&x.ppg<=0.5)continue}fa.push(x)}
  const byG={};fa.forEach(x=>(byG[x.g]=byG[x.g]||[]).push(x));for(const g in byG)byG[g]=byG[g].sort((a,b)=>RED?(b.proj+2*b.ros)-(a.proj+2*a.ros):(b.proj+b.ppg)-(a.proj+a.ppg)).slice(0,25);
  const pool=Object.values(byG).flat(),res={};
  // Positions-Faktor: spielentscheidend × knapp am Markt. Nur dann zählen Alter/Potential stärker.
  const IMP={QB:1,RB:1,WR:1,TE:.8,DL:.6,LB:1,DB:.5,K:0},nSlot={};slots.forEach(s=>{if(!FX[s])nSlot[s]=(nSlot[s]||0)+1});
  const startPPG={};for(const r of (LROS||[])){const by={};(r.players||[]).map(info).filter(Boolean).forEach(x=>(by[x.g]=by[x.g]||[]).push(x.ppg));for(const g in by){by[g].sort((a,b)=>b-a).slice(0,Math.max(1,nSlot[g]||1)).forEach(v=>(startPPG[g]=startPPG[g]||[]).push(v))}}
  const PF={},MKT={};for(const g in IMP){const st=(startPPG[g]||[]).sort((a,b)=>a-b),med=st.length?st[Math.floor(st.length/2)]:0;
    const fas=fa.filter(x=>x.g===g&&x.o&&x.o.gp>=3).map(x=>x.ppg).sort((a,b)=>b-a),repl=fas[2]||fas[fas.length-1]||0,nGood=fas.filter(v=>v>=med*.85).length;
    const scar=med>0?Math.max(0,Math.min(1,1-repl/med)):0;PF[g]=Math.round(IMP[g]*scar*100)/100;MKT[g]={med,repl,nGood}}
  for(const r of (LROS||[])){const all=(r.players||[]).map(info).filter(Boolean),ir=new Set(r.reserve||[]),tx=new Set(r.taxi||[]),act=all.filter(x=>!ir.has(x.pid)&&!tx.has(x.pid));
    const LK=RED?'ros':'ppg',base={w:lineup(act,'proj'),l:lineup(act,LK)},need=[];
    const cand=pool.map(c=>{const pl=act.concat([c]),w=lineup(pl,'proj'),l=lineup(pl,LK),dW=w.tot-base.w.tot,dL=l.tot-base.l.tot;
      const young=c.age&&c.age<=24,rising=c.o&&c.o.share3-c.o.share>.08,role=c.o&&c.o.share>=(['QB','RB','WR','TE'].includes(c.g)?.12:.6);
      const pf=PF[c.g]||0,dyn=RED?(rising?.6:0):((young&&(rising||role)?1.5:0)+(young&&c.age<=22?.5:0))*2*pf+(rising?.6:0);
      const score=RED?.5*dW+.8*dL+dyn:.5*dW+.6*dL+dyn;return {c,dW,dL,dyn,score,young,rising,role,pf,inW:w.used.has(c.pid),inL:l.used.has(c.pid)}}).filter(x=>x.score>0.3&&((x.inW&&x.dW>0.5)||(x.inL&&x.dL>0.5)));
    cand.sort((a,b)=>b.score-a.score);const pick=[],perG={};for(const x of cand){if((perG[x.c.g]||0)>=2)continue;perG[x.c.g]=(perG[x.c.g]||0)+1;pick.push(x);if(pick.length>=5)break}

    // Drop-Kandidaten: geringster Verlust für Aufstellung (Woche + Saison) und wenig Dynasty-Wert
    const keep=act.map(x=>{const rest=act.filter(y=>y.pid!==x.pid),lw=base.w.tot-lineup(rest,'proj').tot,ll=base.l.tot-lineup(rest,LK).tot,young=x.age&&x.age<=24,o=x.o;
      const pf=PF[x.g]||0,dyn=RED?0:((young?1.5:0)+(x.age&&x.age<=22?1:0))*2*pf+(o&&o.share3-o.share>.08?.6:0);return {x,v:RED?.5*lw+.8*ll+x.ros*.6:.5*lw+.6*ll+dyn+x.ppg*.6}}).sort((a,b)=>a.v-b.v);
    const total=LM.rpAll?LM.rpAll.length:0,free=Math.max(0,total-(r.players||[]).filter(pid=>!ir.has(pid)&&!tx.has(pid)).length),usedDrop=new Set();
    const why=x=>{const c=x.c,t=[];const repl=base.w.st.find(s=>s.g===c.g&&(s.bye||s.out));
      const holes=all.filter(y=>y.g===c.g&&(y.bye||y.out)&&!ir.has(y.pid));
      if(x.dW>0.5&&holes.length)t.push(L(`Ersatz für ${holes.slice(0,2).map(y=>short(y.n)+(y.bye?' (Bye)':' ('+(y.inj||'Out')+')')).join(', ')}`,`covers ${holes.slice(0,2).map(y=>short(y.n)+(y.bye?' (bye)':' ('+(y.inj||'out')+')')).join(', ')}`));
      else if(x.dW>0.5)t.push(L(`+${f1(x.dW)} Pkt. in Woche ${tw}`,`+${f1(x.dW)} pts in week ${tw}`));
      if(x.dL>0.5)t.push(L(`Upgrade auf ${c.g}`,`upgrade at ${c.g}`));if(c.ij&&c.ij[0])t.push(`${c.ij[0]}${c.ij[1]?' ('+c.ij[1]+')':''}${c.ij[5]?' · '+L('Meldung','news')+' '+new Date(c.ij[5]).toLocaleDateString(LANG==='en'?'en-US':'de-DE',{day:'2-digit',month:'2-digit'}):''}`);
      if(c.missed>=1&&c.last)t.push(L(`seit Wo. ${c.last} ohne Einsatz (${c.missed} Sp.)`,`no stats since wk ${c.last} (${c.missed} g)`));
      if(RED&&c.injured){t.push(L(`Rückkehr ${c.retW>END?'erst nach Saisonende':'ab Wo. '+c.retW} (≈${Math.round(c.retP*100)} %)`,`return ${c.retW>END?'only after the season':'from wk '+c.retW} (≈${Math.round(c.retP*100)}%)`));if(c.adp)t.push(L(`ADP ${c.g}${c.adp.pos} ≈ Ø ${f1(c.adp.v)}`,`ADP ${c.g}${c.adp.pos} ≈ ${f1(c.adp.v)} avg`))}
      else if(!c.bye&&c.rawProj<0.5)t.push(c.ret?L(`Rückkehr laut Projektion ab Wo. ${c.ret}`,`projected return wk ${c.ret}`):L(`keine Projektion bis Wo. ${Math.min(18,tw+3)}`,`no projection through wk ${Math.min(18,tw+3)}`));
      if(x.rising)t.push(L('Rolle ▲','role ▲'));if(!RED&&x.young&&x.pf>=.3)t.push(L(`Dynasty: ${c.age} J. · knappe Position`,`dynasty: age ${c.age} · scarce position`));
      else if(MKT[c.g]&&MKT[c.g].nGood>=4&&x.dW>0.5)t.push(L(`viele FA auf ${c.g} – reiner Ersatz`,`deep FA pool at ${c.g} – plain cover`));
      if(x.fallback)t.push(L('kein klares Upgrade – beste Option','no clear upgrade – best option'));return t};
    const list=[];pick.forEach((x,i)=>{const fr=list.length<free;let drop=null;
      if(!fr){const gone=y=>!(y.rawProj>0.5)&&!y.ret&&!y.bye,d=keep.find(k=>!usedDrop.has(k.x.pid)&&(k.x.g!=='K'||x.c.g==='K')&&(RED?k.x.ros<x.c.ros&&!keepInj(k.x,x.c):(k.x.ppgRaw<x.c.ppgRaw||gone(k.x)))&&!k.x.locked);if(!d||(list.length&&x.score<=d.v+0.5))return;usedDrop.add(d.x.pid);drop=d.x}
      list.push({add:x.c,why:why(x),drop,free:fr,score:x.score})});
    res[r.roster_id]={tw,list,red:RED,end:END}}
  WPF={PF,MKT};return res}
function waiverCard(rid){if(!WAIV||!WAIV[rid])return '';const w=WAIV[rid];if(!w.list.length)return `<h3 class="sec">${L('Waiver-Empfehlung','Waiver recommendation')} · ${L('Woche','Week')} ${w.tw}</h3><div class="card wv"><p class="orig">${L('Kein Free Agent würde die Aufstellung auf einer Position verbessern, die das Team wirklich braucht – kein Waiver-Move nötig.','No free agent would improve the lineup at a position the team actually needs – no waiver move needed.')}</p></div>`;
  const row=x=>`<li><div class="wv-a"><button class="lnk" data-player="${esc(x.add.n)}">${esc(x.add.n)}</button> <span class="wv-pos">${x.add.g} · ${esc(x.add.tm)}${x.add.age&&!w.red?' · '+x.add.age+L(' J.',' y'):''}</span>
    <div class="wv-k">${L('Proj. Wo.','Proj. wk')} ${w.tw}: <b>${f1(x.add.rawProj)}</b>${x.add.bye?' (Bye)':''} · Ø <b>${f1(x.add.ppgRaw)}</b>${x.add.o?` <small>(${x.add.o.gp} ${L('Sp.','g')})</small>`:''}${w.red?` · ${L('Rest-Saison','Rest of season')} Ø <b>${f1(x.add.ros)}</b>`:''}${x.add.o?` · ${L('Anteil','share')} ${pc(x.add.o.share)}${x.add.o.share3>x.add.o.share+.05?' ▲':x.add.o.share3<x.add.o.share-.05?' ▼':''}`:''}</div>
    <div class="wv-why">${x.why.map(t=>`<span>${esc(t)}</span>`).join('')}</div></div>
    <div class="wv-d">${x.free?L('Freier Platz – kein Drop nötig','Open spot – no drop needed'):x.drop?`${L('Drop','Drop')}: <button class="lnk" data-player="${esc(x.drop.n)}">${esc(short(x.drop.n))}</button> <small>${x.drop.g} · Ø ${f1(w.red?x.drop.ros:x.drop.ppgRaw)}${x.drop.age&&!w.red?' · '+x.drop.age+L(' J.',' y'):''}${w.red&&x.drop.injured?' · '+esc(x.drop.inj||'Out')+(x.drop.retW>w.end?L(', Rückkehr erst nach Saisonende',', back only after the season'):L(`, Rückkehr ab Wo. ${x.drop.retW} (≈${Math.round(x.drop.retP*100)} %)`,`, back wk ${x.drop.retW} (≈${Math.round(x.drop.retP*100)}%)`)):''}</small>`:L('Drop: –','Drop: –')}</div></li>`;
  return `<h3 class="sec">${L('Waiver-Empfehlung','Waiver recommendation')} · ${L('Woche','Week')} ${w.tw}</h3><div class="card wv"><ul class="wvl">${w.list.map(row).join('')}</ul>
  <p class="orig hint">${w.red?L(`Redraft-Liga: Das Alter spielt keine Rolle. Bewertet wird, wie stark ein Spieler die beste Aufstellung für Woche ${w.tw} und im Schnitt für die restlichen Wochen bis Woche ${w.end} verbessert. Rest-Saison Ø = erwartete Punkte pro Woche bis dahin: Sleeper-Projektionen der nächsten Wochen gemischt mit dem Saisonschnitt; bei wenigen Einsätzen zählt der ADP (Sleeper-Rang) mit – der n-beste Spieler der Position nach Rang wird wie der n-beste nach Punkten bewertet. Verletzte zählen erst ab ihrer erwarteten Rückkehr und nur mit deren Wahrscheinlichkeit: laut Projektion ≈90 %, Out/Doubtful ≈70 %, IR ≈50 % (frühestens vier Wochen nach der Meldung), PUP/Sperre ≈30 %. Pro Position höchstens zwei Vorschläge; Drop = geringster Wert für den Rest der Saison; IR und Taxi bleiben unberührt.`,`Redraft league: age does not matter. Ranked by how much a player improves the best lineup for week ${w.tw} and on average over the remaining weeks through week ${w.end}. Rest-of-season avg = expected points per week until then: Sleeper projections for the next weeks blended with the season average; with few games played, ADP (Sleeper rank) counts too – the n-th best player at the position by rank is valued like the n-th best by points. Injured players count only from their expected return and only with its probability: per projection ≈90%, out/doubtful ≈70%, IR ≈50% (earliest four weeks after the report), PUP/suspension ≈30%. At most two per position; drop = least rest-of-season value; IR and taxi untouched.`):L(`Automatisch aus dem aktuellen Sleeper-Kader und allen Free Agents berechnet: wie stark ein Spieler die beste Aufstellung für Woche ${w.tw} (Projektion, Byes, Verletzungen) und für den Rest der Saison (Ø Punkte) verbessert, plus Dynasty-Bonus für junge Spieler – aber nur in dem Maß, wie die Position spielentscheidend und am Free-Agent-Markt knapp ist (Faktor = Gewicht der Position × Abstand des drittbesten FA zum mittleren Starter der Liga). Auf tiefen Positionen zählt nur der direkte Ersatz.${WPF?' Faktoren jetzt: '+Object.keys(WPF.PF).filter(g=>g!=='K').map(g=>g+' '+f1(WPF.PF[g])).join(', ')+'.':''} Vorgeschlagen wird nur, wer sicher in die beste Aufstellung rückt (Woche oder Rest der Saison) – reine Kaderfüller und Backups auf Positionen ohne Bedarf fallen weg. Pro Position höchstens zwei Vorschläge. Drop = Spieler mit dem geringsten Wert für die Aufstellung und wenig Dynasty-Perspektive; IR und Taxi bleiben unberührt. Freie Kaderplätze werden zuerst genutzt.`,`Computed from the current Sleeper roster and all free agents: how much a player improves the best lineup for week ${w.tw} (projection, byes, injuries) and for the rest of the season (avg points), plus a dynasty bonus for young players – only as far as the position decides games and is scarce among free agents (factor = position weight × gap between the 3rd-best FA and the league's median starter). At deep positions only direct cover counts.${WPF?' Factors now: '+Object.keys(WPF.PF).filter(g=>g!=='K').map(g=>g+' '+f1(WPF.PF[g])).join(', ')+'.':''} Only players who clearly enter the best lineup (this week or rest of season) are suggested – pure depth at positions without need is dropped. At most two per position. Drop = player with the least lineup value and little dynasty upside; IR and taxi untouched. Open roster spots are used first.`)}</p></div>`}
