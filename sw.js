/* Network first, saved copy when offline. Only this site's own files; the backend and Drive are never cached. */
var CACHE = 'cpa-conf-v4';
var CORE = ['./', 'index.html', 'style.css', 'ecert.js', 'pwa.js', 'app.js', 'config.js', 'program.html', 'program.js', 'checkin.html', 'checkin.js', 'cert.js', 'map.js', 'account.html', 'account.js', 'organiser.js', 'qr.js', 'assets/icon-192.png', 'assets/logo_cpa.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).catch(function () { }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== CACHE; }).map(function (x) { return caches.delete(x); })); }));
  self.clients.claim();
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  var key = u.origin + u.pathname; // never keep ?b=badge or other query text in the cache
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(key, copy); }); }
    return r;
  }).catch(function () { return caches.match(key).then(function (m) { return m || Response.error(); }); }));
});
