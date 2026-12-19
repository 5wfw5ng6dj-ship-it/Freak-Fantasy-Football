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
// Beta II (ux3): zusätzliche Teile; Stile mit Schrift-Skala (7 Stufen, rem) und 3 Schriftstärken
const UX3_EXTRA = { css: 'stile/09-ux3.css', js: 'skript/30-ux3.js' };
const SCALE = [11, 13, 15, 17, 22, 28, 34];
const snap = px => { if (px >= 40) return px; let b = SCALE[0]; for (const s of SCALE) if (Math.abs(s - px) < Math.abs(b - px) || (Math.abs(s - px) === Math.abs(b - px) && s > b)) b = s; return Math.max(11, b); };
const rem = px => `${+(snap(px) / 17).toFixed(4)}rem`;
const wt = w => (w <= 450 ? 400 : w <= 650 ? 600 : 800);
export function ux3Css(css) {
  return css
    .replace(/font-size:\s*([\d.]+)px/g, (_, n) => `font-size:${rem(+n)}`)
    .replace(/(font:\s*(?:italic\s+|normal\s+)?(?:\d{3}\s+)?(?:italic\s+)?)([\d.]+)px/g, (_, a, n) => `${a}${rem(+n)}`)
    .replace(/font-weight:\s*(\d{3})/g, (_, w) => `font-weight:${wt(+w)}`)
    .replace(/(font:\s*(?:italic\s+)?)(\d{3})(\s)/g, (_, a, w, b) => `${a}${wt(+w)}${b}`)
    .replace(/font-family:\s*IF\b/g, 'font-family:var(--fbody)');
}
export function buildSite({ check = true, ux3 = false } = {}) {
  let parts = JSON.parse(readFileSync(join(here, 'teile.json'), 'utf8'));
  // G11: tote Teile alter Looks fallen in der Beta-II-Variante weg
const UX3_DROP = ['stile/05-look-3-sunset-vice.css', 'skript/23-matrix-regen.js'];
  if (ux3) { parts = parts.filter(p => !UX3_DROP.includes(p)); parts.splice(parts.indexOf('koerper.html'), 0, UX3_EXTRA.css); parts.splice(parts.indexOf('ende.html'), 0, UX3_EXTRA.js); }
  let texts = parts.map(p => { const t = readFileSync(join(here, 'src', p), 'utf8'); return ux3 && p.endsWith('.css') && p !== UX3_EXTRA.css ? ux3Css(t) : t; });
  // G11: fast gleiche Farbtöne (Abstand im RGB-Raum < 12, mit bloßem Auge nicht unterscheidbar) auf den häufigsten Ton zusammenlegen
  if (ux3) { const isCss = parts.map(p => p.endsWith('.css')), cnt = new Map(), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    texts.forEach((t, i) => { if (isCss[i]) for (const h of t.match(/#[0-9a-fA-F]{6}\b/g) || []) cnt.set(h.toLowerCase(), (cnt.get(h.toLowerCase()) || 0) + 1); });
    const reps = [], map = new Map();
    for (const [h] of [...cnt].sort((a, b) => b[1] - a[1])) { const r = rgb(h), hit = reps.find(x => Math.hypot(...rgb(x).map((v, k) => v - r[k])) < 12); if (hit) map.set(h, hit); else reps.push(h); }
    texts = texts.map((t, i) => isCss[i] ? t.replace(/#[0-9a-fA-F]{6}\b/g, h => map.get(h.toLowerCase()) || h) : t); }
  const html = texts.join('\n');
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
