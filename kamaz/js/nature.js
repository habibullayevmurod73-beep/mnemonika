/* Tabiat fizikasi: yerda qoladigan tuproq kesaklari va shoxlar, dumalaydigan toshlar,
   egilib sinadigan / ildizi bilan qo'poriladigan daraxtlar, tik jarning bo'lak-bo'lak qulashi. */
import { rockGeo } from './rock.js';
import { THREE, Q, scene, clamp, lerp, MAT, mulberry, surf } from './core.js';
import { terrainH, land, treeCols, nearCols, TREES, SOFT, moistAt, waterDepth } from './world.js';
import { emit, puff, COL, dust } from './fx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const G0 = 9.8, R = Math.random, rs = () => R() - 0.5;
const V = () => new THREE.Vector3(), tA = V(), tB = V(), tC = V(), tU = V(), Y1 = new THREE.Vector3(0, 1, 0);
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mC = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), cA = new THREE.Color();
dust.wet = (x, z) => moistAt(x, z);

/* ======================= KESAK VA SHOXLAR ======================= */
class Bits {
  constructor(n, geo, mat, long) {
    Object.assign(this, { n, long, i: 0, awake: 0 });
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'r', 'l', 't']) this[k] = new Float32Array(n);
    this.q = new Float32Array(n * 4); this.on = new Uint8Array(n);                 // 0 — bo'sh, 1 — harakatda, 2 — yotibdi
    this.m = new THREE.InstancedMesh(geo, mat, n); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true;
    for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, ZERO); this.m.setColorAt(i, cA.setRGB(1, 1, 1)); } scene.add(this.m); this.chk = 0;
  }
  spawn(x, y, z, vx, vy, vz, r, c, l = 1) {
    const i = this.i; this.i = (i + 1) % this.n; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.r[i] = r; this.l[i] = l; this.t[i] = 0; this.on[i] = 1;
    qA.set(rs(), rs(), rs(), rs()).normalize().toArray(this.q, i * 4); const k = 0.8 + R() * 0.4; this.m.setColorAt(i, cA.setRGB(c[0] * k, c[1] * k, c[2] * k)); this.m.instanceColor.needsUpdate = true;
  }
  draw(i) { const r = this.r[i]; tA.set(this.x[i], this.y[i], this.z[i]); qA.fromArray(this.q, i * 4); this.m.setMatrixAt(i, mA.compose(tA, qA, tB.set(r, this.long ? r * this.l[i] : r * 0.82, r))); this.dirty = true; }
  kill(i) { this.on[i] = 0; this.m.setMatrixAt(i, ZERO); this.dirty = true; }
  wake(i, vx, vy, vz) { this.on[i] = 1; this.t[i] = 0; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; }
  update(dt, movers, blade) {
    const { x, y, z, vx, vy, vz, r, on, t, q, n } = this; this.awake = 0; this.chk = (this.chk + 1) % 6;
    for (let i = 0; i < n; i++) {
      if (!on[i]) continue;
      // otval: kesak uning oldiga o'tkaziladi va yuqoriga o'raladi
      if (blade && Math.abs(x[i] - blade.x) < 3 && Math.abs(z[i] - blade.z) < 3) {
        const dx = x[i] - blade.x, dz = z[i] - blade.z, a = dx * blade.fz - dz * blade.fx, b = dx * blade.fx + dz * blade.fz;
        if (Math.abs(a) < blade.w && b > -0.7 && b < 0.3 && y[i] < blade.y + 1.25 && y[i] > blade.y - 0.3) {
          const p = 0.32 - b; x[i] += blade.fx * p; z[i] += blade.fz * p; const s = Math.max(0, blade.v); this.wake(i, blade.fx * (s + 0.3 + R() * 0.4) + rs() * 0.3, s > 0.2 ? 0.5 + R() * 0.9 : 0, blade.fz * (s + 0.3 + R() * 0.4) + rs() * 0.3);
        }
      }
      for (const v of movers) {
        const dx = x[i] - v.x, dz = z[i] - v.z; if (dx * dx + dz * dz > 30) continue;
        const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), a = dx * fz - dz * fx, b = dx * fx + dz * fz, tl = v.markPts.length <= 2 ? (v.contactL || v.halfL * 0.75) : 0.35;
        for (const m of v.markPts) if (Math.abs(a - m.x) < m.w / 2 + 0.04 && Math.abs(b - m.z) < tl && y[i] < v.y + 0.5) {
          if (this.long) { if (r[i] * this.l[i] > 0.5 && R() < dt * 2) { this.l[i] *= 0.6; } y[i] = terrainH(x[i], z[i]) + r[i] * 0.3; this.draw(i); }
          else { r[i] *= 1 - Math.min(0.6, dt * 5); if (r[i] < 0.045) this.kill(i); else this.wake(i, rs() * 0.4, 0, rs() * 0.4); }
          break;
        }
      }
      if (!on[i]) continue;
      if (on[i] === 2) {
        if (i % 6 === this.chk) { const h = terrainH(x[i], z[i]); if (h > y[i] + r[i] * 1.6) { this.kill(i); continue; } if (h < y[i] - r[i] - 0.05) this.wake(i, 0, 0, 0); }
        continue;
      }
      this.awake++; vy[i] -= G0 * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt;
      const rr = r[i], h = terrainH(x[i], z[i]) + rr * 0.55; let sp = Math.hypot(vx[i], vz[i]);
      if (y[i] <= h) {
        const e = 0.25, gx = (terrainH(x[i] + e, z[i]) - terrainH(x[i] - e, z[i])) / (2 * e), gz = (terrainH(x[i], z[i] + e) - terrainH(x[i], z[i] - e)) / (2 * e), g = Math.hypot(gx, gz);
        y[i] = h; vy[i] = vy[i] < -1.6 ? -vy[i] * 0.16 : 0;
        const k = this.long ? 0.35 : 0.7; vx[i] -= gx * G0 * k * dt; vz[i] -= gz * G0 * k * dt;
        const dr = Math.max(0, 1 - (this.long ? 5 : 2.1 + 9 * moistAt(x[i], z[i]) * (rr > 0.08 ? 0.4 : 0.7)) * dt); vx[i] *= dr; vz[i] *= dr; sp = Math.hypot(vx[i], vz[i]);
        // qirrali kesaklarning bir qismi bo'sh tuproqqa botib, yonbag'irda ilinib qoladi — hammasi etakka terilmaydi
        const gr = this.long ? 1 : (i * 0.618) % 1, lod = gr < 0.62; if (lod && sp > 0) { const f = Math.max(0, 1 - (0.6 + 0.7 * (0.62 - gr)) * G0 * k * dt / sp); vx[i] *= f; vz[i] *= f; sp *= f; }
        if (sp < 0.16 && g < (lod ? 0.95 : 0.75)) { if ((t[i] += dt) > 0.15) { on[i] = 2; if (this.long) { qB.setFromAxisAngle(tU.set(R(), 0, R()).normalize(), Math.PI / 2); qA.setFromAxisAngle(Y1, R() * 6.28).multiply(qB).toArray(q, i * 4); } } } else t[i] = 0;
      }
      if (sp > 0.05) { qB.setFromAxisAngle(tU.set(vz[i] / sp, 0, -vx[i] / sp), sp * dt / Math.max(0.05, rr) * (this.long ? 0.15 : 0.9)); qA.fromArray(q, i * 4).premultiply(qB).normalize().toArray(q, i * 4); }
      this.draw(i);
    }
    if (this.dirty) { this.m.instanceMatrix.needsUpdate = true; this.dirty = false; }
  }
}
const lump = (seed, d, cuts, jit, sy = 1) => {
  const r = mulberry(seed); let g = new THREE.IcosahedronGeometry(1, d); const p = g.attributes.position, P = []; for (let i = 0; i < cuts; i++) { P.push([new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.62 + r() * 0.25]); }
  const f = [r() * 6, r() * 6, r() * 6], v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + jit * Math.sin(v.x * 3.1 + f[0]) * Math.sin(v.y * 3.7 + f[1]) + jit * 0.6 * Math.sin(v.z * 6.3 + f[2] + v.x * 4)); for (const [n, k] of P) { const e = v.dot(n) - k; if (e > 0) v.addScaledVector(n, -e); } p.setXYZ(i, v.x, v.y * sy, v.z); }
  if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); return g;
};
const NB = Q.tex < 512 ? 260 : Q.particles < 3000 ? 520 : 1100;
export const bits = new Bits(NB, lump(5, 1, 5, 0.22), surf(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.45 }), { set: 'rock', m: 2.6, k: 1.1, g: 3.4 }));
export const sticks = new Bits(Q.tex < 512 ? 70 : 170, (() => { const a = new THREE.CylinderGeometry(0.6, 1, 1, 5), b = new THREE.CylinderGeometry(0.3, 0.55, 0.45, 4); b.translate(0, 0.2, 0); b.rotateZ(0.8); b.translate(0.1, 0.1, 0); return mergeGeometries([a, b]); })(), new THREE.MeshStandardMaterial({ roughness: 0.95 }), true);
/** Kesak ranglari (yer rangiga mos): tuproq, qum, shag'al, loy tuproq, tosh aralash */
const CLOD = [[0.2, 0.12, 0.068], [0.62, 0.48, 0.29], [0.4, 0.37, 0.33], [0.31, 0.155, 0.08], [0.28, 0.2, 0.135], [1.15, 1.2, 1.28]], SIZE = [0.11, 0.035, 0.05, 0.12, 0.1, 0.12];
/** Kesak otish: mat — material turi, k — kattaligi koeffitsiyenti */
export function clod(x, y, z, vx, vy, vz, mat = 0, k = 1) {
  if (mat === 1 && R() < 0.75) return; const w = moistAt(x, z), s = SIZE[mat] * k * (0.45 + R() * R() * 1.7) * (0.75 + 0.6 * Math.min(w, 0.6)), c = CLOD[mat], d = 0.74 - 0.3 * w;
  bits.spawn(x, y, z, vx, vy, vz, Math.min(0.26, s), mat === 4 && R() < 0.4 ? CLOD[2] : [c[0] * d, c[1] * d, c[2] * d]);
}
export const stick = (x, y, z, vx, vy, vz, k = 1) => sticks.spawn(x, y, z, vx, vy, vz, 0.018 + R() * 0.022 * k, [0.11 + R() * 0.05, 0.075, 0.045], 16 + R() * 22);

