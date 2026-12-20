/* ===== Siegchance im Verlauf (Beta I) =====
   Rekonstruiert aus dem ESPN-Play-by-Play, wie sich die Siegchance eines Matchups über den Spieltag verändert hat – auch im Nachhinein.
   Modell je Zeitpunkt t:
   - Spieler: bisherige Punkte = Summe seiner Play-by-Play-Ereignisse bis t (+ nicht im Play-by-Play erfasster Rest, anteilig nach Spielzeit);
     erwartete Endpunkte = bisherige Punkte + Saisonschnitt × noch offene Spielzeit.
   - DEF: Big Plays nach ihren Ereignissen, Stops/Punts anteilig; offener Rest mit dem Ligaschnitt.
   - Daraus rechnet die echte Duell-Wertung die erwarteten Endstände; Streuung wie bei der Live-Siegchance (sd × √offener Anteil).
   Große Ereignisse = Spielzüge, die die Siegchance um mindestens 5 Prozentpunkte bewegt haben (höchstens 8).
   Antippen der Siegchance-Leiste klappt die Ansicht auf (live in der App, html.ux3). */
const WPX=new Set(),WPS={},WPG={},WPZ={},WPSEL={};let WPN=0;
const wpKey=g=>[typeof CW==='number'?CW:'p',g.A.t,g.B.t].join('|');
const wpOpen=g=>WPX.has(wpKey(g));
function wpPanel(g){if(!UX3)return '';const k=wpKey(g);WPG[k]=g;if(!WPX.has(k))return '';const S=WPS[k];
  return `<div class="wpv" data-wpv="${esc(k)}"><div class="wpin">${wpBody(g,k)}</div></div>`}
function wpBody(g,k){const S=WPS[k];return S&&S.ok?wpDraw(g,S,k):`<p class="wpmsg">${S&&S.err?esc(S.err):L('Lade Spielverlauf von ESPN …','Loading play-by-play from ESPN …')}</p>`}

// Spielzeit (Sekunden seit Kickoff) aus Viertel und Restzeit
const wpEl=(q,c)=>{const [m,s]=String(c||'0:00').split(':').map(Number),r=(m||0)*60+(s||0);return q<=4?(q-1)*900+(900-r):3600+(q-5)*600+(600-r)};
const wpLab=l=>{const m=String(l).match(/Q(\d+)\s*·\s*([\d:]+)/);return m?wpEl(+m[1],m[2]):null};

