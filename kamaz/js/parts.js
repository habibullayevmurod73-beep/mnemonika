/* Og'ir texnika uchun umumiy qismlar: bo'g'inli gusenitsa, protektorli karyer shinasi, qiya oynali kabina, shlanglar, panjaralar */
import { THREE, clamp, MAT, box, rbox, cyl, mesh, sideProfile } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { IM, cutParts } from './cockpit.js';
import { KIT } from './kit.js';
import { terrainH } from './world.js';

const bx = (s, p, r) => { const g = new THREE.BoxGeometry(...s); if (r) g.rotateX(r); g.translate(...p); return g; };

/** Haqiqiy bo'g'inli gusenitsa: har bir tovon (bashmak) alohida, g'ildiraklar atrofidagi tarang yo'l bo'ylab yuradi.
 *  circles — [z, y, r] g'ildiraklar; yo'l ularning tashqi (qavariq) o'rami. */
export class TrackChain {
  constructor(parent, circles, w, x, pitch = 0.2) {
    const N = 720, pts = [];
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, ny = -Math.cos(a), nz = -Math.sin(a); let best = -1e9, c = null;
      for (const q of circles) { const d = q[0] * nz + q[1] * ny + q[2]; if (d > best) { best = d; c = q; } }
      pts.push([c[0] + nz * c[2], c[1] + ny * c[2]]);
    }
    this.pts = pts; this.acc = [0];
    for (let i = 1; i <= N; i++) { const a = pts[i - 1], b = pts[i % N]; this.acc.push(this.acc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    this.L = this.acc[N]; this.n = Math.round(this.L / pitch); this.p = this.L / this.n;
    const p = this.p, shoe = mergeGeometries([
      bx([w, 0.03, p * 0.95], [0, 0.03, 0]), bx([w, 0.055, 0.03], [0, 0.07, -p * 0.36]),             // tovon va tishi (gruntozatsep)
      bx([0.06, 0.07, p * 0.98], [-w * 0.14, -0.02, 0]), bx([0.06, 0.07, p * 0.98], [w * 0.14, -0.02, 0]),   // zanjir zvenolari
      bx([w * 0.4, 0.035, 0.035], [0, -0.02, p * 0.45])
    ]);
    this.mesh = new THREE.InstancedMesh(shoe, MAT.trackSteel, this.n);
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.keep = true; this.mesh.position.x = x; parent.add(this.mesh);
    this.m = new THREE.Matrix4(); this.last = null; this.set(0);
  }
  /** Zanjirning pastki qismi yer shakliga moslashadi: 9 nuqtada yer balandligi o'lchanadi */
  conform() {
    const P = this.mesh.parent, x = this.mesh.position.x; P.updateWorldMatrix(true, false); const e = P.matrixWorld.elements, key = e[12] * 7 + e[13] * 31 + e[14] * 3 + e[8] * 11 + e[9] * 40 + e[1] * 40; if (this.key === key) return false; this.key = key;
    if (!this.dy) { let y = 1e9; for (const q of this.pts) y = Math.min(y, q[1]); this.y0 = y; const z = this.pts.filter(q => q[1] < y + 0.012).map(q => q[0]); this.z0 = Math.min(...z); this.z1 = Math.max(...z); this.dy = new Float32Array(9); let t0 = 1e9, t1 = -1e9, yt = -1e9; for (const q of this.pts) { yt = Math.max(yt, q[1]); t0 = Math.min(t0, q[0]); t1 = Math.max(t1, q[0]); } this.yt = yt; this.t0 = t0; this.t1 = t1; }
    for (let i = 0; i < 9; i++) { const z = this.z0 + (this.z1 - this.z0) * i / 8, wx = e[0] * x + e[8] * z + e[12], wy = e[1] * x + e[9] * z + e[13], wz = e[2] * x + e[10] * z + e[14]; this.dy[i] += (clamp(terrainH(wx, wz) - wy, -0.055, 0.075) - this.dy[i]) * 0.35; } return true;
  }
  set(s) {
    const cf = this.conform(); if (this.last === s && !cf) return; const mv = this.last === null ? 0 : s - this.last; this.sg = (this.sg || 0) * 0.9 + clamp(Math.abs(mv) * 0.25, 0, 0.012); this.last = s;
    const { dy, y0, z0, z1, yt, t0, t1 } = this;
    const { L, p, n, acc, pts, m } = this, N = pts.length; let j = 0;
    const off = ((s % p) + p) % p;
    for (let i = 0; i < n; i++) {
      const d = Math.min(L - 1e-4, i * p + off); while (j < N - 1 && acc[j + 1] <= d) j++;
      const a = pts[j], b = pts[(j + 1) % N], l = acc[j + 1] - acc[j] || 1, t = (d - acc[j]) / l;
      // yo'nalish: ikki tomondagi nuqtalar bo'yicha (burilishda silliq)
      let k = j, k2 = j; while (acc[k] > d - p / 2 && k > 0) k--; while (k2 < N && acc[k2] < d + p / 2) k2++;
      const A = pts[k], C = pts[k2 % N]; const ph = Math.atan2(-(C[1] - A[1]), C[0] - A[0]);
      m.makeRotationX(ph); let Y = a[1] + (b[1] - a[1]) * t; const Z = a[0] + (b[0] - a[0]) * t;
      if (Y < y0 + 0.3) { const f = clamp((Z - z0) / (z1 - z0), 0, 1) * 8, q = Math.min(7, f | 0); Y += (dy[q] + (dy[q + 1] - dy[q]) * (f - q)) * (1 - (Y - y0) / 0.3); } else if (Y > yt - 0.25) { const f = (Z - t0) / (t1 - t0); Y -= (0.022 + this.sg * Math.sin(Z * 5 + s * 9)) * Math.max(0, 1 - (yt - Y) / 0.25) * 4 * f * (1 - f); }   // tepa qismi osilib, yurganda silkinadi
      m.setPosition(0, Y, Z); this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** driveTracked eski "tasma teksturasi" siljishini yozadi — shu yerda metrga aylantiriladi */
export const beltProxy = () => ({ map: { offset: { x: 0 } }, normalMap: { offset: { x: 0 } } });
export const beltDist = m => m.map.offset.x * 0.22;

/** Tishli yetaklovchi yulduzcha (aylanadi) */
export function sprocket(parent, r, w, p, mat = MAT.yellowDark, teeth = 15) {
  const g = new THREE.Group(); g.position.set(...p); parent.add(g);
  const parts = [new THREE.CylinderGeometry(r * 0.9, r * 0.9, w * 0.5, 30)]; parts[0].rotateZ(Math.PI / 2);
  for (let i = 0; i < teeth; i++) { const t = new THREE.BoxGeometry(w * 0.3, r * 0.22, r * 0.2); t.translate(0, r * 0.95, 0); t.rotateX(i / teeth * Math.PI * 2); parts.push(t); }
  mesh(g, mergeGeometries(parts), mat);
  const sd = Math.sign(p[0]) || 1, f = w * 0.28 * sd;
  cyl(g, r * 0.62, r * 0.66, 0.06, [f, 0, 0], mat, [0, 0, Math.PI / 2], 28, false); cyl(g, r * 0.3, r * 0.34, 0.12, [f * 1.15, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 18, false);
  const b = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, c = new THREE.CylinderGeometry(0.024, 0.024, 0.05, 6); c.rotateZ(Math.PI / 2); c.translate(f + 0.035 * sd, Math.cos(a) * r * 0.49, Math.sin(a) * r * 0.49); b.push(c); }
  mesh(g, mergeGeometries(b), MAT.steel, [0, 0, 0], [0, 0, 0], false);
  return g;
}
/** Tayanch katoklar qatori */
export function rollers(parent, x, y, r, w, z0, z1, n, mat = MAT.steelDark) {
  for (let i = 0; i < n; i++) {
    const z = z0 + (z1 - z0) * i / (n - 1), sd = Math.sign(x);
    cyl(parent, r, r, w, [x, y, z], mat, [0, 0, Math.PI / 2], 18, false);
    cyl(parent, r * 0.45, r * 0.5, 0.05, [x + sd * (w / 2 + 0.02), y, z], MAT.steel, [0, 0, Math.PI / 2], 12, false);
  }
}

const tireCache = new Map();
function lugTire(r, w) {
  const key = r + '_' + w; if (tireCache.has(key)) return tireCache.get(key);
  const R = r * 0.945, ri = r * 0.56, prof = [[ri, -0.4], [ri * 1.06, -0.47], [r * 0.72, -0.5], [r * 0.86, -0.49], [R * 0.985, -0.42], [R, -0.3], [R, 0.3], [R * 0.985, 0.42], [r * 0.86, 0.49], [r * 0.72, 0.5], [ri * 1.06, 0.47], [ri, 0.4]];
  const body = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b * w)), 40); body.rotateZ(Math.PI / 2);
  const g = [body], n = 22;
  for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
    const a = (i + (sd > 0 ? 0.5 : 0)) / n * Math.PI * 2;
    const l = new THREE.BoxGeometry(w * 0.47, r * 0.1, r * 0.135); l.rotateY(sd * 0.42); l.translate(sd * w * 0.245, R + r * 0.012, 0); l.rotateX(a); g.push(l);
    const s = new THREE.BoxGeometry(w * 0.05, r * 0.17, r * 0.12); s.translate(sd * w * 0.475, R - r * 0.075, sd * 0.42 * -0.1); s.rotateX(a); g.push(s);   // yelka bloklari
  }
  const m = mergeGeometries(g); tireCache.set(key, m); return m;
}
/** Karyer g'ildiragi: chuqur protektor, ichkariga botgan sariq disk, boltlar */
export function heavyWheel(r, w, { side = 1, dual = false, rimMat = MAT.yellow, nuts = 16 } = {}) {
  const outer = new THREE.Group(), spin = new THREE.Group(); outer.add(spin);
  const h = new THREE.Group(); h.rotation.y = side > 0 ? 0 : Math.PI; spin.add(h);
  mesh(h, lugTire(r, w), MAT.rubberLug); if (dual) mesh(h, lugTire(r, w), MAT.rubberLug, [-w * 1.08, 0, 0]);
  const v = (a, b) => new THREE.Vector2(a * r, -b * w), rim = new THREE.LatheGeometry([v(0.585, 0.4), v(0.57, 0.46), v(0.53, 0.46), v(0.51, 0.38), v(0.47, 0.2), v(0.4, 0.17), v(0.36, 0.24), v(0.26, 0.26), v(0.24, 0.4), v(0.0, 0.42)], 36);
  rim.rotateZ(Math.PI / 2); const rm = mesh(h, rim, rimMat, [0, 0, 0], [0, 0, 0], false); rm.material = rimMat.side === THREE.DoubleSide ? rimMat : doubled(rimMat);
  const b = [];
  for (let i = 0; i < nuts; i++) { const a = i / nuts * Math.PI * 2, c = new THREE.CylinderGeometry(r * 0.02, r * 0.02, 0.05, 6); c.rotateZ(Math.PI / 2); c.translate(w * 0.21, Math.cos(a) * r * 0.43, Math.sin(a) * r * 0.43); b.push(c); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = new THREE.CylinderGeometry(r * 0.022, r * 0.022, 0.05, 6); c.rotateZ(Math.PI / 2); c.translate(w * 0.42, Math.cos(a) * r * 0.16, Math.sin(a) * r * 0.16); b.push(c); }
  mesh(h, mergeGeometries(b), MAT.steelDark, [0, 0, 0], [0, 0, 0], false);
  if (dual) cyl(h, r * 0.55, r * 0.55, w * 1.6, [-w * 0.7, 0, 0], MAT.chassis, [0, 0, Math.PI / 2], 24, false);
  return { outer, spin, r };
}
const dbl = new Map();
function doubled(m) { if (!dbl.has(m)) { const c = m.clone(); c.side = THREE.DoubleSide; dbl.set(m, c); } return dbl.get(m); }

