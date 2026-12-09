/* Texnika: Kamaz (samosval), Ekskavator, Avtokran — batafsil modellar va fizika */
import { THREE, G, T, MAT, scene, clamp, lerp, box, rbox, cyl, mesh, sideProfile, makeTire, makeWheel, Hyd } from './core.js';
import { terrainH, baseH, surface, SandField, STREAM } from './world.js';
const STREAM_WL = () => STREAM.WL;
import { emit, puff, addMark, COL } from './fx.js';
import { IM, gauge, steeringWheel, lever, pedal, wiper, screen, freeze } from './cockpit.js';

export const STONE_T = 2.5, SAND_DENS = 1.6;
const tA = new THREE.Vector3(), tB = new THREE.Vector3();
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
/** Operator o'rindig'i, joystiklar konsoli */
export function opInterior(t, cx, fy, sz) {
  const ck = {};
  box(t, [0.4, 0.26, 0.4], [cx, fy + 0.15, sz], IM.floor, false);
  rbox(t, [0.5, 0.13, 0.48], [cx, fy + 0.34, sz], IM.seat, 0.05, false);
  const bk = rbox(t, [0.5, 0.66, 0.13], [cx, fy + 0.72, sz - 0.25], IM.seat, 0.05, false); bk.rotation.x = -0.14;
  rbox(t, [0.28, 0.18, 0.09], [cx, fy + 1.13, sz - 0.31], IM.seat, 0.04, false);
  for (const sd of [-1, 1]) {
    rbox(t, [0.13, 0.3, 0.56], [cx + sd * 0.32, fy + 0.3, sz + 0.06], IM.dash, 0.04, false);
    rbox(t, [0.1, 0.06, 0.3], [cx + sd * 0.32, fy + 0.48, sz - 0.08], IM.seat, 0.03, false);
    for (let i = 0; i < 3; i++) box(t, [0.025, 0.012, 0.025], [cx + sd * 0.32 + (i - 1) * 0.035, fy + 0.455, sz + 0.27], i === 1 ? IM.red : MAT.steel, false);
  }
  ck.jl = lever(t, [cx + 0.32, fy + 0.45, sz + 0.17], 0.13, 0.028); ck.jr = lever(t, [cx - 0.32, fy + 0.45, sz + 0.17], 0.13, 0.028);
  return ck;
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
    this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = 0; this.sink = 0; this.steer = 0; this.spd = 0;
    this.y = terrainH(x, z); this.vy = 0; this.ay = 0; this._marks = null; this.place(1, true);
  }
  place(dt, snap) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;
    const cL = this.contactL || this.halfL;   // tayanch uzunligi (gusenitsa yerga tegadigan qism)
    const hf = terrainH(this.x + fx * cL, this.z + fz * cL), hb = terrainH(this.x - fx * cL, this.z - fz * cL);
    const cW = this.contactW || this.halfW;
    const hl = terrainH(this.x + lx * cW, this.z + lz * cW), hr = terrainH(this.x - lx * cW, this.z - lz * cW);
    const tp = Math.atan2(hf - hb, 2 * cL), tr = Math.atan2(hl - hr, 2 * cW);
    const k = snap ? 1 : 1 - Math.exp(-10 * dt);
    this.pitch = lerp(this.pitch, tp, k); this.roll = lerp(this.roll, tr, k);
    const ty = Math.max((hf + hb + hl + hr) / 4, terrainH(this.x, this.z) - 0.3);
    const ny = snap ? ty : lerp(this.y, ty, 1 - Math.exp(-16 * dt));
    if (!snap && dt > 0) { const vy = (ny - this.y) / dt; this.ay = lerp(this.ay, (vy - this.vy) / dt, 0.35); this.vy = vy; }
    this.y = ny;
    const lev = this.level;
    this.group.position.set(this.x, this.y - this.sink * 0.65 + lev * 0.18, this.z);
    this.group.rotation.set(-this.pitch * (1 - lev * 0.9), this.yaw, this.roll * (1 - lev * 0.9), 'YXZ');
    if (this.wheels.length && dt > 0) this.suspend(dt);
  }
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
  spinWheels(dist) {
    for (const w of this.wheels) w.spin.rotation.x += dist / w.r;
    for (const w of this.steerWheels) w.outer.rotation.y = this.steer;
  }
  trackMarks() {
    if (!this.markPts.length) return;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;
    if (!this._marks) this._marks = this.markPts.map(() => null);
    this.markPts.forEach((m, i) => {
      const x = this.x + lx * m.x + fx * m.z, z = this.z + lz * m.x + fz * m.z;
      const last = this._marks[i];
      if (!last) { this._marks[i] = [x, z]; return; }
      const d = Math.hypot(x - last[0], z - last[1]);
      if (d < 0.7) return;
      if (d < 3) {
        const s = surface(x, z), y = terrainH(x, z);
        const onPad = s.pad.dp > 0.5 && !s.sand;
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
      if ((s.road || s.sand || s.pad.q > 0.5) && Math.random() < spd / 14) {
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
    emit(x, STREAM_WL() + 0.05, z, fz * sd * (1 + sp) + fx * sp * 0.6 + (Math.random() - 0.5), 1.2 + Math.random() * 2 + v.thr, -fx * sd * (1 + sp) + fz * sp * 0.6 + (Math.random() - 0.5), COL.water, 1.1, 1);
  }
  return towed ? 1 : 1 - 0.94 * deep;
}
export function driveWheeled(v, dt, inp, P) {
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), lx = fz, lz = -fx;
  let vf = v.vx * fx + v.vz * fz, vl = v.vx * lx + v.vz * lz;
  const s = surface(v.x, v.z);
  const thr = inp ? inp.y : 0, st = inp ? inp.x : 0, brake = inp ? inp.brake : true;
  v.thr = Math.abs(thr);
  let acc = 0;
  if (thr && P.canDrive) {
    const power = P.power * P.baseMass / P.mass;
    if (thr > 0) acc = thr * (vf < -0.3 ? 12 : power); else acc = thr * (vf > 0.3 ? 12 : power * 0.5);
  }
  const wMul = waterDrag(v, s, dt, (v.towSpd || 0) > 0.2); acc *= wMul;
  // chuqur botgan: g'ildiraklar joyida aylanadi, loy sachraydi
  if (v.sink > 0.88 && s.mud > 0.3 && !s.road) { acc *= 0.3; if (thr && Math.random() < 0.6) for (const sd of [-1, 1]) emit(v.x - fx * v.halfL * 0.6 + lx * sd * v.halfW, v.y + 0.1, v.z - fz * v.halfL * 0.6 + lz * sd * v.halfW, -fx * thr * 3 + (Math.random() - 0.5), 2 + Math.random() * 2.5, -fz * thr * 3 + (Math.random() - 0.5), COL.mud, 1.2, 1); }
  const hf = terrainH(v.x + fx * v.halfL, v.z + fz * v.halfL), hb = terrainH(v.x - fx * v.halfL, v.z - fz * v.halfL);
  acc -= 9.8 * Math.sin(Math.atan2(hf - hb, 2 * v.halfL));
  acc -= (0.02 + 0.02 * s.mud) * vf * Math.abs(vf);
  vf += acc * dt;
  const mudRes = s.mud * (1.6 + 6 * v.sink) * P.mudLoad / (1 + 0.4 * P.tire);
  const fric = 0.3 + mudRes + (brake ? 12 : 0) + (thr ? 0 : 0.5) + (s.sand ? 0.8 : 0) + 7 * (1 - wMul);
  const dv = fric * dt; vf = Math.abs(vf) <= dv ? 0 : vf - Math.sign(vf) * dv;
  const grip = 9 * (1 - 0.62 * s.rain) * (1 - 0.45 * s.mud) * (1 + 0.15 * P.tire);
  vl *= Math.exp(-grip * dt);
  const maxS = 0.6 / (1 + Math.abs(vf) * 0.06);
  v.steer = lerp(v.steer, -st * maxS, 1 - Math.exp(-5 * dt));
  const yawRate = vf / P.wb * Math.tan(v.steer);
  v.yaw += yawRate * dt;
  v.vx = fx * vf + lx * vl; v.vz = fz * vf + lz * vl;
  v.x += v.vx * dt; v.z += v.vz * dt;
  const towed = (v.towSpd || 0) > 0.2; v.towSpd = 0;
  if (s.mud > 0.05) v.sink = clamp(v.sink + dt * ((towed ? 0 : 1) * s.mud * (0.08 + 0.26 * P.loadRatio) * (s.road ? 0.5 : 1.8) - Math.abs(vf) * 0.045), 0, 1); // yo'ldan tashqari botqoq ikki baravar yopishqoq
  else v.sink = Math.max(0, v.sink - dt * 0.6);
  v.spinWheels(vf * dt); v.splash(vf, s); v.trackMarks();
  return { vf, s, yawRate };
}

export function kamazInterior(g) {
    // pol, devorlar, ship
    box(g, [2.2, 0.04, 2.2], [0, 1.5, 2.85], IM.floor, false);
    box(g, [2.2, 0.03, 1.92], [0, 3.18, 2.72], IM.liner, false);
    box(g, [2.2, 1.65, 0.03], [0, 2.33, 1.82], IM.panel, false);
    rbox(g, [0.62, 0.3, 1.0], [0, 1.64, 2.95], IM.floor, 0.06, false);
    for (const sd of [-1, 1]) {
      const X = sd * 1.1;
      box(g, [0.04, 0.9, 1.92], [X, 1.97, 2.76], IM.panel, false);
      rbox(g, [0.09, 0.07, 0.6], [sd * 1.06, 2.3, 3.0], IM.dash, 0.03, false);
      box(g, [0.04, 0.17, 1.92], [X, 3.12, 2.76], IM.liner, false);
      box(g, [0.04, 0.55, 0.44], [X, 2.8, 2.68], IM.panel, false);
      box(g, [0.04, 0.55, 0.25], [X, 2.8, 1.93], IM.panel, false);
      strut(g, sd * 1.04, [4.0, 2.36], [3.8, 3.1], 0.08, 0.1, IM.dash, false);
      box(g, [0.03, 0.04, 0.16], [sd * 1.075, 2.15, 3.3], MAT.chrome, false);
      const vz = box(g, [0.56, 0.025, 0.17], [sd * 0.55, 3.14, 3.5], IM.liner, false); vz.rotation.x = 0.12;
      // o'rindiqlar
      const x = sd * 0.55;
      box(g, [0.42, 0.34, 0.42], [x, 1.68, 2.36], IM.floor, false);
      rbox(g, [0.54, 0.15, 0.52], [x, 1.92, 2.36], IM.seat, 0.06, false);
      const bk = rbox(g, [0.54, 0.78, 0.14], [x, 2.36, 2.08], IM.seat, 0.06, false); bk.rotation.x = -0.12;
      rbox(g, [0.3, 0.2, 0.1], [x, 2.86, 2.0], IM.seat, 0.04, false);
    }
    // asboblar paneli
    rbox(g, [2.2, 0.44, 0.52], [0, 2.12, 3.8], IM.dash, 0.08, false);
    rbox(g, [0.64, 0.14, 0.3], [0.55, 2.4, 3.62], IM.dash, 0.05, false);
    rbox(g, [0.5, 0.5, 0.36], [0.02, 1.88, 3.55], IM.dash, 0.06, false);   // markaziy konsol
    box(g, [0.18, 0.06, 0.01], [-0.05, 2.12, 3.535], MAT.black, false);       // radio
    for (let i = 0; i < 4; i++) box(g, [0.03, 0.03, 0.02], [0.13 - i * 0.05, 2.0, 3.53], i === 0 ? IM.red : MAT.steel, false);
    const cl = new THREE.Group(); cl.position.set(0.55, 2.26, 3.49); cl.rotation.x = 0.35; g.add(cl);
    box(cl, [0.5, 0.21, 0.01], [0, 0, 0.012], MAT.black, false);
    const R = [0, Math.PI, 0];
    const ck = { wst: { ph: 0 } };
    ck.speed = gauge(cl, 'speed', 0.075, [0.14, 0, 0], R); ck.rpm = gauge(cl, 'rpm', 0.075, [-0.14, 0, 0], R);
    ck.fuel = gauge(cl, 'fuel', 0.033, [0, 0.055, 0], R); ck.temp = gauge(cl, 'temp', 0.033, [0, -0.05, 0], R);
    ck.lamps = [];
    for (let i = 0; i < 4; i++) { const m = new THREE.MeshBasicMaterial({ color: [0xff3b30, 0xffb300, 0x34c759, 0x2f80ff][i] }); ck.lamps.push(m); box(cl, [0.022, 0.014, 0.004], [-0.06 + i * 0.04, -0.093, -0.002], m, false); }
    ck.wheel = steeringWheel(g, [0.55, 2.28, 3.2], -2.214, 0.22);
    ck.gas = pedal(g, [0.38, 1.62, 3.42]); ck.brake = pedal(g, [0.58, 1.62, 3.42], 0.1, 0.12); ck.clutch = pedal(g, [0.76, 1.62, 3.42], 0.08, 0.12);
    ck.gear = lever(g, [0.18, 1.79, 3.05], 0.42, 0.035); ck.gear.rotation.z = 0.15;
    ck.dump = lever(g, [0.3, 1.79, 2.7], 0.2, 0.025, IM.red);
    ck.wipers = [];
    for (const x of [0.5, -0.62]) {
      const arm = wiper(g, [x, 2.4, 4.075], 0.62, -0.268);
      ck.wipers.push({ arm, rest: Math.PI / 2 + 0.06, dir: -1, sweep: 1.45 });
    }
    return ck;
}
/** KamAZ-65115 kabinasi: tashqi qobiq + salon. dz — bo'ylama siljish */
export function kamazCab(parent, dz, O) {
  const g = new THREE.Group(); g.position.z = dz; parent.add(g);
  const cabOut = [[1.72, 1.22], [4.02, 1.22], [4.1, 1.55], [4.08, 2.3], [3.86, 3.12], [3.6, 3.3], [1.72, 3.3]];
  const winF = [[2.9, 2.42], [3.97, 2.42], [3.78, 3.06], [2.9, 3.06]], winR = [[2.06, 2.55], [2.46, 2.55], [2.46, 3.04], [2.06, 3.04]];
  const sideG = holedPanel(cabOut, [winF, winR], 0.07);
  for (const sd of [-1, 1]) mesh(g, sideG, O, [sd * 1.16, 0, 0]);
  box(g, [2.2, 1.1, 0.08], [0, 1.78, 4.05], O);                          // old panel
  for (const sd of [-1, 1]) cyl(g, 0.1, 0.1, 1.06, [sd * 1.1, 1.78, 4.0], O, [0, 0, 0], 12); // yumaloq old burchaklar
  rbox(g, [2.4, 0.12, 1.98], [0, 3.25, 2.62], O, 0.06);                  // tom
  strut(g, 0, [3.6, 3.3], [3.86, 3.12], 2.32, 0.1, O);
  box(g, [2.36, 2.08, 0.08], [0, 2.26, 1.76], O);                         // orqa devor
  for (const sd of [-1, 1]) strut(g, sd * 1.1, [4.08, 2.32], [3.86, 3.12], 0.12, 0.1, O);
  box(g, [2.24, 0.1, 0.12], [0, 2.33, 4.07], O);
  const ws = box(g, [2.14, 0.84, 0.02], [0, 2.72, 3.975], MAT.glass, false); ws.rotation.x = -0.268;
  box(g, [2.3, 1.72, 0.02], [0, 2.3, 1.71], MAT.black, false);
  const vis = box(g, [2.3, 0.04, 0.3], [0, 3.27, 3.92], MAT.plastic); vis.rotation.x = 0.18;
  for (const sx of [-0.45, 0, 0.45]) lamp(g, MAT.amber, [0.14, 0.06, 0.07], [sx, 3.33, 3.4]);
  // panjara: qora panel, gorizontal plankalar
  rbox(g, [1.66, 0.52, 0.05], [0, 1.72, 4.1], MAT.black, 0.02, false);
  for (let i = 0; i < 6; i++) box(g, [1.6, 0.028, 0.045], [0, 1.51 + i * 0.085, 4.13], MAT.steelDark, false);
  box(g, [1.7, 0.06, 0.05], [0, 2.02, 4.11], MAT.chrome, false);
  // bamper va undagi faralar
  rbox(g, [2.56, 0.46, 0.38], [0, 1.0, 4.1], MAT.steelDark, 0.06);
  box(g, [2.5, 0.05, 0.04], [0, 1.2, 4.3], MAT.black, false);
  box(g, [0.52, 0.11, 0.02], [0, 0.92, 4.3], MAT.white, false);
  for (const sx of [-0.42, 0.42]) mesh(g, new THREE.TorusGeometry(0.07, 0.022, 6, 12), MAT.red, [sx, 0.78, 4.3], [0, Math.PI / 2, 0]);
  for (const sd of [-1, 1]) {
    rbox(g, [0.62, 0.24, 0.06], [sd * 0.92, 1.05, 4.29], MAT.black, 0.03, false);
    lamp(g, MAT.lamp, [0.24, 0.16, 0.02], [sd * 1.04, 1.05, 4.325]); lamp(g, MAT.lamp, [0.16, 0.14, 0.02], [sd * 0.76, 1.05, 4.325]);
    lamp(g, MAT.amber, [0.12, 0.08, 0.02], [sd * 1.0, 1.5, 4.12]);
    const X = sd * 1.2;
    mesh(g, holedPanel(winF, [], 0.012, 0), MAT.glass, [sd * 1.155, 0, 0], [0, 0, 0], false);
    box(g, [0.012, 0.49, 0.4], [sd * 1.155, 2.795, 2.26], MAT.glass, false);
    box(g, [0.012, 1.85, 0.02], [X, 2.25, 2.62], MAT.black, false);
    box(g, [0.012, 0.02, 1.25], [X, 1.38, 3.3], MAT.black, false);
    box(g, [0.03, 0.05, 0.2], [X + sd * 0.01, 2.2, 2.78], MAT.chrome, false);
    box(g, [0.012, 0.05, 2.3], [X, 2.32, 2.9], MAT.black, false);              // shisha osti zich qistirma
    // ko'zgular (kronshteyn + katta va keng burchakli)
    cyl(g, 0.018, 0.018, 0.42, [sd * 1.38, 2.98, 3.7], MAT.black, [0, 0, Math.PI / 2], 6, false);
    cyl(g, 0.018, 0.018, 0.42, [sd * 1.38, 2.45, 3.7], MAT.black, [0, 0, Math.PI / 2], 6, false);
    rbox(g, [0.07, 0.42, 0.22], [sd * 1.6, 2.78, 3.7], MAT.plastic, 0.03); box(g, [0.05, 0.37, 0.01], [sd * 1.6, 2.78, 3.585], MAT.mirror, false);
    rbox(g, [0.07, 0.2, 0.2], [sd * 1.6, 2.42, 3.7], MAT.plastic, 0.03); box(g, [0.05, 0.16, 0.01], [sd * 1.6, 2.42, 3.595], MAT.mirror, false);
    // zinapoyalar, qanot
    box(g, [0.34, 0.04, 0.46], [sd * 1.0, 0.8, 3.05], MAT.steel); box(g, [0.34, 0.04, 0.46], [sd * 1.04, 1.12, 3.02], MAT.steel);
    box(g, [0.04, 0.5, 0.46], [sd * 1.18, 0.95, 3.04], MAT.black, false);
    fender(g, 0.72, 0.52, [sd * 1.03, 0.6, 2.85]);
    rbox(g, [0.54, 0.08, 0.95], [sd * 1.03, 1.3, 3.25], O, 0.03);
  }
  const ck = kamazInterior(g);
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
      box(g, [0.75, 0.05, 3.1], [sd * 0.98, 1.22, -2.42], MAT.steelDark);
      box(g, [0.62, 0.5, 0.03], [sd * 0.98, 0.62, -3.82], MAT.black);
      box(g, [0.56, 0.5, 0.03], [sd * 1.0, 0.65, 1.95], MAT.black);
      rbox(g, [0.4, 0.18, 0.08], [sd * 1.0, 1.15, -4.62], MAT.black, 0.03, false);
      lamp(g, MAT.redLamp, [0.16, 0.12, 0.02], [sd * 1.08, 1.15, -4.67]); lamp(g, MAT.amber, [0.12, 0.12, 0.02], [sd * 0.9, 1.15, -4.67]);
    }
    box(g, [0.5, 0.12, 0.02], [0, 0.95, -4.66], MAT.white, false);
    box(g, [2.2, 0.14, 0.14], [0, 0.72, -4.55], MAT.steelDark); for (const sx of [-0.7, 0.7]) box(g, [0.1, 0.35, 0.1], [sx, 0.9, -4.5], MAT.steelDark, false);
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
    for (const sd of [-1, 1]) {
      box(bed, [0.08, 1.26, 4.46], [sd * 1.21, 0.76, 2.2], MAT.bed);
      rbox(bed, [0.16, 0.13, 4.52], [sd * 1.25, 1.42, 2.2], MAT.bed, 0.04);
      for (let i = 0; i < 5; i++) box(bed, [0.08, 1.22, 0.12], [sd * 1.27, 0.74, 0.3 + i * 0.95], MAT.bed, false);
      box(bed, [0.1, 0.12, 4.46], [sd * 1.27, 0.12, 2.2], MAT.bed, false);
      cyl(bed, 0.05, 0.05, 0.2, [sd * 1.05, 1.36, 0.0], MAT.steel, [0, 0, Math.PI / 2], 8, false);
    }
    box(bed, [2.5, 1.72, 0.1], [0, 0.86, 4.42], MAT.bed);
    for (let i = 0; i < 3; i++) box(bed, [2.4, 0.1, 0.1], [0, 0.4 + i * 0.5, 4.5], MAT.bed, false);
    box(bed, [2.5, 0.08, 1.05], [0, 1.74, 4.92], MAT.bed);
    for (const sx of [-1.15, 1.15]) { const s = box(bed, [0.06, 0.08, 0.75], [sx, 1.45, 4.75], MAT.bed, false); s.rotation.x = -0.45; }
    const tg = this.tailgate = new THREE.Group(); tg.position.set(0, 1.36, -0.03); bed.add(tg);
    box(tg, [2.5, 1.25, 0.08], [0, -0.62, 0], MAT.bed);
    for (let i = 0; i < 3; i++) box(tg, [2.4, 0.08, 0.06], [0, -0.25 - i * 0.38, -0.06], MAT.bed, false);
    freeze(bed);
    this.bedF = new SandField({ cx: 0, cz: 2.2, w: 2.32, d: 4.25, nx: 12, nz: 22, parent: bed, y0: 0.16, maxH: 1.75, hide: -0.07, uvScale: 0.6 });
    // ko'taruvchi gidravlika
    this.dumpHyd = new Hyd(g, anchor(g, [0, 1.12, 0.95]), anchor(bed, [0, 0.0, 4.25]), 0.15, 0.1, 0.62);
    // g'ildiraklar
    for (const sd of [-1, 1]) {
      this.addWheel(makeWheel(0.56, 0.42, { side: sd }), sd * 1.03, 0.56, 2.85, true);
      this.addWheel(makeWheel(0.56, 0.66, { side: sd, dual: true }), sd * 0.93, 0.56, -1.75);
      this.addWheel(makeWheel(0.56, 0.66, { side: sd, dual: true }), sd * 0.93, 0.56, -3.1);
    }
    // faralar nuri
    this.head = new THREE.SpotLight(0xfff0d0, 0, 70, 0.55, 0.6, 1.2); this.head.position.set(0, 1.5, 4.2);
    this.head.target.position.set(0, 0.2, 22); g.add(this.head, this.head.target);
  }
  updateCockpit(dt) {
    const ck = this.ck, inp = this.inp || {}, vf = this.vf;
    ck.wheel.rotation.z = Math.PI - this.steer * 4.2;
    ck.speed.set(Math.abs(vf) * 3.6 / 100, dt);
    ck.rpm.set(0.27 + this.thr * 0.45 + Math.min(0.25, Math.abs(vf) * 0.012), dt);
    ck.fuel.set(this.fuel / 100, dt); ck.temp.set(0.5 + this.thr * 0.08, dt);
    const brk = inp.brake || (inp.y < 0 && vf > 0.3) || (inp.y > 0 && vf < -0.3);
    ck.gas.rotation.x = lerp(ck.gas.rotation.x, !brk && inp.y ? Math.abs(inp.y) * 0.4 : 0, 0.3);
    ck.brake.rotation.x = lerp(ck.brake.rotation.x, brk ? 0.45 : 0, 0.3);
    ck.gear.rotation.x = lerp(ck.gear.rotation.x, vf < -0.2 || (inp.y < 0 && vf < 0.3) ? 0.3 : Math.abs(vf) > 0.2 ? -0.28 : 0, 0.15);
    ck.dump.rotation.x = lerp(ck.dump.rotation.x, inp.dumpUp ? -0.5 : inp.dumpDown ? 0.5 : 0, 0.2);
    ck.lamps[0].color.setHex(brk || this.fuel <= 0 ? 0xff3b30 : 0x3a0e0c);
    ck.lamps[1].color.setHex(this.fuel < 15 ? 0xffb300 : 0x3a2a05);
    ck.lamps[2].color.setHex(this.head.intensity > 0 ? 0x34c759 : 0x0c2a12);
    ck.lamps[3].color.setHex(this.bedA > 0.02 ? 0x2f80ff : 0x0a1a3a);
    runWipers(ck.wipers, ck.wst, dt);
  }
  cabView() { return { frame: this.group, pos: [0.55, 2.82, 2.42], pitch: -0.1 }; }
  cap() { return 12 + 4 * G.state.up.body; }
  stones() { return G.blocks.filter(b => b.state === 'truck'); }
  loadT() { return this.sand + this.stones().length * STONE_T; }
  addSandLocal(lx, lz, vol) { const over = this.bedF.add(lx, lz, vol, 0.75); this.sand += (vol - over) * SAND_DENS; return over; }
  syncSand() {
    const v = this.sand / SAND_DENS, cur = this.bedF.volume();
    if (v < 0.005) { this.sand = 0; this.bedF.clear(); return; }
    if (cur > 1e-3) this.bedF.scale(v / cur); else this.bedF.add(0, 2.2, v, 1.2);
  }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const load = this.loadT(), cap = this.cap();
    this.bedF.maxH = 1.75 + 0.3 * G.state.up.body;
    this.lastR = driveWheeled(this, dt, inp, { power: 13 + 4 * G.state.up.motor, baseMass: 9, mass: 9 + load, wb: 5.2, tire: G.state.up.tire, mudLoad: 0.6 + load / cap, loadRatio: load / cap, canDrive: this.fuel > 0 });
    if (inp && inp.y) this.fuel = Math.max(0, this.fuel - Math.abs(inp.y) * dt * (0.25 + 0.02 * load));
    this.place(dt);
    this.arm = 0;
    if (inp) {
      if (inp.dumpUp) this.bedA = Math.min(0.9, this.bedA + dt * 0.42);
      if (inp.dumpDown) this.bedA = Math.max(0, this.bedA - dt * 0.6);
      this.arm = (inp.dumpUp || inp.dumpDown) ? 1 : 0;
    }
    this.bed.rotation.x = -this.bedA;
    this.tailgate.rotation.x = lerp(this.tailgate.rotation.x, this.bedA > 0.2 ? 1.2 : 0, 1 - Math.exp(-4 * dt));
    if (this.thr > 0.2 && Math.random() < 0.35 + this.thr * 0.4) {
      this.exhaust.getWorldPosition(tA);
      puff(tA.x, tA.y, tA.z, (Math.random() - 0.5) * 0.4, 1.4 + Math.random(), (Math.random() - 0.5) * 0.4, this.thr > 0.8 ? COL.smoke : [0.3, 0.3, 0.3], 1.6, -0.05);
    }
  }
  updateVisual() { this.bedF.update(); this.dumpHyd.update(); this.updateCockpit(this._dt || 1 / 60); }
}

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
  constructor() {
    super({ name: 'Ekskavator', icon: '🚜', halfL: 2.1, halfW: 1.3, camH: 3, camD: 15, cabCam: [0.78, 2.45, 0.55],
      circles: [{ z: -1.2, r: 1.7 }, { z: 1.2, r: 1.7 }], markPts: [{ x: 1.25, z: 0, w: 0.62 }, { x: -1.25, z: 0, w: 0.62 }] });
    this.boomA = 0.6; this.stickA = 1.5; this.bucketA = 1.0; this.load = 0; this.spd = 0; this.dBucket = 0; this.dStick = 0;
    const g = this.group, Y = MAT.yellow;
    this.blob(3.6, 5.2);
    // yurish qismi
    const beltG = makeBelt(3.4, 0.42, 0.6);
    this.beltMats = [];
    for (const sd of [-1, 1]) {
      const m = MAT.track.clone(); m.map = T.track.clone(); m.normalMap = T.trackN.clone(); m.map.needsUpdate = m.normalMap.needsUpdate = true; this.beltMats.push(m);
      mesh(g, beltG, m, [sd * 1.25, 0, 0]);
      box(g, [0.36, 0.5, 3.4], [sd * 1.25, 0.42, 0], MAT.chassis);
      cyl(g, 0.34, 0.34, 0.5, [sd * 1.25, 0.42, 1.7], MAT.steelDark, [0, 0, Math.PI / 2], 18);
      const spr = cyl(g, 0.36, 0.36, 0.42, [sd * 1.25, 0.42, -1.7], MAT.steelDark, [0, 0, Math.PI / 2], 12);
      for (let i = 0; i < 6; i++) cyl(g, 0.07, 0.07, 0.62, [sd * 1.25 + sd * 0.02, 0.42 + Math.cos(i) * 0.24, -1.7 + Math.sin(i) * 0.24], MAT.chrome, [0, 0, Math.PI / 2], 6, false);
      for (let i = 0; i < 5; i++) cyl(g, 0.16, 0.16, 0.5, [sd * 1.25, 0.18, -1.15 + i * 0.58], MAT.steel, [0, 0, Math.PI / 2], 12, false);
      for (const z of [-0.7, 0.7]) cyl(g, 0.1, 0.1, 0.3, [sd * 1.25, 0.78, z], MAT.steel, [0, 0, Math.PI / 2], 10, false);
    }
    box(g, [1.9, 0.48, 2.3], [0, 0.72, 0], MAT.chassis);
    cyl(g, 1.0, 1.0, 0.25, [0, 1.03, 0], MAT.steelDark, [0, 0, 0], 28);
    // yuqori qism
    const t = this.turret = new THREE.Group(); t.position.y = 1.15; g.add(t);
    // reja bo'yicha shakl: old tomoni to'g'ri, orqasi yoy (haqiqiy ekskavator kabi)
    const R = 1.36, ZC = -1.05, arc = (n, r = R) => { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; p.push([Math.cos(a) * r, ZC - Math.sin(a) * r]); } return p; };
    mesh(t, planBody([[1.35, 1.3], ...arc(16), [-1.35, 1.3]], 0.36, 0.04), Y, [0, 0, 0]);
    mesh(t, planBody([[1.37, ZC], ...arc(16, 1.37), [-1.37, ZC]], 0.1, 0.01), MAT.chassis, [0, 0.0, 0]);
    mesh(t, planBody([...arc(18), [-R, ZC + 0.02], [R, ZC + 0.02]], 0.92, 0.07), Y, [0, 0.36, 0]);           // qarshi og'irlik
    mesh(t, planBody([...arc(18, R + 0.005), [-R, ZC + 0.02], [R, ZC + 0.02]], 0.08, 0), MAT.chassis, [0, 0.4, 0]);
    lamp(t, MAT.redLamp, [0.12, 0.08, 0.02], [0.75, 0.95, ZC - 1.15]); lamp(t, MAT.redLamp, [0.12, 0.08, 0.02], [-0.75, 0.95, ZC - 1.15]);
    mesh(t, sideProfile([[ZC, 0.36], [-0.25, 0.36], [-0.25, 1.02], [-0.42, 1.17], [ZC, 1.2]], 2.68, 0.04), Y);                  // dvigatel kapoti
    for (let i = 0; i < 6; i++) box(t, [1.1, 0.02, 0.05], [-0.5, 1.2, -0.95 + i * 0.1], MAT.black, false);
    for (let i = 0; i < 5; i++) box(t, [0.02, 0.4, 0.06], [-1.35, 0.8, -0.95 + i * 0.14], MAT.black, false);
    box(t, [0.02, 0.7, 0.02], [-1.345, 0.75, -0.25], MAT.black, false);
    rbox(t, [0.85, 0.9, 1.55], [-0.925, 0.81, 0.525], Y, 0.06);                                           // asbob qutisi / bak
    box(t, [0.02, 0.8, 0.02], [-1.355, 0.8, 0.5], MAT.black, false); box(t, [0.02, 0.04, 0.12], [-1.36, 0.95, 0.3], MAT.chrome, false); box(t, [0.02, 0.04, 0.12], [-1.36, 0.95, 0.85], MAT.chrome, false);
    cyl(t, 0.08, 0.08, 0.55, [-0.65, 1.45, -0.75], MAT.steelDark, [0, 0, 0], 10); cyl(t, 0.085, 0.085, 0.06, [-0.65, 1.72, -0.75], MAT.black, [0.3, 0, 0], 10, false);
    rbox(t, [0.36, 0.3, 0.36], [-0.95, 1.33, -0.75], MAT.black, 0.04, false);                         // havo filtri
    // kabina (ramkali, ichi ko'rinadi)
    opCab(t, { x0: 0.3, x1: 1.3, y0: 0.36, y1: 1.98, z0: -0.22, z1: 1.22, sill: 0.62, body: Y, roofGlass: true });
    const ck = this.ck = opInterior(t, 0.8, 0.385, 0.25);
    ck.tl = lever(t, [0.9, 0.4, 0.86], 0.52, 0.03); ck.tr = lever(t, [0.7, 0.4, 0.86], 0.52, 0.03);
    for (const x of [0.9, 0.7]) pedal(t, [x, 0.42, 0.98], 0.1, 0.14);
    box(t, [0.9, 0.18, 0.16], [0.8, 0.52, 1.1], IM.dash, false);
    ck.scr = screen(t, 0.2, 0.15, [1.16, 1.0, 1.08], [0, -2.55, 0], (c, w, h, e) => {
      c.fillStyle = '#0d1a24'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f2b400'; c.fillRect(0, 0, w, 26); c.fillStyle = '#111'; c.font = 'bold 18px Arial'; c.fillText('EKSKAVATOR', 8, 19);
      const d = new Date(); c.fillText(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), w - 58, 19);
      c.fillStyle = '#e8f1f8'; c.font = 'bold 20px Arial';
      c.fillText("Cho'mich: " + e.load.toFixed(2) + ' t', 10, 58);
      c.fillText('Strela: ' + Math.round(e.boomA * 57.3) + '°', 10, 88);
      c.fillText('Burilish: ' + Math.round(((e.swing * 57.3) % 360 + 360) % 360) + '°', 10, 118);
      c.fillStyle = '#2a3a46'; c.fillRect(10, 136, w - 20, 16); c.fillStyle = '#34c759'; c.fillRect(10, 136, (w - 20) * Math.min(1, e.load / 1.6), 16);
      c.fillStyle = '#8fb3c9'; c.font = '14px Arial'; c.fillText('Gidravlika  ' + (e.arm ? '▲ ishda' : '● tayyor'), 10, 176);
    });
    ck.wipers = [{ arm: wiper(t, [0.42, 0.66, 1.25], 0.85, 0), rest: -0.05, dir: 1, sweep: -1.2 }]; ck.wst = { ph: 0 };
    cyl(t, 0.06, 0.08, 0.14, [1.1, 2.08, 0.1], MAT.amber, [0, 0, 0], 12, false);
    for (const sd of [0.36, 1.24]) { cyl(t, 0.012, 0.012, 0.3, [sd, 1.9, 1.3], MAT.black, [0.8, 0, 0], 6, false); rbox(t, [0.05, 0.22, 0.14], [sd, 2.0, 1.42], MAT.plastic, 0.02, false); box(t, [0.004, 0.18, 0.11], [sd + (sd > 1 ? 0.026 : -0.026), 2.0, 1.42], MAT.mirror, false); }
    lamp(t, MAT.lamp, [0.16, 0.1, 0.04], [0.55, 1.93, 1.27]); lamp(t, MAT.lamp, [0.16, 0.1, 0.04], [1.05, 1.93, 1.27]);
    cyl(t, 0.06, 0.08, 0.14, [1.1, 2.04, 0.1], MAT.amber, [0, 0, 0], 12, false);
    for (const z of [-1.6, -0.6, 0.4]) cyl(t, 0.02, 0.02, 0.35, [-1.32, 1.27, z], MAT.yellow, [0, 0, 0], 6, false);
    cyl(t, 0.025, 0.025, 2.2, [-1.32, 1.45, -0.6], MAT.yellow, [Math.PI / 2, 0, 0], 6, false);
    for (let i = 0; i < 3; i++) box(t, [0.3, 0.03, 0.18], [1.12, 0.05 - i * 0.0, -0.75 - i * 0.22], MAT.steel, false);
    freeze(t);
    // strela, dasta, cho'mich
    const boom = this.boom = new THREE.Group(); boom.position.set(-0.15, 0.75, 1.05); t.add(boom);
    mesh(boom, sideProfile([[-0.35, -0.35], [-0.35, 0.3], [2.2, 0.98], [3.2, 0.98], [5.82, 0.3], [5.82, -0.28], [3.0, 0.36], [2.4, 0.36]], 0.56, 0.05), Y);
    cyl(boom, 0.12, 0.12, 0.7, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 12);
    for (const sd of [-0.3, 0.3]) lamp(boom, MAT.lamp, [0.04, 0.12, 0.16], [sd, 0.9, 2.4]);
    for (const sd of [-0.16, 0.16]) { strut(boom, sd, [0.3, 0.55], [2.2, 1.04], 0.05, 0.05, MAT.black, false); strut(boom, sd, [2.2, 1.04], [3.2, 1.04], 0.05, 0.05, MAT.black, false); strut(boom, sd, [3.2, 1.04], [5.5, 0.42], 0.05, 0.05, MAT.black, false); }
    freeze(boom);
    const stick = this.stick = new THREE.Group(); stick.position.set(0, 0, 5.6); boom.add(stick);
    mesh(stick, sideProfile([[-0.58, 0.45], [3.55, 0.18], [3.55, -0.2], [-0.35, -0.36], [-0.6, 0.05]], 0.44, 0.04), Y);
    cyl(stick, 0.1, 0.1, 0.62, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 12);
    const bk = this.bucket = new THREE.Group(); bk.position.set(0, 0, 3.45); stick.add(bk);
    const bp = [[-0.15, 0.18], [0.7, 0.2], [1.2, 0.06], [1.48, -0.15], [1.0, -0.48], [0.3, -0.68], [-0.18, -0.45]];
    for (const sx of [-0.62, 0.62]) mesh(bk, sideProfile(bp, 0.06, 0.01), MAT.steelDark, [sx, 0, 0]);
    const shell = [[-0.18, -0.45], [-0.15, 0.18], [0.7, 0.2], [1.2, 0.06], [1.48, -0.15]];
    for (let i = 0; i < shell.length - 1; i++) {
      const [z0, y0] = shell[i], [z1, y1] = shell[i + 1], L = Math.hypot(z1 - z0, y1 - y0);
      const s = box(bk, [1.3, 0.07, L + 0.04], [0, (y0 + y1) / 2, (z0 + z1) / 2], MAT.steelDark); s.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
    }
    const ta = -Math.atan2(-0.21, 0.28);
    for (let i = 0; i < 5; i++) { const tth = box(bk, [0.1, 0.07, 0.26], [-0.5 + i * 0.25, -0.2, 1.55], MAT.steel, false); tth.rotation.x = ta; }
    cyl(bk, 0.09, 0.09, 1.32, [0, 0, 0], MAT.steel, [0, 0, Math.PI / 2], 10);
    this.content = mesh(bk, new THREE.SphereGeometry(0.62, 16, 10), MAT.sand, [0, -0.15, 0.65]);
    this.tip = anchor(bk, [0, -0.15, 1.48]);
    // gidravlika
    this.hyds = [
      new Hyd(t, anchor(t, [-0.5, 0.45, 1.7]), anchor(boom, [-0.33, 0.28, 2.5]), 0.13, 0.08, 0.58),
      new Hyd(t, anchor(t, [0.2, 0.45, 1.7]), anchor(boom, [0.33, 0.28, 2.5]), 0.13, 0.08, 0.58),
      new Hyd(boom, anchor(boom, [0, 1.08, 2.7]), anchor(stick, [0, 0.52, -0.5]), 0.12, 0.075, 0.6),
      new Hyd(stick, anchor(stick, [0, 0.36, 0.6]), anchor(bk, [0, 0.28, -0.12]), 0.1, 0.065, 0.6)
    ];
    this.applyArm();
  }
  applyArm() { this.turret.rotation.y = this.swing; this.boom.rotation.x = -this.boomA; this.stick.rotation.x = this.stickA; this.bucket.rotation.x = this.bucketA; }
  cabView() { return { frame: this.turret, pos: [0.8, 1.52, 0.16], pitch: -0.2 }; }
  updateCockpit(dt) {
    const ck = this.ck, i = this.inp || {}, k = 1 - Math.exp(-12 * dt), A = 0.38;
    ck.jl.rotation.z = lerp(ck.jl.rotation.z, -(i.swing || 0) * A, k); ck.jl.rotation.x = lerp(ck.jl.rotation.x, (i.stick || 0) * A, k);
    ck.jr.rotation.x = lerp(ck.jr.rotation.x, -(i.boom || 0) * A, k); ck.jr.rotation.z = lerp(ck.jr.rotation.z, (i.bucket || 0) * A, k);
    const y = i.y || 0, x = i.x || 0;
    ck.tl.rotation.x = lerp(ck.tl.rotation.x, -0.25 + clamp(y + x, -1, 1) * 0.35, k); ck.tr.rotation.x = lerp(ck.tr.rotation.x, -0.25 + clamp(y - x, -1, 1) * 0.35, k);
    ck.scr.update(dt, this); runWipers(ck.wipers, ck.wst, dt, 2.2);
  }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const s = surface(this.x, this.z), thr = inp ? inp.y : 0, turn = inp ? inp.x : 0;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const hf = terrainH(this.x + fx * this.halfL, this.z + fz * this.halfL), hb = terrainH(this.x - fx * this.halfL, this.z - fz * this.halfL);
    const slope = (hf - hb) / (2 * this.halfL);
    const towed = (this.towSpd || 0) > 0.2; this.towSpd = 0;
    const wMul = waterDrag(this, s, dt, towed); if (wMul === 1) this.sink = Math.max(0, this.sink - dt * 0.6);
    this.spd = lerp(this.spd, thr * 3.5 * (1 - 0.5 * s.mud) * (1 - clamp(slope * Math.sign(thr), 0, 0.6)) * wMul * (1 - 0.5 * this.sink), 1 - Math.exp(-3 * dt));
    const yr = -turn * 0.75;
    this.yaw += yr * dt;
    this.vx = fx * this.spd; this.vz = fz * this.spd; this.x += this.vx * dt; this.z += this.vz * dt;
    for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1; const m = this.beltMats[i]; const d = (this.spd + sd * -yr * 1.25) * dt / 0.22; m.map.offset.x += d; m.normalMap.offset.x += d; }
    this.place(dt);
    this.trackMarks();
    this.thr = Math.min(1, Math.abs(thr) + Math.abs(turn) * 0.6);
    this.arm = 0; this.dBucket = this.dStick = 0;
    if (!inp) return;
    const old = [this.swing, this.boomA, this.stickA, this.bucketA];
    this.group.updateMatrixWorld(true); this.tip.getWorldPosition(tA); const oldY = tA.y;
    this.swing += inp.swing * 0.9 * dt;
    this.boomA = clamp(this.boomA + inp.boom * 0.55 * dt, -0.45, 1.05);
    this.stickA = clamp(this.stickA + inp.stick * 0.7 * dt, 0.35, 2.7);
    this.bucketA = clamp(this.bucketA + inp.bucket * 1.1 * dt, -0.4, 2.7);
    this.applyArm(); this.group.updateMatrixWorld(true); this.tip.getWorldPosition(tA);
    // cho'mich qattiq yerga tiralsa — strela o'zi biroz ko'tariladi
    let it = 0;
    while (tA.y < baseH(tA.x, tA.z) - 0.35 && tA.y < oldY && it++ < 25 && this.boomA < 1.05) {
      this.boomA += 0.012; this.applyArm(); this.group.updateMatrixWorld(true); this.tip.getWorldPosition(tA);
    }
    if (tA.y < baseH(tA.x, tA.z) - 0.6 && tA.y < oldY) { [this.swing, this.boomA, this.stickA, this.bucketA] = old; this.applyArm(); this.group.updateMatrixWorld(true); }
    this.dBucket = this.bucketA - old[3]; this.dStick = this.stickA - old[2];
    this.arm = (inp.swing || inp.boom || inp.stick || inp.bucket) ? 1 : 0;
    if (this.arm && Math.random() < 0.3) { this.group.localToWorld(tA.set(-0.35, 3.0, -1.2)); puff(tA.x, tA.y, tA.z, 0, 1.2, 0, [0.28, 0.28, 0.28], 1.4, -0.05); }
  }
  updateVisual() { for (const h of this.hyds) h.update(); this.updateCockpit(this._dt || 1 / 60); }
}

