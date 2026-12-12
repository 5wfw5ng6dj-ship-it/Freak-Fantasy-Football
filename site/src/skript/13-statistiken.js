/* ---------- Statistiken ---------- */
let SCH={},PSC=null,APC=null,RGC=null;
const SPOS=['QB','RB','WR','TE','K','DL','LB','DB'];
const SPN=()=>({QB:'QB',RB:'RB',WR:'WR',TE:'TE',K:'K',DL:'DL',LB:'LB',DB:'DB'});
const SPAGES=[['power',()=>L('Power-Ranking','Power ranking')],['matrix',()=>L('Jeder gegen jeden','All-play matrix')],['luck',()=>L('Spielplan-Glück','Schedule luck')],['awards',()=>L('Wochen-Awards','Weekly awards')],['regret',()=>L('Start/Sit-Effizienz','Start/sit efficiency')],['td',()=>L('Punkte-Herkunft','Points origin')],['allpro',()=>'All Pro'],['boom',()=>L('Boom/Bust','Boom/bust')],['luck2',()=>L('Glück vs. Erwartung','Luck vs. expectation')],['quad',()=>'Your Turn to Analyse'],['opp',()=>L('Volumen vs. Ertrag','Volume vs. output')],['trend',()=>L('Rollen-Trend','Role trend')],['press',()=>L('DL-Pressure-Index','DL pressure index')],['olcal',()=>L('OL-Kalender','OL schedule')]];
const so=()=>state.so||(state.so={pos:'WR',fw:D.weeks.length,fg:0,olk:'fp',qset:'WR',qx:'avg',qy:'sd'});
const myId=()=>(Object.values(T).find(t=>t.mgr===ME)||{}).id;
let OWNC=null;const owner=n=>{if(!OWNC){OWNC={};for(const k in ROS)for(const p of ROS[k])OWNC[p[0]]=+k}return OWNC[n]};
const short=s=>{s=String(s);const p=s.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/,'').split(' ');return p.length>1?p[0][0]+'. '+p.slice(1).join(' '):s};
function pseason(){if(PSC)return PSC;const m=new Map();
  const add=(n,pos,g,w,p)=>{let e=m.get(n);if(!e)m.set(n,e={n,pos,g,rp:RPOS(pos),w:{}});if(!e.w[w])e.w[w]=p};
  D.weeks.forEach((ws,i)=>{for(const gm of ws)for(const sd of gm)for(const p of sd.p)if(p[8]!=='ol')add(p[0],p[1],p[2],i+1,p)});
  for(const n in EX){const x=EX[n];for(const w in x.w)add(n,x.pos,x.g,+w,[n,x.pos,x.g,x.w[w][0],'BN','',1,x.w[w][1],'bn'])}
  for(const e of m.values()){const v=Object.values(e.w).map(p=>p[3]);e.gp=v.length;e.tot=v.reduce((a,b)=>a+b,0);e.avg=e.gp?e.tot/e.gp:0;e.sd=Math.sqrt(v.reduce((a,b)=>a+(b-e.avg)**2,0)/(e.gp||1));const s=[...v].sort((a,b)=>a-b);e.med=s.length?(s.length%2?s[(s.length-1)/2]:(s[s.length/2-1]+s[s.length/2])/2):0;e.max=s.length?s[s.length-1]:0;e.min=s.length?s[0]:0;e.boom=v.filter(x=>x>=Math.max(e.avg*1.5,1)).length;
    e.st={};for(const p of Object.values(e.w))for(const [k,v2] of p[7]||[])e.st[k]=(e.st[k]||0)+v2;e.age=(PINFO[e.n]||{}).age}
  return PSC=m}
function sides(wi){const o={};for(const g of R[wi]){o[g.A.t]=g.A;o[g.B.t]=g.B}return o}
function allplay(){if(APC)return APC;const ids=Object.keys(T).map(Number),M={},wk={};for(const a of ids){M[a]={};for(const b of ids)M[a][b]=0;wk[a]=[]}
  R.forEach((ws,wi)=>{const S=sides(wi);for(const a of ids){let beat=0;for(const b of ids){if(a===b||!S[a]||!S[b])continue;const x=attack(S[a],S[b]).total,y=attack(S[b],S[a]).total;if(x>y){M[a][b]++;beat++}else if(x===y)beat+=.5}wk[a].push(beat/(ids.length-1))}});
  const xw={};for(const a of ids)xw[a]=wk[a].reduce((s,v)=>s+v,0);return APC={M,xw,wk}}
