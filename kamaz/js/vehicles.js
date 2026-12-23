/* Texnika: Kamaz (samosval), Ekskavator, Avtokran — batafsil modellar va fizika */
import { THREE, G, T, MAT, scene, clamp, lerp, box, rbox, cyl, mesh, sideProfile, makeTire, makeWheel, Hyd } from './core.js';
import { BucketSoil } from './soil.js';
import { dressExc } from './detail.js';
import { TrackChain, beltProxy, beltDist, sprocket, rollers, hose, pipe, guard, ladder, shellCab, heavyWheel, arch, hazard, curve, roundPlan } from './parts.js';
import { terrainH, baseH, surface, land, SandField, STREAM, waterLevel, moistAt } from './world.js';
import { emit, puff, addMark, COL } from './fx.js';
import { tread } from './fine.js';
import { IM, wiper, freeze, FRZ, cabHide } from './cockpit.js';
import { opInterior, truckInterior } from './cabin.js';
export { opInterior };

export const STONE_T = 2.5, SAND_DENS = 1.6;
/** To'kma og'irlik, t/m³: tuproq, qum, shag'al, loy tuproq, tosh aralash */
export const DENS_M = [1.5, 1.6, 1.7, 1.65, 2.0, 0.4], densOf = m => DENS_M[m ?? 1];
/** Uch samosval uchun umumiy kuzov: yuk tonnada (sand) va hajm maydonida (bedF) birga yuradi */
export const BedAPI = {
  dens() { return densOf(this.mat); },
  setMat(m) { if (this.mat !== m) { if (this.sand > 0) this.sand *= densOf(m) / this.dens(); this.mat = m; } },
  addSandLocal(lx, lz, vol) { const over = this.bedF.add(lx, lz + (this.bedDz || 0), vol, 0.5 + (this.bedHW || 1.25) * 0.1); this.sand += (vol - over) * this.dens(); return over; },
  syncSand() {
    const v = this.sand / this.dens(), cur = this.bedF.volume(); if (v < 0.005) { this.sand = 0; this.bedF.clear(); return; }
    if (cur > 1e-3) this.bedF.scale(v / cur); else for (let i = 0; i < 8; i++) this.bedF.add(0, this.bedF.cz + ((i % 4) - 1.5) * 0.8, v / 8, 1.1);
  },
  /** Har kadrda: kuzov og'ishi + tezlanish yukni siljitadi. Orqadan tushgan hajm qaytadi */
  flowBed(dt) {
    if (this.sand < 1e-4) { this.sand = 0; this.gateQ = 0; return 0; }
    const F = this.bedF, r = this.lastR, open = this.tailgate ? this.gateA > 0.05 : true; let lip = open && this.bedA > 0.2 ? 0 : this.tailgate ? 99 : F.lip;
    this.choked = false;
    if (lip === 0) { this.bed.localToWorld(tA.set(0, ...(this.tail || [0.12, -0.2]))); const e = tA.y, q = terrainH(tA.x - Math.sin(this.yaw) * 0.35, tA.z - Math.cos(this.yaw) * 0.35) - e; if (q > -0.05) { lip = q + 0.08; this.choked = true; } }   // uyum kuzov labigacha yetdi
    let out = F.flow(dt, Math.tan(clamp(this.bedA + (this.tilt0 || 0) + this.pitch, -0.9, 1.2)) + clamp(this.accL || 0, -6, 6) / 9.8, Math.tan(this.roll) + r.vf * r.yawRate / 9.8, lip, [0.04, 0, 0, 0.16, 0.08, 0.1][this.mat ?? 1] + (this.mat === 0 || this.mat === 3 || this.mat === 4 ? 0.12 * moistAt(this.x, this.z) : 0));
    if (lip === 0 && this.bedA > 0.5 && this.sand / this.dens() - out < 0.05) { out = this.sand / this.dens(); F.out[1] += out; F.clear(); }
    this.gateQ = out / Math.max(dt, 1e-3); this.sand = Math.max(0, this.sand - out * this.dens()); return out;
  },
  /** Gidravlika: og'ir yuk sekinroq ko'tariladi */
  /** Kuzov ramada alohida sakraydi; tushirilganda taq etib o'tiradi */
  bedB(dt) {
    const b = this.bb || (this.bb = { q: 0, v: 0, a: 0 }), L = Math.min(1.2, this.loadT() / this.cap()); if (b.a > 0.012 && this.bedA <= 0.012) { b.v += 0.09; this.kick(-0.32, 0, 0); if (this.onBed) this.onBed(1 - 0.4 * L); } b.a = this.bedA;
    if (!(dt > 0)) return b.q; const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; b.v -= clamp(this.ay, -25, 25) * dt * 0.05 * (1 - 0.6 * L); for (let k = 0; k < n; k++) { b.v += (-300 * b.q - 7 * b.v - 0.35) * h; b.q += b.v * h; if (b.q < 0) { b.q = 0; if (b.v < -0.05 && this.onRattle) this.onRattle(Math.min(1, -b.v * 5)); b.v = Math.abs(b.v) * 0.3; } } return b.q = Math.min(b.q, 0.02);
  },
  tipBed(dt, inp, up, down, max) { this.arm = 0; if (!inp) return; const L = Math.min(1.3, this.loadT() / this.cap()); if (inp.dumpUp) this.bedA = Math.min(max, this.bedA + dt * up * (1 - 0.4 * L)); if (inp.dumpDown) this.bedA = Math.max(0, this.bedA - dt * down); this.arm = inp.dumpUp || inp.dumpDown ? 1 : 0; }
};
const tA = new THREE.Vector3(), tB = new THREE.Vector3(); const qT = new THREE.Quaternion();
const plasticDS = MAT.plastic.clone(); plasticDS.side = THREE.DoubleSide;

export function fender(parent, r, w, p) { return mesh(parent, new THREE.CylinderGeometry(r, r, w, 20, 1, true, 0, Math.PI), plasticDS, p, [0, 0, Math.PI / 2]); }
export function anchor(parent, p) { const o = new THREE.Object3D(); o.position.set(p[0], p[1], p[2]); parent.add(o); return o; }
export function lamp(parent, mat, s, p) { return box(parent, s, p, mat, false); }
/** Teshikli (deraza o'rinli) yupqa yon panel: outline va holes (z,y) nuqtalarda */
export function holedPanel(outline, holes, width, bevel = 0.015) {
  const sh = new THREE.Shape(); sh.moveTo(...outline[0]); for (let i = 1; i < outline.length; i++) sh.lineTo(...outline[i]);
  for (const h of holes) { const p = new THREE.Path(); p.moveTo(...h[0]); for (let i = 1; i < h.length; i++) p.lineTo(...h[i]); sh.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.005, width - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); return g;
}
/** Teleskopik strela seksiyasi: tepasi tekis, pasti yumaloq (ko'p qirrali) kesim, z bo'ylab */
export function boomSec(w, h, L, c) {
  const sh = new THREE.Shape(), r = w / 2, tH = h / 2, ch = w * 0.08;
  sh.moveTo(-r + ch, tH); sh.lineTo(r - ch, tH); sh.lineTo(r, tH - ch); sh.lineTo(r, -tH + r * 0.9);
  for (let i = 1; i <= 6; i++) { const a = -i / 6 * Math.PI; sh.lineTo(Math.cos(a) * r * (i === 6 ? 1 : 1), -tH + r * 0.9 + Math.sin(a) * r * 0.9); }
  sh.lineTo(-r, tH - ch); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, c - L / 2); g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
  return g;
}
/** Rejadagi (x,z) shakldan vertikal qalinlik beruvchi geometriya: y 0..h */
export function planBody(pts, h, bevel = 0.04) {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], -pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], -pts[i][1]); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.005, h - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0); g.computeVertexNormals(); return g;
}
/** Ikki nuqta orasidagi to'sin (z,y tekisligida) */
export function strut(parent, x, a, b, w, t, mat, cast = true) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const m = box(parent, [w, L, t], [x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2], mat, cast); m.rotation.x = Math.atan2(b[0] - a[0], b[1] - a[1]); return m;
}
const rainNow = () => G.rainI || 0;
/** Ramkali operator kabinasi (ekskavator / kran): ichi ko'rinadigan shisha devorlar */
export function opCab(t, o) {
  const { x0, x1, y0, y1, z0, z1, sill, body, frame = MAT.plastic, door = 1, roofGlass = false } = o;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0, H = y1 - y0, P = 0.055;
  box(t, [W, 0.05, D], [cx, y0 + 0.025, cz], IM.floor, false);
  if (roofGlass) {
    const rd = D * 0.42;
    rbox(t, [W + 0.04, 0.08, rd], [cx, y1, z0 + rd / 2 - 0.02], body, 0.03);
    box(t, [W - 0.1, 0.012, D - rd - 0.06], [cx, y1, z0 + rd + (D - rd) / 2 - 0.02], MAT.glass, false);
    for (const x of [x0 + 0.03, x1 - 0.03]) box(t, [0.06, 0.07, D + 0.04], [x, y1, cz], frame);
    box(t, [W + 0.04, 0.07, 0.06], [cx, y1, z1], frame);
  } else rbox(t, [W + 0.04, 0.08, D + 0.04], [cx, y1, cz], body, 0.03);
  box(t, [W, H, 0.05], [cx, (y0 + y1) / 2, z0 + 0.025], body);
  box(t, [W - 0.02, H - 0.1, 0.02], [cx, (y0 + y1) / 2, z0 + 0.06], IM.panel, false);
  if (!roofGlass) box(t, [W - 0.04, 0.03, D - 0.04], [cx, y1 - 0.055, cz], IM.liner, false);
  for (const x of [x0 + P / 2, x1 - P / 2]) for (const z of [z0 + P / 2, z1 - P / 2]) box(t, [P, H, P], [x, (y0 + y1) / 2, z], frame);
  box(t, [P, H, P], [door > 0 ? x1 - P / 2 : x0 + P / 2, (y0 + y1) / 2, cz - 0.05], frame);
  const sh = sill - y0;
  box(t, [W, sh, 0.04], [cx, y0 + sh / 2, z1 - 0.02], body);
  for (const x of [x0 + 0.02, x1 - 0.02]) box(t, [0.04, sh, D], [x, y0 + sh / 2, cz], body);
  const gh = y1 - sill - 0.06, gy = sill + gh / 2;
  box(t, [W - 2 * P, gh, 0.012], [cx, gy, z1 - 0.02], MAT.glass, false);
  for (const x of [x0 + 0.02, x1 - 0.02]) box(t, [0.012, gh, D - 2 * P], [x, gy, cz], MAT.glass, false);
  box(t, [P, 0.05, D], [x0 + P / 2, sill, cz], frame, false); box(t, [P, 0.05, D], [x1 - P / 2, sill, cz], frame, false); box(t, [W, 0.05, P], [cx, sill, z1 - P / 2], frame, false);
  box(t, [0.03, 0.04, 0.14], [door > 0 ? x1 + 0.01 : x0 - 0.01, sill + 0.12, cz + 0.2], MAT.chrome, false);
  return { cx, cz };
}
/** Dvornik harakati */
export function runWipers(list, st, dt, speed = 2.6) {
  const on = rainNow() > 0.12;
  if (on || st.ph % (Math.PI * 2) > 0.05) st.ph += dt * speed * (on ? 1 : 1.4);
  if (!on && st.ph % (Math.PI * 2) < 0.08) st.ph = 0;
  const k = (1 - Math.cos(st.ph)) / 2;
  for (const w of list) w.arm.rotation.z = w.rest + w.dir * k * w.sweep;
}

