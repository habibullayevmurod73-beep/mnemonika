/* Yangi texnika: Frontal yuklagich (sharnirli rama, katta cho'mich), Traktor (dala, tortish), Avtopogruzchik (vilkali yuklagich) */
import { THREE, MAT, clamp, lerp, box, rbox, cyl, mesh, sideProfile, makeWheel, Hyd } from './core.js';
import { terrainH, baseH, SandField } from './world.js';
import { puff, COL } from './fx.js';
import { Vehicle, driveWheeled, opCab, anchor, lamp, fender, runWipers, SAND_DENS } from './vehicles.js';
import { wiper, freeze } from './cockpit.js';

const tA = new THREE.Vector3();
function smoke(v, k = 1) {
  if (v.thr > 0.2 && Math.random() < (0.3 + v.thr * 0.4) * k) {
    v.exhaust.getWorldPosition(tA);
    puff(tA.x, tA.y, tA.z, (Math.random() - 0.5) * 0.4, 1.4 + Math.random(), (Math.random() - 0.5) * 0.4, v.thr > 0.8 ? COL.smoke : [0.3, 0.3, 0.3], 1.6, -0.05);
  }
}
function rail(g, pts, y, mat = MAT.yellowDark) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
    const b = box(g, [0.05, 0.05, L], [(x0 + x1) / 2, y, (z0 + z1) / 2], mat, false); b.rotation.y = Math.atan2(x1 - x0, z1 - z0);
  }
  for (const [x, z] of pts) box(g, [0.05, 0.9, 0.05], [x, y - 0.45, z], mat, false);
}

