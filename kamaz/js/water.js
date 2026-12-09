/* Jonli suv: qurilish maydonidagi soy — "virtual quvurlar" usulidagi suv simulyatsiyasi.
   Suv yuqori quvurdan kiradi, o'zan bo'ylab oqib pastki quvurdan chiqadi. O'zan to'silsa — suv to'planib ko'tariladi,
   to'g'on ortida ko'lmak hosil bo'ladi va pastroq joydan oqib o'tadi; yangi ariq qazilsa — suv o'sha tomonga buriladi. */
import { THREE, G, T, scene, clamp } from './core.js';
import { SITE, STREAM, streamZ, baseH, siteF, inStream, WATER } from './world.js';
import { emit, COL } from './fx.js';

const CW = 1.0, N = 81, X0 = SITE.x - 40, Z0 = SITE.z - 40, NN = N * N;
const B = new Float32Array(NN), Tr = new Float32Array(NN), D = new Float32Array(NN);
const fL = new Float32Array(NN), fR = new Float32Array(NN), fU = new Float32Array(NN), fD = new Float32Array(NN);
const UX = new Float32Array(NN), UZ = new Float32Array(NN);
const GRAV = 9.8, DT = 1 / 30, DAMP = 0.995;
export const FLOW = { Q: 3, inlet: [], outlet: [], weir: 0 };
const idx = (i, j) => j * N + i;
const cx = i => X0 + i * CW, cz = j => Z0 + j * CW;

function refreshTerrain() { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = idx(i, j); Tr[k] = B[k] + siteF.sample(cx(i), cz(j)); } }

function step(dt) {
  // oqimlar
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = idx(i, j), h = Tr[k] + D[k];
    if (D[k] <= 1e-5) { fL[k] = fR[k] = fU[k] = fD[k] = 0; continue; }
    const c = dt * GRAV * CW;
    let l = i > 0 ? Math.max(0, fL[k] * DAMP + c * (h - Tr[k - 1] - D[k - 1])) : 0;
    let r = i < N - 1 ? Math.max(0, fR[k] * DAMP + c * (h - Tr[k + 1] - D[k + 1])) : 0;
    let u = j > 0 ? Math.max(0, fU[k] * DAMP + c * (h - Tr[k - N] - D[k - N])) : 0;
    let d = j < N - 1 ? Math.max(0, fD[k] * DAMP + c * (h - Tr[k + N] - D[k + N])) : 0;
    const out = (l + r + u + d) * dt, vol = D[k] * CW * CW;
    if (out > vol) { const s = vol / out; l *= s; r *= s; u *= s; d *= s; }
    fL[k] = l; fR[k] = r; fU[k] = u; fD[k] = d;
  }
  // chuqurlik va tezlik
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = idx(i, j);
    const inn = (i > 0 ? fR[k - 1] : 0) + (i < N - 1 ? fL[k + 1] : 0) + (j > 0 ? fD[k - N] : 0) + (j < N - 1 ? fU[k + N] : 0);
    const out = fL[k] + fR[k] + fU[k] + fD[k];
    const d0 = D[k]; let d1 = d0 + dt * (inn - out) / (CW * CW);
    d1 = d1 < 0.002 ? Math.max(0, d1 - dt * 0.01) : d1 - dt * 0.0003;   // yupqa qatlam singib ketadi
    D[k] = Math.max(0, d1);
    const dm = Math.max(0.08, (d0 + D[k]) / 2);
    UX[k] = ((i > 0 ? fR[k - 1] : 0) - fL[k] + fR[k] - (i < N - 1 ? fL[k + 1] : 0)) / 2 / dm / CW;
    UZ[k] = ((j > 0 ? fD[k - N] : 0) - fU[k] + fD[k] - (j < N - 1 ? fU[k + N] : 0)) / 2 / dm / CW;
  }
  // manba va chiqish
  for (const k of FLOW.inlet) if (D[k] < 2.2) D[k] += dt * FLOW.Q / FLOW.inlet.length / (CW * CW);
  // chiqish quvuri — to'siq (vodosliv): sath belgilangan balandlikdan oshgan suv quvurga ketadi
  for (const k of FLOW.outlet) { const lim = Math.max(0, FLOW.weir - Tr[k]); if (D[k] > lim) D[k] = lim + (D[k] - lim) * Math.exp(-6 * dt); }
}

function sampleArr(A, x, z) {
  const fx = (x - X0) / CW, fz = (z - Z0) / CW;
  if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return 0;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = idx(i, j);
  return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + N] * (1 - u) + A[k + N + 1] * u) * v;
}
export const depthAt = (x, z) => { const d = sampleArr(D, x, z); return d > 0.02 ? d : 0; };
export const flowAt = (x, z) => [sampleArr(UX, x, z), sampleArr(UZ, x, z)];

