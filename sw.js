/* Nos repas 1.0.0 : garde les fichiers de l'appli sur l'appareil pour qu'elle s'ouvre sans réseau. */
var CACHE = 'nos-repas-1.0.0-f826176389';
var FICHIERS = ["./","app.js","base.js","core.js","ecrans.js","icon-180.png","icon-192.png","icon-512.png","index.html","manifest.webmanifest","moteur.js","nunito-400.woff2","nunito-600.woff2","nunito-700.woff2","nunito-800.woff2","preact.min.js","style.css"];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FICHIERS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('nos-repas-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || fetch(e.request); }));
});
