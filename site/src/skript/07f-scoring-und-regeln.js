function rulesFold(h){return h.replace(/<div class="card"><h3>([\s\S]*?)<\/h3>([\s\S]*?)<\/div>(?=\s*(?:<div class="card">|<\/div>))/g,(m,t,b)=>`<details class="card rfold"><summary><h3>${t}</h3></summary>${b}</details>`)}
/** Freak-Regeln mit den eigenen Werten der Liga (vom Kommissar bei der Einrichtung festgelegt) */
function FRV(){const a=(D&&D.scoringOverride&&D.scoringOverride.all)||{},has=k=>a[k]!=null;
  return {a,own:!!(D&&D.scoringOverride),fd:Number.isFinite(a.rush_fd)&&a.rush_fd>=0&&a.rush_fd<=5?a.rush_fd:.5,fum:has('fum')?a.fum:0,pint:has('pass_int')?a.pass_int:-2,psack:has('pass_sack')?a.pass_sack:0,pinc:has('pass_inc')?a.pass_inc:0,
    fg:Object.keys(a).some(k=>/^fg/.test(k)),td6:!has('def_td')&&!has('st_td')&&!has('idp_def_td'),pr:has('pr_yd')?a.pr_yd:.1,bpw:(D&&D.bpw)||Object.fromEntries(BPL.map(([k,,v])=>[k,v]))}}
