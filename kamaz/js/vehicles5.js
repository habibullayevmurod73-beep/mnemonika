/* Yangi texnika: tuproq katogi (bir barabanli, titratuvchi, sharnirli rama). Kabinasi bo'sh — odam modeli yo'q */
import { THREE, MAT, clamp, lerp, box, rbox, cyl, mesh, sideProfile } from './core.js';
import { terrainH, land, moistAt } from './world.js';
import { puff, COL } from './fx.js';
import { Vehicle, driveWheeled, opInterior, anchor, lamp, runWipers } from './vehicles.js';
import { heavyWheel, shellCab, hose, pipe, guard, curve } from './parts.js';
import { wiper, freeze } from './cockpit.js';

const PIV = 0.15, DZ = 1.5, DR = 0.76, DW = 2.12;
export class Roller extends Vehicle {
  constructor() {
    super({ name: 'Katok', icon: '🛞', halfL: 1.55, halfW: 0.95, camH: 2.8, camD: 13,
      circles: [{ z: 1.6, r: 1.15 }, { z: 0.1, r: 1.1 }, { z: -1.6, r: 1.15 }], markPts: [{ x: 0.82, z: -1.45, w: 0.5 }, { x: -0.82, z: -1.45, w: 0.5 }] });
    this.massT = 12; this.pull = 20; this.vib = false; this.vk = 0; this.art = 0; this.passT = 0; this.dens = 0; this.settled = 0;
    const g = this.group, Y = MAT.yellow, K = MAT.chassis, SD = MAT.steelDark, B = MAT.black, H = Math.PI / 2;
    this.blob(2.5, 5.8);
    // ---- orqa rama, dvigatel qopqog'i
    mesh(g, sideProfile([[0.1, 0.62], [0.1, 1.18], [-2.55, 1.18], [-2.7, 0.95], [-2.5, 0.6], [-0.9, 0.5]], 0.84, 0.04), K);
    mesh(g, sideProfile([[-1.12, 1.12], [-1.12, 1.98], ...curve([[-1.5, 1.98], [-2.2, 1.9], [-2.66, 1.72], [-2.8, 1.35]], 10), [-2.78, 1.05]], 1.36, 0.06), Y);
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 7; i++) box(g, [0.02, 0.03, 0.62], [sd * 0.745, 1.32 + i * 0.075, -1.95], SD, false);
      box(g, [0.012, 0.6, 0.014], [sd * 0.742, 1.55, -1.52], B, false);
      rbox(g, [0.24, 0.13, 0.05], [sd * 0.5, 1.14, -2.8], B, 0.02, false); lamp(g, MAT.redLamp, [0.1, 0.08, 0.02], [sd * 0.45, 1.14, -2.83]); lamp(g, MAT.amber, [0.07, 0.08, 0.02], [sd * 0.56, 1.14, -2.83]);
      // g'ildirak ustidagi qanot va zinapoya
      mesh(g, sideProfile([[-0.55, 1.3], [-0.55, 1.38], [-1.0, 1.62], [-1.95, 1.62], [-2.3, 1.42], [-2.3, 1.34], [-1.92, 1.54], [-1.02, 1.54]], 0.5, 0.02), Y, [sd * 0.92, 0, 0]);
      for (let i = 0; i < 3; i++) box(g, [0.26, 0.03, 0.3], [sd * 0.78, 0.55 + i * 0.27, -0.28], SD, false);
      pipe(g, [[sd * 0.9, 0.6, -0.1], [sd * 0.9, 1.9, -0.06]], 0.018, B);
    }
    const gr = new THREE.Group(); gr.position.set(0, 1.42, -2.8); gr.rotation.x = 0.16; g.add(gr); rbox(gr, [1.05, 0.5, 0.05], [0, 0, 0], B, 0.02, false); for (let i = 0; i < 6; i++) box(gr, [0.98, 0.025, 0.04], [0, -0.2 + i * 0.08, -0.03], SD, false); freeze(gr);
    rbox(g, [1.5, 0.28, 0.3], [0, 0.86, -2.72], Y, 0.05);
    cyl(g, 0.075, 0.085, 0.12, [0.4, 2.0, -1.5], SD, [0, 0, 0], 14, false); hose(g, [[0.4, 2.0, -1.5], [0.4, 2.35, -1.5], [0.4, 2.5, -1.53], [0.4, 2.6, -1.62]], 0.05, SD, true); this.exhaust = anchor(g, [0.4, 2.64, -1.66]);
    cyl(g, 0.12, 0.14, 0.16, [-0.38, 2.02, -1.55], B, [0, 0, 0], 18);
    // ---- kabina (bo'sh)
    shellCab(g, { x0: -0.72, x1: 0.72, side: [[-1.06, 1.2], [-1.1, 2.86], [0.02, 2.86], [0.18, 1.95], [0.1, 1.2]],
      windows: [[[-1.0, 1.86], [-1.02, 2.76], [-0.74, 2.76], [-0.74, 1.86]], [[-0.66, 1.36], [-0.66, 2.76], [-0.04, 2.76], [0.1, 1.94], [0.04, 1.36]]],
      front: [[0.05, 2.84], [0.21, 1.96], [0.14, 1.42]], rear: [-1.05, 1.2, 2.82, 1.8], roof: [-1.2, 0.2, 2.93, 0.13, 0.14], body: Y });
    this.ck = opInterior(g, 0, 1.22, -0.58, { hw: 0.66, zf: 0.72, h: 1.6, eye: 1.25, ozf: 0.52, wheel: { y: 0.78, z: 0.4, r: 0.19, knob: true, cz: 0.58, cy: 0.8, cw: 0.3, max: 20 }, mon: [-0.42, 0.82, 0.46], mw: 0.2, stem: 0.2 }); { const c = this.ck; c.map = (i, k) => { c.jr.rotation.x = lerp(c.jr.rotation.x, (i.y || 0) * 0.35, k); }; }
    this.wipers = [{ arm: wiper(g, [0, 1.98, 0.24], 0.58, 0), rest: 1.6, dir: -1, sweep: 2.4 }]; this.wst = { ph: 0 };
    for (const sd of [-1, 1]) { rbox(g, [0.17, 0.1, 0.07], [sd * 0.52, 2.93, 0.24], B, 0.02, false); lamp(g, MAT.lamp, [0.13, 0.07, 0.02], [sd * 0.52, 2.93, 0.28]); lamp(g, MAT.lamp, [0.13, 0.07, 0.02], [sd * 0.52, 2.93, -1.23]);
      pipe(g, [[sd * 0.72, 2.7, 0.04], [sd * 0.98, 2.68, 0.12], [sd * 0.98, 2.45, 0.12]], 0.013); rbox(g, [0.16, 0.26, 0.05], [sd * 0.98, 2.42, 0.13], MAT.plastic, 0.02, false); box(g, [0.13, 0.22, 0.01], [sd * 0.98, 2.42, 0.1], MAT.mirror, false); }
    this.beacon = cyl(g, 0.06, 0.08, 0.13, [-0.45, 3.06, -0.8], MAT.amber, [0, 0, 0], 12, false);
    for (const y of [0.72, 1.08]) { cyl(g, 0.15, 0.15, 0.1, [0, y, PIV], Y, [0, 0, 0], 20, false); } cyl(g, 0.07, 0.07, 0.6, [0, 0.9, PIV], SD, [0, 0, 0], 14, false);
    freeze(g);
    for (const x of [0.82, -0.82]) this.addWheel(heavyWheel(0.76, 0.56, { side: Math.sign(x), rimMat: Y, nuts: 10 }), x, 0.76, -1.45, false);
    // ---- old rama: baraban atrofidagi quti rama, tozalagichlar
    const f = this.fr = new THREE.Group(); f.position.set(0, 0, PIV); g.add(f); const D = DZ, W = DW / 2 + 0.13;
    rbox(f, [2.3, 0.34, 0.26], [0, 0.94, D - 1.0], Y, 0.05); rbox(f, [2.5, 0.3, 0.2], [0, 0.86, D + 0.98], Y, 0.05); rbox(f, [0.5, 0.42, 0.42], [0, 0.9, 0.16], K, 0.05);
    for (const sd of [-1, 1]) {
      mesh(f, sideProfile([[D - 1.08, 0.74], [D - 1.08, 1.1], [D - 0.3, 1.16], [D + 0.3, 1.16], [D + 1.06, 1.0], [D + 1.06, 0.72], [D + 0.32, 0.6], [D - 0.32, 0.6]], 0.1, 0.02), Y, [sd * W, 0, 0]);
      cyl(f, 0.24, 0.24, 0.08, [sd * (W + 0.07), DR, D], SD, [0, 0, H], 24, false); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; cyl(f, 0.022, 0.022, 0.04, [sd * (W + 0.12), DR + Math.cos(a) * 0.17, D + Math.sin(a) * 0.17], MAT.steel, [0, 0, H], 6, false); }
      hose(f, [[sd * 0.5, 1.0, 0.1], [sd * 0.8, 1.3, 0.35], [sd * W, 1.22, D - 0.5], [sd * (W + 0.1), 0.95, D - 0.1]], 0.022, B);
      rbox(f, [0.24, 0.14, 0.06], [sd * 0.85, 1.05, D + 1.06], B, 0.02, false); lamp(f, MAT.lamp, [0.17, 0.09, 0.02], [sd * 0.85, 1.05, D + 1.1]);
      const cy = cyl(f, 0.055, 0.055, 0.6, [sd * 0.36, 0.86, -0.12], SD, [H, 0, 0], 14, false); cy.rotation.z = sd * 0.12;
    }
    for (const z of [D - 0.83, D + 0.83]) box(f, [DW, 0.05, 0.1], [0, 0.62, z], SD, false);
    freeze(f);
    const d = this.drum = new THREE.Group(); d.position.set(0, DR, D); f.add(d);
    cyl(d, DR, DR, DW, [0, 0, 0], MAT.steel, [0, 0, H], 56);
    for (const sd of [-1, 1]) { cyl(d, DR - 0.05, DR - 0.05, 0.02, [sd * (DW / 2 + 0.005), 0, 0], SD, [0, 0, H], 40, false); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; cyl(d, 0.05, 0.05, 0.03, [sd * (DW / 2 + 0.02), Math.cos(a) * 0.5, Math.sin(a) * 0.5], B, [0, 0, H], 10, false); } }
    freeze(d);
  }
  cabView() { return { frame: this.group, pos: [0, 2.5, -0.44], pitch: -0.28 }; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt; if (!inp) this.vib = false;
    this.lastR = driveWheeled(this, dt, inp, { kw: 97, mass: 12, vmax: this.vib ? 1.9 : 3.3, drive: 1, wb: 2.95, tire: 1.6, mudLoad: 0.5, loadRatio: 0.3, canDrive: true });
    this.art = lerp(this.art, this.steer * 1.05, 1 - Math.exp(-7 * dt)); this.fr.rotation.y = this.art;
    this.place(dt); const vf = this.lastR.vf; this.drum.rotation.x += (vf + Math.sign(this.inp ? this.inp.y : 0) * (this.bog || 0) * 3) * dt / DR; this.drumR = DR;
    this.vk = lerp(this.vk, this.vib ? 1 : 0, 1 - Math.exp(-3 * dt)); this.lug = this.vk * 0.35; this.arm = this.vib ? 1 : 0;
    const a = this.yaw + this.art, fx = Math.sin(a), fz = Math.cos(a), px = this.x + Math.sin(this.yaw) * PIV + fx * DZ, pz = this.z + Math.cos(this.yaw) * PIV + fz * DZ; this.passT += Math.abs(vf) * dt;
    if (this.passT > 0.25) {
      this.passT = 0; const w = moistAt(px, pz); this.wet = w;
      this.settled += land.roll(px, pz, fx, fz, DW / 2, 0.32, (this.vk > 0.5 ? 46 : 12) * (w > 0.75 ? 0.12 : w < 0.08 ? 0.85 : 1.1));
      if (this.vk > 0.5 && w < 0.3 && Math.random() < 0.5) puff(px + fz * (Math.random() - 0.5) * 2, terrainH(px, pz) + 0.2, pz - fx * (Math.random() - 0.5) * 2, 0, 0.3, 0, COL.dust, 1.6, -0.02);
    }
    this.dens = land.density(px, pz, fx, fz, DW / 2, 0.32);
    if (this.thr > 0.2 && Math.random() < 0.4) { this.exhaust.getWorldPosition(tA); puff(tA.x, tA.y, tA.z, (Math.random() - 0.5) * 0.4, 1.4, (Math.random() - 0.5) * 0.4, [0.3, 0.3, 0.3], 1.4, -0.05); }
  }
  updateVisual() { this.drum.position.y = DR + (this.vk > 0.1 ? (Math.random() - 0.5) * 0.014 * this.vk : 0); runWipers(this.wipers, this.wst, this._dt || 1 / 60, 2.4); }
}
const tA = new THREE.Vector3(); void clamp;