async function wpCompute(g){const k=wpKey(g),w=typeof CW==='number'?CW:(D.next&&D.next.week);
  const sides=[g.A,g.B],teams=new Set();sides.forEach(sd=>{sd.p.forEach(p=>{const t=awTeam(p[0]);if(t)teams.add(t)});if(sd.def)teams.add(sd.def)});
  // Play-by-Play je NFL-Spiel einmal laden; Zeitachse Spielzeit -> Uhrzeit (wallclock, sonst Kickoff + 3 h 10 min / 60 min)
  const G={};await Promise.all([...teams].map(async t=>{try{const pl=await espnPlays(t,w);G[t]={pl,...wpClock(pl,t,w)}}catch(e){G[t]=null}}));
  if(!Object.values(G).some(Boolean))throw new Error(L('Keine Play-by-Play-Daten von ESPN erreichbar.','No play-by-play data from ESPN available.'));
  const SC=(D.scoring||(typeof LM!=='undefined'&&LM&&LM.SC))||{},SK=Object.assign({},SC,{fum:0,rush_fd:.5,rec_fd:.5,pass_fd:0}),QB=Object.assign({},SK,{pass_sack:0,pass_inc:0,pass_int:-2});
  // Saisonschnitt je Spieler aus den bisherigen Wochen (Erwartung für die noch offene Spielzeit)
  const avg={},cnt0={};for(let i=0;i<(w||1)-1&&i<R.length;i++)for(const gg of R[i]||[])for(const sd of [gg.A,gg.B])for(const p of sd.p||[]){avg[p[0]]=(avg[p[0]]||0)+(+p[3]||0);cnt0[p[0]]=(cnt0[p[0]]||0)+1}
  const pa=id=>cnt0[id]?avg[id]/cnt0[id]:null;
  const defMean={st:0,pu:0,fd:0,bx:{}};{let n=0;for(let i=0;i<(w||1)-1&&i<R.length;i++)for(const gg of R[i]||[])for(const sd of [gg.A,gg.B]){n++;defMean.st+=sd.st||0;defMean.pu+=sd.pu||0;defMean.fd+=sd.fd||0;for(const b in sd.bx||{})defMean.bx[b]=(defMean.bx[b]||0)+sd.bx[b]}
    if(n){defMean.st/=n;defMean.pu/=n;defMean.fd/=n;for(const b in defMean.bx)defMean.bx[b]/=n}}
  // Ereignisse je Spieler und DEF
  const ent=[],evAll=[];
  sides.forEach((sd,si)=>{sd.p.forEach(p=>{const t=awTeam(p[0]),gm=t&&G[t];const fin=+p[3]||0;let evs=[];
      if(gm){try{const gr=p[2],sc=gr==='QB'?QB:(gr==='RBTE'||gr==='WR')?SK:SC;evs=espnEvents(gm.pl,p[0],gr,p[1],t,sc).map(e=>({el:wpLab(e.l),v:e.v,l:e.l,c:e.c})).filter(e=>e.el!=null)}catch(e){evs=[]}}
      const sum=evs.reduce((a,e)=>a+e.v,0),o={si,p,t,gm,fin,evs,gap:fin-sum,proj:pa(p[0])??fin*0+8};ent.push(o);evs.forEach(e=>evAll.push({o,e}))});
    const t=sd.def,gm=t&&G[t];let evs=[];if(gm){try{evs=bpEvents(gm.pl,t).map(e=>({el:wpLab(e.l),v:e.v,l:e.l,c:e.c})).filter(e=>e.el!=null)}catch(e){}}
    const o={si,def:sd,t,gm,evs,tot:evs.reduce((a,e)=>a+e.v,0)};ent.push(o);evs.forEach(e=>evAll.push({o,e}))});
  // Zeitpunkte: jedes Ereignis + Beginn und Ende jedes Spiels
  const now=Date.now(),wall=(gm,el)=>gm?gm.at(el):null;let pts=[];
  for(const x of evAll){const tw=wall(x.o.gm,x.e.el);if(tw!=null&&tw<=now)pts.push({t:tw,ev:x})}
  for(const t in G){const gm=G[t];if(!gm)continue;pts.push({t:gm.t0});if(gm.t1<=now)pts.push({t:gm.t1})}
  pts.sort((a,b)=>a.t-b.t);
  const frac=(gm,t)=>!gm||t<gm.t0?0:t>=gm.t1&&gm.done?1:Math.max(0,Math.min(1,gm.el(t)/gm.len));
  const sdv=(ODDS&&ODDS.sd)||25;
  const at=t=>{let rest=0,nr=0;const cl=sd=>{const si=sides.indexOf(sd),c={...sd,p:sd.p.map(p=>{const o=ent.find(e=>e.p===p),q=p.slice();if(!o||!o.gm)return q;const f=frac(o.gm,t);
        const part=o.evs.filter(e=>o.gm.at(e.el)<=t).reduce((a,e)=>a+e.v,0)+o.gap*f,E=part+(o.proj||0)*(1-f);rest+=1-f;nr++;
        q[3]=E;const sc=o.fin?E/o.fin:0;q[7]=(p[7]||[]).map(x=>{const y=x.slice();if(typeof y[1]==='number')y[1]=y[1]*sc;if(typeof y[2]==='number')y[2]=y[2]*sc;return y});return q})};
      const o=ent.find(e=>e.def===sd);if(o&&o.gm){const f=frac(o.gm,t),fb=o.tot>0?o.evs.filter(e=>o.gm.at(e.el)<=t).reduce((a,e)=>a+e.v,0)/o.tot:f,mix=(a,b,ff)=>(a||0)*ff+(b||0)*(1-ff);
        c.st=mix(sd.st,defMean.st,f);c.pu=mix(sd.pu,defMean.pu,f);c.fd=mix(sd.fd,defMean.fd,f);c.bx={};for(const b of new Set(Object.keys(sd.bx||{}).concat(Object.keys(defMean.bx))))c.bx[b]=mix((sd.bx||{})[b],defMean.bx[b],o.tot>0?fb:f);rest+=1-f;nr++}
      return c};
    const r=game([cl(g.A),cl(g.B)],String(w),false),fr=nr?rest/nr:0,d=r.ra.total-r.rb.total;
    return {p:fr<=1e-6?(d>0?1:d<0?0:.5):PHI(d/(sdv*Math.sqrt(fr)*Math.SQRT2)),a:r.ra.total,b:r.rb.total}};
  // Verlauf + Wirkung jedes Ereignisses (Siegchance vorher/nachher)
  const ser=[],swings=[];let prev;const tA=Math.min(...pts.map(x=>x.t));ser.push({t:tA-1,...at(tA-1)});prev=ser[0].p;
  for(let i=0;i<pts.length;i++){const t=pts[i].t;if(i+1<pts.length&&pts[i+1].t===t&&!pts[i].ev)continue;const v=at(t),it={t,...v};
    if(pts[i].ev){const x=pts[i].ev,d=v.p-prev;it.sw={o:x.o,t,d,from:prev,to:v.p,si:x.o.si,who:x.o.def?`DEF ${x.o.t}`:pname(x.o.p),l:x.e.l,c:x.e.c,v:x.e.v,y:v.p};swings.push(it.sw)}ser.push(it);prev=v.p}
  // live: der letzte Punkt ist die aktuelle Siegchance der Leiste
  const live=!!(PROG&&LIVEW());if(live){const p=winP(g);ser.push({t:Math.max(now,ser.at(-1).t+1),p,live:1})}
  // Ausschnitt: von den ersten Punkten des Matchups bis zum feststehenden Sieg (Siegchance ab dort bis zum Schluss ≥ 99,5 %)
  const fsw=swings.find(s=>s.v);const tS=fsw?fsw.t:ser[1]?ser[1].t:ser[0].t;
  const fx=p=>p>=.995||p<=.005,lp=ser.at(-1).p;let tE=ser.at(-1).t,dec=null;
  if(fx(lp)){let i=ser.length-1;while(i>0&&fx(ser[i-1].p)&&(ser[i-1].p>.5)===(lp>.5))i--;if(ser[i].t>=tS){tE=ser[i].t;dec={t:tE,a:lp>.5}}}
  const pre=ser.filter(s=>s.t<tS).at(-1)||ser[0],out=[{...pre,t:tS-1,sw:null}].concat(ser.filter(s=>s.t>=tS&&s.t<=tE));
  const inR=s=>s.t>=tS&&s.t<=tE,big=swings.filter(s=>inR(s)&&Math.abs(s.d)>=.05).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,8).sort((a,b)=>a.t-b.t);
  const small=swings.filter(s=>inR(s)&&!big.includes(s)&&Math.abs(s.d)>=.015);
  const act=[];for(const t in G){const gm=G[t];if(!gm)continue;const a=Math.max(gm.t0,tS-60000),b=Math.min(gm.t1,now,tE+60000);if(b>a)act.push([a,b])}
  if(!act.length)act.push([tS-60000,tE+60000]);
  // Live-Schnappschüsse (gemessen), falls vorhanden
  let snaps=[];try{const c=await liveCfg();if(c&&c.supabaseUrl&&c.supabaseAnonKey){const {l,s}=wpSnapId(),u=c.supabaseUrl.replace(/\/$/,''),E=encodeURIComponent;
    const r=await fetch(`${u}/rest/v1/wp_snap?select=ts,p&league_id=eq.${E(l)}&season=eq.${E(s)}&week=eq.${w}&mu=eq.${E(k)}&order=ts`,{headers:{apikey:c.supabaseAnonKey},cache:'no-store'});
    if(r.ok)snaps=(await r.json()).map(x=>({t:Date.parse(x.ts),p:+x.p})).filter(x=>x.t>=tS-30*60000&&x.t<=tE+60000&&x.p>=0&&x.p<=1)}}catch(e){}
  return {ok:1,ser:out,big,small,act,t0:tS,t1:tE,dec,live,snaps,miss:[...teams].filter(t=>!G[t])}}
