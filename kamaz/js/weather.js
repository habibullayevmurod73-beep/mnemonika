/* Ob-havo: ochiq, bulutli, yomg'ir, momaqaldiroq, qor, bo'ron, tuman. Yog'in GPU da, qor qatlami land.js da (suriladi, uyuladi, izi qoladi) */
import { THREE, G, Q, T, MAT, scene, camera, clamp, lerp, smooth, TX } from './core.js';
import { STY } from './style.js';
import { land, roadZ, terrainH, WATER_Y, STREAM, inStream, swampMask, SITE, STREETS, TOWN, ASPH, TREES } from './world.js';
import { CELL, HX, HZ, uSnow } from './land.js';
import { grains, puffs, COL } from './fx.js';
import { SET, onSet } from './settings.js';
import { uRain } from './tex.js';

export const KINDS = {
  ochiq: { n: 'Ochiq havo', ic: '☀️', rain: 0, snow: 0, fog: 0, cloud: 0, wind: 0.3 }, bulut: { n: 'Bulutli', ic: '⛅', rain: 0, snow: 0, fog: 0.08, cloud: 0.6, wind: 0.6 },
  yomgir: { n: "Yomg'ir", ic: '🌧️', rain: 0.65, snow: 0, fog: 0.2, cloud: 1, wind: 0.8 }, jala: { n: 'Momaqaldiroq', ic: '⛈️', rain: 1, snow: 0, fog: 0.3, cloud: 1, wind: 1.6 },
  qor: { n: 'Qor', ic: '🌨️', rain: 0, snow: 0.55, fog: 0.3, cloud: 0.85, wind: 0.5 }, boron: { n: "Qor bo'roni", ic: '❄️', rain: 0, snow: 1, fog: 0.88, cloud: 1, wind: 2.4 }, tuman: { n: 'Tuman', ic: '🌫️', rain: 0, snow: 0, fog: 0.97, cloud: 0.5, wind: 0.1 }
};
const SEQ = { yoz: ['ochiq', 'bulut', 'ochiq', 'yomgir', 'bulut', 'ochiq', 'tuman', 'jala', 'bulut'], qish: ['qor', 'bulut', 'ochiq', 'qor', 'boron', 'bulut', 'ochiq', 'tuman'] };
export const WX = { kind: 'ochiq', rain: 0, snow: 0, fog: 0, cloud: 0, wind: 0.3, cover: 0, wet: 0, seq: 0, left: 170 };
export const uCover = { value: 0 };
const winter = () => SET.season === 'qish';

