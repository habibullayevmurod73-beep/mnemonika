/* Kabina ichi (batafsil): o'rindiq, tirsak konsollari, joystiklar, rul, jonli asboblar paneli, mashinaga xos monitor,
   orqa kamera, haqiqiy yon ko'zgular, tugmalar, pedallar, soyabon, magnitola va mayda buyumlar.
   Hamma o'lcham o'rindiq ostidagi pol nuqtasiga nisbatan (x — chapga, y — tepaga, z — oldinga). */
import { THREE, G, Q, T, MAT, scene, renderer, clamp, lerp, box, rbox, cyl, mesh, mulberry, sideProfile, TX, surf } from './core.js';
import { IM, freeze, cutParts } from './cockpit.js';

const PI = Math.PI, PI2 = PI / 2;
/* ---------------- Materiallar ---------------- */
const S = (o, set, m = 0.3, n = 0.6, r = 1) => { const t = new THREE.MeshStandardMaterial(o); return set ? surf(t, { set, m, k: n, r, wet: 0 }) : t; };
export const CK = {}; const CM = {
  soft: S({ color: 0x5a564f, roughness: 0.82 }, 'leather', 0.34, 0.55),          // yumshoq plastik
  grey: S({ color: 0x57544f, roughness: 0.8 }, 'plastic', 0.11, 0.5),          // kulrang plastik
  fab: S({ color: 0x606060, roughness: 0.96 }, 'fabric', 0.26, 0.9),           // mato
  fab2: S({ color: 0x6f675c, roughness: 0.96 }, 'fabric', 0.26, 0.9),
  rub: S({ color: 0x17181a, roughness: 0.62 }, 'plastic', 0.16, 0.7), gloss: S({ color: 0x0c0d0f, roughness: 0.18, metalness: 0.1 }),
  yel: S({ color: 0xf2b705, roughness: 0.45 }), grn: S({ color: 0x2e8b46, roughness: 0.4 }), blu: S({ color: 0x2b6cc4, roughness: 0.4 }), org: S({ color: 0xe06a1a, roughness: 0.4 }),
  mat: S({ color: 0xffffff, roughness: 0.95 }, 'rubber', 0.5, 1), cup: S({ color: 0xe9e4da, roughness: 0.5 }), belt: S({ color: 0x2b2f35, roughness: 0.9 }, 'fabric', 0.08, 0.7), paper: S({ color: 0xe8e6de, roughness: 0.9 })
};
Object.assign(CK, CM, { red: IM.red }); IM.dash.color.setHex(0x5c5852); IM.panel.color.setHex(0x625f59); IM.seat.color.setHex(0x5e564d); IM.floor.color.setHex(0xffffff);
for (const [k, set, m, n] of [['dash', 'leather', 0.36, 0.55], ['panel', 'plastic', 0.11, 0.5], ['seat', 'leather', 0.42, 0.7], ['floor', 'rubber', 0.6, 1], ['liner', 'fabric', 0.2, 0.5], ['knob', 'plastic', 0.2, 0.3]]) surf(IM[k], { set, m, k: n, wet: 0 });

/* ---------------- Tugma belgilari atlasi ---------------- */
const ICO = ['☀', '⚡', '❄', '⚠', '♨', '◐', '⟳', '♪', '⛽', '⛭', '✱', '▲', '▼', '◉', '⏻', '⌂'], ICOL = ['#fff', '#7ee081', '#7fd3ff', '#ff6a5a', '#ffb74d', '#fff', '#fff', '#fff', '#fff', '#ffc94d', '#7fd3ff', '#fff', '#fff', '#7ee081', '#ff6a5a', '#fff'];
const icoTex = (() => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const c = cv.getContext('2d');
  for (let i = 0; i < 16; i++) { const x = i * 32; c.fillStyle = '#17191c'; c.fillRect(x, 0, 32, 64); c.fillStyle = '#24272b'; c.fillRect(x + 1, 1, 30, 31); c.fillStyle = ICOL[i]; c.font = 'bold 19px "Segoe UI Symbol",system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ICO[i], x + 16, 17); c.fillStyle = i % 3 === 0 ? '#58ff8a' : i % 3 === 1 ? '#3a3f45' : '#ffb74d'; c.fillRect(x + 10, 44, 12, 4); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
})();
const icoMat = S({ map: icoTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: icoTex, emissiveIntensity: 0.35 });
/** Tugmalar qatori: nx × ny, xy tekisligida, +z ga qaraydi */
export function rockers(p, nx, ny, w, h, pos, rot = [0, 0, 0], seed = 0) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); p.add(g);
  rbox(g, [nx * w + 0.014, ny * h + 0.014, 0.012], [0, 0, -0.004], CM.gloss, 0.005, false);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i - (nx - 1) / 2) * w, y = (j - (ny - 1) / 2) * h, on = (i * 7 + j * 3 + seed) % 5 === 0; rbox(g, [w * 0.86, h * 0.88, 0.012], [x, y, 0.004], CM.rub, 0.003, false).rotation.x = on ? 0.16 : -0.1;
    const pg = new THREE.PlaneGeometry(w * 0.78, h * 0.8), k = (i + j * nx + seed) % 16, uv = pg.attributes.uv; for (let q = 0; q < 4; q++) uv.setX(q, (k + uv.getX(q)) / 16);
    const m = new THREE.Mesh(pg, icoMat); m.position.set(x, y, 0.0113); m.rotation.x = on ? 0.16 : -0.1; g.add(m);
  }
  freeze(g); return g;
}
const _m4 = new THREE.Matrix4(), _u = new THREE.Vector3(0, 1, 0), _e = new THREE.Vector3(), _p = new THREE.Vector3();
/** Ob'ektning +z tomoni e nuqtaga qaraydi (parent koordinatasida) */
const face = (o, e) => { o.quaternion.setFromRotationMatrix(_m4.lookAt(_e.set(...e), _p.copy(o.position), _u)); return o; };

