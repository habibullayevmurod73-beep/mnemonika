/* Yangi texnika: Buldozer (qumni surib to'playdi), Lesovoz (tyagach + yog'och yarim tirkamasi), Yog'och krani (changakli manipulyator) */
import { THREE, G, T, MAT, scene, clamp, lerp, box, rbox, cyl, mesh, sideProfile, makeWheel, Hyd } from './core.js';
import { terrainH, baseH, surface, fieldAt, fields } from './world.js';
import { emit, puff, COL } from './fx.js';
import { Vehicle, driveWheeled, waterDrag, makeBelt, opCab, opInterior, kamazCab, chassisDetail, strut, planBody, runWipers, anchor, lamp, fender } from './vehicles.js';
import { IM, lever, wiper, screen, freeze } from './cockpit.js';

const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eA = new THREE.Euler();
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
  const hf = terrainH(v.x + fx * v.halfL, v.z + fz * v.halfL), hb = terrainH(v.x - fx * v.halfL, v.z - fz * v.halfL);
  const slope = (hf - hb) / (2 * v.halfL);
  const towedE = (v.towSpd || 0) > 0.2, wMul = waterDrag(v, s, dt, towedE);
  const target = wMul * thr * P.vmax * (1 - P.mudK * s.mud) * (1 - clamp(slope * Math.sign(thr), 0, 0.6)) * (1 - (v.drag || 0)) * (1 - 0.6 * v.sink);
  v.spd = lerp(v.spd, target, 1 - Math.exp(-P.acc * dt));
  const yr = -turn * P.turn * (1 - 0.4 * s.mud);
  v.yaw += yr * dt;
  v.vx = fx * v.spd; v.vz = fz * v.spd; v.x += v.vx * dt; v.z += v.vz * dt;
  for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1, m = v.beltMats[i], d = (v.spd + sd * -yr * P.x) * dt / 0.22; m.map.offset.x += d; m.normalMap.offset.x += d; }
  const towed = (v.towSpd || 0) > 0.2; v.towSpd = 0;
  if (s.mud > 0.05) v.sink = clamp(v.sink + dt * ((towed ? 0 : 1) * s.mud * P.sinkK - Math.abs(v.spd) * 0.05), 0, s.water > 0.18 ? 1 : P.maxSink); else v.sink = Math.max(0, v.sink - dt * 0.6);
  v.thr = Math.min(1, Math.abs(thr) + Math.abs(turn) * 0.6);
  v.splash(v.spd, s); v.trackMarks();
  return s;
}
function smoke(v, k = 1) {
  if (v.thr > 0.2 && Math.random() < (0.3 + v.thr * 0.4) * k) {
    v.exhaust.getWorldPosition(tA);
    puff(tA.x, tA.y, tA.z, (Math.random() - 0.5) * 0.4, 1.4 + Math.random(), (Math.random() - 0.5) * 0.4, v.thr > 0.8 ? COL.smoke : [0.3, 0.3, 0.3], 1.6, -0.05);
  }
}
/** Yuk mashinasi kabinasidagi asboblar (rul, strelkalar, pedallar, dvornik) */
function truckCockpit(v, dt, lampBlue = false) {
  const ck = v.ck, inp = v.inp || {}, vf = v.vf;
  ck.wheel.rotation.z = Math.PI - v.steer * 4.2;
  ck.speed.set(Math.abs(vf) * 3.6 / 100, dt);
  ck.rpm.set(0.27 + v.thr * 0.45 + Math.min(0.25, Math.abs(vf) * 0.012), dt);
  ck.fuel.set((v.fuel ?? 100) / 100, dt); ck.temp.set(0.5 + v.thr * 0.08, dt);
  const brk = inp.brake || (inp.y < 0 && vf > 0.3) || (inp.y > 0 && vf < -0.3);
  ck.gas.rotation.x = lerp(ck.gas.rotation.x, !brk && inp.y ? Math.abs(inp.y) * 0.4 : 0, 0.3);
  ck.brake.rotation.x = lerp(ck.brake.rotation.x, brk ? 0.45 : 0, 0.3);
  ck.gear.rotation.x = lerp(ck.gear.rotation.x, vf < -0.2 || (inp.y < 0 && vf < 0.3) ? 0.3 : Math.abs(vf) > 0.2 ? -0.28 : 0, 0.15);
  ck.lamps[0].color.setHex(brk ? 0xff3b30 : 0x3a0e0c);
  ck.lamps[1].color.setHex(v.sink > 0.4 ? 0xffb300 : 0x3a2a05);
  ck.lamps[2].color.setHex(v.head && v.head.intensity > 0 ? 0x34c759 : 0x0c2a12);
  ck.lamps[3].color.setHex(lampBlue ? 0x2f80ff : 0x0a1a3a);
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
      circles: [{ z: -1.3, r: 1.5 }, { z: 0.5, r: 1.5 }, { z: 2.6, r: 1.6 }],
      markPts: [{ x: 1.05, z: 0, w: 0.56 }, { x: -1.05, z: 0, w: 0.56 }] });
    this.spd = 0; this.bladeH = 0.35; this.massT = 20; this.pull = 75; this.moved = 0; this.pushed = 0; this.drag = 0; this.load = 0; this.contactL = 1.55; this.contactW = 1.0;
    const g = this.group, Y = MAT.yellow;
    this.blob(3.4, 6.4);
    this.beltMats = trackSet(g, { len: 2.9, r: 0.42, w: 0.56, x: 1.05, rollers: 6 });
    box(g, [1.45, 0.5, 3.3], [0, 0.62, 0], MAT.chassis);
    // gusenitsa ustidagi qanotlar (old uchi qiya), tutqichlar, zinapoya
    for (const sd of [-1, 1]) {
      mesh(g, sideProfile([[-1.75, 0.92], [1.45, 0.92], [1.7, 0.78], [1.7, 0.84], [1.45, 0.98], [-1.75, 0.98]], 0.66, 0.01), Y, [sd * 1.05, 0, 0]);
      box(g, [0.04, 0.04, 2.2], [sd * 1.36, 1.38, -0.55], MAT.black, false);
      for (const z of [-1.55, -0.45, 0.5]) box(g, [0.035, 0.42, 0.035], [sd * 1.36, 1.17, z], MAT.black, false);
      box(g, [0.3, 0.03, 0.22], [sd * 1.42, 0.62, -0.9], MAT.steelDark, false);
      box(g, [0.03, 0.34, 0.03], [sd * 1.56, 0.78, -0.9], MAT.steelDark, false);
      // ko'zgu
      box(g, [0.02, 0.02, 0.32], [sd * 0.78, 2.5, 0.2], MAT.black, false); box(g, [0.03, 0.22, 0.14], [sd * 0.8, 2.42, 0.36], MAT.chrome, false);
      // dvigatel yon panellari va faralari
      lamp(g, MAT.lamp, [0.05, 0.12, 0.16], [sd * 0.7, 1.3, 1.85]);
      box(g, [0.04, 0.5, 1.6], [sd * 0.69, 1.18, 1.05], MAT.steelDark, false);
    }
    // dvigatel kapoti, panjara, quvurlar
    mesh(g, sideProfile([[0.05, 0.9], [2.05, 0.9], [2.05, 1.4], [1.9, 1.52], [0.05, 1.6]], 1.38, 0.05), Y);
    box(g, [1.12, 0.42, 0.04], [0, 1.16, 2.08], MAT.black, false);
    for (const sx of [-0.62, 0.62]) box(g, [0.1, 0.52, 0.08], [sx, 1.16, 2.1], Y, false);
    box(g, [1.34, 0.08, 0.08], [0, 1.44, 2.1], Y, false); box(g, [1.34, 0.08, 0.08], [0, 0.92, 2.1], Y, false);
    for (let i = 0; i < 5; i++) box(g, [1.06, 0.025, 0.05], [0, 0.99 + i * 0.085, 2.1], MAT.steelDark, false);
    for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) box(g, [0.02, 0.3, 0.08], [sd * 0.7, 1.22, 0.5 + i * 0.25], MAT.black, false);
    cyl(g, 0.07, 0.07, 1.1, [-0.36, 2.12, 1.45], MAT.steelDark, [0, 0, 0], 10); cyl(g, 0.08, 0.075, 0.06, [-0.36, 2.69, 1.45], MAT.black, [0.3, 0, 0], 10, false);
    this.exhaust = anchor(g, [-0.36, 2.72, 1.45]);
    cyl(g, 0.09, 0.09, 0.3, [0.4, 1.72, 1.35], MAT.black); cyl(g, 0.15, 0.15, 0.18, [0.4, 1.92, 1.35], MAT.black, [0, 0, 0], 14);
    // kabina (orqada, markazda)
    opCab(g, { x0: -0.7, x1: 0.7, y0: 0.95, y1: 2.78, z0: -1.55, z1: 0.05, sill: 1.5, body: Y });
    const ck = this.ck = opInterior(g, 0, 0.975, -0.9);
    ck.wipers = [{ arm: wiper(g, [-0.56, 1.56, 0.07], 0.75, 0), rest: -0.05, dir: 1, sweep: -1.2 }]; ck.wst = { ph: 0 };
    cyl(g, 0.06, 0.08, 0.14, [0.45, 2.88, -0.9], MAT.amber, [0, 0, 0], 12, false);
    for (const sx of [-0.4, 0.4]) lamp(g, MAT.lamp, [0.18, 0.12, 0.05], [sx, 2.72, 0.1]);
    // orqa: yoqilg'i baki, riper (yer yumshatgich) — parallelogramm, tish, silindrlar
    rbox(g, [1.7, 0.6, 0.5], [0, 1.22, -1.85], Y, 0.05);
    cyl(g, 0.07, 0.07, 0.06, [0.5, 1.55, -1.85], MAT.black, [0, 0, 0], 12, false);
    box(g, [1.3, 0.5, 0.3], [0, 0.7, -2.0], MAT.steelDark);
    for (const sx of [-0.5, 0.5]) {
      strut(g, sx, [-2.05, 0.92], [-2.75, 0.78], 0.09, 0.12, MAT.steelDark);
      strut(g, sx, [-2.05, 0.5], [-2.75, 0.45], 0.09, 0.12, MAT.steelDark);
      strut(g, sx * 0.55, [-1.9, 1.2], [-2.7, 0.95], 0.08, 0.08, MAT.chrome, false);
      strut(g, sx * 0.55, [-1.9, 1.2], [-2.3, 1.08], 0.12, 0.12, MAT.steelDark, false);
    }
    box(g, [1.3, 0.22, 0.3], [0, 0.62, -2.8], Y);
    const sh = box(g, [0.12, 1.05, 0.28], [0, 0.42, -2.85], MAT.steelDark); sh.rotation.x = -0.12;
    const tip = box(g, [0.1, 0.1, 0.3], [0, -0.06, -2.74], MAT.steel, false); tip.rotation.x = 0.5;
    for (const sx of [-0.65, 0.65]) lamp(g, MAT.redLamp, [0.14, 0.1, 0.02], [sx, 1.42, -2.11]);
    for (const sx of [-0.45, 0.45]) lamp(g, MAT.lamp, [0.14, 0.1, 0.05], [sx, 2.72, -1.58]);
    for (const sd of [-1, 1]) box(g, [0.3, 0.04, 0.4], [sd * 0.82, 0.98, -0.6], MAT.steel, false);
    this.rearHitch = anchor(g, [0, 0.9, -3.0]);
    freeze(g);
    // pichoq (otval)
    const bl = this.blade = new THREE.Group(); bl.position.set(0, 0, 2.62); g.add(bl);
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
    const lip = box(bl, [3.4, 0.06, 0.22], [0, H + 0.02, zf(1) + 0.02], Y); lip.rotation.x = 0.35;
    // orqa karkas: gorizontal to'sinlar va vertikal qovurg'alar
    box(bl, [3.3, 0.16, 0.2], [0, 0.32, -0.26], Y); box(bl, [3.3, 0.14, 0.18], [0, 1.0, -0.22], Y);
    for (const x of [-1.25, -0.45, 0.45, 1.25]) box(bl, [0.08, 0.95, 0.28], [x, 0.66, -0.3], MAT.steelDark, false);
    freeze(bl);
    this.armA = [anchor(g, [-1.42, 0.42, -0.15]), anchor(g, [1.42, 0.42, -0.15])];
    this.armB = [anchor(bl, [-1.42, 0.34, -0.36]), anchor(bl, [1.42, 0.34, -0.36])];
    this.arms = [beam(g, 0.16, 0.24, Y), beam(g, 0.16, 0.24, Y)];
    // diagonal tirgak (chapda) va qiyalik silindri (o'ngda)
    this.braceB = [anchor(bl, [-1.05, 0.98, -0.32]), anchor(bl, [1.05, 0.98, -0.32])];
    this.braces = [beam(g, 0.1, 0.1, MAT.steelDark), beam(g, 0.07, 0.07, MAT.chrome)];
    for (const sd of [-1, 1]) cyl(g, 0.16, 0.16, 0.18, [sd * 1.42, 0.42, -0.15], MAT.steelDark, [0, 0, Math.PI / 2], 14);
    this.lifts = [new Hyd(g, anchor(g, [-0.72, 1.4, 1.75]), anchor(bl, [-0.72, 0.98, -0.32]), 0.09, 0.055, 0.62), new Hyd(g, anchor(g, [0.72, 1.4, 1.75]), anchor(bl, [0.72, 0.98, -0.32]), 0.09, 0.055, 0.62)];
    this.head = headLight(g, 2.2);
    this.applyBlade();
  }
  applyBlade() { this.blade.position.y = this.bladeH; this.blade.rotation.x = -0.02 - this.bladeH * 0.04; }
  cabView() { return { frame: this.group, pos: [0, 2.28, -0.95], pitch: -0.17 }; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    if (inp) this.bladeH = clamp(this.bladeH + (inp.blade || 0) * 0.65 * dt, -0.22, 1.05);
    this.arm = inp && inp.blade ? 1 : 0;
    driveTracked(this, dt, inp, { vmax: 3.3, mudK: 0.2, acc: 2.4, turn: 0.72, x: 1.05, sinkK: 0.03, maxSink: 0.3 });
    this.applyBlade(); this.place(dt);
    this.pushSand(dt); smoke(this, this.drag > 0.05 ? 2 : 1);
  }
  /** Haqiqiy surish: otval tig'i yo'lidagi qatlamni kesadi, tuproq otval oldida uyum (val) bo'lib yig'iladi va
   *  u bilan birga siljiydi; chetlardan yonga to'kilib izning ikki tomonida val qoladi; otval to'lsa — tepasidan oshib
   *  to'kiladi va gusenitsalar sirpanadi. Orqaga yurganda tushirilgan otval yuzani tekislaydi. */
  pushSand(dt) {
    this.moved = 0; this.loadT = (this.loadT || 0) + dt;
    const gy = this.y - this.sink * 0.65; this.refY = this.refY === undefined || Math.abs(this.refY - gy) > 3 ? gy : lerp(this.refY, gy, 1 - Math.exp(-0.7 * dt));
    if (this.loadT > 0.2) { this.loadT = 0; this.measureLoad(); }
    this.drag = lerp(this.drag, clamp(this.load / 6, 0, 1) * 0.6, 1 - Math.exp(-4 * dt));
    if (this.bladeH > 0.75) return;
    this.group.updateMatrixWorld(true);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx, ds = this.spd * dt;
    if (ds < 0) { if (this.bladeH < 0.2) this.backDrag(-ds, fx, fz, lx, lz); return; }
    if (ds < 0.002) return;
    const N = 12, W = 3.5, full = this.load > 6, bins = this._bins || (this._bins = new Float32Array(N));
    bins.fill(0);
    // tig' markazi (otval pastki qirrasi) — otval tuproqdan o'ta olmaydi: uning ostidagi va orqasidagi ortiqcha tuproq to'liq olinadi
    this.blade.localToWorld(tA.set(0, 0.03, 0.2));
    // avto-tekislash: tig' gusenitsalar yaqinda yurgan o'rtacha sathdan (refY) pastga sho'ng'imaydi
    const ex = tA.x, ez = tA.z, cutY = this.refY + this.bladeH + 0.02; let moved = 0, clr = null, src = null;
    for (const f of fields) { const v = f.scrape(ex, ez, cutY, fx, fz, W, -1.3, 0.08, bins); if (v > 0) { moved += v; if (!src || v > 0.01) src = f; } }
    if (moved > 0) for (const f of fields) f.setWall(ex, ez, fx, fz, W + 0.2, -1.6, 0.05);
    if (moved > 0) {
      clr = src.mesh.material === MAT.sand ? COL.sand : COL.dirt;
      const off = 0.4 + clamp(this.load / 6, 0, 1) * 0.55;
      for (let i = 0; i < N; i++) {
        const got = bins[i]; if (got <= 0) continue;
        const u = -W / 2 + W / N * (i + 0.5), edge = i === 0 || i === N - 1, side = i === 0 ? -1 : 1;
        // chetdagi ustunlar: bir qismi otval yonidan oqib chiqadi (izning ikki chetida val); to'la bo'lsa — ko'proq
        const spill = edge ? (full ? 0.5 : 0.07) : (full ? 0.1 : 0);
        const ax = ex + fx * off + lx * u * 0.8, az = ez + fz * off + lz * u * 0.8, tf = fieldAt(ax, az) || src;
        tf.add(ax, az, got * (1 - spill), 0.42);
        if (spill > 0) {
          const sx = edge ? side : (u < 0 ? -1 : 1), d = W / 2 + 0.75, bx = ex + lx * sx * d + fx * 0.1, bz = ez + lz * sx * d + fz * 0.1;
          (fieldAt(bx, bz) || src).add(bx, bz, got * spill, 0.5);
          if (Math.random() < 0.2) emit(bx, cutY + 0.7, bz, lx * sx * 0.8, 0.4 + Math.random() * 0.6, lz * sx * 0.8, clr, 0.9, 1);
        }
        if (this.onPush) this.onPush(ex + lx * u, ez + lz * u, ax, az, got);
      }
    }
    for (const f of fields) f.clearWall();
    this.moved = moved; this.pushed += moved;
    if (moved > 0 && clr) {
      // uyum ustidan kesaklar oldinga dumalaydi, past chang
      const n = Math.min(4, moved / Math.max(dt, 1e-3) * 0.6 * dt * 30);
      for (let k = 0; k < n; k++) {
        if (Math.random() > 0.55) continue;
        const u = (Math.random() - 0.5) * W * 0.9; this.blade.localToWorld(tA.set(u, 0.9 + Math.random() * 0.5, 0.55));
        emit(tA.x, tA.y, tA.z, fx * (0.8 + this.spd * 0.6) + (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.9, fz * (0.8 + this.spd * 0.6) + (Math.random() - 0.5) * 0.6, clr, 0.8 + Math.random() * 0.6, 1);
      }
      if (Math.random() < 0.18) { this.blade.localToWorld(tA.set((Math.random() - 0.5) * W, 0.3, 0.9)); puff(tA.x, tA.y, tA.z, fx * 0.5, 0.3, fz * 0.5, COL.dust, 2.2, -0.02); }
    }
    // otval to'lgan: gusenitsalar sirpanadi, orqaga tuproq otiladi
    if (full && this.inp && this.inp.y > 0.3 && Math.random() < 0.5) for (const sd of [-1, 1]) emit(this.x - fx * 2.3 + lx * sd * 1.05, this.y + 0.2, this.z - fz * 2.3 + lz * sd * 1.05, -fx * 2 + (Math.random() - 0.5), 1 + Math.random() * 1.5, -fz * 2 + (Math.random() - 0.5), clr || COL.dust, 1, 1);
  }
  /** Otval oldidagi yuk hajmi (m³): tig' sathidan yuqoridagi tuproq, 0…1.6 m oldinda */
  measureLoad() {
    this.group.updateMatrixWorld(true); let v = 0;
    for (let a = 0; a < 7; a++) for (let b = 0; b < 4; b++) {
      this.blade.localToWorld(tA.set(-1.6 + a * 0.53, 0.03, 0.35 + b * 0.4));
      if (!fieldAt(tA.x, tA.z)) continue;
      v += Math.max(0, Math.min(terrainH(tA.x, tA.z) - tA.y, 1.5)) * 0.53 * 0.4;
    }
    this.load = this.bladeH > 0.75 ? 0 : v;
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
      const p = tA.lerp(tB, 0.72).clone(); this.braceB[i].getWorldPosition(tB); this.group.worldToLocal(tB); setBeam(this.braces[i], p, tB);
    }
    for (const h of this.lifts) h.update();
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
      box(g, [0.75, 0.05, 2.7], [sd * 0.98, 1.22, -1.57], MAT.steelDark);
      box(g, [0.6, 0.5, 0.03], [sd * 0.98, 0.62, -3.0], MAT.black);
      box(g, [0.56, 0.5, 0.03], [sd * 1.0, 0.65, 1.95], MAT.black);
      rbox(g, [0.36, 0.16, 0.08], [sd * 0.95, 1.1, -3.05], MAT.black, 0.03, false);
      lamp(g, MAT.redLamp, [0.14, 0.1, 0.02], [sd * 1.02, 1.1, -3.1]); lamp(g, MAT.amber, [0.1, 0.1, 0.02], [sd * 0.86, 1.1, -3.1]);
    }
    // egar (fifth wheel)
    cyl(g, 0.62, 0.62, 0.1, [0, 1.3, -1.55], MAT.steelDark, [0, 0, 0], 24);
    for (const sd of [-1, 1]) { const r = box(g, [0.2, 0.06, 0.9], [sd * 0.38, 1.24, -2.25], MAT.steelDark); r.rotation.x = -0.25; }
    // kabina ortidagi himoya panjarasi
    for (const sx of [-1.0, 1.0]) box(g, [0.12, 2.2, 0.12], [sx, 2.4, 1.6], MAT.steelDark);
    for (let i = 0; i < 6; i++) box(g, [2.0, 0.06, 0.06], [0, 1.5 + i * 0.4, 1.6], MAT.steelDark, false);
    for (let i = 0; i < 5; i++) box(g, [0.05, 2.1, 0.05], [-0.8 + i * 0.4, 2.45, 1.6], MAT.steelDark, false);
    // baklar, glushitel
    cyl(g, 0.34, 0.34, 1.25, [1.02, 0.98, 0.65], MAT.alu, [Math.PI / 2, 0, 0], 20);
    for (const z of [0.25, 1.05]) cyl(g, 0.355, 0.355, 0.05, [1.02, 0.98, z], MAT.black, [Math.PI / 2, 0, 0], 20, false);
    rbox(g, [0.5, 0.48, 0.85], [-1.0, 0.98, 0.7], MAT.black, 0.04);
    cyl(g, 0.085, 0.085, 2.6, [-1.12, 2.6, 1.42], MAT.chrome, [0, 0, 0], 12);
    this.exhaust = anchor(g, [-1.12, 3.95, 1.42]);
    this.hitch = anchor(g, [0, 1.36, -1.55]);
    freeze(g);
    for (const sd of [-1, 1]) {
      this.addWheel(makeWheel(0.56, 0.42, { side: sd }), sd * 1.03, 0.56, 2.85, true);
      this.addWheel(makeWheel(0.56, 0.66, { side: sd, dual: true }), sd * 0.93, 0.56, -0.9);
      this.addWheel(makeWheel(0.56, 0.66, { side: sd, dual: true }), sd * 0.93, 0.56, -2.25);
    }
    this.head = headLight(g, 4.2);
    // --- yarim tirkama (sahnada alohida; kelib chiqishi — shkvoren nuqtasi)
    const tr = this.trl = new THREE.Group(); scene.add(tr);
    for (const sx of [-0.48, 0.48]) box(tr, [0.2, 0.42, 12.2], [sx, -0.12, -6.1], MAT.chassis);
    box(tr, [2.4, 0.22, 1.3], [0, -0.02, -0.5], MAT.chassis);
    for (let z = -2.5; z > -12; z -= 1.5) box(tr, [1.0, 0.12, 0.12], [0, -0.1, z], MAT.chassis, false);
    for (const z of [-1.3, -4.3, -7.4, -10.5]) {
      box(tr, [2.55, 0.22, 0.26], [0, 0.18, z], MAT.steelDark);
      for (const sd of [-1, 1]) {
        const st = box(tr, [0.12, 2.35, 0.14], [sd * 1.22, 1.42, z], MAT.steelDark); st.rotation.z = -sd * 0.04;
        box(tr, [0.14, 0.12, 0.16], [sd * 1.27, 2.62, z], MAT.yellow, false);
      }
    }
    for (const sd of [-1, 1]) {
      box(tr, [0.12, 0.95, 0.12], [sd * 0.62, -0.62, -1.7], MAT.steelDark); box(tr, [0.3, 0.06, 0.3], [sd * 0.62, -1.08, -1.7], MAT.steelDark, false);
      box(tr, [0.62, 0.05, 4.1], [sd * 1.0, -0.26, -10.0], MAT.steelDark);
      for (const z of [-3, -6, -9]) lamp(tr, MAT.amber, [0.03, 0.06, 0.1], [sd * 1.27, -0.2, z]);
      lamp(tr, MAT.redLamp, [0.16, 0.1, 0.02], [sd * 0.95, -0.42, -12.25]); lamp(tr, MAT.amber, [0.1, 0.1, 0.02], [sd * 0.75, -0.42, -12.25]);
      box(tr, [0.55, 0.5, 0.03], [sd * 1.0, -0.6, -12.1], MAT.black);
    }
    box(tr, [2.3, 0.15, 0.15], [0, -0.62, -12.2], MAT.steelDark);
    box(tr, [0.5, 0.12, 0.02], [0, -0.42, -12.26], MAT.white, false);
    freeze(tr);
    this.twheels = [];
    for (const z of [-8.7, -10.0, -11.3]) {
      cyl(tr, 0.08, 0.08, 1.8, [0, -0.86, z], MAT.chassis, [0, 0, Math.PI / 2], 8, false);
      for (const sd of [-1, 1]) { const w = makeWheel(0.5, 0.42, { side: sd }); w.outer.position.set(sd * 1.0, -0.86, z); tr.add(w.outer); this.twheels.push(w); }
    }
    this.trlRear = anchor(tr, [0, -0.6, -12.3]);
    this.slots = [];
    for (let l = 0; l < 4; l++) for (let c = 0; c < 5; c++) this.slots.push({ x: -0.92 + c * 0.46, y: 0.53 + l * 0.46, z: -5.95, log: null });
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
  cap() { return TRAILER_SLOTS + 5 * ((G.state.up && G.state.up.trl) || 0); }
  freeSlot() { const c = this.cap(); return this.slots.find((s, i) => i < c && !s.log); }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    const logsT = this.nLogs * LOG_T, cap = this.cap() * LOG_T;
    this.massT = 16 + logsT;
    this.lastR = driveWheeled(this, dt, inp, { power: 12.5 + 3 * G.state.up.motor, baseMass: 21, mass: 16 + logsT, wb: 4.9, tire: G.state.up.tire, mudLoad: 0.6 + 0.45 * logsT / cap, loadRatio: 0.35 + 0.65 * logsT / cap, canDrive: true });
    this.place(dt); smoke(this);
  }
  cabView() { return { frame: this.group, pos: [0.55, 2.82, 2.42], pitch: -0.1 }; }
  updateVisual() { truckCockpit(this, this._dt || 1 / 60, this.nLogs > 0); }
}

