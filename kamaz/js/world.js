/* Dunyo: relyef, qum maydonlari, osmon, bulutlar, suv, o'simliklar, binolar */
import { THREE, G, Q, T, MAT, scene, renderer, clamp, lerp, smooth, rnd, mulberry, box, rbox, cyl, mesh, logMesh } from './core.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ROAD_HW = 6;
export const WATER_Y = -2.34;
export const PILE = { x: -250, z: -30, r: 12, h: 6.2 };
export const DEPOT = { x: 245, z: 0, r: 20 };
export function roadZ(x) { return 22 * Math.sin(x * 0.011 + 0.5) + 8 * Math.sin(x * 0.029); }
DEPOT.z = roadZ(DEPOT.x);
/** O'rmon kesish maydoni (botqoq ichida) va lesopilka */
export const LOG = { x: 128, z: 0, r: 17 }; LOG.z = roadZ(LOG.x) + 44;
export const SAW = { x: 212, z: 0, r: 21 }; SAW.z = roadZ(SAW.x) - 36;
SAW.unload = { x: SAW.x - 2, z: SAW.z + 9, r: 9 };
/** Qurilish maydoni: qaziladigan tuproq (chuqurligi D), tekislash/yo'l buyurtmalari */
export const SITE = { x: -45, z: 0, w: 72, D: 2.6, L: 0 }; SITE.z = roadZ(SITE.x) - 60;
/** Dala: o't bilan qoplangan do'ngliklar va daraxtlar — buldozer bilan surib yo'l ochiladi */
export const DALA = { x: 37, z: 0, w: 60, d: 46, D: 1.3, L: 0 }; DALA.z = roadZ(DALA.x) - 50;
function segDist(px, pz, ax, az, bx, bz) { const vx = bx - ax, vz = bz - az, t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1); return Math.hypot(px - ax - vx * t, pz - az - vz * t); }
export function swampMask(x) { return smooth(70, 95, x) * (1 - smooth(160, 185, x)); }
export function rainMask(x) { return smooth(-160, -130, x) * (1 - smooth(35, 65, x)); }
function bumpMask(x) { return smooth(-115, -105, x) * (1 - smooth(-35, -25, x)); }
function roadY(x) {
  const w = smooth(-180, -150, x) * (1 - smooth(195, 220, x));
  const hills = 5 * Math.sin((x + 180) * 0.028) + 2.5 * Math.sin(x * 0.061 + 2);
  const s = swampMask(x);
  return w * hills * (1 - s) - 2.2 * s;
}
export function padMasks(x, z) {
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
  return { q, dp, lg, tr, sm, st, sh, dl, dh };
}
export function baseH(x, z) {
  const d = Math.abs(z - roadZ(x));
  const ry = roadY(x);
  const k = smooth(ROAD_HW, ROAD_HW + 22, d);
  const s = swampMask(x);
  let n = 4 * Math.sin(x * 0.05) * Math.cos(z * 0.07) + 2.5 * Math.sin(x * 0.13 + z * 0.09) + 1.2 * Math.sin(z * 0.21 - x * 0.05) + (d - ROAD_HW) * 0.08;
  const ns = 1.1 * Math.sin(x * 0.21) * Math.cos(z * 0.17) + 0.5 * Math.sin(z * 0.4 + x * 0.1) - 1.3 + smooth(45, 90, d) * 3;
  n = lerp(n, ns, s);
  let h = ry + k * n;
  const onRoad = 1 - smooth(ROAD_HW - 1, ROAD_HW + 2, d);
  h += bumpMask(x) * onRoad * 0.3 * Math.sin(x * 0.85) * (0.6 + 0.4 * Math.sin(z * 1.3 + x * 0.2));
  h += onRoad * 0.06 * Math.sin(x * 2.1 + z * 1.7) * Math.sin(x * 0.7);           // mayda notekislik
  const pm = padMasks(x, z), { q, dp, lg, tr, sm } = pm;
  const isl = 1 - smooth(30, 42, Math.hypot(x - LOG.x, z - LOG.z));       // o'rmonli orolcha
  h = lerp(h, Math.max(h, -1.25 + 0.5 * Math.sin(x * 0.31) * Math.cos(z * 0.27)), isl);
  h = lerp(h, 0, Math.max(q, dp, sm));
  if (pm.st > 0) h = pm.sh ? SITE.L - SITE.D : lerp(h, SITE.L, pm.st);
  if (pm.dl > 0) h = pm.dh ? DALA.L - DALA.D : lerp(h, DALA.L, pm.dl);
  h = lerp(h, -2.0 + 0.08 * Math.sin(x * 1.7) * Math.sin(z * 1.3), tr * (1 - lg));
  h = lerp(h, -1.45 + 0.05 * Math.sin(x * 0.9 + z * 1.1), lg);
  h += smooth(110, 148, Math.abs(z)) * 22 + smooth(272, 300, Math.abs(x)) * 22;
  return h;
}

