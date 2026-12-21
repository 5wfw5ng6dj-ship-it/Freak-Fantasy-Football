/* ---------- Räder (nur Silver) ---------- */
let BKD={},BKDN=0;
let TWC=null;const tw=(t,sz)=>{if(!TWC){TWC=document.createElement('canvas').getContext('2d')}TWC.font='600 '+(sz||10.5)+'px '+(getComputedStyle(document.documentElement).getPropertyValue('--fbody')||'sans-serif');return TWC.measureText(t).width};
/* halbe Breite eines Drive-Diagramms (aus den Namensbreiten); beide Drives eines Spiels nutzen das Maximum, damit sie gleich groß sind */
let FLOWHALF=0,FLOWMX=0;const FLOWD={};
// Beta (R4): lange Namen kürzen statt das ganze Diagramm zu verkleinern
const uxNm=s=>UX2&&s.length>11?s.slice(0,10)+'…':s;
/* größte Säule (Offense- oder Defense-Summe) eines Drives, für einen gemeinsamen Maßstab */
function flowMax(r,flip){const pv=p=>FLOWLIVE&&p.pend?(p.pj!=null?p.pj:p[3]):p[3],sum=ps=>ps.reduce((s,p)=>s+Math.max(0,pv(p)),0);return Math.max(1,...r.duels.map(x=>Math.max(sum(flip?x.dp:x.op),sum(flip?x.op:x.dp))))}
function flowHalf(r,flip){const nmL=o=>o[8]==='ol'?o[0]:uxNm(short(o[0])),DW=FLOWLIVE?16:0;let lw=0,rw=0;for(const x of r.duels){for(const p of (flip?x.dp:x.op))lw=Math.max(lw,tw(nmL(p),12)+DW);for(const p of (flip?x.op:x.dp))rw=Math.max(rw,tw(nmL(p),12)+DW)}return Math.max(180-(115-lw-3),(245+rw+3)-180,110)}
function flowHTML(r,flip,me,op){const PW=UX3&&me&&op?ux3PW(r,flip,op):0;
  const isPend=p=>FLOWLIVE&&!!p.pend,pv=p=>isPend(p)?(p.pj!=null?p.pj:p[3]):p[3],nmL=o=>o[8]==='ol'?o[0]:uxNm(short(o[0]));
  const half=Math.max(flowHalf(r,flip),FLOWHALF||0),vx=180-half,vw=2*half;
  const split=ps=>{const a=ps.filter(p=>!isPend(p)).sort((x,y)=>y[3]-x[3]),q=ps.filter(isPend).sort((x,y)=>pv(y)-pv(x));
    return {a,q,pos:a.reduce((s,p)=>s+Math.max(0,p[3]),0),net:a.reduce((s,p)=>s+p[3],0),pend:q.reduce((s,p)=>s+Math.max(0,pv(p)),0)}};
  const prep=r.duels.map(x=>({x,Ls:split(flip?x.dp:x.op),Rs:split(flip?x.op:x.dp)}));
  const mx=Math.max(1,FLOWMX||0,...prep.map(o=>Math.max(o.Ls.pos+o.Ls.pend,o.Rs.pos+o.Rs.pend))),k=100/mx,CL='#e0142a',CR='#13a897',CRt='#0b7d70',CG='#b4b8c1',DK=document.documentElement.dataset.mode==='dark',PGL=DK?CL:CG,PGR=DK?CR:CG,PO=DK?.22:.4,PR=DK?.4:1;
  const tH=sd=>sd.a.concat(sd.q).reduce((y,p)=>y+Math.max(Math.max(0,pv(p))*k,25)+1,0),COL=Math.max(20,...prep.map(({Ls,Rs})=>Math.max(tH(Ls),tH(Rs),(Ls.pos+Ls.pend)*k,(Rs.pos+Rs.pend)*k)));
  return `<div class="flows">${prep.map(({x,Ls,Rs},di)=>{
    const lay=sd=>{let y=0;return sd.q.concat(sd.a).map(p=>{const pe=isPend(p),h=Math.max(0,pv(p))*k,sl=Math.max(h,25)+1,o={p,pe,h,y,yc:y+sl/2};y+=sl;return o}).concat([{tot:y}])};
    const la=lay(Ls),ra=lay(Rs),lt=la.pop().tot,rt=ra.pop().tot,bl=(Ls.pos+Ls.pend)*k,br=(Rs.pos+Rs.pend)*k;
    const top=16,colH=Math.max(lt,rt,bl,br,20),H=top+colH+(UX3?36:50),mid=top+colH/2,bTop=top+colH-Math.max(bl,br),bb=bTop+Math.max(bl,br);
    const offL=top+(colH-lt),offR=top+(colH-rt),atkL=!flip,winL=atkL?!x.fg:x.fg;let s='';
    const rib=(x0,y0a,y0b,x1,y1a,y1b,c,op)=>{const m=(x0+x1)/2;return `<path d="M${x0},${y0a} C${m},${y0a} ${m},${y1a} ${x1},${y1a} L${x1},${y1b} C${m},${y1b} ${m},${y0b} ${x0},${y0b} Z" style="fill:${c};opacity:${op||.28}"/>`};
    const txt=(o,x0,anchorEnd,yy)=>{const neg=!o.pe&&o.p[3]<0,cN=o.pe||neg?'var(--mute)':'var(--ink)',cV=o.pe?'var(--mute)':neg?'#c0392b':'var(--ink)',it=o.pe?';font-style:italic':'',an=anchorEnd?'text-anchor="end"':'';
      const st=FLOWLIVE&&!o.pe&&(o.p[8]==='fin'||o.p[8]==='ol')?((o.p[8]==='ol'?!o.p.olfin:o.p[9]==='live')?'#18b64a':'#e0142a'):null,nw=st?tw(nmL(o.p),12):0,dx=anchorEnd?x0-nw-6:x0+nw+6,dot=st?`<circle cx="${dx}" cy="${yy-8}" r="3" style="fill:${st}"${st==='#18b64a'?' class="lvdot"':''}/>`:'';
      return dot+`<text x="${x0}" y="${yy-4}" ${an} style="fill:${cN};font:600 12px var(--fbody)${it}">${esc(nmL(o.p))}</text><text x="${x0}" y="${yy+10}" ${an} style="fill:${cV};font:800 12px var(--fnum)${it}">${f1(pv(o.p))}</text>`};
    let accP=bb-bl,accA=bb-Ls.pos*k;
    // Tippfeld eines Spielers: in UX3 nur so breit wie Name/Wert (daneben klappt der Drive zu)
    const pwH=o=>Math.max(tw(nmL(o.p),12),tw(f1(pv(o.p)),12)*1.08)+(FLOWLIVE?12:0)+6;
    const hitP=(o,x0,w,off,sd)=>{const kk='b'+(BKN++);BKP[kk]=o.p;return `<rect data-fbkp="${kk}" data-ps="${sd}" x="${x0}" y="${off+o.y}" width="${w}" height="${Math.max(o.h,25)+1}" style="fill:transparent;cursor:pointer"/>`};
    la.forEach(o=>{const yy=offL+o.yc+3.5,ny=offL+o.yc-o.h/2;s+=txt(o,115,1,offL+o.yc);{const x1=UX3?Math.max(vx,111-pwH(o)):vx;s+=hitP(o,x1,122-x1,offL,'L')}
      if(o.h>0){const c=o.pe?PGL:CL;s+=`<rect x="118" y="${ny}" width="4" height="${o.h}" style="fill:${c};opacity:${o.pe?PR:1}"/>`;if(o.pe){s+=rib(122,ny,ny+o.h,162,accP,accP+o.h,PGL,PO);accP+=o.h}else{s+=rib(122,ny,ny+o.h,162,accA,accA+o.h,CL);accA+=o.h}}});
    let acrP=bb-br,acrA=bb-Rs.pos*k;
    ra.forEach(o=>{const yy=offR+o.yc+3.5,ny=offR+o.yc-o.h/2;s+=txt(o,245,0,offR+o.yc);s+=hitP(o,238,UX3?Math.min(vx+vw-238,pwH(o)+11):vx+vw-238,offR,'R');
      if(o.h>0){const c=o.pe?PGR:CR;s+=`<rect x="238" y="${ny}" width="4" height="${o.h}" style="fill:${c};opacity:${o.pe?PR:1}"/>`;if(o.pe){s+=rib(198,acrP,acrP+o.h,238,ny,ny+o.h,PGR,PO);acrP+=o.h}else{s+=rib(198,acrA,acrA+o.h,238,ny,ny+o.h,CR);acrA+=o.h}}});
    const bar=(x0,sd,tot,c,op,mk)=>{const MK=UX3&&mk?` data-ux3m="${mk}"`:'';const yT=bb-tot,ha=sd.pos*k,hp=sd.pend*k;let o='';
      if(ha>0)o+=`<rect${MK} x="${x0}" y="${yT+hp}" width="16" height="${ha}" rx="1.5" style="fill:${c};opacity:${op}"/>`;
      if(hp>0)o+=`<rect${MK} x="${x0}" y="${yT}" width="16" height="${hp}" rx="1.5" style="fill:${DK?c:CG};opacity:${DK?.32:.75}"/>`;
      if(ha<=0&&hp<=0)o+=`<rect${MK} x="${x0}" y="${bb-1}" width="16" height="1" style="fill:${c}"/>`;
      const neg=(sd.pos-Math.max(0,sd.net))*k;if(neg>.5)o+=`<rect x="${x0+.5}" y="${yT+hp+.5}" width="15" height="${Math.max(0,neg-1)}" style="fill:${DK?'#0a0a0c':'#fff'};opacity:.8;stroke:${c};stroke-dasharray:2 1.5;stroke-width:.8"/>`;return o};
    s+=bar(162,Ls,bl,CL,winL?1:.45,atkL?'A':'D')+bar(182,Rs,br,CR,winL?.45:1,atkL?'D':'A');
    // Detailansicht: Trefferflächen der beiden Balken (Antippen oder zur Gegenseite wischen)
    s+=`<rect data-db="L" x="150" y="${top-6}" width="30" height="${colH+12}" style="fill:transparent;cursor:pointer"/><rect data-db="R" x="180" y="${top-6}" width="30" height="${colH+12}" style="fill:transparent;cursor:pointer"/>`;
    {const dl=`${flip?x.ld:x.lo} · ${flip?x.lo:x.ld}`+(UX3&&PW?' ▴':''),dw=tw(dl,12)+24;s+=`<rect x="${180-dw/2}" y="-4" width="${dw}" height="19" rx="9.5" style="fill:#0a0a0c"/><text x="180" y="10" text-anchor="middle" style="fill:#fff;font:800 12px var(--fbody);letter-spacing:.06em">${esc(dl)}</text>`+(UX3&&PW?`<rect data-ux3c="1" x="${180-dw/2-14}" y="-4" width="${dw+28}" height="27" style="fill:transparent;cursor:pointer"><title>${L('Einklappen','Collapse')}</title></rect>`:'')}
    const SL=FLOWLIVE?Ls.net:(flip?x.D:x.O),SR=FLOWLIVE?Rs.net:(flip?x.O:x.D);
    s+=`<text x="176" y="${bb+11}" text-anchor="end" style="fill:${CL};font:800 ${UX2?12:10}px var(--fnum)">${f1(SL)}</text><text x="184" y="${bb+11}" style="fill:${CRt};font:800 ${UX2?12:10}px var(--fnum)">${f1(SR)}</text>`;
    if(FLOWLIVE&&(Ls.pend||Rs.pend))s+=`<text x="176" y="${bb+21}" text-anchor="end" style="fill:var(--mute);font:italic 700 8.5px var(--fnum)">${Ls.pend?'+'+f1(Ls.pend):''}</text><text x="184" y="${bb+21}" style="fill:var(--mute);font:italic 700 8.5px var(--fnum)">${Rs.pend?'+'+f1(Rs.pend):''}</text>`;
    const rc=atkL?CL:CRt,dy=FLOWLIVE&&(Ls.pend||Rs.pend)?8:0;
    s+=`<text x="180" y="${bb+30+dy}" text-anchor="middle" style="fill:${rc};font:900 19px var(--fnum)">${x.fg?'FG ':'+'}${f1(x.val)}</text>${UX3?'':`<text x="180" y="${bb+43+dy}" text-anchor="middle" style="fill:var(--mute);font:700 ${UX2?11:9}px var(--fbody)">${x.direct?L('punktet direkt','scores directly'):x.fg?L('gestoppt · FG je Duell','stopped · FG per duel'):L('Überschuss','surplus')}</text>`}`;
    const id='f'+(BKDN++);BKD[id]={h:`<div class="bk">${breakdown(x,flip)}</div>`,t:`${flip?x.ld:x.lo} vs ${flip?x.lo:x.ld}`};
    const it=sd=>sd.q.concat(sd.a).map(p=>({p,v:pv(p),pe:isPend(p)}));FLOWD[id]={lab:`${flip?x.ld:x.lo} · ${flip?x.lo:x.ld}`,L:{items:it(Ls),tot:Ls.pos+Ls.pend},R:{items:it(Rs),tot:Rs.pos+Rs.pend}};
    const fb=`<button class="flow" data-fid="${id}" data-bkd="${id}" title="${L('Antippen für Details','Tap for details')}"><svg viewBox="${vx} -4 ${vw} ${H+dy+4}" class="chart">${s}</svg></button>`;
    if(!(UX3&&PW))return fb;const ck3=ux3Key(me,di);return `<div class="ux3fw${UX3COL.has(ck3)?' col':''}" data-ux3k="${esc(ck3)}">${fb}${ux3Row(x,flip,me,op,di,PW)}</div>`}).join('')}</div>`}

