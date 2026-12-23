/* Yuk Tashuvchi 3D — offline ishlash uchun service worker.
   Yangi versiya chiqarganda VERSION ni o'zgartiring. */
const VERSION = 'yuk3d-v4.4';
const THREE_URL = 'https://unpkg.com/three@0.170.0/';
const TEX = ['./tex/asphalt_c.webp', './tex/asphalt_m.webp', './tex/asphalt_n.webp', './tex/bark_c.webp', './tex/bark_m.webp', './tex/bark_n.webp', './tex/barkp_c.webp', './tex/barkp_m.webp', './tex/barkp_n.webp', './tex/brick_c.webp', './tex/brick_m.webp', './tex/brick_n.webp', './tex/burlap_c.webp', './tex/burlap_m.webp', './tex/burlap_n.webp', './tex/bush_c.webp', './tex/bush_n.webp', './tex/clay_c.webp', './tex/clay_m.webp', './tex/clay_n.webp', './tex/concrete_c.webp', './tex/concrete_m.webp', './tex/concrete_n.webp', './tex/dirt_c.webp', './tex/dirt_m.webp', './tex/dirt_n.webp', './tex/fabric_c.webp', './tex/fabric_m.webp', './tex/fabric_n.webp', './tex/grass_c.webp', './tex/grass_m.webp', './tex/grass_n.webp', './tex/gravel_c.webp', './tex/gravel_m.webp', './tex/gravel_n.webp', './tex/leaf_c.webp', './tex/leaf_n.webp', './tex/leather_c.webp', './tex/leather_m.webp', './tex/leather_n.webp', './tex/metalroof_c.webp', './tex/metalroof_m.webp', './tex/metalroof_n.webp', './tex/mud_c.webp', './tex/mud_m.webp', './tex/mud_n.webp', './tex/pine_c.webp', './tex/pine_n.webp', './tex/plaster_c.webp', './tex/plaster_m.webp', './tex/plaster_n.webp', './tex/plastic_c.webp', './tex/plastic_m.webp', './tex/plastic_n.webp', './tex/rock_c.webp', './tex/rock_m.webp', './tex/rock_n.webp', './tex/rubber_c.webp', './tex/rubber_m.webp', './tex/rubber_n.webp', './tex/rust_c.webp', './tex/rust_m.webp', './tex/rust_n.webp', './tex/sand_c.webp', './tex/sand_m.webp', './tex/sand_n.webp', './tex/soil_c.webp', './tex/soil_m.webp', './tex/soil_n.webp', './tex/steel_c.webp', './tex/steel_m.webp', './tex/steel_n.webp', './tex/straw_c.webp', './tex/straw_m.webp', './tex/straw_n.webp', './tex/tile_c.webp', './tex/tile_m.webp', './tex/tile_n.webp', './tex/tuft_c.webp', './tex/tuft_n.webp', './tex/twig_c.webp', './tex/twig_n.webp', './tex/wear_c.webp', './tex/wear_m.webp', './tex/wear_n.webp', './tex/wood_c.webp', './tex/wood_m.webp', './tex/wood_n.webp'];
const APP = [
  './', './index.html', './manifest.webmanifest',
  './js/core.js', './js/world.js', './js/land.js', './js/town.js', './js/roads.js', './js/fx.js', './js/cockpit.js', './js/vehicles.js', './js/vehicles2.js', './js/timber.js', './js/site.js', './js/crusher.js', './js/vehicles3.js', './js/scenery.js', './js/water.js', './js/nature.js', './js/parts.js', './js/vehicles4.js', './js/vehicles5.js', './js/farm.js', './js/tex.js', './js/pipes.js', './js/audio.js', './js/menu.js', './js/post.js', './js/weather.js', './js/settings.js', './js/cabin.js', './js/main.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
  THREE_URL + 'build/three.module.js',
  THREE_URL + 'examples/jsm/objects/Sky.js',
  THREE_URL + 'examples/jsm/geometries/RoundedBoxGeometry.js',
  THREE_URL + 'examples/jsm/utils/BufferGeometryUtils.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APP).then(() => Promise.allSettled(TEX.map(u => c.match(u, { ignoreSearch: true }).then(h => h || c.add(u)))))).then(() => self.skipWaiting()));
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