// Schnappschüsse schreiben: Wert der Leiste je Matchup höchstens alle 2 Minuten (der Server bündelt je 2-Minuten-Fenster)
const WPSN={};
function wpSnapId(){let l='';try{l=(LM&&LM.league)||new URLSearchParams(location.search).get('liga')||''}catch(e){}return {l:String(l||'main'),s:String((LM&&LM.season)||(D&&D.season)||'')}}
function wpSnapPut(g,p){if(!PROG||!(p>=0&&p<=1)||!D||!D.next||CW!==D.next.week)return;const k=wpKey(g),n=Date.now();if(WPSN[k]&&n-WPSN[k]<115000)return;WPSN[k]=n;
  liveCfg().then(c=>{if(!c||!c.supabaseUrl||!c.supabaseAnonKey)return;const {l,s}=wpSnapId(),r2=v=>v==null||isNaN(+v)?null:+(+v).toFixed(2);
    return fetch(c.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/wp_snap_put',{method:'POST',headers:{apikey:c.supabaseAnonKey,'Content-Type':'application/json'},body:JSON.stringify({l,s,w:CW,m:k,p:+p.toFixed(4),a:r2(g.ra&&g.ra.total),b:r2(g.rb&&g.rb.total)})})}).catch(()=>{})}
function pname(p){try{return short(p[0])}catch(_){return String(p[0])}}
function wpClock(pl,t,w){const sb=ESPNC['w'+w]||{},tE=ESPNAB[t]||t,ev=(sb.events||[]).find(e=>((e.competitions||[])[0]||{}).competitors.some(c=>c.team&&c.team.abbreviation===tE));
  const ko=ev&&ev.date?Date.parse(ev.date):NaN,pairs=[];for(const p of pl){const el=wpEl((p.period||{}).number||1,(p.clock||{}).displayValue),wc=p.wallclock?Date.parse(p.wallclock):NaN;if(!isNaN(wc))pairs.push([el,wc])}
  pairs.sort((a,b)=>a[0]-b[0]);const len=Math.max(3600,...pl.map(p=>wpEl((p.period||{}).number||1,(p.clock||{}).displayValue)));const done=!!(pl.status&&pl.status.done);
  const at=el=>{if(pairs.length>1){if(el<=pairs[0][0])return pairs[0][1]-(pairs[0][0]-el)*3.2e3;for(let i=1;i<pairs.length;i++)if(el<=pairs[i][0]){const [a0,b0]=pairs[i-1],[a1,b1]=pairs[i];return a1===a0?b1:b0+(b1-b0)*(el-a0)/(a1-a0)}const z=pairs.at(-1);return z[1]+(el-z[0])*3.2e3}
    const k=isNaN(ko)?Date.now():ko;return k+el*3.2e3};
  const t0=at(0),t1=done?at(len):Date.now();
  // Umkehrung Uhrzeit -> Spielzeit (für den Anteil gespielter Zeit)
  const elAt=tw=>{let lo=0,hi=len;for(let i=0;i<30;i++){const m=(lo+hi)/2;if(at(m)<tw)lo=m;else hi=m}return lo};
  return {at,el:elAt,len,t0,t1,done}}

const WPW=360,WPH=250,WPX0=10,WPX1=350,WPY0=26,WPY1=204,WPCA='#e0142a',WPCB='#13a897';
const wpHM=t=>new Date(t).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'}),wpWD=t=>new Date(t).toLocaleDateString(LOC(),{weekday:'short'});
// Zeitachse: nur Spielzeiten (Pausen auf schmale Lücken verkürzt); Wendepunkte mit Mindestabstand (eng beieinander = künstlich entzerrt).
// Zoom z macht die Achse z-mal so breit: der Mindestabstand bleibt in Pixeln, die echte Zeit bekommt mehr Platz -> feinere Auflösung.
function wpAxis(S,z){const vw=WPX1-WPX0,zw=vw*z,minD=20;
  const iv=S.act.slice().sort((a,b)=>a[0]-b[0]),mg=[];for(const [a,b] of iv){const l=mg.at(-1);if(l&&a<=l[1]+20*60000)l[1]=Math.max(l[1],b);else mg.push([a,b])}
  const blk=t=>{let bi=0,bd=1e18;mg.forEach(([a,b],i)=>{const d=t<a?a-t:t>b?t-b:0;if(d<bd){bd=d;bi=i}});return bi};
  const K=[];mg.forEach(([a,b],bi)=>{K.push({t:a,bs:1});S.big.forEach((m,mi)=>{if(blk(m.t)===bi)K.push({t:Math.max(a,Math.min(b,m.t)),mi})});K.push({t:b,be:1})});
  const n=K.length-1,gp=mg.length>1?Math.min(16,vw*.05):0,gapN=mg.length-1,gap=[],ms=[],ex=new Array(n).fill(0);
  for(let j=0;j<n;j++){gap[j]=!!(K[j].be&&K[j+1].bs);ms[j]=gap[j]?0:Math.max(0,K[j+1].t-K[j].t)}
  const totMs=ms.reduce((a,b)=>a+b,0)||1,mk=[];K.forEach((k,i)=>{if(k.mi!=null)mk.push(i)});
  const wid=()=>{const E=ex.reduce((a,b)=>a+b,0),sc=Math.max(0,(zw-gp*gapN-E)/totMs);return j=>gap[j]?gp:ms[j]*sc+ex[j]};
  for(let it=0;it<10;it++){const W=wid();let ch=0;for(let q=1;q<mk.length;q++){const a=mk[q-1],b=mk[q];let d=0;for(let j=a;j<b;j++)d+=W(j);if(d<minD-.05){for(let j=a;j<b;j++)ex[j]+=(minD-d)/(b-a);ch=1}}if(!ch)break}
  const W=wid(),KX=[0];for(let j=0;j<n;j++)KX.push(KX[j]+W(j));
  const U=t=>{if(t<=K[0].t)return 0;for(let j=0;j<n;j++){if(gap[j]){if(t>K[j].t&&t<K[j+1].t)return KX[j];continue}if(t>=K[j].t&&t<=K[j+1].t)return KX[j]+(ms[j]?(t-K[j].t)/ms[j]*W(j):0)}return KX[n]};
  const MX=new Map();K.forEach((k,i)=>{if(k.mi!=null)MX.set(S.big[k.mi],KX[i])});
  return {U,MX,cw:KX[n],mg}}
function wpSvg(g,S,k,first){const Z=WPZ[k]||(WPZ[k]={z:1,c:.5}),A=wpAxis(S,Z.z),vw=WPX1-WPX0,off=Math.max(0,Math.min(A.cw-vw,Z.c*A.cw-vw/2));Z.off=off;Z.cw=A.cw;Z.c=(off+vw/2)/A.cw;
  // Inhalt in Inhalts-Koordinaten; verschoben wird nur per transform (flüssiges Wischen ohne Neuzeichnen)
  const X=t=>WPX0+A.U(t),Y=p=>WPY1-(WPY1-WPY0)*p,id='wpc'+(WPN++),sel=WPSEL[k],tf=`transform="translate(${(-off).toFixed(2)} 0)"`,NS='vector-effect="non-scaling-stroke"';
  let px=-1e9;const pts=S.ser.map(s=>{let x=s.sw&&A.MX.has(s.sw)?WPX0+A.MX.get(s.sw):X(s.t);x=Math.max(x,px);px=x;return [x,Y(s.p)]});
  const line=pts.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' '),area=`${line} L${pts.at(-1)[0].toFixed(1)},${Y(.5)} L${pts[0][0].toFixed(1)},${Y(.5)} Z`;
  let s=`<defs><clipPath id="${id}p"><rect x="${WPX0}" y="0" width="${vw}" height="${WPH}"/></clipPath><clipPath id="${id}m"><rect x="${WPX0-8}" y="0" width="${vw+16}" height="${WPH}"/></clipPath><clipPath id="${id}a"><rect x="-1e6" y="0" width="2e6" height="${Y(.5)}"/></clipPath><clipPath id="${id}b"><rect x="-1e6" y="${Y(.5)}" width="2e6" height="${WPH}"/></clipPath></defs>`;
  s+=`<rect x="${WPX0}" y="${WPY0}" width="${vw}" height="${WPY1-WPY0}" rx="4" style="fill:var(--line,#dde0e6);opacity:.22"/>`;
  [.25,.75].forEach(p=>s+=`<line x1="${WPX0}" x2="${WPX1}" y1="${Y(p)}" y2="${Y(p)}" style="stroke:var(--mute);stroke-opacity:.16"/>`);
  s+=`<line x1="${WPX0}" x2="${WPX1}" y1="${Y(.5)}" y2="${Y(.5)}" style="stroke:var(--mute);stroke-opacity:.5;stroke-dasharray:3 3"/>`;
  s+=`<g clip-path="url(#${id}p)"><g class="wpmv wpsc" ${tf}><g class="${first?'wpfade':''}"><path d="${area}" clip-path="url(#${id}a)" style="fill:${WPCA};fill-opacity:.2"/><path d="${area}" clip-path="url(#${id}b)" style="fill:${WPCB};fill-opacity:.24"/></g>`;
  A.mg.forEach(([a],i)=>{if(!i)return;const x=X(a);s+=`<line ${NS} x1="${x-5}" x2="${x-5}" y1="${WPY0}" y2="${WPY1}" style="stroke:var(--card,#fff);stroke-width:8"/><line ${NS} x1="${x-5}" x2="${x-5}" y1="${WPY0}" y2="${WPY1}" style="stroke:var(--mute);stroke-opacity:.35;stroke-dasharray:1 3"/>`});
  if(S.snaps&&S.snaps.length>1){const sp=S.snaps.map((q,i)=>`${i?'L':'M'}${X(Math.max(S.t0,Math.min(S.t1,q.t))).toFixed(1)},${Y(q.p).toFixed(1)}`).join(' ');s+=`<path ${NS} d="${sp}" style="fill:none;stroke:var(--ink);stroke-opacity:.55;stroke-width:1.4;stroke-dasharray:1.5 2.5;stroke-linecap:round"/>`}
  s+=`<path ${NS} d="${line}" pathLength="1" class="${first?'wpdraw':''}" style="fill:none;stroke:var(--ink);stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round"/>`;
  if(S.dec){const x=X(S.t1),c=S.dec.a?WPCA:WPCB;s+=`<line ${NS} x1="${x}" x2="${x}" y1="${WPY0}" y2="${WPY1}" style="stroke:${c};stroke-width:1.4;stroke-dasharray:4 3"/>`}
  s+=`</g><g class="wpmv wppt" ${tf}>`;
  if(S.dec){const x=X(S.t1),c=S.dec.a?WPCA:WPCB;s+=`<g data-x="${x}"><circle cx="${x}" cy="${WPY0}" r="6" style="fill:${c}"/><path d="M${x-2.6},${WPY0} l2,2.2 l3.6,-4.2" style="fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"/></g>`}
  // Zeitachse über die ganze Breite: Blockanfänge, dann immer feinere Takte, solange Platz ist
  const tk=[],x9=WPX0+A.cw,put=(t,day)=>{const x=X(t);if(x<WPX0-1||x>x9+1)return;const lab=(day||wpHM(t)==='00:00'?wpWD(t)+' ':'')+wpHM(t),hw=lab.length*2.7+5,xx=Math.max(WPX0+hw-3,Math.min(x9-hw+3,x));
    if(tk.some(o=>Math.abs(o.xx-xx)<o.hw+hw+4))return;tk.push({x,xx,hw,t,lab})};
  A.mg.forEach(([a])=>put(a,1));for(const m of [240,180,120,60,30,15,10,5,2,1]){if(A.cw/((A.mg.reduce((s,[a,b])=>s+b-a,0)||1)/(m*60000))<20)continue;for(const [a,b] of A.mg){const st=m*60000;for(let t=Math.ceil(a/st)*st;t<=b;t+=st)put(t)}}
  tk.forEach(o=>s+=`<g data-x="${o.x}"><line x1="${o.x}" x2="${o.x}" y1="${WPY1}" y2="${WPY1+4}" style="stroke:var(--mute);stroke-opacity:.6"/><text x="${o.xx}" y="${WPY1+15}" text-anchor="middle" style="fill:var(--mute);font:700 9px var(--fbody)">${esc(o.lab)}</text></g>`);
  s+='</g></g>';
  const dx=S.dec?X(S.t1)-off:-1;
  s+=`<text x="${WPX0}" y="${WPY0-9}" style="fill:${WPCA};font:800 10.5px var(--fbody)">▲ ${esc(nm(g.A.t))}</text><text x="${WPX0}" y="${WPH-5}" style="fill:${WPCB};font:800 10.5px var(--fbody)">▼ ${esc(nm(g.B.t))}</text>${S.dec?`<text x="${WPX1}" y="${WPY0-9}" text-anchor="end" style="fill:${S.dec.a?WPCA:WPCB};font:800 9px var(--fbody)">✓ ${L('Sieg fix','win locked')} ${esc(wpWD(S.t1))} ${esc(wpHM(S.t1))}</text>`:`<text x="${WPX1}" y="${WPY0-9}" text-anchor="end" style="fill:var(--mute);font:700 9px var(--fbody)">${L('Siegchance','win chance')} 100 %</text>`}<text x="${WPX1-3}" y="${Y(.5)-4}" text-anchor="end" style="fill:var(--mute);font:700 8.5px var(--fbody)">50 %</text>`;
  if(Z.z>1.01)s+=`<text x="${WPX1}" y="${WPH-5}" text-anchor="end" style="fill:var(--mute);font:700 9px var(--fnum)">${Math.round(Z.z*10)/10}×</text>`;
  // Wendepunkte: nummeriert und antippbar; kleinere Ausschläge erst im Zoom
  s+=`<g clip-path="url(#${id}m)"><g class="wpmv wppt" ${tf}>`;
  if(Z.z>=2)S.small.forEach((b,i)=>{const x=X(b.t),y=Y(b.y),c=b.d>=0?WPCA:WPCB,on=sel&&sel.s&&sel.i===i;s+=`<g data-x="${x}" data-wps="${i}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${on?4.2:2.8}" style="fill:${c};stroke:var(--card,#fff);stroke-width:1"/><circle cx="${x}" cy="${y}" r="9" style="fill:transparent"/></g>`});
  S.big.forEach((b,i)=>{const x=WPX0+A.MX.get(b),y=Y(b.y),c=b.d>=0?WPCA:WPCB,on=sel&&!sel.s&&sel.i===i;
    s+=`<g data-x="${x}" data-wpe="${i}" style="cursor:pointer">${on?`<circle cx="${x}" cy="${y}" r="11" style="fill:none;stroke:${c};stroke-width:2"/>`:''}<circle cx="${x}" cy="${y}" r="7" style="fill:${c};stroke:var(--card,#fff);stroke-width:1.6"/><text x="${x}" y="${y+3.1}" text-anchor="middle" style="fill:#fff;font:800 8.5px var(--fnum);pointer-events:none">${i+1}</text><circle cx="${x}" cy="${y}" r="15" style="fill:transparent"/></g>`});
  const last=S.ser.at(-1);if(S.live&&!S.dec)s+=`<circle data-x="${X(last.t)}" cx="${X(last.t)}" cy="${Y(last.p)}" r="3.5" class="wplive" style="fill:var(--ink)"/>`;
  s+='</g></g>';
  return `<svg viewBox="0 0 ${WPW} ${WPH}" class="chart" role="img" aria-label="${esc(L('Siegchance im Verlauf','Win chance over time'))}">${s}</svg>`}
// Verschieben: nur die transform-Attribute ändern
function wpPan(k,dx){const Z=WPZ[k];if(!Z||!Z.cw)return;const vw=WPX1-WPX0;Z.off=Math.max(0,Math.min(Z.cw-vw,Z.off-dx));Z.c=(Z.off+vw/2)/Z.cw;
  const tr=`translate(${(-Z.off).toFixed(2)} 0)`;document.querySelectorAll(`.wpcv[data-wpk="${CSS.escape(k)}"] .wpmv`).forEach(e=>e.setAttribute('transform',tr))}
// Story-Karte eines Wendepunkts (Top 3 und angetippte Punkte gleich dargestellt)
function wpCard(g,b,n,on){const ben=b.d>=0?0:1,c=ben?WPCB:WPCA,f=ben?1-b.from:b.from,t=ben?1-b.to:b.to,gx=v=>(6+v*88).toFixed(1);
  return `<div class="wpcard${on?' on':''}" style="--c:${c}" role="button"><span class="wpn">${n||'·'}</span><div class="wpc1"><b>${esc(b.who)}</b> <span>${esc(b.c||'')}</span> <em>${b.v>0?'+':''}${f1(b.v)}</em></div>`+
    `<strong>+${Math.round(Math.abs(b.d)*100)}<small> %-P.</small></strong><div class="wpc2"><div class="wpsl"><div class="wppa"><small>${esc(wpWD(b.t))} ${esc(wpHM(b.t))} · ${esc(b.l||'')}</small>`+
    `<div class="wpgm"><svg viewBox="0 0 100 16" aria-hidden="true"><rect x="6" y="7" width="88" height="2" rx="1" style="fill:var(--mute);opacity:.3"/><line x1="50" x2="50" y1="3" y2="13" style="stroke:var(--mute);stroke-opacity:.5"/><line x1="${gx(f)}" x2="${gx(t)}" y1="8" y2="8" style="stroke:${c};stroke-width:3;stroke-linecap:round"/><circle cx="${gx(f)}" cy="8" r="3.2" style="fill:var(--card,#fff);stroke:${c};stroke-width:1.6"/><circle cx="${gx(t)}" cy="8" r="4" style="fill:${c}"/></svg><span>${Math.round(f*100)} → ${Math.round(t*100)} %</span></div></div>`+
    `<div class="wppb">${wpLine(b,c)}</div></div></div></div>`}
// Einfacher Zeitstrahl des Spiels: alle punktenden Stats des Spielers als Punkte, der angetippte Stat hervorgehoben
function wpLine(b,c){const o=b.o,ev=(o&&o.evs||[]).filter(e=>e.el!=null);if(!ev.length)return '';const len=Math.max(3600,...ev.map(e=>e.el)),W=300,x0=8,x1=W-8,X=el=>x0+(x1-x0)*el/len,mx=Math.max(...ev.map(e=>Math.abs(e.v)))||1;
  let s=`<line x1="${x0}" x2="${x1}" y1="14" y2="14" style="stroke:var(--mute);stroke-opacity:.45;stroke-width:1.5;stroke-linecap:round"/>`;
  for(let q=0;q<=Math.ceil(len/900);q++){const el=Math.min(len,q*900),x=X(el);s+=`<line x1="${x}" x2="${x}" y1="10" y2="18" style="stroke:var(--mute);stroke-opacity:.45"/>`;if(q<Math.ceil(len/900))s+=`<text x="${(x+X(Math.min(len,(q+1)*900)))/2}" y="30" text-anchor="middle" style="fill:var(--mute);font:700 8px var(--fbody)">${q<4?'Q'+(q+1):'OT'}</text>`}
  let hl=null;ev.forEach(e=>{const h=e.l===b.l&&e.c===b.c&&e.v===b.v;if(h&&!hl){hl=e;return}s+=`<circle cx="${X(e.el).toFixed(1)}" cy="14" r="${(2+2*Math.abs(e.v)/mx).toFixed(1)}" style="fill:var(--mute);fill-opacity:.55"/>`});
  if(hl){const x=X(hl.el);s+=`<line x1="${x}" x2="${x}" y1="3" y2="14" style="stroke:${c};stroke-width:1.5"/><circle cx="${x}" cy="14" r="5.5" style="fill:${c};stroke:var(--card,#fff);stroke-width:1.5"/><text x="${Math.max(x0+16,Math.min(x1-16,x))}" y="3" dy="-1" text-anchor="middle" style="fill:${c};font:800 8px var(--fnum)">${esc(String(hl.l||'').replace(/\s*·\s*/,' '))}</text>`}
  return `<svg viewBox="0 -8 ${W} 42" aria-label="${esc(L('Zeitpunkt im Spiel','Moment in the game'))}">${s}</svg>`}
function wpSelHTML(g,S,k){const q=WPSEL[k];if(!q)return '';const b=q.s?S.small[q.i]:S.big[q.i];return b?wpCard(g,b,q.s?0:q.i+1,1):''}
function wpDraw(g,S,k){const first=!S.drawn;S.drawn=1;const top=S.big.slice().sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,3);// nach Impact, größter zuerst
  const note=[...(S.big.length?[]:[L('keine großen Wendepunkte','no big turning points')]),L('Antippen: Details · Spreizen: Zoom · Doppeltipp: zurück','Tap: details · Pinch: zoom · Double-tap: reset')];
  if(S.snaps&&S.snaps.length>1)note.push(L('gepunktet = live gemessen','dotted = measured live'));if(S.miss&&S.miss.length)note.push(`${L('ohne Daten','no data')}: ${S.miss.join(', ')}`);
  return `<div class="wpcv" data-wpk="${esc(k)}">${wpSvg(g,S,k,first)}</div><div class="wpbar"><span class="wphint">${esc(note.join(' · '))}</span></div>`+
    `<div class="wpsel">${wpSelHTML(g,S,k)}</div>${top.length?`<div class="wpstory"><h5>${L('Top 3 Wendepunkte','Top 3 turning points')}</h5>${top.map(b=>wpCard(g,b,S.big.indexOf(b)+1,0)).join('')}</div>`:''}`}

// Neu zeichnen (Zoom, Auswahl) – höchstens einmal pro Frame
const WPRQ=new Set();function wpRe(k){if(WPRQ.has(k))return;WPRQ.add(k);requestAnimationFrame(()=>{WPRQ.delete(k);const S=WPS[k],g=WPG[k];if(!S||!S.ok||!g)return;
  document.querySelectorAll(`.wpcv[data-wpk="${CSS.escape(k)}"]`).forEach(cv=>cv.innerHTML=wpSvg(g,S,k,0))})}
const WPZMAX=8,WPZS=z=>{z=Math.max(1,Math.min(WPZMAX,z));return z<1.08?1:z};
// Zwei-Finger-Zoom: während der Geste nur strecken/verschieben (transform), erst am Ende neu zeichnen
function wpPinch(P,s,offN){const E=P.els;if(!E)return;const sc=`translate(${(WPX0-offN).toFixed(2)} 0) scale(${s.toFixed(4)} 1) translate(${-WPX0} 0)`;E.sc.forEach(e=>e.setAttribute('transform',sc));E.pt.forEach(e=>e.removeAttribute('transform'));
  E.it.forEach(([e,x])=>e.setAttribute('transform',`translate(${(WPX0+(x-WPX0)*s-offN-x).toFixed(2)} 0)`))}
function wpZoomTo(k,z,fx){const S=WPS[k],Z=WPZ[k];if(!S||!Z)return;const vw=WPX1-WPX0,z2=WPZS(z);if(fx==null)fx=vw/2;
  const fr=(Z.off+fx)/Z.cw,cw2=wpAxis(S,z2).cw;Z.z=z2;Z.c=(fr*cw2-fx+vw/2)/cw2;wpRe(k)}
function wpSlide(el,from,to,done){el.style.height=from+'px';const a=el.animate([{height:from+'px'},{height:to+'px'}],{duration:Math.round(Math.min(460,220+Math.abs(to-from)*.7)),easing:'cubic-bezier(.2,.8,.2,1)'});
  el.style.height=to+'px';a.onfinish=()=>{el.style.height='';done&&done()}}
function wpFill(pnl,g,k){const old=pnl.offsetHeight,inn=pnl.querySelector('.wpin');inn.innerHTML=wpBody(g,k);const h=inn.offsetHeight;wpSlide(pnl,old,h)}

// Antippen: Leiste (auf/zu), Wendepunkte, Zoom-Knöpfe
const WPP={};
addEventListener('click',e=>{if(!UX3||!e.target.closest)return;const pv=e.target.closest('.wpv');
  if(pv){const k=pv.dataset.wpv,S=WPS[k],g=WPG[k];if(!S||!S.ok||!g)return;
    const z=e.target.closest('[data-wpz]');if(z){e.preventDefault();e.stopPropagation();const d=+z.dataset.wpz;if(!d){WPZ[k]={z:1,c:.5};wpRe(k)}else wpZoomTo(k,(WPZ[k]||{z:1}).z*(d>0?2:.5));return}
    const cd=e.target.closest('.wpcard');if(cd){e.preventDefault();e.stopPropagation();cd.classList.toggle('open');return}
    const m=e.target.closest('[data-wpe],[data-wps]');if(!m)return;e.preventDefault();e.stopPropagation();if(WPP[k]&&Date.now()-(WPP[k].blk||0)<350)return;
    const q=m.hasAttribute('data-wps')?{s:1,i:+m.dataset.wps}:{i:+m.dataset.wpe},cur=WPSEL[k];if(cur&&cur.s===q.s&&cur.i===q.i)delete WPSEL[k];else WPSEL[k]=q;
    wpRe(k);const sl=pv.querySelector('.wpsel');if(sl){const o=pv.offsetHeight;sl.innerHTML=wpSelHTML(g,S,k);wpSlide(pv,o,pv.querySelector('.wpin').offsetHeight);const cd=sl.firstElementChild;if(cd&&cd.animate)cd.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'})}return}
  const ln=e.target.closest('.wpl[data-wpx]');if(!ln||e.target.closest('.uxgl'))return;e.preventDefault();e.stopPropagation();
  const k=ln.dataset.wpx,g=WPG[k];if(!g)return;const open=!WPX.has(k);if(open)WPX.add(k);else WPX.delete(k);ln.classList.toggle('open',open);
  let pnl=ln.parentNode.querySelector(`.wpv[data-wpv="${CSS.escape(k)}"]`);
  if(!open){delete WPZ[k];delete WPSEL[k];if(pnl){const inn=pnl.querySelector('.wpin');if(inn&&inn.animate)inn.animate([{transform:'none',opacity:1},{transform:'translateY(-24px)',opacity:0}],{duration:260,easing:'ease-in',fill:'forwards'});wpSlide(pnl,pnl.offsetHeight,0,()=>pnl.remove())}return}
  if(!pnl){ln.insertAdjacentHTML('afterend',wpPanel(g));pnl=ln.nextElementSibling;const h=pnl.querySelector('.wpin').offsetHeight;wpSlide(pnl,0,h);
    pnl.querySelector('.wpin').animate([{transform:'translateY(-28px)',opacity:0},{transform:'none',opacity:1}],{duration:360,easing:'cubic-bezier(.2,.8,.2,1)'})}
  if(!WPS[k]||(!WPS[k].ok&&!WPS[k].busy)||(WPS[k].ok&&PROG&&LIVEW())){const keep=WPS[k]&&WPS[k].ok?WPS[k]:null;if(!keep)WPS[k]={busy:1};
    wpCompute(g).then(S=>{if(keep)S.drawn=1;WPS[k]=S},er=>{console.warn(er);if(!keep)WPS[k]={err:String(er&&er.message||er)}}).then(()=>{document.querySelectorAll(`.wpv[data-wpv="${CSS.escape(k)}"]`).forEach(p=>wpFill(p,g,k))})}},true);
// Zoom per Geste: zwei Finger spreizen, ein Finger verschiebt (im Zoom); am Rechner Strg + Mausrad / Trackpad
const wpScale=cv=>{const r=cv.getBoundingClientRect();return {r,f:WPW/(r.width||WPW)}};
addEventListener('pointerdown',e=>{const cv=e.target.closest&&e.target.closest('.wpcv');if(!cv||!UX3)return;const k=cv.dataset.wpk,P=WPP[k]||(WPP[k]={pt:new Map()});
  P.pt.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX});P.cv=cv;if(P.pt.size===1)P.mv=0;
  if(P.pt.size===2){const Z=WPZ[k]||{z:1,off:0,cw:WPX1-WPX0},[a,b]=[...P.pt.values()],{r,f}=wpScale(cv),fx=((a.x+b.x)/2-r.left)*f-WPX0;P.mv=1;
    P.pin={d0:Math.hypot(a.x-b.x,a.y-b.y)||1,z0:Z.z,cw0:Z.cw,cA:Z.off+fx,fx,s:1};
    P.els={sc:[...cv.querySelectorAll('.wpsc')],pt:[...cv.querySelectorAll('.wppt')],it:[...cv.querySelectorAll('.wppt>[data-x]')].map(e=>[e,+e.dataset.x])}}},true);
addEventListener('pointermove',e=>{for(const k in WPP){const P=WPP[k],o=P.pt.get(e.pointerId);if(!o)continue;const {r,f}=wpScale(P.cv),dx=e.clientX-o.x;o.x=e.clientX;o.y=e.clientY;
  if(P.pin&&P.pt.size>=2){const [a,b]=[...P.pt.values()],q=P.pin,d=Math.hypot(a.x-b.x,a.y-b.y),z=Math.max(1,Math.min(WPZMAX,q.z0*d/q.d0)),s=z/q.z0,fx=((a.x+b.x)/2-r.left)*f-WPX0,vw=WPX1-WPX0;
    q.s=s;q.fx=fx;q.off=Math.max(0,Math.min(Math.max(0,q.cw0*s-vw),q.cA*s-fx));if(!q.raf)q.raf=requestAnimationFrame(()=>{q.raf=0;wpPinch(P,q.s,q.off)});e.preventDefault()}
  else if(!P.pin){const Z=WPZ[k];if(Math.abs(e.clientX-o.x0)>6)P.mv=1;if(Z&&Z.z>1&&P.mv){wpPan(k,dx*f);e.preventDefault()}}}},{capture:true,passive:false});
const wpUp=e=>{for(const k in WPP){const P=WPP[k];if(!P.pt.delete(e.pointerId))continue;if(P.mv)P.blk=Date.now();
  if(P.pin&&P.pt.size<2){const q=P.pin,Z=WPZ[k],S=WPS[k];P.pin=null;P.els=null;if(q.raf)cancelAnimationFrame(q.raf);
    if(Z&&S&&S.ok){const vw=WPX1-WPX0,z2=WPZS(q.z0*q.s),fr=q.cw0?(q.cA)/q.cw0:.5,cw2=wpAxis(S,z2).cw;Z.z=z2;Z.c=z2===1?.5:(fr*cw2-q.fx+vw/2)/cw2}wpRe(k);
    for(const o of P.pt.values())o.x0=o.x}
  else if(!P.mv&&P.pt.size===0){const n=Date.now(),Z=WPZ[k];if(Z&&Z.z>1&&n-(P.tap||0)<320){WPZ[k]={z:1,c:.5};wpRe(k);P.tap=0;P.blk=n}else P.tap=n}}};
addEventListener('pointerup',wpUp,true);addEventListener('pointercancel',wpUp,true);
addEventListener('wheel',e=>{const cv=e.target.closest&&e.target.closest('.wpcv');if(!cv||!UX3)return;const k=cv.dataset.wpk,Z=WPZ[k];if(!Z)return;const {r,f}=wpScale(cv);
  if(e.ctrlKey){e.preventDefault();wpZoomTo(k,Z.z*Math.exp(-e.deltaY/120),(e.clientX-r.left)*f-WPX0)}else if(Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Z.z>1){e.preventDefault();wpPan(k,-e.deltaX*f)}},{passive:false});