const FIT0 = new THREE.CylinderGeometry(1.4, 1.4, 4, 8);
/** Egri shlang / quvur */
export function hose(parent, pts, r = 0.022, mat = MAT.black, cast = false) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), hy = r > 0.015 && r < 0.037 && (mat === MAT.black || mat === MAT.red || mat === MAT.blue);
  // gidravlik shlang: ikki uchida siqilgan gaykali uchlik
  if (hy) for (const e of [0, 1]) { const m = new THREE.Mesh(KIT.k.fitting || FIT0, MAT.steel), t = c.getTangent(e).multiplyScalar(e ? -1 : 1); m.scale.setScalar(r); m.position.copy(c.getPoint(e)).addScaledVector(t, -r * 0.6); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t); m.receiveShadow = true; parent.add(m); }
  return mesh(parent, new THREE.TubeGeometry(c, pts.length * (hy ? 9 : 6), r, hy ? 11 : 7), hy && mat === MAT.black ? MAT.hose : mat, [0, 0, 0], [0, 0, 0], cast);
}
/** Quvurli tutqich (nuqtalar bo'ylab to'g'ri bo'laklar) */
export function pipe(parent, pts, r = 0.02, mat = MAT.black, cast = false) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < pts.length - 1; i++) {
    a.set(...pts[i]); b.set(...pts[i + 1]); const L = a.distanceTo(b), m = cyl(parent, r, r, L + r, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], mat, [0, 0, 0], 8, cast);
    m.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
  }
}
/** Panjara: ustunlar + ikki qator to'siq */
export function guard(parent, pts, h, mat = MAT.black, r = 0.02) {
  pipe(parent, pts.map(p => [p[0], p[1] + h, p[2]]), r, mat, true); pipe(parent, pts.map(p => [p[0], p[1] + h * 0.52, p[2]]), r * 0.8, mat);
  for (const p of pts) pipe(parent, [p, [p[0], p[1] + h, p[2]]], r, mat);
}
/** Narvon: a (past) → b (tepa) */
export function ladder(parent, a, b, w, n, mat = MAT.black) {
  for (const s of [-w / 2, w / 2]) pipe(parent, [[a[0] + s, a[1], a[2]], [b[0] + s, b[1], b[2]]], 0.022, mat, true);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; box(parent, [w, 0.025, 0.09], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], MAT.steelDark, false); }
}

