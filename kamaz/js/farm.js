/* Ferma: ekin dalasi (haydash → ekish → o'sish → o'rish), osma asboblar (omoch, seyalka, o'rgich), traktor tirkamasi, poddonlar va do'kon */
import { THREE, scene, MAT, clamp, lerp, mulberry, box, rbox, cyl, mesh, sideProfile, TX, surf } from './core.js';
import { FARM, MARKET, land, terrainH, groundH, buildingCols, addStatic, signTex } from './world.js';
import { CELL, HX, HZ, LOAD_MAT } from './land.js';
import { heavyWheel, hose, pipe, hazard } from './parts.js';
import { lamp } from './vehicles.js';
import { freeze } from './cockpit.js';
import { emit, puff, COL } from './fx.js';
import { clod } from './nature.js';

const tA = new THREE.Vector3(), tB = new THREE.Vector3(), PI2 = Math.PI / 2, SD = MAT.steelDark, K = MAT.black;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const W = FARM.w, D = FARM.d, X0 = FARM.x - W / 2, Z0 = FARM.z - D / 2, N = W * D, NEEDF = 0.85, GROW = 150;
const brickM = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#9b8f84'; g.fillRect(0, 0, 128, 128); const r = mulberry(5);
  for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { g.fillStyle = `hsl(${12 + r() * 8},${48 + r() * 12}%,${34 + r() * 12}%)`; g.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; void t; return surf(new THREE.MeshStandardMaterial({ color: 0xfff4dc, roughness: 0.92 }), { set: 'straw', m: 1.0, k: 1.1 }); })();
const sackM = surf(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), { set: 'burlap', m: 0.35 }), cemM = new THREE.MeshStandardMaterial({ color: 0xa9adb0, roughness: 0.95 }), grainM = new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.95 });

/* ---------------- Poddonlar ---------------- */
export const PALS = { brick: { n: "G'isht", ic: '🧱', t: 1.6, pay: 9000 }, cement: { n: 'Sement', ic: '🪨', t: 1.4, pay: 9500 }, grain: { n: "Bug'doy", ic: '🌾', t: 1.0, pay: 14000 } };
const protos = {};
/** Poddon: markazi yerdan 0,5 m balandda — tosh blok bilan bir xil o'lcham, shuning uchun kran, vilka va kuzov uni birdek oladi */
function palMesh(k) {
  if (!protos[k]) {
    const g = new THREE.Group(); for (let i = 0; i < 5; i++) box(g, [0.18, 0.025, 1.2], [-0.5 + i * 0.25, -0.365, 0], MAT.wood); for (const z of [-0.52, 0, 0.52]) box(g, [1.2, 0.09, 0.1], [0, -0.42, z], MAT.wood); for (let i = 0; i < 3; i++) box(g, [0.14, 0.025, 1.2], [-0.5 + i * 0.5, -0.485, 0], MAT.wood, false);
    if (k === 'brick') { box(g, [1.08, 0.78, 1.08], [0, 0.04, 0], brickM); for (const x of [-0.3, 0.3]) box(g, [0.035, 0.8, 1.1], [x, 0.045, 0], K, false); }
    else { const m = k === 'grain' ? sackM : cemM; for (let l = 0; l < 4; l++) for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const odd = l % 2, w = odd ? 0.37 : 0.55, d = odd ? 0.55 : 0.37, a = i - 0.5, b = j - 1; rbox(g, [w, 0.2, d], odd ? [b * 0.375, -0.25 + l * 0.19, a * 0.56] : [a * 0.56, -0.25 + l * 0.19, b * 0.375], m, 0.075); } }
    freeze(g); protos[k] = g;
  }
  return protos[k].clone();
}

