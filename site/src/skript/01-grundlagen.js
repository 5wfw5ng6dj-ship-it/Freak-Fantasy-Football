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