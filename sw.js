const CACHE_NAME = 'calorie-tracker-v4';
const ASSETS = [
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Le chiamate verso Google Apps Script e Open Food Facts non vanno MAI
  // intercettate: non chiamiamo event.respondWith, così il browser le
  // gestisce direttamente, come se il service worker non esistesse.
  // Motivo: Apps Script risponde sempre con un redirect cross-origin
  // (verso script.googleusercontent.com) e Safari fallisce con
  // "Load failed" se un service worker si mette in mezzo a un fetch che
  // segue un redirect cross-origin. Lasciarle passare dirette risolve.
  if (
    req.url.includes('script.google.com') ||
    req.url.includes('script.googleusercontent.com') ||
    req.url.includes('openfoodfacts.org')
  ) {
    return;
  }

  // index.html (e la navigazione in generale) usa una strategia
  // network-first: prova sempre a scaricare l'ultima versione, e usa la
  // cache solo come fallback se sei offline. Così gli aggiornamenti che
  // carichi su GitHub Pages arrivano subito, invece di restare bloccati
  // sulla prima versione salvata.
  if (req.mode === 'navigate' || req.url.endsWith('index.html') || req.url.endsWith('/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Asset statici (icone, manifest): cache-first va bene, cambiano di rado.
  event.respondWith(caches.match(req).then((cached) => cached || fetch(req)));
});
