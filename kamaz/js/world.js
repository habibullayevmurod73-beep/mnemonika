/* Dunyo: relyef, qum maydonlari, osmon, bulutlar, suv, o'simliklar, binolar */
import { clodGeo, soilNoise } from './soil.js';
import { Post } from './post.js';
import { STY, pineLP, leafLP, bushLP, folLP, flat } from './style.js';
import { PLACE } from './places.js';
import { rockGeo } from './rock.js';
import { THREE, G, Q, T, MAT, scene, renderer, clamp, lerp, smooth, rnd, mulberry, box, rbox, cyl, mesh, logMesh, TX, surf } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Land, LandView, GrassRing, makeLandMat, uWet, M_SAND } from './land.js';
export { uWet };

export const ROAD_HW = 6;
export const WATER_Y = -2.34;
export const PILE = { x: -250, z: -30, r: 12, h: 6.2 };
export const DEPOT = { x: 245, z: 0, r: 20 };
export function roadZ(x) { return 22 * Math.sin(x * 0.011 + 0.5) + 8 * Math.sin(x * 0.029); }
DEPOT.z = roadZ(DEPOT.x);
/** Shaharcha: katta yo'lning janubida, tekis maydon (sathi L). Ko'chalar — asfalt */
export const TOWN = { x0: -92, x1: 67, z1: 107, L: -1.5 };
export const STREETS = [
  { id: 'A', p: [[-62, 50], [44, 50]], w: 7 }, { id: 'B', p: [[-62, 88], [44, 88]], w: 7 },
  { id: 'W', p: [[-62, roadZ(-62)], [-62, 88]], w: 7 }, { id: 'M', p: [[-9, roadZ(-9)], [-9, 88]], w: 7 }, { id: 'E', p: [[44, roadZ(44)], [44, 88]], w: 7 }
];
/** Asfaltlangan katta yo'l bo'lagi */
export const ASPH = { x0: -108, x1: 78 };
/** O'rmon kesish maydoni (botqoq ichida) va lesopilka */
export const LOG = { x: 128, z: 0, r: 17 }; LOG.z = roadZ(LOG.x) + 44;
export const SAW = { x: 212, z: 0, r: 21 }; SAW.z = roadZ(SAW.x) - 36;
SAW.unload = { x: SAW.x - 2, z: SAW.z + 9, r: 9 };
/** Qurilish maydoni: qaziladigan tuproq, tekislash/yo'l buyurtmalari */
export const SITE = { x: -45, z: 0, w: 72, D: 2.6, L: 0 }; SITE.z = roadZ(SITE.x) - 60;
/** Dala: o't bilan qoplangan do'ngliklar va daraxtlar */
export const DALA = { x: 37, z: 0, w: 60, d: 46, D: 1.3, L: 0 }; DALA.z = roadZ(DALA.x) - 50;
/* Ferma: ekin dalasi (w×d) va hovli (yz — hovli o'qi); MARKET — shahardagi do'kon oldi */
export const FARM = { x: 37, z: DALA.z - 56, w: 48, d: 24, yz: DALA.z - 34 }, MARKET = { x: 9, z: 26, r: 5.5 };
export function segDist(px, pz, ax, az, bx, bz) { const vx = bx - ax, vz = bz - az, t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1); return Math.hypot(px - ax - vx * t, pz - az - vz * t); }
export function swampMask(x) { return PLACE ? 0 : smooth(70, 95, x) * (1 - smooth(160, 185, x)); }
export function rainMask(x) { return PLACE ? 0 : smooth(-172, -158, x) * (1 - smooth(-112, -92, x)); }
function bumpMask(x) { return smooth(-168, -160, x) * (1 - smooth(-126, -116, x)); }
const townX = x => smooth(-138, TOWN.x0, x) * (1 - smooth(TOWN.x1, 84, x));
function roadY(x) {
  const w = smooth(-180, -150, x) * (1 - smooth(195, 220, x));
  const hills = 5 * Math.sin((x + 180) * 0.028) + 2.5 * Math.sin(x * 0.061 + 2);
  const s = swampMask(x), flat = 1 - 0.8 * smooth(50, 66, x) * (1 - smooth(110, 130, x));   // shahardan botqoqqa tushish: yuk yo'li nishabi 10° dan oshmasin
  return lerp(w * hills * flat * (1 - s) - 2.2 * s, TOWN.L, townX(x));
}
const NOPAD = { q: 0, dp: 0, lg: 0, tr: 0, sm: 0, st: 0, sh: 0, dl: 0, dh: 0, tw: 0, fm: 0, ln: 0 };
export function padMasks(x, z) {
  if (PLACE) return NOPAD;
  const q = (1 - smooth(-190, -168, x)) * (1 - smooth(70, 90, Math.abs(z)));
  const dx = x - DEPOT.x, dz = z - DEPOT.z;
  const dp = (1 - smooth(26, 40, Math.abs(dx))) * (1 - smooth(45, 60, Math.abs(dz)));
  const lg = 1 - smooth(LOG.r - 3, LOG.r + 4, Math.hypot(x - LOG.x, z - LOG.z));
  const tr = 1 - smooth(4.5, 8, segDist(x, z, LOG.x, roadZ(LOG.x), LOG.x, LOG.z - LOG.r + 2));
  const sm = 1 - smooth(SAW.r - 3, SAW.r + 8, Math.hypot(x - SAW.x, z - SAW.z));
  const ox = Math.max(0, Math.abs(x - SITE.x) - SITE.w / 2), oz = Math.max(0, Math.abs(z - SITE.z) - SITE.w / 2);
  const st = 1 - smooth(0, 15, Math.hypot(ox, oz)), sh = Math.abs(x - SITE.x) <= SITE.w / 2 && Math.abs(z - SITE.z) <= SITE.w / 2 ? 1 : 0;
  const ax = Math.max(0, Math.abs(x - DALA.x) - DALA.w / 2), az = Math.max(0, Math.abs(z - DALA.z) - DALA.d / 2);
  const dl = 1 - smooth(0, 14, Math.hypot(ax, az)), dh = ax === 0 && az === 0 ? 1 : 0;
  const fm = 1 - smooth(0, 13, Math.hypot(Math.max(0, Math.abs(x - FARM.x) - 32), Math.max(0, Math.abs(z - DALA.z + 46) - 25))), ln = 1 - smooth(2.6, 4.5, Math.min(segDist(x, z, 1, roadZ(1) - 5, 1, FARM.yz), segDist(x, z, 1, FARM.yz, 12, FARM.yz)));
  const tw = smooth(TOWN.x0 - 12, TOWN.x0, x) * (1 - smooth(TOWN.x1, TOWN.x1 + 10, x)) * smooth(roadZ(x) - 6, roadZ(x) + 2, z) * (1 - smooth(TOWN.z1, TOWN.z1 + 9, z));
  return { q, dp, lg, tr, sm, st, sh, dl, dh, tw, fm, ln };
}
/* tabiiy shovqin: tepaliklar bir xil to'lqin bo'lib ko'rinmasin */
const hsh = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hsh(i, j), hsh(i + 1, j), a), lerp(hsh(i, j + 1), hsh(i + 1, j + 1), a), b); }
export const fbm2 = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + vnoise(x * 4.3 + 1, z * 4.3 + 9) * 0.17;
export const SITE_HILLS = [[-18, -14, 3.2, 7], [14, -20, 2.4, 6], [20, 3, 3.2, 7], [-22, 2, 2.2, 5.5], [-6, -2, 1.4, 4.5], [-2, 30, 1.6, 5]];
/** Soy (drenaj kanali) maydonni g'arbdan sharqqa kesib o'tadi; uchlarida beton quvurlar */
export const STREAM = { dz: 15, hw: 2.6, bank: 2.2, depth: 1.75, WL: 0 };
export const streamZ = x => SITE.z + STREAM.dz + 2.6 * Math.sin((x - SITE.x) * 0.11) + 1.2 * Math.sin((x - SITE.x) * 0.31 + 1);
export function inStream(x, z, m = 0) { return !PLACE && Math.abs(x - SITE.x) < SITE.w / 2 + 2 && Math.abs(z - streamZ(x)) < STREAM.hw + STREAM.bank + m; }
SITE.L = roadY(SITE.x) + 0.25; DALA.L = roadY(DALA.x) + 0.1; STREAM.WL = SITE.L - 0.55;
export const DALA_HILLS = [];
{ const r = mulberry(77); for (let k = 0; k < 15; k++) DALA_HILLS.push([(r() - 0.5) * (DALA.w - 10), (r() - 0.5) * (DALA.d - 10), 0.9 + r() * 1.9, 3.5 + r() * 5]); }
function siteGround(x, z) {
  let h = 0.12 * Math.sin(x * 0.7) * Math.cos(z * 0.6) + 0.08 * Math.sin(x * 1.9 + z * 1.3);
  for (const [hx, hz, hh, hr] of SITE_HILLS) { const d = Math.hypot(x - SITE.x - hx, z - SITE.z - hz) / hr; if (d < 1.6) h += hh * Math.exp(-d * d * 1.6); }
  const rx = x - SITE.x + 30, rz = z - SITE.z + 5; if (rx > 0 && rx < 22) h += 1.3 * Math.exp(-rz * rz / 6) * Math.sin(rx / 22 * Math.PI);
  const sd = Math.abs(z - streamZ(x)), cut = 1 - smooth(STREAM.hw, STREAM.hw + STREAM.bank, sd);
  if (cut > 0) h = lerp(h, -STREAM.depth + 0.1 * Math.sin(x * 1.3), cut);
  return SITE.L + h;
}
function dalaGround(x, z) {
  const lx = x - DALA.x, lz = z - DALA.z;
  let h = 0.35 * Math.sin(lx * 0.21) * Math.cos(lz * 0.17) + 0.15 * Math.sin(lx * 0.7 + lz * 0.5);
  for (const [hx, hz, hh, hr] of DALA_HILLS) { const d = Math.hypot(lx - hx, lz - hz) / hr; if (d < 1.7) h += hh * Math.exp(-d * d * 1.4); }
  return DALA.L + h * smooth(0.6, 6, Math.min(DALA.w / 2 - Math.abs(lx), DALA.d / 2 - Math.abs(lz)));
}
/** Dastlabki tabiiy relyef */
function ground0(x, z) {
  const d = Math.abs(z - roadZ(x)), ry = roadY(x), k = smooth(ROAD_HW + 1, ROAD_HW + 24, d), s = swampMask(x);
  let n = 4 * Math.sin(x * 0.05) * Math.cos(z * 0.07) + 1.6 * Math.sin(x * 0.13 + z * 0.09) + (fbm2(x * 0.045, z * 0.045) - 0.5) * 7 + (d - ROAD_HW) * 0.08;
  const ns = 1.1 * Math.sin(x * 0.21) * Math.cos(z * 0.17) + 0.5 * Math.sin(z * 0.4 + x * 0.1) - 1.3 + smooth(45, 90, d) * 3;
  n = lerp(n, ns, s);
  let h = ry + k * n;
  // g'arbiy tizma: shaharchadan karyerga aylanma yo'l shu yerdan o'tadi
  h += 3 * Math.exp(-(((x + 128) / 13) ** 2)) * smooth(roadZ(x) + 22, roadZ(x) + 48, z);
  const onRoad = 1 - smooth(ROAD_HW - 1, ROAD_HW + 2, d);
  h += bumpMask(x) * onRoad * 0.3 * Math.sin(x * 0.85) * (0.6 + 0.4 * Math.sin(z * 1.3 + x * 0.2));
  if (x < ASPH.x0 || x > ASPH.x1) h += onRoad * 0.06 * Math.sin(x * 2.1 + z * 1.7) * Math.sin(x * 0.7);
  const pm = padMasks(x, z), { q, dp, lg, tr, sm } = pm;
  h = lerp(h, TOWN.L, pm.tw);
  const isl = 1 - smooth(30, 42, Math.hypot(x - LOG.x, z - LOG.z));       // o'rmonli orolcha
  h = lerp(h, Math.max(h, -1.25 + 0.5 * Math.sin(x * 0.31) * Math.cos(z * 0.27)), isl);
  h = lerp(h, -2.45 + 0.1 * Math.sin(x * 0.6) * Math.cos(z * 0.5), smooth(74, 79, x) * (1 - smooth(93, 100, x)) * (1 - smooth(13, 26, Math.abs(z - 60))));   // botqoq ko'rfazi (ko'tarma yo'l joyi)
  h = lerp(h, 0, Math.max(q, dp, sm));
  if (pm.st > 0) h = pm.sh ? siteGround(x, z) : lerp(h, SITE.L, pm.st);
  if (pm.dl > 0 && !pm.sh) h = pm.dh ? dalaGround(x, z) : lerp(h, DALA.L, pm.dl);
  if (pm.fm > 0 && !pm.sh && !pm.dh) h = lerp(h, DALA.L, pm.fm);
  h = lerp(h, -2.0 + 0.08 * Math.sin(x * 1.7) * Math.sin(z * 1.3), tr * (1 - lg));
  h = lerp(h, -1.45 + 0.05 * Math.sin(x * 0.9 + z * 1.1), lg);
  const rim = smooth(110, 150, Math.abs(z)) + smooth(272, 302, Math.abs(x));
  h += rim * (20 + 9 * fbm2(x * 0.06 + 20, z * 0.06)) + (fbm2(x * 0.16, z * 0.16) - 0.5) * 5 * Math.min(1, rim);
  return h;
}
function depth0(x, z, h) {
  const p = padMasks(x, z); if (p.dp > 0.6 || p.lg > 0.7 || p.sm > 0.7) return 0;
  const rim = clamp(smooth(112, 134, Math.abs(z)) + smooth(274, 294, Math.abs(x)), 0, 1);
  if (p.tr > 0.5) return 0.5; if (p.q > 0.8) return 3;
  return lerp(Math.max(4, h - TOWN.L + 3), 1.5, rim) * (1 - 0.6 * swampMask(x) * (h < -1 ? 1 : 0));
}
function splat0(x, z, h, o, slope) {
  const d = Math.abs(z - roadZ(x)), sw = swampMask(x), pm = padMasks(x, z), { q, dp, lg, tr, sm } = pm, asp = x > ASPH.x0 && x < ASPH.x1 ? 1 : 0;
  const road = (1 - smooth(ROAD_HW - 1.5, ROAD_HW + 1, d)) * (1 - Math.max(q, dp));
  const shoulder = smooth(ROAD_HW + 4, ROAD_HW, d) * 0.35 * (1 - Math.max(q, dp));
  const rockN = fbm2(x * 0.09 + 5, z * 0.09);
  const edge = clamp(Math.max(smooth(116, 140, Math.abs(z)), smooth(276, 298, Math.abs(x))) * smooth(0.62, 0.92, rockN * 0.8 + slope * 0.55) + smooth(0.75, 1.1, slope), 0, 1);
  const mud = sw * (h < -1.6 ? 1 : 0.55 + 0.45 * road) + rainMask(x) * road * 0.25;
  const yard = smooth(33, 30, Math.abs(x - FARM.x)) * smooth(10, 8.5, Math.abs(z - FARM.yz));
  o[0] = Math.max(pm.ln * 0.95, yard * 0.5, asp ? 0 : road, asp ? 0 : shoulder, tr * 0.8, sm * 0.55, pm.sh * 0.95) * (1 - sw * 0.7);
  o[1] = Math.max(mud * (1 - lg * 0.5), tr); o[2] = edge * (1 - Math.max(lg, sm, pm.sh));
  o[3] = Math.max(yard * 0.75, q, lg * 0.75, sm * 0.5, pm.sh ? 0.05 : pm.st * 0.8, asp ? 1 - smooth(ROAD_HW + 0.6, ROAD_HW + 2, d) : 0);
  o[4] = dp; o[5] = 0; o[6] = Math.max(rainMask(x), sw * 0.8, 0.25);
}
export const land = new Land();
if (PLACE) { land.init(PLACE.gnd, PLACE.dep, PLACE.spl); for (const [x, z, r, h, m] of PLACE.heaps) land.heap(x - r, x + r, z - r, z + r, m, (a, b) => { const d = Math.hypot(a - x, b - z) / r * (1 + 0.16 * Math.sin(Math.atan2(b - z, a - x) * 3 + x) + 0.07 * Math.sin(Math.atan2(b - z, a - x) * 7 + z)); return d >= 1 ? 0 : h * Math.min(1, (1 - d) * 1.25) * (1 - 0.18 * Math.max(0, 0.35 - d)) + (d < 0.92 ? 0.05 * Math.sin(a * 2.7 + b) * Math.cos(b * 3.1) : 0); }); }
else land.init(ground0, depth0, splat0);
/* karyer qum uyumi */
if (!PLACE) land.heap(PILE.x - PILE.r, PILE.x + PILE.r, PILE.z - PILE.r, PILE.z + PILE.r, M_SAND, (x, z) => {
  const d = Math.hypot(x - PILE.x, z - PILE.z); if (d >= PILE.r) return 0;
  const t = 1 - d / PILE.r; return PILE.h * t * t * (3 - 2 * t) + 0.3 * Math.sin(x * 1.3) * Math.sin(z * 1.1) * t;
});