/* ---------------- Asboblar. Koordinata boshi — ulash barmoqlari ostidagi yer sathi, -z orqaga ---------------- */
function hitchFrame(g, y = 0.48) {
  for (const s of [-1, 1]) { box(g, [0.05, 0.2, 0.14], [s * 0.38, y, -0.02], SD); pipe(g, [[s * 0.38, y, -0.06], [0, y + 0.72, -0.14]], 0.035, MAT.red, true); } pipe(g, [[0, y + 0.72, -0.14], [0, y + 0.18, -0.95]], 0.03, MAT.red, true); box(g, [0.9, 0.09, 0.09], [0, y, -0.1], MAT.red);
}
function mkPlow() {   // to'rt korpusli omoch
  const g = new THREE.Group(); hitchFrame(g); const share = sideProfile([[0.34, -0.2], [0.16, 0.06], [-0.02, 0.34], [-0.2, 0.4], [-0.3, 0.2], [-0.24, -0.06], [-0.1, -0.2]], 0.05, 0.015);
  const beam = box(g, [0.13, 0.15, 3.6], [0.02, 0.68, -1.72], MAT.red); beam.rotation.y = 0.75; for (const x of [-0.3, 0.38]) box(g, [0.1, 0.12, x < 0 ? 1.75 : 1.05], [x, 0.6, x < 0 ? -0.95 : -0.6], MAT.red);
  for (let i = 0; i < 4; i++) { const x = 1.05 - i * 0.7, z = -0.55 - i * 0.75; box(g, [0.07, 0.62, 0.16], [x, 0.36, z], SD); const m = mesh(g, share, MAT.steel, [x - 0.06, 0, z + 0.05], [0, -0.55, 0]); m.rotation.z = -0.25; m.scale.setScalar(1.35); const c = cyl(g, 0.2, 0.2, 0.012, [x + 0.12, 0.05, z + 0.5], MAT.steel, [0, 0, PI2], 22); box(g, [0.04, 0.45, 0.05], [x + 0.13, 0.3, z + 0.42], SD, false); }
  cyl(g, 0.27, 0.27, 0.12, [-1.45, 0.27, -2.2], MAT.rubber, [0, 0, PI2], 20); pipe(g, [[-1.38, 0.27, -2.2], [-1.2, 0.6, -2.4]], 0.035, MAT.red, true); freeze(g); return { g, w: 3, back: 1.6, r: 0.9 };
}
function mkSeeder() {
  const g = new THREE.Group(); hitchFrame(g); box(g, [4.0, 0.12, 0.12], [0, 0.5, -0.45], MAT.green); box(g, [4.0, 0.1, 0.1], [0, 0.42, -1.25], MAT.green); for (const x of [-1.6, 0, 1.6]) box(g, [0.1, 0.1, 0.9], [x, 0.47, -0.85], MAT.green);
  mesh(g, sideProfile([[-0.35, 0.72], [-0.2, 1.32], [-1.15, 1.32], [-0.95, 0.72]], 3.7, 0.03), MAT.green); rbox(g, [3.74, 0.05, 1.02], [0, 1.36, -0.68], MAT.yellow, 0.02);
  for (let i = 0; i < 12; i++) { const x = -1.82 + i * 0.331; hose(g, [[x, 0.74, -0.65], [x, 0.5, -0.8], [x, 0.16, -1.1]], 0.022); cyl(g, 0.17, 0.17, 0.012, [x, 0.13, -1.15], MAT.steel, [0, 0.12, PI2], 18, false); box(g, [0.03, 0.34, 0.05], [x + 0.03, 0.3, -1.2], SD, false); cyl(g, 0.12, 0.12, 0.05, [x, 0.08, -1.55], MAT.rubber, [0, 0, PI2], 14, false); box(g, [0.025, 0.03, 0.4], [x + 0.04, 0.28, -1.4], SD, false); }
  const spin = []; freeze(g); for (const s of [-1, 1]) { const w = heavyWheel(0.42, 0.2, { side: s, rimMat: MAT.yellow, nuts: 6 }); w.outer.position.set(s * 2.12, 0.42, -0.85); g.add(w.outer); spin.push(w); }
  return { g, w: 4, back: 1.0, r: 0.9, spin };
}
function mkHarv() {   // osma o'rgich: aylanuvchi motovilo va don qutisi
  const g = new THREE.Group(); hitchFrame(g); const Y = MAT.yellow;
  mesh(g, sideProfile([[-0.5, 0.08], [-0.5, 1.0], [-1.25, 1.18], [-1.9, 0.5], [-1.9, 0.08]], 0.06, 0.01), Y, [-2.0, 0, 0]); mesh(g, sideProfile([[-0.5, 0.08], [-0.5, 1.0], [-1.25, 1.18], [-1.9, 0.5], [-1.9, 0.08]], 0.06, 0.01), Y, [2.0, 0, 0]);
  box(g, [4.0, 0.9, 0.05], [0, 0.55, -0.52], Y); box(g, [4.0, 0.05, 1.3], [0, 0.1, -1.15], SD); mesh(g, sideProfile([[-0.2, 1.02], [-0.1, 1.75], [-1.05, 1.75], [-0.9, 1.02]], 2.2, 0.04), Y); box(g, [2.0, 0.06, 0.75], [0, 1.74, -0.58], grainM, false);
  for (let i = 0; i < 26; i++) box(g, [0.05, 0.02, 0.16], [-1.94 + i * 0.155, 0.09, -1.95], MAT.steel, false); hazard(g, 3.6, 0.1, [0, 0.9, -0.49], 14);
  for (const s of [-1, 1]) { rbox(g, [0.6, 0.4, 0.03], [s * 1.3, 0.5, -0.49], K, 0.02, false); for (let i = 0; i < 5; i++) box(g, [0.52, 0.02, 0.02], [s * 1.3, 0.36 + i * 0.07, -0.47], SD, false); lamp(g, MAT.redLamp, [0.02, 0.09, 0.14], [s * 2.04, 0.75, -0.8]); cyl(g, 0.24, 0.24, 0.06, [s * 2.06, 0.45, -1.2], SD, [0, 0, PI2], 22); }
  pipe(g, [[0.9, 1.5, -0.55], [1.35, 1.95, -0.55], [2.35, 2.1, -0.6], [2.5, 1.95, -0.62]], 0.1, Y, true); box(g, [0.03, 0.55, 0.5], [-1.115, 1.4, -0.58], MAT.cabGlass, false); freeze(g);
  const reel = new THREE.Group(); reel.position.set(0, 0.66, -1.42); g.add(reel); cyl(reel, 0.05, 0.05, 3.9, [0, 0, 0], SD, [0, 0, PI2], 12); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, y = Math.sin(a) * 0.46, z = Math.cos(a) * 0.46; box(reel, [3.86, 0.035, 0.05], [0, y, z], MAT.red); for (const x of [-1.7, 0, 1.7]) { const b = box(reel, [0.03, 0.46, 0.03], [x, y / 2, z / 2], SD, false); b.rotation.x = PI2 - a; } } freeze(reel);
  return { g, w: 4, back: 1.0, r: 0.95, reel };
}
/* Tirkama: koordinata boshi — shkvoren (yerdan 0,6 m) */
const TL = 5.1, BED = 0.36, SLOTS = []; for (let j = 0; j < 4; j++) for (const x of [-0.64, 0.64]) SLOTS.push([x, -2.05 - j * 1.36]);
function mkTrailer() {
  const g = new THREE.Group(), G = MAT.green; for (const s of [-1, 1]) pipe(g, [[0, 0, -0.08], [s * 0.5, 0.05, -1.4]], 0.055, SD, true); mesh(g, new THREE.TorusGeometry(0.09, 0.03, 8, 18), MAT.steel, [0, 0, 0.02], [PI2, 0, 0]);
  for (const s of [-1, 1]) { box(g, [0.12, 0.2, 5.7], [s * 0.5, 0.12, -4.1], SD); box(g, [0.06, 0.14, 5.7], [s * 1.3, 0.3, -4.1], G); for (const z of [-2.2, -4.1, -6]) lamp(g, MAT.amber, [0.02, 0.05, 0.09], [s * 1.335, 0.3, z]); lamp(g, MAT.redLamp, [0.18, 0.09, 0.03], [s * 1.05, 0.12, -6.98]); }
  for (let i = 0; i < 9; i++) box(g, [2.56, 0.1, 0.09], [0, 0.23, -1.5 - i * 0.65], SD, false); for (let i = 0; i < 13; i++) box(g, [0.19, 0.045, 5.66], [-1.2 + i * 0.2, BED - 0.024, -4.1], MAT.wood);
  for (const x of [-1.2, -0.6, 0, 0.6, 1.2]) box(g, [0.06, 1.0, 0.06], [x, 0.85, -1.28], G); for (const y of [0.55, 0.95, 1.32]) box(g, [2.6, 0.12, 0.04], [0, y, -1.28], G);
  rbox(g, [2.5, 0.1, 0.1], [0, 0.06, -6.98], SD, 0.02); hazard(g, 1.6, 0.1, [0, 0.06, -7.035], 8); for (const z of [-4.55, -5.65]) cyl(g, 0.06, 0.06, 2, [0, -0.12, z], SD, [0, 0, PI2], 10); freeze(g);
  const spin = []; for (const z of [-4.55, -5.65]) for (const s of [-1, 1]) { const w = heavyWheel(0.46, 0.3, { side: s, rimMat: MAT.yellow, nuts: 8 }); w.outer.position.set(s * 1.0, -0.14, z); g.add(w.outer); spin.push(w); }
  const leg = new THREE.Group(); g.add(leg); cyl(leg, 0.04, 0.04, 0.62, [0.2, -0.28, -0.75], MAT.steel, [0, 0, 0], 12); cyl(leg, 0.11, 0.11, 0.03, [0.2, -0.58, -0.75], SD, [0, 0, 0], 14); return { g, spin, leg, trl: true };
}

