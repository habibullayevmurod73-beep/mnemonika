/* Ekskavatorlarning mayda detallari: boltlar, ilgaklar, tutqichlar, moylash naychalari, sirpanmas plitalar, belgilar.
   Alohida guruhlarda (Blender detallari raqamlari siljimasin), uzoqdan chizilmaydi. Yozuv va belgilar o'zimizniki. */
import { THREE, MAT, box, rbox, cyl, mesh, sideProfile } from './core.js';
import { pipe, hose } from './parts.js';
import { freeze } from './cockpit.js';
import { KIT } from './kit.js';
const PI2 = Math.PI / 2, D = MAT.steelDark, K = MAT.black, ST = MAT.steel;
const tx = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
const wear = (c, w, h, n) => { c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { c.globalAlpha = 0.25 + Math.random() * 0.6; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 1 + Math.random() * w * 0.01, 1 + Math.random() * h * 0.012, Math.random() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
const M = {}; const sign = (id, f, w = 256, h = 256) => M[id] ??= new THREE.MeshStandardMaterial({ map: tx(w, h, f), transparent: true, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
const hazard = () => sign('haz', (c, w, h) => { c.fillStyle = '#e9b50c'; c.fillRect(0, 0, w, h); c.fillStyle = '#17181a'; for (let x = -h; x < w + h; x += h * 1.5) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.lineTo(x + h * 1.75, 0); c.lineTo(x + h * 0.75, h); c.fill(); } wear(c, w, h, 90); }, 1024, 96);
const warn = () => sign('warn', (c, w, h) => { c.fillStyle = '#f2c313'; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 14); c.fill(); c.lineWidth = 6; c.strokeStyle = '#17181a'; c.stroke(); c.beginPath(); c.moveTo(w / 2, 34); c.lineTo(w - 34, h * 0.68); c.lineTo(34, h * 0.68); c.closePath(); c.lineWidth = 14; c.lineJoin = 'round'; c.stroke(); c.fillStyle = '#17181a'; c.font = 'bold 86px Arial'; c.textAlign = 'center'; c.fillText('!', w / 2, h * 0.62); for (let i = 0; i < 3; i++) c.fillRect(40, h * 0.76 + i * 15, w - 80 - i * 34, 7); wear(c, w, h, 40); });
const label = t => sign('t' + t, (c, w, h) => { c.font = 'bold italic 150px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#17181a'; c.fillText(t, w / 2, h / 2 + 6); c.fillRect(30, h - 22, w - 60, 9); wear(c, w, h, 130); }, 768, 192);
const load = t => sign('l' + t, (c, w, h) => { c.fillStyle = '#eceae2'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 10); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#222'; c.font = 'bold 34px Arial'; c.fillText(t, 20, 48); c.font = '20px Arial'; for (let i = 0; i < 5; i++) { c.fillRect(20, 70 + i * 30, w - 40, 2); c.fillText(`${(3 + i * 1.5).toFixed(1)} m`, 24, 93 + i * 30); c.fillText(`${(9.2 - i * 1.6).toFixed(1)} t`, w - 90, 93 + i * 30); } wear(c, w, h, 30); }, 256, 240);
const flat = (p, m, w, h, pos, ry = 0, rx = 0) => { const o = new THREE.Group(); o.position.set(...pos); o.rotation.x = rx; const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.rotation.y = ry; q.receiveShadow = true; q.userData.keep = true; o.add(q); p.add(o); return q; };
/** Olti qirrali bolt boshi va shaybasi; ax — qaysi o'q bo'ylab */
const bolt = (p, x, y, z, r = 0.016, ax = 'x', s = 1) => { const R = ax === 'x' ? [0, 0, PI2] : ax === 'z' ? [PI2, 0, 0] : [0, 0, 0]; cyl(p, r * 1.55, r * 1.55, r * 0.4, [x, y, z], D, R, 12, false); const o = [x, y, z]; o['xyz'.indexOf(ax)] += s * r * 0.55; cyl(p, r, r, r * 0.8, o, ST, R, 6, false); };
const row = (p, a, b, n, r, ax, s) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; bolt(p, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r, ax, s); } };
/** Barmoq (sharnir o'qi) qopqog'i: disk, 6 bolt, moylash nippeli */
const pinCap = (p, x, y, z, r, s) => { cyl(p, r, r, 0.03, [x, y, z], D, [0, 0, PI2], 24, false); cyl(p, r * 0.5, r * 0.55, 0.045, [x + s * 0.01, y, z], ST, [0, 0, PI2], 18, false); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; bolt(p, x + s * 0.016, y + Math.sin(a) * r * 0.76, z + Math.cos(a) * r * 0.76, r * 0.1, 'x', s); } cyl(p, 0.008, 0.011, 0.03, [x + s * 0.045, y, z], MAT.chrome, [0, 0, PI2], 8, false); };
const hinge = (p, x, y, z, s) => { cyl(p, 0.017, 0.017, 0.1, [x + s * 0.014, y, z], D, [0, 0, 0], 10, false); for (const k of [-1, 1]) { box(p, [0.008, 0.07, 0.05], [x + s * 0.005, y, z + k * 0.035], D, false); bolt(p, x + s * 0.011, y + 0.018, z + k * 0.042, 0.006, 'x', s); bolt(p, x + s * 0.011, y - 0.018, z + k * 0.042, 0.006, 'x', s); } };
const latch = (p, x, y, z, s) => { rbox(p, [0.014, 0.075, 0.12], [x, y, z], D, 0.006, false); rbox(p, [0.022, 0.022, 0.085], [x + s * 0.014, y + 0.008, z], ST, 0.008, false); cyl(p, 0.011, 0.011, 0.012, [x + s * 0.01, y - 0.022, z + 0.03], ST, [0, 0, PI2], 10, false); };
/** Sirpanmas plita: ustida mayda bo'rtiqlar */
const tread = (p, x0, x1, z0, z1, y) => { rbox(p, [x1 - x0, 0.012, z1 - z0], [(x0 + x1) / 2, y, (z0 + z1) / 2], D, 0.005, false); let n = 0; for (let z = z0 + 0.04; z < z1 - 0.02; z += 0.055) { n++; for (let x = x0 + 0.03 + (n % 2) * 0.03; x < x1 - 0.02; x += 0.06) { const b = box(p, [0.036, 0.007, 0.011], [x, y + 0.008, z], ST, false); b.rotation.y = n % 2 ? 0.75 : -0.75; } } for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [z0 + 0.03, z1 - 0.03]) bolt(p, x, y + 0.008, z, 0.008, 'y', 1); };
const sub = (parent, f, far) => { const g = new THREE.Group(); parent.add(g); f(g); freeze(g, -1); g.userData.far = far; g.userData.keep = true; KIT.lod.push(g); return g; };