let SLOTS=['QB','RB','WR','WR','TE','FLEX','REC_FLEX','K','DL','DL','DL','LB','LB','LB','DB','DB','DB','DB','IDP_FLEX'];
const ELIG={FLEX:['RB','WR','TE'],REC_FLEX:['WR','TE'],WRRB_FLEX:['RB','WR'],SUPER_FLEX:['QB','RB','WR','TE'],IDP_FLEX:['DL','LB','DB']};
// Kaderplätze der Liga (aus data.rp), Einzelpositionen auf Duellgruppen abgebildet
const slc=k=>SLOTS.filter(s=>s===k).length;
function setSlots(rp){if(rp&&rp.length)SLOTS=rp.filter(s=>s!=='DEF'&&s!=='BN').map(s=>({DE:'DL',DT:'DL',NT:'DL',ILB:'LB',OLB:'LB',CB:'DB',S:'DB',SS:'DB',FS:'DB'})[s]||s)}
function regret(){if(RGC)return RGC;const PS=pseason(),out={};
  for(const t of Object.keys(T).map(Number)){let act=0,opt=0;const wk=[];
    R.forEach((ws,wi)=>{const w=wi+1,S=sides(wi)[t];if(!S)return;const st=S.p.filter(p=>p[8]!=='ol');const a=st.reduce((s,p)=>s+p[3],0);
      const names=new Set(st.map(p=>p[0]));for(const p of ROS[t]||[])if(p[1]!=='DEF')names.add(p[0]);
      const pool=[...names].map(n=>{const e=PS.get(n);const p=e&&e.w[w];return{n,rp:e?e.rp:RPOS((st.find(x=>x[0]===n)||[])[1]||''),v:p?p[3]:0}}).sort((x,y)=>y.v-x.v);
      const used=new Set();let o=0;const fill=sl=>{const el=ELIG[sl]||[sl];const c=pool.find(x=>!used.has(x.n)&&el.includes(x.rp));if(c){used.add(c.n);o+=c.v}};
      SLOTS.filter(s=>!ELIG[s]).forEach(fill);SLOTS.filter(s=>ELIG[s]).forEach(fill);o=Math.max(o,a);act+=a;opt+=o;wk.push([w,a,o])});
    out[t]={act,opt,eff:opt?act/opt:1,lost:opt-act,wk}}
  return RGC=out}
function powerData(){const tm=teamMetrics(),ap=allplay(),rg=regret(),NW=D.weeks.length||1;
  const ids=tm.map(x=>x.id),by={};tm.forEach(x=>by[x.id]=x);
  const projOf=id=>{if(!RN)return null;const g=RN.find(g=>g.A.t===id||g.B.t===id);return g?(g.A.t===id?g.ra.total:g.rb.total):null};
  const rows=tm.map(x=>{const t=T[x.id],lg=t.log,l4=lg.slice(-4),n4=l4.length||1;
    return Object.assign({},x,{t,win:(t.W+t.T/2)/(lg.length||1)*100,form:l4.reduce((s,l)=>s+l.f,0)/n4,ap4:(ap.wk[x.id]||[]).slice(-4).reduce((s,v,_,a)=>s+v/a.length,0)*100,proj:projOf(x.id),opt:rg[x.id].opt/(lg.length||1),lostw:rg[x.id].lost/(lg.length||1)})});
  const z=(k,inv)=>{const v=rows.map(r=>r[k]).filter(v=>v!=null&&isFinite(v));const m=v.reduce((a,b)=>a+b,0)/v.length,sd=Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length)||1;rows.forEach(r=>r['z_'+k]=r[k]==null||!isFinite(r[k])?0:(inv?-1:1)*(r[k]-m)/sd)};
  ['ap','pf','form','ap4','o','win','proj','opt','age','luck','eff'].forEach(k=>z(k,k==='age'||k==='luck'));
  const PW=[['ap',.25],['pf',.15],['form',.15],['ap4',.10],['o',.10],['win',.15],['proj',.10]],PT=[['opt',.45],['age',.25],['luck',.15],['eff',.15]];
  const sc=(r,W)=>{let s=0,w=0;for(const [k,x] of W){s+=x*r['z_'+k];w+=x}return Math.max(1,Math.min(99,50+16*s/w))};
  rows.forEach(r=>{r.pw=sc(r,PW);r.pt=sc(r,PT)});
  rows.sort((a,b)=>b.pw-a.pw);rows.forEach((r,i)=>r.rk=i+1);
  const pr=rows.slice().sort((a,b)=>b.pt-a.pt);pr.forEach((r,i)=>r.prk=i+1);
  return {rows,PW,PT}}
