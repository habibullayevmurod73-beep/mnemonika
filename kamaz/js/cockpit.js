/* Kabina ichi: asboblar paneli, rul, pedallar, richaglar, "dvornik"lar — barchasi boshqaruvga qarab harakatlanadi */
import { THREE, G, MAT, clamp, lerp, box, rbox, cyl, mesh } from './core.js';
import { KIT } from './kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- Ichki materiallar ---------- */
export const IM = {
  dash: new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.78, metalness: 0.05 }),
  panel: new THREE.MeshStandardMaterial({ color: 0x55595e, roughness: 0.85, envMapIntensity: 0.5, emissive: 0x141516 }),
  liner: new THREE.MeshStandardMaterial({ color: 0xb9b5ac, roughness: 0.95, envMapIntensity: 0.25, emissive: 0x3a3835 }),
  floor: new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.95 }),
  seat: new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: 0.92 }),
  knob: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.35 }),
  red: new THREE.MeshStandardMaterial({ color: 0xb01a14, roughness: 0.4 })
};

for (const k in IM) IM[k].userData.noSnow = true;
/* ---------- Asbob shkalasi teksturasi ---------- */
const dialCache = {};
function dialTex(kind) {
  if (dialCache[kind]) return dialCache[kind];
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d'), R = S / 2;
  const cfg = { speed: { n: 10, lab: i => i * 10, red: 0.85, unit: 'km/h' }, rpm: { n: 6, lab: i => i * 5, red: 0.8, unit: 'x100' },
    fuel: { n: 4, lab: i => ['0', '¼', '½', '¾', '1'][i], red: -1, low: 0.15, unit: '⛽' }, temp: { n: 4, lab: i => [40, 60, 80, 100, 120][i], red: 0.8, unit: '°C' },
    press: { n: 5, lab: i => i * 2, red: -1, low: 0.3, unit: 'bar' }, load: { n: 5, lab: i => i * 5, red: 0.85, unit: 't' } }[kind];
  c.fillStyle = '#0b0c0e'; c.beginPath(); c.arc(R, R, R, 0, 7); c.fill();
  c.strokeStyle = '#3a3d42'; c.lineWidth = 10; c.beginPath(); c.arc(R, R, R - 5, 0, 7); c.stroke();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  if (cfg.red >= 0) { c.strokeStyle = '#d32f2f'; c.lineWidth = 12; c.beginPath(); c.arc(R, R, R - 26, a0 + (a1 - a0) * cfg.red, a1); c.stroke(); }
  if (cfg.low) { c.strokeStyle = '#ff9800'; c.lineWidth = 12; c.beginPath(); c.arc(R, R, R - 26, a0, a0 + (a1 - a0) * cfg.low); c.stroke(); }
  const steps = cfg.n * 5;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * i / steps, big = i % 5 === 0, r0 = R - (big ? 44 : 34), r1 = R - 20;
    c.strokeStyle = '#e8e8e8'; c.lineWidth = big ? 5 : 2;
    c.beginPath(); c.moveTo(R + Math.cos(a) * r0, R + Math.sin(a) * r0); c.lineTo(R + Math.cos(a) * r1, R + Math.sin(a) * r1); c.stroke();
    if (big) { c.fillStyle = '#f2f2f2'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(cfg.lab(i / 5), R + Math.cos(a) * (R - 68), R + Math.sin(a) * (R - 68)); }
  }
  c.fillStyle = '#9fa4aa'; c.font = 'bold 24px Arial'; c.textAlign = 'center'; c.fillText(cfg.unit, R, R + 62);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (dialCache[kind] = t);
}

