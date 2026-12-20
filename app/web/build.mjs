// Baut die Liga-App: node web/build.mjs [Pfad zur index.html der Website] [Ausgabe-Ordner]
// Nimmt die aktuelle Website unverändert und bindet davor den Lader ein, der die Daten für jede Liga-ID im Browser berechnet.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(process.argv[2] || join(here, '../../index.html'));
// Website zuerst aus ihren Quelldateien (site/src) bauen, damit App und Website denselben Stand haben
if (!process.argv[2]) { const { buildSite } = await import('../../site/build.mjs'); writeFileSync(site, buildSite()); }
const out = resolve(process.argv[3] || join(here, 'out'));
mkdirSync(out, { recursive: true });
// Version des Rechenkerns: ändert sich der Kern, verwerfen die Geräte ihre gespeicherten Ergebnisse
const srcDir = join(here, '../src'), eh = createHash('sha256');
// nur Dateien, die das Ergebnis bestimmen (nicht Einstiege, Datei-Zugriff oder Pipeline)
const NOT_CORE = new Set(['cli.ts', 'node.ts', 'site.ts', 'sitesource.ts', 'pipeline.ts']);
for (const f of readdirSync(srcDir).filter(f => f.endsWith('.ts') && !NOT_CORE.has(f)).sort()) eh.update(f).update(readFileSync(join(srcDir, f)));
const ENGINE = eh.digest('hex').slice(0, 12);
// Rechenkern für die Daten-Aktualisierung (Node): tools/engine.mjs, ersetzt die früheren Python-Skripte
await build({ entryPoints: [join(here, '../src/pipeline.ts')], bundle: true, format: 'esm', platform: 'node', target: 'node18', outfile: join(here, '../../tools/pipeline.mjs'), legalComments: 'none', define: { __ENGINE__: JSON.stringify(ENGINE) }, banner: { js: '// Gebaut aus app/src (Zweig app-dev) mit node app/web/build.mjs – nicht von Hand ändern.' } });
await build({ entryPoints: [join(here, '../src/site.ts')], bundle: true, format: 'esm', platform: 'node', target: 'node18', outfile: join(here, '../../tools/engine.mjs'), legalComments: 'none', define: { __ENGINE__: JSON.stringify(ENGINE) }, banner: { js: '// Gebaut aus app/src (Zweig app-dev) mit node app/web/build.mjs – nicht von Hand ändern.' } });
await build({ entryPoints: [join(here, 'worker.ts')], bundle: true, format: 'iife', target: 'es2020', minify: true, outfile: join(out, 'worker.js'), legalComments: 'none', define: { __ENGINE__: JSON.stringify(ENGINE) } });
await build({ entryPoints: [join(here, 'loader.ts')], bundle: true, format: 'iife', target: 'es2020', minify: true, outfile: join(out, 'loader.js'), legalComments: 'none', define: { __ENGINE__: JSON.stringify(ENGINE) } });
const inject = h => { const i = h.indexOf('<script>'); if (i < 0) throw new Error('Kein <script> in der Website gefunden'); return h.slice(0, i) + '<script src="loader.js"></script>\n' + h.slice(i); };
// Die App nutzt die Website-Variante mit den Teilen aus Beta II (ux3); die Website selbst (dynasty.html) bleibt ohne
let html = inject(process.argv[2] ? readFileSync(site, 'utf8') : (await import('../../site/build.mjs')).buildSite({ ux3: true }));
// Beta II: dieselbe App mit den Design-Änderungen (ux3) als eigene Seite; wird nach /beta2/ als index.html kopiert
let html3 = null;
if (!process.argv[2]) { const { buildSite } = await import('../../site/build.mjs'); html3 = inject(buildSite({ ux3: true })); }
// Installierbare App: Manifest, Icons, iOS-Angaben, Service Worker
const head = `<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#e0142a">
<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png"><link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="Freak FF">`;
html = html.replace(/<title>[^<]*<\/title>/, '<title>Freak Fantasy Football</title>' + head);
if (html3) html3 = html3.replace(/<title>[^<]*<\/title>/, '<title>Freak Fantasy Football · Beta II</title>' + head);
const pwa = join(here, 'pwa');
for (const f of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-32.png']) cpSync(join(pwa, f), join(out, f));
writeFileSync(join(out, 'sw.js'), readFileSync(join(pwa, 'sw.js'), 'utf8').replace('__VERSION__', new Date().toISOString().replace(/\D/g, '').slice(0, 12)));
writeFileSync(join(out, 'index.html'), html);
if (html3) writeFileSync(join(out, 'index-ux3.html'), html3);
const fonts = join(dirname(site), 'fonts');
if (existsSync(fonts)) cpSync(fonts, join(out, 'fonts'), { recursive: true });
writeFileSync(join(out, '.nojekyll'), '');
// Vorlage für die Server-Anbindung; die echte config.json wird beim Einrichten angelegt und nie überschrieben
writeFileSync(join(out, 'config.example.json'), JSON.stringify({ supabaseUrl: 'https://<projekt>.supabase.co', supabaseAnonKey: '<anon-key>' }, null, 2) + '\n');
console.log('Liga-App gebaut →', out);
