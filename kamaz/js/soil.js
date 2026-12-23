/* Cho'michdagi tuproq. Shar yoki tayyor uyum emas: cho'mich tubi va yon devorlari orasini to'ldiradigan balandlik maydoni.
   Hajm yuk bilan bir xil o'sadi, usti tabiiy qiyalikda (≈35°) uyuladi, cho'mich og'sa — shu burchakdan oshgan joyi sirg'aladi.
   Ustida kesaklar yotadi. Hisob faqat yuk yoki og'ish o'zgarganda bajariladi. */
import { THREE, clamp, mulberry } from './core.js';
const REP = 0.72, _q = new THREE.Quaternion(), _u = new THREE.Vector3(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** Siniq chiziq [[z, h]...] bo'yicha qiymat; bir z ga bir nechta nuqta to'g'ri kelsa — eng pasti */
const at = (L, z) => { let r = 1e9; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]); if (z < lo - 1e-6 || z > hi + 1e-6) continue; const t = Math.abs(b[0] - a[0]) < 1e-6 ? 0 : (z - a[0]) / (b[0] - a[0]); r = Math.min(r, a[1] + (b[1] - a[1]) * t); } if (r > 1e8) r = z < Math.min(L[0][0], L[L.length - 1][0]) ? (L[0][0] < L[L.length - 1][0] ? L[0] : L[L.length - 1])[1] : (L[0][0] > L[L.length - 1][0] ? L[0] : L[L.length - 1])[1]; return r; };
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
/** Bo'sh tuproq yuzasining doimiy notekisligi, metr */
export const soilNoise = (u, v) => (vn(u * 3.1 + 5, v * 3.1) - 0.5) * 0.14 + (vn(u * 7.7, v * 7.7 + 9) - 0.5) * 0.075 + (Math.abs(vn(u * 17 + 3, v * 17) - 0.5) - 0.25) * 0.055;
let CG = null; export function clodGeo() {
  if (CG) return CG; const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, N = new Map();
  for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(3)).join(); if (!N.has(k)) N.set(k, 0.72 + 0.5 * hash(N.size, 7)); const f = N.get(k); P.setXYZ(i, P.getX(i) * f, P.getY(i) * f * 0.8, P.getZ(i) * f); }
  g.computeVertexNormals(); return CG = g;
}
export class BucketSoil {
  /** up: tuproq qaysi tomonga uyuladi (+1: +y, −1: −y); floor, edge: [[z, h]...] tub va yon devor chizig'i (h — up bo'yicha); W — ichki en; S — mashina o'lchami */
  constructor(parent, { up, floor, edge, W, z0, z1, back, lip, S = 1, nx = 58, nz = 46, clods = 190, mat }) {
    Object.assign(this, { up, z0, z1, back, lip, nx, nz, S, a: 0, L: -1, la: 9, W }); const n = nx * nz; this.F = new Float32Array(n); this.E = new Float32Array(n); this.N = new Float32Array(n); this.lim = new Float32Array(n); this.h = new Float32Array(n); this.X = new Float32Array(n); this.Z = new Float32Array(n);
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = (i / (nx - 1) - 0.5) * W, z = z0 + (z1 - z0) * j / (nz - 1); this.X[k] = x; this.Z[k] = z; this.F[k] = at(floor, z); this.E[k] = at(edge, z) + Math.tan(REP) * (W / 2 - Math.abs(x));
      const q = 1 / S, u = x / q, v = z / q; this.N[k] = ((vn(u * 3.1 + 5, v * 3.1) - 0.5) * 0.14 + (vn(u * 7.7, v * 7.7 + 9) - 0.5) * 0.075 + (Math.abs(vn(u * 17 + 3, v * 17) - 0.5) - 0.25) * 0.055 + (vn(u * 34, v * 34) - 0.5) * 0.022) * q;
      pos[k * 3] = x; pos[k * 3 + 2] = z; uv[k * 2] = x; uv[k * 2 + 1] = z;
      if (i < nx - 1 && j < nz - 1) up > 0 ? ix.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1) : ix.push(k, k + 1, k + nx, k + 1, k + nx + 1, k + nx);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); this.pos = pos;
    const m = this.mesh = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.keep = true; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, (z0 + z1) / 2), Math.hypot(W, z1 - z0) + 0.4); parent.add(m);
    const C = this.cl = new THREE.InstancedMesh(clodGeo(), mat, clods); C.castShadow = C.receiveShadow = true; C.userData.keep = true; C.frustumCulled = false; m.add(C); const r = mulberry(77), D = this.D = [];
    for (let i = 0; i < clods; i++) { const q = r(), big = i % 9 === 0; D.push({ x: (r() - 0.5) * W * 0.93, z: z0 + (z1 - z0) * (0.06 + r() * 0.88), r: (big ? 0.035 + q * 0.035 : 0.01 + q * q * 0.024) / S, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28)) }); }
    this.lims(0); this.Vm = this.vol(1e3); m.visible = false;
  }
  lims(a) { const tl = Math.tan(clamp(REP - a, -1.2, 1.25)), tb = Math.tan(clamp(REP + a, -1.2, 1.25)); for (let k = 0; k < this.lim.length; k++) { const z = this.Z[k], A = this.lip + tl * (this.z1 - z), B = this.back + tb * (z - this.z0), E = this.E[k]; let m = Math.min(A, B), d = Math.abs(A - B), s = 0.16; if (d < s) m -= (s - d) ** 2 / (4 * s); d = Math.abs(m - E); let q = Math.min(m, E); if (d < s) q -= (s - d) ** 2 / (4 * s); this.lim[k] = q; } this.ta = Math.tan(clamp(a, -1.1, 1.1)); }
  vol(c) { let v = 0; const zc = (this.z0 + this.z1) / 2; for (let k = 0; k < this.h.length; k++) { const p = c + this.ta * (this.Z[k] - zc), t = Math.min(p, this.lim[k]) + this.N[k], d = t - this.F[k]; if (d > 0) v += d; } return v; }
  setMat(m) { if (this.mesh.material !== m) this.mesh.material = this.cl.material = m; }
  /** L — to'lish ulushi 0..1 */
  update(L) {
    const m = this.mesh; if (L < 0.012) { m.visible = false; this.L = -1; return; } m.visible = true;
    // cho'michning haqiqiy og'ishi: tortish kuchi yo'nalishi cho'mich o'qlarida
    m.parent.getWorldQuaternion(_q).invert(); _u.set(0, 1, 0).applyQuaternion(_q); const th = clamp(Math.atan2(-_u.z, Math.max(0.05, _u.y * this.up)), -0.95, 0.95);
    if (this.L < 0) this.a = th; else if (L > this.L + 1e-4) this.a += (th - this.a) * 0.12; this.a = clamp(this.a, th - 0.3, th + 0.3);
    if (Math.abs(L - this.L) < 0.003 && Math.abs(this.a - this.la) < 0.012) return; this.L = L; this.la = this.a; this.lims(this.a);
    const V = Math.min(L, 1) * this.Vm * 0.97; let lo = -2, hi = 2.5; for (let i = 0; i < 15; i++) { const c = (lo + hi) / 2; this.vol(c) < V ? lo = c : hi = c; }
    const zc = (this.z0 + this.z1) / 2, { nx, nz, h, F, N, lim, Z, pos } = this; for (let k = 0; k < h.length; k++) { const t = Math.min(lo + this.ta * (Z[k] - zc), lim[k]) + N[k]; h[k] = t > F[k] + 0.004 ? t : F[k] - 0.03; pos[k * 3 + 1] = h[k] * this.up; }
    const g = m.geometry, no = g.attributes.normal.array, dx = this.W / (nx - 1), dz = (this.z1 - this.z0) / (nz - 1);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, a = i ? k - 1 : k, b = i < nx - 1 ? k + 1 : k, c = j ? k - nx : k, d = j < nz - 1 ? k + nx : k, sx = (h[b] - h[a]) / ((b - a) * dx), sz = (h[d] - h[c]) / ((d - c) / nx * dz), l = 1 / Math.hypot(sx, 1, sz); no[k * 3] = -sx * l; no[k * 3 + 1] = this.up * l; no[k * 3 + 2] = -sz * l; }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    for (let i = 0; i < this.D.length; i++) { const o = this.D[i], c = Math.round((o.x / this.W + 0.5) * (nx - 1)), r = Math.round((o.z - this.z0) / (this.z1 - this.z0) * (nz - 1)), k = clamp(r, 0, nz - 1) * nx + clamp(c, 0, nx - 1), ok = h[k] > F[k] + o.r * 1.2; _m.compose(_p.set(o.x, (h[k] + o.r * 0.25) * this.up, o.z), o.q, _s.setScalar(ok ? o.r : 1e-5)); this.cl.setMatrixAt(i, _m); } this.cl.instanceMatrix.needsUpdate = true;
  }
}
