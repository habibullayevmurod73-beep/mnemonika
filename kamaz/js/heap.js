/* Otval oldidagi tuproq uyumi. Yer to'ri 0,5 m kataklarda bo'lgani uchun surilayotgan tuproq unda sakrab ko'chardi;
   bu yerda uyum otval bilan birga uzluksiz yuradi: eni bo'yicha 24 ustun, har birida o'z hajmi (m³).
   Shakli — otvalga suyangan prizma, old yuzasi tabiiy qiyalikda. Yangi tuproq otval bo'ylab ko'tarilib, oldinga ag'darilib tushadi (yuza oqadi, kesaklar dumalaydi).
   Hajm saqlanadi: yerdan qirqilgani shu yerga kiradi, yonidan marza bo'lib chiqadi, otval ko'tarilsa — shu shaklda yerda qoladi. */
import { THREE, scene, clamp, mulberry, Q } from './core.js';
import { land } from './world.js';
import { makeLandMat, M_SAND, M_GRAVEL, M_CLAY, M_RUBBLE, M_SNOW, uSnow } from './land.js';
import { soilNoise, clodGeo } from './soil.js';

export const HN = 24; const TS = 256, TN = 128, NQ = 0.08;
let NT = null; const noiseT = () => { if (NT) return NT; NT = new Float32Array(TS * TN); for (let j = 0; j < TS; j++) for (let i = 0; i < TN; i++) { const w = j < 24 ? j / 24 : 1; NT[j * TN + i] = soilNoise(i * NQ, j * NQ) * w + (w < 1 ? soilNoise(i * NQ, (j + TS) * NQ) * (1 - w) : 0); } return NT; };
let MT = null; const heapMat = () => MT || (MT = makeLandMat(false, true));
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _a = new THREE.Vector3();

