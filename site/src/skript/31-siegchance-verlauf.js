/* ===== Siegchance im Verlauf (Beta I) =====
   Rekonstruiert aus dem ESPN-Play-by-Play, wie sich die Siegchance eines Matchups über den Spieltag verändert hat – auch im Nachhinein.
   Modell je Zeitpunkt t:
   - Spieler: bisherige Punkte = Summe seiner Play-by-Play-Ereignisse bis t (+ nicht im Play-by-Play erfasster Rest, anteilig nach Spielzeit);
     erwartete Endpunkte = bisherige Punkte + Saisonschnitt × noch offene Spielzeit.
   - DEF: Big Plays nach ihren Ereignissen, Stops/Punts anteilig; offener Rest mit dem Ligaschnitt.
   - Daraus rechnet die echte Duell-Wertung die erwarteten Endstände; Streuung wie bei der Live-Siegchance (sd × √offener Anteil).
   Große Ereignisse = Spielzüge, die die Siegchance um mindestens 5 Prozentpunkte bewegt haben (höchstens 8).
   Antippen der Siegchance-Leiste klappt die Ansicht auf. */
const WPX=new Set(),WPS={},WPG={};let WPN=0;
const wpKey=g=>[typeof CW==='number'?CW:'p',g.A.t,g.B.t].join('|');
const wpOpen=g=>WPX.has(wpKey(g));
function wpPanel(g){if(!BETA)return '';const k=wpKey(g);WPG[k]=g;if(!WPX.has(k))return '';const S=WPS[k];
  return `<div class="wpv" data-wpv="${esc(k)}">${S&&S.ok?wpDraw(g,S):`<p class="wpmsg">${S&&S.err?esc(S.err):L('Lade Spielverlauf von ESPN …','Loading play-by-play from ESPN …')}</p>`}</div>`}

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
  const ser=[];let prev=null;const swings=[];
  const t0=Math.min(...pts.map(x=>x.t));ser.push({t:t0-1,...at(t0-1)});prev=ser[0].p;
  for(let i=0;i<pts.length;i++){const t=pts[i].t;if(i+1<pts.length&&pts[i+1].t===t&&!pts[i].ev)continue;const v=at(t);ser.push({t,...v});
    if(pts[i].ev){const x=pts[i].ev,d=v.p-prev;swings.push({t,d,from:prev,to:v.p,si:x.o.si,who:x.o.def?`DEF ${x.o.t}`:pname(x.o.p),l:x.e.l,c:x.e.c,v:x.e.v,y:v.p})}prev=v.p}
  // live: der letzte Punkt ist die aktuelle Siegchance der Leiste
  if(PROG&&LIVEW()){const p=winP(g);ser.push({t:Math.min(now,Math.max(...ser.map(s=>s.t))+60000),p,live:1})}
  const big=swings.filter(s=>Math.abs(s.d)>=.05).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,8).sort((a,b)=>a.t-b.t);
  const act=[];for(const t in G){const gm=G[t];if(gm)act.push([gm.t0,Math.min(gm.t1,now)])}
  return {ok:1,ser,big,act,miss:[...teams].filter(t=>!G[t])}}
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

