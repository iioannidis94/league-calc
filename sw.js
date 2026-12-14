// Service worker: η εφαρμογή ανοίγει και offline. Network-first για τα αρχεία του site (ώστε κάθε αλλαγή
// στο GitHub Pages να φαίνεται αμέσως), με fallback στο cache όταν δεν υπάρχει σύνδεση.
const CACHE = "league-calc-v6";
const SHELL = ["./", "index.html", "style.css", "rank.js", "parser.js", "traits.js", "accounts.js", "app.js", "champs.js", "summoners.js", "compare.js", "progress.js", "habits.js",
  "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // Εικόνες champions από Data Dragon: cache-first (δεν αλλάζουν ανά version)
  if (u.hostname === "ddragon.leagueoflegends.com") {
    e.respondWith(caches.open(CACHE + "-dd").then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  if (u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});
