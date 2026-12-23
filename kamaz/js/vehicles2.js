/* Yangi texnika: Buldozer (qumni surib to'playdi), Lesovoz (tyagach + yog'och yarim tirkamasi), Yog'och krani (changakli manipulyator) */
import { THREE, G, T, MAT, scene, clamp, lerp, box, rbox, cyl, mesh, sideProfile, makeWheel, Hyd } from './core.js';
import { terrainH, baseH, surface, fieldAt, fields, land, moistAt } from './world.js';
import { MAT_COL, LOAD_MAT } from './land.js';
import { BladeHeap, HN } from './heap.js';
import { clod, disturb } from './nature.js';
import { emit, puff, COL } from './fx.js';
import { Vehicle, driveWheeled, bogSlip, waterDrag, makeBelt, opCab, opInterior, kamazCab, chassisDetail, strut, planBody, runWipers, anchor, lamp, fender } from './vehicles.js';
import { TrackChain, beltProxy, beltDist, sprocket, rollers, hose, pipe, shellCab, heavyWheel, arch, hazard, curve, roundPlan, trackBase, trackUpdate, guard, ladder } from './parts.js';
import { IM, lever, wiper, screen, freeze, cabHide, cutParts, cabCarve } from './cockpit.js';

const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qS = new THREE.Quaternion(), eA = new THREE.Euler();
export const LOG_T = 1.2, TRAILER_SLOTS = 15;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- Umumiy: zanjirli yurish qismi ---------- */
function trackSet(g, { len, r, w, x, rollers = 5 }) {
  const beltG = makeBelt(len, r, w), mats = [];
  for (const sd of [-1, 1]) {
    const m = MAT.track.clone(); m.map = T.track.clone(); m.normalMap = T.trackN.clone(); m.map.needsUpdate = m.normalMap.needsUpdate = true; mats.push(m);
    mesh(g, beltG, m, [sd * x, 0, 0]).userData.keep = true;
    box(g, [w * 0.62, r * 1.1, len], [sd * x, r, 0], MAT.chassis);
    cyl(g, r * 0.8, r * 0.8, w * 0.86, [sd * x, r, len / 2], MAT.steelDark, [0, 0, Math.PI / 2], 18);
    cyl(g, r * 0.86, r * 0.86, w * 0.7, [sd * x, r, -len / 2], MAT.steelDark, [0, 0, Math.PI / 2], 12);
    for (let i = 0; i < 6; i++) cyl(g, 0.06, 0.06, w + 0.03, [sd * x + sd * 0.02, r + Math.cos(i) * r * 0.6, -len / 2 + Math.sin(i) * r * 0.6], MAT.chrome, [0, 0, Math.PI / 2], 6, false);
    for (let i = 0; i < rollers; i++) cyl(g, r * 0.36, r * 0.36, w * 0.8, [sd * x, r * 0.4, -len / 2 + r + i * (len - 2 * r) / (rollers - 1)], MAT.steel, [0, 0, Math.PI / 2], 12, false);
    for (const z of [-len * 0.22, len * 0.22]) cyl(g, 0.1, 0.1, w * 0.5, [sd * x, r * 1.75, z], MAT.steel, [0, 0, Math.PI / 2], 10, false);
  }
  return mats;
}
function driveTracked(v, dt, inp, P) {
  const s = surface(v.x, v.z), thr = inp ? inp.y : 0, turn = inp ? inp.x : 0;
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  const sl = v.slopeL || v.halfL, hf = terrainH(v.x + fx * sl, v.z + fz * sl), hb = terrainH(v.x - fx * sl, v.z - fz * sl);
  const slope = (hf - hb) / (2 * sl);
  const towedE = (v.towSpd || 0) > 0.2, wMul = waterDrag(v, s, dt, towedE);
  const target = wMul * thr * P.vmax * (1 - P.mudK * s.mud) * (1 - clamp(slope * Math.sign(thr), 0, 0.6)) * (1 - (v.drag || 0)) * (1 - 0.75 * (v.slip || 0)) * (1 - 0.6 * v.sink);
  v.spd = lerp(v.spd, target, 1 - Math.exp(-P.acc * dt));
  const yr = -turn * P.turn * (1 - 0.4 * s.mud) * (v.turnK ?? 1);
  v.yaw += yr * dt;
  v.vx = fx * v.spd; v.vz = fz * v.spd; v.x += v.vx * dt; v.z += v.vz * dt;
  const bog = bogSlip(v, dt, thr, v.spd, s, wMul);
  for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1, m = v.beltMats[i], d = (v.spd + bog * Math.sign(thr) * P.vmax * 0.8 + (v.slip || 0) * thr * P.vmax * 0.8 + sd * -yr * P.x) * dt / 0.22; m.map.offset.x += d; m.normalMap.offset.x += d; }
  const towed = (v.towSpd || 0) > 0.2; v.towSpd = 0;
  if (s.mud > 0.05) v.sink = clamp(v.sink + dt * ((towed ? 0 : 1) * s.mud * P.sinkK - Math.abs(v.spd) * 0.05), 0, s.water > 0.18 ? 1 : P.maxSink); else v.sink = Math.max(0, v.sink - dt * 0.6);
  v.thr = Math.min(1, Math.abs(thr) + Math.abs(turn) * 0.6);
  v.splash(v.spd, s); v.trackMarks();
  return s;
}
function smoke(v, k = 1) {
  if (v.thr > 0.2 && Math.random() < (0.3 + v.thr * 0.4) * k) {
    v.exhaust.getWorldPosition(tA); const lg = v.lug || 0;
    puff(tA.x, tA.y, tA.z, (Math.random() - 0.5) * 0.4, 1.4 + Math.random() + lg, (Math.random() - 0.5) * 0.4, lg > 0.45 ? [0.09, 0.09, 0.09] : v.thr > 0.8 ? COL.smoke : [0.3, 0.3, 0.3], 1.6 + lg, -0.05);
  }
}
/** Yuk mashinasi kabinasidagi asboblar (rul, strelkalar, pedallar, dvornik) */
function truckCockpit(v, dt, lampBlue = false) {
  const ck = v.ck, inp = v.inp || {}, vf = v.vf;
  runWipers(ck.wipers, ck.wst, dt);
}
function headLight(g, z) {
  const h = new THREE.SpotLight(0xfff0d0, 0, 70, 0.55, 0.6, 1.2); h.position.set(0, 1.5, z); h.target.position.set(0, 0.2, z + 18); g.add(h, h.target); return h;
}
/** Bo'g'imli to'sin (ikki nuqta orasida, har kadrda yangilanadi) */
function beam(parent, w, h, mat) { const m = box(parent, [w, h, 1], [0, 0, 0], mat); m.userData.keep = true; return m; }
const ZV = new THREE.Vector3(0, 0, 1);
/** a, b — ota-guruhning lokal koordinatalarida (lookAt dunyo koordinatasini kutadi, shuning uchun kvaternion) */
function setBeam(m, a, b) { m.position.copy(a).add(b).multiplyScalar(0.5); tC.subVectors(b, a); m.scale.z = tC.length(); m.quaternion.setFromUnitVectors(ZV, tC.normalize()); }

