// Tests für den Duell-Optimierer mit kleinen, durchschaubaren Fällen.
import { optimize, evaluate, type OptInput, type Group } from '../src/optimize.js';
const ok = (c: boolean, m: string) => { if (!c) { console.error('FEHLER:', m); process.exit(1); } console.log('ok:', m); };
const P: Record<string, { pos: string; v: number; pass?: number; rush?: number }> = {
  qb1: { pos: 'QB', v: 20, pass: 15, rush: 2 }, qb2: { pos: 'QB', v: 19, pass: 6, rush: 10 },
  rb1: { pos: 'RB', v: 12, rush: 9 }, rb2: { pos: 'RB', v: 6, rush: 5 }, te1: { pos: 'TE', v: 9 },
  wr1: { pos: 'WR', v: 15 }, wr2: { pos: 'WR', v: 14 }, wr3: { pos: 'WR', v: 13 },
  k1: { pos: 'K', v: 9 }, k2: { pos: 'K', v: 12 },
  dl1: { pos: 'DL', v: 8 }, lb1: { pos: 'LB', v: 9 }, db1: { pos: 'DB', v: 7 }, db2: { pos: 'DB', v: 10 }, BUF: { pos: 'DEF', v: 0 }, NYJ: { pos: 'DEF', v: 0 },
};
const EL: Record<string, string[]> = { QB: ['QB'], RB: ['RB'], WR: ['WR'], TE: ['TE'], FLEX: ['RB', 'WR', 'TE'], K: ['K'], DL: ['DL'], LB: ['LB'], DB: ['DB'], IDP_FLEX: ['DL', 'LB', 'DB'], DEF: ['DEF'] };
const G: Record<string, Group | null> = { QB: 'QB', RB: 'RBTE', TE: 'RBTE', WR: 'WR', K: 'K', DL: 'DL', LB: 'LB', DB: 'DB', DEF: null };
const base = (o: Partial<OptInput> = {}): OptInput => ({
  slots: ['QB', 'RB', 'WR', 'TE', 'FLEX', 'K', 'DL', 'LB', 'DB', 'IDP_FLEX', 'DEF'],
  start: ['qb2', 'rb2', 'wr3', 'te1', 'wr2', 'k1', 'dl1', 'lb1', 'db1', '0', 'NYJ'],
  pool: Object.keys(P), locked: () => false,
  eligible: (s, p) => EL[s].includes(P[p].pos), groupOf: (_s, p) => G[P[p].pos],
  val: p => P[p].v, passPts: p => P[p].pass || 0, rushPts: p => P[p].rush || 0,
  defStops: d => (d === 'BUF' ? 6 : 1), defBp: d => (d === 'BUF' ? 2 : 1),
  opp: { g: { QB: 22, RBTE: 18, WR: 30, DL: 10, LB: 12, DB: 40, K: 9 }, st: 3, bp: 1 },
  ol: [{ team: 'PASS', fp: 1.2, fr: 0.9 }, { team: 'RUN', fp: 0.9, fr: 1.2 }], ...o,
});
{
  const inp = base(), r = optimize(inp, null);
  ok(r.margin >= r.before.margin, `Vorsprung steigt: ${r.before.margin.toFixed(2)} → ${r.margin.toFixed(2)}`);
  ok(r.starters[9] !== '0', 'leerer IDP-Flex wird gefüllt');
  ok(r.starters[10] === 'BUF', 'Defense mit mehr Stops und Big Plays gewählt');
  ok(r.starters[5] === 'k2', 'stärkerer Kicker (höherer Floor)');
  ok(r.starters.every((p, i) => p === '0' || inp.eligible(inp.slots[i], p)), 'alle Plätze passend besetzt');
  ok(new Set(r.starters.filter(p => p !== '0')).size === r.starters.filter(p => p !== '0').length, 'kein Spieler doppelt');
  const chk = evaluate(inp, r.starters, inp.ol.find(o => o.team === r.ol) || { fp: 1, fr: 1 });
  ok(Math.abs(chk.margin - r.margin) < 1e-9, 'gemeldeter Vorsprung stimmt mit Nachrechnung');
}
{ // QB und OL gemeinsam: Ergebnis ist mindestens so gut wie jede Kombination aus QB und Line bei sonst gleicher Aufstellung
  const inp = base(), r = optimize(inp, null);
  let best = -Infinity;
  for (const qb of ['qb1', 'qb2']) for (const o of inp.ol) { const st = r.starters.slice(); st[0] = qb; best = Math.max(best, evaluate(inp, st, o).margin); }
  ok(r.margin >= best - 1e-9, `QB ${r.starters[0]} mit OL ${r.ol} ist die beste Kombination (${r.margin.toFixed(2)} ≥ ${best.toFixed(2)})`);
}
{ // gesperrter Platz bleibt
  const inp = base({ locked: p => p === 'qb2' }), r = optimize(inp, null);
  ok(r.starters[0] === 'qb2', 'gesperrter QB bleibt stehen');
  ok(!r.starters.includes('qb1') || r.starters.indexOf('qb1') !== 0, 'gesperrter Platz nicht überschrieben');
}
{ // Einzelspieler-OL: OL fest, keine Teamwahl
  const r = optimize(base({ olFixed: { fp: 1, fr: 1 } }), null);
  ok(r.ol === null, 'bei Einzelspieler-OL keine Teamwahl');
}
