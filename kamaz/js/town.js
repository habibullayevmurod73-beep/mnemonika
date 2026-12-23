/* Shaharcha: asfalt ko'chalar, piyodalar yo'lagi, hovli-uylar, ko'p qavatli uylar, maktab, do'kon, choyxona, chiroqlar, mashinalar harakati */
import { emit, COL } from './fx.js';
import { THREE, G, Q, T, MAT, scene, camera, clamp, lerp, mulberry, sideProfile, TX, surf } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TOWN, STREETS, ASPH, ROAD_HW, roadZ, land, terrainH, groundH, buildingCols, signTex, SITE, seeThrough } from './world.js';

const L = TOWN.L, R = mulberry(4242), V = new THREE.Vector3(), Qn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/* ---------- Bir xil materialli hamma narsa bitta geometriyaga yig'iladi ---------- */
class Batch {
  constructor() { this.m = new Map(); this.s = [new THREE.Matrix4()]; }
  get top() { return this.s[this.s.length - 1]; }
  push(x, y, z, ry = 0, s = 1) { this.s.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s)).premultiply(this.top)); }
  pop() { this.s.pop(); }
  geo(g, mat, p = [0, 0, 0], r = [0, 0, 0], cast = true) {
    if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)).premultiply(this.top));
    const key = mat.uuid + cast; if (!this.m.has(key)) this.m.set(key, { mat, cast, g: [] }); this.m.get(key).g.push(g);
  }
  box(s, p, mat, r, cast = true) { const g = new THREE.BoxGeometry(...s), u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < u.count; i++) { const ax = Math.abs(n.getX(i)) > 0.5, ay = Math.abs(n.getY(i)) > 0.5; u.setXY(i, u.getX(i) * (ax ? s[2] : s[0]) / 3, u.getY(i) * (ay ? s[2] : s[1]) / 3); } this.geo(g, mat, p, r, cast); }
  cyl(a, b, h, p, mat, r, seg = 10, cast = true) { this.geo(new THREE.CylinderGeometry(a, b, h, seg), mat, p, r, cast); }
  /** ikki nishabli tom: w — eni (x), d — chuqurligi (z), h — balandligi */
  gable(w, d, h, y, mat, wall, ov = 0.45) {
    const sl = Math.hypot(d / 2 + ov, h * (d / 2 + ov) / (d / 2)), a = Math.atan2(h, d / 2);
    for (const s of [-1, 1]) this.box([w + ov * 2, 0.09, sl], [0, y + h - Math.sin(a) * sl / 2 + 0.06, s * Math.cos(a) * sl / 2], mat, [s * a, 0, 0]);
    this.box([w + ov * 2, 0.1, 0.3], [0, y + h + 0.1, 0], mat);
    const g = new THREE.BufferGeometry(), x = w / 2, z = d / 2; g.setAttribute('position', new THREE.Float32BufferAttribute([x, y, z, x, y, -z, x, y + h, 0, -x, y, -z, -x, y, z, -x, y + h, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, d / 3, 0, d / 6, h / 3, 0, 0, d / 3, 0, d / 6, h / 3], 2)); g.computeVertexNormals(); this.geo(g, wall);
  }
  hip(w, d, h, y, mat, ov = 0.5) {
    const x = w / 2 + ov, z = d / 2 + ov, r = Math.max(0, x - z), a = [-x, y, z], b = [x, y, z], c = [x, y, -z], e = [-x, y, -z], p = [-r, y + h, 0], q = [r, y + h, 0];
    const tr = [a, b, q, a, q, p, c, e, p, c, p, q, b, c, q, e, a, p], g = new THREE.BufferGeometry(), uv = []; for (const v of tr) uv.push(Math.abs(v[2]) === z && v !== q ? v[0] / 3 : v[0] / 3, (y + h - v[1]) / 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(tr.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); this.geo(g, mat);
    this.box([x * 2, 0.16, z * 2], [0, y - 0.03, 0], TM.trim);
  }
  flush(parent = scene) { const out = []; for (const { mat, cast, g } of this.m.values()) { const m = new THREE.Mesh(mergeGeometries(g), mat); m.castShadow = cast; m.receiveShadow = true; parent.add(m); out.push(m); } this.m.clear(); return out; }
}
/* ---------- Materiallar ---------- */
function canvasTex(w, h, fn, rep = true) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Q.aniso; return t; }
const S = (o, sf) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, ...o }); return sf ? surf(m, sf) : m; }, PT = (d = 0.8) => ({ mode: 'paint', m: 1.6, k: 0.5, dirt: d });
const TM = {
  asph: S({ roughness: 0.9 }, { set: 'asphalt', m: 2.7, k: 0.9, g: 1.05 }), line: S({ color: 0xe9e9e2, roughness: 0.8 }, { set: 'asphalt', m: 2.7, k: 0.8, g: 6.5 }), curb: S({ color: 0xf4f2ec }, { set: 'concrete', m: 2.2 }), tile: S({ color: 0xf2f0ea }, { set: 'tile', m: 2.4 }),
  trim: S({ color: 0xf4f2ee, roughness: 0.6 }, { set: 'plaster', m: 1.6, k: 0.5 }), plinth: S({ color: 0xa8a49c }, { set: 'concrete', m: 2.2, k: 1.1 }), dark: S({ color: 0x35383c, roughness: 0.6, metalness: 0.4 }, PT(0.6)), wood: S({ color: 0xc0a284 }, { set: 'wood', m: 1.1 }), door: S({ color: 0x9a6a48, roughness: 0.7 }, { set: 'wood', m: 1.6, k: 0.6 }),
  tail: new THREE.MeshStandardMaterial({ color: 0x8c0a0a, roughness: 0.15, emissive: 0xff1a00, emissiveIntensity: 0.12 }), carWin: new THREE.MeshStandardMaterial({ color: 0x1a2630, roughness: 0.06, metalness: 0.4, envMapIntensity: 1.6 }),
  win: new THREE.MeshStandardMaterial({ color: 0x20303c, roughness: 0.08, metalness: 0.3, envMapIntensity: 1.5, emissive: 0xffc873, emissiveIntensity: 0 }), lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffdf9e, emissiveIntensity: 0.1 }),
  steel: S({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.5 }, { set: 'steel', m: 1.2, k: 0.5 }), blue: S({ color: 0x1f6fa8, roughness: 0.5, metalness: 0.3 }, PT()), teal: S({ color: 0x1d7f7b, roughness: 0.45, metalness: 0.3 }, PT()), greenG: S({ color: 0x2c6b40, roughness: 0.45, metalness: 0.3 }, PT()), brown: S({ color: 0x5d3524, roughness: 0.45, metalness: 0.3 }, PT()), red: S({ color: 0xb8322a, roughness: 0.5 }, PT()), yellow: S({ color: 0xf0b323, roughness: 0.5 }, PT()),
  concrete: S({ color: 0xf0eee8 }, { set: 'concrete', m: 2.8 }), leaf: null, sandlot: S({}, { set: 'sand', m: 2.2 })
};
const SHG = new THREE.MeshStandardMaterial({ color: 0x9fb8bd, roughness: 0.06, transparent: true, opacity: 0.28, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide }); SHG.userData.noSnow = true;
/* Derazalar: parda, gul tuvak, qorong'i xona — tunda har biri har xil yonadi */
const winTex = v => canvasTex(512, 512, (c, w, h) => {
  const r = mulberry(40 + v), g = c.createLinearGradient(0, 0, w * 0.5, h); g.addColorStop(0, '#70838f'); g.addColorStop(0.45, '#1c262e'); g.addColorStop(1, '#33424c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(120,96,70,.35)'; c.fillRect(w * 0.18, h * 0.42, w * 0.3, h * 0.6); c.fillStyle = 'rgba(200,190,170,.18)'; c.fillRect(w * 0.55, h * 0.2, w * 0.22, h * 0.26);
  const cur = [[226, 216, 196], [176, 116, 84], [232, 234, 230], [140, 160, 136]][v], fold = (x0, x1, n, al) => { let x = x0; for (let i = 0; i < n; i++) { const ww = (x1 - x0) / n * (0.75 + r() * 0.5), k = c.createLinearGradient(x, 0, x + ww, 0), q = m => `rgba(${cur.map(z => z * m | 0).join()},${al})`; k.addColorStop(0, q(0.55)); k.addColorStop(0.35, q(1)); k.addColorStop(0.7, q(0.86)); k.addColorStop(1, q(0.5)); c.fillStyle = k; c.fillRect(x, 0, ww + 1, h); x += ww; } };
  if (v === 2) fold(0, w, 22, 0.62); if (v !== 3) { fold(0, w * [0.27, 0.36, 0.2][v], 6, 0.97); fold(w * (1 - [0.27, 0.36, 0.2][v]), w, 6, 0.97); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, w, 10); }
  if (v === 3) { for (let i = 0; i < 15; i++) { const y = i * 13, k = c.createLinearGradient(0, y, 0, y + 13); k.addColorStop(0, '#f0ece0'); k.addColorStop(0.8, '#c9c4b4'); k.addColorStop(1, '#77736a'); c.fillStyle = k; c.fillRect(0, y, w, 13); } }
  if (v === 0 || v === 3) { const px = w * 0.46; for (let i = 0; i < 46; i++) { const a = -1.57 + (r() - 0.5) * 2.4, L = 40 + r() * 70, x = px + 40, y = h - 84; c.fillStyle = `rgb(${50 + r() * 40 | 0},${96 + r() * 50 | 0},${44 + r() * 20 | 0})`; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a - 0.25) * L * 0.6, y + Math.sin(a - 0.25) * L * 0.6, x + Math.cos(a) * L, y + Math.sin(a) * L); c.quadraticCurveTo(x + Math.cos(a + 0.25) * L * 0.6, y + Math.sin(a + 0.25) * L * 0.6, x, y); c.fill(); }
    const k = c.createLinearGradient(px, 0, px + 80, 0); k.addColorStop(0, '#6b3520'); k.addColorStop(0.35, '#b8653f'); k.addColorStop(1, '#5a2c1a'); c.fillStyle = k; c.beginPath(); c.moveTo(px, h - 88); c.lineTo(px + 80, h - 88); c.lineTo(px + 68, h); c.lineTo(px + 12, h); c.fill(); }
  // shishadagi aks va chang
  const s = c.createLinearGradient(0, 0, w, h); s.addColorStop(0.1, 'rgba(210,228,240,0)'); s.addColorStop(0.3, 'rgba(210,228,240,.20)'); s.addColorStop(0.42, 'rgba(210,228,240,.04)'); s.addColorStop(0.6, 'rgba(210,228,240,.13)'); s.addColorStop(0.75, 'rgba(210,228,240,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h);
}, false);
const WINV = [0.95, 0, 0.55, 0.28].map((lit, v) => { const map = winTex(v), m = new THREE.MeshStandardMaterial({ map, roughness: 0.07, metalness: 0.15, envMapIntensity: 1.25, emissive: 0xffc27a, emissiveMap: map, emissiveIntensity: 0 }); m.userData.lit = lit; m.userData.noSnow = true; TM['w' + v] = m; return m; });
let wi = 0; const winGlass = (B, w, h, p) => { const g = new THREE.PlaneGeometry(w, h); B.geo(g, WINV[[0, 1, 2, 0, 3, 1, 2, 3, 1, 0, 2][wi++ % 11]], p, undefined, false); };
for (const k of ['asph', 'line', 'win', 'carWin', 'lamp']) TM[k].userData.noSnow = true;
const WALLS = [0xf3e6cd, 0xe9d3ad, 0xf0efe9, 0xdcc7a8, 0xd9e2df, 0xf2dcc0].map(c => S({ color: c }, { set: 'plaster', m: 2.3, k: 1 })), BRICK = S({ color: 0xfff2e4 }, { set: 'brick', m: 2, k: 1.1 }), PANEL = S({ color: 0xfffaf0 }, { set: 'concrete', m: 3.1, k: 0.7, g: 1.45 });
const ROOFS = [0x8f3b2c, 0x3c6b4d, 0x7a4a32, 0x47617a, 0x9b9fa3].map(c => { return S({ color: new THREE.Color(c), roughness: 0.55, metalness: 0.25 }, { set: 'metalroof', mode: 'clad', m: 1.7 }); });
const GATES = [TM.teal, TM.greenG, TM.brown, TM.blue];