function sPower(){const {rows}=powerData(),me=myId(),W=360,rh=21,lx=112,bx=lx,bw=146;let s='';
  s+=`<text x="4" y="10" style="fill:var(--mute);font:700 8px var(--fbody)">${L('Rang · Team','Rank · team')}</text><text x="${bx}" y="10" style="fill:var(--mute);font:700 8px var(--fbody)">${L('Power (Balken) · Potential (Raute)','Power (bar) · potential (diamond)')}</text><text x="${W-2}" y="10" text-anchor="end" style="fill:var(--mute);font:700 8px var(--fbody)">${L('vs. Tabelle','vs. table')}</text>`;
  rows.forEach((r,i)=>{const y=16+i*rh,mine=String(r.id)===String(me),d=r.t.seed-r.rk,pwx=bx+bw*r.pw/100,ptx=bx+bw*r.pt/100;
    const tip=`${r.rk}. ${r.l} · Power ${f1(r.pw)} · Potential ${f1(r.pt)} · ${L('Potential-Rang','potential rank')} ${r.prk} · ${L('Jeder-gegen-jeden','All-play')} ${f1(r.ap)} % · ${L('Duell-Punkte','duel pts')} ${f1(r.pf)}/W · ${L('Form (4 W)','form (4 wk)')} ${f1(r.form)} · ${L('Bilanz','record')} ${r.t.W}–${r.t.L} · Sleeper ${f1(r.o)}/W${r.proj!=null?` · ${L('Prognose','proj.')} ${f1(r.proj)}`:''} · ${L('Optimal-Aufstellung (Spielerpunkte)','optimal lineup (player pts)')} ${f1(r.opt)}/W · ${L('Effizienz','efficiency')} ${f1(r.eff)} % · ${L('Alter','age')} ${f1(r.age)} · ${L('Spielplan-Glück','schedule luck')} ${r.luck>=0?'+':''}${f1(r.luck)}`;
    if(i===(D.playoffTeams||8)-1)s+=`<line x1="4" x2="${W-4}" y1="${y+rh-2.5}" y2="${y+rh-2.5}" style="stroke:#e0142a;stroke-width:1;stroke-dasharray:3 3;opacity:.6"/>`;
    s+=`<g data-tip="${esc(tip)}" style="cursor:pointer"><rect x="0" y="${y-2}" width="${W}" height="${rh-2}" rx="4" style="fill:${mine?'rgba(224,20,42,.08)':'transparent'}"/>
    <text x="14" y="${y+11}" text-anchor="middle" style="fill:var(--ink);font:900 11px var(--fnum)">${r.rk}</text><text x="26" y="${y+11}" style="fill:var(--ink);font:${mine?800:600} 9.5px var(--fbody)">${esc(r.l.length>14?r.l.slice(0,13)+"…":r.l)}</text>
    <rect x="${bx}" y="${y+2}" width="${bw}" height="10" rx="3" style="fill:var(--line);opacity:.35"/><rect x="${bx}" y="${y+2}" width="${(pwx-bx).toFixed(1)}" height="10" rx="3" style="fill:#e0142a"/>
    <polygon points="${ptx.toFixed(1)},${y} ${(ptx+5).toFixed(1)},${y+7} ${ptx.toFixed(1)},${y+14} ${(ptx-5).toFixed(1)},${y+7}" style="fill:#13a897;stroke:#fff;stroke-width:1"/>
    <text x="${bx+bw+6}" y="${y+11}" style="fill:var(--ink);font:900 10.5px var(--fnum)">${Math.round(r.pw)}</text><text x="${bx+bw+26}" y="${y+11}" style="fill:#13a897;font:800 9.5px var(--fnum)">${Math.round(r.pt)}</text>
    <text x="${W-2}" y="${y+11}" text-anchor="end" style="fill:${d>0?'#13a897':d<0?'#e0142a':'var(--mute)'};font:800 9.5px var(--fnum)">${d>0?'▲'+d:d<0?'▼'+(-d):'='} · S${r.t.seed}</text></g>`});
  const top=rows[0],pot=rows.slice().sort((a,b)=>b.pt-a.pt)[0],gap=rows.filter(r=>r.prk+3<=r.rk).sort((a,b)=>(b.rk-b.prk)-(a.rk-a.prk))[0];
  const verdict=`<div class="pwv"><p><b>${L('Bestes Team','Best team')}: ${esc(top.l)}</b> · Power ${Math.round(top.pw)}. ${L(`Vorsprung auf Platz 2: ${f1(top.pw-rows[1].pw)} Punkte.`,`Lead over #2: ${f1(top.pw-rows[1].pw)} points.`)}</p><p><b>${L('Größtes Potential','Most potential')}: ${esc(pot.l)}</b> · Potential ${Math.round(pot.pt)}${pot.id!==top.id?L(` (Power-Rang ${pot.rk})`,` (power rank ${pot.rk})`):''}.</p>${gap?`<p><b>${L('Unter Wert','Undervalued')}: ${esc(gap.l)}</b> · ${L(`Power-Rang ${gap.rk}, Potential-Rang ${gap.prk}.`,`power rank ${gap.rk}, potential rank ${gap.prk}.`)}</p>`:''}</div>`;
  return `${verdict}<svg viewBox="0 0 ${W} ${16+rows.length*rh}" class="chart">${s}</svg><p class="orig stip" id="stip">${L('Zeile antippen für alle Werte.','Tap a row for all values.')}</p>`}