const fN=v=>scNum(v),PkD=v=>(+v===1||+v===-1)?`${fN(v)} Punkt`:`${fN(v)} Punkte`,PkE=v=>(+v===1||+v===-1)?`${fN(v)} point`:`${fN(v)} points`;
function scNum(v){return (+v).toLocaleString(LOC(),{maximumFractionDigits:3})}
/* Scoring-Seite mit Reitern wie im Fenster „Eigene Werte“ der Einrichtung (Kategorien wie app/web/scorefields.ts) */
const SFNAME={pass_yd:'Passing yards',pass_td:'Passing TD',pass_int:'Interception thrown',pass_2pt:'2-pt conversion (pass)',pass_att:'Pass attempt',pass_cmp:'Completion',pass_inc:'Incompletion',pass_sack:'Sacked',pass_fd:'Passing first down',pass_int_td:'Pick-six thrown',pass_cmp_40p:'Completion 40+ yds',pass_td_40p:'Passing TD 40+ yds (bonus)',pass_td_50p:'Passing TD 50+ yds (bonus)',bonus_pass_yd_300:'Bonus 300–399 passing yds',bonus_pass_yd_400:'Bonus 400+ passing yds',bonus_pass_cmp_25:'Bonus 25+ completions',bonus_fd_qb:'First down bonus QB',bonus_rush_td_qb:'Rushing TD bonus QB',
rush_yd:'Rushing yards',rush_td:'Rushing TD',rush_2pt:'2-pt conversion (rush)',rush_att:'Rush attempt',rush_fd:'Rushing first down',rush_40p:'Rush 40+ yds',rush_td_40p:'Rushing TD 40+ yds (bonus)',rush_td_50p:'Rushing TD 50+ yds (bonus)',bonus_rush_yd_100:'Bonus 100–199 rushing yds',bonus_rush_yd_200:'Bonus 200+ rushing yds',bonus_rush_att_20:'Bonus 20+ rush attempts',bonus_fd_rb:'First down bonus RB',bonus_rush_rec_yd_100:'Bonus 100–199 rush+rec yds',bonus_rush_rec_yd_200:'Bonus 200+ rush+rec yds',
rec:'Reception (PPR)',rec_yd:'Receiving yards',rec_td:'Receiving TD',rec_2pt:'2-pt conversion (rec)',rec_fd:'Receiving first down',rec_40p:'Reception 40+ yds',rec_td_40p:'Receiving TD 40+ yds (bonus)',rec_td_50p:'Receiving TD 50+ yds (bonus)',bonus_rec_rb:'PPR bonus RB',bonus_rec_te:'PPR bonus TE',bonus_rec_wr:'PPR bonus WR',bonus_fd_te:'First down bonus TE',bonus_fd_wr:'First down bonus WR',bonus_rec_yd_100:'Bonus 100–199 receiving yds',bonus_rec_yd_200:'Bonus 200+ receiving yds',
fum:'Fumble',fum_lost:'Fumble lost',fum_rec_td:'Fumble recovery TD',kr_yd:'Kick return yards',pr_yd:'Punt return yards',st_td:'Special teams TD',st_ff:'Special teams forced fumble',st_fum_rec:'Special teams fumble recovery',st_tkl_solo:'Special teams solo tackle',
fgm:'FG made',fgmiss:'FG missed',fgm_yds:'FG made (per yard)',fgm_yds_over_30:'FG made (per yard over 30)',xpm:'PAT made',xpmiss:'PAT missed',
idp_tkl:'Tackle',idp_tkl_solo:'Solo tackle',idp_tkl_ast:'Assisted tackle',idp_tkl_loss:'Tackle for loss',idp_sack:'Sack',idp_sack_yd:'Sack yards',idp_qb_hit:'QB hit',idp_int:'Interception',idp_int_ret_yd:'INT return yards',idp_ff:'Forced fumble',idp_fum_rec:'Fumble recovery',idp_fum_ret_yd:'Fumble return yards',idp_pass_def:'Pass defended',idp_safe:'Safety',idp_blk_kick:'Blocked kick',idp_def_td:'Defensive TD',bonus_tkl_10p:'Bonus 10+ tackles',bonus_sack_2p:'Bonus 2+ sacks',idp_pass_def_3p:'Bonus 3+ passes defended',
pts_allow:'Points allowed (per point)',yds_allow:'Yards allowed (per yard)',def_td:'Defense TD',def_st_td:'DEF special teams TD',def_2pt:'Defensive 2-pt return',def_3_and_out:'3-and-out',def_4_and_stop:'4th-down stop',def_forced_punts:'Forced punt',def_pass_def:'Pass defended (DEF)',def_kr_yd:'Kick return yards (DEF)',def_pr_yd:'Punt return yards (DEF)',def_st_ff:'ST forced fumble (DEF)',def_st_fum_rec:'ST fumble recovery (DEF)',def_st_tkl_solo:'ST solo tackle (DEF)',
sack:'Sack (DEF)',sack_yd:'Sack yards (DEF)',int:'Interception (DEF)',int_ret_yd:'INT return yards (DEF)',fum_rec:'Fumble recovery (DEF)',fum_ret_yd:'Fumble return yards (DEF)',ff:'Forced fumble (DEF)',safe:'Safety (DEF)',blk_kick:'Blocked kick (DEF)',blk_kick_ret_yd:'Blocked kick return yds',fg_ret_yd:'Missed FG return yds',qb_hit:'QB hit (DEF)',tkl:'Tackle (DEF)',tkl_ast:'Assisted tackle (DEF)',tkl_loss:'Tackle for loss (DEF)',tkl_solo:'Solo tackle (DEF)',bonus_def_fum_td_50p:'Fumble return TD 50+ yds (bonus)',bonus_def_int_td_50p:'INT return TD 50+ yds (bonus)'};
function sfLabel(k){if(SFNAME[k])return SFNAME[k];const R=r=>r.replace(/^(\d+)_(\d+)$/,'$1–$2').replace(/^(\d+)p$/,'$1+');let m;
  if((m=k.match(/^fgm_(.+)$/)))return `FG made ${R(m[1])} yds`;if((m=k.match(/^fgmiss_(.+)$/)))return `FG missed ${R(m[1])} yds`;
  if((m=k.match(/^pts_allow_(.+)$/)))return `Points allowed ${R(m[1])}`;if((m=k.match(/^yds_allow_(.+)$/)))return `Yards allowed ${R(m[1])}`;
  if((m=k.match(/^rec_(\d+_\d+|\d+p)$/)))return `Reception ${R(m[1])} yds`;return (typeof slab==='function'?slab(k):k)}
