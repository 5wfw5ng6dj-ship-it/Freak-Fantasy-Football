// Test: eigene Aufstellung ersetzt die Sleeper-Starter, ungültige wird ignoriert; ohne Aufstellungen bleibt alles identisch.
import { buildLeague } from '../src/build.js';
import { FileSource } from '../src/node.js';
const dir = process.argv[2], src = new FileSource(dir);
const ok = (c: boolean, m: string) => { if (!c) { console.error('FEHLER:', m); process.exit(1); } else console.log('ok:', m); };
const L = await src.json('league'), P = await src.json('players'), R = await src.json('rosters'), m13 = await src.json('matchups/w13');
const slots = L.roster_positions.filter((p: string) => p !== 'BN');
const base = await buildLeague(src);
const x = m13.find((x: any) => x.roster_id === 1), r = R.find((r: any) => r.roster_id === 1);
// Bankspieler mit Punkten auf einen passenden Platz tauschen
const bench = r.players.filter((p: string) => !x.starters.includes(p));
let swapped: [number, string] | null = null;
const { slotOk } = await import('../src/lineup.js');
for (let i = 0; i < slots.length && !swapped; i++) for (const b of bench) if (slots[i] !== 'DEF' && slotOk(slots[i], P[b]) && (x.players_points[b] ?? 0) > 0 && b !== x.starters[i]) { swapped = [i, b]; break; }
ok(!!swapped, 'Bankspieler zum Tauschen gefunden');
const st = x.starters.slice(); st[swapped![0]] = swapped![1];
const res = await buildLeague(src, { lineups: { '13': { '1': st } } });
const side = (d: any) => d.weeks[12].flat().find((s: any) => s.t === 1);
ok(side(res).p.some((p: any) => p[0] === P[swapped![1]].full_name), `${P[swapped![1]].full_name} steht jetzt in der Aufstellung`);
ok(JSON.stringify(res.weeks[11]) === JSON.stringify(base.weeks[11]), 'andere Wochen unverändert');
const bad = x.starters.slice(); bad[0] = bench[0] && !slotOk(slots[0], P[bench[0]]) ? bench[0] : '9999999';
const res2 = await buildLeague(src, { lineups: { '13': { '1': bad } }, log: () => {} });
ok(JSON.stringify(side(res2)) === JSON.stringify(side(base)), 'ungültige Aufstellung wird ignoriert');
