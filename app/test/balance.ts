// Test: IDP-Scoring-Vorschlag (nur 0,5-Schritte) bringt die Duelle in den Referenzbereich, wirkt nur auf IDP und bleibt stabil.
import { buildLeague } from '../src/build.js';
import { buildExtra } from '../src/extra.js';
import { FileSource } from '../src/node.js';
import { suggestIdpScoring, REF_RATIO, TOL } from '../src/balance.js';
const ok = (c: boolean, m: string) => { if (!c) { console.error('FEHLER:', m); process.exit(1); } console.log('ok:', m); };
const grp = (d: any, g: string) => d.weeks.flat(2).reduce((a: number, s: any) => a + s.p.filter((p: any) => p[2] === g).reduce((x: number, p: any) => x + p[3], 0), 0) / d.weeks.flat(2).length;
for (const dir of process.argv.slice(2)) {
  console.log('==', dir);
  const src = new FileSource(dir), L = await src.json('league'), d0 = await buildLeague(src), b0 = suggestIdpScoring(d0, L.scoring_settings, null, 'x');
  console.log('   Vorschlag', b0.mode, JSON.stringify(b0.scoring));
  for (const g of ['DL', 'LB', 'DB'] as const) console.log(`   ${g}: Offense ${b0.off[g].toFixed(1)} · Sleeper ${b0.before[g].toFixed(1)} (${(b0.before[g] / b0.off[g] * 100).toFixed(0)} %) → ${b0.after[g].toFixed(1)} (${(b0.after[g] / b0.off[g] * 100).toFixed(0)} %), Ziel ${(REF_RATIO[g] * 100).toFixed(0)} %`);
  const vals = Object.values(b0.scoring).flatMap(o => Object.values(o as Record<string, number>));
  ok(vals.every(v => Math.abs(v * 2 - Math.round(v * 2)) < 1e-9), 'alle Werte auf ,0 oder ,5');
  ok(Math.abs(grp(d0, 'DL') - b0.before.DL) < 0.01, 'Messung ohne Vorschlag = gebaute Daten');
  const d1 = await buildLeague(src, { idpScoring: b0.scoring }), ex = await buildExtra(src, d1);
  for (const g of ['DL', 'LB', 'DB'] as const) {
    const real = grp(d1, g);
    ok(Math.abs(real - b0.after[g]) / b0.after[g] < 0.03, `${g}: gebaut ${real.toFixed(2)} ≈ vorhergesagt ${b0.after[g].toFixed(2)} (Aufstellung kann sich minimal ändern)`);
    ok(Math.abs(real / b0.target[g] - 1) <= TOL + 0.02, `${g}: ${(real / b0.off[g] * 100).toFixed(0)} % der Offense (Ziel ${(REF_RATIO[g] * 100).toFixed(0)} % ±10)`);
  }
  ok(['QB', 'RBTE', 'WR'].every(g => Math.abs(grp(d1, g) - grp(d0, g)) < 1e-6), 'Offense unverändert');
  ok(JSON.stringify(ex.live_meta.idpScoring) === JSON.stringify(b0.scoring), 'IDP-Scoring steht in live_meta (Live-Punkte der Website)');
  const b1 = suggestIdpScoring(d1, L.scoring_settings, b0.scoring, 'x');
  ok(b1.balancedNow, 'nach Übernahme als ausgeglichen erkannt');
}