/* ======================= FRONTAL YUKLAGICH ======================= */
export class WheelLoader extends Vehicle {
  constructor() {
    super({ name: 'Frontal yuklagich', icon: '🪣', halfL: 2.0, halfW: 1.5, camH: 4.2, camD: 19,
      circles: [{ z: 3.0, r: 1.7 }, { z: 0.6, r: 1.6 }, { z: -2.2, r: 1.6 }],
      markPts: [{ x: 1.45, z: 1.9, w: 0.75 }, { x: -1.45, z: 1.9, w: 0.75 }, { x: 1.45, z: -2.0, w: 0.75 }, { x: -1.45, z: -2.0, w: 0.75 }] });
    this.massT = 32; this.pull = 34; this.load = 0; this.cap = 2.6; this.lift = -0.42; this.tilt = 0.15; this.dTilt = 0; this.art = 0;
    const g = this.group, Y = MAT.yellow, YD = MAT.yellowDark;
    this.blob(4.2, 8.5);
    // orqa rama: dvigatel, qarshi yuk, kabina
    rbox(g, [2.0, 0.7, 3.2], [0, 1.25, -1.9], MAT.chassis, 0.06);
    mesh(g, sideProfile([[-0.6, 1.5], [-0.6, 2.55], [-2.6, 2.75], [-3.55, 2.75], [-3.7, 2.3], [-3.7, 1.5]], 1.9, 0.08), Y, [0, 0, 0]);
    rbox(g, [2.3, 0.95, 0.55], [0, 1.45, -3.75], YD, 0.08);
    for (let i = 0; i < 8; i++) box(g, [1.6, 0.05, 0.03], [0, 1.75 + i * 0.11, -3.72], MAT.black, false);
    for (const sd of [-1, 1]) { lamp(g, MAT.redLamp, [0.18, 0.12, 0.03], [sd * 0.95, 1.5, -4.03]); lamp(g, MAT.lamp, [0.2, 0.14, 0.03], [sd * 0.6, 2.62, -3.72]); }
    for (let i = 0; i < 6; i++) box(g, [0.04, 0.06, 1.6], [-0.55 + i * 0.22, 2.77, -2.9], MAT.black, false);
    cyl(g, 0.13, 0.13, 1.3, [0.55, 3.3, -2.4], MAT.steelDark, [0, 0, 0], 12);
    this.exhaust = anchor(g, [0.55, 3.95, -2.4]);
    cyl(g, 0.22, 0.22, 0.7, [-0.55, 3.0, -2.2], MAT.steelDark, [0, 0, 0], 14);
    // qanotlar
    for (const sd of [-1, 1]) {
      fender(g, 1.18, 0.9, [sd * 1.45, 1.0, -2.0]);
      box(g, [0.85, 0.06, 0.9], [sd * 1.45, 2.2, -2.0], YD, false);
    }
    // yo'lak, panjaralar, narvon
    box(g, [2.7, 0.08, 1.7], [0, 2.2, -0.75], MAT.steelDark);
    rail(g, [[-1.3, -1.6], [-1.3, 0.05], [-0.8, 0.05]], 3.1); rail(g, [[1.3, -1.6], [1.3, 0.05], [0.8, 0.05]], 3.1);
    for (let i = 0; i < 5; i++) box(g, [0.5, 0.04, 0.12], [-1.4, 0.55 + i * 0.36, -0.2], MAT.steel, false);
    for (const z of [-0.45, 0.05]) box(g, [0.05, 1.9, 0.05], [-1.62, 1.25, z - 0.2 + 0.25], MAT.steelDark, false);
    // kabina
    opCab(g, { x0: -0.72, x1: 0.72, y0: 2.24, y1: 4.05, z0: -1.55, z1: -0.1, sill: 2.85, body: Y });
    rbox(g, [1.6, 0.12, 1.6], [0, 4.1, -0.82], Y, 0.04);
    for (const sd of [-1, 1]) { lamp(g, MAT.lamp, [0.22, 0.14, 0.06], [sd * 0.55, 4.05, 0.0]); lamp(g, MAT.lamp, [0.18, 0.12, 0.05], [sd * 0.75, 4.05, -1.6]); }
    cyl(g, 0.07, 0.09, 0.16, [0.4, 4.22, -1.0], MAT.amber, [0, 0, 0], 12, false);
    rbox(g, [0.5, 0.13, 0.48], [0, 2.62, -1.0], MAT.seat, 0.05, false); rbox(g, [0.5, 0.6, 0.12], [0, 2.95, -1.28], MAT.seat, 0.05, false);
    cyl(g, 0.17, 0.17, 0.03, [0, 3.0, -0.5], MAT.black, [1.0, 0, 0], 16, false);
    this.wipers = [{ arm: wiper(g, [0.0, 2.9, -0.08], 0.75, 0), rest: -0.1, dir: 1, sweep: -1.4 }]; this.wst = { ph: 0 };
    freeze(g);
    // old rama (sharnir atrofida buriladi): strela, cho'mich
    const fr = this.fr = new THREE.Group(); fr.position.set(0, 0, 0.25); g.add(fr);
    rbox(fr, [1.4, 0.75, 2.6], [0, 1.25, 1.55], MAT.chassis, 0.06);
    rbox(fr, [1.3, 0.55, 1.0], [0, 1.85, 0.6], Y, 0.06);
    for (const sd of [-1, 1]) { fender(fr, 1.18, 0.9, [sd * 1.45, 1.0, 1.65]); box(fr, [0.85, 0.06, 1.2], [sd * 1.45, 2.2, 1.65], YD, false); lamp(fr, MAT.lamp, [0.16, 0.12, 0.05], [sd * 0.62, 2.05, 1.12]); lamp(fr, MAT.amber, [0.1, 0.08, 0.04], [sd * 1.85, 2.0, 1.3]); }
    for (const sd of [-1, 1]) box(fr, [0.18, 1.35, 0.4], [sd * 0.62, 2.15, 0.55], YD);
    freeze(fr);
    const arm = this.armG = new THREE.Group(); arm.position.set(0, 2.75, 0.55); fr.add(arm);
    for (const sd of [-1, 1]) {
      mesh(arm, sideProfile([[-0.2, 0.22], [1.4, 0.18], [3.25, -0.62], [3.25, -0.98], [1.2, -0.2], [-0.2, -0.22]], 0.24, 0.04), Y, [sd * 0.85, 0, 0]);
      cyl(arm, 0.12, 0.12, 0.34, [sd * 0.85, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 12);
    }
    box(arm, [1.9, 0.3, 0.32], [0, -0.05, 1.5], Y);
    // tilt richag (Z-kinematika ko'rinishi)
    const bell = this.bell = new THREE.Group(); bell.position.set(0, 0.25, 1.5); arm.add(bell);
    mesh(bell, sideProfile([[-0.5, 0.55], [-0.35, 0.75], [0.35, -0.35], [0.15, -0.5]], 0.3, 0.04), YD);
    freeze(arm);
    const bk = this.bucket = new THREE.Group(); bk.position.set(0, -0.82, 3.25); arm.add(bk);
    const W = 3.1, sp = [[-0.25, 1.15], [-0.42, 0.55], [-0.3, 0.0], [0.2, -0.18], [1.25, -0.16]];
    for (let i = 0; i < sp.length - 1; i++) {
      const [z0, y0] = sp[i], [z1, y1] = sp[i + 1], L = Math.hypot(z1 - z0, y1 - y0);
      const s = box(bk, [W, 0.08, L + 0.04], [0, (y0 + y1) / 2, (z0 + z1) / 2], YD); s.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
    }
    for (const sd of [-1, 1]) mesh(bk, sideProfile([[-0.42, 0.55], [-0.25, 1.2], [0.25, 1.15], [1.3, -0.12], [0.2, -0.2], [-0.32, -0.02]], 0.07, 0.01), YD, [sd * W / 2, 0, 0]);
    box(bk, [W + 0.04, 0.06, 0.18], [0, -0.17, 1.3], MAT.steel);
    for (let i = 0; i < 9; i++) box(bk, [0.12, 0.08, 0.28], [-W / 2 + 0.2 + i * (W - 0.4) / 8, -0.16, 1.42], MAT.steel, false);
    box(bk, [W, 0.35, 0.08], [0, 1.3, -0.2], YD);
    for (const sd of [-1, 1]) box(bk, [0.2, 0.5, 0.3], [sd * 0.85, 0.3, -0.5], MAT.steelDark);
    // cho'michdagi qum: o'rtasi do'ng, chetlari silliq tushadigan uyum (to'rtburchak emas)
    const hg = new THREE.PlaneGeometry(W - 0.22, 1.5, 24, 10); hg.rotateX(-Math.PI / 2);
    { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / ((W - 0.22) / 2), v = p.getZ(i) / 0.75;
      const ex = 1 - Math.pow(Math.abs(u), 5), ez = 1 - Math.pow(Math.abs(v), 2.2), back = 0.75 + 0.25 * (-v);
      const nz = 0.06 * Math.sin(u * 7.3 + v * 3.1) + 0.04 * Math.sin(u * 13.7 - v * 5.9);
      p.setY(i, Math.max(0, ex * ez * back + nz * ex * ez)); } hg.computeVertexNormals(); }
    this.content = mesh(bk, hg, MAT.sand, [0, -0.1, 0.45]); this.content.visible = false;
    this.tip = anchor(bk, [0, -0.1, 1.2]);
    this.hyds = [
      new Hyd(fr, anchor(fr, [-0.62, 1.25, 0.95]), anchor(arm, [-0.62, -0.25, 1.15]), 0.13, 0.08, 0.6),
      new Hyd(fr, anchor(fr, [0.62, 1.25, 0.95]), anchor(arm, [0.62, -0.25, 1.15]), 0.13, 0.08, 0.6),
      new Hyd(fr, anchor(fr, [0, 2.45, 0.85]), anchor(bell, [0, 0.6, -0.4]), 0.14, 0.09, 0.6)
    ];
    // g'ildiraklar (katta karyer shinalari)
    for (const [x, z, st] of [[1.45, 1.9, 1], [-1.45, 1.9, 1], [1.45, -2.0, 0], [-1.45, -2.0, 0]]) {
      const wh = makeWheel(1.08, 0.82, { side: Math.sign(x), rimMat: MAT.yellowDark, nuts: 14 }); this.addWheel(wh, x, 1.08, z, false); if (st) (this.front || (this.front = [])).push(wh);
    }
    this.applyArm();
  }
  applyArm() {
    this.armG.rotation.x = -this.lift; this.bucket.rotation.x = -this.tilt;
    this.bell.rotation.x = -this.tilt * 0.6 + this.lift * 0.3;
    this.fr.rotation.y = this.art;
    for (const w of this.front) { const bx = w.base.x, bz = w.base.z - 0.25, c = Math.cos(this.art), s = Math.sin(this.art); w.outer.position.x = bx * c + bz * s; w.outer.position.z = -bx * s + bz * c + 0.25; w.outer.rotation.y = this.art; }
  }
  cabView() { return { frame: this.group, pos: [0, 3.45, -0.85], pitch: -0.18 }; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const lr = this.load / this.cap;
    this.lastR = driveWheeled(this, dt, inp, { power: 7.5, baseMass: 32, mass: 32 + this.load * 1.6, wb: 3.2, tire: 2, mudLoad: 0.5, loadRatio: 0.3 + 0.3 * lr, canDrive: true });
    this.art = lerp(this.art, this.steer * 1.25, 1 - Math.exp(-8 * dt));
    this.place(dt);
    const old = [this.lift, this.tilt]; this.arm = 0; this.dTilt = 0;
    if (inp) {
      this.lift = clamp(this.lift + (inp.boom || 0) * 0.42 * dt, -0.52, 0.95);
      this.tilt = clamp(this.tilt + (inp.bucket || 0) * 0.85 * dt, -1.05, 0.75);
      this.armOn = (inp.boom || inp.bucket) ? 1 : 0;
    } else this.armOn = 0;
    this.applyArm(); this.group.updateMatrixWorld(true); this.tip.getWorldPosition(tA);
    let it = 0;
    while (tA.y < baseH(tA.x, tA.z) - 0.25 && it++ < 30 && this.lift < 0.95) { this.lift += 0.01; this.applyArm(); this.group.updateMatrixWorld(true); this.tip.getWorldPosition(tA); }
    this.dTilt = this.tilt - old[1];
    this.arm = this.armOn;
    smoke(this, this.armOn ? 1.5 : 1);
  }
  updateVisual() {
    for (const h of this.hyds) h.update(); runWipers(this.wipers, this.wst, this._dt || 1 / 60, 2.2);
    this.content.visible = this.load > 0.03;
    const k = this.load / this.cap; this.content.scale.set(0.9 + 0.1 * k, 0.15 + 1.05 * k, 0.75 + 0.25 * k); this.content.position.y = -0.12 + 0.12 * k;
  }
}

