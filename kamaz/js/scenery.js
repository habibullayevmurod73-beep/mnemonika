/* Manzara: uzoq qorli tog'lar, sharshara, soy qirg'oqlari (tosh, qamish, ko'pik), gulzor o'tloqlar, qurilish maydoni jihozlari */
import { THREE, G, Q, MAT, T, scene, clamp, lerp, smooth, rnd, box, rbox, cyl, TX, surf } from './core.js';
import { SITE, FARM, DALA, STREAM, streamZ, groundH, terrainH, padMasks, roadZ, inStream, buildingCols, fbm2, WATER_Y, ROAD_HW } from './world.js';
import { emit, puff, COL } from './fx.js';

const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), V1 = new THREE.Vector3(), S1 = new THREE.Vector3(), E1 = new THREE.Euler();
function inst(geo, mat, list, cast = false) {
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((o, i) => { Q4.setFromEuler(E1.set(o.rx || 0, o.ry || 0, o.rz || 0)); M4.compose(V1.set(o.x, o.y, o.z), Q4, S1.set(o.sx ?? o.s, o.sy ?? o.s, o.sz ?? o.s)); m.setMatrixAt(i, M4); if (o.c) m.setColorAt(i, o.c); });
  m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m;
}
const freeGround = (x, z, m = 2) => {
  if (Math.abs(x) > 285 || Math.abs(z) > 135) return false;
  if (Math.abs(z - roadZ(x)) < ROAD_HW + 4 + m) return false;
  const p = padMasks(x, z); if (p.q + p.dp + p.lg + p.tr + p.sm + p.st + p.dl > 0.01) return false;
  if (p.tw > 0.01 || inStream(x, z, 3)) return false;
  return true;
};

/* ---------- 1. Uzoq tog' tizmasi (qor bilan) ---------- */
function buildMountains() {
  // halqa bo'ylab uzluksiz tizma: qirrali shovqin, yonbag'irda o'rmon, yuqorida qoya va qor
  const NA = Q.grass >= 40000 ? 300 : 180, NR = Q.grass >= 40000 ? 34 : 22, p = [], c = [], ix = [], col = new THREE.Color(), GR = new THREE.Color(0x4f6134), FO = new THREE.Color(0x33472a), RK = new THREE.Color(0x6f675c), RD = new THREE.Color(0x4a443d), SN = new THREE.Color(0xf1f5fa);
  const ridge = (x, z) => { let v = 0, a = 0.55, f = 1; for (let i = 0; i < 4; i++) { const n = 1 - Math.abs(fbm2(x * f, z * f) * 2 - 1); v += a * n * n; a *= 0.5; f *= 2.1; x += 17; z += 5; } return v; };
  const hAt = (x, z, t) => { const m = Math.sin(Math.min(1, t * 1.25) * 1.5708); return -6 + 14 * Math.min(1, t * 6) + m * (30 + 190 * Math.max(0, ridge(x * 0.0042 + 3, z * 0.0042 + 9) - 0.18)) * (0.55 + 0.75 * fbm2(x * 0.002 + 40, z * 0.002)); };
  for (let j = 0; j <= NR; j++) { const t = j / NR; for (let i = 0; i <= NA; i++) { const a = i / NA * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = 1 / Math.max(Math.abs(ca) / 312, Math.abs(sa) / 153), r0 = Math.min(k, 330), r = r0 + (t ** 1.35) * 620, x = ca * r, z = sa * r; p.push(x, hAt(x, z, t), z); } }
  const w = NA + 1; for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const q = j * w + i; ix.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal;
  if (n.getY(w * 3 + 5) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); }
  const uv = []; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], ny = g.attributes.normal.getY(i / 3), v = fbm2(x * 0.02, z * 0.02), hy = y + (v - 0.5) * 34; uv.push(x / 38, (z + y) / 38);
    col.copy(GR).lerp(FO, smooth(0.42, 0.58, v)); col.lerp(col.clone().copy(RK).lerp(RD, v), clamp(smooth(34, 74, hy) + smooth(0.8, 0.62, ny), 0, 1)); col.lerp(SN, smooth(92, 112, hy) * smooth(0.45, 0.72, ny)); c.push(col.r, col.g, col.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: 1 })); m.material.color.setScalar(0.9); surf(m.material, { set: 'rock', m: 46, k: 1.3, g: 2.6, wet: 0 }); m.frustumCulled = false; scene.add(m);
}

