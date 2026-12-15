/* ---------- Regel-Engine (Differenz-Methode) ---------- */
let PICKS={};
function pickOf(t,wk){if(D&&D.olAutoFrom&&+wk>=D.olAutoFrom)return '';return ((PICKS[wk]||{})[t])||''}
function olOf(side,wk,proj){let pk=pickOf(side.t,wk),auto=false;if(!pk){pk=side.qbt||'';auto=true}if(!pk)return null;const r=proj?(D.olp||{})[pk]:((D.ol||{})[wk]||{})[pk];return r?{team:pk,auto,proj:!!proj,...r}:{team:pk,auto,proj:!!proj,missing:true,fp:1,fr:1}}
function qbtOf(rid,wk){const ws=D.next&&wk===String(D.next.week)?D.next.games:D.weeks[+wk-1]||[];for(const g of ws)for(const sd of g)if(sd.t===rid)return sd.qbt||'';return ''}
function boostOf(p,ol){if(!ol||!p[7])return [0,0];let ps=0,rs=0;for(const [k,v,pt] of p[7]){if(pt<=0)continue;if(p[2]==='QB'&&/^(pass_|bonus_pass)/.test(k))ps+=pt;if((p[2]==='QB'||p[2]==='RBTE')&&/^(rush_|bonus_rush)/.test(k))rs+=pt}return [(ol.fp-1)*ps,(ol.fr-1)*rs]}
function prep(side,wk,proj){
  const ol=side._ol=olOf(side,wk,proj);side.pe=side.p.slice();if(!ol)return;
  const add={QB:[0,[]],RBTE:[0,[]]};
  for(const p of side.p){const [bp,br]=boostOf(p,ol);if(bp){add.QB[0]+=bp;add.QB[1].push(['Pass boost '+p[0],null,bp])}if(br){const g=p[2]==='QB'?'QB':'RBTE';add[g][0]+=br;add[g][1].push(['Run boost '+p[0],null,br])}}
  for(const g of ['QB','RBTE'])if(add[g][1].length){const r=['OL '+ol.team,'OL',g,add[g][0],'OL','',1,add[g][1],'ol'];r.ol=ol;side.pe.push(r)}
}
function groups(side){const g={QB:0,RBTE:0,WR:0,DL:0,LB:0,DB:0,K:0};for(const p of (side.pe||side.p)){g[p[2]]=(g[p[2]]||0)+p[3]}for(const [o,d] of PAIR)for(const c of [o,d])if(c&&c.includes('+'))g[c]=c.split('+').reduce((s,x)=>s+(g[x]||0),0);return g}
function attack(me,op){
  const a=groups(me),b=groups(op);
  const n=NS(),floor=Math.max(0,a.K/n-op.st/n);
  // ohne IDP-Gegner (d = '') punktet die Gruppe direkt: volle Punkte inkl. OL-Boost, kein K-Boden
  const duels=PAIR.map(([o,d,lo,ld])=>{const O=a[o],Dv=d?b[d]:0,ex=O-Dv;return{lo,ld,O,D:Dv,ex,val:d?Math.max(ex,floor):O,fg:d?ex<floor:false,direct:!d,op:(me.pe||me.p).filter(p=>inG(p[2],o)),dp:d?(op.pe||op.p).filter(p=>inG(p[2],d)):[]}});
  const total=duels.reduce((s,x)=>s+x.val,0)+me.bp;
  return{duels,floor,bp:me.bp,total,K:a.K,off:a.QB+a.RBTE+a.WR};
}
function game(g,wk,proj){
  {const mi=MEID();if(mi!=null&&g[1]&&g[1].t===mi)g=[g[1],g[0]]}
  const [A,B]=g;prep(A,wk,proj);prep(B,wk,proj);const ra=attack(A,B),rb=attack(B,A);
  let w=ra.total>rb.total?0:rb.total>ra.total?1:(ra.off>rb.off?0:rb.off>ra.off?1:-1);
  const ow=A.o>B.o?0:1;
  return{A,B,ra,rb,w,tie:ra.total===rb.total,flip:w!==ow};
}
function compute(){
  if(!D.fut0)D.fut0=D.fut||[];D.fut=D.fut0.slice();
  R=D.weeks.map((ws,i)=>ws.map(g=>game(g,String(i+1),false)));
  NEXT0=D.next;RN=D.next?D.next.games.map(g=>game(g,String(D.next.week),true)):null;if(D.next)markPend(D.next);
  RF=D.next?(D.fut||[]).map(f=>futCtx(f,()=>f.games.map(g=>game(g,String(f.week),true)))):[];
  const st={};for(const t of D.teams)st[t.id]={...t,W:0,L:0,T:0,PF:0,PA:0,oW:0,oL:0,log:[]};
  R.forEach((ws,wi)=>ws.forEach(g=>{
    [[g.A,g.B,g.ra,g.rb,0],[g.B,g.A,g.rb,g.ra,1]].forEach(([me,op,r,ro,i])=>{
      const s=st[me.t];s.PF+=r.total;s.PA+=ro.total;
      if(g.w===i)s.W++;else if(g.w===-1)s.T++;else s.L++;
      if(me.o>op.o)s.oW++;else s.oL++;
      s.log.push({w:wi+1,op:op.t,f:r.total,a:ro.total,res:g.w===i?'S':g.w===-1?'U':'N',flip:g.flip,r,ro,def:me.def,me});
    });
  }));
  const arr=Object.values(st);
  const ord=(x,y)=>(y.W+y.T/2)-(x.W+x.T/2)||y.PF-x.PF;
  arr.sort(ord);
  const divs=[...new Set(arr.map(t=>t.div))].sort();
  for(const d of divs){arr.filter(t=>t.div===d).forEach((t,i)=>t.dpos=i+1)}
  const multi=divs.filter(d=>d!=null).length>1;
  if(!multi)arr.forEach(t=>t.dpos=0);
  const winners=multi?arr.filter(t=>t.dpos===1).sort(ord):[],rest=multi?arr.filter(t=>t.dpos>1).sort(ord):arr.slice();
  [...winners,...rest].forEach((t,i)=>t.seed=i+1);
  T=st;buildPO();ODDS=simOdds();
}