/* ======================= TOSHLAR ======================= */
const RG = [rockGeo(11, 8, 0.86), rockGeo(23, 8, 0.78, 16), rockGeo(37, 8, 0.94, 10)];
const STUMP = (() => {
  const a = [new THREE.CylinderGeometry(0.3, 0.42, 0.9, 10, 2).translate(0, 0.35, 0)]; for (let i = 0; i < 7; i++) { const t = i / 7 * 6.283 + (i % 3) * 0.2, g = new THREE.CylinderGeometry(0.03, 0.12, 0.9, 5); g.translate(0, 0.45, 0); g.rotateZ(-1.75 - (i % 2) * 0.35); g.rotateY(t); a.push(g); }
  for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283, g = new THREE.ConeGeometry(0.07, 0.2 + (i % 3) * 0.12, 4); g.translate(Math.cos(t) * 0.2, 0.85, Math.sin(t) * 0.2); a.push(g); }
  return mergeGeometries(a.map(g => g.index ? g.toNonIndexed() : g));
})();
export class Rocks {
  constructor() { this.list = []; this.trucks = []; }
  add(x, z, r, y) {
    const m = new THREE.Mesh(RG[Math.floor(Math.abs(x * 7 + z * 3)) % 3], MAT.stone); m.scale.setScalar(r); m.castShadow = m.receiveShadow = true; m.rotation.set(R() * 3, R() * 3, 0); scene.add(m);
    const o = { m, x, z, r, y: 0, vx: 0, vy: 0, vz: 0, sleep: true, mass: 5.4 * r ** 3 }; this.list.push(o); this.place(o); if (y !== undefined) { o.y = y; o.sleep = false; m.position.y = y; } return o;
  }
  stump(x, z, s, yaw = 0) { const o = this.add(x, z, 0.55 * s); o.kind = 'stump'; o.m.geometry = STUMP; o.m.material = MAT.bark; o.m.scale.setScalar(s); o.m.rotation.set(0, yaw, 0); o.mass = 0.5 * s; return o; }
  place(o) { o.y = terrainH(o.x, o.z) + o.r * 0.55; o.m.position.set(o.x, o.y, o.z); }
  roll(o, dx, dz) { const d = Math.hypot(dx, dz); if (d < 1e-4) return; qB.setFromAxisAngle(tU.set(dz / d, 0, -dx / d), d / o.r * 0.9); o.m.quaternion.premultiply(qB); }
  update(dt, N) {
    const L = this.list, { vehicles } = N;
    for (const o of L) {
      if (o.bed) { this.inBed(o, dt, N); continue; } if (o.busy) continue;
      const x0 = o.x, z0 = o.z;
      for (const v of vehicles) {
        if (Math.abs(v.x - o.x) > 8 || Math.abs(v.z - o.z) > 8 || o.y > v.y + (v.bed ? 1.35 : 2.6)) continue; const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
        for (const c of v.circles) {
          const dx = o.x - v.x - fx * c.z, dz = o.z - v.z - fz * c.z, d = Math.hypot(dx, dz), rr = c.r + o.r * 0.8; if (d >= rr || d < 1e-4) continue;
          const p = rr - d, nx = dx / d, nz = dz / d, M = (v.pull || 40) / 3, k = clamp(M / (M + o.mass * 0.9), 0.2, 0.97);
          o.x += nx * p * k; o.z += nz * p * k; v.x -= nx * p * (1 - k); v.z -= nz * p * (1 - k); o.sleep = false;
          const vn = v.vx * nx + v.vz * nz, on = o.vx * nx + o.vz * nz; if (vn > on) { o.vx += nx * (vn - on) * k; o.vz += nz * (vn - on) * k; }
          if (R() < 0.25) puff(o.x, o.y - o.r * 0.4, o.z, rs(), 0.5, rs(), COL.dust, 1.4, -0.02);
        }
      }
      const h = terrainH(o.x, o.z) + o.r * 0.55;
      if (o.sleep) { if (Math.abs(h - o.y) < 0.04) continue; if (h > o.y) { o.y = Math.min(h, o.y + dt * 2); o.m.position.y = o.y; if (o.y >= h) continue; } o.sleep = false; }
      if (!o.kind && o.vy < -1 && N.crusher.overHopper(o.m.position)) { N.crusher.crush(o); N.thud(0.8); break; }
      o.vy -= G0 * dt; o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt; const hh = terrainH(o.x, o.z) + o.r * 0.55;
      if (o.y <= hh + 0.02) {
        if (o.vy < -2.2) this.hit(o, -o.vy, N); o.y = hh; o.vy = o.vy < -2 ? -o.vy * 0.17 : 0;
        const e = Math.max(0.5, o.r), gx = (terrainH(o.x + e, o.z) - terrainH(o.x - e, o.z)) / (2 * e), gz = (terrainH(o.x, o.z + e) - terrainH(o.x, o.z - e)) / (2 * e), g = Math.hypot(gx, gz); let sp = Math.hypot(o.vx, o.vz);
        if (sp < 0.12 && g < 0.52) { o.vx = o.vz = 0; if ((o.t = (o.t || 0) + dt) > 0.3) { o.sleep = true; o.t = 0; } }
        else { o.t = 0; const a = G0 * 0.7 / (1 + g * g); o.vx -= gx * a * dt; o.vz -= gz * a * dt; sp = Math.hypot(o.vx, o.vz);
          const wd = waterDepth(o.x, o.z), dec = (1.15 + 1.6 * moistAt(o.x, o.z) + Math.min(3, wd * 3) + (o.kind ? 2.5 : 0)) * dt + sp * sp * 0.012 * dt, k = sp > dec ? (sp - dec) / sp : 0; o.vx *= k; o.vz *= k;
          if (sp > 1.6 && R() < sp * dt * 3) { clod(o.x + rs() * o.r, o.y - o.r * 0.3, o.z + rs() * o.r, o.vx * 0.5 + rs() * 2, 1 + R() * 1.5, o.vz * 0.5 + rs() * 2, land.matAt(o.x, o.z)); if (R() < 0.5) puff(o.x, o.y, o.z, 0, 0.6, 0, COL.dust, 1.8, -0.02); }
          if (sp > 2.5 && (o.rt = (o.rt || 0) - dt) < 0) { o.rt = 0.35 + R() * 0.3; N.thud(Math.min(0.5, sp * 0.05) * Math.min(1, o.r)); } }
      }
      // qattiq to'siqlar: daraxt, bino
      for (const t of treeCols) { const dx = o.x - t.x, dz = o.z - t.z, rr = t.r + o.r * 0.8; if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue; const d = Math.hypot(dx, dz) || 1e-3; if (d >= rr) continue; const vn = -(o.vx * dx + o.vz * dz) / d; if (vn > 1.5 && t.tree && o.mass * vn > 9 * t.tree.s ** 2) { N.trees.fell(t, -dx / d, -dz / d, 'snap'); o.vx *= 0.6; o.vz *= 0.6; break; } o.x += dx / d * (rr - d); o.z += dz / d * (rr - d); if (vn > 0) { o.vx += dx / d * vn * 1.2; o.vz += dz / d * vn * 1.2; } }
      if (o.y < hh + 2.4) for (const t of nearCols(o.x, o.z)) { const dx = o.x - t.x, dz = o.z - t.z, rr = t.r + o.r * 0.8, d = Math.hypot(dx, dz); if (d < rr && d > 1e-3) { o.x += dx / d * (rr - d); o.z += dz / d * (rr - d); const vn = (o.vx * dx + o.vz * dz) / d; if (vn < 0) { o.vx -= dx / d * vn * 1.2; o.vz -= dz / d * vn * 1.2; } } }
      o.x = clamp(o.x, -290, 290); o.z = clamp(o.z, -144, 144); this.roll(o, o.x - x0, o.z - z0); o.m.position.set(o.x, o.y, o.z);
    }
    // tosh toshga urilishi
    for (let a = 0; a < L.length; a++) { const p = L[a]; if (p.busy) continue; for (let b = a + 1; b < L.length; b++) { const q = L[b]; if (q.busy || p.sleep && q.sleep) continue;
      const dx = q.x - p.x, dz = q.z - p.z, rr = (p.r + q.r) * 0.88; if (Math.abs(dx) > rr || Math.abs(dz) > rr || Math.abs(p.y - q.y) > rr) continue; const d = Math.hypot(dx, dz) || 1e-3; if (d >= rr) continue;
      const nx = dx / d, nz = dz / d, w = q.mass / (p.mass + q.mass), o = rr - d; p.x -= nx * o * w; p.z -= nz * o * w; q.x += nx * o * (1 - w); q.z += nz * o * (1 - w); const vn = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz; if (vn > 0) { p.vx -= nx * vn * w * 1.25; p.vz -= nz * vn * w * 1.25; q.vx += nx * vn * (1 - w) * 1.25; q.vz += nz * vn * (1 - w) * 1.25; if (vn > 1) N.clack(Math.min(0.5, vn * 0.12)); } p.sleep = q.sleep = false; p.m.position.set(p.x, p.y, p.z); q.m.position.set(q.x, q.y, q.z); } }
    this.hands(dt, N);
  }
  hit(o, v, N) { N.thud(Math.min(1, v * 0.12) * Math.min(1, o.r)); const m = land.matAt(o.x, o.z), n = Math.min(12, 2 + v * o.r * 1.6); for (let i = 0; i < n; i++) { const a = R() * 6.28; clod(o.x + Math.cos(a) * o.r, o.y - o.r * 0.4, o.z + Math.sin(a) * o.r, Math.cos(a) * v * 0.4, 0.8 + R() * v * 0.35, Math.sin(a) * v * 0.4, m); } for (let i = 0; i < 5; i++) puff(o.x, o.y - o.r * 0.4, o.z, rs() * 3, 0.5, rs() * 3, COL.dust, 1.8, -0.02); }
  /** Ekskavator va yuklagich cho'michi: toshni ilib olish, qo'yib yuborish */
  hands(dt, N) {
    for (const e of [...N.excs, N.wl]) {
      const X = !!e.isExc, S = X ? e.S : 1; if (!e.stoneIn) {
        if (e !== N.active || e.load > (X ? 0.25 * e.cap : 0.8) || !(X ? e.dBucket > 0.002 || e.dStick > 0.004 : e.dTilt > 0.001 || e.vf > 0.25 && e.lift < -0.25)) continue; e.tip.getWorldPosition(tA);
        for (const o of this.list) { if (o.busy) continue; const d = Math.hypot(tA.x - o.x, tA.z - o.z), lim = X ? 1.0 * S : 1.15; if (d > o.r + (X ? 0.7 * S : 0.9) || Math.abs(tA.y - o.y) > o.r + 0.7 * S) continue;
          if (o.r > lim) { N.toast("🪨 Bu tosh cho'michga sig'maydi — buldozer bilan suring", '#ffb74d', 'bigrock', 3); continue; }
          e.stoneIn = o; o.busy = true; e.grabA = X ? e.bucketA : 0; N.clack(0.4); N.toast("🪨 Tosh cho'michda — kuzovga yoki maydalagichga oling", '#ffd27a', 'grab', 3); break; }
      } else {
        const o = e.stoneIn; e.bucket.localToWorld(X ? tA.set(0, 0.2 - o.r / S * 0.82, 0.62 + Math.max(0, o.r / S - 0.6) * 0.5) : tA.set(0, -0.5 + o.r * 0.8, 0.95)); const px = o.m.position.x, py = o.m.position.y, pz = o.m.position.z; o.m.position.lerp(tB.copy(tA), 1 - Math.exp(-18 * dt)); o.x = o.m.position.x; o.y = o.m.position.y; o.z = o.m.position.z;
        const k = 0.5 / Math.max(dt, 1e-3); o.vx = (o.x - px) * k; o.vy = Math.min(0, (o.y - py) * k); o.vz = (o.z - pz) * k; if (X) e.grabA = Math.max(e.grabA, e.bucketA);
        if (X ? e.bucketA < e.grabA - 0.5 : e.tilt < -0.4) { e.stoneIn = null; o.busy = false; o.sleep = false; if (N.crusher.overHopper(o.m.position)) { N.crusher.crush(o); N.thud(0.8); } else if (!X) { o.vx += Math.sin(e.yaw) * 1.2; o.vz += Math.cos(e.yaw) * 1.2; } }
      }
    }
    for (const o of this.list) if (!o.busy && !o.sleep) for (const k of this.trucks) {   // havodan kuzovga tushish
      if (Math.abs(k.x - o.x) > 6 || Math.abs(k.z - o.z) > 6 || k.bedA > 0.25) continue; const p = k.bed.worldToLocal(tC.set(o.x, o.y, o.z)), hw = (k.bedHW || 1.45) - 0.25;
      if (Math.abs(p.x) > hw || p.z < 0 || p.z > 4.6 || p.y < 0.1 || p.y > 5) continue; const f = this.bedFloor(k, p.x, p.z, o); if (p.y > f + 0.2) continue;
      o.busy = true; o.bed = k; k.bed.attach(o.m); p.x = clamp(p.x, -hw + o.r * 0.6, hw - o.r * 0.6); p.z = clamp(p.z, 0.3 + o.r * 0.5, 4.4 - o.r * 0.5); o.b = { x: p.x, z: p.z, v: 0 }; if (k.spr) k.spr.v[0] -= Math.min(0.9, 0.3 * o.mass); k.rockT = (k.rockT || 0) + o.mass; N.thud(0.9); N.clack(0.5); N.toast(`🪨 Tosh kuzovda: ${o.mass.toFixed(1)} t`, '#ffd27a', 'bedrock', 1); break; }
  }
  bedFloor(k, x, z, ex) { let f = 0.16 + (k.bedF ? k.bedF.sample(clamp(x, -1.05, 1.05), clamp(z, 0.2, 4.2)) : 0) * 0.8 + ex.r * 0.5; for (const o of this.list) if (o !== ex && o.bed === k) { const d = Math.hypot(o.b.x - x, o.b.z - z), rr = (o.r + ex.r) * 0.85; if (d < rr) f = Math.max(f, o.m.position.y + Math.sqrt(rr * rr - d * d) * 0.8); } return f; }
  inBed(o, dt, N) {
    const k = o.bed, b = o.b; o.m.position.set(b.x, lerp(o.m.position.y, this.bedFloor(k, b.x, b.z, o), 1 - Math.exp(-14 * dt)), b.z);
    b.v = k.bedA > 0.42 ? b.v + dt * (Math.sin(k.bedA) - 0.36) * 9 : Math.max(0, b.v - dt * 6); b.z -= b.v * dt; if (b.v > 0.1) o.m.rotation.x -= b.v * dt / o.r;
    o.m.getWorldPosition(tA); o.x = tA.x; o.y = tA.y; o.z = tA.z;
    if (b.z < -0.5) { scene.attach(o.m); o.m.scale.setScalar(o.kind ? o.m.scale.x : o.r); o.bed = null; o.busy = false; o.sleep = false; k.rockT = Math.max(0, k.rockT - o.mass); const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw); o.vx = k.vx - fx * (b.v + 0.8); o.vz = k.vz - fz * (b.v + 0.8); o.vy = -1; if (N.crusher.overHopper(o.m.position)) N.crusher.crush(o); }
  }
}