function teamMetrics(){const ap=allplay(),rg=regret(),out=[];
  for(const t of Object.values(T)){const n=t.log.length||1,lg=t.log;const og=lg.reduce((s,x)=>{const g=groups(x.me);return s+g.QB+g.RBTE+g.WR},0),dg=lg.reduce((s,x)=>{const g=groups(x.me);return s+g.DL+g.LB+g.DB},0);
    const ages=(ROS[t.id]||[]).filter(p=>p[3]);
    out.push({id:t.id,l:t.mgr,W:t.W,pf:t.PF/n,pa:t.PA/n,o:lg.reduce((s,x)=>s+x.me.o,0)/n,st:lg.reduce((s,x)=>s+x.me.st,0)/n,bp:lg.reduce((s,x)=>s+x.me.bp,0)/n,luck:t.W+t.T/2-ap.xw[t.id],ap:ap.xw[t.id]/n*100,eff:rg[t.id].eff*100,age:ages.reduce((s,p)=>s+p[3],0)/(ages.length||1),off:og/n,def:dg/n})}
  return out}
const TMET=()=>[['W',L('Siege','Wins')],['pf',L('Duell-Punkte für / Woche','Duel points for / wk')],['pa',L('Duell-Punkte gegen / Woche','Duel points against / wk')],['off',L('Offense-Punkte / Woche','Offense pts / wk')],['def',L('Defense-Punkte / Woche','Defense pts / wk')],['o',L('Sleeper-Punkte / Woche','Sleeper pts / wk')],['st',L('Stopps / Woche','Stops / wk')],['bp',L('Big Plays / Woche','Big plays / wk')],['luck',L('Spielplan-Glück (Siege)','Schedule luck (wins)')],['ap',L('Jeder-gegen-jeden-Quote %','All-play win %')],['eff',L('Start/Sit-Effizienz %','Start/sit efficiency %')],['age',L('Ø Kaderalter','Avg roster age')]];