/* ---------------- Kuzov ichidagi to'kiluvchan yuk ---------------- */
export class SandField {
  constructor({ cx, cz, w, d, nx, nz, parent = scene, y0 = 0, maxH = 99, hide = -0.08, uvScale = 1 / 3, mat = MAT.sand, wall = 99, lip = 99, base = null }) {
    Object.assign(this, { cx, cz, w, d, nx, nz, y0, maxH, hide, wall, lip, out: [0, 0, 0], still: false });
    this.h = new Float32Array(nx * nz);
    this.cw = w / (nx - 1); this.cd = d / (nz - 1); this.area = this.cw * this.cd;
    const K = this.K = Q.tex < 512 ? 2 : 3, vx = this.vx = (nx - 1) * K + 1, vz = this.vz = (nz - 1) * K + 1, geo = new THREE.PlaneGeometry(w, d, vx - 1, vz - 1); geo.rotateX(-Math.PI / 2);   // ko'rinadigan yuza hisob to'ridan mayda
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + cx) * uvScale, (pos.getZ(i) + cz) * uvScale);
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.position.set(cx, y0, cz); this.mesh.userData.keep = true; parent.add(this.mesh);
    this.B = new Float32Array(nx * nz); if (base) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) this.B[j * nx + i] = base(cz + (j - (nz - 1) / 2) * this.cd);   // pol shakli (orqadagi ko'tarilgan lab)
    // kesakli yuza: doimiy notekislik va ustida yotgan kesaklar
    this.N = new Float32Array(vx * vz); for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + cx, z = pos.getZ(i) + cz; this.N[i] = soilNoise(x, z); }
    const D = this.D = [], r = mulberry(131 + nx), nC = Q.tex < 512 ? 90 : 260; for (let i = 0; i < nC; i++) { const q = r(), big = i % 8 === 0; D.push({ x: (r() - 0.5) * w * 0.94, z: (r() - 0.5) * d * 0.95, r: big ? 0.05 + q * 0.06 : 0.016 + q * q * 0.036, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28)) }); }
    const C = this.cl = new THREE.InstancedMesh(clodGeo(), mat, nC); C.castShadow = C.receiveShadow = true; C.userData.keep = true; C.frustumCulled = false; C.visible = false; this.mesh.add(C);
    this.dirty = true; this._vol = 0;
  }
  fill(fn) { for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.h[j * this.nx + i] = Math.max(0, fn(this.cx + (i - (this.nx - 1) / 2) * this.cw, this.cz + (j - (this.nz - 1) / 2) * this.cd)); this.dirty = true; }
  sample(x, z) {
    const fx = (x - this.cx) / this.cw + (this.nx - 1) / 2, fz = (z - this.cz) / this.cd + (this.nz - 1) / 2;
    if (fx < 0 || fz < 0 || fx >= this.nx - 1 || fz >= this.nz - 1) return 0;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, n = this.nx, h = this.h, k = j * n + i;
    return (h[k] * (1 - tx) + h[k + 1] * tx) * (1 - tz) + (h[k + n] * (1 - tx) + h[k + n + 1] * tx) * tz + this.B[k];
  }
  inside(x, z) { return Math.abs(x - this.cx) < this.w / 2 - this.cw && Math.abs(z - this.cz) < this.d / 2 - this.cd; }
  _cells(x, z, rad, cb) {
    const fx = (x - this.cx) / this.cw + (this.nx - 1) / 2, fz = (z - this.cz) / this.cd + (this.nz - 1) / 2;
    const ri = Math.ceil(rad * 1.5 / this.cw), rj = Math.ceil(rad * 1.5 / this.cd);
    const i0 = Math.max(0, Math.floor(fx) - ri), i1 = Math.min(this.nx - 1, Math.ceil(fx) + ri);
    const j0 = Math.max(0, Math.floor(fz) - rj), j1 = Math.min(this.nz - 1, Math.ceil(fz) + rj);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i - fx) * this.cw, dz = (j - fz) * this.cd, d2 = dx * dx + dz * dz;
      if (d2 > rad * rad * 2.25) continue;
      cb(j * this.nx + i, Math.exp(-d2 / (rad * rad * 0.5)));
    }
    return [i0, i1, j0, j1];
  }
  /** Shu katakda yuk ko'pi bilan qancha baland turadi: bort balandligi + tabiiy qiyalik bilan uyum */
  top(k) { const i = k % this.nx, j = (k / this.nx) | 0; return Math.min(this.maxH, this.wall + 0.7 * Math.min(i, this.nx - 1 - i) * this.cw, this.lip + 0.7 * j * this.cd); }
  /** Yuk tushgan joyida uyum bo'ladi, tik joylari ag'dariladi; bortdan oshgani qaytariladi (m³) */
  add(x, z, vol, rad = 0.8) {
    let sum = 0; this._cells(x, z, rad, (k, w) => { sum += w; });
    if (sum <= 0) return vol;
    let over = 0; const bb = this._cells(x, z, rad, (k, w) => { this.h[k] += vol * w / sum / this.area; }); this.relax(bb);
    for (let j = Math.max(0, bb[2] - 6), j1 = Math.min(this.nz - 1, bb[3] + 6); j <= j1; j++) for (let i = 0; i < this.nx; i++) { const k = j * this.nx + i, t = this.top(k); if (this.h[k] > t) { const e = Math.min(this.h[k] - t, vol / this.area - over / this.area); if (e > 0) { this.h[k] -= e; over += e * this.area; } } }
    this.still = false; this.dirty = true; return over;
  }
  /** Qiya kuzovda yuk oqimi. tz, tx — og'ish (oldi/chapi baland bo'lsa musbat; tezlanish ham qo'shilgan), lip — orqadagi to'siq balandligi.
   *  Yupqa qatlam po'lat polda osonroq sirg'aladi, qalin uyum o'z tabiiy qiyaligigacha turadi. Orqadan chiqqan hajm (m³) qaytadi, this.out — uch bo'lakda */
  flow(dt, tz, tx, lip, stick = 0) {
    const { nx, nz, h, B, cw, cd, out } = this, key = Math.round(tz * 60) + ',' + Math.round(tx * 60) + ',' + Math.round(lip * 20); out[0] = out[1] = out[2] = 0;
    if (this.still && this.key === key) return 0; this.key = key; let mv = 0, vol = 0; const n = dt > 0.025 ? 2 : 1, st = dt / n;
    const mu = q => (q > 0.4 ? 0.7 : 0.48 + 0.55 * q) + stick;
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < nx; i++) {                                                        // orqa chet
        const q = h[i]; if (q < 1e-5) continue; let f;
        if (lip > 0.02) f = Math.max(0, q - lip) * 0.35; else { const e = tz + q / cd - mu(q); if (e <= 0) continue; f = Math.min(q * Math.min(0.6, Math.min(3.4, 0.6 + e * 2.4) * st / cd), e * cd * 0.5); }
        if (f > 1e-6) { h[i] -= f; out[Math.min(2, (i * 3 / nx) | 0)] += f * this.area; vol += f * this.area; mv += f; }
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const a = j * nx + i;
        if (j < nz - 1) { const b = a + nx, g = (h[b] + B[b] - h[a] - B[a]) / cd + tz, src = g > 0 ? b : a, q = h[src], e = Math.abs(g) - mu(q); if (e > 0 && q > 1e-5) { const f = Math.min(q * Math.min(0.45, Math.min(3.4, 0.6 + e * 2.4) * st / cd), e * cd * 0.4); h[src] -= f; h[g > 0 ? a : b] += f; mv += f; } }
        if (i < nx - 1) { const b = a + 1, g = (h[b] - h[a]) / cw + tx, src = g > 0 ? b : a, q = h[src], e = Math.abs(g) - mu(q); if (e > 0 && q > 1e-5) { const f = Math.min(q * Math.min(0.45, Math.min(3.4, 0.6 + e * 2.4) * st / cw), e * cw * 0.4); h[src] -= f; h[g > 0 ? a : b] += f; mv += f; } }
      }
    }
    this.still = mv < 2e-4; if (mv > 0) this.dirty = true; return vol;
  }
  /** Silkinishda yukning tepasidan (side tomondan) to'kilishi */
  shave(vol, side = 0) {
    const { nx, h } = this; let s = 0; const wt = k => { const u = (k % nx) / (nx - 1) * 2 - 1; return h[k] * h[k] * h[k] * (1 + 0.9 * u * side); };
    for (let k = 0; k < h.length; k++) s += wt(k); if (s <= 0) return; const q = vol / this.area / s; for (let k = 0; k < h.length; k++) h[k] = Math.max(0, h[k] - wt(k) * q); this.still = false; this.dirty = true;
  }
  remove(x, z, vol, rad = 0.9) {
    let sum = 0; this._cells(x, z, rad, (k, w) => { sum += this.h[k] * w; });
    if (sum <= 1e-6) return 0;
    const take = Math.min(vol, sum * this.area);
    const bb = this._cells(x, z, rad, (k, w) => { this.h[k] = Math.max(0, this.h[k] - take * this.h[k] * w / sum / this.area); });
    this.relax(bb); this.dirty = true; return take;
  }
  relax(bb, iters = 6) {
    let [i0, i1, j0, j1] = bb; const n = this.nx, h = this.h, limX = 0.72 * this.cw, limZ = 0.72 * this.cd;
    for (let it = 0; it < iters; it++) {
      i0 = Math.max(0, i0 - 1); j0 = Math.max(0, j0 - 1); i1 = Math.min(this.nx - 1, i1 + 1); j1 = Math.min(this.nz - 1, j1 + 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const a = j * n + i;
        if (i < this.nx - 1) { const b = a + 1, df = h[a] - h[b]; if (Math.abs(df) > limX) { const m = (Math.abs(df) - limX) * 0.45 * Math.sign(df); h[a] -= m; h[b] += m; } }
        if (j < this.nz - 1) { const b = a + n, df = h[a] - h[b]; if (Math.abs(df) > limZ) { const m = (Math.abs(df) - limZ) * 0.45 * Math.sign(df); h[a] -= m; h[b] += m; } }
      }
    }
  }
  volume() { let s = 0; for (let i = 0; i < this.h.length; i++) s += this.h[i]; return s * this.area; }
  scale(k) { for (let i = 0; i < this.h.length; i++) this.h[i] *= k; this.still = false; this.dirty = true; }
  clear() { this.h.fill(0); this.still = false; this.dirty = true; }
  update() {
    if (this.cl.material !== this.mesh.material) this.cl.material = this.mesh.material;
    if (!this.dirty) return; this.dirty = false;
    const { K, vx, vz, nx, nz, h, B, N, w, d } = this, g = this.mesh.geometry, P = g.attributes.position.array, no = g.attributes.normal.array, dx = w / (vx - 1), dz = d / (vz - 1); let any = false;
    for (let j = 0; j < vz; j++) { const jj = Math.min(nz - 2, (j / K) | 0), tz = j / K - jj; for (let i = 0; i < vx; i++) { const ii = Math.min(nx - 2, (i / K) | 0), tx = i / K - ii, k = jj * nx + ii, a = (1 - tx) * (1 - tz), b = tx * (1 - tz), c = (1 - tx) * tz, e = tx * tz, q = h[k] * a + h[k + 1] * b + h[k + nx] * c + h[k + nx + 1] * e, v = j * vx + i;
      if (q > 0.004) { any = true; P[v * 3 + 1] = q + B[k] * a + B[k + 1] * b + B[k + nx] * c + B[k + nx + 1] * e + N[v] * Math.min(1, q * 4); } else P[v * 3 + 1] = this.hide; } }
    for (let j = 0; j < vz; j++) for (let i = 0; i < vx; i++) { const v = j * vx + i, a = i ? v - 1 : v, b = i < vx - 1 ? v + 1 : v, c = j ? v - vx : v, e = j < vz - 1 ? v + vx : v, sx = (P[b * 3 + 1] - P[a * 3 + 1]) / ((b - a) * dx), sz = (P[e * 3 + 1] - P[c * 3 + 1]) / ((e - c) / vx * dz), l = 1 / Math.hypot(sx, 1, sz); no[v * 3] = -sx * l; no[v * 3 + 1] = l; no[v * 3 + 2] = -sz * l; }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; this.cl.visible = any; if (!any) return;
    for (let i = 0; i < this.D.length; i++) { const o = this.D[i], v = Math.round((o.z / d + 0.5) * (vz - 1)) * vx + Math.round((o.x / w + 0.5) * (vx - 1)), ii = Math.round((o.x / w + 0.5) * (nx - 1)), jj = Math.round((o.z / d + 0.5) * (nz - 1)), ok = h[jj * nx + ii] > o.r * 1.1; cM.compose(cP.set(o.x, P[v * 3 + 1] + o.r * 0.25, o.z), o.q, cS.setScalar(ok ? o.r : 1e-5)); this.cl.setMatrixAt(i, cM); } this.cl.instanceMatrix.needsUpdate = true;
  }
}
const cM = new THREE.Matrix4(), cP = new THREE.Vector3(), cS = new THREE.Vector3();
const region = (cx, cz, r) => { let v = 0, ver = -1; return { cx, cz, r, volume() { if (ver !== land.ver) { ver = land.ver; v = land.volume(cx, cz, r); } return v; }, sample: (x, z) => Math.hypot(x - cx, z - cz) < r ? Math.max(0, land.height(x, z) - land.ground(x, z)) : 0, add: (x, z, v, rad) => land.add(x, z, v, rad, M_SAND), remove: (x, z, v, rad) => land.remove(x, z, v, rad), inside: (x, z) => Math.hypot(x - cx, z - cz) < r }; };
export const quarryF = region(PILE.x, PILE.z, 17), depotF = region(DEPOT.x, DEPOT.z, 23);
export const QUARRY_VOL0 = Math.max(1, quarryF.volume());
export const inDala = (x, z, m = 0) => !PLACE && Math.abs(x - DALA.x) < DALA.w / 2 + m && Math.abs(z - DALA.z) < DALA.d / 2 + m;
export const inTown = (x, z, m = 0) => !PLACE && x > TOWN.x0 - m && x < TOWN.x1 + m && z > roadZ(x) - m && z < TOWN.z1 + m;
export const fields = [land];
/** Jonli suv (water.js) ulanadi: chuqurlik va sath shu yerdan so'raladi */
export const WATER = { depth: null, level: null };
export function waterDepth(x, z) { if (WATER.depth) return WATER.depth(x, z); return inStream(x, z) ? Math.max(0, STREAM.WL - terrainH(x, z)) : 0; }
export function waterLevel(x, z) { return WATER.level ? WATER.level(x, z) : STREAM.WL; }
export function fieldAt(x, z) { return land.inside(x, z) ? land : null; }
/** Hozirgi yer sathi / qazib bo'lmaydigan asos / dastlabki sath */
/** Ko'prik taxtasi: ustida yurilganda yer o'rnida shu sath */
export const DECKS = [];
/** y — so'rayotgan narsaning balandligi: ko'prik tagida turgan texnika uchun to'shama hisobga olinmaydi */
export function terrainH(x, z, y = 1e9) { const h = land.height(x, z); for (const d of DECKS) if (Math.abs(z - d.z) < d.L / 2 && Math.abs(x - d.x) < d.w / 2 + 1) { const q = d.at(x, z); if (h < q && y > q - 0.75) return q; } return h; }
export function baseH(x, z) { return land.rock(x, z); }
export function groundH(x, z) { return land.ground(x, z); }
export function surface(x, z) {
  if (PLACE) return surfP(x, z);
  const d = Math.abs(z - roadZ(x)), r = rainMask(x) * G.weather, pad = padMasks(x, z), water = waterDepth(x, z), k = land.idx(x, z), up = land.H[k] - land.S0[k];
  const hard = land.K[k] === 1 && up < 0.05, loose = land.U[k] ? Math.max(0, up) : 0, packed = land.P[k] / 255;
  // botqoqda ko'tarma yo'l: suvdan baland to'kilgan quruq tuproq ushlab turadi
  const dry = land.U[k] ? smooth(0.25, 0.75, land.H[k] - WATER_Y) : 0, sw = swampMask(x) * (1 - 0.95 * dry);
  const mud = hard ? 0 : Math.max(sw * (1 - 0.97 * pad.lg) * (1 - 0.45 * pad.tr), r * (d > ROAD_HW ? 0.35 : 0.12), water > 0.05 ? Math.min(1, 0.45 + water * 0.6) : 0, loose > 0.1 && packed < 0.7 ? Math.min(0.5, loose) * smooth(0.45, 0.8, moistAt(x, z)) : 0);
  return { mud, water, rain: r, road: d < ROAD_HW || hard, sand: loose > 0.12 && packed < 0.6, dirt: !!land.U[k], hard, loose, pad, snow: land.E ? smooth(0.02, 0.25, land.snowAt(x, z)) : 0 };
}
function surfP(x, z) {
  const k = land.idx(x, z), up = land.H[k] - land.S0[k], loose = land.U[k] ? Math.max(0, up) : 0, packed = land.P[k] / 255, deck = terrainH(x, z) > land.height(x, z) + 0.02, water = deck ? 0 : waterDepth(x, z), i = (clamp(Math.round(z + 160), 0, 320) * 641 + clamp(Math.round(x + 320), 0, 640)) * 8, sp = land.sp;
  const mud = deck ? 0 : Math.max(water > 0.05 ? Math.min(1, 0.4 + water * 0.55) : 0, PLACE.mudAt && !land.E ? PLACE.mudAt(x, z) : 0, loose > 0.1 && packed < 0.7 ? Math.min(0.5, loose) * smooth(0.45, 0.8, moistAt(x, z)) : 0);
  return { mud, water, rain: 0, road: deck || sp[i] + sp[i + 3] > 130, sand: loose > 0.12 && packed < 0.6 || sp[i + 5] > 150, dirt: !!land.U[k], hard: deck, loose, pad: NOPAD, snow: land.E ? smooth(0.02, 0.25, land.snowAt(x, z)) : 0 };
}
/** Tuproq namligi 0…1: yomg'ir, botqoq, suv yaqini */
export function moistAt(x, z) {
  if (PLACE) return waterDepth(x, z) > 0.02 ? 0.95 : PLACE.wet * 0.45;
  const y = terrainH(x, z), r = rainMask(x) * G.weather * 0.75, sw = swampMask(x) * smooth(1.2, -0.2, y - WATER_Y) * 0.9, wd = waterDepth(x, z);
  return clamp(Math.max(r, sw, wd > 0.02 ? 0.95 : 0, wd <= 0.02 && inStream(x, z) ? 0.6 : 0), 0, 1);
}
export const inDepot = (x, z) => !PLACE && (x - DEPOT.x) ** 2 + (z - DEPOT.z) ** 2 < DEPOT.r * DEPOT.r;
export const inQuarry = (x, z) => !PLACE && x < -168 && Math.abs(z) < 75;
export const inLog = (x, z) => !PLACE && Math.hypot(x - LOG.x, z - LOG.z) < LOG.r;
export const inSawUnload = (x, z) => !PLACE && Math.hypot(x - SAW.unload.x, z - SAW.unload.z) < SAW.unload.r;

