function rulesFold(h){return h.replace(/<div class="card"><h3>([\s\S]*?)<\/h3>([\s\S]*?)<\/div>(?=\s*(?:<div class="card">|<\/div>))/g,(m,t,b)=>`<details class="card rfold"><summary><h3>${t}</h3></summary>${b}</details>`)}
/** Freak-Regeln mit den eigenen Werten der Liga (vom Kommissar bei der Einrichtung festgelegt) */
function FRV(){const a=(D&&D.scoringOverride&&D.scoringOverride.all)||{},has=k=>a[k]!=null;
  return {a,own:!!(D&&D.scoringOverride),fd:[0,.5,1].includes(a.rush_fd)?a.rush_fd:.5,fum:has('fum')?a.fum:0,pint:has('pass_int')?a.pass_int:-2,psack:has('pass_sack')?a.pass_sack:0,pinc:has('pass_inc')?a.pass_inc:0,
    fg:Object.keys(a).some(k=>/^fg/.test(k)),td6:!has('def_td')&&!has('st_td')&&!has('idp_def_td'),pr:has('pr_yd')?a.pr_yd:.1,bpw:(D&&D.bpw)||Object.fromEntries(BPL.map(([k,,v])=>[k,v]))}}
const fN=v=>scNum(v),PkD=v=>(+v===1||+v===-1)?`${fN(v)} Punkt`:`${fN(v)} Punkte`,PkE=v=>(+v===1||+v===-1)?`${fN(v)} point`:`${fN(v)} points`;
function scNum(v){return (+v).toLocaleString(LOC(),{maximumFractionDigits:3})}
function vScoring(){
  if(!LM||!LM.SC){if(!vScoring.ld){vScoring.ld=1;fetch('live_meta.json',{cache:'no-store'}).then(r=>r.json()).then(j=>{if(!LM)LM=j;render()}).catch(()=>{})}return `<h2>Scoring</h2><p class="lead">${L('Lade Scoring-Regeln …','Loading scoring rules …')}</p>`}
  const F=FRV(),SC=LM.SC,SK=Object.assign({},SC,{fum:F.fum,rush_fd:F.fd,rec_fd:F.fd,pass_fd:F.a.pass_fd??0}),QB=Object.assign({},SK,{pass_sack:F.psack,pass_inc:F.pinc,pass_int:F.pint});
  const ORD=Object.keys(SL),oi=k=>{const i=ORD.indexOf(k);return i<0?999:i};const pick=(sc,re,ex)=>Object.keys(sc).filter(k=>sc[k]&&re.test(k)&&!(ex&&ex.test(k))&&!/^(pts_allow|yds_allow|def_|st_|sack$|int$|ff$|fum_rec$|safe$|blk_kick$)/.test(k)).sort((a,b)=>oi(a)-oi(b));
  const row=(k,v,lab)=>`<li><span>${esc(lab||slab(k))}</span><b>= ${scNum(v)}</b></li>`;
  const grp=(t,items,note)=>`<details class="card rfold"><summary><h3>${t}</h3></summary><ul class="bpl scl">${items.join('')}</ul>${note?`<p class="orig">${note}</p>`:''}</details>`;
  const off=/^(pass_|rush_|rec|fum|bonus_(pass|rush|rec)|kr_yd|pr_yd)/;
  const qb=pick(QB,off,/^rec|bonus_rec|kr_yd|pr_yd/).map(k=>row(k,QB[k]));
  const sk=pick(SK,off,/^pass_|bonus_pass/).map(k=>row(k,SK[k]));
  const kk=F.fg?pick(SC,/^(fg|xp)/).map(k=>row(k,SC[k])):[row('fgm',3,L('Field Goal bis 30 Yards','Field goal up to 30 yards')),row('fgm_yds_over_30',.2,L('je Yard über 30 (Bonus)','per yard beyond 30 (bonus)')),row('fgmiss',-3,L('FG verschossen aus 50 Yards','Missed FG from 50 yards')),row('fgmiss_x',.1,L('Fehlschuss je Yard weiter: weniger Abzug','Miss, per yard farther: smaller deduction')),row('fgmiss_y',-.1,L('Fehlschuss je Yard näher: mehr Abzug','Miss, per yard closer: larger deduction'))].concat(pick(SC,/^(xpm|xpmiss)$/).map(k=>row(k,SC[k])));
  const idp=pick(SC,/^(idp_|bonus_tkl|bonus_sack)/).map(k=>row(k,SC[k]));
  const tst=Object.entries(F.bpw).filter(([,v])=>v).map(([k,v])=>{const b=BPL.find(x=>x[0]===k);return row(k,v,b?bl(b[1]):slab(k))});
  const pen=[row('penalty_yd',.1,L('Penalty Yards (je Yard, Abzug)','Penalty yards (per yard, deduction)')),row('penalty_k',.5,L('Kicker-Strafe ohne Yards (pauschal, Abzug)','Kicker penalty without yards (flat, deduction)'))];
  return `<div class="rules"><h2>Scoring</h2><p class="lead">${L('Alle Scoring-Regeln der Liga nach Positionen. Werte pro Einheit (z. B. pro Yard oder pro Tackle). Für die Offense gilt das angepasste Duell-Scoring.','All league scoring rules by position. Values per unit (e.g. per yard or per tackle). Offense uses the adjusted duel scoring.')}</p><div class="grid">
  ${grp('Quarterback',qb,L(`Sack ${fN(F.psack)}, unvollständiger Pass ${fN(F.pinc)}, geworfene Interception ${fN(F.pint)}, Fumble ${fN(F.fum)} (verlorener Fumble wie bei Sleeper).`,`Sack ${fN(F.psack)}, incompletion ${fN(F.pinc)}, interception thrown ${fN(F.pint)}, fumble ${fN(F.fum)} (fumble lost as on Sleeper).`))}
  ${grp('Running Back · Tight End · Wide Receiver',sk,L(`Jedes erlaufene oder erfangene First Down bringt ${fN(F.fd)}. Fumble ${fN(F.fum)} (verlorener Fumble wie bei Sleeper).`,`Each rushing or receiving first down is worth ${fN(F.fd)}. Fumble ${fN(F.fum)} (fumble lost as on Sleeper).`))}
  ${grp('Kicker',kk,F.fg?L('Eigene Kicker-Werte der Liga statt der Freak-Distanz-Regel.','The league\'s own kicker values instead of the Freak distance rule.'):'')}
  ${grp('IDP · DL, LB, DB',idp,LM.scoringOverride?L('Ligaeigenes Scoring, beim Einrichten vom Kommissar festgelegt: Einzelne Werte weichen vom Sleeper-Scoring der Liga ab. Fair ist ein Duell, wenn die IDP-Seite im Schnitt rund 95 % der Punkte der Offense-Seite holt.','League scoring set by the commissioner at setup: some values differ from the league’s Sleeper scoring. A duel is fair when the IDP side scores about 95 % of the offense side\'s points on average.'):'')}
  ${['DL','LB','DB'].filter(g=>LM.scoringOverride&&LM.scoringOverride[g]&&Object.keys(LM.scoringOverride[g]).length).map(g=>grp(`IDP · ${g} – ${L('abweichend','different')}`,Object.keys(LM.scoringOverride[g]).map(k=>row(k,LM.scoringOverride[g][k])),L(`Diese Werte gelten nur für ${g}-Spieler, alle anderen Stats wie oben.`,`These values apply to ${g} players only, all other stats as above.`))).join('')}
  ${grp(L('Team-Defense · Turnover &amp; ST','Team defense · Turnover &amp; ST'),tst,(D&&D.bpw?L('Werte der Liga, direkt auf den Score, ohne Duell.','League values, straight onto the score, no duel.'):L('Zugelassene Punkte, Yards und Team-Sacks zählen nicht – das Stoppen läuft über die IDP-Duelle.','Points and yards allowed and team sacks do not count – stopping drives is handled by the IDP duels.')))}
  ${grp(L('Stopps gegen den Kicker-Boden','Stops against the kicker floor'),[row('pu',-STW.pu,L('Erzwungener Punt (Team-Defense)','Forced punt (team defense)')),row('fd',-STW.fd,L('Gestoppter 4th Down (Team-Defense)','4th-down stop (team defense)'))],L(`Abzug vom Kicker des Gegners über alle Duelle zusammen, Floor = max(0; (K − Stopps) / ${NS()}).`,`Deducted from the opposing kicker across all duels combined, floor = max(0; (K − stops) / ${NS()}).`))}
  ${grp(L('Strafen (alle Positionen)','Penalties (all positions)'),pen)}
  </div></div>`}
