/* Yangi texnika: Frontal yuklagich (sharnirli rama, katta cho'mich), Traktor (dala, tortish), Avtopogruzchik (vilkali yuklagich) */
import { stickLever, CK } from './cabin.js';
import { THREE, MAT, clamp, lerp, box, rbox, cyl, mesh, sideProfile, makeWheel, Hyd } from './core.js';
import { terrainH, baseH, SandField } from './world.js';
import { puff, COL } from './fx.js';
import { Vehicle, driveWheeled, opCab, opInterior, planBody, BedAPI, densOf, anchor, lamp, fender, runWipers, SAND_DENS } from './vehicles.js';
import { withClods, heavyWheel, shellCab, hose, pipe, arch, hazard, curve, roundPlan, guard, ladder } from './parts.js';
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

const strut3 = (g, a, b, r) => pipe(g, [a, b], r, MAT.steelDark, true);

/* ======================= FRONTAL YUKLAGICH ======================= */
export class WheelLoader extends Vehicle {
  constructor() {
    super({ name: 'Frontal yuklagich', icon: '🪣', halfL: 2.0, halfW: 1.5, camH: 4.2, camD: 19,
      circles: [{ z: 3.0, r: 1.7 }, { z: 0.6, r: 1.6 }, { z: -2.2, r: 1.6 }],
      markPts: [{ x: 1.45, z: 1.9, w: 0.75 }, { x: -1.45, z: 1.9, w: 0.75 }, { x: 1.45, z: -2.0, w: 0.75 }, { x: -1.45, z: -2.0, w: 0.75 }] });
    this.massT = 32; this.pull = 34; this.load = 0; this.cap = 2.6; this.lift = -0.42; this.tilt = 0.15; this.dTilt = 0; this.art = 0; this.shk = 0; this.shkN = 0; this.pen = 0; this._ts = 0; this._tt = 9;
    const g = this.group, Y = MAT.yellow, YD = MAT.yellowDark;
    this.blob(4.2, 8.5);
    // ---- orqa rama
    const K = MAT.chassis, SD = MAT.steelDark, PI2 = Math.PI / 2;
    mesh(g, sideProfile([[0.08, 0.95], [0.08, 1.75], [-0.5, 1.9], [-3.6, 1.7], [-3.6, 1.15], [-2.5, 0.85], [-0.6, 0.8]], 0.95, 0.04), K);
    cyl(g, 0.2, 0.2, 2.2, [0, 1.08, -2.0], K, [0, 0, PI2], 20); mesh(g, new THREE.SphereGeometry(0.36, 20, 14), K, [0, 1.08, -2.0]);
    for (const y of [1.0, 1.72]) { cyl(g, 0.17, 0.17, 0.12, [0, y, 0.25], Y, [0, 0, 0], 20, false); cyl(g, 0.09, 0.09, 0.2, [0, y, 0.25], SD, [0, 0, 0], 14, false); }
    // dvigatel qopqog'i: orqaga qiya, qora yon tasma va havo tirqishlari
    mesh(g, sideProfile([[-1.64, 1.6], [-1.64, 2.96], [-2.5, 2.93], [-3.3, 2.78], [-3.72, 2.62], [-3.86, 2.3], [-3.94, 1.6]], 1.62, 0.07), Y);
    for (const sd of [-1, 1]) {
      mesh(g, sideProfile([[-1.68, 2.84], [-2.5, 2.81], [-3.0, 2.72], [-2.72, 2.42], [-1.68, 2.38]], 0.02, 0.004), MAT.black, [sd * 0.875, 0, 0]);
      mesh(g, sideProfile([[-3.14, 2.52], [-3.56, 2.44], [-3.66, 1.78], [-3.24, 1.72]], 0.03, 0.006), MAT.black, [sd * 0.872, 0, 0]);
      for (let k = 0; k < 6; k++) box(g, [0.02, 0.022, 0.38], [sd * 0.892, 1.84 + k * 0.11, -3.43 + k * 0.012], SD, false);
      box(g, [0.012, 0.75, 0.014], [sd * 0.882, 2.0, -2.62], MAT.black, false); rbox(g, [0.02, 0.06, 0.16], [sd * 0.885, 2.2, -2.45], SD, 0.008, false);
    }
    rbox(g, [1.0, 0.05, 1.3], [0, 2.97, -2.3], SD, 0.015, false).rotation.x = -0.07;
    for (let k = 0; k < 8; k++) box(g, [0.05, 0.03, 0.5], [-0.42 + k * 0.12, 2.83, -3.25], MAT.black, false).rotation.x = -0.18;
    cyl(g, 0.16, 0.18, 0.2, [0.28, 3.06, -1.95], SD, [0, 0, 0], 20); cyl(g, 0.21, 0.21, 0.09, [0.28, 3.2, -1.95], MAT.black, [0, 0, 0], 22); cyl(g, 0.12, 0.21, 0.05, [0.28, 3.27, -1.95], MAT.black, [0, 0, 0], 22, false);
    cyl(g, 0.12, 0.12, 0.08, [-0.25, 3.02, -1.9], SD, [0, 0, 0], 16, false);
    cyl(g, 0.1, 0.12, 0.14, [-0.22, 3.0, -2.55], SD, [0, 0, 0], 16, false); hose(g, [[-0.22, 3.0, -2.55], [-0.22, 3.35, -2.55], [-0.22, 3.52, -2.59], [-0.22, 3.68, -2.72]], 0.075, SD, true); this.exhaust = anchor(g, [-0.22, 3.75, -2.78]);
    // orqa panjara va qarshi og'irlik
    const gr = new THREE.Group(); gr.position.set(0, 2.08, -3.96); gr.rotation.x = 0.1; g.add(gr);
    rbox(gr, [1.4, 0.98, 0.08], [0, 0, 0], SD, 0.04); for (let k = 0; k < 7; k++) { const l = box(gr, [1.18, 0.05, 0.05], [0, -0.38 + k * 0.1, -0.05], MAT.black, false); l.rotation.x = -0.4; }
    for (const sd of [-1, 1]) lamp(gr, MAT.lamp, [0.2, 0.1, 0.03], [sd * 0.46, 0.38, -0.05]);
    freeze(gr);
    mesh(g, planBody([[-1.36, -3.5], [-1.36, -3.95], [-1.18, -4.2], [1.18, -4.2], [1.36, -3.95], [1.36, -3.5]], 0.42, 0.05), Y, [0, 1.16, 0]);
    rbox(g, [1.5, 0.2, 0.5], [0, 1.08, -3.85], Y, 0.05); rbox(g, [0.34, 0.09, 0.05], [0, 1.38, -4.25], SD, 0.015, false);
    for (const sd of [-1, 1]) { rbox(g, [0.34, 0.17, 0.05], [sd * 1.05, 1.44, -4.19], MAT.black, 0.02, false); lamp(g, MAT.redLamp, [0.16, 0.12, 0.03], [sd * 0.98, 1.44, -4.23]); lamp(g, MAT.amber, [0.1, 0.12, 0.03], [sd * 1.13, 1.44, -4.23]);
      pipe(g, [[sd * 1.3, 1.16, -3.55], [sd * 1.3, 0.86, -3.55], [sd * 1.3, 0.86, -3.9], [sd * 1.3, 1.16, -3.9]], 0.02, MAT.black); }
    // orqa qanotlar, supa, narvon, tutqichlar
    for (const sd of [-1, 1]) {
      mesh(g, sideProfile([[-0.7, 1.72], [-0.92, 1.95], [-1.3, 2.3], [-2.75, 2.32], [-3.1, 2.05], [-3.04, 1.98], [-2.7, 2.22], [-1.36, 2.21], [-1.0, 1.86], [-0.76, 1.66]], 0.86, 0.02), Y, [sd * 1.31, 0, 0]);
      mesh(g, sideProfile([[-1.0, 1.7], [-1.35, 2.2], [-2.8, 2.22], [-3.3, 1.7]], 0.05, 0.01), Y, [sd * 0.9, 0, 0]);
      rbox(g, [0.72, 0.07, 0.95], [sd * 1.1, 1.95, -0.62], K, 0.02); for (let k = 0; k < 5; k++) box(g, [0.62, 0.012, 0.03], [sd * 1.1, 1.99, -0.98 + k * 0.18], SD, false);
      rbox(g, [0.5, 0.7, 0.75], [sd * 0.74, 1.5, -0.6], K, 0.06);
      for (const z of [-0.92, -0.42]) pipe(g, [[sd * 1.44, 1.95, z], [sd * 1.5, 0.52, z]], 0.026, MAT.black, true);
      for (let k = 0; k < 4; k++) box(g, [0.13, 0.03, 0.5], [sd * (1.49 - k * 0.015), 0.6 + k * 0.36, -0.67], SD, false);
      pipe(g, [[sd * 1.42, 1.98, -0.98], [sd * 1.42, 3.0, -1.05], [sd * 1.42, 3.0, -1.62], [sd * 1.42, 2.3, -1.62]], 0.024, MAT.black, true); pipe(g, [[sd * 1.42, 2.62, -1.02], [sd * 1.42, 2.62, -1.62]], 0.018);
      pipe(g, [[sd * 0.8, 2.35, -0.08], [sd * 0.86, 2.4, 0.02], [sd * 0.86, 3.2, -0.05], [sd * 0.8, 3.25, -0.16]], 0.016);
      // ko'zgular
      pipe(g, [[sd * 0.76, 3.8, -0.34], [sd * 1.06, 3.74, -0.1], [sd * 1.06, 3.3, -0.1]], 0.016); rbox(g, [0.2, 0.4, 0.07], [sd * 1.06, 3.44, -0.06], MAT.plastic, 0.03); box(g, [0.165, 0.35, 0.01], [sd * 1.06, 3.44, -0.1], MAT.mirror, false);
    }
    // ---- kabina: pastki qismi to'q, oynasi oldinga qiya, tomi sariq
    shellCab(g, { x0: -0.74, x1: 0.74, side: [[-1.6, 1.92], [-1.6, 3.9], [-0.34, 3.9], [-0.03, 2.8], [-0.12, 1.92]],
      windows: [[[-1.5, 2.78], [-1.5, 3.8], [-1.14, 3.8], [-1.14, 2.78]], [[-1.04, 2.36], [-1.04, 3.8], [-0.42, 3.8], [-0.14, 2.8], [-0.18, 2.36]]],
      front: [[-0.31, 3.88], [0.0, 2.8], [-0.05, 2.4]], rear: [-1.58, 1.92, 3.86, 2.98], roof: [-1.72, -0.18, 3.95, 0.12, 0.14] });
    rbox(g, [1.1, 0.06, 1.05], [0, 4.02, -0.95], Y, 0.03, false); box(g, [1.46, 0.48, 0.05], [0, 2.15, -0.09], MAT.plastic, false);
    for (const sd of [-1, 1]) {
      box(g, [0.012, 1.8, 0.016], [sd * 0.758, 2.9, -1.09], MAT.black, false); rbox(g, [0.03, 0.05, 0.16], [sd * 0.765, 2.5, -0.94], MAT.chrome, 0.01, false);
      rbox(g, [0.24, 0.14, 0.08], [sd * 0.55, 3.93, -0.14], MAT.black, 0.02, false); lamp(g, MAT.lamp, [0.19, 0.1, 0.02], [sd * 0.55, 3.93, -0.095]); lamp(g, MAT.lamp, [0.18, 0.1, 0.03], [sd * 0.55, 3.93, -1.74]);
    }
    cyl(g, 0.06, 0.08, 0.14, [0.45, 4.1, -1.35], MAT.amber, [0, 0, 0], 12, false);
    this.ck = opInterior(g, 0, 1.95, -0.98, { hw: 0.68, zf: 0.9, h: 1.9, eye: 1.3, ozf: 0.6, wheel: { y: 0.8, z: 0.46, r: 0.2, knob: true, cz: 0.74, cy: 0.83, max: 40 }, mon: [-0.46, 0.92, 0.62], mw: 0.23, stem: 0.3 });
    this.ck.map = (i, k) => { const j = this.ck; j.jr.rotation.x = lerp(j.jr.rotation.x, -(i.boom || 0) * 0.36, k); j.jr.rotation.z = lerp(j.jr.rotation.z, (i.bucket || 0) * 0.36, k); j.jl.rotation.x = lerp(j.jl.rotation.x, (i.y || 0) * 0.3, k); };
    this.wipers = [{ arm: wiper(g, [0.0, 2.5, 0.0], 0.8, 0), rest: 1.45, dir: -1, sweep: 2.4 }]; this.wst = { ph: 0 };
    freeze(g);
    // ---- old rama (sharnir atrofida buriladi)
    const fr = this.fr = new THREE.Group(); fr.position.set(0, 0, 0.25); g.add(fr);
    mesh(fr, sideProfile([[0.02, 0.9], [0.02, 1.8], [0.3, 2.1], [1.0, 2.1], [1.15, 1.6], [1.1, 0.85]], 0.8, 0.04), Y);
    for (const sd of [-1, 1]) {
      mesh(fr, sideProfile([[0.9, 0.85], [0.9, 1.75], [1.4, 1.65], [2.0, 1.3], [2.0, 0.85]], 0.13, 0.02), Y, [sd * 0.36, 0, 0]);
      for (const x of [0.44, 0.76]) mesh(fr, sideProfile([[0.18, 1.5], [0.22, 2.4], [0.34, 2.98], [0.74, 2.98], [0.86, 2.6], [1.0, 1.5]], 0.07, 0.015), Y, [sd * x, 0, 0]);   // minora plitalari
      cyl(fr, 0.15, 0.15, 0.48, [sd * 0.6, 2.75, 0.55], SD, [0, 0, PI2], 20); cyl(fr, 0.1, 0.1, 0.5, [sd * 0.6, 1.25, 0.72], SD, [0, 0, PI2], 14, false); rbox(fr, [0.44, 0.4, 0.5], [sd * 0.6, 1.22, 0.62], Y, 0.05);
      // qanot, chiroq ustuni
      mesh(fr, sideProfile([[0.5, 1.9], [0.86, 2.28], [2.15, 2.32], [2.5, 2.12], [2.46, 2.04], [2.1, 2.22], [0.9, 2.18], [0.57, 1.84]], 0.82, 0.02), Y, [sd * 1.36, 0, 0]);
      rbox(fr, [0.3, 0.12, 0.3], [sd * 0.92, 2.2, 0.98], Y, 0.02);
      pipe(fr, [[sd * 1.0, 2.25, 1.0], [sd * 1.18, 2.62, 1.0]], 0.035, MAT.black, true); rbox(fr, [0.36, 0.2, 0.14], [sd * 1.24, 2.72, 1.0], MAT.black, 0.03); lamp(fr, MAT.lamp, [0.19, 0.14, 0.02], [sd * 1.18, 2.72, 1.08]); lamp(fr, MAT.amber, [0.09, 0.14, 0.02], [sd * 1.35, 2.72, 1.08]);
      lamp(fr, MAT.redLamp, [0.02, 0.08, 0.16], [sd * 0.42, 1.05, 0.3]);
      // burish silindrlari
      cyl(fr, 0.075, 0.075, 0.5, [sd * 0.5, 1.3, 0.12], SD, [PI2, 0, 0], 14); cyl(fr, 0.04, 0.04, 0.4, [sd * 0.5, 1.3, -0.24], MAT.chrome, [PI2, 0, 0], 10, false);
    }
    rbox(fr, [0.8, 0.34, 0.3], [0, 2.72, 0.36], Y, 0.04); for (const x of [-0.13, 0.13]) mesh(fr, sideProfile([[0.4, 2.6], [0.4, 3.02], [0.62, 3.16], [0.84, 3.06], [0.8, 2.6]], 0.06, 0.012), Y, [x, 0, 0]);
    cyl(fr, 0.08, 0.08, 0.36, [0, 3.0, 0.66], SD, [0, 0, PI2], 14, false);
    cyl(fr, 0.2, 0.2, 2.2, [0, 1.08, 1.65], K, [0, 0, PI2], 20); mesh(fr, new THREE.SphereGeometry(0.34, 20, 14), K, [0, 1.08, 1.65]);
    freeze(fr);
    // ---- strela: ikki egri yon to'sin, ko'ndalang quvur
    const arm = this.armG = new THREE.Group(); arm.position.set(0, 2.75, 0.55); fr.add(arm);
    const crv = (pts, n = 24) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(v => [v.x, v.y]);
    const top = crv([[-0.2, 0.17], [0.7, 0.3], [1.5, 0.3], [2.15, 0.12], [2.75, -0.3], [3.3, -0.64]]), bot = crv([[3.32, -0.99], [2.95, -0.98], [2.4, -0.62], [1.75, -0.22], [1.0, -0.14], [0.3, -0.2], [-0.18, -0.18]]);
    for (const sd of [-1, 1]) {
      mesh(arm, sideProfile([[-0.27, 0], ...top, [3.42, -0.82], ...bot], 0.17, 0.02), Y, [sd * 0.6, 0, 0]);
      for (const [z, y, r] of [[1.5, -0.12, 0.17], [2.1, 0.03, 0.17], [3.25, -0.82, 0.18]]) { cyl(arm, r, r, 0.24, [sd * 0.6, y, z], Y, [0, 0, PI2], 22, false); cyl(arm, r * 0.55, r * 0.55, 0.3, [sd * 0.6, y, z], SD, [0, 0, PI2], 14, false); }
    }
    cyl(arm, 0.16, 0.16, 1.2, [0, 0.03, 2.1], Y, [0, 0, PI2], 22);
    for (const x of [-0.16, 0.16]) mesh(arm, sideProfile([[1.9, -0.05], [1.95, 0.2], [2.1, 0.26], [2.25, 0.2], [2.3, -0.05]], 0.06, 0.01), Y, [x, 0, 0]);
    freeze(arm);
    // Z-richag: tepasini silindr itaradi, pasti zveno orqali cho'michni qayiradi
    const bell = this.bell = new THREE.Group(); bell.position.set(0, 0.05, 2.1); arm.add(bell);
    mesh(bell, sideProfile([[-0.13, -0.75], [-0.2, 0.0], [-0.24, 0.78], [-0.12, 0.9], [0.04, 0.84], [0.2, 0.1], [0.12, -0.76], [0, -0.87]], 0.2, 0.03), Y);
    for (const [z, y] of [[0, 0], [0, -0.75], [-0.1, 0.76]]) cyl(bell, 0.075, 0.075, 0.34, [0, y, z], SD, [0, 0, PI2], 14, false);
    freeze(bell);
    this.link = [-0.15, 0.15].map(x => { const m = rbox(arm, [0.06, 0.16, 1], [x, 0, 0], Y, 0.02); m.userData.keep = true; return m; });
    // ---- cho'mich: yumaloq orqa devor, trapetsiya qalqon, tishlar
    const bk = this.bucket = new THREE.Group(); bk.position.set(0, -0.82, 3.25); arm.add(bk);
    const W = 3.1, prof = crv([[0.3, 1.12], [0.25, 0.7], [0.25, 0.2], [0.3, -0.12], [0.52, -0.34], [0.88, -0.38]], 18).concat([[1.48, -0.38]]);
    const inn = prof.map(([z, y], k) => { const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [z - (b[1] - a[1]) / l * 0.05, y + (b[0] - a[0]) / l * 0.05]; }).reverse();
    mesh(bk, sideProfile([...prof, ...inn], W, 0.004), Y);
    const seg = prof.slice(6, 17), rib = [...seg, ...seg.map(([z, y], k) => { const a = seg[Math.max(0, k - 1)], b = seg[Math.min(seg.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [z + (b[1] - a[1]) / l * 0.06, y - (b[0] - a[0]) / l * 0.06]; }).reverse()];
    for (const sd of [-1, 1]) {
      mesh(bk, sideProfile([...prof, [1.4, -0.2], [0.6, 1.08], [0.38, 1.16]], 0.06, 0.008), Y, [sd * W / 2, 0, 0]);
      mesh(bk, sideProfile([[1.5, -0.38], [1.42, -0.18], [1.12, 0.22], [1.0, 0.18], [1.2, -0.38]], 0.1, 0.008), Y, [sd * (W / 2 + 0.01), 0, 0]);
      for (const x of [0.46, 0.74]) mesh(bk, sideProfile([[-0.17, -0.02], [-0.08, 0.18], [0.24, 0.5], [0.24, 0.1], [0.28, -0.14], [0.02, -0.17]], 0.07, 0.012), Y, [sd * x, 0, 0]);
      mesh(bk, sideProfile([[-0.3, 0.44], [-0.28, 0.6], [-0.14, 0.64], [0.25, 0.86], [0.24, 0.25]], 0.06, 0.012), Y, [sd * 0.25, 0, 0]);
      cyl(bk, 0.1, 0.1, 0.42, [sd * 0.6, 0, 0], SD, [0, 0, PI2], 16, false);
      for (const x of [0.5, 1.15]) mesh(bk, sideProfile(rib, 0.07, 0.004), Y, [sd * x, 0, 0], [0, 0, 0], false);
    }
    cyl(bk, 0.07, 0.07, 0.6, [0, 0.5, -0.2], SD, [0, 0, PI2], 14, false);
    { const sh = new THREE.Shape(); [[-1.5, 0], [-1.05, 0.3], [1.05, 0.3], [1.5, 0]].forEach((p, k) => k ? sh.lineTo(...p) : sh.moveTo(...p)); const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }); mesh(bk, sg, Y, [0, 1.12, 0.27], [0.45, 0, 0]); }
    rbox(bk, [W, 0.08, 0.1], [0, 1.13, 0.3], Y, 0.02);
    box(bk, [W + 0.1, 0.05, 0.22], [0, -0.37, 1.5], MAT.steel);
    for (let k = 0; k < 8; k++) mesh(bk, sideProfile([[1.38, -0.3], [1.55, -0.3], [1.86, -0.39], [1.86, -0.42], [1.4, -0.42]], 0.13, 0.01), k % 7 ? MAT.steelDark : Y, [-W / 2 + 0.07 + k * (W - 0.14) / 7, 0, 0]);
    // cho'michdagi qum: o'rtasi do'ng, chetlari silliq tushadigan uyum (to'rtburchak emas)
    const hg = new THREE.PlaneGeometry(W - 0.14, 1.2, 60, 26); hg.rotateX(-Math.PI / 2);
    { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / ((W - 0.14) / 2), v = p.getZ(i) / 0.6;
      const ex = 1 - Math.pow(Math.abs(u), 5), ez = 1 - Math.pow(Math.abs(v), 2.2), back = 0.75 + 0.25 * (-v);
      const nz = 0.06 * Math.sin(u * 7.3 + v * 3.1) + 0.04 * Math.sin(u * 13.7 - v * 5.9) + 0.025 * Math.sin(u * 31 + v * 17) + 0.018 * Math.sin(u * 57 - v * 29);
      p.setY(i, Math.max(0, ex * ez * back + nz * ex * ez)); } hg.computeVertexNormals(); }
    this.content = mesh(bk, withClods(hg, 170, 5), MAT.sand, [0, -0.3, 0.88]); this.content.visible = false; this.content.userData.keep = true;
    freeze(bk);
    this.tip = anchor(bk, [0, -0.3, 1.3]);
    this.hyds = [
      new Hyd(fr, anchor(fr, [-0.6, 1.25, 0.72]), anchor(arm, [-0.6, -0.12, 1.5]), 0.12, 0.075, 0.72),
      new Hyd(fr, anchor(fr, [0.6, 1.25, 0.72]), anchor(arm, [0.6, -0.12, 1.5]), 0.12, 0.075, 0.72),
      new Hyd(fr, anchor(fr, [0, 3.0, 0.66]), anchor(bell, [0, 0.76, -0.1]), 0.13, 0.075, 0.62)
    ];
    // g'ildiraklar (katta karyer shinalari)
    for (const [x, z, st] of [[1.45, 1.9, 1], [-1.45, 1.9, 1], [1.45, -2.0, 0], [-1.45, -2.0, 0]]) {
      const wh = heavyWheel(1.08, 0.78, { side: Math.sign(x) }); this.addWheel(wh, x, 1.08, z, false); if (st) (this.front || (this.front = [])).push(wh);
    }
    this.applyArm();
  }
  applyArm() {
    this.armG.rotation.x = -this.lift; this.bucket.rotation.x = -this.tilt + (this.shk > 0 ? Math.sin(this.shk * 38) * 0.09 : 0);
    // to'rt zvenoli Z-richag: P — strela o'rtasi, Q — cho'mich qulog'i, J — richag pasti (PJ=0.75, JQ=0.85)
    const c = Math.cos(this.tilt), n = -Math.sin(this.tilt), qy = -0.82 + 0.5 * c + 0.2 * n, qz = 3.25 + 0.5 * n - 0.2 * c;
    const dz = qz - 2.1, dy = qy - 0.05, d = Math.hypot(dz, dy), k = (d * d - 0.16) / (2 * d), h = Math.sqrt(Math.max(0, 0.5625 - k * k));
    const jz = (dz * k + dy * h) / d, jy = (dy * k - dz * h) / d; this.bell.rotation.x = Math.atan2(-jz, -jy);
    for (const m of this.link) { const z0 = 2.1 + jz, y0 = 0.05 + jy; m.position.y = (y0 + qy) / 2; m.position.z = (z0 + qz) / 2; m.scale.z = Math.hypot(qz - z0, qy - y0) + 0.14; m.rotation.x = -Math.atan2(qy - y0, qz - z0); }
    this.fr.rotation.y = this.art;
    for (const w of this.front) { const bx = w.base.x, bz = w.base.z - 0.25, c = Math.cos(this.art), s = Math.sin(this.art); w.outer.position.x = bx * c + bz * s; w.outer.position.z = -bx * s + bz * c + 0.25; w.outer.rotation.y = this.art; }
  }
  cabView() { return { frame: this.group, pos: [0, 3.24, -1.04], pitch: -0.24 }; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const lr = this.load / this.cap;
    this.lastR = driveWheeled(this, dt, inp, { kw: 300, vmax: 10, drive: 1, mass: 32 + this.load * 1.6, wb: 3.2, tire: 2, mudLoad: 0.5, loadRatio: 0.3 + 0.3 * lr, canDrive: true });
    this.art = lerp(this.art, this.steer * 1.25, 1 - Math.exp(-8 * dt));
    this.place(dt);
    const old = [this.lift, this.tilt]; this.arm = 0; this.dTilt = 0;
    if (inp) {
      const bo = inp.boom || 0, S = this.sv || (this.sv = {}), dl = this.servo('l', bo * 0.42 * (bo > 0 ? 1 - 0.32 * lr : 1), dt, 5 / (1 + 0.5 * lr), 7), dk = this.servo('t', (inp.bucket || 0) * 0.85, dt, 8, 11);
      this.kick(0, -(dl * 0.38 + dk * 0.08) * (1 + 1.3 * lr)); const l1 = this.lift + S.l * dt, t1 = this.tilt + S.t * dt; this.lift = clamp(l1, -0.52, 0.95); this.tilt = clamp(t1, -1.05, 0.75);
      if (l1 !== this.lift) { this.kick(0, S.l * 0.3 * (1 + lr)); S.l = 0; } if (t1 !== this.tilt) { if (Math.abs(S.t) > 0.3 && this.onStop) this.onStop(); this.kick(0, S.t * 0.05 * (1 + lr)); S.t = 0; }
      this.armOn = (inp.boom || inp.bucket) ? 1 : 0;
      // silkitish: tugma bilan yoki cho'michni tez oldinga-orqaga o'ynatib
      if (inp.dumpUp && this.shk <= 0) { this.shk = 0.7; this.shkN += 4; } const sg = Math.sign(inp.bucket || 0); this._tt += dt; if (sg && sg !== this._ts) { if (this._ts && this._tt < 0.6) this.shkN++; this._ts = sg; this._tt = 0; }
    } else this.armOn = 0;
    this.shk = Math.max(0, this.shk - dt); if (this.shk > 0) this.armOn = 1;
    this.applyArm(); this.group.updateMatrixWorld(true); this.tip.getWorldPosition(tA);
    let it = 0;
    while (tA.y < baseH(tA.x, tA.z) - 0.25 && it++ < 30 && this.lift < 0.95) { this.lift += 0.01; this.applyArm(); this.group.updateMatrixWorld(true); this.tip.getWorldPosition(tA); }
    // strela pastga bosilsa — oldi ko'tariladi; yuk oldinga og'diradi
    if (this.rk) { const T = this.rk.T, pr = inp && inp.boom < 0 && it > 0 ? 0.075 : 0; T[1] = lerp(T[1], pr - 0.013 * lr * (1 + Math.max(0, this.lift)), 1 - Math.exp(-6 * dt)); T[0] = -0.03 * lr; }
    this.dTilt = this.tilt - old[1];
    this.arm = this.armOn;
    smoke(this, this.armOn ? 1.5 : 1);
  }
  updateVisual() {
    for (const h of this.hyds) h.update(); runWipers(this.wipers, this.wst, this._dt || 1 / 60, 2.2);
    this.content.visible = this.load > 0.03;
    const k = this.load / this.cap; this.content.scale.set(0.9 + 0.1 * k, 0.15 + 1.05 * k, 0.75 + 0.25 * k); this.content.position.y = -0.34 + 0.24 * k;
  }
}

