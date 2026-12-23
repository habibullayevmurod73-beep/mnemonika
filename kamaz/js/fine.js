/* Mayda relyef: asosiy yer 0,5 m kataklarda, uning ustida 5 sm li qatlam — protektor va gusenitsa naqshi, cho'mich tishi yo'llari, otval silliqlagan yer, kesaklar.
   Tekstura dunyoga bog'langan va aylanma (2048 × 5 sm = 102 m): kamera siljisa, faqat yangi kirgan chiziq tozalanadi.
   R — balandlik (128 = 0, 1 birlik = 1 mm), G — siqilgan/qoraygan iz. */
import { THREE, renderer, mulberry } from './core.js';
export const FN = 2048, FC = 0.05, FW = FN * FC; const MK = FN - 1, HALF = FN / 2;
const D = new Uint8Array(FN * FN * 2); for (let i = 0; i < D.length; i += 2) D[i] = 128;
export const fineTex = new THREE.DataTexture(D, FN, FN, THREE.RGFormat); fineTex.wrapS = fineTex.wrapT = THREE.RepeatWrapping; fineTex.minFilter = fineTex.magFilter = THREE.LinearFilter; fineTex.unpackAlignment = 1; fineTex.needsUpdate = true;
export const uFine = { value: new THREE.Vector4(1e6, 1e6, 0, 0) };
let cx = null, cz = 0, dirty = null; const RN = new Float32Array(4096); { const r = mulberry(91); for (let i = 0; i < 4096; i++) RN[i] = r(); }
const nz = (i, j) => RN[(i * 73 + j * 179) & 4095];
/** 4 texel oraliqdagi silliq shovqin */
const sn = (i, j, s) => { const a = i / s, b = j / s, i0 = Math.floor(a), j0 = Math.floor(b), u = a - i0, v = b - j0; return (nz(i0, j0) * (1 - u) + nz(i0 + 1, j0) * u) * (1 - v) + (nz(i0, j0 + 1) * (1 - u) + nz(i0 + 1, j0 + 1) * u) * v; };
const touch = (i0, i1, j0, j1) => { if (!dirty) dirty = [i0, i1, j0, j1]; else { dirty[0] = Math.min(dirty[0], i0); dirty[1] = Math.max(dirty[1], i1); dirty[2] = Math.min(dirty[2], j0); dirty[3] = Math.max(dirty[3], j1); } };
const inside = (x, z) => cx !== null && Math.abs(x / FC - cx) < HALF - 40 && Math.abs(z / FC - cz) < HALF - 40;
function clearCols(a, b) { for (let i = a; i < b; i++) for (let j = 0, p = (i & MK) * 2; j < FN; j++, p += FN * 2) { D[p] = 128; D[p + 1] = 0; } }
function clearRows(a, b) { for (let j = a; j < b; j++) { const o = (j & MK) * FN * 2; for (let p = o; p < o + FN * 2; p += 2) { D[p] = 128; D[p + 1] = 0; } } }
/** Oyna markazi kamera ortidan yuradi (3 m dan) */
export function fineCenter(x, z) {
  const nx = Math.round(x / FC), nzz = Math.round(z / FC);
  if (cx === null || Math.abs(nx - cx) > HALF || Math.abs(nzz - cz) > HALF) { if (cx !== null) { clearRows(0, FN); fineTex.needsUpdate = true; } cx = nx; cz = nzz; }
  else { if (Math.abs(nx - cx) < 60 && Math.abs(nzz - cz) < 60) return;
    if (nx > cx) clearCols(cx + HALF, nx + HALF); else clearCols(nx - HALF, cx - HALF); if (nzz > cz) clearRows(cz + HALF, nzz + HALF); else clearRows(nzz - HALF, cz - HALF);
    const a = Math.min(nx, cx) - HALF, b = Math.max(nx, cx) - HALF, c = Math.min(nzz, cz) - HALF, d = Math.max(nzz, cz) - HALF; cx = nx; cz = nzz; if (b > a) sendRect(a, b - 1, 0, MK); if (d > c) sendRect(0, MK, c, d - 1); }
  uFine.value.set(cx * FC, cz * FC, 40, 50);
}
/** To'rtburchak bo'lakni (aylanma) videokartaga yuborish */
function sendRect(i0, i1, j0, j1) {
  const pr = renderer.properties.get(fineTex); if (!pr.__webglTexture) { fineTex.needsUpdate = true; return; }
  const gl = renderer.getContext(), st = renderer.state; st.bindTexture(gl.TEXTURE_2D, pr.__webglTexture); st.pixelStorei ? 0 : 0;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, FN);
  if (i1 - i0 >= FN) { i0 = 0; i1 = MK; } if (j1 - j0 >= FN) { j0 = 0; j1 = MK; }
  for (let j = j0; j <= j1;) { const y = j & MK, h = Math.min(j1 - j + 1, FN - y); for (let i = i0; i <= i1;) { const x = i & MK, w = Math.min(i1 - i + 1, FN - x); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RG, gl.UNSIGNED_BYTE, D); i += w; } j += h; }
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
}
export function fineFlush() { if (dirty) { sendRect(...dirty); dirty = null; } }
/** Yo'nalishli to'rtburchak ichida har bir nuqta uchun f(a — eniga, b — bo'yiga, p — indeks, i, j) */
function rect(x, z, fx, fz, hw, b0, b1, f) {
  const R = Math.hypot(hw, Math.max(Math.abs(b0), Math.abs(b1))) + FC, i0 = Math.floor((x - R) / FC), i1 = Math.ceil((x + R) / FC), j0 = Math.floor((z - R) / FC), j1 = Math.ceil((z + R) / FC);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + 0.5) * FC - x, dz = (j + 0.5) * FC - z, a = dx * fz - dz * fx, b = dx * fx + dz * fz; if (Math.abs(a) <= hw && b >= b0 && b < b1) f(a, b, ((j & MK) * FN + (i & MK)) * 2, i, j); }
  touch(i0, i1, j0, j1);
}
const put = (p, h) => { D[p] = h < -127 ? 1 : h > 127 ? 255 : 128 + h; };
/** Iz: (x0,z0) → (x1,z1), w — eni, dp — chuqurlik (mm), S — bosib o'tilgan yo'l (naqsh uzilmasligi uchun) */
export function tread(x0, z0, x1, z1, w, dp, S, track, dark) {
  if (!inside(x1, z1)) return; const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); if (l < 1e-3) return; const fx = dx / l, fz = dz / l, h = w / 2;
  rect(x0, z0, fx, fz, h + 0.16, -0.03, l + 0.03, (a, b, p, i, j) => {
    const q = Math.abs(a), s = S + b, r = (nz(i, j) - 0.5) * dp * 0.35;
    if (q > h) { const t = 1 - (q - h) / 0.16; if (D[p + 1] < 90) { const n = 128 + dp * 0.55 * t * (0.6 + sn(i, j, 5) * 0.8); if (n > D[p]) D[p] = n; } return; }
    let lug; if (track) { const u = s / 0.21 - Math.floor(s / 0.21); lug = u < 0.3 ? 1 : 0; } else { const u = (s + q * 0.85 + (a > 0 ? 0.13 : 0)) / 0.26, v = u - Math.floor(u); lug = v < 0.52 && q > 0.045 ? 1 : 0; }
    put(p, -dp * (0.55 + 0.75 * lug) + r); D[p + 1] = dark * (0.72 + 0.28 * lug);
  });
}
/** Otval yoki cho'mich orqasi silliqlagan yer: uzunasiga mayin chiziqlar */
export function smoothCut(x, z, fx, fz, W, len) {
  if (!inside(x, z)) return; 
  rect(x, z, fx, fz, W / 2, -len, 0.02, (a, b, p, i, j) => { const k = Math.round((a + W) / FC), n = nz(k, 7) - 0.5; put(p, n * n * n * 90 + (nz(i, j) - 0.5) * 3); D[p + 1] = 46; });
}
let lx = 1e9, lz = 0, gx = 0, gz = 1, rx = 0, rz = 0;
const smoothK = v => v < 0.35 ? 0 : v > 0.65 ? 1 : (v - 0.35) / 0.3;
/** Cho'mich tishlari: harakat yo'nalishi oldingi nuqtadan olinadi */
export function teeth(x, z, rad, wide) {
  if (!inside(x, z)) return; const dx = x - lx, dz = z - lz, d = Math.hypot(dx, dz); if (d < 0.12) return; if (d < 1.6) { const nx = gx * 0.6 + dx / d * 0.4, nn = gz * 0.6 + dz / d * 0.4, l = Math.hypot(nx, nn) || 1; if (gx * dx + gz * dz < 0.5 * d) { gx = dx / d; gz = dz / d; rx = x; rz = z; } else { gx = nx / l; gz = nn / l; } } else { rx = x; rz = z; } lx = x; lz = z; const w = wide ? rad : Math.min(0.75, rad * 0.95);
  rect(x, z, gx, gz, w, -Math.min(0.7, d + 0.2), 0.15, (a, b, p, i, j) => { const c = (x - rx) * gz - (z - rz) * gx + a, k = smoothK(sn(i, j, 9)); put(p, Math.cos(c * 20.9) * 9 * k + (sn(i, j, 3) - 0.5) * 26); D[p + 1] = 0; });
}
/** To'kilgan tuproq: iz va chiziqlar ko'milib, kesaklar paydo bo'ladi */
export function clods(x, z, rad, amp) {
  if (!inside(x, z)) return; const R2 = rad * rad;
  rect(x, z, 0, 1, rad, -rad, rad, (a, b, p, i, j) => { const d = a * a + b * b; if (d > R2) return; const k = 1 - d / R2, n = sn(i, j, 3), m = sn(i + 900, j, 7), t = Math.max(0, n * 0.6 + m * 0.6 - 0.45) * 110 * amp - 10 * amp, o = D[p] - 128; put(p, o + (t - o) * Math.min(1, k * 1.6)); D[p + 1] *= 1 - Math.min(1, k * 1.6); });
}