/* ======================= BULDOZER ======================= */
export class Bulldozer extends Vehicle {
  constructor() {
    super({ name: 'Buldozer', icon: '🚧', halfL: 2.2, halfW: 1.35, camH: 2.6, camD: 14,
      circles: [{ z: -1.3, r: 1.5 }, { z: 0.5, r: 1.5 }, { z: 2.85, r: 1.6 }],
      markPts: [{ x: 1.05, z: 0, w: 0.56 }, { x: -1.05, z: 0, w: 0.56 }] });
    this.hull = [{ z: -1.3, r: 1.4 }, { z: 0.4, r: 1.4 }, { x: -1.3, z: 2.7, r: 0.5 }, { x: -0.45, z: 2.7, r: 0.5 }, { x: 0.45, z: 2.7, r: 0.5 }, { x: 1.3, z: 2.7, r: 0.5 }];   // boshqa texnikaga aynan otval tegadi
    this.spd = 0; this.bladeH = 0.35; this.massT = 20; this.pull = 75; this.moved = 0; this.pushed = 0; this.drag = 0; this.load = 0; this.contactL = 1.55; this.contactW = 1.0; this.slopeL = 1.45; this.auto = false; this.pegs = []; this.ang = 0; this.tilt = 0; this.rip = 0; this.slip = 0; this.lug = 0; this.hardK = 0; this.ripK = 0; this.V = [0, 0, 0, 0];
    const g = this.group, Y = MAT.yellow;
    this.blob(3.4, 6.4);
    // ---- yurish qismi: baland yetaklovchi yulduzcha (uchburchak gusenitsa), old va orqa yo'naltiruvchi g'ildirak
    const TX = 1.05, TW = 0.56, circ = [[1.52, 0.45, 0.37], [-1.52, 0.45, 0.37], [-0.62, 1.22, 0.36]];
    this.beltMats = [beltProxy(), beltProxy()]; this.chains = []; this.sprk = []; this.idl = [];
    for (const sd of [-1, 1]) {
      this.chains.push(new TrackChain(g, circ, TW, sd * TX, 0.2));
      this.sprk.push(sprocket(g, 0.34, TW, [sd * TX, 1.22, -0.62], Y));
      for (const z of [1.52, -1.52]) {
        const w = new THREE.Group(); w.position.set(sd * TX, 0.45, z); g.add(w); this.idl.push(w);
        cyl(w, 0.34, 0.34, TW * 0.42, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 26); cyl(w, 0.2, 0.24, 0.05, [sd * TW * 0.24, 0, 0], Y, [0, 0, Math.PI / 2], 24, false);
        cyl(w, 0.09, 0.1, 0.06, [sd * TW * 0.3, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 6, false);
      }
      // gusenitsa ramasi (sariq balka) va katoklar
      mesh(g, sideProfile([[-1.42, 0.36], [-1.42, 0.56], [-0.9, 0.66], [0.55, 0.66], [1.42, 0.56], [1.42, 0.36], [1.0, 0.3], [-1.0, 0.3]], 0.3, 0.03), Y, [sd * TX, 0, 0]);
      cyl(g, 0.1, 0.1, 1.0, [sd * (TX + 0.13), 0.56, 0.7], Y, [Math.PI / 2, 0, 0], 16);                 // tortish silindri
      rollers(g, sd * TX, 0.22, 0.13, TW * 0.6, -1.08, 1.08, 7);
      rbox(g, [0.12, 0.3, 0.22], [sd * (TX + 0.12), 0.78, 0.42], Y, 0.03); cyl(g, 0.09, 0.09, 0.3, [sd * TX, 0.98, 0.42], MAT.steelDark, [0, 0, Math.PI / 2], 16, false);
      // yulduzcha g'ilofi
      mesh(g, sideProfile([[-1.35, 0.62], [-0.98, 1.05], [-0.62, 1.2], [-0.24, 1.05], [0.15, 0.62]], 0.12, 0.02), Y, [sd * (TX - 0.18), 0, 0]);
    }
    // ---- korpus: gusenitsalar orasidagi tub, motor kapoti, yon panellar
    mesh(g, sideProfile([[-1.85, 0.55], [-1.85, 1.5], [0.4, 1.5], [1.95, 1.3], [1.95, 0.7], [1.5, 0.45], [-1.5, 0.45]], 1.42, 0.03), MAT.chassis);
    mesh(g, sideProfile([[0.3, 0.95], [0.3, 2.22], [1.72, 2.12], [1.9, 2.02], [2.0, 1.0], [1.85, 0.85]], 1.18, 0.05), Y);
    mesh(g, sideProfile([[0.34, 2.2], [0.34, 2.27], [1.66, 2.17], [1.66, 2.1]], 0.9, 0.02), Y);
    for (const sd of [-1, 1]) {
      // yon panel: qora tirqish, uchburchak shtamplar, lyuk tutqichi
      const sx = sd * 0.605;
      mesh(g, sideProfile([[0.95, 2.02], [0.95, 2.1], [1.7, 2.05], [1.62, 1.98]], 0.02, 0), MAT.black, [sx, 0, 0], [0, 0, 0], false);
      mesh(g, sideProfile([[0.45, 1.2], [0.45, 1.85], [1.0, 1.85]], 0.03, 0.008), MAT.yellowDark, [sx, 0, 0], [0, 0, 0], false);
      mesh(g, sideProfile([[1.12, 1.82], [1.62, 1.78], [1.62, 1.2], [0.6, 1.14]], 0.03, 0.008), MAT.yellowDark, [sx, 0, 0], [0, 0, 0], false);
      rbox(g, [0.04, 0.09, 0.14], [sx, 1.62, 0.92], MAT.steelDark, 0.01, false); box(g, [0.03, 0.42, 0.03], [sx, 1.4, 1.75], MAT.black, false);
      // pol / qanot: gusenitsa ustida, orqasida to'liq, old tomoni kesilgan
      mesh(g, sideProfile([[-1.95, 1.72], [-1.95, 2.1], [-1.78, 2.28], [-1.3, 2.28], [-1.3, 1.82], [0.42, 1.82], [0.55, 1.74], [0.3, 1.68], [-1.7, 1.68]], 0.72, 0.04), Y, [sd * 1.0, 0, 0]);
      for (let i = 0; i < 7; i++) box(g, [0.5, 0.012, 0.03], [sd * 1.02, 1.87, -1.1 + i * 0.2], MAT.yellowDark, false);   // sirpanmas pol
      box(g, [0.14, 0.05, 0.02], [sd * 1.12, 2.0, -1.99], MAT.redLamp, false); lamp(g, MAT.lamp, [0.16, 0.1, 0.02], [sd * 0.92, 2.0, -1.99]);
      rbox(g, [0.28, 0.2, 0.14], [sd * 1.12, 1.98, 0.42], Y, 0.03, false); lamp(g, MAT.lamp, [0.19, 0.11, 0.03], [sd * 1.12, 1.98, 0.5]);   // old faralar
      cyl(g, 0.05, 0.06, 0.13, [sd * 1.12, 2.36, -1.55], MAT.black, [0, 0, 0], 12, false);
      // zinapoya
      for (let i = 0; i < 3; i++) box(g, [0.1, 0.025, 0.26], [sd * 1.36, 1.72 - i * 0.02, 0.1 - i * 0.34], MAT.steelDark, false);
      cabHide(g, () => { pipe(g, [[sd * 0.72, 1.95, 0.5], [sd * 0.72, 2.75, 0.44], [sd * 0.72, 2.75, 0.34]], 0.018); });   // eshik oldi tutqichi
      // otval silindrlarining vilkasi (kapot old yonida)
      rbox(g, [0.24, 0.34, 0.3], [sd * 0.7, 1.95, 1.72], Y, 0.04); cyl(g, 0.12, 0.12, 0.34, [sd * 0.78, 1.95, 1.8], MAT.steelDark, [0, 0, Math.PI / 2], 16, false);
    }
    // radiator panjarasi (oldi) — qiya
    const gr = new THREE.Group(); gr.position.set(0, 1.5, 1.98); gr.rotation.x = -0.1; g.add(gr);
    rbox(gr, [1.02, 1.0, 0.08], [0, 0, 0], Y, 0.03); box(gr, [0.84, 0.84, 0.05], [0, 0, 0.03], MAT.black, false);
    for (let i = 0; i < 9; i++) { const l = box(gr, [0.84, 0.03, 0.06], [0, -0.36 + i * 0.09, 0.06], MAT.steelDark, false); l.rotation.x = 0.5; }
    box(gr, [0.04, 0.84, 0.04], [0, 0, 0.08], MAT.steelDark, false); freeze(gr);
    // chiqarish quvuri va havo filtri (qo'ziqorin)
    cabHide(g, () => { cyl(g, 0.075, 0.075, 0.62, [-0.3, 2.45, 1.32], MAT.steelDark, [0, 0, 0], 16); cyl(g, 0.095, 0.095, 0.28, [-0.3, 2.36, 1.32], MAT.black, [0, 0, 0], 16); });
    cabHide(g, () => { hose(g, [[-0.3, 2.7, 1.32], [-0.3, 2.84, 1.34], [-0.3, 2.95, 1.42]], 0.075, MAT.steelDark, true); });
    this.exhaust = anchor(g, [-0.3, 2.98, 1.46]);
    cyl(g, 0.09, 0.1, 0.2, [0.26, 2.3, 0.95], MAT.black, [0, 0, 0], 14); cyl(g, 0.17, 0.17, 0.14, [0.26, 2.46, 0.95], MAT.steelDark, [0, 0, 0], 20); cyl(g, 0.11, 0.17, 0.06, [0.26, 2.56, 0.95], MAT.steelDark, [0, 0, 0], 20, false);
    // ---- kabina: old va yon oynalari qiya, tomida ROPS ustuni
    shellCab(g, { x0: -0.66, x1: 0.66, side: [[-1.2, 1.72], [-1.2, 3.12], [0.18, 3.12], [0.36, 2.5], [0.36, 1.72]],
      windows: [[[-1.08, 2.32], [-1.08, 3.03], [-0.52, 3.03], [-0.52, 2.32]], [[-0.44, 1.84], [-0.44, 3.03], [0.12, 3.03], [0.28, 2.48], [0.28, 1.84]]],
      front: [[0.2, 3.1], [0.37, 2.5], [0.37, 2.02]], rear: [-1.18, 1.72, 3.1, 2.3], roof: [-1.34, 0.34, 3.18, 0.13, 0.16] });
    box(g, [1.3, 0.34, 0.05], [0, 1.88, 0.36], Y, false);
    for (const sd of [-1, 1]) { rbox(g, [0.1, 1.45, 0.24], [sd * 0.72, 2.46, -1.12], Y, 0.03); cabHide(g, () => { cyl(g, 0.012, 0.012, 0.9, [sd * 0.69, 2.4, -0.02], MAT.steel, [0, 0, 0], 6, false); }); }
    rbox(g, [1.5, 0.12, 0.3], [0, 3.2, -1.12], Y, 0.04);
    const ck = this.ck = opInterior(g, 0, 1.745, -0.62, { hw: 0.58, zf: 0.92, h: 1.33, eye: 1.16, ozf: 0.66, mon: [-0.3, 0.72, 0.68], mw: 0.23, dozer: true });
    ck.wipers = [{ arm: wiper(g, [-0.5, 2.1, 0.41], 0.72, 0), rest: -1.5, dir: 1, sweep: 1.5 }]; ck.wst = { ph: 0 };
    cyl(g, 0.06, 0.08, 0.14, [0.42, 3.32, -0.9], MAT.amber, [0, 0, 0], 12, false);
    for (const sx of [-0.45, 0.45]) { rbox(g, [0.22, 0.12, 0.08], [sx, 3.18, 0.36], MAT.black, 0.02, false); lamp(g, MAT.lamp, [0.18, 0.09, 0.02], [sx, 3.18, 0.41]); lamp(g, MAT.lamp, [0.18, 0.09, 0.03], [sx, 3.18, -1.36]); }
    // ---- orqa: bak va uch tishli riper
    rbox(g, [1.36, 0.62, 0.5], [0, 1.98, -1.62], Y, 0.06); box(g, [1.1, 0.02, 0.34], [0, 2.3, -1.62], MAT.yellowDark, false); cyl(g, 0.07, 0.07, 0.06, [0.4, 2.32, -1.62], MAT.black, [0, 0, 0], 12, false);
    rbox(g, [1.3, 0.95, 0.24], [0, 1.0, -1.9], Y, 0.04);
    const rp = this.ripG = new THREE.Group(); g.add(rp); this.ripL = []; this.ripH = [];
    for (const sx of [-0.48, 0.48]) for (const [y, z] of [[0.72, -1.98], [1.4, -1.98]]) cyl(g, 0.07, 0.07, 0.24, [sx, y, z], MAT.steelDark, [0, 0, Math.PI / 2], 12, false);
    for (const sx of [-0.48, 0.48]) {
      this.ripL.push({ m: beam(g, 0.13, 0.17, Y), a: new THREE.Vector3(sx, 0.72, -1.95), b: new THREE.Vector3(sx, 0.7, -2.98) });                       // pastki tortqi
      this.ripH.push(new Hyd(g, anchor(g, [sx * 0.62, 1.4, -1.98]), anchor(rp, [sx * 0.62, 1.26, -2.98]), 0.085, 0.045, 0.6, Y));                           // qiyalik silindri
      this.ripH.push(new Hyd(g, anchor(g, [sx * 1.3, 1.5, -1.95]), anchor(rp, [sx * 1.3, 0.74, -2.9]), 0.08, 0.042, 0.55, Y));                              // ko'tarish silindri
      cyl(rp, 0.07, 0.07, 0.24, [sx, 0.68, -2.95], MAT.steelDark, [0, 0, Math.PI / 2], 12, false);
    }
    rbox(rp, [1.9, 0.26, 0.32], [0, 0.72, -3.05], Y, 0.04); mesh(rp, sideProfile([[-2.9, 0.8], [-2.92, 1.36], [-3.08, 1.4], [-3.2, 0.8]], 0.9, 0.03), Y);
    for (const sx of [-0.78, 0, 0.78]) {
      rbox(rp, [0.22, 0.42, 0.4], [sx, 0.74, -3.1], Y, 0.03); cyl(rp, 0.045, 0.045, 0.28, [sx, 0.8, -3.24], MAT.steel, [0, 0, Math.PI / 2], 10, false);
      // tish: uzun egri tana va almashtiriladigan po'lat uch
      mesh(rp, sideProfile([[-3.22, 1.3], [-3.0, 1.3], [-3.0, 0.55], [-2.95, 0.24], [-2.78, 0.04], [-2.82, -0.04], [-3.06, 0.06], [-3.21, 0.4]], 0.09, 0.012), Y, [sx, 0, 0]);
      mesh(rp, sideProfile([[-3.0, 0.16], [-2.86, 0.12], [-2.6, -0.1], [-2.92, -0.05]], 0.12, 0.01), MAT.steel, [sx, 0, 0], [0, 0, 0], false);
    }
    freeze(rp);
    this.rearHitch = anchor(g, [0, 0.75, -3.3]);
    freeze(g); cabCarve(g, (x, y, z) => y > 2.17 && Math.hypot(x - 0.26, z - 0.95) < 0.24);               // havo filtri haydovchi ko'zini to'smasin
    // pichoq (otval)
    const bl = this.blade = new THREE.Group(); bl.position.set(0, 0, 2.95); bl.rotation.order = 'YXZ'; g.add(bl); const cf = this.cframe = new THREE.Group(); cf.position.set(0, 0, 0); g.add(cf);
    // C-rama: otval ortidagi ko'ndalang to'sin va markaziy sharnir
    rbox(cf, [3.1, 0.24, 0.2], [0, 0.3, 2.04], Y, 0.03); rbox(cf, [0.5, 0.3, 0.34], [0, 0.32, 2.2], Y, 0.04); cyl(cf, 0.15, 0.15, 0.36, [0, 0.34, 2.42], MAT.steelDark, [0, 0, 0], 20); freeze(cf);
    // haqiqiy otval profili: pastda oldinga chiqqan pichoq, o'rtasi botiq, tepasi oldinga bukilgan lab
    const zf = t => 0.16 - 0.3 * Math.sin(Math.PI * t) - 0.02 * t, H = 1.28, front = [], back = [], side = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, y = 0.08 + t * (H - 0.08); front.push([zf(t), y]); back.unshift([zf(t) - 0.07, y]); side.push([zf(t) + 0.03, y]); }
    mesh(bl, sideProfile([...front, ...back], 3.5, 0.015), Y);
    // pichoq (almashtiriladigan po'lat tig') va burchak tishlari
    const ce = box(bl, [3.52, 0.2, 0.07], [0, 0.1, 0.17], MAT.steel); ce.rotation.x = -0.35;
    for (const sd of [-1, 1]) { const ct = box(bl, [0.22, 0.22, 0.09], [sd * 1.66, 0.1, 0.2], MAT.steelDark); ct.rotation.x = -0.35; }
    for (let i = -4; i <= 4; i++) box(bl, [0.035, 0.035, 0.035], [i * 0.38, 0.17, 0.215], MAT.black, false);   // boltlar
    // yon plitalar: yuza shaklini kuzatadi, orqada to'g'ri
    for (const sd of [-1, 1]) mesh(bl, sideProfile([...side, [-0.42, H], [-0.42, 0.08]], 0.07, 0.01), Y, [sd * 1.77, 0, 0]);
    // tepadagi lab (spill guard) — oldinga qiyalab
    { const sh = new THREE.Shape(); sh.moveTo(-1.72, 0); sh.lineTo(-1.05, 0.2); sh.lineTo(1.05, 0.2); sh.lineTo(1.72, 0); sh.closePath();
      const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }); const m = mesh(bl, sg, Y, [0, H - 0.03, zf(1) - 0.06]); m.rotation.x = 0.22; }
    // orqa karkas: gorizontal to'sinlar va vertikal qovurg'alar
    box(bl, [3.3, 0.16, 0.2], [0, 0.32, -0.26], Y); box(bl, [3.3, 0.14, 0.18], [0, 1.0, -0.22], Y);
    for (const x of [-1.25, -0.45, 0.45, 1.25]) box(bl, [0.08, 0.95, 0.28], [x, 0.66, -0.3], MAT.steelDark, false);
    freeze(bl);
    this.armA = [anchor(g, [-1.47, 0.5, -0.5]), anchor(g, [1.47, 0.5, -0.5])];
    this.armB = [anchor(cf, [-1.47, 0.3, 2.04]), anchor(cf, [1.47, 0.3, 2.04])];
    this.arms = [beam(g, 0.17, 0.27, Y), beam(g, 0.17, 0.27, Y)];
    // burish silindrlari (C-rama → otval cheti) va qiyshaytirish silindri
    this.angH = [-1, 1].map(sd => new Hyd(g, anchor(cf, [sd * 0.62, 0.36, 2.1]), anchor(bl, [sd * 1.2, 0.5, -0.36]), 0.075, 0.042, 0.62, Y)); this.angH.push(new Hyd(g, anchor(cf, [0.12, 0.42, 2.16]), anchor(bl, [0.95, 0.98, -0.3]), 0.07, 0.04, 0.62, Y));
    for (const sd of [-1, 1]) { cyl(g, 0.2, 0.2, 0.2, [sd * 1.45, 0.5, -0.5], Y, [0, 0, Math.PI / 2], 20); cyl(g, 0.1, 0.1, 0.24, [sd * 1.46, 0.5, -0.5], MAT.steelDark, [0, 0, Math.PI / 2], 14, false); }
    this.lifts = [-1, 1].map(sd => new Hyd(g, anchor(g, [sd * 0.82, 2.72, 1.62]), anchor(bl, [sd * 0.82, 0.95, -0.3]), 0.1, 0.05, 0.72, Y));
    this.head = headLight(g, 2.2);
    this.applyBlade();
  }
  applyBlade() {
    this.blade.position.y = this.cframe.position.y = this.bladeH; this.blade.rotation.set(-0.02 - this.bladeH * 0.04, this.ang, this.tilt);
    this.ripG.position.y = 0.42 - 0.86 * this.rip; this.ripG.position.z = 0.1 - 0.4 * (this.rip - 0.5) ** 2;
  }
  cabView() { return { frame: this.group, pos: [0, 2.9, -0.42], pitch: -0.3 }; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt; const V = this.V, i = inp || {};
    if (inp && inp.blade && this.auto) this.setAuto(false);          // qo'lda tegilsa — avto o'chadi
    // gidravlika: silindrlar yumshoq boshlanib to'xtaydi
    const want = [(i.blade || 0) * 0.68, (i.ang || 0) * 0.32, (i.tilt || 0) * 0.14, (i.rip || 0) * 0.55]; for (let q = 0; q < 4; q++) { V[q] += (want[q] - V[q]) * (1 - Math.exp(-(want[q] ? 7 : 12) * dt)); if (!want[q] && Math.abs(V[q]) < 0.004) V[q] = 0; }
    if (this.auto && this.refY !== undefined) {
      const w = clamp(this.gradeY(this.x + Math.sin(this.yaw) * 3.1, this.z + Math.cos(this.yaw) * 3.1) - this.refY - 0.02, -0.22, 0.74);
      this.bladeH += clamp(w - this.bladeH, -1.1 * dt, 1.1 * dt);
    } else this.bladeH = clamp(this.bladeH + V[0] * dt, -0.32, 1.05);
    this.ang = clamp(this.ang + V[1] * dt, -0.38, 0.38); this.tilt = clamp(this.tilt + V[2] * dt, -0.17, 0.17); this.rip = clamp(this.rip + V[3] * dt, 0, 1);
    if (!i.ang && Math.abs(this.ang) < 0.02) this.ang = 0; if (!i.tilt && Math.abs(this.tilt) < 0.01) this.tilt = 0;
    if (this.rip > 0 && this.spd < -0.15) this.rip = Math.max(0, this.rip - dt * 1.2);                                // orqaga yurishda tishlar ko'tariladi
    this.arm = inp && (i.blade || i.ang || i.tilt || i.rip) ? 1 : 0;
    // yuk, qattiq yer va riper qarshiligi; nam yerda tishlashish kam → gusenitsa sirpanadi, dvigatel zo'riqadi
    const wet = moistAt(this.x, this.z), grip = 1 - 0.42 * wet, res = clamp(this.load / 9, 0, 1) * 0.6 + this.hardK * 0.4 + this.ripK + (this.pushR || 0) * 0.6, on = inp && Math.abs(i.y || 0) > 0.2 ? 1 : 0;
    this.drag = lerp(this.drag, Math.min(0.88, res * 0.85), 1 - Math.exp(-4 * dt)); this.slip = lerp(this.slip, on * clamp((res / grip - 0.55) * 1.9, 0, 1), 1 - Math.exp(-3 * dt));
    this.lug = lerp(this.lug, on * clamp(res * 1.25 - 0.1, 0, 1), 1 - Math.exp(-3 * dt)); this.turnK = 1 - 0.85 * (this.rip > 0.45 ? 1 : 0) - 0.12 * clamp(this.load / 6, 0, 1);
    driveTracked(this, dt, inp, { vmax: 3.3, mudK: 0.2, acc: 2.4, turn: 0.72, x: 1.05, sinkK: 0.03, maxSink: 0.3 });
    this.applyBlade(); this.place(dt);
    // qattiq yer va zo'riqishda korpus titraydi
    this.shake = this.lug > 0.4 && on ? (this.lug - 0.4) * 0.006 : 0;
    this.pushSand(dt); this.ripper(dt); smoke(this, 1 + this.lug * 1.6);
  }
  place(dt, snap) { super.place(dt, snap); const q = this.shake; if (q) { this.group.rotation.x += (Math.random() - 0.5) * q; this.group.rotation.z += (Math.random() - 0.5) * q; this.group.position.y += (Math.random() - 0.5) * q * 1.5; } }
  /** Riper: uch tish tegilmagan loy va toshloq qatlamni yorib, bo'shatadi — keyin otval uni oson suradi */
  ripper(dt) {
    const dep = (this.rip - 0.52) / 0.48 * 0.48; let k = 0; if (dep > 0.03) {
      this.group.updateMatrixWorld(true); const ds = this.spd * dt; let hs = 0;
      for (const sx of [-0.78, 0, 0.78]) {
        this.ripG.localToWorld(tA.set(sx, 0, -2.7)); const x = tA.x, z = tA.z, h = land.hardAt(x, z); hs += h; if (ds < 0.001) continue;
        const v = land.rip(x, z, 0.42, dep + 0.05), y = terrainH(x, z); this.ripped = (this.ripped || 0) + v; if (v > 0.004) this.ripOn = 0.4;
        if (this.ripOn > 0 && Math.random() < dt * 9) clod(x + (Math.random() - 0.5) * 0.5, y + 0.12, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2, land.matAt(x, z), 1.0);
        if (this.ripOn > 0 && Math.random() < dt * 4) puff(x, y + 0.2, z, 0, 0.4, 0, COL.dust, 1.8, -0.02);
      }
      this.ripOn = Math.max(0, (this.ripOn || 0) - dt); k = (0.16 + 0.4 * hs / 3) * clamp(dep / 0.4, 0.2, 1);
    }
    this.ripK = lerp(this.ripK, k, 1 - Math.exp(-4 * dt));
  }
  /* ---- Avto-tekislash: 0 qoziq — hozirgi sath, 1 qoziq — uning sathi, 2 qoziq — ular orasidagi tekis qiyalik */
  gradeY(x, z) {
    const [a, b] = this.pegs; if (!a) return this.holdY; if (!b) return a.y;
    const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / Math.max(0.01, dx * dx + dz * dz), 0, 1); return a.y + (b.y - a.y) * t;
  }
  gradeText() { const [a, b] = this.pegs; if (!a) return "tekis (hozirgi sath)"; if (!b) return "qoziq sathida tekis"; const p = (b.y - a.y) / Math.max(0.5, Math.hypot(b.x - a.x, b.z - a.z)) * 100; return `qiyalik ${p >= 0 ? '+' : ''}${p.toFixed(1)}%`; }
  setAuto(on) { this.auto = on; if (on) this.holdY = this.refY ?? this.y; }
  plantPeg() {
    if (this.pegs.length === 2) { for (const p of this.pegs) scene.remove(p.g); this.pegs = []; if (this.line) { scene.remove(this.line); this.line = null; } }
    const x = this.x, z = this.z, y = terrainH(x, z), g = new THREE.Group(); g.position.set(x, y, z);
    // qoziq gusenitsa yonida turadi — mashina ustiga chiqmasin
    const ox = Math.cos(this.yaw) * 2.3, oz = -Math.sin(this.yaw) * 2.3;
    cyl(g, 0.035, 0.035, 1.5, [ox, 0.6, oz], MAT.wood, [0, 0, 0], 8); box(g, [0.3, 0.16, 0.012], [ox + 0.16, 1.22, oz], MAT.orange, false); cyl(g, 0.045, 0.045, 0.1, [ox, 0.95, oz], MAT.red, [0, 0, 0], 8, false);
    scene.add(g); this.pegs.push({ x, y, z, g });
    if (this.pegs.length === 2) { const P = this.pegs.map(p => { const c = p.g.children[0].position; return new THREE.Vector3(p.x + c.x, p.y + 0.95, p.z + c.z); }); this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: 0xff7a1a })); scene.add(this.line); }
    return this.pegs.length;
  }
  /** Haqiqiy surish: otval tig'i yo'lidagi qatlamni kesadi, tuproq otval oldida uyum (val) bo'lib yig'iladi va
   *  u bilan birga siljiydi; chetlardan yonga to'kilib izning ikki tomonida val qoladi; otval to'lsa — tepasidan oshib
   *  to'kiladi va gusenitsalar sirpanadi. Orqaga yurganda tushirilgan otval yuzani tekislaydi. */
  pushSand(dt) {
    this.moved = 0; this.loadT = (this.loadT || 0) + dt;
    const gy = this.y - this.sink * 0.65; this.refY = this.refY === undefined || Math.abs(this.refY - gy) > 3 ? gy : lerp(this.refY, gy, 1 - Math.exp(-(gy < this.refY ? 0.28 : 0.9) * dt));
    if (this.loadT > 0.2) { this.loadT = 0; this.measureLoad(); }
    this.hardK = lerp(this.hardK, this.block || 0, 1 - Math.exp(-6 * dt)); this.block = 0;
    const hp = this.heap || (this.heap = new BladeHeap({ clodMat: m => LOAD_MAT[m] })); if (hp.vol > 0 && Math.hypot(this.x - this._hx, this.z - this._hz) > 1.5) this.dropHeap(); this._hx = this.x; this._hz = this.z;
    if (this.bladeH > 0.78 || this.pushR > 0) { this.dropHeap(); return; }                              // otval ko'tarildi yoki texnikani itaryapti — uyum yerda qoladi
    this.group.updateMatrixWorld(true);
    const ya = this.yaw + this.ang, fx = Math.sin(ya), fz = Math.cos(ya), lx = fz, lz = -fx, ds = this.spd * dt;
    // tig' markazi (otval pastki qirrasi)
    this.blade.localToWorld(tA.set(0, 0.03, 0.2)); const ex = tA.x, ez = tA.z;
    if (ds < -0.0015) { this.dropHeap(); if (this.bladeH < 0.2) this.backDrag(-ds, fx, fz, lx, lz); return; }
    const dk = terrainH(ex, ez, this.y + 0.3), deck = dk > land.height(ex, ez) + 0.05;
    if (ds < 0.0015) { if (hp.vol > 0) hp.draw(ex, ez, fx, fz, deck ? dk : -1e9); if (this.heapS && this.heapS.vol > 0) this.heapS.draw(ex, ez, fx, fz); return; }
    const W = 3.5, bins = this._bins || (this._bins = new Float32Array(HN)), tilt = Math.tan(this.tilt), cutY = this.refY + this.bladeH + 0.02, room = hp.max * 1.08 - hp.vol ; let clr = null; bins.fill(0);
    if (deck) { if (hp.vol > 0) hp.draw(ex, ez, fx, fz, dk); return; }
    // avto-tekislash: tig' gusenitsalar yaqinda yurgan o'rtacha sathdan (refY) pastga sho'ng'imaydi
    let moved = land.scrape(ex, ez, cutY, fx, fz, W, -1.3, 0.08, bins, tilt, Math.min(1, ds / 0.3)); const blk = land.block || 0; this.block = clamp(blk / 0.12, 0, 1);
    if (moved > 0.002) { const m = land.lastMat; this.mix = m === hp.mat ? 0 : (this.mix || 0) + moved; if (m !== hp.mat && (hp.vol < 0.4 || this.mix > hp.vol * 0.5)) { hp.setMat(m); this.mix = 0; } }
    // tig' qattiq qatlamga kirolmaydi — otval uning ustiga chiqib sirg'aladi
    if (blk > 0.03) { this.bladeH += Math.min(blk * 0.8, dt * 0.9); if (this.onHard) this.onHard(); }
    if (land.E) this.pushSnow(ex, ez, cutY, fx, fz, lx, lz, W, ds);
    const hl = hp.len(); if (moved > 0 || hp.vol > 0) moved += land.gather(ex, ez, cutY, fx, fz, W, 0.08, clamp(hl * 0.8 + 0.25, 0.3, 2.4), bins, Math.min(0.7, ds * 5), Math.max(0, room - moved));
    if (moved > 0 || hp.vol > 0.002) {
      hp.step(bins, ds, this.ang); hp.vol -= land.fillTo(ex, ez, cutY - 0.01, fx, fz, W, -0.45, 0.12, hp.c, hp.mat, tilt); clr = MAT_COL[hp.mat];
      land.setWall(ex, ez, fx, fz, W + 0.15, -1.7, 0.05);
      for (const s of [0, 1]) if (hp.side[s] > 0) { const d = (s ? 1 : -1) * (W / 2 + 0.52); land.ridge(ex + lx * d + fx * 0.05, ez + lz * d + fz * 0.05, hp.side[s], 0.5, hp.mat); if (Math.random() < 0.25) emit(ex + lx * d * 0.92, cutY + 0.5, ez + lz * d * 0.92, lx * d * 0.35, 0.3 + Math.random() * 0.4, lz * d * 0.35, clr, 0.8, 1); }
      if (hp.front > 0) for (let i = 0; i < 5; i++) { const u = (i - 2) * 0.7 + (Math.random() - 0.5) * 0.5, q = hl + 0.2 + Math.random() * 0.4; land.ridge(ex + fx * q + lx * u, ez + fz * q + lz * u, hp.front / 5, 0.7, hp.mat); }
      land.clearWall(); hp.sum(); if (this.onPush) this.onPush(ex, ez, ex + fx, ez + fz, moved + hp.vol * ds * 0.8);
    }
    hp.draw(ex, ez, fx, fz); const full = this.load > 6; this.moved = moved; this.pushed += moved;
    if (hp.vol > 0.15 && clr) {
      // uyum ustidan ag'darilgan tuproq: mayda donalar va ora-sira katta kesak
      const cr = hp.hb[HN >> 1], m = hp.mat, gy2 = land._lerp(land.H, ex + fx * 0.4, ez + fz * 0.4);
      for (let k = (3 + 9 * Math.min(1, hp.vol / 4)) * ds * 6; k > 0; k--) if (Math.random() < k) { const u = (Math.random() - 0.5) * W * 0.95; emit(ex + lx * u + fx * 0.35, gy2 + cr * (0.75 + Math.random() * 0.3), ez + lz * u + fz * 0.35, fx * (this.spd + 0.3 + Math.random() * 0.7), 0.25 + Math.random() * 0.5, fz * (this.spd + 0.3 + Math.random() * 0.7), clr, 0.8, 0.9); }
      if (Math.random() < ds * (full ? 1.6 : 0.6)) { const u = (Math.random() - 0.5) * W * 0.9, q = hl * 0.9; clod(ex + lx * u + fx * q, gy2 + 0.2, ez + lz * u + fz * q, fx * (this.spd + 0.5 + Math.random() * 0.6), 0.2 + Math.random() * 0.4, fz * (this.spd + 0.5 + Math.random() * 0.6), m, 0.9); }
      if (Math.random() < dt * 2) disturb(ex + lx * (Math.random() < 0.5 ? -2.2 : 2.2), ez + lz * (Math.random() < 0.5 ? -2.2 : 2.2));
      if (Math.random() < 0.16) puff(ex + lx * (Math.random() - 0.5) * W + fx * hl * 0.7, gy2 + cr * 0.4, ez + lz * (Math.random() - 0.5) * W + fz * hl * 0.7, fx * 0.5, 0.3, fz * 0.5, COL.dust, 2.2, -0.02);
    }
    // otval to'lgan: gusenitsalar sirpanadi, orqaga tuproq otiladi
    if ((full || this.slip > 0.25) && this.inp && this.inp.y > 0.3 && Math.random() < 0.3 + 0.5 * this.slip) for (const sd of [-1, 1]) emit(this.x - fx * 2.3 + lx * sd * 1.05, this.y + 0.2, this.z - fz * 2.3 + lz * sd * 1.05, -fx * 2 + (Math.random() - 0.5), 1 + Math.random() * 1.5, -fz * 2 + (Math.random() - 0.5), clr || COL.dust, 1, 1);
  }
  dropHeap() { if (this.heap && this.heap.vol > 0) this.heap.release(); if (this.heapS && this.heapS.vol > 0) this.heapS.release(); }
  /** Qor surish: qatlam otval oldida valga yig'iladi, yumalab oldinga ag'dariladi, chetidan yonga oqib chiqadi */
  pushSnow(ex, ez, cutY, fx, fz, lx, lz, W, ds) {
    const hp = this.heapS || (this.heapS = new BladeHeap({ clodMat: m => LOAD_MAT[m], snow: true, max: 5.6, Hc: 1.2, slope: 0.86 })), bins = this._sb || (this._sb = new Float32Array(HN)); bins.fill(0); const v = land.scrapeSnow(ex, ez, cutY - 0.03, fx, fz, W, -1.3, 0.08 + Math.min(1.6, hp.len() * 0.5), bins, Math.tan(this.tilt)); this.snowed = (this.snowed || 0) + v;
    if (v <= 0 && hp.vol <= 0) return 0; hp.step(bins, ds, this.ang); const hl = hp.len(), cr = hp.hb[HN >> 1];
    for (const s of [0, 1]) if (hp.side[s] > 0) { const d = (s ? 1 : -1) * (W / 2 + 0.55); land.addSnow(ex + lx * d + fx * 0.1, ez + lz * d + fz * 0.1, hp.side[s], 0.5); }
    if (hp.front > 0) for (let i = 0; i < 9; i++) { const u = (i - 4) * 0.4 + (Math.random() - 0.5) * 0.3, q = hl + 0.2 + Math.random() * 0.5; land.addSnow(ex + fx * q + lx * u, ez + fz * q + lz * u, hp.front / 9, 0.8); } hp.draw(ex, ez, fx, fz); if (hp.vol < 0.05) return v;
    for (let k = ds * 22; k > 0; k--) if (Math.random() < k) { const u = (Math.random() - 0.5) * W, h = land.topH(ex + lx * u, ez + lz * u) + cr; clod(ex + lx * u + fx * 0.6, h, ez + lz * u + fz * 0.6, fx * (this.spd + 0.5 + Math.random() * 0.8), 0.3 + Math.random() * 0.6, fz * (this.spd + 0.5 + Math.random() * 0.8), 5); }
    if (Math.random() < 0.5) puff(ex + lx * (Math.random() - 0.5) * W + fx * 0.8, cutY + 0.4 + cr * 0.6, ez + lz * (Math.random() - 0.5) * W + fz * 0.8, fx * 1.2, 0.5, fz * 1.2, COL.snow, 1.3, 0.02); return v;
  }
  /** Otval oldidagi yuk hajmi (m³): tig' sathidan yuqoridagi tuproq, 0…1.6 m oldinda */
  measureLoad() {
    this.group.updateMatrixWorld(true); let v = 0;
    for (let a = 0; a < 7; a++) for (let b = 0; b < 4; b++) {
      this.blade.localToWorld(tA.set(-1.6 + a * 0.53, 0.03, 0.35 + b * 0.4));
      if (!fieldAt(tA.x, tA.z)) continue;
      const h = land._lerp(land.H, tA.x, tA.z); v += (Math.max(0, Math.min(h - tA.y, 1.5)) + 0.3 * clamp(land.snowAt(tA.x, tA.z) - Math.max(0, tA.y - h) - land.G, 0, 1.8)) * 0.53 * 0.4;
    }
    this.load = this.bladeH > 0.75 ? 0 : (this.heap ? this.heap.vol : 0) + (this.heapS ? this.heapS.vol * 0.35 : 0) + v * 0.25;
  }
  /** Orqaga yurish (back-drag): otval do'ngchalarni kesib, chuqurchalarga yoyadi */
  backDrag(ds, fx, fz, lx, lz) {
    for (let i = 0; i < 8; i++) {
      this.blade.localToWorld(tA.set(-1.55 + i * 0.44, 0.03, -0.2));
      const fld = fieldAt(tA.x, tA.z); if (!fld) continue;
      const top = terrainH(tA.x, tA.z); if (top <= tA.y + 0.02) continue;
      const got = fld.remove(tA.x, tA.z, Math.min(top - tA.y, 0.4) * 0.44 * (ds * 1.2 + 0.01), 0.3);
      if (got > 0) fld.add(tA.x - fx * 0.6, tA.z - fz * 0.6, got, 0.7);
    }
  }
  updateCockpit(dt) {
    const ck = this.ck, i = this.inp || {}, k = 1 - Math.exp(-12 * dt), A = 0.38;
    ck.jl.rotation.x = lerp(ck.jl.rotation.x, -(i.y || 0) * A, k); ck.jl.rotation.z = lerp(ck.jl.rotation.z, -(i.x || 0) * A, k);
    ck.jr.rotation.x = lerp(ck.jr.rotation.x, -(i.blade || 0) * A, k);
    runWipers(ck.wipers, ck.wst, dt, 2.2);
  }
  updateVisual() {
    for (let i = 0; i < 2; i++) {
      this.armA[i].getWorldPosition(tA); this.armB[i].getWorldPosition(tB); this.group.worldToLocal(tA); this.group.worldToLocal(tB); setBeam(this.arms[i], tA, tB);
    }
    for (const h of this.lifts) h.update(); for (const h of this.angH) h.update(); for (const h of this.ripH) h.update();
    for (const l of this.ripL) setBeam(l.m, l.a, tB.copy(l.b).add(this.ripG.position).clone());
    this.beltMats.forEach((m, i) => { const d = beltDist(m); this.chains[i].set(d); this.sprk[i].rotation.x = d / 0.36; this.idl[i * 2].rotation.x = this.idl[i * 2 + 1].rotation.x = d / 0.37; });
    this.updateCockpit(this._dt || 1 / 60);
  }
}