function vRegeln(){
  const n=PON();
  return `<div class="rules"><h2>So wird gespielt</h2>
  <p class="lead">Die Idee: Ein Fantasy-Matchup soll sich anfühlen wie ein echtes Spiel. Deine Offense punktet nicht einfach für sich, sondern muss an der gegnerischen Defense vorbeikommen. Nur was sie mehr leistet als die Spieler, die ihr gegenüberstehen, landet auf dem Scoreboard.</p>
  <div class="grid">
  <div class="card"><h3>${NS()===1?'Das Duell':`Die ${NW(NS())} Duelle`}</h3>
   <p>${NS()===3?'Jedes Team greift in drei Duellen an: Der Quarterback spielt gegen die gegnerische Defensive Line, Running Backs und Tight Ends spielen gegen die Linebacker, und die Wide Receiver spielen gegen die Defensive Backs.':'Diese Liga spielt mit einem Duell: Running Backs, Tight Ends und Wide Receiver zusammen gegen alle IDP-Spieler des Gegners. Der Quarterback punktet direkt, mit vollen Punkten und OL-Boost.'}</p>
   <p>In jedem Duell werden die Punkte deiner Offense-Spieler mit den Punkten der gegnerischen IDP-Spieler verglichen. Hat deine Offense mehr, zählt nur der Vorsprung. Hat die Defense mindestens genauso viele Punkte, ist der Drive gestoppt. Ihr Vorsprung verfällt; eigene Punkte bekommt sie dafür nicht.</p>
   <p>Fair ist ein Duell, wenn die IDP-Seite im Schnitt rund 95 % der Punkte der Offense-Seite holt. Die Zahl der Duelle und das Scoring legt der Kommissar beim Einrichten der Liga fest; die App schlägt dafür faire Werte vor.</p></div>
  <div class="card"><h3>Gestoppte Drives und der Kicker</h3>
   <p>Wird ein Drive gestoppt, darf dein Kicker ein Field Goal versuchen: ${NS()===1?'Im Duell bekommst du seine vollen Punkte.':'Pro Duell bekommst du ein Drittel seiner Punkte.'} Das ist zugleich der Mindestwert jedes Duells. Ein knapp gewonnenes Duell bringt also nie weniger als ein verlorenes.</p>
   <p>Eine starke gegnerische Defense kann dieses Field Goal verhindern und einen Punt erzwingen. Jeder erzwungene Punt ihrer Team-Defense nimmt deinem Kicker ${NS()===1?'':`über alle ${NW(NS())} Duelle zusammen `}${PkD(STW.pu)} weg, jeder gestoppte vierte Versuch ${PkD(STW.fd)}. Unter null fällt der Wert nie.</p></div>
  <div class="card"><h3>Turnover &amp; ST der Team-Defense</h3>
   <p>Deine eigene Team-Defense punktet direkt, ohne Duell${D&&D.bpw?' – mit den Werten, die der Kommissar für die Liga festgelegt hat (siehe Scoring).':': für Spielzüge, die im echten Spiel Punkte oder Ballbesitz bringen: Interceptions, eroberte und erzwungene Fumbles, Safeties, geblockte Kicks sowie Touchdowns von Defense und Special Teams.'}</p>
   ${D&&D.bpw?'':'<p>Zugelassene Punkte, Yards und Sacks der Team-Defense zählen hier nicht, weil das Stoppen von Drives schon über die IDP-Duelle abgebildet ist.</p>'}</div>
  <div class="card"><h3>Wer in welchem Duell spielt</h3>
   <p>Wer auf einem festen Slot steht, spielt in dem Duell dieses Slots. Ein Linebacker, den du auf einen DL-Platz stellst, zählt also als Defensive Line.</p>
   <p>Flex-Spieler in der Offense zählen nach ihrer Offense-Position. Im IDP-Flex entscheidet die Hauptposition, die Sleeper für den Spieler angibt.</p></div>
  <div class="card"><h3>Angepasstes Scoring der Offense</h3>
   <p>Damit dasselbe Ereignis nicht doppelt zählt, wird der Quarterback für Sacks und unvollständige Pässe nicht bestraft – diese Spielzüge werden bereits der Defense gutgeschrieben. Eine geworfene Interception zählt ${PkD(FRV().pint)}.</p>
   <p>Ein Fumble kostet nur dann Punkte, wenn der Ball verloren geht. Dafür bringt jedes erlaufene oder erfangene First Down ${PkD(FRV().fd)}, weil Raumgewinn im echten Spiel genau das ist, was eine Offense gegen eine Defense erreichen will. IDP und alles andere zählen wie in der Liga, mit den Ausnahmen unten.${FRV().own?' Wo der Kommissar beim Einrichten eigene Werte festgelegt hat, gelten diese – alle Werte stehen unter Scoring.':''}</p></div>
  <div class="card"><h3>Eigene Scoring-Regeln</h3>
    ${FRV().fg?'<p>Für den Kicker gelten die eigenen Werte der Liga (siehe Scoring).</p>':`<p>Jedes getroffene Field Goal bringt 3 Punkte bis 30 Yards. Für jedes Yard darüber kommen 0,2 Punkte hinzu: ein 45-Yarder bringt 6, ein 55-Yarder 8 Punkte.</p>
    <p>Ein verschossenes Field Goal aus 50 Yards kostet 3 Punkte. Je Yard weiter wird 0,1 weniger abgezogen, je Yard näher 0,1 mehr: aus 40 Yards kostet ein Fehlschuss 4, aus 30 Yards 5 Punkte. Die exakte Distanz jedes Fehlschusses kommt aus den Spielerstatistiken von nflverse. Nur solange nflverse eine Woche noch nicht veröffentlicht hat, etwa während eines laufenden Spieltags, rechnen wir mit der Mitte des Sleeper-Bereichs (zum Beispiel 45 Yards für 40–49).</p>`}
    <p>${FRV().td6?'Defense-Touchdowns und Special-Teams-Touchdowns zählen je 6 Punkte':'Defense- und Special-Teams-Touchdowns zählen nach den Werten der Liga'}, Punt-Return-Yards ${PkD(FRV().pr)} pro Yard.</p></div>
  <div class="card"><h3>Offensive Line</h3>
   <p>Jedes Team bekommt automatisch die Line des NFL-Teams, für das sein aufgestellter Quarterback spielt. Eine eigene OL-Wahl gibt es nicht. Aus deren Spiel entstehen zwei Noten von 0 bis 100. 50 ist ein fester Referenzwert: das durchschnittliche Team-Spiel der Saison bis Woche 12. Die Note hängt also nur von der eigenen Leistung ab, nicht davon, wie die anderen Lines in derselben Woche gespielt haben. Die Pass-Protection-Note misst, wie viel Druck der Quarterback bekam (Sacks und QB-Hits pro Dropback). Die Run-Block-Note misst zu gleichen Teilen, wie oft Läufe hinter der Line Raum verloren haben und wie viele Yards vor dem ersten Kontakt möglich waren.</p>
   <p>Aus jeder Note wird ein Faktor zwischen 0,80 und 1,20, ein Durchschnittswert liegt bei etwa 1,05. Penalty Yards der Linemen ziehen 0,001 pro Yard ab. Der Pass-Faktor vergrößert nur die positiven Passing-Punkte deines Quarterbacks, der Run-Faktor nur die positiven Rushing-Punkte von Quarterback, Running Backs und Tight Ends. Receiver und alle Minuspunkte bleiben unberührt. Steht kein Quarterback auf dem Feld, bleiben beide Faktoren bei 1,00.</p></div>
  <div class="card"><h3>Strafen</h3>
   <p>Jede Flagge trifft den bestraften Spieler mit 0,1 Punkten pro Penalty Yard, auf jeder Position. Kicker-Strafen ohne Yards, etwa ein Kickoff ins Aus, kosten pauschal 0,5 Punkte. Die Team-Defense bekommt keinen Strafabzug, weil die Flaggen schon bei den einzelnen Spielern zählen.</p></div>
  <div class="card"><h3>Gleichstand, Divisionen und Playoffs</h3>
   <p>Enden beide Teams punktgleich, gewinnt das Team, dessen Offense insgesamt mehr Punkte gesammelt hat, ohne Abzug durch die gegnerische Defense.</p>
   <p>Die Tabelle wird nach Siegen sortiert, bei gleicher Bilanz entscheiden die Duell-Punkte. ${poRule()}</p></div>
  </div></div>`;
}
function vRulesEN(){
  const n=PON();
  return `<div class="rules"><h2>How it works</h2>
  <p class="lead">The idea: a fantasy matchup should feel like a real game. Your offense does not just score on its own, it has to get past the opposing defense. Only what it produces beyond the players lined up against it goes on the scoreboard.</p>
  <div class="grid">
  <div class="card"><h3>${NS()===1?'The duel':`The ${NW(NS())} duels`}</h3>
   <p>${NS()===3?'Every team attacks in three duels: the quarterback plays against the opposing defensive line, running backs and tight ends play against the linebackers, and the wide receivers play against the defensive backs.':'This league plays with one duel: running backs, tight ends and wide receivers together against all opposing IDP players. The quarterback scores directly, with full points and OL boost.'}</p>
   <p>In each duel, the points of your offense players are compared with the points of the opposing IDP players. If your offense has more, only the margin counts. If the defense has at least as many points, the drive is stopped. Its margin is dropped; it earns no points of its own for it.</p>
   <p>A duel is fair when the IDP side scores about 95 % of the offense side's points on average. The commissioner sets the number of duels and the scoring when setting up the league; the app suggests fair values.</p></div>
  <div class="card"><h3>Stopped drives and the kicker</h3>
   <p>When a drive is stopped, your kicker may attempt a field goal: ${NS()===1?'in the duel you get his full points.':'per duel you get a third of his points.'} This is also the minimum value of every duel, so a narrowly won duel never earns less than a lost one.</p>
   <p>A strong opposing defense can prevent that field goal and force a punt. Every punt forced by its team defense takes ${PkE(STW.pu)} from your kicker${NS()===1?'':` across all ${NW(NS())} duels combined`}, every stop on fourth down ${PkE(STW.fd)}. The value never drops below zero.</p></div>
  <div class="card"><h3>Team defense big plays</h3>
   <p>Your own team defense scores directly, without a duel${D&&D.bpw?' – with the values the commissioner set for the league (see Scoring).':': for plays that bring points or possession in a real game: interceptions, recovered and forced fumbles, safeties, blocked kicks, and defensive and special teams touchdowns.'}</p>
   ${D&&D.bpw?'':'<p>Points allowed, yards and sacks of the team defense do not count here, because stopping drives is already covered by the IDP duels.</p>'}</div>
  <div class="card"><h3>Who plays in which duel</h3>
   <p>A player in a fixed slot plays in that slot's duel. A linebacker you put in a DL slot therefore counts as defensive line.</p>
   <p>Offensive flex players count by their offensive position. In the IDP flex, the primary position Sleeper lists for the player decides.</p></div>
  <div class="card"><h3>Adjusted offense scoring</h3>
   <p>So that the same event does not count twice, the quarterback is not penalized for sacks and incompletions; those plays are already credited to the defense. A thrown interception counts ${PkE(FRV().pint)}.</p>
   <p>A fumble only costs points if the ball is lost. In return, every rushing or receiving first down earns ${PkE(FRV().fd)}, because gaining ground is exactly what an offense wants to achieve against a defense in a real game. IDP and everything else score as in the league, with the exceptions below.${FRV().own?' Where the commissioner set custom values at setup, those apply – all values are listed under Scoring.':''}</p></div>
  <div class="card"><h3>Custom scoring rules</h3>
    ${FRV().fg?'<p>The league\'s own kicker values apply (see Scoring).</p>':`<p>Every made field goal is worth 3 points up to 30 yards. Each yard beyond adds 0.2 points: a 45-yarder earns 6, a 55-yarder 8 points.</p>
    <p>A missed field goal from 50 yards costs 3 points. Each yard farther deducts 0.1 less, each yard closer 0.1 more: a miss from 40 yards costs 4, from 30 yards 5 points. The exact distance of every miss comes from nflverse player stats. Only while nflverse has not yet published a week, for example during a live week, we use the middle of the Sleeper range (for example 45 yards for 40–49).</p>`}
    <p>${FRV().td6?'Defensive touchdowns and special teams touchdowns are worth 6 points each':'Defensive and special teams touchdowns score by the league\'s values'}, punt return yards ${PkE(FRV().pr)} per yard.</p></div>
  <div class="card"><h3>Offensive line</h3>
   <p>Every team automatically gets the line of the NFL team its starting quarterback plays for. There is no separate OL pick. Its game produces two grades from 0 to 100. 50 is a fixed reference: the average team game of the season through week 12. A grade therefore depends only on that line's own performance, not on how other lines played the same week. The pass protection grade measures how much pressure the quarterback faced (sacks and QB hits per dropback). The run block grade weighs equally how often runs lost ground behind the line and how many yards were possible before first contact.</p>
   <p>Each grade becomes a factor between 0.80 and 1.20; an average line is around 1.05. Linemen penalty yards subtract 0.001 per yard. The pass factor only increases your quarterback's positive passing points, the run factor only the positive rushing points of quarterback, running backs and tight ends. The boost counts as part of the offense in that duel. Receivers and all negative points are unaffected. Without a starting quarterback, both factors stay at 1.00.</p></div>
  <div class="card"><h3>Penalties</h3>
   <p>Every flag costs the penalized player 0.1 points per penalty yard, at every position. Kicker penalties without yards, such as a kickoff out of bounds, cost a flat 0.5 points. The team defense gets no penalty deduction, because the flags already count for the individual players.</p></div>
  <div class="card"><h3>Ties, divisions and playoffs</h3>
   <p>If both teams finish level, the team whose offense collected more points overall wins, without the deduction from the opposing defense.</p>
   <p>The standings are sorted by wins; with an equal record, duel points decide. ${poRule()}</p></div>
  </div></div>`;
}
let DB=null,OWNER=false,SAVEMSG='';