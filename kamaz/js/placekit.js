/* Joylardagi narsalar: qoyalar, daraxtzor, gul, qamish, paporotnik, kaktus, ko'prik, to'siq, tunnel, daryo, ko'l va muz */
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THREE, G, Q, T, TX, MAT, scene, renderer, clamp, lerp, smooth, mulberry, box, cyl, rbox, surf, logMesh } from './core.js';
import { PLACE as P, fbm } from './places.js';
import { land, view, TREES, SOFT, treeCols, buildingCols, DECKS, WATER, terrainH } from './world.js';
import { HX, HZ, CELL, uPl } from './land.js';
import { rockGeo as rockG0 } from './rock.js';
import { STY, pineFar, leafFar, flat } from './style.js';
const rockGeo = (s, d, y, c) => STY ? flat(rockG0(s, Math.min(d, d > 1 ? 2 : 1), y, c)) : rockG0(s, d, y, c);
import { emit, puff, COL } from './fx.js';
import { Post } from './post.js';

const V3 = THREE.Vector3, V = (x = 0, y = 0, z = 0) => new V3(x, y, z), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E1 = new THREE.Euler(), p1 = V(), s1 = V(), PI = Math.PI;
const RICH = Q.grass >= 40000 ? 1 : Q.grass >= 10000 ? 0.55 : 0.25, qn = n => Math.max(1, Math.round(n * RICH));
const col = new THREE.Color();
const std = o => new THREE.MeshStandardMaterial(o);
const mtx = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => M4.compose(p1.set(x, y, z), Q4.setFromEuler(E1.set(rx, ry, rz)), s1.set(sx, sy, sz));
function inst(geo, mat, list, cast = true) {
  if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((o, i) => { m.setMatrixAt(i, mtx(o.x, o.y, o.z, o.rx || 0, o.ry || 0, o.rz || 0, o.sx ?? o.s, o.sy ?? o.s, o.sz ?? o.s)); if (o.c) m.setColorAt(i, o.c); }); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m;
}
let SM = null;
if (P) {
  const t = P.tint || {}, set = (u, a) => a && u.value.set(...a); set(uPl.uTG, t.grass); set(uPl.uTD, t.dirt); set(uPl.uTS, t.sand); set(uPl.uTR, t.rock); set(uPl.uTM, t.mud || t.dirt); uPl.uPB.value = P.pud ?? -1;
  if (t.strata) { uPl.uStr.value.set(t.strata[0], t.strata[1], 0); uPl.uSa.value.set(...t.strata[2]); uPl.uSb.value.set(...t.strata[3]); uPl.uSc.value.set(...t.strata[4]); }
  const b = t.blade || [1, 1, 0.9]; P.bladeC = (c, x, z, r, pt) => c.setRGB((0.92 + (1 - pt) * 0.32) * b[0], (0.94 + (1 - pt) * 0.04) * b[1], 0.82 * b[2]).multiplyScalar(0.78 + r * 0.38);
  P.stoneMat = () => { if (SM) return SM; SM = MAT.stone.clone(); const s = P.stone || [1.02, 1.0, 0.97]; SM.color.setRGB(0.62 * s[0], 0.62 * s[1], 0.62 * s[2]); return SM; };
}

/* ======================= QOYA ======================= */
/** Sinib tushgan tosh plita: tekis yuzli, burchaklari uchgan */
function slabGeo(seed) {
  const r = mulberry(seed), pts = []; for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) { const c = V(x + (r() - 0.5) * 0.2, y + (r() - 0.5) * 0.18, z + (r() - 0.5) * 0.2), k = 0.05 + r() * r() * 0.3; pts.push(c.clone().setX(c.x * (1 - k * 2)), c.clone().setY(c.y * (1 - k * 1.6)), c.clone().setZ(c.z * (1 - k * 2))); }
  return new ConvexGeometry(pts);
}
const solid = (x, z, r) => buildingCols.push({ x, z, r });
const bags = (geos, mat, list, cast) => geos.map((g, i) => inst(g, mat, list.filter((_, k) => k % geos.length === i), cast));
const o8 = new Float32Array(8);
const dirtAt = (x, z) => { o8.fill(0); P.spl(x, z, P.gnd(x, z), o8, P.slope(x, z)); return o8[0] + o8[1]; };
function buildCliffs() {
  if (P.noBlocks && P.noBlocks(0, 0) && P.noBlocks(200, 100)) return; const r = P.rnd, L = [], ice = [], BM = P.blockMax || 4.8, X = 236, Z = 176, st = RICH > 0.9 ? 2.5 : 3.3;
  for (let z0 = -Z; z0 < Z; z0 += st) for (let x0 = -X; x0 < X; x0 += st) {
    let x = x0 + (r() - 0.5) * st, z = z0 + (r() - 0.5) * st; if (P.noBlocks && P.noBlocks(x, z)) continue; const e = 1.3, gx = (P.gnd(x + e, z) - P.gnd(x - e, z)) / (2 * e), gz = (P.gnd(x, z + e) - P.gnd(x, z - e)) / (2 * e), s = Math.hypot(gx, gz); if (s < 1.0) continue;
    const dx = -gx / s, dz = -gz / s, w = lerp(2.2, BM, r() ** 1.4); let h = w * (0.8 + r() * 1.0), d = w * (0.7 + r() * 0.4); if (r() > 0.92) continue;
    if (dirtAt(x + dx * w * 0.75, z + dz * w * 0.75) > 0.45) { x -= dx * w * 0.42; z -= dz * w * 0.42; }
    const up = P.gnd(x - dx * w * 0.8, z - dz * w * 0.8), top = Math.min(P.gnd(x, z) + h * 0.5, up + 0.45 * r() + 0.1 + h * 0.03), ft = P.gnd(x + dx * d * 0.62, z + dz * d * 0.62), bt = Math.max(Math.min(top - h, ft - 0.4), top - Math.max(h, w * 1.9)); h = top - bt; const y = top - h * 0.45, v = 0.8 + r() * 0.42, ya = Math.atan2(dx, dz) + (r() - 0.5) * 0.5; L.push({ x, y, z, ry: ya, rx: (r() - 0.5) * 0.12, rz: (r() - 0.5) * 0.12, sx: w, sy: h, sz: d, c: new THREE.Color(v, v * (0.985 + r() * 0.03), v * (0.95 + r() * 0.06)) });
    if (Math.abs(x) < P.lim.x + 5 && Math.abs(z) < P.lim.z + 5) solid(x, z, w * 0.42);
    if (P.icicles && w > 2.6 && r() < 0.55) for (let k = 0; k < 7; k++) { const u = (r() - 0.5) * w * 0.8, q = 0.3 + r() * r() * 1.5; ice.push({ x: x + Math.sin(ya) * d * 0.5 + Math.cos(ya) * u, y: y + h * (0.28 + r() * 0.1), z: z + Math.cos(ya) * d * 0.5 - Math.sin(ya) * u, s: 1, sx: 0.05 + q * 0.05, sy: q, sz: 0.05 + q * 0.05 }); }
  }
  bags([1, 2, 3, 4, 5, 6].map(i => slabGeo(i * 37)), P.stoneMat(), L); P.nBlocks = L.length;
  if (ice.length) { const g = new THREE.ConeGeometry(1, 1, 6); g.translate(0, 0.5, 0); g.rotateX(PI); const m = std({ color: 0xcfe6f5, roughness: 0.08, transparent: true, opacity: 0.8, envMapIntensity: 1.4 }); m.userData.noSnow = true; inst(g, m, ice, false); }
}
const WR = [];   // suvdagi toshlar: atrofida ko'pik
function buildBoulders() {
  const r = P.rnd, big = [], R = TREES.rocks, n = qn(P.nB || 0), rg = P.round ? 0.8 : 0.72; let nr = 0; R.count = 0;
  for (let t = 0; t < n * 400 && big.length + nr < n; t++) {
    const x = (r() - 0.5) * 330, z = (r() - 0.5) * 250, k = P.boulders(x, z, r); if (!k || r() > k || P.inPad(x, z, 2) || nearVeh(x, z, 5) || inDeck(x, z, 2)) continue;
    const s = k * (0.28 + r() ** 2.4 * 1.5), y = P.gnd(x, z), wd = lvl(x, z) - y, v = 0.85 + r() * 0.4, c = new THREE.Color(v, v * 0.985, v * 0.95); if (P.moss && r() < 0.7) c.multiply(col.setRGB(0.8, 1.05, 0.55));
    if (s < 1.05 && wd < 0.1 && nr < R.instanceMatrix.count) { R.setMatrixAt(nr, mtx(x, y - 0.18 * s, z, r() * 3, r() * 6, r() * 3, s, s * 0.7, s * 0.9)); R.setColorAt(nr, c); SOFT.push({ x, z, y, m: R, i: nr++ }); }
    else { big.push({ x, y: y + s * 0.12, z, rx: r() * 0.5, ry: r() * 6, rz: r() * 0.5, sx: s, sy: s * rg, sz: s * (0.75 + r() * 0.3), c }); if (s > 0.45) solid(x, z, s * 0.8); if (wd > 0.05) WR.push([x, z, s]); }
  }
  R.count = nr; R.instanceMatrix.needsUpdate = true; R.computeBoundingSphere(); bags([rockGeo(302, 7, 0.9, P.round ? 8 : 13), rockGeo(51, 6, 0.9, P.round ? 7 : 12), rockGeo(77, 6, 0.86, 10)], P.stoneMat(), big);
  // mayda shag'al: qirg'oq va o'zan tubi, yo'l cheti
  const pb = [], np = qn((P.pebble ? 9000 : 3600) * (P.nPeb || 1)); for (let t = 0; t < np * 30 && pb.length < np; t++) { const x = (r() - 0.5) * 220, z = (r() - 0.5) * 200; if (P.pebble && r() < 0.85 ? !P.pebble(x, z) : dirtAt(x, z) < 0.12 || r() > 0.3) continue; const s = 0.03 + r() ** 4 * (P.pebble ? 0.3 : 0.2), v = (0.7 + r() * 0.65) * (STY ? 1.7 : 1); pb.push({ x, y: P.gnd(x, z) + s * 0.1, z, rx: r() * 6, ry: r() * 6, rz: r() * 6, sx: s, sy: s * 0.6, sz: s * 0.85, c: new THREE.Color(v, v * (0.93 + r() * 0.08), v * (0.84 + r() * 0.12)) }); }
  bags([rockGeo(71, 1, 0.86, 9), rockGeo(88, 1, 0.86, 9)], P.stoneMat(), pb, false);
}
const nearVeh = (x, z, m) => P.veh.some(v => Math.hypot(v[1] - x, v[2] - z) < m);
const inDeck = (x, z, m = 0) => P.bridge && Math.abs(x - P.bridge.x) < P.bridge.w / 2 + m && Math.abs(z - P.bridge.z) < P.bridge.L / 2 + m + 6;

