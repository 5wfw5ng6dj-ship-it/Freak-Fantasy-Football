/** Web Worker: berechnet eine Liga im Hintergrund, damit die Oberfläche bedienbar bleibt. */
import { buildLeague } from '../src/build.js';
import { buildExtra } from '../src/extra.js';
import { BrowserSource } from './browsersource.js';

interface Job { leagueId: string; metaUrl: string; picks: any; lineups: any; scoringOverride: any; duels?: any }
const post = (m: any) => (self as any).postMessage(m);
self.onmessage = async (e: MessageEvent<Job>) => {
  const j = e.data;
  try {
    const src = new BrowserSource(j.leagueId, fetch.bind(self), j.metaUrl, { picks: j.picks });
    post({ step: 20 }); await src.json('players');
    post({ step: 45 }); const data = await buildLeague(src, { lineups: j.lineups, scoringOverride: j.scoringOverride, duels: j.duels || null });
    post({ step: 75 }); const extra = await buildExtra(src, data);
    post({ ok: true, files: { data, ...extra } });
  } catch (err: any) { post({ ok: false, error: String(err?.message || err) }); }
};