/* ---------------- Umumiy ---------------- */
export class Vehicle {
  constructor(o) {
    Object.assign(this, { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, y: 0, vy: 0, ay: 0, pitch: 0, roll: 0, sink: 0, steer: 0, swing: 0, thr: 0, arm: 0, level: 0,
      halfL: 3, halfW: 1.1, circles: [], wheels: [], steerWheels: [], markPts: [], camH: 2.5, camD: 16, home: { x: 0, z: 0, yaw: 0 }, cabCam: [0, 2.5, 1] }, o);
    this.group = new THREE.Group(); scene.add(this.group);
    this._marks = null;
  }
  get vf() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); }
  blob(w, l) { const m = mesh(this.group, new THREE.PlaneGeometry(w, l), MAT.shadowBlob, [0, 0.05, 0], [-Math.PI / 2, 0, 0], false); m.receiveShadow = false; m.renderOrder = 1; }
  addWheel(wh, x, y, z, steer) { wh.outer.position.set(x, y, z); wh.base = new THREE.Vector3(x, y, z); this.group.add(wh.outer); this.wheels.push(wh); if (steer) this.steerWheels.push(wh); return wh; }
  setPose(x, z, yaw) {
    this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = 0; this.sink = 0; this.steer = 0; this.spd = 0; if (this.W) { this.W.fill(0); this.jack = 0; }
    this.y = terrainH(x, z); this.vy = 0; this.ay = 0; this._marks = null; this.place(1, true);
  }
  place(dt, snap) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx, yr = snap ? 1e9 : this.y;
    const cL = this.contactL || this.halfL;   // tayanch uzunligi (gusenitsa yerga tegadigan qism)
    const hf = terrainH(this.x + fx * cL, this.z + fz * cL, yr), hb = terrainH(this.x - fx * cL, this.z - fz * cL, yr);
    const cW = this.contactW || this.halfW;
    const hl = terrainH(this.x + lx * cW, this.z + lz * cW, yr), hr = terrainH(this.x - lx * cW, this.z - lz * cW, yr);
    const tp = Math.atan2(hf - hb, 2 * cL), tr = Math.atan2(hl - hr, 2 * cW);
    const k = snap ? 1 : 1 - Math.exp(-10 * dt);
    this.pitch = lerp(this.pitch, tp, k); this.roll = lerp(this.roll, tr, k);
    const ty = Math.max((hf + hb + hl + hr) / 4, terrainH(this.x, this.z, yr) - 0.3);
    const ny = snap ? ty : lerp(this.y, ty, 1 - Math.exp(-16 * dt));
    if (!snap && dt > 0) { const vy = (ny - this.y) / dt; this.ay = lerp(this.ay, (vy - this.vy) / dt, 0.35); this.vy = vy; }
    this.y = ny;
    const lev = this.level;
    this.group.position.set(this.x, this.y - this.sink * 0.65 + lev * 0.18, this.z);
    this.group.rotation.set(-this.pitch * (1 - lev * 0.9), this.yaw, this.roll * (1 - lev * 0.9), 'YXZ');
    if (this.spr) this.springs(dt, snap); else this.heft(dt, snap);
    if (this.wheels.length && dt > 0) this.suspend(dt);
  }
  /** Ressorlar: yuk kuzovni cho'ktiradi (orqasi ko'proq), tormozda burni tushadi, burilishda tashqariga og'adi, notekisda tebranadi */
  springs(dt, snap) {
    const s = this.spr, r = this.lastR, L = Math.min(1.5, this.loadT() / this.cap()), vf = this.vf; this.accL = snap ? 0 : lerp(this.accL || 0, clamp((vf - (s.vf ?? vf)) / Math.max(dt, 1e-3), -8, 8), 1 - Math.exp(-9 * dt)); s.vf = vf;
    const T = [-s.drop * L, s.squat * L + this.accL * s.dive, clamp(r.vf * r.yawRate, -7, 7) * s.lean];
    if (snap) { for (let i = 0; i < 3; i++) { s.q[i] = T[i]; s.v[i] = 0; } s.v[0] = 0; }
    else { const w = s.w / Math.sqrt(1 + 0.5 * L), n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; s.v[0] -= clamp(this.ay, -25, 25) * dt * 0.22; for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) { s.v[i] += ((T[i] - s.q[i]) * w * w - s.v[i] * 2 * 0.3 * w) * h; s.q[i] += s.v[i] * h; } }
    s.q[0] = clamp(s.q[0], -0.2, 0.12); s.q[1] = clamp(s.q[1], -0.08, 0.08); s.q[2] = clamp(s.q[2], -0.09, 0.09);
    this.group.position.y += s.q[0]; this.group.rotation.x -= s.q[1]; this.group.rotation.z += s.q[2];
  }
  /** Og'irlik: ressorsiz texnika (gusenitsali, yuklagich, kran…) ham massasi bilan tebranadi: qo'zg'alganda burni ko'tariladi, to'xtaganda sho'ng'iydi,
   *  burilishda og'adi, do'nglikda cho'kadi. rkT — tashqi kuch (cho'mich yerga tiralishi, yuk), kick — zarb */
  heft(dt, snap) {
    const s = this.rk || (this.rk = { q: [0, 0, 0], v: [0, 0, 0], vf: this.vf, yw: this.yaw, a: 0, w: 0, t: 0, T: [0, 0, 0] }), wh = this.wheels.length > 0, vf = this.vf;
    if (snap || !(dt > 0)) { s.q.fill(0); s.v.fill(0); s.vf = vf; s.yw = this.yaw; s.a = s.w = 0; return; }
    let dy = this.yaw - s.yw; if (Math.abs(dy) > 1) dy = 0; s.a = lerp(s.a, clamp((vf - s.vf) / Math.max(dt, 1e-3), -7, 7), 1 - Math.exp(-14 * dt)); s.w = lerp(s.w, dy / Math.max(dt, 1e-3), 1 - Math.exp(-8 * dt)); s.vf = vf; s.yw = this.yaw; s.t += dt;
    const w = wh ? 9.5 : 13, z = wh ? 0.17 : 0.24, T = [s.T[0], s.a * (wh ? 0.0075 : 0.0085) + s.T[1], clamp(vf * s.w, -5, 5) * 0.007 + s.T[2]], n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    s.v[0] -= clamp(this.ay, -25, 25) * dt * (wh ? 0.16 : 0.1); for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) { s.v[i] += ((T[i] - s.q[i]) * w * w - s.v[i] * 2 * z * w) * h; s.q[i] += s.v[i] * h; }
    s.q[0] = clamp(s.q[0], -0.09, 0.07); s.q[1] = clamp(s.q[1], -0.07, 0.09); s.q[2] = clamp(s.q[2], -0.05, 0.05); const e = this.inp ? 0.0009 * (1 + (this.thr || 0) + 2 * (this.lug || 0)) : 0;   // dvigatel titrashi
    this.group.position.y += s.q[0] + Math.sin(s.t * 71) * e; this.group.rotation.x -= s.q[1]; this.group.rotation.z += s.q[2] + Math.sin(s.t * 53) * e * 0.35;
  }
  kick(y, p, r = 0) { const s = this.rk || this.spr; if (s) { s.v[0] += y; s.v[1] += p; s.v[2] += r; } }
  /** Gidravlik harakat: tezlik nishonga yumshoq yetadi (og'ir yukda sekinroq), to'xtaganda qoldiq tezlik so'nadi. O'zgarishni qaytaradi */
  servo(k, want, dt, up = 5, dn = 8) { const S = this.sv || (this.sv = {}), o = S[k] || 0; let v = o + (want - o) * (1 - Math.exp(-(Math.abs(want) < Math.abs(o) ? dn : up) * dt)); if (!want && Math.abs(v) < 0.003) v = 0; S[k] = v; return v - o; }
  suspend(dt) {
    this.group.updateMatrixWorld(true);
    const k = 1 - Math.exp(-20 * dt);
    for (const w of this.wheels) {
      tA.copy(w.base); this.group.localToWorld(tA);
      tA.y = terrainH(tA.x, tA.z) - this.sink * 0.65; this.group.worldToLocal(tA);
      const ty = clamp(tA.y + w.r, w.base.y - 0.28, w.base.y + 0.22);
      w.outer.position.y = lerp(w.outer.position.y, ty, k);
    }
  }
  /** dist — yurgan yo'l, slip — shu vaqtda yetakchi g'ildiraklar joyida qo'shimcha aylangan yo'l */
  spinWheels(dist, slip = 0) {
    for (const w of this.wheels) w.spin.rotation.x += (dist + (this.allDrive === false && this.steerWheels.includes(w) ? 0 : slip)) / w.r;
    for (const w of this.steerWheels) w.outer.rotation.y = this.steer;
  }
  /** Tashqi kuch (tros, itarish) bilan surilganda g'ildirak va zanjir ham shu yo'lga aylanadi */
  shift(dx, dz, dt) {
    this.x += dx; this.z += dz; const mv = Math.hypot(dx, dz), f = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw);
    if (this.drumR) this.drum.rotation.x += f / this.drumR; if (this.wheels.length) this.spinWheels(f); else if (this.beltMats) for (const m of this.beltMats) { const d = f / 0.22 / (this.S || 1); m.map.offset.x += d; m.normalMap.offset.x += d; }
    this.towSpd = Math.max(this.towSpd || 0, mv / Math.max(dt, 1e-3)); if (this.sink > 0.5) this.wasStuck = true; this.sink = Math.max(0, this.sink - mv * 0.22);
  }
  trackMarks() {
    if (!this.markPts.length) return;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;
    if (!this._marks) this._marks = this.markPts.map(() => null);
    if (!this._fm) this._fm = this.markPts.map(() => [1e9, 0, 0]);
    this.markPts.forEach((m, i) => {
      const x = this.x + lx * m.x + fx * m.z, z = this.z + lz * m.x + fz * m.z;
      { const q = this._fm[i], e = Math.hypot(x - q[0], z - q[1]); if (e > 0.16) { if (e < 2) { const k = land.idx(x, z); if (!land.K[k]) { const u = land.U[k], wt = land.wetAt ? land.wetAt(x, z) : 0; tread(q[0], q[1], x, z, Math.min(m.w, 0.95), (u ? 20 + 26 * (1 - land.P[k] / 255) : 9) + 26 * Math.min(1, wt) + (land.E && land.snowAt(x, z) > 0.03 ? 34 : 0), q[2], this.markPts.length === 2 && m.z === 0, 120 + 120 * Math.min(1, wt)); } q[2] += e; } q[0] = x; q[1] = z; } }
      const last = this._marks[i];
      if (!last) { this._marks[i] = [x, z]; return; }
      const d = Math.hypot(x - last[0], z - last[1]);
      if (d < 0.7) return;
      if (d < 3) {
        const s = surface(x, z), y = terrainH(x, z);
        const onPad = (s.pad.dp > 0.5 || s.hard) && !s.sand;
        if (land.E) land.pressSnow(x, z, m.w * 0.5 + 0.12); if (!s.hard) land.press(x, z, m.w * 0.55 + 0.15, this.markPts.length > 2 ? 0.55 : 0.9);
        if (!s.hard && !s.road) { const q = land.rut(x, z, fx, fz, Math.min(m.w, 0.8), this.markPts.length > 2 ? 1 : 0.7); if (q > 0.004 && s.mud > 0.25) for (let i = 0; i < 4; i++) { const sd = Math.random() < 0.5 ? -1 : 1; emit(x + lx * sd * m.w * 0.6, y + 0.05, z + lz * sd * m.w * 0.6, lx * sd * (0.5 + Math.random()), 0.7 + Math.random(), lz * sd * (0.5 + Math.random()), COL.mud, 0.8, 1); } }
        if (!onPad && y > -2.3) addMark(last[0], last[1], x, z, m.w, s.mud > 0.4 ? 0.9 : s.sand ? 1.7 : s.road ? 1.4 : 1.2);
      }
      this._marks[i] = [x, z];
    });
  }
  splash(vf, s) {
    if (Math.abs(vf) < 1.5) return;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const wet = s.mud > 0.3 || s.rain > 0.3, inWater = this.y < -2.25, spd = Math.abs(vf);
    if (!wet) {
      if (!s.hard && (s.road || s.sand || s.dirt || s.pad.q > 0.5) && Math.random() < spd / 14) {
        const sd = Math.random() < 0.5 ? -1 : 1;
        puff(this.x - fx * this.halfL + fz * sd * this.halfW, this.y + 0.4, this.z - fz * this.halfL - fx * sd * this.halfW, -fx * spd * 0.15 + (Math.random() - 0.5), 0.6 + Math.random() * 0.6, -fz * spd * 0.15 + (Math.random() - 0.5), COL.dust, 2.5, -0.02);
      }
      return;
    }
    if (Math.random() > Math.min(1, spd / 8)) return;
    for (const sd of [-1, 1]) {
      const x = this.x - fx * this.halfL * 0.8 + fz * sd * this.halfW, z = this.z - fz * this.halfL * 0.8 - fx * sd * this.halfW;
      for (let i = 0; i < 2; i++) emit(x, this.y + 0.25, z, -fx * vf * 0.25 + fz * sd * 1.5 + (Math.random() - 0.5), 2 + Math.random() * 2.5, -fz * vf * 0.25 - fx * sd * 1.5 + (Math.random() - 0.5), inWater ? COL.water : COL.mud, 1.2, 1);
    }
  }
}

/** Soy suviga kirgan texnika: chuqurlikka qarab sekinlashadi va botadi; ~1 m dan chuqurda qolib ketadi (tros bilan tortish kerak).
 *  Qaytaradi: tezlik ko'paytuvchisi (1 — suv yo'q) */
export function waterDrag(v, s, dt, towed) {
  const w = s.water || 0; v.water = w;
  if (w < 0.18) return 1;
  const deep = clamp((w - 0.35) / 0.7, 0, 1);
  if (!towed) v.sink = Math.min(1, v.sink + dt * 0.45 * deep);
  const sp = Math.hypot(v.vx || 0, v.vz || 0), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  if ((sp > 0.3 || v.thr > 0.3) && Math.random() < 0.7) for (const sd of [-1, 1]) {
    const x = v.x + fx * v.halfL * 0.9 + fz * sd * v.halfW, z = v.z + fz * v.halfL * 0.9 - fx * sd * v.halfW;
    emit(x, waterLevel(x, z) + 0.05, z, fz * sd * (1 + sp) + fx * sp * 0.6 + (Math.random() - 0.5), 1.2 + Math.random() * 2 + v.thr, -fx * sd * (1 + sp) + fz * sp * 0.6 + (Math.random() - 0.5), COL.water, 1.1, 1);
  }
  return towed ? 1 : 1 - 0.94 * deep;
}
/** Joyida aylanish 0…1: botqoq yoki suvga botgan, yoki to'siqqa tiralib turgan texnika gaz bersa — g'ildirak (zanjir) aylanaveradi */
export function bogSlip(v, dt, thr, sp, s, wMul) {
  const on = Math.abs(thr) > 0.15, av = Math.abs(sp); v.stall = on && av < 0.3 ? (v.stall || 0) + dt : 0;
  const want = on ? Math.max(v.stall > 0.35 ? (s.hard || s.road ? 0.12 : 0.65) : 0, clamp((v.sink - 0.35) / 0.45, 0, 1) * (s.mud > 0.05 || wMul < 1 ? 1 : 0), 0.9 * (1 - wMul)) * clamp(1.15 - av / 3, 0, 1) * Math.abs(thr) : 0;
  return v.bog = lerp(v.bog || 0, want, 1 - Math.exp(-(want > (v.bog || 0) ? 3.5 : 7) * dt));
}
export function driveWheeled(v, dt, inp, P) {
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), lx = fz, lz = -fx;
  let vf = v.vx * fx + v.vz * fz, vl = v.vx * lx + v.vz * lz;
  const s = surface(v.x, v.z);
  const thr = inp ? inp.y : 0, st = inp ? inp.x : 0, brake = inp ? inp.brake : true;
  v.thr = Math.abs(thr);
  const hf = terrainH(v.x + fx * v.halfL, v.z + fz * v.halfL), hb = terrainH(v.x - fx * v.halfL, v.z - fz * v.halfL);
  // Haqiqiy tortish: F = quvvat / tezlik, lekin shinalar yerga tishlashgan kuchdan oshmaydi; a = F / massa
  let acc = 0; const lock = v.lock ? 1 : 0, mu = (s.sand ? 0.5 : 0.74) * (1 - 0.52 * s.mud) * (1 - 0.3 * s.rain) * (1 - 0.42 * (s.snow || 0)) * (1 + 0.1 * P.tire) * (1 + 0.35 * lock * s.mud), av = Math.abs(vf);
  const share = lock ? 1 : P.drive ?? 0.75, trac = mu * 9.8 * share, stop = Math.min(5.6, mu * 9.8 * 0.8); v.wslip = 0;
  if (thr && P.canDrive) {
    if (thr * vf < -0.3) acc = thr * stop;
    else { const lim = P.vmax * (thr < 0 ? 0.32 : 1) * (v.bedA > 0.25 ? 0.25 : 1), up = Math.max(0, 9.8 * Math.sin(Math.atan2(hf - hb, 2 * v.halfL)) * Math.sign(thr)), lr = Math.pow((P.m0 ?? P.mass) / P.mass, 0.7), want = Math.min(2.3 * lr + up + (s.mud > 0.2 ? 1 : 0), 6 * lr, P.kw * 0.8 / (P.mass * Math.max(av, 1))) * clamp((lim - av) / (lim * 0.12), 0, 1); v.wslip = Math.abs(thr) * clamp(want / trac - 1, 0, 1); acc = thr * Math.min(want, trac * (1 - 0.15 * v.wslip)); }
  }
  const wMul = waterDrag(v, s, dt, (v.towSpd || 0) > 0.2); acc *= wMul;
  // chuqur botgan: g'ildiraklar joyida aylanadi, loy sachraydi
  if (v.sink > 0.88 && s.mud > 0.3 && !s.road) { acc *= 0.3; if (thr && Math.random() < 0.6) for (const sd of [-1, 1]) emit(v.x - fx * v.halfL * 0.6 + lx * sd * v.halfW, v.y + 0.1, v.z - fz * v.halfL * 0.6 + lz * sd * v.halfW, -fx * thr * 3 + (Math.random() - 0.5), 2 + Math.random() * 2.5, -fz * thr * 3 + (Math.random() - 0.5), COL.mud, 1.2, 1); }
  acc -= 9.8 * Math.sin(Math.atan2(hf - hb, 2 * v.halfL));
  acc -= 0.0032 / P.mass * 9 * vf * av * 0.12;
  vf += acc * dt;
  const mudRes = s.mud * (0.42 + 2.4 * v.sink) * P.mudLoad / (1 + 0.4 * P.tire) * (1 - 0.25 * lock);
  const fric = 9.8 * (s.hard || s.road ? 0.012 : 0.028) + mudRes + (brake ? stop : 0) + (thr ? 0 : 0.4) + (s.sand ? 0.6 : 0) + 3 * (1 - wMul);
  const dv = fric * dt; vf = Math.abs(vf) <= dv ? 0 : vf - Math.sign(vf) * dv;
  const grip = 9 * (1 - 0.62 * s.rain) * (1 - 0.6 * (s.snow || 0)) * (1 - 0.45 * s.mud) * (1 + 0.15 * P.tire);
  vl *= Math.exp(-grip * dt);
  const maxS = 0.6 / (1 + Math.abs(vf) * 0.06);
  v.steer = lerp(v.steer, -st * maxS, 1 - Math.exp(-5 * dt));
  const yawRate = vf / P.wb * Math.tan(v.steer) * (1 - 0.35 * lock);
  v.yaw += yawRate * dt;
  v.vx = fx * vf + lx * vl; v.vz = fz * vf + lz * vl;
  v.x += v.vx * dt; v.z += v.vz * dt;
  const towed = (v.towSpd || 0) > 0.2; v.towSpd = 0;
  if (s.mud > 0.05) v.sink = clamp(v.sink + dt * ((towed ? 0 : 1) * s.mud * (0.05 + 0.16 * P.loadRatio) * (s.road ? 0.5 : 1.8) * (1 + v.wslip) * (1 - 0.4 * lock) - Math.abs(vf) * 0.05), 0, 1); // yo'ldan tashqari botqoq ikki baravar yopishqoq
  else v.sink = Math.max(0, v.sink - dt * 0.6);
  v.allDrive = (P.drive ?? 0.75) > 0.95 || !!lock; const bog = P.canDrive ? bogSlip(v, dt, thr, vf, s, wMul) : 0; v.wslip = Math.max(v.wslip, bog);
  v.spinWheels(vf * dt, brake ? 0 : Math.sign(thr) * v.wslip * 5.5 * dt); if (v.wslip > 0.15 && !s.hard && Math.random() < 0.5) for (const sd of [-1, 1]) emit(v.x - fx * v.halfL * 0.7 + lx * sd * v.halfW, v.y + 0.1, v.z - fz * v.halfL * 0.7 + lz * sd * v.halfW, -fx * thr * 2.5 + Math.random() - 0.5, 1 + Math.random() * 2, -fz * thr * 2.5 + Math.random() - 0.5, s.mud > 0.3 ? COL.mud : COL.dust, 1, 1); v.splash(vf, s); v.trackMarks();
  return { vf, s, yawRate };
}

