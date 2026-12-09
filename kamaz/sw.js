/* Yuk Tashuvchi 3D — offline ishlash uchun service worker.
   Yangi versiya chiqarganda VERSION ni o'zgartiring. */
const VERSION = 'yuk3d-v3.4';
const THREE_URL = 'https://unpkg.com/three@0.170.0/';
const APP = [
  './', './index.html', './manifest.webmanifest',
  './js/core.js', './js/world.js', './js/fx.js', './js/cockpit.js', './js/vehicles.js', './js/vehicles2.js', './js/timber.js', './js/site.js', './js/crusher.js', './js/vehicles3.js', './js/scenery.js', './js/water.js', './js/main.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
  THREE_URL + 'build/three.module.js',
  THREE_URL + 'examples/jsm/objects/Sky.js',
  THREE_URL + 'examples/jsm/geometries/RoundedBoxGeometry.js',
  THREE_URL + 'examples/jsm/utils/BufferGeometryUtils.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('yuk3d-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Three.js kutubxonasi: versiyasi qat'iy, shuning uchun avval keshdan
  if (url.href.startsWith(THREE_URL)) {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // O'yin fayllari: avval tarmoq (yangilanish uchun), internet bo'lmasa — kesh
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