/* ======================= LESOVOZ (yog'och tashuvchi fura) ======================= */
export class TimberTruck extends Vehicle {
  constructor() {
    super({ name: 'Lesovoz', icon: '🚚', halfL: 3.4, halfW: 1.15, camH: 3.4, camD: 24,
      circles: [{ z: 3, r: 1.35 }, { z: 0.9, r: 1.35 }, { z: -1.4, r: 1.35 }],
      markPts: [{ x: 1.03, z: 2.85, w: 0.4 }, { x: -1.03, z: 2.85, w: 0.4 }, { x: 0.93, z: -1.6, w: 0.65 }, { x: -0.93, z: -1.6, w: 0.65 }] });
    this.fuel = 100; this.massT = 16; this.pull = 24; this.nLogs = 0; this.TL = 10.0;
    this.R = new THREE.Vector3(); this.extra = []; this.lastR = { vf: 0, yawRate: 0, s: { mud: 0, rain: 0 } };
    const g = this.group;
    this.blob(3.4, 8);
    for (const sx of [-0.46, 0.46]) box(g, [0.14, 0.3, 7.0], [sx, 0.98, 0.45], MAT.chassis);
    this.ck = kamazCab(g, 0, MAT.blue).ck;
    chassisDetail(g, [2.85], [-0.9, -2.25]);
    for (const sd of [-1, 1]) {
      for (const z of [-0.9, -2.25]) arch(g, 0.74, 0.66, [sd * 0.95, 0.58, z], MAT.plastic, z < -2 ? 0.6 : 0.2, z < -2 ? Math.PI - 0.1 : Math.PI - 0.6);
      box(g, [0.62, 0.42, 0.025], [sd * 0.98, 0.6, -3.05], MAT.black); box(g, [0.5, 0.05, 0.01], [sd * 0.98, 0.72, -3.065], MAT.white, false);
      rbox(g, [0.5, 0.18, 0.08], [sd * 0.9, 1.1, -3.08], MAT.black, 0.03, false); for (const [lx, m] of [[1.06, MAT.redLamp], [0.9, MAT.amber], [0.74, MAT.redLamp]]) cyl(g, 0.06, 0.06, 0.02, [sd * lx, 1.1, -3.13], m, [Math.PI / 2, 0, 0], 16, false);
      rbox(g, [0.62, 0.03, 0.9], [sd * 0.5, 1.16, 0.55], MAT.steelDark, 0.01, false);
      hose(g, [[sd * 0.2, 1.5, 1.2], [sd * 0.34, 1.15, 0.4], [sd * 0.3, 1.3, -0.5], [sd * 0.2, 1.42, -1.3]], 0.022, sd > 0 ? MAT.red : MAT.blue);
    }
    // egar (fifth wheel)
    cyl(g, 0.62, 0.62, 0.1, [0, 1.3, -1.55], MAT.steelDark, [0, 0, 0], 24);
    for (const sd of [-1, 1]) { const r = box(g, [0.2, 0.06, 0.9], [sd * 0.38, 1.24, -2.25], MAT.steelDark); r.rotation.x = -0.25; }
    // kabina ortidagi himoya panjarasi
    for (const sx of [-1.12, 1.12]) rbox(g, [0.13, 2.5, 0.13], [sx, 2.4, 1.3], MAT.steelDark, 0.02); rbox(g, [2.4, 0.13, 0.13], [0, 3.62, 1.3], MAT.steelDark, 0.02); rbox(g, [2.4, 0.13, 0.13], [0, 1.4, 1.3], MAT.steelDark, 0.02);
    for (let i = 0; i < 9; i++) box(g, [0.035, 2.1, 0.035], [-0.9 + i * 0.225, 2.5, 1.3], MAT.steelDark, false); for (let i = 0; i < 4; i++) box(g, [2.2, 0.05, 0.045], [0, 1.85 + i * 0.44, 1.3], MAT.steelDark, false);
    for (const sx of [-0.95, 0.95]) { rbox(g, [0.24, 0.16, 0.1], [sx, 3.76, 1.3], MAT.black, 0.02); lamp(g, MAT.lamp, [0.19, 0.11, 0.02], [sx, 3.76, 1.245]); }
    // baklar, glushitel
    cyl(g, 0.34, 0.34, 1.25, [1.02, 0.98, 0.65], MAT.alu, [Math.PI / 2, 0, 0], 20);
    for (const z of [0.25, 1.05]) cyl(g, 0.355, 0.355, 0.05, [1.02, 0.98, z], MAT.black, [Math.PI / 2, 0, 0], 20, false);
    rbox(g, [0.5, 0.48, 0.85], [-1.0, 0.98, 0.7], MAT.black, 0.04);
    cyl(g, 0.085, 0.085, 2.6, [-1.04, 2.6, 1.55], MAT.chrome, [0, 0, 0], 16);
    cyl(g, 0.12, 0.12, 0.95, [-1.04, 2.25, 1.55], MAT.steelDark, [0, 0, 0], 16); this.exhaust = anchor(g, [-1.04, 3.95, 1.55]);
    this.hitch = anchor(g, [0, 1.36, -1.55]);
    freeze(g);
    for (const sd of [-1, 1]) {
      this.addWheel(heavyWheel(0.58, 0.36, { side: sd, rimMat: MAT.rim, nuts: 10 }), sd * 1.05, 0.58, 2.85, true);
      for (const z of [-0.9, -2.25]) this.addWheel(heavyWheel(0.58, 0.3, { side: sd, dual: true, rimMat: MAT.rim, nuts: 10 }), sd * 1.08, 0.58, z);
    }
    this.head = headLight(g, 4.2);
    // --- yarim tirkama (sahnada alohida; kelib chiqishi — shkvoren nuqtasi)
    const tr = this.trl = new THREE.Group(); scene.add(tr);
    for (const sx of [-0.48, 0.48]) box(tr, [0.2, 0.42, 12.2], [sx, -0.12, -6.1], MAT.chassis);
    box(tr, [2.4, 0.22, 1.3], [0, -0.02, -0.5], MAT.chassis);
    for (let z = -2.5; z > -12; z -= 1.5) box(tr, [1.0, 0.12, 0.12], [0, -0.1, z], MAT.chassis, false);
    for (const z of [-1.3, -4.3, -7.4, -10.5]) {
      rbox(tr, [2.55, 0.22, 0.28], [0, 0.18, z], MAT.steelDark, 0.04); for (let i = 0; i < 9; i++) box(tr, [0.05, 0.07, 0.2], [-1.0 + i * 0.25, 0.31, z], MAT.steel, false);
      for (const sd of [-1, 1]) {
        const st = rbox(tr, [0.12, 2.35, 0.15], [sd * 1.22, 1.42, z], MAT.steelDark, 0.025); st.rotation.z = -sd * 0.04; for (const q of [-1, 1]) strut(tr, sd * 1.2, [z + q * 0.36, 0.2], [z + q * 0.05, 0.95], 0.06, 0.07, MAT.steelDark, false);
        box(tr, [0.14, 0.12, 0.16], [sd * 1.27, 2.62, z], MAT.yellow, false);
      }
    }
    for (const sd of [-1, 1]) {
      box(tr, [0.12, 0.95, 0.12], [sd * 0.62, -0.62, -1.7], MAT.steelDark); box(tr, [0.3, 0.06, 0.3], [sd * 0.62, -1.08, -1.7], MAT.steelDark, false);
      pipe(tr, [[sd * 1.15, -0.3, -2.4], [sd * 1.15, -0.3, -7.6]], 0.035, MAT.alu, true); pipe(tr, [[sd * 1.15, -0.62, -2.4], [sd * 1.15, -0.62, -7.6]], 0.035, MAT.alu, true); for (const q of [-2.6, -5, -7.4]) box(tr, [0.6, 0.45, 0.05], [sd * 0.86, -0.4, q], MAT.steelDark, false);
      for (const z of [-3, -6, -9]) lamp(tr, MAT.amber, [0.03, 0.06, 0.1], [sd * 1.27, -0.2, z]);
      lamp(tr, MAT.redLamp, [0.16, 0.1, 0.02], [sd * 0.95, -0.42, -12.25]); lamp(tr, MAT.amber, [0.1, 0.1, 0.02], [sd * 0.75, -0.42, -12.25]);
      box(tr, [0.55, 0.5, 0.03], [sd * 1.0, -0.6, -12.1], MAT.black);
    }
    rbox(tr, [2.36, 0.16, 0.13], [0, -0.66, -12.2], MAT.steelDark, 0.03); hazard(tr, 2.3, 0.12, [0, -0.66, -12.272], 10);
    box(tr, [0.5, 0.12, 0.02], [0, -0.42, -12.26], MAT.white, false);
    freeze(tr);
    this.twheels = [];
    for (const z of [-8.7, -10.0, -11.3]) {
      cyl(tr, 0.08, 0.08, 1.8, [0, -0.86, z], MAT.chassis, [0, 0, Math.PI / 2], 8, false);
      for (const sd of [-1, 1]) { const w = heavyWheel(0.5, 0.4, { side: sd, rimMat: MAT.rim, nuts: 10 }); w.outer.position.set(sd * 1.04, -0.86, z); arch(tr, 0.62, 0.48, [sd * 1.02, -0.86, z], MAT.plastic, 0.4, Math.PI - 0.4); tr.add(w.outer); this.twheels.push(w); }
    }
    this.trlRear = anchor(tr, [0, -0.6, -12.3]);
    this.slots = [];
    for (let l = 0; l < 5; l++) { const n = l % 2 ? 4 : 5; for (let c = 0; c < n; c++) this.slots.push({ x: (c - (n - 1) / 2) * 0.46, y: 0.53 + l * 0.4, z: -5.95, log: null }); }   // xodalar bir-birining orasiga o'tiradi
    this.strap = false; this.straps = new THREE.Group(); tr.add(this.straps);
  }
  setPose(x, z, yaw) { super.setPose(x, z, yaw); if (this.trl) this.placeTrailer(true); }
  place(dt, snap) { super.place(dt, snap); if (this.trl) this.placeTrailer(!!snap); }
  placeTrailer(snap) {
    this.group.updateMatrixWorld(true); this.hitch.getWorldPosition(tA);
    const L = this.TL;
    if (snap) this.R.set(tA.x - Math.sin(this.yaw) * L, 0, tA.z - Math.cos(this.yaw) * L);
    const ox = this.R.x, oz = this.R.z;
    let dx = tA.x - this.R.x, dz = tA.z - this.R.z;
    let ty = Math.atan2(dx, dz), rel = wrapA(ty - this.yaw);
    if (Math.abs(rel) > 1.35) { rel = Math.sign(rel) * 1.35; ty = this.yaw + rel; }
    this.R.set(tA.x - Math.sin(ty) * L, 0, tA.z - Math.cos(ty) * L);
    this.trlYaw = ty;
    const lx = Math.cos(ty), lz = -Math.sin(ty);
    const sinkY = this.sink * 0.55;
    const ay = terrainH(this.R.x, this.R.z) + 0.5 - sinkY;
    const hl = terrainH(this.R.x + lx, this.R.z + lz), hr = terrainH(this.R.x - lx, this.R.z - lz);
    const p = Math.atan2(tA.y - 0.86 - ay, L), roll = clamp(Math.atan2(hl - hr, 2), -0.4, 0.4);
    const tr = this.trl; tr.position.copy(tA);
    this.trlRoll = lerp(this.trlRoll || 0, roll, snap ? 1 : 0.2);
    tr.rotation.set(-p, ty, this.trlRoll, 'YXZ');
    const moved = Math.hypot(this.R.x - ox, this.R.z - oz) * Math.sign(Math.sin(ty) * (this.R.x - ox) + Math.cos(ty) * (this.R.z - oz) || 1);
    if (!snap) for (const w of this.twheels) w.spin.rotation.x += moved / w.r;
    this.extra.length = 0;
    for (const t of [0.2, 0.45, 0.7, 0.95, 1.15]) this.extra.push({ x: tA.x + (this.R.x - tA.x) * t, z: tA.z + (this.R.z - tA.z) * t, r: 1.35 });
  }
  /** Yukni tasmalar bilan bog'lash */
  setStrap(on) {
    this.strap = on; for (const m of [...this.straps.children]) { m.geometry.dispose(); this.straps.remove(m); } if (!on) return;
    const top = Math.max(0.5, ...this.slots.filter(s => s.log).map(s => s.y)) + 0.24, n = this.slots.filter(s => s.log && s.y > top - 0.3).length * 0.23;
    for (const z of [-2.9, -5.9, -8.9]) hose(this.straps, [[-1.32, 0.05, z], [-1.3, Math.min(1, top * 0.5), z], [-Math.min(1.1, n + 0.25), top - 0.1, z], [0, top, z], [Math.min(1.1, n + 0.25), top - 0.1, z], [1.3, Math.min(1, top * 0.5), z], [1.32, 0.05, z]], 0.03, MAT.amber);
  }
  cap() { return TRAILER_SLOTS + 5 * ((G.state.up && G.state.up.trl) || 0); }
  freeSlot() { const c = this.cap(); return this.slots.find((s, i) => i < c && !s.log); }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const logsT = this.nLogs * LOG_T, cap = this.cap() * LOG_T;
    this.massT = 16 + logsT;
    this.lastR = driveWheeled(this, dt, inp, { kw: 290 + 40 * G.state.up.motor, vmax: 21, drive: 0.72, m0: 16, mass: 16 + logsT, wb: 4.9, tire: G.state.up.tire, mudLoad: 0.6 + 0.45 * logsT / cap, loadRatio: 0.35 + 0.65 * logsT / cap, canDrive: true });
    this.place(dt); smoke(this);
  }
  cabView() { return { frame: this.group, pos: [0.55, 2.86, 2.74], pitch: -0.23 }; }
  updateVisual() { truckCockpit(this, this._dt || 1 / 60, this.nLogs > 0); }
}