/* ---------------- Osmon, quyosh, bulutlar, atrof-muhit yoritilishi ---------------- */
export const SUN_DIR = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(52), THREE.MathUtils.degToRad(140));
/* Haqiqiy osmon suratlari (Poly Haven, CC0): kunduz, bulutli, shafaq, tun. Har biri quyoshi o'yin quyoshiga to'g'ri keladigan qilib buriladi.
   Akslar va yumshoq yorug'lik (environment) ham shu osmondan olinadi va ob-havo o'zgarganda yangilanadi. */
const SKYU = { sD: { value: TX.sky_day }, sO: { value: TX.sky_over }, sS: { value: TX.sky_set }, sN: { value: TX.sky_night }, uOff: { value: new THREE.Vector4() }, uMix: { value: new THREE.Vector3(0, 0, 1) }, uFogC: { value: new THREE.Color(0xa9bccb) }, uFogK: { value: 0 }, uFlash: { value: 0 }, uG: { value: 0 }, gH: { value: new THREE.Color() }, gM: { value: new THREE.Color() }, gT: { value: new THREE.Color() } };
if (PLACE && PLACE.skyG && STY) { SKYU.uG.value = 1; ['gH', 'gM', 'gT'].forEach((k, i) => SKYU[k].value.setHex(PLACE.skyG[i])); }
const skyMat = env => new THREE.ShaderMaterial({ uniforms: { ...SKYU, uEnv: { value: env } }, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D sD,sO,sS,sN; uniform vec4 uOff; uniform vec3 uMix,uFogC; uniform float uEnv,uFogK,uFlash,uG; uniform vec3 gH,gM,gT; varying vec3 vDir;
    float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
    vec3 smp(sampler2D t,float u,float v,float o){ vec3 c=texture2D(t,vec2(fract(u-o),v)).rgb; return pow(c,vec3(2.4))*6.; }
    void main(){ vec3 d=normalize(vDir); float u=atan(d.z,d.x)*.15915494+.5, el=asin(clamp(d.y,-1.,1.))*57.29578, v=clamp((90.-el)/94.,.0005,.9985);
      float ov=uMix.x, gd=uMix.y, dy=uMix.z; vec3 c=vec3(0.);
      if(dy>.004){ vec3 k=smp(sD,u,v,uOff.x); k=max(mix(vec3(dot(k,vec3(.25,.6,.15))),k,1.18),0.)*.92; if(gd>.004) k=mix(k,smp(sS,u,v,uOff.z)*1.15,gd); if(ov>.004) k=mix(k,smp(sO,u,v,uOff.y)*1.35*vec3(1.02,1.,.97),ov); c=k*dy; }
      if(dy<.996) c+=smp(sN,u,v,uOff.w)*vec3(1.1,1.5,2.3)*(1.-dy)*(1.-ov*.7);
      if(uG>.5){ float t=clamp(d.y,0.,1.); vec3 k=mix(gH,gM,smoothstep(0.,.22,t)); k=mix(k,gT,smoothstep(.16,.75,t)); vec2 q=d.xz/(d.y+.12); float w=ns(q*vec2(.8,3.2)+7.)*.6+ns(q*vec2(2.1,8.)+3.)*.4; k=mix(k,gH*1.12+.04,smoothstep(.56,.82,w)*smoothstep(.05,.2,t)*.5); c=mix(c,k*1.25,dy*(1.-ov)); }
      c+=uFlash*vec3(.5,.55,.7);
      if(uEnv>.5){ float l=dot(c,vec3(.3,.55,.15)); c=mix(vec3(l)*vec3(1.03,1.,.97),c,.55); vec3 g=vec3(.115,.105,.072)*(.12+dy*(1.6-ov*.8)); c=mix(g,c,smoothstep(-3.,1.5,el)); }
      else c=mix(c,uFogC,max(uFogK,(1.-smoothstep(0.,7.,el))*.72));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
export const sky = new THREE.Mesh(new THREE.SphereGeometry(1600, 64, 32), skyMat(0)); sky.renderOrder = -3; sky.frustumCulled = false; scene.add(sky);
export const clouds = new THREE.Object3D();
const envS = new THREE.Scene(); envS.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), skyMat(1)));
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null, envKey = '', envAt = -9;
function refreshEnv(t) { const m = SKYU.uMix.value, k = [m.x * 12 | 0, m.y * 12 | 0, m.z * 12 | 0, SKYU.uOff.value.x * 60 | 0].join(); if (k === envKey || (envRT && Math.abs(t - envAt) < 1.2)) return; envKey = k; envAt = t; const fl = SKYU.uFlash.value; SKYU.uFlash.value = 0; const rt = pmrem.fromScene(envS, 0, 0.1, 100); SKYU.uFlash.value = fl; scene.environment = rt.texture; if (envRT) envRT.dispose(); envRT = rt; }
{ const u = Math.atan2(SUN_DIR.z, SUN_DIR.x) / 6.283185 + 0.5; SKYU.uOff.value.set(u - 214.1 / 360, u - 209.4 / 360, u - 217.6 / 360, 0); refreshEnv(0); }
export const setFlash = f => { SKYU.uFlash.value = f; };
/* Yulduzlar (tunda ko'rinadi) */
const stars = (() => {
  const n = 1400, p = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { do v.set(Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1); while (v.lengthSq() > 1 || v.y < 0.06); v.normalize().multiplyScalar(1400); p.set([v.x, v.y, v.z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  m.renderOrder = -2; m.frustumCulled = false; scene.add(m); return m;
})();
const DEG = Math.PI / 180, SUNV = new THREE.Vector3();
/** Kun vaqti (soat 0–24) bo'yicha quyosh/oy holati. Qaytaradi: day (0 tun … 1 kun), gold (shafaq), el (quyosh balandligi, °) */
export function dayLight(hour) {
  const h = ((hour % 24) + 24) % 24;
  let el, az;
  if (h >= 5.5 && h <= 19.5) { const f = (h - 5.5) / 14; el = 58 * Math.sin(Math.PI * f) - 4; az = 75 + 190 * f; }
  else { const f = ((h - 19.5 + 24) % 24) / 10; el = -30 * Math.sin(Math.PI * f) - 4; az = 265 + 190 * f; }
  if (PLACE && PLACE.sun) az += PLACE.sun; if (PLACE && PLACE.el && STY) el = PLACE.el; const day = smooth(-5, 9, el), gold = smooth(22, 3, el) * smooth(-6, 1, el);
  SUNV.setFromSphericalCoords(1, (90 - el) * DEG, az * DEG); { const u = Math.atan2(SUNV.z, SUNV.x) / 6.283185 + 0.5; SKYU.uOff.value.set(u - 214.1 / 360, u - 209.4 / 360, u - 217.6 / 360, 0); }
  // yorug'lik yo'nalishi: kunduzi quyosh (kamida 6°), tunda oy
  if (day > 0.04) SUN_DIR.setFromSphericalCoords(1, (90 - Math.max(el, 6)) * DEG, az * DEG);
  else SUN_DIR.setFromSphericalCoords(1, 50 * DEG, (az + 180) * DEG);
  return { day, gold, el, h };
}
export function updateSky(rainI, t, D = { day: 1, gold: 0 }) {
  SKYU.uMix.value.set(smooth(0.05, 0.75, rainI), D.gold, D.day); SKYU.uFogC.value.copy(scene.fog.color); refreshEnv(t);
  scene.environmentIntensity = lerp(0.82, 0.45, rainI) * lerp(0.5, 1, D.day);
  stars.material.opacity = (1 - smooth(0, 0.5, D.day)) * (1 - rainI) * 0.9; stars.visible = stars.material.opacity > 0.01;
}

/* ---------------- Relyef (teksturali, aralashtirilgan) ---------------- */
export let view = null, grassRing = null;
export function buildTerrain() {
  view = new LandView(land, makeLandMat()); if (PLACE) return;
  // Botqoq suvi
  const wg = new THREE.PlaneGeometry(88, 290, 1, 1); wg.rotateX(-Math.PI / 2);
  const wuv = wg.attributes.uv; for (let i = 0; i < wuv.count; i++) wuv.setXY(i, wuv.getX(i) * 22, wuv.getY(i) * 72);
  const wm = new THREE.MeshStandardMaterial({ map: T.water, normalMap: T.waterN, normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.05, metalness: 0.05, transparent: true, opacity: 0.9, envMapIntensity: 1.3 }); if (Post.can) { wm.blending = THREE.CustomBlending; wm.blendSrc = THREE.SrcAlphaFactor; wm.blendDst = THREE.OneMinusSrcAlphaFactor; wm.blendSrcAlpha = THREE.ZeroFactor; wm.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; }
  G.water = new THREE.Mesh(wg, wm); G.water.position.set(128, WATER_Y, 0); G.water.receiveShadow = true; scene.add(G.water);
  // soy suvi: o'zan bo'ylab tasma, oqim yo'nalishida harakatlanadi
  {
    const n = 90, pos = [], uv = [], idx = [], L = SITE.w + 6;
    for (let i = 0; i <= n; i++) { const x = SITE.x - L / 2 + L * i / n, zc = streamZ(x), hw = STREAM.hw + STREAM.bank; for (const k of [-1, 1]) { pos.push(x, STREAM.WL, zc + k * hw); uv.push(x / 6, (zc + k * hw) / 6); } if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(idx); sg.computeVertexNormals();
    const sm = new THREE.MeshStandardMaterial({ color: 0x3d6f74, normalMap: T.waterN.clone(), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.14, metalness: 0.05, transparent: true, opacity: 0.8, envMapIntensity: 0.55 });
    sm.normalMap.wrapS = sm.normalMap.wrapT = THREE.RepeatWrapping; sm.normalMap.needsUpdate = true;
    sm.depthWrite = false; G.stream = new THREE.Mesh(sg, sm); G.stream.receiveShadow = true; G.stream.renderOrder = 1; scene.add(G.stream);
    // uchlaridagi beton quvurlar (o'tkazgich) va tosh qoplama
    const PIPE_M = MAT.concrete.clone(); PIPE_M.side = THREE.DoubleSide;
    for (const sx of [-1, 1]) {
      const x = SITE.x + sx * (SITE.w / 2 + 1), zc = streamZ(x), y = STREAM.WL - 0.35;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 4, 22, 1, true), PIPE_M); pipe.rotation.z = Math.PI / 2; pipe.position.set(x + sx * 1.2, y, zc); pipe.castShadow = true; scene.add(pipe);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.18, 8, 24), MAT.concrete); ring.rotation.y = Math.PI / 2; ring.position.set(x - sx * 0.8, y, zc); scene.add(ring);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, 6.5), MAT.concrete); head.position.set(x - sx * 0.8, SITE.L - 0.6, zc); head.castShadow = head.receiveShadow = true; scene.add(head);
      const dark = new THREE.Mesh(new THREE.CircleGeometry(1.45, 22), new THREE.MeshBasicMaterial({ color: 0x050607 })); dark.rotation.y = sx * Math.PI / 2; dark.position.set(x + sx * 2.6, y, zc); scene.add(dark);
    }
  }
  // Botqoq tumani
  G.mist = [];
  const mistMat = new THREE.SpriteMaterial({ map: T.soft, color: 0xc9d2c8, transparent: true, opacity: 0.16, depthWrite: false, fog: true });
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(mistMat); const x = 92 + rnd() * 75, z = roadZ(x) + (rnd() - 0.5) * 90;
    s.position.set(x, -1.2 + rnd() * 1.2, z); s.scale.set(22 + rnd() * 18, 5 + rnd() * 3, 1); s.userData.v = 0.3 + rnd() * 0.5; scene.add(s); G.mist.push(s);
  }
}