/** Dumaloq asbob: strelka 0..1 qiymat bo'yicha buriladi. Asbob +z tomonga qaraydi (parent ichida yo'naltiring). */
export function gauge(parent, kind, r, pos, rot = [0, 0, 0]) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g);
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ map: dialTex(kind), roughness: 0.5, emissive: 0xffffff, emissiveMap: dialTex(kind), emissiveIntensity: 0.35 }));
  g.add(face);
  const bez = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.08, 6, 32), MAT.chrome); g.add(bez);
  const nd = new THREE.Group(); nd.position.z = 0.004; g.add(nd);
  const ng = new THREE.BoxGeometry(r * 0.05, r * 0.8, 0.003); ng.translate(0, r * 0.36, 0);
  nd.add(new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ color: 0xff5a1a })));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.1, r * 0.1, 0.01, 12), IM.knob); cap.rotation.x = Math.PI / 2; nd.add(cap);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05 })); glass.position.z = 0.008; g.add(glass);
  let val = 0;
  return { g, set(v, dt = 1) { val = lerp(val, clamp(v, 0, 1), 1 - Math.exp(-8 * dt)); nd.rotation.z = Math.PI * 0.75 - val * Math.PI * 1.5; } };
}

/** Rul: group z o'qi bo'yicha aylanadi (rul tekisligi XY) */
export function steeringWheel(parent, pos, tilt, r = 0.23) {
  const col = new THREE.Group(); col.position.set(...pos); col.rotation.x = tilt; parent.add(col);
  cyl(col, 0.035, 0.045, 0.5, [0, 0, -0.27], IM.dash, [Math.PI / 2, 0, 0], 10, false);
  const w = new THREE.Group(); col.add(w);
  mesh(w, new THREE.TorusGeometry(r, 0.022, 10, 40), IM.knob, [0, 0, 0], [0, 0, 0], false);
  cyl(w, 0.055, 0.06, 0.06, [0, 0, -0.01], IM.dash, [Math.PI / 2, 0, 0], 16, false);
  for (const a of [Math.PI / 2 + 0.2, Math.PI / 2 - 0.2 + Math.PI, -Math.PI / 2]) {
    const s = box(w, [r * 0.95, 0.035, 0.015], [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, -0.005], IM.knob, false); s.rotation.z = a;
  }
  box(w, [0.06, 0.02, 0.02], [0, r * 0.96, 0.01], IM.red, false); // tepa belgisi
  return w;
}

/** Richag (joystik): pivot x/z o'qlari bo'yicha egiladi */
export function lever(parent, pos, len = 0.25, knob = 0.035, mat = IM.knob) {
  const p = new THREE.Group(); p.position.set(...pos); parent.add(p);
  cyl(p, 0.035, 0.05, 0.05, [0, 0.0, 0], IM.floor, [0, 0, 0], 10, false);
  cyl(p, 0.012, 0.014, len, [0, len / 2, 0], MAT.steel, [0, 0, 0], 8, false);
  const k = rbox(p, [knob * 1.3, knob * 2.4, knob * 1.5], [0, len + knob * 0.9, 0], mat, knob * 0.6, false);
  return p;
}
export function pedal(parent, pos, w = 0.08, h = 0.16) {
  const p = new THREE.Group(); p.position.set(...pos); parent.add(p);
  cyl(p, 0.01, 0.01, 0.18, [0, 0.09, 0.02], MAT.steelDark, [0.3, 0, 0], 6, false);
  const pd = box(p, [w, h, 0.02], [0, 0.02, 0.07], IM.floor, false); pd.rotation.x = -0.5;
  return p;
}
/** "Dvornik": pivot nuqtadan cho'ziladigan cho'tka, rotation.z bilan tebranadi */
export function wiper(parent, pos, len, rotX = 0) {
  const p = new THREE.Group(); p.position.set(...pos); p.rotation.x = rotX; parent.add(p);
  const arm = new THREE.Group(); p.add(arm);
  box(arm, [0.018, len, 0.012], [0, len / 2, 0.01], MAT.black, false);
  box(arm, [0.03, len * 0.9, 0.02], [0.02, len * 0.55, 0.02], IM.knob, false);
  cyl(p, 0.025, 0.025, 0.04, [0, 0, 0], MAT.black, [Math.PI / 2, 0, 0], 8, false);
  return arm;
}

