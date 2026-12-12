// Baut die Website (index.html) aus den Quelldateien in site/src. Reihenfolge: site/teile.json.
//   node site/build.mjs            → schreibt index.html im Wurzelverzeichnis
//   node site/build.mjs --pruefen  → baut nur und prüft (Syntax der Skripte, Klammern der Stile), schreibt nichts
// Stile (stile/*.css) landen im <style>-Block, Skripte (skript/*.js) im <script>-Block, in genau dieser Reihenfolge.
// Alle Skript-Teile teilen sich einen gemeinsamen Gültigkeitsbereich (wie bisher in einer Datei).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
export function buildSite({ check = true } = {}) {
  const parts = JSON.parse(readFileSync(join(here, 'teile.json'), 'utf8'));
  const html = parts.map(p => readFileSync(join(here, 'src', p), 'utf8')).join('\n');
  if (check) {
    const js = parts.filter(p => p.endsWith('.js')).map(p => readFileSync(join(here, 'src', p), 'utf8')).join('\n');
    const f = join(tmpdir(), 'ffl-site-check.js'); writeFileSync(f, js);
    execFileSync(process.execPath, ['--check', f], { stdio: 'inherit' });
    for (const p of parts.filter(p => p.endsWith('.css'))) {
      const c = readFileSync(join(here, 'src', p), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      let d = 0; for (const ch of c) { if (ch === '{') d++; else if (ch === '}') d--; if (d < 0) break; }
      if (d !== 0) throw new Error(`Geschweifte Klammern in ${p} unausgeglichen (${d})`);
    }
  }
  return html;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = buildSite();
  if (!process.argv.includes('--pruefen')) writeFileSync(join(here, '..', 'index.html'), html);
  console.log(`Website gebaut: ${(html.length / 1024).toFixed(0)} KB aus ${JSON.parse(readFileSync(join(here, 'teile.json'), 'utf8')).length} Teilen`);
}