/* ---------------- O'simliklar ---------------- */
export const treeCols = [], buildingCols = [];
/* Yaqin to'siqlar: 10 metrli kataklar bo'yicha (minglab qoya bo'lganda ham tez) */
let CG = null, cgN = -1; const NONE = [];
export function nearCols(x, z) {
  if (cgN !== buildingCols.length) { cgN = buildingCols.length; CG = new Map(); for (const b of buildingCols) { const i = Math.floor(b.x / 10), j = Math.floor(b.z / 10); for (let u = -1; u < 2; u++) for (let w = -1; w < 2; w++) { const k = (i + u) * 4096 + j + w; let a = CG.get(k); if (!a) CG.set(k, a = []); a.push(b); } } }
  return CG.get(Math.floor(x / 10) * 4096 + Math.floor(z / 10)) || NONE;
}
export const TREES = {}, SOFT = [];
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
/** Daraxtni yiqitish: instanslar yashiriladi, to'qnashuvdan olinadi; yiqilish uchun alohida model qaytariladi */
export function fellTree(col) {
  const t = col.tree; if (!t || t.felled) return null; t.felled = true;
  const i = treeCols.indexOf(col); if (i >= 0) treeCols.splice(i, 1);
  TREES.trunks.setMatrixAt(t.ti, ZERO); TREES.trunks.instanceMatrix.needsUpdate = true;
  const g = new THREE.Group(); g.add(new THREE.Mesh(TREES.trunkG, MAT.bark));
  if (t.pine !== undefined) { TREES.pines.setMatrixAt(t.pine, ZERO); TREES.pines.instanceMatrix.needsUpdate = true; g.add(new THREE.Mesh(TREES.pineG, TREES.pineMat)); }
  else { TREES.leafs.setMatrixAt(t.leaf, ZERO); TREES.leafs.instanceMatrix.needsUpdate = true; g.add(new THREE.Mesh(TREES.leafG, TREES.leafMat)); }
  g.children.forEach(m => { m.castShadow = true; });
  g.position.set(col.x, t.y, col.z); g.rotation.y = t.rot; g.scale.setScalar(t.s); scene.add(g);
  return { g, s: t.s };
}
/** Shaharcha daraxti (instanslar zaxirasidan) */
export function addTree(x, z, s) {
  const { trunks, leafs } = TREES; if (trunks.count >= trunks.instanceMatrix.count || leafs.count >= leafs.instanceMatrix.count) return;
  const m = new THREE.Matrix4(), rot = rnd() * 6.28, y = groundH(x, z) - 0.15; m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), new THREE.Vector3(s, s, s));
  const tree = { ti: trunks.count, leaf: leafs.count, s, y, rot }; trunks.setMatrixAt(trunks.count++, m); leafs.setMatrixAt(leafs.count, m); leafs.setColorAt(leafs.count++, new THREE.Color().setHSL(0.22 + rnd() * 0.07, 0.5, 0.55 + rnd() * 0.25)); treeCols.push({ x, z, r: 0.45 * s, tree });
}
const windU = { value: 0 };
G.windU = windU;
export const uFoc = { value: 0 };
const fade = (sh, near, n0 = 1.2, n1 = 3.2) => { sh.uniforms.uFoc = uFoc; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFoc;').replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      { float vz = vViewPosition.z, r = length(vViewPosition.xy) / max(vz, .1), f = (1. - smoothstep(uFoc - 4., uFoc - 1.5, vz)) * (1. - smoothstep(.22, .42, r)); ${near ? `f = max(f, 1. - smoothstep(max(${n0.toFixed(1)}, uFoc * .2), max(${n1.toFixed(1)}, uFoc * .46), vz));` : ''}
        vec2 q = mod(floor(gl_FragCoord.xy), 4.); float b = mod(q.x * 5. + q.y * 7. + q.x * q.y * 3., 16.) / 16. + .03; if (f * .93 > b) discard; }`); };
/** Bino materiali: kamera va texnika orasida qolganda shaffoflashadi */
export function seeThrough(m) { if (m.userData.st) return; m.userData.st = true; const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null, k = own ? m.customProgramCacheKey() : ''; m.onBeforeCompile = (sh, r) => { if (own) own.call(m, sh, r); fade(sh, false); }; m.customProgramCacheKey = () => 'seeThrough' + k; }
function addWind(mat, amp, onlyTop = true) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = windU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
        vec3 ip = vec3(0.);
        #endif
        float wk = ${onlyTop ? 'max(position.y,0.)' : '1.0'};
        transformed.x += sin(uTime*1.6 + ip.x*0.35 + ip.z*0.21) * ${amp.toFixed(3)} * wk;
        transformed.z += cos(uTime*1.3 + ip.x*0.17 + ip.z*0.33) * ${(amp * 0.7).toFixed(3)} * wk;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;
      #ifdef USE_NORMALMAP_TANGENTSPACE
        mat3 tbn = getTangentFrame(-vViewPosition, normal, vNormalMapUv);
      #endif`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        { vec3 L = directionalLights[0].direction; float bk = pow(max(dot(-normalize(vViewPosition), -L) * .5 + .5, 0.), 3.) * .55 + max(-dot(normal, L), 0.) * .22; reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(.95, 1.1, .45) * bk * ${mat.userData.back ?? 0.16}; }
      #endif`);
    // kamera bilan texnika orasidagi barglar nuqtama-nuqta shaffoflashadi
    if (mat.alphaTest > 0) fade(sh, true, mat.userData.grass ? 0.3 : 1.2, mat.userData.grass ? 0.9 : 3.2);
  };
}
function jitter(geo, amt, seed) {
  const r = mulberry(seed), p = geo.attributes.position, map = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!map.has(key)) map.set(key, [(r() - 0.5) * amt, (r() - 0.5) * amt, (r() - 0.5) * amt]);
    const o = map.get(key); p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  geo.computeVertexNormals(); return geo;
}
function aoColor(geo, y0, y1, dark = 0.45) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = lerp(dark, 1, smooth(y0, y1, p.getY(i))); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}
function okSpot(x, z, minRoad = ROAD_HW + 6) {
  const d = Math.abs(z - roadZ(x)); if (d < minRoad) return false;
  const { q, dp, lg, tr, sm, st, dl, tw, fm, ln } = padMasks(x, z); if (fm > 0.05 || ln > 0.05 || tw > 0.05 || q > 0.05 || dp > 0.05 || lg > 0.05 || tr > 0.05 || sm > 0.05 || st > 0.05 || dl > 0.05) return false;
  if (Math.hypot(x - PILE.x, z - PILE.z) < PILE.r + 6) return false;
  return true;
}
export function buildVegetation() {
  const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), e = new THREE.Euler();
  // Daraxtlar: tana → asosiy shoxlar (naycha) → barg shodasi teksturali kartochkalar. Teksturaning o'ng chetida po'stloq tasmasi bor — shox va barg bitta materialda
  const rf = mulberry(501), RICH = Q.grass >= 40000 ? 2 : Q.grass >= 10000 ? 1 : 0, V3 = THREE.Vector3, UY = new V3(0, 1, 0);
  class Plant {
    constructor() { this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; }
    v(p, n, u, v, k) { this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(u, v); this.C.push(k, k, k); }
    /** kartochka: b — asosi, d — yo'nalishi, s — uzunligi, w — eni, roll — o'z o'qi atrofida, o — toj markazi, bend — uchining egilishi */
    card(b, d, s, w, roll, o, dark, bend = 0) {
      const sd = new V3().crossVectors(d, UY); if (sd.lengthSq() < 1e-4) sd.set(1, 0, 0); sd.normalize().applyAxisAngle(d, roll); const n0 = this.P.length / 3, S = RICH ? 2 : 1, n = new V3(), q = new V3();
      for (let i = 0; i <= S; i++) { const t = i / S; for (const e of [-0.5, 0.5]) { q.copy(b).addScaledVector(d, s * t).addScaledVector(sd, w * e); q.y -= bend * s * t * t; n.set(q.x - o.x, (q.y - o.y) * 1.05 + 0.35, q.z - o.z).normalize(); this.v(q, n, (e + 0.5) * 0.9 + 0.003, 0.998 - t * 0.99, dark(q)); } }
      for (let i = 0; i < S; i++) { const a = n0 + i * 2; this.I.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    tube(pts, r0, r1, seg, k = 0.75) { const n0 = this.P.length / 3, m = pts.length, X = new V3(), Y = new V3(), D = new V3(), n = new V3(), q = new V3(); let len = 0;
      for (let i = 0; i < m; i++) { D.subVectors(pts[Math.min(m - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); X.crossVectors(D, Math.abs(D.y) > 0.95 ? new V3(1, 0, 0) : UY).normalize(); Y.crossVectors(D, X); if (i) len += pts[i].distanceTo(pts[i - 1]); const r = lerp(r0, r1, i / (m - 1)); for (let j = 0; j <= seg; j++) { const a = j / seg * 6.2832; n.copy(X).multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)); q.copy(pts[i]).addScaledVector(n, r); this.v(q, n, 0.935 + 0.055 * (1 - Math.abs(j / seg * 2 - 1)), Math.min(0.99, len * 0.35), k); } }
      for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) { const a = n0 + i * (seg + 1) + j, b = a + seg + 1; this.I.push(a, a + 1, b, b, a + 1, b + 1); } }
    geo() { const g = new THREE.BufferGeometry(), F32 = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F32(this.P, 3)); g.setAttribute('normal', F32(this.N, 3)); g.setAttribute('uv', F32(this.U, 2)); g.setAttribute('color', F32(this.C, 3)); g.setIndex(this.I); return g; }
  }
  const dirOf = (a, el) => new V3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
  // Archa: gir halqa shoxlar, uchi pastga egilgan
  const pn = new Plant(), pc = new V3(0, 0, 0), rows = [8, 11, 15][RICH]; pn.tube([new V3(0, 4, 0), new V3(0, 7.5, 0)], 0.15, 0.03, 6);
  for (let r = 0; r < rows; r++) { const t = r / (rows - 1), R = lerp(2.25, 0.5, t ** 0.9), y = lerp(1.35, 7.0, t), n = Math.round(lerp([5, 7, 8][RICH], 4, t)); pc.set(0, y - 1.1, 0);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r * 1.1 + rf() * 0.4, L = R * (0.82 + rf() * 0.3), d = dirOf(a, lerp(-0.02, 0.62, t) + (rf() - 0.5) * 0.2), b = new V3(0, y + (rf() - 0.5) * 0.22, 0), dk = q => clamp(0.30 + Math.hypot(q.x, q.z) / (R + 0.2) * 0.62 + t * 0.12, 0.28, 1); pn.card(b, d, L, L * 0.86, (rf() - 0.5) * 0.7, pc, dk, lerp(0.26, 0.05, t)); if (RICH && (i + r) % 2 === 0) pn.card(b, d, L * 0.9, L * 0.6, 1.2 + rf() * 0.7, pc, dk, lerp(0.26, 0.05, t)); } }
  for (const a of [0, 1.57]) pn.card(new V3(0, 6.7, 0), UY, 1.1, 0.75, a, new V3(0, 6.2, 0), () => 1);
  const pineG = STY ? pineLP() : pn.geo();
  const trunkG = new THREE.CylinderGeometry(0.11, 0.24, 4.6, 12, 8); trunkG.translate(0, 2.3, 0);
  { const p = trunkG.attributes.position, u = trunkG.attributes.uv; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), f = 1 + 0.75 * Math.exp(-y * 4.2) * (1 + 0.35 * Math.sin(a * 5)) + 0.05 * Math.sin(a * 3 + y * 2.1); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); u.setY(i, u.getY(i) * 1.6); } trunkG.computeVertexNormals(); }
  // Bargli daraxt
  const lf = new Plant(), lc = new V3(0, 4.35, 0), ldk = q => clamp(0.26 + Math.hypot(q.x, (q.y - 4.3) * 0.85, q.z) * 0.27 + (q.y - 3) * 0.05, 0.28, 1); lf.tube([new V3(0, 4.3, 0), new V3(0.12, 5.4, 0.05), new V3(0.05, 6.3, 0.1)], 0.115, 0.03, 6);
  { const nb = [9, 12, 15][RICH]; for (let i = 0; i < nb; i++) { const t = i / (nb - 1), a = i * 2.39996 + rf() * 0.5, y = lerp(2.15, 5.5, t), el = lerp(0.28, 1.0, t) + (rf() - 0.5) * 0.25, L = lerp(1.75, 1.0, t) * (0.85 + rf() * 0.3), b = new V3(0, y, 0), d = dirOf(a, el), p1 = b.clone().addScaledVector(d, L * 0.5); p1.y += 0.06; const p2 = b.clone().addScaledVector(d, L); p2.y += 0.24; lf.tube([b, p1, p2], lerp(0.075, 0.045, t), 0.018, 5);
    const at = [[1, 0, 0], [0.72, 0.75, 0.1], [0.72, -0.75, 0.05], [0.42, 0.95, 0.35], [0.42, -0.95, 0.3], [0.95, 0.35, 0.6], [0.85, -0.4, -0.35], [0.25, 1.3, 0.7]].slice(0, [4, 6, 8][RICH]); for (const [k, da, de] of at) { const q = b.clone().lerp(p2, k), s = (1.25 + rf() * 0.5) * (RICH ? 1 : 1.3); lf.card(q, dirOf(a + da + (rf() - 0.5) * 0.4, el * 0.7 + de + (rf() - 0.5) * 0.3), s, s * 0.95, rf() * 3.1416, lc, ldk, 0.12); } }
    for (let i = 0; i < 5; i++) lf.card(new V3(0.05, 5.7 + rf() * 0.4, 0.08), dirOf(i * 1.257, 0.75 + rf() * 0.6), 1.3, 1.2, rf() * 3, lc, ldk); }
  const leafG = STY ? leafLP() : lf.geo();
  const deadParts = [new THREE.CylinderGeometry(0.1, 0.28, 5, 8).translate(0, 2.5, 0).toNonIndexed()];
  for (let k = 0; k < 6; k++) { const g = new THREE.CylinderGeometry(0.02, 0.075, 1.8 - k * 0.15, 6).toNonIndexed(); g.translate(0, 0.9 - k * 0.07, 0); g.rotateZ((0.75 + rf() * 0.4) * (k % 2 ? 1 : -1)); g.rotateY(k * 2.1); g.translate(0, 2.2 + k * 0.45, 0); deadParts.push(g); }
  const deadG = mergeGeometries(deadParts);
  const folM = (n, back, rough) => { const m = new THREE.MeshStandardMaterial({ map: TX[n + '_c'], normalMap: TX[n + '_n'], normalScale: new THREE.Vector2(0.9, -0.9), vertexColors: true, roughness: rough, alphaTest: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.6 }); m.userData.back = back; return m; };
  const pineMat = STY ? folLP(0x547f45, 0.04) : folM('pine', 0.1, 0.9); addWind(pineMat, 0.03);
  const leafMat = STY ? folLP(PLACE && PLACE.treeC ? 0xffffff : 0x86b84a, 0.08) : folM('leaf', 0.2, 0.88); addWind(leafMat, 0.05);
  const bushMat = STY ? folLP(0x86b04c, 0.08) : folM('bush', 0.18, 0.88); addWind(bushMat, 0.03);
  const N = PLACE ? Math.round(PLACE.nT * Q.trees / 820) + 1 : Q.trees;
  const trunks = new THREE.InstancedMesh(trunkG, MAT.bark, N + 99), pines = new THREE.InstancedMesh(pineG, pineMat, N), leafs = new THREE.InstancedMesh(leafG, leafMat, N + 99), deads = new THREE.InstancedMesh(deadG, MAT.bark, 80);
  for (const m of [trunks, pines, leafs, deads]) { m.castShadow = true; m.receiveShadow = true; }
  let nt = 0, np = 0, nl = 0, nd = 0;
  const DT = 26;   // dala daraxtlari (birinchi bo'lib joylanadi)
  for (let t = 0; !PLACE && t < N * 25 + DT && nt < N; t++) {
    const inD = t < DT, near = rnd() < 0.55, fr = t % 9 === 0, fa = rnd() * 6.28, fd = LOG.r + 3 + rnd() * 20;
    let x = fr ? LOG.x + Math.cos(fa) * fd : -290 + rnd() * 580, z = fr ? LOG.z + Math.sin(fa) * fd : near ? roadZ(x) + (rnd() < 0.5 ? -1 : 1) * (ROAD_HW + 8 + rnd() * 50) : -140 + rnd() * 280;
    if (inD) { x = DALA.x + (rnd() - 0.5) * (DALA.w - 6); z = DALA.z + (rnd() - 0.5) * (DALA.d - 6); }
    else if (!okSpot(x, z, ROAD_HW + 7)) continue;
    const h = inD ? terrainH(x, z) : groundH(x, z); if (h < -1.9) continue;
    const s = 0.75 + rnd() * 0.75;
    p.set(x, h - 0.15, z); qt.setFromEuler(e.set((rnd() - 0.5) * 0.08, rnd() * 6.28, (rnd() - 0.5) * 0.08)); { const ry = 0.85 + rnd() * 0.3; sc.set(s * (1.12 - (ry - 0.85) * 0.5), s * ry, s * (0.92 + (ry - 0.85) * 0.5)); } mtx.compose(p, qt, sc);
    const nearLog = Math.hypot(x - LOG.x, z - LOG.z) < 40;
    if (swampMask(x) > 0.5 && !nearLog) { if (nd < 80 && rnd() < 0.5) { const di = nd; deads.setMatrixAt(nd++, mtx); treeCols.push({ x, z, r: 0.35 * s, rem() { deads.setMatrixAt(di, new THREE.Matrix4().makeScale(0, 0, 0)); deads.instanceMatrix.needsUpdate = true; } }); } continue; }
    const tree = { ti: nt, s, y: h - 0.15, rot: e.y, dala: inD };
    trunks.setMatrixAt(nt++, mtx);
    if (rnd() < 0.55) { tree.pine = np; pines.setMatrixAt(np, mtx); { const q = rnd(); pines.setColorAt(np++, col.setHSL(0.19 + q * 0.13, 0.30, 0.50 + rnd() * 0.32)); } }
    else { tree.leaf = nl; leafs.setMatrixAt(nl, mtx); { const q = rnd(); leafs.setColorAt(nl++, col.setHSL(0.125 + Math.sqrt(q) * 0.135, 0.46, 0.52 + rnd() * 0.32)); } }
    treeCols.push({ x, z, r: 0.5 * s, tree });
  }
  trunks.count = nt; pines.count = np; leafs.count = nl; deads.count = nd;
  TREES.trunks = trunks; TREES.pines = pines; TREES.leafs = leafs; TREES.pineG = pineG; TREES.leafG = leafG; TREES.trunkG = trunkG; TREES.pineMat = pineMat; TREES.leafMat = leafMat; TREES.bushMat = bushMat;
  scene.add(trunks, pines, leafs, deads);

  // O't tuplamlari
  const bladeG = new THREE.BufferGeometry(), bp = [], bu = [], bn = [], bi = [];
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI, c = Math.cos(a) * 0.55, s = Math.sin(a) * 0.55, o = bp.length / 3;
    bp.push(-c, 0, -s, c, 0, s, c, 0.62, s, -c, 0.62, -s); bu.push(0, 1, 1, 1, 1, 0.01, 0, 0.01); bn.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    bi.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  bladeG.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bladeG.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2));
  bladeG.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); bladeG.setIndex(bi);
  const bladeMat = new THREE.MeshStandardMaterial({ map: T.blade, normalMap: T.bladeN, normalScale: new THREE.Vector2(0.5, -0.5), envMapIntensity: 0.6, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.9 }); bladeMat.userData.grass = true; bladeMat.userData.back = 0.2; addWind(bladeMat, 0.14);
  grassRing = new GrassRing(land, bladeG, bladeMat, (c, x, z, r, pt) => PLACE ? PLACE.bladeC(c, x, z, r, pt) : swampMask(x) > 0.5 ? c.setHSL(0.14 + r * 0.05, 0.3, 0.36 + r * 0.12) : c.setRGB(0.92 + (1 - pt) * 0.32, 0.94 + (1 - pt) * 0.04, 0.82).multiplyScalar(0.74 + r * 0.36));

  // Butalar va toshlar
  const bp2 = new Plant(), b0 = new V3(0, 0.1, 0); for (let i = 0, n = [10, 14, 20][RICH]; i < n; i++) { const a = i * 2.39996, el = 0.35 + (i / n) * 1.05, s = 1.15 + rf() * 0.5; bp2.card(new V3(Math.sin(a) * 0.18, 0, Math.cos(a) * 0.18), dirOf(a, el), s, s * 0.95, rf() * 3.14, b0, q => clamp(0.3 + Math.hypot(q.x, q.y, q.z) * 0.5, 0.3, 1), 0.15); }
  const bushG = STY ? bushLP() : bp2.geo();
  const bush = new THREE.InstancedMesh(bushG, bushMat, Q.bushes * (PLACE ? 2 : 1)); bush.castShadow = true; bush.receiveShadow = true;
  const rockG = STY ? flat(rockGeo(302, 2)) : rockGeo(302, 7);
  const rocks = new THREE.InstancedMesh(rockG, PLACE ? PLACE.stoneMat() : MAT.stone, PLACE ? 500 : 160); rocks.castShadow = true; rocks.receiveShadow = true;
  let nb = 0, nr = 0;
  TREES.bush = bush; TREES.rocks = rocks; TREES.deadG = deadG; TREES.Plant = Plant; TREES.dirOf = dirOf; TREES.addWind = addWind; TREES.deads = deads;
  for (let t = 0; !PLACE && t < 6000 && (nb < Q.bushes || nr < 160); t++) {
    const x = -290 + rnd() * 580, z = roadZ(x) + (rnd() < 0.5 ? -1 : 1) * (ROAD_HW + 2.5 + rnd() * 60);
    if (!okSpot(x, z, ROAD_HW + 2.5)) continue;
    const h = groundH(x, z); if (h < -1.9) continue;
    const s = 0.5 + rnd() * 1.1;
    if (nb < Q.bushes && rnd() < 0.6) {
      p.set(x, h - 0.1, z); qt.setFromEuler(e.set(0, rnd() * 6, 0)); sc.set(s * 0.72, s * 0.62, s * 0.72); mtx.compose(p, qt, sc);
      SOFT.push({ x, z, y: h, m: bush, i: nb }); bush.setMatrixAt(nb, mtx); bush.setColorAt(nb++, col.setHSL(0.22 + rnd() * 0.06, 0.4, 0.5 + rnd() * 0.25));
    } else if (nr < 160) {
      p.set(x, h - 0.2 * s, z); qt.setFromEuler(e.set(rnd() * 3, rnd() * 6, rnd() * 3)); sc.set(s, s * 0.6, s * 0.9); mtx.compose(p, qt, sc);
      SOFT.push({ x, z, y: h, m: rocks, i: nr }); rocks.setMatrixAt(nr++, mtx);
    }
  }
  // karyer va yalang yerlardagi mayda toshlar
  { const PB = [rockGeo(71, 2), rockGeo(88, 2)], NP = Q.grass >= 40000 ? 2600 : Q.grass >= 10000 ? 900 : 0, rp = mulberry(733); PB.forEach((g, gi) => { if (!NP || PLACE) return; const m = new THREE.InstancedMesh(g, MAT.stone, NP); m.castShadow = true; m.receiveShadow = true; let n = 0; for (let t = 0; t < 40000 && n < NP; t++) { const qx = -300 + rp() * 600, qz = -145 + rp() * 290, cl = Math.sin(qx * 0.23 + 1) * Math.sin(qz * 0.19) + Math.sin(qx * 0.07 + qz * 0.09); if (rp() > 0.25 + cl * 0.5) continue; const k = land.idx(qx, qz); if (land.K[k] || land.grass(qx, qz) > 0.3 || Math.abs(qz - roadZ(qx)) < ROAD_HW + 1) continue; const h = land.height(qx, qz); if (h < -1.9) continue; const s = 0.035 + rp() ** 5 * 0.3; p.set(qx, h - s * 0.25, qz); qt.setFromEuler(e.set(rp() * 6, rp() * 6, rp() * 6)); sc.set(s, s * (0.55 + rp() * 0.4), s * (0.7 + rp() * 0.5)); m.setMatrixAt(n, mtx.compose(p, qt, sc)); m.setColorAt(n, col.setRGB(1, 0.95, 0.88).multiplyScalar(0.7 + rp() * 0.6)); SOFT.push({ x: qx, z: qz, y: h, m, i: n, peb: s }); n++; } m.count = n; scene.add(m); }); }
  bush.count = nb; rocks.count = nr; scene.add(bush, rocks); SOFT.rocks = rocks;
}