/* ---------------- Hovli: ombor, silos, devor, belgi ---------------- */
const wallM = surf(new THREE.MeshStandardMaterial({ color: 0xb8503e, roughness: 0.6, metalness: 0.2 }), { set: 'metalroof', mode: 'clad', m: 1.7 });
export function buildFarm() {
  const L = groundH(FARM.x, FARM.yz), g = new THREE.Group(), bx = FARM.x + 19, bz = FARM.yz - 0.5;
  box(g, [13, 0.18, 9], [0, -0.04, 0], MAT.concrete); box(g, [12, 4, 0.16], [0, 2.1, -4], wallM); for (const s of [-1, 1]) { box(g, [0.16, 4, 8], [s * 6, 2.1, 0], wallM); mesh(g, sideProfile([[-4, 0], [0, 1.9], [4, 0]], 0.16, 0), wallM, [s * 6, 4.1, 0]); const r = box(g, [12.9, 0.12, 4.9], [0, 5.05, s * 2.2], MAT.roof); r.rotation.x = s * 0.443; }
  for (const x of [-6, -2, 2, 6]) box(g, [0.2, 4, 0.2], [x, 2.1, 4], MAT.white); box(g, [12.2, 0.3, 0.2], [0, 4.1, 4], MAT.white); for (let i = 0; i < 3; i++) box(g, [0.14, 0.2, 8], [-3 + i * 3, 4.05, 0], MAT.wood);
  for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) { cyl(g, 0.6, 0.6, 1.3, [-4.9 + i * 1.25 + l * 0.62, 0.75 + l * 1.05, -3], grainM, [PI2, 0, 0], 22); } freeze(g); addStatic(g, bx, bz, 0);
  for (let x = -6; x <= 6; x += 1.5) buildingCols.push({ x: bx + x, z: bz - 4, r: 0.6 }); for (const s of [-1, 1]) for (let z = -3; z <= 4; z += 1.4) buildingCols.push({ x: bx + s * 6, z: bz + z, r: 0.35 });
  { const s = new THREE.Group(); cyl(s, 1.9, 1.9, 6.4, [0, 4.4, 0], MAT.wall, [0, 0, 0], 32); cyl(s, 0.2, 2.0, 1.2, [0, 8.2, 0], MAT.alu, [0, 0, 0], 32); cyl(s, 1.9, 0.3, 1.3, [0, 0.95, 0], MAT.alu, [0, 0, 0], 32); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; cyl(s, 0.08, 0.08, 1.7, [Math.cos(a) * 1.75, 0.8, Math.sin(a) * 1.75], SD); } for (const y of [2.6, 4.4, 6.2]) cyl(s, 1.94, 1.94, 0.07, [0, y, 0], SD, [0, 0, 0], 32, false); freeze(s); addStatic(s, FARM.x + 28.5, FARM.yz + 1, 2.1); }
  // dala to'sig'i (shimoli ochiq)
  { const f = new THREE.Group(), P = (x, z) => box(f, [0.12, 1.15, 0.12], [x, 0.5, z], MAT.wood), a = W / 2 + 6.6, b0 = -D / 2 - 3.6, b1 = D / 2 + 1; for (let x = -a; x <= a + 0.1; x += 2 * a / 21) P(x, b0); for (const s of [-1, 1]) for (let z = b0 + 2.7; z < b1; z += 2.7) P(s * a, z); for (const y of [0.55, 0.92]) { box(f, [2 * a, 0.09, 0.04], [0, y, b0], MAT.wood); for (const s of [-1, 1]) box(f, [0.04, 0.09, b1 - b0 - 0.6], [s * a, y, (b0 + b1) / 2 - 0.2], MAT.wood); } freeze(f); f.position.set(FARM.x, L, FARM.z); scene.add(f); }
  // do'kon oldidagi tushirish joyi
  const ring = new THREE.Mesh(new THREE.RingGeometry(MARKET.r - 0.4, MARKET.r, 48), new THREE.MeshBasicMaterial({ color: 0x64b5f6, transparent: true, opacity: 0.65, depthWrite: false })); ring.rotation.x = -PI2; ring.position.set(MARKET.x, terrainH(MARKET.x, MARKET.z) + 0.07, MARKET.z); scene.add(ring);
}

