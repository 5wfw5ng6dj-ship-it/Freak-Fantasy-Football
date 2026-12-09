// Test: IDP-Faktor wirkt auf die IDP-Gruppen, der Vorschlag bleibt nach Anwendung stabil und bringt die Anteile auf Referenzniveau.
import { buildLeague } from '../src/build.js';
import { buildExtra } from '../src/extra.js';
import { FileSource } from '../src/node.js';
import { balanceOf, REF_RATIO } from '../src/balance.js';
const ok = (c: boolean, m: string) => { if (!c) { console.error('FEHLER:', m); process.exit(1); } console.log('ok:', m); };
for (const dir of process.argv.slice(2)) {
  const src = new FileSource(dir), d0 = await buildLeague(src), b0 = balanceOf(d0, {}, 'x');
  const d1 = await buildLeague(src, { idpScale: b0.suggest }), b1 = balanceOf(d1, b0.suggest, 'x'), ex = await buildExtra(src, d1);
  ok(JSON.stringify(b1.suggest) === JSON.stringify(b0.suggest), `${dir}: Vorschlag stabil nach Anwendung`);
  const grp = (d: any, g: string) => d.weeks.flat(2).reduce((a: number, s: any) => a + s.p.filter((p: any) => p[2] === g).reduce((x: number, p: any) => x + p[3], 0), 0);
  for (const g of ['DL', 'LB', 'DB'] as const) {
    const r = grp(d1, g) / grp(d0, g);
    ok(Math.abs(r - b0.suggest[g]) < 0.01, `${g}: Punkte ×${r.toFixed(3)} (Faktor ${b0.suggest[g]})`);
    const share = b0.ratio[g] * b0.suggest[g];
    ok(Math.abs(share - REF_RATIO[g]) < 0.04, `${g}: Anteil danach ${(share * 100).toFixed(0)} % (Referenz ${(REF_RATIO[g] * 100).toFixed(0)} %)`);
  }
  ok(ex.live_meta.idpScale === b0.suggest || JSON.stringify(ex.live_meta.idpScale) === JSON.stringify(b0.suggest), 'Faktor steht in live_meta (für Live-Punkte der Website)');
  const offSame = ['QB', 'RBTE', 'WR'].every(g => Math.abs(grp(d1, g) - grp(d0, g)) < 1e-6);
  ok(offSame, 'Offense unverändert');
}
