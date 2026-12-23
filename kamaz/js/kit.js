/* Blender'da yasalgan detallar (tools/kit.py → tex/kit.bin): payvand choklari, boltlar, yumaloqlangan qirralar, shlang uchlari, silindr boshchalari.
   Format: uint32 sarlavha uzunligi, JSON, keyin geometriya bloklari (joy int16, normal int8, indeks uint16/32). */
import * as THREE from 'three';
export const KIT = { parts: {}, k: {}, lod: [] };
/** Mayda detallar faqat yaqindan chiziladi (uzoqda ular baribir ko'rinmaydi) */
let li = 0; export function lodTick(p) { const L = KIT.lod, n = Math.ceil(L.length / 8); for (let i = 0; i < n; i++) { const o = L[li = (li + 1) % L.length], e = o.matrixWorld.elements, d = Math.hypot(e[12] - p.x, e[13] - p.y, e[14] - p.z); o.visible = d < o.userData.far; } }
try {
  if (window.__noKit) throw 0;
  const r = await fetch(new URL('../tex/kit.bin' + new URL(import.meta.url).search, import.meta.url)); if (!r.ok) throw 0; const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), B0 = 4 + n;
  const geo = q => { const P = new Int16Array(b, B0 + q.p, q.v * 3), N = new Int8Array(b, B0 + q.o, q.v * 3), I = q.w ? new Uint32Array(b, B0 + q.i, q.c) : new Uint16Array(b, B0 + q.i, q.c), pa = new Float32Array(q.v * 3), na = new Float32Array(q.v * 3); for (let i = 0; i < pa.length; i++) { pa[i] = P[i] * q.s + q.b[i % 3]; na[i] = N[i] / 127; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pa, 3)); g.setAttribute('normal', new THREE.BufferAttribute(na, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.v * 2), 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; };
  for (const id in H.parts) { const p = H.parts[id]; KIT.parts[id] = { n: p.n, rep: p.rep.map(([i, q]) => [i, geo(q)]), add: p.add.map(([m, q]) => [m, geo(q)]) }; } for (const k in H.k) KIT.k[k] = geo(H.k[k]);
} catch (e) { if (e) console.warn('kit', e); }
