// Service Worker der Liga-App: App-Dateien für schnellen Start und Offline-Anzeige zwischenspeichern.
// Liga-Daten kommen weiter live von Sleeper (dort kein Eingriff); die Spielerdatenbank verwaltet loader.js selbst.
const VERSION = '202612240022';
// eigener Cache je Pfad (/app/ und /beta/ teilen sich die Domain, löschen sich aber nicht gegenseitig)
const PRE = 'shell-' + new URL(self.registration.scope).pathname.replace(/\W+/g, '') + '-';
const SHELL = ['./', './index.html', './loader.js', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './fonts/anton.woff2', './fonts/inter-bli.woff2', './fonts/inter-i.woff2', './fonts/inter-sbi.woff2', './fonts/montserrat.woff2', './fonts/anon-b.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(PRE + VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith(PRE) || /^shell-[^-]+$/.test(k) && PRE === 'shell-app-') && k !== PRE + VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  // Seite und Skript: zuerst Netz und dabei den Browser-Cache umgehen (no-cache = beim Server nachfragen, sonst bis zu 10 Min. alt),
  // offline aus dem Speicher. Schriften und Icons: zuerst Speicher.
  const fresh = /\/(index\.html)?$|loader\.js$|worker\.js$|\.webmanifest$/.test(u.pathname);
  e.respondWith(fresh
    ? fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then(r => { const c = r.clone(); caches.open(PRE + VERSION).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))
    : caches.match(e.request).then(h => h || fetch(e.request)));
});
// Mitteilungen der eigenen Ligen (Draft, Trades, Waiver)
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* leer */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Freak Fantasy Football', { body: d.text || '', icon: './icon-192.png', badge: './icon-192.png', tag: (d.league || '') + (d.tag || ''), renotify: true, data: { u: `./?liga=${encodeURIComponent(d.league || '')}${d.view ? '&ansicht=' + encodeURIComponent(d.view) : ''}` } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const u = new URL(e.notification.data?.u || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => x.url.startsWith(self.registration.scope)); return c ? c.focus().then(() => c.navigate(u)).catch(() => self.clients.openWindow(u)) : self.clients.openWindow(u); }));
});
