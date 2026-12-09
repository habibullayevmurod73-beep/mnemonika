/* Qurilish maydoni: tekislash / yo'l / platforma / kotlovan buyurtmalari (GPS nivelir nuqtalari),
   suriladigan xarsangtoshlar, buldozer bilan daraxt yiqitish */
import { THREE, scene, clamp, lerp, MAT } from './core.js';
import { SITE, DALA, inDala, siteF, terrainH, treeCols, fellTree, STREAM, streamZ, waterDepth } from './world.js';
import { puff, emit, COL } from './fx.js';

const tA = new THREE.Vector3();
const KINDS = [
  { k: 'ford', ic: '🌉', name: 'Soydan kechuv', w: 7, d: 13, dh: 0, pay: 70000, tip: "Soyni tuproq bilan to'ldirib, texnika o'ta oladigan kechuv quring. Ehtiyot bo'ling: chuqur suvga kirsangiz botib qolasiz!" },
  { k: 'trail', ic: '🚜', name: "Dalada yo'l ochish", w: 5, d: 0, dh: 0, pay: 90000, tip: "Dala orqali yo'l oching: do'ngliklarni surib tekislang, yo'ldagi daraxtlarni yiqiting. Qoziqlar yo'l chegarasini ko'rsatadi" },
  { k: 'clear', ic: '🪨', name: 'Xarsanglarni tozalash', w: 14, d: 14, dh: 0, pay: 30000, tip: "Belgilangan maydondagi barcha xarsangtoshlarni buldozer bilan chetga surib chiqaring" },
  { k: 'flat', ic: '📐', name: 'Tekis maydon', w: 16, d: 12, dh: 0, pay: 35000, tip: "Tepaliklarni surib, maydonni yer sathida tekislang" },
  { k: 'road', ic: '🛣️', name: "Yo'l to'shamasi", w: 6, d: 30, dh: 0, pay: 40000, tip: "Yo'l izini bir tekis qiling: do'nglarni kesing, chuqurlarni to'ldiring" },
  { k: 'pad', ic: '⬆️', name: 'Baland platforma', w: 9, d: 9, dh: 1.4, pay: 55000, tip: "Tuproq olib kelib, 1.4 m baland platforma quring" },
  { k: 'pit', ic: '⬇️', name: 'Kotlovan', w: 9, d: 9, dh: -1.6, pay: 55000, tip: "Ekskavator bilan 1.6 m chuqur kotlovan qazing, tuproqni chetga to'king" }
];
export const NEED = 0.85, TOL = 0.3;

