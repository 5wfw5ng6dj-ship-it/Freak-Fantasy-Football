/* ---------- 3D-Hologramm: Drahtgitter-Körper aus Ellipsoiden und Kegelstümpfen, Teile auseinandergezogen ---------- */
let HOLO3=null;
function holoModel(){
  /* Low-Poly-Körper nach Referenz: Ringe entlang Rumpf, Armen und Beinen, trianguliert; Ausrüstung separat (eq:true) und auseinandergezogen */
  const P=[];
  const loft=(pts,n,eq=false,off=[0,0,0],tw=0)=>{const R=pts.map(([x,y,z,rx,rz],i)=>Array.from({length:n},(_,k)=>{const ph=2*Math.PI*(k+(i%2?.5:0)*tw)/n;return [x+rx*Math.cos(ph),y,z+rz*Math.sin(ph)]}));
    const segs=[],vx=[];R.forEach((r,i)=>{r.forEach((p,k)=>{vx.push(p);segs.push([...p,...r[(k+1)%n]]);if(i<R.length-1){const q=R[i+1];segs.push([...p,...q[k]],[...p,...q[(k+1)%n]])}})});
    P.push({segs,vx,eq,off})};
  const ell=(c,r,lat,lon,eq=false,off=[0,0,0],cut=-2)=>{const rows=[];for(let i=0;i<=lat;i++){const th=-Math.PI/2+Math.PI*i/lat;if(Math.sin(th)<cut)continue;rows.push([c[0],c[1]+r[1]*Math.sin(th),c[2],r[0]*Math.cos(th)+1e-4,r[2]*Math.cos(th)+1e-4])}loft(rows,lon,eq,off,1)};
  // Körper
  loft([[0,.90,0,.165,.105],[0,.99,0,.145,.095],[0,1.08,0,.14,.095],[0,1.18,0,.155,.105],[0,1.28,0,.175,.115],[0,1.37,0,.195,.105],[0,1.43,0,.16,.085],[0,1.47,0,.07,.06],[0,1.53,0,.05,.05]],10);
  ell([0,1.645,.005],[.08,.105,.095],6,9);
  for(const s of [-1,1]){
    loft([[s*.205,1.42,0,.05,.05],[s*.235,1.32,0,.05,.048],[s*.26,1.22,0,.044,.042],[s*.28,1.13,.005,.036,.036],[s*.30,1.04,.015,.04,.038],[s*.32,.95,.025,.032,.03],[s*.335,.88,.03,.026,.022]],7);
    loft([[s*.34,.86,.03,.03,.016],[s*.35,.80,.035,.034,.018],[s*.355,.74,.04,.018,.012]],6);
    loft([[s*.09,.90,0,.085,.085],[s*.095,.80,.005,.078,.08],[s*.1,.68,.01,.066,.07],[s*.105,.56,.01,.05,.052],[s*.105,.50,.005,.047,.05],[s*.105,.40,-.005,.055,.058],[s*.107,.28,0,.042,.044],[s*.11,.14,0,.03,.032],[s*.11,.08,0,.03,.032]],7);
    loft([[s*.11,.05,-.03,.034,.03],[s*.11,.035,.03,.04,.05],[s*.11,.02,.09,.03,.03]],6);
  }
  // Ausrüstung
  ell([0,1.67,.005],[.125,.13,.135],5,12,true,[0,.2,0],-.45);
  const fm=[];for(const y of [1.60,1.635,1.67])fm.push([-.09,y,.12,0,y-.006,.155],[0,y-.006,.155,.09,y,.12]);fm.push([0,1.585,.155,0,1.70,.15],[-.05,1.59,.145,-.05,1.69,.14],[.05,1.59,.145,.05,1.69,.14]);
  P.push({segs:fm,vx:[],eq:true,off:[0,.2,.03]});
  for(const s of [-1,1]){
    ell([s*.17,1.44,0],[.15,.065,.15],4,10,true,[s*.06,.13,0],-.1);
    ell([s*.10,.70,.065],[.055,.075,.025],3,7,true,[0,0,.12]);
    ell([s*.105,.505,.045],[.052,.045,.04],3,7,true,[0,0,.14]);
    ell([s*.11,.05,.03],[.045,.035,.1],3,8,true,[0,-.08,0],-.2);
  }
  return P;
}
function holoStart(){
  const cv=document.querySelector('.holo3d');
  if(!cv||state.look!=='grid'){if(HOLO3){cancelAnimationFrame(HOLO3.raf);HOLO3=null}return}
  if(HOLO3&&HOLO3.cv===cv)return;if(HOLO3)cancelAnimationFrame(HOLO3.raf);
  const ctx=cv.getContext('2d'),M=holoModel(),num=cv.dataset.num||'',reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr=Math.min(2,devicePixelRatio||1);
  const fit=()=>{const r=cv.getBoundingClientRect();cv.width=Math.max(1,r.width*dpr);cv.height=Math.max(1,r.height*dpr)};fit();
  const t0=performance.now(),pit=.2,cp=Math.cos(pit),sp=Math.sin(pit);
  const draw=t=>{if(!document.contains(cv)){HOLO3=null;return}HOLO3.raf=requestAnimationFrame(draw);
    const W=cv.width,H=cv.height;if(W<2){fit();return}
    const sec=(t-t0)/1000,a=sec*(reduce?.12:.5),ex=reduce?.5:.5+.5*Math.sin(sec*.8);
    const S=H/2.3,cx=W/2,cy=H*.5,D=4.5,ca=Math.cos(a),sa=Math.sin(a);
    const pr=(x,y,z)=>{let xr=x*ca+z*sa,zr=-x*sa+z*ca,yr=y-.95;const y2=yr*cp-zr*sp,z2=yr*sp+zr*cp;const f=D/(D-z2);return [cx+xr*S*f,cy-y2*S*f,zr]};
    ctx.clearRect(0,0,W,H);ctx.lineCap='round';ctx.lineJoin='round';
    // Scan-Ringe (steigen langsam auf)
    for(let r=0;r<6;r++){const ph=((sec*.12+r/6)%1),y=-.02+ph*2.0,al=Math.sin(Math.PI*ph);ctx.beginPath();
      for(let k=0;k<=40;k++){const q=2*Math.PI*k/40,p=pr(.36*Math.cos(q),y,.36*Math.sin(q));k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])}
      ctx.strokeStyle=`rgba(57,255,122,${(.15+.45*al).toFixed(2)})`;ctx.lineWidth=1.6*dpr;ctx.shadowColor='#39ff7a';ctx.shadowBlur=10*dpr;ctx.stroke()}
    const bodyF=new Path2D(),bodyB=new Path2D(),eqF=new Path2D(),eqB=new Path2D(),dots=[];
    for(const part of M){const o=part.eq?part.off:[0,0,0],m=part.eq?ex:0;
      for(const g of part.segs){const p1=pr(g[0]+o[0]*m,g[1]+o[1]*m,g[2]+o[2]*m),p2=pr(g[3]+o[0]*m,g[4]+o[1]*m,g[5]+o[2]*m);
        const f=(p1[2]+p2[2])>0,path=part.eq?(f?eqF:eqB):(f?bodyF:bodyB);path.moveTo(p1[0],p1[1]);path.lineTo(p2[0],p2[1])}
      if(!part.eq)for(const v of part.vx){const p=pr(v[0],v[1],v[2]);if(p[2]>0)dots.push(p)}}
    ctx.shadowBlur=0;ctx.lineWidth=.8*dpr;ctx.strokeStyle='rgba(57,255,122,.16)';ctx.stroke(bodyB);ctx.strokeStyle='rgba(255,154,31,.14)';ctx.stroke(eqB);
    ctx.shadowColor='#39ff7a';ctx.shadowBlur=5*dpr;ctx.lineWidth=.9*dpr;ctx.strokeStyle='rgba(140,255,175,.75)';ctx.stroke(bodyF);
    ctx.fillStyle='rgba(210,255,225,.95)';for(const d of dots){ctx.beginPath();ctx.arc(d[0],d[1],1.3*dpr,0,7);ctx.fill()}
    ctx.shadowColor='#ff9a1f';ctx.lineWidth=1.2*dpr;ctx.strokeStyle='rgba(255,170,60,.9)';ctx.stroke(eqF);
    if(num){for(const side of [1,-1]){const vis=ca*side;if(vis<.2)continue;const c=pr(0,1.25,side*.12);
      ctx.save();ctx.translate(c[0],c[1]);ctx.scale(vis,1);ctx.font=`700 ${Math.round(S*.11)}px AnonB,monospace`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.shadowColor='#39ff7a';ctx.shadowBlur=8*dpr;ctx.fillStyle=`rgba(190,255,210,${(.3+.65*vis).toFixed(2)})`;ctx.fillText(num,0,0);ctx.restore()}}
  };
  HOLO3={cv,raf:requestAnimationFrame(draw)};
  addEventListener('resize',fit,{passive:true});
}