let FLOWLIVE=false;
function markPend(nx){const sides=(nx.games||[]).flat(),st=sides.some(sd=>(sd.p||[]).some(p=>p[8]==='fin'&&p[3]!==0));nx.started=st;
  const fin=new Set(nx.isLive?[]:(nx.done||[]));for(const sd of sides)for(const p of (sd.pe||sd.p||[]))p.pend=st&&(p[8]==='ol'?!((D.olp||{})[String(p[0]).replace(/^OL /,'')]||{}).fin:p[8]!=='fin');
  for(const sd of sides)for(const p of (sd.pe||[]))if(p[8]==='ol'){const inc=(sd.p||[]).filter(q=>q[8]!=='ol'&&q[2]===(p[2]==='QB'?'QB':'RBTE'));p.olfin=st&&!p.pend&&inc.every(q=>q[8]==='fin'&&q[9]!=='live')}}
const WC={o1:'#e0142a',o2:'#ff6b78',d1:'#1fc9b6',d2:'#7af0e2',n1:'#5b606c',n2:'#a9aeb8'};
const WHL={};let WHN=0;const WSPAN=170;
function wheelGen(secs,dir){const id='w'+(WHN++);WHL[id]={secs,dir,i:0};const up=dir==='up',W=360,cx=180,R2=168,cy=up?190:2;
  const hub=up?`<circle cx="${cx}" cy="${cy}" r="71" style="fill:#fff;stroke:#c9cdd5"/><text class="wlab" x="${cx}" y="${cy-44}" text-anchor="middle" style="fill:#555;font:700 11px var(--fbody);font-style:italic"></text><text class="wval" x="${cx}" y="${cy-14}" text-anchor="middle" style="font:800 28px var(--fnum);font-style:italic"></text><line x1="0" y1="${cy+1}" x2="${W}" y2="${cy+1}" style="stroke:#c9cdd5;stroke-width:2"/>`
    :`<circle cx="${cx}" cy="${cy}" r="71" style="fill:#fff;stroke:#c9cdd5"/><text class="wval" x="${cx}" y="${cy+34}" text-anchor="middle" style="font:800 24px var(--fnum);font-style:italic"></text><text class="wlab" x="${cx}" y="${cy+54}" text-anchor="middle" style="fill:#555;font:700 11px var(--fbody);font-style:italic"></text>`;
  return `<div class="wheel ${up?'wup':'wdn'}" data-wid="${id}" data-dir="${dir}"><svg viewBox="0 0 ${W} ${up?cy+2:R2+6}" class="wsvg"><g class="wrot" style="transform-origin:${cx}px ${cy}px"></g>${hub}</svg><button class="wside wl" data-wstep="-1"></button><button class="wside wr" data-wstep="1"></button></div>`}