function wpDraw(g,S){const W=360,H=176,x0=8,x1=W-8,y0=22,y1=H-38;
  // Zeitachse ohne Pausen: nur die Zeiten, in denen gespielt wurde
  const iv=S.act.slice().sort((a,b)=>a[0]-b[0]),mg=[];for(const [a,b] of iv){const l=mg.at(-1);if(l&&a<=l[1]+20*60000)l[1]=Math.max(l[1],b);else mg.push([a,b])}
  const tot=mg.reduce((s,[a,b])=>s+(b-a),0)||1,gap=mg.length>1?(x1-x0)*.04:0,span=(x1-x0)-gap*(mg.length-1);
  const X=t=>{let x=x0;for(let i=0;i<mg.length;i++){const [a,b]=mg[i],w=(b-a)/tot*span;if(t<=b||i===mg.length-1)return x+Math.max(0,Math.min(w,(t-a)/tot*span));x+=w+gap}return x1};
  const Y=p=>y1-(y1-y0)*p,CA='#e0142a',CB='#13a897';
  const pts=S.ser.map(s=>[X(s.t),Y(s.p)]),line=pts.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area=`${line} L${pts.at(-1)[0].toFixed(1)},${Y(.5)} L${pts[0][0].toFixed(1)},${Y(.5)} Z`,id='wpc'+(WPN++);
  let s=`<defs><clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${Y(.5)}"/></clipPath><clipPath id="${id}b"><rect x="0" y="${Y(.5)}" width="${W}" height="${H}"/></clipPath></defs>`;
  s+=`<rect x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" style="fill:var(--line,#dde0e6);opacity:.25"/>`;
  [.25,.75].forEach(p=>s+=`<line x1="${x0}" x2="${x1}" y1="${Y(p)}" y2="${Y(p)}" style="stroke:var(--mute);stroke-opacity:.18"/>`);
  s+=`<path d="${area}" clip-path="url(#${id}a)" style="fill:${CA};fill-opacity:.22"/><path d="${area}" clip-path="url(#${id}b)" style="fill:${CB};fill-opacity:.25"/>`;
  s+=`<line x1="${x0}" x2="${x1}" y1="${Y(.5)}" y2="${Y(.5)}" style="stroke:var(--mute);stroke-opacity:.5;stroke-dasharray:3 3"/>`;
  s+=`<path d="${line}" style="fill:none;stroke:var(--ink);stroke-width:1.6;stroke-linejoin:round"/>`;
  // Tagesblöcke
  mg.forEach(([a,b],i)=>{const xa=X(a),xb=X(b),d=new Date(a).toLocaleDateString(LOC(),{weekday:'short'}),h=new Date(a).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'});
    if(i)s+=`<line x1="${xa-gap/2}" x2="${xa-gap/2}" y1="${y0}" y2="${y1}" style="stroke:var(--card,#fff);stroke-width:${gap}"/>`;
    s+=`<text x="${(xa+xb)/2}" y="${H-4}" text-anchor="middle" style="fill:var(--mute);font:700 9px var(--fbody)">${esc(d)} ${esc(h)}</text>`});
  s+=`<text x="${x0}" y="${y0-7}" style="fill:${CA};font:800 10px var(--fbody)">▲ ${esc(nm(g.A.t))}</text><text x="${x0}" y="${y1+14}" style="fill:${CB};font:800 10px var(--fbody)">▼ ${esc(nm(g.B.t))}</text><text x="${x1}" y="${y0-7}" text-anchor="end" style="fill:var(--mute);font:700 9px var(--fbody)">${L('Siegchance','win chance')} 100 %</text><text x="${x1}" y="${Y(.5)-3}" text-anchor="end" style="fill:var(--mute);font:700 8.5px var(--fbody)">50 %</text>`;
  // große Ereignisse: antippbar
  S.big.forEach((b,i)=>{const x=X(b.t),y=Y(b.y),c=b.si===0?CA:CB,txt=`${new Date(b.t).toLocaleDateString(LOC(),{weekday:'short'})} ${new Date(b.t).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'})} · ${b.l} · ${b.who}: ${b.c||''} (${b.v>0?'+':''}${f1(b.v)}) · ${L('Siegchance','win chance')} ${esc(nm(g.A.t))} ${Math.round(b.from*100)} → ${Math.round(b.to*100)} %`;
    s+=`<g data-wpe="${esc(txt)}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="5.5" style="fill:${c};stroke:var(--card,#fff);stroke-width:1.6"/><text x="${x}" y="${y+3}" text-anchor="middle" style="fill:#fff;font:800 7px var(--fnum);pointer-events:none">${i+1}</text><circle cx="${x}" cy="${y}" r="14" style="fill:transparent"/></g>`});
  const last=S.ser.at(-1);s+=`<circle cx="${X(last.t)}" cy="${Y(last.p)}" r="3" style="fill:var(--ink)"/>`;
  const note=S.miss&&S.miss.length?` · ${L('ohne Daten','no data')}: ${S.miss.join(', ')}`:'';
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(L('Siegchance im Verlauf','Win chance over time'))}">${s}</svg><p class="wpinfo">${S.big.length?L(`${S.big.length} Wendepunkte antippen`,`Tap the ${S.big.length} turning points`):L('Keine großen Wendepunkte','No big turning points')}${note}</p>`}

addEventListener('click',e=>{if(!BETA)return;const ev=e.target.closest&&e.target.closest('[data-wpe]');
  if(ev){const pnl=ev.closest('.wpv'),inf=pnl&&pnl.querySelector('.wpinfo');if(inf)inf.textContent=ev.dataset.wpe;e.stopPropagation();e.preventDefault();return}
  const ln=e.target.closest&&e.target.closest('.wpl[data-wpx]');if(!ln||e.target.closest('.uxgl'))return;e.preventDefault();e.stopPropagation();
  const k=ln.dataset.wpx,g=WPG[k];if(!g)return;const open=!WPX.has(k);if(open)WPX.add(k);else WPX.delete(k);ln.classList.toggle('open',open);
  let pnl=ln.parentNode.querySelector(`.wpv[data-wpv="${CSS.escape(k)}"]`);
  if(!open){if(pnl){pnl.classList.add('shut');setTimeout(()=>pnl.remove(),260)}return}
  if(!pnl){ln.insertAdjacentHTML('afterend',wpPanel(g));pnl=ln.nextElementSibling}
  if(!WPS[k]||(!WPS[k].ok&&!WPS[k].busy)||(WPS[k].ok&&PROG&&LIVEW())){WPS[k]={busy:1};wpCompute(g).then(S=>{WPS[k]=S},er=>{console.warn(er);WPS[k]={err:String(er&&er.message||er)}}).then(()=>{document.querySelectorAll(`.wpv[data-wpv="${CSS.escape(k)}"]`).forEach(p=>p.outerHTML=wpPanel(g))})}},true);