/* ---------------- Qum maydoni (qazilsa kamayadi, to'kilsa o'sadi) ---------------- */
export class SandField {
  constructor({ cx, cz, w, d, nx, nz, parent = scene, y0 = 0, maxH = 99, hide = -0.08, uvScale = 1 / 3, mat = MAT.sand, grass = false }) {
    Object.assign(this, { cx, cz, w, d, nx, nz, y0, maxH, hide });
    this.h = new Float32Array(nx * nz);
    this.cw = w / (nx - 1); this.cd = d / (nz - 1); this.area = this.cw * this.cd;
    const geo = new THREE.PlaneGeometry(w, d, nx - 1, nz - 1); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + cx) * uvScale, (pos.getZ(i) + cz) * uvScale);
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.position.set(cx, y0, cz); this.mesh.userData.keep = true; parent.add(this.mesh);
    this.dirty = true; this._vol = 0;
    if (grass) geo.setAttribute('gw', new THREE.BufferAttribute(new Float32Array(nx * nz).fill(1), 1));
  }
  /** O'tli maydon: hozirgi sath "tegilmagan" deb yoziladi; keyin o'zgargan joy tuproqqa aylanadi */
  snapshot() { this.h0 = Float32Array.from(this.h); this.dirty = true; }
  fill(fn) { for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.h[j * this.nx + i] = Math.max(0, fn(this.cx + (i - (this.nx - 1) / 2) * this.cw, this.cz + (j - (this.nz - 1) / 2) * this.cd)); this.dirty = true; }
  sample(x, z) {
    const fx = (x - this.cx) / this.cw + (this.nx - 1) / 2, fz = (z - this.cz) / this.cd + (this.nz - 1) / 2;
    if (fx < 0 || fz < 0 || fx >= this.nx - 1 || fz >= this.nz - 1) return 0;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, n = this.nx, h = this.h, k = j * n + i;
    return (h[k] * (1 - tx) + h[k + 1] * tx) * (1 - tz) + (h[k + n] * (1 - tx) + h[k + n + 1] * tx) * tz;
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
  add(x, z, vol, rad = 0.8) {
    let sum = 0; this._cells(x, z, rad, (k, w) => { sum += w; });
    if (sum <= 0) return vol;
    let over = 0;
    const bb = this._cells(x, z, rad, (k, w) => {
      this.h[k] += vol * w / sum / this.area;
      if (this.h[k] > this.maxH) { over += (this.h[k] - this.maxH) * this.area; this.h[k] = this.maxH; }
    });
    this.relax(bb); this.dirty = true; return over;
  }
  remove(x, z, vol, rad = 0.9) {
    let sum = 0; this._cells(x, z, rad, (k, w) => { sum += this.h[k] * w; });
    if (sum <= 1e-6) return 0;
    const take = Math.min(vol, sum * this.area);
    const bb = this._cells(x, z, rad, (k, w) => { this.h[k] = Math.max(0, this.h[k] - take * this.h[k] * w / sum / this.area); });
    this.relax(bb); this.dirty = true; return take;
  }
  relax(bb, iters = 6) {
    let [i0, i1, j0, j1] = bb; const n = this.nx, h = this.h, limX = 0.72 * this.cw, limZ = 0.72 * this.cd, wm = this.wallL && this.wallL.length ? this.wall : null;
    for (let it = 0; it < iters; it++) {
      i0 = Math.max(0, i0 - 1); j0 = Math.max(0, j0 - 1); i1 = Math.min(this.nx - 1, i1 + 1); j1 = Math.min(this.nz - 1, j1 + 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const a = j * n + i;
        if (i < this.nx - 1) { const b = a + 1, df = h[a] - h[b]; if (Math.abs(df) > limX && !(wm && wm[df > 0 ? b : a])) { const m = (Math.abs(df) - limX) * 0.45 * Math.sign(df); h[a] -= m; h[b] += m; } }
        if (j < this.nz - 1) { const b = a + n, df = h[a] - h[b]; if (Math.abs(df) > limZ && !(wm && wm[df > 0 ? b : a])) { const m = (Math.abs(df) - limZ) * 0.45 * Math.sign(df); h[a] -= m; h[b] += m; } }
      }
    }
  }
  /** Otval izi: (ex,ez) tig' markazi, f — oldinga yo'nalish; tig'dan b0…b1 oraliqda, W eniga — cutY dan yuqori hamma tuproq olinadi.
   *  bins — eniga bo'lingan hajmlar (m³) qo'shiladi; jami qaytariladi */
  scrape(ex, ez, cutY, fx, fz, W, b0, b1, bins) {
    const lx = fz, lz = -fx, R = Math.hypot(W / 2, Math.max(-b0, b1)) + 0.1;
    const i0 = Math.max(0, Math.floor((ex - R - this.cx) / this.cw + (this.nx - 1) / 2)), i1 = Math.min(this.nx - 1, Math.ceil((ex + R - this.cx) / this.cw + (this.nx - 1) / 2));
    const j0 = Math.max(0, Math.floor((ez - R - this.cz) / this.cd + (this.nz - 1) / 2)), j1 = Math.min(this.nz - 1, Math.ceil((ez + R - this.cz) / this.cd + (this.nz - 1) / 2));
    if (i0 > i1 || j0 > j1) return 0;
    let tot = 0; const nb = bins.length;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = this.cx + (i - (this.nx - 1) / 2) * this.cw, z = this.cz + (j - (this.nz - 1) / 2) * this.cd, dx = x - ex, dz = z - ez;
      const a = dx * lx + dz * lz, b = dx * fx + dz * fz; if (Math.abs(a) > W / 2 || b < b0 || b > b1) continue;
      const k = j * this.nx + i; if (this.h[k] <= 0) continue;
      const ex2 = terrainH(x, z) - Math.max(cutY, baseH(x, z)); if (ex2 <= 0.004) continue;
      const take = Math.min(this.h[k], ex2); this.h[k] -= take; const v = take * this.area; tot += v;
      bins[Math.min(nb - 1, Math.max(0, Math.floor((a + W / 2) / W * nb)))] += v;
    }
    if (tot > 0) this.dirty = true;
    return tot;
  }
  /** Otval "devori": belgilangan kataklarga relaks paytida tuproq oqib kirmaydi */
  setWall(ex, ez, fx, fz, W, b0, b1) {
    const lx = fz, lz = -fx, R = Math.hypot(W / 2, Math.max(-b0, b1)) + 0.1;
    const i0 = Math.max(0, Math.floor((ex - R - this.cx) / this.cw + (this.nx - 1) / 2)), i1 = Math.min(this.nx - 1, Math.ceil((ex + R - this.cx) / this.cw + (this.nx - 1) / 2));
    const j0 = Math.max(0, Math.floor((ez - R - this.cz) / this.cd + (this.nz - 1) / 2)), j1 = Math.min(this.nz - 1, Math.ceil((ez + R - this.cz) / this.cd + (this.nz - 1) / 2));
    if (i0 > i1 || j0 > j1) return;
    const wm = this.wall || (this.wall = new Uint8Array(this.nx * this.nz)), L = this.wallL || (this.wallL = []);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = this.cx + (i - (this.nx - 1) / 2) * this.cw - ex, dz = this.cz + (j - (this.nz - 1) / 2) * this.cd - ez, a = dx * lx + dz * lz, b = dx * fx + dz * fz;
      if (Math.abs(a) <= W / 2 && b >= b0 && b <= b1) { const k = j * this.nx + i; wm[k] = 1; L.push(k); }
    }
  }
  clearWall() { if (!this.wallL) return; for (const k of this.wallL) this.wall[k] = 0; this.wallL.length = 0; }
  volume() { let s = 0; for (let i = 0; i < this.h.length; i++) s += this.h[i]; return s * this.area; }
  scale(k) { for (let i = 0; i < this.h.length; i++) this.h[i] *= k; this.dirty = true; }
  clear() { this.h.fill(0); this.dirty = true; }
  update() {
    if (!this.dirty) return; this.dirty = false;
    const pos = this.mesh.geometry.attributes.position;
    for (let i = 0; i < this.h.length; i++) pos.setY(i, this.h[i] > 0.004 ? this.h[i] : this.hide);
    if (this.h0) { const gw = this.mesh.geometry.attributes.gw; for (let i = 0; i < this.h.length; i++) { const d = Math.abs(this.h[i] - this.h0[i]); gw.array[i] = d < 0.03 ? 1 : Math.max(0, 1 - (d - 0.03) / 0.09); } gw.needsUpdate = true; }
    pos.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
}
export const quarryF = new SandField({ cx: PILE.x, cz: PILE.z, w: 34, d: 34, nx: 69, nz: 69 });
quarryF.fill((x, z) => {
  const d = Math.hypot(x - PILE.x, z - PILE.z); if (d >= PILE.r) return 0;
  const t = 1 - d / PILE.r; return PILE.h * t * t * (3 - 2 * t) + 0.3 * Math.sin(x * 1.3) * Math.sin(z * 1.1) * t;
});
export const QUARRY_VOL0 = quarryF.volume();
export const depotF = new SandField({ cx: DEPOT.x, cz: DEPOT.z, w: 46, d: 46, nx: 93, nz: 93 });
SITE.L = roadY(SITE.x) + 0.25;
export const siteF = new SandField({ cx: SITE.x, cz: SITE.z, w: SITE.w, d: SITE.w, nx: 121, nz: 121, y0: SITE.L - SITE.D, mat: MAT.dirt, uvScale: 1 / 2.5 });
export const SITE_HILLS = [[-18, -14, 3.2, 7], [14, -20, 2.4, 6], [20, 3, 3.2, 7], [-22, 2, 2.2, 5.5], [-6, -2, 1.4, 4.5], [-2, 30, 1.6, 5]];
/** Soy (drenaj kanali) maydonni g'arbdan sharqqa kesib o'tadi; uchlarida beton quvurlar */
export const STREAM = { dz: 15, hw: 2.6, bank: 2.2, depth: 1.75, WL: 0 };
export const streamZ = x => SITE.z + STREAM.dz + 2.6 * Math.sin((x - SITE.x) * 0.11) + 1.2 * Math.sin((x - SITE.x) * 0.31 + 1);
export function inStream(x, z, m = 0) { return Math.abs(x - SITE.x) < SITE.w / 2 + 2 && Math.abs(z - streamZ(x)) < STREAM.hw + STREAM.bank + m; }
siteF.fill((x, z) => {
  let h = SITE.D + 0.12 * Math.sin(x * 0.7) * Math.cos(z * 0.6) + 0.08 * Math.sin(x * 1.9 + z * 1.3);
  for (const [hx, hz, hh, hr] of SITE_HILLS) { const d = Math.hypot(x - SITE.x - hx, z - SITE.z - hz) / hr; if (d < 1.6) h += hh * Math.exp(-d * d * 1.6); }
  const rx = x - SITE.x + 30, rz = z - SITE.z + 5; if (rx > 0 && rx < 22) h += 1.3 * Math.exp(-rz * rz / 6) * Math.sin(rx / 22 * Math.PI);   // uzun val
  // soy o'zani: tubi tekis, qirg'oqlari qiya
  const sd = Math.abs(z - streamZ(x)), cut = 1 - smooth(STREAM.hw, STREAM.hw + STREAM.bank, sd);
  if (cut > 0) h = lerp(h, SITE.D - STREAM.depth + 0.1 * Math.sin(x * 1.3), cut);
  return h;
});
DALA.L = roadY(DALA.x) - 0.6;
/** O't va tuproq aralash material: tegilmagan joy — o't, kesilgan/to'kilgan joy — tuproq */
const grassDirt = new THREE.MeshStandardMaterial({ map: T.grass, normalMap: T.detailN, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.96 });
grassDirt.onBeforeCompile = sh => {
  sh.uniforms.tDirt = { value: T.dirt };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float gw; varying float vGw;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvGw=gw;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tDirt; varying float vGw;')
    .replace('#include <map_fragment>', `vec2 tuv=vMapUv; vec3 cG=mix(texture2D(map,tuv).rgb, texture2D(map,tuv*0.23+0.31).rgb, 0.45);
      vec3 cD=mix(texture2D(tDirt,tuv*0.8).rgb, texture2D(tDirt,tuv*0.21).rgb, 0.35)*vec3(1.08,0.86,0.72);
      float g=smoothstep(0.15,0.85,vGw+0.25*(texture2D(map,tuv*1.7).g-0.5)); diffuseColor.rgb*=mix(cD,cG,g);`);
};
export const dalaF = new SandField({ cx: DALA.x, cz: DALA.z, w: DALA.w, d: DALA.d, nx: 101, nz: 78, y0: DALA.L - DALA.D, mat: grassDirt, uvScale: 1 / 5, grass: true });
export const DALA_HILLS = [];
{ const r = mulberry(77); for (let k = 0; k < 15; k++) DALA_HILLS.push([(r() - 0.5) * (DALA.w - 10), (r() - 0.5) * (DALA.d - 10), 0.9 + r() * 1.9, 3.5 + r() * 5]); }
dalaF.fill((x, z) => {
  const lx = x - DALA.x, lz = z - DALA.z;
  let h = DALA.D + 0.35 * Math.sin(lx * 0.21) * Math.cos(lz * 0.17) + 0.15 * Math.sin(lx * 0.7 + lz * 0.5);
  for (const [hx, hz, hh, hr] of DALA_HILLS) { const d = Math.hypot(lx - hx, lz - hz) / hr; if (d < 1.7) h += hh * Math.exp(-d * d * 1.4); }
  const e = Math.min(DALA.w / 2 - Math.abs(lx), DALA.d / 2 - Math.abs(lz));        // chetga yaqinlashganda tabiiy sathga silliq o'tish
  return lerp(DALA.D, h, smooth(0.6, 6, e));
});
dalaF.snapshot();
export const inDala = (x, z, m = 0) => Math.abs(x - DALA.x) < DALA.w / 2 + m && Math.abs(z - DALA.z) < DALA.d / 2 + m;
export const fields = [quarryF, depotF, siteF, dalaF];
STREAM.WL = SITE.L - 0.55;
/** Soy suvining chuqurligi (to'ldirilgan joyda 0) */
/** Jonli suv (water.js) ulanadi: chuqurlik va sath shu yerdan so'raladi */
export const WATER = { depth: null, level: null };
export function waterDepth(x, z) { if (WATER.depth) return WATER.depth(x, z); return inStream(x, z) ? Math.max(0, STREAM.WL - terrainH(x, z)) : 0; }
export function waterLevel(x, z) { return WATER.level ? WATER.level(x, z) : STREAM.WL; }
export function fieldAt(x, z) { for (const f of fields) if (f.inside(x, z)) return f; return null; }
export function terrainH(x, z) { return baseH(x, z) + quarryF.sample(x, z) + depotF.sample(x, z) + siteF.sample(x, z) + dalaF.sample(x, z); }
export function surface(x, z) {
  const d = Math.abs(z - roadZ(x)), sw = swampMask(x), r = rainMask(x) * G.weather;
  const pad = padMasks(x, z);
  const water = waterDepth(x, z);
  return { mud: Math.max(sw * (1 - 0.97 * pad.lg) * (1 - 0.45 * pad.tr), r * (d > ROAD_HW ? 0.35 : 0.12), water > 0.05 ? Math.min(1, 0.45 + water * 0.6) : 0), water, rain: r, road: d < ROAD_HW, sand: quarryF.sample(x, z) + depotF.sample(x, z) > 0.05, dirt: siteF.inside(x, z) || dalaF.inside(x, z), pad };
}
export const inDepot = (x, z) => (x - DEPOT.x) ** 2 + (z - DEPOT.z) ** 2 < DEPOT.r * DEPOT.r;
export const inQuarry = (x, z) => x < -168 && Math.abs(z) < 75;
export const inLog = (x, z) => Math.hypot(x - LOG.x, z - LOG.z) < LOG.r;
export const inSawUnload = (x, z) => Math.hypot(x - SAW.unload.x, z - SAW.unload.z) < SAW.unload.r;