/* ======================= TRAKTOR ======================= */
export class Tractor extends Vehicle {
  constructor() {
    super({ name: 'Traktor', icon: '🌾', halfL: 1.4, halfW: 0.95, camH: 2.4, camD: 11,
      circles: [{ z: 1.25, r: 0.85 }, { z: -0.75, r: 1.1 }],
      markPts: [{ x: 0.88, z: -0.9, w: 0.45 }, { x: -0.88, z: -0.9, w: 0.45 }, { x: 0.72, z: 1.4, w: 0.25 }, { x: -0.72, z: 1.4, w: 0.25 }] });
    this.massT = 4.5; this.pull = 26;
    const g = this.group, B = MAT.blue;
    this.blob(2.2, 3.6);
    box(g, [0.5, 0.35, 2.6], [0, 0.72, 0.4], MAT.chassis);
    rbox(g, [0.78, 0.62, 1.55], [0, 1.22, 0.9], B, 0.06);
    rbox(g, [0.82, 0.12, 1.6], [0, 1.56, 0.9], B, 0.04);
    box(g, [0.7, 0.5, 0.05], [0, 1.15, 1.69], MAT.steelDark);
    for (let i = 0; i < 6; i++) box(g, [0.62, 0.03, 0.03], [0, 0.95 + i * 0.08, 1.72], MAT.black, false);
    for (const sd of [-1, 1]) { lamp(g, MAT.lamp, [0.14, 0.14, 0.06], [sd * 0.3, 1.42, 1.72]); for (let i = 0; i < 4; i++) box(g, [0.03, 0.05, 0.4], [sd * 0.4, 1.0 + i * 0.1, 0.55], MAT.steelDark, false); }
    // dvigatel bloki (yon tomondan ko'rinadi)
    box(g, [0.62, 0.45, 0.8], [0, 0.88, 0.55], MAT.steelDark);
    for (let i = 0; i < 4; i++) cyl(g, 0.05, 0.05, 0.12, [0.33, 1.02, 0.25 + i * 0.18], MAT.steel, [0, 0, Math.PI / 2], 8, false);
    // baland mo'ri (zanglagan)
    const rust = new THREE.MeshStandardMaterial({ color: 0x6b3a1f, roughness: 0.95, metalness: 0.2 });
    cyl(g, 0.07, 0.08, 1.35, [0.22, 2.05, 1.18], rust, [0, 0, 0], 10);
    cyl(g, 0.085, 0.07, 0.12, [0.22, 2.76, 1.18], rust, [0, 0, 0], 10);
    this.exhaust = anchor(g, [0.22, 2.85, 1.18]);
    // kabina
    opCab(g, { x0: -0.62, x1: 0.62, y0: 0.98, y1: 2.45, z0: -1.25, z1: -0.05, sill: 1.45, body: B });
    rbox(g, [1.36, 0.1, 1.42], [0, 2.5, -0.65], MAT.steelDark, 0.04);
    rbox(g, [0.44, 0.1, 0.42], [0, 1.4, -0.75], MAT.seat, 0.04, false); rbox(g, [0.44, 0.45, 0.1], [0, 1.68, -0.98], MAT.seat, 0.04, false);
    cyl(g, 0.16, 0.16, 0.03, [0, 1.75, -0.25], MAT.black, [1.1, 0, 0], 16, false);
    cyl(g, 0.02, 0.02, 0.45, [0, 1.55, -0.18], MAT.steel, [1.1, 0, 0], 6, false);
    this.wipers = [{ arm: wiper(g, [0, 1.5, -0.03], 0.55, 0), rest: -0.1, dir: 1, sweep: -1.5 }]; this.wst = { ph: 0 };
    for (const sd of [-1, 1]) {
      fender(g, 0.92, 0.5, [sd * 0.88, 0.82, -0.9]);
      box(g, [0.5, 0.05, 1.0], [sd * 0.88, 1.75, -0.9], B, false);
      lamp(g, MAT.redLamp, [0.1, 0.1, 0.03], [sd * 0.75, 1.62, -1.42]);
    }
    box(g, [0.3, 0.2, 0.35], [0, 0.65, -1.45], MAT.steelDark);
    this.hitch = anchor(g, [0, 0.6, -1.65]);
    cyl(g, 0.07, 0.09, 0.14, [-0.4, 2.62, -0.2], MAT.amber, [0, 0, 0], 10, false);
    freeze(g);
    for (const [x, z, r, w, st] of [[0.88, -0.9, 0.82, 0.44, 0], [-0.88, -0.9, 0.82, 0.44, 0], [0.72, 1.4, 0.45, 0.22, 1], [-0.72, 1.4, 0.45, 0.22, 1]]) {
      const wh = makeWheel(r, w, { side: Math.sign(x), rimMat: MAT.blue, nuts: 8 }); this.addWheel(wh, x, r, z, !!st);
    }
  }
  cabView() { return { frame: this.group, pos: [0, 2.05, -0.65], pitch: -0.12 }; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    this.lastR = driveWheeled(this, dt, inp, { power: 6.5, baseMass: 4.5, mass: 4.5, wb: 2.3, tire: 2.6, mudLoad: 0.35, loadRatio: 0.2, canDrive: true });
    this.place(dt); smoke(this, 1.4);
  }
  updateVisual() { runWipers(this.wipers, this.wst, this._dt || 1 / 60, 2.4); }
}

