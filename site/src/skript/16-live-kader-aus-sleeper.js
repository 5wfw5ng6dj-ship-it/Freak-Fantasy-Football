/* ---------- Live: Kader aus Sleeper + Transaktionen ---------- */
let LROS=null,LROST=0,WAIV=null,WAIVT=0,LPRJN=null;
async function liveRosters(J,B,wk){const now=Date.now();if(LROS&&now-LROST<300000)return;
  const rs=await J(B+'/league/'+LM.league+'/rosters');LROS=rs;LROST=now;const P=LM.players,old={};for(const k in ROS)for(const r of ROS[k])old[r[0]]=r;
  const nr={};for(const r of rs){const st=new Set(r.starters||[]),ir=new Set(r.reserve||[]),tx=new Set(r.taxi||[]);
    nr[r.roster_id]=(r.players||[]).map(pid=>{const p=P[pid];if(!p)return null;const n=p[0],o=old[n],op=OPP[n];
      const pts=o?o[6]:(op?Math.round(op.w.reduce((s,x)=>s+x[1],0)*10)/10:0),gp=o?o[7]:(op?op.w.length:0);
      return [n,p[1]==='DEF'?'DEF':p[1],p[2],p[5]||(o?o[3]:''),p[6]!=null?p[6]:(o?o[4]:''),ir.has(pid)?'IR':tx.has(pid)?'TX':st.has(pid)?'S':'BN',pts,gp,p[4]||'',(JN[n]!=null?JN[n]:(o?o[9]:''))]}).filter(Boolean)}
  ROS=nr;OWNC=null;PIDX=null;
  try{for(const w of [wk-1,wk]){if(w<1)continue;const tx=await J(B+'/league/'+LM.league+'/transactions/'+w);
    for(const t of tx){if(t.status!=='complete')continue;const ts=t.status_updated||t.created,bid=(t.settings||{}).waiver_bid||null;
      const push=(pid,kind,rid)=>{const p=P[pid];if(!p)return;const n=p[0],h=HIST[n]=HIST[n]||[];if(h.some(e=>e[1]===ts&&e[3]===kind&&e[4]===rid))return;h.push([w,ts,t.type,kind,rid,null,bid]);h.sort((a,b)=>a[1]-b[1])};
      for(const pid in (t.drops||{}))push(pid,'drop',t.drops[pid]);for(const pid in (t.adds||{}))push(pid,'add',t.adds[pid])}}}catch(e){}}