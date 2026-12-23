/* Effektlar: qum/loy zarrachalari, chang va tutun, yomg'ir, g'ildirak izlari */
import { THREE, Q, T, MAT, scene, camera, clamp } from './core.js';
import { terrainH, land } from './world.js';

export const COL = { sand: [0.86, 0.71, 0.45], mud: [0.27, 0.2, 0.12], water: [0.6, 0.66, 0.66], smoke: [0.18, 0.18, 0.18], dust: [0.62, 0.53, 0.4], stone: [0.55, 0.55, 0.55], dirt: [0.42, 0.27, 0.16], splash: [0.75, 0.8, 0.85], snow: [0.93, 0.95, 0.99] };

class Particles {
  constructor(n, size, map, opacity, blending = THREE.NormalBlending) {
    this.n = n; this.i = 0;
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
    const j = 0.88 + Math.random() * 0.24; this.col[k] = c[0] * j; this.col[k + 1] = c[1] * j; this.col[k + 2] = c[2] * j;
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

/* ---------------- G'ildirak izlari ---------------- */
const TN = Q.particles;
const markGeo = new THREE.PlaneGeometry(1, 1); markGeo.rotateX(-Math.PI / 2);
const markMat = new THREE.MeshStandardMaterial({ map: T.tireMark, transparent: true, opacity: 0.6, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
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