/* ---------- Ko'chalar ---------- */
/** Kesimi berilgan tasma: pts [[x,z]…], prof [[yonga siljish, balandlik]…] */
function strip(pts, prof, yf, uvs = 1 / 5) {
  const p = [], uv = [], ix = [], n = prof.length; let len = 0;
  pts.forEach(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (i) len += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    const y = yf(x, z); prof.forEach(([o, h]) => { p.push(x + nx * o, y + h, z + nz * o); uv.push(o * uvs, len * uvs); });
    if (i) for (let q = 0; q < n - 1; q++) { const c = (i - 1) * n + q, d = i * n + q; ix.push(c, c + 1, d, c + 1, d + 1, d); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < -0.1 || g.attributes.normal.getY(1) < -0.1) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); }
  return g;
}
const dense = (a, b, st = 2) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / st)), o = []; for (let i = 0; i <= n; i++) o.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); return o; };
const mainPts = []; for (let x = ASPH.x0; x <= ASPH.x1; x += 1.5) mainPts.push([x, roadZ(x)]);
/** nuqta boshqa ko'cha ustidami (chorraha) */
function crossing(x, z, self, m) {
  for (const s of STREETS) { if (s === self) continue; const [a, b] = s.p, dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < s.w / 2 + m) return true; }
  return self !== 'main' && x > ASPH.x0 && x < ASPH.x1 && Math.abs(z - roadZ(x)) < ROAD_HW + m;
}
function runs(pts, ok) { const out = []; let c = null; for (const p of pts) { if (ok(p[0], p[1])) (c || out[out.push(c = []) - 1]).push(p); else c = null; } return out.filter(r => r.length > 1); }
/** Yerni qulflash: uyma-uy qurishdan oldin chaqiriladi */
export function prepTownLand() {
  for (const s of STREETS) for (const [x, z] of dense(s.p[0], s.p[1], 0.8)) { land.lock(x, z, s.w / 2 + 2.3); }
  for (const s of STREETS) for (const [x, z] of dense(s.p[0], s.p[1], 0.8)) land.lock(x, z, s.w / 2 + 0.1, true);
  for (let x = ASPH.x0; x <= ASPH.x1; x += 0.7) { land.lock(x, roadZ(x), ROAD_HW + 0.7); land.lock(x, roadZ(x), ROAD_HW - 0.35, true); }
}
function buildStreets(B) {
  const flat = () => L, main = (x, z) => groundH(x, z), geos = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o); };
  const lines = [], curbs = [], tiles = [];
  geos(strip(mainPts, [-6, -3, 0, 3, 6].map(o => [o, 0.028]), (x, z) => groundH(x, roadZ(x))), TM.asph);
  STREETS.forEach((s, i) => geos(strip(dense(s.p[0], s.p[1], 4).map(p => p), [[-s.w / 2, 0], [s.w / 2, 0]], () => L + 0.018 + i * 0.0015), TM.asph));
  const dash = (pts, off, on, gap, w, ok) => { let acc = 0, st = null; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const inOn = acc % (on + gap) < on && ok(pts[i][0], pts[i][1]); if (inOn) (st = st || [pts[i - 1]]).push(pts[i]); if (!inOn && st) { lines.push(strip(st, [[off - w / 2, 0], [off + w / 2, 0]], (x, z) => (Math.abs(z - roadZ(x)) < 6.1 && x > ASPH.x0 && x < ASPH.x1 ? groundH(x, roadZ(x)) : L) + 0.042)); st = null; } } };
  const fine = []; for (let x = ASPH.x0 + 1; x <= ASPH.x1; x += 0.5) fine.push([x, roadZ(x)]);
  dash(fine, 0, 3, 5, 0.14, () => true); for (const o of [-5.6, 5.6]) dash(fine, o, 1e6, 0, 0.12, (x, z) => o < 0 ? !crossing(x, z + 5.6, 'main', 0.5) && !crossing(x, z - 5.6, 'main', 0.5) : !crossing(x, z + 5.6, 'main', 0.5) && !crossing(x, z - 5.6, 'main', 0.5));
  for (const s of STREETS) dash(dense(s.p[0], s.p[1], 0.5), 0, 2, 3, 0.12, (x, z) => !crossing(x, z, s, 2));
  // piyodalar yo'lagi (bordyur + plitka)
  const walk = (pts, self, hw, sd, yf) => { for (const r of runs(pts, (x, z) => true)) { const off = r.map((p, i) => { const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] + (b[1] - a[1]) / l * sd * (hw + 1), p[1] - (b[0] - a[0]) / l * sd * (hw + 1)]; });
    for (const q of runs(off, (x, z) => !crossing(x, z, self, 1.1))) { const s = sd; curbs.push(strip(q, (s > 0 ? [[-1, -0.1], [-1, 0.15], [-0.82, 0.15]] : [[0.82, 0.15], [1, 0.15], [1, -0.1]]), yf)); tiles.push(strip(q, s > 0 ? [[-0.82, 0.15], [0.9, 0.15], [0.9, -0.1]] : [[-0.9, -0.1], [-0.9, 0.15], [0.82, 0.15]], yf, 1 / 1.6)); } } };
  for (const s of STREETS) for (const sd of [-1, 1]) walk(dense(s.p[0], s.p[1], 1.5), s, s.w / 2, sd, flat);
  geos(mergeGeometries(lines), TM.line); geos(mergeGeometries(curbs), TM.curb); geos(mergeGeometries(tiles), TM.tile);
  // piyodalar o'tish joyi ("zebra")
  for (const [x, z, ry] of [[-9, 44.2, 0], [-62, 44.2, 0], [44, 44.2, 0], [-15.4, 50, Math.PI / 2], [-9, 82, 0], [37.6, 50, Math.PI / 2]]) { B.push(x, L + 0.045, z, ry); for (let i = -3; i <= 3; i++) B.box([0.5, 0.01, 2.6], [i * 0.95, 0, 0], TM.line, undefined, false); B.pop(); }
  void main;
}

