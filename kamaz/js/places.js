/* Joylar: alohida tanlanadigan 10 ta manzara. Bu yerda faqat hisob-kitob — relyef, yo'l, suv o'zani, qoplama va joylashuv qoidalari.
   Narsalarning o'zi (qoya, daraxt, ko'prik, suv) placekit.js da quriladi. Joy manzil satridan olinadi: ?joy=otloq */
import { clamp, lerp, smooth, mulberry } from './core.js';

const hsh = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
function vn(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hsh(i, j), hsh(i + 1, j), a), lerp(hsh(i, j + 1), hsh(i + 1, j + 1), a), b); }
export const fbm = (x, z) => vn(x, z) * 0.55 + vn(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + vn(x * 4.3 + 1, z * 4.3 + 9) * 0.17;
const { sin, cos, abs, hypot, max, min, PI, floor, exp, atan2, sqrt } = Math;
/** f(x) egri chiziqgacha ishorali masofa */
const pd = (f, x, z) => (z - f(x)) / sqrt(1 + ((f(x + 1) - f(x - 1)) / 2) ** 2);
const nrm = (f, x) => sqrt(1 + ((f(x + 1) - f(x - 1)) / 2) ** 2);
const bump = (x, c, w) => exp(-(((x - c) / w) ** 2));
const wrap = a => atan2(sin(a), cos(a));
/** Vodiy devorlari: o'yin maydoni chetida ko'tariladigan tepaliklar */
const hills = (x, z, z0, z1, a, b) => smooth(z0, z1, abs(z) + 22 * (fbm(x * 0.012 + 3, z * 0.012) - 0.5)) * (a + b * fbm(x * 0.014, z * 0.014)) + smooth(190, 330, abs(x)) * a * 0.8;
/** Tik jarliklar: tekis zinapoya bo'lib ko'tariladi */
const scarp = (x, z, h, k = 0.016, t = 0.55) => h * smooth(t, t + 0.035, fbm(x * k + 9, z * k + 2)) + h * 0.9 * smooth(t + 0.1, t + 0.135, fbm(x * k + 9, z * k + 2));
/** O'zan: yassi tub, qiya qirg'oq */
const carve = (h, d, hw, bank, bed) => { const a = abs(d); return a > hw + bank ? h : a < hw ? min(h, bed + 0.9 * (a / hw) ** 3) : lerp(min(h, bed + 0.9), h, smooth(hw, hw + bank, a)); };
const N = (x, z, k = 0.06) => fbm(x * k, z * k) - 0.5;
const put = (o, a) => { for (const k in a) o[k] = max(o[k], a[k]); };
const rock = (o, slope, a = 0.72, b = 1.05) => { const r = smooth(a, b, slope); if (r > 0) { for (let i = 0; i < 6; i++) o[i] *= 1 - r; o[2] = max(o[2], r); } };

const D = [];
/* ======================= 1. O'tloq ======================= */
{
  const rz = x => 31 + 17 * sin(x * 0.021 + 0.9) + 5 * sin(x * 0.057), rd = x => -14 + 12 * sin(x * 0.019 - 0.7) + 3 * sin(x * 0.05), WL = -1.0;
  D.push({ id: 'otloq', n: "Yashil vodiy", d: "Gulli o'tloq, egri-bugri daryo va tuproq yo'l. Buldozer yo'l ochmoqda.", hour: 10.5, season: 'yoz', start: 3, wet: 0.2,
    tint: { grass: [0.95, 1.12, 0.62], blade: [0.86, 1.12, 0.62], rock: [0.98, 0.98, 1.0] },
    ground(x, z) {
      let h = 2.6 * N(x, z, 0.03) + hills(x, z, 58, 150, 15, 34) + scarp(x, z, 7) * smooth(48, 66, abs(z)) + 0.5;
      const dr = abs(pd(rd, x, z)); h = lerp(0.45 * sin(x * 0.03), h, smooth(5, 15, dr)); h = lerp(h, 0.1, bump(x, 26, 13) * bump(z, rd(26) - 9, 9));
      return carve(h, pd(rz, x, z), 7.5, 4.5, WL - 1.7);
    },
    splat(x, z, h, o, s) {
      const n = N(x, z, 0.35) * 2.6, dr = abs(pd(rd, x, z)), dw = abs(pd(rz, x, z)), wk = hypot((x - 26) / 1.3, z - rd(26) + 8) + n * 2;
      put(o, { 0: max(1 - smooth(3.6, 5.6, dr + n), 1 - smooth(9, 12.5, wk)), 5: (1 - smooth(10, 12.6, dw + n)) * 0.55 }); const b = 1 - smooth(9.5, 12.5, dw + n); o[0] = max(o[0], b * 0.45); o[3] = b * 0.25 + (dw < 7 ? 0.5 : 0); o[6] = 0.3 + 0.4 * b; rock(o, s);
    },
    river: { path: rz, hw: 9.5, W: 14, level: () => WL, sp: 0.5, dir: 1 },
    tree(x, z, h, s, r) { const f = fbm(x * 0.022 + 4, z * 0.022); if (s > 0.75 || z > rd(x) && z < rz(x) && x > -100 && x < 60 && r() < 0.8 || abs(pd(rd, x, z)) < 9 || abs(pd(rz, x, z)) < 14) return 0; const a = abs(z); return r() < (a > 48 ? smooth(0.36, 0.55, f) * 0.95 : smooth(0.6, 0.7, f) * 0.5) ? (r() < 0.96 ? 'pine' : 'leaf') : 0; }, tS: [1.0, 1.7], nT: 900,
    bush: (x, z) => abs(pd(rz, x, z)) > 10.5 && abs(pd(rd, x, z)) > 6.5 && abs(z) < 90, flower: (x, z) => fbm(x * 0.05 + 1, z * 0.05) > 0.42 && abs(pd(rd, x, z)) > 6 && abs(pd(rz, x, z)) > 12.5 && abs(z) < 75, flowerC: [0xffd531, 0xffffff, 0xffe26a, 0xffffff, 0xf08ab8], nF: 11000,
    boulders: (x, z, r) => { const w = abs(pd(rz, x, z)); return w < 13 && w > 5 ? 0.9 : r() < 0.05 && abs(pd(rd, x, z)) > 7 ? 1 : 0; }, nB: 230, reed: (x, z) => { const w = abs(pd(rz, x, z)); return w > 8.6 && w < 10.6 && fbm(x * 0.07, z * 0.07) > 0.52; }, nR: 90,
    heaps: [[33, rd(33) - 7, 5.2, 2.1, 0], [27, rd(27) - 13, 4, 1.6, 0]],
    veh: [[3, -24, rd(-24) + 1, 1.25], [6, 22, rd(22) - 9, 1.9], [1, 40, rd(40) - 12, -2.2], [0, 6, rd(6), -1.4]], park: [-86, -2 + rd(-86) - 22, 0.3],
    goals: [
      { t: 'clear', x: 33, z: rd(33) - 7, r: 5.6, ic: '🚜', n: "Uyumni oling", d: "Yo'l bo'yidagi tuproq uyumini doiradan chiqaring — buldozer bilan suring yoki Kamazga ortib keting.", pay: 25000, par: [300, 600] },
      { t: 'fill', x: 2, z: rd(2) - 10, r: 5.5, v: 9, ic: '🚛', n: "O'tloqqa tuproq keltiring", d: "Doira ichiga 9 m³ tuproq to'king: ekskavator bilan Kamazga ortib, shu yerga ag'daring.", pay: 35000, par: [420, 800] },
      { t: 'dig', x: 52, z: rd(52) - 9, r: 6, v: 22, ic: '🏗️', n: "Hovuz uchun chuqur", d: "Doira ichidan 22 m³ tuproq qazib oling va uni tashqariga chiqaring.", pay: 45000, par: [480, 900] }],
    shots: [[22, rd(22) - 8, 1.4, 0.75, 21, 8], [0, 10, 0, 1.9, 58, 17], [40, 34, 0, 2.6, 44, 9]], hero: [-74, 13, 8, -14, -3, 6, 58] });
}
/* ======================= 2. Tog' yo'li ======================= */
{
  const rd = x => -8 + 15 * sin(x * 0.021 + 0.4) + 5 * sin(x * 0.05 + 1), RL = x => 0.042 * x + 0.9 * sin(x * 0.028), st = x => { const u = x / 15, f = u - floor(u); return 0.63 * (floor(u) + smooth(0, 0.3, f)); }, WL = x => st(x) + 0.0 - 21.2, OFF = 31;
  const rz = x => rd(x) + OFF * nrm(rd, x), wid = x => 5.6 + 11 * bump(x, -46, 15) + 10 * bump(x, 48, 14) + 8 * smooth(74, 86, x);
  const q = (v, k) => (floor(v * k) + 0.5) / k;
  D.push({ id: 'tog', n: "Tog' yo'li", d: "Jar yoqasidagi serpantin: bir yonda kulrang qoyalar, bir yonda chuqur dara va shovullagan soy.", hour: 10, sun: -92, season: 'yoz', start: 3, wet: 0.1,
    tint: { grass: [0.9, 1.05, 0.66], blade: [0.86, 1.05, 0.64], dirt: [1.12, 1.04, 0.92], rock: [1.12, 1.13, 1.15] }, stone: [1.24, 1.25, 1.27], blockMax: 7.4,
    ground(x, z) {
      const s = pd(rd, x, z), R = RL(x), j = 5 * (fbm(q(x, 0.24) * 0.13 + 5, q(z, 0.24) * 0.13) - 0.5);
      if (s < 0) { const n = -s - wid(x) + max(0, j) * 0.9 * smooth(0, 3, -s - 5); if (n <= 0) return R; const u = -s - wid(x) + j * 1.2; return R + 7.5 * smooth(0, 1.8, n) + 9 * smooth(6, 8, u) + 11 * smooth(14, 16.5, u) + 12 * smooth(25, 28.5, u) + 13 * smooth(38, 42, u) + 0.42 * max(0, u - 42) + 1.4 * N(x, z, 0.12) * smooth(2, 6, n); }
      const m = s - 5.7, u = m + j * smooth(0, 4, m); if (m <= 0) return R;
      const base = -6.5 * smooth(0, 2, m) - 7 * smooth(6, 8.4, u) - 7 * smooth(12.5, 15.5, u), far = 8 * smooth(35, 38, u) + 10 * smooth(44, 47, u) + 12 * smooth(56, 60, u) + 12 * smooth(70, 75, u) + 0.4 * max(0, u - 75);
      const h = R + base + far + 1.2 * N(x, z, 0.12) * smooth(2, 6, m); return carve(h, pd(rz, x, z), 4.2, 3, WL(x) - 0.75);
    },
    splat(x, z, h, o, s) {
      const n = N(x, z, 0.35) * 2, q0 = pd(rd, x, z), w = wid(x), r = q0 < 0 ? 1 - smooth(w - 0.8, w + 1, -q0 + n * 0.4) : 1 - smooth(5.2, 7, q0), dw = abs(pd(rz, x, z)); put(o, { 0: r, 3: max(r * 0.3, 1 - smooth(5.5, 9, dw + n)) }); const g = fbm(x * 0.06, z * 0.06); o[2] = max(o[2], (1 - r) * smooth(0.62, 0.44, g)); o[0] = max(o[0], (1 - r) * 0.25); o[6] = 0.1; rock(o, s, 0.55, 0.85);
    },
    river: { path: rz, hw: 5.4, W: 8, level: WL, sp: 2.4, dir: -1, white: 1 },
    tree(x, z, h, s, r) { const q0 = pd(rd, x, z); if (s > 0.55 || (q0 < 0 ? -q0 < wid(x) + 2.5 : q0 < 7.5) || abs(pd(rz, x, z)) < 8) return 0; return r() < 0.42 ? 'pine' : 0; }, tS: [0.7, 1.5], nT: 520,
    bush: (x, z) => { const q0 = pd(rd, x, z); return (q0 > 6.6 || -q0 > wid(x) + 1) && abs(pd(rz, x, z)) > 7; }, flower: (x, z) => fbm(x * 0.09, z * 0.09) > 0.62 && abs(pd(rd, x, z)) > 18, nF: 700, flowerC: [0xffffff, 0xffd531],
    boulders: (x, z, r) => { const q0 = pd(rd, x, z), w = abs(pd(rz, x, z)); return w < 8 ? 1.15 : q0 < 0 && -q0 > wid(x) - 1.6 && -q0 < wid(x) + 0.6 ? 0.55 : r() < 0.05 && (q0 > 7 || -q0 > wid(x) + 2) ? 1 : 0; }, nB: 420,
    rail: { f: rd, off: 4.9, x0: -150, x1: 150 }, heaps: [[-46, rd(-46) - 13, 4.2, 1.7, 4], [50, rd(50) - 12, 4, 1.5, 4]],
    veh: [[3, -34, rd(-34) - 1, atan2(1, (rd(-33) - rd(-35)) / 2)], [0, 4, rd(4) - 1.6, atan2(1, (rd(5) - rd(3)) / 2)], [1, 46, rd(46) - 8, 2.4], [9, -78, rd(-78) - 1, atan2(1, (rd(-77) - rd(-79)) / 2)]], park: null, parkLine: { f: rd, x0: 88, off: -9, dx: 8.5 },
    goals: [
      { t: 'clear', x: -46, z: rd(-46) - 13, r: 4.8, k: 0.55, ic: '⛰️', n: "Ko'chkini tozalang", d: "Tog'dan tushgan shag'al uyumini doiradan chiqaring. Jar yoqasida ehtiyot bo'ling!", pay: 30000, par: [260, 520] },
      { t: 'clear', x: 50, z: rd(50) - 12, r: 4.8, k: 0.55, ic: '🚜', n: "Ikkinchi uyum", d: "Yo'l kengaygan joydagi shag'alni ham oling.", pay: 30000, par: [260, 520] },
      { t: 'fill', x: 24, z: rd(24), r: 4.8, v: 7, ic: '🚛', n: "Yo'lni mustahkamlang", d: "Doira ichiga 7 m³ shag'al olib kelib to'king.", pay: 45000, par: [420, 800] }],
    shots: [[4, rd(4), 1.75, 2.4, 26, 8], [-20, rd(-20) + 14, 0, 2.2, 60, 14], [48, rd(48) + 20, 0, 1.1, 50, -2]], hero: [-62, 28.5, rd(-62) + 17, -8, -5, rd(-8) + 7, 58] });
}
/* ======================= 3. Pog'onali karyer ======================= */
{
  const R = [80, 62, 45, 28], L = [0, -5, -10, -15, -20], A = [PI, PI + 1.75, PI + 3.75, PI + 6.1], E = 1.25;
  const rad = (x, z) => hypot(x / E, z) + 4 * N(x, z, 0.03);
  const road = z => 4 * sin(z * 0.02), pool = { x: 9, z: 7, r: 7 };
  D.push({ id: 'karyer', n: "Pog'onali karyer", d: "To'rt pog'onali katta ochiq kon: qizil-jigarrang qatlamlar, aylanma pandus va uyumlar.", hour: 11, season: 'yoz', start: 1, wet: 0.2, pud: -0.075,
    tint: { grass: [0.95, 1.08, 0.66], blade: [0.9, 1.08, 0.64], dirt: [1.25, 0.95, 0.68], sand: [1.05, 0.88, 0.62], strata: [0.55, 0.92, [0.50, 0.235, 0.115], [0.78, 0.53, 0.29], [0.34, 0.16, 0.09]] }, noBlocks: (x, z) => rad(x, z) < 90,
    ground(x, z) {
      const r = rad(x, z), a = atan2(z, x / E); let h = 1.6 * N(x, z, 0.03) * smooth(84, 100, r) + smooth(120, 190, r) * (9 + 26 * fbm(x * 0.014, z * 0.014));
      if (abs(z - road(x)) < 14 && x < -70) h = lerp(0, h, smooth(5, 14, abs(z - road(x))));
      for (let i = 0; i < 4; i++) h = lerp(h, L[i + 1], 1 - smooth(R[i] - 2.4, R[i], r));
      for (let i = 0; i < 4; i++) { const u = wrap(a - A[i]) * (R[i] - 6) * 1.1; if (u < -11 || u > 50 || r > R[i] + 0.5 || r < R[i] - 13) continue; const t = L[i] - 5 * smooth(0, 1, 0) - 5 * clamp(u / 46, 0, 1), side = smooth(R[i] - 12.6, R[i] - 10.4, r) * smooth(-11, -9, u); if (t > h) h = lerp(h, t, side); }
      const p = hypot(x - pool.x, z - pool.z) + 2 * N(x, z, 0.2); if (p < 10) h -= 0.75 * (1 - smooth(4, 8.5, p)); return h;
    },
    splat(x, z, h, o, s) { const r = rad(x, z) + N(x, z, 0.3) * 3, i = 1 - smooth(85, 91, r), rd = x < -78 ? 1 - smooth(4, 6.5, abs(z - road(x)) + N(x, z, 0.3) * 2) : 0, c = fbm(x * 0.05, z * 0.05); put(o, { 0: max(i * 0.8, rd), 5: i * smooth(0.42, 0.62, c) * 0.7, 3: i * smooth(0.6, 0.42, c) * 0.3, 1: (1 - smooth(6, 10, hypot(x - pool.x, z - pool.z))) * 0.9 }); o[6] = 0.45; if (r > 95) rock(o, s); },
    lakes: [{ x: pool.x, z: pool.z, r: 10, y: -20.22, mud: 1 }], depth: (x, z) => rad(x, z) < 90 ? 5 : 3,
    tree(x, z, h, s, r) { const q = rad(x, z); if (q < 98 || s > 0.7 || abs(z - road(x)) < 9 && x < -70) return 0; return r() < smooth(0.3, 0.5, fbm(x * 0.03, z * 0.03)) * 0.9 ? 'pine' : 0; }, tS: [1.1, 1.9], nT: 900,
    bush: (x, z) => rad(x, z) > 93, flower: (x, z) => rad(x, z) > 94 && fbm(x * 0.06, z * 0.06) > 0.55, nF: 900, flowerC: [0xffffff, 0xffd531],
    boulders: (x, z, r) => { const q = rad(x, z); return q > 86 && q < 100 ? 0.7 : q < 80 && r() < 0.12 ? 0.5 : 0; }, nB: 240,
    ring: { rad, r: 86.5, E, gap: a => abs(wrap(a - PI)) < 0.09 }, heaps: [[-10, -9, 6, 2.6, 0], [-2, 17, 5, 2.4, 1], [17, -8, 5.4, 2.4, 2], [40, -36, 5, 2, 0], [-52, 22, 5.2, 2.2, 1], [-30, 44, 5, 2, 0], [63, 24, 5, 2, 2]],
    veh: [[1, -1, -2, -2.2], [9, -8, 3, 1.2], [10, 20, 13, 0.5], [6, 6, -16, 0.6], [3, 40, -16, 2.4], [12, -13, -14, 0.8]], park: [-112, 24, 0], parkL: 0,
    goals: [
      { t: 'clear', x: -10, z: -9, r: 6.4, ic: '🏗️', n: "Tub maydonini bo'shating", d: "Karyer tubidagi tuproq uyumini doiradan chiqaring yoki samosvalga ortib keting.", pay: 35000, par: [360, 720] },
      { t: 'dig', x: -4, z: 9, r: 7, v: 45, ic: '⛏️', n: "Kon qazish", d: "Doira ichidan 45 m³ qazing. Ulkan ekskavator bilan tezroq bo'ladi.", pay: 50000, par: [420, 840] },
      { t: 'fill', x: -94, z: 4 * sin(-94 * 0.02), r: 6, v: 15, ic: '🚛', n: "Yuqoriga olib chiqing", d: "Pandusdan chiqib, tepadagi maydonga 15 m³ yuk keltiring.", pay: 80000, par: [720, 1300] }],
    shots: [[-1, -2, -2.2, 0.8, 24, 8], [0, 0, 0, 2.3, 92, 40], [20, 13, 0.5, 1.2, 30, 8]], hero: [-66, 27, 62, 6, -14, -4, 58] });
}
/* ======================= 4. Daryo va yog'och ko'prik ======================= */
function riverPlace(o) {
  const { rz, WL, bed, hw, zc, bx } = o, rx = z => bx + 11 * sin((abs(z - zc) - 22) * 0.033) * smooth(20, 46, abs(z - zc)) * (z > zc ? 1 : -1);
  const br = { x: bx, z: zc, L: hw * 2 + 13, w: 6.2, y: o.deck }, dRoad = (x, z) => abs(z - zc) < br.L / 2 ? 99 : abs(x - rx(z)) * 0.96;
  return { rx, br, dRoad, ground(x, z) {
    let h = 2.2 * N(x, z, 0.035) + 0.45 + hills(x, z, o.h0 ?? 62, 150, o.ha ?? 13, o.hb ?? 30) + scarp(x, z, o.sc ?? 5) * smooth(50, 66, abs(z)); h += o.up ? o.up(x) : 0; const b0 = o.up ? o.up(x) : 0;
    const dr = abs(x - rx(z)); h = lerp(0.3 + b0 + (o.deck - 0.3 - b0) * (1 - smooth(br.L / 2 - 1, br.L / 2 + 13, abs(z - zc))), h, smooth(4.6, 13, dr)); return carve(h, pd(rz, x, z), hw, 5, bed(x)); } };
}
{
  const rz = x => 4 + 9 * sin(x * 0.02 + 0.2) + 3 * sin(x * 0.055), WL = -1.0, K = riverPlace({ rz, WL, bed: () => WL - 1.55, hw: 10, bx: 4, zc: rz(4), deck: 0.75 }), wk = (x, z) => hypot((x + 30) / 1.3, z - rz(-30) + 19);
  D.push({ id: 'daryo', n: "Yog'och ko'prik", d: "Tubi ko'rinib turgan tiniq daryo, taxta ko'prik, yumaloq toshlar va qamishzor.", hour: 11.5, season: 'yoz', start: 6, wet: 0.3, pud: -0.045,
    tint: { grass: [0.92, 1.1, 0.62], blade: [0.84, 1.1, 0.6], dirt: [1.12, 0.98, 0.8] }, ground: (x, z) => { const h = K.ground(x, z); return lerp(0.25, h, smooth(11, 17, wk(x, z))); },
    splat(x, z, h, o, s) { const n = N(x, z, 0.35) * 2.6, dr = K.dRoad(x, z) + n, dw = abs(pd(rz, x, z)) + n, w = 1 - smooth(10, 14, wk(x, z) + n); put(o, { 0: max(1 - smooth(3.4, 5.4, dr), w * 0.6), 1: max((1 - smooth(2.4, 4.2, dr)) * 0.55, w * 0.4), 3: 1 - smooth(12.2, 15.2, dw) }); o[5] = (1 - smooth(11, 13, dw)) * 0.3; o[6] = 0.75; rock(o, s); },
    river: { path: rz, hw: 13, W: 18, level: () => WL, sp: 0.6, dir: 1, clear: 1 }, bridge: K.br, mudAt: (x, z) => K.dRoad(x, z) < 4 ? 0.22 : 0,
    tree(x, z, h, s, r) { if (s > 0.7 || abs(x - K.rx(z)) < 8 || abs(pd(rz, x, z)) < 17 || wk(x, z) < 16) return 0; const f = fbm(x * 0.03 + 2, z * 0.03); return r() < smooth(0.4, 0.56, f) * 0.9 ? (r() < 0.6 ? 'pine' : 'leaf') : 0; }, tS: [1.0, 1.8], nT: 820,
    bush: (x, z) => abs(pd(rz, x, z)) > 13 && abs(x - K.rx(z)) > 6 && wk(x, z) > 14, nBu: 1.6, flower: (x, z) => fbm(x * 0.06 + 3, z * 0.06) > 0.54 && abs(pd(rz, x, z)) > 15 && abs(x - K.rx(z)) > 7, nF: 2200, flowerC: [0xffffff, 0xffd531, 0xf6a8c8],
    boulders: (x, z, r) => { const w = abs(pd(rz, x, z)); return abs(x - 4) < 5 ? 0 : w > 7 && w < 15 ? 1.35 : w < 7 && r() < 0.2 ? 1.1 : 0; }, nB: 380, round: 1, pebble: (x, z) => abs(pd(rz, x, z)) < 15, reed: (x, z) => { const w = abs(pd(rz, x, z)); return w > 10.6 && w < 12.8 && fbm(x * 0.08, z * 0.08) > 0.46 && abs(x - 4) > 7; }, nR: 260,
    logs: [[24, rz(24) - 24, 1.45, 9], [-18, rz(-18) + 25, 1.7, 6]], heaps: [[-38, rz(-38) - 20, 5.4, 2.3, 0], [-30, rz(-30) - 28, 5, 2.2, 2]],
    veh: [[6, -26, rz(-26) - 16, -2.0], [0, -14, rz(-14) - 23, 1.3], [1, -44, rz(-44) - 13, 2.6], [3, 14, rz(14) - 32, 0.6]], park: [-74, rz(-74) - 42, 0.2],
    goals: [
      { t: 'clear', x: -38, z: rz(-38) - 20, r: 6, ic: '🚜', n: "Qirg'oq maydonini oching", d: "Tuproq uyumini doiradan chiqaring — yuklagich bilan qulay.", pay: 30000, par: [340, 680] },
      { t: 'fill', x: 4, z: rz(4) + 32, r: 5, v: 7, ic: '🌉', n: "Ko'prikdan olib o'ting", d: "Kamazga tuproq ortib, yog'och ko'prikdan o'ting va narigi qirg'oqqa 7 m³ to'king.", pay: 50000, par: [480, 900] },
      { t: 'dig', x: -26, z: rz(-26) - 22, r: 5, v: 15, ic: '🏗️', n: "Poydevor chuquri", d: "Doira ichidan 15 m³ tuproq qazib oling.", pay: 40000, par: [360, 720] }],
    shots: [[4, rz(4), 0, 2.2, 40, 10], [-26, rz(-26) - 16, -2.0, 0.8, 22, 7], [30, rz(30), 0, 2.0, 36, 5]], hero: [-17, 4.6, rz(-17) + 13, 10, -0.6, rz(10) - 6, 56] });
}
/* ======================= 5. O'rmon ======================= */
{
  const rd = x => 5 + 8 * sin(x * 0.026) + 3 * sin(x * 0.07), cl = (x, z) => hypot(x / 1.35, z + 10) + 7 * N(x, z, 0.06);
  D.push({ id: 'ormon', n: "Qalin o'rmon", d: "Baland qarag'aylar orasida yog'och tayyorlash: xodalar, to'nkalar, paporotnik va loyli izlar.", hour: 9, season: 'yoz', start: 5, wet: 0.25, pud: -0.05, haze: 0.42,
    tint: { grass: [0.8, 0.94, 0.55], blade: [0.7, 0.96, 0.52], dirt: [0.94, 0.8, 0.64], mud: [1.05, 0.86, 0.68] },
    ground(x, z) { let h = 4 * N(x, z, 0.022) + 1.2 * N(x, z, 0.09) + hills(x, z, 80, 155, 8, 16); const d = abs(pd(rd, x, z)); h = lerp(-0.1 - 0.16 * exp(-(((d - 1.5) / 0.8) ** 2)), h, smooth(3.5, 11, d)); return lerp(0.1 + 0.3 * N(x, z, 0.12), h, smooth(22, 32, cl(x, z)) * 0.999); },
    splat(x, z, h, o, s) { const n = N(x, z, 0.3) * 3, d = abs(pd(rd, x, z)) + n * 0.6, c = 1 - smooth(20, 27, cl(x, z) + n); put(o, { 0: max((1 - smooth(3.6, 5.6, d)) * 0.5, c * 0.45), 1: max((1 - smooth(3, 4.6, d)) * 0.8, c * smooth(0.45, 0.6, fbm(x * 0.09, z * 0.09)) * 0.7) }); o[0] = max(o[0], 0.32 * smooth(0.5, 0.7, fbm(x * 0.12 + 8, z * 0.12))); o[6] = 0.6; rock(o, s, 0.8, 1.1); },
    mudAt: (x, z) => abs(pd(rd, x, z)) < 4 ? 0.32 : cl(x, z) < 22 ? 0.12 : 0,
    tree(x, z, h, s, r) { if (s > 0.8 || abs(pd(rd, x, z)) < (x > 64 && z < rd(x) ? 12 : 6.2) || cl(x, z) < 27) return 0; return r() < 0.92 ? 'pine' : 'leaf'; }, tS: [1.6, 2.6], nT: 1250, tMin: 2.6,
    bush: (x, z) => abs(pd(rd, x, z)) > 5 && cl(x, z) > 23, nBu: 1.5, fern: (x, z) => abs(pd(rd, x, z)) > 5 && cl(x, z) > 23, nFe: 1100, flower: (x, z) => fbm(x * 0.08, z * 0.08) > 0.6 && abs(pd(rd, x, z)) > 5 && cl(x, z) > 24, nF: 900, flowerC: [0xffffff, 0xffd531, 0xb58ae0],
    boulders: (x, z, r) => abs(pd(rd, x, z)) > 6 && cl(x, z) > 23 && r() < 0.3 ? 1.1 : 0, nB: 170, moss: 1, stumps: (x, z) => cl(x, z) < 30 && abs(pd(rd, x, z)) > 5.5, nS: 34, fallen: 26, sticks: 1,
    logs: [[-7, -13, 1.55, 14], [-24, -20, 0.5, 8], [23, -19, 1.2, 8]], heaps: [],
    veh: [[5, -4, -6, -2.9], [4, -20, 5 + 8 * sin(-0.52), 1.45], [3, 18, -8, 0.7], [1, 30, 3, -1.0]], park: null, parkLine: { f: rd, x0: 72, off: -7.5, dx: 9 },
    goals: [
      { t: 'load', v: 6, x: -4, z: -4, r: 30, ic: '🪵', n: "6 ta xoda orting", d: "Yog'och yuklagich bilan xodalarni lesovozga orting. Lesovozni yaqinroq keltiring.", pay: 35000, par: [360, 720] },
      { t: 'arrive', v: 6, x: 58, z: rd(58), r: 7, ic: '🚚', n: "Yog'ochni olib chiqing", d: "Kamida 6 ta xoda ortilgan lesovozni o'rmon yo'lidan belgilangan joyga eltib to'xtating.", pay: 45000, par: [240, 480] },
      { t: 'dig', x: 16, z: -14, r: 5, v: 14, ic: '🏗️', n: "Suv yig'gich", d: "Loy bosmasligi uchun doira ichidan 14 m³ tuproq qazib oling.", pay: 40000, par: [360, 720] }],
    shots: [[-4, -6, -2.9, 0.7, 22, 7], [0, -8, 0, 2.6, 40, 9], [18, -8, 0.7, 1.0, 20, 5]], hero: [-31, 5.2, -4, 8, 0.6, -5, 60] });
}
/* ======================= 6. Qish ======================= */
{
  const rz = x => 27 + 13 * sin(x * 0.022 + 2) + 4 * sin(x * 0.06), rd = x => -10 + 11 * sin(x * 0.021 + 0.3) + 3 * sin(x * 0.055), WL = -1.1;
  D.push({ id: 'qish', n: "Qorli vodiy", d: "Qor bosgan archalar, muzlagan daryo va qordan tozalanayotgan yo'l.", hour: 10.5, season: 'qish', snow: 0.4, start: 3, wet: 0.2,
    tint: { grass: [0.9, 0.9, 0.78], dirt: [1.0, 0.9, 0.78] },
    ground(x, z) { let h = 2.6 * N(x, z, 0.03) + 0.6 + hills(x, z, 56, 150, 15, 36) + scarp(x, z, 8) * smooth(42, 58, abs(z)); h = lerp(0.4 * sin(x * 0.03), h, smooth(5.5, 14, abs(pd(rd, x, z)))); return carve(h, pd(rz, x, z), 8, 4.5, WL - 1.4); },
    splat(x, z, h, o, s) { const n = N(x, z, 0.35) * 2, dr = abs(pd(rd, x, z)), dw = abs(pd(rz, x, z)) + n; put(o, { 0: 1 - smooth(5, 7, dr + n * 0.4), 3: max((1 - smooth(10, 13, dw)) * 0.8, 0.2 * (1 - smooth(4, 6, dr))) }); o[6] = 0.4; rock(o, s); },
    river: { path: rz, hw: 10.5, W: 14, level: () => WL, sp: 0.4, dir: 1, ice: 1 }, clear: (x, z) => { const d = pd(rd, x, z); return [abs(d) - 4.3, d]; }, clearTo: 24,
    tree(x, z, h, s, r) { if (s > 0.75 || abs(pd(rd, x, z)) < 9.5 || abs(pd(rz, x, z)) < 14) return 0; const f = fbm(x * 0.026 + 4, z * 0.026); return r() < (abs(z) > 44 ? smooth(0.34, 0.52, f) * 0.95 : smooth(0.52, 0.64, f) * 0.7) ? 'pine' : 0; }, tS: [1.0, 1.9], nT: 900,
    bush: (x, z) => abs(pd(rz, x, z)) > 11 && abs(pd(rd, x, z)) > 7 && abs(z) < 70, nBu: 0.7, boulders: (x, z, r) => { const w = abs(pd(rz, x, z)); return w < 14 && w > 6.5 ? 1.05 : r() < 0.05 && abs(pd(rd, x, z)) > 8 ? 1.1 : 0; }, nB: 240, icicles: 1,
    rail: { f: rd, off: 5.6, x0: 38, x1: 92, stone: 0 }, heaps: [], veh: [[3, 20, rd(20), 1.5], [6, -2, rd(-2) + 1, 1.45], [0, -24, rd(-24), 1.5]], park: null, parkLine: { f: rd, x0: -44, off: -7.5, dx: -9 },
    goals: [
      { t: 'snow', f: rd, x0: 27, x1: 58, w: 2.8, ic: '❄️', n: "Yo'lni qordan oching", d: "Buldozer bilan sariq chiziqlar orasidagi qorni chetga suring. Q/E bilan otvalni burib yursangiz, qor o'zi chetga chiqadi.", pay: 30000, par: [180, 360] },
      { t: 'snow', f: rd, x0: 60, x1: 100, w: 2.8, ic: '🌨️', n: "Uzoq burilish", d: "Yo'lning keyingi qismini ham tozalang.", pay: 40000, par: [240, 480] },
      { t: 'snow', f: x => rd(x) - 8, x0: -48, x1: -26, w: 4.5, ic: '🅿️', n: "To'xtash joyi", d: "Texnika turadigan maydonni qordan tozalang.", pay: 40000, par: [260, 520] }],
    shots: [[20, rd(20), 1.5, 0.7, 21, 7], [0, 12, 0, 2.2, 50, 14], [30, 30, 0, 2.7, 40, 7]], hero: [-4, 5.6, rd(-4) + 15, 30, 0.2, rd(30) - 2, 54] });
}
/* ======================= 7. Cho'l ======================= */
{
  const rd = x => 24 + 9 * sin(x * 0.02 + 1), M = [[-70, -92, 46, 24, 34], [30, -118, 60, 26, 46], [118, -84, 34, 26, 30], [-150, -60, 30, 24, 26], [170, -120, 40, 30, 52], [-120, 118, 44, 24, 30], [60, 128, 50, 22, 26], [-250, -100, 50, 40, 60], [250, 60, 36, 40, 44], [-230, 90, 40, 34, 40]];
  const pit = (x, z) => max(abs(x + 4) / 1.35, abs(z + 18)) * 0.6 + hypot((x + 4) / 1.35, z + 18) * 0.4 + 3 * N(x, z, 0.05), mesa = (x, z) => { let h = 0; const w = 12 * N(x, z, 0.05) + 5 * N(x, z, 0.16); for (const [mx, mz, a, b, H] of M) { const d = (hypot((x - mx) / a, (z - mz) / b) - 1) * min(a, b) + w; if (d < 16) h = max(h, H * (0.2 * (1 - smooth(2, 15, d)) + 0.45 * (1 - smooth(-3, 0, d)) + 0.35 * (1 - smooth(-9, -6.5, d))) + (d < -9 ? 2 * N(x, z, 0.08) : 0)); } return h; };
  D.push({ id: 'chol', n: "Cho'l kareri", d: "Qatlam-qatlam to'q sariq qoyalar, kaktuslar, barxanlar va qum kareri.", hour: 9.4, season: 'yoz', start: 6, wet: 0, fogC: 0xd8b48c,
    tint: { grass: [1.5, 0.95, 0.5], blade: [1.25, 1.02, 0.6], sand: [1.12, 0.78, 0.5], dirt: [1.35, 0.86, 0.56], rock: [1.5, 0.82, 0.5], strata: [0.42, 0.95, [0.66, 0.28, 0.115], [0.86, 0.52, 0.27], [0.45, 0.17, 0.075]] }, noBlocks: () => true, stone: [1.45, 0.78, 0.5],
    ground(x, z) { const p = pit(x, z); let h = 3.4 * N(x, z, 0.022) + 1.8 * abs(sin(x * 0.03 + z * 0.06 + 3 * fbm(x * 0.02, z * 0.02))) * smooth(42, 70, abs(z + 6)); h = lerp(0.2 * sin(x * 0.04), h, smooth(5, 14, abs(pd(rd, x, z)))); h = lerp(0, h, smooth(38, 50, p)); h = lerp(h, -3.6, 1 - smooth(33, 35, p)); h = lerp(h, -7.2, 1 - smooth(21, 23, p));
      const ru = z + 18; if (abs(ru - 2) < 5 && x > 14) h = max(h, min(0, -7.2 + 7.2 * smooth(16, 62, x) * 1)) * smooth(5, 3.6, abs(ru - 2)) + h * (1 - smooth(5, 3.6, abs(ru - 2))); if (abs(ru - 2) < 5 && x > 14 && x < 64) h = lerp(h, -7.2 + 7.2 * clamp((x - 20) / 42, 0, 1), smooth(5, 3.8, abs(ru - 2))); return h + mesa(x, z) * smooth(36, 46, p) * smooth(7, 14, abs(pd(rd, x, z))); },
    splat(x, z, h, o, s) { const dr = 1 - smooth(4, 6.4, abs(pd(rd, x, z)) + N(x, z, 0.3) * 2), c = fbm(x * 0.04, z * 0.04), p = pit(x, z); o[5] = 0.55 + 0.45 * smooth(0.4, 0.6, c); o[0] = max(dr, 0.55 * smooth(0.58, 0.42, c), p < 36 ? 0.35 : 0); o[3] = p < 36 ? 0.2 : 0.12 * smooth(0.5, 0.4, c); o[6] = 0; if (mesa(x, z) > 3) { const r = smooth(0.7, 1, s); o[2] = r; } }, depth: (x, z) => mesa(x, z) > 2 ? 0.4 : 5,
    tree: () => 0, tS: [1, 1], nT: 0, bush: (x, z) => pit(x, z) > 38 && abs(pd(rd, x, z)) > 6 && mesa(x, z) < 6, nBu: 0.9, dryBush: 1, desert: (x, z) => pit(x, z) > 39 && abs(pd(rd, x, z)) > 8 && mesa(x, z) < 3,
    boulders: (x, z, r) => { const m = mesa(x, z); return m > 0.4 && m < 7 ? 1.5 : r() < 0.06 && pit(x, z) > 38 && abs(pd(rd, x, z)) > 7 ? 1 : 0; }, nB: 420, far: 'desert',
    heaps: [[-22, -20, 6.4, 2.9, 1], [2, -33, 5.6, 2.5, 1], [-6, -4, 5, 2.2, 2], [44, 6, 5, 2, 1]], veh: [[6, -13, -17, -1.5], [10, -6, -24, 0.2], [1, 6, -8, 2.2], [9, 30, -16, 1.57], [3, -40, -14, 1.2]], park: [92, 0, 0],
    goals: [
      { t: 'dig', x: 4, z: -18, r: 7, v: 40, ic: '⛏️', n: "Qum qazing", d: "Karer tubidagi doiradan 40 m³ qum qazib oling.", pay: 45000, par: [420, 840] },
      { t: 'clear', x: 44, z: 6, r: 5.6, ic: '🚜', n: "Tepadagi uyum", d: "Pandus yonidagi qum uyumini doiradan chiqaring.", pay: 30000, par: [320, 640] },
      { t: 'fill', x: 70, z: rd(70), r: 6, v: 15, ic: '🚛', n: "Yo'lga qum tashing", d: "Karerdan chiqib, yo'l ustiga 15 m³ qum keltiring.", pay: 70000, par: [660, 1200] }],
    shots: [[-13, -17, -1.5, 0.8, 24, 8], [0, -10, 0, 0.5, 66, 22], [-6, -24, 0.2, 2.2, 28, 7]], hero: [34, 9.5, 14, -14, -4, -26, 56] });
}
/* ======================= 8. Kuz ======================= */
{
  const rz = x => 2 + 8 * sin(x * 0.022 + 0.6) + 3 * sin(x * 0.06), LV = x => { const c = [[-34, 0.7], [-6, 0.9], [26, 0.8], [62, 0.9], [-74, 0.8]]; let y = -1.2 - 1.6; for (const [a, h] of c) y += h * smooth(a - 1.6, a + 1.6, x); return y; }, up = x => clamp(LV(x) + 1.2, -1.6, 2.4) * 0.55, bx = 46, K = riverPlace({ rz, bed: x => LV(x) - 1.1, hw: 6.5, bx, zc: rz(bx), deck: 1.35, up, ha: 12, hb: 34, sc: 6 }), wk = (x, z) => hypot((x - 8) / 1.5, z - rz(8) + 21);
  D.push({ id: 'kuz', n: "Oltin kuz", d: "Sariq va qizil daraxtlar, oq qayinlar, toshloq soy ostonalari va loyli yo'l.", hour: 16.6, season: 'yoz', start: 3, wet: 0.3, pud: -0.05, haze: 0.22, fogC: 0xd9c2a4,
    tint: { grass: [1.45, 0.98, 0.42], blade: [1.45, 1.02, 0.5], dirt: [1.12, 0.92, 0.72] }, ground: (x, z) => lerp(up(8), K.ground(x, z), smooth(12, 19, wk(x, z))),
    splat(x, z, h, o, s) { const n = N(x, z, 0.35) * 2.6, dr = K.dRoad(x, z) + n, dw = abs(pd(rz, x, z)) + n, w = 1 - smooth(11, 15.5, wk(x, z) + n); put(o, { 0: max(1 - smooth(3.4, 5.4, dr), w * 0.6), 1: max((1 - smooth(2.4, 4.2, dr)) * 0.6, w * 0.45), 3: 1 - smooth(8, 11.5, dw) }); o[6] = 0.8; rock(o, s); }, mudAt: (x, z) => K.dRoad(x, z) < 4 || wk(x, z) < 12 ? 0.22 : 0,
    river: { path: rz, hw: 8.6, W: 12.5, level: LV, sp: 1.7, dir: -1, white: 0.75 }, bridge: K.br,
    tree(x, z, h, s, r) { if (s > 0.75 || abs(x - K.rx(z)) < 8 || abs(pd(rz, x, z)) < 12 || wk(x, z) < 18) return 0; const f = fbm(x * 0.03 + 2, z * 0.03); return r() < smooth(0.36, 0.5, f) * 0.92 ? (r() < 0.24 ? 'pine' : r() < 0.34 ? 'birch' : 'leaf') : 0; }, tS: [1.15, 2.0], nT: 900, treeC: r => { const q = r(); return q < 0.4 ? [0.085, 1, 0.47] : q < 0.72 ? [0.05, 1, 0.46] : q < 0.86 ? [0.012, 0.95, 0.43] : [0.12, 1, 0.47]; },
    bush: (x, z) => abs(pd(rz, x, z)) > 9 && abs(x - K.rx(z)) > 6 && wk(x, z) > 16, bushC: r => [0.03 + r() * 0.1, 0.8, 0.5], leaves: 5200, fern: (x, z) => abs(pd(rz, x, z)) > 9 && abs(x - K.rx(z)) > 6 && wk(x, z) > 17, nFe: 320, fernC: [1.6, 0.85, 0.3],
    boulders: (x, z, r) => { const w = abs(pd(rz, x, z)); return abs(x - bx) < 5 ? 0 : w > 4.5 && w < 11 ? 1.35 : w < 5 && r() < 0.35 ? 1.1 : 0; }, nB: 460, pebble: (x, z) => abs(pd(rz, x, z)) < 11, logs: [[24, rz(24) - 27, 1.4, 8]], heaps: [[17, rz(17) - 19, 5, 2.2, 0], [2, rz(2) - 27, 4.6, 1.9, 0]], reed: (x, z) => { const w = abs(pd(rz, x, z)); return w > 8 && w < 9.4 && fbm(x * 0.08, z * 0.08) > 0.56; }, nR: 60,
    veh: [[3, 8, rz(8) - 19, 1.4], [1, -6, rz(-6) - 17, 0.7], [0, 28, rz(28) - 21, -1.5], [9, -22, rz(-22) - 23, 1.5]], park: [-62, rz(-62) - 34, 0.2],
    goals: [
      { t: 'clear', x: 17, z: rz(17) - 19, r: 5.6, ic: '🍂', n: "Soy bo'yini tozalang", d: "Tuproq uyumini doiradan chiqaring.", pay: 30000, par: [320, 640] },
      { t: 'dig', x: -6, z: rz(-6) - 24, r: 5, v: 14, ic: '🏗️', n: "Suv yo'li uchun chuqur", d: "Doira ichidan 14 m³ tuproq qazib oling.", pay: 40000, par: [360, 720] },
      { t: 'fill', x: 46, z: rz(46) + 28, r: 5, v: 7, ic: '🌉', n: "Ko'prikdan narigi tomonga", d: "Ko'prikdan o'tib, narigi qirg'oqqa 7 m³ tuproq to'king.", pay: 50000, par: [480, 900] }],
    shots: [[8, rz(8) - 19, 1.4, 0.8, 22, 7], [-4, rz(-4), 0, 1.9, 36, 7], [46, rz(46), 0, 2.4, 36, 9]], hero: [-24, 5.6, rz(-24) + 13, 6, 0, rz(6) - 8, 56] });
}
/* ======================= 9. Tunnel ======================= */
{
  const rx = z => 14 * sin((z + 12) * 0.024) * smooth(-10, 20, z), Z0 = -20, rz = z => rx(z);
  D.push({ id: 'tunnel', n: "Tunnel qurilishi", d: "Qoya ichiga kirayotgan tunnel: beton gumbaz, havozalar, tosh uyumlari va to'siqlar.", hour: 11, sun: -115, season: 'yoz', start: 1, wet: 0.05,
    tint: { grass: [0.95, 1.05, 0.66], blade: [0.9, 1.04, 0.62], dirt: [1.2, 1.06, 0.88], rock: [1.1, 1.05, 0.98] }, stone: [1.2, 1.14, 1.05], blockMax: 7.2, tunnel: { x: 0, z: Z0, w: 5.1, h: 7.4, L: 34 },
    ground0(x, z) { const c = smooth(9, 26, abs(x)), n = Z0 - z + c * (12 * N(x, z, 0.045) + 10 * smooth(30, 90, abs(x)) * (0.4 + fbm(x * 0.02, 3))) + (abs(x) > 30 ? 0 : 0), m = 15 * smooth(0, 2.6, n) + 12 * smooth(8, 11, n) + 13 * smooth(19, 23, n) + 12 * smooth(33, 38, n) + 0.35 * max(0, n - 38) + 1.5 * N(x, z, 0.1) * smooth(4, 10, n);
      let h = 2 * N(x, z, 0.03) * smooth(26, 50, hypot(x / 1.5, z)) + smooth(62, 150, z) * (9 + 24 * fbm(x * 0.014, z * 0.014)) + smooth(70, 170, abs(x)) * (8 + 26 * fbm(x * 0.016, z * 0.016)) * smooth(-30, 30, z + 30); h = lerp(0, h, smooth(5, 14, abs(x - rx(z)))); return h + m; },
    ground(x, z) { return abs(x) < 5.6 && z > Z0 - 35 && z < Z0 + 6 ? 0 : this.ground0(x, z); },
    splat(x, z, h, o, s) { const n = N(x, z, 0.3) * 3, y = 1 - smooth(33, 42, hypot(x / 1.25, z - 4) + n), r = 1 - smooth(4, 6.4, abs(x - rx(z)) + n * 0.5); put(o, { 0: max(r, y * 0.75), 3: y * 0.45 }); if (h > 4) { const g = fbm(x * 0.06, z * 0.06); o[2] = max(o[2], smooth(0.6, 0.45, g)); } o[6] = 0.05; rock(o, s, 0.55, 0.85); }, noBlocks: (x, z) => abs(x) < 7.2 && z > Z0 - 7,
    tree(x, z, h, s, r) { if (s > 0.6 || hypot(x / 1.25, z - 4) < 44 && h < 6 || abs(x - rx(z)) < 9 || abs(x) < 10 && z < Z0 + 8 && z > Z0 - 6) return 0; return r() < (h > 6 ? 0.42 : smooth(0.35, 0.5, fbm(x * 0.03, z * 0.03)) * 0.8) ? (r() < 0.88 ? 'pine' : 'leaf') : 0; }, tS: [0.9, 1.7], nT: 760,
    bush: (x, z) => hypot(x / 1.25, z - 4) > 42 && abs(x - rx(z)) > 7, flower: (x, z) => hypot(x / 1.25, z - 4) > 46 && fbm(x * 0.06, z * 0.06) > 0.56 && z > 0, nF: 900, flowerC: [0xffffff, 0xffd531],
    boulders: (x, z, r) => { const e = z < 6 && abs(x) > 12 ? 1 : 0; return hypot(x / 1.25, z - 4) < 40 ? (e && r() < 0.5 ? 0.9 : 0) : r() < 0.06 ? 1 : 0; }, nB: 260,
    heaps: [[19, 2, 5.6, 2.5, 4], [-20, 0, 5.2, 2.3, 4], [28, 15, 4.6, 1.9, 2], [-27, 17, 5, 2.1, 0]], veh: [[1, 11, 4, 2.4], [9, 3, 15, 0.1], [3, -13, 9, 2.6], [6, 24, 22, -2.4]], park: [-54, 34, 0.4],
    goals: [
      { t: 'clear', x: 19, z: 2, r: 6.2, ic: '🪨', n: "O'ng tomondagi tosh uyumi", d: "Tunnel oldidagi shag'alni doiradan chiqaring yoki samosvalga orting.", pay: 35000, par: [360, 720] },
      { t: 'clear', x: -20, z: 0, r: 5.8, ic: '🚜', n: "Chap tomondagi tosh uyumi", d: "Ikkinchi uyumni ham oling — yo'l ochilsin.", pay: 35000, par: [360, 720] },
      { t: 'fill', x: rx(58), z: 58, r: 6, v: 15, ic: '🚛', n: "Toshni olib chiqing", d: "Shag'alni samosvalda yo'l bo'ylab eltib, doira ichiga 15 m³ to'king.", pay: 70000, par: [600, 1100] }],
    shots: [[0, -10, 0, 0.5, 38, 11], [11, 4, 2.4, 0.9, 24, 7], [0, 6, 0, -0.6, 54, 18]], hero: [-17, 7.6, 25, 3, 3.6, -14, 56] });
}
/* ======================= 10. Ko'l bo'yi ======================= */
{
  const WL = -1.2, sh = z => 5 + 15 * bump(z, 6, 7.5) - 15 * bump(z, 25, 10) + 3 * sin(z * 0.06 + 1) - 5 * smooth(30, 90, abs(z));
  const qd = (x, z) => hypot((x - 31) / 25, (z - 17) / 31) + 0.09 * N(x, z, 0.09) * 2 + 0.05 * sin(atan2(z - 17, x - 31) * 5 + 1), hl = z => smooth(-16, 30, z);
  const spur = (x, z) => z < 0 ? abs(x - (36 + 7 * sin(z * 0.045))) : abs(x - (15 + 6 * sin(z * 0.05))), S0 = (x, z) => z < -8 || z > 44 ? spur(x, z) : 1e3;
  D.push({ id: 'kol', n: "Ko'l bo'yi", d: "Shom payti feruza ko'l, sohildagi pog'onali shag'al kareri, ulkan va kichik ekskavator.", hour: 17.2, el: 27, sun: 25, season: 'yoz', start: 1, wet: 0, haze: 0.0,
    skyG: [0xffc98c, 0xf6a888, 0xd2939a], fogC: 0xe2b59c, amb: 0.55, sunC: 0xffd6a0,
    tint: { grass: [1, 1, 1], blade: [1.5, 1.6, 0.7] },
    ground(x, z) {
      const t = x - sh(z), k = hl(z), top = lerp(1.0, 7.0, k), mid = lerp(0.6, 3.4, k), fl = 0.35 + 0.35 * N(x, z, 0.08), q = qd(x, z); let h;
      if (t < 0) { h = max(-7, WL - 0.1 + t * 0.13) + 0.25 * N(x, z, 0.1); const R = hypot(x + 150, z * 0.95), c = 0.16 + 0.84 * smooth(70, 240, abs(z + 25)); h += smooth(215, 380, R) * (30 + 74 * fbm(x * 0.0065, z * 0.0065)) * c + 120 * smooth(-520, -760, x) * fbm(x * 0.004 + 5, z * 0.004); }
      else {
        h = top + 1.1 * N(x, z, 0.03) * smooth(1.3, 1.7, q) + smooth(105, 180, x + abs(z) * 0.5) * (6 + 24 * fbm(x * 0.013, z * 0.013)) + smooth(200, 420, hypot(x, z)) * 34 * fbm(x * 0.008, z * 0.008);
        if (q < 0.985) h = q > 0.9 ? lerp(mid, h, (q - 0.9) / 0.085) : q > 0.72 ? mid + 0.25 * N(x, z, 0.1) : q > 0.63 ? lerp(fl, mid, (q - 0.63) / 0.09) : fl;
        h = min(h, lerp(WL - 0.1, 0.8, smooth(0, 6, t)) + lerp(3, 7.5, max(smooth(0.9, 1.05, q) * smooth(14, 26, z), smooth(32, 40, z))) * smooth(3, 9, t));
      }
      const pd2 = min(hypot(x - 1, z - 25) / 1.0, hypot((x - 40) / 1.3, z - 29)); return lerp(h, WL - 0.75, 1 - smooth(3.0, 6.2, pd2 + 2 * N(x, z, 0.2)));
    },
    splat(x, z, h, o, s) {
      const n = N(x, z, 0.3) * 0.12, t = x - sh(z) + n * 30, q = qd(x, z) + n * 0.6, b = 1 - smooth(4, 8, t), r = max(1 - smooth(1.25, 1.33, q), 1 - smooth(3.8, 5.2, S0(x, z) + n * 14)), pn = 1 - smooth(4, 8, min(hypot(x - 1, z - 25), hypot((x - 40) / 1.3, z - 29)));
      if ((x < -140 || t < 0 && abs(z) > 70 || hypot(x, z) > 130 && t > 10) && h > 0.4) { o[0] = 0.5 * smooth(0.52, 0.62, fbm(x * 0.02, z * 0.02)); o[6] = 0; return; }
      put(o, { 0: r * (1 - b * 0.7) * (1 - smooth(0.99, 1.02, q) * (1 - smooth(1.08, 1.12, q)) * smooth(2, 12, z) * 0.95), 5: max(b, pn * 0.8, smooth(0.8, 0.6, q) * 0.45), 3: q < 1 ? 0.18 * smooth(0.45, 0.6, fbm(x * 0.12, z * 0.12)) : 0 }); o[6] = 0.5 * max(b, pn);
    }, noBlocks: () => true,
    lakes: [{ big: 1, y: WL, x0: -330, z0: -170, sty: 1 }],
    tree(x, z, h, s, r) { const t = x - sh(z), q = qd(x, z); if (x < -140) return h > 1 && s < 1.3 && r() < 0.95 ? 'pine' : 0; if (s > 0.8 || t < 9 || q < 1.38 || S0(x, z) < 7.5) return 0; const e = smooth(1.42, 2.2, q); return r() < smooth(0.2, 0.36, fbm(x * 0.045 + 6, z * 0.045)) * lerp(0.75, 1, e) ? 'pine' : 0; }, tS: [0.75, 1.35], nT: 1300, tMin: 2.8, nFar: 22000,
    bush: (x, z) => x - sh(z) > 8 && qd(x, z) > 1.38 && S0(x, z) > 6, flower: (x, z) => x - sh(z) > 12 && qd(x, z) > 1.5 && fbm(x * 0.06, z * 0.06) > 0.55, nF: 500, flowerC: [0xffffff, 0xffd531], nBu: 0.5,
    boulders: (x, z, r) => { const t = x - sh(z), q = qd(x, z); return t > -4 && t < 4 ? 0.5 : q > 1.34 && q < 1.8 && t > 8 ? 0.55 : q < 0.9 && r() < 0.12 ? 0.5 : 0; }, nB: 230, pebble: (x, z) => abs(x - sh(z)) < 5 || qd(x, z) < 1.3,
    reed: (x, z) => { const t = x - sh(z); return t > -3 && t < 1 && (z < -14 || z > 34) && fbm(x * 0.05 + 4, z * 0.05) > 0.5; }, nR: 150, drift: (x, z) => { const t = x - sh(z); return t > 0.8 && t < 5; }, stumps: (x, z) => qd(x, z) > 1.4 && x - sh(z) > 8, nS: 10,
    logs: [[8, -38, 0.4, 4]], heaps: [[19, -21, 7.2, 3.4, 2], [47, 21, 4.6, 2.3, 2], [49, 10, 4.8, 2.4, 2], [45, 38, 4.2, 2.1, 2], [27, 41, 4.6, 2.3, 2], [16, 41, 3.6, 1.8, 2]],
    veh: [[1, 19, -11, -1.35], [9, 26, -6, 0.5], [3, 55, -9, 0.75], [12, 33, 13, 1.35], [0, 45, 6, 2.5], [13, 21, -2, -2.2], [6, 20, 53, 2.6]], park: [92, -46, 0.3],
    goals: [
      { t: 'dig', x: 27, z: 2, r: 7, v: 60, ic: '🏗️', n: "Ulkan ekskavator ishi", d: "Doira ichidan 60 m³ shag'al qazing: ulkan ekskavatorga 8–9 cho'mich.", pay: 50000, par: [300, 600] },
      { t: 'fill', x: 38, z: -18, r: 5.5, v: 14, ic: '🚛', n: "Tepaga shag'al keltiring", d: "Samosvalda yuqoridagi maydonga 14 m³ shag'al olib chiqing.", pay: 60000, par: [540, 1000] },
      { t: 'clear', x: 16, z: 41, r: 4.3, ic: '🏖️', n: "Sohilni tozalang", d: "Suv bo'yidagi kichik uyumni doiradan chiqaring — mini ekskavator uchun ish.", pay: 35000, par: [360, 720] }],
    shots: [[31, 14, 1.9, 1.3, 52, 20], [20, -12, 1.9, 2.7, 26, 7], [32, 20, 0.6, 1.9, 30, 9]], hero: [80, 21, 6, 8, 5, 6, 50], nPeb: 0.16 });
}

export const PLACES = D;
const id = new URLSearchParams(location.search).get('joy');
export const PLACE = D.find(p => p.id === id) || null;
if (PLACE) {
  const P = PLACE, g = P.ground.bind(P); let pad = null;
  if (P.park) { const [x, z] = P.park, L = P.parkL ?? g(x, z); pad = { x, z, L: Math.min(L, 3) }; }
  /** Oxirgi relyef: texnika turar joyi tekislangan */
  const upFar = P.id === 'kol' ? (x, z) => (x > 0 ? 1 : 0) : () => 1, raw = (x, z) => {
    let h = g(x, z); if (pad) { const d = max(abs(x - pad.x) / 1.6, abs(z - pad.z)); if (d < 22) h = lerp(pad.L, h, smooth(12, 22, d)); }
    const R = hypot(x * 0.62, z); if (R > 170) h += upFar(x, z) * smooth(170, 520, R) * (P.far === 'desert' ? 70 * smooth(0.55, 0.6, fbm(x * 0.006, z * 0.006)) + 50 * smooth(0.64, 0.68, fbm(x * 0.006, z * 0.006)) : 20 + 150 * max(0, fbm(x * 0.0045 + 2, z * 0.0045) - 0.25)); return h; };
  const CW = 651, CD = 331, C = new Float32Array(CW * CD).fill(NaN);
  P.gnd = (x, z) => { const i = x + 325, j = z + 165; if (i >= 0 && j >= 0 && i < CW && j < CD && i === floor(i) && j === floor(j)) { const k = j * CW + i; let v = C[k]; if (v !== v) v = C[k] = raw(x, z); return v; } return raw(x, z); };
  P.pad = pad; P.inPad = (x, z, m = 0) => pad ? max(abs(x - pad.x) / 1.6, abs(z - pad.z)) < 13 + m : false;
  P.slope = (x, z, e = 1) => hypot(P.gnd(x + e, z) - P.gnd(x - e, z), P.gnd(x, z + e) - P.gnd(x, z - e)) / (2 * e);
  P.dep = P.depth || ((x, z) => P.slope(x, z) > 0.7 ? 0 : 4);
  const dep = P.dep; P.dep = (x, z, h) => (P.noBlocks && P.noBlocks(x, z)) || P.slope(x, z) < 0.8 ? dep(x, z, h) : 0;
  P.spl = (x, z, h, o, s) => { P.splat(x, z, h, o, s); if (P.inPad(x, z, N(x, z, 0.3) * 3)) { o[0] = 0.6; o[3] = 0.7; o[1] = o[2] = 0; } };
  P.waterDist = (x, z) => { let d = 1e3; if (P.river) d = max(0, abs(z - P.river.path(clamp(x, -300, 300))) - P.river.hw) / (P.river.white ? 1.4 : 0.8); for (const l of P.lakes || []) d = min(d, l.big ? max(0, x + 16) * 1.2 : 1e3); return d; };
  { // kamera oldi ochiq qoladi
    const H = P.hero, L = hypot(H[3] - H[0], H[5] - H[2]), ux = (H[3] - H[0]) / L, uz = (H[5] - H[2]) / L, t0 = P.tree.bind(P); P.tree = (x, z, ...a) => { const dx = x - H[0], dz = z - H[2], u = dx * ux + dz * uz, v = abs(dx * uz - dz * ux); return u > -5 && u < 42 && v < 5 + 0.5 * max(0, u) * (u < 24 ? 1.15 : 0.8) ? 0 : t0(x, z, ...a); }; }
  P.rnd = mulberry(4242); P.lim = { x: 205, z: 140 };
}
