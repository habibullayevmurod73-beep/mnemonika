/* Turli o'lchamdagi ekskavatorlar: ulkan karyer ekskavatori (8 m³ — Kamazni bitta cho'michda to'ldiradi) va mini ekskavator.
   Kinematika, qazish va gidravlika Excavator sinfidan; korpus, kabina va jihozlar bu yerda metrlarda alohida yasalgan. Kabinalar bo'sh. */
import { THREE, MAT, box, rbox, cyl, mesh, sideProfile, lerp, clamp } from './core.js';
import { Excavator, planBody, lamp } from './vehicles.js';
import { cutParts, cabHide } from './cockpit.js';
import { roundPlan as RR, guard, ladder, pipe, hose, shellCab } from './parts.js';
import { wiper } from './cockpit.js';
import { opInterior } from './cabin.js';
const K = MAT.black, D = MAT.steelDark, C = MAT.chassis, PI2 = Math.PI / 2;
/** Panjurli shamollatish teshigi (yon devorda) */
const louver = (h, x, y, z, w, ht, n) => { box(h, [0.03, ht, w], [x, y, z], K, false); for (let i = 0; i < n; i++) { const q = box(h, [0.05, 0.02, w - 0.06], [x + Math.sign(x) * 0.012, y - ht / 2 + (i + 0.5) * ht / n, z], D, false); q.rotation.z = Math.sign(x) * -0.5; } };
const deck = (h, x0, x1, z0, z1, y) => { box(h, [x1 - x0, 0.05, z1 - z0], [(x0 + x1) / 2, y, (z0 + z1) / 2], D); for (let z = z0 + 0.12; z < z1; z += 0.22) box(h, [x1 - x0 - 0.04, 0.012, 0.04], [(x0 + x1) / 2, y + 0.03, z], K, false); };