export class BladeHeap {
  /** W — otval eni, Hc — otval ushlab turadigan balandlik, max — sig'imi (m³) */
  constructor({ W = 3.5, Hc = 1.12, max = 6.4, slope = 0.74, clodMat, snow = false }) {
    Object.assign(this, { W, Hc, max, slope, clodMat, snow, cw: W / HN, vol: 0, roll: 0, mat: snow ? M_SNOW : 0, on: false, k: 1, side: [0, 0], front: 0 });
    this.c = new Float32Array(HN); this.A = new Float32Array(HN + 2); this.hb = new Float32Array(HN); this.lb = new Float32Array(HN);
    const nx = this.nx = Q.tex < 512 ? 45 : 71, nz = this.nz = Q.tex < 512 ? 26 : 42, n = nx * nz, ov = this.ov = 1.45; this.U = new Float32Array(nx); this.Bz = new Float32Array(nz); for (let i = 0; i < nx; i++) this.U[i] = (i / (nx - 1) - 0.5) * (W + 2 * ov); for (let j = 0; j < nz; j++) this.Bz[j] = -0.1 + 3.5 * j / (nz - 1);
    const g = this.geo = new THREE.BufferGeometry(), F = k => { const a = new THREE.BufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }; g.setAttribute('position', F(3)); g.setAttribute('normal', F(3)); g.setAttribute('hq', F(2)); g.setAttribute('dug', F(2)); g.setAttribute('snow', F(4)); for (const s of ['splatA', 'splatB', 'splatC']) g.setAttribute(s, new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true));
    const ix = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const p = j * nx + i; ix.push(p, p + nx, p + 1, p + 1, p + nx, p + nx + 1); } g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4.5);
    const m = this.mesh = new THREE.Mesh(g, heapMat()); m.castShadow = m.receiveShadow = true; m.visible = false; m.matrixAutoUpdate = false; m.name = 'heap'; scene.add(m); this.h = new Float32Array(n); this.setMat(this.mat);
    const r = mulberry(51), nC = this.nC = Q.tex < 512 ? 60 : 190; this.D = []; for (let i = 0; i < nC; i++) { const q = r(), big = i % 11 === 0; this.D.push({ u: (r() - 0.5) * (W + 0.5), f: r(), r: big ? 0.06 + q * 0.07 : 0.016 + q * q * 0.042, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), v: 0.75 + r() * 0.5 }); }
    const C = this.cl = new THREE.InstancedMesh(clodGeo(), clodMat(this.mat), nC); C.castShadow = C.receiveShadow = true; C.frustumCulled = false; C.visible = false; scene.add(C);
  }
  setMat(m) {
    this.mat = m; const g = this.geo.attributes, A = g.splatA.array, B = g.splatB.array, C = g.splatC.array; A.fill(0); B.fill(0); C.fill(0); for (let o = 0; o < A.length; o += 4) { C[o + 2] = 255; if (m === M_SAND) B[o + 1] = 255; else if (m === M_GRAVEL) A[o + 3] = 255; else if (m === M_CLAY) B[o + 3] = 255; else if (m === M_RUBBLE) C[o + 3] = 255; else C[o + 1] = 255; }
    g.splatA.needsUpdate = g.splatB.needsUpdate = g.splatC.needsUpdate = true; if (this.cl) this.cl.material = this.clodMat(m);
  }
  sum() { let s = 0; for (let i = 0; i < HN; i++) s += this.c[i]; return this.vol = s; }
  /** Kesim yuzidan balandlik va ustki yassi joy uzunligi */
  shape() {
    const { c, hb, lb, slope: s, cw } = this; for (let i = 0; i < HN; i++) { const Hc = this.Hc * (0.68 + 0.32 * Math.min(1, (Math.min(i, HN - 1 - i) + 0.5) * cw / 0.8)), A1 = Hc * Hc / (2 * s), a = c[i] / cw * this.k;     // chetda uyum past: yonga to'kiladi
      if (a <= A1) { hb[i] = Math.sqrt(2 * a * s); lb[i] = 0; } else { hb[i] = Hc; lb[i] = (a - A1) / Hc; } }
  }
  /** Uyum balandligi: u — otval bo'ylab, b — oldinga (m) */
  prof(u, b) {
    const { hb, lb, W, cw, slope: s } = this, e = Math.abs(u) - W / 2, x = (clamp(u, -W / 2, W / 2) + W / 2) / cw - 0.5, i = clamp(Math.floor(x), 0, HN - 2), t = clamp(x - i, 0, 1), h = hb[i] + (hb[i + 1] - hb[i]) * t, l = lb[i] + (lb[i + 1] - lb[i]) * t;
    if (h < 0.004) return 0; const d = b - l, k = 0.22 * Math.min(1, h * 1.5); let y = h - s * (d <= -k ? 0 : d >= k ? d : (d + k) * (d + k) / (4 * k));               // tepasi yumaloq
    if (e > 0) y -= s * 1.05 * e * (e < 0.2 ? 0.5 + e * 2.5 : 1); if (y < 0.2) y = y < -0.2 ? 0 : (y + 0.2) * (y + 0.2) * 1.25; return y;               // etagi yoyiq
  }
  len() { let m = 0; for (let i = 0; i < HN; i++) m = Math.max(m, this.lb[i] + this.hb[i] / this.slope); return m; }
  /** Bir qadam: got — ustunlarga tushgan yangi tuproq, ds — oldinga yurilgan yo'l, ang — otval burchagi. Chetdan chiqqani side[0|1], oldinga ag'darilgani front */
  step(bins, ds, ang) {
    const { c, cw, hb, side } = this; side[0] = side[1] = this.front = 0; for (let i = 0; i < HN; i++) c[i] += bins[i];
    // burilgan otval: tuproq orqada qolgan chet tomon oqadi
    const q = clamp(Math.tan(ang) * ds / cw * 0.9, -0.4, 0.4); if (Math.abs(q) > 1e-4) { if (q > 0) { for (let i = 0; i < HN; i++) { const m = c[i] * q; c[i] -= m; if (i) c[i - 1] += m; else side[0] += m; } } else for (let i = HN - 1; i >= 0; i--) { const m = c[i] * -q; c[i] -= m; if (i < HN - 1) c[i + 1] += m; else side[1] += m; } }
    this.shape(); const lim = (this.snow ? 0.26 : 0.34) * cw;
    for (let it = 0; it < 5; it++) { for (let i = 0; i < HN - 1; i++) { const d = hb[i] + this.lb[i] * 0.5 - hb[i + 1] - this.lb[i + 1] * 0.5, e = Math.abs(d) - lim; if (e <= 0) continue; const m = Math.min(0.24 * e * cw * Math.max(0.12, hb[d > 0 ? i : i + 1]) * 1.6, c[d > 0 ? i : i + 1] * 0.4); c[d > 0 ? i : i + 1] -= m; c[d > 0 ? i + 1 : i] += m; } this.shape(); }
    // chetdan oqish: uyum qancha baland bo'lsa, yo'lda shuncha ko'p qoladi
    for (const [s, e] of [[0, 0], [1, HN - 1]]) { const dir = s ? -1 : 1, h = Math.max(0, hb[e] - 0.12), want = 0.2 * h * h * ds * clamp(1 + (s ? -1 : 1) * ang * 7, 0.1, 4); let need = want; for (let j = 0; j < 4 && need > 0; j++) { const k = e + dir * j, m = Math.min(c[k] * 0.3, need); c[k] -= m; side[s] += m; need -= m; } }
    let v = this.sum(); const ex = v - this.max; if (ex > 0) { const f = ex / v; for (let i = 0; i < HN; i++) c[i] *= 1 - f; side[0] += ex * 0.33; side[1] += ex * 0.33; this.front = ex * 0.34; v = this.sum(); }
    this.roll += ds * 0.85; return v;
  }
  /** Ko'rinish: tig' o'rni ex, ez va yo'nalish fx, fz */
  draw(ex, ez, fx, fz, floor = -1e9) {
    this.ex = ex; this.ez = ez; this.fx = fx; this.fz = fz; const on = this.on = this.vol > 0.015; this.mesh.visible = this.cl.visible = on; if (!on) return; this.shape();
    const { nx, nz, U, Bz, h, geo, roll, mat, snow } = this, lx = fz, lz = -fx, a = geo.attributes, P = a.position.array, N = a.normal.array, Hq = a.hq.array, S = a.snow.array, NO = noiseT(), am = snow ? 0.7 : mat === M_SAND ? 0.45 : 1.25, G = uSnow.value; let vs = 0, y0 = 1e9, y1 = -1e9;
    const rj = roll / NQ;
    for (let j = 0; j < nz; j++) { const b = Bz[j], nj = ((b / NQ - rj) % TS + TS) % TS, j0 = Math.floor(nj), jf = nj - j0, r0 = (j0 % TS) * TN, r1 = ((j0 + 1) % TS) * TN; for (let i = 0; i < nx; i++) {
      const u = U[i], v = j * nx + i, p = this.prof(u, b), x = ex + lx * u + fx * b, z = ez + lz * u + fz * b, ni = (u + 5) / NQ, i0 = Math.floor(ni), f = ni - i0, q = (NO[r0 + i0] * (1 - f) + NO[r0 + i0 + 1] * f) * (1 - jf) + (NO[r1 + i0] * (1 - f) + NO[r1 + i0 + 1] * f) * jf;
      vs += p; const gy = Math.max(floor, snow ? land.topH(x, z) : land._lerp(land.H, x, z)), y = p > 0.012 ? gy + p + q * am * Math.min(1, p * 2.6) : gy - 0.05 - (0.012 - p) * 3; h[v] = p;
      P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; Hq[v * 2] = u + 4000; Hq[v * 2 + 1] = b - roll % 4096 + 4000; if (snow) { S[v * 4] = 0.3 - G; S[v * 4 + 3] = -0.3; } else S[v * 4] = -99; if (y < y0) y0 = y; if (y > y1) y1 = y;
    } }
    const du = U[1] - U[0], db = Bz[1] - Bz[0]; vs *= du * db; if (vs > 1e-4) this.k = clamp(this.k * (1 + clamp(this.vol / vs - 1, -0.3, 0.3) * 0.3), 0.3, 1.3);            // ko'rinadigan hajm = haqiqiy hajm
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const v = j * nx + i, l = i ? v - 1 : v, r = i < nx - 1 ? v + 1 : v, d = j ? v - nx : v, t = j < nz - 1 ? v + nx : v, su = (P[r * 3 + 1] - P[l * 3 + 1]) / ((r - l) * du), sb = (P[t * 3 + 1] - P[d * 3 + 1]) / ((t - d) / nx * db), X = -(su * lx + sb * fx), Z = -(su * lz + sb * fz), k = 1 / Math.sqrt(X * X + Z * Z + 1); N[v * 3] = X * k; N[v * 3 + 1] = k; N[v * 3 + 2] = Z * k; }
    a.position.needsUpdate = a.normal.needsUpdate = a.hq.needsUpdate = a.snow.needsUpdate = true; geo.boundingSphere.center.set(ex + fx * 1.2, (y0 + y1) / 2, ez + fz * 1.2);
    // kesaklar: tepadan old yuza bo'ylab dumalab tushadi, etakda qoladi va yana ko'tariladi
    _a.set(lx, 0, lz); for (let i = 0; i < this.nC; i++) {
      const o = this.D[i], x = clamp((o.u + this.W / 2) / this.cw, 0, HN - 1) | 0, L = this.lb[x] + this.hb[x] / this.slope + 0.12, t = (o.f + roll * o.v / Math.max(0.7, L)) % 1, b = t * t * 0.35 * L + t * 0.65 * L, p = this.prof(o.u, b), X = ex + lx * o.u + fx * b, Z = ez + lz * o.u + fz * b;
      const ok = this.hb[x] > 0.07 + o.r && (p > 0.02 || t > 0.8), s = ok ? o.r * (snow ? 1.5 : 1) * Math.min(1, t * 9) * Math.min(1, (1 - t) * 14 + 0.05) : 1e-5; const gy = Math.max(floor, snow ? land.topH(X, Z) : land._lerp(land.H, X, Z)), nj = Math.floor(((b / NQ - rj) % TS + TS) % TS), nn = NO[nj * TN + Math.floor((o.u + 5) / NQ)] * am * Math.min(1, p * 2.6);
      _q.setFromAxisAngle(_a, roll * o.v / (o.r + 0.03) * 0.55).multiply(o.q); _m.compose(_p.set(X, gy + p + nn + o.r * 0.35, Z), _q, _s.setScalar(s)); this.cl.setMatrixAt(i, _m);
    } this.cl.instanceMatrix.needsUpdate = true;
  }
  /** Uyum yerda qoladi (otval ko'tarildi yoki mashina orqaga yurdi) */
  release() {
    if (this.vol > 0.001 && this.ex !== undefined) { this.shape(); let v = this.vol; v = land.lay(this.ex, this.ez, this.fx, this.fz, this.W + 2 * this.ov, -0.35, 3.4, (u, b) => this.prof(u, Math.max(0, b)) * (b < 0 ? clamp(1 + b / 0.35, 0, 1) : 1), v, this.mat); if (v > 0) land.add(this.ex + this.fx * 0.6, this.ez + this.fz * 0.6, v, 0.7, this.mat); }
    this.c.fill(0); this.vol = 0; this.on = this.mesh.visible = this.cl.visible = false;
  }
}
