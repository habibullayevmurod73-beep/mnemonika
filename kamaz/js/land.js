/* Yagona yer: butun xarita 0.5 m kataklarda — hamma joyini qazish, surish, to'kish, bosib tekislash mumkin.
   H  — hozirgi sath, S0 — tabiiy (dastlabki) sath, B — qazib bo'lmaydigan asos (asfalt, bino tagi, qoya).
   Tuproq qatlamlari: o't → qora tuproq → qizg'ish loy → tosh aralash. Ko'chirilgan material turi (M) va zichligi (P) saqlanadi.
   Ko'rinish: 40 m bo'laklar, masofaga qarab 0.5 / 1 / 2 / 4 m aniqlikda. */
import { THREE, T, Q, scene, clamp, lerp, smooth, mulberry, TX, surf } from './core.js';

import { STY } from './style.js';
import { fineTex, uFine, FW, fineCenter, fineFlush, teeth, clods, smoothCut } from './fine.js';
export const CELL = 0.5, HX = 320, HZ = 160;
const NX = HX * 2 / CELL + 1, NZ = HZ * 2 / CELL + 1, NN = NX * NZ;
const NX1 = HX * 2 + 1, NZ1 = HZ * 2 + 1;
/** Material turlari */
export const M_SOIL = 0, M_SAND = 1, M_GRAVEL = 2, M_CLAY = 3, M_RUBBLE = 4, M_SNOW = 5;
export const MAT_NAME = ['tuproq', 'qum', "shag'al", 'loy tuproq', 'tosh aralash', 'qor'];
export const MAT_COL = [[0.2, 0.135, 0.08], [0.76, 0.62, 0.4], [0.5, 0.47, 0.42], [0.42, 0.26, 0.15], [0.42, 0.37, 0.32], [0.9, 0.93, 0.97]];
const REPOSE = [0.8, 0.66, 0.72, 0.86, 0.84, 0.9];
const D_TOP = 0.3, D_CLAY = 1.7;

export const uWet = { value: 0 }, uSnow = { value: 0 };
/** Joy ranglari: o't, tuproq, qum, qoya, loy tusi va qatlamlar (chastota, kuch, rejim; uch rang) */
const c3 = (r, g, b) => ({ value: new THREE.Vector3(r, g, b) });
export const uPl = { uTG: c3(1, 1, 1), uTD: c3(1, 1, 1), uTS: c3(1, 1, 1), uTR: c3(1, 1, 1), uTM: c3(1, 1, 1), uStr: c3(0, 0, 0), uSa: c3(1, 1, 1), uSb: c3(1, 1, 1), uSc: c3(1, 1, 1), uPB: { value: 0 } };