/* ---------- 2. Sharshara: shimoliy qoyadan botqoq ko'liga ---------- */
function streakTex() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = 'rgba(190,215,225,0.55)'; c.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 140; i++) { const x = rnd() * 64, y = rnd() * 256, l = 20 + rnd() * 70; c.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.6})`; c.fillRect(x, y, 1 + rnd() * 2.5, l); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const falls = [];
function buildWaterfall(x0, zTop, zBot, w0, w1) {
  const n = 40, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = lerp(zTop, zBot, t), w = lerp(w0, w1, t), x = x0 + Math.sin(t * 5) * 1.2;
    const y = Math.max(groundH(x, z), WATER_Y) + 0.18;
    for (const k of [-1, 1]) { pos.push(x + k * w / 2, y, z); uv.push((k + 1) / 2 * w / 4, t * 6); }
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const tex = streakTex(), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.92, roughness: 0.2, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.8 }));
  m.renderOrder = 2; scene.add(m);
  // qoyalar va toshlar sharshara yonida
  const stones = [];
  for (let i = 0; i < 60; i++) { const t = rnd(), z = lerp(zTop, zBot, t), sd = rnd() < 0.5 ? -1 : 1, x = x0 + sd * (lerp(w0, w1, t) / 2 + 0.5 + rnd() * 4); const s = 0.6 + rnd() * 2.2; stones.push({ x, y: groundH(x, z) + s * 0.2, z, s, sy: s * (0.5 + rnd() * 0.5), rx: rnd() * 3, ry: rnd() * 3 }); }
  inst(new THREE.DodecahedronGeometry(1, 0), MAT.stone, stones, true);
  const bx = x0 + Math.sin(5) * 1.2;
  falls.push({ tex, bx, bz: zBot, by: Math.max(groundH(bx, zBot), WATER_Y), w: w1, t: 0 });
}

/* ---------- 3. Soy: ko'pikli qirg'oqlar, toshlar, qamish ---------- */
function dressStream() {
  const sm = G.stream && G.stream.material; if (!sm) return;
  // qirg'oq chizig'ida oq ko'pik, o'rtada chuqurroq (to'qroq) suv
  sm.onBeforeCompile = sh => {
    sh.uniforms.uT = G.streamT = { value: 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; uniform float uT;
      float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float zc = ${SITE.z.toFixed(3)} + ${STREAM.dz.toFixed(3)} + 2.6*sin((vWp.x-(${SITE.x.toFixed(3)}))*0.11) + 1.2*sin((vWp.x-(${SITE.x.toFixed(3)}))*0.31+1.0);
      float e = abs(vWp.z - zc) / ${(STREAM.hw + STREAM.bank).toFixed(3)};
      float n = ns(vec2(vWp.x*1.3 - uT*1.6, vWp.z*1.3)) * 0.6 + ns(vec2(vWp.x*3.1 - uT*2.4, vWp.z*3.1)) * 0.4;
      float foam = smoothstep(0.42, 0.62, e + (n - 0.5) * 0.25) * (1.0 - smoothstep(0.9, 1.0, e));
      float streak = smoothstep(0.72, 0.95, ns(vec2(vWp.x*0.45 - uT*1.1, vWp.z*2.4))) * (1.0 - e) * 0.35;
      diffuseColor.rgb = mix(diffuseColor.rgb * 0.78, diffuseColor.rgb * 1.25, e * 0.6);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.9), clamp(foam * 0.75 + streak, 0.0, 1.0));
      diffuseColor.a *= mix(0.92, 0.55, smoothstep(0.75, 1.0, e)) + foam * 0.2;`);
  };
  sm.needsUpdate = true;
  // qirg'oq toshlari va shag'al
  const L = SITE.w + 4, stones = [], pebbles = [], reeds = [];
  const rg = rnd;
  for (let i = 0; i < 150; i++) {
    const x = SITE.x - L / 2 + rg() * L, sd = rg() < 0.5 ? -1 : 1, off = STREAM.hw + STREAM.bank * (0.55 + rg() * 0.6), z = streamZ(x) + sd * off;
    const s = 0.25 + rg() * 0.6; stones.push({ x, y: terrainH(x, z) + s * 0.15, z, s, sy: s * (0.55 + rg() * 0.4), rx: rg() * 3, ry: rg() * 3, c: new THREE.Color().setHSL(0.08, 0.08, 0.45 + rg() * 0.25) });
  }
  for (let i = 0; i < 160; i++) { const x = SITE.x - L / 2 + rg() * L, sd = rg() < 0.5 ? -1 : 1, z = streamZ(x) + sd * (STREAM.hw + rg() * 1.2); const s = 0.1 + rg() * 0.16; pebbles.push({ x, y: terrainH(x, z) + 0.02, z, s, sy: s * 0.5, ry: rg() * 3 }); }
  inst(new THREE.DodecahedronGeometry(1, 0), MAT.stone, stones, true);
  inst(new THREE.IcosahedronGeometry(1, 0), MAT.stone, pebbles);
  // qamishlar: o'zan bo'ylab, qurilish maydonidan tashqarida (yuqori va pastki oqim) va botqoqda
  const reedGeo = new THREE.ConeGeometry(0.05, 1, 4, 1); reedGeo.translate(0, 0.5, 0);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x6f8a3a, roughness: 0.9 });
  const add = (x, z, hgt) => reeds.push({ x, y: groundH(x, z) - 0.05, z, s: 1, sx: 1 + rg(), sy: hgt, sz: 1 + rg(), rx: (rg() - 0.5) * 0.3, rz: (rg() - 0.5) * 0.3, c: new THREE.Color().setHSL(0.17 + rg() * 0.06, 0.45, 0.28 + rg() * 0.15) });
  for (let i = 0; i < 900; i++) { const x = 92 + rg() * 72, z = roadZ(x) + (rg() < 0.5 ? -1 : 1) * (ROAD_HW + 6 + rg() * 60); const h = groundH(x, z); if (h > WATER_Y + 0.5 || h < WATER_Y - 0.7) continue; add(x, z, 1.2 + rg() * 1.4); }
  for (let i = 0; i < 260; i++) { const x = SITE.x - L / 2 + rg() * L, sd = rg() < 0.5 ? -1 : 1, z = streamZ(x) + sd * (STREAM.hw + STREAM.bank + 0.6 + rg() * 1.5); if (Math.abs(x - SITE.x) < SITE.w / 2 - 3) continue; add(x, z, 0.8 + rg()); }
  if (reeds.length) inst(reedGeo, reedMat, reeds);
  // qamish boshchalari (qo'ng'ir)
  const heads = reeds.filter(() => rg() < 0.35).map(r => ({ x: r.x, y: r.y + r.sy * 0.92, z: r.z, s: 1, sx: 0.06, sy: 0.22, sz: 0.06, c: new THREE.Color(0x5a3a1e) }));
  if (heads.length) inst(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), heads);
  // kirish quvuri: suv otilib chiqadi (sharsharacha)
  const sx = -1, x = SITE.x + sx * (SITE.w / 2 + 1), zc = streamZ(x);
  falls.push({ pipe: true, bx: x - sx * 0.2, bz: zc, by: STREAM.WL, w: 2.2, t: 0 });
  const jg = new THREE.CylinderGeometry(1.15, 1.35, 1.2, 16, 1, true, -Math.PI / 2, Math.PI); jg.rotateZ(Math.PI / 2);
  const jet = new THREE.Mesh(jg, new THREE.MeshStandardMaterial({ map: streakTex(), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, roughness: 0.2 }));
  jet.position.set(x - sx * 0.1, STREAM.WL - 0.25, zc); jet.renderOrder = 2; scene.add(jet); falls[falls.length - 1].tex = jet.material.map;
}

