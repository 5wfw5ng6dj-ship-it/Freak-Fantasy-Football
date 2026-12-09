// Baut die Liga-App: node web/build.mjs [Pfad zur index.html der Website] [Ausgabe-Ordner]
// Nimmt die aktuelle Website unverändert und bindet davor den Lader ein, der die Daten für jede Liga-ID im Browser berechnet.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(process.argv[2] || join(here, '../../index.html'));
const out = resolve(process.argv[3] || join(here, 'out'));
mkdirSync(out, { recursive: true });
await build({ entryPoints: [join(here, 'loader.ts')], bundle: true, format: 'iife', target: 'es2020', minify: true, outfile: join(out, 'loader.js'), legalComments: 'none' });
let html = readFileSync(site, 'utf8');
const i = html.indexOf('<script>');
if (i < 0) throw new Error('Kein <script> in der Website gefunden');
html = html.slice(0, i) + '<script src="loader.js"></script>\n' + html.slice(i);
writeFileSync(join(out, 'index.html'), html);
const fonts = join(dirname(site), 'fonts');
if (existsSync(fonts)) cpSync(fonts, join(out, 'fonts'), { recursive: true });
writeFileSync(join(out, '.nojekyll'), '');
console.log('Liga-App gebaut →', out);