/** KamAZ-65115 kabinasi: tashqi qobiq + salon. dz — bo'ylama siljish */
export function kamazCab(parent, dz, O) {
  const g = new THREE.Group(); g.position.z = dz; parent.add(g);
  const cabOut = [[1.72, 1.22], [4.02, 1.22], [4.1, 1.55], [4.08, 2.3], [3.86, 3.12], [3.6, 3.3], [1.72, 3.3]];
  const winF = [[2.82, 2.2], [3.6, 2.2], [3.99, 2.34], [3.79, 3.08], [2.82, 3.08]], winR = [[2.02, 2.42], [2.5, 2.42], [2.5, 3.06], [2.02, 3.06]];
  const K = MAT.black, SD = MAT.steelDark, sideG = holedPanel(cabOut, [winF, winR], 0.07);
  for (const sd of [-1, 1]) mesh(g, sideG, O, [sd * 1.16, 0, 0]);
  // old panel: yumaloq, pastga qarab biroz oldinga chiqqan
  mesh(g, sideProfile([...curve([[3.98, 1.2], [4.13, 1.26], [4.19, 1.6], [4.16, 2.0], [4.1, 2.2]], 12), [3.98, 2.2]], 2.3, 0.05), O);
  for (const sd of [-1, 1]) {
    cyl(g, 0.1, 0.1, 1.1, [sd * 1.1, 1.78, 4.03], O, [0, 0, 0], 14);
    mesh(g, sideProfile([[3.98, 1.42], [4.2, 1.44], [4.22, 1.62], [4.17, 2.14], [4.0, 2.14]], 0.09, 0.02), K, [sd * 1.17, 0, 0]);       // burchak havo yo'naltirgichi
  }
  // tom: yumshoq qirrali, oldi pastga egilgan
  mesh(g, sideProfile([[1.72, 3.18], [1.72, 3.36], [1.8, 3.41], [3.0, 3.44], [3.5, 3.4], [3.84, 3.2], [3.86, 3.1], [3.7, 3.16]], 2.36, 0.05), O);
  for (const z of [2.1, 2.55, 3.0]) rbox(g, [1.7, 0.03, 0.1], [0, 3.445, z], O, 0.012, false);
  box(g, [2.36, 2.08, 0.08], [0, 2.26, 1.76], O);
  for (let i = 0; i < 4; i++) rbox(g, [2.1, 0.07, 0.05], [0, 1.5 + i * 0.36, 1.71], O, 0.02, false);
  rbox(g, [0.9, 0.42, 0.02], [0, 2.86, 1.705], K, 0.008, false);
  for (const sd of [-1, 1]) strut(g, sd * 1.1, [4.1, 2.16], [3.86, 3.12], 0.12, 0.1, O);
  const ws = box(g, [2.14, 0.98, 0.02], [0, 2.645, 3.99], MAT.glass, false); ws.rotation.x = -0.245;
  for (const y of [2.18, 3.1]) box(g, [2.14, 0.05, 0.06], [0, y, y < 3 ? 4.11 : 3.88], K, false);
  rbox(g, [2.0, 0.07, 0.05], [0, 2.09, 4.15], K, 0.015, false);                                                             // wiper tagidagi qora chiziq
  mesh(g, sideProfile([[3.76, 3.26], [4.12, 3.2], [4.2, 3.05], [4.17, 3.03], [4.08, 3.15], [3.78, 3.2]], 2.3, 0.01), MAT.plastic);        // quyosh to'sgich
  for (const sx of [-0.95, -0.45, 0, 0.45, 0.95]) { rbox(g, [0.13, 0.055, 0.1], [sx, 3.42, 3.52], MAT.amber, 0.02, false); }
  for (const sx of [-0.68, -0.52]) { const h = cyl(g, 0.055, 0.02, 0.5, [sx, 3.52, 3.1], MAT.chrome, [Math.PI / 2, 0, 0], 14, false); h.castShadow = true; }   // havo signali
  // panjara: ramka ichida chuqurlashgan qiya plankalar
  rbox(g, [1.96, 0.62, 0.07], [0, 1.72, 4.215], K, 0.03, false); rbox(g, [1.7, 0.035, 0.05], [0, 1.72, 4.265], MAT.alu, 0.01, false);
  for (let i = 0; i < 6; i++) { const l = box(g, [1.66, 0.045, 0.035], [0, 1.49 + i * 0.092, 4.255], SD, false); l.rotation.x = -0.5; }
  // bamper: po'lat, ichiga botgan yumaloq faralar
  mesh(g, sideProfile([[3.92, 0.74], [4.24, 0.7], [4.38, 0.84], [4.38, 1.14], [4.28, 1.23], [3.92, 1.23]], 2.52, 0.04), SD);
  mesh(g, sideProfile([[3.7, 0.72], [4.2, 0.66], [4.2, 0.72], [3.7, 0.8]], 1.5, 0.01), K);
  rbox(g, [1.24, 0.27, 0.05], [0, 1.0, 4.405], O, 0.02, false); rbox(g, [0.56, 0.13, 0.02], [0, 1.0, 4.435], MAT.white, 0.005, false); rbox(g, [1.1, 0.03, 0.12], [0, 1.24, 4.26], K, 0.01, false);
  for (const sx of [-0.5, 0.5]) { box(g, [0.1, 0.16, 0.08], [sx, 0.82, 4.4], K, false); mesh(g, new THREE.TorusGeometry(0.07, 0.022, 8, 16), MAT.red, [sx, 0.76, 4.45], [0, Math.PI / 2, 0]); }
  for (const sd of [-1, 1]) {
    rbox(g, [0.56, 0.27, 0.05], [sd * 0.93, 1.0, 4.385], K, 0.03, false);
    rbox(g, [0.5, 0.21, 0.03], [sd * 0.93, 1.0, 4.4], MAT.chrome, 0.02, false);
    for (const [lx, w] of [[1.05, 0.2], [0.8, 0.2]]) { rbox(g, [w, 0.15, 0.03], [sd * lx, 1.02, 4.412], MAT.lamp, 0.02, false); } rbox(g, [0.46, 0.035, 0.03], [sd * 0.93, 0.915, 4.412], MAT.amber, 0.01, false);
    cyl(g, 0.06, 0.06, 0.03, [sd * 0.55, 0.8, 4.36], MAT.lamp, [Math.PI / 2, 0, 0], 18, false);
    rbox(g, [0.03, 0.3, 0.75], [sd * 1.265, 1.0, 3.98], SD, 0.012, false); rbox(g, [0.02, 0.06, 0.12], [sd * 1.285, 1.08, 4.1], MAT.amber, 0.008, false);
    lamp(g, MAT.amber, [0.2, 0.07, 0.03], [sd * 1.02, 1.36, 4.17]);
    const X = sd * 1.2;
    mesh(g, holedPanel(winF, [], 0.012, 0), MAT.glass, [sd * 1.155, 0, 0], [0, 0, 0], false);
    box(g, [0.012, 0.64, 0.48], [sd * 1.155, 2.74, 2.26], MAT.glass, false);
    for (const [w, h, y, z] of [[1.95, 0, 2.24, 2.6], [1.95, 0, 2.24, 3.98]]) box(g, [0.012, w - 0.1, 0.018], [X, y, z], K, false);
    box(g, [0.012, 0.018, 1.38], [X, 1.33, 3.29], K, false); box(g, [0.014, 0.04, 2.24], [X, 2.14, 2.88], K, false); rbox(g, [0.05, 0.035, 1.25], [X + sd * 0.02, 3.12, 3.25], K, 0.012, false); rbox(g, [0.03, 0.09, 1.9], [X, 1.62, 2.98], O, 0.012, false);
    rbox(g, [0.03, 0.09, 0.24], [X + sd * 0.004, 2.02, 2.8], K, 0.01, false); rbox(g, [0.03, 0.03, 0.19], [X + sd * 0.02, 2.03, 2.8], MAT.chrome, 0.01, false);
    pipe(g, [[X, 1.55, 2.5], [X + sd * 0.06, 1.6, 2.5], [X + sd * 0.06, 2.5, 2.5], [X, 2.55, 2.5]], 0.016, K);                            // tutqich
    // ko'zgular: quvurli kronshteyn, ikki ko'zgu
    pipe(g, [[sd * 1.18, 3.02, 3.72], [sd * 1.56, 3.04, 3.84], [sd * 1.56, 2.34, 3.84], [sd * 1.18, 2.38, 3.86]], 0.017, K);
    rbox(g, [0.25, 0.44, 0.09], [sd * 1.56, 2.82, 3.86], MAT.plastic, 0.035); box(g, [0.21, 0.38, 0.01], [sd * 1.56, 2.82, 3.812], MAT.mirror, false);
    rbox(g, [0.25, 0.2, 0.09], [sd * 1.56, 2.46, 3.86], MAT.plastic, 0.03); box(g, [0.21, 0.15, 0.01], [sd * 1.56, 2.46, 3.812], MAT.mirror, false);
    // qanot va ichiga botgan zinapoya
    arch(g, 0.79, 0.56, [sd * 1.0, 0.56, 2.85], MAT.plastic, 0.1, Math.PI - 0.2, 0.06);
    rbox(g, [0.5, 0.52, 0.42], [sd * 0.98, 0.98, 3.76], K, 0.04); for (const y of [0.86, 1.12]) box(g, [0.06, 0.03, 0.34], [sd * 1.23, y, 3.76], MAT.steel, false);
    rbox(g, [0.56, 0.08, 1.9], [sd * 1.0, 1.32, 2.95], O, 0.03);
  }
  // havo olish quvuri (kabina orqasida) va kabina gidroko'targichi
  rbox(g, [0.24, 1.7, 0.26], [1.02, 2.5, 1.54], K, 0.05); rbox(g, [0.34, 0.36, 0.34], [1.02, 3.44, 1.54], K, 0.06); for (let i = 0; i < 4; i++) box(g, [0.36, 0.02, 0.26], [1.02, 3.33 + i * 0.07, 1.54], SD, false);
  hose(g, [[0.3, 1.5, 1.7], [0.34, 1.36, 1.45], [0.3, 1.2, 1.2]], 0.025, MAT.red); hose(g, [[0.2, 1.5, 1.7], [0.22, 1.32, 1.45], [0.18, 1.2, 1.2]], 0.025, MAT.blue);
  const ck = truckInterior(g, wiper);
  freeze(g);
  return { g, ck };
}
/** Shassi tafsilotlari: ressorlar, ko'priklar, kardan val */
export function chassisDetail(g, front, rear) {
  for (const z of front) {
    cyl(g, 0.09, 0.09, 1.7, [0, 0.56, z], MAT.chassis, [0, 0, Math.PI / 2], 10, false);
    for (const sx of [-0.5, 0.5]) for (let i = 0; i < 5; i++) box(g, [0.09, 0.035, 1.3 - i * 0.2], [sx, 0.72 + i * 0.038, z], MAT.chassis, false);
  }
  for (const z of rear) {
    cyl(g, 0.13, 0.13, 1.6, [0, 0.56, z], MAT.chassis, [0, 0, Math.PI / 2], 12, false);
    mesh(g, new THREE.SphereGeometry(0.27, 14, 10), MAT.chassis, [0, 0.56, z], [0, 0, 0], false).scale.set(1, 1, 0.8);
  }
  if (rear.length === 2) {
    const zc = (rear[0] + rear[1]) / 2, L = Math.abs(rear[0] - rear[1]) + 0.3;
    for (const sx of [-0.5, 0.5]) { for (let i = 0; i < 6; i++) box(g, [0.1, 0.04, L - i * 0.18], [sx, 0.76 - i * 0.042, zc], MAT.chassis, false); cyl(g, 0.12, 0.12, 0.2, [sx, 0.78, zc], MAT.steelDark, [0, 0, Math.PI / 2], 12, false); }
  }
  cyl(g, 0.055, 0.055, Math.abs(front[front.length - 1] - rear[0]) - 0.6, [0, 0.62, (front[front.length - 1] + rear[0]) / 2 - 0.3], MAT.steelDark, [Math.PI / 2, 0, 0], 8, false);
}
/* ======================= KAMAZ ======================= */
export class Kamaz extends Vehicle {
  constructor() {
    super({ name: 'Kamaz', icon: '🚛', halfL: 3.5, halfW: 1.1, camH: 2.8, camD: 15, cabCam: [0.55, 2.85, 3.35],
      circles: [{ z: -3, r: 1.35 }, { z: -1, r: 1.35 }, { z: 1, r: 1.35 }, { z: 3, r: 1.35 }],
      markPts: [{ x: 1.03, z: 2.85, w: 0.4 }, { x: -1.03, z: 2.85, w: 0.4 }, { x: 0.93, z: -2.4, w: 0.65 }, { x: -0.93, z: -2.4, w: 0.65 }] });
    this.sand = 0; this.fuel = 100; this.bedA = 0; this.stoneShake = 0; this.lastR = { vf: 0, yawRate: 0, s: { mud: 0, rain: 0 } };
    const g = this.group, O = MAT.orange;
    this.blob(3.6, 9.4);
    // rama
    for (const sx of [-0.46, 0.46]) box(g, [0.14, 0.32, 8.5], [sx, 0.98, -0.4], MAT.chassis);
    for (let z = -4.2; z < 4; z += 1.3) box(g, [0.95, 0.1, 0.12], [0, 0.95, z], MAT.chassis, false);
    // kabina (alohida guruh — kranda ham ishlatiladi)
    const cab = kamazCab(g, 0, O); this.ck = cab.ck;
    for (const sd of [-1, 1]) {
      for (const z of [-1.75, -3.1]) arch(g, 0.74, 0.66, [sd * 0.95, 0.58, z], MAT.plastic, z < -2 ? 0.75 : 0.25, z < -2 ? Math.PI - 0.1 : Math.PI - 0.75);
      box(g, [0.62, 0.42, 0.025], [sd * 0.98, 0.6, -3.9], MAT.black); box(g, [0.5, 0.05, 0.01], [sd * 0.98, 0.72, -3.915], MAT.white, false);
      rbox(g, [0.56, 0.2, 0.08], [sd * 0.92, 1.12, -4.62], MAT.black, 0.03, false);
      for (const [lx, m] of [[1.1, MAT.redLamp], [0.92, MAT.amber], [0.75, MAT.redLamp]]) cyl(g, 0.065, 0.065, 0.02, [sd * lx, 1.12, -4.67], m, [Math.PI / 2, 0, 0], 16, false);
      // yon himoya reykalari
      for (const y of [0.72, 0.98]) rbox(g, [0.04, 0.09, 1.0], [sd * 1.16, y, -0.42], MAT.alu, 0.012); for (const z of [-0.8, -0.05]) box(g, [0.5, 0.05, 0.05], [sd * 0.92, 0.85, z], MAT.steelDark, false);
    }
    hazard(g, 2.3, 0.12, [0, 0.74, -4.64], 10); rbox(g, [2.36, 0.16, 0.12], [0, 0.74, -4.57], MAT.steelDark, 0.03); for (const sx of [-0.7, 0.7]) box(g, [0.1, 0.35, 0.1], [sx, 0.9, -4.5], MAT.steelDark, false);
    rbox(g, [0.56, 0.13, 0.02], [0, 1.0, -4.67], MAT.white, 0.005, false);
    chassisDetail(g, [2.85], [-1.75, -3.1]);
    // yoqilg'i baki, akkumulyator, havo ballonlari, glushitel
    cyl(g, 0.34, 0.34, 1.25, [1.02, 0.98, 0.9], MAT.alu, [Math.PI / 2, 0, 0], 20);
    for (const z of [0.5, 1.3]) cyl(g, 0.355, 0.355, 0.05, [1.02, 0.98, z], MAT.black, [Math.PI / 2, 0, 0], 20, false);
    rbox(g, [0.5, 0.48, 0.85], [-1.0, 0.98, 0.95], MAT.black, 0.04);
    cyl(g, 0.14, 0.14, 0.9, [-0.78, 0.8, -0.6], MAT.steel, [Math.PI / 2, 0, 0], 12); cyl(g, 0.14, 0.14, 0.9, [0.78, 0.8, -0.6], MAT.steel, [Math.PI / 2, 0, 0], 12);
    cyl(g, 0.085, 0.085, 2.5, [-1.04, 2.6, 1.55], MAT.steelDark, [0, 0, 0], 12);
    cyl(g, 0.12, 0.12, 0.95, [-1.04, 2.25, 1.55], MAT.chrome, [0, 0, 0], 14);
    cyl(g, 0.1, 0.09, 0.08, [-1.04, 3.88, 1.55], MAT.black, [0.4, 0, 0], 10, false);
    this.exhaust = anchor(g, [-1.04, 3.92, 1.55]);
    const spare = mesh(g, makeTire(0.56, 0.42), MAT.rubber, [0, 2.0, 1.35], [0, Math.PI / 2, 0]);
    spare.castShadow = true;
    freeze(g);
    // kuzov
    const bed = this.bed = new THREE.Group(); bed.position.set(0, 1.45, -3.85); g.add(bed);
    rbox(bed, [2.5, 0.16, 4.46], [0, 0.08, 2.2], MAT.bed, 0.03);
    for (const sx of [-0.5, 0.5]) box(bed, [0.18, 0.26, 4.4], [sx, -0.1, 2.2], MAT.steelDark);
    for (let i = 0; i < 7; i++) box(bed, [2.3, 0.1, 0.09], [0, -0.03, 0.25 + i * 0.66], MAT.steelDark, false);
    for (const sd of [-1, 1]) {
      mesh(bed, sideProfile([[-0.03, 0.1], [-0.03, 1.36], [4.43, 1.36], [4.43, 0.1]], 0.07, 0.01), MAT.bed, [sd * 1.21, 0, 0]);
      rbox(bed, [0.17, 0.14, 4.56], [sd * 1.25, 1.42, 2.2], MAT.bed, 0.045); rbox(bed, [0.13, 0.14, 4.5], [sd * 1.27, 0.12, 2.2], MAT.bed, 0.04);
      for (let i = 0; i < 7; i++) { const r = mesh(bed, sideProfile([[-0.06, 0.12], [-0.045, 1.38], [0.045, 1.38], [0.06, 0.12]], 0.09, 0.015), MAT.bed, [sd * 1.285, 0, 0.2 + i * 0.67]); r.castShadow = false; }
      rbox(bed, [0.05, 0.1, 0.16], [sd * 1.34, 0.12, 0.06], MAT.redLamp, 0.01, false); for (const z of [1.4, 3.0]) rbox(bed, [0.02, 0.06, 0.12], [sd * 1.345, 0.12, z], MAT.amber, 0.005, false);
      cyl(bed, 0.055, 0.055, 0.24, [sd * 1.14, 1.42, -0.04], MAT.steel, [0, 0, Math.PI / 2], 14, false); rbox(bed, [0.08, 0.3, 0.16], [sd * 1.22, 1.38, 0.02], MAT.bed, 0.02);
      hose(bed, [[sd * 0.3, 0.0, 4.45], [sd * 0.36, -0.12, 4.62], [sd * 0.3, -0.24, 4.4]], 0.022);
    }
    box(bed, [2.5, 1.66, 0.08], [0, 0.89, 4.42], MAT.bed);
    for (let i = 0; i < 6; i++) rbox(bed, [0.09, 1.56, 0.09], [-1.1 + i * 0.44, 0.88, 4.49], MAT.bed, 0.02, false); rbox(bed, [2.5, 0.12, 0.13], [0, 0.55, 4.5], MAT.bed, 0.03, false);
    // peshtoq: kabina tomon yengil ko'tarilgan
    mesh(bed, sideProfile([[4.36, 1.7], [4.36, 1.78], [5.0, 1.88], [5.4, 1.86], [5.4, 1.78], [5.0, 1.8]], 2.54, 0.012), MAT.bed); for (const sd of [-1, 0, 1]) mesh(bed, sideProfile([[4.4, 1.3], [4.4, 1.76], [5.34, 1.84]], 0.05, 0.008), MAT.bed, [sd * 1.18, 0, 0]);
    ladder(bed, [-0.75, 0.1, 4.62], [-0.75, 1.6, 4.62], 0.34, 5);
    const tg = this.tailgate = new THREE.Group(); tg.position.set(0, 1.36, -0.03); bed.add(tg);
    rbox(tg, [2.36, 1.22, 0.07], [0, -0.63, 0], MAT.bed, 0.02);
    for (const y of [-0.1, -0.62, -1.14]) rbox(tg, [2.34, 0.11, 0.09], [0, y, -0.06], MAT.bed, 0.025, false); for (let i = 0; i < 5; i++) rbox(tg, [0.09, 1.1, 0.07], [-1.08 + i * 0.54, -0.62, -0.05], MAT.bed, 0.02, false);
    freeze(bed);
    this.bedF = new SandField({ cx: 0, cz: 2.2, w: 2.32, d: 4.25, nx: 14, nz: 24, parent: bed, y0: 0.16, maxH: 1.75, hide: -0.07, uvScale: 0.6, wall: 1.2, lip: 1.2 }); this.gateA = this.gateV = 0;
    this.spr = { q: [0, 0, 0], v: [0, 0, 0], drop: 0.085, squat: 0.016, dive: 0.006, lean: 0.0085, w: 10 };
    // ko'taruvchi gidravlika
    this.dumpHyd = new Hyd(g, anchor(g, [0, 1.12, 0.95]), anchor(bed, [0, 0.0, 4.25]), 0.15, 0.1, 0.62);
    // g'ildiraklar
    for (const sd of [-1, 1]) {
      this.addWheel(heavyWheel(0.58, 0.36, { side: sd, rimMat: MAT.rim, nuts: 10 }), sd * 1.05, 0.58, 2.85, true);
      for (const z of [-1.75, -3.1]) this.addWheel(heavyWheel(0.58, 0.3, { side: sd, dual: true, rimMat: MAT.rim, nuts: 10 }), sd * 1.08, 0.58, z);
    }
    // faralar nuri
    this.head = new THREE.SpotLight(0xfff0d0, 0, 70, 0.55, 0.6, 1.2); this.head.position.set(0, 1.5, 4.2);
    this.head.target.position.set(0, 0.2, 22); g.add(this.head, this.head.target);
  }
  updateCockpit(dt) {
    const ck = this.ck;
    runWipers(ck.wipers, ck.wst, dt);
  }
  cabView() { return { frame: this.group, pos: [0.55, 2.86, 2.74], pitch: -0.23 }; }
  cap() { return 12 + 4 * G.state.up.body; }
  stones() { return G.blocks.filter(b => b.state === 'truck'); }
  loadT() { return this.sand + this.stones().reduce((s, b) => s + (b.t ?? STONE_T), 0) + (this.rockT || 0); }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const load = this.loadT(), cap = this.cap();
    this.bedF.maxH = 1.75 + 0.3 * G.state.up.body;
    this.lastR = driveWheeled(this, dt, inp, { kw: 235 + 45 * G.state.up.motor, vmax: 23, drive: 0.72, m0: 11, mass: 11 + load, wb: 5.2, tire: G.state.up.tire, mudLoad: 0.6 + load / cap, loadRatio: load / cap, canDrive: this.fuel > 0 });
    if (inp && inp.y) this.fuel = Math.max(0, this.fuel - Math.abs(inp.y) * dt * (0.25 + 0.02 * load));
    this.place(dt);
    this.tipBed(dt, inp, 0.42, 0.6, 0.9); this.bed.rotation.x = -this.bedA - this.bedB(dt);
    // orqa bort: qulfi kuzov ko'tarilganda ochiladi, o'z og'irligi bilan tik osiladi, oqayotgan yuk uni itarib ochadi
    const G1 = this.bedA > 0.14 ? this.bedA + clamp((this.gateQ || 0) * 0.35, this.sand > 0.05 ? 0.12 : 0, 0.55) : 0, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let k = 0; k < n; k++) { this.gateV += ((G1 - this.gateA) * 70 - this.gateV * 5) * h; this.gateA += this.gateV * h; if (this.gateA < 0) { this.gateA = 0; if (this.gateV < -0.8 && this.onGate) this.onGate(); this.gateV = 0; } }
    this.tailgate.rotation.x = this.gateA;
    if (this.thr > 0.2 && Math.random() < 0.35 + this.thr * 0.4) {
      this.exhaust.getWorldPosition(tA);
      puff(tA.x, tA.y, tA.z, (Math.random() - 0.5) * 0.4, 1.4 + Math.random(), (Math.random() - 0.5) * 0.4, this.thr > 0.8 ? COL.smoke : [0.3, 0.3, 0.3], 1.6, -0.05);
    }
  }
  updateVisual() { this.bedF.update(); this.dumpHyd.update(); this.updateCockpit(this._dt || 1 / 60); }
}
Object.assign(Kamaz.prototype, BedAPI);