/* ---------- Binolar ---------- */
function windowOn(B, x, y, z, w, h, sill = true) { B.box([w + 0.2, h + 0.2, 0.08], [x, y, z], TM.trim); winGlass(B, w, h, [x, y, z + 0.055]); B.box([0.05, h, 0.05], [x, y, z + 0.06], TM.trim, undefined, false); if (w > 1.6) B.box([w, 0.05, 0.05], [x, y + h * 0.22, z + 0.06], TM.trim, undefined, false); if (sill) B.box([w + 0.34, 0.07, 0.24], [x, y - h / 2 - 0.12, z + 0.08], TM.trim); }
function acUnit(B, x, y, z, ry) { B.push(x, y, z, ry); B.box([0.82, 0.56, 0.3], [0, 0, 0.24], TM.trim); B.cyl(0.21, 0.21, 0.02, [-0.12, 0, 0.4], TM.dark, [Math.PI / 2, 0, 0], 16, false); for (const s of [-0.3, 0.3]) B.box([0.04, 0.05, 0.4], [s, -0.3, 0.2], TM.dark, undefined, false); B.cyl(0.02, 0.02, 0.7, [0.36, -0.55, 0.05], TM.trim, undefined, 5, false); B.pop(); }
function dish(B, x, y, z, ry) { B.push(x, y, z, ry); B.cyl(0.04, 0.05, 1, [0, 0.5, 0], TM.steel, undefined, 6); const g = new THREE.SphereGeometry(0.62, 18, 6, 0, 6.283, 0, 0.8); g.scale(1, 0.55, 1); B.geo(g, TM.trim, [0, 1.0, 0.36], [-Math.PI / 2 - 0.6, 0, 0]); B.cyl(0.02, 0.02, 0.5, [0, 1.22, 0.45], TM.dark, [1.0, 0, 0], 5, false); B.pop(); }
function mast(B, x, y, z) { B.cyl(0.03, 0.04, 2.6, [x, y + 1.3, z], TM.steel, undefined, 6); for (let i = 0; i < 5; i++) B.box([1.1 - i * 0.14, 0.025, 0.025], [x, y + 1.5 + i * 0.24, z], TM.steel, undefined, false); }
/** Hovli-uy: old tomoni +z */
export function house(B, o) {
  const { w = 11, d = 8, wall = WALLS[0], roof = ROOFS[0], hip = false } = o, h = 3.1;
  B.box([w + 0.3, 0.5, d + 0.3], [0, 0.2, 0], TM.plinth); B.box([w, h, d], [0, 0.4 + h / 2, 0], wall); B.box([w + 0.12, 0.14, d + 0.12], [0, 0.42 + h, 0], TM.trim);
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) B.box([0.3, h, 0.3], [x, 0.4 + h / 2, z], TM.trim);
  if (hip) B.hip(w, d, 2.1, 0.5 + h, roof); else B.gable(w, d, 2.3, 0.45 + h, roof, wall);
  for (const x of [-w * 0.34, w * 0.34]) windowOn(B, x, 2.15, d / 2, 1.5, 1.4);
  windowOn(B, w * 0.1 + 0.6, 2.15, d / 2, 0.9, 1.4);
  for (const s of [-1, 1]) for (const z of [-d * 0.24, d * 0.24]) { B.push(s * w / 2, 0, z, s * Math.PI / 2); windowOn(B, 0, 2.15, 0, 1.2, 1.3); B.pop(); }
  B.push(0, 0, -d / 2, Math.PI); for (const x of [-w * 0.3, 0, w * 0.3]) windowOn(B, x, 2.2, 0, 1.2, 1.2); B.pop();
  // ayvon va eshik
  const px = -w * 0.08; B.box([1.05, 2.15, 0.1], [px, 1.5, d / 2 + 0.03], TM.door); B.box([1.25, 2.3, 0.06], [px, 1.55, d / 2 + 0.01], TM.trim);
  B.box([3, 0.3, 1.8], [px, 0.15, d / 2 + 0.9], TM.concrete); B.box([1.6, 0.15, 0.4], [px, 0.07, d / 2 + 2], TM.concrete); B.box([3.3, 0.1, 2.1], [px, 2.95, d / 2 + 1], roof, [0.12, 0, 0]);
  for (const s of [-1.35, 1.35]) B.box([0.13, 2.7, 0.13], [px + s, 1.5, d / 2 + 1.7], TM.wood);
  B.box([0.6, 1.5, 0.6], [w * 0.28, h + 2.3, -d * 0.18], BRICK); B.box([0.75, 0.1, 0.75], [w * 0.28, h + 3.05, -d * 0.18], TM.plinth);
  for (const s of [-1, 1]) B.cyl(0.05, 0.05, h, [s * (w / 2 + 0.1), 0.4 + h / 2, d / 2 + 0.12], TM.steel, undefined, 6);
  acUnit(B, w * 0.2, 2.9, -d / 2, Math.PI); if (w > 10) dish(B, -w * 0.3, h + 1.75, -d * 0.2, 0.5); B.box([0.3, 0.42, 0.14], [w / 2 - 0.7, 1.7, d / 2 + 0.07], TM.steel);
  for (const s of [-w * 0.34, w * 0.34]) { B.box([1.5, 0.26, 0.28], [s, 1.02, d / 2 + 0.24], TM.brown); for (let k = 0; k < 7; k++) B.geo(new THREE.IcosahedronGeometry(0.11, 0), k % 2 ? TM.greenG : [TM.red, TM.yellow][k % 4 >> 1], [s - 0.62 + k * 0.2, 1.2 + (k % 2) * 0.03, d / 2 + 0.24], undefined, false); }
}
/** Hovli devori va darvoza: fw×fd, old tomoni +z */
function yardWall(B, fw, fd, gate, wall) {
  const h = 1.9, gw = 3.6, gx = fw / 2 - gw / 2 - 0.9;
  const seg = (x0, x1, z0, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), c = [(x0 + x1) / 2, h / 2, (z0 + z1) / 2]; B.box(x0 === x1 ? [0.22, h, l] : [l, h, 0.22], c, wall); B.box(x0 === x1 ? [0.34, 0.1, l] : [l, 0.1, 0.34], [c[0], h + 0.04, c[2]], TM.trim); };
  seg(-fw / 2, -fw / 2, -fd / 2, fd / 2); seg(fw / 2, fw / 2, -fd / 2, fd / 2); seg(-fw / 2, fw / 2, -fd / 2, -fd / 2); seg(-fw / 2, gx - gw / 2, fd / 2, fd / 2); seg(gx + gw / 2, fw / 2, fd / 2, fd / 2);
  for (const s of [-1, 1]) { B.box([0.4, 2.7, 0.4], [gx + s * gw / 2, 1.35, fd / 2], BRICK); B.box([0.5, 0.12, 0.5], [gx + s * gw / 2, 2.75, fd / 2], TM.trim); B.box([gw / 2 - 0.25, 2.2, 0.07], [gx + s * gw / 4, 1.2, fd / 2], gate); for (const y of [0.5, 1.2, 1.9]) B.box([gw / 2 - 0.3, 0.06, 0.12], [gx + s * gw / 4, y, fd / 2], gate); }
  B.box([gw + 0.8, 0.12, 1.1], [gx, 2.95, fd / 2], TM.dark);
  // yo'lakcha
  B.box([gw - 0.6, 0.06, 5], [gx, 0.02, fd / 2 - 2.6], TM.concrete, undefined, false);
}
function flats(B, w, fl, col) {
  const d = 11, fh = 2.9, H = fl * fh; B.box([w + 0.4, 0.8, d + 0.4], [0, 0.4, 0], TM.plinth); B.box([w, H, d], [0, 0.8 + H / 2, 0], PANEL); B.box([w + 0.5, 0.7, d + 0.5], [0, 1.1 + H, 0], TM.trim); B.box([w - 0.4, 0.1, d - 0.4], [0, 1.42 + H, 0], TM.dark);
  const nb = Math.round(w / 3.2), bw = w / nb;
  for (let f = 1; f <= fl; f++) B.box([w + 0.03, 0.06, d + 0.03], [0, 0.8 + f * fh, 0], TM.plinth);
  for (const s of [1, -1]) { B.push(0, 0, s * d / 2, s > 0 ? 0 : Math.PI); for (let i = 0; i < nb; i++) for (let f = 0; f < fl; f++) { const x = -w / 2 + bw * (i + 0.5), y = 0.8 + f * fh + 1.55, ent = s < 0 && i % 4 === 1; if (ent && f === 0) { B.box([1.5, 2.3, 0.1], [x, 1.6, 0.03], TM.dark); B.box([2.6, 0.15, 1.8], [x, 3.0, 0.9], TM.concrete); B.box([2.4, 0.5, 1.7], [x, 0.2, 0.9], TM.concrete); continue; } windowOn(B, x, y, 0, 1.7, 1.5, false);
    if (s > 0 && i % 3 === 1 && f > 0) { B.box([2.9, 0.12, 1.3], [x, y - 1.2, 0.65], TM.concrete); B.box([2.9, 0.95, 0.07], [x, y - 0.65, 1.28], col); for (const q of [-1.42, 1.42]) B.box([0.07, 0.95, 1.25], [x + q, y - 0.65, 0.63], col); } } B.pop(); }
  for (const s of [-1, 1]) B.box([0.06, H, 2.2], [s * (w / 2 + 0.02), 0.8 + H / 2, 0], col);
  // konditsionerlar, kirlar, tom ustidagi shaxtalar va antennalar, suv quvurlari
  for (let i = 0; i < nb; i++) for (let f = 0; f < fl; f++) { const q = (i * 7 + f * 5) % 9, y = 0.8 + f * fh + 0.62, x = -w / 2 + bw * (i + 0.5); if (q < 3) acUnit(B, x + bw * 0.42, y + 0.6, q ? d / 2 : -d / 2, q ? 0 : Math.PI);
    if (i % 3 === 1 && f > 0 && (i + f) % 2) { for (const z of [1.0, 1.15]) B.box([2.7, 0.015, 0.015], [x, y + 1.95, d / 2 + z], TM.steel, undefined, false); for (let k = 0; k < 4; k++) B.box([0.42, 0.55 + (k % 2) * 0.2, 0.02], [x - 0.95 + k * 0.6, y + 1.64 - (k % 2) * 0.1, d / 2 + 1.0 + (k % 2) * 0.15], [TM.trim, TM.red, TM.blue, TM.yellow][(k + i + f) % 4]); } }
  for (let i = 0; i < 4; i++) { const x = -w * 0.38 + i * w * 0.25; B.box([1.3, 1.1, 1.3], [x, H + 1.95, -1.5], PANEL); B.box([1.6, 0.12, 1.6], [x, H + 2.56, -1.5], TM.dark); if (i % 2) dish(B, x + 2, H + 1.45, 2.2, 0.4 * i); else mast(B, x + 1.8, H + 1.4, 1.6); }
  for (const s of [-1, 1]) for (const z of [-d / 2 - 0.1, d / 2 + 0.1]) B.cyl(0.07, 0.07, H, [s * (w / 2 - 0.25), 0.8 + H / 2, z], TM.steel, undefined, 6);
}
function signOn(text, bg, w, h, x, y, z, ry) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), [TM.dark, TM.dark, TM.dark, TM.dark, new THREE.MeshStandardMaterial({ map: signTex(text, bg, '#ffffff'), roughness: 0.5, emissive: 0xffffff, emissiveMap: signTex(text, bg, '#ffffff'), emissiveIntensity: 0.12 }), TM.dark]); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; scene.add(m); return m; }
/** Avtomobil (umumiy model, brendsiz): t — 0 sedan, 1 xetchbek, 2 damas-furgon */
const curve = (tb, z, k) => { let i = 0; while (i < tb.length - 2 && z > tb[i + 1][0]) i++; const a = tb[i], b = tb[i + 1], u = clamp((z - a[0]) / (b[0] - a[0] || 1), 0, 1), m0 = i ? (b[k] - tb[i - 1][k]) / (b[0] - tb[i - 1][0]) : 0, m1 = i < tb.length - 2 ? (tb[i + 2][k] - a[k]) / (tb[i + 2][0] - a[0]) : 0, d = b[0] - a[0], u2 = u * u, u3 = u2 * u; return a[k] * (2 * u3 - 3 * u2 + 1) + m0 * d * (u3 - 2 * u2 + u) + b[k] * (3 * u2 - 2 * u3) + m1 * d * (u3 - u2); };
/** f(u,v) → [x,y,z] sirti; tashqariga qaragan bo'lsin (x va y musbat tomonga) */
function patch(B, mat, f, nu, nv, mirror = true) {
  for (const sd of mirror ? [1, -1] : [1]) { const p = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(q[0] * sd, q[1], q[2]); uv.push(i / nu, j / nv); }
    const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if (sd > 0) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); B.geo(g, mat); }
}
export function carGeo(B, col, t = 0) {
  const van = t === 2, len = van ? 3.6 : t ? 3.8 : 4.4, h = van ? 1.78 : 1.42, a = len / 2, W = van ? 0.76 : 0.83, bl = van ? 1.0 : 0.92;
  // kuzov: [z, yarim en, tag, ust]
  const K = van ? [[-a, W * 0.9, 0.42, 0.86], [-a + 0.08, W * 0.98, 0.33, 0.98], [-a + 0.5, W, 0.3, bl], [a - 0.5, W, 0.3, bl], [a - 0.14, W * 0.97, 0.32, 0.93], [a - 0.03, W * 0.92, 0.36, 0.8], [a, W * 0.86, 0.42, 0.66]]
    : [[-a, W * 0.84, 0.44, 0.72], [-a + 0.07, W * 0.93, 0.36, 0.87], [-a + 0.45, W * 0.985, 0.31, bl], [-a + 1.3, W, 0.28, bl + 0.01], [a - 1.45, W, 0.28, bl], [a - 0.9, W * 0.99, 0.29, 0.875], [a - 0.35, W * 0.955, 0.32, 0.79], [a - 0.08, W * 0.89, 0.36, 0.68], [a, W * 0.8, 0.44, 0.58]];
  const SEC = [[0.80, 0, 0], [0.955, 0.05, 0], [0.985, 0.22, 0], [1, 0.5, 0], [0.992, 0.74, 0], [0.965, 0.90, 0], [0.90, 0.985, 0], [0.72, 1, 0.012], [0.4, 1, 0.028], [0, 1, 0.034]];
  patch(B, col, (u, v) => { const z = lerp(-a, a, v < 0.12 ? v / 0.12 * 0.045 : v > 0.88 ? 1 - (1 - v) / 0.12 * 0.045 : lerp(0.045, 0.955, (v - 0.12) / 0.76)), w = curve(K, z, 1), yb = curve(K, z, 2), yt = curve(K, z, 3), i = Math.min(8, Math.floor(u * 9)), f = u * 9 - i, A = SEC[i], C = SEC[i + 1], X = lerp(A[0], C[0], f), Y = lerp(A[1], C[1], f), cr = lerp(A[2], C[2], f); return [X * w, yb + (yt - yb) * Y + cr, z]; }, 18, 30);
  for (const s of [-1, 1]) patch(B, col, (u, v) => { const w = s > 0 ? K[K.length - 1] : K[0], y = lerp(w[2], w[3] + 0.02, s > 0 ? 1 - v : v), k = 1 - 0.1 * Math.abs(v * 2 - 1); return [w[1] * k * (1 - u * 2), y, s * (a + 0.035 * (1 - (u * 2 - 1) ** 2))]; }, 10, 3, false);
  // salon: G(z, s) — s: 0 bel chizig'i … 0.7 tom qirrasi … 1 o'rta
  const zr = -a + (van ? 0.05 : t ? 0.12 : 0.62), zf = a - (van ? 0.12 : 1.18), RT = van ? [[zr, bl], [zr + 0.05, h - 0.12], [zr + 0.22, h - 0.01], [0, h + 0.01], [zf - 0.78, h - 0.04], [zf - 0.42, h - 0.3], [zf, bl - 0.03]] : t ? [[zr, bl], [zr + 0.32, h - 0.14], [zr + 0.62, h - 0.02], [0, h], [zf - 0.95, h - 0.03], [zf - 0.55, h - 0.2], [zf, bl - 0.04]] : [[zr, bl], [zr + 0.42, h - 0.18], [zr + 0.8, h - 0.03], [0.05, h], [zf - 0.95, h - 0.03], [zf - 0.55, h - 0.2], [zf, bl - 0.04]];
  const GG = (z, s, o = 0) => { const R = Math.max(bl - 0.03, curve(RT, z, 1)), k = clamp((R - bl) / (h - bl), 0, 1), b0 = W * 0.925, tw = W * (van ? 0.86 : 0.73), cx = lerp(b0, tw, k); let x, y; if (s < 0.7) { const q = s / 0.7; x = lerp(b0, cx, q) + Math.sin(q * 3.14) * 0.018; y = lerp(bl - 0.03, R - 0.035 * k, q); } else { const q = (s - 0.7) / 0.3; x = cx * Math.cos(q * 1.5708); y = R - 0.035 * k + 0.055 * Math.sin(q * 1.5708); } return [x + (x > 0.01 ? o : 0), y + (s > 0.6 ? o : 0), z]; };
  const P = (mat, z0, z1, s0, s1, nz, ns, o) => patch(B, mat, (u, v) => GG(lerp(z0, z1, v), lerp(s0, s1, u), o), ns, nz);
  P(TM.carWin, zr, zf, 0, 1, 26, 14, 0); const r0 = RT[2][0] - (van ? 0.1 : 0.06), r1 = RT[4][0] + 0.04;
  P(col, r0, r1, 0.62, 1, 12, 8, 0.009); P(col, zr, r0 + 0.02, 0.56, 0.80, 8, 5, 0.009); P(col, r1 - 0.02, zf, 0.60, 0.76, 10, 4, 0.009); P(TM.dark, zr + 0.05, zf - 0.03, 0, 0.05, 14, 1, 0.012);
  const mid = van ? 0.25 : (r0 + r1) / 2 + 0.08; P(TM.dark, mid - 0.04, mid + 0.04, 0, 0.64, 1, 6, 0.008); P(col, zr, r0 + (van ? 0.04 : t ? 0.02 : 0.10), 0, 0.64, 6, 6, 0.008); if (van) P(col, zr, mid - 0.9, 0, 0.64, 6, 6, 0.01);
  // g'ildiraklar, arka
  for (const s of [-1, 1]) for (const z of [-a + 0.78, a - 0.76]) { const wx = s * (W - 0.09); { const g = new THREE.CircleGeometry(0.365, 22, 0, Math.PI); B.geo(g, TM.dark, [s * (W + 0.004), 0.3, z], [0, s * Math.PI / 2, 0], false); } { const g = new THREE.TorusGeometry(0.372, 0.018, 6, 22, Math.PI); B.geo(g, col, [s * (W + 0.002), 0.3, z], [0, s * Math.PI / 2, 0], false); }
    { const g = new THREE.LatheGeometry([[0.19, -0.1], [0.28, -0.105], [0.308, -0.08], [0.314, 0], [0.308, 0.08], [0.28, 0.105], [0.19, 0.1]].map(q => new THREE.Vector2(...q)), 26); B.geo(g, MAT.rubber, [wx, 0.31, z], [0, 0, Math.PI / 2]); } B.cyl(0.198, 0.198, 0.17, [wx, 0.31, z], TM.dark, [0, 0, Math.PI / 2], 22, false);
    for (let k = 0; k < 5; k++) { const q = k / 5 * 6.283; B.box([0.03, 0.18, 0.055], [wx + s * 0.085, 0.31 + Math.cos(q) * 0.1, z + Math.sin(q) * 0.1], MAT.rim, [q, 0, 0], false); } { const g = new THREE.TorusGeometry(0.192, 0.012, 6, 24); B.geo(g, MAT.rim, [wx + s * 0.092, 0.31, z], [0, Math.PI / 2, 0], false); } B.cyl(0.045, 0.045, 0.03, [wx + s * 0.092, 0.31, z], MAT.rim, [0, 0, Math.PI / 2], 12, false); }
  // eshik choklari, tutqichlar, ko'zgular
  for (const s of [-1, 1]) { for (const z of van ? [mid, a - 0.95] : [mid, mid + 0.98, mid - 0.88]) B.box([0.012, (bl - 0.36) * 0.86, 0.012], [s * (W * 0.992), (bl + 0.34) / 2, z], TM.dark, undefined, false); for (const z of [mid + 0.14, mid - 0.74]) if (!van || z > mid) B.box([0.035, 0.03, 0.15], [s * W, bl - 0.13, z], TM.dark, undefined, false); B.geo(new THREE.SphereGeometry(0.1, 10, 8).scale(0.9, 0.75, 0.6), col, [s * (W + 0.06), bl + 0.08, zf - (van ? 0.38 : 0.42)]); B.box([0.012, 0.05, len - 1.9], [s * (W + 0.002), 0.5, 0], TM.dark, undefined, false); }
  const fy = K[K.length - 1], ry = K[0], yL = van ? 0.72 : 0.6; for (const s of [-1, 1]) { B.geo(new THREE.SphereGeometry(0.13, 12, 8).scale(1.45, 0.62, 0.55), MAT.lamp, [s * fy[1] * 0.84, yL, a - 0.045], [0, s * 0.35, 0], false); B.geo(new THREE.SphereGeometry(0.12, 12, 8).scale(van ? 0.6 : 1.25, van ? 1.25 : 0.55, 0.4), TM.tail, [s * ry[1] * 0.84, van ? 0.78 : 0.70, -a + 0.0], [0, -s * 0.3, 0], false); }
  B.box([fy[1] * 1.05, 0.13, 0.05], [0, yL - 0.02, a + 0.02], TM.dark, undefined, false); for (let k = 0; k < 3; k++) B.box([fy[1] * 1.03, 0.012, 0.06], [0, yL - 0.06 + k * 0.04, a + 0.022], MAT.chrome, undefined, false);
  for (const s of [-1, 1]) { B.box([fy[1] * 1.7, 0.13, 0.12], [0, 0.43, s * (a + 0.0)], TM.dark, undefined, false); B.box([0.46, 0.105, 0.012], [0, s > 0 ? 0.44 : 0.56, s * (a + 0.066)], TM.trim, undefined, false); }
  B.box([W * 1.7, 0.1, len - 0.6], [0, 0.3, 0], TM.dark, undefined, false);
}
const CARC = [0xf2f2f0, 0xf2f2f0, 0x2b2e33, 0xb7bcc1, 0x9c1f1f, 0x26456f, 0x3e5b46].map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, metalness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 })).map(m => surf(m, { mode: 'paint', m: 2.2, k: 0.25, dirt: 0.45 }));