/** Qiya oynali kabina.
 *  side: yon kontur [z,y]; doors: yon oynalar konturlari; front: old oyna siniq chizig'i (tepadan pastga); rear: orqa devor [z, y0, y1, sill] */
export function shellCab(t, { x0, x1, side, windows, front, rear, body = MAT.yellow, frame = MAT.plastic, roof }) {
  const W = x1 - x0, cx = (x0 + x1) / 2, th = 0.05;
  const panel = (() => {
    const sh = new THREE.Shape(); side.forEach((p, i) => i ? sh.lineTo(...p) : sh.moveTo(...p));
    for (const w of windows) { const h = new THREE.Path(); w.forEach((p, i) => i ? h.lineTo(...p) : h.moveTo(...p)); sh.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); g.translate(0, 0, -th / 2); g.rotateY(-Math.PI / 2); return g;
  })();
  for (const x of [x0 + th / 2, x1 - th / 2]) {
    mesh(t, panel.clone(), frame, [x, 0, 0]);
    for (const w of windows) mesh(t, sideProfile(w, 0.012, 0), MAT.cabGlass, [x, 0, 0], [0, 0, 0], false);
  }
  const zs = side.map(p => p[0]), y0 = Math.min(...side.map(p => p[1])), z0 = Math.min(...zs), z1 = Math.max(...zs);
  box(t, [W, 0.05, z1 - z0 - 0.06], [cx, y0 + 0.025, (z0 + z1) / 2], IM.floor, false);
  const slab = (a, b, w, d, mat, cast) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = box(t, [w, L, d], [cx, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2], mat, cast); m.rotation.x = Math.atan2(b[0] - a[0], b[1] - a[1]); return m; };
  for (let i = 0; i < front.length - 1; i++) { slab(front[i], front[i + 1], W - 0.1, 0.012, MAT.cabGlass, false); const bar = box(t, [W, 0.05, 0.05], [cx, front[i + 1][1], front[i + 1][0]], frame, false); if (i < front.length - 2) bar.userData.cut = true; }   // o'rtadagi ko'ndalang to'sin ko'rinishni to'sardi: oyna yaxlit
  box(t, [W, 0.06, 0.06], [cx, front[0][1], front[0][0]], frame, false);
  const [rz, ry0, ry1, sill] = rear;
  box(t, [W, sill - ry0, 0.05], [cx, (ry0 + sill) / 2, rz], body); box(t, [W - 0.1, ry1 - sill, 0.012], [cx, (ry1 + sill) / 2, rz], MAT.cabGlass, false);
  if (roof) { const [a, b, y, h = 0.12, ov = 0.1] = roof; rbox(t, [W + ov, h, b - a], [cx, y, (a + b) / 2], body, 0.05); box(t, [W - 0.06, 0.03, b - a - 0.1], [cx, y - h / 2 - 0.01, (a + b) / 2], IM.liner, false); }
}