/* ======================= DARAXTLAR ======================= */
const ROOT = (() => {
  const r = mulberry(77), col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = 0.8 + r() * 0.4; a.set([c[0] * k, c[1] * k, c[2] * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  const L = [col(lump(91, 3, 2, 0.34, 0.4).scale(0.8, 1, 0.8), [0.07, 0.045, 0.028]), col(lump(17, 2, 3, 0.3, 0.45).scale(0.5, 1, 0.55).translate(0.35, -0.1, 0.25), [0.13, 0.075, 0.042]), col(lump(29, 2, 3, 0.3, 0.45).scale(0.45, 1, 0.5).translate(-0.3, -0.05, -0.35), [0.1, 0.06, 0.035])];
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + r() * 0.5, l = 0.55 + r() * 0.85, up = 0.05 + r() * 0.35, w = (r() - 0.5) * 0.9, c = new THREE.CatmullRomCurve3([[0.15, 0.1, 0], [0.5, 0.06, w * 0.2], [0.5 + l * 0.5, -up * 0.6, w * 0.7], [0.5 + l * 0.85, -up * 1.8, w * (r() < 0.5 ? 1.4 : 0.4)]].map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, 7, 0.03 + r() * 0.045, 5); const p = g.attributes.position, q = V(); for (let k = 0; k < p.count; k++) { const u = Math.floor(k / 6) / 7; c.getPointAt(u, q); const f = 1 - u * 0.85; p.setXYZ(k, q.x + (p.getX(k) - q.x) * f, q.y + (p.getY(k) - q.y) * f, q.z + (p.getZ(k) - q.z) * f); } g.computeVertexNormals(); g.rotateY(a); L.push(col(g.toNonIndexed(), [0.13, 0.08, 0.045])); }
  return mergeGeometries(L);
})(), rootMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.98 });
const TRUNK_H = 4.6, key = (x, z) => Math.round(x * 10) + ',' + Math.round(z * 10);
export class Trees {
  constructor(o) { Object.assign(this, o); this.lean = new Map(); this.bodies = []; this.gone = []; }
  base(t) { const k = t.tree; if (!k.B) { TREES.trunks.getMatrixAt(k.ti, mA); k.B = { p: V(), q: new THREE.Quaternion(), s: V() }; mA.decompose(k.B.p, k.B.q, k.B.s); } return k.B; }
  /** Daraxt instanslarini holatga qo'yish: asos nuqtasi, yiqilish yo'nalishi, og'ish burchagi, kesilgan pastki qismi, shoxlar ezilishi */
  pose(k, x, y, z, dx, dz, a, cut = 0, sq = 1) {
    const B = k.B, th = Math.atan2(dx, dz), F = k.pine !== undefined ? TREES.pines : TREES.leafs, fi = k.pine !== undefined ? k.pine : k.leaf, kk = Math.max(0.1, 1 - cut / (TRUNK_H * B.s.y));
    mB.makeRotationAxis(tU.set(dz, 0, -dx).normalize(), a).setPosition(x, y, z);
    mC.copy(mB).multiply(mA.compose(tA.set(0, 0, 0), B.q, tB.set(B.s.x, B.s.y * kk, B.s.z))); TREES.trunks.setMatrixAt(k.ti, mC); TREES.trunks.instanceMatrix.needsUpdate = true;
    if (sq <= 0.05) F.setMatrixAt(fi, ZERO); else { mB.multiply(mA.makeRotationY(th)).multiply(mA.makeScale(1, 1, sq)).multiply(mA.makeRotationY(-th)); mB.multiply(mA.compose(tA.set(0, -cut, 0), B.q, B.s)); F.setMatrixAt(fi, mB); } F.instanceMatrix.needsUpdate = true;
  }
  hide(k) { const F = k.pine !== undefined ? TREES.pines : TREES.leafs; TREES.trunks.setMatrixAt(k.ti, ZERO); TREES.trunks.instanceMatrix.needsUpdate = true; F.setMatrixAt(k.pine !== undefined ? k.pine : k.leaf, ZERO); F.instanceMatrix.needsUpdate = true; }
  leaves(x, y, z, n, k, sp = 1) { const c = k.pine !== undefined ? [0.07, 0.16, 0.06] : [0.17, 0.3, 0.07]; for (let i = 0; i < n; i++) emit(x + rs() * 2.4, y + rs() * 1.6, z + rs() * 2.4, rs() * 3 * sp, R() * 2 * sp, rs() * 3 * sp, c, 1.4 + R() * 1.2, 0.22); }
  /** Itarish: F — kuch; ingichka daraxt sinadi, yo'g'oni ildizi bilan qo'poriladi */
  press(t, dx, dz, F, dt, rate = 0, imp = 0) {
    const k = t.tree, B = this.base(t), s = B.s.x; let L = this.lean.get(t); if (!L) { this.lean.set(t, L = { a: 0, w: 0, dx, dz, k: 0 }); if (imp > 25) { L.a = Math.min(0.34, imp / (B.s.x ** 2 * 420)); this.thud(0.6); this.leaves(t.x, k.y + 4.5 * s, t.z, 6, k, 0.7); } }
    const res = 19 * s * s, q = F / res; L.on = 0.12; L.dx = lerp(L.dx, dx, 0.1); L.dz = lerp(L.dz, dz, 0.1); const l = Math.hypot(L.dx, L.dz) || 1; L.dx /= l; L.dz /= l;
    if (q < 0.75) { L.w = 0; L.a = Math.min(0.12 * q, L.a + dt * 0.15); if (L.a > 0.05) this.toast("🌲 Bu daraxt yo'g'on — kuchliroq texnika kerak", '#ffb74d', 'thick', 4); return; }
    const root = L.root ??= s > 1.02 || moistAt(t.x, t.z) > 0.55 || R() < 0.25, lim = root ? 0.3 : 0.36; L.w = 0; L.a += dt * Math.max(Math.min(rate, 1.6), clamp(0.16 + (q - 0.75) * 0.14, 0.14, 0.75));
    if (R() < dt * 9) this.leaves(t.x, k.y + 5 * B.s.y, t.z, 2, k, 0.5);
    if (L.a > 0.08 + L.k * 0.09) { L.k++; this.crack(0.25 + L.k * 0.08, 0.7); if (root) for (let i = 0; i < 5; i++) { const a = R() * 6.28; clod(t.x + Math.cos(a) * 0.7 * s, k.y + 0.3, t.z + Math.sin(a) * 0.7 * s, Math.cos(a) * 0.8, 1 + R(), Math.sin(a) * 0.8, 0); } }
    if (L.a > lim) this.fell(t, L.dx, L.dz, root ? 'root' : 'snap', L.a);
  }
  fell(t, dx, dz, mode = 'root', a = 0.05) {
    const k = t.tree; if (!k || k.felled) return; const B = this.base(t), s = B.s.x, l = Math.hypot(dx, dz) || 1, th = Math.atan2(dx / l, dz / l) + rs() * 0.3; k.felled = true; this.lean.delete(t); const i = treeCols.indexOf(t); if (i >= 0) treeCols.splice(i, 1);
    const b = { k, tx: t.x, tz: t.z, x: t.x, z: t.z, y: k.y, th, a: Math.max(0.05, a), w: 0.12, s, cut: 0, crown: 1, fall: true, H: 7.4 * B.s.y, root: null, drop: 0 };
    if (mode === 'root') {
      const got = land.remove(t.x, t.z, 0.45 * s * s, 0.75 * s); if (got > 0) land.add(t.x - Math.sin(th) * 1.5 * s, t.z - Math.cos(th) * 1.5 * s, got * 0.5, 0.6, 0); this.addRoot(b);
      for (let i = 0; i < 16; i++) { const q = R() * 6.28; clod(t.x + Math.cos(q) * 0.8 * s, k.y + 0.4, t.z + Math.sin(q) * 0.8 * s, Math.cos(q) * 1.6 - Math.sin(th), 1.5 + R() * 2.5, Math.sin(q) * 1.6 - Math.cos(th), i % 3 ? 0 : 3, 1.3); } this.crack(0.5, 0.5); this.toast("🌲 Daraxt ildizi bilan qo'porildi!", '#ffd27a', 'fell', 1);
    } else {
      b.cut = 0.45 + R() * 0.45; b.H -= b.cut; b.drop = b.cut; b.y = k.y + b.cut; this.addStump(t.x, t.z, k.y, s, b.cut);
      for (let i = 0; i < 6; i++) sticks.spawn(t.x, b.y, t.z, rs() * 3, 1.5 + R() * 2, rs() * 3, 0.03, [0.55, 0.4, 0.22], 5 + R() * 6); this.crack(1, 1); this.toast('🌲 Daraxt sindi!', '#ffd27a', 'fell', 1);
    }
    this.leaves(t.x, k.y + 4.5 * s, t.z, 14, k); this.bodies.push(b); this.drawBody(b); return b;
  }
  addRoot(b) { const m = b.root = new THREE.Mesh(ROOT, rootMat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); }
  addStump(x, z, y, s, cut) {
    const g = new THREE.Group(), c = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.33 * s, cut + 0.3, 10), MAT.bark); c.position.y = (cut - 0.3) / 2; g.add(c); const top = new THREE.Mesh(new THREE.CircleGeometry(0.25 * s, 10), MAT.logEnd); top.rotation.x = -Math.PI / 2; top.position.y = cut + 0.003; g.add(top);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R() * 0.3, h = 0.1 + R() * 0.32, q = new THREE.Mesh(SPL, MAT.logEnd); q.scale.set(s, h, s); q.position.set(Math.cos(a) * 0.19 * s, cut + h / 2 - 0.02, Math.sin(a) * 0.19 * s); q.rotation.set(rs() * 0.4, 0, rs() * 0.4); g.add(q); }
    g.traverse(o => { o.castShadow = o.receiveShadow = true; }); g.position.set(x, y, z); scene.add(g);
    treeCols.push({ x, z, r: 0.33 * s, stump: s, g, rem: () => { scene.remove(g); } });
  }
  axis(b) { const c = Math.sin(b.a); return [Math.sin(b.th) * c, Math.cos(b.a), Math.cos(b.th) * c]; }
  /** Yotgan holat: ildiz/kesik va shox-shabba yerga tayangan */
  rest(b) {
    const fx = Math.sin(b.th), fz = Math.cos(b.th), d = b.H * 0.7, rb = b.root ? 0.5 * b.s : 0.22 * b.s, rc = (b.k.pine !== undefined ? 0.75 : 1.15) * b.s * lerp(0.2, 0.75, b.crown) + 0.1;
    let y0 = terrainH(b.x, b.z) + rb; const y1 = terrainH(b.x + fx * d, b.z + fz * d) + rc; for (const u of [0.25, 0.5]) { const h = terrainH(b.x + fx * d * u, b.z + fz * d * u) + 0.2 * b.s, l = lerp(y0, y1, u); if (h > l) y0 += (h - l) / (1 - u); }
    return [y0, Math.PI / 2 - Math.atan2(y1 - y0, d)];
  }
  drawBody(b) {
    const dx = Math.sin(b.th), dz = Math.cos(b.th); this.pose(b.k, b.x, b.y, b.z, dx, dz, b.a, b.cut, b.fall ? lerp(1, 0.8, clamp(b.a - 0.8, 0, 1)) : lerp(0.22, 0.72, b.crown));
    if (b.root) { b.root.matrix.makeRotationAxis(tU.set(dz, 0, -dx), b.a).setPosition(b.x, b.y, b.z).scale(tB.setScalar(b.s)); b.root.matrixWorldNeedsUpdate = true; }
  }
  settle(b) { const [y, a] = this.rest(b); b.y = y; b.a = a; this.drawBody(b); }
  update(dt, N) {
    const act = N.active, inp = act.inp;
    // ildiz ostidagi tuproq olib tashlansa, tayanchsiz daraxt pastlik tomonga qulaydi
    this.ut = (this.ut || 0) + dt; if (this.ut > 0.4) { this.ut = 0; if (this.uv !== land.ver) { this.uv = land.ver;
      for (const t of [...treeCols]) { if (!t.tree || t.tree.felled || Math.abs(t.x - act.x) > 18 || Math.abs(t.z - act.z) > 18) continue; let sum = 0, bx = 0, bz = 0, mx = 0; const r = 0.75 + 0.35 * t.tree.s;
        for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, x = t.x + Math.sin(a) * r, z = t.z + Math.cos(a) * r, d = Math.max(0, land.ground(x, z) - land.height(x, z)); sum += d; bx += Math.sin(a) * d; bz += Math.cos(a) * d; if (d > mx) mx = d; }
        if (sum / 8 > 0.62 || (mx > 1.1 && sum / 8 > 0.42)) { if (!bx && !bz) bx = 1; this.fell(t, bx, bz, 'root'); } } } }
    // texnika itarishi
    if (inp && (Math.abs(inp.y) > 0.25 || Math.abs(act.vf) > 1)) {
      const sg = Math.abs(inp.y) > 0.25 ? Math.sign(inp.y) : Math.sign(act.vf), fx = Math.sin(act.yaw), fz = Math.cos(act.yaw), M = act.massT || (act === N.exc ? 22 : 12), F = (act.isExc ? 48 * act.massT / 22 : act.pull || 22) * Math.min(1, Math.abs(inp.y) + 0.2) + M * Math.min(5, Math.abs(act.vf ?? act.spd)) * 0.5;
      for (const t of [...treeCols]) {
        if (!t.tree && !t.rem || Math.abs(t.x - act.x) > 7 || Math.abs(t.z - act.z) > 7) continue;
        const hit = act.circles.some(c => { const dx = t.x + (t.lx || 0) - act.x - fx * c.z, dz = t.z + (t.lz || 0) - act.z - fz * c.z; return Math.hypot(dx, dz) < c.r + t.r + 0.22 && (dx * fx + dz * fz) * sg > -0.2; }); if (!hit) continue;
        if (t.tree) { this.press(t, fx * sg, fz * sg, F, dt, 0, M * (act.hitV || 0)); continue; }
        if (F < 26) continue; t.pt = (t.pt || 0) + dt; if (t.pt > 0.7) this.clear(t, fx * sg, fz * sg);
      }
    }
    act.hitV = 0;
    // ekskavator cho'michi bilan urish / itarish
    const e = act; if (e.isExc && e.arm) { e.tip.getWorldPosition(tC); if (this.lt) { const vx = (tC.x - this.lt.x) / dt, vz = (tC.z - this.lt.z) / dt, sp = Math.hypot(vx, vz); if (sp > 0.15 && sp < 30) for (const t of [...treeCols]) { const dx = t.x + (t.lx || 0) - tC.x, dz = t.z + (t.lz || 0) - tC.z; if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5 || tC.y > terrainH(t.x, t.z) + 5.5 || (dx * vx + dz * vz) < 0) continue; if (t.tree) this.press(t, vx / sp, vz / sp, 44 * e.S ** 2, dt, sp / Math.max(1, tC.y - terrainH(t.x, t.z))); else if (t.rem && tC.y < terrainH(t.x, t.z) + 0.8) { t.pt = (t.pt || 0) + dt; if (t.pt > 0.8) this.clear(t, vx / sp, vz / sp); } } } (this.lt ||= V()).copy(tC); } else this.lt = null;
    // egilish va qaytish
    for (const [t, L] of this.lean) {
      const k = t.tree, B = k.B; if ((L.on -= dt) < 0) { L.w += (-26 * L.a - 1.6 * L.w) * dt; L.a += L.w * dt; if (Math.abs(L.a) < 0.004 && Math.abs(L.w) < 0.02) { this.lean.delete(t); L.a = 0; } }
      t.lx = L.dx * Math.sin(L.a) * 1.5; t.lz = L.dz * Math.sin(L.a) * 1.5; this.pose(k, B.p.x, B.p.y, B.p.z, L.dx, L.dz, L.a);
    }
    // yiqilish
    for (const b of this.bodies) {
      if (!b.fall) { if (b.dirty || Math.abs(terrainH(b.x, b.z) - (b.g0 ?? 1e9)) > 0.05) { b.g0 = terrainH(b.x, b.z); b.dirty = false; this.settle(b); } continue; }
      b.w += (1.5 * G0 / b.H * Math.sin(b.a) - 0.12 * b.w * Math.abs(b.w)) * dt; b.a += b.w * dt; const [y, a] = this.rest(b), gy = lerp(b.k.y + b.cut, y, clamp((b.a - 0.7) / Math.max(0.2, a - 0.7), 0, 1) ** 2); b.y = gy;
      if (b.a >= a && b.w > 0) {
        b.a = a; const hard = b.w; if (hard > 0.45) this.land(b, hard); if (hard > 0.8) b.w = -hard * 0.16; else { b.fall = false; b.crown = Math.min(b.crown, 0.8); b.g0 = terrainH(b.x, b.z); this.settle(b); continue; }
      } this.drawBody(b);
    }
  }
  land(b, w) {
    const fx = Math.sin(b.th), fz = Math.cos(b.th); this.thud(Math.min(1, w * 0.5)); this.crack(0.35, 1.4);
    for (let i = 0; i < 9 * w; i++) { const u = (0.3 + R() * 0.7) * b.H, x = b.x + fx * u + rs() * 2.5, z = b.z + fz * u + rs() * 2.5, h = terrainH(x, z); puff(x, h + 0.3, z, rs() * 3, 0.5 + R(), rs() * 3, COL.dust, 2, -0.02); if (i < 7) stick(x, h + 0.6, z, rs() * 3, 1 + R() * 2, rs() * 3); if (i % 2) this.leaves(x, h + 1, z, 5, b.k); }
    if (!b.told) { b.told = true; this.toast("🪵 Daraxtni suring, ustidan yuring yoki yog'och krani bilan oling", '#7ee081', 'felled', 6); }
  }
  /** To'nka yoki quruq daraxtni qo'porish */
  clear(t, dx, dz) {
    const i = treeCols.indexOf(t); if (i >= 0) treeCols.splice(i, 1); t.rem(); const y = terrainH(t.x, t.z), s = t.stump || Math.max(0.6, t.r / 0.4);
    land.remove(t.x, t.z, 0.3 * s, 0.6); for (let q = 0; q < 10; q++) { const a = R() * 6.28; clod(t.x + Math.cos(a) * 0.4, y + 0.3, t.z + Math.sin(a) * 0.4, Math.cos(a) * 1.4 + dx, 1.2 + R() * 2, Math.sin(a) * 1.4 + dz, 0, 1.2); } this.thud(0.5); this.crack(0.5, 0.6);
    if (t.stump || t.kind) { const o = this.rocks.stump(t.x + dx * 0.4, t.z + dz * 0.4, s, R() * 6); o.sleep = false; o.vx = dx; o.vz = dz; } if (!t.stump && !t.kind) for (let q = 0; q < 6; q++) stick(t.x + dx * q * 0.6, y + 1 + q * 0.4, t.z + dz * q * 0.6, dx * 2 + rs(), 1, dz * 2 + rs(), 2.2);
  }
  /** Texnika va yotgan daraxt: tana suriladi, shox-shabba ustidan og'ir texnika bosib o'tadi */
  collide(v, cx, cz, r, dtk) {
    for (const b of this.bodies) {
      if (b.fall && b.a > 1.2 || Math.abs(b.x - cx) > 13 || Math.abs(b.z - cz) > 13) continue; const fx = Math.sin(b.th), fz = Math.cos(b.th), px = cx - b.x, pz = cz - b.z, u = b.fall ? 0 : clamp(px * fx + pz * fz, 0, b.H * 0.92), dx = b.x + fx * u - cx, dz = b.z + fz * u - cz, d = Math.hypot(dx, dz), inC = u > b.H * 0.3, rr = r + (inC ? 0.55 * b.crown + 0.1 : b.root && u < 0.6 ? 0.8 : 0.3) * b.s; if (d >= rr || d < 1e-3) continue;
      const heavy = (v.massT || 22) > 13, sp = Math.hypot(v.vx, v.vz), M = v.pull || 40, k = clamp(M / (M + 22 * b.s ** 2), 0.25, 0.94), p = Math.min(0.35, rr - d);
      if (inC && heavy && sp > 0.05) { b.crown -= dtk * sp * 0.22; if (R() < 0.12) { const x = cx + rs() * 2, z = cz + rs() * 2; stick(x, terrainH(x, z) + 0.5, z, rs() * 2, 1 + R(), rs() * 2); this.leaves(x, terrainH(x, z) + 0.6, z, 3, b.k, 0.6); if (R() < 0.2) this.crack(0.2, 1.6); } }
      const nx = dx / d, nz = dz / d, mv = p * k * (inC && heavy ? 0.6 : 1), lev = u - b.H * 0.38; let X = b.x + fx * b.H * 0.38 + nx * mv, Z = b.z + fz * b.H * 0.38 + nz * mv; b.th += (nx * fz - nz * fx) * mv * lev * 0.075; b.x = X - Math.sin(b.th) * b.H * 0.38; b.z = Z - Math.cos(b.th) * b.H * 0.38; b.dirty = true;
      if (!(inC && heavy)) { v.x -= nx * p * (1 - k); v.z -= nz * p * (1 - k); } if (v.spd !== undefined) v.spd *= 1 - dtk * 0.8 * (1 - k);
      if (b.crown < 0.12) { this.delimb(b); break; }
    }
  }
  /** Shoxlari sidirilgan tana — xodaga aylanadi (yog'och krani oladi, lesopilkaga sotiladi) */
  delimb(b) {
    const i = this.bodies.indexOf(b); if (i < 0) return null; this.bodies.splice(i, 1); this.hide(b.k); this.gone.push([+b.tx.toFixed(1), +b.tz.toFixed(1)]); const fx = Math.sin(b.th), fz = Math.cos(b.th);
    for (let q = 0; q < 12; q++) { const u = (0.3 + R() * 0.65) * b.H, x = b.x + fx * u + rs() * 1.6, z = b.z + fz * u + rs() * 1.6; stick(x, terrainH(x, z) + 0.5, z, rs() * 2, 0.8 + R(), rs() * 2, 1.3); this.leaves(x, terrainH(x, z) + 0.7, z, 3, b.k, 0.6); }
    if (b.root) { scene.remove(b.root); const o = this.rocks.stump(b.x, b.z, b.s, b.th); o.sleep = false; } const kz = clamp(b.H * 0.9 / 10, 0.5, 1), o = this.timber.make(b.x + fx * b.H * 0.48, b.z + fz * b.H * 0.48, b.th); o.mesh.scale.z = kz; o.short = kz; this.state.trees = (this.state.trees || 0) + 1; this.crack(0.5, 1.3); return o;
  }
  /** Yog'och krani changagi yaqinidagi yotgan daraxt */
  near(x, z, y, rad = 1.1) { for (const b of this.bodies) { if (b.fall) continue; const fx = Math.sin(b.th), fz = Math.cos(b.th), u = clamp((x - b.x) * fx + (z - b.z) * fz, 0, b.H * 0.85); if (Math.hypot(b.x + fx * u - x, b.z + fz * u - z) < rad && Math.abs(terrainH(x, z) + 0.6 - y) < 1.6) return b; } return null; }
}