/* ---------------- Osmon, quyosh, bulutlar, atrof-muhit yoritilishi ---------------- */
export const SUN_DIR = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(52), THREE.MathUtils.degToRad(140));
export const sky = new Sky(); sky.scale.setScalar(1800); scene.add(sky);
const su = sky.material.uniforms;
su.turbidity.value = 3.5; su.rayleigh.value = 1.4; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.82; su.sunPosition.value.copy(SUN_DIR);
export const cloudU = { uTime: { value: 0 }, uCover: { value: 0.52 }, uDark: { value: 0 }, uSun: { value: SUN_DIR.clone() }, uDay: { value: 1 }, uGold: { value: 0 } };
export const clouds = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: cloudU, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
  vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float uTime,uCover,uDark,uDay,uGold; uniform vec3 uSun; varying vec3 vDir;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<6;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
    void main(){
      vec3 d=normalize(vDir); if(d.y<=0.) discard;
      vec2 uv=d.xz/(d.y+0.1)*1.3+uTime*vec2(0.006,0.002);
      float n=fbm(uv*1.2); float c=smoothstep(uCover,uCover+0.3,n);
      float shade=fbm(uv*1.2+vec2(0.15,0.1));
      vec3 lit=vec3(1.0,0.98,0.95), dark=vec3(0.36,0.39,0.44);
      vec3 col=mix(lit, lit*0.62, smoothstep(0.35,0.8,shade));
      col=mix(col, dark*(0.8+0.3*shade), uDark);
      col+=pow(max(dot(d,uSun),0.),12.)*0.35*(1.-uDark);
      col=mix(col, col*vec3(1.05,0.62,0.42)+vec3(0.12,0.03,0.0), uGold*(1.-uDark));
      col*=mix(vec3(0.05,0.06,0.09), vec3(1.), uDay);
      float a=c*smoothstep(0.,0.16,d.y)*(0.85+0.15*uDark);
      gl_FragColor=vec4(col,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}));
