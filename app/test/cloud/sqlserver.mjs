// Test-Server: beantwortet die Aufrufe des Supabase-Clients (rpc, select) direkt mit SQL gegen eine lokale Postgres-DB.
// Nur für Tests. Aufruf: node sqlserver.mjs <port> "<psql-Argumente>"
import http from 'node:http';
import { execFileSync } from 'node:child_process';
const [port = '8772', psqlArgs = '-h /tmp/pg -p 5499 -U postgres -d t'] = process.argv.slice(2);
const lit = v => v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : Array.isArray(v) ? `array[${v.map(x => lit(String(x))).join(',')}]::text[]` : typeof v === 'object' ? `${lit(JSON.stringify(v))}::jsonb` : `'${String(v).replace(/'/g, "''")}'`;
const ident = s => { if (!/^[a-z_]+$/.test(s)) throw new Error('bad ident'); return s; };
function sql(uid, q) {
  const full = `set role authenticated; select set_config('request.uid', ${lit(uid || '')}, false) \\g /dev/null\n${q}`;
  try { return { data: JSON.parse(execFileSync('psql', [...psqlArgs.split(' '), '-qtA', '-v', 'ON_ERROR_STOP=1', '-c', 'set role authenticated', '-c', `select set_config('request.uid', ${lit(uid || '')}, false)`, '-c', q], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim().split('\n').slice(1).join('\n') || 'null'), error: null }; }
  catch (e) { const m = String(e.stderr || e.message).match(/ERROR:\s*(.*)/); return { data: null, error: { message: m ? m[1] : String(e.message) } }; }
}
http.createServer((req, res) => {
  let b = ''; req.on('data', c => (b += c)); req.on('end', () => {
    res.setHeader('access-control-allow-origin', '*'); res.setHeader('access-control-allow-headers', '*'); res.setHeader('content-type', 'application/json');
    if (req.method === 'OPTIONS') return res.end();
    try {
      const j = JSON.parse(b || '{}'), u = req.url;
      let out;
      if (u.startsWith('/rpc/')) {
        const fn = ident(u.slice(5)), args = Object.entries(j.args || {}).map(([k, v]) => `${ident(k)} => ${lit(v)}`).join(', ');
        const setof = execFileSync('psql', [...psqlArgs.split(' '), '-qtA', '-c', `select bool_or(proretset) from pg_proc where proname = '${fn}'`], { encoding: 'utf8' }).trim() === 't';
        out = setof ? sql(j.uid, `select coalesce(json_agg(x), '[]') from ${fn}(${args}) x`) : sql(j.uid, `select coalesce(to_json(${fn}(${args})), 'null')`);
      } else if (u === '/select') {
        const cols = j.cols.split(',').map(ident).join(','), where = j.filters.map(([k, v]) => `${ident(k)} = ${lit(v)}`).join(' and ');
        out = sql(j.uid, `select coalesce(json_agg(t), '[]') from (select ${cols} from ${ident(j.table)} where ${where}) t`);
      } else out = { data: null, error: { message: 'unbekannt' } };
      res.end(JSON.stringify(out));
    } catch (e) { res.end(JSON.stringify({ data: null, error: { message: String(e) } })); }
  });
}).listen(+port, () => console.log('SQL-Testserver auf', port));