export class Land {
  constructor() {
    this.H = new Float32Array(NN); this.S0 = new Float32Array(NN); this.B = new Float32Array(NN); this.V = new Float32Array(NN).fill(1e9);   // V — tegilmagan (qattiq) yerning usti
    this.M = new Uint8Array(NN); this.U = new Uint8Array(NN); this.P = new Uint8Array(NN); this.K = new Uint8Array(NN);
    this.sp = new Uint8Array(NX1 * NZ1 * 8);
    this.wall = new Uint8Array(NN); this.wallL = []; this.act = []; this.onSlide = null;
    this.area = CELL * CELL; this.lastMat = M_SOIL; this.ver = 0; this.chg = null; this.saveDirty = false;
    this.isLand = true; this.wetAt = null;
    // kesakli tuproq bir tekis yotmaydi: har katakda doimiy kichik notekislik
    this.lump = new Uint8Array(NN); { const r = mulberry(7); for (let k = 0; k < NN; k++) this.lump[k] = r() * 256; }
  }
  /** Boshlang'ich relyef: ground(x,z) → sath, depth(x,z,h) → qazish chuqurligi, splat(x,z,h,out[7],slope) → qoplama ulushlari */
  init(ground, depth, splat) {
    const g = new Float32Array(NX1 * NZ1), d = new Float32Array(NX1 * NZ1), o = new Float32Array(8);
    for (let j = 0, k = 0; j < NZ1; j++) for (let i = 0; i < NX1; i++, k++) { const x = i - HX, z = j - HZ; g[k] = ground(x, z); d[k] = depth(x, z, g[k]); }
    for (let j = 0, k = 0; j < NZ1; j++) for (let i = 0; i < NX1; i++, k++) {
      const a = g[k - (i > 0 ? 1 : 0)], b = g[k + (i < NX1 - 1 ? 1 : 0)], c = g[k - (j > 0 ? NX1 : 0)], e = g[k + (j < NZ1 - 1 ? NX1 : 0)];
      o.fill(0); splat(i - HX, j - HZ, g[k], o, Math.hypot(b - a, e - c) / 2);
      for (let q = 0; q < 8; q++) this.sp[k * 8 + q] = clamp(o[q], 0, 1) * 255;
    }
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
      const i0 = i >> 1, j0 = j >> 1, ox = i & 1, oz = j & 1, p = j0 * NX1 + i0;
      const h = (g[p] + g[p + ox] + g[p + oz * NX1] + g[p + ox + oz * NX1]) / 4, dd = Math.min(d[p], d[p + ox], d[p + oz * NX1], d[p + ox + oz * NX1]);
      this.H[k] = this.S0[k] = h; this.B[k] = h - dd;
    }
  }
  idx(x, z) { const i = clamp(Math.round((x + HX) / CELL), 0, NX - 1), j = clamp(Math.round((z + HZ) / CELL), 0, NZ - 1); return j * NX + i; }
  _lerp(A, x, z) {
    let fx = (x + HX) / CELL, fz = (z + HZ) / CELL;
    fx = fx < 0 ? 0 : fx > NX - 1.001 ? NX - 1.001 : fx; fz = fz < 0 ? 0 : fz > NZ - 1.001 ? NZ - 1.001 : fz;
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * NX + i;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + NX] * (1 - u) + A[k + NX + 1] * u) * v;
  }
  height(x, z) { const h = this._lerp(this.H, x, z); if (!this.E) return h; const d = this.snowAt(x, z); return d > 0.22 ? h + (d - 0.22) * 0.85 : h; }
  /* ---- Qor: qalinlik D = max(0, G + E[k]); G — umumiy qatlam, E — shu katakdagi farq (surilgan joyda manfiy, uyumda musbat) ---- */
  G = 0; E = null;
  snowK(k) { const d = this.G + this.E[k]; return d > 0 ? d : 0; }
  snowAt(x, z) {
    if (!this.E) return 0; let fx = (x + HX) / CELL, fz = (z + HZ) / CELL; fx = clamp(fx, 0, NX - 1.001); fz = clamp(fz, 0, NZ - 1.001); const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * NX + i;
    return (this.snowK(k) * (1 - u) + this.snowK(k + 1) * u) * (1 - v) + (this.snowK(k + NX) * (1 - u) + this.snowK(k + NX + 1) * u) * v;
  }
  /** Yuza sathi (qor bilan birga) */
  topH(x, z) { return this._lerp(this.H, x, z) + this.snowAt(x, z); }
  snowInit(noSnow) {
    if (this.E) return; const E = this.E = new Float32Array(NN), H = this.H;
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i, x = i * CELL - HX, z = j * CELL - HZ, s = Math.hypot(H[k + 1] - H[k - 1], H[k + NX] - H[k - NX]) / (2 * CELL); E[k] = noSnow(x, z, H[k]) ? -99 : (s > 0.75 ? -(s - 0.75) * 0.5 : 0) + 0.05 * Math.sin(x * 0.21 + Math.sin(z * 0.13) * 2) * Math.cos(z * 0.17) - (this.K[k] ? 0.1 : 0); }
    this.view.mark(1, NX - 2, 1, NZ - 2);
  }
  /** Umumiy qatlam o'zgarishi: eriganda surilgan joylar «eslab qolinmaydi», uyumlar sekinroq eriydi */
  setSnow(g) {
    if (!this.E) return; const d = g - this.G; this.G = g; uSnow.value = g; if (d >= 0) return; this._melt = (this._melt || 0) - d; if (this._melt < 0.02) return; const q = this._melt * 0.45; this._melt = 0;
    const E = this.E; for (let k = 0; k < NN; k++) { const e = E[k]; if (e < -50) continue; if (e > 0.12) E[k] = e + q; else if (g + e < 0) E[k] = -g; } this.view.mark(1, NX - 2, 1, NZ - 2);
  }
  addSnow(x, z, vol, rad = 0.6) {
    if (!this.E || vol <= 0) return; let sum = 0; const E = this.E, lp = this.lump; this._cells(x, z, rad, (k, w) => { sum += w * (0.6 + 0.8 * lp[k] / 256); }); if (sum <= 0) return; const q = vol / sum / this.area;
    this.relaxSnow(this._cells(x, z, rad, (k, w) => { if (E[k] < -50) return; if (this.G + E[k] < 0) E[k] = -this.G; E[k] += q * w * (0.6 + 0.8 * lp[k] / 256); }));
  }
  takeSnow(x, z, vol, rad = 0.8) {
    if (!this.E) return 0; let sum = 0, got = 0; this._cells(x, z, rad, (k, w) => { sum += Math.min(this.snowK(k), 1.2) * w; }); if (sum < 1e-4) return 0; const q = vol / this.area / sum;
    const bb = this._cells(x, z, rad, (k, w) => { const d = this.snowK(k); if (d <= 0) return; const a = Math.min(d, q * Math.min(d, 1.2) * w); this.E[k] -= a; got += a; }); this.relaxSnow(bb); return got * this.area;
  }
  /** Qor uyumi o'z qiyaligigacha to'kiladi; tegilmagan qatlam devori tik turaveradi */
  relaxSnow(bb, iters = 5) {
    let [i0, i1, j0, j1] = bb; const { H, E } = this, G = this.G; let moved = true;
    const flow = (a, b) => {
      let da = G + E[a], db = G + E[b]; if (da < 0) da = 0; if (db < 0) db = 0; let df = H[a] + da - H[b] - db; if (df < 0) { const t = a; a = b; b = t; da = db; df = -df; }
      const lim = (da > G + 0.12 ? 0.86 : 1.5) * CELL; if (df <= lim || da < 0.01 || E[b] < -50) return; const m = Math.min((df - lim) * 0.42, da); if (G + E[b] < 0) E[b] = -G; E[a] -= m; E[b] += m; moved = true;
    };
    for (let it = 0; it < iters && moved; it++) { moved = false; i0 = Math.max(1, i0 - 1); j0 = Math.max(1, j0 - 1); i1 = Math.min(NX - 2, i1 + 1); j1 = Math.min(NZ - 2, j1 + 1); for (let j = j0; j <= j1; j++) for (let k = j * NX + i0, e = j * NX + i1; k <= e; k++) { flow(k, k + 1); flow(k, k + NX); } }
    this._mark(i0, i1 + 1, j0, j1 + 1);
  }
  /** Otval qor qatlamini kesadi: cutY dan yuqorisi olinadi, bins — eniga bo'lingan hajm (m³) */
  scrapeSnow(ex, ez, cutY, fx, fz, W, b0, b1, bins, tilt = 0) {
    if (!this.E) return 0; const { E, H } = this, nb = bins.length; let tot = 0; const G = this.G;
    const bb = this._rect(ex, ez, fx, fz, W, b0, b1, (k, a) => { const d = G + E[k]; if (d < 0.004) return; let lo = Math.max(0, cutY + tilt * a - H[k]); if (lo < 0.05) lo = 0; const t = d - lo; if (t <= 0.003) return; E[k] -= t; const c = t * this.area; tot += c; bins[Math.min(nb - 1, Math.max(0, Math.floor((a + W / 2) / W * nb)))] += c; });
    if (tot > 0) this._mark(...bb); return tot;
  }
  /** G'ildirak va gusenitsa qorni bosib iz qoldiradi */
  pressSnow(x, z, r, k0 = 0.7) {
    if (!this.E || this.G + 0.01 <= 0 && this.snowAt(x, z) < 0.02) return; let any = false; const { E } = this, G = this.G;
    const bb = this._cells(x, z, r * 0.75, (k, w) => { const d = G + E[k]; if (d < 0.03 || w < 0.25) return; const t = Math.max(0.025, d > 0.3 ? d - 0.16 : d * 0.3), m = (d - t) * k0 * Math.min(1, w * 1.4); if (m < 0.004) return; E[k] -= m; any = true; }); if (any) this._mark(...bb);
  }
  ground(x, z) { return this._lerp(this.S0, x, z); }
  rock(x, z) { return this._lerp(this.B, x, z); }
  /** Qaziladigan qalinlik (eski SandField.sample ma'nosi) */
  sample(x, z) { return this._lerp(this.H, x, z) - this._lerp(this.B, x, z); }
  inside(x, z) { return Math.abs(x) < HX - 2 && Math.abs(z) < HZ - 2; }
  /** Katakdagi eng ustki material */
  top(k) {
    const d = this.S0[k] - this.H[k];
    if (this.U[k] && d < -0.015) return this.M[k];
    const i = k % NX, j = (k - i) / NX, s = ((j >> 1) * NX1 + (i >> 1)) * 8;
    if (this.sp[s + 5] > 110 && d < 1.2) return M_SAND; if (this.sp[s + 3] > 120 && d < 0.5) return M_GRAVEL;
    return d < D_TOP ? M_SOIL : d < D_CLAY ? M_CLAY : M_RUBBLE;
  }
  matAt(x, z) { const k = this.idx(x, z); return this.E && this.snowK(k) > 0.08 ? M_SNOW : this.top(k); }
  /** Tegilmagan qatlam qattiqligi 0…1: qora tuproq yumshoq, loy qattiq, toshloq juda qattiq; bo'shatilgan joy — 0 */
  hard(k) {
    const v = this.V[k]; if (this.H[k] > v + 0.05 || this.S0[k] - this.B[k] < 0.02) return 0; const d = this.S0[k] - v, i = k % NX, j = (k - i) / NX, s = ((j >> 1) * NX1 + (i >> 1)) * 8;
    if (this.sp[s + 5] > 110 && d < 1.2) return 0.05; return d < D_TOP ? 0.12 : d < D_CLAY ? 0.55 : 1;
  }
  hardAt(x, z) { return this.hard(this.idx(x, z)); }
  /** Riper: qattiq qatlamni depth chuqurlikkacha yoradi — tuproq ozgina ko'pchiydi. Yorilgan hajm (m³) qaytadi */
  rip(x, z, rad, depth) {
    let dv = 0; const { H, B, V, U, P, M, K, lump } = this;
    const bb = this._cells(x, z, rad, (k, w) => {
      if (w < 0.25 || K[k] || H[k] - B[k] < 0.05) return; const to = Math.max(B[k], H[k] - depth), v = Math.min(V[k], H[k]); if (v - to < 0.04) return;
      const d = v - to, t = this.top(k); V[k] = to; H[k] += d * (0.05 + 0.2 * lump[k] / 256); M[k] = t; U[k] = 1; P[k] = 0; dv += d;
    });
    if (dv > 0) this._mark(...bb); return dv * this.area;
  }
  _virgin() { for (let k = 0; k < NN; k++) this.V[k] = Math.min(this.S0[k], this.H[k]); }
  loose(k) { return this.U[k] && this.H[k] > this.S0[k] + 0.03; }
  grass(x, z) { const k = this.idx(x, z); if (this.U[k] || this.S0[k] - this.B[k] < 0.02) return 0; const s = (clamp(Math.round(z + HZ), 0, NZ1 - 1) * NX1 + clamp(Math.round(x + HX), 0, NX1 - 1)) * 8, a = this.sp; return 1 - Math.min(255, a[s] + a[s + 1] + a[s + 2] + a[s + 3] + a[s + 4] + a[s + 5]) / 255; }
  _mark(i0, i1, j0, j1) {
    this.ver++; this.saveDirty = true;
    const c = this.chg; if (!c) this.chg = [i0, i1, j0, j1]; else { c[0] = Math.min(c[0], i0); c[1] = Math.max(c[1], i1); c[2] = Math.min(c[2], j0); c[3] = Math.max(c[3], j1); }
    if (this.view) this.view.mark(i0, i1, j0, j1);
  }
  _cells(x, z, rad, cb) {
    const fx = (x + HX) / CELL, fz = (z + HZ) / CELL, r = Math.ceil(rad * 1.5 / CELL);
    const i0 = Math.max(1, Math.floor(fx) - r), i1 = Math.min(NX - 2, Math.ceil(fx) + r), j0 = Math.max(1, Math.floor(fz) - r), j1 = Math.min(NZ - 2, Math.ceil(fz) + r);
    const R2 = rad * rad * 2.25, s = 1 / (rad * rad * 0.5);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i - fx) * CELL, dz = (j - fz) * CELL, d2 = dx * dx + dz * dz; if (d2 <= R2) cb(j * NX + i, Math.exp(-d2 * s)); }
    return [i0, i1, j0, j1];
  }
  add(x, z, vol, rad = 0.8, mat = this.lastMat) {
    if (vol <= 0) return 0; if (mat === M_SNOW) { if (this.E) this.addSnow(x, z, vol, rad); return 0; } let sum = 0; const lp = this.lump, am = mat === M_SAND ? 0.15 : 0.9, lw = k => 1 + am * (lp[k] / 256 - 0.5); this._cells(x, z, rad, (k, w) => { sum += w * lw(k); }); if (sum <= 0) return vol;
    const H = this.H, q = vol / sum / this.area;
    const bb = this._cells(x, z, rad, (k, w) => { const a = q * w * lw(k); if (a < 1e-5) return; if (a > 0.004 || !this.U[k]) this.M[k] = mat; this.U[k] = 1; H[k] += a; this.P[k] = this.P[k] * 0.6; });
    if (vol > 0.003) clods(x, z, Math.min(1.3, rad * 1.15), am * Math.min(1, 0.4 + vol * 4)); this.relax(bb, 3); return 0;
  }
  remove(x, z, vol, rad = 0.9) {
    if (this.E && this.snowAt(x, z) > 0.05) { const g = this.takeSnow(x, z, vol, rad); if (g > 0) { this.lastMat = M_SNOW; return g; } }
    const H = this.H, B = this.B; let sum = 0, bk = -1, bw = 0;
    this._cells(x, z, rad, (k, w) => { const h = H[k] - B[k]; if (h <= 0) return; sum += Math.min(h, 1.5) * w; if (w > bw) { bw = w; bk = k; } });
    if (sum <= 1e-5) return 0;
    this.lastMat = this.top(bk); let take = 0; const want = vol / this.area;
    const bb = this._cells(x, z, rad, (k, w) => { const h = H[k] - B[k]; if (h <= 0) return; const a = Math.min(h, want * Math.min(h, 1.5) * w / sum); H[k] -= a; if (H[k] < this.V[k]) this.V[k] = H[k]; take += a; if (a > 0.003) { this.U[k] = 1; this.P[k] = 0; } });
    if (take > 0.002) teeth(x, z, rad); this.relax(bb, 3); return take * this.area;
  }
  /** Cho'mich kesimi: og'iz eni 2·hw, orqaga back, oldinga fwd (m); y — tig' sathi. Undan yuqorisi olinadi, chet kataklar qoplangan ulushicha kesiladi —
   *  shuning uchun chuqurning tubi tekis, devori tik chiqadi. Olingan hajm (m³) qaytadi */
  cut(x, z, fx, fz, hw, back, fwd, y, want) {
    if (this.E && this.snowAt(x, z) > 0.05) { const g = this.takeSnow(x, z, want, hw); if (g > 0) { this.lastMat = M_SNOW; return g; } }
    const { H, B, V, U, P } = this, lx = fz, lz = -fx, L = [], cv = (v, h) => clamp((h + CELL / 2 - Math.abs(v)) / CELL, 0, 1), mb = (fwd - back) / 2, hb = (fwd + back) / 2; let tot = 0, bk = -1, bd = 0;
    const bb = this._rect(x, z, fx, fz, hw * 2 + CELL, -back - CELL / 2, fwd + CELL / 2, (k, a, b) => {
      if (this.K[k]) return; const c = cv(a, hw) * cv(b - mb, hb); if (c < 0.02) return; let t = y;
      if (c < 0.98) { const s = a > 0 ? 0.8 : -0.8, o = this._lerp(H, x + lx * (a + s) + fx * b, z + lz * (a + s) + fz * b); t = y + (1 - c) * Math.max(0, o - y); }
      t = Math.max(t, B[k]); const d = H[k] - t; if (d <= 0.002) return; L.push(k, d); tot += d; if (d * c > bd) { bd = d * c; bk = k; }
    });
    if (tot <= 1e-5) return 0; this.lastMat = this.top(bk); const f = Math.min(1, want / this.area / tot);
    for (let i = 0; i < L.length; i += 2) { const k = L[i]; H[k] -= L[i + 1] * f; if (H[k] < V[k]) V[k] = H[k]; U[k] = 1; P[k] = 0; }
    teeth(x, z, hw * 1.05, true); this.relax(bb, 2); return tot * f * this.area;
  }
  /** Otval ostidagi bo'shliq: tig' sathidan past joy uyum tuprog'i bilan to'ladi. c — ustunlardagi zaxira (m³) */
  fillTo(ex, ez, cutY, fx, fz, W, b0, b1, c, mat, tilt = 0) {
    const { H, U, P, M, K } = this, nb = c.length; let tot = 0;
    const bb = this._rect(ex, ez, fx, fz, W, b0, b1, (k, a) => { const t = cutY + tilt * a - H[k]; if (t < 0.012) return; const i = Math.min(nb - 1, Math.max(0, Math.floor((a + W / 2) / W * nb))); let need = t * this.area, g = 0; for (const j of [i, i - 1, i + 1, i - 2, i + 2, i - 3, i + 3]) { if (j < 0 || j >= nb || g >= need) continue; const q = Math.min(c[j], need - g); c[j] -= q; g += q; } if (g < 1e-5) return; const h = g / this.area; H[k] += h; if (h > 0.004 || !U[k]) M[k] = mat; U[k] = 1; P[k] = Math.max(P[k] * 0.7, 40); tot += g; });
    if (tot > 0) this._mark(...bb); return tot;
  }
  /** Uyum oldidagi bo'sh tuproq (tegilmagan qatlam ustidagisi) uyumga qo'shiladi: q — shu kadrda olinadigan ulush */
  gather(ex, ez, cutY, fx, fz, W, b0, b1, bins, q, max) {
    const { H, V, U, S0 } = this, nb = bins.length; let tot = 0; if (max <= 0) return 0;
    const bb = this._rect(ex, ez, fx, fz, W, b0, b1, (k, a) => { if (!U[k] || tot >= max) return; const t = H[k] - Math.max(cutY, Math.min(V[k], S0[k])); if (t < 0.03) return; const c = Math.min(t * q * this.area, max - tot); H[k] -= c / this.area; bins[Math.min(nb - 1, Math.max(0, Math.floor((a + W / 2) / W * nb)))] += c; tot += c; });
    if (tot > 0) this._mark(...bb); return tot;
  }
  /** Tayyor shaklni yerga qo'yish: fn(a, b) — balandlik (m), hajm aniq vol ga tenglashtiriladi */
  lay(ex, ez, fx, fz, W, b0, b1, fn, vol, mat) {
    const { H, U, P, M, E } = this, L = []; let s = 0; const bb = this._rect(ex, ez, fx, fz, W, b0, b1, (k, a, b) => { const h = fn(a, b); if (h > 0.004) { L.push(k, h); s += h; } }); if (s <= 0) return vol; const q = vol / this.area / s, sn = mat === M_SNOW;
    for (let i = 0; i < L.length; i += 2) { const k = L[i], h = L[i + 1] * q; if (sn) { if (E[k] < -50) continue; if (this.G + E[k] < 0) E[k] = -this.G; E[k] += h; } else { H[k] += h; if (h > 0.01 || !U[k]) M[k] = mat; U[k] = 1; P[k] *= 0.4; } }
    if (sn) this.relaxSnow(bb); else this.relax(bb, 1); return 0;
  }
  /** Otval yonidagi marza: bir tekis cho'zilgan val (g'adir-budurligi mayda) */
  ridge(x, z, vol, rad, mat) {
    if (vol <= 0) return; if (mat === M_SNOW) return this.addSnow(x, z, vol, rad); const { H, U, P, M, lump } = this; let sum = 0; const w1 = (k, w) => w * (0.88 + 0.24 * lump[k] / 256);
    this._cells(x, z, rad, (k, w) => { sum += w1(k, w); }); if (sum <= 0) return; const q = vol / sum / this.area;
    const bb = this._cells(x, z, rad, (k, w) => { const a = q * w1(k, w); if (a < 1e-5) return; H[k] += a; if (a > 0.003 || !U[k]) M[k] = mat; U[k] = 1; P[k] *= 0.7; }); clods(x, z, rad * 1.1, 0.8); this.relax(bb, 2);
  }
  /** Tuproq qulashi: uyum — tabiiy qiyalik burchagigacha, tegilmagan yer devori tikroq turadi */
  relax(bb, iters = 5, live = null) {
    let [i0, i1, j0, j1] = bb; const { H, S0, B, U, M, P, V } = this, sl = live && this.onSlide, wm = this.wallL.length ? this.wall : null;
    // nam tuproq tikroq turadi, suvga to'yingan loy esa oqib yoyiladi
    const wt = this.wetAt ? this.wetAt((i0 + i1) / 2 * CELL - HX, (j0 + j1) / 2 * CELL - HZ) : 0, rk = wt < 0.6 ? 1 + wt * 0.45 : lerp(1.27, 0.5, (wt - 0.6) / 0.4), wallK = wt > 0.75 ? 1 : 1.5, coh = wt > 0.75 ? 1 : 2.7 - wt * 1.4, dmin = 0.58 * CELL * Math.min(rk, 1);
    const flow = (a, b, dg) => {
      let df = H[a] - H[b]; if (df < 0) { const t = a; a = b; b = t; df = -df; }
      if (df < dmin * dg) return;                                        // eng kichik qiyalik chegarasidan ham past
      const over = H[a] - S0[a], lim = dg * (over > 0.03 && U[a] ? REPOSE[M[a]] * rk * (0.9 + this.lump[a] / 1280) : H[a] <= V[a] + 0.04 ? coh * (0.86 + this.lump[a] / 900) : wallK) * CELL; if (df <= lim) return;
      if (wm && wm[b]) return; const m = Math.min((df - lim) * (dg > 1 ? 0.2 : 0.36), H[a] - B[a]); if (m <= 0) return;
      const t = this.top(a); if (sl && m > 0.006 && Math.random() < m * 5) sl((b % NX) * CELL - HX, Math.floor(b / NX) * CELL - HZ, (b % NX) - (a % NX), Math.floor(b / NX) - Math.floor(a / NX), m, t); H[a] -= m; if (H[a] < V[a]) V[a] = H[a]; H[b] += m; if (m > 0.004) { U[a] = 1; U[b] = 1; M[b] = t; P[b] = 0; }
      moved = true;
    };
    let moved = true;
    for (let it = 0; it < iters && moved; it++) {
      moved = false; i0 = Math.max(1, i0 - 1); j0 = Math.max(1, j0 - 1); i1 = Math.min(NX - 2, i1 + 1); j1 = Math.min(NZ - 2, j1 + 1);
      for (let j = j0; j <= j1; j++) for (let k = j * NX + i0, e = j * NX + i1; k <= e; k++) { flow(k, k + 1, 1); flow(k, k + NX, 1); flow(k, k + NX + 1, 1.414); flow(k + 1, k + NX, 1.414); }
    }
    this._mark(i0, i1 + 1, j0, j1 + 1);
    // hali to'xtamagan ko'chki keyingi kadrlarda davom etadi (otval devori bor joyda emas)
    if (live) { live[0] = i0; live[1] = i1; live[2] = j0; live[3] = j1; live[4] = moved ? live[4] - 1 : 0; }
    else if (moved && !wm) { const q = this.act.find(q => q[0] <= i1 && q[1] >= i0 && q[2] <= j1 && q[3] >= j0); if (q) { if (q[1] - q[0] < 60 && q[3] - q[2] < 60) { q[0] = Math.min(q[0], i0); q[1] = Math.max(q[1], i1); q[2] = Math.min(q[2], j0); q[3] = Math.max(q[3], j1); } q[4] = 110; } else if (this.act.length < 10) this.act.push([i0, i1, j0, j1, 110]); }
  }
  /** G'ildirak va gusenitsa izi: yumshoq yoki nam yer botadi, siqilgan loy iz chetiga marza bo'lib chiqadi (hajm saqlanadi) */
  rut(x, z, fx, fz, w, k = 1) {
    const { H, B, U, P, K, M } = this, wet = this.wetAt ? this.wetAt(x, z) : 0, c0 = this.idx(x, z); if (K[c0]) return 0;
    const mx = clamp((wet > 0.3 ? (wet - 0.3) * 0.3 : 0) + (U[c0] ? 0.075 * (1 - P[c0] / 330) : 0), 0, 0.24) * k * (M[c0] === M_GRAVEL && U[c0] ? 0.6 : 1); if (mx < 0.02) return 0;
    const In = [], Out = []; let so = 0; const bb = this._rect(x, z, fx, fz, w + 1.5, -0.42, 0.42, (q, a) => { if (K[q]) return; if (Math.abs(a) <= w / 2 + 0.12) In.push(q); else { Out.push(q); so += H[q]; } }); if (!In.length || Out.length < 2) return 0;
    const lv = so / Out.length - mx; let v = 0; for (const q of In) { const d = Math.min(H[q] - B[q] - 0.05, Math.max(0, H[q] - lv) * (0.35 + 0.3 * wet)); if (d > 0.001) { H[q] -= d; v += d; U[q] = 1; } }
    if (v > 0) { const e = v / Out.length; for (const q of Out) { H[q] += e; if (e > 0.004) { if (!U[q]) M[q] = this.top(q); U[q] = 1; } } this._mark(...bb); } return v * this.area;
  }
  _rect(ex, ez, fx, fz, W, b0, b1, cb) {
    const lx = fz, lz = -fx, R = Math.hypot(W / 2, Math.max(-b0, b1)) + 0.1;
    const i0 = Math.max(1, Math.floor((ex - R + HX) / CELL)), i1 = Math.min(NX - 2, Math.ceil((ex + R + HX) / CELL)), j0 = Math.max(1, Math.floor((ez - R + HZ) / CELL)), j1 = Math.min(NZ - 2, Math.ceil((ez + R + HZ) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = i * CELL - HX - ex, dz = j * CELL - HZ - ez, a = dx * lx + dz * lz, b = dx * fx + dz * fz;
      if (Math.abs(a) <= W / 2 && b >= b0 && b <= b1) cb(j * NX + i, a, b);
    }
    return [i0, i1, j0, j1];
  }
  /** Otval izi: tig' ostidagi cutY dan yuqori hamma tuproq olinadi; bins — eniga bo'lingan hajmlar (m³) */
  scrape(ex, ez, cutY, fx, fz, W, b0, b1, bins, tilt = 0, bite = 1) {
    let tot = 0, blk = 0, nf = 0; const nb = bins.length, V = this.V, cnt = this._cnt || (this._cnt = new Float32Array(5)); cnt.fill(0);
    const bb = this._rect(ex, ez, fx, fz, W, b0, b1, (k, a, b) => {
      // qattiq yer: tig' bir yurishda faqat yupqa qatlam ololadi (bite — shu kadrda o'tilgan ulush), orqadagisiga tegmaydi
      let lo = Math.max(cutY + tilt * a, this.B[k]); const v = Math.min(V[k], this.H[k]), front = b > -0.28;
      if (lo < v) { const hd = this.hard(k); if (hd > 0.3) lo = front ? Math.max(lo, v - (hd > 0.8 ? 0.05 : 0.15) * bite) : v; if (front) { blk += lo - Math.max(cutY + tilt * a, this.B[k]); } }
      if (front) nf++;
      const t = this.H[k] - lo; if (t <= 0.004) return;
      cnt[this.top(k)] += t; this.H[k] = lo; if (lo < V[k]) V[k] = lo; this.U[k] = 1; this.P[k] = Math.max(this.P[k], 70);
      const c = t * this.area; tot += c; bins[Math.min(nb - 1, Math.max(0, Math.floor((a + W / 2) / W * nb)))] += c;
    });
    this.block = nf ? blk / nf : 0;      // tig' yetolmagan o'rtacha chuqurlik (m)
    if (tot > 0) { let m = 0; for (let i = 1; i < 5; i++) if (cnt[i] > cnt[m]) m = i; this.lastMat = m; smoothCut(ex, ez, fx, fz, W, 0.45); this._mark(...bb); }
    return tot;
  }
  setWall(ex, ez, fx, fz, W, b0, b1) { this._rect(ex, ez, fx, fz, W, b0, b1, k => { this.wall[k] = 1; this.wallL.push(k); }); }
  clearWall() { for (const k of this.wallL) this.wall[k] = 0; this.wallL.length = 0; }
  /** G'ildirak/gusenitsa bosimi: yumshoq tuproq zichlashadi va cho'kadi, o't bosilib yo'l paydo bo'ladi */
  /* To'kma tuproqni g'ildirak va gusenitsa faqat yarmigacha zichlaydi — to'liq zichlash uchun katok kerak */
  press(x, z, r, k0 = 1) {
    let any = false; const { H, B, S0, U, P } = this;
    const bb = this._cells(x, z, r * 0.7, (k, w) => {
      if (H[k] - B[k] < 0.02 || this.K[k]) return; const p = P[k], np = Math.min(U[k] ? 128 : 255, p + 46 * w * k0); if (np <= p) return; P[k] = np; any = true;
      const soft = U[k] ? (H[k] > S0[k] + 0.03 ? 0.05 : 0.018) : 0.006; H[k] -= Math.min(H[k] - B[k], soft * w * k0 * (1 - p / 255));
      if (!U[k] && np > 150) { U[k] = 1; }
    });
    if (any) this._mark(...bb);
  }
  /** Katok barabani ostidagi to'rtburchak: cb(k). hw — yarim eni, hl — yarim uzunligi */
  _drum(x, z, fx, fz, hw, hl, cb) {
    const r = Math.ceil((hw + hl) / CELL), ci = Math.round((x + HX) / CELL), cj = Math.round((z + HZ) / CELL), i0 = Math.max(1, ci - r), i1 = Math.min(NX - 2, ci + r), j0 = Math.max(1, cj - r), j1 = Math.min(NZ - 2, cj + r);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = i * CELL - HX - x, dz = j * CELL - HZ - z; if (Math.abs(dx * fx + dz * fz) <= hl && Math.abs(dx * fz - dz * fx) <= hw) cb(j * NX + i); }
    return [i0, i1, j0, j1];
  }
  /** Zichlash: tuproq massasi o'zgarmaydi, bo'shliqlar kamayib hajmi kichrayadi (16% gacha). Qalin qatlamning tubi yaxshi zichlanmaydi —
   *  shuning uchun yupqa qatlamlab yotqizish kerak. Cho'kkan hajm (m³) qaytadi */
  roll(x, z, fx, fz, hw, hl, pw) {
    const { H, B, V, U, P, K } = this, L = []; let m = 0, dv = 0;
    const bb = this._drum(x, z, fx, fz, hw, hl, k => { if (!K[k] && U[k] && H[k] - B[k] > 0.02) { L.push(k); m += H[k]; } }); if (!L.length) return 0; m /= L.length;
    for (const k of L) {
      if (Math.abs(H[k] - m) < 0.4) H[k] += (m - H[k]) * 0.12;                     // baraban notekislikni yoyadi (hajm saqlanadi)
      const t = Math.max(0, H[k] - Math.min(V[k], H[k])); if (t < 0.02) { if (pw > 20) P[k] = Math.max(P[k], 165); else P[k] = Math.min(255, P[k] + pw); continue; }
      const p = P[k], q = Math.min(255, p + pw * (1 - p / 275) / (1 + Math.max(0, t - 0.5) * 1.3)), n = Math.floor(q) + (Math.random() < q % 1 ? 1 : 0); if (n <= p) continue;
      const s = Math.min(H[k] - B[k], t * 0.16 * (n - p) / 255); P[k] = n; H[k] -= s; dv += s;
    }
    this._mark(...bb); return dv * this.area;
  }
  /** Katak zichligi 0…1: tegilmagan yer va asfalt — zich; qirilgan yuza ham bir marta katokdan o'tishi kerak */
  dense(k) { return this.K[k] || !this.U[k] ? 1 : this.P[k] / 255; }
  density(x, z, fx, fz, hw, hl) { let s = 0, n = 0; this._drum(x, z, fx, fz, hw, hl, k => { s += this.dense(k); n++; }); return n ? s / n : 1; }
  /** Qazib bo'lmaydigan joy (bino, asfalt, uskuna tagi) */
  lock(x, z, r, road = false) { const r2 = r * r, n = Math.ceil(r / CELL), ci = Math.round((x + HX) / CELL), cj = Math.round((z + HZ) / CELL);
    for (let j = Math.max(0, cj - n); j <= Math.min(NZ - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(NX - 1, ci + n); i++) { const dx = i * CELL - HX - x, dz = j * CELL - HZ - z; if (dx * dx + dz * dz <= r2) { const k = j * NX + i; this.B[k] = Math.max(this.B[k], this.S0[k]); if (road) this.K[k] = 1; } } }
  /** To'g'ri to'rtburchak yoki ixtiyoriy shakl bo'yicha katak boshiga ishlov */
  each(x0, x1, z0, z1, cb) {
    const i0 = clamp(Math.ceil((x0 + HX) / CELL), 1, NX - 2), i1 = clamp(Math.floor((x1 + HX) / CELL), 1, NX - 2), j0 = clamp(Math.ceil((z0 + HZ) / CELL), 1, NZ - 2), j1 = clamp(Math.floor((z1 + HZ) / CELL), 1, NZ - 2);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cb(j * NX + i, i * CELL - HX, j * CELL - HZ);
    this._mark(i0, i1, j0, j1);
  }
  /** Uyum qo'yish (fn — qo'shimcha balandlik) */
  heap(x0, x1, z0, z1, mat, fn) { this.each(x0, x1, z0, z1, (k, x, z) => { const h = fn(x, z); if (h > 0.02) { this.H[k] = this.S0[k] + h; this.M[k] = mat; this.U[k] = 1; } }); }
  volume(cx, cz, r) { let s = 0; const r2 = r * r; const i0 = Math.ceil((cx - r + HX) / CELL), i1 = Math.floor((cx + r + HX) / CELL), j0 = Math.ceil((cz - r + HZ) / CELL), j1 = Math.floor((cz + r + HZ) / CELL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = i * CELL - HX - cx, dz = j * CELL - HZ - cz; if (dx * dx + dz * dz > r2) continue; const k = j * NX + i, d = this.H[k] - this.S0[k]; if (d > 0) s += d; } return s * this.area; }
  /** Tirik ko'chkilar: har kadr bir qadam sirg'aladi */
  update() { for (let n = this.act.length - 1; n >= 0; n--) { const q = this.act[n]; this.relax(q, 1, q); if (q[4] <= 0) this.act.splice(n, 1); } }
  /* ---- Saqlash: dastlabki holatdan farq (IndexedDB) ---- */
  snapshot() { this.H1 = Float32Array.from(this.H); this.M1 = Uint8Array.from(this.M); this.U1 = Uint8Array.from(this.U); this.saveDirty = false; this._virgin(); }
  pack() { const d = new Int16Array(NN); for (let k = 0; k < NN; k++) d[k] = clamp(Math.round((this.H[k] - this.H1[k]) * 500), -32000, 32000); return { d, m: this.M.slice(), u: this.U.slice(), p: this.P.slice(), g: this.G, e: this.E ? Int16Array.from(this.E, e => clamp(Math.round(e * 500), -32000, 32000)) : null }; }
  unpack(s) { if (!s || !s.d || s.d.length !== NN) return false; for (let k = 0; k < NN; k++) this.H[k] = Math.max(this.B[k], this.H1[k] + s.d[k] / 500); this.M.set(s.m); this.U.set(s.u); this.P.set(s.p); this._virgin(); if (s.e && s.g > 0) this.eSaved = s; this._mark(1, NX - 2, 1, NZ - 2); this.saveDirty = false; return true; }
}