/* ---------- 4. Gulzor o'tloqlar ---------- */
function buildFlowers() {
  const n = QUALITY_N(2600), list = [], cols = [0xffd54f, 0xffffff, 0xba68c8, 0xe53935, 0x64b5f6, 0xffb74d];
  let tries = 0;
  while (list.length < n && tries++ < n * 6) {
    // gullar to'p-to'p o'sadi
    const cx = -280 + rnd() * 560, cz = -130 + rnd() * 260; if (!freeGround(cx, cz, 4) || Math.abs(cx - FARM.x) < 36 && cz > FARM.z - 17 && cz < FARM.yz + 13) continue;
    const col = new THREE.Color(cols[Math.floor(rnd() * cols.length)]), k = 6 + Math.floor(rnd() * 14);
    for (let j = 0; j < k; j++) { const x = cx + (rnd() - 0.5) * 5, z = cz + (rnd() - 0.5) * 5; if (!freeGround(x, z, 3)) continue; const s = 0.08 + rnd() * 0.07; list.push({ x, y: groundH(x, z) + 0.25 + rnd() * 0.2, z, s, ry: rnd() * 6, c: col }); }
  }
  const tx = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.translate(64, 64);
    for (let l = 0; l < 2; l++) for (let i = 0; i < 11; i++) { c.save(); c.rotate((i + l * 0.5) / 11 * 6.283); const g = c.createLinearGradient(8, 0, 60, 0); g.addColorStop(0, '#9a9a9a'); g.addColorStop(0.5, l ? '#ffffff' : '#d8d8d8'); g.addColorStop(1, '#f2f2f2'); c.fillStyle = g; c.beginPath(); c.moveTo(8, 0); c.bezierCurveTo(24, -13, 52, -14, l ? 58 : 62, 0); c.bezierCurveTo(52, 14, 24, 13, 8, 0); c.fill(); c.strokeStyle = 'rgba(90,90,90,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(12, 0); c.lineTo(54, 0); c.stroke(); c.restore(); }
    c.fillStyle = '#c99a2a'; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill(); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = Math.sqrt(i / 60) * 13; c.fillStyle = i % 2 ? '#8a5a14' : '#f0c850'; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 1.4, 0, 7); c.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
  const fg = new THREE.CircleGeometry(1, 10); { const p = fg.attributes.position; for (let i = 1; i < p.count; i++) p.setZ(i, 0.28); fg.computeVertexNormals(); fg.rotateX(-1.15); }
  for (const f of list) f.s *= 0.62;
  inst(fg, new THREE.MeshStandardMaterial({ map: tx, alphaTest: 0.4, color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide }), list);
  const stems = list.map(f => ({ x: f.x, y: f.y - 0.14, z: f.z, s: 1, sx: 0.012, sy: 0.28, sz: 0.012 }));
  inst(new THREE.CylinderGeometry(1, 1, 1, 3), new THREE.MeshStandardMaterial({ color: 0x3f6b2a, roughness: 0.9 }), stems);
}
const QUALITY_N = n => Math.round(n * (Q.grass >= 40000 ? 1 : Q.grass >= 10000 ? 0.6 : 0.3));