clouds.renderOrder = -1; scene.add(clouds);
{
  const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
  const s2 = new Sky(); s2.scale.setScalar(900); env.add(s2);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) s2.material.uniforms[k].value = su[k].value;
  s2.material.uniforms.sunPosition.value.copy(SUN_DIR);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(800, 32), new THREE.MeshBasicMaterial({ color: 0x55603f })); ground.rotation.x = -Math.PI / 2; ground.position.y = -5; env.add(ground);
  scene.environment = pm.fromScene(env, 0.02).texture;
  pm.dispose();
}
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
  const day = smooth(-5, 9, el), gold = smooth(22, 3, el) * smooth(-6, 1, el);
  SUNV.setFromSphericalCoords(1, (90 - el) * DEG, az * DEG); su.sunPosition.value.copy(SUNV); cloudU.uSun.value.copy(SUNV);
  // yorug'lik yo'nalishi: kunduzi quyosh (kamida 6°), tunda oy
  if (day > 0.04) SUN_DIR.setFromSphericalCoords(1, (90 - Math.max(el, 6)) * DEG, az * DEG);
  else SUN_DIR.setFromSphericalCoords(1, 50 * DEG, (az + 180) * DEG);
  return { day, gold, el, h };
}
export function updateSky(rainI, t, D = { day: 1, gold: 0 }) {
  su.turbidity.value = lerp(lerp(3.5, 7, D.gold), 12, rainI); su.rayleigh.value = lerp(lerp(1.4, 2.6, D.gold), 0.6, rainI);
  cloudU.uTime.value = t; cloudU.uCover.value = lerp(0.52, 0.12, rainI); cloudU.uDark.value = rainI; cloudU.uDay.value = D.day; cloudU.uGold.value = D.gold;
  scene.environmentIntensity = lerp(1, 0.45, rainI) * lerp(0.1, 1, D.day);
  stars.material.opacity = (1 - smooth(0, 0.5, D.day)) * (1 - rainI) * 0.9; stars.visible = stars.material.opacity > 0.01;
}