/** Cho'mich, kuzov va otvaldagi yuk materiali (material turiga qarab) */
export const LOAD_MAT = [['soil', 0xffffff, 1.5], ['sand', 0xffffff, 1.6], ['gravel', 0xffffff, 1.4], ['clay', 0xe8d9cc, 1.5], ['gravel', 0xd8c4ae, 2.1], ['plaster', 0xeef3fa, 1.2]].map(([set, color, m]) => surf(new THREE.MeshStandardMaterial({ color, roughness: 0.97 }), { set, m, k: 1 }));

/** Karyerdagi eski g'ildirak izlari: 2 m oraliqli juft yo'l, chetlari ulanadigan tekstura (R,G — qiyalik, B — qorong'ilik) */
let oldT = null; function oldTracks() {
  if (oldT) return oldT; const S = Q.tex >= 1024 ? 2048 : 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d', { willReadFrequently: true }), r = mulberry(404), m = S / 41; c.fillStyle = '#808080'; c.fillRect(0, 0, S, S); c.lineCap = 'butt';
  for (let n = 0; n < 17; n++) {
    const x0 = r() * S, y0 = r() * S, a = r() * 6.283, cu = (r() - 0.5) * 0.05, len = 14 + r() * 20, gap = n % 3 ? 1.95 : 2.4, w = n % 3 ? 0.34 : 0.5, dk = 0.35 + r() * 0.5, tr = n % 3 === 0;
    for (const sd of [-1, 1]) { const path = new Path2D(); let x = x0, y = y0, h = a; for (let i = 0; i <= len * 2; i++) { const px = x - Math.sin(h) * sd * gap / 2 * m, py = y + Math.cos(h) * sd * gap / 2 * m; i ? path.lineTo(px, py) : path.moveTo(px, py); x += Math.cos(h) * m / 2; y += Math.sin(h) * m / 2; h += cu; }
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { c.save(); c.translate(ox, oy); const L = (W, g, al, d) => { c.setLineDash(d ? d.map(v => v * m) : []); c.lineWidth = W * m; c.strokeStyle = `rgba(${g},${g},${g},${al})`; c.stroke(path); }; L(w + 0.22, 160, dk * 0.6); L(w, 88, dk); L(w * 0.94, 40, dk, tr ? [0.07, 0.14] : [0.12, 0.13]); c.restore(); } }
  }
  const s = c.getImageData(0, 0, S, S).data, o = new Uint8Array(S * S * 4), H = (i, j) => s[(((j + S) % S) * S + (i + S) % S) * 4]; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const p = (j * S + i) * 4, h = H(i, j); o[p] = clamp(128 + (H(i - 1, j) - H(i + 1, j)) * 0.62, 0, 255); o[p + 1] = clamp(128 + (H(i, j - 1) - H(i, j + 1)) * 0.62, 0, 255); o[p + 2] = clamp(h * 2, 0, 255); o[p + 3] = 255; }
  oldT = new THREE.DataTexture(o, S, S); oldT.wrapS = oldT.wrapT = THREE.RepeatWrapping; oldT.minFilter = THREE.LinearMipmapLinearFilter; oldT.magFilter = THREE.LinearFilter; oldT.generateMipmaps = true; oldT.anisotropy = 8; oldT.needsUpdate = true; return oldT;
}

