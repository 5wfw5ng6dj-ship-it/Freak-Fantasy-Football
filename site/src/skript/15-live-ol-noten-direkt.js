/* ---------- Live: OL-Noten direkt nach Spielende ---------- */
const OLREF={pm:0.145,ps:0.067,tm:0.089,ts:0.060,ym:2.41,ys:0.94,cs:0.80},olCurve=z=>50+50*Math.tanh((z+0.5)/1.1);
function liveOL(wk,STA,done){const pen={};for(const pid in (LM.ol||{})){const s=STA[pid];if(s&&s.penalty_yd){const t=LM.ol[pid];pen[t]=(pen[t]||0)+s.penalty_yd}}
  const out={};for(const g of LSCH){if(g.week!==wk||g.status!=='complete')continue;
    for(const [t,o] of [[g.home,g.away],[g.away,g.home]]){const a=STA['TEAM_'+t],b=STA['TEAM_'+o]||{};if(!a)continue;
      const sk=a.pass_sack||0,db=(a.pass_att||0)+sk,hit=b.qb_hit||0,ra=a.rush_att||0,tfl=a.rush_tkl_loss||0,ybc=(a.rush_yd||0)-(a.rush_yac||0);if(!db||!ra)continue;
      const press=(sk+0.75*Math.max(0,hit-sk))/db,zp=-(press-OLREF.pm)/OLREF.ps,zr=(0.5*(-(tfl/ra-OLREF.tm)/OLREF.ts)+0.5*((ybc/ra-OLREF.ym)/OLREF.ys))/OLREF.cs;
      const gp=olCurve(zp),gr=olCurve(zr),pn=pen[t]||0,cl=v=>Math.min(1.2,Math.max(0.8,Math.round((0.8+0.004*v-0.001*pn)*100)/100));
      out[t]={opp:o,db,sk,hit,ra,tfl,ybc,pen:pn,gp:Math.round(gp*10)/10,gr:Math.round(gr*10)/10,fp:cl(gp),fr:cl(gr),fin:1}}}
  return out}