export class GiantExcavator extends Excavator {
  constructor() {
    super({ S: 2, cap: 8, mass: 180, spd: 0.62, trn: 0.36, rate: 0.62, armX: 1.18, kit: true, exh: [[-0.55, 2.35, -2.1], [-0.15, 2.35, -2.1]],
      base: { name: 'Karyer ekskavatori', icon: '⛰️', camH: 6.2, camD: 30, cabCam: [2.1, 5.9, 1.6] },
      house(t, h, Y) {
        // platforma va mashina bo'limi
        mesh(h, planBody(RR(-3.0, 3.0, -5.7, 2.5, 0.2), 0.32, 0.04), C, [0, 0, 0]);
        mesh(h, planBody(RR(-3.1, 3.1, -6.7, -5.2, 0.55), 2.15, 0.12), C, [0, 0.1, 0]); box(h, [5.2, 0.3, 0.02], [0, 1.55, -6.705], Y, false);
        for (let k = 0; k < 9; k++) { const q = box(h, [0.2, 0.34, 0.015], [-2.2 + k * 0.55, 0.7, -6.708], k % 2 ? Y : K, false); q.rotation.z = 0.5; }
        for (const x of [-2.3, 2.3]) { rbox(h, [0.5, 0.24, 0.06], [x, 1.1, -6.71], K, 0.03, false); lamp(h, MAT.redLamp, [0.4, 0.14, 0.03], [x, 1.1, -6.745]); for (const z of [-6.3, -5.7]) pipe(h, [[x - 0.14, 2.24, z], [x - 0.14, 2.42, z], [x + 0.14, 2.42, z], [x + 0.14, 2.24, z]], 0.035, D); }
        mesh(h, planBody(RR(-2.95, 2.95, -5.22, -0.75, 0.12), 2.55, 0.06), Y, [0, 0.32, 0]);
        for (const s of [-1, 1]) { for (const z of [-4.9, -3.75, -2.6, -1.45]) box(h, [0.02, 2.3, 0.025], [s * 2.955, 1.6, z], K, false); louver(h, s * 2.955, 1.95, -4.32, 0.95, 1.1, 9); louver(h, s * 2.955, 1.95, -3.17, 0.95, 1.1, 9); for (const z of [-3.9, -2.75, -1.6]) rbox(h, [0.05, 0.22, 0.07], [s * 2.975, 1.2, z], D, 0.015, false); box(h, [0.015, 0.16, 4.1], [s * 2.957, 0.75, -3.0], C, false); }
        // tomdagi yo'lak, panjara, chiqarish quvurlari, sovitgich qopqog'i
        const T = 2.89; deck(h, -2.85, 2.85, -5.1, -0.85, T);
        rbox(h, [2.3, 0.42, 2.0], [-0.7, T + 0.2, -3.9], C, 0.08); for (let k = 0; k < 12; k++) box(h, [0.05, 0.03, 1.7], [-1.68 + k * 0.178, T + 0.425, -3.9], K, false);
        rbox(h, [1.3, 0.3, 1.3], [1.5, T + 0.15, -4.2], C, 0.06); cyl(h, 0.5, 0.5, 0.06, [1.5, T + 0.32, -4.2], K, [0, 0, 0], 30, false);
        for (const x of [-1.1, -0.3]) { cyl(h, 0.2, 0.22, 0.9, [x, T + 0.8, -4.2], D, [0, 0, 0], 22); cyl(h, 0.13, 0.13, 0.6, [x, T + 1.45, -4.2], MAT.steel, [0, 0, 0], 18); hose(h, [[x, T + 1.7, -4.2], [x, T + 1.85, -4.23], [x, T + 1.95, -4.4]], 0.12, D, true); }
        for (const x of [0.55, 1.05]) { cyl(h, 0.21, 0.21, 0.62, [x, T + 0.4, -1.7], K, [0, 0, 0], 22); cyl(h, 0.27, 0.27, 0.1, [x, T + 0.75, -1.7], D, [0, 0, 0], 22, false); }
        guard(h, [[2.8, T, -0.9], [2.8, T, -2.3], [2.8, T, -3.7], [2.8, T, -5.05], [1.0, T, -5.05], [-1.0, T, -5.05], [-2.8, T, -5.05], [-2.8, T, -3.7], [-2.8, T, -2.3], [-2.8, T, -0.9]], 1.05, MAT.yellowDark, 0.028);
        // o'ng old: bak, gidravlika baki, zinapoya
        rbox(h, [1.55, 1.75, 2.5], [-2.1, 1.2, 0.95], Y, 0.1); box(h, [0.02, 1.4, 0.02], [-2.885, 1.2, 0.9], K, false); deck(h, -2.85, -1.36, -0.35, 2.2, 2.1); cyl(h, 0.13, 0.13, 0.12, [-2.1, 2.18, 0.2], K, [0, 0, 0], 18, false);
        cabHide(h, () => { guard(h, [[-1.42, 2.1, 2.15], [-2.8, 2.1, 2.15], [-2.8, 2.1, 0.9], [-2.8, 2.1, -0.35]], 1.0, MAT.yellowDark, 0.026); }); ladder(h, [-2.1, 2.12, -0.42], [-2.1, 2.95, -0.7], 0.5, 4, MAT.yellowDark); lamp(h, MAT.lamp, [0.3, 0.16, 0.03], [-2.5, 1.75, 2.215]); lamp(h, MAT.lamp, [0.3, 0.16, 0.03], [-1.7, 1.75, 2.215]);
        // kabina tagi (shkaf), old yo'lak va yon narvon
        const F = 1.95; rbox(h, [1.72, F - 0.34, 2.5], [2.05, (F + 0.3) / 2, 0.85], Y, 0.08); for (const z of [0.0, 0.85, 1.7]) { box(h, [0.02, 1.2, 0.7], [2.915, 1.15, z], MAT.yellowDark, false); rbox(h, [0.04, 0.14, 0.06], [2.93, 1.15, z + 0.26], D, 0.012, false); }
        deck(h, 1.15, 3.55, 2.12, 2.75, F); deck(h, 2.98, 3.6, -0.75, 2.12, F); box(h, [0.1, 0.12, 3.3], [3.55, F - 0.08, 1.0], C); for (const z of [-0.4, 1.0, 2.5]) { const q = box(h, [0.8, 0.09, 0.09], [3.18, F - 0.35, z], C, false); q.rotation.z = 0.75; }
        cutParts(h, () => { guard(h, [[1.2, F, 2.72], [2.3, F, 2.72], [3.55, F, 2.72], [3.55, F, 1.4], [3.55, F, 0.1]], 1.05, MAT.yellowDark, 0.028); }); { const n = h.children.length; guard(h, [[3.55, F, 1.4], [3.55, F, 0.75], [3.55, F, 0.1]], 1.05, MAT.yellowDark, 0.028); for (let i = n; i < h.children.length; i++) h.children[i].userData.keep = h.children[i].userData.nocab = true; }
        cabHide(h, () => { ladder(h, [3.3, -1.15, -0.78], [3.3, F, -0.78], 0.5, 11, MAT.yellowDark); for (const s of [-0.27, 0.27]) pipe(h, [[3.3 + s, F, -0.78], [3.3 + s, F + 0.95, -0.78], [3.3 + s, F + 0.95, -0.45], [3.3 + s, F, -0.45]], 0.024, MAT.yellowDark, true); ladder(h, [2.5, F, -0.62], [2.5, T, -0.78], 0.5, 5, MAT.yellowDark); });
        // kabina: baland, tosh to'siqli, bo'sh
        shellCab(h, { x0: 1.32, x1: 2.88, side: [[-0.45, F], [-0.45, F + 2.05], [1.75, F + 2.05], [2.02, F + 1.1], [2.02, F + 0.45], [1.95, F]], windows: [[[-0.3, F + 0.95], [-0.3, F + 1.9], [0.35, F + 1.9], [0.35, F + 0.95]], [[0.48, F + 0.45], [0.48, F + 1.9], [1.68, F + 1.9], [1.91, F + 1.08], [1.91, F + 0.45]]], front: [[1.78, F + 2.04], [2.04, F + 1.1], [2.04, F + 0.42]], rear: [-0.43, F, F + 2.0, F + 0.95], roof: [-0.55, 1.95, F + 2.13, 0.15, 0.16], body: Y });
        box(h, [1.56, 0.4, 0.05], [2.1, F + 0.2, 1.99], Y, false);
        cutParts(h, () => { for (let k = 0; k < 6; k++) pipe(h, [[1.42 + k * 0.27, F + 2.0, 2.0], [1.42 + k * 0.27, F + 1.25, 2.16]], 0.016, K); pipe(h, [[1.38, F + 1.25, 2.16], [2.82, F + 1.25, 2.16]], 0.022, K); pipe(h, [[1.38, F + 2.0, 2.0], [2.82, F + 2.0, 2.0]], 0.022, K); });          // oldingi himoya panjarasi olib tashlandi: ko'rinish ochiq
        rbox(h, [0.9, 0.24, 0.8], [2.1, F + 2.32, 0.1], MAT.white, 0.05); for (const x of [1.5, 1.9, 2.3, 2.7]) { rbox(h, [0.28, 0.16, 0.12], [x, F + 2.3, 1.85], K, 0.03, false); lamp(h, MAT.lamp, [0.23, 0.12, 0.02], [x, F + 2.3, 1.92]); } cyl(h, 0.08, 0.1, 0.2, [2.7, F + 2.32, -0.3], MAT.amber, [0, 0, 0], 14, false);
        for (const x of [1.18, 3.62]) { const mir = () => { pipe(h, [[x, F + 0.05, 2.7], [x, F + 1.75, 2.7]], 0.02, K); rbox(h, [0.3, 0.44, 0.06], [x, F + 1.6, 2.72], MAT.plastic, 0.03, false); box(h, [0.26, 0.39, 0.012], [x, F + 1.6, 2.672], MAT.mirror, false); }; x < 2 ? cabHide(h, mir) : mir(); }   // o'ng ko'zgu cho'michni to'sadi: ichkaridan ko'rinmaydi
        const ck = this.ck = opInterior(h, 2.1, F + 0.03, 0.5, { hw: 0.62, zf: 1.35, h: 1.9, tracks: true, ozf: 0.9 }); ck.wipers = [{ arm: wiper(h, [1.65, F + 0.55, 2.08], 0.95, 0), rest: -1.5, dir: 1, sweep: 1.5 }]; ck.wst = { ph: 0 };
      } });
    this.rearZ = 7; this.rearY = 2.6; this.pull = 90; this.boomA = 0.75;
    // strelaga xizmat yo'lagi va qo'shimcha chiroqlar
    const b = this.boom; for (const s of [-1, 1]) { rbox(b, [0.08, 0.2, 0.2], [s * 0.33, 0.62, 3.3], K, 0.02, false); lamp(b, MAT.lamp, [0.06, 0.15, 0.02], [s * 0.33, 0.62, 3.41]); }
    this.applyArm();
  }
  cabView() { return { frame: this.houseG, pos: [2.1, 3.3, 1.0], pitch: -0.32 }; }
}