/* ---------------- Yer materiali ----------------
   10 material ikkita qatlamli teksturada: tA — rang + balandlik, tB — normal + xiralik + soya.
   Qatlamlar balandlik bo'yicha aralashadi (shag'al orasidan tuproq ko'rinadi), takror ko'rinmasligi uchun namuna siljitiladi, tik joyda yon proyeksiya ishlaydi. */
export function makeLandMat(patch = false, heap = false) {
  const near = patch || heap;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tA: { value: TX.layA }, tB: { value: TX.layB }, tPuddle: { value: T.puddle }, uWet, uSnow, tFine: { value: fineTex }, uFine, uPatch, tOld: { value: oldTracks() }, ...uPl }); const FW1 = (1 / FW).toFixed(8);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 splatA; attribute vec4 splatB; attribute vec4 splatC; varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec3 vWP; attribute vec4 snow; uniform float uSnow; varying float vSn;' + (near ? ' attribute vec2 dug; varying vec2 vDg;' : '') + (heap ? ' attribute vec2 hq;' : '') + (patch ? ' uniform sampler2D tFine; uniform vec4 uFine;' : ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat snD=max(0.,uSnow+snow.x); if(snD>0.02) objectNormal=normalize(objectNormal/max(objectNormal.y,0.2)-vec3(snow.y,0.,snow.z)*smoothstep(0.02,0.06,snD));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=snD>0.02?snD+snow.w:0.; vSn=snD;' + (patch ? ` { vec2 fu=position.xz*${FW1}, fd=vec2(.07*${FW1},0.); float fh=(texture2D(tFine,fu+fd).r+texture2D(tFine,fu-fd).r+texture2D(tFine,fu+fd.yx).r+texture2D(tFine,fu-fd.yx).r)*.25; transformed.y+=(fh*255.-128.)*.001; }` : '') + ' vWP=vec3(' + (heap ? 'hq.x,transformed.y,hq.y' : 'position.x,transformed.y,position.z') + ');' + (near ? ' vDg=dug;' : ''))
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvA=splatA; vB=splatB; vC=splatC;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray; uniform sampler2DArray tA,tB; uniform sampler2D tPuddle; uniform float uWet; varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec3 vWP; varying float vSn;${near ? ' varying vec2 vDg;' : ''} uniform float uPB; uniform vec3 uTG,uTD,uTS,uTR,uTM,uStr,uSa,uSb,uSc; uniform sampler2D tFine,tOld; uniform vec4 uFine,uPatch; float gTr=0.; vec2 gFg=vec2(0.); vec3 gFc=vec3(0.);
        float gSn,gPud,gWet,gLoose,gStp,gAo,gRg; vec3 gDn,gCol; float gW; vec3 gNw; bool gX;
        // takrorsiz namuna: joyga qarab ikki xil siljitilgan nusxa aralashadi
        void smp(vec2 uv,float l,out vec4 a,out vec4 b){ float k=texture2D(tPuddle,uv*0.071).r*8.; float i=floor(k), f=fract(k); vec2 dx=dFdx(uv)*.65, dy=dFdy(uv)*.65; vec2 o1=sin(vec2(3.,7.)*i), o2=sin(vec2(3.,7.)*(i+1.));
          vec4 a1=textureGrad(tA,vec3(uv+o1,l),dx,dy), a2=textureGrad(tA,vec3(uv+o2,l),dx,dy); float t=smoothstep(.25,.75,f+(a2.a-a1.a)*.35); a=mix(a1,a2,t); b=t<.02?textureGrad(tB,vec3(uv+o1,l),dx,dy):t>.98?textureGrad(tB,vec3(uv+o2,l),dx,dy):mix(textureGrad(tB,vec3(uv+o1,l),dx,dy),textureGrad(tB,vec3(uv+o2,l),dx,dy),t); }
        void lay(float l,float w,float m,vec3 tint,float nk){ if(w<.012) return; vec4 a,b; vec3 d; vec2 u=vWP.xz/m;
          if(gStp<.98){ smp(u,l,a,b); vec2 n=b.xy*2.-1.; d=vec3(n.x,0.,-n.y); } else { a=b=vec4(0.); d=vec3(0.); }
          if(gStp>.02){ vec4 a2,b2; smp(gX?vWP.zy/m:vWP.xy/m,l,a2,b2); vec2 n=b2.xy*2.-1.; vec3 d2=gX?vec3(0.,-n.y,n.x):vec3(n.x,-n.y,0.); a=mix(a,a2,gStp); b=mix(b,b2,gStp); d=mix(d,d2,gStp); }
          float k=w*exp(9.*(a.a-.5)*(1.-min(w,1.))); gCol+=a.rgb*tint*k; gDn+=d*k*nk; gRg+=b.z*k; gAo+=b.w*k; gW+=k; }`)
      .replace('#include <map_fragment>', `