/* ======================= JAR QULASHI ======================= */
const steep = [];
/** Qazilgan joy yaqinida tik devor bo'lsa — vaqti-vaqti bilan bo'lak bo'lib ko'chadi */
export function disturb(x, z) { const l = steep[steep.length - 1]; if (l && Math.hypot(l.x - x, l.z - z) < 1.5) { l.t = 7; return; } if (steep.length > 10) steep.shift(); steep.push({ x, z, t: 7 }); }
function slump(dt, N) {
  for (let i = steep.length - 1; i >= 0; i--) {
    const s = steep[i]; if ((s.t -= dt) < 0) { steep.splice(i, 1); continue; } if (R() > dt * 9) continue;
    const a = R() * 6.28, d = 0.6 + R() * 2.6, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, h = terrainH(x, z); let bd = 0, bx = 0, bz = 0; for (let q = 0; q < 8; q++) { const c = Math.cos(q * 0.785), n = Math.sin(q * 0.785), f = h - terrainH(x + c, z + n); if (f > bd) { bd = f; bx = c; bz = n; } }
    const w = moistAt(x, z); if (bd < 1.0 + 0.45 * Math.min(w, 0.6) - (w > 0.75 ? 0.4 : 0) || R() < 0.35 * w) continue; const m = land.matAt(x, z), got = land.remove(x, z, (0.06 + R() * 0.16) * bd, 0.5); if (got < 0.02) continue;
    land.add(x + bx * 1.25, z + bz * 1.25, got, 0.65, m); for (let q = 0; q < 5 + got * 40; q++) { const e = rs() * 1.3; clod(x - bz * e + bx * 0.3, h - R() * 0.3, z + bx * e + bz * 0.3, bx * (0.8 + R() * 1.4), R() * 0.5, bz * (0.8 + R() * 1.4), m, 1.25); }
    for (let q = 0; q < 3; q++) puff(x + bx * 0.8, h - bd * 0.6, z + bz * 0.8, bx + rs(), 0.4, bz + rs(), COL.dust, 1.8, -0.02); N.thud(0.18);
  }
}

