/* Yuk Tashuvchi 3D — offline ishlash uchun service worker.
   Yangi versiya chiqarganda VERSION ni o'zgartiring. */
const VERSION = 'yuk3d-v5.1';
const THREE_URL = 'https://unpkg.com/three@0.170.0/';
const TEX = ['asphalt_c.webp', 'asphalt_m.webp', 'asphalt_n.webp', 'bark_c.webp', 'bark_m.webp', 'bark_n.webp', 'barkp_c.webp', 'barkp_m.webp', 'barkp_n.webp', 'brick_c.webp', 'brick_m.webp', 'brick_n.webp', 'burlap_c.webp', 'burlap_m.webp', 'burlap_n.webp', 'bush_c.webp', 'bush_n.webp', 'clay_c.webp', 'clay_m.webp', 'clay_n.webp', 'concrete_c.webp', 'concrete_m.webp', 'concrete_n.webp', 'dirt_c.webp', 'dirt_m.webp', 'dirt_n.webp', 'fabric_c.webp', 'fabric_m.webp', 'fabric_n.webp', 'grass_c.webp', 'grass_m.webp', 'grass_n.webp', 'gravel_c.webp', 'gravel_m.webp', 'gravel_n.webp', 'kit.bin', 'leaf_c.webp', 'leaf_n.webp', 'leather_c.webp', 'leather_m.webp', 'leather_n.webp', 'metalroof_c.webp', 'metalroof_m.webp', 'metalroof_n.webp', 'mud_c.webp', 'mud_m.webp', 'mud_n.webp', 'pine_c.webp', 'pine_n.webp', 'plaster_c.webp', 'plaster_m.webp', 'plaster_n.webp', 'plastic_c.webp', 'plastic_m.webp', 'plastic_n.webp', 'rock_c.webp', 'rock_m.webp', 'rock_n.webp', 'rubber_c.webp', 'rubber_m.webp', 'rubber_n.webp', 'rust_c.webp', 'rust_m.webp', 'rust_n.webp', 'sand_c.webp', 'sand_m.webp', 'sand_n.webp', 'sky_day.webp', 'sky_night.webp', 'sky_over.webp', 'sky_set.webp', 'soil_c.webp', 'soil_m.webp', 'soil_n.webp', 'steel_c.webp', 'steel_m.webp', 'steel_n.webp', 'straw_c.webp', 'straw_m.webp', 'straw_n.webp', 'tile_c.webp', 'tile_m.webp', 'tile_n.webp', 'tuft_c.webp', 'tuft_n.webp', 'twig_c.webp', 'twig_n.webp', 'wear_c.webp', 'wear_m.webp', 'wear_n.webp', 'wood_c.webp', 'wood_m.webp', 'wood_n.webp'].map(f => './tex/' + f);
const JOY = ['asosiy', 'otloq', 'tog', 'karyer', 'daryo', 'ormon', 'qish', 'chol', 'kuz', 'tunnel', 'kol'].map(f => './img/joy/' + f + '.webp');
const SND = ['crane.ogg', 'creak0.ogg', 'creak1.ogg', 'dig.ogg', 'dozer.ogg', 'exc.ogg', 'gravel.ogg', 'pour.ogg', 'pump.ogg', 'track.ogg', 'truck_idle.ogg', 'truck_low.ogg', 'truck_work.ogg'].map(f => './snd/' + f);
const APP = [
  './', './index.html', './manifest.webmanifest',
  './js/core.js', './js/world.js', './js/land.js', './js/town.js', './js/roads.js', './js/fx.js', './js/cockpit.js', './js/vehicles.js', './js/vehicles2.js', './js/timber.js', './js/site.js', './js/crusher.js', './js/vehicles3.js', './js/scenery.js', './js/water.js', './js/nature.js', './js/parts.js', './js/vehicles4.js', './js/vehicles5.js', './js/farm.js', './js/bridge.js', './js/heap.js', './js/goals.js', './js/cull.js', './js/detail.js', './js/soil.js', './js/excs.js', './js/style.js', './js/placekit.js', './js/places.js', './js/rock.js', './js/fine.js', './js/kit.js', './js/tex.js', './js/pipes.js', './js/audio.js', './js/menu.js', './js/post.js', './js/weather.js', './js/settings.js', './js/cabin.js', './js/main.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
  THREE_URL + 'build/three.module.js',
  THREE_URL + 'examples/jsm/objects/Sky.js',
  THREE_URL + 'examples/jsm/geometries/RoundedBoxGeometry.js',
  THREE_URL + 'examples/jsm/utils/BufferGeometryUtils.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APP).then(() => Promise.allSettled([...TEX, ...SND, ...JOY].map(u => c.match(u, { ignoreSearch: true }).then(h => h || c.add(u)))))).then(() => self.skipWaiting()));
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
