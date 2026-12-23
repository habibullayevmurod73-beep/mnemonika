/* Qoya bo'laklari: sinish tekisliklari (o'tkir qirra), yemirilgan burchaklar va mayda g'adir-budurlik */
import { THREE, mulberry } from './core.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export function rockGeo(seed, d = 7, sy = 0.86, cuts = 13) {
  const r = mulberry(seed), src = new THREE.IcosahedronGeometry(1, d); src.deleteAttribute('normal'); src.deleteAttribute('uv'); const g = mergeVertices(src, 1e-4), p = g.attributes.position, v = new THREE.Vector3(), P = [];
  for (let i = 0; i < cuts; i++) P.push([new THREE.Vector3(r() - 0.5, (r() - 0.5) * 1.3, r() - 0.5).normalize(), 0.6 + r() * 0.3]);
  const f = Array.from({ length: 9 }, () => r() * 6.283), W = (x, y, z, k, o) => Math.sin(x * k + f[o]) * Math.sin(y * k * 1.13 + f[o + 1]) + Math.sin(z * k * 0.91 + f[o + 2] + x * k * 0.6);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const { x, y, z } = v; v.multiplyScalar(1 + 0.09 * W(x, y, z, 2.3, 0));
    for (const [n, k] of P) { const e = v.dot(n) - k; if (e > 0) v.addScaledVector(n, -e * 0.96); }
    if (d > 3) { const crack = Math.abs(W(x, y, z, 3.1, 3)); v.multiplyScalar(1 + 0.018 * W(x, y, z, 8.5, 3) + 0.008 * W(x, y, z, 19, 6) - 0.05 * Math.max(0, 1 - crack * 7)); }
    p.setXYZ(i, v.x, v.y * sy, v.z);
  }
  g.computeVertexNormals(); return g;
}
