/* Ortiqcha chizmaslik: (1) daraxt, tosh, gul to'plamlari joy bo'yicha bo'laklanadi — kamera orqasidagisi va soya maydonidan tashqaridagisi chizilmaydi;
   (2) texnikaning ekranda 2–3 nuqtadan kichik ko'rinadigan bo'laklari uzoqdan chizilmaydi. Ko'rinish o'zgarmaydi. */
import * as THREE from 'three';
const SP = [], C3 = new THREE.Vector3();
/** Asl to'plam o'z joyida qoladi (o'yin kodi unga yozaveradi), faqat chizilmaydi: o'rniga bo'laklari chiziladi */
function split(o) {
  const n = o.count, a = o.instanceMatrix.array; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, live = 0;
  for (let i = 0; i < n; i++) { const k = i * 16; if (a[k] === 0 && a[k + 5] === 0 && a[k + 1] === 0) continue; live++; x0 = Math.min(x0, a[k + 12]); x1 = Math.max(x1, a[k + 12]); z0 = Math.min(z0, a[k + 14]); z1 = Math.max(z1, a[k + 14]); }
  const w = x1 - x0, d = z1 - z0; if (live < 120 || Math.max(w, d) < 60) return false;
  const cell = Math.max(38, Math.sqrt(w * d / Math.min(18, live / 45))), map = new Map();
  for (let i = 0; i < n; i++) { const k = i * 16, q = Math.floor((a[k + 12] - x0) / cell) + ',' + Math.floor((a[k + 14] - z0) / cell); let l = map.get(q); if (!l) map.set(q, l = []); l.push(i); }
  if (map.size < 4) return false;
  const parts = []; for (const ids of map.values()) { const m = new THREE.InstancedMesh(o.geometry, o.material, ids.length); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.customDepthMaterial = o.customDepthMaterial; m.renderOrder = o.renderOrder; m.matrixAutoUpdate = false; m.userData.part = true; if (o.instanceColor) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ids.length * 3), 3); o.parent.add(m); parts.push({ m, ids }); }
  const e = { o, parts, n, vm: -1, vc: -1, mask: o.layers.mask }; o.layers.mask = 0; o.userData.split = e; SP.push(e); sync(e); return true;
}
function sync(e) {
  const { o } = e, A = o.instanceMatrix, C = o.instanceColor;
  if (A.version !== e.vm) { e.vm = A.version; for (const { m, ids } of e.parts) { const t = m.instanceMatrix.array; let ch = false; ids.forEach((i, j) => { for (let k = 0; k < 16; k++) { const v = A.array[i * 16 + k]; if (t[j * 16 + k] !== v) { t[j * 16 + k] = v; ch = true; } } }); if (ch) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.boundingSphere.radius += 1.5; } } }
  if (C && C.version !== e.vc) { e.vc = C.version; for (const { m, ids } of e.parts) { ids.forEach((i, j) => { for (let k = 0; k < 3; k++) m.instanceColor.array[j * 3 + k] = C.array[i * 3 + k]; }); m.instanceColor.needsUpdate = true; } }
  for (const { m } of e.parts) { m.visible = o.visible; m.material = o.material; m.castShadow = o.castShadow; }
}
function undo(e) { for (const { m } of e.parts) { m.parent.remove(m); m.dispose(); } e.o.layers.mask = e.mask; e.o.userData.split = null; e.o.userData.noSplit = true; }
export function splitAll(scene) { let n = 0; for (const o of [...scene.children]) if (o.isInstancedMesh && o.count >= 150 && !o.morphTexture && !o.userData.part && !o.userData.noSplit && !o.userData.split && o.instanceMatrix.usage === THREE.StaticDrawUsage && split(o)) n++; return n; }
/* Tez-tez o'zgaradigan to'plam (tushayotgan barg, qush) bo'laklanmaydi: o'zgarish ko'paysa asliga qaytariladi */
export function syncSplits() { for (let i = SP.length - 1; i >= 0; i--) { const e = SP[i], c = e.o.instanceMatrix.version !== e.vm; e.hot = c ? (e.hot || 0) + 1 : Math.max(0, (e.hot || 0) - 0.05); if (e.hot > 12 || e.o.count !== e.n) { undo(e); SP.splice(i, 1); continue; } sync(e); } }

/* ---------- Texnika bo'laklari ---------- */
const PT = []; let pi = 0;
export function watchParts(root) { root.traverse(m => { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || m.userData.noCull) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const r = m.geometry.boundingSphere.radius; if (r > 0 && r < 1.2) PT.push({ m, r, mask: m.layers.mask || 1, off: false }); }); }
/** k — burchak o'lchami chegarasi: 0,0019 ≈ 1080p da 2–3 nuqta */
export function partTick(cam, all) {
  const k = 0.0019 * Math.tan(cam.fov * Math.PI / 360) / 0.414, n = all ? PT.length : Math.ceil(PT.length / 6), P = cam.position; for (let i = 0; i < n; i++) { const p = PT[pi = (pi + 1) % PT.length], e = p.m.matrixWorld.elements, d = C3.copy(p.m.geometry.boundingSphere.center).applyMatrix4(p.m.matrixWorld).distanceTo(P), s = Math.hypot(e[0], e[1], e[2]) || 1; const off = p.r * s < d * k * (p.off ? 1.12 : 1); if (off !== p.off) { p.off = off; p.m.layers.mask = off ? 0 : p.mask; } }
}
export const cullStats = () => ({ split: SP.length, parts: SP.reduce((a, e) => a + e.parts.length, 0), vp: PT.length, off: PT.filter(p => p.off).length });
