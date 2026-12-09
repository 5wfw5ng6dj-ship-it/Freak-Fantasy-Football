// Erzeugt künstliche Ligen mit anderen Kaderaufbauten aus echten Rohdaten (gleiche Spieler, gleiche Stats).
// Aufruf: node dist/test/variants.js <Rohdaten-Ordner> <Ziel-Ordner>
import { readFileSync, writeFileSync, mkdirSync, symlinkSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { slotOk } from '../src/lineup.js';
import { buildLeague } from '../src/build.js';
import { buildExtra } from '../src/extra.js';
import { FileSource } from '../src/node.js';

export const VARIANTS: Record<string, string[]> = {
  'idp-light': ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DL', 'LB', 'DB', 'IDP_FLEX'],
  'superflex-einzel': ['QB', 'RB', 'RB', 'WR', 'WR', 'WR', 'TE', 'FLEX', 'SUPER_FLEX', 'K', 'DE', 'DT', 'LB', 'LB', 'CB', 'S', 'IDP_FLEX', 'DEF'],
  'ohne-k-def': ['QB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'FLEX', 'DL', 'DL', 'LB', 'LB', 'DB', 'DB'],
  '2te-wrrb': ['QB', 'RB', 'WR', 'WR', 'TE', 'TE', 'WRRB_FLEX', 'REC_FLEX', 'K', 'DL', 'DL', 'LB', 'LB', 'DB', 'DB', 'DB', 'IDP_FLEX', 'IDP_FLEX', 'DEF'],
};
const FLEXY = (s: string) => /FLEX/.test(s);

const [raw, outDir] = process.argv.slice(2);
const J = (p: string) => JSON.parse(readFileSync(join(raw, p), 'utf8'));
const P = J('players.json'), L0 = J('league.json');
for (const [name, rp] of Object.entries(VARIANTS)) {
  const d = resolve(outDir, name, 'raw'); rmSync(resolve(outDir, name), { recursive: true, force: true }); mkdirSync(join(d, 'matchups'), { recursive: true });
  for (const f of readdirSync(raw)) if (f !== 'league.json' && f !== 'matchups') symlinkSync(join(resolve(raw), f), join(d, f));
  const bench = Array(Math.max(0, L0.roster_positions.length - rp.length + 6)).fill('BN');
  writeFileSync(join(d, 'league.json'), JSON.stringify({ ...L0, league_id: 'TEST-' + name, name: `Test ${name}`, roster_positions: [...rp, ...bench] }));
  const oldRp: string[] = L0.roster_positions.filter((x: string) => x !== 'BN');
  for (const f of readdirSync(join(raw, 'matchups'))) {
    const m = J('matchups/' + f);
    const out = (m || []).map((x: any) => {
      const pp = x.players_points || {}, starters = x.starters || [];
      // erst bisherige Starter (nach Punkten), dann Bank (nach Punkten)
      const pool = [...starters.filter((p: string) => p !== '0'), ...(x.players || []).filter((p: string) => !starters.includes(p))];
      const order = pool.map((p: string, i: number) => [p, (starters.includes(p) ? 1000 : 0) + (pp[p] || 0) - i * 1e-3] as [string, number]).sort((a, b) => b[1] - a[1]).map(e => e[0]);
      const used = new Set<string>(), res: string[] = rp.map(() => '0');
      const fill = (i: number) => { const s = rp[i]; const c = order.find(p => !used.has(p) && (s === 'DEF' ? /^[A-Z]{2,3}$/.test(p) : slotOk(s, P[p]))); if (c) { used.add(c); res[i] = c; } };
      rp.forEach((s, i) => { if (!FLEXY(s)) fill(i); }); rp.forEach((s, i) => { if (FLEXY(s)) fill(i); });
      void oldRp;
      return { ...x, starters: res };
    });
    writeFileSync(join(d, 'matchups', f), JSON.stringify(out));
  }
  // Website-Daten der künstlichen Liga
  const src = new FileSource(d), data = await buildLeague(src), ex = await buildExtra(src, data);
  const site = resolve(outDir, name, 'site'); mkdirSync(site, { recursive: true });
  for (const [n, v] of Object.entries({ data, ...ex })) writeFileSync(join(site, n + '.json'), JSON.stringify(v));
  const empty = data.weeks.flat(2).reduce((a: number, s: any) => a + s.p.filter((p: any) => p[3] === 0).length, 0);
  console.log(`${name}: ${rp.length} Plätze, ${data.weeks.length} Wochen, Prognose ${data.next?.week ?? '-'}, Gruppen ${[...new Set(data.weeks.flat(2).flatMap((s: any) => s.p.map((p: any) => p[2])))].join('/')}, Einträge mit 0 Punkten: ${empty}`);
}