/* ---------------- Yog'in: takrorlanuvchi quti kamera atrofida suriladi ---------------- */
const U = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector2() }, uI: { value: 0 }, uIS: { value: 0 }, uNear: { value: 0 }, uL: { value: 1 }, uMap: { value: T.soft }, uH: { value: innerHeight } }, BOX = '46.,30.,46.';
let rainM, snowM;
function buildFall() {
  const RN = Q.rain * 3, a = new Float32Array(RN * 6), b = new Float32Array(RN * 2), s = new Float32Array(RN * 2);
  for (let i = 0; i < RN; i++) { const x = Math.random() * 46, y = Math.random() * 30, z = Math.random() * 46; a.set([x, y, z, x, y, z], i * 6); b[i * 2 + 1] = 1; s[i * 2] = s[i * 2 + 1] = i / RN; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(b, 1)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  rainM = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute float e,s; uniform float uT,uI,uNear; uniform vec3 uCam; uniform vec2 uW; varying float vA;
    void main(){ vec3 B=vec3(${BOX}); float v=22.+8.*fract(s*37.); vec3 w=vec3(uW.x,-v,uW.y); vec3 p=mod(position+w*uT-uCam,B)-B*.5+uCam; p-=w*e*0.028; float d=distance(p,uCam); vA=(1.-e*.8)*step(s,uI)*smoothstep(uNear,uNear+1.2,d)*(1.-smoothstep(14.,23.,d)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: 'uniform float uL; varying float vA; void main(){ if(vA<.01) discard; gl_FragColor=vec4(vec3(.72,.78,.86)*uL,vA*.42); }' })); rainM.frustumCulled = false; rainM.visible = false; scene.add(rainM);
  const SN = Q.grass >= 40000 ? 26000 : Q.grass >= 10000 ? 9000 : 3500, p = new Float32Array(SN * 3), q = new Float32Array(SN); for (let i = 0; i < SN; i++) { p.set([Math.random() * 46, Math.random() * 30, Math.random() * 46], i * 3); q[i] = i / SN; }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(p, 3)); h.setAttribute('s', new THREE.BufferAttribute(q, 1));
  snowM = new THREE.Points(h, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute float s; uniform float uT,uIS,uNear,uH; uniform vec3 uCam; uniform vec2 uW; varying float vA;
    void main(){ vec3 B=vec3(${BOX}); float r=fract(s*91.7), v=1.1+1.3*r; vec3 p=position+vec3(uW.x,-v,uW.y)*uT; p.x+=sin(uT*1.3+s*400.)*.45; p.z+=cos(uT*1.1+s*700.)*.45; p=mod(p-uCam,B)-B*.5+uCam; float d=distance(p,uCam); vA=step(s,uIS)*smoothstep(uNear,uNear+1.,d)*(1.-smoothstep(15.,23.,d));
      vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp((.026+.045*r)*uH*1.1/max(-mv.z,.1),1.,16.); }`,
    fragmentShader: 'uniform float uL; uniform sampler2D uMap; varying float vA; void main(){ float a=texture2D(uMap,gl_PointCoord).a; a=smoothstep(.12,.6,a)*vA; if(a<.02) discard; gl_FragColor=vec4(vec3(.95,.97,1.)*uL,a*.9); }' })); snowM.frustumCulled = false; snowM.visible = false; scene.add(snowM);
}

/* ---------------- Tom, daraxt, tosh ustidagi qor: yuqoriga qaragan sirtlar oqaradi ---------------- */
const SN_GLSL = `{ float up=inverseTransformDirection(normal,viewMatrix).y; float sw=uCover*smoothstep(.32,.62,up);
#ifdef USE_ALPHATEST
 sw=uCover*.82*smoothstep(.42,.95,up+(diffuseColor.g-.12)*1.6);
#endif
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.675,.75),sw);`;
function whiten(m) {
  if (!m || m.userData.noSnow || m.userData.snowy || !m.isMeshStandardMaterial) return; m.userData.snowy = true;
  const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null, key = own ? own.toString() + (m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : m.customProgramCacheKey()) : '';
  m.onBeforeCompile = (sh, r) => { if (own) own.call(m, sh, r); sh.uniforms.uCover = uCover; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCover;').replace('#include <lights_physical_fragment>', SN_GLSL + ' roughnessFactor=mix(roughnessFactor,.7,sw); metalnessFactor*=1.-sw; }\n#include <lights_physical_fragment>'); };
  m.customProgramCacheKey = () => 'snow' + key; m.needsUpdate = true;
}
/** Dunyo qurilgach chaqiriladi: texnika va yo'l materiallaridan boshqasi qor bilan qoplana oladi */
let vehRoots = [];
function prepWhite() { const skip = new Set(); for (const g of vehRoots) g.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) skip.add(m); }); const keep = new Set([MAT.steel, MAT.steelDark, MAT.concrete, MAT.black, MAT.white, MAT.wood]); scene.traverse(o => { if (o.isMesh && !o.userData.noSnow) for (const m of [].concat(o.material)) if (!skip.has(m) || keep.has(m)) if (!keep.has(m)) whiten(m); }); }

import { PLACE } from './places.js';
import { waterDepth } from './world.js';
const noSnow = (x, z, h) => PLACE ? waterDepth(x, z) > 0.01 : h < WATER_Y + 0.06 && swampMask(x) > 0.05 || inStream(x, z, -1.2) && h < STREAM.WL + 0.08;
let ready = false, white = false;
export function initWeather(vehicles) { vehRoots = vehicles.map(v => v.group); buildFall(); ready = true; bareTrees(); if (winter() || SET.weather === 'qor' || SET.weather === 'boron') startWinter(PLACE && PLACE.snow || 0.28); }
function startWinter(g0) {
  if (!white) { white = true; prepWhite(); } land.snowInit(noSnow); const s = land.eSaved; if (s) { land.eSaved = null; land.eWas = true; for (let k = 0; k < land.E.length; k++) if (land.E[k] > -50) land.E[k] = s.e[k] / 500; g0 = s.g; } if (land.G < g0) land.setSnow(g0);
}
/* qishda bargli daraxt va butalar yalang'och */
function bareTrees() { if (STY) return; const w = SET.season === 'qish', set = (m, n) => { if (!m) return; const k = w ? 'twig' : n; m.map = TX[k + '_c']; m.normalMap = TX[k + '_n']; }; set(TREES.leafMat, 'leaf'); set(TREES.bushMat, 'bush'); }
onSet(k => { if (k === 'season') { bareTrees(); WX.left = 0; if (ready && winter()) startWinter(0.28); } if (k === 'weather') WX.left = 0; });
export function setKind(k) { WX.kind = k; if ((k === 'qor' || k === 'boron') && ready) startWinter(0.02); }

/** Har kadr. local — shu joydagi doimiy yomg'ir (botqoq dovoni) */
export function updateWeather(dt, local, day, inCab, vehicles) {
  WX.left -= dt; if (SET.weather !== 'auto') { if (WX.kind !== SET.weather && KINDS[SET.weather]) setKind(SET.weather); } else if (WX.left <= 0) { const s = SEQ[SET.season] || SEQ.yoz; setKind(s[WX.seq++ % s.length]); WX.left = 110 + Math.random() * 120; }
  const K = KINDS[WX.kind], a = 1 - Math.exp(-0.35 * dt); if (winter()) local *= 0; for (const k of ['snow', 'fog', 'cloud', 'wind']) WX[k] += (K[k] - WX[k]) * a; WX.rain += (Math.max(K.rain, local) - WX.rain) * (1 - Math.exp(-0.9 * dt));
  uRain.value = land.G > 0.05 ? 0 : WX.wet; WX.wet = clamp(WX.wet + (WX.rain > 0.1 ? dt * WX.rain * 0.05 : -dt * 0.012), 0, 1);
  // qor qatlami
  if (land.E) { const melt = winter() || WX.snow > 0.1 ? 0 : 0.006 + WX.rain * 0.004, g = land.G, cap = 0.42; if (WX.snow > 0.05 && g < cap && !SnowJob.on) land.setSnow(Math.min(cap, g + dt * WX.snow * 0.0009)); else if (melt && g > -0.2) land.setSnow(g - melt * dt); uCover.value = smooth(0.0, 0.14, land.G); }
  // yog'in
  U.uT.value = (U.uT.value + dt) % 3600; U.uCam.value.copy(camera.position); const g = 1 + 0.4 * Math.sin(U.uT.value * 0.7) * Math.sin(U.uT.value * 0.23); U.uW.value.set(-WX.wind * 2.6, WX.wind * 0.9); void g; U.uI.value = WX.rain; U.uIS.value = WX.snow; U.uNear.value = inCab ? 2.4 : 0.5; U.uL.value = lerp(0.16, 1, day); U.uH.value = innerHeight;
  if (rainM) { rainM.visible = WX.rain > 0.03; snowM.visible = WX.snow > 0.03; }
  if (WX.rain > 0.05) { const m = Math.floor(WX.rain * 26 * dt * 60 * 0.4 + Math.random()); for (let i = 0; i < m; i++) { const x = camera.position.x + (Math.random() - 0.5) * 34, z = camera.position.z + (Math.random() - 0.5) * 34, y = terrainH(x, z); for (let q = 0; q < 2; q++) grains.emit(x, y + 0.02, z, (Math.random() - 0.5) * 0.9, 0.9 + Math.random(), (Math.random() - 0.5) * 0.9, COL.splash, 0.28, 1); } }
  // bo'ronda yer bo'ylab uchadigan qor
  if (WX.snow > 0.7 && Math.random() < dt * 9) { const x = camera.position.x + (Math.random() - 0.3) * 30, z = camera.position.z + (Math.random() - 0.5) * 30; puffs.emit(x, land.topH(x, z) + 0.3, z, -WX.wind * 2.4, 0.15, WX.wind * 0.8, COL.snow, 1.8, -0.005); }
  if (land.E && land.G > 0.02) for (const v of vehicles) { const s = Math.abs(v.vf ?? v.spd ?? 0); if (s > 2.5 && Math.random() < s * dt * 1.6 && land.snowAt(v.x, v.z) > 0.06) { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), q = Math.random() < 0.5 ? 1 : -1; puffs.emit(v.x - fx * v.halfL * 0.8 + fz * q * v.halfW, v.y + 0.3, v.z - fz * v.halfL * 0.8 - fx * q * v.halfW, -fx * s * 0.2, 0.5, -fz * s * 0.2, COL.snow, 1.4, 0.01); } }
}
/* Shahar mashinalari ham iz qoldiradi */
let ct = 0; export function trafficTracks(dt, carCols) { if (!land.E || land.G < 0.03) return; ct += dt; if (ct < 0.12) return; ct = 0; carCols((x, z) => { if (Math.abs(x - camera.position.x) < 60 && Math.abs(z - camera.position.z) < 60) land.pressSnow(x, z, 0.75, 0.6); }); }

/* ---------------- Kabina oynasidagi tomchilar ---------------- */
{ const m = MAT.cabGlass, u = { uR: { value: 0 }, uTt: { value: 0 } }; m.userData.rain = u; m.userData.noSnow = true;
  m.onBeforeCompile = sh => { sh.uniforms.uR = u.uR; sh.uniforms.uTt = u.uTt; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOp; uniform float uR,uTt; float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float drops(vec2 p,float sc,float sp){ p*=sc; float c=floor(p.x); p.y+=uTt*sp*(.4+h1(vec2(c,7.)))*step(.72,h1(vec2(c,3.))); vec2 i=floor(p),f=fract(p)-.5; float r=h1(i+.5); f+=.3*vec2(h1(i)-.5,h1(i+9.)-.5); float d=length(f*vec2(1.,.8)); return smoothstep(.06+.2*r,.02,d)*step(1.-uR*.62,h1(i+3.)); }`)
      .replace('#include <opaque_fragment>', `if(uR>.03){ vec2 q=vec2(vOp.x+vOp.z*.8,vOp.y); float d=max(drops(q,46.,1.6),drops(q+3.7,24.,3.2)); outgoingLight=mix(outgoingLight,vec3(.75,.82,.9)*(.35+.9*fract(d*3.1)),d*.8); diffuseColor.a=max(diffuseColor.a,d*.5); }\n#include <opaque_fragment>`); }; }
