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
  'std-3db': ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DL', 'DL', 'LB', 'LB', 'DB', 'DB', 'DB', 'DEF'],
  'std-2duelle': ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'K', 'DL', 'DL', 'LB', 'LB', 'DB', 'DB', 'DEF'],
  // Reddit-Testliga: 1 QB, 1 RB, 1 WR, 3 Flex, K, DEF, 2 DL, 2 LB, 2 DB, 1 IDP-Flex; Offense Standard 0,5 PPR
  'testliga-halfppr': ['QB', 'RB', 'WR', 'FLEX', 'FLEX', 'FLEX', 'K', 'DEF', 'DL', 'DL', 'LB', 'LB', 'DB', 'DB', 'IDP_FLEX'],
};
/** Sleeper-Standard 0,5 PPR für die Offense; alle Offense-Boni der Referenzliga aus */
const HALF_PPR = { pass_yd: 0.04, pass_td: 4, pass_int: -1, pass_2pt: 2, rush_yd: 0.1, rush_td: 6, rush_2pt: 2, rec: 0.5, rec_yd: 0.1, rec_td: 6, rec_2pt: 2, fum_lost: -2, fum: 0,
  pass_cmp: 0, pass_inc: 0, pass_sack: 0, bonus_rec_yd_100: 0, bonus_rec_yd_200: 0, bonus_rush_yd_100: 0, bonus_rush_yd_200: 0, bonus_pass_yd_300: 0, bonus_pass_yd_400: 0,
  pass_td_40p: 0, pass_td_50p: 0, rush_td_40p: 0, rush_td_50p: 0, rec_td_40p: 0, rec_td_50p: 0 };
/** Ligen mit eigenem (üblichem Sleeper-) Scoring statt des Scorings der Referenzliga */
const SCORING: Record<string, Record<string, number>> = {
  'testliga-halfppr': HALF_PPR,
  'std-3db': { pass_td: 4, pass_int: -2, pass_yd: 0.04, rec: 1, rec_td: 6, rush_td: 6, idp_tkl_solo: 1, idp_tkl_ast: 0.5, idp_tkl_loss: 1, idp_sack: 3, idp_qb_hit: 0.5, idp_pass_def: 1, idp_int: 3, idp_ff: 3, idp_fum_rec: 2, bonus_tkl_10p: 0, bonus_sack_2p: 0, idp_pass_def_3p: 0 },
  'std-2duelle': { pass_td: 4, pass_int: -2, pass_yd: 0.04, rec: 1, rec_td: 6, rush_td: 6, idp_tkl_solo: 1, idp_tkl_ast: 0.5, idp_tkl_loss: 1, idp_sack: 3, idp_qb_hit: 0.5, idp_pass_def: 1, idp_int: 3, idp_ff: 3, idp_fum_rec: 2, bonus_tkl_10p: 0, bonus_sack_2p: 0, idp_pass_def_3p: 0 },
};
const FLEXY = (s: string) => /FLEX/.test(s);

const [raw, outDir] = process.argv.slice(2);
const J = (p: string) => JSON.parse(readFileSync(join(raw, p), 'utf8'));
const P = J('players.json'), L0 = J('league.json');
const ONLY = process.argv[4];
for (const [name, rp] of Object.entries(VARIANTS)) {
  if (ONLY && name !== ONLY) continue;
  const d = resolve(outDir, name, 'raw'); rmSync(resolve(outDir, name), { recursive: true, force: true }); mkdirSync(join(d, 'matchups'), { recursive: true });
  for (const f of readdirSync(raw)) if (f !== 'league.json' && f !== 'matchups') symlinkSync(join(resolve(raw), f), join(d, f));
  const bench = Array(Math.max(0, L0.roster_positions.length - rp.length + 6)).fill('BN');
  const sc = { ...L0.scoring_settings, ...(SCORING[name] || {}) };
  writeFileSync(join(d, 'league.json'), JSON.stringify({ ...L0, league_id: 'TEST-' + name, name: `Test ${name}`, roster_positions: [...rp, ...bench], scoring_settings: sc }));
  // Sleeper-Punkte zum geänderten Scoring passend umrechnen
  const delta = Object.fromEntries(Object.keys(sc).filter(k => sc[k] !== (L0.scoring_settings[k] ?? 0)).map(k => [k, sc[k] - (L0.scoring_settings[k] ?? 0)]));
  const oldRp: string[] = L0.roster_positions.filter((x: string) => x !== 'BN');
  for (const f of readdirSync(join(raw, 'matchups'))) {
    const m = J('matchups/' + f), st = Object.keys(delta).length ? J('stats/' + f) : {};
    if (Object.keys(delta).length) for (const x of m || []) for (const p in x.players_points || {}) { const s = st[p] || {}; let v = 0; for (const k in delta) v += (s[k] || 0) * delta[k]; x.players_points[p] = Math.round((x.players_points[p] + v) * 100) / 100; }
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