/* ---------------- Joystik ---------------- */
const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const bellG = (() => { const p = [[0.062, 0]]; for (let i = 0; i < 6; i++) { const t = i / 6; p.push([lerp(0.058, 0.026, t), 0.006 + t * 0.072], [lerp(0.05, 0.02, t), 0.014 + t * 0.072]); } p.push([0.016, 0.086]); return lathe(p, 22); })();
const gripG = (() => {
  const g = lathe([[0.012, 0], [0.019, 0.004], [0.0215, 0.03], [0.02, 0.055], [0.0225, 0.085], [0.028, 0.115], [0.03, 0.135], [0.027, 0.15], [0.016, 0.158], [0, 0.16]], 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + 0.07 * Math.sin(y * 190) * (z > 0 && y < 0.11 ? 1 : 0); p.setXYZ(i, x * 0.86, y, z * 1.18 * f + y * 0.22 - (y < 0.012 && z < 0 ? 0.006 : 0)); }
  g.computeVertexNormals(); return g;
})();
export function joystick(parent, pos, sd = 1, k = 1) {
  const base = new THREE.Group(); base.position.set(...pos); parent.add(base); cyl(base, 0.066, 0.07, 0.012, [0, 0, 0], CM.gloss, [0, 0, 0], 24, false); freeze(base);
  const p = new THREE.Group(); p.position.set(...pos); p.scale.setScalar(k); parent.add(p);
  mesh(p, bellG, CM.rub, [0, 0.004, 0], [0, 0, 0], false); cyl(p, 0.009, 0.009, 0.05, [0, 0.095, 0], MAT.steel, [0, 0, 0], 10, false);
  const h = new THREE.Group(); h.position.y = 0.105; h.rotation.set(0.06, sd * 0.2, sd * -0.1); p.add(h);
  mesh(h, gripG, CM.rub, [0, 0, 0], [0, 0, 0], false); const pl = rbox(h, [0.044, 0.008, 0.05], [0, 0.156, 0.034], CM.gloss, 0.004, false); pl.rotation.x = -0.35;
  for (const [x, z, m] of [[-0.011, 0.02, CM.yel], [0.011, 0.02, CM.blu], [-0.011, 0.043, IM.red], [0.011, 0.043, CM.grn]]) cyl(h, 0.0055, 0.0062, 0.009, [x, 0.158 + (0.034 - z) * -0.33 + 0.004, z], m, [-0.35, 0, 0], 12, false);
  cyl(h, 0.008, 0.008, 0.012, [0, 0.163, 0.031], MAT.steel, [0, 0, PI2], 12, false); rbox(h, [0.014, 0.03, 0.012], [0, 0.118, 0.058], CM.org, 0.004, false); rbox(h, [0.05, 0.012, 0.045], [0, 0.004, 0.0], CM.rub, 0.005, false);
  freeze(h); return p;
}
/** Sharchali uzun richag */
export function stickLever(parent, pos, len = 0.3, knob = CM.rub, r = 0.022) {
  const p = new THREE.Group(); p.position.set(...pos); parent.add(p); mesh(p, bellG, CM.rub, [0, 0, 0], [0, 0, 0], false).scale.set(0.8, 0.7, 0.8);
  cyl(p, 0.007, 0.009, len, [0, len / 2, 0], MAT.chrome, [0, 0, 0], 10, false); const k = mesh(p, new THREE.SphereGeometry(r, 16, 12), knob, [0, len + r * 0.6, 0], [0, 0, 0], false); k.scale.set(0.9, 1.25, 0.9); freeze(p); return p;
}
/* ---------------- O'rindiq ---------------- */
export function seat(g, x = 0, z = 0, y = 0, k = 1) {
  for (let i = 0; i < 5; i++) rbox(g, [0.34 - (i % 2) * 0.03, 0.035, 0.34 - (i % 2) * 0.03], [x, y + 0.08 + i * 0.036, z], CM.rub, 0.012, false);        // prujina g'ilofi
  rbox(g, [0.42, 0.05, 0.5], [x, y + 0.29, z + 0.01], CM.soft, 0.02, false); rbox(g, [0.4, 0.11, 0.48], [x, y + 0.36, z + 0.02], CM.fab, 0.045, false);
  for (const s of [-1, 1]) { const b = rbox(g, [0.09, 0.13, 0.46], [x + s * 0.215, y + 0.375, z + 0.02], CM.fab2, 0.04, false); b.rotation.z = s * 0.2; }
  const bk = new THREE.Group(); bk.position.set(x, y + 0.42, z - 0.21); bk.rotation.x = -0.13; g.add(bk);
  rbox(bk, [0.4, 0.62, 0.11], [0, 0.31, 0], CM.fab, 0.05, false); for (const s of [-1, 1]) { const b = rbox(bk, [0.09, 0.52, 0.14], [s * 0.21, 0.28, 0.025], CM.fab2, 0.045, false); b.rotation.y = -s * 0.25; } rbox(bk, [0.44, 0.6, 0.05], [0, 0.31, -0.06], CM.soft, 0.03, false);
  for (const s of [-1, 1]) cyl(bk, 0.008, 0.008, 0.12, [s * 0.07, 0.66, -0.01], MAT.chrome, [0, 0, 0], 8, false); rbox(bk, [0.27, 0.17, 0.1], [0, 0.78, 0], CM.fab2, 0.045, false); for (let i = 0; i < 3; i++) rbox(bk, [0.3, 0.006, 0.004], [0, 0.16 + i * 0.14, 0.056], CM.soft, 0.002, false);
  freeze(bk); rbox(g, [0.03, 0.09, 0.03], [x - 0.25, y + 0.36, z - 0.1], IM.red, 0.008, false); const sb = box(g, [0.045, 0.55, 0.004], [x + 0.17, y + 0.78, z - 0.12], CM.belt, false); sb.rotation.set(-0.3, 0, 0.35);
}
/* ---------------- Rul ---------------- */
export function wheel(parent, pos, eye, r = 0.21, o = {}) {
  const col = new THREE.Group(); col.position.set(...pos); parent.add(col); face(col, eye);
  if (o.lean) col.rotateX(-o.lean);
  cyl(col, 0.032, 0.05, 0.34, [0, 0, -0.2], CM.soft, [PI2, 0, 0], 16, false); rbox(col, [0.12, 0.1, 0.16], [0, 0, -0.13], CM.soft, 0.03, false);
  for (const s of [-1, 1]) { const l = cyl(col, 0.006, 0.008, 0.17, [s * 0.12, 0.015, -0.085], CM.rub, [0, 0, s * 1.35], 8, false); rbox(col, [0.05, 0.018, 0.014], [s * 0.2, 0.034, -0.085], CM.rub, 0.006, false).rotation.z = s * -0.2; void l; } freeze(col);
  const w = new THREE.Group(); col.add(w);
  mesh(w, new THREE.TorusGeometry(r, 0.0145, 12, 56), CM.rub, [0, 0, 0], [0, 0, 0], false); for (let i = 0; i < 12; i++) { const a = PI + 0.25 + i / 11 * (PI - 0.5); mesh(w, new THREE.SphereGeometry(0.0052, 6, 5), CM.rub, [Math.cos(a) * (r - 0.002), Math.sin(a) * (r - 0.002), -0.0135], [0, 0, 0], false); }
  for (const a of o.spokes || [0.12, PI - 0.12, -PI2]) { const m = rbox(w, [r * 0.8, 0.034, 0.012], [Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, -0.012], a === -PI2 ? MAT.steelDark : CM.soft, 0.005, false); m.rotation.set(0, 0, a); }
  rbox(w, [r * 0.74, r * 0.6, 0.034], [0, -r * 0.03, -0.004], CM.soft, 0.016, false); mesh(w, new THREE.TorusGeometry(r * 0.13, 0.0035, 6, 28), MAT.chrome, [0, 0, 0.0145], [0, 0, 0], false); mesh(w, new THREE.CircleGeometry(r * 0.12, 24), CM.gloss, [0, 0, 0.0142], [0, 0, 0], false);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) rbox(w, [0.02, 0.013, 0.008], [s * r * 0.5, 0.016 - i * 0.02 + r * 0.1, -0.002], i ? CM.gloss : CM.grey, 0.003, false);
  if (o.knob) { cyl(w, 0.008, 0.008, 0.03, [r * 0.8 * -0.8, r * 0.6 * 0.9, 0.02], MAT.steel, [PI2, 0, 0], 8, false); mesh(w, new THREE.SphereGeometry(0.022, 14, 10), CM.rub, [-r * 0.64, r * 0.54, 0.045], [0, 0, 0], false).scale.z = 0.8; }
  box(w, [0.02, 0.006, 0.006], [0, r + 0.0125, 0.004], IM.red, false); freeze(w); return w;
}
/* ---------------- Asboblar paneli (jonli) ---------------- */
const CL = new Map();
const dial = (c, x, y, r, n, lab, red, unit) => {
  const a0 = PI * 0.75, da = PI * 1.5; const g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, '#1b1f25'); g.addColorStop(1, '#090a0c'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#8e969f'; c.lineWidth = 3; c.stroke(); c.strokeStyle = '#2b3036'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r - 4, 0, 7); c.stroke();
  if (red < 1) { c.strokeStyle = '#ff3b30'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r - 11, a0 + da * red, a0 + da); c.stroke(); }
  const st = n * 5; for (let i = 0; i <= st; i++) { const a = a0 + da * i / st, b = i % 5 === 0; c.strokeStyle = '#f0f3f6'; c.lineWidth = b ? 3 : 1.2; c.beginPath(); c.moveTo(x + Math.cos(a) * (r - (b ? 20 : 15)), y + Math.sin(a) * (r - (b ? 20 : 15))); c.lineTo(x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8)); c.stroke(); if (b && r > 50) { c.fillStyle = '#fff'; c.font = `bold ${r * 0.17 | 0}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lab(i / 5), x + Math.cos(a) * (r - 33), y + Math.sin(a) * (r - 33)); } }
  c.fillStyle = '#9aa3ad'; c.font = `bold ${Math.max(11, r * 0.14) | 0}px Arial`; c.textAlign = 'center'; c.fillText(unit, x, y + r * 0.42);
};
function clBase(max) {
  if (CL.has(max)) return CL.get(max); const cv = document.createElement('canvas'); cv.width = 640; cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#060709'; c.fillRect(0, 0, 640, 256);
  dial(c, 118, 132, 104, 6, i => i * 5, 0.8, '×100 ayl/min'); dial(c, 522, 132, 104, max / 10, i => i * 10, 1, 'km/soat'); dial(c, 262, 62, 44, 2, String, 1, '⛽'); dial(c, 378, 62, 44, 2, String, 0.82, '°C'); CL.set(max, cv); return cv;
}
const needle = (c, x, y, r, v, col = '#ff5a1a') => { const a = PI * 0.75 + PI * 1.5 * clamp(v, 0, 1); c.strokeStyle = col; c.lineWidth = r > 60 ? 5 : 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.16, y - Math.sin(a) * r * 0.16); c.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); c.stroke(); c.fillStyle = '#1c2026'; c.beginPath(); c.arc(x, y, r * 0.13, 0, 7); c.fill(); };
function canvasScreen(w, h, W, H) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const mt = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xd8d8d8 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); m.userData.keep = true; return { cv, c: cv.getContext('2d'), tex, m };
}
export function cluster(parent, w, pos, eye, max = 60, hood = true) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g); face(g, eye); const h = w * 0.4, s = canvasScreen(w, h, 640, 256); g.add(s.m);
  rbox(g, [w + 0.05, h + 0.05, 0.05], [0, 0, -0.03], CM.soft, 0.02, false); if (hood) { const pts = []; for (let i = 0; i <= 14; i++) { const a = PI * i / 14; pts.push(new THREE.Vector3(Math.cos(a) * (w / 2 + 0.03), h * 0.36 + Math.sin(a) * h * 0.34, 0)); } const hd = mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.016, 8), CM.soft, [0, 0, 0.028], [0, 0, 0], false); hd.scale.z = 2.6; } freeze(g);
  const st = { r: 0.25, v: 0 }, base = clBase(max); let t = 9;
  return { g, update(dt, v) {
    st.r = lerp(st.r, 0.24 + (v.thr || 0) * 0.42 + Math.min(0.2, Math.abs(v.vf || v.spd || 0) * 0.02) - 0.1 * (v.lug || 0), 1 - Math.exp(-5 * dt)); st.v = lerp(st.v, Math.abs(v.vf || v.spd || 0) * 3.6 / max, 1 - Math.exp(-8 * dt)); t += dt; if (t < 0.07) return; t = 0;
    const c = s.c, fu = v.fuel === undefined ? 0.8 : v.fuel / 100, km = Math.round(st.v * max), rev = (v.vf ?? v.spd ?? 0) < -0.15; c.drawImage(base, 0, 0);
    needle(c, 262, 62, 44, fu); needle(c, 378, 62, 44, 0.52 + 0.1 * st.r); needle(c, 118, 132, 104, st.r); needle(c, 522, 132, 104, st.v);
    c.fillStyle = '#0f1c24'; c.fillRect(238, 118, 164, 74); c.strokeStyle = '#33505f'; c.lineWidth = 2; c.strokeRect(238, 118, 164, 74); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#bfeaff'; c.font = 'bold 34px Arial'; c.fillText(km, 290, 146); c.font = '12px Arial'; c.fillText('km/soat', 290, 172); c.font = 'bold 34px Arial'; c.fillStyle = rev ? '#ffb74d' : '#7ee081'; c.fillText(rev ? 'R' : km > 0 ? 'D' : 'N', 366, 146); c.font = '12px Arial'; c.fillStyle = '#bfeaff'; const hr = G.state?.hour ?? 9; c.fillText(String(Math.floor(hr)).padStart(2, '0') + ':' + String(Math.floor(hr % 1 * 60)).padStart(2, '0'), 366, 172);
    const L = [['⚠', '#ff3b30', v.sink > 0.4 || (v.fuel !== undefined && v.fuel < 12)], ['(P)', '#ff3b30', !!(v.inp && v.inp.brake) || (!v.inp && !km)], ['⛽', '#ffb300', v.fuel !== undefined && v.fuel < 15], ['☀', '#34c759', !!(v.head && v.head.intensity > 0)], ['⇪', '#2f80ff', (v.bedA || 0) > 0.03 || !!v.arm], ['⛭', '#ffb300', !!v.lock || (v.wslip || 0) > 0.2]];
    L.forEach(([i, col, on], k) => { c.fillStyle = on ? col : '#23272c'; c.font = 'bold 19px "Segoe UI Symbol",Arial'; c.fillText(i, 206 + k * 46, 226); }); s.tex.needsUpdate = true;
  } };
}

/* ---------------- Monitor ---------------- */
const rearRT = new THREE.WebGLRenderTarget(320, 200), rearCam = new THREE.PerspectiveCamera(78, 1.6, 0.2, 260);
export function monitor(parent, w, pos, eye, o = {}) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g); face(g, eye); const h = w * 0.625, s = canvasScreen(w, h, 384, 240); g.add(s.m);
  rbox(g, [w + 0.035, h + 0.05, 0.035], [0, -0.006, -0.019], CM.gloss, 0.012, false); for (let i = 0; i < 6; i++) rbox(g, [w / 8, 0.011, 0.008], [(i - 2.5) * w / 6.6, -h / 2 - 0.014, 0.001], i ? CM.grey : IM.red, 0.003, false);
  if (o.stem) { const st = cyl(g, 0.012, 0.012, o.stem, [0, -h / 2 - o.stem / 2, -0.035], CM.rub, [0, 0, 0], 10, false); void st; } freeze(g);
  const rm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: rearRT.texture })); rm.position.z = 0.001; rm.visible = false; rm.userData.keep = true; rm.material.map.repeat.x = -1; rm.material.map.offset.x = 1; rm.material.map.wrapS = THREE.RepeatWrapping; g.add(rm); let t = 9;
  return { g, rm, update(dt, v) { t += dt; if (t < 0.12) return; t = 0; monDraw(s.c, 384, 240, v); s.tex.needsUpdate = true; } };
}
const bar = (c, x, y, w, h, k, col) => { c.fillStyle = '#1b2a35'; c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, w * clamp(k, 0, 1), h); };
const tilt = (c, x, y, v) => { const r = v.group.rotation; for (const [i, a, l] of [[0, -r.x, 'old'], [1, r.z, 'yon']]) { const X = x + i * 66; c.save(); c.translate(X, y); c.strokeStyle = '#35505f'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 25, 0, 7); c.stroke(); c.rotate(a); c.strokeStyle = Math.abs(a) > 0.25 ? '#ff5a4d' : '#7ee081'; c.lineWidth = 4; c.beginPath(); c.moveTo(-21, 0); c.lineTo(21, 0); c.stroke(); c.restore(); c.fillStyle = '#cfe3ee'; c.font = 'bold 12px Arial'; c.textAlign = 'center'; c.fillText(l + ' ' + Math.round(Math.abs(a) * 57.3) + '°', X, y + 40); } };
function monDraw(c, w, h, v) {
  c.fillStyle = '#0a141c'; c.fillRect(0, 0, w, h); const crane = v.name === 'Kran'; c.fillStyle = '#f2b400'; c.fillRect(0, 0, w, 28); c.fillStyle = '#111'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = 'bold 17px Arial'; c.fillText(crane ? 'YUK MOMENTI' : v.name.toUpperCase(), 10, 15); const hr = G.state?.hour ?? 9; c.textAlign = 'right'; c.fillText(String(Math.floor(hr)).padStart(2, '0') + ':' + String(Math.floor(hr % 1 * 60)).padStart(2, '0'), w - 10, 15);
  const tx = (s, x, y, f = 16, col = '#e8f1f8') => { c.textAlign = 'left'; c.fillStyle = col; c.font = `bold ${f}px Arial`; c.fillText(s, x, y); };
  if (v.boom && v.stick) {          // ekskavator yoki yog'och krani: strela sxemasi, chuqurlik
    const K = 15, ox = 46, oy = 150, p = [[0, 0]]; let a = v.boomA, x = 0, y = 1.2; p[0] = [0, y]; const b1 = v.isExc ? 5.6 : 5.3, b2 = v.isExc ? 2.95 : 4.6; x += Math.cos(a) * b1; y += Math.sin(a) * b1; p.push([x, y]); a -= v.stickA; x += Math.cos(a) * b2; y += Math.sin(a) * b2; p.push([x, y]);
    c.strokeStyle = '#4a3a24'; c.lineWidth = 3; c.beginPath(); c.moveTo(10, oy); c.lineTo(250, oy); c.stroke(); c.strokeStyle = '#2b4353'; c.lineWidth = 1; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(10, oy + i * K); c.lineTo(250, oy + i * K); c.stroke(); }
    c.fillStyle = '#5a6670'; c.fillRect(ox - 24, oy - 12, 46, 10); c.fillStyle = '#8b97a1'; c.fillRect(ox - 20, oy - 34, 32, 22); c.strokeStyle = '#ffd000'; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); p.forEach(([X, Y], i) => i ? c.lineTo(ox + X * K, oy - Y * K) : c.moveTo(ox + X * K, oy - Y * K)); c.stroke(); c.fillStyle = '#ff7a2a'; c.beginPath(); c.arc(ox + x * K, oy - y * K, 7, 0, 7); c.fill();
    const tp = v.tip || v.gp; let d = 0; if (tp) { tp.getWorldPosition(_p); d = _p.y - v.group.position.y; } tx('Uchi', 268, 52, 13, '#8fb3c9'); tx((d >= 0 ? '+' : '') + d.toFixed(2) + ' m', 268, 74, 22, d < 0 ? '#7fd3ff' : '#fff'); if (v.load !== undefined && v.isExc) { tx("Cho'mich", 268, 102, 13, '#8fb3c9'); tx(Math.round(v.load / v.cap * 100) + '%', 268, 124, 22); bar(c, 268, 138, 104, 10, v.load / v.cap, '#ffd000'); } else { tx('Xoda', 268, 102, 13, '#8fb3c9'); tx((v.held || 0) + ' ta', 268, 124, 22); tx(v.closed ? 'YOPIQ' : 'OCHIQ', 268, 148, 14, v.closed ? '#ffb74d' : '#7ee081'); }
    tx('Aylanish ' + Math.round(((v.swing * 57.3) % 360 + 360) % 360) + '°', 268, 172, 14, '#cfe3ee');
  } else if (crane) {
    const L = 9 + v.ext, R = v.radius(), cap = v.capAt(R), q = v.held ? v.held.t ?? 2.5 : 0, k = q / cap, K = 7.4, ox = 40, oy = 196; c.strokeStyle = '#2b4353'; c.lineWidth = 1; for (let r = 4; r <= 16; r += 4) { c.beginPath(); c.arc(ox, oy, r * K, -PI2, 0); c.stroke(); } c.fillStyle = '#8b97a1'; c.fillRect(ox - 26, oy - 10, 52, 12);
    const bx = ox + Math.cos(v.boomA) * L * K, by = oy - 14 - Math.sin(v.boomA) * L * K; c.strokeStyle = '#ffd000'; c.lineWidth = 6; c.beginPath(); c.moveTo(ox, oy - 14); c.lineTo(bx, by); c.stroke(); c.strokeStyle = '#dfe8ee'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, Math.min(oy, by + v.cable * K)); c.stroke(); if (q) { c.fillStyle = '#ff7a2a'; c.fillRect(bx - 6, Math.min(oy, by + v.cable * K), 12, 10); }
    tx(`Strela ${L.toFixed(1)} m · ${Math.round(v.boomA * 57.3)}°`, 196, 50, 15); tx(`Radius ${R.toFixed(1)} m`, 196, 74, 15); tx(`Yuk ${q.toFixed(1)} / ${cap.toFixed(1)} t`, 196, 100, 18, k > 0.95 ? '#ff5a4d' : '#fff'); bar(c, 196, 114, 176, 18, k, k > 0.95 ? '#ff3b30' : k > 0.75 ? '#ffb300' : '#34c759'); tx(`Tros ${v.cable.toFixed(1)} m`, 196, 152, 15); tx(v.out > 0.95 ? '● Tayanchlar tushgan' : "○ Tayanchlar yo'q", 196, 176, 14, v.out > 0.95 ? '#7ee081' : '#ffb74d'); tx(v.byp ? '⚠ HIMOYA O\'CHIQ' : 'Himoya yoqilgan', 196, 200, 14, v.byp ? '#ff5a4d' : '#8fb3c9');
  } else {
    tilt(c, 48, 72, v); const row = (n, l, s, k, col) => { const y = 52 + n * 42; tx(l, 178, y, 13, '#8fb3c9'); c.textAlign = 'right'; c.fillStyle = '#fff'; c.font = 'bold 17px Arial'; c.fillText(s, 372, y); bar(c, 178, y + 12, 194, 9, k, col); };
    if (v.name === 'Buldozer') { row(0, 'Otval', (v.bladeH * 100).toFixed(0) + ' sm', (v.bladeH + 0.32) / 1.37, '#f5b800'); row(1, 'Otval oldida', (v.load || 0).toFixed(1) + ' m³', (v.load || 0) / 6, '#ffb74d'); row(2, 'Riper', Math.max(0, (v.rip - 0.52) * 100).toFixed(0) + ' sm', v.rip, '#8fb3c9'); }
    else if (v.name === 'Frontal yuklagich') { row(0, "Cho'mich", (v.load || 0).toFixed(2) + ' m³', v.load / v.cap, '#ffd000'); row(1, 'Strela', Math.round((v.lift + 0.45) / 1.35 * 100) + '%', (v.lift + 0.45) / 1.35, '#7fd3ff'); row(2, 'Burilish', Math.round(v.art * 57.3) + '°', Math.abs(v.art) / 0.7, '#7ee081'); }
    else if (v.name === 'Katok') { row(0, 'Zichlik', Math.round(80 + 20 * v.dens) + '%', v.dens, v.dens > 0.59 ? '#34c759' : '#ffb74d'); row(1, 'Titratish', v.vib ? 'YOQILGAN' : "o'chiq", v.vk, '#ffb74d'); row(2, 'Namlik', Math.round((v.wet || 0) * 100) + '%', v.wet || 0, '#7fd3ff'); }
    else if (v.name === 'Traktor') { row(0, 'Osma', Math.round(v.lift * 100) + '%', v.lift, '#7ee081'); row(1, 'Asbob', v.imp ? v.imp.name : "yo'q", v.imp ? 1 : 0, '#ffb74d'); row(2, 'Sirpanish', Math.round((v.wslip || 0) * 100) + '%', v.wslip || 0, '#ff8a80'); }
    else if (v.loadT && v.cap) { const l = v.loadT(), cp = v.cap(); row(0, 'Yuk', l.toFixed(1) + ' / ' + cp + ' t', l / cp, l > cp ? '#ff5a4d' : '#ffb74d'); row(1, 'Kuzov', Math.round((v.bedA || 0) * 57.3) + '°', (v.bedA || 0) / 0.9, '#7fd3ff'); row(2, "Yoqilg'i", (v.fuel ?? 80).toFixed(0) + ' L', (v.fuel ?? 80) / 100, '#4fc3f7'); }
    else { row(0, 'Yuk', (v.nLogs ?? 0) + ' ta', (v.nLogs ?? 0) / 24, '#ffb74d'); row(1, 'Gidravlika', v.arm ? 'ishda' : 'tayyor', v.arm ? 1 : 0.2, '#7ee081'); }
  }
  c.fillStyle = '#0f2029'; c.fillRect(0, 214, w, 26); tx('Suv ' + (82 + (v.lug || 0) * 9 | 0) + '°   Moy ' + (4.1 + (v.thr || 0) * 0.8).toFixed(1) + ' bar   Gidr ' + (v.arm ? 210 + (v.lug || 0) * 110 | 0 : 38) + ' bar', 10, 227, 12, '#8fb3c9'); if (v.sink > 0.4) tx('⚠ BOTYAPTI', 280, 227, 13, '#ff5a4d');
}

/* ---------------- Tirsak konsoli, pedallar, mayda buyumlar ---------------- */
const podP = [[-0.26, 0.3], [-0.26, 0.5], [-0.2, 0.53], [0.12, 0.53], [0.3, 0.49], [0.4, 0.44], [0.4, 0.36], [0.2, 0.3], [0.0, 0.27]];
function armPod(g, sd, x, o) {
  mesh(g, sideProfile(podP, 0.17, 0.022), CM.soft, [x, 0, 0], [0, 0, 0], false); mesh(g, sideProfile([[-0.24, 0.02], [-0.24, 0.32], [0.16, 0.32], [0.08, 0.02]], 0.13, 0.015), CM.grey, [x, 0, 0], [0, 0, 0], false);
  const pad = rbox(g, [0.1, 0.05, 0.32], [x + sd * 0.005, 0.585, -0.08], CM.fab, 0.022, false); void pad; for (const z of [-0.2, 0.02]) cyl(g, 0.012, 0.012, 0.05, [x, 0.545, z], MAT.steelDark, [0, 0, 0], 8, false);
  rockers(g, 3, 1, 0.036, 0.042, [x, 0.522, 0.135], [-PI2 + 0.1, 0, PI], sd > 0 ? 2 : 7); if (o.dialK !== false) { cyl(g, 0.019, 0.022, 0.018, [x + sd * -0.05, 0.505, 0.345], CM.gloss, [0.25, 0, 0], 18, false); box(g, [0.004, 0.004, 0.016], [x + sd * -0.05, 0.517, 0.35], MAT.white, false); cyl(g, 0.01, 0.011, 0.012, [x + sd * 0.055, 0.503, 0.345], sd > 0 ? CM.grn : IM.red, [0.25, 0, 0], 14, false); }
}
function travelPedals(g, x, z) {
  const mk = s => { const p = new THREE.Group(); p.position.set(x + s * 0.1, 0.06, z); g.add(p); cyl(p, 0.011, 0.013, 0.5, [0, 0.25, 0.02], CM.rub, [-0.12, 0, 0], 10, false); const k = mesh(p, new THREE.CapsuleGeometry(0.019, 0.09, 4, 12), CM.rub, [0, 0.53, -0.045], [-0.12, 0, 0], false); void k; const t = rbox(p, [0.1, 0.022, 0.26], [0, 0.03, 0.05], CM.rub, 0.008, false); t.rotation.x = -0.25; for (let i = 0; i < 5; i++) { const b = box(p, [0.088, 0.005, 0.012], [0, 0.03 + i * 0.0115 + 0.0, -0.04 + i * 0.045], MAT.steelDark, false); b.rotation.x = -0.25; } freeze(p); return p; };
  return [mk(1), mk(-1)];
}
export function pedals(g, x, z, y = 0, list = [[-0.12, 0.075, 0.2], [0.03, 0.1, 0.11], [0.17, 0.08, 0.11]]) {
  return list.map(([dx, w, h]) => { const p = new THREE.Group(); p.position.set(x + dx, y + 0.24, z + 0.12); g.add(p); cyl(p, 0.009, 0.009, 0.2, [0, -0.09, -0.01], MAT.steelDark, [0.15, 0, 0], 8, false); const b = rbox(p, [w, h, 0.02], [0, -0.17, -0.045], CM.rub, 0.006, false); b.rotation.x = 0.6; for (let i = 0; i < 4; i++) { const r = box(p, [w * 0.85, 0.005, 0.005], [0, -0.17 + (i - 1.5) * h * 0.2, -0.058 + (i - 1.5) * h * 0.14], MAT.steel, false); r.rotation.x = 0.6; } freeze(p); return p; });
}
function vent(g, pos, rot, w = 0.12, h = 0.06) { const v = new THREE.Group(); v.position.set(...pos); v.rotation.set(...rot); g.add(v); rbox(v, [w, h, 0.02], [0, 0, 0], CM.gloss, 0.008, false); for (let i = 0; i < 4; i++) box(v, [w * 0.86, 0.004, 0.012], [0, (i - 1.5) * h * 0.21, 0.01], CM.grey, false).rotation.x = 0.5; freeze(v); }
function extinguisher(g, p) { cyl(g, 0.045, 0.045, 0.26, [p[0], p[1] + 0.13, p[2]], IM.red, [0, 0, 0], 18, false); mesh(g, new THREE.SphereGeometry(0.045, 16, 8, 0, 7, 0, PI2), IM.red, [p[0], p[1] + 0.26, p[2]], [0, 0, 0], false); cyl(g, 0.014, 0.014, 0.05, [p[0], p[1] + 0.32, p[2]], MAT.steel, [0, 0, 0], 10, false); rbox(g, [0.02, 0.014, 0.1], [p[0], p[1] + 0.35, p[2]], CM.rub, 0.004, false); box(g, [0.05, 0.07, 0.002], [p[0], p[1] + 0.14, p[2] + 0.0455], CM.paper, false); }
function cupHolder(g, p) { cyl(g, 0.045, 0.04, 0.05, [p[0], p[1], p[2]], CM.rub, [0, 0, 0], 20, false); cyl(g, 0.036, 0.029, 0.1, [p[0], p[1] + 0.05, p[2]], CM.cup, [0, 0, 0], 22, false); cyl(g, 0.038, 0.038, 0.012, [p[0], p[1] + 0.105, p[2]], CM.rub, [0, 0, 0], 22, false); cyl(g, 0.0365, 0.033, 0.04, [p[0], p[1] + 0.05, p[2]], CM.org, [0, 0, 0], 22, false); }
/** Oynaga osilgan archa shaklidagi hidlagich — mashina tebranganda silkinadi */
function pendant(g, p) { const o = new THREE.Group(); o.position.set(...p); g.add(o); box(o, [0.0015, 0.09, 0.0015], [0, -0.045, 0], MAT.white, false); for (let i = 0; i < 3; i++) { const m = mesh(o, new THREE.CylinderGeometry(0.004, 0.026 - i * 0.005, 0.032, 3), CM.grn, [0, -0.145 + i * 0.022, 0], [0, 0, 0], false); m.scale.z = 0.12; } box(o, [0.008, 0.015, 0.002], [0, -0.168, 0], CM.org, false); freeze(o); return { o, a: 0, b: 0, va: 0, vb: 0 }; }
function overhead(g, y, zf, hw, o) {
  rbox(g, [Math.min(0.62, hw * 1.3), 0.075, 0.17], [o.ox || 0, y - 0.045, zf - 0.14], CM.grey, 0.02, false);
  const f = new THREE.Group(); f.position.set(o.ox || 0, y - 0.055, zf - 0.232); f.rotation.set(0.25, PI, 0); g.add(f); rbox(f, [0.19, 0.05, 0.012], [0.1, 0, 0], CM.gloss, 0.005, false); box(f, [0.1, 0.018, 0.002], [0.1, 0.006, 0.0075], new THREE.MeshBasicMaterial({ color: 0x2fc7ff }), false); for (const x of [0.02, 0.18]) cyl(f, 0.011, 0.012, 0.014, [x, 0, 0.01], CM.grey, [PI2, 0, 0], 16, false); freeze(f); rockers(g, 4, 1, 0.034, 0.042, [(o.ox || 0) + 0.12, y - 0.058, zf - 0.234], [0.25, PI, 0], 4);
  for (const s of [-1, 1]) { const x = (o.ox || 0) + s * Math.min(0.4, hw * 0.8); cyl(g, 0.045, 0.05, 0.02, [x, y - 0.02, zf - 0.42], CM.soft, [0, 0, 0], 22, false); for (let i = 0; i < 3; i++) mesh(g, new THREE.TorusGeometry(0.012 + i * 0.011, 0.002, 5, 20), CM.grey, [x, y - 0.031, zf - 0.42], [PI2, 0, 0], false); }
  const vz = rbox(g, [hw * 1.7, 0.012, 0.13], [0, y - 0.05, zf - 0.02], CM.soft, 0.005, false); vz.rotation.x = 0.35; rbox(g, [0.12, 0.014, 0.05], [0, y - 0.012, zf - 0.62], MAT.white, 0.005, false);
}
/** Kabina ichi: sd tomonlar konsoli, joystiklar, monitor. o: hw — yarim en, zf — old oynagacha, h — ship balandligi, eye — ko'z nuqtasi */
export function opInterior(t, cx, fy, sz, o = {}) {
  const g = new THREE.Group(); g.position.set(cx, fy, sz); t.add(g); const hw = o.hw || 0.47, zf = o.zf || 1, h = o.h || 1.75, ey = o.eye || 1.27, E = [0, ey, -0.02], ck = { cabs: [g] };
  seat(g); box(g, [hw * 2 - 0.02, 0.012, zf + 0.3], [0, 0.03, zf / 2 - 0.25], CM.mat, false); for (let i = 0; i < 9; i++) box(g, [hw * 1.7, 0.006, 0.012], [0, 0.038, 0.34 + i * (zf - 0.42) / 9], CM.rub, false);
  const cxp = Math.min(0.34, hw - 0.1); if (o.pods !== 0) { armPod(g, 1, cxp, o); armPod(g, -1, -cxp, o); }
  if (o.joy !== 0) { ck.jl = joystick(g, [cxp, 0.485, 0.285], 1); ck.jr = joystick(g, [-cxp, 0.485, 0.285], -1); }
  // qizil xavfsizlik richagi (chapda), kamar tutqichi
  if (o.joy !== 0) { const l = cyl(g, 0.009, 0.009, 0.2, [cxp + 0.075, 0.52, 0.36], IM.red, [0.7, 0, 0], 10, false); void l; mesh(g, new THREE.CapsuleGeometry(0.014, 0.05, 4, 10), IM.red, [cxp + 0.075, 0.6, 0.435], [0.7, 0, 0], false); }
  // oldingi pastki panel, isitgich teshiklari, oyoq tayanchi
  if (o.front !== 0) { mesh(g, sideProfile([[zf - 0.02, 0.03], [zf - 0.02, 0.36], [zf - 0.09, 0.36], [zf - 0.17, 0.27], [zf - 0.2, 0.03]], hw * 1.86, 0.015), CM.soft, [0, 0, 0], [0, 0, 0], false); for (const s of [-1, 1]) vent(g, [s * hw * 0.62, 0.3, zf - 0.148], [-0.75, PI, 0], 0.13, 0.055); }
  // o'ng ustundagi boshqaruv paneli: monitor, tugmalar, iqlim
  if (o.side !== 0) {
    const X = -(hw - 0.05); mesh(g, sideProfile([[-0.3, 0.03], [-0.3, 0.6], [0.05, 0.62], [0.3, 0.66], [zf - 0.22, 0.6], [zf - 0.1, 0.03]], 0.09, 0.02), CM.grey, [X, 0, 0], [0, 0, 0], false); const zz = o.sidez || 0.42;
    rockers(g, 4, 2, 0.038, 0.046, [X + 0.055, 0.56, zz], [0, PI2, 0], 1); for (let i = 0; i < 3; i++) { cyl(g, 0.017, 0.019, 0.02, [X + 0.058, 0.46, zz - 0.07 + i * 0.07], CM.gloss, [0, 0, PI2], 18, false); box(g, [0.004, 0.014, 0.003], [X + 0.069, 0.464, zz - 0.07 + i * 0.07], MAT.white, false); } vent(g, [X + 0.05, 0.36, zz], [0, PI2, 0]);
  }
  const mp = o.mon || [-(hw - 0.14), 0.79, zf - 0.3]; ck.mon = monitor(g, o.mw || 0.24, o.pods === 0 ? mp : [mp[0] - 0.02, mp[1] + 0.07, Math.min(mp[2] + 0.17, zf - 0.13)], E, { stem: o.stem ?? 0.12 }); if (o.pods !== 0) ck.mon.g.scale.setScalar(0.86);
  if (o.over !== 0) cutParts(g, () => overhead(g, h, o.ozf || zf - 0.32, hw, o));                       // tepadagi pult va soyabon olib tashlandi: oldi ochiq
  extinguisher(g, [hw - 0.08, 0.04, -0.28]); cupHolder(g, [hw - 0.07, 0.5, o.cupz ?? 0.08]);
  if (o.pend !== 0) ck.pend = pendant(g, [hw * 0.72, h - 0.07, o.ozf ? o.ozf - 0.06 : zf - 0.4]);
  if (o.tracks) { [ck.tl, ck.tr] = travelPedals(g, 0, zf - 0.34); for (const s of [-1, 1]) rbox(g, [0.1, 0.02, 0.2], [s * 0.3, 0.06, zf - 0.32], CM.rub, 0.006, false).rotation.x = -0.35; }
  if (o.wheel) wheelStation(g, ck, o, E, zf, hw);
  freeze(g); return ck;
}
function wheelStation(g, ck, o, E, zf, hw) {
  const w = o.wheel, y = w.y ?? 0.8, z = w.z ?? 0.5, x = w.x || 0; ck.wheel = wheel(g, [x, y, z], [x, y + 0.62, z - (w.back ?? 0.62)], w.r || 0.2, { knob: w.knob });
  const cz = w.cz ?? Math.min(zf - 0.16, z + 0.3), cy = w.cy ?? y + 0.06; ck.cl = cluster(g, w.cw || 0.34, [x, cy, cz], [x, E[1], E[2]], w.max || 60);
  mesh(g, sideProfile([[z + 0.04, 0.03], [z + 0.02, y - 0.24], [cz - 0.03, cy - 0.08], [cz + 0.07, cy - 0.05], [cz + 0.07, 0.03]], w.pw || 0.22, 0.03), CM.soft, [x, 0, 0], [0, 0, 0], false);
  if (w.dash) { const d = hw * 2 - 0.04, cp = cy - 0.1; mesh(g, sideProfile([[cz - 0.02, cp - 0.24], [cz - 0.06, cp - 0.06], [cz - 0.02, cp + 0.03], [zf - 0.03, cp + 0.06], [zf - 0.02, cp - 0.26]], d, 0.03), CM.soft, [0, 0, 0], [0, 0, 0], false); for (const s of [-1, 1]) { vent(g, [s * (hw - 0.14), cp - 0.03, cz - 0.075], [-0.2, PI, 0], 0.14, 0.06); if (hw > 0.5) rockers(g, 5, 1, 0.036, 0.044, [s * (hw * 0.55), cp - 0.03, cz - 0.078], [-0.2, PI, 0], s > 0 ? 3 : 9); } }
  const P = pedals(g, x, cz - 0.24, 0.03 + (o.pedY || 0), w.ped || [[-0.17, 0.075, 0.2], [0.14, 0.1, 0.11]]); ck.gas = P[0]; ck.brake = P[1];
}

/* ---------------- Yuk mashinasi saloni (Kamaz, lesovoz, avtokran haydovchi kabinasi) ---------------- */
export function truckInterior(g, wiper) {
  const ck = { wst: { ph: 0 }, wipers: [] }, c = new THREE.Group(); g.add(c); ck.cabs = [c]; const X = 0.55, E = [X, 2.82, 2.42];
  box(c, [2.2, 0.04, 2.2], [0, 1.5, 2.85], IM.floor, false); box(c, [2.2, 0.03, 1.92], [0, 3.105, 2.86], IM.liner, false); box(c, [2.2, 1.65, 0.03], [0, 2.33, 1.82], CM.grey, false); rbox(c, [0.62, 0.3, 1.0], [0, 1.64, 2.95], CM.soft, 0.06, false); for (const s of [-1, 1]) box(c, [0.5, 0.012, 0.9], [s * 0.58, 1.527, 3.05], CM.mat, false);
  for (const sd of [-1, 1]) {
    const W = sd * 1.1; box(c, [0.04, 0.9, 1.92], [W, 1.97, 2.76], CM.grey, false); mesh(c, sideProfile([[2.45, 1.7], [2.5, 2.2], [2.7, 2.3], [3.45, 2.3], [3.55, 2.15], [3.45, 1.7]], 0.05, 0.02), CM.soft, [sd * 1.065, 0, 0], [0, 0, 0], false); rbox(c, [0.09, 0.06, 0.5], [sd * 1.04, 2.2, 2.95], CM.fab, 0.025, false);
    rbox(c, [0.02, 0.035, 0.13], [sd * 1.035, 2.25, 3.35], MAT.chrome, 0.008, false); rockers(c, 3, 1, 0.034, 0.04, [sd * 1.02, 2.245, 3.12], [-PI2, 0, -sd * PI2], 5); mesh(c, new THREE.TorusGeometry(0.075, 0.006, 6, 26), CM.grey, [sd * 1.038, 1.9, 3.25], [0, PI2, 0], false); cyl(c, 0.07, 0.07, 0.006, [sd * 1.04, 1.9, 3.25], CM.rub, [0, 0, PI2], 24, false); rbox(c, [0.05, 0.1, 0.55], [sd * 1.05, 1.68, 2.95], CM.soft, 0.02, false);
    box(c, [0.04, 0.17, 1.92], [W, 3.12, 2.76], IM.liner, false); rbox(c, [0.06, 0.7, 0.4], [W, 2.76, 2.68], CM.grey, 0.025, false); rbox(c, [0.06, 0.7, 0.25], [W, 2.76, 1.93], CM.grey, 0.02, false);
    { const x = sd * 1.066; // eshik ustuni: mato qoplama, kamar g'altagi va tasmasi, tutqich, ilgak
      rbox(c, [0.02, 0.5, 0.27], [x, 2.75, 2.66], CM.fab, 0.01, false); for (const dy of [-0.255, 0.255]) rbox(c, [0.024, 0.012, 0.3], [x, 2.75 + dy, 2.66], CM.rub, 0.004, false);
      rbox(c, [0.035, 0.13, 0.07], [sd * 1.05, 2.93, 2.57], CM.soft, 0.012, false); rbox(c, [0.02, 0.03, 0.055], [sd * 1.03, 2.89, 2.57], MAT.chrome, 0.006, false); const b = box(c, [0.003, 1.02, 0.046], [sd * 1.035, 2.38, 2.53], CM.belt, false); b.rotation.x = 0.08; rbox(c, [0.03, 0.05, 0.06], [sd * 1.035, 2.4, 2.53], CM.rub, 0.008, false);
      mesh(c, new THREE.CapsuleGeometry(0.014, 0.3, 4, 10), CM.rub, [sd * 1.0, 2.74, 2.8], [0, 0, 0], false); for (const y of [2.59, 2.89]) rbox(c, [0.07, 0.035, 0.035], [sd * 1.035, y, 2.8], CM.rub, 0.01, false);
      rbox(c, [0.085, 0.05, 1.86], [sd * 1.09, 2.425, 2.78], CM.soft, 0.022, false); rbox(c, [0.03, 0.02, 1.0], [sd * 1.1, 2.455, 3.3], CM.rub, 0.006, false); rbox(c, [0.03, 0.024, 1.0], [sd * 1.09, 3.03, 3.3], CM.rub, 0.008, false);
      for (const [y, z] of [[2.52, 2.55], [2.98, 2.55], [2.52, 2.78], [2.98, 2.78], [1.62, 2.0], [1.62, 3.5]]) cyl(c, 0.009, 0.009, 0.006, [sd * (y < 2 ? 1.077 : 1.066), y, z], CM.gloss, [0, 0, PI2], 10, false); }
    { const L = Math.hypot(0.2, 0.74), m = rbox(c, [0.08, L, 0.1], [sd * 1.04, 2.73, 3.9], CM.grey, 0.03, false); m.rotation.x = Math.atan2(-0.2, 0.74); mesh(c, new THREE.CapsuleGeometry(0.014, 0.26, 4, 10), CM.rub, [sd * 0.985, 2.74, 3.83], [-0.26, 0, 0], false); }
    const vz = rbox(c, [0.56, 0.022, 0.17], [sd * 0.55, 3.12, 3.5], CM.grey, 0.008, false); vz.userData.cut = true; seat(c, sd * X, 2.36, 1.5);
  }
  // panel: to'lqinsimon profil, haydovchi tomonga burilgan markaziy qism
  mesh(c, sideProfile([[4.02, 1.7], [3.72, 1.72], [3.62, 1.95], [3.56, 2.16], [3.58, 2.26], [3.68, 2.33], [3.9, 2.37], [4.06, 2.36]], 2.16, 0.04), CM.soft, [0, 0, 0], [0, 0, 0], false); mesh(c, sideProfile([[3.6, 2.04], [3.548, 2.14], [3.548, 2.17], [3.62, 2.08]], 2.17, 0.004), CM.grey, [0, 0, 0], [0, 0, 0], false);
  ck.cl = cluster(c, 0.44, [X, 2.33, 3.55], E, 100); rbox(c, [0.6, 0.3, 0.2], [X, 2.19, 3.68], CM.soft, 0.06, false); for (const s of [-1, 1]) vent(c, [X + s * 0.32, 2.27, 3.575], [-0.25, PI, 0], 0.11, 0.075); vent(c, [-0.72, 2.24, 3.56], [-0.2, PI, 0], 0.15, 0.075); vent(c, [-0.98, 2.24, 3.56], [-0.2, PI, 0], 0.12, 0.075);
  const mc = new THREE.Group(); mc.position.set(0.02, 2.02, 3.5); mc.rotation.y = 0.32; c.add(mc); mesh(mc, sideProfile([[0.2, -0.5], [-0.02, -0.5], [-0.04, -0.1], [0.02, 0.24], [0.2, 0.27]], 0.42, 0.03), CM.soft, [0, 0, 0], [0, 0, 0], false);
  ck.mon = monitor(mc, 0.25, [0, 0.19, -0.085], [0.3, 0.75, -0.95], { stem: 0 }); const ry = [-0.1, PI, 0]; rockers(mc, 7, 1, 0.037, 0.044, [0, 0.02, -0.075], ry, 0); rbox(mc, [0.2, 0.05, 0.012], [0, -0.045, -0.079], CM.gloss, 0.005, false); box(mc, [0.1, 0.02, 0.003], [0, -0.04, -0.086], new THREE.MeshBasicMaterial({ color: 0xff8a2a }), false); for (const x of [-0.13, 0.13]) cyl(mc, 0.014, 0.016, 0.02, [x, -0.045, -0.082], CM.grey, [PI2, 0, 0], 18, false);
  for (let i = 0; i < 3; i++) { cyl(mc, 0.022, 0.025, 0.02, [-0.1 + i * 0.1, -0.12, -0.082], CM.grey, [PI2, 0, 0], 22, false); box(mc, [0.004, 0.018, 0.003], [-0.1 + i * 0.1, -0.115, -0.094], MAT.white, false); } rbox(mc, [0.036, 0.036, 0.012], [0.17, 0.09, -0.062], IM.red, 0.004, false); freeze(mc);
  mesh(c, sideProfile([[3.56, 1.78], [3.6, 2.06], [3.63, 1.96], [3.7, 1.74]], 0.62, 0.006), CM.grey, [-0.66, 0, 0], [0, 0, 0], false); rbox(c, [0.12, 0.018, 0.015], [-0.66, 2.0, 3.6], CM.gloss, 0.005, false); mesh(c, new THREE.CapsuleGeometry(0.013, 0.24, 4, 10), CM.rub, [-0.86, 2.3, 3.54], [0, 0, PI2], false);
  ck.wheel = wheel(c, [X, 2.27, 3.2], [X, 2.82, 2.66], 0.225, { lean: 0.25 }); const P = pedals(c, X, 3.42, 1.53); ck.gas = P[0]; ck.brake = P[1]; ck.clutch = P[2];
  ck.gear = stickLever(c, [0.2, 1.8, 3.05], 0.34, CM.rub, 0.026); ck.gear.rotation.z = -0.12; ck.dump = stickLever(c, [0.28, 1.8, 2.75], 0.17, CM.yel, 0.018); { const pb = stickLever(c, [0.12, 1.8, 2.72], 0.1, IM.red, 0.017); pb.rotation.x = -0.4; } ck.dumpK = 1;
  cupHolder(c, [0.02, 1.83, 3.3]); rbox(c, [0.2, 0.012, 0.28], [-0.1, 1.8, 2.75], CM.paper, 0.003, false); rbox(c, [0.21, 0.02, 0.05], [-0.1, 1.806, 2.88], CM.blu, 0.004, false); extinguisher(c, [-0.22, 1.53, 2.05]);
  cutParts(c, () => overhead(c, 3.17, 3.72, 0.6, { ox: 0 })); ck.pend = pendant(c, [0.12, 3.08, 3.68]);
  // ko'rpa va parda ortda
  rbox(c, [2.1, 0.1, 0.2], [0, 2.36, 1.93], CM.fab2, 0.04, false); for (let i = 0; i < 9; i++) cyl(c, 0.022, 0.022, 0.62, [-0.96 + i * 0.04, 2.8, 1.88], CM.fab, [0, 0, 0], 8, false);
  freeze(c); for (const x of [0.5, -0.62]) ck.wipers.push({ arm: wiper(g, [x, 2.4, 4.075], 0.62, -0.268), rest: PI2 + 0.06, dir: -1, sweep: 1.45 }); return ck;
}

/* ---------------- Jonlantirish ---------------- */
const k01 = (a, b, k) => lerp(a, b, k);
export function cabAnim(v, dt, inCab) {
  const ck = v.ck; if (!ck) return; const i = v.inp || {}, k = 1 - Math.exp(-12 * dt), vf = v.vf ?? v.spd ?? 0, brk = i.brake || (i.y && vf * i.y < -0.5);
  if (ck.wheel) ck.wheel.rotation.z = (v.steer || 0) * (ck.whK || 4.2); if (ck.gas) ck.gas.rotation.x = k01(ck.gas.rotation.x, !brk && i.y ? Math.abs(i.y) * 0.35 : 0, k); if (ck.brake) ck.brake.rotation.x = k01(ck.brake.rotation.x, brk ? 0.32 : 0, k);
  if (ck.gear) ck.gear.rotation.x = k01(ck.gear.rotation.x, vf < -0.2 || (i.y < 0 && vf < 0.3) ? -0.26 : Math.abs(vf) > 0.2 ? 0.24 : 0, 0.15); if (ck.dump) ck.dump.rotation.x = k01(ck.dump.rotation.x, i.dumpUp ? -0.45 : i.dumpDown ? 0.45 : 0, 0.2);
  if (ck.map) ck.map(i, k, v);
  if (ck.pend) { const p = ck.pend, ax = clamp((vf - (p.l || 0)) / Math.max(dt, 1e-3), -6, 6); p.l = vf; p.va += (-38 * p.a - 1.6 * p.va - ax * 2.2 + (Math.random() - 0.5) * Math.abs(vf) * 6) * dt; p.vb += (-38 * p.b - 1.6 * p.vb + (v.steer || 0) * vf * 1.6 + (Math.random() - 0.5) * (4 + Math.abs(vf) * 6)) * dt; p.a = clamp(p.a + p.va * dt, -0.8, 0.8); p.b = clamp(p.b + p.vb * dt, -0.8, 0.8); p.o.rotation.set(-p.a - v.group.rotation.x, 0, p.b - v.group.rotation.z); }
  if (!inCab) return; if (ck.cl) ck.cl.update(dt, v); if (ck.mon1) ck.mon1.update(dt, v); if (ck.mon) { ck.mon.update(dt, v); ck.mon.rm.visible = vf < -0.15 || (i.y < 0 && Math.abs(vf) < 0.2 && !!ck.rear); }
}
/* ---------------- Orqa kamera va yon ko'zgular: kabina ko'rinishida haqiqiy aks ---------------- */
const mirRT = [0, 1].map(() => { const r = new THREE.WebGLRenderTarget(200, 340); r.texture.wrapS = THREE.RepeatWrapping; r.texture.repeat.x = -1; r.texture.offset.x = 1; return r; }), mirMat = mirRT.map(r => new THREE.MeshBasicMaterial({ map: r.texture, color: 0xe4eaee })), mirCam = new THREE.PerspectiveCamera(34, 200 / 340, 0.6, 320);
let mirV = null, mirL = [], hid = [], tick = 0;
/** Kechasi kabina ichi xira yoritiladi: panel va ustunlar qop-qora bo'lib qolmaydi */
let glowK = -1; export function cabGlow(k) { k = Math.round(k * 50) / 50; if (k === glowK) return; glowK = k; for (const m of [CM.soft, CM.grey, CM.fab, CM.fab2, CM.rub, IM.dash, IM.panel, IM.seat]) if (m && m.emissive) m.emissive.copy(m.color).multiplyScalar(k); }
function setMirrors(v) {
  for (const [m, o] of mirL) m.material = o; mirL = []; for (const m of hid) m.visible = true; hid = []; mirV = v; if (!v) return; if (v.ck && v.ck.cabs) for (const c of v.ck.cabs) c.visible = true;
  v.group.traverse(m => { if (m.userData.nocab && m.visible) { hid.push(m); m.visible = false; } });                     // quvur va panjaralar oldni to'smaydi
  v.group.traverse(m => { if (m.isMesh && m.material === MAT.mirror && !m.userData.nocab) { m.updateWorldMatrix(true, false); m.getWorldPosition(_p); v.group.worldToLocal(_p); const L = _p.x > (v.cabView().pos[0] || 0) * (v.cabView().frame === v.group ? 1 : 0) ? 0 : 1; mirL.push([m, MAT.mirror, L]); m.material = mirMat[L]; } });
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
function shoot(rt, cam) { const a = renderer.shadowMap.autoUpdate, r0 = renderer.getRenderTarget(), tm = renderer.toneMapping; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(r0); renderer.shadowMap.autoUpdate = a; renderer.toneMapping = tm; }
export function cabRender(v, inCab) {
  if (!inCab) { if (mirV) setMirrors(null); return; } if (mirV !== v) setMirrors(v); tick++; const cv = v.cabView(), fr = cv.frame, ck = v.ck;
  if (ck && ck.mon && ck.mon.rm.visible) { if (tick % 2 === 0) { const bz = -(v.halfL + 0.15), y = v.rearY ? v.rearY : v.name === 'Ekskavator' || v.name === "Yog'och krani" ? 1.3 : 1.9; fr.updateWorldMatrix(true, false); _v.set(fr === v.group ? 0 : -0, y, fr === v.group ? bz : -(v.rearZ || 2.6)).applyMatrix4(fr.matrixWorld); rearCam.position.copy(_v); _w.set(0, y - 2.4, (fr === v.group ? bz : -(v.rearZ || 2.6)) - 6).applyMatrix4(fr.matrixWorld); rearCam.lookAt(_w); ck.mon.rm.visible = false; shoot(rearRT, rearCam); ck.mon.rm.visible = true; } }
  else if (mirL.length && Q.shadow >= 2048 && Q.grass >= 40000) { const L = tick & 1, e = mirL.find(m => m[2] === L); if (!e) return; const m = e[0]; m.getWorldPosition(_v); fr.getWorldQuaternion(_q); mirCam.position.copy(_v).add(_w.set(L ? -0.12 : 0.12, 0, -0.25).applyQuaternion(_q)); _w.set(L ? -0.16 : 0.16, -0.12, -1).applyQuaternion(_q).add(mirCam.position); mirCam.lookAt(_w); for (const q of mirL) q[0].visible = false; shoot(mirRT[L], mirCam); for (const q of mirL) q[0].visible = true; }
}