/* ======================= EKSKAVATOR ======================= */
export function makeBelt(len, r, w, th = 0.1, linkLen = 0.22) {
  const sh = new THREE.Shape(), cz = len / 2;
  sh.absarc(cz, r, r, -Math.PI / 2, Math.PI / 2, false); sh.absarc(-cz, r, r, Math.PI / 2, Math.PI * 1.5, false); sh.closePath();
  const hole = new THREE.Path(), ri = r - th;
  hole.absarc(cz, r, ri, -Math.PI / 2, Math.PI / 2, false); hole.absarc(-cz, r, ri, Math.PI / 2, Math.PI * 1.5, false); hole.closePath();
  sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 14 });
  const p = g.attributes.position, uv = g.attributes.uv, P = 2 * len + 2 * Math.PI * r;
  for (let i = 0; i < p.count; i++) {
    const z = p.getX(i), y = p.getY(i); let s;
    if (z > cz) s = len + (Math.atan2(y - r, z - cz) + Math.PI / 2) * r;
    else if (z < -cz) s = 2 * len + Math.PI * r + (Math.PI / 2 - Math.atan2(y - r, -(z + cz))) * r;
    else s = y >= r ? len + Math.PI * r + (cz - z) : z + cz;
    uv.setXY(i, (s % P) / linkLen, p.getZ(i) / w);
  }
  g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals();
  return g;
}
export class Excavator extends Vehicle {
  static kid = {};
  /** o: { S — o'lcham koeffitsienti, cap — cho'mich m³, mass, spd, trn, rate — tezliklar, armX — strela eni, dz — strela tayanchi siljishi, house(t, h) — o'z korpusi } */
  constructor(o = {}) {
    const S = o.S || 1;
    super({ name: 'Ekskavator', icon: '🚜', halfL: 2.2 * S, halfW: 1.3 * S, camH: 3, camD: 15, cabCam: [0.78, 2.45, 0.55],
      circles: [{ z: -1.2 * S, r: 1.7 * S }, { z: 1.2 * S, r: 1.7 * S }], markPts: [{ x: 1.25 * S, z: 0, w: 0.62 * S }, { x: -1.25 * S, z: 0, w: 0.62 * S }], ...o.base });
    this.S = S; this.S3 = S ** 3; this.cap = o.cap || 1; this.isExc = true; this.kSpd = o.spd || 1; this.kTrn = o.trn || 1; this.rate = o.rate || 1; this.exh = o.exh || [[-0.72, 1.7, -2.2]]; this.group.scale.setScalar(S); const kid = Excavator.kid, sub = !!o.house;
    this.boomA = 0.6; this.stickA = 1.5; this.bucketA = 1.0; this.load = 0; this.spd = 0; this.dBucket = 0; this.dStick = 0; this.massT = o.mass || 22; this.W = [0, 0, 0, 0]; this.jack = 0; this.sw = { p: 0, r: 0, vp: 0, vr: 0 }; this.lug = 0; this.tipP = null;
    const g = this.group, Y = o.paint || MAT.yellow;
    this.blob(3.6, 5.2);
    // ---- yurish qismi: bo'g'inli gusenitsa, uzun rama, katoklar
    const TX = 1.27, TW = 0.62, circ = [[1.85, 0.47, 0.37], [-1.85, 0.47, 0.37]];
    this.beltMats = [beltProxy(), beltProxy()]; this.chains = []; this.sprk = []; this.idl = [];
    for (const sd of [-1, 1]) {
      this.chains.push(new TrackChain(g, circ, TW, sd * TX, 0.19));
      this.sprk.push(sprocket(g, 0.35, TW, [sd * TX, 0.47, -1.85], MAT.steelDark));
      const w = new THREE.Group(); w.position.set(sd * TX, 0.47, 1.85); g.add(w); this.idl.push(w);
      cyl(w, 0.33, 0.33, TW * 0.42, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 26); cyl(w, 0.12, 0.14, 0.08, [sd * TW * 0.24, 0, 0], MAT.steel, [0, 0, Math.PI / 2], 14, false);
      mesh(g, sideProfile([[-1.32, 0.3], [-1.32, 0.62], [-1.0, 0.7], [1.0, 0.7], [1.36, 0.6], [1.62, 0.55], [1.62, 0.4], [1.36, 0.34], [1.2, 0.3]].map(([z, y]) => [z * 1.075, y]), 0.36, 0.03), MAT.chassis, [sd * TX, 0, 0]);
      for (const z of [-0.75, 0.75]) { pipe(g, [[sd * (TX + 0.19), 0.56, z - 0.16], [sd * (TX + 0.22), 0.56, z - 0.16], [sd * (TX + 0.22), 0.56, z + 0.16], [sd * (TX + 0.19), 0.56, z + 0.16]], 0.014, MAT.steelDark); cyl(g, 0.08, 0.08, 0.3, [sd * TX, 0.76, z], MAT.steelDark, [0, 0, Math.PI / 2], 14, false); }
      rollers(g, sd * TX, 0.21, 0.12, TW * 0.62, -1.3, 1.3, 8);
      // X-simon ko'ndalang ramaning oyoqlari
      for (const z of [-0.62, 0.62]) { const l = box(g, [1.1, 0.26, 0.42], [sd * 0.66, 0.72, z], MAT.chassis); l.rotation.set(0, sd * (z > 0 ? 0.28 : -0.28), -sd * 0.12); }
    }
    rbox(g, [1.3, 0.34, 1.5], [0, 0.78, 0], MAT.chassis, 0.08); cyl(g, 0.72, 0.78, 0.16, [0, 0.95, 0], MAT.steelDark, [0, 0, 0], 40); cyl(g, 0.82, 0.82, 0.09, [0, 1.03, 0], MAT.chassis, [0, 0, 0], 40);
    // ---- yuqori qism
    const t = this.turret = new THREE.Group(); t.position.y = 1.08; g.add(t);
    if (sub) { const h = this.houseG = new THREE.Group(); h.scale.setScalar(1 / S); t.add(h); o.house.call(this, t, h, Y); freeze(h, -1); } else {
    const rr = (x0, x1, z0, z1, r) => { const p = [], c = (cx, cz, a0) => { for (let k = 0; k <= 5; k++) { const a = a0 + k / 5 * Math.PI / 2; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } }; c(x1 - r, z1 - r, 0); c(x0 + r, z1 - r, Math.PI / 2); c(x0 + r, z0 + r, Math.PI); c(x1 - r, z0 + r, Math.PI * 1.5); return p; };
    mesh(t, planBody(rr(-1.3, 1.3, -2.6, 1.22, 0.1), 0.14, 0.02), MAT.chassis, [0, 0, 0]);
    // qarshi og'irlik: burchaklari yumaloq, orqasi pastga qiya
    mesh(t, planBody(rr(-1.36, 1.36, -2.8, -2.02, 0.34), 0.86, 0.07), Y, [0, 0.14, 0]);
    mesh(t, planBody(rr(-1.33, 1.33, -2.74, -2.02, 0.32), 0.1, 0.02), Y, [0, 0.05, 0]);
    box(t, [2.5, 0.02, 0.02], [0, 0.36, -2.795], MAT.yellowDark, false);
    for (const sd of [-1, 1]) { rbox(t, [0.26, 0.13, 0.05], [sd * 0.98, 0.42, -2.79], MAT.black, 0.02, false); lamp(t, MAT.redLamp, [0.2, 0.08, 0.02], [sd * 0.98, 0.42, -2.82]); pipe(t, [[sd * 0.5 - 0.09, 1.0, -2.42], [sd * 0.5 - 0.09, 1.08, -2.42], [sd * 0.5 + 0.09, 1.08, -2.42], [sd * 0.5 + 0.09, 1.0, -2.42]], 0.018, MAT.steelDark); }
    // korpus yonlari: eshiklar, tirqishlar
    mesh(t, planBody(rr(-1.34, 1.34, -2.04, -0.4, 0.05), 0.84, 0.05), Y, [0, 0.14, 0]);
    rbox(t, [0.92, 0.72, 1.62], [-0.88, 0.5, 0.36], Y, 0.06);                                          // o'ng old quti (bak, asbob qutisi)
    mesh(t, sideProfile([[1.12, 0.16], [1.12, 0.62], [1.2, 0.56], [1.28, 0.16]], 0.86, 0.02), Y, [-0.88, 0, 0]);
    for (const sd of [-1, 1]) for (const z of [-2.0, -1.2, -0.42]) box(t, [0.012, 0.76, 0.014], [sd * 1.342, 0.56, z], MAT.black, false);
    for (const z of [0.1, 0.62]) box(t, [0.012, 0.6, 0.014], [-1.342, 0.5, z], MAT.black, false);
    for (const [x, z] of [[-1.35, -1.6], [1.35, -1.6], [-1.35, -0.72], [-1.35, 0.36]]) { rbox(t, [0.02, 0.1, 0.13], [x, 0.66, z], MAT.steelDark, 0.008, false); }
    for (let k = 0; k < 7; k++) { box(t, [0.014, 0.025, 0.42], [-1.345, 0.34 + k * 0.05, -0.74], MAT.black, false); box(t, [0.014, 0.025, 0.42], [1.345, 0.34 + k * 0.05, -0.74], MAT.black, false); }
    // qora dvigatel qopqog'i, chiqarish quvuri, bak qopqog'i
    mesh(t, sideProfile([[-2.3, 0.96], [-2.22, 1.2], [-0.92, 1.2], [-0.82, 0.96]], 1.7, 0.05), MAT.chassis, [-0.2, 0, 0]);
    for (let k = 0; k < 11; k++) box(t, [0.03, 0.03, 0.66], [-0.86 + k * 0.075, 1.235, -1.5], MAT.black, false);
    for (let k = 0; k < 12; k++) for (const x of [-1.075, 0.675]) box(t, [0.02, 0.15, 0.03], [x, 1.08, -1.86 + k * 0.08], MAT.black, false);
    rbox(t, [0.5, 0.04, 0.6], [0.3, 1.24, -1.5], MAT.steelDark, 0.015, false);
    cyl(t, 0.075, 0.075, 0.26, [-0.72, 1.34, -2.1], MAT.steelDark, [0, 0, 0], 14); hose(t, [[-0.72, 1.44, -2.1], [-0.72, 1.55, -2.12], [-0.72, 1.62, -2.21]], 0.07, MAT.steelDark, true);
    cyl(t, 0.07, 0.07, 0.08, [-0.9, 0.9, 0.2], MAT.steelDark, [0, 0, 0], 14, false); cyl(t, 0.08, 0.08, 0.07, [-0.35, 1.0, -0.62], MAT.black, [0, 0, 0], 14, false);
    // tutqichlar, ko'zgular
    guard(t, [[-1.28, 0.98, -0.5], [-1.28, 0.98, -1.6]], 0.34, MAT.black, 0.018);
    cabHide(t, () => { pipe(t, [[-1.26, 0.3, 1.2], [-1.26, 1.6, 1.12], [-1.26, 1.66, 0.95], [-1.26, 0.86, 0.8]], 0.022, MAT.black, true); });
    rbox(t, [0.05, 0.3, 0.2], [-1.38, 1.42, 1.14], MAT.plastic, 0.02, false); box(t, [0.16, 0.26, 0.01], [-1.38, 1.42, 1.035], MAT.mirror, false);
    pipe(t, [[1.32, 1.86, 1.0], [1.46, 1.84, 1.1], [1.46, 1.62, 1.1]], 0.014); rbox(t, [0.18, 0.28, 0.05], [1.46, 1.6, 1.12], MAT.plastic, 0.02, false); box(t, [0.15, 0.24, 0.01], [1.46, 1.6, 1.09], MAT.mirror, false);
    // ---- kabina: old oynasi oldinga qiya
    const X0 = 0.3, X1 = 1.32;
    shellCab(t, { x0: X0, x1: X1, side: [[-0.36, 0.14], [-0.36, 1.98], [0.86, 1.98], [1.18, 1.05], [1.22, 0.5], [1.12, 0.14]],
      windows: [[[-0.26, 1.02], [-0.26, 1.88], [0.1, 1.88], [0.1, 1.02]], [[0.2, 0.52], [0.2, 1.88], [0.8, 1.88], [1.08, 1.05], [1.1, 0.52]]],
      front: [[0.89, 1.97], [1.21, 1.05], [1.24, 0.5]], rear: [-0.34, 0.14, 1.95, 1.05], roof: [-0.4, 0.92, 2.03, 0.12, 0.06] });
    box(t, [X1 - X0, 0.38, 0.05], [0.81, 0.33, 1.18], Y, false);
    for (const x of [X0 - 0.005, X1 + 0.005]) box(t, [0.03, 0.36, 1.42], [x, 0.33, 0.4], Y, false);
    rbox(t, [0.6, 0.05, 0.5], [0.81, 2.1, 0.3], MAT.cabGlass, 0.02, false);
    const ck = this.ck = opInterior(t, 0.81, 0.17, 0.12, { hw: 0.47, zf: 1.04, h: 1.8, tracks: true, ozf: 0.72 });
    ck.wipers = [{ arm: wiper(t, [0.42, 0.62, 1.27], 0.8, 0), rest: -1.5, dir: 1, sweep: 1.5 }]; ck.wst = { ph: 0 };
    cyl(t, 0.06, 0.08, 0.14, [1.1, 2.16, -0.1], MAT.amber, [0, 0, 0], 12, false);
    for (const x of [0.45, 1.17]) { rbox(t, [0.2, 0.1, 0.08], [x, 2.1, 0.94], MAT.black, 0.02, false); lamp(t, MAT.lamp, [0.16, 0.075, 0.02], [x, 2.1, 0.985]); }
    lamp(t, MAT.lamp, [0.2, 0.09, 0.02], [-0.88, 0.66, 1.2]);
    }
    // strela tayanchi (ikki yon plita)
    const dz = o.dz || 0, ax = o.armX || 1; for (const x of [-0.15 - 0.35 * ax, -0.15 + 0.35 * ax]) mesh(t, sideProfile([[0.3, 0.12], [0.55, 0.85], [0.95, 1.05], [1.25, 0.95], [1.4, 0.4], [1.78, 0.42], [1.8, 0.12]], 0.09, 0.015), Y, [x, 0, dz]);
    if (sub) freeze(t, -1); else freeze(t);
    // ---- strela: bukilgan quti kesimli to'sin
    const boom = this.boom = new THREE.Group(); boom.position.set(-0.15, 0.75, 1.05 + dz); boom.scale.x = ax; t.add(boom);
    const crv = (pts, n = 28) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(v => [v.x, v.y]);
    const top = crv([[-0.12, 0.26], [0.9, 0.62], [1.9, 1.0], [2.75, 1.13], [3.7, 0.98], [4.8, 0.62], [5.62, 0.24]]), bot = crv([[5.7, -0.2], [4.7, 0.12], [3.6, 0.44], [2.7, 0.54], [1.9, 0.36], [0.9, -0.05], [-0.1, -0.27]]);
    mesh(boom, sideProfile([[-0.3, 0], ...top, [5.82, 0], ...bot], 0.5, 0.035), Y);
    for (const sd of [-1, 1]) {      // payvand choklari va kuchaytirgich plitalar
      const x = sd * 0.256; for (const z of [1.55, 3.55]) { const l = box(boom, [0.012, 0.62, 0.025], [x, z < 2 ? 0.52 : 0.72, z], MAT.yellowDark, false); l.rotation.x = z < 2 ? 0.35 : -0.25; }
      mesh(boom, sideProfile([[2.0, 0.42], [2.2, 0.82], [2.75, 0.86], [3.0, 0.6], [2.7, 0.5]], 0.03, 0.008), Y, [sd * 0.262, 0, 0]);
      cyl(boom, 0.16, 0.16, 0.06, [sd * 0.29, 0.62, 2.5], Y, [0, 0, Math.PI / 2], 20, false); cyl(boom, 0.17, 0.17, 0.07, [sd * 0.27, 0, 5.6], Y, [0, 0, Math.PI / 2], 20, false);
      hose(boom, [[sd * 0.17, 0.42, 0.1], [sd * 0.17, 0.72, 0.95], [sd * 0.17, 1.1, 1.9], [sd * 0.17, 1.2, 2.75], [sd * 0.17, 1.06, 3.65], [sd * 0.17, 0.7, 4.75], [sd * 0.17, 0.34, 5.5]], 0.024);
      hose(boom, [[sd * 0.1, 0.42, 0.1], [sd * 0.1, 0.72, 0.95], [sd * 0.1, 1.1, 1.9], [sd * 0.1, 1.2, 2.7]], 0.024);
      rbox(boom, [0.07, 0.14, 0.18], [sd * 0.31, 0.95, 2.0], MAT.black, 0.02, false); lamp(boom, MAT.lamp, [0.05, 0.1, 0.02], [sd * 0.31, 0.95, 2.1]);
      mesh(boom, sideProfile([[2.35, 1.0], [2.5, 1.34], [2.75, 1.34], [2.95, 1.0]], 0.05, 0.01), Y, [sd * 0.14, 0, 0]);   // dasta silindri qulog'i
    }
    for (const z of [0.7, 1.7, 3.6, 4.7]) box(boom, [0.42, 0.03, 0.05], [0, z < 1 ? 0.58 : z < 2 ? 0.96 : z < 4 ? 1.03 : 0.69, z], MAT.steelDark, false);
    cyl(boom, 0.14, 0.14, 0.78, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 18); cyl(boom, 0.09, 0.09, 0.72, [0, 0.62, 2.5], MAT.steelDark, [0, 0, Math.PI / 2], 14); cyl(boom, 0.07, 0.07, 0.4, [0, 1.26, 2.63], MAT.steelDark, [0, 0, Math.PI / 2], 12, false);
    if (sub) freeze(boom, o.kit ? kid.boom : -1); else { kid.boom = FRZ.next(); freeze(boom); }
    // ---- dasta
    const stick = this.stick = new THREE.Group(); stick.position.set(0, 0, 5.6); boom.add(stick);
    mesh(stick, sideProfile([[-0.78, 0.34], [-0.7, 0.56], [-0.5, 0.6], [0.5, 0.52], [1.65, 0.32], [2.9, 0.16], [3.08, 0.06], [3.08, -0.1], [2.9, -0.18], [1.6, -0.24], [0.4, -0.3], [-0.1, -0.24], [-0.35, 0.0]], 0.4, 0.035), Y);
    for (const sd of [-1, 1]) {
      cyl(stick, 0.19, 0.19, 0.05, [sd * 0.215, 0, 0], Y, [0, 0, Math.PI / 2], 20, false); mesh(stick, sideProfile([[0.35, 0.44], [0.5, 0.74], [0.72, 0.74], [0.95, 0.4]], 0.05, 0.01), Y, [sd * 0.12, 0, 0]);
      box(stick, [0.012, 0.5, 0.025], [sd * 0.206, 0.05, 1.6], MAT.yellowDark, false);
      hose(stick, [[sd * 0.15, 0.38, -0.45], [sd * 0.24, 0.62, -0.1], [sd * 0.16, 0.66, 0.35], [sd * 0.09, 0.72, 0.6]], 0.022);
    }
    cyl(stick, 0.1, 0.1, 0.6, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 16); cyl(stick, 0.07, 0.07, 0.46, [0, 0.48, -0.6], MAT.steelDark, [0, 0, Math.PI / 2], 12, false); cyl(stick, 0.06, 0.06, 0.34, [0, 0.64, 0.6], MAT.steelDark, [0, 0, Math.PI / 2], 12, false);
    cyl(stick, 0.065, 0.065, 0.62, [0, 0, 2.45], MAT.steelDark, [0, 0, Math.PI / 2], 14, false);
    if (sub) freeze(stick, o.kit ? kid.stick : -1); else { kid.stick = FRZ.next(); freeze(stick); }
    // ---- cho'mich: egri tub, yon plitalar, tishlar
    const bk = this.bucket = new THREE.Group(); bk.position.set(0, 0, 2.95); stick.add(bk);
    const out = crv([[-0.22, -0.16], [-0.2, 0.06], [0.02, 0.24], [0.42, 0.29], [0.86, 0.2], [1.2, 0.02], [1.46, -0.17]], 20), inn = out.map(([z, y], k) => { const a = out[Math.max(0, k - 1)], b = out[Math.min(out.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [z + (b[1] - a[1]) / l * 0.05, y - (b[0] - a[0]) / l * 0.05]; }).reverse();
    const shell = mesh(bk, sideProfile([...out, ...inn], 1.24, 0.004), Y);
    for (const sd of [-1, 1]) {
      mesh(bk, sideProfile([...out, [1.02, -0.46], [0.5, -0.6], [0.12, -0.5]], 0.05, 0.008), Y, [sd * 0.62, 0, 0]);
      mesh(bk, sideProfile([[1.46, -0.17], [1.02, -0.46], [0.94, -0.36], [1.3, -0.1]], 0.075, 0.008), MAT.steel, [sd * 0.62, 0, 0]);                       // yon kesgich
      mesh(bk, sideProfile([[-0.16, -0.14], [-0.28, 0.24], [-0.27, 0.36], [-0.18, 0.42], [-0.06, 0.4], [0.5, 0.27], [0.2, 0.1]], 0.06, 0.012), Y, [sd * 0.34, 0, 0]);       // quloqlar
      for (const x of [0.2, 0.44]) mesh(bk, sideProfile([[0.5, 0.28], [0.9, 0.2], [1.2, 0.04], [1.2, 0.0], [0.86, 0.14], [0.5, 0.22]], 0.06, 0.005), MAT.steel, [sd * x, 0, 0], [0, 0, 0], false);  // yeyilish tasmalari
    }
    const lipb = box(bk, [1.28, 0.05, 0.26], [0, -0.13, 1.4], MAT.steel); lipb.rotation.x = 0.63;
    for (let k = 0; k < 5; k++) mesh(bk, sideProfile([[1.36, -0.03], [1.46, -0.03], [1.74, -0.34], [1.7, -0.37], [1.4, -0.2]], 0.11, 0.012), MAT.steelDark, [-0.52 + k * 0.26, 0, 0]);
    cyl(bk, 0.085, 0.085, 0.84, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 14); cyl(bk, 0.06, 0.06, 0.78, [0, 0.31, -0.18], MAT.steelDark, [0, 0, Math.PI / 2], 12, false);
    this.soil = new BucketSoil(bk, { up: -1, S, W: 1.185, z0: 0.0, z1: 1.45, back: 0.12, lip: 0.17, floor: inn.map(([z, y]) => [z, -y]).reverse(), edge: [[-0.22, 0.16], [0.12, 0.47], [0.5, 0.57], [1.02, 0.43], [1.46, 0.17]], clods: S > 1 ? 380 : 190, mat: MAT.sand });
    if (sub) freeze(bk, o.kit ? kid.bk : -1); else { kid.bk = FRZ.next(); freeze(bk); }
    this.tip = anchor(bk, [0, -0.15, 1.48]); this.heel = [anchor(bk, [0, 0.27, 0.45]), anchor(bk, [0, 0.12, 1.05])];
    // cho'mich richaglari (to'rt zvenoli): P — dastadagi sharnir, Q — cho'mich qulog'i, J — silindr uchi
    this.jnt = anchor(stick, [0, 0.4, 2.8]);
    this.rock = [-0.235, 0.235].map(x => { const m = rbox(stick, [0.05, 0.13, 1], [x, 0, 0], Y, 0.02); m.userData.keep = true; return m; });
    this.link = [-0.29, 0.29].map(x => { const m = rbox(stick, [0.06, 0.13, 1], [x, 0, 0], Y, 0.02); m.userData.keep = true; return m; });
    this.jpin = cyl(stick, 0.06, 0.06, 0.6, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 12, false);
    // gidravlika
    this.hyds = [
      new Hyd(t, anchor(t, [-0.15 - 0.37 * ax, 0.32, 1.62 + dz]), anchor(boom, [-0.35, 0.62, 2.5]), 0.115, 0.065, 0.6),
      new Hyd(t, anchor(t, [-0.15 + 0.37 * ax, 0.32, 1.62 + dz]), anchor(boom, [0.35, 0.62, 2.5]), 0.115, 0.065, 0.6),
      new Hyd(boom, anchor(boom, [0, 1.26, 2.63]), anchor(stick, [0, 0.48, -0.6]), 0.125, 0.07, 0.62),
      new Hyd(stick, anchor(stick, [0, 0.64, 0.6]), this.jnt, 0.1, 0.06, 0.62)
    ];
    this.applyArm(); dressExc(this, o);
  }
  applyArm() { this.turret.rotation.y = this.swing; this.boom.rotation.x = -this.boomA; this.stick.rotation.x = this.stickA; this.bucket.rotation.x = this.bucketA; }
  cabView() { return { frame: this.turret, pos: [0.81, 1.46, 0.36], pitch: -0.28 }; }
  updateCockpit(dt) {
    const ck = this.ck, i = this.inp || {}, k = 1 - Math.exp(-12 * dt), A = 0.38;
    ck.jl.rotation.z = lerp(ck.jl.rotation.z, -(i.swing || 0) * A, k); ck.jl.rotation.x = lerp(ck.jl.rotation.x, (i.stick || 0) * A, k);
    ck.jr.rotation.x = lerp(ck.jr.rotation.x, -(i.boom || 0) * A, k); ck.jr.rotation.z = lerp(ck.jr.rotation.z, (i.bucket || 0) * A, k);
    const y = i.y || 0, x = i.x || 0;
    ck.tl.rotation.x = lerp(ck.tl.rotation.x, -0.25 + clamp(y + x, -1, 1) * 0.35, k); ck.tr.rotation.x = lerp(ck.tr.rotation.x, -0.25 + clamp(y - x, -1, 1) * 0.35, k);
    runWipers(ck.wipers, ck.wst, dt, 2.2);
  }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const s = surface(this.x, this.z), thr = inp ? inp.y : 0, turn = inp ? inp.x : 0;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const hf = terrainH(this.x + fx * this.halfL, this.z + fz * this.halfL), hb = terrainH(this.x - fx * this.halfL, this.z - fz * this.halfL);
    const slope = (hf - hb) / (2 * this.halfL);
    const towed = (this.towSpd || 0) > 0.2; this.towSpd = 0;
    const wMul = waterDrag(this, s, dt, towed); if (wMul === 1) this.sink = Math.max(0, this.sink - dt * 0.6);
    this.spd = lerp(this.spd, thr * 3.5 * this.kSpd * (1 - 0.5 * s.mud) * (1 - clamp(slope * Math.sign(thr), 0, 0.6)) * wMul * (1 - 0.5 * this.sink), 1 - Math.exp(-3 * dt));
    const yr = -turn * 0.75 * this.kTrn;
    this.yaw += yr * dt;
    this.vx = fx * this.spd; this.vz = fz * this.spd; this.x += this.vx * dt; this.z += this.vz * dt;
    const bog = bogSlip(this, dt, thr, this.spd, s, wMul);
    for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1; const m = this.beltMats[i]; const d = (this.spd + sd * -yr * 1.25 * this.S + bog * Math.sign(thr) * 2.6) * dt / 0.22 / this.S; m.map.offset.x += d; m.normalMap.offset.x += d; }
    this.place(dt);
    this.trackMarks();
    this.thr = Math.min(1, Math.abs(thr) + Math.abs(turn) * 0.6);
    this.arm = 0; this.dBucket = this.dStick = 0;
    this.hydraulics(dt, inp || {});
    if (this.arm && Math.random() < 0.3 + 0.4 * this.lug) { this.turret.localToWorld(tA.set(...this.exh[Math.floor(Math.random() * this.exh.length)])); const c = 0.3 - 0.18 * this.lug; puff(tA.x, tA.y, tA.z, 0, 1.3, 0, [c, c, c], 1.4 + this.lug, -0.05); }
  }
  place(dt, snap) { super.place(dt, snap); this.base = [this.group.position.y, this.group.rotation.x, this.group.rotation.z]; if (this.sw) this.applyBody(); }
  /** Tayanib ko'tarilish (jack) va chayqalishni korpusga qo'yish */
  applyBody() {
    const [y, rx, rz] = this.base, c = Math.cos(this.swing), n = Math.sin(this.swing), j = this.jack, s = this.sw;
    this.group.position.y = y + Math.sin(j) * (Math.abs(c) * 1.95 + Math.abs(n) * 1.3) * this.S;
    this.group.rotation.x = rx - j * c - (s.p * c - s.r * n); this.group.rotation.z = rz + j * n + s.p * n + s.r * c;
  }
  pose() { this.applyBody(); this.applyArm(); this.group.updateMatrixWorld(true); this.tip.getWorldPosition(tA); return tA; }
  /** Tekislash sathi: uch yerga yaqin bo'lsa — o'sha balandlik, bo'lmasa mashina turgan sath */
  setAuto(on) { this.auto = on; if (on) { const p = this.pose(); this.holdY = Math.abs(p.y - terrainH(p.x, p.z)) < 0.6 ? p.y : terrainH(this.x, this.z); } }
  liftT() { return this.load * densOf(this.mat) + (this.stoneIn ? this.stoneIn.mass : 0) + (this.sling && !this.sling.rest ? this.sling.t : 0); }
  /** Gidravlika: silindrlar yumshoq tezlanadi va to'xtaydi; bir nechta harakat nasos oqimini bo'lishadi; og'ir yuk va uzoq qulochda sekin;
   *  tishlar yerga botganda qarshilik; strela pastga bosilsa va yer qattiq bo'lsa — mashinaning oldi ko'tariladi */
  hydraulics(dt, inp) {
    const S = this.S, S3 = this.S3, rt = this.rate, W = this.W, p0 = this.pose(), px = p0.x, py = p0.y, pz = p0.z, th0 = terrainH(px, pz, py), pen = Math.max(0, th0 - py), hd = pen > 0.03 ? land.hardAt(px, pz) : 0;
    const M = this.liftT(), reach = Math.hypot(px - this.x, pz - this.z), heavy = clamp(1.12 - M * reach / (42 * S3 * S), 0.28, 1), use = Math.abs(inp.boom || 0) + Math.abs(inp.stick || 0) + Math.abs(inp.bucket || 0), fl = use > 1 ? 1 / (1 + 0.28 * (use - 1)) : 1;
    const dg = 1 / (1 + Math.min(pen / S, 1) * (0.5 + 2.4 * hd)), bm = inp.boom || 0;
    const want = [(inp.swing || 0) * 1.0 * (pen > 0.25 * S ? 0.12 : 1) * rt, rt * bm * (bm > 0 ? 0.52 * heavy : 0.62) * fl, rt * (inp.stick || 0) * 0.78 * fl * dg * (inp.stick < 0 ? 0.4 + 0.6 * heavy : 1), rt * (inp.bucket || 0) * 1.25 * fl * dg], w1 = W[1], w0 = W[0], w2 = W[2];
    const Mn = M / S3, iner = (1 + Mn * 0.12 + reach / S * 0.05) * Math.max(0.6, Math.sqrt(S)), ka = [2.6 / iner, 5.5, 7, 9], kb = [4.2 / iner, 8, 10, 13];
    for (let i = 0; i < 4; i++) { const t = want[i]; W[i] += (t - W[i]) * (1 - Math.exp(-(Math.abs(t) < Math.abs(W[i]) ? kb[i] : ka[i]) * dt)); if (!t && Math.abs(W[i]) < 0.003) W[i] = 0; }
    this.lug = lerp(this.lug, clamp((use > 0 ? (1 - dg) + (1 - heavy) * (bm > 0 ? 1 : 0.3) : 0), 0, 1), 1 - Math.exp(-5 * dt));
    // korpus chayqalishi
    const s = this.sw; s.vp += (-120 * s.p - 5.5 * s.vp) * dt + (W[1] - w1) * 0.6 * (1 + Mn * 0.12) + (W[2] - w2) * 0.16 * (1 + Mn * 0.1); s.vr += (-120 * s.r - 5.5 * s.vr) * dt + (W[0] - w0) * 0.34 * (1 + Mn * 0.06); s.p = clamp(s.p + s.vp * dt, -0.03, 0.03); s.r = clamp(s.r + s.vr * dt, -0.03, 0.03);
    const oB = this.boomA, oS = this.stickA, oK = this.bucketA;
    const lim = (v, d, a, b, i) => { const n = v + d; if (n < a || n > b) { W[i] = 0; return clamp(n, a, b); } return n; };
    this.swing += W[0] * dt; this.boomA = lim(this.boomA, W[1] * dt, -0.72, 1.08, 1); this.stickA = lim(this.stickA, W[2] * dt, 0.45, 2.6, 2); this.bucketA = lim(this.bucketA, W[3] * dt, -0.45, 2.7, 3);
    // tekislash yordamchisi: dasta yurganda cho'mich uchi belgilangan sathda qoladi, strela va cho'mich burchagini mashina o'zi moslaydi
    this.grading = false;
    if (this.auto && inp.stick && !bm) {
      let q = this.pose(); const dy = this.holdY - q.y;
      if (q.y - this.holdY < 0.9 * S && dy < 0.9 * S) {
        const b0 = this.boomA, lo = clamp(this.boomA + clamp(dy / Math.max(2 * S, Math.hypot(q.x - this.x, q.z - this.z) - 0.4 * S), -0.7 * dt, 0.7 * dt), -0.72, 1.08); this.boomA = lo; W[1] = 0;
        if (!inp.bucket) this.bucketA = clamp(this.bucketA + (this.boomA - b0) - (this.stickA - oS), -0.45, 2.7);
        this.grading = Math.abs(dy) < 0.15;
      }
    }
    // cho'mich orqaga ag'darilib ketmasin: og'zi yuqoriga qaragan holatda ushlab turiladi
    { const mx = 3.55 + this.boomA - this.stickA; if (this.bucketA > mx && W[3] >= 0 && (this.load > 0.02 * this.cap || this.stoneIn)) { this.bucketA = Math.max(-0.45, mx); W[3] = 0; } }
    // tayanib ko'tarilgan bo'lsa — o'z og'irligi bilan qaytadi
    const j0 = this.jack; if (this.jack > 0) this.jack = Math.max(0, this.jack - dt * (bm < 0 ? 0.02 : 0.45));
    let p = this.pose(), it = 0;
    const flo = q => { const h = terrainH(q.x, q.z, q.y), k = land.idx(q.x, q.z), hv = land.hard(k), ls = Math.max(0, land.H[k] - land.V[k]); return Math.max(baseH(q.x, q.z) - 0.12, h - S * (hv > 0.8 ? 0.16 : hv > 0.3 ? 0.32 : 0.6 + Math.min(1, ls))); };
    const under = p => { let u = flo(p) - p.y; for (const q of this.heel) { q.getWorldPosition(tB); const k = land.idx(tB.x, tB.z); u = Math.max(u, terrainH(tB.x, tB.z, tB.y) - 0.1 * S - 0.35 * S * Math.min(1, Math.max(0, land.H[k] - land.V[k])) - tB.y); } return u; };
    const press = bm < 0 && W[1] < -0.02;
    if (press) while (under(p) > 0.004 && this.jack < 0.14 && it++ < 14) { this.jack += 0.002 + Math.min(0.006, dt * 0.25); p = this.pose(); }
    const wh = W[1]; it = 0; while (under(p) > 0.01 && it++ < 60 && this.boomA < 1.08) { this.boomA += 0.006; if (W[1] < 0) W[1] = 0; p = this.pose(); }
    // cho'mich yerga tekkan zarb: mashina oldi sapchiydi, ovoz va chang chiqadi
    if (wh < -0.16 && it > 0 && !(this.hitT > 0)) { const q = clamp(-wh * 1.7, 0.25, 1); s.vp -= q * 0.17; this.hitT = 0.5; if (this.onThud) this.onThud(q); for (let i = 0; i < 9 * q; i++) puff(p.x + (Math.random() - 0.5) * 1.6, p.y + 0.15, p.z + (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 1.6, COL.dust, 1.5, -0.02); } this.hitT = Math.max(0, (this.hitT || 0) - dt);
    this.pressing = this.jack > 0.012 && press;
    if (this.pressing && (this.tampT = (this.tampT || 0) + dt) > 0.25) { this.tampT = 0; land.press(p.x, p.z, 0.8 * S, 1.3); }
    if (j0 > 0.03 && this.jack === 0 && this.onThud) this.onThud(Math.min(1, 0.4));
    this.dBucket = this.bucketA - oK; this.dStick = this.stickA - oS; void oB;
    this.arm = use + Math.abs(inp.swing || 0) > 0 ? 1 : 0;
    this.sweep(px, pz, p, dt);
  }
  /** Cho'mich bilan tekislash: to'la yoki orqasi bilan harakatlanayotgan cho'mich do'nglikni surib, chuqurga yoyadi */
  sweep(px, pz, p, dt) {
    const mx = p.x - px, mz = p.z - pz, l = Math.hypot(mx, mz); if (l < 0.002 || l > 1) return; const dx = mx / l, dz = mz / l, a = this.yaw + this.swing, fx = Math.sin(a), fz = Math.cos(a);
    const out = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (!(out > 0.3 || side > 0.6 || this.load >= 0.93 * this.cap || this.grading)) return; const lx = fz, lz = -fx, tx = p.x, ty = p.y, tz = p.z; let got = 0;
    for (let i = -2; i <= 2; i++) {
      const x = tx + lx * i * 0.27 * this.S, z = tz + lz * i * 0.27 * this.S, h = terrainH(x, z); if (h <= ty + 0.015) continue;
      const g = land.remove(x, z, Math.min(h - ty, 0.35) * 0.3 * (l * 1.3 + 0.004) * (1 - 0.8 * land.hardAt(x, z)) * this.S ** 2, 0.36 * this.S); if (g > 0) { land.add(x + dx * 0.75 * this.S, z + dz * 0.75 * this.S, g, 0.5 * this.S); got += g; }
    }
    if (got > 0.002 && this.onSweep && Math.random() < 0.3) this.onSweep(tx + dx * 0.5, ty + 0.3, tz + dz * 0.5, dx, dz);
  }
  linkage() {
    const a = this.bucketA, c = Math.cos(a), n = Math.sin(a), qy = 0.31 * c + 0.18 * n, qz = 2.95 + 0.31 * n - 0.18 * c, pz = 2.45, R = 0.6;
    const dz = qz - pz, dy = qy, d = Math.min(1.19, Math.hypot(dz, dy)), h = Math.sqrt(R * R - d * d / 4);
    const jz = pz + dz / 2 - dy / d * h, jy = dy / 2 + dz / d * h; this.jnt.position.set(0, jy, jz); this.jpin.position.set(0, jy, jz);
    const set = (m, z0, y0, z1, y1) => { m.position.y = (y0 + y1) / 2; m.position.z = (z0 + z1) / 2; m.scale.z = Math.hypot(z1 - z0, y1 - y0) + 0.12; m.rotation.x = -Math.atan2(y1 - y0, z1 - z0); };
    for (const m of this.rock) set(m, pz, 0, jz, jy); for (const m of this.link) set(m, jz, jy, qz, qy);
    this.jnt.updateWorldMatrix(false, false);
  }
  updateVisual() {
    this.linkage(); for (const h of this.hyds) h.update();
    this.beltMats.forEach((m, i) => { const d = beltDist(m); this.chains[i].set(d); this.sprk[i].rotation.x = d / 0.37; this.idl[i].rotation.x = d / 0.37; });
    this.updateCockpit(this._dt || 1 / 60); if (this.tickX) this.tickX(this._dt || 0);
  }
}

/* ======================= AVTOKRAN ======================= */
export class Crane extends Vehicle {
  constructor() {
    super({ name: 'Kran', icon: '🏗️', halfL: 3.9, halfW: 1.15, camH: 4, camD: 21, cabCam: [0.95, 2.35, -1.9],
      circles: [{ z: -3.2, r: 1.4 }, { z: -1.1, r: 1.4 }, { z: 1.1, r: 1.4 }, { z: 3.2, r: 1.4 }],
      markPts: [{ x: 1.1, z: 2.8, w: 0.45 }, { x: -1.1, z: 2.8, w: 0.45 }, { x: 1.1, z: -2.9, w: 0.45 }, { x: -1.1, z: -2.9, w: 0.45 }] });
    this.boomA = 0.1; this.ext = 0; this.cable = 3; this.held = null; this.out = 0; this.hung = false; this.lean = 0; this.leanV = 0; this.leanA = 0; this.tipped = false; this.byp = false; this.ohm = 0; this.lim = 0;
    this.hook = new THREE.Vector3(); this.hookV = new THREE.Vector3();
    const g = this.group, Y = MAT.yellow;
    this.blob(3.6, 10);
    for (const sx of [-0.48, 0.48]) box(g, [0.16, 0.36, 9.2], [sx, 1.0, 0], MAT.chassis);
    // haydovchi kabinasi: KamAZ shassisi (oq kabina)
    const CD = this.cabDz = 0.7;
    const ck = this.ck = kamazCab(g, CD, MAT.yellow).ck;
    chassisDetail(g, [3.55, 2.05], [-2.15, -3.55]);
    // strela tayanchi (kabina ustida)
    for (const sx of [-0.55, 0.25]) { const p = box(g, [0.1, 2.2, 0.12], [sx, 2.25, 2.2], MAT.steelDark); p.rotation.z = sx < 0 ? 0.12 : -0.12; }
    rbox(g, [0.9, 0.12, 0.3], [-0.15, 3.36, 2.2], MAT.steelDark, 0.03);
    mesh(g, planBody(roundPlan(-1.25, 1.25, -4.42, 2.2, 0.08), 0.24, 0.03), Y, [0, 1.24, 0]);
    for (const sd of [-1, 1]) {
      for (const [z, L] of [[1.35, 1.4], [-0.55, 1.0]]) { rbox(g, [0.5, 0.02, L], [sd * 0.94, 1.49, z], MAT.steelDark, 0.006, false); for (let i = 0; i < L / 0.16; i++) box(g, [0.44, 0.012, 0.025], [sd * 0.94, 1.503, z - L / 2 + 0.1 + i * 0.16], MAT.steel, false); }
      rbox(g, [0.42, 0.56, 1.5], [sd * 1.04, 0.93, -0.4], Y, 0.05); for (const z of [-0.78, -0.02]) { rbox(g, [0.02, 0.44, 0.68], [sd * 1.255, 0.93, z], Y, 0.008, false); rbox(g, [0.03, 0.05, 0.14], [sd * 1.27, 1.06, z], MAT.steelDark, 0.01, false); }
      for (const z of [-2.15, -3.55]) arch(g, 0.7, 0.5, [sd * 1.08, 0.56, z], MAT.plastic, 0.3, Math.PI - 0.3); arch(g, 0.7, 0.5, [sd * 1.08, 0.56, 2.05], MAT.plastic, 0.35, Math.PI - 0.2);
      rbox(g, [0.44, 0.18, 0.06], [sd * 0.98, 1.0, -4.6], MAT.black, 0.03, false); for (const [lx, m] of [[1.1, MAT.redLamp], [0.95, MAT.amber]]) cyl(g, 0.06, 0.06, 0.02, [sd * lx, 1.0, -4.635], m, [Math.PI / 2, 0, 0], 16, false);
      guard(g, [[sd * 1.18, 1.48, 1.95], [sd * 1.18, 1.48, 0.7]], 0.42, MAT.black, 0.016);
      for (let i = 0; i < 3; i++) box(g, [0.1, 0.03, 0.4], [sd * 1.28, 0.62 + i * 0.32, 0.55], MAT.steelDark, false);
    }
    rbox(g, [2.4, 0.22, 0.14], [0, 0.78, -4.56], MAT.steelDark, 0.03); hazard(g, 2.3, 0.14, [0, 0.78, -4.64], 10);
    cyl(g, 0.09, 0.09, 1.1, [-1.02, 2.3, 2.2], MAT.steelDark, [0, 0, 0], 14); hose(g, [[-1.02, 2.8, 2.2], [-1.02, 2.98, 2.18], [-1.02, 3.08, 2.08]], 0.075, MAT.steelDark, true);
    // tayanchlar (outrigger)
    this.outs = [];
    for (const z of [0.9, -4.25]) {
      box(g, [2.3, 0.32, 0.38], [0, 1.1, z], MAT.steelDark);
      for (const sd of [-1, 1]) {
        const beam = new THREE.Group(); beam.position.set(sd * 0.4, 1.1, z); g.add(beam);
        box(beam, [1.8, 0.24, 0.28], [sd * 0.5, 0, 0], Y); for (let i = 0; i < 4; i++) box(beam, [0.12, 0.245, 0.285], [sd * (0.92 + i * 0.12), 0, 0], i % 2 ? MAT.white : MAT.red, false); hose(beam, [[sd * 0.2, 0.14, 0], [sd * 0.8, 0.2, 0.03], [sd * 1.3, 0.14, 0]], 0.018);
        const jack = new THREE.Group(); jack.position.set(sd * 1.35, 0, 0); beam.add(jack);
        cyl(jack, 0.11, 0.11, 0.5, [0, -0.1, 0], MAT.steelDark, [0, 0, 0], 12);
        const rod = cyl(jack, 0.07, 0.07, 1, [0, -0.5, 0], MAT.chrome, [0, 0, 0], 10);
        const pad = cyl(jack, 0.32, 0.36, 0.08, [0, -0.4, 0], MAT.steelDark, [0, 0, 0], 16);
        this.outs.push({ beam, sd, rod, pad });
      }
    }
    for (const z of [3.55, 2.05, -2.15, -3.55]) for (const sd of [-1, 1]) this.addWheel(heavyWheel(0.57, 0.4, { side: sd, rimMat: MAT.rim, nuts: 10 }), sd * 1.07, 0.57, z, z > 0);
    freeze(g);
    // aylanuvchi qism
    const t = this.turret = new THREE.Group(); t.position.set(0, 1.47, -2.4); g.add(t);
    cyl(t, 1.12, 1.16, 0.2, [0, 0.12, 0], MAT.steelDark, [0, 0, 0], 40); cyl(t, 1.02, 1.02, 0.12, [0, 0.28, 0], MAT.chassis, [0, 0, 0], 40);
    mesh(t, planBody(roundPlan(-1.2, 1.2, -1.85, 0.75, 0.08), 0.16, 0.02), MAT.chassis, [0, 0.32, 0]);
    mesh(t, planBody(roundPlan(-1.18, 1.18, -1.72, -0.35, 0.08), 0.74, 0.05), Y, [0, 0.46, 0]);                              // dvigatel qutisi
    for (const x of [-0.72, 0.42]) mesh(t, sideProfile([[-1.6, 0.46], [-1.5, 1.5], [-1.1, 1.98], [-0.65, 1.98], [0.2, 1.15], [0.9, 0.85], [1.05, 0.46]], 0.09, 0.015), Y, [x, 0, 0]);   // strela minorasi
    for (const y of [0, 0.3, 0.6]) mesh(t, planBody([[-1.2, -1.75], [-1.2, -2.3], [-0.9, -2.58], [0.9, -2.58], [1.2, -2.3], [1.2, -1.75]], 0.28, 0.035), y === 0.3 ? MAT.yellowDark : Y, [0, 0.4 + y, 0]);   // yig'ma qarshi og'irlik
    hazard(t, 1.6, 0.12, [0, 0.55, -2.585], 8);
    for (const sd of [-1, 1]) { for (let k = 0; k < 7; k++) box(t, [0.014, 0.03, 0.7], [sd * 1.186, 0.62 + k * 0.07, -1.0], MAT.black, false); lamp(t, MAT.redLamp, [0.16, 0.08, 0.02], [sd * 0.98, 0.84, -2.5]); }
    guard(t, [[-1.12, 1.2, -0.45], [-1.12, 1.2, -1.65]], 0.5, MAT.black, 0.018);
    // operator kabinasi: qiya old oyna
    shellCab(t, { x0: 0.52, x1: 1.4, side: [[-0.4, 0.64], [-0.4, 2.2], [0.86, 2.2], [1.22, 1.3], [1.26, 0.8], [1.16, 0.64]],
      windows: [[[-0.3, 1.2], [-0.3, 2.1], [0.05, 2.1], [0.05, 1.2]], [[0.15, 0.86], [0.15, 2.1], [0.8, 2.1], [1.12, 1.3], [1.15, 0.86]]],
      front: [[0.89, 2.18], [1.25, 1.3], [1.28, 0.82]], rear: [-0.38, 0.64, 2.16, 1.2], roof: [-0.44, 0.92, 2.25, 0.1, 0.06] });
    rbox(t, [0.6, 0.04, 0.6], [0.96, 2.31, 0.3], MAT.cabGlass, 0.015, false); for (const x of [0.66, 1.26]) { rbox(t, [0.18, 0.1, 0.08], [x, 2.3, 0.92], MAT.black, 0.02, false); lamp(t, MAT.lamp, [0.14, 0.07, 0.02], [x, 2.3, 0.965]); }
    pipe(t, [[1.42, 0.9, -0.1], [1.48, 0.95, -0.1], [1.48, 1.9, -0.1], [1.42, 1.95, -0.1]], 0.016);
    { const c2 = opInterior(t, 0.96, 0.695, 0.2, { hw: 0.4, zf: 1.0, h: 1.48, ozf: 0.68, mon: [-0.2, 0.62, 0.68], mw: 0.3, stem: 0.2, tracks: true }); ck.cabs.push(...c2.cabs); ck.mon1 = ck.mon; ck.mon = c2.mon; ck.pend1 = ck.pend; ck.jl = c2.jl; ck.jr = c2.jr; ck.tl = c2.tl; ck.tr = c2.tr; }
    ck.wipers.push({ arm: wiper(t, [0.62, 0.9, 1.31], 0.8, 0), rest: -1.5, dir: 1, sweep: 1.5 });
    this.drum = cyl(t, 0.36, 0.36, 1.1, [-0.2, 1.42, -1.3], MAT.steel, [0, 0, Math.PI / 2], 18);
    for (let i = 0; i < 8; i++) cyl(this.drum, 0.38, 0.38, 0.05, [0, -0.45 + i * 0.13, 0], MAT.black, [0, 0, 0], 18, false);
    cyl(t, 0.06, 0.07, 0.12, [0.95, 2.37, -0.22], MAT.amber, [0, 0, 0], 10, false);
    for (let i = 0; i < 4; i++) box(t, [0.32, 0.03, 0.2], [1.45, 0.25 + i * 0.25, 0.9], MAT.steel, false);
    for (const x of [-0.86, 0.46]) cyl(t, 0.42, 0.42, 0.04, [x, 1.42, -1.3], MAT.steelDark, [0, 0, Math.PI / 2], 26);
    for (const x of [-0.45, 0.15]) hose(t, [[x, 0.7, 0.5], [x, 1.1, 0.75], [x, 1.35, 0.3], [x, 1.6, -0.5]], 0.026);
    freeze(t);
    const boom = this.boom = new THREE.Group(); boom.position.set(-0.15, 1.75, -0.9); t.add(boom);
    mesh(boom, boomSec(0.88, 0.95, 9.2, 4.1), Y);
    for (const sd of [-1, 1]) mesh(boom, new THREE.CylinderGeometry(0.5, 0.5, 0.06, 24, 1, false, 0, Math.PI), MAT.yellowDark, [sd * 0.45, -0.05, 0.1], [0, 0, Math.PI / 2], false);
    for (const sd of [-1, 1]) { box(boom, [0.02, 0.1, 8.8], [sd * 0.45, -0.3, 4.2], MAT.black, false); lamp(boom, MAT.lamp, [0.05, 0.1, 0.14], [sd * 0.46, 0.25, 0.8]); }
    cyl(boom, 0.15, 0.15, 0.95, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 12);
    this.secs = [];
    let par = boom;
    const sz = [[0.74, 0.8, 8.8, 4.2], [0.6, 0.65, 8.6, 4.1], [0.47, 0.51, 8.4, 4.0]];
    for (const [w, h, L, c] of sz) { const sg = new THREE.Group(); par.add(sg); mesh(sg, boomSec(w, h, L, c), MAT.yellow); this.secs.push(sg); par = sg; }
    rbox(par, [0.6, 0.7, 0.5], [0, -0.05, 8.35], MAT.yellowDark, 0.06);
    for (const sx of [-0.12, 0.12]) cyl(par, 0.3, 0.3, 0.08, [sx, -0.2, 8.5], MAT.steel, [0, 0, Math.PI / 2], 18);
    for (let i = 0; i < 4; i++) box(par, [0.49, 0.53, 0.12], [0, 0, 7.45 + i * 0.24], i % 2 ? MAT.red : MAT.white, false);
    this.tip = anchor(par, [0, -0.45, 8.5]); this.tipTop = anchor(par, [0, 0.12, 8.5]);
    this.drumPt = anchor(t, [-0.2, 1.8, -1.3]);
    freeze(boom);
    this.luff = new Hyd(t, anchor(t, [-0.15, 0.6, 0.9]), anchor(boom, [0, -0.48, 3.2]), 0.19, 0.12, 0.6);
    // ilgak bloki
    const hm = this.hookMesh = new THREE.Group();
    rbox(hm, [0.55, 0.72, 0.36], [0, 0.32, 0], Y, 0.06);
    for (const sx of [-0.3, 0.3]) cyl(hm, 0.26, 0.26, 0.05, [sx, 0.5, 0], MAT.steel, [0, 0, Math.PI / 2], 16);
    cyl(hm, 0.07, 0.07, 0.25, [0, -0.12, 0], MAT.steel, [0, 0, 0], 10);
    mesh(hm, new THREE.TorusGeometry(0.2, 0.055, 8, 18, Math.PI * 1.55), MAT.steelDark, [0, -0.4, 0], [0, 0, -0.6]);
    scene.add(hm);
    this.cableGeo = new THREE.BufferGeometry(); this.cableGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
    this.cableLine = new THREE.LineSegments(this.cableGeo, new THREE.LineBasicMaterial({ color: 0x1a1a1a })); this.cableLine.frustumCulled = false; scene.add(this.cableLine);
    this.applyArm();
  }
  applyArm() {
    this.turret.rotation.y = this.swing; this.boom.rotation.x = -this.boomA;
    this.secs.forEach((s, i) => { s.position.z = clamp(this.ext - i * 3, 0, 3); });   // seksiyalar navbat bilan chiqadi
    for (const o of this.outs) {
      o.beam.position.x = o.sd * (0.4 + 1.55 * this.out);
      const reach = 1.1 * (1 - this.level * 0) + 0.05;
      const len = 0.15 + this.out * (reach - 0.05) + this.level * 0.18;
      o.rod.scale.y = Math.max(0.05, len); o.rod.position.y = -0.3 - len / 2; o.pad.position.y = -0.3 - len;
    }
  }
  /** Yuk radiusi va shu radiusda ruxsat etilgan yuk (yuk jadvali): uzoqda kran kuchsiz */
  radius() { return Math.max(2.5, (9 + this.ext) * Math.cos(this.boomA) - 0.9); }
  capAt(R) { return clamp(31 / R - 0.25, 0.6, 12); }
  setPose(x, z, yaw) { this.lean = this.leanV = 0; this.tipped = false; super.setPose(x, z, yaw); }
  /** Ortiqcha yukda kran yuk tomondagi tayanchlari ustida og'adi; muvozanat yo'qolsa — ag'dariladi */
  tipDyn(dt) {
    const q = this.held && this.hung ? this.held.t ?? STONE_T : 0, R = this.radius(); this.ohm = q / this.capAt(R);
    if (!this.tipped) this.leanA = this.yaw + this.swing;
    if (this.tipped) { this.leanV += Math.sin(0.25 + this.lean) * 2.6 * dt; this.lean += this.leanV * dt; if (this.lean > 0.62) { this.lean = 0.62; if (this.leanV > 0.35) this.onCrash?.(this.leanV); this.leanV *= -0.18; } return; }
    const T = Math.max(0, this.ohm - 1.12); this.leanV += (T * 1.1 - Math.max(0, this.lean) * 5 * (T > 0.28 ? 0.35 : 1) - this.leanV * 2.2) * dt; this.lean += this.leanV * dt; if (this.lean < 0) { if (this.leanV < -0.05) this.onCrash?.(0.2); this.lean = 0; this.leanV = 0; }
    if (this.lean > 0.13) { this.tipped = true; this.onTip?.(); }
  }
  place(dt, snap) {
    super.place(dt, snap); if (!this.lean) return;
    const dx = Math.sin(this.leanA), dz = Math.cos(this.leanA), k = 2.6, g = this.group; qT.setFromAxisAngle(tB.set(dz, 0, -dx), this.lean);
    tA.set(-dx * k, 0, -dz * k).applyQuaternion(qT); g.position.x += dx * k + tA.x; g.position.y += tA.y; g.position.z += dz * k + tA.z; g.quaternion.premultiply(qT);
  }
  cabView() { return this.out > 0.5 ? { frame: this.turret, pos: [0.96, 1.95, 0.4], pitch: -0.05 } : { frame: this.group, pos: [0.55, 2.86, 2.74 + this.cabDz], pitch: -0.23 }; }
  updateCockpit(dt) {
    const ck = this.ck, i = this.inp || {}, k = 1 - Math.exp(-12 * dt), A = 0.38, vf = this.vf;
    ck.jl.rotation.z = lerp(ck.jl.rotation.z, -(i.swing || 0) * A, k); ck.jl.rotation.x = lerp(ck.jl.rotation.x, (i.cable || 0) * A, k);
    ck.jr.rotation.x = lerp(ck.jr.rotation.x, -(i.boom || 0) * A, k); ck.jr.rotation.z = lerp(ck.jr.rotation.z, (i.tele || 0) * A, k);
    runWipers(ck.wipers, ck.wst, dt, 2.4);
  }
  update(dt, inp) {
    if (this.tipped) inp = null; if (inp) { inp = { ...inp }; this.lim = 0; if (this.held && this.hung && !this.byp && this.ohm > 1) { if (inp.boom < 0 || inp.tele > 0 || inp.cable < 0) this.lim = 1; inp.boom = Math.max(0, inp.boom); inp.tele = Math.min(0, inp.tele); inp.cable = Math.max(0, inp.cable); } }
    this.inp = inp; this._dt = dt; this.tipDyn(dt);
    const wantArm = inp && (inp.swing || inp.boom || inp.tele || inp.cable);
    const wantDrive = inp && Math.abs(inp.y) > 0.1;
    if (wantDrive) { this.out = Math.max(0, this.out - dt * 0.7); this.cable = Math.max(1.2, this.cable - dt * 4); this.ext = Math.max(0, this.ext - dt * 3); }
    else if (wantArm && Math.abs(this.vf) < 0.4) this.out = Math.min(1, this.out + dt * 0.8);
    this.level = this.out;
    const r = driveWheeled(this, dt, inp, { kw: 210, vmax: 19, drive: 0.7, mass: 22 + (this.held ? this.held.t ?? STONE_T : 0), wb: 6, tire: 1, mudLoad: 0.9, loadRatio: 0.5, canDrive: this.out < 0.02 });
    this.place(dt);
    this.arm = 0;
    if (inp && this.out > 0.95) {
      // uzun strela va og'ir yuk: burilish sekin boshlanadi va sekin to'xtaydi, korpus tayanchlarda bukiladi
      const M = this.held ? this.held.t ?? STONE_T : 0, I = 1 + M * 0.09 + this.ext * 0.08, S = this.sv || (this.sv = {}), ds = this.servo('sw', inp.swing * 0.7, dt, 2.2 / I, 3 / I), db = this.servo('bm', inp.boom * 0.4 / (1 + (inp.boom > 0 ? M * 0.035 : 0)), dt, 3.4, 4.2); this.servo('te', inp.tele * 1.8, dt, 3, 5); this.servo('cb', inp.cable * 3.2 / (1 + (inp.cable < 0 ? M * 0.05 : 0)), dt, 4, 6);
      const cs = Math.cos(this.swing), sn = Math.sin(this.swing); this.kick(0, (-db * cs + ds * 0.25 * sn) * 0.4 * (1 + M * 0.1), (ds * 0.25 * cs + db * sn) * 0.4 * (1 + M * 0.1)); if (this.rk) { this.rk.T[1] = -M * 0.0011 * cs; this.rk.T[2] = -M * 0.0011 * sn; }
      this.swing += S.sw * dt;
      this.boomA = clamp(this.boomA + S.bm * dt, 0.1, 1.35);
      this.ext = clamp(this.ext + S.te * dt, 0, 9);
      const oc = this.cable;
      this.cable = clamp(this.cable + S.cb * dt, 1.2, 28);
      this.drum.rotation.x += (this.cable - oc) * 2.5;
      this.arm = (inp.swing || inp.boom || inp.tele || inp.cable) ? 1 : 0;
    }
    this.applyArm();
    this.lastR = r;
  }
  updateVisual() { this.luff.update(); this.updateCockpit(this._dt || 1 / 60); }
}
