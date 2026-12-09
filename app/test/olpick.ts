// Kurztest für die OL-Wahl (Team oder einzelne Spieler).
import { readFileSync } from 'node:fs';
import { olPlayers, validateOLPick, picksFromLegacy, picksToLegacy, olFactor, type OLPick } from '../src/olpick.js';
const P = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const all = olPlayers(P), buf = all.filter(p => p.team === 'BUF');
console.log('OL-Spieler mit Team:', all.length, '· BUF:', buf.map(p => `${p.name} (${p.role})`).join(', '));
const ok = (c: boolean, m: string) => { if (!c) { console.error('FEHLER:', m); process.exit(1); } };
const five: OLPick = { kind: 'players', players: all.slice(0, 5).map(p => ({ id: p.id, role: p.role })) };
ok(validateOLPick(five, P).length === 0, 'fünf Spieler gültig');
ok(validateOLPick({ kind: 'players', players: all.slice(0, 6).map(p => ({ id: p.id, role: p.role })) }, P).length > 0, 'sechs Spieler ungültig');
ok(validateOLPick({ kind: 'players', players: [{ id: five.players[0].id, role: 'OL' }, { id: five.players[0].id, role: 'OL' }] }, P).some(e => e.startsWith('Doppelt')), 'doppelt erkannt');
const qb = Object.entries(P).find(([, p]: any) => p.position === 'QB' && p.team)![0];
ok(validateOLPick({ kind: 'players', players: [{ id: qb, role: 'OL' }] }, P).length > 0, 'QB ist kein OL');
const legacy = { '13': { '1': 'CLE', '3': 'NE' } }, m = picksFromLegacy(legacy);
ok(JSON.stringify(picksToLegacy(m)) === JSON.stringify(legacy), 'Altformat hin und zurück');
ok(olFactor({ kind: 'team', team: 'BUF' }, { BUF: { fp: 1.1, fr: 0.95 } }).fp === 1.1, 'Team-Faktor');
ok(olFactor(five, {}).pending === true, 'Spieler-Wahl: Scoring offen');
console.log('OL-Wahl: alle Tests bestanden');
