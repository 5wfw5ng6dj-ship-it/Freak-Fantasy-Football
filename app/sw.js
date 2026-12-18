// Service Worker der Liga-App: App-Dateien für schnellen Start und Offline-Anzeige zwischenspeichern.
// Liga-Daten kommen weiter live von Sleeper (dort kein Eingriff); die Spielerdatenbank verwaltet loader.js selbst.
const VERSION = '202612181058';
const SHELL = ['./', './index.html', './loader.js', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './fonts/anton.woff2', './fonts/inter-bli.woff2', './fonts/inter-i.woff2', './fonts/inter-sbi.woff2', './fonts/montserrat.woff2', './fonts/anon-b.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open('shell-' + VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shell-') && k !== 'shell-' + VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  // Seite und Skript: zuerst Netz und dabei den Browser-Cache umgehen (no-cache = beim Server nachfragen, sonst bis zu 10 Min. alt),
  // offline aus dem Speicher. Schriften und Icons: zuerst Speicher.
  const fresh = /\/(index\.html)?$|loader\.js$|worker\.js$|\.webmanifest$/.test(u.pathname);
  e.respondWith(fresh
    ? fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then(r => { const c = r.clone(); caches.open('shell-' + VERSION).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))
    : caches.match(e.request).then(h => h || fetch(e.request)));
});