const RAWL={off_snp:['Offense-Snaps','Offensive snaps'],def_snp:['Defense-Snaps','Defensive snaps'],st_snp:['Special-Teams-Snaps','Special teams snaps'],tm_off_snp:['Team-Offense-Snaps','Team offensive snaps'],tm_def_snp:['Team-Defense-Snaps','Team defensive snaps'],tm_st_snp:['Team-ST-Snaps','Team ST snaps'],off_pct:['Snap-Anteil Offense %','Offensive snap share %'],def_pct:['Snap-Anteil Defense %','Defensive snap share %'],
rec_tgt:['Targets','Targets'],rec_rz_tgt:['Redzone-Targets','Red zone targets'],rec_air_yd:['Air Yards (Receiving)','Air yards (receiving)'],rec_yar:['Yards after Catch','Yards after catch'],rec_drop:['Drops','Drops'],rec_ypr:['Yards pro Catch','Yards per catch'],rec_ypt:['Yards pro Target','Yards per target'],rec_lng:['Längster Catch','Longest catch'],
rush_att:['Carries','Carries'],rush_rz_att:['Redzone-Carries','Red zone carries'],rush_yac:['Yards nach Kontakt','Yards after contact'],rush_btkl:['Gebrochene Tackles','Broken tackles'],rush_ypa:['Yards pro Carry','Yards per carry'],rush_lng:['Längster Lauf','Longest run'],rush_tkl_loss:['Läufe mit Raumverlust','Runs for loss'],rush_tkl_loss_yd:['Yards Raumverlust','Yards lost'],
pass_att:['Pass-Versuche','Pass attempts'],pass_cmp:['Completions','Completions'],pass_inc:['Incompletions','Incompletions'],cmp_pct:['Completion-Quote %','Completion %'],pass_air_yd:['Air Yards (Passing)','Air yards (passing)'],pass_ypa:['Yards pro Versuch','Yards per attempt'],pass_ypc:['Yards pro Completion','Yards per completion'],pass_rtg:['Passer Rating','Passer rating'],pass_rz_att:['Redzone-Pässe','Red zone attempts'],pass_sack:['Sacks kassiert','Sacks taken'],pass_sack_yds:['Sack-Yards kassiert','Sack yards taken'],pass_lng:['Längster Pass','Longest pass'],
anytime_tds:['Touchdowns gesamt','Total touchdowns'],first_td:['Erster TD des Spiels','First TD of game'],gs:['Spiele in Startformation','Games started'],gms_active:['Aktive Spiele','Games active'],
fga:['FG-Versuche','FG attempts'],fgm:['FG getroffen','FG made'],fgm_pct:['FG-Quote %','FG %'],fgm_lng:['Längstes FG','Longest FG'],fgm_yds:['FG-Yards','FG yards'],xpa:['PAT-Versuche','PAT attempts'],kick_pts:['Kicker-Punkte (NFL)','Kicking points (NFL)'],
punts:['Punts','Punts'],punt_yds:['Punt-Yards','Punt yards'],punt_net_yd:['Netto-Punt-Yards','Net punt yards'],punt_in_20:['Punts in die 20','Punts inside 20'],
idp_tkl:['Tackles gesamt','Total tackles'],idp_sack_yd:['Sack-Yards','Sack yards'],idp_int_ret_yd:['INT-Return-Yards','INT return yards'],idp_fum_ret_yd:['Fumble-Return-Yards','Fumble return yards'],
kr:['Kick-Returns','Kick returns'],pr:['Punt-Returns','Punt returns'],kr_ypa:['Yards pro Kick-Return','Yards per kick return'],pr_ypa:['Yards pro Punt-Return','Yards per punt return'],
pts_std:['Sleeper-Punkte Standard','Sleeper points standard'],pts_half_ppr:['Sleeper-Punkte Half-PPR','Sleeper points half PPR'],pts_ppr:['Sleeper-Punkte PPR','Sleeper points PPR'],pts_idp:['Sleeper-Punkte IDP','Sleeper points IDP'],
h1_pass_yd:['Pass-Yards 1. Halbzeit','Pass yards 1st half'],h1_rush_yd:['Rush-Yards 1. Halbzeit','Rush yards 1st half'],h1_rec_yd:['Rec-Yards 1. Halbzeit','Rec yards 1st half'],q1_pass_yd:['Pass-Yards 1. Viertel','Pass yards 1st quarter'],q1_rush_yd:['Rush-Yards 1. Viertel','Rush yards 1st quarter'],q1_rec_yd:['Rec-Yards 1. Viertel','Rec yards 1st quarter']};
const rlab=k=>{const x=RAWL[k];if(x)return L(x[0],x[1]);const sl=slab(k);return sl&&sl!==k?sl:k};
function rawv(n,k){const r=RAW[n];if(!r)return null;const s=r.s;if(k==='off_pct')return s.tm_off_snp?100*(s.off_snp||0)/s.tm_off_snp:null;if(k==='def_pct')return s.tm_def_snp?100*(s.def_snp||0)/s.tm_def_snp:null;return (s[k]||0)/(r.g||1)}
function rawKeys(pos){const c={};for(const e of pseason().values())if(e.rp===pos&&RAW[e.n])for(const k in RAW[e.n].s)c[k]=(c[k]||0)+1;const ks=Object.keys(c).filter(k=>k!=='gp').sort((a,b)=>rlab(a).localeCompare(rlab(b)));if(c.off_snp)ks.unshift('off_pct');if(c.def_snp)ks.unshift('def_pct');return ks}
function pKeys(pos){const PS=pseason(),agg={};for(const e of PS.values())if(e.rp===pos)for(const p of Object.values(e.w))for(const [k,v,pt] of p[7]||[])if(!/^(bonus_|penalty)/.test(k))agg[k]=(agg[k]||0)+Math.abs(pt);return Object.entries(agg).sort((a,b)=>b[1]-a[1]).slice(0,10).map(x=>x[0])}
const PMETR=pos=>rawKeys(pos).map(k=>['r:'+k,rlab(k)+(k.endsWith('_pct')?'':' (Ø/'+L('Spiel','game')+')')]);
const PMET=pos=>[['avg',L('Ø Punkte','Avg points')],['med','Median'],['sd',L('Standardabw. σ','Std. dev. σ')],['max',L('Bestwert','Best week')],['min',L('Schwächste Woche','Lowest week')],['tot',L('Saisonpunkte','Season points')],['gp',L('Spiele','Games')],['boom',L('Boom-Wochen (≥150 % Ø)','Boom weeks (≥150% avg)')],['age',L('Alter','Age')],...pKeys(pos).map(k=>['s:'+k,'Ø '+slab(k)])];
const pmv=(e,k)=>k.startsWith('r:')?rawv(e.n,k.slice(2)):k.startsWith('s:')?(e.st[k.slice(2)]||0)/(e.gp||1):(e[k]??0);
function sel(key,opts,lab){const v=so()[key];return `<label class="ssel"><span>${lab}</span><select data-so="${key}">${opts.map(([k,l])=>`<option value="${esc(k)}" ${String(k)===String(v)?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`}
/* generic scatter */
function scat(pts,xl,yl,ql,fit){const W=360,H=300,m={l:40,r:12,t:14,b:36};if(!pts.length)return `<p class="orig">${L('Zu wenige Daten.','Not enough data.')}</p>`;
  const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),pad=(a,b)=>{const d=(b-a)||1;return [a-d*.08,b+d*.08]};const [x0,x1]=pad(Math.min(...xs),Math.max(...xs)),[y0,y1]=pad(Math.min(...ys),Math.max(...ys));
  const X=v=>m.l+(v-x0)/(x1-x0)*(W-m.l-m.r),Y=v=>H-m.b-(v-y0)/(y1-y0)*(H-m.t-m.b);const med=a=>{const s=[...a].sort((p,q)=>p-q);return s[Math.floor(s.length/2)]};const mx=med(xs),my=med(ys);
  const cid='zc'+(ZCN++);let s=`<defs><clipPath id="${cid}"><rect x="${m.l}" y="${m.t}" width="${W-m.l-m.r}" height="${H-m.t-m.b}"/></clipPath></defs><rect x="${m.l}" y="${m.t}" width="${W-m.l-m.r}" height="${H-m.t-m.b}" style="fill:none;stroke:var(--line)"/>`;
  if(ql){const q=[[X(mx),m.t,'start',ql[0]],[W-m.r,m.t,'end',ql[1]],[m.l,H-m.b,'start',ql[2]],[W-m.r,H-m.b,'end',ql[3]]];
    s+=`<g clip-path="url(#${cid})"><rect class="zq" x="${X(mx)}" y="${m.t}" width="${W-m.r-X(mx)}" height="${Y(my)-m.t}" style="fill:var(--acc);opacity:.06"/></g>`;
    q.forEach(([x,y,a,t],i)=>{s+=`<text x="${i%2?x-4:i===0?m.l+4:x+4}" y="${i<2?y+12:y-5}" text-anchor="${a}" style="fill:var(--mute);font:700 9px var(--fbody)">${esc(t)}</text>`})}
  s+=`<g class="zp" clip-path="url(#${cid})"><line class="zmx" x1="${X(mx)}" y1="${m.t}" x2="${X(mx)}" y2="${H-m.b}" style="stroke:var(--mute);stroke-dasharray:3 3"/><line class="zmy" x1="${m.l}" y1="${Y(my)}" x2="${W-m.r}" y2="${Y(my)}" style="stroke:var(--mute);stroke-dasharray:3 3"/>`;
  if(fit)s+=`<line class="zfit" data-a="${fit.a}" data-b="${fit.b}" x1="${X(x0)}" y1="${Y(fit.a+fit.b*x0)}" x2="${X(x1)}" y2="${Y(fit.a+fit.b*x1)}" style="stroke:var(--acc,#ff1a2e);stroke-width:1.5;opacity:.7"/>`;
  let ax='';[[x0,0],[x1,1]].forEach(([v,i])=>ax+=`<text class="ztk" data-i="${i}" x="${i?W-m.r:m.l}" y="${H-m.b+12}" text-anchor="${i?'end':'start'}" style="fill:var(--mute);font:600 9px var(--fnum)">${f1(v)}</text>`);
  [[y0,0],[y1,1]].forEach(([v,i])=>ax+=`<text class="ztk" data-i="${i+2}" x="${m.l-4}" y="${i?m.t+8:H-m.b}" text-anchor="end" style="fill:var(--mute);font:600 9px var(--fnum)">${f1(v)}</text>`);
  ax+=`<text x="${(m.l+W-m.r)/2}" y="${H-6}" text-anchor="middle" style="fill:var(--ink);font:700 10.5px var(--fbody)">${esc(xl)} →</text><text transform="translate(11 ${(m.t+H-m.b)/2}) rotate(-90)" text-anchor="middle" style="fill:var(--ink);font:700 10.5px var(--fbody)">${esc(yl)} →</text>`;
  const zx=Math.max(...xs.map(v=>Math.abs(v-mx)))||1,zy=Math.max(...ys.map(v=>Math.abs(v-my)))||1;const lab=new Set([...pts].sort((a,b)=>(Math.abs(b.x-mx)/zx+Math.abs(b.y-my)/zy)-(Math.abs(a.x-mx)/zx+Math.abs(a.y-my)/zy)).slice(0,0).concat(pts.filter(p=>p.me)));
  for(const p of [...pts].sort((a,b)=>(a.me?1:0)-(b.me?1:0))){const tip=`${p.l}: ${xl} ${f1(p.x)} · ${yl} ${f1(p.y)}${p.extra?' · '+p.extra:''}`;
    const zv=`data-vx="${p.x}" data-vy="${p.y}"`;s+=`<circle ${zv} cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.me?5:3.6}" data-tip="${esc(tip)}" data-sl="${esc(p.sl||p.l)}" data-lab="${lab.has(p)?1:0}" style="cursor:pointer;fill:${p.me?'var(--cme)':'var(--c2)'};opacity:${p.me?1:.7};stroke:var(--bg,#fff);stroke-width:.8"><title>${esc(tip)}</title></circle>`;
    s+=`<circle class="hit" ${zv} cx="${X(p.x)}" cy="${Y(p.y)}" r="11" data-tip="${esc(tip)}" data-sl="${esc(p.sl||p.l)}" data-lab="${lab.has(p)?1:0}" style="fill:transparent;cursor:pointer"/>`;
    if(lab.has(p))s+=`<text class="zl" ${zv} x="${X(p.x)>W-75?X(p.x)-6:X(p.x)+6}" y="${Y(p.y)+3}" text-anchor="${X(p.x)>W-75?'end':'start'}" style="fill:var(--ink);font:${p.me?800:600} 9px var(--fbody);pointer-events:none">${esc(p.sl||p.l)}</text>`}
  return `<div class="zwrap"><svg viewBox="0 0 ${W} ${H}" class="chart zsc" data-dom="${x0},${x1},${y0},${y1},${mx},${my}" data-m="${m.l},${m.r},${m.t},${m.b},${W},${H}" style="touch-action:pan-y">${s}</g>${ax}</svg><button class="zr" data-zr hidden>⟲ ${L('Ansicht zurücksetzen','Reset view')}</button></div><p class="orig stip" id="stip"></p><p class="orig hint">${L('Punkt antippen: Name erscheint am Punkt (nochmal tippen blendet ihn aus), Details hier. Mit zwei Fingern aufziehen zum Zoomen, dann mit einem Finger verschieben. Hervorgehoben = gewähltes Team (Standard: deins).','Tap a dot: its name appears next to it (tap again to hide), details here. Pinch to zoom, drag to pan. Highlighted = selected team (default: yours).')}</p>`}