/* ======================= AVTOKRAN ======================= */
export class Crane extends Vehicle {
  constructor() {
    super({ name: 'Kran', icon: '🏗️', halfL: 3.9, halfW: 1.15, camH: 4, camD: 21, cabCam: [0.95, 2.35, -1.9],
      circles: [{ z: -3.2, r: 1.4 }, { z: -1.1, r: 1.4 }, { z: 1.1, r: 1.4 }, { z: 3.2, r: 1.4 }],
      markPts: [{ x: 1.1, z: 2.8, w: 0.45 }, { x: -1.1, z: 2.8, w: 0.45 }, { x: 1.1, z: -2.9, w: 0.45 }, { x: -1.1, z: -2.9, w: 0.45 }] });
    this.boomA = 0.1; this.ext = 0; this.cable = 3; this.held = null; this.out = 0;
    this.hook = new THREE.Vector3(); this.hookV = new THREE.Vector3();
    const g = this.group, Y = MAT.yellow;
    this.blob(3.6, 10);
    for (const sx of [-0.48, 0.48]) box(g, [0.16, 0.36, 9.2], [sx, 1.0, 0], MAT.chassis);
    // haydovchi kabinasi: KamAZ shassisi (oq kabina)
    const CD = this.cabDz = 0.7;
    const ck = this.ck = kamazCab(g, CD, MAT.white).ck;
    ck.lamps.forEach((m, i) => m.color.setHex([0x3a0e0c, 0x3a2a05, 0x0c2a12, 0x0a1a3a][i]));
    chassisDetail(g, [3.55, 2.05], [-2.15, -3.55]);
    // strela tayanchi (kabina ustida)
    for (const sx of [-0.55, 0.25]) { const p = box(g, [0.1, 2.2, 0.12], [sx, 2.25, 2.2], MAT.steelDark); p.rotation.z = sx < 0 ? 0.12 : -0.12; }
    rbox(g, [0.9, 0.12, 0.3], [-0.15, 3.36, 2.2], MAT.steelDark, 0.03);
    rbox(g, [2.5, 0.3, 6.6], [0, 1.32, -1.0], Y, 0.05);
    for (const sd of [-1, 1]) { rbox(g, [0.4, 0.5, 1.8], [sd * 1.08, 0.95, -0.55], MAT.steelDark, 0.05); lamp(g, MAT.redLamp, [0.2, 0.12, 0.02], [sd * 1.0, 1.15, -4.62]); }
    // tayanchlar (outrigger)
    this.outs = [];
    for (const z of [0.9, -4.25]) {
      box(g, [2.3, 0.32, 0.38], [0, 1.1, z], MAT.steelDark);
      for (const sd of [-1, 1]) {
        const beam = new THREE.Group(); beam.position.set(sd * 0.4, 1.1, z); g.add(beam);
        box(beam, [1.8, 0.24, 0.28], [sd * 0.5, 0, 0], Y);
        const jack = new THREE.Group(); jack.position.set(sd * 1.35, 0, 0); beam.add(jack);
        cyl(jack, 0.11, 0.11, 0.5, [0, -0.1, 0], MAT.steelDark, [0, 0, 0], 12);
        const rod = cyl(jack, 0.07, 0.07, 1, [0, -0.5, 0], MAT.chrome, [0, 0, 0], 10);
        const pad = cyl(jack, 0.32, 0.36, 0.08, [0, -0.4, 0], MAT.steelDark, [0, 0, 0], 16);
        this.outs.push({ beam, sd, rod, pad });
      }
    }
    for (const z of [3.55, 2.05, -2.15, -3.55]) for (const sd of [-1, 1]) this.addWheel(makeWheel(0.56, 0.45, { side: sd }), sd * 1.1, 0.56, z, z > 0);
    for (const sd of [-1, 1]) { box(g, [0.6, 0.05, 1.3], [sd * 1.1, 1.2, 1.95], MAT.steelDark); box(g, [0.6, 0.05, 1.9], [sd * 1.1, 1.2, -2.85], MAT.steelDark); }
    freeze(g);
    // aylanuvchi qism
    const t = this.turret = new THREE.Group(); t.position.set(0, 1.47, -2.4); g.add(t);
    cyl(t, 1.15, 1.15, 0.38, [0, 0.19, 0], MAT.steelDark, [0, 0, 0], 28);
    rbox(t, [2.3, 0.9, 2.7], [0, 0.82, -0.6], Y, 0.1);
    rbox(t, [2.45, 1.0, 0.9], [0, 0.95, -2.15], MAT.yellowDark, 0.08);
    opCab(t, { x0: 0.525, x1: 1.375, y0: 0.67, y1: 1.97, z0: -0.325, z1: 1.225, sill: 0.95, body: Y, roofGlass: true });
    Object.assign(ck, opInterior(t, 0.95, 0.695, 0.22));
    box(t, [0.75, 0.16, 0.14], [0.95, 0.82, 1.12], IM.dash, false);
    ck.scr = screen(t, 0.2, 0.15, [1.26, 1.25, 1.08], [0, -2.55, 0], (c, w, h, k) => {
      const L = 9 + k.ext, R = L * Math.cos(k.boomA), cap = Math.max(1.5, 30 / Math.max(R, 3)), q = k.held ? 2.5 : 0, pct = q / cap;
      c.fillStyle = '#0c141c'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f2b400'; c.fillRect(0, 0, w, 26); c.fillStyle = '#111'; c.font = 'bold 17px Arial'; c.fillText('YUK MOMENTI (OHM)', 8, 19);
      c.fillStyle = '#e8f1f8'; c.font = 'bold 18px Arial';
      c.fillText('Strela: ' + L.toFixed(1) + ' m  ' + Math.round(k.boomA * 57.3) + '°', 8, 54);
      c.fillText('Radius: ' + R.toFixed(1) + ' m', 8, 80);
      c.fillText('Yuk: ' + q.toFixed(1) + ' / ' + cap.toFixed(1) + ' t', 8, 106);
      c.fillText('Tros: ' + k.cable.toFixed(1) + ' m', 8, 132);
      c.fillStyle = '#2a3a46'; c.fillRect(8, 148, w - 16, 18);
      c.fillStyle = pct > 0.9 ? '#ff3b30' : pct > 0.7 ? '#ffb300' : '#34c759'; c.fillRect(8, 148, (w - 16) * Math.min(1, pct), 18);
      c.fillStyle = '#8fb3c9'; c.font = '14px Arial'; c.fillText(k.out > 0.95 ? 'Tayanchlar: OK' : "Tayanchlar: YO'Q", 8, 186);
    });
    ck.wipers.push({ arm: wiper(t, [0.6, 0.98, 1.25], 0.8, 0), rest: -0.05, dir: 1, sweep: -1.1 });
    this.drum = cyl(t, 0.36, 0.36, 1.1, [-0.2, 1.42, -1.3], MAT.steel, [0, 0, Math.PI / 2], 18);
    for (let i = 0; i < 8; i++) cyl(this.drum, 0.38, 0.38, 0.05, [0, -0.45 + i * 0.13, 0], MAT.black, [0, 0, 0], 18, false);
    cyl(t, 0.06, 0.07, 0.12, [0.95, 2.05, 0.0], MAT.amber, [0, 0, 0], 10, false);
    for (let i = 0; i < 4; i++) box(t, [0.32, 0.03, 0.2], [1.45, 0.25 + i * 0.25, 0.9], MAT.steel, false);
    cyl(t, 0.02, 0.02, 2.4, [-1.2, 1.9, -1.1], MAT.yellow, [Math.PI / 2, 0, 0], 6, false);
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
    for (const s of this.secs) s.position.z = this.ext / 3;
    for (const o of this.outs) {
      o.beam.position.x = o.sd * (0.4 + 1.55 * this.out);
      const reach = 1.1 * (1 - this.level * 0) + 0.05;
      const len = 0.15 + this.out * (reach - 0.05) + this.level * 0.18;
      o.rod.scale.y = Math.max(0.05, len); o.rod.position.y = -0.3 - len / 2; o.pad.position.y = -0.3 - len;
    }
  }
  cabView() { return this.out > 0.5 ? { frame: this.turret, pos: [0.95, 1.78, 0.13], pitch: 0.12 } : { frame: this.group, pos: [0.55, 2.82, 2.42 + this.cabDz], pitch: -0.1 }; }
  updateCockpit(dt) {
    const ck = this.ck, i = this.inp || {}, k = 1 - Math.exp(-12 * dt), A = 0.38, vf = this.vf;
    ck.jl.rotation.z = lerp(ck.jl.rotation.z, -(i.swing || 0) * A, k); ck.jl.rotation.x = lerp(ck.jl.rotation.x, (i.cable || 0) * A, k);
    ck.jr.rotation.x = lerp(ck.jr.rotation.x, -(i.boom || 0) * A, k); ck.jr.rotation.z = lerp(ck.jr.rotation.z, (i.tele || 0) * A, k);
    ck.wheel.rotation.z = Math.PI - this.steer * 4.2;
    ck.speed.set(Math.abs(vf) * 3.6 / 100, dt); ck.rpm.set(0.27 + this.thr * 0.45 + Math.min(0.25, Math.abs(vf) * 0.012), dt);
    const brk = (i.y < 0 && vf > 0.3) || (i.y > 0 && vf < -0.3);
    ck.gas.rotation.x = lerp(ck.gas.rotation.x, !brk && i.y ? Math.abs(i.y) * 0.4 : 0, 0.3); ck.brake.rotation.x = lerp(ck.brake.rotation.x, brk ? 0.45 : 0, 0.3);
    ck.scr.update(dt, this); runWipers(ck.wipers, ck.wst, dt, 2.4);
  }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const wantArm = inp && (inp.swing || inp.boom || inp.tele || inp.cable);
    const wantDrive = inp && Math.abs(inp.y) > 0.1;
    if (wantDrive) { this.out = Math.max(0, this.out - dt * 0.7); this.cable = Math.max(1.2, this.cable - dt * 4); this.ext = Math.max(0, this.ext - dt * 3); }
    else if (wantArm && Math.abs(this.vf) < 0.4) this.out = Math.min(1, this.out + dt * 0.8);
    this.level = this.out;
    const r = driveWheeled(this, dt, inp, { power: 9, baseMass: 14, mass: 14 + (this.held ? STONE_T : 0), wb: 6, tire: 1, mudLoad: 0.9, loadRatio: 0.5, canDrive: this.out < 0.02 });
    this.place(dt);
    this.arm = 0;
    if (inp && this.out > 0.95) {
      this.swing += inp.swing * 0.7 * dt;
      this.boomA = clamp(this.boomA + inp.boom * 0.4 * dt, 0.1, 1.35);
      this.ext = clamp(this.ext + inp.tele * 1.8 * dt, 0, 9);
      const oc = this.cable;
      this.cable = clamp(this.cable + inp.cable * 3.2 * dt, 1.2, 28);
      this.drum.rotation.x += (this.cable - oc) * 2.5;
      this.arm = (inp.swing || inp.boom || inp.tele || inp.cable) ? 1 : 0;
    }
    this.applyArm();
    this.lastR = r;
  }
  updateVisual() { this.luff.update(); this.updateCockpit(this._dt || 1 / 60); }
}