/* ======================= DARAXTLAR ======================= */
const grey = m => { if (STY) return; const f = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { f && f.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=vec3(l)*3.4+.02; }'); }; m.customProgramCacheKey = () => 'grey' + m.type + (f ? f.toString().length : 0) + (m.userData.k || ''); m.needsUpdate = true; };
function leafHue(r) { const a = P.treeC(r); return col.setHSL(a[0] + (r() - 0.5) * 0.02, a[1], a[2] + (r() - 0.5) * 0.14); }
function treeTint(k, r) {
  if (k === 'pine') return P.season === 'qish' ? col.setHSL(0.3, 0.16, 0.55 + r() * 0.2) : col.setHSL(0.21 + r() * 0.12, 0.34, 0.5 + r() * 0.34);
  if (P.treeC) return k === 'birch' ? col.setHSL(0.12 + r() * 0.02, 1, 0.5 + r() * 0.06) : leafHue(r);
  return col.setHSL(0.17 + Math.sqrt(r()) * 0.1, 0.46, 0.56 + r() * 0.3);
}
/** Daraxtning uzoqdan ko'rinishi: haqiqiy modeldan bir marta suratga olinadi */
function impostor(fol, folMat) {
  const w = 512, h = 832, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-2.7, 2.7, 8.1, -0.2, 0.1, 40);
  const bm = new THREE.MeshBasicMaterial({ map: folMat.map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }); if (P.treeC && folMat === TREES.leafMat) grey(bm);
  sc.add(new THREE.Mesh(fol, bm), new THREE.Mesh(TREES.trunkG, new THREE.MeshBasicMaterial({ map: T.bark, color: P.treeC && folMat === TREES.leafMat ? 0x9a9a9a : 0xffffff }))); cam.position.set(0, 0, 20);
  const c0 = renderer.getClearColor(new THREE.Color()), a0 = renderer.getClearAlpha(), t0 = renderer.getRenderTarget(); renderer.setClearColor(P.treeC && folMat === TREES.leafMat ? 0x777777 : 0x2a3a18, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(t0); renderer.setClearColor(c0, a0); rt.texture.anisotropy = 4; return rt.texture;
}
function cross(w, h, y0) { const g = [0, PI / 2].map(a => { const q = new THREE.PlaneGeometry(w, h); q.translate(0, h / 2 + y0, 0); q.rotateY(a); const n = q.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.92, 0.39); return q; }); return mergeGeometries(g); }
function buildTrees() {
  const r = P.rnd, { trunks, pines, leafs } = TREES, cap = trunks.instanceMatrix.count - 100, grid = new Map(), D0 = P.tMin || 2.3, W = Color3(); let nt = 0, np = 0, nl = 0;
  if (P.treeC) { TREES.leafMat.userData.k = 'l'; grey(TREES.leafMat); TREES.bushMat.userData.k = 'b'; grey(TREES.bushMat); }
  const free = (x, z) => { const a = Math.floor(x / D0), b = Math.floor(z / D0); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = grid.get((a + i) + ',' + (b + j)); if (q && Math.hypot(q[0] - x, q[1] - z) < D0) return false; } grid.set(a + ',' + b, [x, z]); return true; };
  const XN = 150, ZN = 118;
  for (let t = 0; t < P.nT * 40 && nt < cap; t++) {
    const x = (r() - 0.5) * 2 * XN, z = (r() - 0.5) * 2 * ZN; if (P.inPad(x, z, 5) || nearVeh(x, z, 7) || inDeck(x, z, 4)) continue; const h = P.gnd(x, z), s0 = P.slope(x, z), k = P.tree(x, z, h, s0, r); if (!k || lvl(x, z) > h - 0.2 || !free(x, z)) continue;
    const s = lerp(P.tS[0], P.tS[1], r()), ry = r() * 6.28, sy = s * (0.95 + r() * 0.3), m = mtx(x, h - 0.15, z, (r() - 0.5) * 0.07, ry, (r() - 0.5) * 0.07, s * (0.9 + r() * 0.2), sy, s), tree = { ti: nt, s, y: h - 0.15, rot: ry };
    trunks.setMatrixAt(nt, m); trunks.setColorAt(nt++, k === 'birch' ? W.setRGB(3.6, 3.7, 3.7) : W.setRGB(1, 1, 1));
    if (k === 'pine') { tree.pine = np; pines.setMatrixAt(np, m); pines.setColorAt(np++, treeTint(k, r)); } else { tree.leaf = nl; leafs.setMatrixAt(nl, m); leafs.setColorAt(nl++, treeTint(k, r)); } treeCols.push({ x, z, r: 0.42 * s, tree });
  }
  trunks.count = nt; pines.count = np; leafs.count = nl; TREES.deads.count = 0; for (const m of [trunks, pines, leafs]) { m.instanceMatrix.needsUpdate = true; if (m.count) m.computeBoundingSphere(); m.frustumCulled = false; } P.nTrees = nt;
  if (!P.nT) return;
  const far = { pine: [], leaf: [] }, NF = qn(P.nFar || 9000); for (let t = 0; t < NF * 12 && far.pine.length + far.leaf.length < NF; t++) { const q = r() < 0.45, x = (r() - 0.5) * (q ? 640 : 1500), z = (r() - 0.5) * (q ? 420 : 1300); if (Math.abs(x) < XN && Math.abs(z) < ZN || P.inPad(x, z, 5)) continue; const h = P.gnd(x, z); if (lvl(x, z) > h - 0.2) continue; const s0 = P.slope(x, z, 2), k = P.tree(x, z, h, s0, r); if (!k) continue; const s = lerp(P.tS[0], P.tS[1], r()) * 1.05; far[k === 'pine' ? 'pine' : 'leaf'].push({ x, y: h - 0.2, z, ry: r() * 6.28, sx: s, sy: s * (0.95 + r() * 0.3), sz: s, c: treeTint(k, r).clone().multiplyScalar(0.92) }); }
  for (const [k, g, m] of [['pine', TREES.pineG, TREES.pineMat], ['leaf', TREES.leafG, TREES.leafMat]]) if (far[k].length) { if (STY) { const mt = m.clone(); mt.alphaTest = 0; const f = mt.customProgramCacheKey; void f; mt.onBeforeCompile = () => {}; mt.customProgramCacheKey = () => 'uzoqLP'; const im = inst(k === 'pine' ? pineFar() : leafFar(), mt, far[k], false); im.receiveShadow = false; continue; } const mt = std({ map: impostor(g, m), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.6 }); mt.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); }; mt.customProgramCacheKey = () => 'uzoqdaraxt'; const im = inst(cross(5.4, 8.3, -0.2), mt, far[k], false); im.receiveShadow = false; }
}
const Color3 = () => new THREE.Color();
function scatter(n, rx, rz, ok, f, tries = 60) { const r = P.rnd; let k = 0; for (let t = 0; t < n * tries && k < n; t++) { const x = (r() - 0.5) * 2 * rx, z = (r() - 0.5) * 2 * rz; if (P.inPad(x, z, 1) || nearVeh(x, z, 4) || inDeck(x, z, 1) || !ok(x, z) || lvl(x, z) > P.gnd(x, z) + (f.wet || 0)) continue; f(x, z, r, k++); } }
function buildSmall() {
  const r = P.rnd;
  // butalar
  { const B = TREES.bush; let n = 0; B.count = 0; const N = Math.min(B.instanceMatrix.count, Math.round(Q.bushes * (P.nBu || 1))); scatter(N, 140, 100, (x, z) => P.bush(x, z) && P.slope(x, z) < 0.9, (x, z) => { const s = 0.5 + r() * 1.0, y = P.gnd(x, z); B.setMatrixAt(n, mtx(x, y - 0.08, z, 0, r() * 6, 0, s * 0.8, s * (P.dryBush ? 0.45 : 0.62), s * 0.8)); if (P.bushC) { const a = P.bushC(r); col.setHSL(...a); } else if (P.dryBush) col.setHSL(0.11 + r() * 0.07, 0.35, 0.6 + r() * 0.2); else col.setHSL(0.21 + r() * 0.07, 0.42, 0.52 + r() * 0.26); B.setColorAt(n, col); SOFT.push({ x, z, y, m: B, i: n++ }); }); B.count = n; B.instanceMatrix.needsUpdate = true; if (n) B.computeBoundingSphere(); }
  if (P.flower) buildFlowers(); if (P.reed) buildReeds(); if (P.fern) buildFerns(); if (P.leaves) buildLeaves(); if (P.desert) buildDesert();
  if (P.stumps) { const g = new THREE.CylinderGeometry(0.3, 0.42, 0.6, 12), ms = [MAT.bark, MAT.logEnd, MAT.logEnd]; scatter(P.nS, 60, 45, P.stumps, (x, z) => { const s = 0.8 + r() * 0.7, m = new THREE.Mesh(g, ms); m.scale.set(s, s * (0.7 + r() * 0.7), s); m.position.set(x, P.gnd(x, z) + 0.15 * s, z); m.rotation.y = r() * 6; m.castShadow = m.receiveShadow = true; scene.add(m); treeCols.push({ x, z, r: 0.36 * s, kind: 1, rem() { scene.remove(m); } }); }); }
  if (P.fallen) scatter(P.fallen, 70, 45, P.bush, (x, z) => { P.logs.push([x, z, r() * 3.14, 1]); });
  if (P.drift) { const L = []; scatter(26, 90, 70, P.drift, (x, z) => { const l = 1.5 + r() * 4.5; L.push({ x, y: P.gnd(x, z) + 0.12, z, rx: PI / 2 + (r() - 0.5) * 0.12, ry: 0, rz: r() * 6, sx: 0.1 + r() * 0.14, sy: l, sz: 0.1 + r() * 0.14 }); }); const g = new THREE.CylinderGeometry(0.8, 1, 1, 8, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.7 * Math.sin(p.getY(i) * 4)); g.computeVertexNormals(); inst(g, surf(std({ color: 0xb8a894, roughness: 0.95 }), { set: 'barkp', m: 0.9 }), L); }
  if (P.sticks) { const L = []; scatter(qn(1500), 80, 55, (x, z) => r() < 0.5 || P.stumps(x, z), (x, z) => { const l = 0.3 + r() * 1.6; L.push({ x, y: P.gnd(x, z) + 0.03, z, rx: PI / 2 + (r() - 0.5) * 0.25, ry: 0, rz: r() * 6, sx: 0.014 + r() * 0.03, sy: l, sz: 0.014 + r() * 0.03 }); }); inst(new THREE.CylinderGeometry(0.7, 1, 1, 5), MAT.bark, L); }
}
function buildFlowers() {
  const r = P.rnd, L = [], cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.translate(32, 32); for (let i = 0; i < 9; i++) { c.save(); c.rotate(i / 9 * 6.283); const g = c.createLinearGradient(4, 0, 30, 0); g.addColorStop(0, '#b0b0b0'); g.addColorStop(1, '#ffffff'); c.fillStyle = g; c.beginPath(); c.ellipse(18, 0, 12.5, 6, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#e0a020'; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill();
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const cs = P.flowerC.map(h => new THREE.Color(h));
  scatter(qn(P.nF / 14), 110, 60, (x, z) => P.flower(x, z) && P.slope(x, z) < 0.8, (cx, cz) => { const cc = cs[(r() * cs.length) | 0], n = 8 + r() * 14; for (let j = 0; j < n; j++) { const a = r() * 6.28, d = Math.sqrt(r()) * 3.2, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (!P.flower(x, z) || dirtAt(x, z) > 0.2) continue; const q = 0.085 + r() * 0.065; L.push({ x, y: P.gnd(x, z) + 0.24 + r() * 0.24, z, ry: r() * 6, s: q, c: cc }); } }, 200);
  const fg = new THREE.CircleGeometry(1, 7), p = fg.attributes.position; for (let i = 1; i < p.count; i++) p.setZ(i, 0.3); fg.computeVertexNormals(); fg.rotateX(-1.1); inst(fg, std({ map: tx, alphaTest: 0.4, roughness: 0.7, side: THREE.DoubleSide }), L, false);
  const sg = new THREE.CylinderGeometry(1, 1, 1, 3); sg.translate(0, -0.5, 0); inst(sg, std({ color: 0x4a7a2a, roughness: 0.9 }), L.map(f => ({ ...f, c: null, sx: 0.007, sy: 0.32, sz: 0.007 })), false);
}
function strip(P0, N0, C0, I0, base, a, h, w, lean, c0, c1, S = 4) { const n0 = P0.length / 3, dx = Math.sin(a), dz = Math.cos(a); for (let i = 0; i <= S; i++) { const t = i / S, y = h * (t - lean * 0.28 * t * t * t), o = lean * h * t * t, ww = w * (1 - t ** 3) * (0.7 + 0.6 * Math.sin(t * 2.4)); for (const e of [-1, 1]) { P0.push(base[0] + dx * o + dz * e * ww, y, base[1] + dz * o - dx * e * ww); N0.push(dx * 0.4, 0.8, dz * 0.4); const k = 0.45 + 0.55 * t; C0.push(lerp(c0[0], c1[0], t) * k, lerp(c0[1], c1[1], t) * k, lerp(c0[2], c1[2], t) * k); } if (i < S) { const q = n0 + i * 2; I0.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
function rawGeo(p, n, c, i) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); return g; }
function buildReeds() {
  const r = P.rnd, p = [], n = [], c = [], ix = [], heads = []; for (let k = 0; k < 26; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.6; strip(p, n, c, ix, [Math.cos(a) * d, Math.sin(a) * d], r() * 6.28, 1.1 + r() * 1.0, 0.014 + r() * 0.012, 0.08 + r() * 0.35, [0.10, 0.16, 0.035], [0.34, 0.42, 0.12]); }
  for (let k = 0; k < 6; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.45, h = 1.5 + r() * 0.6, x = Math.cos(a) * d, z = Math.sin(a) * d; for (const [r0, y0, y1, C] of [[0.008, 0, h, [0.22, 0.26, 0.08]], [0.032, h - 0.02, h + 0.2, [0.115, 0.05, 0.02]], [0.005, h + 0.2, h + 0.32, [0.25, 0.2, 0.08]]]) { const g = new THREE.CylinderGeometry(r0, r0, y1 - y0, r0 > 0.02 ? 8 : 4, 1); g.translate(x, (y0 + y1) / 2, z); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => C).flat(), 3)); heads.push(g); } }
  const m = std({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.6 }), L = []; m.userData.back = 0.2; TREES.addWind(m, 0.045); const f = (x, z) => { const s = 0.75 + r() * 0.55, y = P.gnd(x, z); L.push({ x, y: y - 0.05, z, ry: r() * 6, sx: s * 1.1, sy: s, sz: s * 1.1 }); }; f.wet = 0.75; scatter(qn(P.nR), 120, 90, P.reed, f, 300); inst(mergeGeometries([rawGeo(p, n, c, ix), ...heads]), m, L);
}
function buildFerns() {
  const r = P.rnd, cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const c = cv.getContext('2d'); c.strokeStyle = '#6d8a3a'; c.lineWidth = 4; c.beginPath(); c.moveTo(64, 256); c.lineTo(64, 6); c.stroke();
  for (let i = 0; i < 30; i++) { const y = 250 - i * 8, l = 60 * Math.sin(Math.min(1, (i + 3) / 12) * 1.57) * (1 - (i / 30) ** 2.2) + 3; for (const s of [-1, 1]) { c.save(); c.translate(64, y); c.rotate(s * -0.32); c.fillStyle = `hsl(${88 + (i % 3) * 4},${46}%,${32 + i * 0.5}%)`; c.beginPath(); c.moveTo(0, 0); for (let q = 0; q <= 6; q++) c.lineTo(s * l * (q + 0.5) / 7, (q % 2 ? -4.6 : -2.4) * (1 - q / 8)); c.lineTo(s * l, 0); for (let q = 6; q >= 0; q--) c.lineTo(s * l * (q + 0.5) / 7, (q % 2 ? 4.6 : 2.4) * (1 - q / 8)); c.fill(); c.restore(); } }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const p = [], n = [], u = [], ix = [];
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + r() * 0.4, L = 0.75 + r() * 0.35, w = 0.17, dx = Math.sin(a), dz = Math.cos(a), n0 = p.length / 3; for (let i = 0; i <= 4; i++) { const t = i / 4, o = L * Math.sin(t * 1.35), y = L * (0.95 * t - 0.75 * t * t); for (const e of [-1, 1]) { p.push(dx * o + dz * e * w, y + 0.02, dz * o - dx * e * w); n.push(dx * 0.3, 0.9, dz * 0.3); u.push((e + 1) / 2, t); } if (i < 4) { const q = n0 + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const m = std({ map: tx, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.6 }), L = []; m.userData.back = 0.25; TREES.addWind(m, 0.03);
  scatter(qn(P.nFe), 95, 65, P.fern, (x, z) => { const s = 0.7 + r() * 0.75, k = 0.75 + r() * 0.5, q = P.fernC || [1, 1, 1]; L.push({ x, y: P.gnd(x, z) - 0.02, z, ry: r() * 6, s, c: new THREE.Color(k * q[0], k * q[1], k * q[2]) }); }); inst(g, m, L, false);
}
function buildLeaves() {
  const r = P.rnd, L = [], g = new THREE.CircleGeometry(1, 5); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 1; i < p.count; i++) p.setY(i, (i % 2) * 0.35);
  g.computeVertexNormals(); scatter(qn(P.leaves), 80, 62, (x, z) => dirtAt(x, z) < 0.5 || r() < 0.35, (x, z) => { const s = 0.035 + r() * 0.045; L.push({ x, y: P.gnd(x, z) + 0.035, z, rx: (r() - 0.5) * 0.7, ry: r() * 6, rz: (r() - 0.5) * 0.7, sx: s, sy: s, sz: s * 1.4, c: leafHue(r).clone().multiplyScalar(0.9) }); }); inst(g, std({ roughness: 0.8, side: THREE.DoubleSide }), L, false);
  // havoda aylanib tushayotgan barglar
  const n = 160, m = new THREE.InstancedMesh(g, std({ roughness: 0.8, side: THREE.DoubleSide }), n), S = []; for (let i = 0; i < n; i++) { S.push([r() * 60, r() * 14, r() * 60, r() * 6, 0.6 + r() * 0.7]); m.setColorAt(i, leafHue(r)); } m.frustumCulled = false; scene.add(m);
  TICK.push((dt, t, cam) => { S.forEach((o, i) => { const x = cam.x + ((o[0] + t * 0.9 * o[4] - cam.x) % 60 + 60) % 60 - 30, z = cam.z + ((o[2] + t * 0.4 - cam.z) % 60 + 60) % 60 - 30, y = 14 - (o[1] + t * o[4]) % 14, h = land.height(x, z); m.setMatrixAt(i, mtx(x + Math.sin(t * 1.3 + o[3]) * 0.5, h + y, z, t * 1.7 * o[4] + o[3], t + o[3], t * 1.1, 0.055, 0.055, 0.075)); }); m.instanceMatrix.needsUpdate = true; });
}
/* ======================= CHO'L O'SIMLIKLARI ======================= */
function ribTube(pts, rad, ribs = 13) {
  const cv = new THREE.CatmullRomCurve3(pts), S = 18, p = [], c = [], ix = [], fr = cv.computeFrenetFrames(S), seg = ribs * 2;
  for (let i = 0; i <= S; i++) { const t = i / S, o = cv.getPointAt(t), e = t > 0.9 ? Math.sqrt(Math.max(0.0004, 1 - ((t - 0.9) / 0.1) ** 2)) : t < 0.06 ? 0.86 + t * 2.3 : 1; for (let j = 0; j <= seg; j++) { const a = j / seg * 6.2832, k = j % 2 ? 0.84 : 1.06, q = rad * e * k; p.push(o.x + (fr.normals[i].x * Math.cos(a) + fr.binormals[i].x * Math.sin(a)) * q, o.y + (fr.normals[i].y * Math.cos(a) + fr.binormals[i].y * Math.sin(a)) * q, o.z + (fr.normals[i].z * Math.cos(a) + fr.binormals[i].z * Math.sin(a)) * q); const b = j % 2 ? 0.55 : 1.15; c.push(0.15 * b, 0.215 * b, 0.075 * b); } }
  for (let i = 0; i < S; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function buildDesert() {
  const r = P.rnd, m = std({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  const sag = [0, 1, 2].map(k => { const H = 4.6 + k * 0.9, a = [ribTube([V(0, -0.3, 0), V(0, H * 0.5, 0), V(0.05, H, 0)], 0.27)]; for (let i = 0; i < 2 + k; i++) { const q = i * 2.4 + k, y = H * (0.36 + 0.13 * i), d = 0.75 + r() * 0.25, x = Math.sin(q), z = Math.cos(q), u = 1.1 + r() * 1.2; a.push(ribTube([V(x * 0.15, y, z * 0.15), V(x * d * 0.75, y + 0.06, z * d * 0.75), V(x * d, y + 0.5, z * d), V(x * d * 1.02, y + 0.5 + u, z * d * 1.02)], 0.17, 10)); } return mergeGeometries(a); });
  sag.forEach(g => { const L = []; scatter(qn(17), 105, 80, P.desert, (x, z) => { const s = 0.65 + r() * 0.55; L.push({ x, y: P.gnd(x, z), z, ry: r() * 6, s }); solid(x, z, 0.35 * s); }); inst(g, m, L); });
  // Joshua daraxti: shoxlari uchida nayzabarg to'plari
  const tuft = (() => { const g = []; for (let i = 0; i < 46; i++) { const c = new THREE.ConeGeometry(0.018, 0.42, 3); c.translate(0, 0.24, 0); const y = 1 - i / 45 * 1.55, a = i * 2.4, d = V(Math.cos(a) * Math.sqrt(Math.max(0, 1 - y * y)), y, Math.sin(a) * Math.sqrt(Math.max(0, 1 - y * y))); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const k = 0.6 + r() * 0.6; c.deleteAttribute('uv'); c.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: c.attributes.position.count }, () => [0.2 * k, 0.24 * k, 0.09 * k]).flat(), 3)); g.push(c); } return mergeGeometries(g); })();
  const jt = [], jl = [], tips = []; const grow = (b, d, l, w, n) => { const e = b.clone().addScaledVector(d, l), g = new THREE.CylinderGeometry(w * 0.82, w, l, 7); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); g.translate(b.x, b.y, b.z); jt.push(g); if (!n) { tips.push(e); return; } for (let i = 0; i < 2 + (n > 1 && r() < 0.5); i++) { const q = d.clone().add(V((r() - 0.5) * 1.7, 0.35, (r() - 0.5) * 1.7)).normalize(); grow(e, q, l * (0.55 + r() * 0.2), w * 0.78, n - 1); } }; grow(V(0, -0.2, 0), V(0.06, 1, 0).normalize(), 1.7, 0.2, 3); void jl;
  const L = []; scatter(qn(20), 105, 80, P.desert, (x, z) => { const s = 0.7 + r() * 0.6; L.push({ x, y: P.gnd(x, z), z, ry: r() * 6, s }); solid(x, z, 0.3 * s); }); inst(mergeGeometries(jt), surf(std({ color: 0xb59a7c, roughness: 1 }), { set: 'bark', m: 0.8 }), L); inst(mergeGeometries(tips.map(t => tuft.clone().translate(t.x, t.y, t.z))), m, L);
  // sharsimon kaktus, quruq o't tupi
  const B = []; scatter(qn(70), 100, 70, P.desert, (x, z) => { const s = 0.18 + r() * 0.26; B.push({ x, y: P.gnd(x, z) + s * 0.6, z, ry: r() * 6, s }); }); const bg = ribTube([V(0, -1, 0), V(0, -0.3, 0), V(0, 0.9, 0)], 0.85, 14); inst(bg, m, B);
  { const p = [], n = [], c = [], ix = []; for (let k = 0; k < 34; k++) strip(p, n, c, ix, [(r() - 0.5) * 0.12, (r() - 0.5) * 0.12], r() * 6.28, 0.35 + r() * 0.35, 0.006, 0.25 + r() * 0.7, [0.3, 0.21, 0.1], [0.66, 0.52, 0.28], 3); const D = []; scatter(qn(1500), 100, 75, P.desert, (x, z) => D.push({ x, y: P.gnd(x, z) - 0.02, z, ry: r() * 6, s: 0.6 + r() * 0.9 })); const dm = std({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }); TREES.addWind(dm, 0.05); inst(rawGeo(p, n, c, ix), dm, D, false); }
}