function sfCats(keys){
  const all=[...new Set([...Object.keys(SFNAME),...keys])],used=new Set(),has=(a,k)=>a.includes(k);
  const cat=(id,de,en,pred)=>{const ks=all.filter(k=>!used.has(k)&&pred(k)).sort((a,b)=>sfLabel(a).localeCompare(sfLabel(b)));ks.forEach(k=>used.add(k));return {id,lab:L(de,en),keys:ks}};
  return [cat('qb','Passing','Passing',k=>k.startsWith('pass_')||/^bonus_pass_/.test(k)||has(['bonus_fd_qb','bonus_rush_td_qb'],k)),
    cat('rush','Rushing','Rushing',k=>k.startsWith('rush_')||/^bonus_rush_/.test(k)||k==='bonus_fd_rb'),
    cat('rec','Receiving','Receiving',k=>k==='rec'||/^rec_/.test(k)||/^bonus_rec/.test(k)||has(['bonus_fd_te','bonus_fd_wr'],k)),
    cat('misc','Sonstiges','Misc',k=>has(['fum','fum_lost','kr_yd','pr_yd','st_ff','st_fum_rec','st_tkl_solo'],k)),
    cat('idp','IDP','IDP',k=>k.startsWith('idp_')||has(['bonus_tkl_10p','bonus_sack_2p'],k)),
    cat('k','Kicker','Kicking',k=>/^(fg|xp)/.test(k)&&k!=='fg_ret_yd'),
    cat('def','Team-Defense','Team defense',()=>true),
    {id:'pen',lab:L('Strafen','Penalties'),keys:[]}];
}
function vScoring(){
  if(!LM||!LM.SC){if(!vScoring.ld){vScoring.ld=1;fetch('live_meta.json',{cache:'no-store'}).then(r=>r.json()).then(j=>{if(!LM)LM=j;render()}).catch(()=>{})}return `<h2>Scoring</h2><p class="lead">${L('Lade Scoring-Regeln …','Loading scoring rules …')}</p>`}
  const F=FRV(),S0=LM.SC0||LM.SC,SC=LM.SC,ov=(D&&D.scoringOverride)||{},bpw=F.bpw;
  const cats=sfCats(Object.keys(S0)),tab=cats.some(c=>c.id===state.sct)?state.sct:'qb',ct=cats.find(c=>c.id===tab);
  const isDef=k=>ct.id==='def';
  // Wert in Freak FF je Stat
  const fx={fum:F.fum,pass_fd:F.a.pass_fd??0,pass_sack:F.psack,pass_inc:F.pinc,pass_int:F.pint,rush_fd:null,rec_fd:null};
  const fv=k=>{if(k in fx)return fx[k];if(tab==='def'){if(k==='def_forced_punts')return STW.pu;if(k==='def_4_and_stop')return STW.fd;return bpw[k]??0}
    if(tab==='k'&&!F.fg&&/^fg/.test(k))return null;return SC[k]??0};
  const grp=['DL','LB','DB'].filter(g=>ov[g]&&Object.keys(ov[g]).length),idp=tab==='idp';
  const sv=k=>S0[k]??0,cell=v=>v==null?'–':scNum(v);
  const row=(lab,s,f,extra,note)=>{const chg=f!=null&&s!=null&&+f!==+s;return `<tr${chg?' class="chg"':''}><td>${esc(lab)}${note?`<small>${note}</small>`:''}</td><td class="r">${cell(s)}</td><td class="r"><b>${cell(f)}</b></td>${extra||''}</tr>`};
  let rows='';
  if(tab==='pen')rows=row(L('Penalty Yards (je Yard, jede Position)','Penalty yards (per yard, any position)'),null,-.1,'',L('Freak-Regel','Freak rule'))+row(L('Kicker-Strafe ohne Yards (pauschal)','Kicker penalty without yards (flat)'),null,-.5,'',L('Freak-Regel','Freak rule'));
  else{
    if(tab==='k'&&!F.fg)rows+=[[L('FG bis 30 Yards','FG up to 30 yards'),3],[L('FG je Yard über 30 (Bonus)','FG per yard beyond 30 (bonus)'),.2],[L('FG verschossen aus 50 Yards','Missed FG from 50 yards'),-3],[L('Fehlschuss je Yard weiter','Miss, per yard farther'),.1],[L('Fehlschuss je Yard näher','Miss, per yard closer'),-.1]].map(([l,v])=>row(l,null,v,'',L('Freak-Regel','Freak rule'))).join('');
    if(tab==='misc')rows+=row(L('First Down (Rushing und Receiving)','First down (rushing and receiving)'),null,F.fd,'',L('Freak-Regel, ersetzt die Sleeper-Werte','Freak rule, replaces the Sleeper values'));
    rows+=ct.keys.filter(k=>{const s=sv(k),f=fv(k);return (s&&+s!==0)||(f!=null&&+f!==0)||(grp.length&&idp&&grp.some(g=>ov[g][k]!=null))}).map(k=>{
      const f=fv(k),note=k==='rush_fd'||k==='rec_fd'?L('über „First Down“ (Sonstiges)','via “First down” (Misc)'):tab==='k'&&!F.fg&&/^fg/.test(k)?L('ersetzt durch die Freak-Regel oben','replaced by the Freak rule above'):'';
      return row(sfLabel(k),sv(k),f,idp&&grp.length?grp.map(g=>`<td class="r">${ov[g][k]!=null?`<b>${scNum(ov[g][k])}</b>`:'·'}</td>`).join(''):'',note)}).join('');
  }
  const notes={idp:L('Fair ist ein Duell, wenn die IDP-Seite im Schnitt rund 95 % der Punkte der Offense-Seite holt. Die IDP-Werte legt der Kommissar bei der Einrichtung fest.','A duel is fair when the IDP side scores about 95 % of the offense side\'s points on average. The commissioner sets the IDP values at setup.')+(grp.length?' '+L('Spalten DL, LB, DB: abweichende Werte nur für diese Position, · = wie „Alle“.','Columns DL, LB, DB: different values for that position only, · = same as “All”.'):''),
    k:L('Wirkt nicht auf die Duelle: Der Kicker punktet bei gestoppten Drives (ein Drittel seiner Punkte je Duell). Die genaue Distanz jedes Fehlschusses kommt aus nflverse.','Does not affect the duels: the kicker scores on stopped drives (a third of his points per duel). The exact distance of every miss comes from nflverse.'),
    def:L('Wirkt nicht auf die Duelle: Die Team-Defense punktet direkt mit Big Plays. Zugelassene Punkte, Yards und Team-Sacks zählen nicht – das Stoppen läuft über die IDP-Duelle. Erzwungene Punts und 4th-Down-Stops ziehen dem gegnerischen Kicker Punkte ab.','Does not affect the duels: the team defense scores directly with big plays. Points and yards allowed and team sacks do not count – stopping drives is handled by the IDP duels. Forced punts and 4th-down stops take points from the opposing kicker.'),
    qb:L('Sacks und unvollständige Pässe zählen bei der Defense, nicht doppelt beim Quarterback.','Sacks and incompletions count for the defense, not twice against the quarterback.'),
    pen:L('Jede Flagge trifft den bestraften Spieler. Die Team-Defense bekommt keinen Strafabzug.','Every flag hits the penalized player. The team defense gets no penalty deduction.')};
  setTimeout(sctFocus,0);
  return `<div class="rules"><h2>Scoring</h2><p class="lead">${L('Alle Scoring-Werte der Liga nach Kategorien. „Sleeper“ = Wert der Liga bei Sleeper, „Freak FF“ = der Wert, der hier zählt. Abweichungen sind markiert.','All league scoring values by category. “Sleeper” = the league\'s value on Sleeper, “Freak FF” = the value that counts here. Differences are highlighted.')}</p>
  <div class="sctabs" role="tablist">${cats.map(c=>`<button data-sct="${c.id}" role="tab" aria-selected="${c.id===tab}" class="${c.id===tab?'on':''}">${esc(c.lab)}</button>`).join('')}</div>
  ${notes[tab]?`<p class="orig">${notes[tab]}</p>`:''}
  <div class="card sctab"><table><thead><tr><th>Stat</th><th class="r">Sleeper</th><th class="r">Freak FF</th>${idp&&grp.length?grp.map(g=>`<th class="r">${g}</th>`).join(''):''}</tr></thead><tbody>${rows||`<tr><td colspan="3" class="orig">${L('Keine Werte in dieser Kategorie.','No values in this category.')}</td></tr>`}</tbody></table></div></div>`;
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-sct]');if(!b)return;state.sct=b.dataset.sct;save();const y=scrollY;render();scrollTo(0,y);sctFocus()});
function sctFocus(){const t=document.querySelector('.sctabs'),o=t&&t.querySelector('.on');if(o)t.scrollLeft=o.offsetLeft-(t.clientWidth-o.offsetWidth)/2}
function vRegeln(){
  return `<div class="rules"><h2>So wird gespielt</h2>
  <p class="lead">Die Idee: Ein Fantasy-Matchup soll sich anfühlen wie ein echtes Spiel. Deine Offense punktet nicht einfach für sich, sondern muss an der gegnerischen Defense vorbeikommen. Nur was sie mehr leistet als die Spieler, die ihr gegenüberstehen, landet auf dem Scoreboard.</p>
  <p class="lead">Diese Regeln gelten für alle Freak-Ligen. Der Kommissar kann Punktwerte für seine Liga anpassen – welche Werte in deiner Liga gelten, steht unter <a href="#scoring">Scoring</a>.</p>
  <div class="grid">
  <div class="card"><h3>Die Duelle</h3>
   <p><b>Drei Duelle</b> (Standard): Der Quarterback spielt gegen die gegnerische Defensive Line, Running Backs und Tight Ends spielen gegen die Linebacker, die Wide Receiver gegen die Defensive Backs.</p>
   <p><b>Ein Duell</b> (für Ligen mit wenigen IDP-Plätzen): Running Backs, Tight Ends und Wide Receiver spielen zusammen gegen alle IDP-Spieler des Gegners. Der Quarterback punktet direkt, mit vollen Punkten und OL-Boost.</p>
   <p>In jedem Duell werden die Punkte deiner Offense-Spieler mit den Punkten der gegnerischen IDP-Spieler verglichen. Hat deine Offense mehr, zählt nur der Vorsprung. Hat die Defense mindestens genauso viele Punkte, ist der Drive gestoppt. Ihr Vorsprung verfällt; eigene Punkte bekommt sie dafür nicht.</p>
   <p>Fair ist ein Duell, wenn die IDP-Seite im Schnitt rund 95 % der Punkte der Offense-Seite holt. Die Zahl der Duelle und das Scoring legt der Kommissar beim Einrichten fest; die App schlägt dafür faire Werte vor.</p></div>
  <div class="card"><h3>Gestoppte Drives und der Kicker</h3>
   <p>Wird ein Drive gestoppt, darf dein Kicker ein Field Goal versuchen: Bei drei Duellen bekommst du pro Duell ein Drittel seiner Punkte, bei einem Duell seine vollen Punkte. Das ist zugleich der Mindestwert jedes Duells – ein knapp gewonnenes Duell bringt nie weniger als ein verlorenes.</p>
   <p>Eine starke gegnerische Defense kann dieses Field Goal verhindern und einen Punt erzwingen. Jeder erzwungene Punt ihrer Team-Defense nimmt deinem Kicker über alle Duelle zusammen 0,5 Punkte weg, jeder gestoppte vierte Versuch 1 Punkt. Unter null fällt der Wert nie.</p></div>
  <div class="card"><h3>Big Plays der Team-Defense</h3>
   <p>Deine eigene Team-Defense punktet direkt, ohne Duell, für Spielzüge, die im echten Spiel Punkte oder Ballbesitz bringen: Interceptions, eroberte und erzwungene Fumbles, Safeties, geblockte Kicks sowie Touchdowns von Defense und Special Teams.</p>
   <p>Zugelassene Punkte, Yards und Team-Sacks zählen nicht, weil das Stoppen von Drives schon über die IDP-Duelle abgebildet ist.</p></div>
  <div class="card"><h3>Wer in welchem Duell spielt</h3>
   <p>Wer auf einem festen Slot steht, spielt in dem Duell dieses Slots. Ein Linebacker auf einem DL-Platz zählt also als Defensive Line.</p>
   <p>Flex-Spieler in der Offense zählen nach ihrer Offense-Position. Im IDP-Flex entscheidet die Hauptposition, die Sleeper für den Spieler angibt.</p></div>
  <div class="card"><h3>Angepasstes Scoring der Offense</h3>
   <p>Damit dasselbe Ereignis nicht doppelt zählt, wird der Quarterback für Sacks und unvollständige Pässe nicht bestraft – diese Spielzüge werden bereits der Defense gutgeschrieben. Eine geworfene Interception zählt −2 Punkte.</p>
   <p>Ein Fumble kostet nur dann Punkte, wenn der Ball verloren geht. Dafür bringt jedes erlaufene oder erfangene First Down 0,5 Punkte, weil Raumgewinn genau das ist, was eine Offense gegen eine Defense erreichen will. Alles andere zählt wie im Sleeper-Scoring der Liga.</p></div>
  <div class="card"><h3>Kicker und Special Teams</h3>
   <p>Jedes getroffene Field Goal bringt 3 Punkte bis 30 Yards. Für jedes Yard darüber kommen 0,2 Punkte hinzu: ein 45-Yarder bringt 6, ein 55-Yarder 8 Punkte.</p>
   <p>Ein verschossenes Field Goal aus 50 Yards kostet 3 Punkte. Je Yard weiter wird 0,1 weniger abgezogen, je Yard näher 0,1 mehr: aus 40 Yards kostet ein Fehlschuss 4, aus 30 Yards 5 Punkte. Die genaue Distanz kommt aus den Spielerstatistiken von nflverse; solange eine Woche dort noch fehlt, gilt die Mitte des Sleeper-Bereichs (zum Beispiel 45 Yards für 40–49).</p>
   <p>Defense- und Special-Teams-Touchdowns zählen je 6 Punkte, Punt-Return-Yards 0,1 Punkte pro Yard.</p></div>
  <div class="card"><h3>Offensive Line</h3>
   <p>Jedes Team bekommt automatisch die Line des NFL-Teams, für das sein aufgestellter Quarterback spielt. Aus deren Spiel entstehen zwei Noten von 0 bis 100; 50 entspricht einem durchschnittlichen NFL-Teamspiel. Die Note hängt nur von der Leistung dieser Line ab, nicht davon, wie andere Lines in derselben Woche gespielt haben. Die Pass-Protection-Note misst den Druck auf den Quarterback (Sacks und QB-Hits pro Dropback), die Run-Block-Note zu gleichen Teilen Läufe mit Raumverlust hinter der Line und Yards vor dem ersten Kontakt.</p>
   <p>Aus jeder Note wird ein Faktor zwischen 0,80 und 1,20. Penalty Yards der Linemen ziehen 0,001 pro Yard ab. Der Pass-Faktor vergrößert nur die positiven Passing-Punkte des Quarterbacks, der Run-Faktor nur die positiven Rushing-Punkte von Quarterback, Running Backs und Tight Ends. Receiver und alle Minuspunkte bleiben unberührt. Ohne aufgestellten Quarterback bleiben beide Faktoren bei 1,00.</p></div>
  <div class="card"><h3>Strafen</h3>
   <p>Jede Flagge trifft den bestraften Spieler mit 0,1 Punkten pro Penalty Yard, auf jeder Position. Kicker-Strafen ohne Yards, etwa ein Kickoff ins Aus, kosten pauschal 0,5 Punkte. Die Team-Defense bekommt keinen Strafabzug, weil die Flaggen schon bei den einzelnen Spielern zählen.</p></div>
  <div class="card"><h3>Gleichstand, Tabelle und Playoffs</h3>
   <p>Enden beide Teams punktgleich, gewinnt das Team, dessen Offense insgesamt mehr Punkte gesammelt hat, ohne Abzug durch die gegnerische Defense.</p>
   <p>Die Tabelle wird nach Siegen sortiert, bei gleicher Bilanz entscheiden die Duell-Punkte.</p>
   <p>Die Playoffs folgen genau den Einstellungen der Liga bei Sleeper: wie viele Teams weiterkommen, Divisionssieger, Freilose, Turnierbaum, Platzierungsspiele und Trostrunde. Nur wer welchen Platz in der Setzliste bekommt, richtet sich nach der Freak-Tabelle.</p></div>
  </div>
  <div class="card gloss" id="glossar"><h3>Glossar</h3><dl><dt>Matchup</dt><dd>Das ganze Spiel deines Teams gegen ein anderes Team in einer Woche.</dd><dt>Duell</dt><dd>Eine Offense-Gruppe gegen die gegenüberstehende IDP-Gruppe des Gegners, etwa dein QB gegen seine Defensive Line.</dd><dt>Vorsprung</dt><dd>Offense-Punkte minus IDP-Punkte in einem Duell. Nur der Vorsprung zählt für dein Team.</dd><dt>Gestoppt / Field Goal</dt><dd>Bleibt der Vorsprung unter dem Kicker-Floor, ist der Drive gestoppt und das Duell bringt den Kicker-Floor.</dd><dt>Kicker-Floor</dt><dd>Mindestwert jedes Duells: Kicker-Punkte minus Stops der gegnerischen Team-Defense, geteilt durch die Zahl der Duelle, nie unter 0.</dd><dt>Stops</dt><dd>Erzwungene Punts und 4th-Down-Stops der Team-Defense. Sie ziehen dem gegnerischen Kicker Punkte ab.</dd><dt>Big Plays</dt><dd>Punkte der Team-Defense für Interceptions, Fumbles, Safeties, geblockte Kicks und Touchdowns. Sie zählen direkt, ohne Duell.</dd><dt>OL-Boost</dt><dd>Faktor von 0,80 bis 1,20 aus dem Spiel der Line deines Quarterback-Teams auf Pass- und Laufpunkte.</dd><dt>Duell-Punkte</dt><dd>Gesamtpunkte eines Teams im Freak-Format: Summe der Duelle plus Big Plays.</dd><dt>Original / Flip</dt><dd>Original ist das Sleeper-Ergebnis zum Vergleich. Flip heißt: Das Matchup geht im Freak-Format anders aus als in Sleeper.</dd></dl></div>
  </div>`;
}
function vRulesEN(){
  return `<div class="rules"><h2>How it works</h2>
  <p class="lead">The idea: a fantasy matchup should feel like a real game. Your offense does not just score on its own, it has to get past the opposing defense. Only what it produces beyond the players lined up against it goes on the scoreboard.</p>
  <p class="lead">These rules apply to every Freak league. The commissioner can adjust point values for their league – the values that apply in your league are listed under <a href="#scoring">Scoring</a>.</p>
  <div class="grid">
  <div class="card"><h3>The duels</h3>
   <p><b>Three duels</b> (standard): the quarterback plays against the opposing defensive line, running backs and tight ends against the linebackers, wide receivers against the defensive backs.</p>
   <p><b>One duel</b> (for leagues with few IDP slots): running backs, tight ends and wide receivers play together against all opposing IDP players. The quarterback scores directly, with full points and OL boost.</p>
   <p>In each duel, the points of your offense players are compared with the points of the opposing IDP players. If your offense has more, only the margin counts. If the defense has at least as many points, the drive is stopped. Its margin is dropped; it earns no points of its own for it.</p>
   <p>A duel is fair when the IDP side scores about 95 % of the offense side's points on average. The commissioner sets the number of duels and the scoring at setup; the app suggests fair values.</p></div>
  <div class="card"><h3>Stopped drives and the kicker</h3>
   <p>When a drive is stopped, your kicker may attempt a field goal: with three duels you get a third of his points per duel, with one duel his full points. This is also the minimum value of every duel – a narrowly won duel never earns less than a lost one.</p>
   <p>A strong opposing defense can prevent that field goal and force a punt. Every punt forced by its team defense takes 0.5 points from your kicker across all duels combined, every stop on fourth down 1 point. The value never drops below zero.</p></div>
  <div class="card"><h3>Team defense big plays</h3>
   <p>Your own team defense scores directly, without a duel, for plays that bring points or possession in a real game: interceptions, recovered and forced fumbles, safeties, blocked kicks, and defensive and special teams touchdowns.</p>
   <p>Points allowed, yards and team sacks do not count, because stopping drives is already covered by the IDP duels.</p></div>
  <div class="card"><h3>Who plays in which duel</h3>
   <p>A player in a fixed slot plays in that slot's duel. A linebacker in a DL slot therefore counts as defensive line.</p>
   <p>Offensive flex players count by their offensive position. In the IDP flex, the primary position Sleeper lists for the player decides.</p></div>
  <div class="card"><h3>Adjusted offense scoring</h3>
   <p>So that the same event does not count twice, the quarterback is not penalized for sacks and incompletions; those plays are already credited to the defense. A thrown interception counts −2 points.</p>
   <p>A fumble only costs points if the ball is lost. In return, every rushing or receiving first down earns 0.5 points, because gaining ground is exactly what an offense wants against a defense. Everything else scores as in the league's Sleeper scoring.</p></div>
  <div class="card"><h3>Kicker and special teams</h3>
   <p>Every made field goal is worth 3 points up to 30 yards. Each yard beyond adds 0.2 points: a 45-yarder earns 6, a 55-yarder 8 points.</p>
   <p>A missed field goal from 50 yards costs 3 points. Each yard farther deducts 0.1 less, each yard closer 0.1 more: a miss from 40 yards costs 4, from 30 yards 5 points. The exact distance comes from nflverse player stats; while a week is not there yet, the middle of the Sleeper range applies (for example 45 yards for 40–49).</p>
   <p>Defensive and special teams touchdowns are worth 6 points each, punt return yards 0.1 points per yard.</p></div>
  <div class="card"><h3>Offensive line</h3>
   <p>Every team automatically gets the line of the NFL team its starting quarterback plays for. Its game produces two grades from 0 to 100; 50 equals an average NFL team game. A grade depends only on that line's own performance, not on how other lines played the same week. The pass protection grade measures pressure on the quarterback (sacks and QB hits per dropback), the run block grade weighs equally runs that lost ground behind the line and yards before first contact.</p>
   <p>Each grade becomes a factor between 0.80 and 1.20. Linemen penalty yards subtract 0.001 per yard. The pass factor only increases the quarterback's positive passing points, the run factor only the positive rushing points of quarterback, running backs and tight ends. Receivers and all negative points are unaffected. Without a starting quarterback, both factors stay at 1.00.</p></div>
  <div class="card"><h3>Penalties</h3>
   <p>Every flag costs the penalized player 0.1 points per penalty yard, at every position. Kicker penalties without yards, such as a kickoff out of bounds, cost a flat 0.5 points. The team defense gets no penalty deduction, because the flags already count for the individual players.</p></div>
  <div class="card"><h3>Ties, standings and playoffs</h3>
   <p>If both teams finish level, the team whose offense collected more points overall wins, without the deduction from the opposing defense.</p>
   <p>The standings are sorted by wins; with an equal record, duel points decide.</p>
   <p>The playoffs follow the league's Sleeper settings exactly: how many teams qualify, division winners, byes, bracket, placement games and consolation bracket. Only who gets which seed comes from the Freak standings.</p></div>
  </div>
  <div class="card gloss" id="glossary"><h3>Glossary</h3><dl><dt>Matchup</dt><dd>The whole game of your team against another team in one week.</dd><dt>Duel</dt><dd>One offense group against the opposing IDP group, e.g. your QB against their defensive line.</dd><dt>Margin</dt><dd>Offense points minus IDP points in a duel. Only the margin counts for your team.</dd><dt>Stopped / field goal</dt><dd>If the margin stays below the kicker floor, the drive is stopped and the duel is worth the kicker floor.</dd><dt>Kicker floor</dt><dd>Minimum value of each duel: kicker points minus the opposing team defense’s stops, divided by the number of duels, never below 0.</dd><dt>Stops</dt><dd>Forced punts and 4th-down stops by the team defense. They take points away from the opposing kicker.</dd><dt>Big plays</dt><dd>Team defense points for interceptions, fumbles, safeties, blocked kicks and touchdowns. They count directly, without a duel.</dd><dt>OL boost</dt><dd>Factor from 0.80 to 1.20 from your quarterback’s team line, applied to passing and rushing points.</dd><dt>Duel points</dt><dd>A team’s total in Freak format: sum of the duels plus big plays.</dd><dt>Original / flip</dt><dd>Original is the Sleeper result for comparison. Flip means the matchup ends differently in Freak format than in Sleeper.</dd></dl></div>
  </div>`;
}
let DB=null,OWNER=false,SAVEMSG='';