/* ---------------- Relyef (teksturali, aralashtirilgan) ---------------- */
export const uWet = { value: 0 };
export const terrainMat = new THREE.MeshStandardMaterial({ map: T.grass, normalMap: T.detailN, normalScale: new THREE.Vector2(0.8, 0.8), vertexColors: true, roughness: 0.95 });
terrainMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, { tDirt: { value: T.dirt }, tMud: { value: T.mud }, tRock: { value: T.rock }, tGravel: { value: T.gravel }, tConc: { value: T.concrete }, tSand: { value: T.sand }, tPuddle: { value: T.puddle }, uWet });
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 splatA; attribute vec4 splatB; varying vec4 vA; varying vec4 vB;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvA=splatA; vB=splatB;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform sampler2D tDirt,tMud,tRock,tGravel,tConc,tSand,tPuddle; uniform float uWet; varying vec4 vA; varying vec4 vB; float gPud; float gWet;`)
    .replace('#include <map_fragment>', `
      vec2 tuv=vMapUv;
      vec3 cG=mix(texture2D(map,tuv).rgb, texture2D(map,tuv*0.23+0.31).rgb, 0.45);
      vec3 cD=mix(texture2D(tDirt,tuv*0.8).rgb, texture2D(tDirt,tuv*0.21).rgb, 0.35);
      vec3 cM=texture2D(tMud,tuv*0.9).rgb; vec3 cR=texture2D(tRock,tuv*0.45).rgb;
      vec3 cV=texture2D(tGravel,tuv*0.9).rgb; vec3 cC=texture2D(tConc,tuv*0.3).rgb; vec3 cS=texture2D(tSand,tuv).rgb;
      float wG=max(0.,1.-(vA.x+vA.y+vA.z+vA.w+vB.x+vB.y));
      float ws=wG+vA.x+vA.y+vA.z+vA.w+vB.x+vB.y+1e-4;
      vec3 col=(cG*wG+cD*vA.x+cM*vA.y+cR*vA.z+cV*vA.w+cC*vB.x+cS*vB.y)/ws;
      gWet=clamp(vB.z*uWet,0.,1.);
      float pz=texture2D(tPuddle,tuv*0.05).r;
      gPud=smoothstep(0.56,0.62,pz)*gWet*clamp((vA.x+vA.y)*1.4,0.,1.);
      col*=mix(1.0,0.72,gWet*0.85);
      col=mix(col,col*0.3+vec3(0.015,0.02,0.025),gPud);
      diffuseColor.rgb*=col;`)
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness; roughnessFactor=mix(roughnessFactor,0.6,vA.y); roughnessFactor=mix(roughnessFactor,0.7,gWet); roughnessFactor=mix(roughnessFactor,0.05,gPud);`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,gPud*0.95));');
};
export function buildTerrain() {
  const geo = new THREE.PlaneGeometry(600, 300, Q.segX, Q.segZ); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, n = pos.count, uv = geo.attributes.uv;
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4), cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = baseH(x, z); pos.setY(i, h); uv.setXY(i, x / 5, z / 5);
    const d = Math.abs(z - roadZ(x)), sw = swampMask(x), pmS = padMasks(x, z), { q, dp, lg, tr, sm } = pmS;
    const slope = Math.hypot(baseH(x + 1, z) - baseH(x - 1, z), baseH(x, z + 1) - baseH(x, z - 1)) / 2;
    const road = (1 - smooth(ROAD_HW - 1.5, ROAD_HW + 1, d)) * (1 - Math.max(q, dp));
    const shoulder = smooth(ROAD_HW + 4, ROAD_HW, d) * 0.35 * (1 - Math.max(q, dp));
    const edge = clamp(smooth(115, 140, Math.abs(z)) + smooth(275, 295, Math.abs(x)) + smooth(0.55, 0.9, slope), 0, 1);
    const mud = sw * (h < -1.6 ? 1 : 0.55 + 0.45 * road) + rainMask(x) * road * 0.25;
    const sandNear = smooth(PILE.r + 5, PILE.r - 1, Math.hypot(x - PILE.x, z - PILE.z)) * q;
    A[i * 4] = Math.max(road, shoulder, tr * 0.8, sm * 0.55) * (1 - sw * 0.7); A[i * 4 + 1] = Math.max(mud * (1 - lg * 0.5), tr); A[i * 4 + 2] = edge * (1 - Math.max(lg, sm)); A[i * 4 + 3] = Math.max(q * (1 - sandNear), lg * 0.75, sm * 0.5, pmS.st * 0.85);
    B[i * 4] = dp; B[i * 4 + 1] = sandNear; B[i * 4 + 2] = Math.max(rainMask(x), sw * 0.8); B[i * 4 + 3] = 0;
    const v = 0.92 + 0.16 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.cos(z * 0.13);
    cols[i * 3] = v; cols[i * 3 + 1] = v; cols[i * 3 + 2] = v;
  }
  geo.setAttribute('splatA', new THREE.BufferAttribute(A, 4)); geo.setAttribute('splatB', new THREE.BufferAttribute(B, 4));
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, terrainMat); m.receiveShadow = true; scene.add(m);

  // Botqoq suvi
  const wg = new THREE.PlaneGeometry(88, 290, 1, 1); wg.rotateX(-Math.PI / 2);
  const wuv = wg.attributes.uv; for (let i = 0; i < wuv.count; i++) wuv.setXY(i, wuv.getX(i) * 22, wuv.getY(i) * 72);
  const wm = new THREE.MeshStandardMaterial({ map: T.water, normalMap: T.waterN, normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.05, metalness: 0.05, transparent: true, opacity: 0.9, envMapIntensity: 1.3 });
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
export const TREES = {};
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
const windU = { value: 0 };
G.windU = windU;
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
  const { q, dp, lg, tr, sm, st, dl } = padMasks(x, z); if (q > 0.05 || dp > 0.05 || lg > 0.05 || tr > 0.05 || sm > 0.05 || st > 0.05 || dl > 0.05) return false;
  if (Math.hypot(x - PILE.x, z - PILE.z) < PILE.r + 6) return false;
  return true;
}
export function buildVegetation() {
  const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), e = new THREE.Euler();
  // Igna bargli daraxt
  const pineParts = [];
  for (let k = 0; k < 4; k++) { const g = new THREE.ConeGeometry(2.1 - k * 0.42, 2.6, 9, 2).toNonIndexed(); g.translate(0, 2.6 + k * 1.35, 0); pineParts.push(jitter(g, 0.35, 100 + k)); }
  const pineG = aoColor(mergeGeometries(pineParts), 1.5, 7.5, 0.35);
  const trunkG = new THREE.CylinderGeometry(0.14, 0.32, 3.4, 7); trunkG.translate(0, 1.7, 0);
  // Bargli daraxt
  const leafParts = [];
  for (let k = 0; k < 7; k++) { const g = new THREE.IcosahedronGeometry(1.1 + (k % 3) * 0.3, 1); const a = k / 7 * 6.28; g.translate(Math.cos(a) * (k ? 1.1 : 0), 3.6 + (k % 2) * 0.9 + (k ? 0 : 1), Math.sin(a) * (k ? 1.1 : 0)); leafParts.push(jitter(g, 0.3, 200 + k)); }
  const leafG = aoColor(mergeGeometries(leafParts), 2.5, 5.5, 0.4);
  const deadParts = [new THREE.CylinderGeometry(0.1, 0.28, 5, 6).translate(0, 2.5, 0).toNonIndexed()];
  for (let k = 0; k < 3; k++) { const g = new THREE.CylinderGeometry(0.03, 0.09, 1.8, 5).toNonIndexed(); g.translate(0, 0.9, 0); g.rotateZ(0.9 * (k % 2 ? 1 : -1)); g.rotateY(k * 2.1); g.translate(0, 2.6 + k * 0.7, 0); deadParts.push(g); }
  const deadG = mergeGeometries(deadParts);
  const pineMat = new THREE.MeshStandardMaterial({ map: T.needles, vertexColors: true, roughness: 0.9 }); addWind(pineMat, 0.05);
  const leafMat = new THREE.MeshStandardMaterial({ map: T.leaves, vertexColors: true, roughness: 0.85 }); addWind(leafMat, 0.08);
  const N = Q.trees;
  const trunks = new THREE.InstancedMesh(trunkG, MAT.bark, N), pines = new THREE.InstancedMesh(pineG, pineMat, N), leafs = new THREE.InstancedMesh(leafG, leafMat, N), deads = new THREE.InstancedMesh(deadG, MAT.bark, 80);
  for (const m of [trunks, pines, leafs, deads]) { m.castShadow = true; m.receiveShadow = true; }
  let nt = 0, np = 0, nl = 0, nd = 0;
  const DT = 26;   // dala daraxtlari (birinchi bo'lib joylanadi)
  for (let t = 0; t < N * 25 + DT && nt < N; t++) {
    const inD = t < DT, near = rnd() < 0.55, fr = t % 9 === 0, fa = rnd() * 6.28, fd = LOG.r + 3 + rnd() * 20;
    let x = fr ? LOG.x + Math.cos(fa) * fd : -290 + rnd() * 580, z = fr ? LOG.z + Math.sin(fa) * fd : near ? roadZ(x) + (rnd() < 0.5 ? -1 : 1) * (ROAD_HW + 8 + rnd() * 50) : -140 + rnd() * 280;
    if (inD) { x = DALA.x + (rnd() - 0.5) * (DALA.w - 6); z = DALA.z + (rnd() - 0.5) * (DALA.d - 6); }
    else if (!okSpot(x, z, ROAD_HW + 7)) continue;
    const h = inD ? terrainH(x, z) : baseH(x, z); if (h < -1.9) continue;
    const s = 0.75 + rnd() * 0.75;
    p.set(x, h - 0.15, z); qt.setFromEuler(e.set((rnd() - 0.5) * 0.08, rnd() * 6.28, (rnd() - 0.5) * 0.08)); sc.set(s, s * (0.85 + rnd() * 0.3), s); mtx.compose(p, qt, sc);
    const nearLog = Math.hypot(x - LOG.x, z - LOG.z) < 40;
    if (swampMask(x) > 0.5 && !nearLog) { if (nd < 80 && rnd() < 0.5) { deads.setMatrixAt(nd++, mtx); treeCols.push({ x, z, r: 0.35 * s }); } continue; }
    const tree = { ti: nt, s, y: h - 0.15, rot: e.y, dala: inD };
    trunks.setMatrixAt(nt++, mtx);
    if (rnd() < 0.55) { tree.pine = np; pines.setMatrixAt(np, mtx); pines.setColorAt(np++, col.setHSL(0.3 + rnd() * 0.05, 0.35, 0.55 + rnd() * 0.25)); }
    else { tree.leaf = nl; leafs.setMatrixAt(nl, mtx); leafs.setColorAt(nl++, col.setHSL(0.2 + rnd() * 0.08, 0.5, 0.55 + rnd() * 0.3)); }
    treeCols.push({ x, z, r: 0.5 * s, tree });
  }
  trunks.count = nt; pines.count = np; leafs.count = nl; deads.count = nd;
  TREES.trunks = trunks; TREES.pines = pines; TREES.leafs = leafs; TREES.pineG = pineG; TREES.leafG = leafG; TREES.trunkG = trunkG; TREES.pineMat = pineMat; TREES.leafMat = leafMat;
  scene.add(trunks, pines, leafs, deads);

  // O't tuplamlari
  const bladeG = new THREE.BufferGeometry(), bp = [], bu = [], bn = [], bi = [];
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI, c = Math.cos(a) * 0.55, s = Math.sin(a) * 0.55, o = bp.length / 3;
    bp.push(-c, 0, -s, c, 0, s, c, 0.75, s, -c, 0.75, -s); bu.push(0, 0, 1, 0, 1, 1, 0, 1); bn.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    bi.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  bladeG.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bladeG.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2));
  bladeG.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); bladeG.setIndex(bi);
  const bladeMat = new THREE.MeshStandardMaterial({ map: T.blade, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }); addWind(bladeMat, 0.14);
  const GN = Q.grass, grass = new THREE.InstancedMesh(bladeG, bladeMat, Math.max(1, GN));
  grass.receiveShadow = true;
  let ng = 0;
  for (let t = 0; t < GN * 4 && ng < GN; t++) {
    const near = rnd() < 0.7;
    const x = -292 + rnd() * 584, z = near ? roadZ(x) + (rnd() < 0.5 ? -1 : 1) * (ROAD_HW + 1.2 + rnd() * 40) : -140 + rnd() * 280;
    if (!okSpot(x, z, ROAD_HW + 1.2)) continue;
    const h = baseH(x, z); if (h < WATER_Y + 0.05) continue;
    if (smooth(115, 140, Math.abs(z)) > 0.3 || smooth(275, 295, Math.abs(x)) > 0.3) continue;
    if (Math.hypot(baseH(x + 1, z) - baseH(x - 1, z), baseH(x, z + 1) - baseH(x, z - 1)) / 2 > 0.5) continue;
    const sw = swampMask(x), s = (0.7 + rnd() * 0.8) * (sw > 0.5 ? 1.6 : 1);
    p.set(x, h - 0.03, z); qt.setFromEuler(e.set(0, rnd() * 6.28, 0)); sc.set(s, s * (0.8 + rnd() * 0.6), s); mtx.compose(p, qt, sc);
    grass.setMatrixAt(ng, mtx);
    grass.setColorAt(ng++, sw > 0.5 ? col.setHSL(0.14 + rnd() * 0.05, 0.3, 0.36 + rnd() * 0.12) : col.setHSL(0.17 + rnd() * 0.07, 0.32, 0.38 + rnd() * 0.16));
  }
  grass.count = ng; if (ng) scene.add(grass);

  // Butalar va toshlar
  const bushG = aoColor(jitter(new THREE.IcosahedronGeometry(0.9, 1), 0.35, 301), -0.6, 0.8, 0.45);
  const bush = new THREE.InstancedMesh(bushG, leafMat, Q.bushes); bush.castShadow = true; bush.receiveShadow = true;
  const rockG = jitter(new THREE.DodecahedronGeometry(1, 1), 0.45, 302);
  const rocks = new THREE.InstancedMesh(rockG, MAT.stone, 160); rocks.castShadow = true; rocks.receiveShadow = true;
  let nb = 0, nr = 0;
  for (let t = 0; t < 6000 && (nb < Q.bushes || nr < 160); t++) {
    const x = -290 + rnd() * 580, z = roadZ(x) + (rnd() < 0.5 ? -1 : 1) * (ROAD_HW + 2.5 + rnd() * 60);
    if (!okSpot(x, z, ROAD_HW + 2.5)) continue;
    const h = baseH(x, z); if (h < -1.9) continue;
    const s = 0.5 + rnd() * 1.1;
    if (nb < Q.bushes && rnd() < 0.6) {
      p.set(x, h + 0.2 * s, z); qt.setFromEuler(e.set(0, rnd() * 6, 0)); sc.set(s * 1.3, s * 0.8, s * 1.2); mtx.compose(p, qt, sc);
      bush.setMatrixAt(nb, mtx); bush.setColorAt(nb++, col.setHSL(0.22 + rnd() * 0.06, 0.4, 0.5 + rnd() * 0.25));
    } else if (nr < 160) {
      p.set(x, h - 0.2 * s, z); qt.setFromEuler(e.set(rnd() * 3, rnd() * 6, rnd() * 3)); sc.set(s, s * 0.6, s * 0.9); mtx.compose(p, qt, sc);
      rocks.setMatrixAt(nr++, mtx); if (s > 0.9) treeCols.push({ x, z, r: s * 0.8 });
    }
  }
  bush.count = nb; rocks.count = nr; scene.add(bush, rocks);
}