${near ? '' : 'if(vWP.x>uPatch.x&&vWP.x<uPatch.z&&vWP.z>uPatch.y&&vWP.z<uPatch.w) discard;'}
        gNw=normalize(cross(dFdx(vWP),dFdy(vWP))); if(gNw.y<0.) gNw=-gNw; { vec3 q=inverseTransformDirection(normalize(vNormal),viewMatrix); gNw=q; } gX=abs(gNw.x)>abs(gNw.z); gStp=smoothstep(.78,.60,gNw.y);
        vec2 xz=vWP.xz; float big=texture2D(tPuddle,xz*0.026).r, mid=texture2D(tPuddle,xz*0.11+.3).r, far=texture2D(tPuddle,xz*0.0061+.7).r;
        gCol=vec3(0.); gDn=vec3(0.); gRg=0.; gAo=0.; gW=0.; gLoose=vC.z;
        float wT=vC.y, wY=vB.w, wX=vC.w;
        ${near ? `vec4 qA=vA, qB=vB; if(vDg.y>.004){ // qazilgan joy devorida qatlamlar: qora tuproq → loy → tosh aralash, chegarasi aniq
          float d=vDg.x-vWP.y, n=(mid-.5)*.20+(texture2D(tPuddle,vec2(xz.x+xz.y,vWP.y*2.)*.31).r-.5)*.12, a=smoothstep(.015,.06,d)*smoothstep(.004,.03,vDg.y), t=smoothstep(${(D_TOP - 0.035).toFixed(3)},${(D_TOP + 0.035).toFixed(3)},d+n), q=smoothstep(${(D_CLAY - 0.12).toFixed(3)},${(D_CLAY + 0.12).toFixed(3)},d+n*1.6);
          qA*=1.-a; qB.xy*=1.-a; wT=mix(wT,1.-t,a); wY=mix(wY,t*(1.-q),a); wX=mix(wX,t*q,a); }\n#define vA qA\n#define vB qB\n` : ''}float sum=vA.x+vA.y+vA.z+vA.w+vB.x+vB.y+wT+wY+wX, wG=max(0.,1.-sum); float gv=vA.w, dr=vA.x; { float s=vA.w*smoothstep(.44,.62,mid*.45+big*.35+far*.25); gv-=s*.85; dr+=s*.85; }
        // o't chegarasi dog'-dog': qalin joyi oldinga chiqadi
        wG=clamp(wG*1.35-.12+(mid-.5)*.9*(1.-abs(wG*2.-1.)),0.,1.); if(sum<.003) wG=1.; float o1=(1.-wG)/max(sum,1e-3);
        float pk=vC.x*(1.-wG), ls=gLoose, cut=1.-ls;
        vec3 dry=mix(vec3(1.14,1.0,.86),vec3(.86,.98,.92),smoothstep(.3,.7,big)); 
        lay(0.,wG,2.6,dry*mix(vec3(1.06,1.0,.9),vec3(.92,1.02,.95),far)*1.16*uTG,.85);
        lay(1.,dr*o1,3.1,mix(vec3(.92),vec3(.80,.86,.95),clamp(vA.w*2.,0.,1.))*uTD,.9);
        lay(2.,vA.y*o1,2.8,uTM,1.);
        { float wr=(vA.z+wX*smoothstep(.38,.62,mid)*.8)*o1, fd=smoothstep(14.,55.,length(vViewPosition)); lay(3.,wr*(1.-fd*.85),mix(6.,3.4,step(vA.z,wX)),vec3(.98,.93,.86)*uTR,1.15); lay(3.,wr*(.12+fd*.88),27.,vec3(.98,.93,.86)*uTR,1.5); }
        lay(4.,(gv+wX*.25)*o1,1.9,vec3(.78,.73,.66),1.25);
        lay(5.,vB.x*o1,4.2,vec3(1.),.8);
        lay(6.,vB.y*o1,2.6,uTS,.7+.3*ls);
        // tuproq: bosilgan joyi silliq, qo'zg'algan joyi kesakli
        float sm=clamp(pk*1.1,0.,.92);
        lay(7.,wT*o1*(1.-sm),2.3,vec3(1.),1.15); lay(1.,wT*o1*sm,2.8,vec3(.36,.29,.25),.8);
        float wC=(wY+wX*.45)*o1; lay(8.,wC*(1.-sm),2.5,mix(vec3(.93,.90,.86),vec3(.80,.74,.70),big)*mix(.86,1.,ls),mix(.8,1.2,ls)); lay(1.,wC*sm,2.9,vec3(1.08,.76,.58),.8);
        float iw=1./max(gW,1e-4); vec3 col=gCol*iw; gDn*=iw; gRg*=iw; gAo*=iw;
        col*=(.86+.28*big)*(.9+.2*far); col*=mix(1.,.86,pk);
        if(uStr.y>0.){ float w=smoothstep(.93,.74,gNw.y)*(1.-wG*.7), y=vWP.y*uStr.x+(mid-.5)*.5+(big-.5)*.9; float b=texture2D(tPuddle,vec2(y*.131,.37)).r, b2=texture2D(tPuddle,vec2(y*.47,.71)).r; vec3 c=mix(uSa,uSb,smoothstep(.44,.56,b)); c=mix(c,uSc,smoothstep(.60,.68,b2)*.75); float lm=dot(col,vec3(.3,.55,.15)); col=mix(col,c*(.42+2.6*lm),w*uStr.y); }
        ${STY ? `{ // rasm uslubi: iliq bo'yoq ranglar, qirrali yuzalar
          float g0=vA.w, d0=vA.x; vec3 pl=vec3(.170,.205,.040)*uTG*mix(.82,1.22,smoothstep(.3,.7,big*.6+mid*.4))*wG + (d0*vec3(.475,.300,.158)*uTD + vA.y*vec3(.300,.158,.070)*uTM + (vA.z+wX*.6)*vec3(.330,.285,.235)*uTR + g0*vec3(.385,.325,.275) + vB.x*vec3(.170,.120,.055) + vB.y*vec3(.660,.410,.190)*uTS + wT*vec3(.300,.165,.080)*uTD + wY*vec3(.480,.250,.115)*uTD + wX*.4*vec3(.30,.19,.12))*o1;
          pl/=max(wG+(d0+vA.y+vA.z+g0+vB.x+vB.y+wT+wY+wX)*o1,1e-3); float st=smoothstep(.93,.80,gNw.y)*(1.-wG*.8); pl=mix(pl,mix(pl,vec3(.480,.262,.128)*uTD,.75),st*(1.-clamp((vA.z+g0*2.+vB.y)*o1,0.,1.)));
          float lr=clamp(dot(col,vec3(.3,.59,.11))/(dot(pl,vec3(.3,.59,.11))+.01),.35,1.9); float nr=1.-smoothstep(10.,70.,length(vViewPosition)); lr=mix(1.,lr/(.55+.45*lr),.55+.4*clamp(max(g0,nr*(1.-wG*.6)),0.,1.)); lr=mix(lr,pow(lr,1.45),nr*(1.-g0)*(1.-wG*.5)); lr=mix(lr,lr*lr,.5*clamp(g0,0.,1.));
          if(g0>.1){ vec2 q=vWP.xz*6.2+vWP.y*vec2(3.1,-2.7), ci=floor(q), cf=fract(q); float bd=9., b2=9., id=0.; for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ vec2 g=vec2(float(a),float(b)), k=ci+g, j=fract(sin(vec2(dot(k,vec2(127.1,311.7)),dot(k,vec2(269.5,183.3))))*43758.5453); float d=dot(g+j-cf,g+j-cf); if(d<bd){ b2=bd; bd=d; id=j.x; } else if(d<b2) b2=d; } float fdq=1.-smoothstep(18.,75.,length(vViewPosition)); lr*=mix(1.,(.90+.20*id)*mix(.93,1.,smoothstep(.0,.2,b2-bd)),g0*fdq); }
          // qirralar: yassi joyda uchburchak dog'lar, tik joyda yaxlit qirrali yuzlar
          vec2 g2=mat2(.94,.34,-.34,.94)*xz/2.3; vec2 gi=floor(g2), gf=fract(g2); float tri=step(1.,gf.x+gf.y), h0=fract(sin(dot(gi+tri*.5,vec2(127.1,311.7)))*43758.5453); float fc=(h0-.5)*.03*(1.-st);
          if(st>.01){ vec3 q=vWP/vec3(2.3,4.2,2.3), ci=floor(q), cf=fract(q); float bd=9.; vec3 id=vec3(0.); for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++) for(int c=-1;c<=1;c++){ vec3 g=vec3(float(a),float(b),float(c)), k=ci+g, j=fract(sin(vec3(dot(k,vec3(127.1,311.7,74.7)),dot(k,vec3(269.5,183.3,246.1)),dot(k,vec3(113.5,271.9,124.6))))*43758.5453); float d=dot(g+j-cf,g+j-cf); if(d<bd){ bd=d; id=j; } } gFc=(id-.5)*vec3(.95,.3,.95)*st*(1.-.8*clamp(g0,0.,1.)); fc+=(id.x-.5)*.12*st; }
          col=pl*lr*(1.+fc); gDn*=mix(1.+.35*nr,.55+.3*nr,max(st,wG)); gRg=mix(gRg,.93,.6); gAo=mix(gAo,1.,.45); }` : ''}
        // eski izlar (yer tekis bosilgan joylarda), dog'lar va doimiy ko'lmaklar
        float yd=clamp(dr*1.2+gv,0.,1.)*(1.-wG)*smoothstep(.97,.995,gNw.y), pc=0.;
        if(yd>.02){ float m1=smoothstep(.40,.55,far*.6+big*.4), m2=smoothstep(.40,.55,1.-far*.6-big*.35); vec4 t1=texture2D(tOld,xz/41.), t2=texture2D(tOld,vec2(xz.y,-xz.x)/57.+.31); float a=m1*yd, b=m2*yd;
          gDn+=(vec3(t1.x*2.-1.,0.,t1.y*2.-1.)*a+vec3(-(t2.y*2.-1.),0.,t2.x*2.-1.)*b)*1.5; float dk=(1.-t1.z)*a+(1.-t2.z)*b; col*=1.-.42*min(dk,1.); gRg=mix(gRg,gRg*.85,min(dk,1.));
          col*=mix(vec3(1.),vec3(1.16,1.06,.90),smoothstep(.45,.75,mid)*yd*.8); col*=mix(1.,.74,smoothstep(.52,.66,big*.7+far*.35)*yd);
          float q=texture2D(tPuddle,xz*.0135+.17).r+(mid-.5)*.10+dk*.03+uWet*.13+uPB; float rim=smoothstep(.70,.80,q)*yd; pc=smoothstep(.835,.85,q)*smoothstep(.5,.9,yd)*step(.992,gNw.y); col*=1.-.48*rim; gRg*=1.-.35*rim; }
        // mayda relyef: protektor, tish izi, kesak
        { float fk=1.-smoothstep(uFine.z,uFine.w,max(abs(xz.x-uFine.x),abs(xz.y-uFine.y))); fk*=1.-smoothstep(26.,48.,length(vViewPosition)); if(fk>.01){ vec2 fu=xz*${FW1}, e=vec2(.045*${FW1},0.); vec2 c0=texture2D(tFine,fu).rg; float l=texture2D(tFine,fu-e).r, r=texture2D(tFine,fu+e).r, u=texture2D(tFine,fu-e.yx).r, d=texture2D(tFine,fu+e.yx).r;
          vec2 g=vec2(l-r,u-d)*.255/.09*fk; gFg=g; gDn+=vec3(g.x,0.,g.y)*.9; float cv=(l+r+u+d)*.25-c0.r; gAo*=clamp(1.-(cv*14.+(.502-c0.r)*2.6)*fk,.35,1.15); gTr=c0.g*fk; col*=1.-.36*gTr*(.6+.4*yd); gRg=mix(gRg,.72,gTr*.4); } }
        gWet=clamp(vB.z*uWet,0.,1.); float pz=texture2D(tPuddle,xz*0.01).r;
        gPud=smoothstep(0.56,0.62,pz+uPB)*gWet*clamp((vA.x+vA.y+pk*.6)*1.4,0.,1.)*(1.-gLoose); gPud=max(gPud,pc*(1.-gLoose));
        gLoose*=(1.-wG)*(1.-0.7*pk);
        col*=mix(1.0,0.55,gWet*0.85); col=mix(col,col*0.35+vec3(0.015,0.02,0.025),gPud);
        { float brk=(gAo-.7)*0.07+(mid-0.5)*0.03; gSn=smoothstep(0.012,0.075,vSn+brk*step(0.004,vSn)); float sg=texture2D(tPuddle,xz*0.46).r, sb=texture2D(tPuddle,xz*0.011).r; vec3 sc=vec3(0.60,0.655,0.73)*(0.86+0.14*sg+0.16*sb); { vec2 q=floor(xz*70.); float z=fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); sc+=step(0.9972,z)*0.9*fract(z*917.+dot(cameraPosition.xz,vec2(0.21,0.17))); }
          if(gSn>.01){ vec4 a,b; smp(xz/3.7,6.,a,b); vec2 n=b.xy*2.-1.; gDn=mix(gDn,vec3(n.x,0.,-n.y)*(.30+.7*gLoose),gSn); sc*=.92+.14*a.a; gAo=mix(gAo,1.,gSn*.85); } gDn+=vec3(gFg.x,0.,gFg.y)*gSn*1.1; sc*=1.-.17*gTr; col=mix(col,sc,gSn); gPud*=1.-gSn; gWet*=1.-gSn; }
        diffuseColor.rgb*=col;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(gRg,.05,1.); roughnessFactor=mix(roughnessFactor,roughnessFactor*.6,gWet); roughnessFactor=mix(roughnessFactor,0.05,gPud); { vec2 q=floor(xz*90.); float s=fract(sin(dot(q,vec2(12.9898,78.233))+floor(dot(normalize(vViewPosition),vec3(31.,57.,23.))))*43758.5453); roughnessFactor=mix(roughnessFactor,s>0.985?0.12:0.62,gSn); }`)
      .replace('#include <normal_fragment_maps>', `{ vec3 nw=normalize(normalize(gNw+gFc)+gDn*1.25*(1.-gPud*.97)); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=1.-max(gPud,gWet*.22*(1.-gLoose));')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n { float o=mix(gAo,1.,gPud); reflectedLight.indirectDiffuse*=o; reflectedLight.indirectSpecular*=o; reflectedLight.directDiffuse*=mix(1.,o,.5); }');
  };
  m.userData.noSnow = true; m.customProgramCacheKey = () => 'land51' + (STY ? 's' : '') + (patch ? 'p' : heap ? 'h' : ''); return m;
}