/* ======================= UMUMIY ======================= */
const soft = [];
export class Nature {
  constructor(o) { Object.assign(this, o); this.rocks = o.rocks; this.trees = new Trees({ rocks: this.rocks, timber: o.timber, state: o.state, toast: o.toast, thud: o.thud, crack: o.crack }); this.rocks.trucks = o.trucks; for (const s of SOFT) if (s.m.geometry.type !== 'x' && s.m === SOFT.rocks) soft.push(s); this.up = []; this.restore(); }
  update(dt) {
    const v = this.active(), N = this; this._a = v; const NN = { ...this, active: v, vehicles: this.vehicles, rocks: this.rocks, trees: this.trees };
    // mayda bezak toshlar texnika yaqinlashsa haqiqiy jismga aylanadi
    for (let i = soft.length - 1; i >= 0; i--) { const s = soft[i]; if (s.off) { soft.splice(i, 1); continue; } if (Math.abs(s.x - v.x) < 6 && Math.abs(s.z - v.z) < 6) { soft.splice(i, 1); this.promote(s); } }
    const D = this.dozer; let blade = null; if (D.bladeH < 0.6) { D.blade.localToWorld(tA.set(0, 0.03, 0.2)); blade = { x: tA.x, y: tA.y, z: tA.z, fx: Math.sin(D.yaw + D.ang), fz: Math.cos(D.yaw + D.ang), v: D.spd, w: 1.8 }; }
    const mv = this.vehicles.filter(q => Math.hypot(q.vx, q.vz) > 0.15 || q.spd && Math.abs(q.spd) > 0.15); bits.update(dt, mv, blade); sticks.update(dt, mv, blade);
    this.trees.update(dt, NN); this.rocks.update(dt, NN); slump(dt, NN); void N;
  }
  promote(s) { s.off = true; s.m.getMatrixAt(s.i, mA); mA.decompose(tA, qA, tB); s.m.setMatrixAt(s.i, ZERO); s.m.instanceMatrix.needsUpdate = true; this.up.push([+s.x.toFixed(1), +s.z.toFixed(1)]); const o = this.rocks.add(s.x, s.z, clamp(tB.x * 0.8, 0.3, 1.2)); o.m.quaternion.copy(qA); return o; }
  pack() {
    const f = v => +v.toFixed(1); return { g: this.trees.gone, u: this.up, r: this.rocks.list.filter(o => !o.busy).slice(-90).map(o => [f(o.x), f(o.z), +o.r.toFixed(2), o.kind ? 1 : 0]),
      b: this.trees.bodies.map(b => [f(b.tx), f(b.tz), f(b.x), f(b.z), +b.th.toFixed(2), +b.cut.toFixed(2), +b.crown.toFixed(2), b.root ? 1 : 0]), l: this.timber.logs.filter(o => o.short && o.state === 'ground' && !o.sold).slice(-30).map(o => [f(o.mesh.position.x), f(o.mesh.position.z), +o.mesh.rotation.y.toFixed(2), +o.short.toFixed(2)]), s: treeCols.filter(t => t.stump).map(t => [f(t.x), f(t.z), +t.stump.toFixed(2)]) };
  }
  restore() {
    const n = this.state.nat; if (!n) return; const T = this.trees, by = new Map(treeCols.filter(t => t.tree).map(t => [key(+t.x.toFixed(1), +t.z.toFixed(1)), t])), take = (x, z) => { const t = by.get(key(x, z)); if (!t) return null; T.base(t); t.tree.felled = true; treeCols.splice(treeCols.indexOf(t), 1); return t; };
    for (const [x, z] of n.g || []) { const t = take(x, z); if (t) { T.hide(t.tree); } T.gone.push([x, z]); }
    for (const [tx, tz, x, z, th, cut, crown, root] of n.b || []) { const t = take(tx, tz); if (!t) continue; const b = { k: t.tree, tx, tz, x, z, y: 0, th, a: 1.5, w: 0, s: t.tree.B.s.x, cut, crown, fall: false, H: 7.4 * t.tree.B.s.y - cut, root: null, told: true }; if (root) T.addRoot(b); T.bodies.push(b); T.settle(b); b.g0 = terrainH(x, z); }
    for (const [x, z, s] of n.s || []) T.addStump(x, z, terrainH(x, z), s, 0.6);
    const U = new Set((n.u || []).map(([x, z]) => key(x, z))); for (let i = soft.length - 1; i >= 0; i--) { const s = soft[i]; if (U.has(key(+s.x.toFixed(1), +s.z.toFixed(1)))) { s.off = true; s.m.setMatrixAt(s.i, ZERO); s.m.instanceMatrix.needsUpdate = true; soft.splice(i, 1); this.up.push([+s.x.toFixed(1), +s.z.toFixed(1)]); } }
    for (const [x, z, a, k] of n.l || []) { const o = this.timber.make(x, z, a); o.mesh.scale.z = k; o.short = k; }
    if (n.r) { for (const o of this.rocks.list) scene.remove(o.m); this.rocks.list.length = 0; for (const [x, z, r, k] of n.r) k ? this.rocks.stump(x, z, r / 0.55) : this.rocks.add(x, z, r); }
  }
}
const SPL = new THREE.ConeGeometry(0.05, 1, 4);