function wheelDraw(w){const o=WHL[w.dataset.wid];if(!o)return;const {secs,dir}=o,n=secs.length,i=o.i,up=dir==='up';
  const W=360,cx=180,R0=74,R1=116,R2=168,cy=up?190:2,base=up?0:180,rad=d=>d*Math.PI/180,pt=(rr,d)=>[cx+rr*Math.sin(rad(d)),cy-rr*Math.cos(rad(d))];
  const arc=(d0,d1,ri,ro)=>{if(d1-d0<.05)return '';const lg=d1-d0>180?1:0,[x0,y0]=pt(ro,d0),[x1,y1]=pt(ro,d1),[x2,y2]=pt(ri,d1),[x3,y3]=pt(ri,d0);return `M${x0.toFixed(1)},${y0.toFixed(1)}A${ro},${ro} 0 ${lg} 1 ${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}A${ri},${ri} 0 ${lg} 0 ${x3.toFixed(1)},${y3.toFixed(1)}Z`};
  const txt=(d,rr,t,fs,col)=>{const [x,y]=pt(rr,d),rot=up?d:d-180;return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" text-anchor="middle" dominant-baseline="central" style="fill:${col};font:800 ${fs}px var(--fbody);font-style:italic;pointer-events:none">${esc(t)}</text>`};
  let g='';const SP=WSPAN;
  [[-1,(i+(up?n-1:1))%n],[1,(i+(up?1:n-1))%n],[0,i]].forEach(([off,si])=>{const s=secs[si],c=base+off*SP,a0=c-SP/2;
    const ring=(segs,ri,ro,fs)=>{if(!up)segs=segs.slice().reverse();const tot=segs.reduce((x,y)=>x+Math.max(0,y.v),0)||1;let d=a0;segs.forEach(sg=>{const w=SP*Math.max(0,sg.v)/tot;if(w<=0)return;g+=`<path d="${arc(d,d+w,ri,ro)}" style="fill:${sg.col};stroke:#fff;stroke-width:1.5"><title>${esc(sg.t||sg.lab||'')}</title></path>`;
      if(sg.lab){const f=w>30?fs:fs-1.5,len=rad(w)*(ri+ro)/2-6,fit=t=>t.length*f*.56<=len;let lb=sg.lab;if(!fit(lb))lb=lb.split(' ')[0];if(lb&&fit(lb))g+=txt(d+w/2,(ri+ro)/2,lb,f,sg.tc||'#fff')}d+=w})};
    ring(s.r1,R0,R1,11.5);ring(s.r2,R1,R2,10.5);
    if(s.mid){const [mx0,my0]=pt(R0-2,c),[mx1,my1]=pt(R2+2,c);g+=`<line x1="${mx0}" y1="${my0}" x2="${mx1}" y2="${my1}" style="stroke:#0a0a0c;stroke-width:2.2"/>`}});
  const gr=w.querySelector('.wrot');gr.innerHTML=g;
  const r=secs[i],lab=w.querySelector('.wlab'),val=w.querySelector('.wval');lab.textContent=r.hl;val.textContent=r.hv;val.style.fill=r.hc||(r.grey?'#8a8f9c':'#0a0a0c');
  const L_=secs[(i+(up?n-1:1))%n],R_=secs[(i+(up?1:n-1))%n];w.querySelector('.wl').innerHTML=`◀ ${esc(L_.sl)}`;w.querySelector('.wr').innerHTML=`${esc(R_.sl)} ▶`}
function wheelRot(w,deg,anim){const g=w.querySelector('.wrot');g.style.transition=anim?'transform .33s cubic-bezier(.2,.8,.2,1)':'none';g.style.transform=`rotate(${deg}deg)`}
function wheelStep(w,step){const o=WHL[w.dataset.wid];if(!o||o.busy)return;const up=w.dataset.dir==='up',n=o.secs.length;o.busy=1;
  // step -1 = linker Nachbar nach vorn
  const deg=(step<0?1:-1)*WSPAN*(up?1:-1)*(-1)*(-1);wheelRot(w,step<0?(up?WSPAN:-WSPAN):(up?-WSPAN:WSPAN),true);
  setTimeout(()=>{o.i=(o.i+(step<0?(up?n-1:1):(up?1:n-1)))%n;wheelDraw(w);wheelRot(w,0,false);o.busy=0},340)}
function wheelInit(){document.querySelectorAll('.wheel').forEach(w=>{if(w._init)return;w._init=1;wheelDraw(w);const k=w.dataset.dir==='up'?1:-1;
  const svg=w.querySelector('.wsvg');svg.style.touchAction='none';
  let S=null;
  const ctr=()=>{const r=svg.getBoundingClientRect(),vb=svg.viewBox.baseVal;return [r.left+r.width/2,r.top+(k>0?190:2)/vb.height*r.height]};
  const ang=(x,y,c)=>Math.atan2(y-c[1],x-c[0])*180/Math.PI;
  svg.addEventListener('pointerdown',e=>{const c=ctr();S={x:e.clientX,y:e.clientY,ly:e.clientY,c,a0:ang(e.clientX,e.clientY,c),la:null,deg:0,mode:null,t:performance.now(),hist:[]};try{svg.setPointerCapture(e.pointerId)}catch(_){}});
  svg.addEventListener('pointermove',e=>{if(!S)return;const dx=e.clientX-S.x,dy=e.clientY-S.y;
    if(!S.mode){if(Math.hypot(dx,dy)<7)return;
      // tangential vs radial: radial and mostly vertical = page scroll (touch only)
      const rx=S.x-S.c[0],ry=S.y-S.c[1],rl=Math.hypot(rx,ry)||1,rad=Math.abs((dx*rx+dy*ry)/rl),tan=Math.abs((dx*ry-dy*rx)/rl);
      S.mode=(e.pointerType!=='mouse'&&Math.abs(dy)>Math.abs(dx)*1.2&&rad>tan*1.2)?'scroll':'rot';S.la=ang(e.clientX,e.clientY,S.c)}
    if(S.mode==='scroll'){scrollBy(0,S.ly-e.clientY);S.ly=e.clientY;return}
    const a=ang(e.clientX,e.clientY,S.c);let d=a-S.la;if(d>180)d-=360;if(d<-180)d+=360;S.la=a;
    const dist=Math.hypot(e.clientX-S.c[0],e.clientY-S.c[1]);if(dist<30)d=k*(e.movementX||0)*0.6;
    S.deg=Math.max(-WSPAN,Math.min(WSPAN,S.deg+d));const now=performance.now();S.hist.push([now,S.deg]);while(S.hist.length>2&&now-S.hist[0][0]>120)S.hist.shift();
    wheelRot(w,S.deg,false)});
  const end=e=>{if(!S)return;const st=S;S=null;
    if(!st.mode){const o=WHL[w.dataset.wid],s=o.secs[o.i];openPop(s.detail,s.title||s.hl,'sheet',w.closest('.card.mu')?.dataset.mk);return}
    if(st.mode==='scroll')return;
    const h=st.hist,v=h.length>1?(h[h.length-1][1]-h[0][1])/Math.max(16,h[h.length-1][0]-h[0][0]):0;/* deg/ms */
    const deg=st.deg;if(Math.abs(deg)>WSPAN/5||(Math.abs(v)>.25&&Math.abs(deg)>12&&Math.sign(v)===Math.sign(deg))){wheelStep(w,(deg>0)===(k>0)?-1:1)}else wheelRot(w,0,true)};
  svg.addEventListener('pointerup',end);
  svg.addEventListener('pointercancel',()=>{if(S&&S.mode==='rot'){S=null;wheelRot(w,0,true)}else S=null})})}
function wheelHTML(r,me,op,flip){const nm2=p=>p[8]==='ol'?'OL':short(p[0]).replace(/^.\. /,'');
  return wheelGen(r.duels.map(x=>{const o=x.op.filter(p=>p[3]>0),d=x.dp.filter(p=>p[3]>0);const So=o.reduce((s,p)=>s+p[3],0),Sd=d.reduce((s,p)=>s+p[3],0);
    const wB=x.fg?!flip:flip,hc=wB?'#0b8f80':'#e0142a';
    return{r1:flip?[{v:Sd,lab:`${x.ld} ${f1(x.D)}`,col:WC.o1},{v:So,lab:`${f1(x.O)} ${x.lo}`,col:WC.d1,tc:'#063f38'}]:[{v:So,lab:`${x.lo} ${f1(x.O)}`,col:WC.o1},{v:Sd,lab:`${f1(x.D)} ${x.ld}`,col:WC.d1,tc:'#063f38'}],
      r2:(flip?d:o).map(p=>({v:p[3],lab:nm2(p),t:`${p[0]}: ${f1(p[3])}`,col:WC.o2})).concat((flip?o:d).slice().reverse().map(p=>({v:p[3],lab:nm2(p),t:`${p[0]}: ${f1(p[3])}`,col:WC.d2,tc:'#0a4a42'}))),
      mid:1,hl:flip?`${x.ld} vs ${x.lo}`:`${x.lo} vs ${x.ld}`,hv:(x.fg?'FG ':'')+f1(x.val),hc,sl:`${x.lo} ${x.fg?'FG ':''}${f1(x.val)}`,title:`${x.lo} vs ${x.ld}`,detail:`<div class="bk">${breakdown(x,flip)}</div>`}}),'up')}
function wheel2HTML(r,me,op,kst,flip){
  const K=r.K,st=op.st||0,ks=(me.pe||me.p).filter(p=>p[2]==='K'),kp=[];for(const p of ks)for(const [k,v,pt] of p[7]||[])if(pt>0)kp.push({v:pt,lab:slab(k).replace(/ Yards$/,'').replace(/^Extrapunkte$|^Extra points$/,'XP'),t:`${slab(k)}: +${f1(pt)}`,col:WC.o2});
  const ksec={r1:K>0?[{v:Math.max(0,K-st),lab:`K − Stops ${f1(Math.max(0,K-st))}`,col:WC.o1},{v:Math.min(st,K),lab:`Stops ${kst}`,col:WC.d1,tc:'#063f38'}]:[{v:1,lab:L('kein Kicker-Wert','no kicker value'),col:WC.n2}],
    r2:K>0?(()=>{const rest=Math.max(0,K-st),sk=kp.reduce((x,y)=>x+y.v,0)||1,ks2=kp.length&&rest>0?kp.map(x=>({...x,v:x.v/sk*rest})):(rest>0?[{v:rest,lab:`Kicker`,col:WC.o2}]:[]),sv=Math.min(st,K),pu=op.pu,fd=op.fd,sp=(pu||0)+(fd||0);const ss=pu!=null&&sp>0?[{v:sv*pu/sp,lab:`Punts ${cnt(pu)}`,t:`Punts ${cnt(pu)}`,col:WC.d2,tc:'#0a4a42'},{v:sv*fd/sp,lab:`4th ${cnt(fd)}`,t:`4th Downs ${cnt(fd)}`,col:WC.d2,tc:'#0a4a42'}]:[{v:sv,lab:`Stops ${kst}`,col:WC.d2,tc:'#0a4a42'}];return ks2.concat(ss)})():[{v:1,lab:`Kicker ${f1(K)}`,col:WC.n2}],hl:'Floor',hv:f1(r.floor),grey:!r.floor,sl:`Floor ${f1(r.floor)}`,title:`Kicker ${f1(K)} · Floor ${f1(r.floor)}`,detail:kickList(me,r,kst)};
  const bx=me.bx||{},bps=BPL.filter(([k])=>bx[k]).map(([k,l,v])=>({v:bx[k]*v,lab:bl(l).replace('Interception','INT').replace('Fumble Recovery','Fum. Rec.').replace('Forced Fumble','FF'),t:`${cnt(bx[k])} × ${bl(l)}: +${f1(bx[k]*v)}`,col:WC.o2}));
  const dsec={r1:[{v:1,lab:`DEF ${me.def||'–'} +${f1(r.bp)}`,col:r.bp>0?WC.o1:WC.n1}],r2:bps.length?bps:[{v:1,lab:L('keine Big Plays','no big plays'),col:WC.n2,tc:'#333'}],hl:`Big Plays DEF ${me.def||''}`,hv:'+'+f1(r.bp),grey:!r.bp,sl:`DEF +${f1(r.bp)}`,title:`Big Plays · DEF ${me.def||'–'}`,detail:bpList(me)};
  const o=me._ol,[ga,gb]=olGain(me),gain=ga+gb;
  const osec=o&&!o.missing?{r1:[{v:1,lab:`Pass ${o.gp!=null?f1(o.gp):'–'}`,col:WC.o1},{v:1,lab:`Run ${o.gr!=null?f1(o.gr):'–'}`,col:WC.o1}],r2:[{v:1,lab:`×${f2(o.fp)}`,col:WC.o2},{v:1,lab:`×${f2(o.fr)}`,col:WC.o2}],hl:`OL ${o.team}${o.auto?' (QB)':''}`,hv:(gain>=0?'+':'')+f1(gain),grey:!gain,sl:`OL ${(gain>=0?'+':'')+f1(gain)}`,title:`OL ${o.team}`,detail:olList(me)}
    :{r1:[{v:1,lab:L('keine OL-Daten','no OL data'),col:WC.n1}],r2:[{v:1,lab:'×1,00',col:WC.n2}],hl:'OL',hv:'+0,0',grey:1,sl:'OL +0,0',title:'OL',detail:olList(me)};
  if(flip){const sw={[WC.o1]:WC.d1,[WC.d1]:WC.o1,[WC.o2]:WC.d2,[WC.d2]:WC.o2},dk={[WC.d1]:'#063f38',[WC.d2]:'#0a4a42'};
    for(const sc of [ksec,dsec,osec])for(const k of ['r1','r2'])sc[k]=sc[k].map(g=>{const c=sw[g.col]||g.col;return{...g,col:c,tc:dk[c]||(sw[g.col]?'#fff':g.tc)}});
    ksec.r1=ksec.r1.slice().reverse();ksec.r2=ksec.r2.slice().reverse()}
  return wheelGen([ksec,dsec,osec],'down')}