/* ======================= AVTOPOGRUZCHIK ======================= */
export class Forklift extends Vehicle {
  constructor() {
    super({ name: 'Avtopogruzchik', icon: '📦', halfL: 1.1, halfW: 0.75, camH: 2.3, camD: 10,
      circles: [{ z: 0.55, r: 0.8 }, { z: -0.8, r: 0.8 }],
      markPts: [{ x: 0.62, z: 0.7, w: 0.3 }, { x: -0.62, z: 0.7, w: 0.3 }] });
    this.massT = 5; this.pull = 14; this.forkH = 0.12; this.forkV = 0; this.held = null;
    const g = this.group, O = MAT.yellow;
    this.blob(1.9, 3.4);
    rbox(g, [1.3, 0.75, 1.9], [0, 0.78, -0.2], O, 0.08);
    rbox(g, [1.36, 0.85, 0.55], [0, 0.95, -1.25], O, 0.12);
    for (let i = 0; i < 5; i++) box(g, [0.04, 0.5, 0.03], [-0.4 + i * 0.2, 0.95, -1.53], MAT.black, false);
    rbox(g, [1.0, 0.25, 0.9], [0, 1.25, 0.45], O, 0.05);
    for (const sd of [-1, 1]) { lamp(g, MAT.redLamp, [0.12, 0.1, 0.03], [sd * 0.5, 1.2, -1.54]); lamp(g, MAT.lamp, [0.12, 0.1, 0.05], [sd * 0.55, 2.05, 0.85]); }
    rbox(g, [0.5, 0.12, 0.48], [0, 1.3, -0.55], MAT.seat, 0.04, false); rbox(g, [0.5, 0.55, 0.12], [0, 1.6, -0.82], MAT.seat, 0.04, false);
    cyl(g, 0.17, 0.17, 0.03, [0, 1.75, 0.12], MAT.black, [1.0, 0, 0], 16, false);
    cyl(g, 0.02, 0.02, 0.5, [0, 1.55, 0.22], MAT.steel, [1.0, 0, 0], 6, false);
    // himoya tomi (overhead guard)
    for (const [x, z] of [[-0.58, 0.75], [0.58, 0.75], [-0.58, -0.95], [0.58, -0.95]]) box(g, [0.07, 1.55, 0.07], [x, 1.95, z], MAT.steelDark);
    for (const x of [-0.58, 0.58]) box(g, [0.07, 0.07, 1.8], [x, 2.72, -0.1], MAT.steelDark);
    for (let i = 0; i < 6; i++) box(g, [1.2, 0.04, 0.05], [0, 2.73, -0.9 + i * 0.32], MAT.steelDark, false);
    cyl(g, 0.06, 0.08, 0.12, [0.4, 2.8, -0.8], MAT.amber, [0, 0, 0], 10, false);
    this.exhaust = anchor(g, [-0.5, 1.4, -1.5]);
    // machta
    for (const x of [-0.42, 0.42]) box(g, [0.1, 2.7, 0.14], [x, 1.5, 1.08], MAT.steelDark);
    box(g, [0.95, 0.1, 0.14], [0, 2.82, 1.08], MAT.steelDark);
    freeze(g);
    const inner = this.inner = new THREE.Group(); inner.position.set(0, 0, 1.2); g.add(inner);
    for (const x of [-0.32, 0.32]) box(inner, [0.08, 2.6, 0.1], [x, 1.45, 0], MAT.steel);
    box(inner, [0.72, 0.08, 0.1], [0, 2.72, 0], MAT.steel);
    const car = this.car = new THREE.Group(); car.position.set(0, 0.12, 1.32); g.add(car);
    box(car, [1.05, 0.5, 0.07], [0, 0.3, 0], MAT.steelDark);
    for (let i = 0; i < 5; i++) box(car, [0.05, 0.75, 0.04], [-0.45 + i * 0.225, 0.9, -0.02], MAT.steelDark, false);
    box(car, [1.05, 0.05, 0.05], [0, 1.27, -0.02], MAT.steelDark, false);
    for (const x of [-0.32, 0.32]) { box(car, [0.12, 0.55, 0.05], [x, 0.25, 0.05], MAT.steel); box(car, [0.12, 0.05, 1.15], [x, 0.0, 0.62], MAT.steel); }
    this.forkPt = anchor(car, [0, 0.03, 0.7]);
    this.hyd = new Hyd(g, anchor(g, [0, 0.5, 1.02]), anchor(inner, [0, 2.6, -0.06]), 0.07, 0.045, 0.5);
    for (const [x, z, r, w, st] of [[0.62, 0.7, 0.42, 0.3, 0], [-0.62, 0.7, 0.42, 0.3, 0], [0.55, -1.0, 0.34, 0.24, 1], [-0.55, -1.0, 0.34, 0.24, 1]]) {
      const wh = makeWheel(r, w, { side: Math.sign(x), rimMat: MAT.yellowDark, nuts: 6 }); this.addWheel(wh, x, r, z, !!st);
    }
  }
  cabView() { return { frame: this.group, pos: [0, 2.05, -0.5], pitch: -0.15 }; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    // orqa g'ildiraklar boshqariladi: burilish teskari
    this.lastR = driveWheeled(this, dt, inp, { power: 6, baseMass: 5, mass: 5 + (this.held ? 2 : 0), wb: 1.7, tire: 0, mudLoad: 1.2, loadRatio: 0.4, canDrive: true });
    this.place(dt);
    const old = this.forkH;
    if (inp) this.forkH = clamp(this.forkH + (inp.boom || 0) * 0.8 * dt, 0.12, 3.6);
    this.forkV = (this.forkH - old) / Math.max(dt, 1e-4); this.arm = Math.abs(this.forkV) > 0.01 ? 1 : 0;
    this.car.position.y = this.forkH; this.inner.position.y = Math.max(0, this.forkH - 1.3) * 0.5 + Math.max(0, this.forkH - 2.4) * 0.5;
    smoke(this, 0.6);
  }
  updateVisual() { this.hyd.update(); for (const w of this.steerWheels) w.outer.rotation.y = -this.steer; }
}

