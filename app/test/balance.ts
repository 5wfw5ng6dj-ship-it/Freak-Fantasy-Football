// Test: Scoring-Vorschlag mit wenigen Änderungen (Offense oder IDP, 0,5-Schritte) bringt die Duelle in den Zielbereich.
import { buildLeague } from '../src/build.js';
import { buildExtra } from '../src/extra.js';
import { FileSource } from '../src/node.js';
import { suggestScoring, STAT_LABEL, TOL } from '../src/balance.js';
import { duelCount } from '../src/duels.js';
import { freakOverride } from '../src/presets.js';
const ok = (c: boolean, m: string) => { if (!c) { console.error('FEHLER:', m); process.exit(1); } console.log('ok:', m); };
const f = (x: number) => x.toFixed(1);
for (const dir of process.argv.slice(2)) {
  console.log('==', dir);
  const src = new FileSource(dir), L = await src.json('league'), d0 = await buildLeague(src);
  const t0 = Date.now(), b0 = suggestScoring(d0, L.scoring_settings, null, 'x', duelCount(L.roster_positions)), ms = Date.now() - t0;
  console.log(`   ${b0.count} von max. ${duelCount(L.roster_positions)} Duell(en), Rechenzeit ${ms} ms, ${b0.changes.length} Änderung(en):`, b0.changes.map(c => `${STAT_LABEL[c.key] || c.key}${c.scope === 'all' ? '' : ' (' + c.scope + ')'} ${c.from}→${c.to}`).join(', ') || '–');
  const e0 = b0.errors(b0.before), e1 = b0.errors(b0.after);
  b0.duels.forEach((d, i) => console.log(`   ${d.label}: Offense ${f(b0.before[i].O)} · IDP ${f(b0.before[i].I)} (${(e0[i] * 100).toFixed(0)} %) → Offense ${f(b0.after[i].O)} · IDP ${f(b0.after[i].I)} (${(e1[i] * 100).toFixed(0)} %)`));
  const vals = Object.values(b0.scoring).flatMap(o => Object.values(o as Record<string, number>));
  ok(vals.every(v => Math.abs(v * 2 - Math.round(v * 2)) < 1e-9), 'alle Werte auf ,0 oder ,5');
  ok(b0.changes.length <= 7, 'wenige Änderungen');
  const d1 = await buildLeague(src, { scoringOverride: b0.scoring, duels: b0.count }), ex = await buildExtra(src, d1);
  const b1 = suggestScoring({ ...d1, duels: b0.count }, L.scoring_settings, b0.scoring, 'x', b0.count);
  ok(b1.before.every((v, i) => Math.abs(v.I - b0.before[i].I) < 0.05 && Math.abs(v.O - b0.before[i].O) < 0.05), 'Messung unabhängig vom eingestellten Scoring');
  b1.current.forEach((v, i) => ok(Math.abs(v.I - b0.after[i].I) / b0.after[i].I < 0.03 && Math.abs(v.O - b0.after[i].O) / b0.after[i].O < 0.03, `${b0.duels[i].label}: neu gebaut ≈ vorhergesagt`));
  if (b0.needed) ok(b1.errors(b1.current).every(e => Math.abs(e) <= TOL + 0.02), 'nach Übernahme im Zielbereich (±10 %)');
  ok(JSON.stringify(ex.live_meta.scoringOverride || null) === JSON.stringify(Object.keys(b0.scoring).length ? b0.scoring : null) || !Object.keys(b0.scoring).length, 'Scoring steht in live_meta');
  ok((d1.duels || 3) === b0.count, 'Duellzahl in data');
  // Default Freak Scoring
  const fo = freakOverride(L.scoring_settings), d2 = await buildLeague(src, { scoringOverride: fo });
  ok(!!d2.weeks.length, `Default Freak Scoring baut (${Object.keys(fo.all || {}).length} abweichende Werte)`);
}