/* ======================= TRAKTOR ======================= */
export class Tractor extends Vehicle {
  constructor() {
    super({ name: 'Traktor', icon: '🌾', halfL: 1.4, halfW: 0.95, camH: 2.4, camD: 11,
      circles: [{ z: 1.25, r: 0.85 }, { z: -0.75, r: 1.1 }],
      markPts: [{ x: 0.88, z: -0.9, w: 0.45 }, { x: -0.88, z: -0.9, w: 0.45 }, { x: 0.72, z: 1.4, w: 0.25 }, { x: -0.72, z: 1.4, w: 0.25 }] });
    this.massT = 4.5; this.pull = 26; this.lift = 1; this.imp = null; this.extraT = 0; this.drag = 0;
    const g = this.group, B = MAT.blue;
    this.blob(2.2, 3.6);
    const K = MAT.black, SD = MAT.steelDark, PI2 = Math.PI / 2;
    mesh(g, sideProfile([[-1.3, 0.6], [-1.3, 1.0], [0.2, 1.05], [1.75, 0.95], [1.75, 0.62], [0.2, 0.5]], 0.46, 0.04), MAT.chassis);
    // kapot: oldga qiya, yumaloq burun
    mesh(g, sideProfile([[0.0, 1.14], [0.0, 1.78], [0.7, 1.75], ...curve([[1.3, 1.66], [1.72, 1.5], [1.86, 1.28], [1.86, 1.05]], 12), [1.8, 1.0]], 0.76, 0.07), B);
    for (const sd of [-1, 1]) {
      mesh(g, sideProfile([[0.25, 1.2], [0.25, 1.52], [1.25, 1.46], [1.45, 1.2]], 0.02, 0.004), K, [sd * 0.383, 0, 0]); for (let i = 0; i < 9; i++) box(g, [0.016, 0.26, 0.025], [sd * 0.395, 1.34, 0.34 + i * 0.11], SD, false);
      mesh(g, sideProfile([[0.1, 1.62], [0.1, 1.68], [1.45, 1.54], [1.5, 1.48]], 0.012, 0.002), MAT.white, [sd * 0.386, 0, 0]);
      rbox(g, [0.2, 0.13, 0.05], [sd * 0.2, 1.36, 1.89], K, 0.03, false); lamp(g, MAT.lamp, [0.15, 0.085, 0.02], [sd * 0.2, 1.36, 1.915]);
      rbox(g, [0.26, 0.4, 0.62], [sd * 0.4, 0.9, -0.18], K, 0.06);                                             // bak
      for (let i = 0; i < 3; i++) box(g, [0.24, 0.03, 0.3], [sd * 0.72, 0.55 + i * 0.26, 0.02], SD, false); pipe(g, [[sd * 0.62, 0.52, 0.16], [sd * 0.62, 1.12, 0.12]], 0.02, K);
    }
    rbox(g, [0.6, 0.42, 0.05], [0, 1.08, 1.89], K, 0.03, false); for (let i = 0; i < 6; i++) box(g, [0.52, 0.02, 0.03], [0, 0.93 + i * 0.06, 1.915], SD, false);
    for (let i = 0; i < 5; i++) rbox(g, [0.1, 0.3, 0.26], [-0.24 + i * 0.12, 0.74, 1.98], SD, 0.025);                 // old yuk toshlari
    box(g, [0.5, 0.36, 0.95], [0, 0.95, 0.62], SD); for (let i = 0; i < 4; i++) cyl(g, 0.045, 0.045, 0.1, [0.28, 1.05, 0.3 + i * 0.2], MAT.steel, [0, 0, PI2], 10, false);
    cyl(g, 0.07, 0.07, 1.3, [0, 0.5, 1.4], SD, [0, 0, PI2], 12); mesh(g, new THREE.SphereGeometry(0.16, 16, 12), SD, [0, 0.5, 1.4]);
    // mo'ri: glushitel va egri uchi
    cyl(g, 0.05, 0.05, 0.5, [0.46, 1.7, 0.2], SD, [0, 0, 0], 12); cyl(g, 0.09, 0.09, 0.72, [0.46, 2.15, 0.2], MAT.chrome, [0, 0, 0], 18); hose(g, [[0.46, 2.5, 0.2], [0.46, 2.72, 0.2], [0.46, 2.86, 0.14]], 0.05, SD, true);
    this.exhaust = anchor(g, [0.46, 2.92, 0.1]);
    // kabina: keng oynali
    shellCab(g, { x0: -0.66, x1: 0.66, side: [[-1.4, 1.02], [-1.46, 2.56], [-0.16, 2.56], [0.06, 1.75], [-0.02, 1.02]],
      windows: [[[-1.34, 1.72], [-1.36, 2.48], [-0.98, 2.48], [-0.98, 1.72]], [[-0.9, 1.2], [-0.9, 2.48], [-0.22, 2.48], [-0.02, 1.74], [-0.08, 1.2]]],
      front: [[-0.13, 2.54], [0.09, 1.76], [0.03, 1.3]], rear: [-1.4, 1.02, 2.52, 1.62], roof: [-1.56, 0.0, 2.62, 0.14, 0.12], body: B });
    for (const sd of [-1, 1]) {
      rbox(g, [0.16, 0.09, 0.07], [sd * 0.5, 2.63, 0.02], K, 0.02, false); lamp(g, MAT.lamp, [0.12, 0.065, 0.02], [sd * 0.5, 2.63, 0.06]); lamp(g, MAT.lamp, [0.12, 0.065, 0.02], [sd * 0.5, 2.63, -1.59]);
      pipe(g, [[sd * 0.66, 2.4, -0.1], [sd * 0.92, 2.38, 0.0], [sd * 0.92, 2.1, 0.0]], 0.013); rbox(g, [0.17, 0.28, 0.05], [sd * 0.92, 2.12, 0.02], MAT.plastic, 0.02, false); box(g, [0.14, 0.24, 0.01], [sd * 0.92, 2.12, -0.01], MAT.mirror, false);
    }
    this.ck = opInterior(g, 0, 1.04, -0.82, { hw: 0.6, zf: 0.84, h: 1.48, eye: 1.2, ozf: 0.6, joy: 0, wheel: { y: 0.8, z: 0.44, r: 0.2, cz: 0.7, cy: 0.8, cw: 0.32, max: 50 }, mon: [-0.4, 0.74, 0.42], mw: 0.2, stem: 0.16 }); { const c = this.ck, p = c.cabs[0]; c.dumpK = 1; c.jr = stickLever(p, [-0.34, 0.5, 0.26], 0.13, CK.yel, 0.017); c.j2 = stickLever(p, [-0.3, 0.5, 0.3], 0.11, CK.org, 0.015); stickLever(p, [-0.38, 0.5, 0.31], 0.1, CK.grn, 0.015); c.map = (i, k) => { c.jr.rotation.x = lerp(c.jr.rotation.x, ((i.dumpDown ? 1 : 0) - (i.dumpUp ? 1 : 0)) * 0.4, k); c.j2.rotation.x = lerp(c.j2.rotation.x, (i.y || 0) * 0.35, k); }; }
    this.wipers = [{ arm: wiper(g, [0, 1.62, 0.1], 0.6, 0), rest: 1.45, dir: -1, sweep: 2.4 }]; this.wst = { ph: 0 };
    for (const sd of [-1, 1]) {
      arch(g, 0.98, 0.52, [sd * 0.92, 0.84, -0.9], B, 0.35, Math.PI - 0.2, 0.05); arch(g, 1.0, 0.05, [sd * 1.18, 0.84, -0.9], K, 0.35, Math.PI - 0.2, 0.09);
      arch(g, 0.6, 0.26, [sd * 0.78, 0.5, 1.4], B, 0.5, Math.PI - 0.15, 0.03);
      rbox(g, [0.22, 0.1, 0.05], [sd * 0.92, 1.42, -1.72], K, 0.02, false); lamp(g, MAT.redLamp, [0.1, 0.07, 0.02], [sd * 0.97, 1.42, -1.75]); lamp(g, MAT.amber, [0.07, 0.07, 0.02], [sd * 0.87, 1.42, -1.75]);
      // orqa osma mexanizm
    }
    rbox(g, [0.5, 0.5, 0.4], [0, 0.85, -1.4], SD, 0.06); box(g, [0.3, 0.16, 0.35], [0, 0.6, -1.5], SD); cyl(g, 0.05, 0.05, 0.14, [0, 0.6, -1.68], MAT.steel, [0, 0, 0], 12);
    this.hitch = anchor(g, [0, 0.6, -1.65]);
    cyl(g, 0.06, 0.08, 0.14, [-0.45, 2.75, -1.2], MAT.amber, [0, 0, 0], 10, false);
    freeze(g);
    // orqa osma: pastki tortqilar va ko'tarish richaglari gidravlika bilan harakatlanadi
    this.links = [-1, 1].map(sd => { const l = new THREE.Group(); l.position.set(sd * 0.3, 0.55, -1.25); g.add(l); strut3(l, [0, 0, 0], [sd * 0.08, 0, -0.72], 0.05); cyl(l, 0.06, 0.06, 0.1, [sd * 0.08, 0, -0.72], MAT.steel, [0, 0, PI2], 12, false); freeze(l); return l; });
    this.arms = [-1, 1].map(sd => { const l = new THREE.Group(); l.position.set(sd * 0.3, 1.12, -1.35); g.add(l); strut3(l, [0, 0, 0], [sd * 0.03, 0, -0.42], 0.045); freeze(l); return l; });
    this.rods = [0, 1].map(i => new Hyd(g, anchor(this.links[i], [0, 0, -0.45]), anchor(this.arms[i], [0, 0, -0.42]), 0.03, 0.02, 0.5)); this.setLift(1);
    for (const [x, z, r, w, st] of [[0.92, -0.9, 0.84, 0.44, 0], [-0.92, -0.9, 0.84, 0.44, 0], [0.78, 1.4, 0.5, 0.26, 1], [-0.78, 1.4, 0.5, 0.26, 1]]) {
      const wh = heavyWheel(r, w, { side: Math.sign(x), rimMat: MAT.yellow, nuts: 8 }); this.addWheel(wh, x, r, z, !!st);
    }
  }
  /** Osma: 0 — ish holatida, 1 — ko'tarilgan. pinY — ulash barmoqlari balandligi */
  setLift(k) { this.lift = k; const a = lerp(-0.1, 0.6, k); for (const l of this.links) l.rotation.x = a; for (const l of this.arms) l.rotation.x = lerp(-0.25, 0.75, k); this.pinY = 0.55 + Math.sin(a) * 0.72; this.pinZ = -1.25 - Math.cos(a) * 0.72; }
  cabView() { return { frame: this.group, pos: [0, 2.24, -0.86], pitch: -0.24 }; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    this.lastR = driveWheeled(this, dt, inp, { kw: 75, vmax: this.drag ? 2.6 : 9.5, drive: 1, mass: 4.5 + this.extraT, wb: 2.3, tire: 2.6, mudLoad: 0.35, loadRatio: 0.2, canDrive: true });
    if (inp && (inp.dumpUp || inp.dumpDown)) { this.setLift(clamp(this.lift + (inp.dumpUp ? 1 : -1) * dt * 0.9, 0, 1)); this.arm = 1; } else this.arm = 0;
    this.place(dt); smoke(this, this.drag ? 2.4 : 1.4);
  }
  updateVisual() { for (const h of this.rods) h.update(); runWipers(this.wipers, this.wst, this._dt || 1 / 60, 2.4); }
}