/* ======================= YOG'OCH ISHLARI ======================= */
let PLK = null; const plank = () => PLK || (PLK = surf(std({ color: 0xc9a77c, roughness: 0.85 }), { set: 'wood', m: 1.3, k: 1 }));
const beam = (L, a, b, r) => { const d = b.clone().sub(a), l = d.length(); Q4.setFromUnitVectors(V(0, 1, 0), d.normalize()); const e = new THREE.Euler().setFromQuaternion(Q4); L.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, rx: e.x, ry: e.y, rz: e.z, sx: r, sy: l, sz: r }); };
const LOGG = new THREE.CylinderGeometry(1, 1, 1, 10); { const u = LOGG.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * 1.6, u.getX(i) * 0.35); }   // yog'och tolasi xoda bo'ylab
/** Yo'l cheti to'sig'i: yog'och ustun, ikki xoda, oraliqda tosh ustunlar */
function buildRail(o) {
  const L = [], S = [], pts = []; for (let x = o.x0; x < o.x1;) { const n = Math.sqrt(1 + ((o.f(x + 1) - o.f(x - 1)) / 2) ** 2), f1 = (o.f(x + 1) - o.f(x - 1)) / 2, X = x - f1 / n * o.off, Z = o.f(x) + o.off / n; pts.push(V(X, P.gnd(X, Z), Z)); x += 2.5 / n; }
  pts.forEach((p, i) => { const stone = o.stone !== 0 && i % 5 === 0; if (stone) for (let k = 0; k < 4; k++) S.push({ x: p.x + (P.rnd() - 0.5) * 0.06, y: p.y + 0.12 + k * 0.33, z: p.z + (P.rnd() - 0.5) * 0.06, ry: P.rnd() * 0.5, sx: 0.78 - k * 0.03, sy: 0.4, sz: 0.78 - k * 0.03, c: new THREE.Color().setScalar(0.85 + P.rnd() * 0.4) }); else beam(L, V(p.x, p.y - 0.4, p.z), V(p.x, p.y + 1.12, p.z), 0.11); solid(p.x, p.z, stone ? 0.42 : 0.2); if (i % 1 === 0 && i) solid((p.x + pts[i - 1].x) / 2, (p.z + pts[i - 1].z) / 2, 0.2); if (i) for (const h of [0.52, 0.95]) beam(L, V(pts[i - 1].x, pts[i - 1].y + h, pts[i - 1].z), V(p.x, p.y + h, p.z), 0.085); });
  inst(LOGG, plank(), L); bags([slabGeo(5), slabGeo(8)], P.stoneMat(), S);
}
function buildBridge(b) {
  DECKS.push(b); const r = P.rnd, L = [], D = [], n = Math.floor(b.L / 0.36), y = b.y; for (let i = 0; i < n; i++) { const k = 0.8 + r() * 0.35; D.push({ x: b.x + (r() - 0.5) * 0.12, y: y - 0.07, z: b.z - b.L / 2 + 0.18 + i * 0.36, ry: (r() - 0.5) * 0.02, sx: b.w + 0.3, sy: 0.14, sz: 0.33, c: new THREE.Color(k, k * 0.98, k * 0.94) }); } inst(new THREE.BoxGeometry(1, 1, 1), plank(), D);
  const z0 = b.z - b.L / 2, z1 = b.z + b.L / 2; for (const s of [-1, -0.35, 0.35, 1]) beam(L, V(b.x + s * (b.w / 2 - 0.35), y - 0.34, z0), V(b.x + s * (b.w / 2 - 0.35), y - 0.34, z1), 0.2);
  const m = Math.round(b.L / 4.2); for (let i = 0; i <= m; i++) { const z = lerp(z0 + 0.4, z1 - 0.4, i / m), bed = Math.min(P.gnd(b.x, z), y - 0.8) - 0.5; for (const s of [-1, 1]) { const X = b.x + s * (b.w / 2 + 0.12); beam(L, V(X, y - 0.3, z), V(X, y + 1.25, z), 0.12); beam(L, V(X, bed, z), V(X - s * 0.25, y - 0.3, z), 0.19); beam(L, V(X + s * 0.75, y - 0.3, z), V(X, y + 0.75, z), 0.07); if (i) { const p = lerp(z0 + 0.4, z1 - 0.4, (i - 1) / m); for (const h of [0.5, 1.12]) beam(L, V(X, y + h, p), V(X, y + h, z), 0.09); } } beam(L, V(b.x - b.w / 2 - 0.9, y - 0.5, z), V(b.x + b.w / 2 + 0.9, y - 0.5, z), 0.17); if (i && i < m) { beam(L, V(b.x - b.w / 2, bed + 0.6, z), V(b.x + b.w / 2, y - 0.6, z), 0.09); beam(L, V(b.x + b.w / 2, bed + 0.6, z), V(b.x - b.w / 2, y - 0.6, z), 0.09); } }
  for (const s of [-1, 1]) beam(L, V(b.x + s * (b.w / 2 - 0.12), y + 0.1, z0), V(b.x + s * (b.w / 2 - 0.12), y + 0.1, z1), 0.13); inst(LOGG, plank(), L);
  for (let z = z0; z <= z1; z += 0.8) for (const s of [-1, 1]) solid(b.x + s * (b.w / 2 + 0.35), z, 0.35);
  const S = []; for (const e of [z0, z1]) for (let i = 0; i < 16; i++) { const s = 0.7 + r() * 0.9, X = b.x + (r() - 0.5) * (b.w + 5), Z = e + (e < b.z ? 1 : -1) * (0.6 + r() * 2.2); S.push({ x: X, y: Math.min(P.gnd(X, Z) + s * 0.2, y - 0.5 - s * 0.35), z: Z, ry: r() * 6, sx: s, sy: s * 0.7, sz: s }); } bags([slabGeo(11), slabGeo(14)], P.stoneMat(), S);
}
/** Karyer labi bo'ylab setka to'siq */
function buildRing(o) {
  const L = [], cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.strokeStyle = '#aab0b2'; c.lineWidth = 5; for (let i = -128; i <= 256; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 128, 128); c.moveTo(i, 128); c.lineTo(i + 128, 0); c.stroke(); } const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const at = a => { let R = o.r; for (let k = 0; k < 6; k++) R += o.r - o.rad(Math.cos(a) * R * o.E, Math.sin(a) * R); const x = Math.cos(a) * R * o.E, z = Math.sin(a) * R; return V(x, P.gnd(x, z), z); }, N = 176, p = [], u = [], ix = []; let pr = null;
  for (let i = 0; i <= N; i++) { const a = i / N * 2 * PI; if (o.gap(a)) { pr = null; continue; } const q = at(a); beam(L, V(q.x, q.y - 0.3, q.z), V(q.x, q.y + 2, q.z), 0.045); solid(q.x, q.z, 0.25); if (pr) { beam(L, V(pr.x, pr.y + 1.95, pr.z), V(q.x, q.y + 1.95, q.z), 0.028); solid((pr.x + q.x) / 2, (pr.z + q.z) / 2, 0.25); const n = p.length / 3, d = pr.distanceTo(q); p.push(pr.x, pr.y, pr.z, q.x, q.y, q.z, q.x, q.y + 1.95, q.z, pr.x, pr.y + 1.95, pr.z); u.push(0, 0, d * 2.4, 0, d * 2.4, 4.7, 0, 4.7); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); } pr = q; }
  inst(LOGG, MAT.steel, L); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, std({ map: t, transparent: true, side: THREE.DoubleSide, metalness: 0.4, roughness: 0.5, depthWrite: false })); scene.add(m);
}
/* ======================= TUNNEL ======================= */
function buildTunnel(o) {
  const { x: X, z: Z, w, h, L } = o, C = MAT.concrete.clone(); C.side = THREE.DoubleSide; const g = new THREE.Group(); g.position.set(X, 0, Z); scene.add(g); const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const arch = (R, H, n = 22) => { const s = [[-R, 0], [-R, H - R]]; for (let i = 1; i < n; i++) { const a = PI - i / n * PI; s.push([Math.cos(a) * R, H - R + Math.sin(a) * R]); } s.push([R, H - R], [R, 0]); return s; }, iw = w - 0.55, A = arch(iw, h - 0.3), B = arch(w, h);
  // tosh devor ichidan chiqib turgan beton halqa
  const ring = new THREE.Shape(B.map(q => new THREE.Vector2(...q))); ring.holes.push(new THREE.Path([...A].reverse().map(q => new THREE.Vector2(...q)))); const rg = new THREE.ExtrudeGeometry(ring, { depth: 2.4, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 2 }); add(rg, C, 0, 0, 0.2);
  // yuz devori
  const fw = new THREE.Shape([[-9.4, -0.3], [9.4, -0.3], [9.4, 7.2], [6.4, 10], [-6.4, 10], [-9.4, 7.2]].map(q => new THREE.Vector2(...q))); fw.holes.push(new THREE.Path([...B].reverse().map(q => new THREE.Vector2(...q)))); add(new THREE.ExtrudeGeometry(fw, { depth: 0.9, bevelEnabled: false }), C, 0, 0, -0.3);
  // ichki qobiq: halqa-halqa tyubinglar
  { const p = [], ix = [], n = A.length, S = 24; for (let k = 0; k <= S; k++) for (const [x, y] of A) p.push(x, y, -k * L / S); for (let k = 0; k < S; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i, b = a + n; ix.push(a, a + 1, b, a + 1, b + 1, b); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); add(q, C, 0, 0, 0); for (let k = 1; k < 12; k++) { const s = new THREE.Shape(A.map(q => new THREE.Vector2(...q))); s.holes.push(new THREE.Path(arch(iw - 0.22, h - 0.52).reverse().map(q => new THREE.Vector2(...q)))); add(new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }), k % 2 ? MAT.steelDark : C, 0, 0, -k * 2.8); } }
  const end = add(new THREE.PlaneGeometry(w * 2.4, h * 1.4), P.stoneMat(), 0, h * 0.5, -L + 0.4); end.castShadow = false; for (let k = 0; k < 14; k++) { const m = add(slabGeo(60 + k), P.stoneMat(), (P.rnd() - 0.5) * 9, 0.6 + P.rnd() * 5.4, -L + 0.8 + P.rnd()); m.scale.setScalar(1.8 + P.rnd() * 1.8); m.rotation.set(P.rnd(), P.rnd() * 3, P.rnd()); }
  const lampM = std({ color: 0x222222, emissive: 0xffd9a0, emissiveIntensity: 5 }); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.12, 0.18, 0.7), lampM, s * (iw - 0.1), 3.9, -2 - k * 5); for (const z of [-7, -20]) { const pl = new THREE.PointLight(0xffc98a, 90, 26, 1.7); pl.position.set(0, 5, z); g.add(pl); }
  // tog' tomi: o'yiq ustini yopadi
  { const p = [], ix = [], a = 22, b = 44, dx = 22 / a, dz = 40 / b; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const x = X - 11 + i * dx, z = Z + 1 - j * dz; p.push(x, Math.max(P.ground0(x, z), h + 1.2 + 1.2 * Math.sin(i * 1.3) * Math.cos(j * 0.9)) - (i === 0 || i === a ? 1 : 0), z); } for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = j * (a + 1) + i; ix.push(q, q + 1, q + a + 1, q + 1, q + a + 2, q + a + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); const m = P.stoneMat().clone(); m.side = THREE.DoubleSide; const c = new THREE.Mesh(q, m); c.castShadow = c.receiveShadow = true; scene.add(c); }
  const S = [], r = P.rnd; for (let k = 0; k < 90; k++) { const a = (r() - 0.5) * 2, s = 1.6 + r() * 2.6, x = a * 13, top = Math.abs(x) < 9.6; S.push({ x: X + x, y: top ? 10.2 + r() * 5 : r() * 12, z: Z - 0.6 - r() * 2.4, ry: (r() - 0.5) * 0.6, rx: (r() - 0.5) * 0.3, sx: s, sy: s * 1.2, sz: s, c: new THREE.Color().setScalar(0.8 + r() * 0.42) }); } bags([slabGeo(21), slabGeo(22), slabGeo(23), slabGeo(24)], P.stoneMat(), S);
  // quruq terilgan tirgak devorlar
  const W = []; for (const s of [-1, 1]) for (let k = 0; k < 170; k++) { const u = r(), y = r() * (3.4 - u * 2), x = s * (9.6 + u * 13); W.push({ x: X + x, y: y + 0.1, z: Z + 1.4 + u * 4.2 + (r() - 0.5) * 0.25 - y * 0.12, ry: -s * 0.3 + (r() - 0.5) * 0.3, sx: 0.8 + r() * 0.7, sy: 0.42 + r() * 0.2, sz: 0.7 + r() * 0.3, c: new THREE.Color().setScalar(0.8 + r() * 0.45) }); } bags([slabGeo(31), slabGeo(32), slabGeo(33)], P.stoneMat(), W);
  for (let u = 0; u <= 1; u += 0.08) for (const s of [-1, 1]) solid(X + s * (9.6 + u * 13), Z + 1.2 + u * 4.2, 0.9); for (let z = Z + 2.6; z > Z - L; z -= 1) for (const s of [-1, 1]) solid(X + s * (w + 0.15), z, 0.6); for (let x = -5; x <= 5; x++) solid(X + x, Z - L + 0.6, 0.8);
  // havozalar
  const T1 = [], D = []; for (const s of [-1, 1]) { const x0 = s * 7.9, zz = [2.9, 4.6]; for (let lv = 0; lv < 4; lv++) { const y = lv * 2.1; for (const x of [x0 - 1.6, x0, x0 + 1.6]) for (const z of zz) beam(T1, V(X + x, y, Z + z), V(X + x, y + 2.1, Z + z), 0.035); for (const z of zz) { beam(T1, V(X + x0 - 1.6, y + 2.1, Z + z), V(X + x0 + 1.6, y + 2.1, Z + z), 0.03); beam(T1, V(X + x0 - 1.6, y, Z + z), V(X + x0 + (lv % 2 ? 1.6 : 0), y + 2.1, Z + z), 0.025); if (lv > 0) beam(T1, V(X + x0 - 1.6, y + 1, Z + zz[1]), V(X + x0 + 1.6, y + 1, Z + zz[1]), 0.025); } for (const x of [x0 - 1.6, x0, x0 + 1.6]) beam(T1, V(X + x, y + 2.1, Z + zz[0]), V(X + x, y + 2.1, Z + zz[1]), 0.03); if (lv < 3 || 1) for (let k = 0; k < 5; k++) D.push({ x: X + x0, y: y + 2.16, z: Z + zz[0] + 0.2 + k * 0.33, sx: 3.3, sy: 0.05, sz: 0.3 }); } for (const x of [-1.6, 0, 1.6]) solid(X + x0 + x, Z + 3.8, 0.9); } inst(LOGG, surf(std({ color: 0xc89a3a, metalness: 0.4, roughness: 0.6 }), { mode: 'paint', m: 1.2, k: 0.6, dirt: 1 }), T1); inst(new THREE.BoxGeometry(1, 1, 1), plank(), D);
  // yog'och rom (portal oldi) va ogohlantirish belgilari
  const F = []; for (const s of [-1, 1]) { beam(F, V(X + s * (w + 0.35), -0.2, Z + 3), V(X + s * (w + 0.35), h + 0.8, Z + 3), 0.24); beam(F, V(X + s * (w + 0.35), h - 1.4, Z + 3), V(X + s * (w - 1.7), h + 0.7, Z + 3), 0.17); } beam(F, V(X - w - 1.2, h + 0.9, Z + 3), V(X + w + 1.2, h + 0.9, Z + 3), 0.27); inst(LOGG, plank(), F);
}
function cone(x, z) { const g = new THREE.Group(), y = P.gnd(x, z); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.17, 0.62, 16), std({ color: 0xe8541a, roughness: 0.5 })); a.position.y = 0.35; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.112, 0.15, 16), std({ color: 0xf2f2f2, roughness: 0.4 })); b.position.y = 0.42; g.add(a, b); box(g, [0.42, 0.05, 0.42], [0, 0.03, 0], MAT.steelDark); g.traverse(o => { o.castShadow = true; }); g.position.set(x, y, z); scene.add(g); solid(x, z, 0.18); }
let BRT = null; function barrier(x, z, ya, len = 2.4) { if (!BRT) { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const c = cv.getContext('2d'); for (let i = -1; i < 9; i++) { c.fillStyle = i % 2 ? '#f0f0ec' : '#d2301c'; c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 32, 0); c.lineTo(i * 32 + 52, 32); c.lineTo(i * 32 + 20, 32); c.fill(); } BRT = new THREE.CanvasTexture(cv); BRT.colorSpace = THREE.SRGBColorSpace; } const g = new THREE.Group(), m = std({ map: BRT, roughness: 0.55 }); for (const y of [0.55, 0.95]) box(g, [len, 0.24, 0.05], [0, y, 0], m); for (const s of [-1, 1]) { box(g, [0.08, 1.15, 0.08], [s * (len / 2 - 0.25), 0.57, 0], MAT.steel); box(g, [0.1, 0.07, 0.9], [s * (len / 2 - 0.25), 0.04, 0], MAT.steel); } g.position.set(x, P.gnd(x, z), z); g.rotation.y = ya; scene.add(g); for (const u of [-0.8, 0, 0.8]) solid(x + Math.cos(ya) * u, z - Math.sin(ya) * u, 0.3); }
const barrel = (x, z, m = MAT.red) => { const y = P.gnd(x, z), g = new THREE.Group(); cyl(g, 0.3, 0.3, 0.88, [0, 0.44, 0], m, [0, 0, 0], 20); for (const h of [0.02, 0.3, 0.58, 0.86]) cyl(g, 0.315, 0.315, 0.03, [0, h, 0], MAT.steelDark, [0, 0, 0], 20); g.position.set(x, y, z); scene.add(g); solid(x, z, 0.34); };

