const CACHE_NAME = 'grod-suite-shell-v4';
const APP_SHELL = [
  './', './index.html', './manifest.json',
  './js/cloudflare-config.js', './js/shared-database.js', './js/pwa.js',
  './js/suite-brand.js', './newIcon/pwa-icon-192.png', './newIcon/pwa-icon-512.png', './newIcon/pwa-icon-maskable-512.png',
  './newIcon/GRoD_Suite.jpeg', './newIcon/about-avatar.svg', './newIcon/GRoD.png', './newIcon/GSDyno.jpeg',
  './grod/', './grod/index.html', './grod/css/style.css', './grod/js/public-loader.js',
  './grod/js/ui/public-units.js', './grod/js/ui/catalog-client.js', './grod/js/ui/remote-client.js',
  './grod/js/ui/gsdiagParsers.js', './grod/js/ui/charts.js', './grod/js/ui/report.js', './grod/js/ui/app.js', './grod/js/ui/wizard.js',
  './gsdyno/', './gsdyno/index.html', './gsdyno/styles.css', './gsdyno/js/cloudflare-client.js',
  './gsdyno/js/ui/parsers.js', './gsdyno/js/ui/gb_catalog.js', './gsdyno/js/ui/gb_charts.js', './gsdyno/js/ui/ui.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('grod-suite-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
      return response;
    }).catch(async () => (await caches.match(request)) || (await caches.match('./index.html'))));
    return;
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok && response.type === 'basic') caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
    return response;
  })));
});