/* ---------------- Inshootlar ---------------- */
export function signTex(text, bg, fg) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, 512, 192); c.strokeStyle = fg; c.lineWidth = 12; c.strokeRect(12, 12, 488, 168);
  c.fillStyle = fg; c.font = 'bold 60px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 98);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function makeSign(text, x, side, bg = '#ffcc00', fg = '#111') {
  const g = new THREE.Group(), z = roadZ(x) + side * (ROAD_HW + 3);
  mesh(g, new THREE.BoxGeometry(4, 1.5, 0.06), [new THREE.MeshStandardMaterial({ color: 0x777777 }), new THREE.MeshStandardMaterial({ color: 0x777777 }), new THREE.MeshStandardMaterial({ color: 0x777777 }), new THREE.MeshStandardMaterial({ color: 0x777777 }), new THREE.MeshStandardMaterial({ map: signTex(text, bg, fg), roughness: 0.5 }), MAT.steel], [0, 3, 0]);
  cyl(g, 0.06, 0.06, 3.2, [-1.6, 1.6, -0.08], MAT.steel); cyl(g, 0.06, 0.06, 3.2, [1.6, 1.6, -0.08], MAT.steel);
  g.position.set(x, groundH(x, z), z); g.rotation.y = -Math.PI / 2 + 0.25 * side; scene.add(g);
}
/** O'rmon kesish maydoni va lesopilka inshootlari */
function buildTimberSites() {
  // --- Kesish maydoni: vagon-uycha, to'nkalar, shox-shabba, bochkalar
  const van = new THREE.Group(), vanMat = surf(new THREE.MeshStandardMaterial({ color: 0x3f6f9a, roughness: 0.55, metalness: 0.35 }), { mode: 'paint', m: 1.7, k: 0.5, dirt: 1.3 });
  rbox(van, [2.5, 2.6, 6], [0, 1.7, 0], vanMat, 0.06); box(van, [2.7, 0.12, 6.2], [0, 3.05, 0], MAT.steelDark);
  for (const z of [-1.6, 1.4]) box(van, [0.05, 0.8, 1.1], [1.27, 2.0, z], MAT.glass, false);
  box(van, [0.05, 1.9, 0.9], [1.27, 1.35, 0], MAT.steelDark, false);
  for (const z of [-2.2, 2.2]) for (const sx of [-0.9, 0.9]) cyl(van, 0.09, 0.09, 0.5, [sx, 0.25, z], MAT.steelDark);
  addStatic(van, LOG.x + 12, LOG.z + 9, 3); van.rotation.y = -0.9;
  const stumpG = new THREE.CylinderGeometry(0.28, 0.36, 0.5, 9);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39, d = LOG.r - 2 + (i % 4) * 2.5, x = LOG.x + Math.cos(a) * d, z = LOG.z + Math.sin(a) * d;
    if (Math.hypot(x - LOG.x, z - (LOG.z - LOG.r)) < 7) continue;
    const st = new THREE.Mesh(stumpG, [MAT.bark, MAT.logEnd, MAT.logEnd]); st.castShadow = st.receiveShadow = true;
    st.position.set(x, groundH(x, z) + 0.2, z); st.rotation.y = a; scene.add(st); treeCols.push({ x, z, r: 0.35, kind: 1, rem() { scene.remove(st); } });
  }
  for (let i = 0; i < 6; i++) {
    const a = 0.6 + i * 1.05, d = LOG.r + 1, x = LOG.x + Math.cos(a) * d, z = LOG.z + Math.sin(a) * d;
    if (Math.abs(a % 6.28 - 4.71) < 0.6) continue;
    const g = new THREE.Group();
    for (let k = 0; k < 9; k++) { const b = cyl(g, 0.03, 0.07, 2.4 + (k % 3) * 0.6, [(k % 3 - 1) * 0.4, 0.25 + (k % 2) * 0.2, (k % 4 - 1.5) * 0.3], MAT.bark, [Math.PI / 2 + (k % 3 - 1) * 0.3, k * 0.7, 0.2], 5); b.castShadow = true; }
    addStatic(g, x, z); g.rotation.y = a;
  }
  for (let i = 0; i < 3; i++) cyl(scene, 0.3, 0.3, 0.9, [LOG.x + 9 + i * 0.65, groundH(LOG.x + 9, LOG.z + 4) + 0.45, LOG.z + 4], i === 1 ? MAT.blue : MAT.red, [0, 0, 0], 14);
  // Maydon ichidagi bezak xodalar (bir joyda yotgan)
  for (let i = 0; i < 4; i++) { const lm = logMesh(0.24, 6, i % 2); const x = LOG.x - 11, z = LOG.z - 6 + i * 0.5; lm.position.set(x + (i % 2) * 0.2, groundH(x, z) + 0.24, z); lm.rotation.y = Math.PI / 2; scene.add(lm); }
  buildingCols.push({ x: LOG.x - 11, z: LOG.z - 5, r: 1.3 }, { x: LOG.x - 11, z: LOG.z - 5, r: 1.3 });

  // --- Lesopilka: tsex (ochiq shiypon), arra, taxta va xodalar taxlami, qipiq uyumi
  const shed = new THREE.Group();
  const roofMat = MAT.roof.clone(); roofMat.map = T.corrugated.clone(); roofMat.map.repeat.set(6, 2); roofMat.map.needsUpdate = true;
  for (const x of [-8, -2.7, 2.7, 8]) for (const z of [-4.5, 4.5]) box(shed, [0.3, 6, 0.3], [x, 3, z], MAT.steelDark);
  const r1 = box(shed, [17, 0.2, 5.4], [0, 6.6, -2.3], roofMat); r1.rotation.x = 0.28;
  const r2 = box(shed, [17, 0.2, 5.4], [0, 6.6, 2.3], roofMat); r2.rotation.x = -0.28;
  const wMat = MAT.wall.clone(); wMat.map = T.corrugated.clone(); wMat.map.repeat.set(5, 1); wMat.map.needsUpdate = true;
  box(shed, [16.6, 5.8, 0.15], [0, 2.9, -4.55], wMat);
  box(shed, [12, 0.9, 1.4], [0, 0.45, 0], MAT.steelDark);                                  // arra stanogi
  cyl(shed, 0.75, 0.75, 0.04, [1.5, 1.1, 0], MAT.steel, [Math.PI / 2, 0, 0], 32);           // disk arra
  rbox(shed, [1.4, 1.3, 1.6], [3.4, 1.3, 0], MAT.yellow, 0.06);
  for (let i = 0; i < 2; i++) { const lm = logMesh(0.3, 6.5); lm.position.set(-3.2, 1.2 + i * 0.6, 0); lm.rotation.y = Math.PI / 2; shed.add(lm); }
  box(shed, [6, 0.6, 0.06], [0, 5.3, 4.6], new THREE.MeshStandardMaterial({ map: signTex('LESOPILKA', '#5d4037', '#ffffff') }));
  addStatic(shed, SAW.x + 8, SAW.z - 12);
  for (let i = -3; i <= 3; i++) buildingCols.push({ x: SAW.x + 8 + i * 2.6, z: SAW.z - 12, r: 3.4 });
  // taxta taxlamlari
  const plankMat = surf(new THREE.MeshStandardMaterial({ color: 0xffeccc, roughness: 0.8 }), { set: 'wood', m: 1.3, k: 0.8 });
  for (let s2 = 0; s2 < 2; s2++) {
    const st = new THREE.Group();
    for (let l = 0; l < 7; l++) for (let k = 0; k < 6; k++) box(st, [0.42, 0.08, 5], [k * 0.45 - 1.1, 0.12 + l * 0.12, 0], l % 2 ? plankMat : plankMat, l === 6);
    for (const z of [-2, 0, 2]) box(st, [2.8, 0.1, 0.1], [0, 0.05, z], MAT.wood, false);
    addStatic(st, SAW.x + 20, SAW.z + 2 + s2 * 6.5, 2.6);
  }
  // qipiq (opilka) uyumi
  const saw = new THREE.Mesh(new THREE.ConeGeometry(4.5, 3, 24, 2), surf(new THREE.MeshStandardMaterial({ color: 0xf0d8b0, roughness: 1 }), { set: 'straw', m: 0.7 }));
  saw.castShadow = saw.receiveShadow = true; addStatic(saw, SAW.x + 22, SAW.z - 14, 4); saw.position.y += 1.4;
  // tushirish maydoni halqasi
  const U = SAW.unload;
  const ring = new THREE.Mesh(new THREE.RingGeometry(U.r - 0.6, U.r, 64), new THREE.MeshBasicMaterial({ color: 0x8d6e63, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(U.x, groundH(U.x, U.z) + 0.04, U.z); scene.add(ring);
  // chiroq ustunlari
  for (const [ox, oz] of [[-18, -10], [18, 12]]) {
    const l = new THREE.Group(); cyl(l, 0.12, 0.18, 10, [0, 5, 0], MAT.steel); box(l, [1.4, 0.3, 0.6], [0, 10, 0.3], MAT.steelDark); box(l, [1.2, 0.06, 0.5], [0, 9.84, 0.3], MAT.lamp, false);
    addStatic(l, SAW.x + ox, SAW.z + oz, 0.3); l.rotation.y = Math.atan2(-ox, -oz);
  }
}
export function addStatic(obj, x, z, r) { obj.position.set(x, groundH(x, z), z); scene.add(obj); if (r) buildingCols.push({ x, z, r }); return obj; }
export function buildProps() {
  makeSign('KARYER', -178, 1, '#ffffff');
  makeSign("⚠ YOMG'IR ZONASI", -168, -1);
  makeSign("⚠ CHUQUR YO'L", -156, 1);
  makeSign('⚠ BOTQOQLIK', 72, -1);
  makeSign('OMBOR →', 205, 1, '#2e7d32', '#ffffff');
  makeSign("O'RMON XO'JALIGI ↑", LOG.x - 12, 1, '#1b5e20', '#ffffff');
  makeSign('↓ LESOPILKA', SAW.x - 18, -1, '#6d4c41', '#ffffff');
  makeSign('↓ QURILISH MAYDONI', SITE.x - 14, -1, '#e65100', '#ffffff');
  makeSign('↓ FERMA', 6, -1, '#f9a825', '#212121');
  makeSign("↓ DALA (YO'L OCHISH)", DALA.x - 10, -1, '#33691e', '#ffffff');
  buildTimberSites();

  // Yo'l ustunchalari
  const postG = new THREE.CylinderGeometry(0.07, 0.08, 1.1, 8); postG.translate(0, 0.55, 0);
  const refG = new THREE.BoxGeometry(0.1, 0.16, 0.18); refG.translate(0, 0.92, 0);
  const posts = new THREE.InstancedMesh(postG, new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 }), 90), refl = new THREE.InstancedMesh(refG, MAT.redLamp, 90);
  const mtx = new THREE.Matrix4(); let n = 0;
  for (let x = -176; x < 214 && n < 88; x += 10) for (const sd of [-1, 1]) {
    if (x > ASPH.x0 && x < ASPH.x1) continue;
    const z = roadZ(x) + sd * (ROAD_HW + 0.9); mtx.makeTranslation(x, groundH(x, z), z); posts.setMatrixAt(n, mtx); refl.setMatrixAt(n++, mtx);
  }
  posts.count = refl.count = n; posts.castShadow = true; scene.add(posts, refl);

  // Elektr ustunlari va simlar
  const tops = [];
  for (let x = -165; x < 225; x += 38) {
    const z = roadZ(x) - (ROAD_HW + 9), g = new THREE.Group();
    cyl(g, 0.12, 0.17, 9, [0, 4.5, 0], MAT.wood); box(g, [2.4, 0.14, 0.14], [0, 8.4, 0], MAT.wood);
    for (const ox of [-1, 0, 1]) cyl(g, 0.05, 0.06, 0.2, [ox, 8.55, 0], MAT.white);
    addStatic(g, x, z, 0.3); g.rotation.y = Math.atan2(roadZ(x + 1) - roadZ(x - 1), 2);
    tops.push(g);
  }
  scene.updateMatrixWorld(true);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x222222 });
  for (let i = 0; i < tops.length - 1; i++) for (const ox of [-1, 0, 1]) {
    const a = tops[i].localToWorld(new THREE.Vector3(ox, 8.65, 0)), b = tops[i + 1].localToWorld(new THREE.Vector3(ox, 8.65, 0)), pts = [];
    for (let k = 0; k <= 12; k++) { const t = k / 12; const v = a.clone().lerp(b, t); v.y -= Math.sin(t * Math.PI) * 1.1; pts.push(v); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  }

  // OMBOR: ombor binosi, ofis, chiroq ustunlari, beton to'siqlar
  const wh = new THREE.Group(), wallMat = MAT.wall.clone(); wallMat.map = T.corrugated.clone(); wallMat.map.repeat.set(6, 1); wallMat.map.needsUpdate = true;
  box(wh, [28, 9, 13], [0, 4.5, 0], wallMat);
  const roofMat = MAT.roof.clone(); roofMat.map = T.corrugated.clone(); roofMat.map.repeat.set(8, 2); roofMat.map.needsUpdate = true;
  const r1 = box(wh, [28.6, 0.25, 7.6], [0, 10.35, -3.2], roofMat); r1.rotation.x = 0.42;
  const r2 = box(wh, [28.6, 0.25, 7.6], [0, 10.35, 3.2], roofMat); r2.rotation.x = -0.42;
  box(wh, [28, 2.8, 0.3], [0, 10.2, -6.4], wallMat); box(wh, [28, 2.8, 0.3], [0, 10.2, 6.4], wallMat);
  for (const ox of [-7, 7]) { box(wh, [7.5, 6.5, 0.15], [ox, 3.25, 6.55], MAT.steelDark); for (let k = 0; k < 9; k++) box(wh, [7.5, 0.05, 0.05], [ox, 0.5 + k * 0.7, 6.64], MAT.steel, false); }
  box(wh, [10, 0.6, 0.2], [0, 8, 6.6], new THREE.MeshStandardMaterial({ map: signTex('OMBOR', '#1b5e20', '#ffffff') }));
  addStatic(wh, DEPOT.x, DEPOT.z - 36);
  for (let i = -3; i <= 3; i++) buildingCols.push({ x: DEPOT.x + i * 4.2, z: DEPOT.z - 36, r: 7 });
  const office = new THREE.Group();
  box(office, [8, 3.2, 5], [0, 1.6, 0], MAT.white); box(office, [8.4, 0.2, 5.4], [0, 3.3, 0], MAT.steelDark);
  for (const ox of [-2.5, 0, 2.5]) box(office, [1.4, 1.0, 0.05], [ox, 1.9, 2.52], MAT.glass, false);
  box(office, [1, 2.1, 0.06], [3.3, 1.05, 2.53], MAT.steelDark, false);
  addStatic(office, DEPOT.x + 26, DEPOT.z - 30, 4.5); office.rotation.y = -0.3;
  for (const [ox, oz] of [[-24, 24], [24, 24], [-24, -22], [24, -22]]) {
    const l = new THREE.Group(); cyl(l, 0.12, 0.18, 12, [0, 6, 0], MAT.steel); box(l, [1.6, 0.3, 0.6], [0, 12, 0.3], MAT.steelDark); box(l, [1.4, 0.06, 0.5], [0, 11.84, 0.3], MAT.lamp, false);
    addStatic(l, DEPOT.x + ox, DEPOT.z + oz, 0.3); l.rotation.y = Math.atan2(-ox, -oz);
  }
  const barrierG = new THREE.CylinderGeometry(0.25, 0.42, 0.85, 4, 1); barrierG.rotateY(Math.PI / 4); barrierG.scale(1, 1, 4.2); barrierG.translate(0, 0.42, 0);
  for (let i = -5; i <= 5; i++) {
    const b = new THREE.Mesh(barrierG, MAT.concrete); b.castShadow = b.receiveShadow = true;
    const z = DEPOT.z + i * 3.1; addStatic(b, DEPOT.x + 36, z, 0.6);
  }
  // tushirish doirasi
  const ring = new THREE.Mesh(new THREE.RingGeometry(DEPOT.r - 0.7, DEPOT.r, 72), new THREE.MeshBasicMaterial({ color: 0xffcc00, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(DEPOT.x, 0.03, DEPOT.z); scene.add(ring);

  // Yoqilg'i shoxobchalari
  const fuel = (x, z, rot) => {
    const g = new THREE.Group();
    rbox(g, [0.9, 1.9, 0.7], [0, 0.95, 0], MAT.red, 0.06); box(g, [0.6, 0.45, 0.04], [0, 1.4, 0.36], MAT.lamp, false);
    cyl(g, 0.03, 0.03, 1.0, [0.5, 1.2, 0.2], MAT.black, [0.4, 0, 0.3]);
    box(g, [5, 0.35, 4], [0, 4.3, 0], MAT.white); box(g, [5.05, 0.18, 4.05], [0, 4.05, 0], MAT.red, false);
    for (const ox of [-2, 2]) cyl(g, 0.12, 0.12, 4.2, [ox, 2.1, 0], MAT.steel);
    box(g, [1.4, 0.4, 1.4], [0, 0.2, 0], MAT.concrete);
    addStatic(g, x, z, 1); g.rotation.y = rot;
  };
  fuel(DEPOT.x - 12, DEPOT.z + 25, 0);
  fuel(-205, -48, 0.4);

  // KARYER: maydalash qurilmasi va konveyer (uyumni to'ldiradi)
  const plant = new THREE.Group();
  const hop = cyl(plant, 2.4, 0.9, 2.4, [0, 6.2, 0], MAT.yellowDark, [0, Math.PI / 4, 0], 4); hop.scale.set(1, 1, 1);
  rbox(plant, [3.4, 2.6, 3.4], [0, 3.6, 0], MAT.yellow, 0.1);
  for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) box(plant, [0.25, 4.6, 0.25], [ox, 2.3, oz], MAT.steelDark);
  box(plant, [4.4, 0.15, 4.4], [0, 4.95, 0], MAT.steel);
  addStatic(plant, -268, -50, 3);
  const c0 = new THREE.Vector3(-266.5, 3.2, -48), c1 = new THREE.Vector3(PILE.x - 1, 10.5, PILE.z - 1);
  const cv = new THREE.Group(), dir = c1.clone().sub(c0), L = dir.length();
  box(cv, [1.0, 0.35, L], [0, 0, L / 2], MAT.yellowDark); box(cv, [0.8, 0.05, L], [0, 0.2, L / 2], MAT.black, false);
  for (let k = 1; k < L; k += 1.8) box(cv, [1.2, 0.08, 0.08], [0, 0.26, k], MAT.steel, false);
  cv.position.copy(c0); cv.lookAt(c1); scene.add(cv);
  for (let k = 0.3; k < 0.95; k += 0.22) {
    const pt = c0.clone().lerp(c1, k), hgt = pt.y - groundH(pt.x, pt.z);
    if (Math.hypot(pt.x - PILE.x, pt.z - PILE.z) < PILE.r - 1) continue;
    const leg = new THREE.Group(); box(leg, [0.18, hgt, 0.18], [-0.45, hgt / 2, 0], MAT.steelDark); box(leg, [0.18, hgt, 0.18], [0.45, hgt / 2, 0], MAT.steelDark);
    addStatic(leg, pt.x, pt.z); leg.lookAt(c1.x, leg.position.y, c1.z);
  }
  G.conveyorEnd = c1.clone().add(new THREE.Vector3(0, -0.3, 0));
  // Karyer budkasi
  const cab = new THREE.Group();
  rbox(cab, [6.2, 2.9, 2.6], [0, 1.45, 0], surf(new THREE.MeshStandardMaterial({ color: 0x2f6fa8, roughness: 0.5, metalness: 0.3 }), { set: 'metalroof', mode: 'clad', m: 1.5 }), 0.05);
  box(cab, [6.6, 0.15, 3.0], [0, 2.98, 0], MAT.steelDark);
  for (const ox of [-1.6, 1.6]) box(cab, [1.3, 0.9, 0.05], [ox, 1.8, 1.32], MAT.glass, false);
  box(cab, [0.9, 2.0, 0.05], [0, 1.0, 1.32], MAT.steelDark, false);
  addStatic(cab, -222, 50); buildingCols.push({ x: -224.5, z: 50, r: 1.8 }, { x: -219.5, z: 50, r: 1.8 }, { x: -222, z: 50, r: 1.8 });
}
