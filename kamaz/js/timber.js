/* Yog'och xodalari: kesish maydonidagi uyum, changak bilan olish, yarim tirkamaga ortish, lesopilkada tushirish */
import { THREE, scene, clamp, logMesh } from './core.js';
import { terrainH, LOG, SAW } from './world.js';
import { PLACE } from './places.js';
import { emit, puff, COL } from './fx.js';

export const LOG_L = 10, PRICE_LOG = 9000;
const tA = new THREE.Vector3(), tB = new THREE.Vector3(), qA = new THREE.Quaternion();
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const PX = LOG.x - 7, PZ = LOG.z + 1;
const PILE_SLOTS = []; for (let l = 0; l < 4; l++) { const n = 6 - l; for (let i = 0; i < n; i++) PILE_SLOTS.push({ x: PX + (i - (n - 1) / 2) * 0.44, l }); }
const HOLD = [[0, -0.8], [-0.21, -0.8], [0.21, -0.8]].map(([x, y]) => new THREE.Vector3(x, y, 0));

export class Timber {
  constructor({ truck, loader, toast, thud, onDeliver }) {
    Object.assign(this, { truck, loader, toast, thud, onDeliver });
    this.logs = []; this.refT = 0; this.unloadT = 0; this.unloading = false; this.shake = 0;
    if (PLACE) { for (const [x, z, yaw, n] of PLACE.logs || []) { let k = 0; for (let l = 0, w = Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2); w > 0 && k < n; l++, w--) for (let i = 0; i < w && k < n; i++, k++) { const u = (i - (w - 1) / 2) * 0.45; this.make(x + Math.cos(yaw) * u, z - Math.sin(yaw) * u, yaw + (Math.random() - 0.5) * 0.03); } } }
    else for (let i = 0; i < 15; i++) this.refill(true);
  }
  /** Xoda markazi ostidagi tayanch balandligi (yer yoki boshqa xodalar) */
  support(x, z, yaw, r, ex) {
    const ax = Math.sin(yaw), az = Math.cos(yaw), e = LOG_L / 2 - 0.6;
    let h = Math.max(terrainH(x, z), (terrainH(x + ax * e, z + az * e) + terrainH(x - ax * e, z - az * e)) / 2) + r;
    for (const o of this.logs) {
      if (o === ex || o.state !== 'ground') continue;
      const p = o.mesh.position; if (Math.abs(p.x - x) > 6 || Math.abs(p.z - z) > 6) continue;
      const ox = Math.sin(o.mesh.rotation.y), oz = Math.cos(o.mesh.rotation.y);
      const t = clamp((x - p.x) * ox + (z - p.z) * oz, -LOG_L / 2, LOG_L / 2);
      const d = Math.hypot(x - p.x - ox * t, z - p.z - oz * t), rr = r + o.r;
      if (d < rr * 0.98) h = Math.max(h, p.y + Math.sqrt(rr * rr - d * d));
    }
    return h;
  }
  make(x, z, yaw) {
    const r = 0.17 + Math.random() * 0.06, m = logMesh(r, LOG_L, Math.random());
    m.rotation.set(0, yaw, 0, 'YXZ'); scene.add(m);
    const o = { mesh: m, r, state: 'ground', vel: new THREE.Vector3(), spin: 0, slot: null, sold: false, t: 0 };
    m.position.set(x, 0, z); m.position.y = this.support(x, z, yaw, r, o); this.logs.push(o); return o;
  }
  refill(init) {
    if (PLACE) return;
    const site = this.logs.filter(o => o.state === 'ground' && Math.hypot(o.mesh.position.x - LOG.x, o.mesh.position.z - LOG.z) < LOG.r).length;
    if (site >= (init ? 15 : 12) || this.logs.filter(o => !o.sold).length > 45) return;
    for (const s of PILE_SLOTS) {
      if (this.logs.some(o => o.state === 'ground' && Math.abs(o.mesh.position.x - s.x) < 0.25 && Math.abs(o.mesh.position.z - PZ) < 2 && Math.abs(o.mesh.position.y - (terrainH(s.x, PZ) + 0.2 + s.l * 0.36)) < 0.2)) continue;
      const o = this.make(s.x + (Math.random() - 0.5) * 0.04, PZ + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.04);
      if (!init) { o.mesh.position.y += 3; o.state = 'fall'; }
      return;
    }
  }
  held() { return this.logs.filter(o => o.state === 'grab'); }
  onTruck() { return this.logs.filter(o => o.state === 'trailer'); }
  /** Changakni yopish/ochish (Space) */
  grip() {
    const L = this.loader;
    if (L.closed) { this.release(); L.closed = false; L.held = 0; return; }
    L.group.updateMatrixWorld(true); L.gp.getWorldPosition(tA);
    const c = []; { const b = this.trees && this.trees.near(tA.x, tA.z, tA.y); if (b) { this.trees.delimb(b); this.toast('🪵 Daraxt shoxlari sidirildi', '#7ee081', 'delimb', 2); } }
    for (const o of this.logs) {
      if (o.state !== 'ground' && (o.state !== 'trailer' || this.truck.strap)) continue;
      o.mesh.getWorldPosition(tB); const y = o.mesh.rotation.y + (o.state === 'trailer' ? this.truck.trlYaw : 0);
      const ax = Math.sin(y), az = Math.cos(y), t = clamp((tA.x - tB.x) * ax + (tA.z - tB.z) * az, -LOG_L / 2 + 0.8, LOG_L / 2 - 0.8);
      const d = Math.hypot(tA.x - tB.x - ax * t, tA.z - tB.z - az * t), dy = tB.y - tA.y;
      if (d < 0.85 && dy > -0.45 && dy < 0.95) c.push({ o, d: d + Math.abs(dy - 0.2) * 0.5, y, t });
    }
    L.closed = true;
    if (!c.length) { this.toast("Changakni xoda ustiga tushiring", '#ff8a80', 'nolog', 1.2); return; }
    c.sort((a, b) => a.d - b.d);
    const first = c[0], pick = c.filter(k => Math.abs(Math.sin(k.y - first.y)) < 0.35).slice(0, 3);
    // rotator xodaga parallel buriladi
    let dyaw = wrapA(first.y - (L.yaw + L.swing + L.rot)); if (Math.abs(dyaw) > Math.PI / 2) dyaw = wrapA(dyaw + Math.PI);
    L.rot += dyaw; L.applyArm(); const hy = L.yaw + L.swing + L.rot;
    let lop = false; pick.forEach((k, i) => {
      const o = k.o;
      if (o.state === 'trailer') { o.slot.log = null; o.slot = null; this.truck.nLogs--; }
      // o'rtasidan ushlanmagan xodaning og'ir uchi pastga osiladi
      const off = -clamp(k.t, -3.2, 3.2) * Math.sign(Math.cos(k.y - hy) || 1), a = clamp(off * 0.14, -0.42, 0.42); L.hang.add(o.mesh); o.mesh.position.copy(HOLD[i]); o.mesh.position.z = off * Math.cos(a); o.mesh.position.y -= off * Math.sin(a); o.mesh.rotation.set(a, 0, 0); o.state = 'grab'; if (Math.abs(off) > 1.6) lop = true;
    });
    L.held = pick.length;
    this.toast(`🪵 ${pick.length} ta xoda ushlandi (${(pick.length * 1.2).toFixed(1)} t)${lop ? " — chetidan ushlandi, og'ir uchi osilib turibdi" : ''}`, '#ffd27a');
    this.thud();
  }
  release() {
    const tr = this.truck, held = this.held(); let put = 0;
    tr.trl.updateMatrixWorld(true);
    for (const o of held) {
      o.mesh.getWorldPosition(tA);
      const lp = tr.trl.worldToLocal(tB.copy(tA));
      if (Math.abs(lp.x) < 1.6 && lp.z < -1 && lp.z > -11 && lp.y > -0.6 && lp.y < 5 && this.toSlot(o)) { put++; continue; }
      scene.attach(o.mesh); o.state = 'fall'; o.vel.copy(this.loader.tipV || tA.set(0, 0, 0)).multiplyScalar(0.5); o.spin = (Math.random() - 0.5) * 0.4;
    }
    if (put) this.toast(`✅ Lesovozga ortildi: ${tr.nLogs}/${tr.cap()}`, '#7ee081');
    else if (held.length) this.toast("Xoda qo'yib yuborildi", '#ddd');
  }
  toSlot(o) {
    const tr = this.truck, s = tr.freeSlot(); if (!s) { this.toast("Tirkama to'la!", '#ffb74d', 'full', 2); return false; }
    if (tr.strap) this.strap(false); tr.trl.attach(o.mesh); o.mesh.position.set(s.x, s.y, s.z); o.mesh.rotation.set(0, 0, 0);
    o.state = 'trailer'; o.slot = s; s.log = o; tr.nLogs++; this.thud(); return true;
  }
  /** Yukni bog'lash / yechish (X) */
  strap(on = !this.truck.strap) {
    const tr = this.truck; if (on && !tr.nLogs) { this.toast("Tirkama bo'sh — bog'laydigan yuk yo'q", '#ddd', 'strap', 1.5); return; } if (Math.abs(tr.vf) > 0.6) { this.toast("Avval to'xtang", '#ffb74d', 'stop', 1.5); return; }
    tr.setStrap(on); this.thud(); this.toast(on ? "🔗 Yuk bog'landi — xodalar burilishda tushmaydi" : '🔓 Tasmalar yechildi', on ? '#7ee081' : '#ddd', 'strap', 0.5);
  }
  /** Lesopilkada tushirish (U) */
  unload() {
    const tr = this.truck;
    if (!tr.nLogs) { this.toast("Tirkama bo'sh", '#ddd', 'empty', 1.5); return; }
    if (Math.hypot(tr.R.x - SAW.unload.x, tr.R.z - SAW.unload.z) > SAW.unload.r + 6 && Math.hypot(tr.x - SAW.unload.x, tr.z - SAW.unload.z) > SAW.unload.r) {
      this.toast("Lesopilkadagi jigarrang doiraga kiring", '#ff8a80', 'saw', 2); return;
    }
    if (Math.abs(tr.vf) > 0.6) { this.toast("Avval to'xtang", '#ffb74d', 'stop', 1.5); return; }
    if (tr.strap) this.strap(false); this.unloading = true; this.unloadT = 0.4; this.unloadN = 0; this.toast('🪵 Tushirilmoqda...', '#ffd27a');
  }
  dropTop(vel, sold) {
    const top = this.onTruck().sort((a, b) => b.slot.y - a.slot.y || Math.abs(b.slot.x) - Math.abs(a.slot.x))[0]; if (!top) return null;
    top.slot.log = null; top.slot = null; this.truck.nLogs--;
    scene.attach(top.mesh); top.state = 'fall'; top.vel.copy(vel); top.spin = (Math.random() - 0.5) * 2; top.sell = sold; return top;
  }
  update(dt) {
    const tr = this.truck, L = this.loader;
    this.refT += dt; if (this.refT > 5) { this.refT = 0; this.refill(); }
    // changak uchi tezligi (qo'yib yuborilganda inersiya)
    L.gp.getWorldPosition(tA); if (L._gpLast) { L.tipV = L.tipV || new THREE.Vector3(); L.tipV.subVectors(tA, L._gpLast).multiplyScalar(1 / Math.max(dt, 1e-3)); } else L._gpLast = new THREE.Vector3(); L._gpLast.copy(tA);
    // tirkama silkinsa — ustki xoda tushadi
    if (tr.nLogs) {
      const r = tr.lastR, lat = Math.max(Math.abs(r.vf * r.yawRate) - 4.2, 0) * 0.12;
      this.shake = Math.max(0, this.shake + dt * (tr.strap ? 0.12 : 1) * (Math.max(Math.abs(tr.trlRoll || 0) - 0.22, 0) * 6 + lat - 0.15));
      if (this.shake > 0.7) {
        this.shake = 0; const sd = (tr.trlRoll || 0) > 0 ? -1 : 1, ty = tr.trlYaw;
        if (this.dropTop(tA.set(tr.vx + Math.cos(ty) * sd * 2.5, 1.2, tr.vz - Math.sin(ty) * sd * 2.5), false)) this.toast('⚠ Xoda tirkamadan tushib ketdi! Sekinroq!', '#ff8a80');
      }
    }
    if (this.unloading) {
      this.unloadT -= dt;
      if (this.unloadT <= 0) {
        this.unloadT = 0.35; const ty = tr.trlYaw;
        const o = this.dropTop(tA.set(-Math.cos(ty) * 2.6, 1.6, Math.sin(ty) * 2.6), true);
        if (!o) { this.unloading = false; } else this.unloadN++;
      }
    }
    // ostidagi xodalar olib ketilsa — ustidagilar havoda qolmay pastga tushadi
    this.setT = (this.setT || 0) + dt;
    if (this.setT > 0.2) {
      this.setT = 0;
      for (const o of this.logs) {
        if (o.state !== 'ground') continue;
        const p = o.mesh.position, h = this.support(p.x, p.z, o.mesh.rotation.y, o.r, o);
        if (p.y > h + 0.06) { o.state = 'fall'; o.vel.set(0, 0, 0); o.spin = 0; }
      }
    }
    for (const o of this.logs) {
      if (o.state !== 'fall') continue;
      const p = o.mesh.position; o.vel.y -= 9.8 * dt; p.addScaledVector(o.vel, dt);
      o.mesh.rotation.z += o.spin * dt;
      tr.trl.updateMatrixWorld(true); const lp = tr.trl.worldToLocal(tB.copy(p));
      if (!o.sell && Math.abs(lp.x) < 1.15 && lp.z < -1 && lp.z > -11 && lp.y > 0 && lp.y < 2 && o.vel.y < 0 && this.toSlot(o)) continue;
      const yaw = o.mesh.rotation.y, h = this.support(p.x, p.z, yaw, o.r, o);
      if (p.y <= h) {
        const ax = Math.sin(yaw), az = Math.cos(yaw), e = LOG_L / 2 - 0.6;
        const tilt = Math.atan2(terrainH(p.x + ax * e, p.z + az * e) - terrainH(p.x - ax * e, p.z - az * e), 2 * e);
        p.y = h; o.state = 'ground'; o.vel.set(0, 0, 0); o.mesh.rotation.set(-clamp(tilt, -0.3, 0.3), yaw, 0, 'YXZ');
        for (let i = 0; i < 6; i++) puff(p.x + ax * (Math.random() - 0.5) * 8, h - 0.1, p.z + az * (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 2, 0.4 + Math.random() * 0.6, (Math.random() - 0.5) * 2, COL.dust, 1.6, -0.02);
        if (p.y < -2.1) for (let i = 0; i < 8; i++) emit(p.x, -2.2, p.z, (Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3, COL.water, 1, 1);
        this.thud();
        if (o.sell && !o.sold) { o.sold = true; o.t = 0; this.onDeliver(1); }
        o.sell = false;
      }
    }
    if (!this.unloading && this.unloadN && !this.logs.some(o => o.sell)) { this.onDeliver(0, this.unloadN); this.unloadN = 0; }
    // eski sotilgan xodalarni olib tashlash
    for (const o of this.logs) if (o.sold) o.t += dt;
    const old = this.logs.filter(o => o.sold && o.state === 'ground' && o.t > 40);
    for (const o of old.slice(0, 1)) { scene.remove(o.mesh); this.logs.splice(this.logs.indexOf(o), 1); }
    L.held = this.held().length;
  }
  /** Evakuatorda: tirkamadagi xodalar uyumga qaytariladi */
  toPile() {
    for (const o of this.onTruck()) { o.slot.log = null; o.slot = null; scene.attach(o.mesh); o.state = 'fall'; o.vel.set(0, 0, 0); o.mesh.rotation.set(0, 0, 0); o.mesh.position.set(PX + (Math.random() - 0.5) * 2.5, terrainH(PX, PZ) + 4 + Math.random() * 3, PZ); }
    this.truck.nLogs = 0; this.truck.setStrap(false); this.unloading = false;
  }
  /** To'qnashuv uchun yerdagi xodalar nuqtalari */
  /** Texnika xodani suradi: nuqta (markazdan t masofada) nx,nz tomonga p metr; xoda buriladi ham */
  shove(o, t, nx, nz, p) {
    const m = o.mesh, y = m.rotation.y, ax = Math.sin(y), az = Math.cos(y);
    m.position.x += nx * p * 0.8; m.position.z += nz * p * 0.8; m.rotation.y += (nx * az - nz * ax) * p * t * 0.09;
    const x = m.position.x, z = m.position.z, s = Math.sin(m.rotation.y) * 3, c = Math.cos(m.rotation.y) * 3, a = terrainH(x + s, z + c), b = terrainH(x - s, z - c);
    m.position.y = Math.max((a + b) / 2, terrainH(x, z)) + o.r;
  }
  cols(cb) {
    for (const o of this.logs) {
      if (o.state !== 'ground') continue;
      const p = o.mesh.position, y = o.mesh.rotation.y, ax = Math.sin(y), az = Math.cos(y);
      for (const t of [-3.6, -1.2, 1.2, 3.6]) cb(p.x + ax * t, p.z + az * t, 0.5, o, t);
    }
  }
}
