/* Effektlar: qum/loy zarrachalari, chang va tutun, yomg'ir, g'ildirak izlari */
import { THREE, Q, T, MAT, scene, camera } from './core.js';
import { terrainH } from './world.js';

export const COL = { sand: [0.86, 0.71, 0.45], mud: [0.27, 0.2, 0.12], water: [0.6, 0.66, 0.66], smoke: [0.18, 0.18, 0.18], dust: [0.62, 0.53, 0.4], stone: [0.55, 0.55, 0.55], dirt: [0.42, 0.27, 0.16], splash: [0.75, 0.8, 0.85] };

class Particles {
  constructor(n, size, map, opacity, blending = THREE.NormalBlending) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3).fill(-1e4); this.col = new Float32Array(n * 3); this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.grav = new Float32Array(n); this.kill = new Float32Array(n);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.PointsMaterial({ size, map, vertexColors: true, transparent: true, opacity, depthWrite: false, alphaTest: map === T.dot ? 0.3 : 0, blending });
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
export const puff = (...a) => puffs.emit(...a);

/* ---------------- Yomg'ir ---------------- */
const RN = Q.rain, rainPos = new Float32Array(RN * 6);
for (let i = 0; i < RN; i++) { const x = (Math.random() - 0.5) * 70, y = Math.random() * 40 - 12, z = (Math.random() - 0.5) * 70; rainPos.set([x, y, z, x + 0.1, y + 0.85, z], i * 6); }
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3).setUsage(THREE.DynamicDrawUsage));
const rainMat = new THREE.LineBasicMaterial({ color: 0xc4ced8, transparent: true, opacity: 0.4, depthWrite: false });
const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; scene.add(rain);
export function updateRain(dt, I) {
  rain.visible = I > 0.03; if (!rain.visible) return;
  rain.position.copy(camera.position); rainMat.opacity = 0.15 + 0.3 * I;
  const n = Math.floor(RN * I); rainGeo.setDrawRange(0, n * 2);
  for (let i = 0; i < n; i++) {
    const k = i * 6; rainPos[k + 1] -= 30 * dt; rainPos[k + 4] -= 30 * dt; rainPos[k] -= 2.5 * dt; rainPos[k + 3] -= 2.5 * dt;
    if (rainPos[k + 1] < -14) { const x = (Math.random() - 0.5) * 70, z = (Math.random() - 0.5) * 70; rainPos.set([x, 26, z, x + 0.1, 26.85, z], k); }
  }
  rainGeo.attributes.position.needsUpdate = true;
  // yerga tomchi sachrashi
  const m = Math.floor(I * 40 * dt * 60 * 0.25);
  for (let i = 0; i < m; i++) {
    const x = camera.position.x + (Math.random() - 0.5) * 40, z = camera.position.z + (Math.random() - 0.5) * 40, y = terrainH(x, z);
    grains.emit(x, y + 0.02, z, (Math.random() - 0.5) * 0.6, 1 + Math.random(), (Math.random() - 0.5) * 0.6, COL.splash, 0.3, 1);
  }
}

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
