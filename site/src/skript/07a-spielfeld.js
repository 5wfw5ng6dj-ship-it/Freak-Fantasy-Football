/* ---------- Spielfeld (nur Grid) ---------- */
let FPD={},FPN=0;
function fieldHTML(O,Dd,opt){opt=opt||{};const TH=state.look==='silver'?{bg:'#eef1f4',ln:'rgba(10,10,12,.12)',los:'#0a0a0c',bd:'#c9cdd5',oc:'#ff1a2e',dc:'#14b3a1',tx:'#0a0a0c',pt:'#0a0a0c',ot:'#c8102e',dt:'#0b7a6e',kb:'#fff'}:state.look==='vice'?{bg:'#1a0b24',ln:'rgba(255,79,163,.18)',los:'#ffd36b',bd:'rgba(255,79,163,.5)',oc:'#ff4fa3',dc:'#ffb347',tx:'#fff',pt:'#ffd36b',ot:'#ff9fcd',dt:'#ffd36b',kb:'#1a0b24'}:{bg:'#010a03',ln:'rgba(57,255,122,.18)',los:'#39ff7a',bd:'rgba(168,255,180,.6)',oc:'#ff3b5c',dc:'#3d8bff',tx:'#fff',pt:'#39ff7a',ot:'#ff8aa0',dt:'#7fb3ff',kb:'#010a03'};
  if(opt.swap){[TH.oc,TH.dc]=[TH.dc,TH.oc];[TH.ot,TH.dt]=[TH.dt,TH.ot]}
  const W=360,H=340,LOS=170,pl=s=>(s.p||[]).filter(p=>p[8]!=='ol');
  const FX=pl(O).filter(p=>p[4]==='REC_FLEX'),off=pl(O).filter(p=>p[4]!=='REC_FLEX'),def=pl(Dd),sub=p=>RPOS(p[1]);
  const mk=[],put=(p,x,y,side)=>{const k='f'+(FPN++);FPD[k]=p;mk.push({p,x,y,side,k})};
  // Zufall pro Team und Woche (stabil)
  let seed=((+O.t||7)*131+(+Dd.t||3)*17+(+state.week||D.weeks.length+1)*7)>>>0;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};const pick=a=>a[Math.floor(rnd()*a.length)];
  // ---------- Offense ----------
  const QB=off.filter(p=>p[2]==='QB'),RB=off.filter(p=>p[1]==='RB'||p[1]==='FB'),TE=off.filter(p=>p[1]==='TE'),WR=off.filter(p=>p[1]==='WR'),K=off.filter(p=>p[2]==='K');
  const per=`${Math.min(RB.length,9)}${Math.min(TE.length,9)} Personnel`;let oName,P;const S=LOS;
  if(RB.length>=2&&rnd()<.5){oName=L('I-Form Pro','I-Form Pro');P={QB:[[180,S+30]],RB:[[180,S+108],[180,S+66],[232,S+88]],TE:[[236,S+14],[124,S+14]],WR:[[30,S+10],[330,S+10],[290,S+22],[70,S+22],[260,S+40]]}}
  else if(RB.length>=2){oName=L('Shotgun Split Backs','Shotgun Split Backs');P={QB:[[180,S+38]],RB:[[142,S+62],[218,S+62],[180,S+96]],TE:[[236,S+14],[124,S+14]],WR:[[30,S+10],[330,S+10],[290,S+22],[70,S+22],[260,S+70]]}}
  else if(TE.length>=3){oName=L('Pistol Jumbo','Pistol Jumbo');P={QB:[[180,S+36]],RB:[[180,S+72],[140,S+60]],TE:[[236,S+14],[124,S+14],[262,S+28],[98,S+28]],WR:[[30,S+10],[330,S+10],[300,S+24]]}}
  else if(TE.length>=2){oName=pick([L('Pistol Ace Twin TE','Pistol Ace Twin TE'),L('Gun Heavy Wing','Gun Heavy Wing')]);P={QB:[[180,S+38]],RB:[[180,S+72],[140,S+56]],TE:[[236,S+14],[124,S+14],[262,S+30]],WR:[[30,S+10],[330,S+10],[290,S+24],[70,S+24]]}}
  else if(WR.length>=4){const q=rnd()<.5;oName=q?L('Gun Empty Quads','Gun Empty Quads'):L('Gun Spread 2x2','Gun Spread 2x2');P=q?{QB:[[180,S+40]],RB:[[108,S+46],[226,S+50]],TE:[[124,S+14],[236,S+14]],WR:[[30,S+10],[330,S+10],[296,S+22],[262,S+34],[70,S+22]]}:{QB:[[180,S+40]],RB:[[218,S+44],[142,S+44]],TE:[[236,S+14],[124,S+14]],WR:[[30,S+10],[330,S+10],[76,S+24],[284,S+24],[110,S+36]]}}
  else{const r=rnd(),b=r<.33;oName=b?L('Gun Doubles','Gun Doubles'):r<.66?L('Gun Trips Right','Gun Trips Right'):L('Gun Trey Left','Gun Trey Left');
    P=b?{QB:[[180,S+40]],RB:[[218,S+44],[142,S+44]],TE:[[236,S+14],[124,S+14]],WR:[[30,S+10],[330,S+10],[78,S+26],[282,S+26],[52,S+60]]}
     :r<.66?{QB:[[180,S+40]],RB:[[142,S+44],[218,S+44]],TE:[[236,S+14],[124,S+14]],WR:[[30,S+10],[330,S+10],[290,S+22],[262,S+34],[70,S+22]]}
     :{QB:[[180,S+40]],RB:[[218,S+44],[142,S+44]],TE:[[124,S+14],[236,S+14]],WR:[[330,S+10],[30,S+10],[70,S+22],[98,S+34],[290,S+22]]}}
  const extra=[[52,S+44],[308,S+44],[100,S+60],[260,S+60]];let ex=0;
  const place=(arr,pos)=>arr.forEach((p,i)=>{const q=pos[i]||extra[ex++]||[180,S+90];put(p,q[0],q[1],'o')});
  place(QB,P.QB);place(RB,P.RB);place(TE,P.TE);place(WR,P.WR);
  // ---------- Defense ----------
  const st=(p,k)=>((p[7]||[]).find(x=>x[0]===k)||[0,0])[1];const proj=!!PROG;
  const rush=p=>st(p,'idp_sack')>=(proj?.35:1)||st(p,'idp_qb_hit')>=(proj?.7:2);
  const DL=def.filter(p=>p[2]==='DL').sort((a,b)=>(a[1]==='DT'?1:0)-(b[1]==='DT'?1:0)),LB=def.filter(p=>p[2]==='LB'),DB=def.filter(p=>p[2]==='DB').sort((a,b)=>(a[1]==='CB'?0:1)-(b[1]==='CB'?0:1));
  const front=DL.length>=4?'4-3':LB.length>=4?'3-4':DB.length>=5?'Nickel 3-3-5':`${DL.length}-${LB.length}-${DB.length}`;
  const bLB=LB.filter(rush),bDB=DB.slice(2).filter(rush).concat(DB.slice(0,2).filter(p=>p[1]==='CB'&&rush(p)));
  const nb=bLB.length+bDB.length;
  let cov=nb>=3?'Cover 0':nb>=1?pick(['Cover 1','Cover 3 Fire Zone','Cover 1 Robber']):pick(front==='Nickel 3-3-5'?['Cover 2','Cover 3 Match','Cover 4 Quarters','2-Man']:['Cover 2','Tampa 2','Cover 3','Cover 4 Quarters','Cover 1']);
  let blitz='';if(nb){const sb=bDB.some(p=>p[1]!=='CB'),cb=bDB.some(p=>p[1]==='CB');blitz=bLB.length>=2&&!bDB.length?'Double A-Gap':bLB.length===1&&!bDB.length?'Mike Blitz':!bLB.length?(cb?'Corner Blitz':sb&&bDB.length>1?'Double Safety Blitz':'Safety Blitz'):'Fire Zone'}
  const dlx={1:[180],2:[158,202],3:[140,180,220],4:[118,156,204,242],5:[104,142,180,218,256]}[Math.min(5,DL.length)]||[];
  const dlo=DL.length===4?[DL[0],DL[2],DL[3],DL[1]]:DL;dlo.forEach((p,i)=>put(p,dlx[i]??180+i*20,156,'d'));
  const gaps=[[166,146],[194,146],[126,148],[234,148],[96,150],[264,150]];let gi=0;const blitzers=[];
  const lbp={1:[[180,102]],2:[[148,102],[212,102]],3:[[118,104],[180,108],[242,104]],4:[[86,138],[146,102],[214,102],[274,138]],5:[[86,138],[130,104],[180,108],[230,104],[274,138]]}[Math.min(5,LB.length)]||[];
  LB.forEach((p,i)=>{const q=lbp[i]||[180,100];if(bLB.includes(p)){put(p,q[0],112,'d');blitzers.push([q[0],112])}else put(p,q[0],q[1],'d')});
  const twoHigh=/Cover 2|Tampa|Quarters|2-Man/.test(cov),zero=cov==='Cover 0';
  const cbY=zero||/1|Man/.test(cov)?150:/Quarters|3/.test(cov)?128:146;
  const sPos=zero?[[100,120],[260,120]]:twoHigh?(cov.includes('Quarters')?[[108,66],[252,66]]:[[100,62],[260,62]]):[[180,62],[272,76]];
  const dbPos=[[34,cbY],[326,cbY],...sPos,[296,132],[64,132]];
  DB.forEach((p,i)=>{const q=dbPos[i]||[180,70];if(bDB.includes(p)){let bx=q[0]<60?60:q[0]>300?300:q[0];const dx=bx>180?-32:32;for(let k=0;k<10&&blitzers.some(b=>Math.abs(b[0]-bx)<32);k++)bx+=dx;put(p,bx,112,'d');blitzers.push([bx,112])}else put(p,q[0],q[1],'d')});
  const form=front;const call=`${front} · ${cov}${blitz?' · '+blitz:''}`;
  let g=`<rect x="0" y="0" width="${W}" height="${H}" style="fill:${TH.bg}"/>`;
  for(let y=0;y<=H;y+=30)g+=`<line x1="6" x2="${W-6}" y1="${y}" y2="${y}" style="stroke:${TH.ln}"/>`;
  for(let y=6;y<H;y+=6)g+=`<line x1="128" x2="134" y1="${y}" y2="${y}" style="stroke:${TH.ln}"/><line x1="226" x2="232" y1="${y}" y2="${y}" style="stroke:${TH.ln}"/>`;
  g+=`<line x1="6" x2="${W-6}" y1="${LOS}" y2="${LOS}" style="stroke:${TH.los};stroke-width:1.5;stroke-dasharray:6 4"/>`;
  g+=`<rect x="1" y="1" width="${W-2}" height="${H-2}" style="fill:none;stroke:${TH.bd}"/>`;
  for(const [bx,by] of blitzers)g+=`<path d="M${bx},${by+11} Q${(bx+180)/2},${LOS-4} 180,${LOS+28}" style="fill:none;stroke:${TH.dc};stroke-width:1.6;stroke-dasharray:4 3;opacity:.85"/><circle cx="180" cy="${LOS+28}" r="2.5" style="fill:${TH.dc}"/>`;
  // OL
  const ol=O._ol;for(let i=0;i<5;i++)g+=`<rect x="${149+i*13-5}" y="${LOS+6}" width="10" height="10" style="fill:none;stroke:${TH.oc};stroke-width:1.4"/>`;
  const olT=opt.ol!=null?opt.ol:('OL '+esc(ol?ol.team:'–'));
  FX.forEach((p,i)=>put(p,92+i*44,H-70,'o'));for(const m of mk){const c=m.side==='o'?TH.oc:TH.dc,num=JN[m.p[0]]||'';
    g+=`<g data-fp="${m.k}" style="cursor:pointer${m.p.pend?';opacity:.4':''}"><circle cx="${m.x}" cy="${m.y}" r="11" style="fill:${c};stroke:#fff;stroke-width:1;${state.look==='grid'?`filter:drop-shadow(0 0 4px ${c})`:''}"/><text x="${m.x}" y="${m.y+.5}" text-anchor="middle" dominant-baseline="central" style="fill:#fff;font:800 9px var(--fbody)">${esc(num||m.p[1])}</text>
      <text x="${m.x}" y="${m.y+(m.side==='o'?21:-17)}" text-anchor="middle" style="fill:${TH.tx};font:600 7.5px var(--fbody)">${esc(short(m.p[0]).replace(/^.\. /,'').slice(0,9))}</text><text x="${m.x}" y="${m.y+(m.side==='o'?29:-25)}" text-anchor="middle" style="fill:${TH.pt};font:700 7px var(--fnum)">${f1(m.p[3])}</text></g>`}
  if(FX.length)g+=`<text x="8" y="${H-66}" style="fill:${TH.ot};font:800 9.5px var(--fbody)">Flex WR/TE:</text>`;
  if(K.length){const k='f'+(FPN++);FPD[k]=K[0];g+=`<g data-fp="${k}" style="cursor:pointer"><rect x="${W-106}" y="${H-24}" width="100" height="18" rx="2" style="fill:${TH.kb};stroke:${TH.oc}"/><text x="${W-56}" y="${H-12}" text-anchor="middle" textLength="${Math.min(92,tw('K '+kName({p:K})+' '+f1(K[0][3]),8)*.95)}" lengthAdjust="spacingAndGlyphs" style="fill:${TH.tx};font:700 8px var(--fbody)">K ${esc(kName({p:K}))} ${f1(K[0][3])}</text></g>`}
  g+=`<text x="8" y="14" style="fill:${TH.dt};font:700 9px var(--fbody)">${opt.dl!=null?opt.dl:`DEF ${esc(Dd.def||'–')}`}</text><text x="8" y="27" style="fill:${TH.dt};font:800 9.5px var(--fbody)">${esc(call)}</text><text x="8" y="${H-24}" style="fill:${TH.ot};font:800 9.5px var(--fbody)">${esc(oName)} · ${per}${olT?' · '+olT:''}</text><text x="8" y="${H-10}" style="fill:${TH.ot};font:700 9px var(--fbody)">${opt.on||esc(nm(O.t))} · Offense</text><text x="${W-8}" y="14" text-anchor="end" style="fill:${TH.dt};font:700 9px var(--fbody)">${opt.dn||esc(nm(Dd.t))} · Defense</text>`;
  return `<div class="fieldw">${opt.nohead?'':`<div class="fh">${esc(nm(O.t))} ${L('im Angriff','on offense')}</div>`}<svg viewBox="0 0 ${W} ${H}" class="field">${g}</svg></div>`}