export class MiniExcavator extends Excavator {
  constructor() {
    super({ S: 0.5, cap: 0.14, mass: 3.6, spd: 0.8, trn: 1.35, rate: 1.3, armX: 0.86, dz: 0.55, paint: MAT.orange, exh: [[0.9, 1.4, -1.75]],
      base: { name: 'Mini ekskavator', icon: '🦎', camH: 1.7, camD: 8.5, cabCam: [0.1, 1.95, 0.3], circles: [{ z: 0, r: 1.15 }] },
      house(t, h, Y) {
        mesh(h, planBody(RR(-0.7, 0.7, -0.92, 0.6, 0.3), 0.09, 0.02), C, [0, 0, 0]);
        mesh(h, planBody(RR(-0.76, 0.76, -1.0, -0.42, 0.33), 0.5, 0.05), Y, [0, 0.08, 0]); mesh(h, planBody(RR(-0.72, 0.72, -0.96, -0.42, 0.3), 0.26, 0.05), C, [0, 0.58, 0]);
        rbox(h, [0.3, 0.42, 0.95], [-0.57, 0.3, 0.02], Y, 0.06); box(h, [0.01, 0.3, 0.6], [-0.723, 0.32, 0.0], MAT.orange, false); for (let k = 0; k < 6; k++) box(h, [0.5, 0.014, 0.01], [0, 0.66 + k * 0.03, -0.965], K, false);
        for (const s of [-1, 1]) lamp(h, MAT.redLamp, [0.12, 0.05, 0.015], [s * 0.42, 0.45, -1.003]);
        cyl(h, 0.032, 0.032, 0.2, [0.45, 0.93, -0.85], D, [0, 0, 0], 12); cyl(h, 0.04, 0.04, 0.05, [-0.57, 0.53, 0.3], K, [0, 0, 0], 12, false);
        // strela burilish ustuni
        rbox(h, [0.5, 0.2, 0.34], [-0.075, 0.12, 0.68], C, 0.05); for (const y of [0.03, 0.22]) cyl(h, 0.13, 0.13, 0.05, [-0.075, y, 0.84], D, [0, 0, 0], 20, false);
        const F = 0.12; shellCab(h, { x0: -0.4, x1: 0.62, side: [[-0.5, F], [-0.5, F + 1.62], [0.4, F + 1.62], [0.58, F + 0.95], [0.6, F + 0.4], [0.56, F]], windows: [[[-0.42, F + 0.82], [-0.42, F + 1.53], [-0.12, F + 1.53], [-0.12, F + 0.82]], [[-0.04, F + 0.4], [-0.04, F + 1.53], [0.35, F + 1.53], [0.5, F + 0.95], [0.51, F + 0.4]]], front: [[0.43, F + 1.61], [0.6, F + 0.95], [0.61, F + 0.36]], rear: [-0.48, F, F + 1.58, F + 0.85], roof: [-0.56, 0.52, F + 1.68, 0.1, 0.06], body: Y });
        box(h, [1.0, 0.34, 0.03], [0.11, F + 0.18, 0.585], Y, false); for (const x of [-0.28, 0.5]) { rbox(h, [0.14, 0.08, 0.06], [x, F + 1.72, 0.52], K, 0.015, false); lamp(h, MAT.lamp, [0.11, 0.055, 0.012], [x, F + 1.72, 0.555]); } cyl(h, 0.045, 0.055, 0.1, [0.45, F + 1.78, -0.35], MAT.amber, [0, 0, 0], 12, false);
        pipe(h, [[0.63, F + 1.2, 0.45], [0.76, F + 1.2, 0.5]], 0.01, K); rbox(h, [0.12, 0.2, 0.035], [0.78, F + 1.14, 0.51], MAT.plastic, 0.015, false); box(h, [0.1, 0.17, 0.008], [0.78, F + 1.14, 0.488], MAT.mirror, false);
        const ck = this.ck = opInterior(h, 0.11, F + 0.02, -0.14, { hw: 0.45, zf: 0.72, h: 1.55, eye: 1.18, tracks: true, ozf: 0.55 }); ck.wipers = [{ arm: wiper(h, [-0.15, F + 0.42, 0.635], 0.5, 0), rest: -1.5, dir: 1, sweep: 1.4 }]; ck.wst = { ph: 0 };
      } });
    this.rearZ = 1.05; this.rearY = 0.8; this.pull = 5; this.blA = 0;
    // tekislash otvali (metrlarda): ishlaganda yerga tushib tayanch bo'ladi, yurganda ko'tariladi
    const m = new THREE.Group(); m.scale.setScalar(2); m.position.set(0, 0.62, 1.3); this.group.add(m); const bl = this.bl = new THREE.Group(); m.add(bl);
    for (const s of [-1, 1]) { const a = box(bl, [0.09, 0.1, 0.78], [s * 0.34, -0.05, 0.42], MAT.orange); a.rotation.x = 0.08; } mesh(bl, sideProfile([[0.78, -0.3], [0.74, -0.14], [0.78, 0.06], [0.82, 0.07], [0.79, -0.14], [0.84, -0.3]], 1.56, 0.005), MAT.orange); box(bl, [1.56, 0.06, 0.03], [0, -0.3, 0.82], MAT.steel, false); cyl(bl, 0.035, 0.035, 0.3, [0, 0.06, 0.4], MAT.chrome, [PI2, 0, 0], 12, false);
    this.applyArm();
  }
  tickX(dt) { const w = this.arm && Math.abs(this.spd) < 0.1 ? 1 : 0; this.wk = w ? 3 : Math.max(0, (this.wk || 0) - dt); if (Math.abs(this.spd) > 0.15) this.wk = 0; this.blA = lerp(this.blA, this.wk > 0 ? 1 : 0, 1 - Math.exp(-3 * dt)); this.bl.rotation.x = lerp(-0.24, 0.02, clamp(this.blA, 0, 1)); }
  cabView() { return { frame: this.houseG, pos: [0.11, 1.32, 0.02], pitch: -0.34 }; }
}
