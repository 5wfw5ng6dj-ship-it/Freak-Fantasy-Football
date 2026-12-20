// Neue Bedienung aus dem UX-Audit: UX2 setzt der Loader der App (immer an); BETA = Testumgebung unter /beta/, speichert nichts
var UX2=document.documentElement.classList.contains("ux2")||/[?&]ux2=1/.test(location.search);if(UX2)document.documentElement.classList.add("ux2");
// Beta II (/beta2/): neue Grafiken (Drive-Chart, Duell-Matrix); Stile und Skript-Teil nur in dieser Variante (site/build.mjs ux3)
var UX3=document.documentElement.classList.contains("ux3"),UX3MX=0,UX3R=null,UX3OP=null;
var BETA=document.documentElement.classList.contains("ffl-beta");
var STW={pu:.5,fd:1};
function normK(s){if(!s||!s.fgm)return s;const o=Object.assign({},s);if(o.fgm_yds_over_30==null)o.fgm_yds_over_30=4.5*(o.fgm_30_39||0)+14.5*(o.fgm_40_49||0)+24*(o.fgm_50p||0);if(o.fgmiss_50p&&!o.fgmiss_50_59&&!o.fgmiss_60p)o.fgmiss_50_59=o.fgmiss_50p;return o}
function normPrj(P){if(!P||P.__n)return P;const o={};for(const k in P)o[k]=normK(P[k]);Object.defineProperty(o,'__n',{value:1});return o}
function stopW(D){STW=(D&&D.stw)||{pu:.5,fd:1};const fx=sd=>{if(sd&&sd.pu!=null)sd.st=Math.round((STW.pu*(sd.pu||0)+STW.fd*(sd.fd||0))*100)/100};for(const ws of D.weeks||[])for(const g of ws)g.forEach(fx);if(D.next)for(const g of D.next.games||[])g.forEach(fx);for(const f of D.fut||[])for(const g of f.games||[])g.forEach(fx)}
var stf=v=>Math.abs(v-Math.round(v))<1e-9?cnt(v):f1(v);

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let LANG='de';const L=(de,en)=>LANG==='en'?en:de;const LOC=()=>LANG==='en'?'en-US':'de-DE';
const f1=v=>(Math.round(v*100)/100).toLocaleString(LOC(),{minimumFractionDigits:2,maximumFractionDigits:2});
// Duelle: [Offense-Gruppe(n), IDP-Gruppe(n) ('' = punktet direkt), Label O, Label D]. Ligen mit wenigen IDP-Plätzen spielen 2 oder 1 Duell.
const DUELMODES={3:[['QB','DL','QB','DL'],['RBTE','LB','RB+TE','LB'],['WR','DB','WR','DB']],2:[['QB','','QB','–'],['RBTE','DL+LB','RB+TE','DL+LB'],['WR','DB','WR','DB']],1:[['QB','','QB','–'],['RBTE+WR','DL+LB+DB','RB+TE+WR','IDP']]};
let PAIR=DUELMODES[3];const SPAIR=()=>PAIR.filter(p=>p[1]),NS=()=>SPAIR().length,inG=(g,c)=>g===c||c.split('+').includes(g);
function setDuels(m){PAIR=DUELMODES[m]||DUELMODES[3]}
/* ---------- Playoffs nach den Liga-Einstellungen ---------- */
/** Zahl der Playoff-Teams (0 = Liga ohne Playoffs) */
const PON=()=>D&&D.playoffTeams!=null?D.playoffTeams:8;
/** Zahl der Divisionen (0 = keine) */
const NDIV=()=>{const s=new Set(Object.values(T||{}).map(t=>t.div).filter(x=>x!=null));return s.size>1?s.size:0};
/** Paarungen der ersten Runde nach Setzliste; null = Freilos */
function brPairs(n){let S=1;while(S<n)S*=2;const o=brOrder(S),p=[];for(let i=0;i<S;i+=2)p.push([o[i]<=n?o[i]:null,o[i+1]<=n?o[i+1]:null]);return p}
/** Regeltext Setzliste und erste Runde */
function poRule(){const n=PON(),nd=NDIV();
  if(!n)return L('Diese Liga spielt ohne Playoffs: Meister ist, wer nach der regulären Saison vorne steht. Rangfolge: Siege, dann Duell-Punkte.','This league has no playoffs: the champion is the team on top after the regular season. Ranking: wins, then duel points.');
  const pr=brPairs(n),g=pr.filter(p=>p[0]&&p[1]),by=pr.map(p=>p[0]&&!p[1]?p[0]:!p[0]&&p[1]?p[1]:null).filter(x=>x).sort((a,b)=>a-b);
  const lst=(a,u)=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' '+u+' '+a[a.length-1];
  const seedTxt=nd&&nd<n?L(`Die ${nd} Divisionssieger sind auf Platz 1–${nd} gesetzt, dahinter folgen die ${n-nd} besten übrigen Teams.`,`The ${nd} division winners are seeded 1–${nd}, followed by the ${n-nd} best remaining teams.`):'';
  const c=D.poCfg||{type:0,seed:0,round:0},rest=Object.keys(T||{}).length-n,lbN=Math.min(8,Math.max(0,rest));
  const extra=L(` Turnierbaum, Freilose und Platzierungsspiele wie bei Sleeper eingestellt${c.seed===1?', mit Neusetzen nach jeder Runde':''}${c.round===1?', Finale über 2 Wochen':c.round===2?', jede Runde über 2 Wochen':''}.${lbN>1?` Die ${lbN} schlechtesten Teams spielen ${c.type===1?'eine Trostrunde (der Sieger kommt weiter)':'den Toilet Bowl (der Verlierer kommt weiter und wird Letzter)'}.`:''} Nur die Besetzung richtet sich nach der Freak-Tabelle.`,
    ` Bracket, byes and placement games as set on Sleeper${c.seed===1?', reseeded after every round':''}${c.round===1?', two-week final':c.round===2?', every round over two weeks':''}.${lbN>1?` The ${lbN} worst teams play ${c.type===1?'a consolation bracket (the winner advances)':'the toilet bowl (the loser advances and finishes last)'}.`:''} Only who fills each seat follows the Freak standings.`);
  return L(`${n} Teams erreichen die Playoffs. ${seedTxt} Rangfolge: Siege, dann Duell-Punkte. Runde 1: ${g.map(([a,b])=>`#${a} gegen #${b}`).join(', ')}${by.length?`; Freilos für ${lst(by.map(x=>'#'+x),'und')}`:''}.${extra}`,
    `${n} teams make the playoffs. ${seedTxt} Ranking: wins, then duel points. Round 1: ${g.map(([a,b])=>`#${a} vs #${b}`).join(', ')}${by.length?`; bye for ${lst(by.map(x=>'#'+x),'and')}`:''}.${extra}`).replace(/  +/g,' ')}