/* ---------------- O'yin mantiqi ---------------- */
export class Farm {
  constructor(o) {
    Object.assign(this, o); const st = this.state, F = st.farm = st.farm && st.farm.c && st.farm.c.length === N ? st.farm : { c: '0'.repeat(N), g: 0, ph: 0, bag: 0, n: 0 };
    this.c = Uint8Array.from(F.c, q => +q); this.F = F; this.cnt = [0, 0, 0, 0]; for (const q of this.c) this.cnt[q]++;
    this.imps = [['plow', 'Omoch', mkPlow, -20], ['seed', 'Seyalka', mkSeeder, -14.5], ['harv', "O'rgich", mkHarv, -9], ['trl', 'Tirkama', mkTrailer, -2.5]].map(([k, name, mk, dx]) => { const q = { k, name, ...mk(), x: FARM.x + dx, z: FARM.yz + (k === 'trl' ? 6.5 : 3), yaw: 0, att: false }; q.home = [q.x, q.z]; scene.add(q.g); return q; });
    this.trl = this.imps[3]; for (const q of this.imps) this.park(q); this.onTrl = Array(8).fill(null); this.palT = 0; this.unl = 0; this._bb = null;
    this.pad = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) this.pad.push([FARM.x + 15 + i * 2.3, FARM.yz - 2.4 + j * 2.3]);
    this.crop(); for (const k of ['brick', 'cement', 'brick', 'cement']) this.spawn(k);
  }
  park(q) { const s = Math.sin(q.yaw), c = Math.cos(q.yaw); if (q.trl) { q.rx = q.x - s * TL; q.rz = q.z - c * TL; this.placeTrl(q.x, terrainH(q.x, q.z) + 0.6, q.z, 0); return; } q.g.position.set(q.x, terrainH(q.x - s, q.z - c) + (q.k === 'plow' ? 0.2 : 0), q.z); q.g.rotation.set(0, q.yaw, 0); }
  /** Bug'doy: har katakda bir tup poya; butun dala bo'yi mesh.scale.y bilan o'sadi */
  crop() {
    // poyalar teksturasi: boshoqli tuplar (oqish — rangi material.color bilan yashildan tillaranggacha o'zgaradi)
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; const c = cv.getContext('2d'), R = mulberry(9);
    for (let i = 0; i < 46; i++) {
      const x = 8 + R() * 240, h = 118 + R() * 62, lean = (R() - 0.5) * 34, l = 58 + R() * 34, tx = x + lean, ty = 192 - h; c.strokeStyle = `hsl(48,28%,${l}%)`; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, 192); c.quadraticCurveTo(x, 192 - h * 0.6, tx, ty); c.stroke();
      if (R() < 0.7) { c.lineWidth = 3; c.beginPath(); c.moveTo(x, 192 - h * 0.3); c.quadraticCurveTo(x + (R() - 0.5) * 46, 192 - h * 0.62, x + (R() - 0.5) * 60, 192 - h * 0.42); c.stroke(); }
      c.save(); c.translate(tx, ty); c.rotate(lean * 0.02 + (R() - 0.5) * 0.5); for (let k = 0; k < 6; k++) { c.fillStyle = `hsl(46,38%,${l + (k % 2) * 10}%)`; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 2.4, 11 - k * 4.6, 2.5, 4.4, s * 0.45, 0, 7); c.fill(); } } c.lineWidth = 0.9; for (const s of [-1, 0, 1]) { c.beginPath(); c.moveTo(s, -12); c.lineTo(s * 6, -25); c.stroke(); } c.restore();
    }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const P = [], U0 = [], idx = [];
    for (const [cx, cz, a, w, u] of [[0, -0.33, 0.12, 1.12, 0], [0.05, 0, -0.15, 1.12, 1], [0, 0.33, 0.1, 1.12, 0], [-0.25, 0, 1.45, 1.1, 1], [0.25, 0, 1.7, 1.1, 0]]) { const b = P.length / 3, dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2; P.push(cx - dx, 0, cz - dz, cx + dx, 0, cz + dz, cx + dx, 0.98, cz + dz, cx - dx, 0.98, cz - dz); U0.push(u, 0, 1 - u, 0, 1 - u, 1, u, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U0, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
    this.cm = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.35 }); this.cm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( vNormal ); diffuseColor.rgb *= 0.55 + 0.45 * vMapUv.y;'); }; const m = this.cropM = new THREE.InstancedMesh(g, this.cm, N); m.frustumCulled = false; m.receiveShadow = true; m.position.y = this.y0 = groundH(FARM.x, FARM.z); scene.add(m); this.mtx = new THREE.Matrix4();
    // egatlar: har katakda uch qator uchburchak marza (x bo'ylab)
    const E = [], U = [], ei = []; for (let i = 0; i < 3; i++) { const z = -0.5 + i / 3, b = E.length / 3; for (const x of [-0.5, 0.5]) for (const [dz, y] of [[0, -0.05], [0.1, 0.1], [0.2, 0.115], [0.3333, -0.05]]) { E.push(x, y, z + dz); U.push(x * 0.6, (z + dz) * 0.6); } for (let q = 0; q < 3; q++) ei.push(b + q, b + q + 1, b + 4 + q, b + 4 + q, b + q + 1, b + 5 + q); }
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(E, 3)); eg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); eg.setIndex(ei); eg.computeVertexNormals(); const em = LOAD_MAT[0].clone(); em.side = THREE.DoubleSide;
    const r = this.ridge = new THREE.InstancedMesh(eg, em, N); r.frustumCulled = false; r.receiveShadow = true; scene.add(r); for (let k = 0; k < N; k++) { this.setCrop(k, this.c[k] === 2); this.setRidge(k); } this.look();
  }
  setCrop(k, on) { const i = k % W, j = (k / W) | 0, x = X0 + i + 0.5, z = Z0 + j + 0.5; this.cropM.setMatrixAt(k, on ? this.mtx.makeRotationY((k % 2) * Math.PI + ((k * 7) % 5 - 2) * 0.05).setPosition(x, terrainH(x, z) - this.y0 - 0.03, z) : this.mtx.makeScale(0, 0, 0)); this.cropM.instanceMatrix.needsUpdate = true; }
  setRidge(k) { const v = this.c[k], x = X0 + k % W + 0.5, z = Z0 + ((k / W) | 0) + 0.5, h = [0, 1, 0.45, 0.5][v]; this.ridge.setMatrixAt(k, h ? this.mtx.makeScale(1, h, 1).setPosition(x, terrainH(x, z) + 0.01, z) : this.mtx.makeScale(0, 0, 0)); this.ridge.instanceMatrix.needsUpdate = true; }
  look() { const g = this.F.g; this.cropM.visible = this.cnt[2] > 0; this.cropM.scale.y = Math.max(0.04, Math.min(1, g * 1.25)); this.cm.color.setHex(0x86c04a).lerp(new THREE.Color(0xffd27a), clamp((g - 0.6) / 0.4, 0, 1)); }
  set(k, v) { this.cnt[this.c[k]]--; this.c[k] = v; this.cnt[v]++; this.dirty = true; (this.rq || (this.rq = [])).push(k); }
  /** Egat: yer yuzasi haqiqatan ko'tarilib-chuqurlashadi (tuproq hajmi deyarli saqlanadi) */
  furrow(k, hi, lo) {
    const i0 = Math.round((X0 + k % W + HX) / CELL), j0 = Math.round((Z0 + ((k / W) | 0) + HZ) / CELL);
    for (let j = j0; j < j0 + 2; j++) for (let i = i0; i < i0 + 2; i++) { const q = land.idx(i * CELL - HX, j * CELL - HZ); land.H[q] = Math.max(land.B[q], land.S0[q] + (j % 2 ? hi : lo)); land.V[q] = Math.min(land.V[q], land.S0[q] + lo); land.U[q] = 1; land.M[q] = 0; land.P[q] = 0; }
    const b = this._bb; if (!b) this._bb = [i0 - 1, i0 + 3, j0 - 1, j0 + 3]; else { b[0] = Math.min(b[0], i0 - 1); b[1] = Math.max(b[1], i0 + 3); b[2] = Math.min(b[2], j0 - 1); b[3] = Math.max(b[3], j0 + 3); }
  }
  near(x, z, m = 8) { return Math.abs(x - FARM.x) < 31 + m && z > Z0 - m && z < FARM.yz + 10 + m; }
  inMarket(x, z) { return Math.hypot(x - MARKET.x, z - MARKET.z) < MARKET.r + 0.6; }
  spawn(kind) {
    const s = this.pad.find(([x, z]) => !this.blocks.some(b => (b.state === 'ground' || b.state === 'fall') && Math.abs(b.mesh.position.x - x) < 1.4 && Math.abs(b.mesh.position.z - z) < 1.4)); if (!s) return null;
    const m = palMesh(kind); m.position.set(s[0], terrainH(s[0], s[1]) + 0.64, s[1]); scene.add(m); const b = { mesh: m, state: 'ground', vel: new THREE.Vector3(), delivered: false, pal: PALS[kind], t: PALS[kind].t }; this.blocks.push(b); return b;
  }
  /* ---- ulash ---- */
  toggle() {
    const T = this.tractor, cur = T.imp;
    if (cur) {
      if (Math.abs(T.vf) > 0.5) return this.toast("Avval to'xtang", '#ffb74d', 'stop', 1.5); cur.att = false; T.imp = null; T.extraT = 0; T.extra = null;
      if (!cur.trl) { T.group.updateMatrixWorld(true); cur.g.getWorldPosition(tA); scene.attach(cur.g); cur.x = tA.x; cur.z = tA.z; cur.yaw = T.yaw; T.setLift(1); } this.park(cur); this.thud(0.6); return this.toast(`🔗 ${cur.name} uzildi`, '#ddd');
    }
    const s = Math.sin(T.yaw), c = Math.cos(T.yaw), hx = T.x - s * 1.9, hz = T.z - c * 1.9; let b = null, bd = 2.6; for (const q of this.imps) { const d = Math.hypot(q.x - hx, q.z - hz); if (d < bd) { bd = d; b = q; } }
    if (!b) return this.toast("Traktorni orqasi bilan asbobga yaqinlashtiring (2 m)", '#ff8a80', 'imp', 2); if (Math.abs(wrap(b.yaw - T.yaw)) > (b.trl ? 1.2 : 0.7)) return this.toast("Qiyshiq turibsiz — asbobga to'g'ri orqa bilan keling", '#ffb74d', 'imp', 2);
    b.att = true; T.imp = b; if (!b.trl) { T.setLift(0.3); T.group.add(b.g); b.g.rotation.set(0, 0, 0); } this.thud(0.8);
    this.toast(b.trl ? "🔗 Tirkama ulandi — vilkali yuklagich bilan poddon orting" : `🔗 ${b.name} ulandi. Dalada Z — tushirish, burilishda X — ko'tarish`, '#7ee081', 'imp', 1);
  }
  placeTrl(x, y, z, dist) {
    const q = this.trl, dx = x - q.rx, dz = z - q.rz; let yw = Math.atan2(dx, dz); if (q.att) { const r = clamp(wrap(yw - this.tractor.yaw), -1.25, 1.25); yw = this.tractor.yaw + r; } const s = Math.sin(yw), c = Math.cos(yw); q.rx = x - s * TL; q.rz = z - c * TL; q.yaw = yw; q.x = x; q.z = z;
    const a = terrainH(q.rx + c, q.rz - s), b = terrainH(q.rx - c, q.rz + s), ry = (a + b) / 2 + 0.6; q.g.position.set(x, y, z); q.g.rotation.set(-Math.atan2(y - ry, TL), yw, clamp(Math.atan2(a - b, 2), -0.3, 0.3), 'YXZ'); for (const w of q.spin) w.spin.rotation.x += dist / w.r; q.leg.visible = !q.att;
  }
  /** Tirkama ustidagi bo'sh joy: p — dunyo nuqtasi. {i, y, lp} */
  slotAt(p, any) {
    const q = this.trl; q.g.updateMatrixWorld(true); const l = q.g.worldToLocal(tB.copy(p)); if (Math.abs(l.x) > 1.5 || l.z > -1.35 || l.z < -7.05 || l.y < 0.2 || l.y > 5) return null;
    let b = -1, bd = 1.1; SLOTS.forEach(([x, z], i) => { const d = Math.hypot(l.x - x, l.z - z); if (d < bd && (any || !this.onTrl[i])) { bd = d; b = i; } }); if (b < 0) return null; const top = q.g.localToWorld(tB.set(l.x, BED, l.z)).y; return { i: b, y: top };
  }
  put(b, i) { const q = this.trl, s = SLOTS[i]; q.g.attach(b.mesh); b.mesh.position.set(s[0], BED + 0.5, s[1]); b.mesh.rotation.set(0, 0, 0); b.state = 'trl'; b.slot = i; this.onTrl[i] = b; this.toast(`🚜 Tirkamada: ${this.onTrl.filter(Boolean).length}/8`, '#ffd27a', 'trl', 0.5); this.thud(0.7); }
  take(b) { this.onTrl[b.slot] = null; b.slot = null; scene.attach(b.mesh); }
  unload() {
    const T = this.tractor; if (T.imp !== this.trl) return this.toast('Tirkama ulanmagan', '#ddd', 'unl', 1.5); if (!this.onTrl.some(Boolean)) return this.toast("Tirkama bo'sh", '#ddd', 'unl', 1.5); if (Math.abs(T.vf) > 0.6) return this.toast("Avval to'xtang", '#ffb74d', 'stop', 1.5);
    if (!this.inMarket(this.trl.rx, this.trl.rz) && !this.inMarket(T.x, T.z)) return this.toast("Do'kon oldidagi ko'k doiraga kiring", '#ff8a80', 'unl', 2); this.unl = 0.01;
  }
  deliver(b) { b.delivered = true; b.goneT = 25; this.state.money += b.pal.pay; this.state.pals = (this.state.pals || 0) + 1; this.toast(`✅ ${b.pal.ic} ${b.pal.n} yetkazildi: +${b.pal.pay.toLocaleString('ru-RU')} so'm`, '#7ee081'); this.chime(); }
  cols(v, push) { for (const q of this.imps) { const s = Math.sin(q.yaw), c = Math.cos(q.yaw); if (q.trl) { if (this.tractor.imp === q && v === this.tractor) continue; for (const d of [2.2, 3.6, 5, 6.3]) push(q.x - s * d, q.z - c * d, 1.15); } else if (!q.att) push(q.x - s * q.back, q.z - c * q.back, q.r); } }
  done(ic, t, pay, tip) { this.state.money += pay; this.showCard(`<h3>${ic} ${t}</h3><div>${tip}</div><div class="tot">+${pay.toLocaleString('ru-RU')} so'm</div>`, 6); this.chime(); }
  update(dt) {
    const T = this.tractor, q = T.imp, F = this.F, s = Math.sin(T.yaw), c = Math.cos(T.yaw); T.drag = 0;
    if (q && q.trl) { T.group.updateMatrixWorld(true); T.hitch.getWorldPosition(tA); this.placeTrl(tA.x, tA.y, tA.z, T.vf * dt); T.extraT = 1.6 + this.onTrl.reduce((a, b) => a + (b ? b.t : 0), 0); }
    else if (q) {
      q.g.position.set(0, T.pinY - 0.48, T.pinZ); q.g.rotation.x = T.lift * 0.08; T.extraT = 0.6; const down = T.lift < 0.12, vf = T.vf; if (q.reel) q.reel.rotation.x -= (down ? 2 + Math.abs(vf) * 2 : 0.3) * dt; if (q.spin && down) for (const w of q.spin) w.spin.rotation.x += vf * dt / w.r;
      if (down && vf > 0.15) {
        const back = 1.97 + q.back; let n = 0; if (q.k === 'plow') { T.drag = 1; const m = 1 - 0.5 * dt; T.vx *= m; T.vz *= m; } else if (vf > 3.4) T.drag = 1;
        for (let u = -q.w / 2 + 0.25; u < q.w / 2; u += 0.5) {
          const x = T.x - s * back + c * u, z = T.z - c * back - s * u, i = Math.floor(x - X0), j = Math.floor(z - Z0); if (i < 0 || j < 0 || i >= W || j >= D) { if (q.k === 'plow') land.rip(x, z, 0.35, 0.12); continue; } const k = j * W + i, v = this.c[k];
          if (q.k === 'plow' && (v === 0 || v === 3)) { this.set(k, 1); this.furrow(k, 0.03, -0.03); n++; } else if (q.k === 'seed' && v === 1) { this.set(k, 2); this.furrow(k, 0.02, -0.02); this.setCrop(k, true); n++; } else if (q.k === 'harv' && v === 2 && F.g >= 1) { this.set(k, 3); this.setCrop(k, false); F.bag++; n++; emit(x, terrainH(x, z) + 0.6, z, (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2, [0.85, 0.68, 0.3], 1.2, 1); }
          if (q.k === 'plow' && Math.random() < dt * 5 * vf) clod(x, terrainH(x, z) + 0.15, z, c * -0.9 + (Math.random() - 0.5), 0.8 + Math.random() * 0.8, s * 0.9 + (Math.random() - 0.5), 0, 0.45);
        }
        if (Math.random() < dt * 5) puff(T.x - s * back, T.y + 0.3, T.z - c * back, Math.random() - 0.5, 0.4, Math.random() - 0.5, COL.dust, 1.8, -0.01);
        if (q.k === 'harv' && F.g < 1 && this.cnt[2] && this.inField(T.x, T.z)) this.toast(`🌱 Bug'doy hali pishmagan (${Math.round(F.g * 100)}%)`, '#ffb74d', 'ripe', 4); if (q.k === 'seed' && !n && this.cnt[0] > N * 0.5 && this.inField(T.x, T.z)) this.toast('Avval yerni omoch bilan haydang', '#ffb74d', 'noplow', 4);
      }
    }
    if (this._bb) { const b = this._bb; this._bb = null; land._mark(...b); }
    if (this.rq && this.rq.length) { for (const k of this.rq) this.setRidge(k); this.rq.length = 0; }
    // bosqichlar: 0 haydash, 1 ekish, 2 o'sish, 3 o'rish
    const C = this.cnt; if (F.ph === 0 && (C[1] + C[2]) >= N * NEEDF) { F.ph = 1; this.done('🚜', 'Dala haydaldi!', 30000, 'Endi seyalkani ulab, bug\'doy eking'); }
    if (F.ph === 1 && C[2] >= N * NEEDF) { F.ph = 2; F.g = 0; this.done('🌱', 'Ekin ekildi!', 30000, "Bug'doy 2–3 daqiqada pishadi. Kutguncha g'isht va sement poddonlarini do'konga eltib bering"); }
    if (F.ph === 2) { F.g = Math.min(1, F.g + dt / GROW); if (F.g >= 1) { F.ph = 3; this.toast("🌾 Bug'doy pishdi! O'rgichni ulab, hosilni yig'ing", '#ffd27a'); this.chime(); } }
    if (F.ph === 3 && C[2] <= N * (1 - NEEDF) * NEEDF) { for (let k = 0; k < N; k++) if (this.c[k] === 2) { this.set(k, 3); this.setCrop(k, false); } F.ph = 0; F.g = 0; F.n++; for (let k = 0; k < N; k++) if (this.c[k] === 1) this.set(k, 0); this.done('🌾', "Hosil yig'ildi!", 40000, "Qoplar omborxonada poddonga taxlandi — tirkamada do'konga eltib soting"); }
    if (F.bag >= 150 && this.spawn('grain')) { F.bag -= 150; this.toast("🌾 Yana bir poddon bug'doy tayyor", '#ffd27a', 'bag', 1); }
    this.lt = (this.lt || 0) + dt; if (this.lt > 0.5) { this.lt = 0; this.look(); if (this.dirty) { this.dirty = false; F.c = this.c.join(''); } }
    this.palT += dt; if (this.palT > 30) { this.palT = 0; if (this.blocks.filter(b => b.pal && !b.delivered && b.pal !== PALS.grain).length < 4) this.spawn(Math.random() < 0.5 ? 'brick' : 'cement'); }
    if (this.unl > 0) { this.unl -= dt; if (this.unl <= 0) { const b = this.onTrl.find(Boolean); if (b) { const sl = SLOTS[b.slot], sd = Math.sign(sl[0]); tA.set(sd * 2.25, BED + 0.55, sl[1]); this.trl.g.localToWorld(tA); this.take(b); b.mesh.position.copy(tA); b.mesh.rotation.set(0, this.trl.yaw, 0); b.state = 'fall'; b.sell = true; b.vel.set(0, 0, 0); this.unl = 0.6; } } }
    for (const b of [...this.blocks]) if (b.pal && b.delivered && b.state === 'ground' && (b.goneT -= dt) < 0) { scene.remove(b.mesh); this.blocks.splice(this.blocks.indexOf(b), 1); }
  }
  inField(x, z) { return Math.abs(x - FARM.x) < W / 2 && Math.abs(z - FARM.z) < D / 2; }
  reset() { const T = this.tractor, q = T.imp; if (!q) return; T.imp = null; T.extraT = 0; q.att = false; if (!q.trl) scene.attach(q.g); q.x = q.home[0]; q.z = q.home[1]; q.yaw = 0; T.setLift(1); this.park(q); }
  text() { const C = this.cnt, p = this.F.ph, pc = n => Math.round(n / N * 100); return p === 0 ? ['🚜 Dalani haydang', pc(C[1] + C[2]), 'omoch'] : p === 1 ? ["🌱 Bug'doy eking", pc(C[2]), 'seyalka'] : p === 2 ? ["🌿 Bug'doy o'smoqda", Math.round(this.F.g * 100), ''] : ["🌾 Hosilni o'ring", pc(C[3]), "o'rgich"]; }
  hud(v) { if (v !== this.tractor && !this.near(v.x, v.z)) return ''; const [t, p, k] = this.text(); return `<b>${t}</b>: ${p}%${p < 85 && k ? ` / 85% · asbob: ${k}` : ''}<div class="bar"><i style="width:${p}%;background:${p >= 85 ? '#34c759' : '#ffb74d'}"></i></div>`; }
}