/* bo'sh yer uchastkalari — yo'l/uy qurish topshiriqlari (roads.js) */
export const LOTS = [{ id: 'L1', x: -78, z: 69, w: 16, d: 14, ry: Math.PI / 2 }, { id: 'L2', x: 58, z: 69, w: 14, d: 14, ry: -Math.PI / 2 }, { id: 'L3', x: -36, z: 100, w: 18, d: 11, ry: Math.PI }];
const lockBox = (x, z, w, d, m = 0.6) => land.each(x - w / 2 - m, x + w / 2 + m, z - d / 2 - m, z + d / 2 + m, k => { land.B[k] = Math.max(land.B[k], land.S0[k]); });
const colBox = (x, z, w, d) => { const r = Math.min(w, d) / 2 + 0.2, l = Math.max(w, d) / 2 - r * 0.8, n = Math.max(1, Math.ceil(l * 2 / (r * 1.3))); for (let i = 0; i <= n; i++) { const t = l > 0.1 ? -l + 2 * l * i / n : 0; buildingCols.push({ x: x + (w >= d ? t : 0), z: z + (w >= d ? 0 : t), r }); if (l <= 0.1) break; } };
const wallCols = (x, z, w, d) => { for (let t = -w / 2; t <= w / 2; t += 1.4) buildingCols.push({ x: x + t, z: z - d / 2, r: 0.55 }, { x: x + t, z: z + d / 2, r: 0.55 }); for (let t = -d / 2; t <= d / 2; t += 1.4) buildingCols.push({ x: x - w / 2, z: z + t, r: 0.55 }, { x: x + w / 2, z: z + t, r: 0.55 }); };