export function dressExc(e, o) {
  const S = e.S, base = !o.house, name = S > 1 ? 'KE 180' : S < 1 ? 'KE 3.6' : 'KE 22', far = 75 * Math.max(0.7, S), ax = o.armX || 1;
  sub(e.boom, p => {
    for (const s of [-1, 1]) {
      pinCap(p, s * 0.395, 0, 0, 0.15, s); pinCap(p, s * 0.37, 0.62, 2.5, 0.105, s); pinCap(p, s * 0.315, 0, 5.6, 0.13, s); pinCap(p, s * 0.205, 1.26, 2.63, 0.07, s);
      // moylash naychalari: yon devor bo'ylab, qisqichlari bilan
      const L = [[s * 0.262, 0.0, 0.35], [s * 0.262, 0.2, 0.85], [s * 0.262, 0.56, 1.75], [s * 0.262, 0.67, 2.2]]; pipe(p, L, 0.008, K); pipe(p, L.map(([x, y, z]) => [x, y + 0.03, z]), 0.008, K); for (const [x, y, z] of L.slice(1)) { rbox(p, [0.014, 0.075, 0.028], [x + s * 0.006, y + 0.015, z], D, 0.005, false); bolt(p, x + s * 0.014, y - 0.012, z, 0.006, 'x', s); }
      pipe(p, [[s * 0.262, 0.9, 3.1], [s * 0.262, 0.78, 3.7], [s * 0.262, 0.5, 4.6], [s * 0.262, 0.16, 5.35]], 0.008, K); for (const [y, z] of [[0.78, 3.7], [0.5, 4.6]]) { rbox(p, [0.014, 0.05, 0.028], [s * 0.268, y, z], D, 0.005, false); }
      flat(p, label(name), 1.0, 0.25, [s * 0.254, 0.44, 4.45], s * PI2, 0.31); flat(p, warn(), 0.17, 0.17, [s * 0.254, 0.17, 5.15], s * PI2, 0.33);
      for (const z of [0.7, 1.7, 3.6, 4.7]) bolt(p, s * 0.19, (z < 1 ? 0.58 : z < 2 ? 0.96 : z < 4 ? 1.03 : 0.69) + 0.02, z, 0.012, 'y', 1);
      box(p, [0.01, 0.035, 0.16], [s * 0.312, 0.88, 2.0], ST, false); bolt(p, s * 0.348, 0.95, 1.95, 0.01, 'x', s);
    }
    rbox(p, [0.26, 0.08, 0.16], [0, 1.2, 2.18], D, 0.015, false); for (const x of [-0.08, 0, 0.08]) { cyl(p, 0.022, 0.022, 0.05, [x, 1.25, 2.18], ST, [0, 0, 0], 6, false); }   // klapanlar bloki
  }, far);
  sub(e.stick, p => {
    for (const s of [-1, 1]) {
      pinCap(p, s * 0.24, 0.48, -0.6, 0.085, s); pinCap(p, s * 0.18, 0.64, 0.6, 0.07, s); pinCap(p, s * 0.32, 0, 2.45, 0.075, s);
      row(p, [s * 0.207, 0.33, 0.95], [s * 0.207, 0.22, 1.45], 3, 0.011, 'x', s); flat(p, warn(), 0.13, 0.13, [s * 0.2045, 0.12, 0.75], s * PI2);
      pipe(p, [[s * 0.208, 0.26, 0.5], [s * 0.208, 0.18, 1.3], [s * 0.208, 0.06, 2.3]], 0.007, K); for (const [y, z] of [[0.215, 0.95], [0.13, 1.8]]) rbox(p, [0.014, 0.04, 0.024], [s * 0.21, y, z], D, 0.004, false);
      box(p, [0.012, 0.03, 0.9], [s * 0.204, -0.215, 1.1], MAT.yellowDark, false);
    }
    cyl(p, 0.018, 0.018, 0.03, [0, 0.36, 1.55], ST, [0, 0, 0], 6, false);
  }, far);
  sub(e.bucket, p => {
    for (let k = 0; k < 5; k++) { const x = -0.52 + k * 0.26; mesh(p, sideProfile([[1.18, 0.0], [1.3, 0.015], [1.53, -0.13], [1.5, -0.2], [1.38, -0.17], [1.16, -0.02]], 0.14, 0.012), D, [x, 0.012, 0], [0, 0, 0], false); cyl(p, 0.016, 0.016, 0.165, [x, -0.115, 1.47], ST, [0, 0, PI2], 10, false); mesh(p, sideProfile([[1.62, -0.16], [1.77, -0.375], [1.735, -0.395], [1.58, -0.2]], 0.075, 0.008), ST, [x, 0, 0], [0, 0, 0], false); }
    for (const s of [-1, 1]) { pinCap(p, s * 0.42, 0, 0, 0.085, s); pinCap(p, s * 0.39, 0.31, -0.18, 0.065, s); row(p, [s * 0.66, -0.36, 1.06], [s * 0.66, -0.17, 1.34], 3, 0.02, 'x', s); mesh(p, sideProfile([[0.35, 0.25], [0.85, 0.17], [1.2, 0.0], [1.2, -0.06], [0.85, 0.1], [0.35, 0.18]], 0.022, 0.005), MAT.steel, [s * 0.655, 0, 0], [0, 0, 0], false); }
    pipe(p, [[-0.09, 0.3, 0.62], [-0.09, 0.4, 0.62], [0.09, 0.4, 0.62], [0.09, 0.3, 0.62]], 0.022, D);
  }, far);
  // yurish qismi: rama boltlari, zanjir yo'naltirgichlari, yuritma qopqog'i, zinapoya
  sub(e.group, p => { for (const s of [-1, 1]) { const X = s * 1.27, xo = X + s * 0.186;
    row(p, [xo, 0.62, -0.35], [xo, 0.62, 0.35], 4, 0.014, 'x', s); for (const z of [-1.1, 1.15]) { rbox(p, [0.022, 0.15, 0.24], [xo, 0.5, z], D, 0.006, false); for (const a of [-1, 1]) for (const b of [-1, 1]) bolt(p, xo + s * 0.012, 0.5 + a * 0.05, z + b * 0.09, 0.011, 'x', s); }
    for (const z of [-0.62, 0.62]) { mesh(p, sideProfile([[z - 0.16, 0.34], [z - 0.12, 0.22], [z + 0.12, 0.22], [z + 0.16, 0.34]], 0.03, 0.006), MAT.chassis, [X + s * 0.215, 0, 0], [0, 0, 0], false); mesh(p, sideProfile([[z - 0.16, 0.34], [z - 0.12, 0.22], [z + 0.12, 0.22], [z + 0.16, 0.34]], 0.03, 0.006), MAT.chassis, [X - s * 0.215, 0, 0], [0, 0, 0], false); }
    cyl(p, 0.2, 0.22, 0.05, [X + s * 0.27, 0.47, -1.85], MAT.chassis, [0, 0, PI2], 26, false); for (let i = 0; i < 9; i++) { const a = i * 0.698; bolt(p, X + s * 0.297, 0.47 + Math.sin(a) * 0.165, -1.85 + Math.cos(a) * 0.165, 0.013, 'x', s); } cyl(p, 0.02, 0.02, 0.02, [X + s * 0.3, 0.41, -1.85], ST, [0, 0, PI2], 6, false);
    for (let i = 0; i < 8; i++) { const a = i * PI2 / 2; bolt(p, X + s * 0.212, 0.47 + Math.sin(a) * 0.09, 1.85 + Math.cos(a) * 0.09, 0.01, 'x', s); } }
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; bolt(p, Math.cos(a) * 0.76, 1.065, Math.sin(a) * 0.76, 0.012, 'y', 1); }
  }, far);
  if (base) sub(e.turret, p => {
    // qarshi og'irlik: belgi, yozuv, ko'tarish halqalari, qaytargichlar
    flat(p, hazard(), 1.9, 0.15, [0, 0.27, -2.877], Math.PI); flat(p, label(name), 0.9, 0.225, [0, 0.66, -2.877], Math.PI); for (const s of [-1, 1]) { flat(p, warn(), 0.16, 0.16, [s * 0.74, 0.68, -2.877], Math.PI); lampStrip(p, s); cyl(p, 0.07, 0.08, 0.03, [s * 0.95, 1.01, -2.4], D, [0, 0, 0], 18, false); const t = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 8, 18), D); t.position.set(s * 0.95, 1.06, -2.4); p.add(t); }
    rbox(p, [0.13, 0.09, 0.08], [0, 1.03, -2.7], K, 0.02, false); cyl(p, 0.024, 0.024, 0.02, [0, 1.03, -2.745], MAT.chrome, [PI2, 0, 0], 16, false);     // orqa kamera
    // yon eshiklar
    for (const s of [-1, 1]) { const x = s * 1.392; for (const z of [-1.92, -1.14]) for (const y of [0.32, 0.8]) hinge(p, x, y, z, s); for (const z of [-1.28, -0.5]) latch(p, x, 0.6, z, s); flat(p, warn(), 0.15, 0.15, [x + s * 0.003, 0.82, -1.62], s * PI2); flat(p, label(name), 0.56, 0.14, [x + s * 0.003, 0.44, -1.6], s * PI2); row(p, [x, 0.2, -1.98], [x, 0.2, -0.46], 7, 0.009, 'x', s); }
    for (const [y, z] of [[0.24, 0.14], [0.24, 0.58], [0.76, 0.14], [0.76, 0.58]]) bolt(p, -1.345, y, z, 0.01, 'x', -1); latch(p, -1.345, 0.5, 0.52, -1); hinge(p, -1.345, 0.3, 0.13, -1); hinge(p, -1.345, 0.7, 0.13, -1); flat(p, load('CHO\'MICH'), 0.2, 0.19, [-1.3435, 0.62, 0.88], -PI2);
    // o'ng old quti ustidagi yurish joyi va zinapoya
    tread(p, -1.3, -0.98, -0.38, 1.1, 0.868); tread(p, -0.94, -0.5, 0.5, 1.1, 0.868); tread(p, -1.28, -1.1, -2.0, -0.55, 0.99); for (const [y, z] of [[0.3, 1.33], [0.56, 1.28]]) { rbox(p, [0.44, 0.03, 0.12], [-0.95, y, z], D, 0.01, false); for (let i = 0; i < 6; i++) box(p, [0.012, 0.012, 0.1], [-1.13 + i * 0.07, y + 0.02, z], ST, false); }
    cyl(p, 0.095, 0.1, 0.03, [-0.9, 0.885, 0.2], ST, [0, 0, 0], 22, false); for (let i = 0; i < 8; i++) { const a = i * PI2 / 2; bolt(p, -0.9 + Math.cos(a) * 0.115, 0.88, 0.2 + Math.sin(a) * 0.115, 0.008, 'y', 1); } box(p, [0.03, 0.02, 0.15], [-0.9, 0.95, 0.2], ST, false);
    // dvigatel qopqog'i: ilgak va tutqichlar, shamollatish panjarasi ramkasi
    for (const x of [-0.95, 0.55]) { latchTop(p, x); } for (const x of [-0.2]) pipe(p, [[x - 0.12, 1.24, -1.02], [x - 0.12, 1.29, -1.02], [x + 0.12, 1.29, -1.02], [x + 0.12, 1.24, -1.02]], 0.01, D); row(p, [-0.98, 1.235, -2.12], [0.58, 1.235, -2.12], 9, 0.01, 'y', 1); row(p, [0.08, 1.265, -1.76], [0.52, 1.265, -1.76], 3, 0.009, 'y', 1); row(p, [0.08, 1.265, -1.24], [0.52, 1.265, -1.24], 3, 0.009, 'y', 1);
    cyl(p, 0.092, 0.092, 0.02, [-0.72, 1.25, -2.1], ST, [0, 0, 0], 20, false); for (const y of [1.3, 1.42]) cyl(p, 0.082, 0.082, 0.016, [-0.72, y, -2.1], ST, [0, 0, 0], 20, false);
    // gidravlika: taqsimlash bloki va shlanglar
    rbox(p, [0.34, 0.16, 0.24], [-0.15, 0.28, 0.42], D, 0.02, false); for (let i = 0; i < 5; i++) { const x = -0.29 + i * 0.07; cyl(p, 0.018, 0.018, 0.05, [x, 0.38, 0.42], ST, [0, 0, 0], 6, false); hose(p, [[x, 0.4, 0.42], [x, 0.54, 0.36], [x, 0.46, 0.16], [x, 0.24, 0.02]], 0.015); }
    // kabina: eshik tutqichi, ilgaklar, tutqich quvur, soyabon, antenna, zina, chiroq himoyasi
    const X = 1.348; rbox(p, [0.03, 0.045, 0.16], [X, 0.98, 0.02], K, 0.012, false); rbox(p, [0.012, 0.09, 0.2], [X - 0.012, 0.98, 0.02], D, 0.005, false); hinge(p, X - 0.01, 0.42, 0.94, 1); for (const y of [0.55, 1.35]) hinge(p, X - 0.012, y, -0.31, 1);
    pipe(p, [[X - 0.01, 0.62, 0.16], [X + 0.05, 0.62, 0.16], [X + 0.05, 1.45, 0.16], [X - 0.01, 1.45, 0.16]], 0.013, K); rbox(p, [0.98, 0.02, 0.24], [0.81, 2.035, 1.0], K, 0.008, false); cyl(p, 0.004, 0.006, 0.6, [0.42, 2.4, -0.28], K, [-0.12, 0, 0], 6, false); cyl(p, 0.018, 0.022, 0.05, [0.42, 2.12, -0.28], K, [0, 0, 0], 10, false);
    rbox(p, [0.13, 0.025, 0.36], [1.41, 0.12, 0.3], D, 0.008, false); for (let i = 0; i < 7; i++) box(p, [0.11, 0.01, 0.012], [1.41, 0.138, 0.15 + i * 0.05], ST, false); flat(p, warn(), 0.12, 0.12, [1.3375, 0.38, -0.1], PI2); row(p, [0.36, 0.2, 1.21], [1.26, 0.2, 1.21], 5, 0.009, 'z', 1);
    for (const x of [0.45, 1.17]) { for (let i = 0; i < 3; i++) box(p, [0.006, 0.09, 0.006], [x - 0.05 + i * 0.05, 2.1, 1.002], K, false); }
  }, far);
  else { const h = e.houseG; sub(h, p => {
    if (S > 1) {
      for (const s of [-1, 1]) { const x = s * 3.02; for (const z of [-4.85, -3.7, -2.55]) for (const y of [0.9, 2.3]) { hinge(p, x, y, z, s); } row(p, [x, 0.5, -5.0], [x, 0.5, -0.95], 14, 0.022, 'x', s); row(p, [x, 2.72, -5.0], [x, 2.72, -0.95], 14, 0.022, 'x', s); flat(p, label(name), 1.7, 0.425, [x + s * 0.004, 2.35, -1.75], s * PI2); flat(p, warn(), 0.36, 0.36, [x + s * 0.004, 1.5, -1.12], s * PI2); }
      flat(p, label(name), 2.2, 0.55, [0, 1.95, -6.83], Math.PI); for (const x of [-1.7, 1.7]) { flat(p, warn(), 0.4, 0.4, [x, 1.95, -6.83], Math.PI); } row(p, [-2.4, 0.35, -6.83], [2.4, 0.35, -6.83], 11, 0.035, 'z', -1);
      for (let i = 0; i < 6; i++) { const x = -1.0 + i * 0.16; hose(p, [[x, 0.34, 0.7], [x, 0.85, 0.75], [x, 0.9, 0.3], [x, 0.45, -0.3], [x, 0.4, -0.7]], 0.04); } rbox(p, [1.1, 0.3, 0.4], [-0.6, 0.48, 0.65], D, 0.04, false);
    } else {
      for (const s of [-1, 1]) { flat(p, label(name), 0.3, 0.075, [s * 0.813, 0.4, -0.62], s * PI2); bolt(p, s * 0.812, 0.2, -0.55, 0.008, 'x', s); bolt(p, s * 0.812, 0.2, -0.7, 0.008, 'x', s); } flat(p, hazard(), 0.8, 0.075, [0, 0.2, -1.053], Math.PI); flat(p, label(name), 0.42, 0.105, [0, 0.38, -1.053], Math.PI);
      latch(p, -0.725, 0.36, -0.2, -1); flat(p, warn(), 0.1, 0.1, [-0.7235, 0.4, 0.3], -PI2); rbox(p, [0.02, 0.03, 0.12], [0.64, 0.86, -0.02], K, 0.008, false); pipe(p, [[0.63, 0.75, 0.05], [0.67, 0.75, 0.05], [0.67, 1.3, 0.05], [0.63, 1.3, 0.05]], 0.009, K); row(p, [-0.4, 0.92, -0.9], [0.3, 0.92, -0.9], 5, 0.007, 'y', 1);
    }
  }, far); }
}
function lampStrip(p, s) { box(p, [0.22, 0.05, 0.008], [s * 0.86, 0.9, -2.873], MAT.redLamp, false); for (const k of [-1, 1]) bolt(p, s * 0.86 + k * 0.13, 0.9, -2.873, 0.008, 'z', -1); }
function latchTop(p, x) { rbox(p, [0.05, 0.03, 0.1], [x, 1.215, -0.9], D, 0.008, false); cyl(p, 0.01, 0.01, 0.05, [x, 1.235, -0.88], ST, [0, 0, PI2], 8, false); }