/* ======================= SHARNIRLI SAMOSVAL (ADT 6x6) =======================
   Old qism: dvigatel, kabina, old ko'prik. Sharnir orqali orqa qism: ikki ko'prikli balansir aravacha va ag'dariladigan kuzov.
   Kuzov API'si Kamaz bilan bir xil (bed, bedF, bedA, sand, addSandLocal) — ekskavator va yuklagich unga ham ortadi. */
export class ArticulatedHauler extends Vehicle {
  constructor() {
    super({ name: 'Samosval', icon: '🚚', halfL: 4.9, halfW: 1.45, camH: 4.4, camD: 20,
      circles: [{ z: 3.6, r: 1.6 }, { z: 1.2, r: 1.6 }, { z: -1.3, r: 1.6 }, { z: -3.7, r: 1.6 }],
      markPts: [{ x: 1.3, z: 3.6, w: 0.7 }, { x: -1.3, z: 3.6, w: 0.7 }, { x: 1.3, z: -1.6, w: 0.7 }, { x: -1.3, z: -1.6, w: 0.7 }, { x: 1.3, z: -3.5, w: 0.7 }, { x: -1.3, z: -3.5, w: 0.7 }] });
    this.massT = 24; this.pull = 30; this.bedHW = 1.75; this.sand = 0; this.fuel = 100; this.bedA = 0; this.art = 0; this.stoneShake = 0;
    this.lastR = { vf: 0, yawRate: 0, s: { mud: 0, rain: 0 } };
    const g = this.group, Y = MAT.yellow, YD = MAT.yellowDark;
    this.blob(3.6, 11);
    // ---- orqa rama
    rbox(g, [1.0, 0.55, 5.2], [0, 1.15, -2.3], MAT.chassis, 0.05);
    for (const z of [-1.6, -3.5]) { cyl(g, 0.2, 0.2, 2.2, [0, 0.95, z], MAT.steelDark, [0, 0, Math.PI / 2], 12); }
    for (const sd of [-1, 1]) {
      rbox(g, [0.22, 0.4, 2.4], [sd * 0.62, 0.95, -2.55], MAT.steelDark, 0.04);          // balansir
      cyl(g, 0.22, 0.22, 0.3, [sd * 0.62, 1.05, -2.55], MAT.chassis, [0, 0, Math.PI / 2], 14);
      box(g, [0.7, 0.06, 1.0], [sd * 1.3, 2.05, -1.6], YD, false); box(g, [0.7, 0.06, 1.0], [sd * 1.3, 2.05, -3.5], YD, false);
      lamp(g, MAT.redLamp, [0.16, 0.12, 0.03], [sd * 0.75, 1.25, -4.92]); lamp(g, MAT.amber, [0.12, 0.12, 0.03], [sd * 0.55, 1.25, -4.92]);
    }
    rbox(g, [1.6, 0.6, 0.7], [0, 1.25, 0.15], MAT.chassis, 0.05);       // sharnir bloki
    cyl(g, 0.16, 0.16, 0.9, [0, 1.25, 0.6], MAT.steel, [0, 0, 0], 12);
    freeze(g);
    // ---- kuzov (orqa sharnir atrofida ko'tariladi)
    const bed = this.bed = new THREE.Group(); bed.position.set(0, 1.95, -4.75); g.add(bed);
    const BW = 2.9, BL = 5.0;
    // pol: orqada ko'tarilgan "dumli" shakl, oldi tik devor
    mesh(bed, sideProfile([[-0.05, 0.0], [0.05, 0.55], [0.6, 0.18], [BL, 0.18], [BL + 0.1, 0.0], [0.6, -0.05]], BW, 0.03), YD);
    for (const sd of [-1, 1]) {
      const wall = mesh(bed, sideProfile([[0.05, 0.4], [0.35, 1.75], [BL + 0.05, 1.85], [BL + 0.05, 0.1], [0.5, 0.1]], 0.1, 0.02), Y, [sd * (BW / 2 + 0.02), 0, 0]);
      wall.rotation.z = -sd * 0.08;
      rbox(bed, [0.2, 0.16, BL - 0.2], [sd * (BW / 2 + 0.15), 1.86, BL / 2 + 0.15], Y, 0.05);
      for (let i = 0; i < 4; i++) box(bed, [0.08, 1.5, 0.14], [sd * (BW / 2 + 0.13), 1.0, 0.9 + i * 1.2], YD, false);
    }
    box(bed, [BW + 0.3, 2.05, 0.14], [0, 1.0, BL + 0.05], Y);                                     // old devor
    const can = box(bed, [BW + 0.3, 0.1, 1.1], [0, 2.05, BL + 0.55], Y); can.rotation.x = 0.06;   // kabina ustidagi soyabon
    for (let i = 0; i < 3; i++) box(bed, [BW + 0.1, 0.12, 0.1], [0, 0.5 + i * 0.55, BL + 0.15], YD, false);
    freeze(bed);
    this.bedF = new SandField({ cx: 0, cz: 2.45, w: 2.7, d: 4.6, nx: 15, nz: 24, parent: bed, y0: 0.18, maxH: 1.9, hide: -0.07, uvScale: 0.6 });
    this.dumpHyd = new Hyd(g, anchor(g, [0, 1.25, -0.6]), anchor(bed, [0, 0.0, 3.9]), 0.17, 0.11, 0.7);
    this.dumpHyd2 = new Hyd(g, anchor(g, [0, 1.25, -0.6]), anchor(bed, [0, 0.0, 3.9]), 0.12, 0.07, 0.7);
    // ---- old qism (sharnir atrofida buriladi)
    const fr = this.fr = new THREE.Group(); fr.position.set(0, 0, 0.55); g.add(fr);
    rbox(fr, [1.1, 0.6, 3.9], [0, 1.2, 2.3], MAT.chassis, 0.05);
    // dvigatel kapoti: oldga pasayadi
    mesh(fr, sideProfile([[2.2, 1.45], [2.2, 2.55], [3.8, 2.5], [4.75, 2.25], [4.8, 1.45]], 2.25, 0.08), Y);
    rbox(fr, [2.0, 0.75, 0.12], [0, 1.85, 4.82], MAT.black, 0.03);
    for (let i = 0; i < 6; i++) box(fr, [1.8, 0.04, 0.04], [0, 1.55 + i * 0.12, 4.88], MAT.steelDark, false);
    rbox(fr, [2.5, 0.35, 0.3], [0, 1.1, 5.0], YD, 0.05);                                         // bamper
    for (const sd of [-1, 1]) {
      lamp(fr, MAT.lamp, [0.32, 0.18, 0.05], [sd * 0.78, 2.28, 4.82]); lamp(fr, MAT.amber, [0.14, 0.1, 0.04], [sd * 1.08, 2.0, 4.85]);
      fender(fr, 1.12, 0.85, [sd * 1.3, 1.0, 3.05]); box(fr, [0.85, 0.06, 1.3], [sd * 1.3, 2.12, 3.05], YD, false);
      for (let i = 0; i < 6; i++) box(fr, [0.03, 0.4, 0.06], [sd * 1.14, 2.0, 2.6 + i * 0.25], MAT.black, false);  // havo kirish
    }
    // kabina
    opCab(fr, { x0: -0.85, x1: 0.85, y0: 2.05, y1: 3.85, z0: 0.55, z1: 2.15, sill: 2.75, body: Y });
    rbox(fr, [1.85, 0.12, 1.75], [0, 3.9, 1.35], Y, 0.04);
    for (const sd of [-1, 1]) { lamp(fr, MAT.lamp, [0.2, 0.12, 0.05], [sd * 0.6, 3.85, 2.2]); cyl(fr, 0.03, 0.03, 0.5, [sd * 1.1, 3.0, 2.2], MAT.black, [0, 0, 0], 6, false); box(fr, [0.06, 0.38, 0.22], [sd * 1.15, 3.1, 2.3], MAT.black, false); }
    cyl(fr, 0.07, 0.09, 0.16, [0.5, 4.02, 1.0], MAT.amber, [0, 0, 0], 12, false);
    for (let i = 0; i < 4; i++) box(fr, [0.55, 0.04, 0.14], [-1.12, 0.6 + i * 0.38, 1.9], MAT.steel, false);   // narvon
    rbox(fr, [0.5, 0.13, 0.48], [0, 2.45, 1.3], MAT.seat, 0.05, false); rbox(fr, [0.5, 0.6, 0.12], [0, 2.78, 1.05], MAT.seat, 0.05, false);
    cyl(fr, 0.19, 0.19, 0.03, [0, 2.85, 1.8], MAT.black, [1.0, 0, 0], 16, false);
    cyl(fr, 0.1, 0.1, 1.3, [0.95, 3.0, 2.4], MAT.steelDark, [0, 0, 0], 12);
    this.exhaust = anchor(fr, [0.95, 3.68, 2.4]);
    this.wipers = [{ arm: wiper(fr, [0.0, 2.85, 2.13], 0.8, 0), rest: -0.1, dir: 1, sweep: -1.4 }]; this.wst = { ph: 0 };
    freeze(fr);
    // g'ildiraklar: old (sharnirda), orqa ikki ko'prik
    this.front = [];
    for (const sd of [-1, 1]) {
      const wf = makeWheel(0.98, 0.78, { side: sd, rimMat: MAT.yellowDark, nuts: 12 }); this.addWheel(wf, sd * 1.3, 0.98, 3.6, false); this.front.push(wf);
      this.addWheel(makeWheel(0.98, 0.78, { side: sd, rimMat: MAT.yellowDark, nuts: 12 }), sd * 1.3, 0.98, -1.6, false);
      this.addWheel(makeWheel(0.98, 0.78, { side: sd, rimMat: MAT.yellowDark, nuts: 12 }), sd * 1.3, 0.98, -3.5, false);
    }
    this.head = new THREE.SpotLight(0xfff0d0, 0, 70, 0.55, 0.6, 1.2); this.head.position.set(0, 2.2, 4.9);
    this.head.target.position.set(0, 0.2, 22); fr.add(this.head, this.head.target);
  }
  applyArt() {
    this.fr.rotation.y = this.art;
    const c = Math.cos(this.art), s = Math.sin(this.art), pz = 0.55;
    for (const w of this.front) { const bx = w.base.x, bz = w.base.z - pz; w.outer.position.x = bx * c + bz * s; w.outer.position.z = -bx * s + bz * c + pz; w.outer.rotation.y = this.art; }
  }
  cabView() { return { frame: this.fr, pos: [0, 3.25, 1.3], pitch: -0.12 }; }
  cap() { return 22; }
  stones() { return []; }
  loadT() { return this.sand; }
  addSandLocal(lx, lz, vol) { const over = this.bedF.add(lx, lz + 0.25, vol, 0.85); this.sand += (vol - over) * SAND_DENS; return over; }
  syncSand() {
    const v = this.sand / SAND_DENS, cur = this.bedF.volume();
    if (v < 0.005) { this.sand = 0; this.bedF.clear(); return; }
    if (cur > 1e-3) this.bedF.scale(v / cur); else this.bedF.add(0, 2.6, v, 1.3);
  }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const load = this.loadT(), cap = this.cap();
    this.lastR = driveWheeled(this, dt, inp, { power: 16, baseMass: 14, mass: 14 + load, wb: 5.0, tire: 2.4, mudLoad: 0.45 + 0.4 * load / cap, loadRatio: load / cap, canDrive: this.fuel > 0 });
    if (inp && inp.y) this.fuel = Math.max(0, this.fuel - Math.abs(inp.y) * dt * (0.2 + 0.012 * load));
    this.art = lerp(this.art, this.steer * 1.1, 1 - Math.exp(-6 * dt)); this.applyArt();
    this.place(dt);
    this.arm = 0;
    if (inp) {
      if (inp.dumpUp) this.bedA = Math.min(1.0, this.bedA + dt * 0.38);
      if (inp.dumpDown) this.bedA = Math.max(0, this.bedA - dt * 0.55);
      this.arm = (inp.dumpUp || inp.dumpDown) ? 1 : 0;
    }
    this.bed.rotation.x = -this.bedA;
    smoke(this, this.arm ? 1.5 : 1);
  }
  updateVisual() { this.bedF.update(); this.dumpHyd.update(); this.dumpHyd2.update(); runWipers(this.wipers, this.wst, this._dt || 1 / 60, 2.4); }
}