/* ---------------- Ko'rinish: LOD bo'laklar ---------------- */
const CH = 40, CC = CH / CELL, STEPS = [1, 2, 4, 8], CNX = HX * 2 / CH, CNZ = HZ * 2 / CH;
const IDX = {};
function indexFor(n) {
  if (IDX[n]) return IDX[n]; const a = [], w = n + 1, S = w * w;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * w + i; if ((i + j) & 1) a.push(p, p + w, p + 1, p + 1, p + w, p + w + 1); else a.push(p, p + w, p + w + 1, p, p + w + 1, p + 1); }
  // etak: 4 tomon
  const sk = (e, top, flip) => { for (let q = 0; q < n; q++) { const t0 = top(q), t1 = top(q + 1), b0 = S + e * w + q, b1 = b0 + 1; a.push(t0, b0, t1, t1, b0, b1, t0, t1, b0, t1, b1, b0); } };
  sk(0, q => q, false); sk(1, q => n * w + q, true); sk(2, q => q * w, true); sk(3, q => q * w + n, false);
  return IDX[n] = new THREE.BufferAttribute(new Uint16Array(a), 1);
}
class Chunk {
  constructor(view, ci, cj) {
    this.v = view; this.i0 = ci * CC; this.j0 = cj * CC; this.x0 = ci * CH - HX; this.z0 = cj * CH - HZ; this.lod = -1; this.d = null;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), view.mat); this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false; view.group.add(this.mesh);
    this.mesh.onAfterRender = () => { if (this.g) this.g.userData.full = false; };   // to'liq nusxa videokartaga yetib bordi
  }
  setLod(l) {
    if (l === this.lod) return; if (this.g) this.v.free(this.lod, this.g);
    this.lod = l; this.g = this.v.take(l); this.mesh.geometry = this.g; this.mesh.castShadow = l === 0; this.d = null; this.build(0, CC / STEPS[l], true);
  }
  /** j-qatorlar r0…r1 (LOD qadamida) qayta hisoblanadi */
  build(r0, r1, full) {
    const L = this.v.L, { H, S0, U, M, P, K, sp } = L, st = STEPS[this.lod], n = this.n || CC / st, w = n + 1, g = this.g, pa = g.attributes.position.array, na = g.attributes.normal.array, A = g.attributes.splatA.array, Bb = g.attributes.splatB.array, C = g.attributes.splatC.array, N4 = g.attributes.snow.array, E = L.E, G = L.G;
    let y0 = full ? 1e9 : this.y0, y1 = full ? -1e9 : this.y1; const sink = 0.02 + 0.035 * st, inv = 1 / (2 * st * CELL), lp = L.lump;
    // bo'sh tuproq yuzasi g'adir-budur: kesak-kesak bo'lib yotadi, zichlangani silliq
    const bm = st > 2 ? () => 0 : q => { if (!U[q] || K[q] || P[q] > 120 || M[q] === M_SAND) return 0; const e = Math.abs(H[q] - S0[q]); return (lp[q] / 256 - 0.45) * (1 - P[q] / 120) * (e > 0.3 ? 0.2 : e * 0.66); };
    for (let j = r0; j <= r1; j++) {
      const gj = this.j0 + j * st, z = gj * CELL - HZ;
      for (let i = 0; i < w; i++) {
        const gi = this.i0 + i * st, k = gj * NX + gi, v = j * w + i, h = H[k], y = K[k] && H[k] <= S0[k] + 0.03 ? h - sink : h + bm(k);
        pa[v * 3] = gi * CELL - HX; pa[v * 3 + 1] = y; pa[v * 3 + 2] = z; if (y < y0) y0 = y; if (y > y1) y1 = y;
        const hl = H[gi >= st ? k - st : k], hr = H[gi + st < NX ? k + st : k], hu = H[gj >= st ? k - st * NX : k], hd = H[gj + st < NZ ? k + st * NX : k];
        const lo = U[k] && !K[k] && st < 3, nx = (hl - hr + (lo ? bm(gi >= st ? k - st : k) - bm(gi + st < NX ? k + st : k) : 0)) * inv, nz = (hu - hd + (lo ? bm(gj >= st ? k - st * NX : k) - bm(gj + st < NZ ? k + st * NX : k) : 0)) * inv, l = 1 / Math.sqrt(nx * nx + nz * nz + 1); na[v * 3] = nx * l; na[v * 3 + 1] = l; na[v * 3 + 2] = nz * l;
        if (E) { const q = v * 4, a = gi >= st ? k - st : k, b = gi + st < NX ? k + st : k, c = gj >= st ? k - st * NX : k, d = gj + st < NZ ? k + st * NX : k, D = m => { const e = G + E[m]; return e > 0 ? e : 0; }; N4[q] = E[k]; N4[q + 1] = (D(b) - D(a)) * inv; N4[q + 2] = (D(d) - D(c)) * inv; N4[q + 3] = h - y + 0.012; }
        // qoplama
        const s = ((gj >> 1) * NX1 + (gi >> 1)) * 8, o = v * 4;
        const a0 = sp[s], a1 = sp[s + 1], a2 = sp[s + 2], a3 = sp[s + 3], b0 = sp[s + 4], b1 = sp[s + 5]; Bb[o + 2] = sp[s + 6];
        if (!U[k]) { A[o] = a0; A[o + 1] = a1; A[o + 2] = a2; A[o + 3] = a3; Bb[o] = b0; Bb[o + 1] = b1; Bb[o + 3] = 0; C[o] = P[k]; C[o + 1] = C[o + 2] = C[o + 3] = 0; continue; }
        const d = S0[k] - h, p = P[k]; A[o] = A[o + 1] = A[o + 2] = A[o + 3] = Bb[o] = Bb[o + 1] = Bb[o + 3] = C[o + 1] = C[o + 3] = 0; C[o] = p;
        if (d < -0.015) {
          const m = M[k]; C[o + 2] = 255 - p * 0.8;
          if (m === M_SAND) Bb[o + 1] = 255; else if (m === M_GRAVEL) A[o + 3] = 255; else if (m === M_CLAY) Bb[o + 3] = 255; else if (m === M_RUBBLE) C[o + 3] = 255; else C[o + 1] = 255;
        } else {
          C[o + 2] = p > 60 ? 60 : 130; if (b1 > 110 && d < 1.2) { Bb[o + 1] = 255; continue; } if (a3 > 120 && d < 0.5) { A[o + 3] = 255; continue; }
          const t = d < D_TOP ? 0 : Math.min(1, (d - D_TOP) / 0.3), q = d < D_CLAY ? 0 : Math.min(1, (d - D_CLAY) / 0.5); C[o + 1] = 255 * (1 - t); Bb[o + 3] = 255 * t * (1 - q); C[o + 3] = 255 * t * q;
        }
      }
    }
    // etak
    const S = w * w, drop = 0.6 + st * 0.35, cp = (t, b) => { for (const [arr, m] of [[pa, 3], [na, 3], [A, 4], [Bb, 4], [C, 4], [N4, 4]]) for (let q = 0; q < m; q++) arr[b * m + q] = arr[t * m + q]; pa[b * 3 + 1] -= drop; };
    for (let q = 0; q < w; q++) { cp(q, S + q); cp(n * w + q, S + w + q); cp(q * w, S + 2 * w + q); cp(q * w + n, S + 3 * w + q); }
    // to'liq yangilanish hali yuborilmagan bo'lsa, qisman oraliq qo'shilmaydi (aks holda eski yer ko'rinib qoladi)
    if (full) g.userData.full = true; const whole = g.userData.full;
    for (const nm in g.attributes) { const a = g.attributes[nm]; if (whole) a.clearUpdateRanges(); else { a.addUpdateRange(r0 * w * a.itemSize, (r1 - r0 + 1) * w * a.itemSize); a.addUpdateRange(S * a.itemSize, 4 * w * a.itemSize); } a.needsUpdate = true; }
    this.y0 = y0; this.y1 = y1; const bs = g.boundingSphere; bs.center.set(this.x0 + CH / 2, (y0 + y1) / 2, this.z0 + CH / 2); bs.radius = Math.hypot(CH * 0.708, (y1 - y0) / 2 + 2);
  }
}
export class LandView {
  constructor(land, mat) {
    this.L = land; land.view = this; this.mat = mat; this.group = new THREE.Group(); this.group.name = 'land'; scene.add(this.group); this.pool = [[], [], [], []]; this.ch = [];
    for (let j = 0; j < CNZ; j++) for (let i = 0; i < CNX; i++) this.ch.push(new Chunk(this, i, j));
    if (Q.grass >= 40000) this.patch = new Patch(this, makeLandMat(true));
    this.R = Q.grass >= 40000 ? [42, 90, 190] : Q.grass >= 10000 ? [30, 70, 150] : [22, 50, 110];
  }
  take(l) {
    const f = this.pool[l].pop(); if (f) return f; const n = CC / STEPS[l], c = (n + 1) * (n + 1) + 4 * (n + 1), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(c * 3), 3));
    for (const s of ['splatA', 'splatB', 'splatC']) g.setAttribute(s, new THREE.BufferAttribute(new Uint8Array(c * 4), 4, true));
    g.setAttribute('snow', new THREE.BufferAttribute(new Float32Array(c * 4), 4)); for (let q = 0; q < c; q++) g.attributes.snow.array[q * 4] = -99;
    g.setIndex(indexFor(n)); g.boundingSphere = new THREE.Sphere(); if (l === 0) for (const k in g.attributes) g.attributes[k].setUsage(THREE.DynamicDrawUsage); return g;
  }
  free(l, g) { for (const k in g.attributes) g.attributes[k].clearUpdateRanges(); if (this.pool[l].length < 6) this.pool[l].push(g); else g.dispose(); }
  mark(i0, i1, j0, j1) {
    if (this.patch && this.patch.on && i1 + 2 >= this.patch.c.i0 && i0 - 2 <= this.patch.c.i0 + PN) this.patch.mark(j0, j1);
    const a0 = Math.max(0, Math.floor((i0 - 1) / CC)), a1 = Math.min(CNX - 1, Math.floor((i1 + 1) / CC)), b0 = Math.max(0, Math.floor((j0 - 1) / CC)), b1 = Math.min(CNZ - 1, Math.floor((j1 + 1) / CC));
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const c = this.ch[j * CNX + i], r0 = Math.max(0, j0 - 1 - c.j0), r1 = Math.min(CC, j1 + 1 - c.j0); if (!c.d) c.d = [r0, r1]; else { c.d[0] = Math.min(c.d[0], r0); c.d[1] = Math.max(c.d[1], r1); } }
  }
  /** Mashina (yoki kamera) atrofidagi aniq yer */
  near(x, z) { if (!this.patch) return; fineCenter(x, z); this.patch.update(x, z); fineFlush(); }
  update(cx, cz, all) {
    let n = 0; const R = this.R;
    for (const c of this.ch) {
      const dx = Math.max(c.x0 - cx, 0, cx - c.x0 - CH), dz = Math.max(c.z0 - cz, 0, cz - c.z0 - CH), d = Math.hypot(dx, dz); c.dist = d;
      let l = d < R[0] ? 0 : d < R[1] ? 1 : d < R[2] ? 2 : 3; if (l > c.lod && c.lod >= 0 && d < R[l - 1] + 6) l = c.lod;
      c.want = l;
    }
    for (const c of this.ch) if (c.want !== c.lod && (all || c.lod < 0)) c.setLod(c.want);
    if (!all) { let best = null; for (const c of this.ch) if (c.want !== c.lod && (!best || c.dist < best.dist)) best = c; if (best) best.setLod(best.want); }
    // o'zgargan bo'laklar: yaqindagilar darhol, uzoqdagilar navbat bilan
    for (const c of this.ch) if (c.d) { if (c.lod > 1 && ++n > 2) continue; const st = STEPS[c.lod], r0 = Math.max(0, Math.floor(c.d[0] / st)), r1 = Math.min(CC / st, Math.ceil(c.d[1] / st)); c.d = null; c.build(r0, r1, false); }
  }
}

