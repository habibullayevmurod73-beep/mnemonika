/* Yo'l ochish va uchastka tekislash topshiriqlari: ko'chkilarni tozalash, tizmani kesib o'tish, botqoqdan ko'tarma yo'l, yangi uylar */
import { THREE, scene, clamp, lerp, smooth, MAT, T } from './core.js';
import { land, roadZ, terrainH, treeCols, TOWN, signTex, fbm2 } from './world.js';
import { M_SOIL, M_CLAY, M_GRAVEL, M_RUBBLE } from './land.js';
import { LOTS, raiseHouse } from './town.js';

const L = TOWN.L;
export const JOBS = [
  { id: 'R2', ic: '⛰️', name: "Karyer yo'lidagi ko'chki", pay: 60000, w: 9, slide: 1.05, p: (() => { const o = []; for (let x = -152; x <= -132; x += 2) o.push([x, roadZ(x)]); return o; })(), tip: "Yomg'irdan keyin tog'dan tuproq tushib, karyer yo'lini to'sib qo'ydi. Buldozer bilan tuproqni yo'l chetiga suring, toshlarni ham olib tashlang" },
  { id: 'R1', ic: '🏘️', name: "Markaziy ko'chani tozalash", pay: 70000, w: 7, slide: 1.35, hr: [0.06, 0.6], p: [[-9, 57], [-9, 92.5]], tip: "Ko'cha tuproq uyumi ostida qolgan. Asfalt ochilguncha tozalang — shaharda mashinalar harakati boshlanadi" },
  { id: 'L1', ic: '🏠', name: "1-uchastka: uy o'rnini tekislash", pay: 80000, lot: LOTS[0] },
  { id: 'R4', ic: '🌿', name: "Botqoqdan ko'tarma yo'l", pay: 190000, w: 6, p: [[49, 59.4], [68, 59.4], [84, 60.2], [98, 61], [112, 61]], fill: true, tip: "Shaharchadan o'rmon xo'jaligiga qisqa yo'l: Kamaz yoki samosvalda tuproq olib kelib to'king, buldozer bilan tekislang. Ko'tarma quruq bo'lsa — texnika botmaydi" },
  { id: 'L2', ic: '🏠', name: "2-uchastka: uy o'rnini tekislash", pay: 90000, lot: LOTS[1] },
  { id: 'R3', ic: '🚜', name: "Tizmadan aylanma yo'l", pay: 280000, w: 7, p: [[-66, 57.5], [-90, 57.5], [-108, 55], [-126, 51], [-146, 46], [-172, 40]], cut: true, tip: "Shaharchadan karyerga to'g'ri yo'l oching: daraxtlarni yiqiting, do'nglarni kesib, chuqurlarni to'ldiring. Qoziqlar yo'l chetini, nuqtalar balandlikni ko'rsatadi" },
  { id: 'L3', ic: '🏠', name: "3-uchastka: uy o'rnini tekislash", pay: 95000, lot: LOTS[2] }
];
const TOLR = 0.34, NEED = 0.85, DENS = 150 / 255;
/** Uy o'rni, ko'tarma va kesma yo'l asosi katok bilan zichlanadi; ko'chkidan ochilgan asfaltga bu kerak emas */
const needD = j => j.lot ? NEED : 0.7;   // uzun yo'lda chetlari emas, qatnov qismi zich bo'lsa yetarli
const needsRoll = j => !!(j.lot || j.fill || j.cut);
/** Nuqta tayyormi. Ko'chki/uchastka: aniq sath. Kesma va ko'tarma yo'lda esa yo'lning haqiqiy yaroqliligi: eniga tekis, qiyaligi yumshoq, suvdan baland. */
const free = j => j.fill || j.cut;
const good = (j, e, h, x, z, i) => { if (!free(j)) return Math.abs(e) < TOLR; if (e > -0.45 && e < 0.7) return true; const p = j.hh; return !!p && Math.abs(h - p[i]) < 0.6 && Math.abs(p[Math.min(p.length - 1, i + 4)] - p[Math.max(0, i - 4)]) < 3.2 && h > (j.fill ? L - 0.45 : -99); };
/** Yo'l o'qi bo'yicha hozirgi haqiqiy sath (eni bo'ylab o'rtacha) */
function profile(j) { const s = new Float32Array(j.P.length), c = new Uint8Array(j.P.length); for (const [x, z, , i] of j.cells) { s[i] += terrainH(x, z); c[i]++; } for (let i = 0; i < s.length; i++) s[i] = c[i] ? s[i] / c[i] : j.T[i]; return s; }
function densify(p) { const o = []; for (let i = 0; i < p.length - 1; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), n = Math.max(1, Math.round(l)); for (let k = 0; k < n; k++) o.push([lerp(p[i][0], p[i + 1][0], k / n), lerp(p[i][1], p[i + 1][1], k / n)]); } o.push(p[p.length - 1]);
  if (p.length > 2) for (let it = 0; it < 30; it++) for (let i = 1; i < o.length - 1; i++) { o[i] = [(o[i - 1][0] + o[i][0] * 2 + o[i + 1][0]) / 4, (o[i - 1][1] + o[i][1] * 2 + o[i + 1][1]) / 4]; } return o; }
