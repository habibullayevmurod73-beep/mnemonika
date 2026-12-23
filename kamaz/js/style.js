/* Ko'rinish uslubi: "rasm" — iliq bo'yoqli, qirrali (rasmdagidek) tabiat; "real" — surat teksturali tabiat. Sozlamalar → Grafika.
   Bu yerda qirrali daraxt, buta va tosh shakllari yasaladi. Hammasi shu yerda hisoblanadi, tashqi model yo'q. */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THREE, mulberry, lerp, clamp } from './core.js';
import { SET } from './settings.js';
export const STY = SET.look !== 'real';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Uchburchaklar ro'yxatidan qirrali (har yuzi alohida normalli) shakl. t: [a, b, c, yorqinlik] */
function facets(T) {
  const p = [], n = [], c = [], u = [], e1 = V(0, 0, 0), e2 = V(0, 0, 0);
  for (const [a, b, d, k] of T) { e1.subVectors(b, a); e2.subVectors(d, a).cross(e1).negate(); if (e2.lengthSq() < 1e-10) continue; e2.normalize(); for (const q of [a, b, d]) { p.push(q.x, q.y, q.z); n.push(e2.x, e2.y, e2.z); c.push(k, k, k); u.push(0.5, 0.5); } }
  const g = new THREE.BufferGeometry(), F = (a, m) => new THREE.Float32BufferAttribute(a, m); g.setAttribute('position', F(p, 3)); g.setAttribute('normal', F(n, 3)); g.setAttribute('uv', F(u, 2)); g.setAttribute('color', F(c, 3)); g.setIndex([...Array(p.length / 3).keys()]); return g;
}
/** Archa: ustma-ust etaklar, chetlari tishli va pastga osilgan */
export function pineLP(tiers = 7, sides = 9, seed = 5) {
  const r = mulberry(seed), T = [];
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), R = lerp(2.15, 0.62, t ** 0.92), y = lerp(1.25, 6.35, t), H = lerp(2.05, 1.55, t), a0 = r() * 6.28, top = V((r() - 0.5) * 0.06, y + H, (r() - 0.5) * 0.06), out = [], mid = [], n = sides * 2;
    for (let j = 0; j < n; j++) { const a = a0 + j / n * 6.2832, tip = j % 2 === 0, q = R * (tip ? 1 + (r() - 0.5) * 0.16 : 0.74 + r() * 0.08); out.push(V(Math.sin(a) * q, y - (tip ? 0.2 + r() * 0.16 : -0.06), Math.cos(a) * q)); mid.push(V(Math.sin(a) * R * 0.46, y + H * 0.43, Math.cos(a) * R * 0.46)); }
    const cen = V(0, y + H * 0.2, 0);
    for (let j = 0; j < n; j++) { const k = (j + 1) % n, s = 0.86 + r() * 0.26, w = 0.86 + 0.16 * t; T.push([mid[j], out[j], out[k], s * w], [mid[j], out[k], mid[k], s * w * 0.94], [out[k], out[j], cen, 0.34]); if (j % 2 === 0) { const m2 = mid[(j + 2) % n]; T.push([top, mid[j], m2, (0.7 + r() * 0.12) * w]); T.push([mid[j], mid[k], m2, 0.7 * w]); } }
  }
  return facets(T);
}
/** Uzoqdagi archa: juda yengil */
export function pineFar(seed = 3) {
  const r = mulberry(seed), T = [];
  for (let i = 0; i < 3; i++) { const R = [1.9, 1.45, 0.95][i], y = [1.0, 3.0, 5.0][i], top = V(0, y + 3.1, 0), a0 = r() * 6; const o = [0, 1, 2, 3, 4, 5].map(j => { const a = a0 + j / 6 * 6.2832, q = R * (0.88 + r() * 0.24); return V(Math.sin(a) * q, y - r() * 0.2, Math.cos(a) * q); }); o.forEach((q, j) => T.push([top, q, o[(j + 1) % 6], 0.82 + r() * 0.3])); }
  return facets(T);
}
function blob(r, c, s, sy, k0) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, mp = new Map(), T = [], f = i => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!mp.has(k)) { const q = V(p.getX(i), p.getY(i), p.getZ(i)).multiplyScalar(s * (0.86 + r() * 0.26)); q.y *= sy; mp.set(k, q.add(c)); } return mp.get(k); };
  for (let i = 0; i < p.count; i += 3) { const a = f(i), b = f(i + 1), d = f(i + 2), y = (a.y + b.y + d.y) / 3 - c.y; T.push([a, b, d, k0 * clamp(0.82 + y / s * 0.24, 0.5, 1.12) * (0.92 + r() * 0.16)]); } return T;
}
/** Bargli daraxt toji */
export function leafLP(seed = 9) {
  const r = mulberry(seed), T = []; T.push(...blob(r, V(0, 5.0, 0), 1.75, 0.92, 1)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r() * 0.5, q = 1.15 + r() * 0.4; T.push(...blob(r, V(Math.sin(a) * q, 3.85 + r() * 1.3, Math.cos(a) * q), 1.0 + r() * 0.35, 0.86, 0.94)); } T.push(...blob(r, V(0.2, 6.3, 0.1), 1.05, 0.9, 1.05)); return facets(T);
}
export function leafFar(seed = 4) { const r = mulberry(seed); return facets(blob(r, V(0, 4.7, 0), 2.35, 1.05, 1)); }
export function bushLP(seed = 6) { const r = mulberry(seed), T = []; for (let i = 0; i < 4; i++) { const a = i * 1.7, q = i ? 0.55 : 0; T.push(...blob(r, V(Math.sin(a) * q, 0.38 + r() * 0.15, Math.cos(a) * q), 0.62 + r() * 0.2, 0.85, 1)); } return facets(T); }
/** Silliq shaklni qirrali qiladi */
export function flat(g) { const q = g.index ? g.toNonIndexed() : g.clone(); q.computeVertexNormals(); return q; }
/** Daraxt materiali */
export function folLP(color, back) { const m = new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.92, alphaTest: 0.01, side: THREE.DoubleSide, envMapIntensity: 0.7 }); m.userData.back = back; return m; }
void mergeGeometries;
