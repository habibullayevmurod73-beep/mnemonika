/* Yuk Tashuvchi 3D — yadro: renderer, sifat, teksturalar, materiallar, yordamchilar */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TX, loadTextures, surf } from './tex.js';
import { KIT } from './kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { TX, surf };
export { THREE };

export const G = {};                       // umumiy registr (modullar orasida)
export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const rnd = mulberry(20261207);
export const isTouch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && 'ontouchstart' in window);

/* ---------------- Sifat ---------------- */
const Q_KEY = 'yuk3d_quality';
const gpuFast = !isTouch && (() => { try { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); const n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; g.getExtension('WEBGL_lose_context')?.loseContext(); return /RTX|RX (6|7|9)\d{3}|Arc\(?TM\)? [AB]\d|Apple M\d/i.test(n); } catch (e) { return false; } })();
const autoQ = isTouch ? (((navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3) ? 'low' : 'mid') : gpuFast ? 'ultra' : 'high';
export const QUALITY = localStorage.getItem(Q_KEY) || autoQ;
export const setQuality = q => { localStorage.setItem(Q_KEY, q); location.reload(); };
export const Q = {
  low: { pr: 1, shadow: 1024, segX: 220, segZ: 110, grass: 3500, trees: 300, bushes: 120, particles: 1600, rain: 1000, tex: 256, aniso: 2 },
  mid: { pr: Math.min(devicePixelRatio, isTouch ? 1.4 : 1.5), shadow: 2048, segX: 300, segZ: 150, grass: 14000, trees: 520, bushes: 260, particles: 2600, rain: 2000, tex: 512, aniso: 4 },
  high: { pr: Math.min(devicePixelRatio, 2), shadow: 2048, segX: 420, segZ: 210, grass: 42000, trees: 820, bushes: 420, particles: 3600, rain: 3600, tex: 1024, aniso: 8 },
  ultra: { pr: Math.min(devicePixelRatio, 2), shadow: 4096, segX: 420, segZ: 210, grass: 64000, trees: 820, bushes: 420, particles: 5600, rain: 5000, tex: 2048, aniso: 16 }
}[QUALITY] || null;

/* ---------------- Renderer ---------------- */
export const canvas = $('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: QUALITY === 'mid' || QUALITY !== 'low' && isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Q.pr);
renderer.setSize(innerWidth, innerHeight, false); // CSS o'lchamni o'zi boshqaradi (100%)
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = QUALITY === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 2000);
const ANISO = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());