/* ======================= AVTOPOGRUZCHIK ======================= */
export class Forklift extends Vehicle {
  constructor() {
    super({ name: 'Avtopogruzchik', icon: '📦', halfL: 1.1, halfW: 0.75, camH: 2.3, camD: 10,
      circles: [{ z: 0.55, r: 0.8 }, { z: -0.8, r: 0.8 }],
      markPts: [{ x: 0.62, z: 0.7, w: 0.3 }, { x: -0.62, z: 0.7, w: 0.3 }] });
    this.massT = 5; this.pull = 14; this.forkH = 0.12; this.forkV = 0; this.held = null; this.mt = 0; this.decel = 0;
    const g = this.group, O = MAT.yellow;
    this.blob(1.9, 3.4);
    const K = MAT.black, SD = MAT.steelDark, PI2 = Math.PI / 2;
    mesh(g, sideProfile([[-1.0, 0.32], [-1.0, 0.72], [0.2, 0.72], [0.3, 0.6], [0.62, 0.6], [0.78, 1.18], [0.96, 1.18], [0.98, 0.32]], 1.12, 0.03), MAT.chassis);
    mesh(g, sideProfile([[-1.1, 0.7], [-1.1, 1.2], [-0.2, 1.24], [-0.05, 1.05], [0.0, 0.7]], 1.16, 0.06), O);                               // dvigatel qopqog'i
    mesh(g, planBody(roundPlan(-0.6, 0.6, -1.6, -0.95, 0.32), 0.94, 0.07), O, [0, 0.36, 0]);   // qarshi og'irlik
    for (let i = 0; i < 6; i++) rbox(g, [0.5, 0.025, 0.03], [0, 0.72 + i * 0.06, -1.675], K, 0.008, false); hazard(g, 0.7, 0.09, [0, 0.5, -1.678], 6);
    for (const sd of [-1, 1]) {
      mesh(g, sideProfile([[-0.55, 0.4], [-0.55, 0.68], [0.28, 0.68], [0.28, 0.4]], 0.08, 0.02), O, [sd * 0.6, 0, 0]); rbox(g, [0.14, 0.03, 0.4], [sd * 0.62, 0.5, 0.08], SD, 0.01, false);   // zinapoya
      arch(g, 0.52, 0.32, [sd * 0.6, 0.44, 0.7], O, 0.1, Math.PI - 0.35, 0.045); box(g, [0.012, 0.36, 0.5], [sd * 0.586, 0.94, -0.6], K, false); for (let i = 0; i < 5; i++) box(g, [0.014, 0.02, 0.44], [sd * 0.592, 0.82 + i * 0.06, -0.6], SD, false);
      cyl(g, 0.055, 0.055, 0.03, [sd * 0.46, 1.06, -1.63], MAT.redLamp, [PI2, 0, 0], 14, false);
      // himoya tomi: qiya oldingi va orqa ustunlar
      pipe(g, [[sd * 0.55, 1.15, 0.86], [sd * 0.55, 2.68, 0.52]], 0.038, K, true); pipe(g, [[sd * 0.55, 1.2, -1.05], [sd * 0.55, 2.68, -0.86]], 0.038, K, true); pipe(g, [[sd * 0.55, 2.7, 0.54], [sd * 0.55, 2.7, -0.88]], 0.038, K, true);
      rbox(g, [0.17, 0.13, 0.09], [sd * 0.55, 2.3, 0.68], K, 0.03, false); cyl(g, 0.05, 0.05, 0.02, [sd * 0.55, 2.3, 0.73], MAT.lamp, [PI2, 0, 0], 16, false);
      pipe(g, [[sd * 0.55, 1.5, 0.78], [sd * 0.62, 1.55, 0.72], [sd * 0.62, 1.95, 0.64], [sd * 0.55, 2.0, 0.67]], 0.014);
    }
    for (const z of [0.54, -0.88]) pipe(g, [[-0.55, 2.7, z], [0.55, 2.7, z]], 0.038, K, true); for (let i = 0; i < 7; i++) box(g, [1.08, 0.05, 0.03], [0, 2.71, -0.7 + i * 0.18], K, false);
    // o'rindiq, rul, richaglar
    this.ck = opInterior(g, 0, 0.98, -0.52, { hw: 0.42, zf: 1.0, eye: 1.1, pods: 0, joy: 0, side: 0, over: 0, front: 0, pend: 0, pedY: -0.24, wheel: { y: 0.62, z: 0.78, r: 0.17, knob: true, cz: 1.12, cy: 0.56, cw: 0.26, max: 25, back: 0.5, pw: 0.16 }, mon: [0.3, 0.62, 1.1], mw: 0.17, stem: 0.08 }); { const c = this.ck, p = c.cabs[0]; const L = [0, 1, 2].map(q => stickLever(p, [-0.36 + q * 0.07, 0.44, 1.06], 0.16, [CK.red, CK.rub, CK.yel][q], 0.018)); c.map = (i, k) => { L[0].rotation.x = lerp(L[0].rotation.x, -(i.boom || 0) * 0.35, k); L[1].rotation.x = lerp(L[1].rotation.x, (i.bucket || 0) * 0.35, k); }; }
    mesh(g, sideProfile([[0.4, 0.62], [0.52, 1.4], [0.66, 1.42], [0.8, 1.1], [0.8, 0.62]], 0.84, 0.04), MAT.plastic);
    cyl(g, 0.06, 0.08, 0.12, [0.4, 2.8, -0.8], MAT.amber, [0, 0, 0], 12, false); hose(g, [[-0.48, 1.2, -1.2], [-0.5, 1.6, -1.12], [-0.5, 1.9, -1.1]], 0.035, SD, true);
    this.exhaust = anchor(g, [-0.5, 1.95, -1.1]);
    freeze(g);
    const mast = this.mast = new THREE.Group(); mast.position.set(0, 0.42, 1.0); g.add(mast); const mg = new THREE.Group(); mg.position.set(0, -0.42, -1.0); mast.add(mg);   // machta pastki o'qda egiladi
    // machta: tashqi ramka (shveller), zanjir va shlanglar
    for (const x of [-0.42, 0.42]) { box(mg, [0.05, 2.62, 0.17], [x * 1.1, 1.5, 1.08], SD); for (const z of [1.0, 1.16]) box(mg, [0.1, 2.62, 0.025], [x, 1.5, z], SD); }
    for (const y of [0.3, 1.65, 2.78]) rbox(mg, [1.0, 0.11, 0.06], [0, y, 0.98], SD, 0.02);
    freeze(mg);
    this.tiltH = [-1, 1].map(sd => new Hyd(g, anchor(g, [sd * 0.5, 0.74, 0.42]), anchor(mg, [sd * 0.5, 1.12, 0.96]), 0.055, 0.032, 0.6));
    const inner = this.inner = new THREE.Group(); inner.position.set(0, 0, 1.2); mg.add(inner);
    for (const x of [-0.32, 0.32]) { box(inner, [0.04, 2.6, 0.13], [x * 1.1, 1.45, 0], MAT.steel); for (const z of [-0.055, 0.055]) box(inner, [0.08, 2.6, 0.02], [x, 1.45, z], MAT.steel); }
    for (const y of [0.25, 2.72]) rbox(inner, [0.74, 0.1, 0.06], [0, y, -0.04], MAT.steel, 0.015);
    for (const x of [-0.14, 0.14]) { cyl(inner, 0.08, 0.08, 0.05, [x, 2.62, 0.02], SD, [0, 0, PI2], 18); box(inner, [0.03, 2.2, 0.012], [x, 1.5, 0.1], K, false); hose(inner, [[x * 1.5, 0.5, 0.06], [x * 1.5, 1.8, 0.08], [x * 1.5, 2.6, 0.05]], 0.012); }
    freeze(inner);
    const car = this.car = new THREE.Group(); car.position.set(0, 0.12, 1.32); mg.add(car);
    for (const y of [0.1, 0.52]) rbox(car, [1.08, 0.11, 0.07], [0, y, 0], SD, 0.015); for (const x of [-0.3, 0.3]) box(car, [0.08, 0.5, 0.06], [x, 0.3, -0.02], SD);
    for (let i = 0; i < 7; i++) box(car, [0.035, 0.74, 0.03], [-0.48 + i * 0.16, 0.94, -0.02], SD, false); for (const y of [0.6, 1.3]) rbox(car, [1.04, 0.05, 0.045], [0, y, -0.02], SD, 0.01, false);
    for (const x of [-0.32, 0.32]) mesh(car, sideProfile([[0.03, 0.56], [0.075, 0.56], [0.085, 0.05], [0.13, 0.022], [1.2, 0.0], [1.2, -0.012], [0.05, -0.03], [0.03, 0.0]], 0.13, 0.004), MAT.steel, [x, 0, 0]);
    freeze(car);
    this.forkPt = anchor(car, [0, 0.03, 0.7]);
    this.hyd = new Hyd(mg, anchor(mg, [0, 0.5, 1.02]), anchor(inner, [0, 2.6, -0.06]), 0.07, 0.045, 0.5);
    for (const [x, z, r, w, st] of [[0.62, 0.7, 0.42, 0.3, 0], [-0.62, 0.7, 0.42, 0.3, 0], [0.55, -1.0, 0.34, 0.24, 1], [-0.55, -1.0, 0.34, 0.24, 1]]) {
      const wh = heavyWheel(r, w, { side: Math.sign(x), rimMat: MAT.rim, nuts: 8 }); this.addWheel(wh, x, r, z, !!st);
    }
  }
  cabView() { return { frame: this.group, pos: [0, 2.08, -0.56], pitch: -0.2 }; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    // orqa g'ildiraklar boshqariladi: burilish teskari
    this.lastR = driveWheeled(this, dt, inp, { kw: 50, vmax: 5.6, drive: 0.75, mass: 5 + (this.held ? this.held.t ?? 2.5 : 0), wb: 1.7, tire: 0, mudLoad: 1.2, loadRatio: 0.4, canDrive: true });
    this.place(dt);
    const old = this.forkH; if (inp) this.mt = clamp(this.mt + (inp.bucket || 0) * 0.16 * dt, -0.08, 0.2); this.mast.rotation.x = -this.mt;
    { const f = this.vf; this.decel = lerp(this.decel, ((this._vf ?? f) - f) / Math.max(dt, 1e-3), 0.2); this._vf = f; }
    if (inp) { const M = this.held ? this.held.t ?? 2.5 : 0, d = this.servo('f', (inp.boom || 0) * 0.8 / (1 + 0.12 * M), dt, 5, 8); this.kick(-d * 0.12, -d * 0.03 * (1 + M)); this.forkH = clamp(this.forkH + this.sv.f * dt, 0.12, 3.6); if (this.rk) this.rk.T[1] = -0.006 * M; }
    this.forkV = (this.forkH - old) / Math.max(dt, 1e-4); this.arm = Math.abs(this.forkV) > 0.01 || (inp && inp.bucket) ? 1 : 0;
    this.car.position.y = this.forkH; this.inner.position.y = Math.max(0, this.forkH - 1.3) * 0.5 + Math.max(0, this.forkH - 2.4) * 0.5;
    smoke(this, 0.6);
  }
  updateVisual() { this.hyd.update(); for (const h of this.tiltH) h.update(); for (const w of this.steerWheels) w.outer.rotation.y = -this.steer; }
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
    const g = this.group, Y = MAT.yellow, YD = MAT.yellowDark, K0 = MAT.black;
    this.blob(3.6, 11);
    // ---- orqa rama
    rbox(g, [1.0, 0.55, 5.2], [0, 1.15, -2.3], MAT.chassis, 0.05);
    for (const z of [-1.6, -3.5]) { cyl(g, 0.2, 0.2, 2.2, [0, 0.95, z], MAT.steelDark, [0, 0, Math.PI / 2], 12); }
    for (const sd of [-1, 1]) {
      rbox(g, [0.22, 0.4, 2.4], [sd * 0.62, 0.95, -2.55], MAT.steelDark, 0.04);          // balansir
      cyl(g, 0.22, 0.22, 0.3, [sd * 0.62, 1.05, -2.55], MAT.chassis, [0, 0, Math.PI / 2], 14);
      hose(g, [[sd * 0.4, 1.4, 0.2], [sd * 0.46, 1.6, -0.4], [sd * 0.4, 1.46, -1.2]], 0.028); rbox(g, [0.62, 0.55, 0.03], [sd * 1.3, 0.85, -4.75], K0, 0.01, false);
      lamp(g, MAT.redLamp, [0.16, 0.12, 0.03], [sd * 0.75, 1.25, -4.92]); lamp(g, MAT.amber, [0.12, 0.12, 0.03], [sd * 0.55, 1.25, -4.92]);
    }
    rbox(g, [1.6, 0.6, 0.7], [0, 1.25, 0.15], MAT.chassis, 0.05);       // sharnir bloki
    cyl(g, 0.16, 0.16, 0.9, [0, 1.25, 0.6], MAT.steel, [0, 0, 0], 12);
    freeze(g);
    // ---- kuzov (orqa sharnir atrofida ko'tariladi)
    const bed = this.bed = new THREE.Group(); bed.position.set(0, 1.95, -4.75); g.add(bed);
    const BW = 2.9, BL = 5.0;
    // pol: orqada ko'tarilgan "dumli" shakl, oldi tik devor
    mesh(bed, sideProfile([[-0.42, 0.68], [-0.4, 0.8], [0.62, 0.18], [BL, 0.18], [BL + 0.1, 0.0], [0.5, -0.05]], BW, 0.03), Y);
    for (const sx of [-0.45, 0.45]) rbox(bed, [0.2, 0.22, 4.3], [sx, -0.14, 2.7], YD, 0.03); for (let i = 0; i < 6; i++) box(bed, [2.7, 0.1, 0.12], [0, -0.08, 0.7 + i * 0.82], YD, false);
    for (const sd of [-1, 1]) {
      const wall = mesh(bed, sideProfile([[-0.42, 0.7], [-0.3, 1.3], [0.95, 1.86], [BL + 0.05, 1.86], [BL + 0.05, 0.0], [0.5, -0.02]], 0.09, 0.02), Y, [sd * (BW / 2 + 0.02), 0, 0]);
      wall.rotation.z = -sd * 0.08;
      rbox(bed, [0.22, 0.17, BL - 1.1], [sd * (BW / 2 + 0.15), 1.86, BL / 2 + 0.6], Y, 0.05); rbox(bed, [0.18, 0.16, BL - 0.5], [sd * (BW / 2 + 0.03), 0.2, BL / 2 + 0.25], Y, 0.04);
      { const q = rbox(bed, [0.16, 0.15, 1.4], [sd * (BW / 2 + 0.13), 1.58, 0.33], Y, 0.04); q.rotation.x = -0.42; const e = rbox(bed, [0.15, 0.72, 0.14], [sd * (BW / 2 + 0.09), 1.0, -0.33], Y, 0.04); e.rotation.x = 0.18; const b = rbox(bed, [0.15, 0.14, 1.2], [sd * (BW / 2 + 0.05), 0.32, 0.1], Y, 0.04); b.rotation.x = 0.62; }
      for (let i = 0; i < 5; i++) { const r = mesh(bed, sideProfile([[-0.1, 0.18], [-0.07, 1.84], [0.07, 1.84], [0.1, 0.18]], 0.12, 0.02), Y, [sd * (BW / 2 + 0.11), 0, 0.75 + i * 0.98]); r.rotation.z = -sd * 0.08; }
      mesh(bed, sideProfile([[BL + 0.1, 1.2], [BL + 0.1, 2.05], [BL + 1.1, 2.12]], 0.06, 0.01), Y, [sd * (BW / 2 + 0.08), 0, 0]);
    }
    rbox(bed, [BW + 0.3, 2.02, 0.12], [0, 1.02, BL + 0.05], Y, 0.02);
    mesh(bed, sideProfile([[BL, 2.0], [BL, 2.1], [BL + 0.7, 2.2], [BL + 1.15, 2.18], [BL + 1.15, 2.1], [BL + 0.7, 2.1]], BW + 0.3, 0.015), Y);   // kabina ustidagi soyabon
    for (let i = 0; i < 6; i++) rbox(bed, [0.1, 1.8, 0.1], [-1.35 + i * 0.54, 1.05, BL + 0.14], Y, 0.02, false); rbox(bed, [BW + 0.2, 0.14, 0.13], [0, 0.95, BL + 0.15], Y, 0.03, false);
    freeze(bed);
    this.bedF = new SandField({ cx: 0, cz: 2.45, w: 2.7, d: 4.6, nx: 15, nz: 24, parent: bed, y0: 0.18, maxH: 2.1, hide: -0.07, uvScale: 0.6, wall: 1.62, lip: 0.45, base: z => 0.37 * clamp((0.6 - z) / 0.55, 0, 1) }); this.bedDz = 0.25; this.tail = [0.76, -0.46];
    this.spr = { q: [0, 0, 0], v: [0, 0, 0], drop: 0.1, squat: 0.014, dive: 0.005, lean: 0.007, w: 8.5 };
    this.dumpHyd = new Hyd(g, anchor(g, [0, 1.25, -0.6]), anchor(bed, [0, 0.0, 3.9]), 0.17, 0.11, 0.7);
    this.dumpHyd2 = new Hyd(g, anchor(g, [0, 1.25, -0.6]), anchor(bed, [0, 0.0, 3.9]), 0.12, 0.07, 0.7);
    // ---- old qism (sharnir atrofida buriladi)
    const fr = this.fr = new THREE.Group(); fr.position.set(0, 0, 0.55); g.add(fr);
    rbox(fr, [1.1, 0.6, 3.9], [0, 1.2, 2.3], MAT.chassis, 0.05);
    const K = MAT.black, SD = MAT.steelDark, PI2 = Math.PI / 2;
    // dvigatel kapoti: oldga qiya, yumaloq burun
    mesh(fr, sideProfile([[2.2, 1.45], [2.2, 2.62], [3.2, 2.6], ...curve([[4.0, 2.5], [4.6, 2.3], [4.86, 2.0], [4.92, 1.45]], 14)], 2.0, 0.09), Y);
    for (let i = 0; i < 9; i++) box(fr, [1.1, 0.02, 0.05], [0, 2.665 - i * 0.004, 2.55 + i * 0.1], K, false);
    rbox(fr, [1.66, 0.62, 0.06], [0, 1.72, 4.98], K, 0.03, false); for (let i = 0; i < 6; i++) { const l = box(fr, [1.56, 0.06, 0.04], [0, 1.48 + i * 0.1, 5.0], SD, false); l.rotation.x = -0.5; }
    mesh(fr, sideProfile([[4.7, 0.86], [5.1, 0.92], [5.2, 1.06], [5.18, 1.32], [4.7, 1.36]], 2.5, 0.05), YD); hazard(fr, 1.2, 0.12, [0, 1.12, 5.205], 8); for (const x of [-0.8, 0.8]) mesh(fr, new THREE.TorusGeometry(0.09, 0.028, 8, 16), MAT.red, [x, 1.1, 5.24], [0, PI2, 0]);
    for (const sd of [-1, 1]) {
      rbox(fr, [0.42, 0.24, 0.08], [sd * 0.72, 2.14, 4.88], K, 0.04, false); for (const x of [0.62, 0.82]) cyl(fr, 0.075, 0.075, 0.03, [sd * x, 2.14, 4.93], MAT.lamp, [PI2, 0, 0], 18, false); lamp(fr, MAT.amber, [0.14, 0.08, 0.03], [sd * 1.1, 1.42, 5.1]);
      arch(fr, 1.18, 0.82, [sd * 1.3, 0.98, 3.05], Y, 0.45, Math.PI - 0.05, 0.06); arch(fr, 1.19, 0.06, [sd * 1.71, 0.98, 3.05], K, 0.45, Math.PI - 0.05, 0.1);
      mesh(fr, sideProfile([[2.5, 1.95], [2.5, 2.4], [4.0, 2.32], [4.3, 1.95]], 0.02, 0.004), K, [sd * 1.002, 0, 0]); for (let i = 0; i < 12; i++) box(fr, [0.016, 0.32, 0.03], [sd * 1.014, 2.14, 2.62 + i * 0.12], SD, false);
      guard(fr, [[sd * 1.66, 2.2, 2.3], [sd * 1.66, 2.2, 3.1]], 0.62, K, 0.02);
      hose(fr, [[sd * 0.3, 1.5, 0.3], [sd * 0.38, 1.75, -0.1], [sd * 0.34, 1.6, -0.55]], 0.03);
    }
    // kabina: qiya oynali, tomi sariq
    shellCab(fr, { x0: -0.86, x1: 0.86, side: [[0.5, 1.98], [0.5, 3.86], [1.78, 3.86], [2.2, 2.9], [2.14, 1.98]],
      windows: [[[0.6, 2.8], [0.6, 3.76], [0.96, 3.76], [0.96, 2.8]], [[1.06, 2.36], [1.06, 3.76], [1.7, 3.76], [2.08, 2.9], [2.06, 2.36]]],
      front: [[1.81, 3.84], [2.23, 2.9], [2.2, 2.62]], rear: [0.52, 1.98, 3.82, 2.9], roof: [0.38, 1.98, 3.93, 0.13, 0.14] });
    rbox(fr, [1.2, 0.06, 1.1], [0, 4.02, 1.15], Y, 0.03, false); for (const sd of [-1, 1]) {
      rbox(fr, [0.26, 0.13, 0.09], [sd * 0.58, 3.95, 2.0], K, 0.03, false); lamp(fr, MAT.lamp, [0.2, 0.09, 0.02], [sd * 0.58, 3.95, 2.05]); rbox(fr, [0.03, 0.05, 0.18], [sd * 0.885, 2.62, 1.2], MAT.chrome, 0.01, false);
      pipe(fr, [[sd * 0.88, 3.7, 1.9], [sd * 1.4, 3.66, 2.25], [sd * 1.4, 3.0, 2.25], [sd * 0.95, 2.95, 2.2]], 0.018); rbox(fr, [0.24, 0.46, 0.08], [sd * 1.4, 3.36, 2.28], MAT.plastic, 0.03); box(fr, [0.2, 0.4, 0.01], [sd * 1.4, 3.36, 2.235], MAT.mirror, false);
      rbox(fr, [0.75, 0.06, 1.3], [sd * 1.3, 2.18, 1.5], SD, 0.015); rbox(fr, [0.6, 0.62, 1.1], [sd * 1.22, 1.72, 1.35], Y, 0.06);
    }
    cyl(fr, 0.07, 0.09, 0.16, [0.5, 4.1, 0.9], MAT.amber, [0, 0, 0], 14, false);
    ladder(fr, [-1.72, 0.55, 1.75], [-1.66, 2.15, 1.75], 0.05, 5); for (let i = 0; i < 5; i++) box(fr, [0.14, 0.03, 0.46], [-1.66 + i * 0.012, 0.62 + i * 0.36, 1.5], SD, false); guard(fr, [[-1.66, 2.2, 1.2], [-1.66, 2.2, 0.85], [-0.9, 2.2, 0.82]], 0.85, K, 0.02);
    this.ck = opInterior(fr, 0, 2.02, 1.12, { hw: 0.8, zf: 1.02, h: 1.78, eye: 1.27, ozf: 0.62, joy: 0, wheel: { y: 0.8, z: 0.5, r: 0.21, dash: true, cz: 0.8, cy: 0.88, cw: 0.38, max: 60 }, mon: [-0.42, 0.92, 0.72], mw: 0.25, stem: 0.06 }); { const c = this.ck, p = c.cabs[0]; c.gear = stickLever(p, [-0.32, 0.5, 0.28], 0.13, CK.rub, 0.02); c.dump = stickLever(p, [-0.38, 0.5, 0.24], 0.12, CK.yel, 0.017); }
    cyl(fr, 0.13, 0.13, 0.9, [1.1, 2.75, 2.45], SD, [0, 0, 0], 20); hose(fr, [[1.1, 3.15, 2.45], [1.1, 3.55, 2.45], [1.1, 3.72, 2.32]], 0.085, MAT.chrome, true);
    cyl(fr, 0.13, 0.13, 0.3, [-0.7, 2.8, 2.6], SD, [0, 0, 0], 18); cyl(fr, 0.18, 0.18, 0.14, [-0.7, 3.0, 2.6], K, [0, 0, 0], 22);
    this.exhaust = anchor(fr, [1.1, 3.8, 2.2]);
    this.wipers = [{ arm: wiper(fr, [0.0, 2.75, 2.25], 0.8, 0), rest: 1.45, dir: -1, sweep: 2.4 }]; this.wst = { ph: 0 };
    freeze(fr);
    // g'ildiraklar: old (sharnirda), orqa ikki ko'prik
    this.front = [];
    for (const sd of [-1, 1]) {
      const wf = heavyWheel(0.98, 0.76, { side: sd, rimMat: MAT.yellow, nuts: 14 }); this.addWheel(wf, sd * 1.3, 0.98, 3.6, false); this.front.push(wf);
      this.addWheel(heavyWheel(0.98, 0.76, { side: sd, rimMat: MAT.yellow, nuts: 14 }), sd * 1.3, 0.98, -1.6, false);
      this.addWheel(heavyWheel(0.98, 0.76, { side: sd, rimMat: MAT.yellow, nuts: 14 }), sd * 1.3, 0.98, -3.5, false);
    }
    this.head = new THREE.SpotLight(0xfff0d0, 0, 70, 0.55, 0.6, 1.2); this.head.position.set(0, 2.2, 4.9);
    this.head.target.position.set(0, 0.2, 22); fr.add(this.head, this.head.target);
  }
  applyArt() {
    this.fr.rotation.y = this.art;
    const c = Math.cos(this.art), s = Math.sin(this.art), pz = 0.55;
    for (const w of this.front) { const bx = w.base.x, bz = w.base.z - pz; w.outer.position.x = bx * c + bz * s; w.outer.position.z = -bx * s + bz * c + pz; w.outer.rotation.y = this.art; }
  }
  cabView() { return { frame: this.fr, pos: [0, 3.29, 1.08], pitch: -0.2 }; }
  cap() { return 22; }
  stones() { return []; }
  loadT() { return this.sand + (this.rockT || 0); }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const load = this.loadT(), cap = this.cap();
    this.lastR = driveWheeled(this, dt, inp, { kw: 260, vmax: 15, drive: 1, m0: 18, mass: 18 + load, wb: 5.0, tire: 2.4, mudLoad: 0.45 + 0.4 * load / cap, loadRatio: load / cap, canDrive: this.fuel > 0 });
    if (inp && inp.y) this.fuel = Math.max(0, this.fuel - Math.abs(inp.y) * dt * (0.2 + 0.012 * load));
    this.art = lerp(this.art, this.steer * 1.1, 1 - Math.exp(-6 * dt)); this.applyArt();
    this.place(dt);
    this.tipBed(dt, inp, 0.38, 0.55, 1.0);
    this.bed.rotation.x = -this.bedA - this.bedB(dt);
    smoke(this, this.arm ? 1.5 : 1);
  }
  updateVisual() { this.bedF.update(); this.dumpHyd.update(); this.dumpHyd2.update(); runWipers(this.wipers, this.wst, this._dt || 1 / 60, 2.4); }
}
Object.assign(ArticulatedHauler.prototype, BedAPI);