/** Silliq egri chiziq nuqtalari (z,y) */
export const curve = (pts, n = 24) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(v => [v.x, v.y]);
/** Burchaklari yumaloq to'rtburchak reja (x,z) */
export const roundPlan = (x0, x1, z0, z1, r) => { const p = [], c = (cx, cz, a0) => { for (let k = 0; k <= 5; k++) { const a = a0 + k / 5 * Math.PI / 2; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } }; c(x1 - r, z1 - r, 0); c(x0 + r, z1 - r, Math.PI / 2); c(x0 + r, z0 + r, Math.PI); c(x1 - r, z0 + r, Math.PI * 1.5); return p; };
/** G'ildirak qanoti: qalin yoysimon list */
export function arch(parent, r, w, p, mat, a0 = 0.15, a1 = Math.PI - 0.15, t = 0.045) {
  const o = [], n = 16; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([Math.cos(a) * r, Math.sin(a) * r]); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; o.push([Math.cos(a) * (r - t), Math.sin(a) * (r - t)]); }
  return mesh(parent, sideProfile(o, w, 0.008), mat, p);
}
/** Qizil-oq ogohlantiruvchi tasma */
export function hazard(parent, L, h, p, n = 8, d = 0.012) { for (let i = 0; i < n; i++) box(parent, [L / n, h, d], [p[0] - L / 2 + (i + 0.5) * L / n, p[1], p[2]], i % 2 ? MAT.white : MAT.red, false); }
/** Ekskavator turidagi yurish qismi (bo'g'inli gusenitsa, yulduzcha, katoklar, X-rama) */
export function trackBase(v, { x, w, z, r = 0.37 }) {
  const g = v.group, Y = r + 0.1; v.beltMats = [beltProxy(), beltProxy()]; v.chains = []; v.sprk = []; v.idl = []; v.beltR = r;
  for (const sd of [-1, 1]) {
    v.chains.push(new TrackChain(g, [[z, Y, r], [-z, Y, r]], w, sd * x, 0.19)); v.sprk.push(sprocket(g, r - 0.02, w, [sd * x, Y, -z], MAT.steelDark));
    const i = new THREE.Group(); i.position.set(sd * x, Y, z); g.add(i); v.idl.push(i);
    cyl(i, r - 0.04, r - 0.04, w * 0.42, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 26); cyl(i, 0.12, 0.14, 0.08, [sd * w * 0.24, 0, 0], MAT.steel, [0, 0, Math.PI / 2], 14, false);
    const k = z - 0.4; mesh(g, sideProfile([[-k, 0.3], [-k, 0.62], [-k + 0.3, 0.7], [k - 0.3, 0.7], [k, 0.6], [z - 0.1, 0.55], [z - 0.1, 0.4], [k, 0.34], [k - 0.1, 0.3]], w * 0.58, 0.03), MAT.chassis, [sd * x, 0, 0]);
    rollers(g, sd * x, 0.21, 0.12, w * 0.62, -k + 0.1, k - 0.1, 6);
    for (const q of [-0.7, 0.7]) cyl(g, 0.08, 0.08, 0.3, [sd * x, 0.76, q], MAT.steelDark, [0, 0, Math.PI / 2], 14, false);
    for (const q of [-0.55, 0.55]) { const l = box(g, [1.0, 0.26, 0.4], [sd * x * 0.52, 0.72, q], MAT.chassis); l.rotation.set(0, sd * (q > 0 ? 0.28 : -0.28), -sd * 0.12); }
  }
  rbox(g, [1.2, 0.34, 1.4], [0, 0.78, 0], MAT.chassis, 0.08); cyl(g, 0.72, 0.78, 0.16, [0, 1.0, 0], MAT.steelDark, [0, 0, 0], 40); cyl(g, 0.82, 0.82, 0.06, [0, 1.07, 0], MAT.chassis, [0, 0, 0], 40);
}
export function trackUpdate(v) { v.beltMats.forEach((m, i) => { const d = beltDist(m); v.chains[i].set(d); v.sprk[i].rotation.x = v.idl[i].rotation.x = d / v.beltR; }); }