/** Boshlang'ich uyumlar — yer ko'rinishi qurilishidan oldin */
export function prepJobs() {
  for (const j of JOBS) {
    if (j.lot) {
      const { x, z, w, d } = j.lot, sw = Math.abs(Math.sin(j.lot.ry)) > 0.5, W = sw ? d : w, D = sw ? w : d; j.x = x; j.z = z; j.W = W; j.D = D;
      const s = x * 0.7; land.heap(x - W / 2, x + W / 2, z - D / 2, z + D / 2, M_CLAY, (px, pz) => { const e = Math.min(W / 2 - Math.abs(px - x), D / 2 - Math.abs(pz - z)); let h = 0.35 + 0.35 * Math.sin(px * 0.9 + s) * Math.cos(pz * 0.8); for (const [hx, hz, hh, hr] of [[-W * 0.2, -D * 0.15, 1.5, 2.8], [W * 0.22, D * 0.2, 1.2, 2.5]]) h += hh * Math.exp(-(((px - x - hx) ** 2 + (pz - z - hz) ** 2) / hr / hr)); return Math.min(h, e * 0.62); });
      j.cells = []; for (let a = -W / 2 + 1; a <= W / 2 - 1; a += 1) for (let b = -D / 2 + 1; b <= D / 2 - 1; b += 1) j.cells.push([x + a, z + b, L]);
      j.tip = "Uchastkadagi tuproq uyumlarini surib, yerni ko'cha sathida tekislang — joyida yangi uy quriladi!"; continue;
    }
    const P = j.P = densify(j.p), n = P.length; let S = 0; j.S = [0]; for (let i = 1; i < n; i++) j.S.push(S += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); j.L = S;
    // yo'l profili
    let T = P.map(([x, z]) => land.ground(x, z));
    if (j.fill) T = T.map((h, i) => Math.max(h, L + 0.05)); if (j.cut) { const T0 = T.slice(); for (let it = 0; it < 170; it++) for (let i = 1; i < n - 1; i++) T[i] = (T[i - 1] + T[i + 1]) / 2; T = T.map((h, i) => lerp(h, T0[i], 0.5)); for (let it = 0; it < 60; it++) for (let i = 1; i < n - 1; i++) T[i] = (T[i - 1] + T[i] * 2 + T[i + 1]) / 4; }
    j.T = T; const m = P[n >> 1]; j.x = m[0]; j.z = m[1];
    if (j.slide) { const x0 = Math.min(...P.map(p => p[0])) - 9, x1 = Math.max(...P.map(p => p[0])) + 9, z0 = Math.min(...P.map(p => p[1])) - 9, z1 = Math.max(...P.map(p => p[1])) + 9, hw = j.w / 2 + (j.id === 'R1' ? 0.3 : 3);
      land.heap(x0, x1, z0, z1, j.id === 'R1' ? M_CLAY : M_SOIL, (x, z) => { const [d, i] = near(P, x, z), e = Math.min(hw + 1.8 - d, Math.min(j.S[i] - j.L * (j.hr ? j.hr[0] : 0), j.L * (j.hr ? j.hr[1] : 1) - j.S[i]) + 0.4 - (i === 0 || i === n - 1 ? 1 : 0)); if (e <= 0) return 0; return Math.min(e * 0.6, j.slide * (0.45 + 0.85 * fbm2(x * 0.35 + 3, z * 0.35))); }); }
    j.cells = []; const hw = j.w / 2; for (let i = 0; i < n - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz) || 1; for (let o = -hw + 0.5; o <= hw - 0.4; o += 1) { const x = P[i][0] - dz / l * o, z = P[i][1] + dx / l * o; j.cells.push([x, z, j.slide ? land.ground(x, z) : T[i], i]); } }
    // asos yo'l sathidan pastda bo'lsin (kesib bo'ladigan)
    // ko'chki ostidagi eski yo'l — zichlangan qattiq asos: otval undan pastga tushmaydi
    if (j.slide) land.each(Math.min(...P.map(p => p[0])) - 8, Math.max(...P.map(p => p[0])) + 8, Math.min(...P.map(p => p[1])) - 8, Math.max(...P.map(p => p[1])) + 8, (k, x, z) => { if (near(P, x, z)[0] < j.w / 2 + 1.5) land.B[k] = Math.max(land.B[k], land.S0[k] - 0.03); });
    if (j.cut) for (const [x, z, t] of j.cells) land.each(x - 3, x + 3, z - 3, z + 3, k => { if (!land.K[k] && land.S0[k] - land.B[k] > 0.05) land.B[k] = Math.min(land.B[k], t - 1); });
  }
}
function near(P, x, z) { let b = 1e9, k = 0; for (let i = 0; i < P.length; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < b) { b = d; k = i; } } return [Math.sqrt(b), k]; }

