/* Eisenhower Matrix service worker.
 * - Caches the app files so it opens offline.
 * - Network first for the app's own files, so an uploaded update shows up on the next load; the cache is the offline fallback.
 * - Never touches Google API or login-server requests (they are cross-origin and pass straight through).
 * Task data is NOT stored here. The app keeps its own copy in localStorage and removes it on sign out. */
var CACHE = 'em-pwa-v1';
var FONTS = 'em-fonts-v1';
var SHELL = ['./', 'index.html', 'styles.css', 'config.js', 'manifest.webmanifest', 'privacy.html',
  'js/theme.js', 'js/auth.js', 'js/api.js', 'js/core.js', 'js/ui.js', 'js/views.js', 'js/init.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== FONTS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {       // fonts: cache first, refresh in background
    e.respondWith(caches.open(FONTS).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;                                               // Google APIs, login server: untouched

  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok && !url.search) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (m) { return m || (req.mode === 'navigate' ? caches.match('index.html') : undefined); });
  }));
});
