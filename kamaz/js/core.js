/* Yuk Tashuvchi 3D — yadro: renderer, sifat, teksturalar, materiallar, yordamchilar */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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
const autoQ = isTouch ? (((navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3) ? 'low' : 'mid') : 'high';
export const QUALITY = localStorage.getItem(Q_KEY) || autoQ;
export const setQuality = q => { localStorage.setItem(Q_KEY, q); location.reload(); };
export const Q = {
  low: { pr: 1, shadow: 1024, segX: 220, segZ: 110, grass: 3500, trees: 300, bushes: 120, particles: 1600, rain: 1000, tex: 256, aniso: 2 },
  mid: { pr: Math.min(devicePixelRatio, isTouch ? 1.4 : 1.5), shadow: 2048, segX: 300, segZ: 150, grass: 14000, trees: 520, bushes: 260, particles: 2600, rain: 2000, tex: 512, aniso: 4 },
  high: { pr: Math.min(devicePixelRatio, 2), shadow: 2048, segX: 420, segZ: 210, grass: 42000, trees: 820, bushes: 420, particles: 3600, rain: 3600, tex: 512, aniso: 8 }
}[QUALITY] || null;

/* ---------------- Renderer ---------------- */
export const canvas = $('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: QUALITY !== 'low', powerPreference: 'high-performance' });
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
const S = Q.tex;
{
  const n1 = fbm(S, 4, 5, 0.55, 11), n2 = fbm(S, 32, 3, 0.5, 12), n3 = fbm(S, 8, 4, 0.5, 13);
  // O't
  const grass = pixTex(S, i => {
    let c = mix3([46, 70, 26], [96, 118, 44], n1[i]);
    c = mix3(c, [128, 122, 66], smooth(0.62, 0.85, n3[i]) * 0.55);
    return mul3(c, 0.82 + 0.36 * n2[i]);
  });
  { const r = mulberry(5), ctx = grass.ctx;
    for (let i = 0; i < S * 9; i++) {
      const x = r() * S, y = r() * S, l = 3 + r() * 7 * S / 512, a = -1.57 + (r() - 0.5) * 1.2, g = 70 + r() * 80;
      ctx.strokeStyle = `rgba(${g * 0.55 | 0},${g | 0},${g * 0.3 | 0},0.55)`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    } }
  T.grass = grass.tex();
  // Tuproq yo'l
  const dirt = pixTex(S, i => mul3(mix3([104, 84, 60], [146, 120, 88], n3[i]), 0.85 + 0.3 * n2[i]));
  speckle(dirt.ctx, S, S * 3, r => 0.6 + r() * 1.8 * S / 512, r => { const g = 70 + r() * 110; return `rgba(${g | 0},${g * 0.9 | 0},${g * 0.75 | 0},0.7)`; }, 7);
  T.dirt = dirt.tex();
  // Loy
  const mud = pixTex(S, i => mul3(mix3([46, 36, 24], [84, 66, 44], n1[i]), 0.8 + 0.35 * n2[i]));
  speckle(mud.ctx, S, S / 3, r => 3 + r() * 10 * S / 512, () => 'rgba(30,24,16,0.35)', 8);
  T.mud = mud.tex();
  // Tosh/qoya
  const ridge = fbm(S, 6, 5, 0.55, 21);
  const rock = pixTex(S, i => { const rr = 1 - Math.abs(ridge[i] * 2 - 1); return mul3(mix3([96, 94, 90], [158, 154, 146], n3[i]), 0.75 + 0.4 * n2[i] - smooth(0.88, 0.97, rr) * 0.35); });
  T.rock = rock.tex();
  // Shag'al (karyer maydoni)
  const grav = pixTex(S, i => mul3([128, 118, 102], 0.85 + 0.25 * n2[i]));
  speckle(grav.ctx, S, S * 7, r => 1 + r() * 3.2 * S / 512, r => { const g = 90 + r() * 110, w = r() * 20; return `rgba(${g + w | 0},${g + w * 0.5 | 0},${g | 0},0.95)`; }, 9);
  T.gravel = grav.tex();
  // Beton
  const conc = pixTex(S, i => mul3([152, 151, 146], 0.88 + 0.16 * n2[i] - 0.1 * smooth(0.7, 0.95, n1[i])));
  conc.ctx.strokeStyle = 'rgba(60,60,58,0.55)'; conc.ctx.lineWidth = Math.max(1, S / 256);
  conc.ctx.strokeRect(0, 0, S, S); conc.ctx.beginPath(); conc.ctx.moveTo(S / 2, 0); conc.ctx.lineTo(S / 2, S); conc.ctx.stroke();
  T.concrete = conc.tex();
  // Qum
  const sn = fbm(S, 64, 2, 0.5, 31);
  const sand = pixTex(S, (i, x, y) => {
    const rip = 0.5 + 0.5 * Math.sin((y / S * 28 + n1[i] * 5) * Math.PI * 2);
    return mul3(mix3([196, 164, 112], [226, 196, 142], n3[i] * 0.7 + rip * 0.3), 0.9 + 0.18 * sn[i]);
  });
  T.sand = sand.tex();
  const sh = new Float32Array(S * S); for (let i = 0; i < sh.length; i++) sh[i] = sn[i] * 0.5 + n3[i] * 0.5;
  T.sandN = normalTex(sh, S, 3);
  const dh = new Float32Array(S * S); for (let i = 0; i < dh.length; i++) dh[i] = n2[i] * 0.6 + ridge[i] * 0.4;
  T.detailN = normalTex(dh, S, 3.5);
  // Ko'lmak maskasi (past chastota)
  const pn = fbm(128, 3, 3, 0.5, 41);
  T.puddle = pixTex(128, i => [pn[i] * 255, pn[i] * 255, pn[i] * 255], false).tex();
  // Suv to'lqini normal xaritasi
  const wn = fbm(256, 8, 4, 0.55, 51); T.waterN = normalTex(wn, 256, 2.2);
  const duck = fbm(256, 8, 5, 0.55, 52), dsp = fbm(256, 64, 2, 0.5, 53);
  T.water = pixTex(256, i => { const t = smooth(0.66, 0.74, duck[i]) * (0.6 + 0.4 * dsp[i]); return mix3([30, 38, 24], [58, 76, 26], t); }).tex();
  // Texnika kiri (oq asos, dog'lar)
  const gr = fbm(256, 8, 4, 0.55, 61), gs = fbm(256, 64, 2, 0.5, 62);
  T.grime = pixTex(256, i => { const k = 1 - smooth(0.6, 0.95, gr[i]) * 0.14 - gs[i] * 0.05; return [255 * k, 251 * k, 244 * k]; }).tex();
  T.grime.repeat.set(2, 2);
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
  // Po'stloq
  const bk = fbm(256, 4, 4, 0.5, 71);
  T.bark = pixTex(256, (i, x, y) => { const s = 0.5 + 0.5 * Math.sin(x / 256 * 40 * Math.PI + bk[i] * 6); return mul3([92, 70, 50], 0.65 + 0.45 * s * (0.6 + 0.4 * bk[i])); }).tex();
  // Barglar va igna barglar
  const leaf = pixTex(256, i => mul3(mix3([40, 66, 26], [104, 140, 50], n3[(i * 3) % (S * S)]), 0.7 + 0.5 * n2[(i * 5) % (S * S)]));
  speckle(leaf.ctx, 256, 900, r => 2 + r() * 5, r => `rgba(${20 + r() * 40 | 0},${50 + r() * 70 | 0},${15 + r() * 20 | 0},0.6)`, 72);
  T.leaves = leaf.tex();
  const ndl = pixTex(256, i => mul3([30, 58, 30], 0.75 + 0.5 * n2[(i * 7) % (S * S)]));
  { const r = mulberry(73), c = ndl.ctx; for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256, g = 40 + r() * 70; c.strokeStyle = `rgba(${g * 0.45 | 0},${g | 0},${g * 0.4 | 0},0.7)`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 8, y + 4 + r() * 6); c.stroke(); } }
  T.needles = ndl.tex();
  // O't tuplami (alfa)
  { const cv = newCanvas(128), c = cv.getContext('2d'), r = mulberry(81);
    for (let i = 0; i < 46; i++) {
      const x = 8 + r() * 112, h = 50 + r() * 76, bend = (r() - 0.5) * 30, w = 2 + r() * 3, g = 80 + r() * 90;
      c.fillStyle = `rgb(${g * 0.55 | 0},${g | 0},${g * 0.32 | 0})`;
      c.beginPath(); c.moveTo(x - w, 128); c.quadraticCurveTo(x + bend * 0.3, 128 - h * 0.5, x + bend, 128 - h); c.quadraticCurveTo(x + bend * 0.3 + 1, 128 - h * 0.5, x + w, 128); c.fill();
    }
    T.blade = toTex(cv, true, false); }
  // Gofrirlangan devor
  T.corrugated = pixTex(256, (i, x) => { const s = 0.5 + 0.5 * Math.sin(x / 256 * 24 * Math.PI * 2); return mul3([150, 160, 168], 0.7 + 0.35 * s - 0.1 * n1[(i * 2) % (S * S)]); }).tex();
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
  yellow: P({ color: 0xe8a900, roughness: 0.38, metalness: 0.15, clearcoat: 0.55, clearcoatRoughness: 0.25, map: T.grime }),
  yellowDark: Sd({ color: 0xb98400, roughness: 0.5, metalness: 0.3, map: T.grime }),
  white: P({ color: 0xe6e8ea, roughness: 0.35, metalness: 0.1, clearcoat: 0.5, map: T.grime }),
  plastic: Sd({ color: 0x1b1c1e, roughness: 0.72, metalness: 0.05 }),
  chassis: Sd({ color: 0x1d1f22, roughness: 0.6, metalness: 0.55, map: T.grime }),
  steel: Sd({ color: 0x9aa1a8, roughness: 0.38, metalness: 0.9 }),
  steelDark: Sd({ color: 0x3e4349, roughness: 0.5, metalness: 0.75, map: T.grime }),
  alu: Sd({ color: 0xc9ced3, roughness: 0.3, metalness: 0.95 }),
  chrome: Sd({ color: 0xf2f4f6, roughness: 0.08, metalness: 1 }),
  rubber: Sd({ color: 0x18181a, roughness: 0.9, metalness: 0, normalMap: T.treadN, normalScale: new THREE.Vector2(1.2, 1.2) }),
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
  sand: Sd({ color: 0xffffff, map: T.sand, normalMap: T.sandN, roughness: 0.96, metalness: 0 }),
  dirt: Sd({ color: 0xa8714a, map: T.sand, normalMap: T.sandN, roughness: 0.98, metalness: 0 }),
  stone: Sd({ color: 0xc8c8c8, map: T.rock, normalMap: T.detailN, roughness: 0.82, metalness: 0.02 }),
  bark: Sd({ color: 0xffffff, map: T.bark, roughness: 0.95 }),
  wood: Sd({ color: 0x7a5a3a, roughness: 0.9, map: T.bark }),
  concrete: Sd({ color: 0xffffff, map: T.concrete, roughness: 0.92 }),
  wall: Sd({ color: 0xffffff, map: T.corrugated, roughness: 0.55, metalness: 0.5 }),
  roof: Sd({ color: 0x7d3226, roughness: 0.6, metalness: 0.4, map: T.corrugated }),
  black: Sd({ color: 0x0d0d0d, roughness: 0.6 }),
  logEnd: Sd({ color: 0xffffff, map: T.woodEnd, roughness: 0.85 }),
  green: P({ color: 0x2f6a3c, roughness: 0.38, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.22, map: T.grime }),
  blue: P({ color: 0x1f5fa8, roughness: 0.38, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.22, map: T.grime }),
  shadowBlob: new THREE.MeshBasicMaterial({ map: T.soft, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
};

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
  constructor(parent, a, b, rb = 0.11, rr = 0.065, frac = 0.56) {
    this.parent = parent; this.a = a; this.b = b; this.frac = frac; this.L = 0;
    const bg = new THREE.CylinderGeometry(rb, rb, 1, 14); bg.translate(0, 0.5, 0);
    const rg = new THREE.CylinderGeometry(rr, rr, 1, 12); rg.translate(0, 0.5, 0);
    this.barrel = prep(new THREE.Mesh(bg, MAT.steelDark)); this.rod = prep(new THREE.Mesh(rg, MAT.chrome)); this.barrel.userData.keep = this.rod.userData.keep = true;
    const cap = cyl(this.barrel, rb * 1.15, rb * 1.15, 0.08, [0, 1, 0], MAT.steel, [0, 0, 0], 14, false); cap.scale.y = 1;
    this.cap = cap;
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
  }
}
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
