/* ---------- Playoffs: Bracket aus der Freak-Tabelle (nicht Sleeper) ----------
   Runde 1 nach Setzliste (1–8, 4–5, 3–6, 2–7; bei 6 Teams Freilos für 1 und 2), danach rückt der Sieger vor –
   bei kommenden Wochen der laut Prognose stärkere. Platzierungsspiele für die übrigen Teams im selben Schema. */
function brOrder(n){let c=[1,2];while(c.length<n){const m=c.length*2+1;c=c.flatMap(x=>[x,m-x])}return c}
/* NFL-Team eines Spielers per Name (aus live_meta bzw. Profilen) */
let PTEAM=null;
function teamOfName(n){if(!PTEAM){PTEAM={};if(typeof LM!=='undefined'&&LM&&LM.players)for(const pid in LM.players){const q=LM.players[pid];if(q&&q[0]&&q[2]&&!PTEAM[q[0]])PTEAM[q[0]]=q[2]}}return PTEAM[n]||(PINFO[n]&&PINFO[n].tm)||''}
function buildPO(){
  const po=D.po||[];if(!po.length)return;
  const all=Object.values(T).sort((a,b)=>a.seed-b.seed).map(t=>t.id),n=Math.min(PON(),all.length);if(!n)return;
  const size=k=>{let s=1;while(s<k)s*=2;return s};
  const seedOf=id=>T[id]?T[id].seed:99;
  const seat=(ids)=>{const S=size(ids.length);return brOrder(S).map(x=>ids[x-1]??null)};
  let win=seat(all.slice(0,n)),con=all.length>n?seat(all.slice(n)):[],semL=[],csemL=[];
  const NR=['','Finale','Halbfinale','Viertelfinale','Achtelfinale'],NRE=['','Final','Semifinal','Quarterfinal','Round of 16'];
  for(const p of po){
    const fe={week:p.week,games:[],asof:p.asof||(D.next||{}).asof||'',done:p.doneT||[],live:p.liveT||[],isLive:!!p.isLive,po:true,final:!!p.done,olp:p.olp||{}};
    const side=id=>p.sides.find(s=>s.t===id),games=[];
    const play=(a,b,lab)=>{if(a==null)return b;if(b==null)return a;const A=side(a),B=side(b);if(!A||!B)return seedOf(a)<seedOf(b)?a:b;
      const g=futCtx(fe,()=>game([A,B],String(p.week),!p.done));g.lab=lab;games.push(g);
      const wi=g.w===0?g.A.t:g.w===1?g.B.t:(seedOf(g.A.t)<seedOf(g.B.t)?g.A.t:g.B.t);g.winner=wi;return wi};
    const loser=(a,b,w)=>a==null||b==null?null:(w===a?b:a);
    const lv=Math.round(Math.log2(win.length));
    const rl=L(NR[lv]||`Runde`,NRE[lv]||'Round');fe.rnd=rl;
    const nw=[],nl=[];for(let i=0;i<win.length;i+=2){const a=win[i],b=win[i+1],w=play(a,b,`${rl} · #${seedOf(a)} ${L('gegen','vs')} #${seedOf(b)}`);nw.push(w);nl.push(loser(a,b,w))}
    if(win.length===2&&semL.length===2&&semL[0]!=null&&semL[1]!=null)play(semL[0],semL[1],L('Spiel um Platz 3','Third-place game'));
    if(con.length>=2){const cw=[],cl=[];const cn=con.length===2?L(`Spiel um Platz ${n+1}`,`Game for place ${n+1}`):L('Platzierungsspiel','Placement game');
      for(let i=0;i<con.length;i+=2){const a=con[i],b=con[i+1],w=play(a,b,`${cn} · #${seedOf(a)} ${L('gegen','vs')} #${seedOf(b)}`);cw.push(w);cl.push(loser(a,b,w))}
      csemL=con.length===4?cl:csemL;con=cw}
    semL=win.length===4?nl:semL;win=nw;
    fe.games=games.map(g=>[g.A,g.B]);D.fut.push(fe);RF.push(games);
  }
}
const nm=id=>T[id]?T[id].mgr:'FA';
const tname=t=>t.name?`<span class="tn">${esc(t.name)}</span>`:'';