/** Cho'michdagi uyum: g'adir-budir tepalik + ustidagi kesaklar (bitta geometriyada). rx, ry, rz — yarim o'lchamlar, n — kesaklar soni */
export function heapGeo(rx, ry, rz, n = 60, seed = 3) {
  let q = seed * 7919 + 1; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, W = (x, y, z) => 1 + 0.07 * Math.sin(x * 9 + z * 7 + seed) + 0.05 * Math.sin(y * 13 + x * 17) + 0.045 * Math.sin(z * 23 - x * 19 + 2) + 0.03 * Math.sin(x * 41 + z * 37);
  const s = new THREE.SphereGeometry(1, 40, 26).toNonIndexed(), pos = s.attributes.position; for (let i = 0; i < pos.count; i++) { let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const f = y > 0 ? W(x, y, z) : 1, up = y > 0 ? 1 - 0.18 * Math.hypot(x, z) : 0.72; pos.setXYZ(i, x * f * rx, y * f * up * ry, z * f * rz); }
  const u0 = s.attributes.uv; for (let i = 0; i < u0.count; i++) u0.setXY(i, pos.getX(i) * 0.8, pos.getZ(i) * 0.8); const L = [s];
  for (let k = 0; k < n; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.86, x = Math.cos(a) * d, z = Math.sin(a) * d, y = Math.sqrt(Math.max(0, 1 - d * d)), f = W(x, y, z), sz = 0.022 + r() * r() * 0.085; const g = new THREE.IcosahedronGeometry(sz, 0), gp = g.attributes.position; const jx = 0.7 + r() * 0.6, jy = 0.6 + r() * 0.5, jz = 0.7 + r() * 0.6; g.scale(jx, jy, jz); g.rotateY(r() * 6); g.rotateX(r() * 6); void gp;
    g.translate(x * f * rx, y * f * (1 - 0.18 * d) * ry + sz * 0.25, z * f * rz); L.push(g); }
  const m = mergeGeometries(L); m.computeVertexNormals(); return m;
}
/** Sirt ustiga kesaklar sepish */
export function withClods(geo, n, seed = 5, k = 1) {
  let q = seed * 7919 + 1; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, s = geo.index ? geo.toNonIndexed() : geo, P = s.attributes.position, L = [s];
  for (let i = 0; i < n; i++) { const j = Math.floor(r() * P.count), y = P.getY(j); if (y < 0.12) continue; const sz = (0.022 + r() * r() * 0.085) * k, g = new THREE.IcosahedronGeometry(sz, 0); g.scale(0.7 + r() * 0.6, 0.6 + r() * 0.5, 0.7 + r() * 0.6); g.rotateY(r() * 6); g.rotateX(r() * 6); g.translate(P.getX(j), y + sz * 0.2, P.getZ(j)); L.push(g); }
  const m = mergeGeometries(L); m.computeVertexNormals(); return m;
}