/* ---------------- Protsedura teksturalari ---------------- */
function periodicNoise(size, cells, r) {
  const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const fy = y / size * cells, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % cells;
    for (let x = 0; x < size; x++) {
      const fx = x / size * cells, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells;
      const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
      out[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
  }
  return out;
}
export function fbm(size, cells, oct, pers = 0.5, seed = 1) {
  const r = mulberry(seed), out = new Float32Array(size * size);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct && cells <= size; o++, cells *= 2, amp *= pers) {
    const n = periodicNoise(size, cells, r); for (let i = 0; i < out.length; i++) out[i] += n[i] * amp; tot += amp;
  }
  let mn = 1e9, mx = -1e9; for (let i = 0; i < out.length; i++) { out[i] /= tot; mn = Math.min(mn, out[i]); mx = Math.max(mx, out[i]); }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) / (mx - mn + 1e-6);
  return out;
}
function newCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function toTex(cv, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO; return t;
}
function pixTex(size, fn, srgb = true) {
  const cv = newCanvas(size), ctx = cv.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const c = fn(i, x, y); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = c[3] === undefined ? 255 : c[3];
  }
  ctx.putImageData(img, 0, 0); return { cv, ctx, tex: () => toTex(cv, srgb) };
}
export function normalTex(h, size, strength = 2) {
  return pixTex(size, (i, x, y) => {
    const xl = (x - 1 + size) % size, xr = (x + 1) % size, yu = (y - 1 + size) % size, yd = (y + 1) % size;
    const dx = (h[y * size + xr] - h[y * size + xl]) * strength, dy = (h[yd * size + x] - h[yu * size + x]) * strength;
    const l = Math.hypot(dx, dy, 1);
    return [(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  }, false).tex();
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
function speckle(ctx, size, n, rFn, colFn, seed) {
  const r = mulberry(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * size, y = r() * size, rad = rFn(r), c = colFn(r);
    ctx.fillStyle = c;
    for (const ox of [0, -size, size]) for (const oy of [0, -size, size]) {
      if (x + ox < -rad * 2 || x + ox > size + rad * 2 || y + oy < -rad * 2 || y + oy > size + rad * 2) continue;
      ctx.beginPath(); ctx.ellipse(x + ox, y + oy, rad, rad * (0.6 + r() * 0.5), r() * 3, 0, 7); ctx.fill();
    }
  }
}

export const T = {};
const S = 256;
await loadTextures(Q.tex, ANISO);
{
  const n2 = fbm(S, 16, 3, 0.5, 12);
  const flat = (r, g, b, srgb) => pixTex(4, () => [r, g, b], srgb).tex();
  T.grime = T.corrugated = flat(255, 255, 255, true);
  for (const k of ['dirt', 'mud', 'rock', 'gravel', 'concrete', 'sand', 'soil', 'clay', 'grass', 'asphalt']) { T[k] = TX[k + '_c']; T[k + 'N'] = TX[k + '_n']; }
  T.detailN = TX.rock_n;
  // Ko'lmak maskasi (past chastota)
  const pn = fbm(128, 3, 3, 0.5, 41);
  T.puddle = pixTex(128, i => [pn[i] * 255, pn[i] * 255, pn[i] * 255], false).tex();
  // Suv to'lqini normal xaritasi
  const wn = fbm(256, 8, 4, 0.55, 51); T.waterN = normalTex(wn, 256, 2.2);
  const duck = fbm(256, 8, 5, 0.55, 52), dsp = fbm(256, 64, 2, 0.5, 53);
  T.water = pixTex(256, i => { const t = smooth(0.66, 0.74, duck[i]) * (0.6 + 0.4 * dsp[i]); return mix3([30, 38, 24], [58, 76, 26], t); }).tex();
  // Shina protektori (normal)
  const tread = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const v = y / 256; if (v < 0.28 || v > 0.72) { tread[y * 256 + x] = 0.5; continue; }
    const c = Math.abs(v - 0.5) * 6;
    tread[y * 256 + x] = (Math.sin((x / 256 * 36 + c) * Math.PI * 2) > -0.1 ? 1 : 0) * (Math.abs(v - 0.5) < 0.03 ? 0.4 : 1);
  }
  T.treadN = normalTex(tread, 256, 4);
  // Gusenitsa zvenolari
  const tl = pixTex(128, (i, x, y) => { const u = x / 128; const bar = u < 0.18 ? 1.25 : u > 0.92 ? 0.55 : 1; const pin = Math.abs(y - 64) > 50 ? 0.7 : 1; const g = 58 * bar * pin * (0.9 + 0.2 * n2[(y * 4 % S) * S + (x * 4 % S)]); return [g, g * 0.98, g * 0.95]; });
  T.track = tl.tex();
  const th = new Float32Array(128 * 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) th[y * 128 + x] = x < 23 ? 1 : 0;
  T.trackN = normalTex(th, 128, 5);
  T.bark = TX.bark_c.clone(); T.barkN = TX.bark_n.clone(); for (const t of [T.bark, T.barkN]) { t.repeat.set(2, 2); t.needsUpdate = true; } T.blade = TX.tuft_c; T.bladeN = TX.tuft_n;
  // Yumshoq dog' (soya, tutun)
  { const cv = newCanvas(64), c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64); T.soft = toTex(cv, true, false); }
  { const cv = newCanvas(16), c = cv.getContext('2d'); c.fillStyle = '#fff'; c.beginPath(); c.arc(8, 8, 7, 0, 7); c.fill(); T.dot = toTex(cv, true, false); }
  // G'ildirak izi
  { const cv = newCanvas(64, 128), c = cv.getContext('2d');
    for (let y = 0; y < 128; y += 10) { c.fillStyle = 'rgba(20,14,8,0.9)'; c.beginPath(); c.moveTo(6, y); c.lineTo(32, y + 6); c.lineTo(58, y); c.lineTo(58, y + 5); c.lineTo(32, y + 11); c.lineTo(6, y + 5); c.fill(); }
    c.fillStyle = 'rgba(20,14,8,0.35)'; c.fillRect(4, 0, 56, 128);
    const t = toTex(cv, true, false); t.wrapT = THREE.RepeatWrapping; T.tireMark = t; }
}

/* Yog'och kesimi (yillik halqalar) */
{
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#d9b47a'); g.addColorStop(0.85, '#c79a5c'); g.addColorStop(0.93, '#7a5232'); g.addColorStop(1, '#4a3020');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  c.strokeStyle = 'rgba(120,80,40,.35)'; for (let r = 5; r < 54; r += 3 + Math.random() * 3) { c.lineWidth = 0.8 + Math.random(); c.beginPath(); c.ellipse(64 + Math.random() * 2, 64, r, r * 0.97, 0, 0, 7); c.stroke(); }
  c.strokeStyle = 'rgba(80,50,25,.5)'; c.lineWidth = 1.2; for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); c.stroke(); }
  T.woodEnd = new THREE.CanvasTexture(cv); T.woodEnd.colorSpace = THREE.SRGBColorSpace;
}
/* ---------------- Materiallar ---------------- */
const P = (o) => new THREE.MeshPhysicalMaterial(o);
const Sd = (o) => new THREE.MeshStandardMaterial(o);
export const MAT = {
  orange: P({ color: 0xd9581a, roughness: 0.36, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.22, map: T.grime }),
  bed: Sd({ color: 0xa84a1c, roughness: 0.58, metalness: 0.35, map: T.grime }),
  yellow: P({ color: 0xf5b204, roughness: 0.38, metalness: 0.15, clearcoat: 0.55, clearcoatRoughness: 0.25, map: T.grime }),
  yellowDark: Sd({ color: 0xb98400, roughness: 0.5, metalness: 0.3, map: T.grime }),
  white: P({ color: 0xe6e8ea, roughness: 0.35, metalness: 0.1, clearcoat: 0.5, map: T.grime }),
  plastic: Sd({ color: 0x26282b, roughness: 0.72, metalness: 0.05 }),
  chassis: Sd({ color: 0x2c2f33, roughness: 0.6, metalness: 0.3, map: T.grime }),
  steel: Sd({ color: 0x9aa1a8, roughness: 0.38, metalness: 0.9 }),
  steelDark: Sd({ color: 0x5a6068, roughness: 0.5, metalness: 0.5, map: T.grime }),
  alu: Sd({ color: 0xc9ced3, roughness: 0.3, metalness: 0.95 }),
  chrome: Sd({ color: 0xf2f4f6, roughness: 0.08, metalness: 1 }),
  rubber: Sd({ color: 0x232326, roughness: 0.9, metalness: 0, normalMap: T.treadN, normalScale: new THREE.Vector2(1.2, 1.2) }),
  rim: Sd({ color: 0xb0b4b8, roughness: 0.35, metalness: 0.85 }),
  rimRed: Sd({ color: 0x8c1d18, roughness: 0.4, metalness: 0.6 }),
  glass: P({ color: 0x0b141c, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.55, envMapIntensity: 1.6, side: THREE.DoubleSide }),
  mirror: Sd({ color: 0xffffff, roughness: 0.02, metalness: 1 }),
  interior: Sd({ color: 0x26282b, roughness: 0.85 }),
  seat: Sd({ color: 0x3a3f46, roughness: 0.9 }),
  lamp: Sd({ color: 0xffffff, roughness: 0.1, emissive: 0xfff2d6, emissiveIntensity: 1.6 }),
  amber: Sd({ color: 0xff9a1a, roughness: 0.2, emissive: 0xff7a00, emissiveIntensity: 0.9 }),
  redLamp: Sd({ color: 0x7a0000, roughness: 0.2, emissive: 0xff1a00, emissiveIntensity: 0.7 }),
  red: Sd({ color: 0xc62828, roughness: 0.45, metalness: 0.2 }),
  track: Sd({ color: 0xffffff, map: T.track, normalMap: T.trackN, roughness: 0.75, metalness: 0.6 }),
  sand: Sd({ color: 0xffffff, roughness: 0.96, metalness: 0 }),
  dirt: Sd({ color: 0xffffff, roughness: 0.98, metalness: 0 }),
  stone: Sd({ color: 0xc8c8c8, roughness: 0.82, metalness: 0.02 }),
  bark: Sd({ color: 0xffffff, map: T.bark, normalMap: T.barkN, normalScale: new THREE.Vector2(1.3, -1.3), roughness: 0.95 }),
  wood: Sd({ color: 0xb59c80, roughness: 0.9 }),
  concrete: Sd({ color: 0xffffff, roughness: 0.92 }),
  wall: Sd({ color: 0xffffff, map: T.corrugated, roughness: 0.55, metalness: 0.5 }),
  roof: Sd({ color: 0x7d3226, roughness: 0.6, metalness: 0.4, map: T.corrugated }),
  trackSteel: Sd({ color: 0x77716a, roughness: 0.6, metalness: 0.5 }),
  rubberLug: Sd({ color: 0x2e2e31, roughness: 0.92, metalness: 0 }),
  cabGlass: P({ color: 0x7fb4cc, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.3, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false }),
  black: Sd({ color: 0x1c1d1f, roughness: 0.6 }),
  logEnd: Sd({ color: 0xffffff, map: T.woodEnd, roughness: 0.85 }),
  green: P({ color: 0x2f6a3c, roughness: 0.38, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.22, map: T.grime }),
  blue: P({ color: 0x1f5fa8, roughness: 0.38, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.22, map: T.grime }),
  shadowBlob: new THREE.MeshBasicMaterial({ map: T.soft, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
};

/* Sirtlar: bo'yoq (tirnalgan, changlangan), po'lat, rezina, beton... */
const paint = (k, dirt = 1, m = 1.7, extra) => surf(MAT[k], { mode: 'paint', m, k: 0.26, dirt, ...extra });
for (const k of ['orange', 'yellow', 'green', 'blue', 'white']) paint(k); paint('bed', 1.3, 1.7, { bare: 0.3 }); MAT.tool = MAT.yellow.clone(); surf(MAT.tool, { mode: 'paint', m: 1.5, k: 0.7, dirt: 1.3, bare: 1 }); paint('yellowDark', 1.4); paint('chassis', 1.25); paint('rim', 1.2, 0.9); paint('rimRed', 1.2, 0.9); paint('red');
surf(MAT.steel, { set: 'steel', m: 0.9, k: 0.6 }); surf(MAT.steelDark, { set: 'steel', m: 1.1, k: 0.6, g: 2.0 }); surf(MAT.alu, { set: 'plastic', m: 0.8, k: 0.12, r: 0.6 });
surf(MAT.trackSteel, { set: 'steel', m: 0.7, k: 0.9, g: 2.1 }); surf(MAT.track, { set: 'steel', m: 0.7, k: 0.8, g: 1.7 });
surf(MAT.rubber, { set: 'rubber', m: 0.8, k: 0.7 }); surf(MAT.rubberLug, { set: 'rubber', m: 0.6, k: 0.8 }); MAT.rubber.color.setHex(0xffffff); MAT.rubberLug.color.setHex(0xe8e4de);
surf(MAT.plastic, { set: 'plastic', m: 0.35, k: 0.6 }); surf(MAT.interior, { set: 'plastic', m: 0.35, k: 0.6, wet: 0 }); surf(MAT.seat, { set: 'fabric', m: 0.4, k: 0.9, wet: 0 });
// oynadagi chang va dog': chetlari va pasti kirroq, quyoshga qarshi yaqqolroq ko'rinadi
MAT.glass.onBeforeCompile = sh => { sh.uniforms.tDs = { value: TX.wear_c }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGu; varying vec3 vGp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGu=uv; vGp=position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGu; varying vec3 vGp; uniform sampler2D tDs; float gDs;').replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 g=vec2(vGp.x+vGp.z,vGp.y); float a=texture2D(tDs,g*.55).r, b=texture2D(tDs,g*1.9+.3).g, e=max(smoothstep(.36,.5,abs(vGu.x-.5)),smoothstep(.22,.0,vGu.y)); gDs=clamp((.012+.075*e)*smoothstep(.15,.8,a)+.03*smoothstep(.35,.8,b)*a,0.,.2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.36,.28),clamp(gDs*2.2,0.,1.)); diffuseColor.a=max(diffuseColor.a,diffuseColor.a*.6+gDs*.75); }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+gDs*1.6,.03,1.);'); };
surf(MAT.sand, { set: 'sand', m: 1.6, k: 0.9 }); surf(MAT.dirt, { set: 'clay', m: 1.6, k: 1 }); surf(MAT.stone, { set: 'rock', m: 2.4, k: 1, g: 1.75 }); surf(MAT.wood, { set: 'wood', m: 1.1, k: 0.9 }); surf(MAT.concrete, { set: 'concrete', m: 2.6, k: 0.8 });
surf(MAT.wall, { set: 'metalroof', mode: 'clad', m: 1.7, k: 1 }); surf(MAT.roof, { set: 'metalroof', mode: 'clad', m: 1.7, k: 1 });

MAT.hose = surf(Sd({ color: 0xb8b4ae, roughness: 0.8 }), { set: 'rubber', m: 0.16, k: 1.1 });

/* ---------------- Geometriya yordamchilari ---------------- */
function prep(m, cast = true) { m.castShadow = cast; m.receiveShadow = true; return m; }
export function box(parent, s, p, mat, cast = true) {
  const m = prep(new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), mat), cast);
  m.position.set(p[0], p[1], p[2]); parent.add(m); return m;
}
export function rbox(parent, s, p, mat, r = 0.08, cast = true) {
  const m = prep(new THREE.Mesh(new RoundedBoxGeometry(s[0], s[1], s[2], 3, Math.min(r, s[0] / 2.01, s[1] / 2.01, s[2] / 2.01)), mat), cast);
  m.position.set(p[0], p[1], p[2]); parent.add(m); return m;
}
export function cyl(parent, rt, rb, h, p, mat, rot = [0, 0, 0], seg = 16, cast = true) {
  const m = prep(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat), cast);
  m.position.set(p[0], p[1], p[2]); m.rotation.set(rot[0], rot[1], rot[2]); parent.add(m); return m;
}
export function mesh(parent, geo, mat, p = [0, 0, 0], rot = [0, 0, 0], cast = true) {
  const m = prep(new THREE.Mesh(geo, mat), cast); m.position.set(p[0], p[1], p[2]); m.rotation.set(rot[0], rot[1], rot[2]); parent.add(m); return m;
}
/** Yon profil (z,y) nuqtalaridan X o'qi bo'ylab qalinlik beruvchi geometriya */
export function sideProfile(pts, width, bevel = 0.04) {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, width - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); return g;
}
export function makeTire(r, w) {
  const pts = [], ri = r * 0.62;
  const prof = [[ri, -0.5], [r * 0.8, -0.5], [r * 0.93, -0.47], [r * 0.985, -0.4], [r, -0.3], [r, 0.3], [r * 0.985, 0.4], [r * 0.93, 0.47], [r * 0.8, 0.5], [ri, 0.5]];
  for (const [x, y] of prof) pts.push(new THREE.Vector2(x, y * w));
  const g = new THREE.LatheGeometry(pts, 30); g.rotateZ(Math.PI / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 6);
  return g;
}
export function makeWheel(r, w, opts = {}) {
  const outer = new THREE.Group(), spin = new THREE.Group(); outer.add(spin);
  const dual = opts.dual;
  const offs = dual ? [-w * 0.52, w * 0.52] : [0];
  const tg = makeTire(r, dual ? w * 0.48 : w);
  for (const o of offs) { const t = prep(new THREE.Mesh(tg, MAT.rubber)); t.position.x = o; spin.add(t); }
  const side = opts.side || 1, rimMat = opts.rimMat || MAT.rim;
  const face = (dual ? w * 1.0 : w * 0.5) * side;
  const disc = cyl(spin, r * 0.6, r * 0.6, 0.05, [face * 0.9, 0, 0], rimMat, [0, 0, Math.PI / 2], 24);
  disc.castShadow = false;
  cyl(spin, r * 0.24, r * 0.26, 0.14, [face * 0.95, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 12, false);
  const nuts = opts.nuts || 10;
  for (let i = 0; i < nuts; i++) { const a = i / nuts * Math.PI * 2; cyl(spin, 0.025, 0.025, 0.06, [face * 0.97, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36], MAT.chrome, [0, 0, Math.PI / 2], 6, false); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; const h = box(spin, [0.06, 0.1, 0.14], [face * 0.93, Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48], MAT.black, false); h.rotation.x = -a; }
  return { outer, spin, r };
}
const UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
/** Gidravlik silindr: ikki tayanch nuqta orasida cho'ziladi */
export class Hyd {
  constructor(parent, a, b, rb = 0.11, rr = 0.065, frac = 0.56, mat = MAT.steelDark) {
    this.parent = parent; this.a = a; this.b = b; this.frac = frac; this.L = 0;
    const bg = new THREE.CylinderGeometry(rb, rb, 1, 14); bg.translate(0, 0.5, 0);
    const rg = new THREE.CylinderGeometry(rr, rr, 1, 12); rg.translate(0, 0.5, 0);
    this.barrel = prep(new THREE.Mesh(bg, mat)); this.rod = prep(new THREE.Mesh(rg, MAT.chrome)); this.barrel.userData.keep = this.rod.userData.keep = true;
    const cap = cyl(this.barrel, rb * 1.15, rb * 1.15, 0.08, [0, 1, 0], MAT.steel, [0, 0, 0], 14, false); cap.scale.y = 1;
    this.cap = cap; this.rb = rb; this.rr = rr; this.mat = mat;
    // Blender detallari: tubi (quloq, port), boshchasi (boltli), shtok uchi; truba va shlang uzunlik ma'lum bo'lganda qo'shiladi
    if (KIT.k.butt && !window.__kitDump) { const D = this.det = new THREE.Group(), K = (g, s, m, y) => { const q = prep(new THREE.Mesh(KIT.k[g], m)); q.scale.setScalar(s); q.position.y = y; q.userData.keep = true; D.add(q); return q; }; K('butt', rb, mat, 0); this.gl = K('gland', rb, MAT.steelDark, 1); this.ey = K('eye', rr, MAT.steelDark, 1); cap.visible = false; D.userData.far = 50; KIT.lod.push(D); parent.add(D); }
    parent.add(this.barrel, this.rod);
  }
  update() {
    this.a.getWorldPosition(_a); this.b.getWorldPosition(_b);
    this.parent.worldToLocal(_a); this.parent.worldToLocal(_b);
    _d.subVectors(_b, _a); const len = _d.length(); if (len < 1e-4) return;
    _d.multiplyScalar(1 / len);
    if (!this.L) this.L = len * this.frac;
    this.barrel.position.copy(_a); this.barrel.quaternion.setFromUnitVectors(UP, _d); this.barrel.scale.y = this.L;
    this.cap.scale.y = 1 / this.L;
    this.rod.position.copy(_b); this.rod.quaternion.setFromUnitVectors(UP, _d.negate()); this.rod.scale.y = Math.max(0.15, len - this.L + 0.15);
    if (this.det) { const D = this.det; D.position.copy(this.barrel.position); D.quaternion.copy(this.barrel.quaternion); this.gl.position.y = this.L; this.ey.position.y = len; if (!this.pl) this.plumb(); this.swing(len); }
  }
}
/** Truba, xomut va shlanglar bitta-bitta emas, ikki bo'lak qilib birlashtiriladi (kamroq chizish) */
Hyd.prototype.plumb = function () {
  this.pl = true; const { rb, L, det } = this, r = Math.max(0.011, rb * 0.13), z = rb * 1.3, S = [], Hs = [], M4 = (p, s = 1, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(s, s, s)), tube = (A, p, k) => A.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(a => new THREE.Vector3(...a))), p.length * 5, k, 9));
  const x = rb * 0.42, y1 = L - rb * 0.55; tube(S, [[x, rb * 0.95, z + r], [x, rb * 1.5, z + r * 1.4], [x, y1 - rb * 0.6, z + r * 1.4], [x, y1 - rb * 0.1, z + r], [x, y1, rb * 0.98]], r);
  for (const f of L > 1 ? [0.3, 0.7] : [0.5]) { S.push(KIT.k.clamp.clone().applyMatrix4(M4([x, L * f, z + r * 1.4], r)), new THREE.CylinderGeometry(rb * 1.03, rb * 1.03, r * 1.6, 24, 1, true).translate(0, L * f, 0)); }
  for (const [px, d] of [[x, 1], [-rb * 0.05, 1.25]]) { const rh = r * 1.25; tube(Hs, [[px, rb * 0.75, z + rb * 0.05], [px, rb * 0.35, z + rb * 0.85 * d], [px * 1.4, -rb * 0.9, z + rb * 1.1 * d], [px * 1.6, -rb * 2.4, z + rb * 0.35]], rh); S.push(KIT.k.fitting.clone().applyMatrix4(M4([px, rb * 0.95, z + rb * 0.05 - rh], rh, 2.3))); }
  for (const [A, m] of [[S, MAT.steelDark], [Hs, MAT.hose]]) { const q = prep(new THREE.Mesh(mergeGeometries(A), m)); q.castShadow = false; q.userData.keep = true; det.add(q); if (A === Hs) this.hs = q; } this.eg = this.len0; this.hq = this.hv = 0;
};
/** Shlang tebranishi: silindr tezligi o'zgarsa shlang orqada qolib chayqaladi */
Hyd.prototype.swing = function (len) { const q = this.hs; if (!q) return; const d = clamp(len - (this.eg ?? len), -0.05, 0.05); this.eg = len; this.hv += (d * 9 - this.hq * 0.055 - this.hv * 0.07); this.hq = clamp(this.hq + this.hv * 0.5, -0.22, 0.22); q.rotation.x = this.hq; };
export const V3 = () => new THREE.Vector3();
/** Yog'och xodasi: o'qi z bo'ylab, uchlarida halqali kesim */
const logGeoCache = new Map();
export function logGeo(r, L) {
  const k = r.toFixed(2) + '_' + L.toFixed(1);
  if (!logGeoCache.has(k)) {
    const g = new THREE.CylinderGeometry(r * 0.92, r, L, 12, 3); g.rotateX(Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (Math.abs(z) < L / 2 - 0.01) { const w = 1 + 0.03 * Math.sin(z * 2.3 + p.getX(i) * 9); p.setX(i, p.getX(i) * w); p.setY(i, p.getY(i) * w); } }
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * L / 2);
    g.computeVertexNormals(); logGeoCache.set(k, g);
  }
  return logGeoCache.get(k);
}
export function logMesh(r, L, tint = 0) {
  const bark = MAT.bark.clone(); bark.color.setHSL(0.08, 0.25 + tint * 0.1, 0.62 + tint * 0.12);
  const m = new THREE.Mesh(logGeo(r, L), [bark, MAT.logEnd, MAT.logEnd]); m.castShadow = true; m.receiveShadow = true; return m;
}
