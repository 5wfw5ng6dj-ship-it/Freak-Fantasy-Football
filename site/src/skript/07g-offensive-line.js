function vOl(){
  if(!OWNER)return `<h2>${L('OL-Wahl','OL picks')}</h2><p class="lead">${L('Nur der Commissioner kann die OL-Wahl eintragen.','Only the commissioner can enter OL picks.')}</p>`;
  const weeks=D.weeks.map((_,i)=>String(i+1));const NXW=D.next?D.next.week:((D.fut||[]).find(f=>f.po&&!f.final)||{}).week;if(NXW)weeks.push(String(NXW));
  let wk=state.olw&&weeks.includes(state.olw)?state.olw:weeks[weeks.length-1];state.olw=wk;
  const proj=NXW&&wk===String(NXW);
  const avail=Object.keys(proj?(D.olp||{}):((D.ol||{})[wk]||{})).sort();
  const list=Object.values(T).sort((a,b)=>a.mgr.localeCompare(b.mgr));
  return `<h2>${L('OL-Wahl, Woche','OL picks, week')} ${esc(wk)}</h2><p class="lead">${L('Nur für dich sichtbar. Trage hier die Line ein, die jeder Manager für die Woche gewählt hat.','Only visible to you. Enter the line each manager picked for the week.')} ${proj?L('Für die kommende Woche zeigt die App den Prognose-Faktor aus dem Saisonschnitt.','For the upcoming week the app shows the forecast factor from the season average.'):L('Teams ohne Daten in dieser Woche (Bye) sind nicht wählbar.','Teams without data this week (bye) cannot be picked.')}</p>
  <div class="bar"><label for="olw" class="orig">${L('Woche','Week')}</label><select id="olw">${weeks.map(w=>`<option value="${w}" ${w===wk?'selected':''}>${L('Woche','Week')} ${w}${NXW&&w===String(NXW)?L(' (kommend)',' (upcoming)'):''}</option>`).join('')}</select></div>
  <div class="card"><table><thead><tr><th>Manager</th><th>OL</th><th class="r">Pass</th><th class="r">Run</th></tr></thead><tbody>
  ${list.map(t=>{const pk=pickOf(t.id,wk),qb=qbtOf(t.id,wk),ef=pk||qb;const r=proj?(D.olp||{})[ef]:((D.ol||{})[wk]||{})[ef];return `<tr><td class="tm">${esc(t.mgr)}</td><td><select class="olsel" data-rid="${t.id}"><option value="">${L('Auto: QB-Team','Auto: QB team')}${qb?' ('+esc(qb)+')':''}</option>${avail.map(a=>`<option ${a===pk?'selected':''}>${esc(a)}</option>`).join('')}</select></td><td class="r">${f2(r?r.fp:1)}</td><td class="r">${f2(r?r.fr:1)}</td></tr>`}).join('')}
  </tbody></table><div class="bar" style="margin:12px 0 0"><button class="pri" id="olsave">${L('Speichern','Save')}</button><span class="orig" id="olmsg">${esc(SAVEMSG)}</span></div></div>`;
}