/* ---------------- Yaqin yer: mashina atrofida 12,5 sm to'r ----------------
   Qo'pol katak qiymatlari silliq egri chiziq (Catmull–Rom) bilan 4 barobar zichlanadi; ostidagi bo'lak shu joyda chizilmaydi. */
const RAG = new Float32Array(256); { const r = mulberry(33); for (let i = 0; i < 256; i++) RAG[i] = r(); }
const PN = 52, UP = 4, FNV = (PN - 2) * UP;
export const uPatch = { value: new THREE.Vector4(1e6, 1e6, 1e6, 1e6) };
class Patch {
  constructor(view, mat) {
    this.v = view; this.n = PN; this.lod = 0; this.c = { n: PN, lod: 0, v: view, i0: 0, j0: 0, x0: 0, z0: 0, y0: 0, y1: 0, g: null }; const nc = (PN + 1) ** 2 + 4 * (PN + 1), cg = this.c.g = new THREE.BufferGeometry(), F = (n, k) => new THREE.BufferAttribute(new Float32Array(n * k), k), B = n => new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true);
    cg.setAttribute('position', F(nc, 3)); cg.setAttribute('normal', F(nc, 3)); for (const s of ['splatA', 'splatB', 'splatC']) cg.setAttribute(s, B(nc)); cg.setAttribute('snow', F(nc, 4)); cg.setAttribute('dug', F(nc, 2)); this.lo = new Float32Array((PN + 1) ** 2); this.hi = new Float32Array((PN + 1) ** 2); this.kw = new Float32Array((PN + 1) ** 2); for (let q = 0; q < nc; q++) cg.attributes.snow.array[q * 4] = -99; cg.boundingSphere = new THREE.Sphere();
    const w = FNV + 1, nf = w * w, g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', F(nf, 3)); g.setAttribute('normal', F(nf, 3)); for (const s of ['splatA', 'splatB', 'splatC']) g.setAttribute(s, B(nf)); g.setAttribute('snow', F(nf, 4)); g.setAttribute('dug', F(nf, 2)); for (const k in g.attributes) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
    const ix = new Uint32Array(FNV * FNV * 6); let e = 0; for (let j = 0; j < FNV; j++) for (let i = 0; i < FNV; i++) { const p = j * w + i; ix[e++] = p; ix[e++] = p + w; ix[e++] = p + 1; ix[e++] = p + 1; ix[e++] = p + w; ix[e++] = p + w + 1; } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    this.m = new THREE.Mesh(g, mat); this.m.receiveShadow = true; this.m.matrixAutoUpdate = false; this.m.visible = false; view.group.add(this.m); this.d = null; this.on = false;
    this.W = []; for (let t = 0; t < UP; t++) { const u = t / UP, u2 = u * u, u3 = u2 * u; this.W.push([-0.5 * u + u2 - 0.5 * u3, 1 - 2.5 * u2 + 1.5 * u3, 0.5 * u + 2 * u2 - 1.5 * u3, -0.5 * u2 + 0.5 * u3]); } this.row = new Float32Array((PN + 1) * (FNV + 1));
  }
  mark(j0, j1) { const a = j0 - 3 - this.c.j0, b = j1 + 3 - this.c.j0; if (b < 0 || a > PN) return; if (!this.d) this.d = [a, b]; else { this.d[0] = Math.min(this.d[0], a); this.d[1] = Math.max(this.d[1], b); } }
  /** x, z — mashina o'rni */
  update(x, z) {
    const c = this.c; let i0 = Math.round((x + HX) / CELL) - PN / 2, j0 = Math.round((z + HZ) / CELL) - PN / 2; i0 = clamp(i0, 1, NX - PN - 2) & ~1; j0 = clamp(j0, 1, NZ - PN - 2) & ~1;
    if (!this.on || Math.abs(i0 - c.i0) > 3 || Math.abs(j0 - c.j0) > 3) { c.i0 = i0; c.j0 = j0; c.x0 = i0 * CELL - HX; c.z0 = j0 * CELL - HZ; this.on = true; this.m.visible = true; this.d = null; this.fill(0, PN); const e = 0.42, a = c.x0 + CELL, b = c.z0 + CELL, s = (PN - 2) * CELL; uPatch.value.set(a + e, b + e, a + s - e, b + s - e); }
    else if (this.d) { const [a, b] = this.d; this.d = null; this.fill(Math.max(0, a), Math.min(PN, b)); }
  }
  fill(r0, r1) {
    const c = this.c; Chunk.prototype.build.call(c, r0, r1, true); const cg = c.g.attributes, P = cg.position.array, w = PN + 1, { lo: LO, hi: HI, kw: KW } = this, { H, S0, U, K, sp: SPL } = this.v.L, DG = cg.dug.array, W = this.W, row = this.row, fw = FNV + 1, ga = this.g.attributes, O = ga.position.array, N = ga.normal.array;
    for (let j = r0; j <= r1; j++) for (let i = 0; i <= PN; i++) { const gi = c.i0 + i, gj = c.j0 + j, k = gj * NX + gi, q = j * w + i, d = S0[k] - H[k], s = ((gj >> 1) * NX1 + (gi >> 1)) * 8; DG[q * 2] = S0[k]; DG[q * 2 + 1] = U[k] && !K[k] && d > 0.015 && !(SPL[s + 5] > 110 && d < 1.2) && !(SPL[s + 3] > 120 && d < 0.5) ? 1 : 0; }
    // tik devor: qo'shni tugunlar farqi katta bo'lgan qazilgan joyda qiya o'tish o'rniga aniq qirra
    for (let j = Math.max(0, r0 - 1); j <= Math.min(PN, r1 + 1); j++) for (let i = 0; i <= PN; i++) { const q = j * w + i, y = P[q * 3 + 1]; let a = y, b = y, e = 0, g = 0; for (let v = j ? -1 : 0; v <= (j < PN ? 1 : 0); v++) for (let u = i ? -1 : 0; u <= (i < PN ? 1 : 0); u++) { const o = q + v * w + u, h = P[o * 3 + 1]; if (h < a) a = h; if (h > b) b = h; if (DG[o * 2 + 1] && DG[o * 2] - h > 0.12) g = 1; if (!u !== !v) e = Math.max(e, Math.abs(h - y)); } LO[q] = a; HI[q] = b; KW[q] = g ? smooth(0.36, 0.62, e) : 0; }
    for (let j = r0; j <= r1; j++) for (let i = 0; i <= FNV; i++) { const q = j * w + 1 + (i >> 2), t = W[i & 3], y = k => P[k * 3 + 1]; const a = y(q), b = (i >> 2) < PN - 1 ? y(q + 1) : a; let v = t[0] * y(q - 1) + t[1] * a + t[2] * b + t[3] * ((i >> 2) < PN - 2 ? y(q + 2) : b); const lo = Math.min(a, b) - 0.03, hi = Math.max(a, b) + 0.012; row[j * fw + i] = v < lo ? lo : v > hi ? hi : v; }
    const f0 = Math.max(0, (r0 - 2) * UP), f1 = Math.min(FNV, (r1 - 1) * UP), sp = [[cg.splatA.array, ga.splatA.array], [cg.splatB.array, ga.splatB.array], [cg.splatC.array, ga.splatC.array], [cg.snow.array, ga.snow.array]], R = (j, i) => row[Math.min(PN, Math.max(0, j)) * fw + i];
    for (let j = f0; j <= f1; j++) { const cj = 1 + (j >> 2), t = W[j & 3], v = (j & 3) / UP, z = c.z0 + CELL + j * CELL / UP;
      for (let i = 0; i <= FNV; i++) { const o = j * fw + i, a = R(cj, i), b = R(cj + 1, i); let y = t[0] * R(cj - 1, i) + t[1] * a + t[2] * b + t[3] * R(cj + 2, i); const lo = Math.min(a, b) - 0.03, hi = Math.max(a, b) + 0.012; if (y < lo) y = lo; else if (y > hi) y = hi;
        const q = cj * w + 1 + (i >> 2), u = (i & 3) / UP, w00 = (1 - u) * (1 - v), w10 = u * (1 - v), w01 = (1 - u) * v, w11 = u * v, qx = i < FNV ? 1 : 0, qz = j < FNV ? w : 0, q1 = q + qx, q2 = q + qz, q3 = q2 + qx;
        const kw = KW[q] * w00 + KW[q1] * w10 + KW[q2] * w01 + KW[q3] * w11; if (kw > 0.02) { const l = LO[q] * w00 + LO[q1] * w10 + LO[q2] * w01 + LO[q3] * w11, r = HI[q] * w00 + HI[q1] * w10 + HI[q2] * w01 + HI[q3] * w11 - l; if (r > 0.15) { let t = (y - l) / r; const n = (RAG[(i + c.i0 * UP) * 37 + (j + c.j0 * UP) * 91 & 255] - 0.5) * 0.16; let e = clamp((t - 0.5 + n) * 2.6 + 0.5, 0, 1); e = e * e * (3 - 2 * e); y = l + r * (t + (e - t) * Math.min(1, kw * 1.15)); } }
        const ed = Math.min(i, j, FNV - i, FNV - j); if (ed < 4) y -= 0.05 * (1 - ed / 4); O[o * 3] = c.x0 + CELL + i * CELL / UP; O[o * 3 + 1] = y; O[o * 3 + 2] = z;
        { const T = ga.dug.array, S = DG; for (let k = 0; k < 2; k++) T[o * 2 + k] = S[q * 2 + k] * w00 + S[q1 * 2 + k] * w10 + S[q2 * 2 + k] * w01 + S[q3 * 2 + k] * w11; } for (const [S, T] of sp) for (let k = 0; k < 4; k++) T[o * 4 + k] = S[q * 4 + k] * w00 + S[(q + qx) * 4 + k] * w10 + S[(q + qz) * 4 + k] * w01 + S[(q + qx + qz) * 4 + k] * w11; } }
    const s = UP / CELL; for (let j = Math.max(0, f0 - 1); j <= Math.min(FNV, f1 + 1); j++) for (let i = 0; i <= FNV; i++) { const o = j * fw + i, l = i ? o - 1 : o, r = i < FNV ? o + 1 : o, u = j ? o - fw : o, d = j < FNV ? o + fw : o, nx = (O[l * 3 + 1] - O[r * 3 + 1]) * s / (r - l), nz = (O[u * 3 + 1] - O[d * 3 + 1]) * s * fw / (d - u), k = 1 / Math.sqrt(nx * nx + nz * nz + 1); N[o * 3] = nx * k; N[o * 3 + 1] = k; N[o * 3 + 2] = nz * k; }
    const whole = r0 === 0 && r1 === PN; if (whole) this.full = true; for (const k in ga) { const a = ga[k]; if (this.full) a.clearUpdateRanges(); else a.addUpdateRange(Math.max(0, f0 - 1) * fw * a.itemSize, (Math.min(FNV, f1 + 1) - Math.max(0, f0 - 1) + 1) * fw * a.itemSize); a.needsUpdate = true; }
    const bs = this.g.boundingSphere; bs.center.set(c.x0 + PN * CELL / 2, (c.y0 + c.y1) / 2, c.z0 + PN * CELL / 2); bs.radius = PN * CELL * 0.72 + (c.y1 - c.y0); this.m.onAfterRender = () => { this.full = false; };
  }
}

