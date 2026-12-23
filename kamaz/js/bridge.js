/* Yog'och ko'prik — haqiqiy bo'laklardan yig'ilgan: taxtalar, to'sinlar, ustunlar, panjara. Har bir bo'lak alohida:
   itarilsa siljiydi, kuch yetsa mixidan ko'chadi yoki sinadi, ustuni yiqilsa ustidagi oraliq qulaydi, ortiqcha yukdan o'rtasidan sinadi.
   Ajralgan bo'lak — ikki uchli jism (Verlet): yerga tushadi, yog'och bo'lgani uchun suvda qalqiydi va oqib ketadi.
   Ko'prik z o'qi bo'ylab: b = { x, z, L, w, y }. Kuch birligi — texnikaning itarish kuchi (v.pull: Kamaz 20, yuklagich 34, buldozer 75). */
import { THREE, scene, clamp, lerp, mulberry } from './core.js';
import { land, DECKS, WATER } from './world.js';
import { emit, puff, COL } from './fx.js';

const V3 = THREE.Vector3, V = (x, y, z) => new V3(x, y, z), G9 = 9.8, PW = 0.36, H = 1 / 60, CAP = 33;
const _x = V(0, 0, 0), _y = V(0, 0, 0), _z = V(0, 0, 0), _c = V(0, 0, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), UP = V(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const R = Math.random, rs = () => R() - 0.5;
/** Singan uchdagi qirralar: och rangli nayzachalar */
const spikeGeo = () => { const p = [], r = mulberry(9), k = 11; for (let i = 0; i < k; i++) { const a = i / k * 6.283 + r() * 0.4, d = 0.25 + r() * 0.7, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 0.2 + r() * 0.16, h = 0.5 + r() * r() * 2.6, tx = x * 0.9 + (r() - 0.5) * 0.3, tz = z * 0.9 + (r() - 0.5) * 0.3; for (let j = 0; j < 3; j++) { const u = a + j * 2.094, v = u + 2.094; p.push(x + Math.cos(u) * w, -0.25, z + Math.sin(u) * w, tx, h, tz, x + Math.cos(v) * w, -0.25, z + Math.sin(v) * w); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
export const BRIDGES = [];
export const massOf = v => (v.massT || 11) + (typeof v.loadT === 'function' ? v.loadT() || 0 : 0);

export class Bridge {
  /** o: { mat — yog'och materiali, logg — birlik xoda (y bo'ylab), river, cb: { crack, thud, creak, toast } } */
  constructor(b, o) {
    this.b = b; this.o = o; this.cb = {}; const n = this.nP = Math.floor(b.L / PW); this.m = Math.round(b.L / 4.2); this.nB = n * 2 + 40; this.nL = 700; this.nS = 260;
    const box = new THREE.BoxGeometry(1, 1, 1), im = (g, m, k) => { const q = new THREE.InstancedMesh(g, m, k); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.setColorAt(0, new THREE.Color(1, 1, 1)); q.instanceColor.array.fill(1); scene.add(q); return q; };
    this.IB = im(box, o.mat, this.nB); this.IL = im(o.logg, o.mat, this.nL); this.IS = im(spikeGeo(), new THREE.MeshStandardMaterial({ color: 0xd9b787, roughness: 0.95, side: THREE.DoubleSide }), this.nS);
    b.at = (x, z) => this.at(x, z); DECKS.push(b); BRIDGES.push(this); this.build();
  }
  z(j) { return lerp(this.b.z - this.b.L / 2 + 0.4, this.b.z + this.b.L / 2 - 0.4, j / this.m); }
  spanAt(z) { return clamp(Math.floor((z - this.z(0)) / (this.z(1) - this.z(0))), 0, this.m - 1); }
  add(t, role, a, b, r, e = {}) { const p = { t, role, a, b, r, up: V(0, 1, 0), st: 0, i: t ? this.ub++ : this.ul++, len: a.distanceTo(b), j: -1, sp: -1, s: 0, ...e }; this.P.push(p); this.write(p); return p; }
  build() {
    const { b, m } = this, r = mulberry(4242), y = b.y, gnd = this.o.gnd, col = new THREE.Color(); this.P = []; this.ub = this.ul = this.us = 0; this.W = []; this.live = false; this.hurt = false; for (const q of [this.IB, this.IL, this.IS]) { for (let i = 0; i < q.count; i++) q.setMatrixAt(i, ZERO); q.instanceMatrix.needsUpdate = true; }
    this.S = Array.from({ length: m }, () => ({ ok: true, ox: 0, sag: 0, load: 0, strain: 0, t: 0, str: [], pl: [], rail: [[], []], rd: [0, 0], rok: [true, true] })); this.J = Array.from({ length: m + 1 }, () => ({ ok: true, d: [0, 0], lx: [0, 0], lz: [0, 0], pile: [], post: [], etc: [] })); this.pl = [];
    for (let i = 0; i < this.nP; i++) { const k = 0.8 + r() * 0.35, z = b.z - b.L / 2 + PW / 2 + i * PW, jx = (r() - 0.5) * 0.12, w = b.w / 2 + 0.15, d = (r() - 0.5) * 0.06, s = this.spanAt(z), p = this.add(1, 'plank', V(b.x + jx - w, y - 0.07, z - d), V(b.x + jx + w, y - 0.07, z + d), 0.07, { sp: s, n: i }); this.IB.setColorAt(p.i, col.setRGB(k, k * 0.98, k * 0.94)); p.c = col.clone(); this.pl.push(p); this.S[s].pl.push(p); }
    for (let i = 0; i < m; i++) { const z0 = i ? this.z(i) : b.z - b.L / 2, z1 = i < m - 1 ? this.z(i + 1) : b.z + b.L / 2; for (const s of [-1, -0.35, 0.35, 1]) this.S[i].str.push(this.add(0, 'str', V(b.x + s * (b.w / 2 - 0.35), y - 0.34, z0 - 0.12), V(b.x + s * (b.w / 2 - 0.35), y - 0.34, z1 + 0.12), 0.2, { sp: i }));
      for (const s of [0, 1]) { const X = b.x + (s ? 1 : -1) * (b.w / 2 + 0.12); for (const h of [0.5, 1.12]) this.S[i].rail[s].push(this.add(0, 'rail', V(X, y + h, this.z(i)), V(X, y + h, this.z(i + 1)), 0.09, { sp: i, s })); this.S[i].rail[s].push(this.add(0, 'curb', V(b.x + (s ? 1 : -1) * (b.w / 2 - 0.12), y + 0.1, z0), V(b.x + (s ? 1 : -1) * (b.w / 2 - 0.12), y + 0.1, z1), 0.13, { sp: i, s })); } }
    for (let j = 0; j <= m; j++) { const z = this.z(j), bed = Math.min(gnd(b.x, z), y - 0.8) - 0.5, J = this.J[j]; J.bed = bed;
      for (const s of [0, 1]) { const g = s ? 1 : -1, X = b.x + g * (b.w / 2 + 0.12); J.pile.push(this.add(0, 'pile', V(X, bed, z), V(X - g * 0.25, y - 0.3, z), 0.19, { j, s })); J.post.push(this.add(0, 'post', V(X, y - 0.3, z), V(X, y + 1.25, z), 0.12, { j, s }), this.add(0, 'post', V(X + g * 0.75, y - 0.3, z), V(X, y + 0.75, z), 0.07, { j, s })); }
      J.etc.push(this.add(0, 'cap', V(b.x - b.w / 2 - 0.9, y - 0.5, z), V(b.x + b.w / 2 + 0.9, y - 0.5, z), 0.17, { j })); if (j && j < m) J.etc.push(this.add(0, 'brace', V(b.x - b.w / 2, bed + 0.6, z), V(b.x + b.w / 2, y - 0.6, z), 0.09, { j }), this.add(0, 'brace', V(b.x + b.w / 2, bed + 0.6, z), V(b.x - b.w / 2, y - 0.6, z), 0.09, { j })); }
    this.flush(); this.IB.instanceColor.needsUpdate = this.IL.instanceColor.needsUpdate = true;
  }
  /* ---------- Ko'rinish ---------- */
  write(p) {
    const im = p.t ? this.IB : this.IL; if (p.st === 3) { im.setMatrixAt(p.i, ZERO); this.dm = true; return; } let ox = 0, dy = 0, lx = 0, lz = 0; if (!p.st) { if (p.sp >= 0) { ox = this.S[p.sp].ox; dy = -this.S[p.sp].sag; } else if (p.j >= 0 && p.role === 'pile') { lx = this.J[p.j].lx[p.s]; lz = this.J[p.j].lz[p.s]; } }
    _x.subVectors(p.b, p.a); if (lx || lz) { _x.x -= lx; _x.z -= lz; } const l = _x.length() || 1e-3; _x.multiplyScalar(1 / l); _c.addVectors(p.a, p.b).multiplyScalar(0.5); _c.x += ox + lx / 2; _c.y += dy; _c.z += lz / 2;
    _y.copy(p.up).addScaledVector(_x, -p.up.dot(_x)); if (_y.lengthSq() < 1e-4) _y.set(_x.y, -_x.x, 0.01); _y.normalize(); _z.crossVectors(_x, _y);
    if (p.t) _m.makeBasis(_x.multiplyScalar(l), _y.multiplyScalar(p.r * 2), _z.multiplyScalar(0.33)); else _m.makeBasis(_y.multiplyScalar(p.r), _x.multiplyScalar(l), _z.multiplyScalar(p.r)); _m.setPosition(_c); im.setMatrixAt(p.i, _m); this.dm = true;
    if (p.sa !== undefined) this.spike(p.sa, p.a, p, -1); if (p.sb !== undefined) this.spike(p.sb, p.b, p, 1);
  }
  spike(i, at, p, dir) { _x.subVectors(p.b, p.a).normalize().multiplyScalar(dir); _q.setFromUnitVectors(UP, _x); const r = p.t ? 0.1 : p.r * 0.95; _m.compose(at, _q, _c.set(r, r * 1.5, r)); if (p.t) { _y.copy(p.up); _z.crossVectors(_x, _y).normalize(); _y.crossVectors(_z, _x); _m.makeBasis(_y.multiplyScalar(0.075), _x.multiplyScalar(0.13), _z.multiplyScalar(0.17)); _m.setPosition(at); } this.IS.setMatrixAt(i, _m); }
  flush() { if (!this.dm) return; this.dm = false; this.IB.instanceMatrix.needsUpdate = this.IL.instanceMatrix.needsUpdate = this.IS.instanceMatrix.needsUpdate = true; }
  reSpan(i) { const S = this.S[i]; for (const L of [S.str, S.pl, S.rail[0], S.rail[1]]) for (const p of L) if (!p.st) this.write(p); }
  /* ---------- Ustida yurish sathi ---------- */
  at(x, z) {
    const { b } = this; if (Math.abs(z - b.z) >= b.L / 2) return -1e9; const i = this.spanAt(z), S = this.S[i], u = x - b.x - S.ox; if (Math.abs(u) >= b.w / 2) return -1e9;
    if (!S.ok) return S.t < 0.95 ? b.y - 4.9 * S.t * S.t : -1e9; const k = clamp(Math.floor((z - b.z + b.L / 2) / PW), 0, this.nP - 1), on = q => q >= 0 && q < this.nP && !this.pl[q].st;
    if (on(k) || on(k - 1) && on(k + 1)) return b.y - S.sag; return Math.abs(u) < b.w / 2 - 0.2 ? b.y - 0.15 - S.sag : -1e9;     // taxtasi yo'q joyda g'ildirak to'sinlar ustida turadi
  }
  /* ---------- Bo'lakni ajratish va sindirish ---------- */
  free(p, vx = 0, vy = 0, vz = 0, spin = 0.6) {
    if (p.st) return p; if (p.sp >= 0) { const S = this.S[p.sp]; p.a.x += S.ox; p.b.x += S.ox; p.a.y -= S.sag; p.b.y -= S.sag; } p.st = 1; p.a = p.a.clone(); p.b = p.b.clone(); const d = () => rs() * spin * H; p.pa = V(p.a.x - vx * H + d(), p.a.y - vy * H + d(), p.a.z - vz * H + d()); p.pb = V(p.b.x - vx * H + d(), p.b.y - vy * H + d(), p.b.z - vz * H + d()); p.q = 0; p.k = R(); p.vs = rs() * 2; p.low = p.role !== 'plank' && p.role !== 'rail' && p.role !== 'post' && p.role !== 'curb'; this.W.push(p); this.live = this.hurt = true; return p;
  }
  /** Ikkiga sindirish: u — uzunlik bo'yicha ulush. Ikki yarim qaytadi */
  snap(p, u = 0.5) {
    const cap = p.t ? this.ub >= this.nB : this.ul >= this.nL; if (cap || p.len < 0.7) return [p]; this.free(p); u = clamp(u, 0.2 / p.len, 1 - 0.2 / p.len); const c = p.a.clone().lerp(p.b, u), pc = p.pa.clone().lerp(p.pb, u), q = { ...p, i: p.t ? this.ub++ : this.ul++, a: c.clone(), pa: pc.clone(), b: p.b, pb: p.pb, up: p.up.clone(), len: p.len * (1 - u), sa: undefined, sb: p.sb, pinA: null, pinB: p.pinB, glue: null, k: R(), vs: rs() * 3 };
    p.b = c; p.pb = pc; p.len *= u; p.pinB = null; p.sb = undefined; if (this.us < this.nS - 1) { p.sb = this.us++; q.sa = this.us++; } if (p.t && p.c) this.IB.setColorAt(q.i, p.c), this.IB.instanceColor.needsUpdate = true; this.P.push(q); this.W.push(q); this.chips(c.x, c.y, c.z, p.t ? 7 : 12); return [p, q];
  }
  chips(x, y, z, n) { for (let i = 0; i < n; i++) emit(x + rs() * 0.3, y + rs() * 0.2, z + rs() * 0.3, rs() * 3.5, 0.8 + R() * 2.2, rs() * 3.5, i % 3 ? [0.62, 0.46, 0.28] : [0.36, 0.25, 0.15], 0.9, 1); if (R() < 0.5) puff(x, y, z, 0, 0.3, 0, COL.dust, 1, -0.01); }
  crack(v = 0.6, p = 1) { const t = performance.now(); if (this.ct && t - this.ct < 60) return; this.ct = t; this.cb.crack && this.cb.crack(v, p); }
  told(k, s, c) { if (this.cb.toast) this.cb.toast(s, c || '#ffb74d', 'kp_' + k, 6); }
  /** Panjara oralig'i sinadi: xodalar urilgan joyidan ikkiga bo'linadi */
  breakRail(i, s, z, nx, sp = 1) {
    const S = this.S[i]; if (!S.rok[s]) return; S.rok[s] = false; const [p0, p1, curb] = S.rail[s];
    for (const p of [p0, p1]) { if (p.st) continue; const u = clamp((z - p.a.z) / (p.b.z - p.a.z), 0.12, 0.88), L = this.snap(p, u + rs() * 0.12); for (const q of L) { const v = nx * (1 + sp * 0.8) * (0.6 + R() * 0.7); for (const e of [q.pa, q.pb]) e.x -= v * H; } if (L[1]) { if (R() < 0.45 && this.J[i].ok) L[0].pinA = L[0].a.clone(); if (R() < 0.45 && this.J[i + 1].ok) L[1].pinB = L[1].b.clone(); } }
    if (!curb.st && R() < 0.5) this.free(curb, nx * (0.6 + sp * 0.5), 0.6, 0);
    for (const j of [i, i + 1]) if (Math.abs(z - this.z(j)) < 0.9) this.dropPost(j, s, nx * (1 + sp)); this.crack(0.75, 1.1); this.told('r', "🪵 Panjara sindi — chetdan tushib ketmang!");
  }
  dropPost(j, s, vx) { const J = this.J[j]; for (const p of J.post) if (p.s === s && !p.st) { this.free(p, vx, 0.4, rs()); p.pb.x -= vx * H * 0.8; } for (const i of [j - 1, j]) if (i >= 0 && i < this.m) for (const q of this.S[i].rail[s]) { if (q.role !== 'rail') continue; if (!q.st) this.breakRail(i, s, this.z(j), Math.sign(vx) || 1, 0.3); } for (const w of this.W) if (w.role === 'rail' && w.s === s) { if (w.pinA && Math.abs(w.pinA.z - this.z(j)) < 0.3) w.pinA = null; if (w.pinB && Math.abs(w.pinB.z - this.z(j)) < 0.3) w.pinB = null; } }
  /** Oraliq qulaydi. how: 'mid' — o'rtasidan sinadi, 'slide' — chetga sirg'alib tushadi, son — shu ustuni yiqilgan */
  fall(i, how, dir = 0) {
    const S = this.S[i]; if (!S.ok) return; S.ok = false; S.t = 0; const y = this.b.y, L = [];
    for (const p of S.str) { if (p.st) continue; this.free(p, how === 'slide' ? dir * 1.1 : 0, 0, 0, 0.3); const A = this.J[i].ok, B = this.J[i + 1].ok; if (how === 'mid') { const h = this.snap(p, 0.5 + rs() * 0.16); if (A && R() < 0.85) h[0].pinA = h[0].a.clone(); if (h[1] && B && R() < 0.85) h[1].pinB = h[1].b.clone(); L.push(h); } else { if (how !== 'slide') { if (how !== i && A && R() < 0.8) p.pinA = p.a.clone(); if (how !== i + 1 && B && R() < 0.8) p.pinB = p.b.clone(); } else if (R() < 0.35) p.pinA = null; L.push([p]); } }
    // taxtalar chekka to'sinlarga mixlangan holda birga tushadi, bir qismi yo'lda ko'chadi
    const l = L[0], r = L[L.length - 1]; for (const p of S.pl) { if (p.st) continue; this.free(p, how === 'slide' ? dir * 1.1 : 0, 0, 0, 0.5); if (!l || !r) continue; const f = (h, z) => { for (const q of h) { const a = Math.min(q.a.z, q.b.z), c = Math.max(q.a.z, q.b.z); if (z >= a - 0.05 && z <= c + 0.05) return [q, clamp((z - q.a.z) / (q.b.z - q.a.z), 0, 1)]; } return null; }, g0 = f(l, p.a.z), g1 = f(r, p.b.z); if (g0 && g1) p.glue = { l: g0[0], u: g0[1], r: g1[0], v: g1[1], t: R() < 0.4 ? 1e9 : 0.25 + R() * R() * 5 }; }
    for (const s of [0, 1]) { S.rok[s] = false; for (const p of S.rail[s]) if (!p.st) { this.free(p, dir * 0.8, 0, 0); if (p.role === 'rail') { if (this.J[i].ok && how !== i && R() < 0.5) p.pinA = p.a.clone(); else if (this.J[i + 1].ok && how !== i + 1 && R() < 0.5) p.pinB = p.b.clone(); } } }
    void y; this.crack(1, 0.55); this.crack(0.9, 0.8); this.cb.thud && this.cb.thud(0.9); const zc = (this.z(i) + this.z(i + 1)) / 2; for (let k = 0; k < 10; k++) this.chips(this.b.x + rs() * this.b.w, this.b.y - 0.2, zc + rs() * 3.5, 3); this.told('f', "💥 Ko'prikning bir qismi quladi!", '#ff8a80');
  }
  /** Ustun sinadi: pastki qismi (to'nka) turaveradi, usti va ustidagi oraliqlar yiqiladi */
  breakBent(j, s, dx, dz, h) {
    const J = this.J[j]; if (!J.ok) return; J.ok = false; for (const k of [0, 1]) { const p = J.pile[k]; if (p.st) continue; const l = p.b.y - p.a.y, u = clamp(((k === s ? h : h + 0.3 + rs() * 0.5) - p.a.y) / l, 0.28, 0.85), t = this.snap(p, u); if (t[1]) { t[0].pinA = t[0].a.clone(); t[0].stub = true; t[0].pinB = t[0].b.clone().add(V(dx * 0.12, 0, dz * 0.12)); for (const e of [t[1].pa, t[1].pb]) { e.x -= dx * 1.4 * H; e.z -= dz * 1.4 * H; } } }
    for (const p of J.etc) this.free(p, dx * 0.8, 0, dz * 0.8); for (const q of [0, 1]) this.dropPost(j, q, dx * 0.7 || rs()); if (j > 0) this.fall(j - 1, j, dx); if (j < this.m) this.fall(j, j, dx); this.crack(1, 0.5);
    for (const w of this.W) for (const e of ['pinA', 'pinB']) if (!w.stub && w[e] && Math.abs(w[e].z - this.z(j)) < 0.5) w[e] = null;
  }
  /* ---------- Texnika bilan aloqa ---------- */
  points(v, tool) {
    const L = [], fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), gy = v.y, H0 = v.hull || v.circles;
    if (!tool) { for (const c of H0) { const bl = v.bladeH !== undefined && c.z > 2.6; L.push({ x: v.x + fx * c.z + fz * (c.x || 0), z: v.z + fz * c.z - fx * (c.x || 0), r: c.r * 0.94, y0: bl ? gy + v.bladeH - 0.03 : gy + 0.32, y1: gy + (bl ? v.bladeH + 1.25 : 2.7), blade: bl, body: true }); }
      if (v.bucket && !v.isExc && v.tip) { v.tip.getWorldPosition(_c); for (const u of [-1.15, -0.4, 0.4, 1.15]) L.push({ x: _c.x + fz * u, z: _c.z - fx * u, r: 0.42, y0: _c.y - 0.06, y1: _c.y + 1, blade: true, body: true }); } return L; }
    const S = v.S || 1, a = v.yaw + v.swing, t = v.pose(), tx = t.x, ty = t.y, tz = t.z; for (const u of [-0.42, 0, 0.42]) L.push({ x: tx + Math.cos(a) * u * S, z: tz - Math.sin(a) * u * S, r: 0.3 * S, y0: ty - 0.12 * S, y1: ty + 0.55 * S, blade: true }); v.bucket.getWorldPosition(_c); L.push({ x: _c.x, z: _c.z, r: 0.5 * S, y0: _c.y - 0.5 * S, y1: _c.y + 0.5 * S, blade: true }); v.stick.getWorldPosition(_c); const mx = (_c.x + tx) / 2, my = (_c.y + ty) / 2, mz = (_c.z + tz) / 2; L.push({ x: mx, z: mz, r: 0.35 * S, y0: my - 0.4 * S, y1: my + 0.4 * S }); return L;
  }
  /** Mashina korpusi, otvali yoki cho'michi. tool — ekskavator strelasi (vx, vz — uchining tezligi). true — to'xtab qoldi */
  hit(v, dt, on, tool = null) {
    const { b } = this; if (Math.abs(v.x - b.x) > 26 || Math.abs(v.z - b.z) > b.L / 2 + 26) return false; const C = this.points(v, tool), yd = b.y, hw = b.w / 2, F = tool ? 48 * (v.massT || 22) / 22 : v.pull || 18, i = v.inp || {}, thr = on ? Math.max(Math.abs(i.y || 0), !v.wheels.length && Math.abs(i.x || 0) > 0.2 ? 0.55 : 0) : 0, sg = (i.y || 0) < 0 ? -1 : 1, fx = Math.sin(v.yaw) * sg, fz = Math.cos(v.yaw) * sg, M = massOf(v); let stop = false;
    const vx = tool ? tool.vx : v.vx, vz = tool ? tool.vz : v.vz, vy = tool ? tool.vy : 0, onDeck = v.y > yd - 0.35;
    // n — mashinadan to'siqqa qaragan yo'nalish: gaz kuchi va zarba birga
    const eff = (nx, nz) => { const w = vx * nx + vz * nz, k = tool ? (w > 0.05 ? 1 : 0) : Math.max(0, fx * nx + fz * nz); return F * (tool ? k : thr * k) + Math.max(0, w) * Math.min(M, 40) * (tool ? 0.2 : 0.55); };
    const back = (nx, nz, p) => { if (tool) { stop = true; return; } v.x -= nx * p; v.z -= nz * p; for (const c of C) { c.x -= nx * p; c.z -= nz * p; } const w = v.vx * nx + v.vz * nz; if (w > 0) { v.hitV = Math.max(v.hitV || 0, w); v.vx -= nx * w * 1.2; v.vz -= nz * w * 1.2; if (v.spd !== undefined) v.spd *= 0.6; } };
    for (const c of C) {
      const inZ = Math.abs(c.z - b.z) < b.L / 2 + c.r; if (inZ) {
        const s0 = this.spanAt(c.z), S = this.S[s0];
        // panjara
        if (c.y1 > yd + 0.1 && c.y0 < yd + 1.2 && Math.abs(c.z - b.z) < b.L / 2) for (const s of [0, 1]) { if (!S.rok[s]) continue; const X = b.x + S.ox + (s ? 1 : -1) * (hw + 0.12), d = X - c.x, p = c.r + 0.1 - Math.abs(d); if (p <= 0) continue; const n = d >= 0 ? 1 : -1, e = eff(n, 0); if (e > 5.5) { S.rd[s] += e / 14 * dt * 3.2; if (e > 16) S.rd[s] += dt * 2; } if (S.rd[s] >= 1) { this.breakRail(s0, s, c.z, n, Math.abs(vx)); if (!tool && v.spd !== undefined) v.spd *= 0.85; } else { if (S.rd[s] > 0.3 && R() < dt * 6) this.crack(0.25, 1.5); back(n, 0, Math.min(p, 0.25)); } }
        // yon tomondan to'shamaga: butun oraliq ustunlari ustida siljiydi
        if (S.ok && (tool || !onDeck) && c.y1 > yd - 0.52 && c.y0 < yd - 0.05 && Math.abs(c.z - b.z) < b.L / 2 - 0.3) { const u = c.x - b.x - S.ox, p = hw + c.r - Math.abs(u); if (p > 0 && (Math.abs(u) > hw - 1.1 || !tool)) { const n = u > 0 ? -1 : 1, e = eff(n, 0); if (e > 17) { const mv = Math.min(p, 0.12) * clamp((e - 14) / 55, 0.04, 0.85); S.ox += n * mv; for (const q of [s0 - 1, s0 + 1]) { const T = this.S[q]; if (T && T.ok && Math.abs(S.ox - T.ox) > 0.14) { T.ox += (S.ox - T.ox) * 0.4; this.reSpan(q); } } this.reSpan(s0); this.hurt = true; if (R() < dt * 9) { this.crack(0.3, 0.7 + R() * 0.3); this.cb.creak && this.cb.creak(); } this.told('s', "🌉 Ko'prik oralig'i siljiyapti!"); if (Math.abs(S.ox) > 0.8) this.fall(s0, 'slide', n); else back(n, 0, Math.min(p, 0.3) * (1 - clamp((e - 14) / 60, 0, 0.85))); } else back(n, 0, Math.min(p, 0.3)); } }
        // taxtalar: tig' yoki tishlar to'shamaga botsa — mixidan ko'chadi, yuqoridan bosilsa — sinadi
        if (S.ok && c.blade && c.y0 < yd - 0.05 && c.y1 > yd - 0.12 && F > 7 && Math.abs(c.x - b.x - S.ox) < hw + 0.1) { const sp = Math.hypot(vx, vz), press = tool && vy < -0.15; if (press || sp > 0.12 || thr > 0.3) { const k0 = Math.floor((c.z - c.r - b.z + b.L / 2) / PW), k1 = Math.floor((c.z + c.r - b.z + b.L / 2) / PW); for (let k = Math.max(0, k0); k <= Math.min(this.nP - 1, k1); k++) { const p = this.pl[k]; if (p.st) continue; const u = clamp((c.x - p.a.x) / (p.b.x - p.a.x), 0.1, 0.9); if (press || R() < 0.22) { const h = this.snap(p, u); for (const q of h) { q.pa.y += rs() * 0.02; q.pb.y += 0.02 * R(); if (press) (q === h[0] ? q.pb : q.pa).y += 0.05; } this.crack(0.55, 1.2 + R() * 0.4); } else { this.free(p, vx * 0.9, 0.9, vz * 0.9, 1.2); this.crack(0.3, 1.6); } this.chips(c.x, yd, p.a.z, 3); } } }
        // taxtasi ochilgan joyda to'sinni cho'mich bilan bosish: ikkitasi sinsa, oraliq qulaydi
        if (S.ok && tool && c.blade && vy < -0.1 && F > 12 && c.y0 < yd - 0.2 && c.y1 > yd - 0.5) for (const q of S.str) { if (q.st || Math.abs(c.x - q.a.x - S.ox) > c.r + 0.2) continue; q.d = (q.d || 0) + dt * F / 26; stop = true; if (R() < dt * 8) this.crack(0.35, 0.6); if (q.d > 1) { const h = this.snap(q, clamp((c.z - q.a.z) / (q.b.z - q.a.z), 0.2, 0.8)); if (this.J[s0].ok) h[0].pinA = h[0].a.clone(); if (h[1] && this.J[s0 + 1].ok) h[1].pinB = h[1].b.clone(); this.crack(0.9, 0.6); if (S.str.filter(w => w.st).length >= 2) this.fall(s0, 'mid'); } }
      }
      // ustunlar
      for (let j = 1; j < this.m; j++) { const J = this.J[j]; if (!J.ok || Math.abs(c.z - this.z(j)) > c.r + 0.6 || c.y0 > yd - 0.35 || c.y1 < J.bed + 0.4) continue; for (const s of [0, 1]) { const P = J.pile[s], hy = clamp((c.y0 + c.y1) / 2, P.a.y + 0.7, yd - 0.5), t = (hy - P.a.y) / (P.b.y - P.a.y), px = lerp(P.a.x + J.lx[s], P.b.x, t), pz = lerp(P.a.z + J.lz[s], P.b.z, t), dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz), p = c.r + 0.2 - d; if (p <= 0 || d < 1e-3) continue; const nx = dx / d, nz = dz / d, e = eff(nx, nz);
        if (e > 24) { J.d[s] += (e - 18) / 34 * dt; J.lx[s] = nx * J.d[s] * 0.4; J.lz[s] = nz * J.d[s] * 0.4; this.write(P); this.hurt = true; if (R() < dt * 5) this.crack(0.3 + J.d[s] * 0.3, 0.6); if (J.d[s] >= 1) { this.breakBent(j, s, nx, nz, hy); continue; } } back(nx, nz, Math.min(p, 0.25)); } }
      // yotgan bo'laklar
      for (const p of this.W) { if (p.st === 3 || p.stub) continue; const ax = p.b.x - p.a.x, az = p.b.z - p.a.z, l2 = ax * ax + az * az, t = l2 > 1e-4 ? clamp(((c.x - p.a.x) * ax + (c.z - p.a.z) * az) / l2, 0, 1) : 0.5, px = p.a.x + ax * t, pz = p.a.z + az * t, py = lerp(p.a.y, p.b.y, t), dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz), o = c.r + p.r - d; if (o <= 0 || py < c.y0 - 0.12 || py > c.y1 + 0.1) { if (o > 0.2 && c.body && !c.blade && M > 9 && py < c.y0 && py > c.y0 - 0.9 && p.len > 1.3 && Math.hypot(vx, vz) > 0.3 && R() < dt * 2.5) { this.snap(p, clamp(t, 0.25, 0.75)); this.crack(0.45, 1.1); p.q = 0; p.st = 1; } continue; }
        const nx = d > 1e-3 ? dx / d : fx, nz = d > 1e-3 ? dz / d : fz, k = Math.min(o, 0.22), wa = 1 - t * 0.8, wb = 0.2 + t * 0.8; p.a.x += nx * k * wa; p.a.z += nz * k * wa; p.b.x += nx * k * wb; p.b.z += nz * k * wb; p.pa.x += nx * k * wa * 0.75; p.pa.z += nz * k * wa * 0.75; p.pb.x += nx * k * wb * 0.75; p.pb.z += nz * k * wb * 0.75; p.st = 1; p.q = 0; p.lift = 0.25; p.glue = null; if (p.pinA && R() < dt * 8) p.pinA = null; if (p.pinB && R() < dt * 8) p.pinB = null; this.live = true; if (M < 6) back(nx, nz, k * 0.5); }
    }
    return stop;
  }
  /* ---------- Har kadr ---------- */
  update(dt, vs, active) {
    const { b } = this; for (const S of this.S) S.load = 0;
    for (const v of vs) { if (Math.abs(v.x - b.x) > b.w / 2 + 0.6 || Math.abs(v.z - b.z) > b.L / 2 || v.y < b.y - 0.5 || v.y > b.y + 1.5) continue; const M = massOf(v), c = Math.cos(v.yaw) * (v.contactL || v.halfL) * 0.8; for (const s of [-1, 1]) { const z = v.z + c * s; if (Math.abs(z - b.z) < b.L / 2) this.S[this.spanAt(z)].load += M / 2; } if (this.S[this.spanAt(v.z)].load > CAP * 0.72 && v === active) this.told('w', "⚠️ Ko'prik g'ijirlayapti — yuk juda og'ir!"); }
    this.S.forEach((S, i) => { if (!S.ok) { S.t += dt; return; } const miss = S.pl.reduce((a, p) => a + (p.st ? 1 : 0), 0) / S.pl.length, cap = CAP * (1 - 0.35 * miss) * (1 - 0.35 * Math.max(this.J[i].d[0], this.J[i].d[1], this.J[i + 1].d[0], this.J[i + 1].d[1])), q = S.load / cap; if (q > 1) { S.strain += (q - 0.8) * dt * 6; if (R() < dt * 7) this.crack(0.5, 0.6 + R() * 0.3); if (S.strain > 1) { S.sag = 0; this.fall(i, 'mid'); return; } } else { S.strain = Math.max(0, S.strain - dt * 0.2); if (q > 0.4 && Math.abs(active.vz) > 0.3 && R() < dt * 1.4 * q) this.cb.creak && this.cb.creak(); } const sg = 0.09 * Math.min(1.4, q) ** 1.5 + S.strain * 0.12, n = S.sag + (sg - S.sag) * (1 - Math.exp(-7 * dt)); if (Math.abs(n - S.sag) > 4e-4) { S.sag = n; this.reSpan(i); } });
    if (this.live) { this.acc = Math.min(0.06, (this.acc || 0) + dt); while (this.acc >= H) { this.acc -= H; this.step(); } } this.wt = (this.wt || 0) + dt; if (this.wt > 0.6 && this.W.length && this.lv !== land.ver) { this.wt = 0; this.lv = land.ver; for (const p of this.W) if (p.st === 2 && !p.stub) { p.st = 1; p.q = 0.7; this.live = true; } } this.flush();
  }
  /** Bo'lak uchun tayanch: yer yoki (to'shama ustidagi bo'lak uchun) butun oraliq to'shamasi */
  ground(x, z, y, p) { const h = land.height(x, z); if (p.low || !this.S[this.spanAt(z)].ok) return h; const d = this.at(x, z); return d > h && y > d - 0.4 ? d : h; }
  step() {
    const o = this.o.river; let any = false;
    for (const p of this.W) {
      if (p.st !== 1) continue; if (p.glue) { p.glue.t -= H; if (p.glue.t <= 0) { p.glue = null; p.pa.copy(p.a); p.pb.copy(p.b); } else continue; } any = true; p.lift = Math.max(0, (p.lift || 0) - H * 0.6); let wet = false, mv = 0;
      for (const [e, q, pin] of [[p.a, p.pa, p.pinA], [p.b, p.pb, p.pinB]]) {
        if (pin) { e.copy(pin); q.copy(pin); continue; } let vx = (e.x - q.x) * 0.998, vy = (e.y - q.y) * 0.998, vz = (e.z - q.z) * 0.998; const sp0 = vy; vy -= G9 * H * H; const g = this.ground(e.x, e.z, e.y, p), wl = WATER.level ? WATER.level(e.x, e.z) : -1e3, dep = wl - land.height(e.x, e.z);
        if (dep > 0.05 && e.y - p.r < wl) { wet = true; const s = clamp((wl - e.y) / (2 * p.r) + 0.5, 0, 1); vy += G9 / 0.62 * s * H * H; vy *= 1 - 0.09 * s; let ux = 0, uz = 0; if (o && dep > 0.12) { const f = (o.path(e.x + 1) - o.path(e.x - 1)) / 2, k = o.dir * o.sp / Math.sqrt(1 + f * f); ux = k * H; uz = k * f * H; } const dr = 0.045 * s; vx += (ux - vx) * dr; vz += (uz - vz) * dr; if (sp0 < -1.6 * H && !p.spl) { p.spl = 40; for (let i = 0; i < 12; i++) emit(e.x + rs() * 0.5, wl + 0.05, e.z + rs() * 0.5, rs() * 2.4, 1.4 + R() * 2.4, rs() * 2.4, COL.water || COL.splash, 0.9, 1); puff(e.x, wl + 0.2, e.z, 0, 0.7, 0, COL.splash, 1.3, -0.01); } }
        q.copy(e); e.x += vx; e.y += vy; e.z += vz; const f = g + p.r + (p.lift > 0 || p.t ? p.k * 0.16 : 0); if (e.y < f) { const hard = -vy / H; e.y = f; q.y = e.y + vy * 0.18; const k = wet ? 0.9 : 0.55; q.x = e.x - vx * k; q.z = e.z - vz * k; if (hard > 3 && R() < 0.5) { this.cb.thud && this.cb.thud(Math.min(0.5, hard * 0.05)); if (!wet) puff(e.x, g + 0.1, e.z, rs(), 0.3, rs(), COL.dust, 1.2, -0.02); } } mv = Math.max(mv, Math.abs(vx) + Math.abs(vz) + Math.abs(e.y - q.y));
      }
      if (!wet && !p.pinA && !p.pinB && Math.abs(p.b.y - p.a.y) > p.len * 0.55) { const t = p.b.y > p.a.y ? p.b : p.a, l = t === p.b ? p.a : p.b, dx = t.x - l.x || rs() * 0.01, dz = t.z - l.z || rs() * 0.01, k = 0.0016 / Math.max(0.02, Math.hypot(dx, dz)); t.x += dx * k; t.z += dz * k; mv = 1; }
      if (p.spl) p.spl--;
      for (let n = 0; n < 2; n++) { _x.subVectors(p.b, p.a); const l = _x.length() || 1e-3, d = (l - p.len) / l; if (p.pinA && p.pinB) break; const wa = p.pinA ? 0 : p.pinB ? 1 : 0.5; p.a.addScaledVector(_x, d * wa); p.b.addScaledVector(_x, -d * (1 - wa)); }
      if (p.len > 2 && !(p.pinA && p.pinB)) { for (const u of [0.3, 0.7]) { const x = lerp(p.a.x, p.b.x, u), y = lerp(p.a.y, p.b.y, u), z = lerp(p.a.z, p.b.z, u), g = this.ground(x, z, y, p) + p.r, k = g - y; if (k > 0) { if (!p.pinA) { p.a.y += k * (1 - u) * 1.2; p.pa.y += k * (1 - u) * 1.15; } if (!p.pinB) { p.b.y += k * u * 1.2; p.pb.y += k * u * 1.15; } } } }
      // o'z o'qi atrofida aylanish: yerda yassi yotadi
      _x.subVectors(p.b, p.a).normalize(); const air = !wet && p.a.y - this.ground(p.a.x, p.a.z, p.a.y, p) > 0.5; if (air) { p.up.applyAxisAngle(_x, p.vs * H * 3); } else { _y.copy(p.up.y < 0 && p.t ? _c.set(0, -1, 0) : UP).addScaledVector(_x, -_x.y * (p.up.y < 0 && p.t ? -1 : 1)); if (_y.lengthSq() > 0.01) p.up.lerp(_y.normalize(), 0.12); } p.up.addScaledVector(_x, -p.up.dot(_x)).normalize();
      p.q = mv < 0.0009 && (!wet || !o) ? p.q + H : wet ? 0 : Math.max(0, p.q - H * 2); if (p.q > 0.8) p.st = 2; if (Math.abs(p.a.x) > 314 || Math.abs(p.a.z) > 156) p.st = 3; this.write(p);
    }
    for (const p of this.W) if (p.st === 1 && p.glue) { const g = p.glue, w = this.b.w / 2 - 0.35, k = (this.b.w / 2 + 0.15 - w) / (2 * w); if (g.l.st === 3 || g.r.st === 3) { p.glue = null; continue; } any = any || g.l.st === 1 || g.r.st === 1; p.pa.copy(p.a); p.pb.copy(p.b); _x.copy(g.l.a).lerp(g.l.b, g.u); _z.copy(g.r.a).lerp(g.r.b, g.v); _y.subVectors(_z, _x); _c.subVectors(g.l.b, g.l.a).cross(_y).normalize(); if (_c.y < 0) _c.negate(); p.up.copy(_c); p.a.copy(_x).addScaledVector(_y, -k).addScaledVector(_c, 0.27); p.b.copy(_z).addScaledVector(_y, k).addScaledVector(_c, 0.27); this.write(p); }
    this.live = any;
  }
  /** Yangi yig'ilgan holatga qaytarish */
  repair() { this.build(); for (const S of this.S) S.ox = 0; this.flush(); }
}