export function glassTick(dt) { const u = MAT.cabGlass.userData.rain; u.uTt.value = (u.uTt.value + dt) % 1000; u.uR.value = WX.rain; }

/* ---------------- Qor tozalash ishi ---------------- */
const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);
const ZONES = [{ n: "Bog' ko'chasi", p: line([-50, 50], [-14, 50], 40), w: 6 }, { n: "Do'kon ko'chasi", p: line([-3, 50], [36, 50], 42), w: 6 }, { n: "Katta yo'l", p: Array.from({ length: 46 }, (_, i) => [-54 + i, roadZ(-54 + i)]), w: 9 }, { n: 'Maktab ko\'chasi', p: line([-52, 88], [-16, 88], 38), w: 6 }];
export const SnowJob = {
  on: false, pct: 0, t: 0, i: 0, grp: null,
  get z() { return ZONES[this.i % ZONES.length]; },
  avail() { return !!land.E && land.G > 0.12; },
  start(o) {
    this.o = o || this.o; if (!this.avail()) { this.o.toast("Qor hali yetarli emas — Sozlamalarda faslni «Qish» qiling", '#ffd27a'); return; } this.stop(); const z = this.z, C = this.cells = new Set();
    for (let i = 0; i < z.p.length - 1; i++) { const [ax, az] = z.p[i], [bx, bz] = z.p[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, nx = (bz - az) / l, nz = -(bx - ax) / l; for (let t = 0; t < 1; t += 0.5) for (let q = -z.w / 2 + 0.6; q <= z.w / 2 - 0.6; q += 0.5) C.add(land.idx(lerp(ax, bx, t) + nx * q, lerp(az, bz, t) + nz * q)); }
    this.on = true; this.pct = 0; const g = this.grp = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x39b6ff, transparent: true, opacity: 0.8 }), pg = new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8);
    z.p.forEach(([x, zz], i) => { if (i % 6 && i !== z.p.length - 1) return; const [bx, bz] = z.p[Math.min(i + 1, z.p.length - 1)], [ax, az] = z.p[Math.max(0, i - 1)], l = Math.hypot(bx - ax, bz - az) || 1; for (const s of [-1, 1]) { const o2 = new THREE.Mesh(pg, m), X = x + (bz - az) / l * s * (z.w / 2 + 0.4), Z = zz - (bx - ax) / l * s * (z.w / 2 + 0.4); o2.position.set(X, terrainH(X, Z) + 0.9, Z); g.add(o2); } }); scene.add(g);
    this.o.showCard(`<h3>❄️ Qor tozalash: ${z.n}</h3><div>Ko'k qoziqlar orasidagi yo'lni qordan tozalang. Buldozer otvalini <b>Q/E</b> bilan burib yursangiz, qor yo'l chetiga oqadi. Yuklagich bilan Kamazga ortib chiqarish ham mumkin.</div><div class="tot">Mukofot: 45 000 so'm</div>`, 9);
  },
  stop() { if (this.grp) { scene.remove(this.grp); this.grp = null; } this.on = false; },
  measure() { let n = 0, d = 0; for (const k of this.cells) { n++; if (land.snowK(k) < 0.06) d++; } this.pct = Math.min(100, Math.round(d / n * 100 / 0.88)); return this.pct; },
  update(dt, active) { if (!this.on) return; if (!this.avail()) { this.stop(); return; } this.t += dt; if (this.t < 0.5) return; this.t = 0; this.v = active; if (this.measure() >= 100) { const z = this.z; this.stop(); this.i++; this.o.pay(45000); this.o.showCard(`<h3>✅ ${z.n} qordan tozalandi!</h3><div class="tot">+45 000 so'm</div>`, 6); } },
  center() { const p = this.z.p[this.z.p.length >> 1]; return p; },
  hud(v, yaw) { if (!this.on) return ''; const [x, z] = this.center(), d = Math.hypot(v.x - x, v.z - z), a = Math.atan2(x - v.x, z - v.z) - yaw; return `❄️ <b>Qor tozalash</b>: ${this.pct}%<div class="bar"><i style="width:${this.pct}%;background:#4fc3f7"></i></div>${d > 30 ? `<span class="nav" style="transform:rotate(${(-a).toFixed(2)}rad)">⬆</span> ${Math.round(d)} m` : ''}`; }
};
void CELL; void HX; void HZ; void uSnow; void SITE; void STREETS; void TOWN; void ASPH; void G;