/** Ekran (ekskavator/kran monitori) — canvas tekstura, sekin yangilanadi */
export function screen(parent, w, h, pos, rot, draw) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = Math.round(256 * h / w);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g);
  rbox(g, [w + 0.03, h + 0.03, 0.04], [0, 0, -0.022], IM.knob, 0.01, false);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); g.add(m);
  let t = 1;
  return { g, update(dt, ...a) { t += dt; if (t < 0.4) return; t = 0; draw(cv.getContext('2d'), cv.width, cv.height, ...a); tex.needsUpdate = true; } };
}

/* ---------- Statik qismlarni birlashtirish (tezlik uchun) ---------- */
/** parent ning bevosita (bolasiz, harakatlanmaydigan) mesh bolalarini material bo'yicha bitta meshga birlashtiradi */
let FZ = 0; const MN = new Map(); const matName = m => { if (!MN.size) for (const k in MAT) MN.set(MAT[k], k); return MN.get(m) || ''; };
/** skip: yangi texnika KIT raqamlarini siljitmasin; kid: boshqa mashinaning tayyor detallari (o'sha shakl bo'lsa) */
export const FRZ = { skip: false, next: () => FZ };
/** Yuzaga qarab og'irlangan normallar: 50° dan yumshoq qirralar silliq yaltiraydi, katta tekisliklar tekis qoladi */
function crease(g, cos = 0.64) {
  const P = g.attributes.position.array, n = P.length / 9; if (n > 60000 || g.index) return; const F = new Float32Array(n * 4), H = new Map(), N = g.attributes.normal.array;
  for (let t = 0; t < n; t++) { const o = t * 9, ax = P[o + 3] - P[o], ay = P[o + 4] - P[o + 1], az = P[o + 5] - P[o + 2], bx = P[o + 6] - P[o], by = P[o + 7] - P[o + 1], bz = P[o + 8] - P[o + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1e-12; F[t * 4] = x / l; F[t * 4 + 1] = y / l; F[t * 4 + 2] = z / l; F[t * 4 + 3] = l; }
  const key = i => (Math.round(P[i] * 2500) + 60000) * 1.44e10 + (Math.round(P[i + 1] * 2500) + 60000) * 120000 + Math.round(P[i + 2] * 2500) + 60000;
  for (let v = 0; v < n * 3; v++) { const k = key(v * 3), a = H.get(k), t = v / 3 | 0; if (a) a.push(t); else H.set(k, [t]); }
  for (let v = 0; v < n * 3; v++) { const t = v / 3 | 0, a = H.get(key(v * 3)); let x = 0, y = 0, z = 0; for (const q of a) { const o = q * 4; if (F[o] * F[t * 4] + F[o + 1] * F[t * 4 + 1] + F[o + 2] * F[t * 4 + 2] > cos) { x += F[o] * F[o + 3]; y += F[o + 1] * F[o + 3]; z += F[o + 2] * F[o + 3]; } } const l = Math.hypot(x, y, z); if (l > 1e-12) { N[v * 3] = x / l; N[v * 3 + 1] = y / l; N[v * 3 + 2] = z / l; } }
}
/** f ichida qo'shilgan qismlar belgilanadi. cut — butunlay olinadi (KIT raqamlari siljimasligi uchun freeze paytida), nocab — kabina ichidan qaralganda yashirinadi */
const tagNew = (p, key, f) => { const n = p.children.length; f(); for (let i = n; i < p.children.length; i++) p.children[i].userData[key] = true; };
/** Birlashtirilgan meshlardan ok(x,y,z) joydagi uchburchaklarni ajratib, kabina ichidan yashirinadigan alohida meshga oladi */
export function cabCarve(p, ok) {
  for (const m of [...p.children]) {
    if (!m.isMesh || m.children.length || m.isInstancedMesh || m.userData.nocab || !m.geometry.attributes.position) continue;
    m.updateMatrix(); const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, v = new THREE.Vector3(), A = [], B = [];
    for (let t = 0; t < P.count; t += 3) { let k = 0; for (let j = 0; j < 3; j++) { v.fromBufferAttribute(P, t + j).applyMatrix4(m.matrix); k += ok(v.x, v.y, v.z) ? 1 : 0; } (k === 3 ? B : A).push(t); }
    if (!B.length) continue;
    const pick = L => { const o = new THREE.BufferGeometry(); for (const n in g.attributes) { const a = g.attributes[n], q = a.itemSize * 3, d = new a.array.constructor(L.length * q); L.forEach((t, i) => d.set(a.array.subarray(t * a.itemSize, t * a.itemSize + q), i * q)); o.setAttribute(n, new THREE.BufferAttribute(d, a.itemSize, a.normalized)); } return o; };
    const h = new THREE.Mesh(pick(B), m.material); h.position.copy(m.position); h.quaternion.copy(m.quaternion); h.scale.copy(m.scale); h.castShadow = m.castShadow; h.receiveShadow = m.receiveShadow; h.userData.nocab = h.userData.keep = true; m.geometry = pick(A); p.add(h);
  }
}
export const cutParts = (p, f) => tagNew(p, 'cut', f), cabHide = (p, f) => tagNew(p, 'nocab', f);
export function freeze(parent, kid) {
  parent.updateMatrix(); const id = kid ?? (FRZ.skip ? -1 : FZ++), L0 = parent.children.filter(ch => ch.isMesh && !ch.children.length && !ch.userData.keep && ch.material !== MAT.mirror && !ch.isInstancedMesh && !ch.isSkinnedMesh);
  if (window.__kitDump) window.__kitDump(id, L0, matName);
  // Blender'da tayyorlangan mayda detallar: payvand choki, boltlar, yumaloqlangan qirralar (tools/kit.py)
  const kt = KIT.parts[id]; if (kt && kt.n === L0.length) { for (const [i, g] of kt.rep) { const o = L0[i]; o.geometry = g; } for (const [mn, g] of kt.add) if (MAT[mn]) { const m = new THREE.Mesh(g, MAT[mn]); m.receiveShadow = true; m.userData.keep = true; m.userData.far = 110; KIT.lod.push(m); parent.add(m); } }
  for (const ch of [...parent.children]) if (ch.userData.cut) parent.remove(ch);
  const buckets = new Map();
  for (const ch of [...parent.children]) {
    if (!ch.isMesh || ch.children.length || ch.userData.keep || ch.material === MAT.mirror || ch.isInstancedMesh || ch.isSkinnedMesh) continue;
    const key = ch.material.uuid + (ch.castShadow ? 'c' : 'n') + (ch.userData.nocab ? 'h' : '');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(ch);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = [];
    for (const m of list) {
      m.updateMatrix();
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.applyMatrix4(m.matrix); g.clearGroups(); geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    if (list[0].material.userData.surf?.mode === 'paint') crease(merged);
    const mm = new THREE.Mesh(merged, list[0].material);
    if (list[0].userData.nocab) mm.userData.nocab = true; mm.castShadow = list[0].castShadow; mm.receiveShadow = true;
    for (const m of list) parent.remove(m);
    parent.add(mm);
  }
}

/* ---------- Kabina kamerasining tebranishi ---------- */
export function headBob(v, dt) {
  const b = v._bob || (v._bob = { x: 0, y: 0, vx: 0, vy: 0, t: 0 });
  b.t += dt;
  const acc = (v._lastVf !== undefined ? (v.vf - v._lastVf) / Math.max(dt, 1e-3) : 0); v._lastVf = v.vf;
  const s = (v.lastR && v.lastR.s) || { mud: 0 }, sp = Math.abs(v.vf || v.spd || 0);
  // prujina-amortizator: tezlanishda bosh orqaga, tormozda oldinga
  const tx = clamp(-acc * 0.012, -0.08, 0.08), ty = clamp(-(v.ay || 0) * 0.004, -0.06, 0.06);
  b.vx += ((tx - b.x) * 60 - b.vx * 9) * dt; b.x += b.vx * dt;
  b.vy += ((ty - b.y) * 80 - b.vy * 10) * dt; b.y += b.vy * dt;
  const vib = (0.0015 + v.thr * 0.002 + sp * 0.0004 * (1 + (s.mud || 0) * 2));
  return { z: b.x, y: b.y + Math.sin(b.t * 47) * vib, x: Math.sin(b.t * 31) * vib * 0.6, roll: Math.sin(b.t * 1.7) * sp * 0.0006 };
}
