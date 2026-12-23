/* Effektlar: qum/loy zarrachalari, chang va tutun, yomg'ir, g'ildirak izlari */
import { uFine } from './fine.js';
import { THREE, Q, T, MAT, scene, camera, clamp } from './core.js';
import { terrainH, land } from './world.js';

export const COL = { sand: [0.86, 0.71, 0.45], mud: [0.27, 0.2, 0.12], water: [0.6, 0.66, 0.66], smoke: [0.18, 0.18, 0.18], dust: [0.62, 0.53, 0.4], stone: [0.55, 0.55, 0.55], dirt: [0.42, 0.27, 0.16], splash: [0.75, 0.8, 0.85], snow: [0.93, 0.95, 0.99] };

class Particles {
  constructor(n, size, map, opacity, blending = THREE.NormalBlending) {
    this.n = n; this.i = 0; this.br = map === T.dot ? 0.6 : 0.74;   // yorug'lik foto-teksturali yerga moslangan
    this.pos = new Float32Array(n * 3).fill(-1e4); this.col = new Float32Array(n * 3); this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.grav = new Float32Array(n); this.kill = new Float32Array(n);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.PointsMaterial({ size, map, vertexColors: true, transparent: true, opacity, depthWrite: false, alphaTest: map === T.dot ? 0.3 : 0, blending });
    // har bir zarracha o'z o'lchamida: mayda qumdan yirik kesakkacha
    { const a = new Float32Array(n); for (let i = 0; i < n; i++) { const r = Math.random(); a[i] = map === T.dot ? 0.35 + 0.5 * r + (r > 0.93 ? 0.75 : 0) : 0.7 + 0.6 * r; } this.geo.setAttribute('psz', new THREE.BufferAttribute(a, 1)); this.mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('uniform float size;', 'uniform float size; attribute float psz;').replace('gl_PointSize = size;', 'gl_PointSize = size * psz;'); }; }
    this.pts = new THREE.Points(this.geo, this.mat); this.pts.frustumCulled = false; scene.add(this.pts);
  }
  emit(x, y, z, vx, vy, vz, c, life = 2, grav = 1, kill = -1e9) {
    const i = this.i, k = i * 3; this.i = (this.i + 1) % this.n;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z; this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    const j = (0.88 + Math.random() * 0.24) * this.br; this.col[k] = c[0] * j; this.col[k + 1] = c[1] * j; this.col[k + 2] = c[2] * j;
    this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.kill[i] = kill;
  }
  update(dt) {
    const { pos, vel, life, grav } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt; const k = i * 3;
      vel[k + 1] -= 9.8 * grav[i] * dt;
      if (grav[i] <= 0) { vel[k] *= 0.97; vel[k + 2] *= 0.97; vel[k + 1] *= 0.98; }
      pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
      if (grav[i] > 0) { const g = this.kill[i] > -1e8 ? this.kill[i] : terrainH(pos[k], pos[k + 2]); if (pos[k + 1] < g) life[i] = 0; }
      if (life[i] <= 0) pos[k + 1] = -1e4;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}
export const grains = new Particles(Q.particles, 0.16, T.dot, 1);
export const puffs = new Particles(Math.floor(Q.particles / 3), 2.2, T.soft, 0.28);
export const emit = (...a) => grains.emit(...a);
/** To'kilayotgan tuproq pardasi: donalar orasidagi mayda chang ustuni */
export const veil = (x, y, z, c, w = 0.8, k = 1) => { const h = y - terrainH(x, z); if (Math.random() < 0.55 * k) puffs.emit(x + (Math.random() - 0.5) * w, y - Math.random() * Math.min(h, 1), z + (Math.random() - 0.5) * w, (Math.random() - 0.5) * 0.3, -2.2, (Math.random() - 0.5) * 0.3, c, clamp(Math.sqrt(Math.max(0.05, h) / 4.9), 0.25, 0.9), 0.35); };
/** Nam tuproq chang chiqarmaydi: wet(x, z) → 0…1 */
export const dust = { wet: null };
export const puff = (x, y, z, vx, vy, vz, c, ...a) => { if (c === COL.dust && (land.G > 0.04 && land.E && land.snowAt(x, z) > 0.03 || land.E && land.G > 0.1 && Math.random() < 0.9 || dust.wet && Math.random() < dust.wet(x, z) * 1.3)) return; puffs.emit(x, y, z, vx, vy, vz, c, ...a); };

/* ---------------- Tuproq oqimi: cho'mich yoki kuzovdan uzluksiz tushayotgan massa ----------------
   Har kadr og'izda yangi kesim (halqa) tug'iladi va erkin tushadi; ketma-ket kesimlar bitta oquvchi sirt bilan ulanadi.
   Tezlik oshgan sari oqim ingichkalashadi, pastda titilib donalarga bo'linadi. */