export let lampPts = [];
/** Kamera kirmasligi kerak bo'lgan baland binolar [x, z, eni, bo'yi, tepasi] */
export const TALL = [[-36, 63, 34, 11, 13.5], [-36, 79, 34, 11, 16.4], [17.5, 77, 34, 12, 9.6]];
const townTrees = [];
export function buildTown(addTree) {
  const B = new Batch(), at = (x, z, ry, fn) => { B.push(x, L, z, ry); fn(); B.pop(); };
  for (const k in TM) if (!/asph|line|curb|tile|glow|lamp/i.test(k)) (Array.isArray(TM[k]) ? TM[k] : [TM[k]]).forEach(m => m && m.isMeshStandardMaterial && seeThrough(m)); for (const m of [BRICK, ...WALLS]) if (m && m.isMeshStandardMaterial) seeThrough(m);
  buildStreets(B);
  let hi = 0; const plot = (x, z, ry, fw, fd, w = 11, d = 8) => {   // ry: old tomoni qaysi ko'chaga qarashi (0 → +z, π → −z, ±π/2 → ±x)
    const sw = Math.abs(Math.sin(ry)) > 0.5, W = sw ? fd : fw, D = sw ? fw : fd, i = hi++, wall = i % 5 === 3 ? BRICK : WALLS[i % WALLS.length];
    at(x, z, ry, () => { yardWall(B, fw, fd, GATES[i % 4], i % 2 ? WALLS[2] : BRICK); B.push(-fw / 2 + w / 2 + 0.9, 0, -fd / 2 + d / 2 + 1.1); house(B, { w, d, wall, roof: ROOFS[i % 5], hip: i % 3 === 1 }); B.pop();
      // hovlida: tapchan
      B.push(-fw / 2 + 2.6, 0, fd / 2 - 2.6); B.box([2.3, 0.12, 2], [0, 0.55, 0], TM.wood); for (const a of [-1, 1]) for (const b of [-0.85, 0.85]) B.box([0.12, 0.6, 0.12], [a, 0.3, b], TM.wood); B.box([2.3, 0.4, 0.07], [0, 0.85, -0.95], TM.teal); B.box([1.9, 0.07, 1.6], [0, 0.64, 0.05], TM.red); B.pop(); });
    lockBox(x, z, W, D, 0.5); wallCols(x, z, W, D); const c = Math.cos(ry), s = Math.sin(ry), loc = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const [hx, hz] = loc(-fw / 2 + w / 2 + 0.9, -fd / 2 + d / 2 + 1.1); colBox(hx, hz, sw ? d : w, sw ? w : d);
    townTrees.push([...loc(fw / 2 - 2, -fd / 2 + 2.2), 0.75], [...loc(-fw / 2 + 6, fd / 2 - 2.2), 0.65]);
  };
  // 1-kvartal: hovli-uylar (katta yo'l va A ko'cha oralig'i)
  plot(-46.5, 37.2, 0, 17, 15.5); plot(-27.5, 37.2, 0, 17, 15.5); plot(-46.5, 19.5, Math.PI, 17, 15.5); plot(-27.5, 21, Math.PI, 17, 15);
  // 2-kvartal: do'kon va maydoncha
  // 3-kvartal: ko'p qavatli uylar
  at(-36, 63, Math.PI, () => flats(B, 34, 4, TM.teal)); lockBox(-36, 63, 34, 11, 1.5); colBox(-36, 63, 34, 11);
  at(-36, 79, 0, () => flats(B, 34, 5, TM.yellow)); lockBox(-36, 79, 34, 11, 1.5); colBox(-36, 79, 34, 11);
  // 4-kvartal: maktab
  at(17.5, 77, Math.PI, () => {
    B.box([34, 0.7, 10.4], [0, 0.35, 0], TM.plinth); B.box([34, 6.6, 10], [0, 4, 0], WALLS[1]); B.box([34.6, 0.5, 10.6], [0, 7.5, 0], TM.trim); B.hip(34, 10, 1.8, 7.7, ROOFS[3], 0.3);
    for (const s of [1, -1]) { B.push(0, 0, s * 5, s > 0 ? 0 : Math.PI); for (let i = 0; i < 9; i++) for (let f = 0; f < 2; f++) { const x = -14.6 + i * 3.65; if (s > 0 && i === 4) continue; windowOn(B, x, 2.4 + f * 3.2, 0, 2.3, 1.8); } B.pop(); }
    B.box([6, 7.4, 1.6], [0, 4.0, 5.6], WALLS[2]); B.box([2.6, 2.8, 0.2], [0, 2.1, 6.45], TM.win, undefined, false); B.box([6.4, 0.25, 3], [0, 3.7, 7], TM.trim); for (const s of [-2.8, 2.8]) B.cyl(0.18, 0.18, 3.6, [s, 1.8, 8.2], TM.trim); B.box([6.4, 0.5, 4.4], [0, 0.2, 7.4], TM.concrete); });
  signOn('MAKTAB', '#1f5fa8', 5, 1.1, 17.5, L + 5.6, 77 - 6.55, Math.PI); lockBox(17.5, 77, 34, 14, 1); colBox(17.5, 77, 34, 12);
  // sport maydonchasi
  B.box([22, 0.06, 11], [17.5, L + 0.02, 62], TM.sandlot, undefined, false); lockBox(17.5, 62, 22, 11, 0.3);
  for (const s of [-1, 1]) { const x = 17.5 + s * 10; for (const z of [-1.8, 1.8]) B.cyl(0.05, 0.05, 2.2, [x, L + 1.1, 62 + z], TM.trim); B.cyl(0.05, 0.05, 3.6, [x, L + 2.2, 62], TM.trim, [Math.PI / 2, 0, 0]); buildingCols.push({ x, z: 60.2, r: 0.2 }, { x, z: 63.8, r: 0.2 }); }
  // do'kon, choyxona (A ko'chaga qaragan)
  at(4, 38.8, 0, () => { B.box([15, 4.2, 8], [0, 2.1, 0], WALLS[5]); B.box([15.5, 0.7, 8.5], [0, 4.4, 0], TM.dark); for (const x of [-5, -1.8, 5]) { B.box([2.7, 2.5, 0.1], [x, 1.7, 4.02], TM.trim); B.box([2.5, 2.3, 0.08], [x, 1.7, 4.05], TM.win, undefined, false); } B.box([1.8, 2.5, 0.1], [1.7, 1.3, 4.04], TM.win); B.box([15, 0.12, 1.8], [0, 3.3, 4.9], TM.red, [0.15, 0, 0]); B.box([15, 0.16, 2.2], [0, 0.02, 5], TM.tile);
    for (let i = 0; i < 4; i++) { B.box([0.9, 0.5, 0.6], [-6 + i * 1.1, 0.35, 4.7], TM.wood); for (let k = 0; k < 5; k++) B.geo(new THREE.IcosahedronGeometry(0.13, 0), [TM.red, TM.yellow, TM.greenG, TM.red][i], [-6.3 + i * 1.1 + (k % 3) * 0.28, 0.68, 4.6 + (k >> 1) * 0.12]); } });
  signOn("DO'KON", '#b8322a', 5, 1, 4, L + 4.45, 38.8 + 4.35, 0); lockBox(4, 38.8, 15, 11); colBox(4, 38.8, 15, 8);
  at(26, 38.8, 0, () => { B.box([14, 0.4, 9], [0, 0.2, 0], TM.plinth); B.box([14, 3, 4.4], [0, 1.9, -2.2], BRICK); for (const x of [-6.7, -3.35, 0, 3.35, 6.7]) { B.cyl(0.12, 0.16, 3, [x, 1.9, 4.1], TM.wood, undefined, 8); B.box([0.4, 0.2, 0.4], [x, 3.35, 4.1], TM.wood); } B.hip(14, 9, 2.4, 3.55, ROOFS[1], 0.7); for (const x of [-5, 5]) windowOn(B, x, 2, 0.02, 1.8, 1.4); B.box([1.2, 2.2, 0.1], [0, 1.5, 0.03], TM.door);
    for (const x of [-4.4, 0, 4.4]) { B.box([2.4, 0.12, 2], [x, 0.95, 2.4], TM.wood); B.box([2, 0.06, 1.7], [x, 1.03, 2.4], TM.red); B.box([0.9, 0.3, 0.6], [x, 1.2, 2.4], TM.wood); } });
  signOn('CHOYXONA', '#1d6b4a', 5, 0.9, 26, L + 3.2, 38.8 + 4.9, 0); lockBox(26, 38.8, 14, 9); colBox(26, 38.8, 14, 9);
  // B ko'cha janubi, E sharqi, W g'arbi
  plot(2, 100, Math.PI, 15, 12.5, 9.5, 6.4); plot(18.5, 100, Math.PI, 17, 12.5, 11, 6.4); plot(36, 100, Math.PI, 17, 12.5, 11, 6.4); plot(-58, 100, Math.PI, 17, 12.5, 11, 6.4);
  plot(58, 48, -Math.PI / 2, 16, 15); plot(-76.5, 45, Math.PI / 2, 16, 15); plot(-76.5, 27, Math.PI / 2, 16, 15);
  // suv minorasi
  at(-80, 89, 0, () => { for (const a of [0, 1, 2, 3]) { const c = Math.cos(a * 1.571 + 0.785), s = Math.sin(a * 1.571 + 0.785); B.cyl(0.12, 0.16, 13, [c * 2.1, 6.5, s * 2.1], TM.steel, [s * -0.06, 0, c * 0.06], 8); } for (const y of [3, 7, 11]) for (let a = 0; a < 4; a++) { const t = a * 1.571; B.box([3.2, 0.08, 0.08], [Math.sin(t) * 1.6, y, Math.cos(t) * 1.6], TM.steel, [0, t, 0]); } B.cyl(2.7, 2.7, 3.8, [0, 14.8, 0], TM.blue, undefined, 24); B.cyl(0.2, 2.85, 1.3, [0, 17.3, 0], TM.dark, undefined, 24); B.cyl(0.18, 0.18, 13, [0, 6.5, 0], TM.steel, undefined, 8); }); lockBox(-80, 89, 5, 5); colBox(-80, 89, 5, 5);
  // avtobus bekati va skameykalar
  const bus = (x, z, ry) => { at(x, z, ry, () => { B.box([4.4, 0.1, 1.7], [0, 2.5, 0], TM.teal); for (const s of [-2, 2]) { B.box([0.02, 2.0, 1.4], [s, 1.35, -0.05], SHG, undefined, false); for (const z of [-0.75, 0.62]) B.box([0.07, 2.5, 0.07], [s, 1.25, z], TM.teal); } B.box([4, 1.9, 0.02], [0, 1.4, -0.75], SHG, undefined, false); for (const y of [0.42, 2.36]) B.box([4, 0.06, 0.06], [0, y, -0.75], TM.teal); B.box([3, 0.08, 0.45], [0, 0.55, -0.4], TM.wood); for (const s of [-1.3, 1.3]) B.box([0.08, 0.5, 0.4], [s, 0.27, -0.4], TM.steel); }); buildingCols.push({ x: x - 1.4, z, r: 0.8 }, { x: x + 1.4, z, r: 0.8 }); };
  bus(-20, 46.1, 0); bus(30, 54.6, Math.PI);
  // ko'cha chiroqlari
  const poles = []; for (const s of STREETS) { const pts = dense(s.p[0], s.p[1], 21); pts.forEach(([x, z], i) => { const vert = s.p[0][0] === s.p[1][0], sd = i % 2 ? 1 : -1, px = vert ? x + sd * (s.w / 2 + 1.7) : x, pz = vert ? z : z + sd * (s.w / 2 + 1.7); if (crossing(px, pz, s, 1.2) || (!vert && i === 0) || pz < roadZ(px) + 8) return; poles.push([px, pz, vert ? -sd * Math.PI / 2 : sd > 0 ? Math.PI : 0]); }); }
  // uchastka oldiga tushgan chiroq chetga suriladi — texnika bemalol kirsin
  for (const p of poles) for (const l of LOTS) if (Math.abs(p[0] - l.x) < l.w / 2 + 5 && Math.abs(p[1] - l.z) < l.d / 2 + 5) {
    if (Math.abs(Math.sin(l.ry)) > 0.5) { if (Math.abs(p[1] - l.z) < l.d / 2 + 1.5) p[1] = l.z + (p[1] < l.z ? -1 : 1) * (l.d / 2 + 2.2); }
    else if (Math.abs(p[0] - l.x) < l.w / 2 + 1.5) p[0] = l.x + (p[0] < l.x ? -1 : 1) * (l.w / 2 + 2.2);
  }
  for (const [x, z, ry] of poles) { at(x, z, ry, () => { B.cyl(0.06, 0.1, 6.6, [0, 3.3, 0], TM.steel, undefined, 8); B.cyl(0.04, 0.04, 1.9, [0, 6.6, 0.85], TM.steel, [Math.PI / 2 - 0.12, 0, 0], 6); B.box([0.3, 0.1, 0.75], [0, 6.72, 1.95], TM.dark); B.box([0.22, 0.03, 0.6], [0, 6.66, 1.95], TM.lamp, undefined, false); }); buildingCols.push({ x, z, r: 0.18 }); lampPts.push([x + Math.sin(ry) * 1.95, L + 6.5, z + Math.cos(ry) * 1.95]); }
  // yo'l belgilari
  const sgn = (x, z, ry, tex) => { at(x, z, ry, () => B.cyl(0.04, 0.04, 2.7, [0, 1.35, 0], TM.steel, undefined, 6)); const m = new THREE.Mesh(new THREE.CircleGeometry(0.38, 24), tex); m.position.set(x + Math.sin(ry) * 0.06, L + 2.5, z + Math.cos(ry) * 0.06); m.rotation.y = ry; scene.add(m); };
  const lim = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: canvasTex(128, 128, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#d32f2f'; c.lineWidth = 16; c.beginPath(); c.arc(64, 64, 54, 0, 7); c.stroke(); c.fillStyle = '#111'; c.font = 'bold 60px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('40', 64, 68); }, false) });
  sgn(-100, roadZ(-100) + 7.4, -Math.PI / 2, lim); sgn(74, roadZ(74) - 7.4, Math.PI / 2, lim);
  const nm = (x, z, ry) => { const g = signOn('SHAHARCHA', '#1f5fa8', 4.2, 1.3, x, groundH(x, z) + 2.5, z, ry); void g; B.push(x, groundH(x, z), z, ry); for (const s of [-1.6, 1.6]) B.cyl(0.06, 0.06, 2.4, [s, 1.2, -0.1], TM.steel, undefined, 6); B.pop(); };
  nm(-96, roadZ(-96) + 9, -Math.PI / 2); nm(70, roadZ(70) - 9, Math.PI / 2);
  // turgan mashinalar
  [[-24, 46.9, 1.57, 0], [-40, 53.1, -1.57, 2], [10, 46.9, 1.57, 1], [22, 46.9, 1.57, 0], [2, 84.9, 1.57, 0], [27, 91.2, -1.57, 1], [-28, 71, 1.57, 0], [-44, 71, 1.57, 1], [-52, 71, 1.57, 2]].forEach(([x, z, ry, t], i) => { at(x, z, ry, () => carGeo(B, CARC[(i * 3 + 1) % CARC.length], t)); buildingCols.push({ x: x - 1, z, r: 0.95 }, { x: x + 1, z, r: 0.95 }); });
  B.box([44, 0.05, 4.4], [-36, L + 0.015, 71], TM.asph, undefined, false);
  // daraxtlar: ko'cha bo'ylab
  for (let x = -54; x < 40; x += 9.5) for (const z of [57.3]) if (Math.abs(x + 9) > 7) townTrees.push([x, z, 0.7]);
  for (const [x, z] of [[-6, 28], [3, 27], [12, 30], [22, 31], [33, 34], [-2, 60], [-2, 70], [36, 58], [36, 68], [8, 87.5 - 5], [28, 82.6]]) if (z > roadZ(x) + 9) townTrees.push([x, z, 0.85]);
  for (const [x, z, s] of townTrees) { land.lock(x, z, 0.8); addTree(x, z, s); }
  dress(B, at, poles);
  const ms = B.flush(); for (const m of ms) if (m.material === TM.line || m.material === TM.tile) m.castShadow = false;
  // chiroq yog'dusi (tunda)
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(lampPts.flat(), 3)); glow = new THREE.Points(gp, new THREE.PointsMaterial({ map: T.soft, color: 0xffd890, size: 3.4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(glow);
  for (let i = 0; i < (Q.grass >= 10000 ? 3 : 1); i++) { const l = new THREE.PointLight(0xffd59a, 0, 24, 1.6); scene.add(l); nightL.push(l); }
  buildCars();
}
let glow = null; const nightL = [];

/* ---------- Mayda detallar: svetofor, lyuklar, simlar, o'yin maydonchasi, favvora, e'lon taxtalari ---------- */
let AMB = null, jets = null, swing = [], dT = 0;
function dress(B, at, poles) {
  AMB = new THREE.MeshStandardMaterial({ color: 0xffa726, emissive: 0xff9100, emissiveIntensity: 1 }); AMB.userData.noSnow = true; const off = [S({ color: 0x401010, roughness: 0.3 }), S({ color: 0x0f3a18, roughness: 0.3 })];
  // miltillovchi svetoforlar — chorrahalarda
  for (const [cx, cz] of [[-9, 50], [44, 50], [-62, 50]]) for (const [sx, sz, ry] of [[-1, 1, Math.PI], [1, -1, 0], [1, 1, Math.PI / 2], [-1, -1, -Math.PI / 2]]) { const x = cx + sx * 5.3, z = cz + sz * 5.3; at(x, z, ry, () => { B.cyl(0.06, 0.08, 3.4, [0, 1.7, 0], TM.steel, undefined, 8); B.box([0.36, 1.0, 0.26], [0, 3.5, 0.08], TM.dark); [off[0], AMB, off[1]].forEach((m, i) => { B.cyl(0.11, 0.11, 0.03, [0, 3.82 - i * 0.31, 0.22], m, [Math.PI / 2, 0, 0], 16, false); B.box([0.28, 0.02, 0.16], [0, 3.95 - i * 0.31, 0.28], TM.dark, undefined, false); }); }); buildingCols.push({ x, z, r: 0.12 }); }
  // lyuklar va yomg'ir panjaralari
  for (const s of STREETS) { const [a, b] = s.p, l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; for (let t = 11; t < l - 6; t += 23) { const x = a[0] + dx * t, z = a[1] + dz * t, k = (t / 23 | 0) % 2 ? 1.4 : -1.4, h = groundH(x, z); if (Math.abs(h - L) > 0.3) continue; B.cyl(0.36, 0.36, 0.02, [x + dz * k, L + 0.045, z - dx * k], TM.dark, undefined, 22, false); B.cyl(0.42, 0.42, 0.015, [x + dz * k, L + 0.042, z - dx * k], TM.plinth, undefined, 22, false); for (const q of [-1, 1]) for (let i = 0; i < 5; i++) B.box(dx ? [0.06, 0.02, 0.4] : [0.4, 0.02, 0.06], [x + dx * (7 + i * 0.11) + dz * q * (s.w / 2 - 0.3), L + 0.05, z + dz * (7 + i * 0.11) - dx * q * (s.w / 2 - 0.3)], TM.dark, undefined, false); } }
  // chiroqlar orasidagi havo simlari
  const P = []; for (let i = 0; i < poles.length - 1; i++) for (let j = i + 1; j < poles.length; j++) { const a = poles[i], b = poles[j], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 34 && d > 8 && Math.abs(a[2] - b[2]) < 0.1 && (Math.abs(a[0] - b[0]) < 1 || Math.abs(a[1] - b[1]) < 1)) for (const o of [0, 0.18]) for (let k = 0; k < 10; k++) for (const t of [k / 10, (k + 1) / 10]) P.push(lerp(a[0], b[0], t) + o, L + 6.35 - d * 0.1 * t * (1 - t) - o, lerp(a[1], b[1], t)); }
  if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1b1d20 }))); }
  // o'yin maydonchasi (ko'p qavatli uylar yonida)
  const bench = (x, z, ry) => at(x, z, ry, () => { for (let i = 0; i < 3; i++) B.box([1.7, 0.05, 0.12], [0, 0.46, -0.14 + i * 0.15], TM.wood); for (let i = 0; i < 2; i++) B.box([1.7, 0.11, 0.04], [0, 0.66 + i * 0.17, -0.25], TM.wood, [-0.15, 0, 0]); for (const s of [-0.68, 0.68]) { B.box([0.06, 0.46, 0.42], [s, 0.23, 0], TM.dark); B.box([0.06, 0.5, 0.05], [s, 0.68, -0.27], TM.dark, [-0.15, 0, 0]); } }), bin = (x, z) => { B.cyl(0.2, 0.16, 0.55, [x, L + 0.45, z], TM.greenG, undefined, 12); B.cyl(0.215, 0.215, 0.05, [x, L + 0.74, z], TM.dark, undefined, 12); };
  for (const [x, z, r] of [[-30, 55.2, Math.PI], [-46, 55.2, Math.PI], [12, 54.9, Math.PI], [24, 54.9, Math.PI], [-1, 45, 0], [13.5, 45, 0]]) { bench(x, z, r); bin(x + 1.3, z); }
  // chiqindi qutilari
  for (let i = 0; i < 3; i++) at(-15.5, 69.4 + i * 1.6, Math.PI / 2, () => { B.box([1.3, 1.0, 0.95], [0, 0.72, 0], [TM.greenG, TM.blue, TM.yellow][i]); B.box([1.36, 0.1, 1.0], [0, 1.27, 0], TM.dark, [0.06, 0, 0]); for (const a of [-0.5, 0.5]) for (const b of [-0.35, 0.35]) B.cyl(0.09, 0.09, 0.05, [a, 0.1, b], TM.dark, [0, 0, Math.PI / 2], 8); }); lockBox(-15.5, 71, 1.4, 5); buildingCols.push({ x: -15.5, z: 69.6, r: 0.8 }, { x: -15.5, z: 71.2, r: 0.8 }, { x: -15.5, z: 72.6, r: 0.8 });
  park(B, at, bench, bin);
  // e'lon taxtalari (katta yo'l bo'yida)
  const ad = (x, z, ry, l1, l2, c1, c2, pic) => { const y = groundH(x, z), t = canvasTex(768, 384, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, c1); g.addColorStop(1, c2); c.fillStyle = g; c.fillRect(0, 0, w, h); pic(c, w, h); c.fillStyle = '#fff'; c.font = '800 84px Bahnschrift, system-ui'; c.fillText(l1, 40, 140); c.font = '600 46px Bahnschrift, system-ui'; c.fillText(l2, 42, 220); }, false); B.push(x, y, z, ry); for (const s of [-2.2, 2.2]) B.cyl(0.11, 0.14, 4.2, [s, 2.1, -0.15], TM.steel, undefined, 8); B.box([6.4, 3.3, 0.2], [0, 5.4, -0.08], TM.dark); for (const s of [-1.6, 1.6]) { B.cyl(0.03, 0.03, 1, [s, 3.6, 0.45], TM.steel, [Math.PI / 2, 0, 0], 5, false); B.box([0.4, 0.12, 0.2], [s, 3.65, 0.95], TM.dark, undefined, false); } B.pop(); const m = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 3.05), S({ map: t, roughness: 0.6 })); m.position.set(x + Math.sin(ry) * 0.04, y + 5.4, z + Math.cos(ry) * 0.04); m.rotation.y = ry; scene.add(m); for (const s of [-2.2, 2.2]) buildingCols.push({ x: x + Math.cos(ry) * s, z: z - Math.sin(ry) * s, r: 0.2 }); };
  ad(-90, roadZ(-90) + 11.5, Math.PI - 0.2, 'ISSIQ NON', "Tandirdan yangi uzilgan", '#8a3b12', '#e0912f', (c, w, h) => { for (let i = 0; i < 3; i++) { const x = w - 150 - i * 90, y = h - 90 - (i % 2) * 40; c.fillStyle = '#d99a4e'; c.beginPath(); c.arc(x, y, 78, 0, 7); c.fill(); c.fillStyle = '#b97830'; c.beginPath(); c.arc(x, y, 46, 0, 7); c.fill(); c.fillStyle = '#f7e4bd'; for (let k = 0; k < 14; k++) c.fillRect(x + Math.cos(k * 2.4) * k * 3 - 2, y + Math.sin(k * 2.4) * k * 3 - 2, 5, 5); } });
  ad(56, roadZ(56) + 11.5, Math.PI + 0.35, 'QUM · SHAG\'AL', "Karyerdan to'g'ri hovlingizga", '#123a4d', '#2d8a94', (c, w, h) => { c.fillStyle = '#e2b66a'; c.beginPath(); c.moveTo(330, h); c.quadraticCurveTo(560, 110, w, h); c.fill(); c.fillStyle = '#c4954c'; c.beginPath(); c.moveTo(520, h); c.quadraticCurveTo(620, 170, w, h); c.fill(); });
}
/** Istirohat bog'i: favvora, arg'imchoq, sirpanchiq, gulzorlar */
const PARK = { x: 56, z: 92 };
function park(B, at, bench, bin) {
  const { x, z } = PARK; if (LOTS.some(l => Math.abs(l.x - x) < l.w / 2 + 9 && Math.abs(l.z - z) < l.d / 2 + 11)) return; lockBox(x, z, 17, 24, 0.5);
  B.box([16, 0.06, 2.4], [x, L + 0.03, z], TM.tile, undefined, false); B.box([2.4, 0.06, 23], [x, L + 0.032, z], TM.tile, undefined, false); B.cyl(4.6, 4.6, 0.07, [x, L + 0.035, z], TM.tile, undefined, 32, false);
  B.geo(new THREE.TorusGeometry(2.6, 0.2, 8, 36), TM.curb, [x, L + 0.42, z], [Math.PI / 2, 0, 0]); B.cyl(2.7, 2.8, 0.42, [x, L + 0.2, z], TM.curb, undefined, 36); B.cyl(0.35, 0.5, 1.1, [x, L + 0.7, z], TM.curb, undefined, 14); B.cyl(0.95, 0.3, 0.25, [x, L + 1.3, z], TM.curb, undefined, 24);
  const w = new THREE.Mesh(new THREE.CircleGeometry(2.45, 36), new THREE.MeshStandardMaterial({ color: 0x1b4a50, roughness: 0.05, metalness: 0.1, envMapIntensity: 0.7 })); w.material.userData.noSnow = true; w.rotation.x = -Math.PI / 2; w.position.set(x, L + 0.48, z); scene.add(w); jets = { x, z, y: L + 1.45 }; colBox(x, z, 4, 4);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { bench(x + sx * 4.3, z + sz * 3.4, sx > 0 ? -Math.PI / 2 : Math.PI / 2); for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 1.3, X = x + sx * 5.2 + Math.cos(a) * r, Z = z + sz * 6.8 + Math.sin(a) * r; B.cyl(0.01, 0.015, 0.3, [X, L + 0.2, Z], TM.greenG, undefined, 4, false); B.geo(new THREE.IcosahedronGeometry(0.09, 0), [TM.red, TM.yellow, TM.trim][i % 3], [X, L + 0.38, Z], undefined, false); } B.geo(new THREE.TorusGeometry(1.45, 0.09, 6, 24), TM.curb, [x + sx * 5.2, L + 0.08, z + sz * 6.8], [Math.PI / 2, 0, 0]); } bin(x + 1.9, z + 5.2); bin(x - 1.9, z - 5.2);
  // sirpanchiq
  at(x - 4.8, z + 9.8, 0, () => { for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) B.cyl(0.05, 0.05, 2.8, [a, 1.4, b], TM.blue, undefined, 8); B.box([1.1, 0.08, 1.1], [0, 1.5, 0], TM.yellow); B.gable(1.3, 1.3, 0.6, 2.75, TM.red, TM.yellow, 0.1); B.box([0.8, 0.05, 2.9], [0, 0.82, 1.75], TM.steel, [0.52, 0, 0]); for (const s of [-0.42, 0.42]) B.box([0.05, 0.25, 2.9], [s, 0.92, 1.75], TM.red, [0.52, 0, 0]); for (let i = 0; i < 5; i++) B.box([0.8, 0.05, 0.08], [0, 0.25 + i * 0.28, -0.95 + i * 0.09], TM.steel); for (const s of [-0.4, 0.4]) B.box([0.05, 1.7, 0.05], [s, 0.8, -0.78], TM.steel, [0.3, 0, 0]); }); colBox(x - 4.8, z + 9.8, 1.2, 1.2);
  // arg'imchoq — shamolda sekin tebranadi
  at(x + 4.8, z + 10, 0, () => { for (const s of [-1.5, 1.5]) for (const q of [-1, 1]) B.cyl(0.05, 0.05, 2.7, [s, 1.25, q * 0.5], TM.red, [q * 0.39, 0, 0], 8); B.cyl(0.05, 0.05, 3.2, [0, 2.48, 0], TM.red, [0, 0, Math.PI / 2], 8); }); for (const s of [-0.65, 0.65]) { const b = new Batch(); for (const q of [-0.22, 0.22]) b.cyl(0.012, 0.012, 1.9, [q, -0.95, 0], TM.steel, undefined, 5, false); b.box([0.5, 0.05, 0.22], [0, -1.9, 0], TM.wood); const g = new THREE.Group(); b.flush(g); g.position.set(x + 4.8 + s, L + 2.46, z + 10); scene.add(g); swing.push(g); } buildingCols.push({ x: x + 3.3, z: z + 10, r: 0.4 }, { x: x + 6.3, z: z + 10, r: 0.4 });
}
function dressTick(dt) {
  dT += dt; swing.forEach((g, i) => { g.rotation.x = 0.16 * Math.sin(dT * 2.2 + i * 1.7) * (0.4 + 0.6 * Math.sin(dT * 0.31 + i) ** 2); });
  if (jets && Math.hypot(camera.position.x - jets.x, camera.position.z - jets.z) < 90 && land.G < 0.05) for (let i = 0; i < 5; i++) { const a = R() * 6.283, c = i < 2, v = c ? 0.25 : 1.15; emit(jets.x + Math.cos(a) * (c ? 0 : 0.8), jets.y + (c ? 0 : -0.1), jets.z + Math.sin(a) * (c ? 0 : 0.8), Math.cos(a) * v, c ? 4.6 : 1.6, Math.sin(a) * v, COL.splash, c ? 1.15 : 0.75, 1); }
}