export class Site {
  constructor({ state, toast, showCard, chime, thud, onTreeLog }) {
    Object.assign(this, { state, toast, showCard, chime, thud, onTreeLog });
    this.job = null; this.nextT = 1; this.score = 0; this.falling = []; this.push = new Map();
    // nivelir nuqtalari
    this.pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.38, vertexColors: true, depthWrite: false, transparent: true, opacity: 0.95 }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 3; scene.add(this.pts);
    this.frame = new THREE.Group(); scene.add(this.frame);
    // xarsangtoshlar
    this.rocks = [];
    const rg = new THREE.IcosahedronGeometry(1, 1), p = rg.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.3 * Math.sin(p.getX(i) * 4.1 + p.getY(i) * 3.3) * Math.cos(p.getZ(i) * 3.7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); }
    rg.computeVertexNormals();
    this.rg = rg;
    for (const [dx, dz] of [[-8, 6], [10, -4], [-26, -4], [26, -6], [-12, 28], [-26, 30], [-28, -26], [2, -26], [-20, -16]]) this.addRock(SITE.x + dx, SITE.z + dz);
    for (const [dx, dz] of [[-18, 8], [12, -12], [22, 14], [-4, -17], [-24, -10]]) this.addRock(DALA.x + dx, DALA.z + dz);
    this.dalaT = 0;
  }
  addRock(x, z) {
    const r = 0.7 + Math.random() * 0.55, m = new THREE.Mesh(this.rg, MAT.stone); m.scale.setScalar(r); m.castShadow = m.receiveShadow = true; m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    const o = { m, x, z, r }; scene.add(m); this.rocks.push(o); this.placeRock(o); return o;
  }
  rocksIn(j) { return this.rocks.filter(o => Math.abs(o.x - j.x) < j.w / 2 && Math.abs(o.z - j.z) < j.d / 2).length; }
  placeRock(o) { o.m.position.set(o.x, terrainH(o.x, o.z) + o.r * 0.55, o.z); }
  inSite(x, z, m = 0) { return Math.abs(x - SITE.x) < SITE.w / 2 + m && Math.abs(z - SITE.z) < SITE.w / 2 + m; }
  /** Dalada egri yo'l: shimoliy chetdan (katta yo'l tomondan) janubiy chetga, nishab — uchlari orasida tekis */
  trailJob(K) {
    const hw = K.w / 2, x0 = DALA.x + (Math.random() - 0.5) * (DALA.w - 16), x1 = DALA.x + (Math.random() - 0.5) * (DALA.w - 16), xm = DALA.x + (Math.random() - 0.5) * (DALA.w - 20);
    const z0 = DALA.z + DALA.d / 2 - 1.5, z1 = DALA.z - DALA.d / 2 + 1.5, P = [];
    for (let t = 0; t <= 1.0001; t += 0.02) { const a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; P.push([a * x0 + b * xm + c * x1, z0 + (z1 - z0) * t]); }
    let L = 0; const S = [0]; for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); S.push(L); }
    const T0 = terrainH(P[0][0], P[0][1]), T1 = terrainH(P[P.length - 1][0], P[P.length - 1][1]);
    const j = { ...K, d: Math.round(L), x: (x0 + x1) / 2, z: DALA.z, T: (T0 + T1) / 2, cells: [], path: P, dala: true };
    for (let i = 0; i < P.length - 1; i++) {
      const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
      for (let s0 = 0; s0 < l; s0 += 1) for (let w = -hw + 0.5; w < hw; w += 1) {
        const t = (S[i] + s0) / L; j.cells.push([P[i][0] + dx / l * s0 + nx * w, P[i][1] + dz / l * s0 + nz * w, lerp(T0, T1, t)]);
      }
    }
    j.trees = treeCols.filter(c => c.tree && !c.tree.felled && j.cells.some(([x, z]) => Math.abs(x - c.x) < 1.2 && Math.abs(z - c.z) < 1.2));
    // qoziqlar: ikki chetida har 6 m da, uchlarida bayroqli
    let acc = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; acc += l;
      if (acc < 6 && i > 0 && i < P.length - 2) continue; acc = 0;
      for (const sd of [-1, 1]) {
        const x = P[i][0] + nx * sd * (hw + 0.4), z = P[i][1] + nz * sd * (hw + 0.4), g = terrainH(x, z);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.07), MAT.white); post.position.set(x, g + 0.55, z); this.frame.add(post);
        const fl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.3), MAT.amber); fl.position.set(x, g + 1.1, z + 0.15); this.frame.add(fl);
      }
    }
    return j;
  }
  newJob() {
    const n = this.state.siteN = (this.state.siteN || 0) + 1, K = KINDS[(n - 1) % KINDS.length];
    this.frame.clear();
    if (K.k === 'trail') { const j = this.trailJob({ ...K, pay: Math.round(K.pay * (1 + 0.2 * (this.state.lvl - 1)) / 1000) * 1000 }); return this.startJob(j); }
    const rot = K.k === 'road' && Math.random() < 0.5, w = rot ? K.d : K.w, d = rot ? K.w : K.d;
    const mx = SITE.w / 2 - w / 2 - 4, mz = SITE.w / 2 - d / 2 - 4;
    // eng notekis joy tanlanadi (tepalik/chuqur ustiga) — ish qiziqarli bo'lsin
    let best = null;
    for (let t = 0; t < 24; t++) {
      const x = SITE.x + (Math.random() * 2 - 1) * mx, z = SITE.z + (Math.random() * 2 - 1) * mz, T = SITE.L + K.dh;
      if (Math.abs(x - SITE.x - 21) < w / 2 + 9 && Math.abs(z - SITE.z - 28) < d / 2 + 5) continue;   // tosh maydalagich joyi
      if (this.rocks && this.rocks.some(o => Math.abs(o.x - x) < w / 2 + 1 && Math.abs(o.z - z) < d / 2 + 1) && t < 20) continue;
      let ok = 0, n = 0; for (let a = -w / 2 + 0.5; a < w / 2; a += 2) for (let b = -d / 2 + 0.5; b < d / 2; b += 2) { n++; if (Math.abs(terrainH(x + a, z + b) - T) < TOL) ok++; }
      if (!best || ok / n < best.sc) best = { x, z, sc: ok / n };
      if (best.sc < 0.25) break;
    }
    if (K.k === 'ford') { const x = SITE.x + (Math.random() * 2 - 1) * (SITE.w / 2 - 12); best = { x, z: streamZ(x) }; }
    if (K.k === 'clear') {   // xarsanglar ko'proq turgan joy; kamida 3 ta bo'lsin, soydan uzoqda
      do { best = { x: SITE.x + (Math.random() * 2 - 1) * mx, z: SITE.z + (Math.random() * 2 - 1) * mz }; } while (Math.abs(best.z - streamZ(best.x)) < d / 2 + 5);
      for (let k = this.rocksIn({ ...best, w, d }); k < 3; k++) this.addRock(best.x + (Math.random() - 0.5) * (w - 4), best.z + (Math.random() - 0.5) * (d - 4));
    }
    const j = { ...K, w, d, x: best.x, z: best.z, T: SITE.L + K.dh, pay: Math.round(K.pay * (1 + 0.2 * (this.state.lvl - 1)) / 1000) * 1000 };
    j.cells = []; if (K.k !== 'clear') for (let a = -w / 2 + 0.5; a < w / 2; a += 1) for (let b = -d / 2 + 0.5; b < d / 2; b += 1) j.cells.push([j.x + a, j.z + b]);
    if (K.k === 'clear') j.rockN = this.rocksIn(j);
    this.startJob(j, true);
  }
  startJob(j, rect = false) {
    const w = j.w, d = j.d;
    this.job = j;
    const g = this.pts.geometry; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(j.cells.length * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(j.cells.length * 3), 3));
    // burchak qoziqlari va chegara chizig'i (loyiha balandligida)
    if (rect) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = j.x + sx * w / 2, z = j.z + sz * d / 2, top = Math.max(j.T, terrainH(x, z)) + 0.6, bot = terrainH(x, z) - 0.3;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, top - bot, 0.08), MAT.white); post.position.set(x, (top + bot) / 2, z); this.frame.add(post);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.34), MAT.amber); fl.position.set(x, top - 0.12, z + 0.17); this.frame.add(fl);
      const mk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), MAT.redLamp); mk.position.set(x, j.T, z); this.frame.add(mk);
    }
    if (rect) {
      const lg = new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => new THREE.Vector3(j.x + a * w / 2, j.T + 0.02, j.z + b * d / 2)));
      this.frame.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })));
    }
    this.measure();
    if (!(this.near || (j.dala && this.nearD))) { this.toast(`${j.dala ? '🚜 Dalada' : '🏗️ Qurilish maydonida'} yangi buyurtma: ${j.name} — ${j.pay.toLocaleString('ru-RU')} so'm`, '#ffcc80'); return; }
    this.showCard(`<h3>${j.ic} Yangi buyurtma: ${j.name}</h3><div>${j.tip}</div><div>${j.k === 'trail' ? `Uzunligi: <b>${d} m</b>, eni <b>${w} m</b>${j.trees.length ? ` · yo'ldagi daraxtlar: <b>${j.trees.length}</b>` : ''}` : `O'lcham: <b>${w}×${d} m</b>`}${j.k === 'trail' ? '' : j.k === 'clear' ? ` · xarsanglar: <b>${j.rockN}</b>` : ` · balandlik: <b>${j.dh > 0 ? '+' : ''}${j.dh.toFixed(1)} m</b>`}</div><div class="tot">Mukofot: ${j.pay.toLocaleString('ru-RU')} so'm</div>`, 6);
  }
  measure() {
    const j = this.job; if (!j) return; let ok = 0;
    if (j.k === 'clear') { j.left = this.rocksIn(j); this.score = 1 - j.left / Math.max(1, j.rockN); return; } const pa = this.pts.geometry.attributes.position, ca = this.pts.geometry.attributes.color;
    if (j.trees) j.treesLeft = j.trees.filter(c => !c.tree.felled).length;
    j.cells.forEach(([x, z], i) => {
      const h = terrainH(x, z), e = h - (j.cells[i][2] ?? j.T); pa.setXYZ(i, x, h + 0.12, z);
      if (Math.abs(e) < TOL) { ok++; ca.setXYZ(i, 0.2, 0.95, 0.35); } else if (e > 0) ca.setXYZ(i, 1, clamp(0.55 - e * 0.25, 0.05, 0.5), 0.15); else ca.setXYZ(i, 0.2, clamp(0.6 + e * 0.2, 0.2, 0.6), 1);
    });
    pa.needsUpdate = ca.needsUpdate = true; this.score = ok / j.cells.length;
  }
  /** daraxt yiqilishi: oldinga qarab, og'irlik kuchi bilan tezlashib */
  fell(col, v) {
    const r = fellTree(col); if (!r) return;
    const yaw = Math.atan2(col.x - v.x, col.z - v.z), piv = new THREE.Group(); piv.position.copy(r.g.position); piv.rotation.order = 'YXZ'; piv.rotation.y = yaw; scene.add(piv);
    r.g.position.set(0, 0, 0); r.g.rotation.y -= yaw; piv.add(r.g);
    this.falling.push({ piv, a: 0, w: 0.15, x: col.x, z: col.z, yaw, s: r.s });
    this.toast('🌲 Daraxt yiqilmoqda!', '#ffd27a', 'fell', 1);
  }
  update(dt, vehicles, active, dozer, exc) {
    this.near = this.inSite(active.x, active.z, 25); this.nearD = inDala(active.x, active.z, 25);
    // dalada: ostidagi tuproq surilgan daraxt o'z-o'zidan qulaydi
    this.dalaT += dt;
    if (this.dalaT > 0.4) { this.dalaT = 0; for (const c of treeCols) if (c.tree && c.tree.dala && !c.tree.felled && Math.abs(terrainH(c.x, c.z) - c.tree.y - 0.15) > 0.4) { this.fell(c, active); break; } }
    // buyurtma
    if (!this.job) { this.nextT -= dt; if (this.nextT <= 0) this.newJob(); }
    else {
      this.mt = (this.mt || 0) + dt; if (this.mt > 0.25) { this.mt = 0; this.measure(); }
      if (this.score >= (this.job.k === 'clear' ? 0.999 : NEED) && !this.job.treesLeft) {
        const j = this.job; this.state.money += j.pay; this.state.siteDone = (this.state.siteDone || 0) + 1;
        this.showCard(`<h3>✅ ${j.ic} ${j.name} tayyor!</h3><div>${j.k === 'clear' ? 'Maydon xarsanglardan tozalandi' : `Aniqlik: <b>${Math.round(this.score * 100)}%</b> (±${TOL * 100} sm)`}${j.k === 'ford' ? "<br>Endi texnika soydan bemalol o'tadi" : ''}</div><div class="tot">+${j.pay.toLocaleString('ru-RU')} so'm</div>`, 6);
        this.chime(); this.job = null; this.nextT = 6; this.frame.clear(); this.pts.geometry.dispose(); this.pts.geometry = new THREE.BufferGeometry();
      }
    }
    // xarsangtoshlar: texnika tegsa suriladi (og'ir — sekin)
    for (const o of this.rocks) {
      if (o.busy) continue;
      for (const v of vehicles) {
        if (Math.abs(v.x - o.x) > 8 || Math.abs(v.z - o.z) > 8) continue;
        const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
        for (const c of v.circles) {
          const cx = v.x + fx * c.z, cz = v.z + fz * c.z, dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz), rr = c.r + o.r * 0.85;
          if (d < rr && d > 1e-4) {
            const p = rr - d, nx = dx / d, nz = dz / d, k = clamp((v.pull || 18) / 80, 0.25, 0.9);
            o.x += nx * p * k; o.z += nz * p * k; v.x -= nx * p * (1 - k); v.z -= nz * p * (1 - k);
            o.m.rotation.x += nz * p * k / o.r; o.m.rotation.z -= nx * p * k / o.r;
            if (Math.random() < 0.3) puff(o.x, o.m.position.y - o.r * 0.4, o.z, (Math.random() - 0.5), 0.5, (Math.random() - 0.5), COL.dust, 1.4, -0.02);
          }
        }
      }
      this.placeRock(o);
    }
    // buldozer / ekskavator daraxtni itarsa — yiqiladi
    for (const v of [dozer, exc]) {
      if (v !== active || !v.inp || v.inp.y < 0.3) continue;   // gaz bosilib, daraxtga tiralib turibdi
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), c = v.circles[v.circles.length - 1], cx = v.x + fx * c.z, cz = v.z + fz * c.z;
      for (const t of treeCols) {
        if (!t.tree || Math.abs(t.x - cx) > 4 || Math.abs(t.z - cz) > 4) continue;
        if (Math.hypot(t.x - cx, t.z - cz) < c.r + t.r + 0.25 && ((t.x - v.x) * fx + (t.z - v.z) * fz) > 0) {
          const k = (this.push.get(t) || 0) + dt * (v === dozer ? 1 : 0.5); this.push.set(t, k);
          if (k > 0.2 && Math.random() < 0.3) emit(t.x, t.tree.y + 4 * t.tree.s, t.z, (Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2, [0.25, 0.45, 0.2], 1.5, 1);
          if (k > 0.9) { this.push.delete(t); this.fell(t, v); break; }
        }
      }
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]; f.w += dt * 2.4 * Math.cos(f.a) + dt * 0.2; f.a += f.w * dt;
      if (f.a >= Math.PI / 2 - 0.08) {
        f.a = Math.PI / 2 - 0.08; this.thud();
        const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), L = 5 * f.s;
        for (let k = 0; k < 14; k++) puff(f.x + fx * L * Math.random() * 1.6, terrainH(f.x, f.z) + 0.3, f.z + fz * L * Math.random() * 1.6, (Math.random() - 0.5) * 3, 0.5 + Math.random(), (Math.random() - 0.5) * 3, COL.dust, 2, -0.02);
        scene.remove(f.piv); this.falling.splice(i, 1);
        this.onTreeLog(f.x + fx * 5.2, f.z + fz * 5.2, f.yaw);
        this.toast("🪵 Daraxt yiqildi — xodani yog'och krani bilan yig'ib, sotish mumkin", '#7ee081', 'felled', 4);
        continue;
      }
      f.piv.rotation.x = f.a;
    }
  }
  hud(v) {
    if (!this.inSite(v.x, v.z, 12) && !(this.job && this.job.dala && inDala(v.x, v.z, 12))) return '';
    if (!this.job) return `🏗️ Qurilish maydoni · yangi buyurtma tayyorlanmoqda...`;
    const j = this.job, pc = Math.round(this.score * 100);
    if (j.k === 'trail') return `${j.ic} <b>${j.name}</b> (${j.d} m): <b>${pc}%</b> / ${NEED * 100}%${j.treesLeft ? ` · 🌲 daraxt: <b>${j.treesLeft}</b>` : ''}<div class="bar"><i style="width:${pc}%;background:${pc >= 85 ? '#34c759' : '#ffb74d'}"></i></div><small>🟢 me'yorda · 🔴 baland (kesing) · 🔵 past (to'ldiring)</small>`;
    if (j.k === 'clear') return `${j.ic} <b>${j.name}</b>: qolgan xarsang <b>${j.left ?? j.rockN}</b> / ${j.rockN}<div class="bar"><i style="width:${pc}%;background:#ffb74d"></i></div>`;
    return `${j.ic} <b>${j.name}</b> ${j.w}×${j.d} m: <b>${pc}%</b> / ${NEED * 100}%<div class="bar"><i style="width:${pc}%;background:${pc >= 85 ? '#34c759' : '#ffb74d'}"></i></div><small>🟢 me'yorda · 🔴 baland (kesing) · 🔵 past (to'ldiring)</small>`;
  }
}
