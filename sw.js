/* Offline copy of the iOS app. Always tries the internet first, so updates arrive straight away. */
const CACHE = "nottin-ios-v3";
const ASSETS = ["safari.html", "firebase-config.js", "manifest.webmanifest", "apple-touch-icon.png", "icon-512.png", "vendor/firebase.js", "vendor/preact.js", "vendor/qrcode.js",
  ...["main", "ui", "state", "auth", "screens", "menu", "live", "repo", "sync", "defaults", "pdf", "util", "prefs", "icons"].map(f => `app/${f}.js`)];

self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(a => new Request("./" + a, { cache: "reload" }))))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/__/")) return;   // leave Google login alone
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request.mode === "navigate" ? e.request : new Request(e.request, { cache: "no-cache" }));
      if (r.ok && !u.search) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {})); }
      return r;
    } catch (err) { const hit = await caches.match(e.request, { ignoreSearch: true }); if (hit) return hit; throw err; }
  })());
});
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window" }).then(l => (l[0] ? l[0].focus() : self.clients.openWindow("./safari.html")))); });