let mesh, geo, acc = 0, tAcc = 0, time = 0;
export function buildWater() {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) B[idx(i, j)] = baseH(cx(i), cz(j));
  refreshTerrain();
  // boshlang'ich holat: o'zan suv bilan to'la
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = idx(i, j), x = cx(i), z = cz(j); if (inStream(x, z) && Math.abs(x - SITE.x) < SITE.w / 2 - 1) D[k] = Math.max(0, STREAM.WL - Tr[k]); }
  // kirish (g'arb) va chiqish (sharq) kataklari — o'zan uchlarida
  for (const [sx, list] of [[-1, FLOW.inlet], [1, FLOW.outlet]]) {
    const x = SITE.x + sx * (SITE.w / 2 - 1.5), zc = streamZ(x), i = Math.round((x - X0) / CW);
    for (let dz = -2; dz <= 2; dz++) { const j = Math.round((zc + dz - Z0) / CW); list.push(idx(i, j)); if (sx > 0) list.push(idx(i - 1, j)); }
  }
  FLOW.weir = STREAM.WL - 0.3;
  for (let n = 0; n < 240; n++) step(DT);
  // ko'rinish: har bir katak markazi — bitta uch
  geo = new THREE.PlaneGeometry((N - 1) * CW, (N - 1) * CW, N - 1, N - 1); geo.rotateX(-Math.PI / 2);
  geo.translate(X0 + (N - 1) * CW / 2, 0, Z0 + (N - 1) * CW / 2);
  geo.setAttribute('wd', new THREE.BufferAttribute(new Float32Array(NN), 1));
  geo.setAttribute('sp', new THREE.BufferAttribute(new Float32Array(NN), 1));
  const uv = geo.attributes.uv; for (let k = 0; k < NN; k++) uv.setXY(k, uv.getX(k) * (N - 1) / 5, uv.getY(k) * (N - 1) / 5);
  const nm = T.waterN.clone(); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, normalMap: nm, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.06, metalness: 0.1, transparent: true, envMapIntensity: 0.6 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = G.waterT = { value: 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float wd; attribute float sp; varying float vWd; varying float vSp; varying vec3 vWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWd=wd; vSp=sp; vWp=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vWd; varying float vSp; varying vec3 vWp; uniform float uT;
      float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float n = ns(vWp.xz*1.4 + vec2(-uT*1.3, uT*0.4))*0.6 + ns(vWp.xz*3.3 + vec2(-uT*2.2, -uT*0.7))*0.4;
      vec3 shallow = vec3(0.24,0.42,0.40), deep = vec3(0.04,0.15,0.19), muddy = vec3(0.40,0.31,0.20);
      vec3 col = mix(shallow, deep, smoothstep(0.1, 1.4, vWd));
      col = mix(col, muddy, smoothstep(0.6, 2.0, vSp) * 0.35);
      float foam = smoothstep(0.62, 1.0, n + smoothstep(0.9, 2.4, vSp) * 0.5 - 0.2) * smoothstep(0.8, 2.0, vSp) * 0.8
                 + (1.0 - smoothstep(0.03, 0.14, vWd)) * smoothstep(0.55, 0.85, n) * 0.5;
      diffuseColor.rgb = mix(col * (0.85 + 0.3 * n), vec3(0.88,0.92,0.92), clamp(foam, 0.0, 0.85));
      diffuseColor.a = smoothstep(0.012, 0.09, vWd) * (0.78 + 0.2 * smoothstep(0.1, 1.2, vWd)) + clamp(foam,0.0,1.0)*0.12;`);
  };
  mat.depthWrite = false;
  mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 1; mesh.frustumCulled = false; scene.add(mesh);
  const nrm = geo.attributes.normal; for (let k = 0; k < NN; k++) nrm.setXYZ(k, 0, 1, 0);
  updateMesh();
  if (G.stream) G.stream.visible = false;
  WATER.depth = (x, z) => depthAt(x, z);
  WATER.level = (x, z) => sampleArr(Tr, x, z) + sampleArr(D, x, z);
  G.waterMesh = mesh;
}
function updateMesh() {
  const p = geo.attributes.position, wd = geo.attributes.wd, sp = geo.attributes.sp;
  // PlaneGeometry tartibi: qatorlar z bo'yicha (j), ustunlar x bo'yicha (i) — bizning idx bilan bir xil
  for (let k = 0; k < NN; k++) {
    const d = D[k];
    p.setY(k, d > 0.012 ? Tr[k] + d + 0.03 : Tr[k] - 0.25);
    wd.array[k] = d; sp.array[k] = Math.hypot(UX[k], UZ[k]);
  }
  p.needsUpdate = true; wd.needsUpdate = true; sp.needsUpdate = true;
}
export function updateWater(dt, vehicles) {
  if (!mesh) return;
  time += dt; acc += Math.min(dt, 0.1); tAcc += dt;
  if (tAcc > 0.25) { tAcc = 0; refreshTerrain(); }
  let n = 0; while (acc >= DT && n < 3) { step(DT); acc -= DT; n++; }
  if (n) updateMesh();
  if (G.waterT) G.waterT.value = time;
  const nm = mesh.material.normalMap; nm.offset.x -= dt * 0.12; nm.offset.y += dt * 0.02 * Math.sin(time * 0.4);
  // oqim texnikani suradi
  for (const v of vehicles) {
    const d = depthAt(v.x, v.z); if (d < 0.3) continue;
    const [ux, uz] = flowAt(v.x, v.z), k = clamp((d - 0.3) / 0.9, 0, 1) * 0.35 / Math.max(1, (v.massT || 15) / 15);
    v.x += ux * k * dt; v.z += uz * k * dt;
  }
  // tez oqimda chayqalish
  for (let t = 0; t < 14; t++) {
    const k = (Math.random() * NN) | 0, d = D[k]; if (d < 0.08) continue;
    const s = Math.hypot(UX[k], UZ[k]); if (s < 1.1 || Math.random() > (s - 1) * 0.5) continue;
    const i = k % N, j = (k / N) | 0, x = cx(i) + (Math.random() - 0.5), z = cz(j) + (Math.random() - 0.5);
    emit(x, Tr[k] + d + 0.05, z, UX[k] * 0.4 + (Math.random() - 0.5), 0.6 + Math.random() * 1.2, UZ[k] * 0.4 + (Math.random() - 0.5), COL.splash, 0.9, 1);
  }
}
export function waterStats() { let v = 0, wet = 0; for (let k = 0; k < NN; k++) { v += D[k]; if (D[k] > 0.05) wet++; } return { vol: v * CW * CW, wet }; }