/* ---------- 5. Qurilish maydoni jihozlari ---------- */
function buildSiteDress() {
  const S = SITE, hw = S.w / 2, out = [];
  const place = (o, x, z, r, ry = 0) => { o.position.set(x, groundH(x, z), z); o.rotation.y = ry; scene.add(o); if (r) buildingCols.push({ x, z, r }); return o; };
  // to'siq: ustunchalar + qizil-oq lenta (janub va g'arb tomonlar)
  const tapeTex = (() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8; const c = cv.getContext('2d'); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#d32f2f'; c.fillRect(i * 8, 0, 8, 8); } const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const posts = [], tapeM = new THREE.MeshStandardMaterial({ map: tapeTex, roughness: 0.6, side: THREE.DoubleSide });
  const fenceLine = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 4);
    for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t); posts.push({ x, y: groundH(x, z) + 0.6, z, s: 1, sx: 0.07, sy: 1.2, sz: 0.07 }); }
    for (let i = 0; i < n; i++) {
      const ax = lerp(x0, x1, i / n), az = lerp(z0, z1, i / n), bx = lerp(x0, x1, (i + 1) / n), bz = lerp(z0, z1, (i + 1) / n);
      const ya = groundH(ax, az) + 1.0, yb = groundH(bx, bz) + 1.0, l = Math.hypot(bx - ax, bz - az);
      const g = new THREE.PlaneGeometry(l, 0.1); g.attributes.uv.array.forEach((v, k, arr) => { if (k % 2 === 0) arr[k] = v * l; });
      const m = new THREE.Mesh(g, tapeM); m.position.set((ax + bx) / 2, (ya + yb) / 2, (az + bz) / 2); m.rotation.set(0, -Math.atan2(bz - az, bx - ax), Math.atan2(yb - ya, l)); scene.add(m);
    }
  };
  const m = 4;
  fenceLine(S.x - hw - m, S.z - hw - m, S.x + hw + m, S.z - hw - m);
  fenceLine(S.x - hw - m, S.z - hw - m, S.x - hw - m, S.z + 8);
  inst(new THREE.CylinderGeometry(1, 1, 1, 6), MAT.steelDark, posts);
  // vagon-ofislar (konteyner)
  const cont = (x, z, ry, col) => {
    const g = new THREE.Group();
    const mt = new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.4, }); surf(mt, { set: 'metalroof', mode: 'clad', m: 1.5 });
    box(g, [6, 2.6, 2.4], [0, 1.5, 0], mt); box(g, [6.1, 0.12, 2.5], [0, 2.85, 0], MAT.steelDark);
    for (const sx of [-1.6, 0.8]) box(g, [1.1, 0.8, 0.05], [sx, 1.8, 1.22], MAT.glass, false);
    box(g, [0.9, 2.0, 0.05], [2.2, 1.2, 1.22], MAT.steelDark, false);
    for (const sx of [-2.6, 2.6]) for (const sz of [-1, 1]) box(g, [0.3, 0.3, 0.3], [sx, 0.15, sz], MAT.concrete);
    box(g, [1.0, 0.1, 0.9], [2.2, 0.22, 1.7], MAT.steelDark); lampBox(g, [2.2, 2.4, 1.3]);
    return place(g, x, z, 3.2, ry);
  };
  const lampBox = (g, p) => box(g, [0.25, 0.15, 0.15], p, MAT.lamp, false);
  cont(S.x - hw - 9, S.z - 18, Math.PI / 2, 0x2e6fb0);
  cont(S.x - hw - 9, S.z - 10.5, Math.PI / 2, 0xe0e0e0);
  // biotualet
  { const g = new THREE.Group(); rbox(g, [1.1, 2.2, 1.1], [0, 1.1, 0], new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.5 }), 0.06); box(g, [1.15, 0.1, 1.15], [0, 2.25, 0], MAT.white); place(g, S.x - hw - 8.5, S.z - 2, 0.8, Math.PI / 2); }
  // chiroq minorasi (tunda ishlaydi)
  for (const [x, z] of [[S.x - hw - 5, S.z - hw - 6], [S.x + hw + 6, S.z - hw - 6]]) {
    const g = new THREE.Group();
    rbox(g, [1.4, 1.0, 2.6], [0, 0.85, 0], MAT.yellow, 0.06); for (const sz of [-1, 1]) cyl(g, 0.35, 0.35, 0.25, [0.8, 0.35, sz * 0.8], MAT.rubber, [0, 0, Math.PI / 2], 12);
    cyl(g, 0.09, 0.12, 8.5, [0, 5.4, 0], MAT.steel, [0, 0, 0], 8);
    box(g, [2.2, 0.12, 0.12], [0, 9.6, 0], MAT.steelDark);
    for (const sx of [-0.8, -0.27, 0.27, 0.8]) { const l = box(g, [0.45, 0.4, 0.15], [sx, 9.85, 0.1], MAT.lamp, false); l.rotation.x = -0.5; }
    place(g, x, z, 1.4, Math.atan2(S.x - x, S.z - z));
    const sp = new THREE.SpotLight(0xfff1d6, 0, 70, 0.75, 0.5, 1.2); sp.position.set(x, groundH(x, z) + 9.8, z); sp.target.position.set(S.x, S.L, S.z - 6); scene.add(sp, sp.target);
    (G.siteLights || (G.siteLights = [])).push(sp);
  }
  // quvurlar taxlami, poddonlar, konuslar, beton bloklar
  { const g = new THREE.Group(); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) cyl(g, 0.45, 0.45, 6, [(i - (3 - r) / 2) * 0.92, 0.45 + r * 0.8, 0], MAT.concrete, [Math.PI / 2, 0, 0], 14); place(g, S.x + hw + 7, S.z - 10, 3, 0); }
  { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { box(g, [1.2, 0.14, 1.0], [0, 0.07 + i * 0.15, 0], MAT.wood); } box(g, [1.1, 0.8, 0.9], [0, 0.95, 0], new THREE.MeshStandardMaterial({ color: 0xbfa27a, roughness: 0.9 })); place(g, S.x + hw + 6, S.z - 2, 1, 0.3); }
  for (let i = 0; i < 6; i++) { const x = S.x + hw + 5 + (i % 2) * 1.3, z = S.z + 4 + i * 2.2; const g = new THREE.Group(); box(g, [0.6, 0.8, 2.0], [0, 0.4, 0], MAT.concrete); place(g, x, z, 0, 0); }
  const cones = [];
  for (let i = 0; i < 10; i++) { const x = S.x - hw - 2 + (rnd() - 0.5) * 2, z = S.z + 10 + i * 2.4; cones.push({ x, y: groundH(x, z) + 0.35, z, s: 1, sx: 0.28, sy: 0.7, sz: 0.28 }); }
  inst(new THREE.ConeGeometry(1, 1, 10), new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.5 }), cones);
}

export function buildScenery() {
  buildMountains();
  buildWaterfall(150, -146, -112, 3.2, 7.5);
  dressStream();
  buildFlowers();
  buildSiteDress();
}
let acc = 0;
export function updateScenery(dt, t, night) {
  acc += dt;
  for (const f of falls) {
    if (f.tex) f.tex.offset.y -= dt * (f.pipe ? 1.6 : 1.1);
    if (Math.random() < dt * (f.pipe ? 10 : 16)) {
      const x = f.bx + (Math.random() - 0.5) * f.w, z = f.bz + (Math.random() - 0.5) * 1.5;
      emit(x, f.by + 0.1, z, (Math.random() - 0.5) * 1.5, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 1.5, COL.splash, 1.2, 1);
      if (Math.random() < 0.35) puff(x, f.by + 0.4, z, (Math.random() - 0.5) * 0.5, 0.4, (Math.random() - 0.5) * 0.5, [0.85, 0.9, 0.92], f.pipe ? 1.8 : 3.2, -0.01);
    }
  }
  if (G.streamT) G.streamT.value = t;
  if (G.siteLights) for (const l of G.siteLights) l.intensity = night ? 380 : 0;
}
