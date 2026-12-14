/* ---------- Playoffs: Turnierbaum nach den Sleeper-Regeln der Liga, besetzt nach der Freak-Tabelle ----------
   Wie bei Sleeper: Setzliste 1–8, 4–5, 3–6, 2–7 (Freilose für die besten Seeds), ohne Neusetzen (außer die Liga setzt
   neu: playoff_seed_type 1), jeder Verlierer spielt weiter um die Plätze (3, 5, 7 …). Trostrunde der bis zu 8
   schlechtesten Teams: Toilet Bowl (playoff_type 0, der Verlierer kommt weiter, schlechtestes Team = Seed 1) oder
   Consolation (1, der Sieger kommt weiter). Runden über 2 Wochen (playoff_round_type 1 = Finale, 2 = jede Runde)
   zählen die Punkte beider Wochen. Nur welche Teams die Plätze besetzen, richtet sich nach der Freak-Tabelle. */
function brOrder(n){let c=[1,2];while(c.length<n){const m=c.length*2+1;c=c.flatMap(x=>[x,m-x])}return c}
/* NFL-Team eines Spielers per Name (aus live_meta bzw. Profilen) */
let PTEAM=null;
function teamOfName(n){if(!PTEAM){PTEAM={};if(typeof LM!=='undefined'&&LM&&LM.players)for(const pid in LM.players){const q=LM.players[pid];if(q&&q[0]&&q[2]&&!PTEAM[q[0]])PTEAM[q[0]]=q[2]}}return PTEAM[n]||(PINFO[n]&&PINFO[n].tm)||''}
function buildPO(){
  const po=(D.po||[]).slice().sort((a,b)=>a.week-b.week);if(!po.length)return;
  const ord=Object.values(T).sort((a,b)=>a.seed-b.seed).map(t=>t.id),n=Math.min(PON(),ord.length);if(!n)return;
  const cfg=D.poCfg||{type:0,seed:0,round:0},toilet=cfg.type!==1,reseed=cfg.seed===1,N=ord.length;
  const seedOf=id=>T[id]?T[id].seed:99,size=k=>{let s=1;while(s<k)s*=2;return s};
  const seat=ids=>brOrder(size(ids.length)).map(x=>ids[x-1]??null);
  const lb=ord.slice(n).slice(-8);
  // Gruppen: k = w (Turnierbaum, Plätze ab place aufwärts) oder l (Trostrunde); dir: +1 Sieger nach vorn, −1 Toilet Bowl
  let groups=[{k:'w',ids:seat(ord.slice(0,n)),place:1,dir:1,r:0}];
  if(lb.length>=2)groups.push(toilet?{k:'l',ids:seat(lb.slice().reverse()),place:N,dir:-1,r:0}:{k:'l',ids:seat(lb),place:N-lb.length+1,dir:1,r:0});
  const rounds=Math.max(...groups.map(g=>Math.round(Math.log2(g.ids.length))));
  const wpr=r=>cfg.round===2?2:cfg.round===1&&r===rounds-1?2:1;
  const NR=['','Finale','Halbfinale','Viertelfinale','Achtelfinale'],NRE=['','Final','Semifinal','Quarterfinal','Round of 16'];
  const lab=(g,cnt)=>{const lo=g.dir>0?g.place:g.place-cnt+1,hi=g.dir>0?g.place+cnt-1:g.place,lv=Math.round(Math.log2(size(cnt)));
    if(g.k==='w')return g.place===1?L(NR[lv]||'Runde',NRE[lv]||'Round'):cnt===2?L(`Spiel um Platz ${lo}`,`Game for place ${lo}`):L(`Platzierung ${lo}–${hi}`,`Placement ${lo}–${hi}`);
    if(g.dir<0)return cnt===2&&g.place===N?L('Toilet Bowl · Verlierer wird Letzter','Toilet Bowl · loser finishes last'):L(`Toilet Bowl · Platz ${lo}–${hi}`,`Toilet Bowl · places ${lo}–${hi}`);
    return cnt===2?L(`Trostrunde · Spiel um Platz ${lo}`,`Consolation · game for place ${lo}`):L(`Trostrunde · Platz ${lo}–${hi}`,`Consolation · places ${lo}–${hi}`)};
  let wi=0,r=0;
  while(wi<po.length&&groups.some(g=>g.ids.filter(x=>x!=null).length>1)){
    const k=wpr(r),wks=po.slice(wi,wi+k);wi+=k;
    const fes=wks.map((p,j)=>({week:p.week,games:[],asof:p.asof||(D.next||{}).asof||'',done:p.doneT||[],live:p.liveT||[],isLive:!!p.isLive,po:true,final:!!p.done,olp:p.olp||{},gs:[],p,j,k}));
    const next=[];
    for(const g of groups){
      let ids=g.ids;const cnt=ids.filter(x=>x!=null).length;if(cnt<2)continue;
      // Neusetzen (falls die Liga das eingestellt hat): bester gegen schlechtesten verbliebenen Seed
      if(reseed&&g.k==='w'&&r>0){const s=ids.filter(x=>x!=null).sort((a,b)=>seedOf(a)-seedOf(b));ids=[];for(let i=0;i<s.length/2;i++)ids.push(s[i],s[s.length-1-i])}
      const L0=lab(g,cnt),adv=[],out=[];
      for(let i=0;i<ids.length;i+=2){const a=ids[i],b=ids[i+1];
        if(a==null||b==null){const x=a??b;if(x!=null)adv.push(x);continue}
        let ta=0,tb=0,ok=true;
        fes.forEach(fe=>{const A=fe.p.sides.find(s=>s.t===a),B=fe.p.sides.find(s=>s.t===b);if(!A||!B){ok=false;return}
          const q=futCtx(fe,()=>game([A,B],String(fe.week),!fe.p.done));q.lab=`${L0} · #${seedOf(a)} ${L('gegen','vs')} #${seedOf(b)}${k>1?` · ${L('Woche','Week')} ${fe.j+1}/${k}`:''}`;fe.gs.push(q);ta+=q.ra.total;tb+=q.rb.total;
          if(k===1)q.winner=q.w===0?a:q.w===1?b:(seedOf(a)<seedOf(b)?a:b)});
        const win=!ok?(seedOf(a)<seedOf(b)?a:b):k===1?fes[0].gs[fes[0].gs.length-1].winner:(ta>tb?a:tb>ta?b:(seedOf(a)<seedOf(b)?a:b));
        const los=win===a?b:a;
        if(g.dir>0){adv.push(win);out.push(los)}else{adv.push(los);out.push(win)}
      }
      next.push({...g,ids:adv,r:r+1});
      if(out.length)next.push({...g,ids:out,place:g.place+g.dir*adv.length,r:r+1});
    }
    for(const fe of fes){const gs=fe.gs;delete fe.gs;delete fe.p;
      const rl=lab(groups[0],groups[0].ids.filter(x=>x!=null).length);fe.rnd=rl;fe.games=gs.map(q=>[q.A,q.B]);D.fut.push(fe);RF.push(gs)}
    groups=next;r++;
  }
}
const nm=id=>T[id]?T[id].mgr:'FA';
const tname=t=>t.name?`<span class="tn">${esc(t.name)}</span>`:'';