/* ---------------- Inshootlar ---------------- */
function signTex(text, bg, fg) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, 512, 192); c.strokeStyle = fg; c.lineWidth = 12; c.strokeRect(12, 12, 488, 168);
  c.fillStyle = fg; c.font = 'bold 60px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 98);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function makeSign(text, x, side, bg = '#ffcc00', fg = '#111') {
  const g = new THREE.Group(), z = roadZ(x) + side * (ROAD_HW + 3);
  mesh(g, new THREE.BoxGeometry(4, 1.5, 0.06), [new THREE.MeshStandardMaterial({ color: 0x777777 }), new THREE.MeshStandardMaterial({ color: 0x777777 }), new THREE.MeshStandardMaterial({ color: 0x777777 }), new THREE.MeshStandardMaterial({ color: 0x777777 }), new THREE.MeshStandardMaterial({ map: signTex(text, bg, fg), roughness: 0.5 }), MAT.steel], [0, 3, 0]);
  cyl(g, 0.06, 0.06, 3.2, [-1.6, 1.6, -0.08], MAT.steel); cyl(g, 0.06, 0.06, 3.2, [1.6, 1.6, -0.08], MAT.steel);
  g.position.set(x, baseH(x, z), z); g.rotation.y = -Math.PI / 2 + 0.25 * side; scene.add(g);
}
/** O'rmon kesish maydoni va lesopilka inshootlari */
function buildTimberSites() {
  // --- Kesish maydoni: vagon-uycha, to'nkalar, shox-shabba, bochkalar
  const van = new THREE.Group(), vanMat = new THREE.MeshStandardMaterial({ color: 0x3f6f9a, roughness: 0.55, metalness: 0.35, map: T.grime });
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
    st.position.set(x, baseH(x, z) + 0.2, z); st.rotation.y = a; scene.add(st); treeCols.push({ x, z, r: 0.35 });
  }
  for (let i = 0; i < 6; i++) {
    const a = 0.6 + i * 1.05, d = LOG.r + 1, x = LOG.x + Math.cos(a) * d, z = LOG.z + Math.sin(a) * d;
    if (Math.abs(a % 6.28 - 4.71) < 0.6) continue;
    const g = new THREE.Group();
    for (let k = 0; k < 9; k++) { const b = cyl(g, 0.03, 0.07, 2.4 + (k % 3) * 0.6, [(k % 3 - 1) * 0.4, 0.25 + (k % 2) * 0.2, (k % 4 - 1.5) * 0.3], MAT.bark, [Math.PI / 2 + (k % 3 - 1) * 0.3, k * 0.7, 0.2], 5); b.castShadow = true; }
    addStatic(g, x, z); g.rotation.y = a;
  }
  for (let i = 0; i < 3; i++) cyl(scene, 0.3, 0.3, 0.9, [LOG.x + 9 + i * 0.65, baseH(LOG.x + 9, LOG.z + 4) + 0.45, LOG.z + 4], i === 1 ? MAT.blue : MAT.red, [0, 0, 0], 14);
  // Maydon ichidagi bezak xodalar (bir joyda yotgan)
  for (let i = 0; i < 4; i++) { const lm = logMesh(0.24, 6, i % 2); const x = LOG.x - 11, z = LOG.z - 6 + i * 0.5; lm.position.set(x + (i % 2) * 0.2, baseH(x, z) + 0.24, z); lm.rotation.y = Math.PI / 2; scene.add(lm); }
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
  const plankMat = new THREE.MeshStandardMaterial({ color: 0xd8b27a, roughness: 0.8, map: T.bark });
  for (let s2 = 0; s2 < 2; s2++) {
    const st = new THREE.Group();
    for (let l = 0; l < 7; l++) for (let k = 0; k < 6; k++) box(st, [0.42, 0.08, 5], [k * 0.45 - 1.1, 0.12 + l * 0.12, 0], l % 2 ? plankMat : plankMat, l === 6);
    for (const z of [-2, 0, 2]) box(st, [2.8, 0.1, 0.1], [0, 0.05, z], MAT.wood, false);
    addStatic(st, SAW.x + 20, SAW.z + 2 + s2 * 6.5, 2.6);
  }
  // qipiq (opilka) uyumi
  const saw = new THREE.Mesh(new THREE.ConeGeometry(4.5, 3, 24, 2), new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 1, map: T.sand }));
  saw.castShadow = saw.receiveShadow = true; addStatic(saw, SAW.x + 22, SAW.z - 14, 4); saw.position.y += 1.4;
  // tushirish maydoni halqasi
  const U = SAW.unload;
  const ring = new THREE.Mesh(new THREE.RingGeometry(U.r - 0.6, U.r, 64), new THREE.MeshBasicMaterial({ color: 0x8d6e63, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(U.x, baseH(U.x, U.z) + 0.04, U.z); scene.add(ring);
  // chiroq ustunlari
  for (const [ox, oz] of [[-18, -10], [18, 12]]) {
    const l = new THREE.Group(); cyl(l, 0.12, 0.18, 10, [0, 5, 0], MAT.steel); box(l, [1.4, 0.3, 0.6], [0, 10, 0.3], MAT.steelDark); box(l, [1.2, 0.06, 0.5], [0, 9.84, 0.3], MAT.lamp, false);
    addStatic(l, SAW.x + ox, SAW.z + oz, 0.3); l.rotation.y = Math.atan2(-ox, -oz);
  }
}
function addStatic(obj, x, z, r) { obj.position.set(x, baseH(x, z), z); scene.add(obj); if (r) buildingCols.push({ x, z, r }); return obj; }
export function buildProps() {
  makeSign('KARYER', -178, 1, '#ffffff');
  makeSign("⚠ YOMG'IR ZONASI", -150, -1);
  makeSign("⚠ CHUQUR YO'L", -118, 1);
  makeSign('⚠ BOTQOQLIK', 72, -1);
  makeSign('OMBOR →', 205, 1, '#2e7d32', '#ffffff');
  makeSign("O'RMON XO'JALIGI ↑", LOG.x - 12, 1, '#1b5e20', '#ffffff');
  makeSign('↓ LESOPILKA', SAW.x - 18, -1, '#6d4c41', '#ffffff');
  makeSign('↓ QURILISH MAYDONI', SITE.x - 14, -1, '#e65100', '#ffffff');
  makeSign("↓ DALA (YO'L OCHISH)", DALA.x - 10, -1, '#33691e', '#ffffff');
  buildTimberSites();

  // Yo'l ustunchalari
  const postG = new THREE.CylinderGeometry(0.07, 0.08, 1.1, 8); postG.translate(0, 0.55, 0);
  const refG = new THREE.BoxGeometry(0.1, 0.16, 0.18); refG.translate(0, 0.92, 0);
  const posts = new THREE.InstancedMesh(postG, new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 }), 90), refl = new THREE.InstancedMesh(refG, MAT.redLamp, 90);
  const mtx = new THREE.Matrix4(); let n = 0;
  for (let x = -176; x < 214 && n < 88; x += 10) for (const sd of [-1, 1]) {
    const z = roadZ(x) + sd * (ROAD_HW + 0.9); mtx.makeTranslation(x, baseH(x, z), z); posts.setMatrixAt(n, mtx); refl.setMatrixAt(n++, mtx);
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
    const pt = c0.clone().lerp(c1, k), hgt = pt.y - baseH(pt.x, pt.z);
    if (Math.hypot(pt.x - PILE.x, pt.z - PILE.z) < PILE.r - 1) continue;
    const leg = new THREE.Group(); box(leg, [0.18, hgt, 0.18], [-0.45, hgt / 2, 0], MAT.steelDark); box(leg, [0.18, hgt, 0.18], [0.45, hgt / 2, 0], MAT.steelDark);
    addStatic(leg, pt.x, pt.z); leg.lookAt(c1.x, leg.position.y, c1.z);
  }
  G.conveyorEnd = c1.clone().add(new THREE.Vector3(0, -0.3, 0));
  // Karyer budkasi
  const cab = new THREE.Group();
  rbox(cab, [6.2, 2.9, 2.6], [0, 1.45, 0], new THREE.MeshStandardMaterial({ color: 0x2f6fa8, roughness: 0.5, metalness: 0.3, map: T.grime }), 0.05);
  box(cab, [6.6, 0.15, 3.0], [0, 2.98, 0], MAT.steelDark);
  for (const ox of [-1.6, 1.6]) box(cab, [1.3, 0.9, 0.05], [ox, 1.8, 1.32], MAT.glass, false);
  box(cab, [0.9, 2.0, 0.05], [0, 1.0, 1.32], MAT.steelDark, false);
  addStatic(cab, -222, 50); buildingCols.push({ x: -224.5, z: 50, r: 1.8 }, { x: -219.5, z: 50, r: 1.8 }, { x: -222, z: 50, r: 1.8 });
}