export class Roads {
  constructor(o) {
    Object.assign(this, o); const st = this.state; st.roads = st.roads || {}; this.cur = null; this.t = 0; this.sc = {}; this.pave = [];
    this.pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.34, vertexColors: true, depthWrite: false, transparent: true, opacity: 0.95 })); this.pts.frustumCulled = false; this.pts.renderOrder = 3; scene.add(this.pts);
    this.stakes = {}; this.rocks = {};
    for (const j of JOBS) { if (st.roads[j.id]) { this.finish(j, true); continue; } this.stakes[j.id] = this.mark(j); }
    if (!st.roads.R1) for (const [dx, dz] of [[-1.5, 64], [1.8, 70], [0, 75]]) this.site.addRock(-9 + dx, dz);
    if (!st.roads.R2) for (const [x, o] of [[-148, 1.5], [-143, -2], [-138, 2.2], [-136, -1]]) this.site.addRock(x, roadZ(x) + o);
    // yo'nalish belgisi
    this.bea = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 34, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); this.bea.visible = false; scene.add(this.bea);
    st.road0 = st.road0 || {}; for (const j of JOBS) { const s = this.measure(j); if (st.road0[j.id] === undefined) st.road0[j.id] = Math.min(s, NEED - 0.12); }
    if (!st.task || st.roads[st.task]) st.task = (JOBS.find(j => !st.roads[j.id]) || {}).id || null;
  }
  /** Ekrandagi foiz: ish boshidagi holat — 0%, qabul qilish chegarasi — 100% */
  pct(j) { if (this.rolling(j)) return Math.round(100 * clamp((j.dn || 0) / needD(j), 0, 1)); return this.pctLevel(j); }
  pctLevel(j) { const s0 = this.state.road0[j.id] ?? 0; return Math.round(100 * clamp(((this.sc[j.id] || 0) - s0) / (NEED - s0), 0, 1)); }
  /** Tekislab bo'lingan, endi zichlash bosqichi */
  rolling(j) { return needsRoll(j) && !!(this.state.roadC || {})[j.id]; }
  open(id) { return !!this.state.roads[id]; }
  job() { return JOBS.find(j => j.id === this.state.task && !this.state.roads[j.id]) || null; }
  mark(j) {
    const g = new THREE.Group(); scene.add(g); const post = (x, z) => { const y = terrainH(x, z), p = new THREE.Mesh(PG, MAT.white); p.position.set(x, y + 0.6, z); g.add(p); const f = new THREE.Mesh(FG, MAT.amber); f.position.set(x, y + 1.15, z + 0.16); g.add(f); };
    if (j.lot) { for (const a of [-1, 1]) for (const b of [-1, 1]) post(j.x + a * j.W / 2, j.z + b * j.D / 2); this.board(g, j.x + (Math.abs(Math.sin(j.lot.ry)) > 0.5 ? Math.sin(j.lot.ry) * (j.W / 2 + 0.3) : j.W / 2 - 2), j.z + Math.cos(j.lot.ry) * (Math.abs(Math.sin(j.lot.ry)) > 0.5 ? 0 : j.D / 2 + 0.3) + (Math.abs(Math.sin(j.lot.ry)) > 0.5 ? j.D / 2 - 2 : 0), j.lot.ry, 'UCHASTKA', '#2e7d32'); return g; }
    const P = j.P, hw = j.w / 2; for (let i = 0; i < P.length - 1; i += 6) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz) || 1; for (const s of [-1, 1]) post(P[i][0] - dz / l * s * (hw + 0.5), P[i][1] + dx / l * s * (hw + 0.5)); }
    for (const e of [0, P.length - 1]) { const q = P[e], r = P[e ? e - 1 : 1], dx = q[0] - r[0], dz = q[1] - r[1], l = Math.hypot(dx, dz) || 1, ry = Math.atan2(dx, dz); this.board(g, q[0] + dx / l * 2 - dz / l * (hw - 0.6), q[1] + dz / l * 2 + dx / l * (hw - 0.6), ry, "YO'L YOPIQ", '#c62828'); }
    return g;
  }
  board(g, x, z, ry, text, col) {
    const b = new THREE.Group(); b.position.set(x, terrainH(x, z), z); b.rotation.y = ry; g.add(b);
    const add = (s, p, m, r = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(...s), m); o.position.set(...p); o.rotation.x = r; o.castShadow = true; b.add(o); return o; };
    for (const s of [-0.95, 0.95]) { add([0.07, 1.25, 0.07], [s, 0.6, 0.18], MAT.steelDark, -0.25); add([0.07, 1.25, 0.07], [s, 0.6, -0.18], MAT.steelDark, 0.25); }
    add([2.3, 0.28, 0.05], [0, 0.55, 0.2], STR()); const m = new THREE.MeshStandardMaterial({ map: signTex(text, col, '#ffffff'), roughness: 0.5 }); add([2.1, 0.62, 0.05], [0, 1.15, 0.05], [MAT.white, MAT.white, MAT.white, MAT.white, m, m]);
    for (const s of [-0.95, 0.95]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), MAT.amber); o.position.set(s, 1.32, 0.02); b.add(o); }
  }
  /** Tayyorlik ulushi; pts=true — nivelir nuqtalari ham yangilanadi */
  measure(j, pts) {
    if (free(j)) j.hh = profile(j);
    let ok = 0, dn = 0; const st2 = this.rolling(j), n = j.cells.length, pa = pts && this.pts.geometry.attributes.position, ca = pts && this.pts.geometry.attributes.color;
    for (let i = 0; i < n; i++) { const [x, z, t, si] = j.cells[i], h = terrainH(x, z), e = h - t, gd = good(j, e, h, x, z, si); if (gd) ok++; const de = land.dense(land.idx(x, z)), dg = de >= DENS; if (dg) dn++;
      if (pts) { pa.setXYZ(i, x, h + 0.12, z); if (st2 && gd) ca.setXYZ(i, dg ? 0.2 : 1, dg ? 0.95 : 0.45 + de * 0.7, dg ? 0.35 : 0.1); else if (gd) ca.setXYZ(i, 0.2, 0.95, 0.35); else if (e > 0) ca.setXYZ(i, 1, clamp(0.55 - e * 0.25, 0.05, 0.5), 0.15); else ca.setXYZ(i, 0.2, clamp(0.6 + e * 0.2, 0.2, 0.6), 1); } }
    if (pts) { pa.needsUpdate = ca.needsUpdate = true; }
    j.dn = dn / n;
    const inJ = (x, z) => j.lot ? Math.abs(x - j.x) < j.W / 2 && Math.abs(z - j.z) < j.D / 2 : near(j.P, x, z)[0] < j.w / 2;
    j.rk = this.site.rocks.filter(o => !o.busy && o.r > 0.45 && Math.abs(o.x - j.x) < 60 && Math.abs(o.z - j.z) < 60 && inJ(o.x, o.z)).length;
    j.tr = treeCols.filter(c => c.tree && !c.tree.felled && Math.abs(c.x - j.x) < 70 && Math.abs(c.z - j.z) < 70 && inJ(c.x, c.z)).length + (this.trees ? this.trees.bodies.filter(b => Math.abs(b.x - j.x) < 70 && Math.abs(b.z - j.z) < 70 && [0.1, 0.45, 0.8].some(u => inJ(b.x + Math.sin(b.th) * b.H * u, b.z + Math.cos(b.th) * b.H * u))).length : 0);
    return this.sc[j.id] = Math.max(0, ok - (free(j) ? (j.tr + j.rk) * 9 : 0)) / n;
  }
  show(j) {
    this.cur = j; const g = this.pts.geometry; g.dispose(); this.pts.geometry = new THREE.BufferGeometry(); if (!j) return;
    for (const k of ['position', 'color']) this.pts.geometry.setAttribute(k, new THREE.BufferAttribute(new Float32Array(j.cells.length * 3), 3)); this.measure(j, true);
  }
  finish(j, instant) {
    this.state.roads[j.id] = 1; const g = this.stakes[j.id]; if (g) { scene.remove(g); delete this.stakes[j.id]; }
    if (j.lot) { const m = 1; land.each(j.x - j.W / 2 + m, j.x + j.W / 2 - m, j.z - j.D / 2 + m, j.z + j.D / 2 - m, k => { land.H[k] = L + 0.02; land.U[k] = 1; land.M[k] = M_GRAVEL; land.P[k] = 200; }); raiseHouse(j.lot, instant); return; }
    // kesma/ko'tarma yo'l: haydovchi ochgan haqiqiy profil silliqlanib, shu sathda yotqiziladi
    if (free(j)) { const rt = this.state.roadT || (this.state.roadT = {}); if (!instant) { const h = profile(j), n = h.length; h[0] = j.T[0]; h[n - 1] = j.T[n - 1]; for (let q = 0; q < 14; q++) for (let i = 1; i < n - 1; i++) h[i] = (h[i - 1] + h[i] * 2 + h[i + 1]) / 4; rt[j.id] = Array.from(h, v => +(j.fill ? Math.max(v, L - 0.1) : v).toFixed(2)); } if (rt[j.id] && rt[j.id].length === j.P.length) j.T = rt[j.id]; }
    const x0 = Math.min(...j.P.map(p => p[0])) - 10, x1 = Math.max(...j.P.map(p => p[0])) + 10, z0 = Math.min(...j.P.map(p => p[1])) - 10, z1 = Math.max(...j.P.map(p => p[1])) + 10, list = [];
    land.each(x0, x1, z0, z1, (k, x, z) => { const [d, i] = near(j.P, x, z); if (d < j.w / 2 + 1.4 && !(i === 0 || i === j.P.length - 1) || d < 1.2 || (land.K[k] && d < 10)) list.push([k, j.S[i], d, j.T[i]]); });
    list.sort((a, b) => a[1] - b[1]); const o = { j, list, i: 0, s: 0, z0: [x0, x1, z0, z1] }; if (instant) { o.s = 1e9; this.paveStep(o, 0); } else this.pave.push(o);
  }
  paveStep(o, dt) {
    o.s += dt * 16; const { j, list } = o, hw = j.w / 2; let a = o.i;
    while (o.i < list.length && list[o.i][1] <= o.s) { const [k, , d, t] = list[o.i++]; if (land.K[k]) { land.H[k] = land.S0[k]; land.U[k] = 0; continue; } const tt = j.slide ? land.S0[k] : t, e = 1 - smooth(hw - 0.3, hw + 1.4, d); land.H[k] = Math.max(land.B[k], lerp(land.H[k], tt + 0.03, e)); if (e > 0.4) { land.U[k] = 1; land.M[k] = M_GRAVEL; land.P[k] = 170; if (land.S0[k] - land.H[k] > -0.02) { land.S0[k] = land.H[k] - 0.04; } } }
    if (o.i > a) land.each(o.z0[0], o.z0[1], o.z0[2], o.z0[3], () => {});
    return o.i >= list.length;
  }
  select(id) { this.state.task = id; const j = this.job(); this.show(null); if (j) this.toast(`${j.ic} ${j.name}: belgilangan joyga boring`, '#ffd27a'); this.save(); }
  card(j) { const vol = j.cells.reduce((s, [x, z, t]) => s + Math.abs(terrainH(x, z) - t), 0); this.showCard(`<h3>${j.ic} ${j.name}</h3><div>${j.tip}</div><div>${j.lot ? `Maydon: <b>${j.W}×${j.D} m</b>` : `Uzunligi: <b>${Math.round(j.L)} m</b>, eni <b>${j.w} m</b>`} · tuproq ≈ <b>${Math.round(vol)} m³</b>${j.rk ? ` · tosh: <b>${j.rk}</b>` : ''}${j.tr ? ` · daraxt: <b>${j.tr}</b>` : ''}</div><div class="tot">Mukofot: ${j.pay.toLocaleString('ru-RU')} so'm</div>`, 7); }
  update(dt, v, time) {
    for (let i = this.pave.length - 1; i >= 0; i--) if (this.paveStep(this.pave[i], dt)) this.pave.splice(i, 1);
    this.t += dt; const j = this.job();
    // yaqin turgan ishni avtomatik tanlash
    if (this.t > 0.3) { this.t = 0; let b = null, bd = 26; for (const q of JOBS) if (!this.state.roads[q.id]) { const d = q.lot ? Math.hypot(v.x - q.x, v.z - q.z) - 6 : near(q.P, v.x, v.z)[0]; if (d < bd) { bd = d; b = q; } }
      if (b && this.cur !== b) { this.show(b); if (this.state.task !== b.id) this.state.task = b.id; if (!b.seen) { b.seen = 1; this.card(b); } } else if (!b && this.cur) this.show(null);
      if (this.cur) { const c = this.cur, s = this.measure(c, true); const ro = this.rolling(c); if (s >= (ro ? NEED - 0.1 : NEED) && !c.rk && !c.tr) {
        if (!needsRoll(c) || c.dn >= needD(c)) this.done(c);
        else if (!ro) { (this.state.roadC = this.state.roadC || {})[c.id] = 1; this.save(); this.chime(); this.showCard(`<h3>🛞 Endi zichlang</h3><div>${c.ic} ${c.name}: yer tekis. Bo'sh tuproq cho'kmasligi uchun <b>katok</b> bilan titratib bosing — sariq nuqtalar yashil bo'lguncha.</div>`, 7); } }
        else if (ro && s < NEED - 0.2) { delete this.state.roadC[c.id]; this.toast("⚠ Yer yana notekis bo'ldi — avval tekislang", '#ffb74d'); } } }
    this.bea.visible = !!j && Math.hypot(v.x - j.x, v.z - j.z) > 40; if (this.bea.visible) { this.bea.position.set(j.x, terrainH(j.x, j.z) + 16, j.z); this.bea.material.opacity = 0.13 + 0.05 * Math.sin(time * 2.4); }
  }
  done(j) {
    // sifat tekshiruvi: tekislik va zichlik aniq o'lchanadi, sifatli ishga ustama
    const lv = this.sc[j.id] || 0, de = needsRoll(j) ? j.dn : 1, q = clamp(((lv - NEED + de - (needsRoll(j) ? needD(j) : NEED)) / 2) / 0.13, 0, 1), bonus = Math.round(j.pay * 0.25 * q / 1000) * 1000, pay = j.pay + bonus;
    this.finish(j, false); this.show(null); this.state.money += pay; this.state.roadDone = (this.state.roadDone || 0) + 1; const nx = JOBS.find(q => !this.state.roads[q.id]); this.state.task = nx ? nx.id : null;
    this.showCard(`<h3>✅ ${j.lot ? "Yangi uy qurilmoqda!" : "Yo'l ochildi!"}</h3><div>${j.ic} ${j.name}</div><div>📋 Sifat: tekislik <b>${Math.round(lv * 100)}%</b>${needsRoll(j) ? ` · zichlik <b>${Math.round(de * 100)}%</b>` : ''}${bonus ? ` · ustama <b>+${bonus.toLocaleString('ru-RU')}</b>` : ''}</div><div class="tot">+${pay.toLocaleString('ru-RU')} so'm</div>${nx ? `<div>Keyingi ish: ${nx.ic} <b>${nx.name}</b></div>` : "<div>🏆 Barcha yo'l va uchastkalar tayyor!</div>"}`, 7); this.chime(); this.save();
  }
  hud(v, camYaw) {
    const j = this.job(); if (!j) return ''; const pc = this.pct(j);
    if (this.cur === j) return `${j.ic} <b>${j.name}</b>: <b>${pc}%</b>${j.rk ? ` · 🪨 <b>${j.rk}</b>` : ''}${j.tr ? ` · 🌲 <b>${j.tr}</b>` : ''}<div class="bar"><i style="width:${Math.min(100, pc)}%;background:${pc >= 100 ? '#34c759' : '#ffb74d'}"></i></div><small>${this.rolling(j) ? '🛞 Katok bilan zichlang: 🟡 bo\'sh · 🟢 zich' : "🟢 tayyor · 🔴 baland (suring) · 🔵 past (to'ldiring)"}</small>`;
    const a = Math.atan2(j.x - v.x, j.z - v.z) - camYaw; return `<span class="nav" style="transform:rotate(${(-a).toFixed(2)}rad)">⬆</span> ${j.name} — <b>${Math.round(Math.hypot(v.x - j.x, v.z - j.z))} m</b>`;
  }
  listHtml() { return JOBS.map(j => { const ok = this.state.roads[j.id], pc = ok ? 100 : (this.measure(j), this.pct(j)), on = this.state.task === j.id && !ok; return `<div class="up job${on ? ' on' : ''}"><div class="ic">${j.ic}</div><div class="t"><b>${j.name}</b><span>${ok ? '✅ Bajarildi' : `Tayyor: ${pc}%${j.rk ? ` · tosh ${j.rk}` : ''}${j.tr ? ` · daraxt ${j.tr}` : ''} · ${j.pay.toLocaleString('ru-RU')} so'm`}</span></div>${ok ? '' : `<button data-job="${j.id}">${on ? 'Tanlangan' : 'Tanlash'}</button>`}</div>`; }).join(''); }
}
const PG = new THREE.BoxGeometry(0.07, 1.3, 0.07), FG = new THREE.BoxGeometry(0.02, 0.2, 0.3);
let strM = null; function STR() { if (strM) return strM; const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 32); x.fillStyle = '#d32f2f'; for (let i = -1; i < 8; i++) { x.beginPath(); x.moveTo(i * 40, 32); x.lineTo(i * 40 + 20, 32); x.lineTo(i * 40 + 40, 0); x.lineTo(i * 40 + 20, 0); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return strM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }); }
void M_RUBBLE; void T;