const SR = 84, SG = 14, uFlowT = { value: 0 };
const flowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.5 });
flowMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 fl; varying vec3 vFl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl = fl;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vFl;
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
  float fa = n2(vFl.xy * vec2(4.5, 6.)) * .36 + n2(vFl.xy * vec2(17., 21.)) * .34 + n2(vFl.xy * vec2(48., 58.)) * .3;
  if (fa < vFl.z) discard; diffuseColor.rgb *= .27 + fa * .62; float fk = n2(vFl.xy * vec2(60., 90.)); diffuseColor.rgb *= .8 + fk * .4;`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(fa), hy = dFdy(fa); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float d = dot(dx, r1); normal = normalize(abs(d) * normal - .075 * sign(d) * (hx * r1 + hy * r2)); }`);
};
class Stream {
  constructor() {
    const n = SR * (SG + 1), g = this.g = new THREE.BufferGeometry(), at = (k, s) => { const a = new THREE.BufferAttribute(this[k] = new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('position', at('p', 3)); g.setAttribute('normal', at('nr', 3)); g.setAttribute('color', at('c', 3)); g.setAttribute('fl', at('fl', 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(SR * SG * 6), 1).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.Mesh(g, flowMat); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true; this.m.visible = false; scene.add(this.m); this.R = []; this.on = false; this.s = 0; this.key = null; this.idle = 9;
  }
  push(x, y, z, vx, vy, vz, wx, wz, W, T, c, kill) { this.on = true; this.idle = 0; this.next = { x, y, z, vx, vy, vz, wx, wz, W, T, c, kill, a: 0, v0: Math.max(0.8, Math.hypot(vx, vy, vz)), gap: false, land: 0, ph: Math.random() * 6 }; }
  update(dt) {
    const R = this.R; if (!(dt > 0)) return; this.idle += dt; if (!R.length && !this.on) { if (this.m.visible) this.m.visible = false; return; }
    for (const r of R) { r.a += dt; if (r.land) { r.land += dt; continue; } r.vy -= 9.8 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; const h = r.kill > -1e8 ? r.kill : terrainH(r.x, r.z); if (r.y <= h) { r.y = h - 0.04; r.land = 1e-4; } }
    if (this.on) { const q = this.next; this.s += dt * 2.2; q.s = this.s; q.gap = this.cut; this.cut = false; R.unshift(q); if (R.length > SR) R.length = SR; } else if (R.length) this.cut = true; this.on = false;
    while (R.length > 1 && R[R.length - 1].land && R[R.length - 2].land) R.pop(); if (R.length === 1 && (R[0].land || R[0].a > 3)) R.length = 0;
    const { p, nr, c, fl } = this, ix = this.g.index.array; let o = 0, e = 0;
    for (let i = 0; i < R.length; i++) {
      const r = R[i], sp = Math.max(0.8, Math.hypot(r.vx, r.vy, r.vz)), th = Math.max(0.035, r.T * Math.min(1.15, Math.pow(r.v0 / sp, 0.75))), W = r.W * (1 + Math.min(r.a, 0.8) * 0.16), dx = -r.wz, dz = r.wx, end = i === 0 && !this.on && this.idle > dt * 1.5 || r.gap ? 1 : 0, thr = Math.min(0.62, 0.1 + r.a * 0.42 + end * 0.3);
      for (let k = 0; k <= SG; k++) {
        const a = k / SG * 6.28318, cs = Math.cos(a), sn = Math.sin(a), j = 1 + 0.16 * Math.sin(a * 3 + r.s * 7) + 0.12 * Math.sin(a * 5 - r.s * 11 + 1), u = cs * W * j, t = sn * th * j * (0.75 + 0.25 * Math.abs(sn)), b = o * 3, ed = Math.abs(cs);
        p[b] = r.x + r.wx * u + dx * t; p[b + 1] = r.y; p[b + 2] = r.z + r.wz * u + dz * t; const nx = r.wx * cs * th + dx * sn * W, nz = r.wz * cs * th + dz * sn * W, nl = Math.hypot(nx, nz) || 1; nr[b] = nx / nl; nr[b + 1] = 0.12; nr[b + 2] = nz / nl;
        c[b] = r.c[0]; c[b + 1] = r.c[1]; c[b + 2] = r.c[2]; fl[b] = a * (W * 0.62 + 0.05); fl[b + 1] = r.s; fl[b + 2] = thr + Math.max(0, ed - 0.72) * 0.9; o++;
      }
      if (i && !R[i - 1].gap) for (let k = 0; k < SG; k++) { const A = (i - 1) * (SG + 1) + k, B = A + SG + 1; ix[e++] = A; ix[e++] = B; ix[e++] = A + 1; ix[e++] = A + 1; ix[e++] = B; ix[e++] = B + 1; }
    }
    this.g.setDrawRange(0, e); this.m.visible = e > 0; for (const k of ['position', 'normal', 'color', 'fl']) this.g.attributes[k].needsUpdate = true; this.g.index.needsUpdate = true;
  }
}
const streams = [];
/** key — manba (mashina); og'iz markazi, tezlik, eni yo'nalishi (wx,wz), yarim eni W, yarim qalinligi T, rang, tushish sathi */
export function stream(key, x, y, z, vx, vy, vz, wx, wz, W, T, c, kill = -1e9) { let s = streams.find(q => q.key === key); if (!s) { s = streams.find(q => q.idle > 2 && !q.R.length); if (!s) { if (streams.length > 7) return; streams.push(s = new Stream()); } s.key = key; } s.push(x, y, z, vx, vy, vz, wx, wz, W, T, c, kill); }
/** Tushayotgan tuproq yerga yetganda qo'shiladi: later(soniya, ish) */
const falls = []; export const later = (t, fn) => falls.push([t, fn]); export const flushFalls = () => { while (falls.length) falls.shift()[1](); };
export function updateStreams(dt) { for (const s of streams) s.update(dt); for (let i = 0; i < falls.length; i++) if ((falls[i][0] -= dt) <= 0) { const f = falls.splice(i--, 1)[0][1]; f(); } }

/* ---------------- G'ildirak izlari ---------------- */
const TN = Q.particles;
const markGeo = new THREE.PlaneGeometry(1, 1); markGeo.rotateX(-Math.PI / 2);
const markMat = new THREE.MeshStandardMaterial({ map: T.tireMark, transparent: true, opacity: 0.6, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
// yaqinda mayda relyef (fine.js) ko'rinadi, tekis nusxa faqat uzoqda
if (Q.grass >= 40000) markMat.onBeforeCompile = sh => { sh.uniforms.uFine = uFine; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMk=(instanceMatrix*vec4(position,1.)).xz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMk; uniform vec4 uFine;').replace('#include <map_fragment>', '#include <map_fragment>\n{ float k=smoothstep(uFine.z,uFine.w,max(abs(vMk.x-uFine.x),abs(vMk.y-uFine.y))); k=max(k,smoothstep(26.,48.,length(vViewPosition))); diffuseColor.a*=k; }'); };
const marks = new THREE.InstancedMesh(markGeo, markMat, TN); marks.receiveShadow = true; marks.frustumCulled = false;
const hideM = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < TN; i++) marks.setMatrixAt(i, hideM);
marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(marks);
let mi = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _q2 = new THREE.Quaternion(), _c = new THREE.Color();
export function addMark(x0, z0, x1, z1, w, dark = 1) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz); if (len < 0.05) return;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = terrainH(cx, cz);
  _n.set(terrainH(cx - 0.5, cz) - terrainH(cx + 0.5, cz), 1, terrainH(cx, cz - 0.5) - terrainH(cx, cz + 0.5)).normalize();
  _q2.setFromUnitVectors(_s.set(0, 1, 0), _n);
  _q.setFromAxisAngle(_s.set(0, 1, 0), Math.atan2(dx, dz)).premultiply(_q2);
  _p.set(cx, h + 0.03, cz); _s.set(w, 1, len + 0.08);
  _m.compose(_p, _q, _s); marks.setMatrixAt(mi, _m);
  marks.setColorAt(mi, _c.setScalar(dark)); mi = (mi + 1) % TN;
  marks.instanceMatrix.needsUpdate = true; if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
}

/* ---------------- Maydondan tashqaridagi kichik qum uyumlari ---------------- */
const piles = [];
const pileGeo = new THREE.ConeGeometry(1, 1, 24, 3);
export function addCone(x, z, t) {
  let p = piles.find(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 10);
  if (!p) {
    if (piles.length > 40) { const o = piles.shift(); scene.remove(o.mesh); }
    const m = new THREE.Mesh(pileGeo, MAT.sand); m.castShadow = m.receiveShadow = true;
    p = { x, z, vol: 0, mesh: m }; piles.push(p); scene.add(m);
  }
  p.vol += t; const r = Math.min(6, 0.5 + Math.cbrt(p.vol) * 1.15), h = r * 0.5;
  p.mesh.scale.set(r, h, r); p.mesh.position.set(p.x, terrainH(p.x, p.z) + h / 2 - 0.08, p.z);
}
