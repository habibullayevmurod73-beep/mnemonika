/* Karyer samosvali: ikki o'qli qattiq ramali og'ir samosval — ulkan g'ildiraklar, V-shakl kuzov, kabina ustidagi soyabon */
import { stickLever, CK } from './cabin.js';
import { THREE, MAT, lerp, clamp, box, rbox, cyl, mesh, sideProfile, Hyd } from './core.js';
import { SandField } from './world.js';
import { puff, COL } from './fx.js';
import { Vehicle, driveWheeled, BedAPI, densOf, anchor, lamp, runWipers, opInterior, SAND_DENS } from './vehicles.js';
import { heavyWheel, shellCab, pipe, guard, ladder, hose } from './parts.js';
import { wiper, freeze, cabHide } from './cockpit.js';

const tA = new THREE.Vector3();
export class MiningTruck extends Vehicle {
  constructor() {
    super({ name: 'Karyer samosvali', icon: '⛏️', halfL: 3.0, halfW: 1.55, camH: 4.6, camD: 22,
      circles: [{ z: 2.9, r: 1.95 }, { z: 0.4, r: 1.95 }, { z: -2.5, r: 1.95 }],
      markPts: [{ x: 1.5, z: 2.2, w: 0.75 }, { x: -1.5, z: 2.2, w: 0.75 }, { x: 1.3, z: -2.05, w: 1.4 }, { x: -1.3, z: -2.05, w: 1.4 }] });
    this.massT = 30; this.pull = 45; this.bedHW = 2.3; this.sand = 0; this.fuel = 100; this.bedA = 0; this.stoneShake = 0;
    this.lastR = { vf: 0, yawRate: 0, s: { mud: 0, rain: 0 } };
    const g = this.group, Y = MAT.yellow, YD = MAT.yellowDark, K = MAT.chassis;
    this.blob(4.6, 9.6);
    // ---- rama, ko'priklar, bak
    for (const sd of [-1, 1]) {
      mesh(g, sideProfile([[-3.1, 1.25], [-3.1, 1.7], [0.6, 1.62], [3.6, 1.7], [3.6, 1.2], [0.4, 1.05]], 0.26, 0.03), K, [sd * 0.5, 0, 0]);
      for (const z of [-2.05]) { rbox(g, [0.24, 0.5, 0.5], [sd * 0.5, 1.12, z], K, 0.06); }
      cyl(g, 0.17, 0.17, 0.95, [sd * 0.78, 1.55, -2.5], MAT.steelDark, [0.15, 0, 0], 18); cyl(g, 0.1, 0.1, 0.6, [sd * 0.78, 1.15, -2.42], MAT.chrome, [0.15, 0, 0], 14, false);   // orqa osma silindri
      cyl(g, 0.19, 0.19, 1.0, [sd * 0.86, 1.65, 2.2], MAT.steelDark, [0, 0, 0], 18);                                                                                           // old osma
      lamp(g, MAT.redLamp, [0.16, 0.16, 0.03], [sd * 0.24, 1.55, -3.14]);
      box(g, [1.35, 0.95, 0.04], [sd * 1.25, 1.25, -3.42], MAT.black, false); box(g, [1.35, 0.06, 0.08], [sd * 1.25, 1.75, -3.42], K, false);
      cyl(g, 0.12, 0.12, 0.7, [sd * 1.05, 1.08, 2.2], K, [0, 0, Math.PI / 2], 16, false);
    }
    for (const z of [-3.05, -1.0, 0.6, 1.4, 3.45]) box(g, [1.1, 0.34, 0.24], [0, 1.4, z], K);
    cyl(g, 0.24, 0.24, 2.4, [0, 1.08, -2.05], K, [0, 0, Math.PI / 2], 22); mesh(g, new THREE.SphereGeometry(0.48, 24, 16), K, [0, 1.08, -2.05]); cyl(g, 0.3, 0.3, 0.12, [0, 1.08, -2.5], MAT.steelDark, [Math.PI / 2, 0, 0], 18, false);
    cyl(g, 0.09, 0.09, 2.6, [0, 1.12, -0.5], MAT.steelDark, [Math.PI / 2, 0, 0], 12, false);
    // yoqilg'i va gidravlika baklari (yonlarda, belbog'li)
    for (const sd of [-1, 1]) {
      rbox(g, [0.62, 0.92, 0.94], [sd * 1.12, 1.15, 0.16], K, 0.12); for (const z of [-0.14, 0.46]) box(g, [0.64, 0.95, 0.05], [sd * 1.125, 1.15, z], MAT.steelDark, false);
      cyl(g, 0.07, 0.07, 0.08, [sd * 1.2, 1.65, 0.16], MAT.steel, [0, 0, 0], 12, false); for (let i = 0; i < 2; i++) box(g, [0.03, 0.04, 0.34], [sd * 1.45, 1.0 + i * 0.32, 0.16], MAT.steel, false);
    }
    // ---- old qism: motor quti, panjara, bamper, faralar
    mesh(g, sideProfile([[1.2, 1.5], [1.2, 2.62], [3.5, 2.62], [4.02, 2.52], [4.08, 1.42], [3.6, 1.2], [1.6, 1.3]], 1.5, 0.05), Y);
    const gr = new THREE.Group(); gr.position.set(0, 2.0, 4.08); gr.rotation.x = -0.055; g.add(gr);
    rbox(gr, [1.44, 1.12, 0.1], [0, 0, 0], Y, 0.05); box(gr, [1.24, 0.94, 0.04], [0, 0, 0.045], MAT.black, false);
    for (let i = 0; i < 6; i++) { const l = rbox(gr, [1.24, 0.08, 0.05], [0, -0.39 + i * 0.155, 0.075], MAT.steelDark, 0.015, false); l.rotation.x = 0.35; }
    freeze(gr);
    rbox(g, [3.1, 0.36, 0.42], [0, 1.18, 4.15], Y, 0.06); rbox(g, [1.7, 0.12, 0.3], [0, 0.94, 4.1], K, 0.03);
    for (const sd of [-1, 1]) {
      lamp(g, MAT.lamp, [0.24, 0.11, 0.03], [sd * 0.55, 1.2, 4.37]);
      // yon blok va juft yumaloq faralar
      mesh(g, sideProfile([[3.05, 2.1], [3.35, 1.9], [4.05, 1.72], [4.05, 2.32], [3.05, 2.38]], 0.72, 0.03), Y, [sd * 1.42, 0, 0]);
      for (const x of [1.26, 1.58]) { cyl(g, 0.135, 0.135, 0.05, [sd * x, 2.02, 4.08], MAT.steelDark, [Math.PI / 2, 0, 0], 22, false); cyl(g, 0.11, 0.11, 0.03, [sd * x, 2.02, 4.105], MAT.lamp, [Math.PI / 2, 0, 0], 22, false); }
      lamp(g, MAT.amber, [0.1, 0.08, 0.03], [sd * 1.72, 2.26, 4.07]);
      // g'ildirak usti qanoti (tekis, uchlari qiya)
      mesh(g, sideProfile([[0.62, 1.75], [0.72, 1.7], [1.22, 2.3], [3.1, 2.3], [3.1, 2.42], [1.16, 2.42]], 1.02, 0.02), Y, [sd * 1.42, 0, 0]);
      box(g, [1.02, 0.06, 1.0], [sd * 1.42, 2.4, 3.55], Y);
      for (let i = 0; i < 9; i++) box(g, [0.84, 0.012, 0.025], [sd * 1.42, 2.44, 1.5 + i * 0.28], YD, false);
      // qiya narvonlar panjara ikki yonida, yo'l tutqichlari
      ladder(g, [sd * 0.98, 0.55, 4.52], [sd * 0.98, 2.42, 4.06], 0.36, 8);
      cabHide(g, () => { pipe(g, [[sd * 1.2, 1.1, 4.5], [sd * 1.2, 2.5, 4.16], [sd * 1.2, 3.25, 4.08], [sd * 1.2, 3.25, 3.9]], 0.02, MAT.black, true); });
      // ko'zgular
      pipe(g, [[sd * 1.9, 2.5, 3.95], [sd * 2.12, 2.85, 4.05], [sd * 2.12, 3.25, 4.05]], 0.022); rbox(g, [0.26, 0.42, 0.07], [sd * 2.12, 3.05, 4.09], MAT.plastic, 0.03); box(g, [0.22, 0.37, 0.01], [sd * 2.12, 3.05, 4.05], MAT.mirror, false);
      cabHide(g, () => { guard(g, [[sd * 1.24, 2.44, 4.02], [sd * 1.9, 2.44, 4.02], [sd * 1.9, 2.44, 3.3]], 0.75); });
    }
    cabHide(g, () => { guard(g, [[-0.72, 2.62, 3.9], [0, 2.62, 3.95], [0.72, 2.62, 3.9]], 0.62); guard(g, [[-1.9, 2.44, 3.3], [-1.9, 2.44, 2.2], [-1.9, 2.44, 1.3]], 0.75); guard(g, [[1.9, 2.44, 1.55], [1.9, 2.44, 1.2], [1.3, 2.44, 1.2]], 0.75); });
    rbox(g, [2.0, 0.07, 2.5], [-0.75, 2.62, 2.5], K, 0.02); for (let i = 0; i < 8; i++) box(g, [0.7, 0.02, 0.04], [0, 2.67, 2.2 + i * 0.16], MAT.black, false);
    // havo filtrlari (yotiq barabanlar), chiqarish quvuri
    for (const z of [2.75, 3.25]) { cyl(g, 0.23, 0.23, 0.82, [-1.1, 2.92, z], MAT.steelDark, [0, 0, Math.PI / 2], 24); for (const x of [-1.38, -1.1, -0.82]) cyl(g, 0.24, 0.24, 0.04, [x, 2.92, z], MAT.black, [0, 0, Math.PI / 2], 24, false); }
    hose(g, [[-0.66, 2.92, 2.75], [-0.42, 2.95, 2.65], [-0.35, 2.7, 2.5]], 0.09, MAT.black, true);
    cyl(g, 0.1, 0.1, 0.7, [-0.1, 3.0, 1.62], MAT.steelDark, [0, 0, 0], 16); hose(g, [[-0.1, 3.3, 1.62], [-0.1, 3.46, 1.62], [-0.2, 3.56, 1.64]], 0.09, MAT.steelDark, true); this.exhaust = anchor(g, [-0.26, 3.6, 1.65]);
    // ---- kabina (chapda)
    shellCab(g, { x0: 0.42, x1: 1.6, side: [[1.62, 2.45], [1.72, 3.86], [2.86, 3.86], [3.16, 3.1], [3.16, 2.45]],
      windows: [[[1.76, 3.08], [1.8, 3.76], [2.2, 3.76], [2.2, 3.08]], [[2.28, 2.96], [2.28, 3.76], [2.82, 3.76], [3.07, 3.08], [3.07, 2.96]]],
      front: [[2.88, 3.84], [3.17, 3.1], [3.17, 2.95]], rear: [1.68, 2.45, 3.82, 3.05], roof: [1.62, 2.98, 3.9, 0.1, 0.08] });
    box(g, [1.18, 0.5, 0.05], [1.01, 2.7, 3.16], Y, false); for (const x of [0.415, 1.605]) box(g, [0.03, 0.46, 1.4], [x, 2.7, 2.42], Y, false);
    rbox(g, [0.03, 0.05, 0.16], [1.63, 2.86, 2.4], MAT.chrome, 0.01, false); cyl(g, 0.06, 0.08, 0.14, [1.35, 4.0, 1.85], MAT.amber, [0, 0, 0], 12, false);
    this.ck = opInterior(g, 1.01, 2.47, 2.12, { hw: 0.55, zf: 0.98, h: 1.33, eye: 1.17, ozf: 0.72, joy: 0, wheel: { y: 0.76, z: 0.48, r: 0.2, dash: true, cz: 0.78, cy: 0.82, cw: 0.36, max: 60 }, mon: [-0.36, 0.86, 0.72], mw: 0.23, stem: 0.06 }); { const c = this.ck, p = c.cabs[0]; c.gear = stickLever(p, [-0.32, 0.5, 0.28], 0.13, CK.rub, 0.02); c.dump = stickLever(p, [-0.38, 0.5, 0.24], 0.12, CK.yel, 0.017); }
    this.wipers = [{ arm: wiper(g, [0.55, 3.0, 3.2], 0.7, 0), rest: -1.5, dir: 1, sweep: 1.5 }]; this.wst = { ph: 0 };
    freeze(g);
    // ---- kuzov: orqa sharnir atrofida ko'tariladi. Koordinatalar mashina bo'yicha, sharnir ayriladi
    const PZ = -2.6, PY = 2.1, pv = this.pivot = new THREE.Group(); pv.position.set(0, PY, PZ); g.add(pv);
    const rel = a => a.map(([z, y]) => [z - PZ, y - PY]), HW = 1.66;
    const skin = rel([[-4.55, 3.08], [-4.0, 3.72], [1.12, 3.72], [1.62, 4.12], [1.72, 4.02], [0.52, 1.92], [0.02, 1.86], [-3.9, 2.66]]);
    for (const sd of [-1, 1]) {
      mesh(pv, sideProfile(skin, 0.08, 0.015), Y, [sd * HW, 0, 0]);
      const o = sd * (HW + 0.09), rib = (a, b, w = 0.13) => { const [p, q] = rel([a, b]), L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = rbox(pv, [0.14, L, w], [o, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2], Y, 0.025); m.rotation.x = Math.atan2(q[0] - p[0], q[1] - p[1]); };
      rib([-4.0, 3.68], [1.15, 3.68], 0.17); rib([-4.0, 3.72], [-4.52, 3.1], 0.15); rib([-4.52, 3.0], [-3.85, 2.7], 0.13); rib([-3.9, 2.7], [0.05, 1.93], 0.15); rib([1.62, 4.02], [0.52, 1.98], 0.17);
      for (const [a, b] of [[-3.35, -3.1], [-2.4, -2.1], [-1.4, -1.05], [-0.4, 0.0]]) rib([a, 3.62], [b, 2.72 - (b + 3.9) * 0.19], 0.14);
      rib([-0.3, 2.95], [0.95, 2.95], 0.12);
      mesh(pv, sideProfile(rel([[1.55, 4.0], [1.7, 4.2], [3.85, 4.2], [3.85, 4.04], [1.75, 4.02]]), 0.08, 0.01), Y, [sd * 1.86, 0, 0]);          // soyabon bortlari
      mesh(pv, sideProfile(rel([[-2.85, 2.5], [-2.72, 1.98], [-2.48, 1.98], [-2.3, 2.38]]), 0.12, 0.02), Y, [sd * 0.55, 0, 0]); cyl(pv, 0.1, 0.1, 0.34, [sd * 0.55, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 16, false);
      box(pv, [0.02, 0.2, 0.3], [sd * (HW + 0.17), 3.3 - PY, -3.75 - PZ], MAT.redLamp, false);
    }
    const slab = (a, b, w, t, x = 0) => { const [p, q] = rel([a, b]), L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = box(pv, [w, L, t], [x, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2], Y); m.rotation.x = Math.atan2(q[0] - p[0], q[1] - p[1]); };
    slab([-4.5, 3.0], [-3.9, 2.72], HW * 2, 0.09); slab([-4.5, 2.96], [0.12, 1.96], HW * 2, 0.1); slab([0.05, 1.93], [0.55, 1.98], HW * 2, 0.1); slab([0.5, 1.94], [1.66, 4.08], HW * 2, 0.1);
    rbox(pv, [3.8, 0.1, 2.35], [0, 4.1 - PY, 2.72 - PZ], Y, 0.03); rbox(pv, [3.8, 0.2, 0.1], [0, 4.12 - PY, 3.88 - PZ], Y, 0.03);                                            // soyabon
    for (const x of [-1.2, -0.4, 0.4, 1.2]) { box(pv, [0.12, 0.1, 2.2], [x, 4.02 - PY, 2.72 - PZ], YD, false); }
    for (const z of [-3.2, -2.2, -1.2, -0.2]) box(pv, [HW * 2 + 0.1, 0.16, 0.16], [0, 2.6 - (z + 3.9) * 0.217 - PY + 0.02, z - PZ], YD);
    freeze(pv);
    // yuk ramkasi: poli lokal tekis (y=0.16), z orqadan oldinga
    const bed = this.bed = new THREE.Group(); bed.position.set(0, 2.96 - 0.12 - PY, -4.4 - PZ); bed.rotation.x = 0.213; pv.add(bed);
    this.bedF = new SandField({ cx: 0, cz: 2.42, w: 3.2, d: 4.5, nx: 17, nz: 24, parent: bed, y0: 0.18, maxH: 2.6, hide: -0.07, uvScale: 0.6, wall: 1.5, lip: 1.15 }); this.bedDz = 0.2; this.tilt0 = -0.213;
    this.spr = { q: [0, 0, 0], v: [0, 0, 0], drop: 0.13, squat: 0.012, dive: 0.005, lean: 0.006, w: 7.5 };
    // ko'tarish silindrlari (yonlarda)
    this.hyds = [-1, 1].map(sd => new Hyd(g, anchor(g, [sd * 0.74, 0.98, -0.72]), anchor(pv, [sd * 0.74, 2.05 - PY, -0.55 - PZ]), 0.15, 0.1, 0.8));
    // ---- g'ildiraklar
    for (const sd of [-1, 1]) {
      this.addWheel(heavyWheel(1.08, 0.74, { side: sd }), sd * 1.5, 1.08, 2.2, true);
      this.addWheel(heavyWheel(1.08, 0.66, { side: sd, dual: true }), sd * 1.62, 1.08, -2.05);
    }
    this.head = new THREE.SpotLight(0xfff0d0, 0, 80, 0.6, 0.6, 1.2); this.head.position.set(0, 2.1, 4.4); this.head.target.position.set(0, 0.2, 24); g.add(this.head, this.head.target);
  }
  cabView() { return { frame: this.group, pos: [1.01, 3.62, 2.3], pitch: -0.2 }; }
  cap() { return 36; }
  stones() { return []; }
  loadT() { return this.sand + (this.rockT || 0); }
  update(dt, inp) {
    this.inp = inp; this._dt = dt; const load = this.loadT(), cap = this.cap();
    this.lastR = driveWheeled(this, dt, inp, { kw: 390, vmax: 17, drive: 0.66, m0: 30, mass: 30 + load, wb: 4.4, tire: 2.6, mudLoad: 0.5 + 0.5 * load / cap, loadRatio: 0.2 + 0.7 * load / cap, canDrive: this.fuel > 0 });
    if (inp && inp.y) this.fuel = Math.max(0, this.fuel - Math.abs(inp.y) * dt * (0.25 + 0.012 * load));
    this.place(dt); this.tipBed(dt, inp, 0.26, 0.42, 0.95);
    this.pivot.rotation.x = -this.bedA - this.bedB(dt);
    if (this.thr > 0.2 && Math.random() < 0.4 + this.thr * 0.4) { this.exhaust.getWorldPosition(tA); puff(tA.x, tA.y, tA.z, (Math.random() - 0.5) * 0.4, 1.6 + Math.random(), (Math.random() - 0.5) * 0.4, this.thr > 0.8 ? COL.smoke : [0.3, 0.3, 0.3], 2, -0.05); }
  }
  updateVisual() { this.bedF.update(); for (const h of this.hyds) h.update(); runWipers(this.wipers, this.wst, this._dt || 1 / 60, 2.2); }
}
Object.assign(MiningTruck.prototype, BedAPI);