/* ======================= YOG'OCH KRANI (changakli manipulyator) ======================= */
export class LogLoader extends Vehicle {
  constructor() {
    super({ name: "Yog'och krani", icon: '🦾', halfL: 2.0, halfW: 1.4, camH: 3.6, camD: 17,
      circles: [{ z: -1.1, r: 1.6 }, { z: 1.1, r: 1.6 }], markPts: [{ x: 1.15, z: 0, w: 0.52 }, { x: -1.15, z: 0, w: 0.52 }] });
    this.spd = 0; this.boomA = 0.55; this.stickA = 1.75; this.rot = 0; this.grip = 0; this.closed = false; this.sway = [0, 0, 0, 0]; this.massT = 18; this.pull = 28; this.held = 0;
    const g = this.group, Gm = MAT.yellow, K = MAT.black, SD = MAT.steelDark;
    this.blob(3.4, 4.8);
    trackBase(this, { x: 1.18, w: 0.56, z: 1.6 });
    freeze(g);
    const t = this.turret = new THREE.Group(); t.position.y = 1.1; g.add(t);
    mesh(t, planBody(roundPlan(-1.26, 1.26, -2.05, 1.2, 0.1), 0.14, 0.02), MAT.chassis);
    mesh(t, planBody(roundPlan(-1.3, 1.3, -2.2, -1.5, 0.3), 0.86, 0.07), Gm, [0, 0.14, 0]);                      // qarshi og'irlik
    mesh(t, planBody(roundPlan(-1.28, 1.28, -1.52, -0.15, 0.05), 0.84, 0.05), Gm, [0, 0.14, 0]);
    mesh(t, sideProfile([[-1.85, 0.96], [-1.78, 1.18], [-0.78, 1.18], [-0.68, 0.96]], 1.5, 0.05), MAT.chassis, [-0.2, 0, 0]);
    for (let k = 0; k < 10; k++) box(t, [0.03, 0.03, 0.62], [-0.8 + k * 0.075, 1.215, -1.3], K, false);
    for (const sd of [-1, 1]) {
      for (const z of [-1.5, -0.86, -0.17]) box(t, [0.012, 0.76, 0.014], [sd * 1.282, 0.56, z], K, false); rbox(t, [0.02, 0.1, 0.13], [sd * 1.285, 0.66, -1.2], SD, 0.008, false);
      for (let k = 0; k < 7; k++) box(t, [0.014, 0.025, 0.42], [sd * 1.285, 0.34 + k * 0.05, -0.5], K, false);
      rbox(t, [0.26, 0.13, 0.05], [sd * 0.92, 0.42, -2.19], K, 0.02, false); lamp(t, MAT.redLamp, [0.2, 0.08, 0.02], [sd * 0.92, 0.42, -2.22]);
      pipe(t, [[sd * 0.5 - 0.09, 1.0, -1.85], [sd * 0.5 - 0.09, 1.08, -1.85], [sd * 0.5 + 0.09, 1.08, -1.85], [sd * 0.5 + 0.09, 1.0, -1.85]], 0.018, SD);
    }
    rbox(t, [0.62, 0.62, 1.25], [-0.94, 0.45, 0.5], Gm, 0.05); guard(t, [[-1.22, 0.98, -0.2], [-1.22, 0.98, -1.4]], 0.4, K, 0.018);
    cyl(t, 0.075, 0.075, 0.26, [-0.7, 1.32, -1.62], SD, [0, 0, 0], 14); hose(t, [[-0.7, 1.42, -1.62], [-0.7, 1.53, -1.64], [-0.7, 1.6, -1.73]], 0.07, SD, true); this.exhaust = anchor(t, [-0.7, 1.68, -1.8]);
    // ko'tarilgan kabina ustuni, narvon, supa
    mesh(t, sideProfile([[-0.1, 0.14], [0.0, 1.2], [1.12, 1.2], [1.12, 0.9], [0.86, 0.14]], 0.84, 0.04), MAT.chassis, [0.74, 0, 0]);
    ladder(t, [1.26, 0.2, 0.05], [1.26, 1.15, -0.05], 0.05, 4); for (let i = 0; i < 4; i++) box(t, [0.16, 0.03, 0.4], [1.24, 0.3 + i * 0.26, 0.3], SD, false);
    const X0 = 0.24, X1 = 1.24;
    shellCab(t, { x0: X0, x1: X1, side: [[-0.22, 1.2], [-0.22, 3.04], [0.98, 3.04], [1.3, 2.12], [1.34, 1.56], [1.24, 1.2]],
      windows: [[[-0.12, 2.08], [-0.12, 2.94], [0.22, 2.94], [0.22, 2.08]], [[0.32, 1.58], [0.32, 2.94], [0.92, 2.94], [1.2, 2.12], [1.22, 1.58]]],
      front: [[1.01, 3.03], [1.33, 2.12], [1.36, 1.56]], rear: [-0.2, 1.2, 3.0, 2.1], roof: [-0.26, 1.04, 3.09, 0.12, 0.06] });
    box(t, [X1 - X0, 0.36, 0.05], [0.74, 1.38, 1.3], Gm, false); for (const x of [X0 - 0.005, X1 + 0.005]) box(t, [0.03, 0.34, 1.46], [x, 1.38, 0.52], Gm, false);
    cutParts(t, () => { for (let i = 0; i < 5; i++) { const l = pipe(t, [[X0 + 0.1 + i * 0.2, 3.02, 1.08], [X0 + 0.1 + i * 0.2, 2.12, 1.42]], 0.012, K); } });   // old himoya panjarasi
    cutParts(t, () => { pipe(t, [[X0, 3.04, 1.06], [X1, 3.04, 1.06]], 0.02, K); pipe(t, [[X0, 2.1, 1.43], [X1, 2.1, 1.43]], 0.02, K); });
    pipe(t, [[1.24, 2.9, 1.1], [1.42, 2.86, 1.2], [1.42, 2.6, 1.2]], 0.014); rbox(t, [0.18, 0.28, 0.05], [1.42, 2.58, 1.22], MAT.plastic, 0.02, false); box(t, [0.15, 0.24, 0.01], [1.42, 2.58, 1.19], MAT.mirror, false);
    const ck = this.ck = opInterior(t, 0.74, 1.235, 0.32, { hw: 0.46, zf: 0.99, h: 1.74, tracks: true, ozf: 0.62 });
    ck.wipers = [{ arm: wiper(t, [0.4, 1.66, 1.39], 0.8, 0), rest: -1.5, dir: 1, sweep: 1.5 }]; ck.wst = { ph: 0 };
    cyl(t, 0.06, 0.08, 0.14, [1.0, 3.22, 0.0], MAT.amber, [0, 0, 0], 12, false);
    for (const x of [0.42, 1.08]) { rbox(t, [0.2, 0.1, 0.08], [x, 3.17, 1.06], K, 0.02, false); lamp(t, MAT.lamp, [0.16, 0.075, 0.02], [x, 3.17, 1.105]); }
    // ustun va strela
    for (const x of [-0.53, 0.03]) mesh(t, sideProfile([[0.1, 0.12], [0.3, 1.1], [0.6, 1.62], [0.98, 1.62], [1.2, 1.2], [1.35, 0.6], [1.62, 0.58], [1.64, 0.12]], 0.09, 0.015), Gm, [x, 0, 0]);
    rbox(t, [0.5, 0.7, 0.3], [-0.25, 0.5, 0.4], Gm, 0.04);
    freeze(t);
    const PI2 = Math.PI / 2, boom = this.boom = new THREE.Group(); boom.position.set(-0.25, 1.42, 0.8); t.add(boom);
    mesh(boom, sideProfile([[-0.3, 0], ...curve([[-0.1, 0.24], [0.9, 0.4], [2.0, 0.62], [2.6, 0.64], [3.6, 0.46], [5.2, 0.22]]), [5.52, 0], ...curve([[5.35, -0.19], [3.7, 0.04], [2.6, 0.16], [1.8, 0.06], [0.8, -0.16], [-0.1, -0.25]])], 0.42, 0.035), Gm);
    cyl(boom, 0.13, 0.13, 0.66, [0, 0, 0], SD, [0, 0, PI2], 16);
    for (const sd of [-1, 1]) {
      cyl(boom, 0.17, 0.17, 0.05, [sd * 0.225, 0, 5.3], Gm, [0, 0, PI2], 20, false); mesh(boom, sideProfile([[1.4, -0.1], [1.55, -0.34], [1.8, -0.34], [2.1, 0.02]], 0.05, 0.01), Gm, [sd * 0.13, 0, 0]); mesh(boom, sideProfile([[2.05, 0.55], [2.2, 0.86], [2.42, 0.86], [2.6, 0.58]], 0.05, 0.01), Gm, [sd * 0.13, 0, 0]);
      for (const x of [0.15, 0.09]) hose(boom, [[sd * x, 0.36, 0.1], [sd * x, 0.48, 0.9], [sd * x, 0.7, 2.0], [sd * x, 0.72, 2.6], [sd * x, 0.54, 3.6], [sd * x, 0.31, 5.1]], 0.022);
      box(boom, [0.012, 0.44, 0.025], [sd * 0.216, 0.24, 1.2], MAT.yellowDark, false); box(boom, [0.012, 0.42, 0.025], [sd * 0.216, 0.26, 3.6], MAT.yellowDark, false);
    }
    for (const z of [0.8, 1.7, 3.2, 4.4]) box(boom, [0.38, 0.03, 0.05], [0, z < 1 ? 0.48 : z < 2 ? 0.66 : z < 4 ? 0.65 : 0.44, z], SD, false);
    rbox(boom, [0.07, 0.14, 0.18], [0.26, 0.48, 2.1], K, 0.02, false); lamp(boom, MAT.lamp, [0.05, 0.1, 0.02], [0.26, 0.48, 2.2]);
    freeze(boom);
    const stick = this.stick = new THREE.Group(); stick.position.set(0, 0, 5.3); boom.add(stick);
    mesh(stick, sideProfile([[-0.62, 0.22], [-0.55, 0.42], [-0.35, 0.44], [0.4, 0.34], [2.0, 0.22], [4.5, 0.12], [4.7, 0.02], [4.7, -0.1], [4.5, -0.15], [1.8, -0.22], [0.3, -0.26], [-0.1, -0.2], [-0.3, 0.0]], 0.32, 0.03), Gm);
    cyl(stick, 0.1, 0.1, 0.52, [0, 0, 0], SD, [0, 0, PI2], 16); cyl(stick, 0.06, 0.06, 0.38, [0, 0.35, -0.48], SD, [0, 0, PI2], 12, false);
    for (const sd of [-1, 1]) hose(stick, [[sd * 0.1, 0.44, -0.3], [sd * 0.1, 0.4, 0.4], [sd * 0.1, 0.27, 2.0], [sd * 0.1, 0.17, 4.4], [sd * 0.08, 0.0, 4.75], [sd * 0.12, -0.3, 4.7]], 0.02);
    for (const z of [1.0, 2.4, 3.8]) box(stick, [0.28, 0.03, 0.05], [0, 0.31 - z * 0.03, z], SD, false);
    freeze(stick);
    // rotator va changak (doim tik osilib turadi)
    const hang = this.hang = new THREE.Group(); hang.position.set(0, -0.05, 4.6); stick.add(hang);
    cyl(hang, 0.06, 0.06, 0.34, [0, 0, 0], SD, [0, 0, PI2], 12, false); for (const x of [-0.11, 0.11]) box(hang, [0.05, 0.36, 0.14], [x, -0.16, 0], SD);
    cyl(hang, 0.17, 0.17, 0.2, [0, -0.44, 0], SD, [0, 0, 0], 24); cyl(hang, 0.21, 0.21, 0.05, [0, -0.36, 0], K, [0, 0, 0], 24, false);
    rbox(hang, [0.5, 0.2, 0.56], [0, -0.64, 0], Gm, 0.05); for (const z of [-0.26, 0.26]) rbox(hang, [0.62, 0.26, 0.06], [0, -0.7, z], Gm, 0.02);
    this.jaws = [];
    const claw = [...curve([[-0.06, 0.08], [0.24, 0.02], [0.5, -0.28], [0.56, -0.62], [0.36, -0.94], [0.02, -1.1]], 18), ...curve([[0.04, -1.04], [0.3, -0.84], [0.42, -0.6], [0.36, -0.36], [0.16, -0.14], [-0.06, -0.08]], 18)];
    for (const sd of [-1, 1]) {
      const jaw = new THREE.Group(); jaw.position.set(sd * 0.13, -0.74, 0); hang.add(jaw);
      for (const z of (sd > 0 ? [-0.3, 0.3] : [-0.2, 0.2])) mesh(jaw, sideProfile(claw, 0.055, 0.012), SD, [0, 0, z], [0, sd * PI2, 0]);
      cyl(jaw, 0.05, 0.05, 0.66, [sd * 0.44, -0.3, 0], SD, [PI2, 0, 0], 12); cyl(jaw, 0.045, 0.045, 0.6, [sd * 0.47, -0.64, 0], SD, [PI2, 0, 0], 12); cyl(jaw, 0.06, 0.06, 0.7, [0, 0, 0], MAT.steel, [PI2, 0, 0], 12, false);
      this.jaws.push({ jaw, sd });
    }
    this.gp = anchor(hang, [0, -1.0, 0]);
    this.hyds = [
      new Hyd(t, anchor(t, [-0.25, 0.45, 1.3]), anchor(boom, [0, -0.28, 1.7]), 0.12, 0.075, 0.6),
      new Hyd(boom, anchor(boom, [0, 0.45, 2.3]), anchor(stick, [0, 0.35, -0.48]), 0.1, 0.065, 0.6)
    ];
    this.applyArm();
  }
  applyArm() {
    this.turret.rotation.y = this.swing; this.boom.rotation.x = -this.boomA; this.stick.rotation.x = this.stickA;
    this.group.updateMatrixWorld(true);
    this.stick.getWorldQuaternion(qA); qB.setFromEuler(eA.set(0, this.yaw + this.swing + this.rot, 0, 'YXZ')); if (this.sway[0] || this.sway[1]) qB.premultiply(qS.setFromEuler(eA.set(this.sway[0], 0, this.sway[1], 'XYZ')));
    this.hang.quaternion.copy(qA.invert().multiply(qB)); this.hang.updateMatrixWorld(true);
  }
  cabView() { return { frame: this.turret, pos: [0.74, 2.52, 0.52], pitch: -0.24 }; }
  /** Rotator va changak tebranishi: osma nuqta tezlansa, og'ir yuk orqada qoladi (mayatnik) */
  swayDyn(dt) {
    const s = this.sway, p = this.hang.getWorldPosition(tA), L = this._hp; if (!L) { this._hp = [p.x, p.z, 0, 0]; return; } if (dt < 1e-3) return;
    const vx = clamp((p.x - L[0]) / dt, -8, 8), vz = clamp((p.z - L[1]) / dt, -8, 8), ax = clamp((vx - L[2]) / dt, -6, 6), az = clamp((vz - L[3]) / dt, -6, 6), l = 1.5; this._hp = [p.x, p.z, vx, vz];
    s[2] += ((az - 9.8 * Math.sin(s[0])) / l - s[2] * 1.1) * dt; s[3] += ((-ax - 9.8 * Math.sin(s[1])) / l - s[3] * 1.1) * dt; for (const i of [0, 1]) { s[i] = clamp(s[i] + s[i + 2] * dt, -0.45, 0.45); if (Math.abs(s[i]) < 1e-4 && Math.abs(s[i + 2]) < 1e-3) s[i] = 0; }
  }
  toggleGrip() { this.closed = !this.closed; return this.closed; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    driveTracked(this, dt, inp, { vmax: 2.6, mudK: 0.3, acc: 2.5, turn: 0.7, x: 1.18, sinkK: 0.05, maxSink: 0.4 });
    this.place(dt);
    this.arm = 0;
    this.grip = lerp(this.grip, this.closed ? 1 - 0.13 * this.held : 0, 1 - Math.exp(-6 * dt)); this.swayDyn(dt);
    if (inp) {
      const old = [this.swing, this.boomA, this.stickA]; this.gp.getWorldPosition(tA); const c0 = tA.y - terrainH(tA.x, tA.z);
      const I = 1 + 0.25 * this.held, S = this.sv || (this.sv = {}), ds = this.servo('sw', (inp.swing || 0) * 0.75, dt, 2.6 / I, 4 / I), db = this.servo('bm', (inp.boom || 0) * 0.45, dt, 5 / I, 7), dk = this.servo('st', (inp.stick || 0) * 0.65, dt, 6, 9), cs = Math.cos(this.swing), sn = Math.sin(this.swing), e = db * 0.5 + dk * 0.15; this.servo('ro', (inp.rot || 0) * 1.3, dt, 6, 5);
      this.kick(0, (-e * cs + ds * 0.26 * sn) * I, (ds * 0.26 * cs + e * sn) * I); this.swing += S.sw * dt;
      this.boomA = clamp(this.boomA + S.bm * dt, -0.35, 1.2);
      this.stickA = clamp(this.stickA + S.st * dt, 0.35, 2.85);
      this.rot += S.ro * dt;
      this.applyArm(); this.gp.getWorldPosition(tA);
      const c1 = tA.y - terrainH(tA.x, tA.z); if (c1 < 0.15 && c1 < c0 - 1e-5) { /* faqat yerga botadigan harakat to'xtaydi, ko'tarish erkin */ [this.swing, this.boomA, this.stickA] = old; if (S.bm < -0.12) this.kick(0, 0.12); S.bm = S.st = S.sw = 0; this.applyArm(); }
      this.arm = (inp.swing || inp.boom || inp.stick || inp.rot) ? 1 : 0;
    } else this.applyArm();
    smoke(this, this.arm ? 1.5 : 1);
  }
  updateCockpit(dt) {
    const ck = this.ck, i = this.inp || {}, k = 1 - Math.exp(-12 * dt), A = 0.38;
    ck.jl.rotation.z = lerp(ck.jl.rotation.z, -(i.swing || 0) * A, k); ck.jl.rotation.x = lerp(ck.jl.rotation.x, (i.stick || 0) * A, k);
    ck.jr.rotation.x = lerp(ck.jr.rotation.x, -(i.boom || 0) * A, k); ck.jr.rotation.z = lerp(ck.jr.rotation.z, (i.rot || 0) * A, k);
    runWipers(ck.wipers, ck.wst, dt, 2.2);
  }
  updateVisual() {
    trackUpdate(this);
    for (const j of this.jaws) j.jaw.rotation.z = j.sd * (0.85 * (1 - this.grip) - 0.06);
    for (const h of this.hyds) h.update();
    this.updateCockpit(this._dt || 1 / 60);
  }
}