/* ---------- Harakatdagi mashinalar ---------- */
const cars = [];
function loopPath(pts) {   // burchaklari yumaloq yopiq marshrut, o'ng tomondan yurish
  const n = pts.length, raw = []; for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(4.5, la / 2.1, lc / 2.1), p = [b[0] + (a[0] - b[0]) / la * r, b[1] + (a[1] - b[1]) / la * r], q = [b[0] + (c[0] - b[0]) / lc * r, b[1] + (c[1] - b[1]) / lc * r]; for (let t = 0; t <= 1.001; t += 0.2) raw.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]); }
  const off = raw.map((p, i) => { const a = raw[(i + raw.length - 1) % raw.length], b = raw[(i + 1) % raw.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * 1.75, p[1] + (b[0] - a[0]) / l * 1.75]; });
  const S = [0]; for (let i = 1; i <= off.length; i++) S.push(S[i - 1] + Math.hypot(off[i % off.length][0] - off[i - 1][0], off[i % off.length][1] - off[i - 1][1])); return { p: off, S, L: S[off.length] };
}
const posOn = (P, s, o) => { s = ((s % P.L) + P.L) % P.L; let a = 0, b = P.S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (P.S[m] <= s) a = m; else b = m; } const t = (s - P.S[a]) / (P.S[a + 1] - P.S[a] || 1), p = P.p[a], q = P.p[(a + 1) % P.p.length]; o[0] = lerp(p[0], q[0], t); o[1] = lerp(p[1], q[1], t); return o; };
function buildCars() {
  const mainSeg = (x0, x1) => { const o = []; const n = Math.round(Math.abs(x1 - x0) / 6); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); o.push([x, roadZ(x)]); } return o; };
  const routes = [loopPath([[-62, 50], [-9, 50], ...mainSeg(-9, -62)]), loopPath([[-9, 50], ...mainSeg(-9, 44), [44, 50]]), loopPath([[-9, 88], [44, 88], [44, 50], [-9, 50]])];
  const defs = [[0, 0, 0], [0, 80, 1], [1, 20, 2], [1, 90, 0], [2, 10, 1], [2, 100, 2]];
  defs.forEach(([r, s, t], i) => { const b = new Batch(), g = new THREE.Group(); carGeo(b, CARC[(i * 2) % CARC.length], t); b.flush(g); scene.add(g); cars.push({ g, P: routes[r], s, v: 0, need: r === 2 ? 'R1' : null, vmax: 6 + R() * 2.5 }); });
}
const pa = [0, 0], pb = [0, 0];
export function updateTown(dt, vehicles, opened, night, cam, horn) {
  for (const c of cars) {
    const on = !c.need || opened[c.need]; c.g.visible = on; if (!on) continue;
    posOn(c.P, c.s, pa); posOn(c.P, c.s + 2, pb); let tgt = c.vmax; const dx = pb[0] - pa[0], dz = pb[1] - pa[1], l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l;
    posOn(c.P, c.s + 7, pb); const turn = Math.abs((pb[0] - pa[0]) * fz - (pb[1] - pa[1]) * fx); if (turn > 1.2) tgt *= 0.5;
    const see = (x, z, r) => { const ax = x - pa[0], az = z - pa[1], f = ax * fx + az * fz, s = Math.abs(ax * fz - az * fx); if (f > 0 && f < 9 + r && s < 1.6 + r) tgt = Math.min(tgt, Math.max(0, (f - r - 3.2) * 1.3)); };
    for (const v of vehicles) if (Math.abs(v.x - pa[0]) < 22 && Math.abs(v.z - pa[1]) < 22) { const vx = Math.sin(v.yaw), vz = Math.cos(v.yaw); for (const q of v.circles) see(v.x + vx * q.z, v.z + vz * q.z, q.r); }
    for (const o of cars) if (o !== c && o.g.visible) see(o.g.position.x, o.g.position.z, 1);
    if (land.height(pa[0] + fx * 4, pa[1] + fz * 4) - land.ground(pa[0] + fx * 4, pa[1] + fz * 4) > 0.35) tgt = 0;   // yo'lda tuproq uyumi
    c.v += clamp(tgt - c.v, -9 * dt, 2.2 * dt); c.s += c.v * dt; c.wait = c.v < 0.2 ? (c.wait || 0) + dt : 0;
    if (c.wait > 5 && Math.hypot(cam.x - pa[0], cam.z - pa[1]) < 30) { c.wait = -8; horn && horn(); }
    const y = terrainH(pa[0], pa[1]) + 0.03; c.g.position.set(pa[0], y, pa[1]); c.g.rotation.y = Math.atan2(fx, fz); c.x = pa[0]; c.z = pa[1];
  }
  const k = clamp(night, 0, 1); TM.win.emissiveIntensity = k * 0.55; for (const m of WINV) m.emissiveIntensity = k * 2.2 * m.userData.lit; if (AMB) AMB.emissiveIntensity = (performance.now() % 1400) < 700 ? 2.2 : 0.05; dressTick(dt); TM.lamp.emissiveIntensity = 0.1 + k * 3; if (glow) { glow.material.opacity = k * 0.75; glow.visible = k > 0.02; }
  if (nightL.length) { if (k > 0.02) { const s = lampPts.map(p => [Math.hypot(p[0] - cam.x, p[2] - cam.z), p]).sort((a, b) => a[0] - b[0]); nightL.forEach((l, i) => { l.position.set(...s[i][1]); l.intensity = 90 * k; }); } else for (const l of nightL) l.intensity = 0; }
}
/** Mashinalar bilan to'qnashuv doiralari */
export function carCols(cb) { for (const c of cars) if (c.g.visible && c.x !== undefined) { const s = Math.sin(c.g.rotation.y), k = Math.cos(c.g.rotation.y); cb(c.x + s, c.z + k, 0.95); cb(c.x - s, c.z - k, 0.95); } }
/** Tekislangan uchastkada yangi uy (o'sib chiqish animatsiyasi bilan) */
export function raiseHouse(lot, instant) {
  const b = new Batch(), g = new THREE.Group(), i = LOTS.indexOf(lot), w = Math.min(lot.w - 3, 11), d = Math.min(lot.d - 4, 7); house(b, { w, d, wall: [WALLS[4], BRICK, WALLS[1]][i], roof: ROOFS[[1, 0, 3][i]], hip: i === 1 }); b.flush(g);
  const y = land.height(lot.x, lot.z); g.position.set(lot.x, y, lot.z); g.rotation.y = lot.ry; scene.add(g); const sw = Math.abs(Math.sin(lot.ry)) > 0.5; colBox(lot.x, lot.z, sw ? d : w, sw ? w : d);
  land.each(lot.x - (sw ? d : w) / 2 - 1, lot.x + (sw ? d : w) / 2 + 1, lot.z - (sw ? w : d) / 2 - 1, lot.z + (sw ? w : d) / 2 + 1, k => { land.B[k] = Math.max(land.B[k], land.H[k] - 0.02); });
  if (!instant) { g.scale.y = 0.01; rising.push(g); }
}
const rising = [];
export function updateRising(dt) { for (let i = rising.length - 1; i >= 0; i--) { const g = rising[i]; g.scale.y = Math.min(1, g.scale.y + dt * 0.4); if (g.scale.y >= 1) rising.splice(i, 1); } return rising.length ? rising[0] : null; }
void V; void Qn; void G; void SITE;