/* ---------------- O't halqasi: kamera atrofida zich o't ---------------- */
export class GrassRing {
  constructor(land, geo, mat, color) {
    this.L = land; this.n = Q.grass >= 40000 ? 9 : 7; this.c = Q.grass >= 10000 ? 9 : 8; this.per = Math.floor(Q.grass * (Q.grass >= 40000 ? 1.25 : 1.4) / (this.n * this.n)); this.cells = []; this.color = color;
    this.R = this.n * this.c / 2; this.uC = { value: new THREE.Vector3() }; const uR = { value: this.R };
    const prev = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { prev && prev(sh, r); sh.uniforms.uGC = this.uC; sh.uniforms.uGR = uR;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uGC; uniform float uGR;').replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        { float dd=distance(vec2(instanceMatrix[3][0],instanceMatrix[3][2]),uGC.xz); transformed*=1.0-smoothstep(uGR*0.72,uGR*0.98,dd); }
        #endif`); };
    for (let k = 0; k < this.n * this.n; k++) { const m = new THREE.InstancedMesh(geo, mat, this.per); m.receiveShadow = true; m.count = 0; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), this.c); scene.add(m); this.cells.push({ m, a: 1e9, b: 1e9, dirty: true }); }
    this.M = new THREE.Matrix4(); this.C = new THREE.Color(); this.t = 0;
  }
  fill(o) {
    const r = mulberry((o.a * 7349 + o.b * 9151) | 0), L = this.L, e = this.M.elements, c = this.c; let n = 0, ym = 0;
    for (let k = 0; k < this.per; k++) {
      const x = (o.a + r()) * c, z = (o.b + r()) * c, s0 = r(), rot = r() * 6.28, h1 = r(), h2 = r(), h3 = r(); if (Math.abs(x) > 310 || Math.abs(z) > 150) continue;
      const g = L.grass(x, z); if (g < 0.3 || h3 > g * (STY ? 0.13 : 1.15)) continue; const kk = L.idx(x, z), pr = 1 - L.P[kk] / 255 * 0.8;
      // o't to'p-to'p: joylarga qarab balandligi har xil
      const pt = 0.55 + 0.45 * Math.sin(x * 0.13 + Math.sin(z * 0.09) * 2) * Math.cos(z * 0.11), s = (0.42 + s0 * 0.42) * (0.75 + 0.5 * pt) * (STY ? 1.25 : 1), sy = s * (0.6 + h1 * 0.7) * pr, y = L.height(x, z) - 0.03, cs = Math.cos(rot) * s, sn = Math.sin(rot) * s;
      e[0] = cs; e[1] = 0; e[2] = -sn; e[3] = 0; e[4] = 0; e[5] = sy; e[6] = 0; e[7] = 0; e[8] = sn; e[9] = 0; e[10] = cs; e[11] = 0; e[12] = x; e[13] = y; e[14] = z; e[15] = 1;
      o.m.setMatrixAt(n, this.M); o.m.setColorAt(n++, this.color(this.C, x, z, h2, pt)); ym += y;
    }
    o.m.count = n; o.m.visible = n > 0; if (!n) return; o.m.instanceMatrix.needsUpdate = true; o.m.instanceColor.needsUpdate = true; o.m.boundingSphere.center.set((o.a + 0.5) * c, ym / n, (o.b + 0.5) * c); o.m.boundingSphere.radius = c * 0.75 + 3;
  }
  /** rect — o'zgargan yer (m) */
  touch(x0, x1, z0, z1) { const c = this.c; for (const o of this.cells) if ((o.a + 1) * c > x0 && o.a * c < x1 && (o.b + 1) * c > z0 && o.b * c < z1) o.dirty = true; }
  update(x, z, all) {
    this.uC.value.set(x, 0, z); const N = this.n, a0 = Math.round(x / this.c - N / 2), b0 = Math.round(z / this.c - N / 2); let bud = all ? 1e9 : 2;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = a0 + i, b = b0 + j, o = this.cells[((b % N) + N) % N * N + ((a % N) + N) % N]; if (o.a !== a || o.b !== b) { o.a = a; o.b = b; o.dirty = true; o.m.visible = false; } if (o.dirty && bud > 0) { bud--; o.dirty = false; this.fill(o); } }
  }
}

/* ---------------- IndexedDB ---------------- */
const DB = 'yuk3d_land';
const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export async function idbGet(k) { try { const d = await open(); return await new Promise((ok, no) => { const r = d.transaction('s').objectStore('s').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } catch (e) { return null; } }
export async function idbSet(k, v) { try { const d = await open(); await new Promise((ok, no) => { const t = d.transaction('s', 'readwrite'); if (v === null) t.objectStore('s').delete(k); else t.objectStore('s').put(v, k); t.oncomplete = ok; t.onerror = () => no(t.error); }); return true; } catch (e) { return false; } }