/* ======================= YOG'OCH KRANI (changakli manipulyator) ======================= */
export class LogLoader extends Vehicle {
  constructor() {
    super({ name: "Yog'och krani", icon: '🦾', halfL: 2.0, halfW: 1.4, camH: 3.6, camD: 17,
      circles: [{ z: -1.1, r: 1.6 }, { z: 1.1, r: 1.6 }], markPts: [{ x: 1.15, z: 0, w: 0.52 }, { x: -1.15, z: 0, w: 0.52 }] });
    this.spd = 0; this.boomA = 0.55; this.stickA = 1.75; this.rot = 0; this.grip = 0; this.closed = false; this.massT = 18; this.pull = 28; this.held = 0;
    const g = this.group, Gm = MAT.green;
    this.blob(3.4, 4.8);
    this.beltMats = trackSet(g, { len: 3.0, r: 0.4, w: 0.52, x: 1.15 });
    box(g, [1.8, 0.45, 2.2], [0, 0.66, 0], MAT.chassis);
    cyl(g, 0.95, 0.95, 0.22, [0, 0.98, 0], MAT.steelDark, [0, 0, 0], 28);
    freeze(g);
    const t = this.turret = new THREE.Group(); t.position.y = 1.1; g.add(t);
    const R = 1.25, ZC = -0.8, arc = (n, r = R) => { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; p.push([Math.cos(a) * r, ZC - Math.sin(a) * r]); } return p; };
    mesh(t, planBody([[1.25, 1.2], ...arc(16), [-1.25, 1.2]], 0.32, 0.04), Gm);
    mesh(t, planBody([...arc(16), [-R, ZC + 0.02], [R, ZC + 0.02]], 0.85, 0.06), Gm, [0, 0.32, 0]);
    mesh(t, planBody([...arc(16, R + 0.005), [-R, ZC + 0.02], [R, ZC + 0.02]], 0.08, 0), MAT.chassis, [0, 0.36, 0]);
    mesh(t, sideProfile([[ZC, 0.32], [-0.1, 0.32], [-0.1, 0.92], [-0.25, 1.05], [ZC, 1.08]], 2.45, 0.04), Gm);
    for (let i = 0; i < 5; i++) box(t, [1.0, 0.02, 0.05], [-0.55, 1.08, -0.7 + i * 0.1], MAT.black, false);
    cyl(t, 0.07, 0.07, 0.6, [-0.7, 1.35, -0.6], MAT.steelDark, [0, 0, 0], 10);
    this.exhaust = anchor(t, [-0.7, 1.68, -0.6]);
    lamp(t, MAT.redLamp, [0.12, 0.08, 0.02], [0.7, 0.9, ZC - 1.2]); lamp(t, MAT.redLamp, [0.12, 0.08, 0.02], [-0.7, 0.9, ZC - 1.2]);
    // ko'tarilgan kabina (o'rmon kranlarida yaxshi ko'rinish uchun)
    box(t, [0.9, 0.9, 1.25], [0.72, 0.76, 0.55], MAT.chassis);
    for (let i = 0; i < 4; i++) box(t, [0.3, 0.03, 0.2], [1.25, 0.35 + i * 0.25, 0.1], MAT.steel, false);
    opCab(t, { x0: 0.25, x1: 1.2, y0: 1.21, y1: 2.95, z0: -0.1, z1: 1.25, sill: 1.5, body: Gm, roofGlass: true });
    const ck = this.ck = opInterior(t, 0.725, 1.235, 0.32);
    ck.scr = screen(t, 0.18, 0.13, [1.08, 1.95, 1.12], [0, -2.55, 0], (c, w, h, k) => {
      c.fillStyle = '#0c141c'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#4caf50'; c.fillRect(0, 0, w, 26); c.fillStyle = '#111'; c.font = 'bold 17px Arial'; c.fillText('MANIPULYATOR', 8, 19);
      c.fillStyle = '#e8f1f8'; c.font = 'bold 19px Arial';
      c.fillText('Changak: ' + (k.closed ? 'YOPIQ' : 'OCHIQ'), 8, 56);
      c.fillText('Xodalar: ' + k.held + ' ta', 8, 84);
      c.fillText('Yuk: ' + (k.held * LOG_T).toFixed(1) + ' t', 8, 112);
      c.fillStyle = '#2a3a46'; c.fillRect(8, 128, w - 16, 16); c.fillStyle = k.held ? '#ffb300' : '#34c759'; c.fillRect(8, 128, (w - 16) * k.held / 3, 16);
      c.fillStyle = '#8fb3c9'; c.font = '14px Arial'; c.fillText('Aylanish: ' + Math.round(((k.rot * 57.3) % 360 + 360) % 360) + '°', 8, 170);
    });
    ck.wipers = [{ arm: wiper(t, [0.33, 1.56, 1.27], 1.0, 0), rest: -0.05, dir: 1, sweep: -1.1 }]; ck.wst = { ph: 0 };
    cyl(t, 0.06, 0.08, 0.14, [0.95, 3.05, 0.0], MAT.amber, [0, 0, 0], 12, false);
    for (const x of [0.45, 1.0]) lamp(t, MAT.lamp, [0.16, 0.1, 0.05], [x, 2.9, 1.3]);
    // ustun va strela
    rbox(t, [0.55, 1.15, 0.7], [-0.25, 0.85, 0.75], Gm, 0.05);
    freeze(t);
    const boom = this.boom = new THREE.Group(); boom.position.set(-0.25, 1.42, 0.8); t.add(boom);
    mesh(boom, sideProfile([[-0.3, -0.24], [-0.3, 0.24], [2.4, 0.44], [5.45, 0.17], [5.45, -0.2], [2.4, 0.08]], 0.42, 0.04), Gm);
    cyl(boom, 0.11, 0.11, 0.6, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 12);
    for (const sd of [-0.12, 0.12]) { strut(boom, sd, [0.2, 0.32], [2.4, 0.5], 0.04, 0.04, MAT.black, false); strut(boom, sd, [2.4, 0.5], [5.2, 0.24], 0.04, 0.04, MAT.black, false); }
    lamp(boom, MAT.lamp, [0.05, 0.1, 0.14], [0.22, 0.45, 2.2]);
    freeze(boom);
    const stick = this.stick = new THREE.Group(); stick.position.set(0, 0, 5.3); boom.add(stick);
    mesh(stick, sideProfile([[-0.55, 0.3], [4.65, 0.13], [4.65, -0.16], [-0.42, -0.3]], 0.34, 0.03), Gm);
    cyl(stick, 0.09, 0.09, 0.5, [0, 0, 0], MAT.steelDark, [0, 0, Math.PI / 2], 12);
    freeze(stick);
    // rotator va changak (doim tik osilib turadi)
    const hang = this.hang = new THREE.Group(); hang.position.set(0, -0.05, 4.6); stick.add(hang);
    cyl(hang, 0.05, 0.05, 0.4, [0, -0.2, 0], MAT.steelDark, [0, 0, 0], 8);
    cyl(hang, 0.15, 0.15, 0.24, [0, -0.48, 0], MAT.steelDark, [0, 0, 0], 16);
    rbox(hang, [0.52, 0.24, 0.42], [0, -0.7, 0], Gm, 0.04);
    this.jaws = [];
    for (const sd of [-1, 1]) {
      const jaw = new THREE.Group(); jaw.position.set(sd * 0.13, -0.74, 0); hang.add(jaw);
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(sd * 0.42, -0.3, 0), new THREE.Vector3(sd * 0.42, -0.78, 0), new THREE.Vector3(sd * 0.06, -1.06, 0)]);
      const tg = new THREE.TubeGeometry(curve, 12, 0.05, 6);
      for (const z of [-0.26, 0.26]) mesh(jaw, tg, MAT.steelDark, [0, 0, z]);
      box(jaw, [0.08, 0.08, 0.6], [sd * 0.38, -0.3, 0], MAT.steelDark);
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
    this.stick.getWorldQuaternion(qA); qB.setFromEuler(eA.set(0, this.yaw + this.swing + this.rot, 0, 'YXZ'));
    this.hang.quaternion.copy(qA.invert().multiply(qB)); this.hang.updateMatrixWorld(true);
  }
  cabView() { return { frame: this.turret, pos: [0.725, 2.37, 0.24], pitch: -0.12 }; }
  toggleGrip() { this.closed = !this.closed; return this.closed; }
  update(dt, inp) {
    this.inp = inp; this._dt = dt;
    driveTracked(this, dt, inp, { vmax: 2.6, mudK: 0.3, acc: 2.5, turn: 0.7, x: 1.15, sinkK: 0.05, maxSink: 0.4 });
    this.place(dt);
    this.arm = 0;
    this.grip = lerp(this.grip, this.closed ? 1 : 0, 1 - Math.exp(-6 * dt));
    if (inp) {
      const old = [this.swing, this.boomA, this.stickA];
      this.swing += (inp.swing || 0) * 0.75 * dt;
      this.boomA = clamp(this.boomA + (inp.boom || 0) * 0.45 * dt, -0.35, 1.2);
      this.stickA = clamp(this.stickA + (inp.stick || 0) * 0.65 * dt, 0.35, 2.85);
      this.rot += (inp.rot || 0) * 1.3 * dt;
      this.applyArm(); this.gp.getWorldPosition(tA);
      if (tA.y < terrainH(tA.x, tA.z) + 0.15 - this.held * 0.0) { [this.swing, this.boomA, this.stickA] = old; this.applyArm(); }
      this.arm = (inp.swing || inp.boom || inp.stick || inp.rot) ? 1 : 0;
    } else this.applyArm();
    smoke(this, this.arm ? 1.5 : 1);
  }
  updateCockpit(dt) {
    const ck = this.ck, i = this.inp || {}, k = 1 - Math.exp(-12 * dt), A = 0.38;
    ck.jl.rotation.z = lerp(ck.jl.rotation.z, -(i.swing || 0) * A, k); ck.jl.rotation.x = lerp(ck.jl.rotation.x, (i.stick || 0) * A, k);
    ck.jr.rotation.x = lerp(ck.jr.rotation.x, -(i.boom || 0) * A, k); ck.jr.rotation.z = lerp(ck.jr.rotation.z, (i.rot || 0) * A, k);
    ck.scr.update(dt, this); runWipers(ck.wipers, ck.wst, dt, 2.2);
  }
  updateVisual() {
    for (const j of this.jaws) j.jaw.rotation.z = j.sd * (0.85 * (1 - this.grip) - 0.06);
    for (const h of this.hyds) h.update();
    this.updateCockpit(this._dt || 1 / 60);
  }
}