/* ======================= SUV ======================= */
const W1 = 1281, W2 = 641; let hTex = null, hDat = null; const HF = THREE.DataUtils.toHalfFloat, foamA = [];
const R = P && P.river, LK = P && P.lakes || [];
const pdist = (x, z) => Math.abs(z - R.path(x)) / Math.sqrt(1 + ((R.path(x + 1) - R.path(x - 1)) / 2) ** 2);
/** Shu joydagi suv sathi (suv bo'lmasa juda past) */
function lvl(x, z) { if (R && pdist(x, z) < R.W) return R.level(x); for (const l of LK) if (l.big ? x < 58 && (Math.abs(z) < 900) : Math.hypot(x - l.x, z - l.z) < l.r) return l.y; return -1e3; }
function paintH(i0, i1, j0, j1) { const H = land.H; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W1 + i; hDat[k * 2] = HF(H[k]); } hTex.needsUpdate = true; }
const uW = { uT: { value: 0 }, tH: { value: null }, tN: { value: null }, uDay: { value: 1 } };
const FLOWG = `varying vec3 vWp; varying vec4 vF; uniform float uT; uniform sampler2D tH,tN;
  float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }`;
function waterMat(o) {
  const m = std({ color: 0xffffff, roughness: o.rough ?? 0.07, transparent: true, envMapIntensity: o.env ?? 1.0 }); m.userData.noSnow = true;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uW, { cS: { value: new THREE.Vector3(...o.shallow) }, cD: { value: new THREE.Vector3(...o.deep) }, uK: { value: new THREE.Vector4(o.k ?? 1.1, o.min ?? 0.3, o.foam ?? 0.5, o.rip ?? 0.25) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fl; varying vec4 vF; varying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvF=fl; vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FLOWG + 'uniform vec3 cS,cD; uniform vec4 uK; float gFm=0.;')
      .replace('#include <map_fragment>', `
        vec2 tuv=(vWp.xz*2.+vec2(640.5,320.5))/vec2(1281.,641.); vec2 hf=texture2D(tH,tuv).rg; float wd=(abs(vWp.x)<319.&&abs(vWp.z)<159.)?vWp.y-hf.r:vF.z; if(wd<.004) discard;
        vec2 fl=vF.xy; float ph1=fract(uT*.35), ph2=fract(uT*.35+.5), wm=abs(ph1*2.-1.); vec2 o1=-fl*(ph1-.5)*2.86, o2=-fl*(ph2-.5)*2.86+vec2(3.7,1.9); vec2 q=vWp.xz;
        float n1=ns((q+o1)*1.5)*.55+ns((q+o1)*3.7)*.45, n2=ns((q+o2)*1.5)*.55+ns((q+o2)*3.7)*.45, n=mix(n1,n2,wm);
        float edge=(1.-smoothstep(.02,.16+.05*sin(uT*1.4+q.x*.7),wd)); float wt=clamp(vF.w+hf.g,0.,1.4);
        gFm=clamp(smoothstep(.95-wt*.72,1.15-wt*.55,n)*step(.02,wt)+edge*smoothstep(.42,.7,n)*.55*uK.z*2.,0.,1.);
        ${STY ? `{ float sw=wd*7.+uT*.55+n*1.3+ns(q*.22)*3., wl=smoothstep(.80,.97,sin(sw)*.5+.5)*(1.-smoothstep(.10,.75,wd))*smoothstep(.0,.05,wd); gFm=max(gFm,wl*uK.z*.62*smoothstep(.25,.6,n)); }` : ''}
        vec3 wc=mix(cS,cD,1.-exp(-wd*uK.x)); wc*=.9+.2*n; diffuseColor.rgb=mix(wc,vec3(.80,.86,.87),gFm); diffuseColor.a=clamp(smoothstep(.0,.05,wd)*(uK.y+(1.-uK.y)*(1.-exp(-wd*uK.x*1.25)))+gFm*.6,0.,1.);`)
      .replace('#include <normal_fragment_maps>', `{ vec2 a=texture2D(tN,(q+o1)*.21).xy*2.-1., b=texture2D(tN,(q+o2)*.21+.4).xy*2.-1., c=texture2D(tN,q*.075+vec2(uT*.012,uT*.008)).xy*2.-1.; float fd=1./(1.+length(vViewPosition)*.02); vec2 w=(mix(a,b,wm)*(uK.w+vF.w*.6)+c*uK.w*.6)*fd; normal=normalize((viewMatrix*vec4(normalize(vec3(w.x,1.,w.y)),0.)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.8,gFm);');
  }; m.customProgramCacheKey = () => 'joysuv' + (STY ? 's' : '');
  if (Post.can) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; } m.depthWrite = true; return m;
}
function ribbon(W, dy = 0, n = 12) {
  const X = []; for (let x = -800; x < -330; x += 10) X.push(x); for (let x = -330; x <= 330; x += 0.8) X.push(x); for (let x = 340; x <= 800; x += 10) X.push(x); const p = [], f = [], s = [], ix = [];
  X.forEach((x, i) => { const f1 = (R.path(x + 1) - R.path(x - 1)) / 2, q = Math.sqrt(1 + f1 * f1), y = R.level(x), dl = Math.abs(R.level(x + 0.8) - R.level(x - 0.8)) / 1.6, sp = R.sp * (1 + dl * 2.2), far = Math.abs(x) > 318; for (let j = 0; j <= n; j++) { const u = (j / n - 0.5) * 2, X1 = x - f1 / q * u * W, Z1 = R.path(x) + u * W / q; p.push(X1, y + dy, Z1); f.push(R.dir * sp / q, R.dir * sp * f1 / q, far ? y - P.gnd(X1, Z1) : 0, clamp((R.white || 0) * (0.32 + dl * 2.2), 0, 1.1)); s.push(u * W, x); } if (i < X.length - 1) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('fl', new THREE.Float32BufferAttribute(f, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(s, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); return g;
}
function buildWaters() {
  if (!R && !LK.length) return; hDat = new Uint16Array(W1 * W2 * 2); hTex = new THREE.DataTexture(hDat, W1, W2, THREE.RGFormat, THREE.HalfFloatType); hTex.magFilter = hTex.minFilter = THREE.LinearFilter; paintH(0, W1 - 1, 0, W2 - 1); uW.tH.value = hTex; const nm = T.waterN.clone(); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.repeat.set(1, 1); nm.needsUpdate = true; uW.tN.value = nm;
  // tosh va qoziq atrofidagi ko'pik, oqim bo'ylab cho'zilgan
  const fo = new Float32Array(W1 * W2), st = (x, z, r, a) => { const n = Math.ceil(r / CELL) + 1, ci = Math.round((x + HX) / CELL), cj = Math.round((z + HZ) / CELL); for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) { if (i < 0 || j < 0 || i >= W1 || j >= W2) continue; const d = Math.hypot(i * CELL - HX - x, j * CELL - HZ - z) / r; if (d < 1) { const k = j * W1 + i; fo[k] = Math.max(fo[k], a * (1 - d * d)); } } };
  if (R && !R.ice) { const a0 = clamp(R.sp * 0.42, 0.14, 0.95); for (const [x, z, s] of WR) { st(x, z, s * 1.25 + 0.55, a0); for (let k = 1; k < 5; k++) { const X = x + R.dir * k * s * 0.8, Z = z + (R.path(X) - R.path(x)); st(X, Z, s * (1 - k * 0.12) + 0.4, a0 * (1 - k * 0.2)); } } } for (let k = 0; k < fo.length; k++) if (fo[k]) hDat[k * 2 + 1] = HF(fo[k]);
  if (R) { const W = R.white, m = waterMat(W ? { shallow: [0.10, 0.17, 0.155], deep: [0.012, 0.075, 0.085], k: 1.5, min: 0.42, foam: 0.9, rip: 0.4 } : R.ice ? { shallow: [0.03, 0.075, 0.09], deep: [0.006, 0.028, 0.042], k: 1.8, min: 0.6, foam: 0.2, rip: 0.12 } : R.clear ? { shallow: [0.075, 0.125, 0.085], deep: [0.008, 0.06, 0.062], k: 0.85, min: 0.16, foam: 0.35, rip: 0.17, env: 0.85 } : { shallow: [0.05, 0.13, 0.135], deep: [0.008, 0.062, 0.095], k: 1.3, min: 0.36, foam: 0.35, rip: 0.2 }), q = new THREE.Mesh(ribbon(R.W), m); q.frustumCulled = false; q.renderOrder = 1; q.receiveShadow = true; scene.add(q); if (R.ice) buildIce(); }
  for (const l of LK) {
    const g = l.big ? new THREE.PlaneGeometry(860, 1700, 86, 170) : new THREE.CircleGeometry(l.r, 40); g.rotateX(-PI / 2); g.translate(l.big ? 58 - 430 : l.x, l.y, l.big ? 0 : l.z); const p = g.attributes.position, f = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { f[i * 4] = l.big ? 0.16 : 0.03; f[i * 4 + 1] = l.big ? 0.05 : 0.02; f[i * 4 + 2] = Math.abs(p.getX(i)) > 318 || Math.abs(p.getZ(i)) > 158 ? l.y - P.gnd(p.getX(i), p.getZ(i)) : 1; } g.setAttribute('fl', new THREE.BufferAttribute(f, 4));
    const m = new THREE.Mesh(g, waterMat(l.mud ? { shallow: [0.24, 0.145, 0.075], deep: [0.15, 0.085, 0.045], k: 3, min: 0.72, foam: 0, rip: 0.05 } : STY ? { shallow: [0.13, 0.42, 0.42], deep: [0.004, 0.155, 0.235], k: 0.8, min: 0.4, foam: 0.8, rip: 0.24, env: 0.42 } : { shallow: [0.10, 0.10, 0.07], deep: [0.012, 0.045, 0.06], k: 1.0, min: 0.42, foam: 0.3, rip: 0.2 })); m.frustumCulled = false; m.renderOrder = 1; m.receiveShadow = true; scene.add(m);
  }
  WATER.level = lvl; WATER.depth = (x, z) => { const l = lvl(x, z); if (l < -900) return 0; const d = l - land.height(x, z); return d > 0.02 ? d : 0; };
  let acc = 0, ver = land.ver; TICK.push((dt, t, cam, a, vs) => {
    uW.uT.value = t % 900; acc += dt; if (acc > 0.6 && land.ver !== ver) { acc = 0; ver = land.ver; const i = Math.round((a.x + HX) / CELL), j = Math.round((a.z + HZ) / CELL); paintH(Math.max(0, i - 26), Math.min(W1 - 1, i + 26), Math.max(0, j - 26), Math.min(W2 - 1, j + 26)); }
    if (R && !R.ice && dt > 0) { for (const v of vs) { const d = WATER.depth(v.x, v.z); if (d > 0.4 && R.sp > 1 && terrainH(v.x, v.z) - land.height(v.x, v.z) < 0.02) v.x += R.dir * R.sp * 0.12 * clamp(d - 0.3, 0, 1) * dt; }
      if (R.white) for (let k = 0; k < 5; k++) { const x = cam.x + (Math.random() - 0.5) * 70, z = R.path(x) + (Math.random() - 0.5) * R.hw * 1.4, dl = Math.abs(R.level(x + 1) - R.level(x - 1)) / 2; if (dl > 0.12 && Math.random() < 0.7) { const y = R.level(x); emit(x, y + 0.08, z, R.dir * (0.8 + Math.random()), 0.7 + Math.random() * 1.1, (Math.random() - 0.5) * 0.8, COL.splash, 0.6, 1); if (Math.random() < 0.12) puff(x, y + 0.3, z, R.dir * 0.5, 0.3, 0, COL.splash, 1.3, -0.005); } } }
  });
}
/** Muzlagan daryo: siniq muz bo'laklari, o'rtada ochiq suv */
function buildIce() {
  const m = std({ color: 0xffffff, roughness: 0.32, envMapIntensity: 0.9, side: THREE.DoubleSide }); m.userData.noSnow = true; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, uW, { uL: G.iceL = { value: 0 } }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fl; varying vec4 vF; varying vec3 vWp; varying vec2 vS;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvF=fl; vS=uv; vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;\n' + FLOWG).replace('#include <map_fragment>', `vec2 q=vWp.xz*.42, ci=floor(q), cf=fract(q); float d1=9.,d2=9.; vec2 id=vec2(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)), o=vec2(hs(ci+g),hs(ci+g+17.3)); float d=length(g+o-cf+vec2(ns(q*3.)-.5)*.12); if(d<d1){ d2=d1; d1=d; id=ci+g; } else if(d<d2) d2=d; }
      float cr=d2-d1, md=abs(vS.x+2.*sin(vS.y*.07)), op=smoothstep(1.6,6.6,md), rn=hs(id+5.); if(rn>op*1.25+.04) discard; if(cr<.05+.09*(1.-op)) discard; float sn=ns(vWp.xz*.6)*.6+ns(vWp.xz*2.3)*.4, sw=smoothstep(.38,.6,sn+op*.25); vec3 ic=mix(vec3(.16,.33,.40),vec3(.34,.52,.60),ns(vWp.xz*.9)); ic=mix(ic,vec3(.6,.66,.73),sw); ic*=mix(.62,1.,smoothstep(.05,.2,cr)); diffuseColor.rgb=ic; gIce=sw;`).replace('uniform sampler2D tH,tN;', 'uniform sampler2D tH,tN; float gIce;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.12,.75,gIce);'); }; m.customProgramCacheKey = () => 'joymuz';
  const q = new THREE.Mesh(ribbon(R.hw + 1.2, 0.07, 10), m); q.frustumCulled = false; q.receiveShadow = true; scene.add(q);
}

/* ======================= UZOQ YER ======================= */
function buildFar() {
  const st = 10, NX = 170, NZ = 150, p = [], A = [], B = [], C = [], S = [], ix = [], o = new Float32Array(8), b = v => clamp(v, 0, 1) * 255;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = (i - NX / 2) * st, z = (j - NZ / 2) * st, inn = Math.abs(x) < 315 && Math.abs(z) < 155; let h = P.gnd(x, z); if (inn) h -= 9; p.push(x, h, z); o.fill(0); if (!inn) P.spl(x, z, h, o, P.slope(x, z, 5) * 1.25); A.push(b(o[0]), b(o[1]), b(o[2]), b(o[3])); B.push(b(o[4]), b(o[5]), b(o[6]), 0); C.push(0, 0, 0, 0); S.push(0, 0, 0, 0); if (i < NX && j < NZ) { const inC = Math.abs(x + st / 2) < 310 && Math.abs(z + st / 2) < 150; if (!inC) { const q = j * (NX + 1) + i; ix.push(q, q + NX + 1, q + 1, q + 1, q + NX + 1, q + NX + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); for (const [k, a] of [['splatA', A], ['splatB', B], ['splatC', C]]) g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(a), 4, true)); g.setAttribute('snow', new THREE.Float32BufferAttribute(S, 4)); const m = new THREE.Mesh(g, view.mat); m.frustumCulled = false; m.receiveShadow = false; m.userData.noSnow = true; scene.add(m);
}

const TICK = [];
/** Daraxt modellari tayyor bo'lgach (buildVegetation) chaqiriladi */
/** Jonlilik: qanot qoqib aylanib uchadigan qushlar, ko'lda baliq sakrashidan tarqaladigan halqalar */
function buildLife() {
  if (!STY || RICH < 0.5) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.32, 0, 0, -0.28, 0.62, 0.05, -0.02, 0.62, 0.05, -0.02, 0, 0, -0.28, 1.25, 0, -0.3], 3)); g.computeVertexNormals(); const bg = new THREE.OctahedronGeometry(0.16); bg.scale(0.8, 0.7, 3.2);
  const lake = LK.find(l => l.big), n = 15, r = mulberry(77), mt = new THREE.MeshStandardMaterial({ color: lake ? 0xe8e2d8 : 0x3a332c, side: THREE.DoubleSide, roughness: 0.9 }), W = new THREE.InstancedMesh(g, mt, n * 2), B = new THREE.InstancedMesh(bg, mt, n); W.frustumCulled = B.frustumCulled = false; scene.add(W, B);
  const S = Array.from({ length: n }, (_, i) => { const f = i % 3; return { f, R: [46, 74, 105][f] + r() * 14, h: [17, 27, 40][f] + r() * 5, a: f * 2.1 + r() * 0.55, w: [0.085, -0.06, 0.045][f], ph: r() * 6, fq: 7 + r() * 2.5, s: 0.85 + r() * 0.4 }; }), cx = lake ? -34 : 0, O = new THREE.Object3D(), Wg = new THREE.Object3D(); O.rotation.order = 'YXZ';
  TICK.push((dt, t) => { S.forEach((o, i) => { const a = o.a + t * o.w, sg = Math.sign(o.w), gl = smooth(-0.2, 0.5, Math.sin(t * 0.45 + o.ph)); O.position.set(cx + Math.sin(a) * o.R, o.h + Math.sin(t * 0.5 + o.ph) * 1.6, Math.cos(a) * o.R); O.rotation.set(0, a + sg * PI / 2, -sg * 0.3); O.scale.setScalar(o.s); O.updateMatrix(); B.setMatrixAt(i, O.matrix); const fl = Math.sin(t * o.fq + o.ph) * 0.62 * gl + 0.14; for (const k of [0, 1]) { Wg.rotation.set(0, 0, k ? PI - fl : fl); Wg.scale.set(1, k ? -1 : 1, 1); Wg.updateMatrix(); W.setMatrixAt(i * 2 + k, M4.multiplyMatrices(O.matrix, Wg.matrix)); } }); W.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true; });
  if (!lake) return; const rg = new THREE.RingGeometry(0.86, 1, 40); rg.rotateX(-PI / 2);
  const F = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.renderOrder = 2; scene.add(m); return { m, t: -i * 1.7, k: i % 3 }; }); let sx = -20, sz = 0;
  TICK.push((dt, t, cam) => { for (const f of F) { const o = f.t; f.t += dt; if (f.t < 0) continue; if (o < 0 || f.t > 5) { if (f.t > 5) { f.t = -Math.random() * 5; f.m.material.opacity = 0; continue; } for (let q = 0; q < 12; q++) { sx = clamp(cam.x, -60, 60) - 15 - Math.random() * 60; sz = clamp(cam.z, -90, 90) + (Math.random() - 0.5) * 90; if (terrainH(sx, sz) < lake.y - 0.8) break; } if (terrainH(sx, sz) > lake.y - 0.6) continue; f.m.position.set(sx, lake.y + 0.03, sz); for (let i = 0; i < 9; i++) emit(sx, lake.y + 0.05, sz, (Math.random() - 0.5) * 1.6, 1.4 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6, COL.water || [0.7, 0.85, 0.9], 0.8, 1); } const u = f.t / 5; f.m.scale.setScalar(0.2 + u * 3.4); f.m.material.opacity = 0.4 * (1 - u) ** 1.5; } });
}
export function buildPlace() {
  buildLife();
  buildFar(); buildCliffs(); buildBoulders(); buildTrees(); buildSmall();
  if (P.bridge) buildBridge(P.bridge); if (P.rail) buildRail(P.rail); if (P.ring) buildRing(P.ring);
  if (P.tunnel) { buildTunnel(P.tunnel); for (const [x, z] of [[-6, 0], [6.4, -1], [-7, 6], [8, 9], [-9, 14], [13, 18]]) cone(x, z); barrier(-9.5, 1, 0.3); barrier(9.8, -3, -0.2); barrier(-16, 9, 1.2); barrier(16, 11, -0.9); for (const [x, z, k] of [[-12.4, -4, 0], [-13.1, -3.4, 1], [12.6, -6, 1], [13.2, -5.3, 0]]) barrel(x, z, k ? MAT.blue : MAT.red); }
  buildWaters();
}
/** Qishki joy: yo'l qordan ochilgan, chetida uyum */
export function dressSnow() {
  if (!P || !P.clear || !land.E || land.eWas) return;   // saqlangan qor bo'lsa, yo'l qayta ochilmaydi
  const { E } = land, G0 = land.G; land.each(-HX + 2, HX - 2, -HZ + 2, HZ - 2, (k, x, z) => { if (E[k] < -50) return; const [d, s] = P.clear(x, z), n = fbm(x * 0.5, z * 0.5) - 0.5; if (d > 4) return; const done = x < P.clearTo + 1.5 * n; if (!done) return; if (d + n * 0.8 < 0) E[k] = -G0 + Math.max(0, n * 0.12 - 0.01); else E[k] += (s > 0 ? 0.62 : 0.5) * Math.exp(-(((d - 1.1) / 0.95) ** 2)) * (0.75 + n * 1.2); });
}
export function tickPlace(dt, t, cam, active, vehicles) { for (const f of TICK) f(dt, t, cam, active, vehicles); }
void smooth; void rbox; void logMesh; void TX;
