/* Mobil tosh maydalagich (jag'li drobilka) + konveyer:
   buldozer xarsangni bunker orqasidagi ta'minlagichga itaradi yoki ekskavator cho'michda olib bunkerga tashlaydi →
   tosh maydalanadi → shag'al konveyerdan tushadi: tagida Kamaz tursa — kuzovga, aks holda — yerga uyum bo'ladi */
import { THREE, scene, clamp, lerp, MAT, T, box, rbox, cyl } from './core.js';
import { SITE, terrainH, fieldAt } from './world.js';
import { emit, puff, COL } from './fx.js';

const tA = new THREE.Vector3(), tB = new THREE.Vector3();
export const CRUSH = { x: SITE.x + 18, z: SITE.z + 28 };
const HOP = { x: -3.0, y: 3.35 }, FEED = { x: -5.2, r: 1.7 }, BODY = { x0: -4.4, x1: 3.9, hw: 1.55 };
const C0 = new THREE.Vector3(0.9, 1.0, 0), C1 = new THREE.Vector3(10.2, 4.3, 0);

export class Crusher {
  constructor({ site, kamaz, exc, state, onCrush, onGravel, thud, toast }) {
    Object.assign(this, { site, kamaz, exc, state, onCrush, onGravel, thud, toast });
    this.y = SITE.L; this.queue = []; this.out = 0; this.held = null; this.spawnT = 20; this.beltT = 0; this.shake = 0;
    const g = this.group = new THREE.Group(); g.position.set(CRUSH.x, this.y, CRUSH.z); scene.add(g);
    const red = new THREE.MeshStandardMaterial({ color: 0xb8321f, roughness: 0.5, metalness: 0.3, map: T.grime });
    const redD = red.clone(); redD.side = THREE.DoubleSide;
    // gusenitsali shassi
    for (const sz of [-1.12, 1.12]) {
      box(g, [7.6, 0.85, 0.72], [-0.3, 0.43, sz], MAT.rubber);
      for (let i = 0; i < 6; i++) cyl(g, 0.24, 0.24, 0.12, [-3.4 + i * 1.24, 0.38, sz * 1.38], MAT.steelDark, [Math.PI / 2, 0, 0], 12, false);
    }
    box(g, [8.6, 0.42, 2.1], [-0.3, 1.06, 0], MAT.steelDark);
    // ta'minlagich (orqa tomondagi past apron + panjara)
    box(g, [2.9, 0.8, 1.8], [-3.0, 1.65, 0], red);
    const apr = box(g, [1.6, 0.12, 2.3], [-4.75, 0.75, 0], MAT.steel); apr.rotation.z = 0.48;
    for (let i = 0; i < 6; i++) box(g, [1.5, 0.08, 0.06], [-4.75, 0.84, -0.9 + i * 0.36], MAT.steelDark, false).rotation.z = 0.48;
    // bunker (to'rtburchak voronka)
    const hg = new THREE.CylinderGeometry(2.25, 1.05, 1.5, 4, 1, true); hg.rotateY(Math.PI / 4);
    const hop = new THREE.Mesh(hg, redD); hop.position.set(HOP.x, 2.8, 0); hop.castShadow = hop.receiveShadow = true; g.add(hop);
    box(g, [1.5, 0.1, 1.5], [HOP.x, 2.08, 0], MAT.steelDark, false);
    for (const s of [-1, 1]) box(g, [3.3, 0.14, 0.14], [HOP.x, 3.56, s * 1.6], MAT.steelDark);
    // jag'li maydalash kamerasi va maxoviklar
    box(g, [1.9, 2.1, 1.7], [-0.6, 2.25, 0], red);
    this.fly = [];
    for (const s of [-1, 1]) {
      const fw = cyl(g, 0.85, 0.85, 0.2, [-0.6, 2.75, s * 1.0], MAT.steelDark, [Math.PI / 2, 0, 0], 18);
      box(fw, [0.14, 0.22, 1.5], [0, 0, 0], MAT.steel, false); this.fly.push(fw);
    }
    // dvigatel bloki
    rbox(g, [2.3, 1.55, 1.95], [2.45, 2.05, 0], red, 0.1);
    for (let i = 0; i < 7; i++) box(g, [0.04, 1.0, 1.7], [3.62, 2.05, -0.75 + i * 0.25], MAT.steelDark, false);
    cyl(g, 0.09, 0.09, 1.0, [2.9, 3.3, 0.6], MAT.steelDark, [0, 0, 0], 10);
    // yo'lak va panjaralar
    box(g, [6.2, 0.06, 0.55], [-0.9, 2.95, -1.3], MAT.steel, false);
    for (let i = 0; i < 5; i++) box(g, [0.05, 0.9, 0.05], [-3.8 + i * 1.45, 3.4, -1.55], MAT.yellow, false);
    box(g, [6.0, 0.05, 0.05], [-0.9, 3.85, -1.55], MAT.yellow, false);
    // konveyer
    const L = C0.distanceTo(C1), a = Math.atan2(C1.y - C0.y, C1.x - C0.x);
    const cv = this.conv = new THREE.Group(); cv.position.copy(C0).lerp(C1, 0.5); cv.rotation.z = a; g.add(cv);
    const beltM = MAT.rubber.clone(); beltM.map = null; beltM.color.set(0x222222); this.beltM = beltM;
    box(cv, [L, 0.07, 0.82], [0, 0.05, 0], beltM);
    for (const s of [-1, 1]) box(cv, [L, 0.26, 0.06], [0, 0, s * 0.46], MAT.steelDark);
    for (let i = 0; i < 9; i++) box(cv, [0.08, 0.32, 0.95], [-L / 2 + 0.5 + i * (L - 1) / 8, -0.12, 0], MAT.steel, false);
    cyl(cv, 0.2, 0.2, 0.95, [L / 2, 0, 0], MAT.steel, [Math.PI / 2, 0, 0], 12);
    for (const x of [5.4, 8.4]) {
      const top = C0.y + (C1.y - C0.y) * (x - C0.x) / (C1.x - C0.x) - 0.15;
      for (const s of [-1, 1]) { const lg = box(g, [0.1, top, 0.1], [x, top / 2, s * 0.5], MAT.yellow); lg.rotation.x = s * 0.12; }
      box(g, [0.1, 0.1, 1.1], [x, top * 0.55, 0], MAT.yellow, false);
    }
    // konveyerdagi shag'al bo'laklari
    const sg = new THREE.DodecahedronGeometry(0.16, 0);
    this.bits = []; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(sg, MAT.stone); m.visible = false; cv.add(m); this.bits.push(m); }
    this.L = L;
    // Kamaz to'xtash joyi (konveyer uchi ostida)
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 8), new THREE.MeshBasicMaterial({ color: 0xffc107, transparent: true, opacity: 0.22, depthWrite: false }));
    pm.rotation.x = -Math.PI / 2; pm.position.set(CRUSH.x + C1.x + 0.3, this.y + 0.06, CRUSH.z); pm.renderOrder = 2; scene.add(pm); this.padM = pm;
    // konveyer uchi (dunyo)
    this.head = new THREE.Vector3(CRUSH.x + C1.x + 0.25, this.y + C1.y - 0.2, CRUSH.z);
  }
  hopperW(v) { return v.set(CRUSH.x + HOP.x, this.y + HOP.y, CRUSH.z); }
  inFeed(x, z) { return Math.hypot(x - (CRUSH.x + FEED.x), z - CRUSH.z) < FEED.r; }
  overHopper(p) { return Math.abs(p.x - CRUSH.x - HOP.x) < 1.9 && Math.abs(p.z - CRUSH.z) < 1.9 && p.y > this.y + 2.2; }
  near(v, m = 30) { return Math.abs(v.x - CRUSH.x - 3) < m && Math.abs(v.z - CRUSH.z) < m; }
  crush(o) {
    o.busy = true; const i = this.site.rocks.indexOf(o); if (i >= 0) this.site.rocks.splice(i, 1);
    o.m.getWorldPosition(tA); this.queue.push({ o, t: 0, from: tA.clone() });
  }
  /** Xarsang/transport bilan to'qnashuv: kuzov to'rtburchagi */
  collide(vehicles) {
    for (const v of vehicles) {
      if (!this.near(v, 18)) continue;
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      for (const c of v.circles) {
        const cx = v.x + fx * c.z, cz = v.z + fz * c.z, lx = cx - CRUSH.x, lz = cz - CRUSH.z;
        const px = clamp(lx, BODY.x0, BODY.x1), pz = clamp(lz, -BODY.hw, BODY.hw), dx = lx - px, dz = lz - pz, d = Math.hypot(dx, dz);
        if (d < c.r) {
          if (d < 1e-4) { v.z += (lz >= 0 ? 1 : -1) * 0.05; continue; }
          const p = c.r - d; v.x += dx / d * p; v.z += dz / d * p; v.spd *= 0.9;
        }
      }
    }
  }
  update(dt, vehicles, active) {
    this.collide(vehicles);
    const site = this.site;
    // buldozer ta'minlagichga itargan xarsang → bunkerga
    for (const o of site.rocks) if (!o.busy && this.inFeed(o.x, o.z)) { this.crush(o); this.toast('⚙️ Xarsang bunkerga tushdi — maydalanmoqda', '#ffd27a', 'feed', 2); break; }
    // xarsang maydalagich kuzoviga kirib qolmasin
    for (const o of site.rocks) {
      if (o.busy) continue; const lx = o.x - CRUSH.x, lz = o.z - CRUSH.z;
      if (lx > BODY.x0 - o.r && lx < BODY.x1 + o.r && Math.abs(lz) < BODY.hw + o.r) {
        const px = clamp(lx, BODY.x0, BODY.x1), pz = clamp(lz, -BODY.hw, BODY.hw), dx = lx - px, dz = lz - pz, d = Math.hypot(dx, dz) || 1e-3;
        if (d < o.r) { o.x += dx / d * (o.r - d); o.z += dz / d * (o.r - d); site.placeRock(o); }
      }
    }
    // ekskavator: cho'mich bilan xarsangni ilib olish / qo'yib yuborish
    const e = this.exc;
    if (!this.held) {
      if (e === active && e.load < 0.05 && e.dBucket > 0.002) {
        e.tip.getWorldPosition(tA);
        for (const o of site.rocks) {
          if (o.busy) continue;
          if (Math.hypot(tA.x - o.x, tA.z - o.z) < o.r + 0.9 && Math.abs(tA.y - o.m.position.y) < o.r + 0.9) {
            this.held = o; o.busy = true; this.grabA = e.bucketA; this.toast("🪨 Xarsang cho'michda — bunker ustiga olib borib, cho'michni oching", '#ffd27a', 'grab', 3); break;
          }
        }
      }
    } else {
      const o = this.held; e.content.getWorldPosition(tA);
      o.m.position.lerp(tB.set(tA.x, tA.y + o.r * 0.35, tA.z), 1 - Math.exp(-18 * dt)); o.x = o.m.position.x; o.z = o.m.position.z;
      this.grabA = Math.max(this.grabA, e.bucketA);
      if (e.bucketA < this.grabA - 0.5 || e !== active) {
        this.held = null;
        if (this.overHopper(o.m.position)) { o.busy = false; this.crush(o); this.thud(); }
        else { o.busy = false; site.placeRock(o); this.thud(); puff(o.x, o.m.position.y, o.z, 0, 0.6, 0, COL.dust, 2.2, -0.02); }
      }
    }
    // maydalash navbati: tosh bunkerga sirg'alib tushadi, so'ng shag'alga aylanadi
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i]; q.t += dt; const o = q.o;
      const k = clamp(q.t / 1.6, 0, 1); this.hopperW(tA);
      o.m.position.set(lerp(q.from.x, tA.x, Math.min(1, k * 1.6)), lerp(q.from.y, tA.y, Math.min(1, k * 1.6)) - k * k * 1.6 + Math.sin(q.t * 40) * 0.03, lerp(q.from.z, tA.z, Math.min(1, k * 1.6)));
      o.m.rotation.x += dt * 2; o.m.scale.setScalar(o.r * (1 - 0.6 * k * k));
      if (q.t > 1.6) {
        scene.remove(o.m); this.queue.splice(i, 1);
        const vol = 2.2 * o.r ** 3; this.out += vol; this.shake = 1.2; this.thud();
        for (let n = 0; n < 10; n++) puff(tA.x + (Math.random() - 0.5) * 2, tA.y, tA.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5), 1 + Math.random(), (Math.random() - 0.5), COL.dust, 2.4, -0.02);
        this.onCrush(vol);
      }
    }
    // ishlash: maxoviklar, lenta, shag'al oqimi
    const run = this.out > 0.001 || this.queue.length > 0;
    this.spin = lerp(this.spin || 0, run ? 1 : 0, 1 - Math.exp(-1.5 * dt));
    for (const f of this.fly) f.rotation.y += this.spin * dt * 9;
    this.shake = Math.max(0, this.shake - dt);
    this.group.position.y = this.y + (this.spin > 0.05 ? Math.sin(performance.now() * 0.09) * 0.012 * this.spin : 0) + Math.sin(this.shake * 50) * this.shake * 0.02;
    this.beltT += dt * this.spin * 1.6;
    const fill = clamp(this.out / 0.8, 0, 1);
    this.bits.forEach((m, i) => { const u = ((i / this.bits.length + this.beltT / this.L) % 1); m.visible = this.out > 0.02 && (i / this.bits.length) < 0.35 + fill * 0.65; m.position.set(-this.L / 2 + u * this.L, 0.2, ((i * 37) % 7 - 3) * 0.08); m.rotation.y = i; });
    if (this.spin > 0.2 && Math.random() < dt * 6) { tA.set(CRUSH.x + 3.0, this.y + 3.7, CRUSH.z + 0.6); puff(tA.x, tA.y, tA.z, 0, 1.4, 0, COL.smoke, 1.2, -0.05); }
    if (this.out > 0.001) {
      const dv = Math.min(this.out, dt * 0.55); this.out -= dv;
      const H = this.head, kz = this.kamaz;
      const lp = kz.bed.worldToLocal(tA.copy(H));
      const inBed = Math.abs(lp.x) < 1.3 && lp.z > -0.2 && lp.z < 4.5 && lp.y > 0 && lp.y < 6 && kz.bedA < 0.3;
      let kill = -1e9, over = dv;
      if (inBed) {
        const cx = clamp(lp.x, -1.0, 1.0), cz = clamp(lp.z, 0.3, 4.1);
        over = kz.addSandLocal(cx, cz, dv); kill = kz.bed.localToWorld(tB.set(cx, 0.16 + kz.bedF.sample(cx, cz), cz)).y;
        this.onGravel(dv - over, true);
      }
      if (over > 0.0005) { const f = fieldAt(H.x, H.z); if (f) f.add(H.x, H.z, over, 0.8); if (!inBed) this.onGravel(over, false); }
      const n = 2 + Math.floor(dv * 60);
      for (let i = 0; i < n; i++) emit(H.x + (Math.random() - 0.5) * 0.5, H.y, H.z + (Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 0.4, -0.5 - Math.random(), (Math.random() - 0.5) * 0.4, COL.stone, 2.2, 1, kill);
      if (Math.random() < dt * 4) puff(H.x + 0.6, H.y - 2.5, H.z, 0, 0.4, 0, COL.dust, 2, -0.01);
    }
    // yangi xarsanglar: maydonda kam qolsa, tog' yonbag'ridan yangisi keltiriladi
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 30;
      const inS = site.rocks.filter(o => site.inSite(o.x, o.z)).length;
      if (inS < 7) {
        for (let t = 0; t < 20; t++) {
          const x = SITE.x - 30 + Math.random() * 12, z = SITE.z - 30 + Math.random() * 40;
          if (site.job && Math.abs(x - site.job.x) < site.job.w / 2 + 2 && Math.abs(z - site.job.z) < (site.job.d || 0) / 2 + 2) continue;
          if (Math.abs(terrainH(x, z) - SITE.L) > 1.5) continue;
          const o = site.addRock(x, z); puff(o.x, o.m.position.y, o.z, 0, 1, 0, COL.dust, 3, -0.02); break;
        }
      }
    }
  }
  hud(v) {
    if (!this.near(v, 22)) return '';
    const q = this.queue.length, o = this.out;
    return `⚙️ <b>Maydalagich</b>${q || o > 0.02 ? ` ishlayapti${o > 0.02 ? ` · ${o.toFixed(1)} m³` : ''}` : ': xarsangni orqasiga itaring yoki bunkerga tashlang'}<br><small>🚛 Kamaz — konveyer ostidagi sariq joyga</small>`;
  }
}
