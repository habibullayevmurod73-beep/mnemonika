/* Yuk Tashuvchi 3D — o'yin mantiqi, boshqaruv, kamera, ovoz, HUD */
import { THREE, G, $, Q, QUALITY, setQuality, isTouch, T, MAT, renderer, scene, camera, canvas, clamp, lerp, smooth } from './core.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { setFlash, PILE, DEPOT, LOG, SAW, SITE, DALA, roadZ, rainMask, baseH, terrainH, surface, inDepot, inQuarry, quarryF, depotF, fields, fieldAt, QUARRY_VOL0,
  SUN_DIR, sky, clouds, updateSky, dayLight, uWet, uFoc, buildTerrain, buildVegetation, buildProps, moistAt, treeCols, buildingCols, nearCols, land, view, grassRing, addTree, SOFT, TOWN, STREETS, inTown, FARM, MARKET } from './world.js';
import { LOAD_MAT, MAT_COL, MAT_NAME, M_SAND, M_GRAVEL, idbGet, idbSet, CELL, HX, HZ } from './land.js';
import { prepTownLand, buildTown, updateTown, updateRising, carCols, LOTS, TALL } from './town.js';
import { prepJobs, Roads, JOBS } from './roads.js';
import { grains, puffs, emit, puff, veil, addCone, COL, stream, later, flushFalls, updateStreams } from './fx.js';
import { STY } from './style.js';
import { GiantExcavator, MiniExcavator } from './excs.js';
import { FRZ } from './cockpit.js';
import { Kamaz, Excavator, Crane, STONE_T, SAND_DENS, densOf } from './vehicles.js';
import { Bulldozer, TimberTruck, LogLoader, LOG_T } from './vehicles2.js';
import { Timber, PRICE_LOG } from './timber.js';
import { Site } from './site.js';
import { Farm, buildFarm } from './farm.js';
import { Nature, clod, disturb } from './nature.js';
import { buildScenery, updateScenery } from './scenery.js';
import { WheelLoader, Tractor, Forklift, ArticulatedHauler } from './vehicles3.js';
import { Roller } from './vehicles5.js';
import { MiningTruck } from './vehicles4.js';
import { Crusher, CRUSH } from './crusher.js';
import { headBob } from './cockpit.js';
import { KIT, lodTick } from './kit.js';
import { Goals, takePot } from './goals.js';
import { dressAll, dressLog } from './detail.js';
import { splitAll, syncSplits, watchParts, partTick, cullStats } from './cull.js';
import { cabAnim, cabRender, cabGlow } from './cabin.js';
import { SET, setOpt, onSet } from './settings.js';
import { Pipes, PipeJob, P_R } from './pipes.js';
import * as SND from './audio.js';
import { Post } from './post.js';
import { Menu } from './menu.js';
import { WX, KINDS, initWeather, updateWeather, trafficTracks, glassTick, SnowJob } from './weather.js';
import { buildWater, updateWater, waterStats } from './water.js';
import { PLACE } from './places.js';
import { buildPlace, dressSnow, tickPlace } from './placekit.js';
import { BRIDGES } from './bridge.js';
/* Joy rejimida shahar, ferma va ishlarga tegishli narsalar sahnaga emas, ko'rinmas omborga tushadi */
const limbo = new THREE.Group(), scAdd = scene.add; const hideLegacy = on => { if (PLACE) scene.add = on ? function (...a) { limbo.add(...a); return scene; } : scAdd; };

if (isTouch) document.body.classList.add('touch');

/* ---------------- Saqlash ---------------- */
let started = false, landT = 0, landN = 0;
const ZERO4 = new THREE.Matrix4().makeScale(0, 0, 0);
const SAVE_KEY = PLACE ? 'yuk3d_joy_' + PLACE.id : 'yuk3d_v1';
const DEF = { money: 30000, lvl: 1, gotSand: 0, gotStones: 0, gotLogs: 0, totalSand: 0, totalStones: 0, totalLogs: 0, up: { motor: 0, tire: 0, body: 0 } };
let state;
try { state = Object.assign({}, DEF, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { state = { ...DEF }; }
state.up = Object.assign({ motor: 0, tire: 0, body: 0, trl: 0 }, state.up); state.ach = state.ach || {};
if (PLACE) { state.dayCycle = false; state.hour = state.holdHour = PLACE.hour; try { state.up = Object.assign({ motor: 0, tire: 0, body: 0, trl: 0 }, JSON.parse(localStorage.getItem('yuk3d_v1') || '{}').up); } catch (e) {} document.body.classList.add('joy'); }
G.state = state;
const save = () => { if (started) { state.nat = nature.pack(); state.pipes = Pipes.pack(); } if (G.noSave) return; return localStorage.setItem(SAVE_KEY, JSON.stringify(state)); };
const PRICE_SAND = 4000, PRICE_PUSH = 700, PRICE_STONE = 15000, FUEL_PRICE = 120, TOW_PRICE = 15000;
const need = l => ({ sand: 20 + 10 * (l - 1), stones: 2 + (l - 1), logs: 4 + 2 * (l - 1) });
const fmt = n => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ');
G.weather = PLACE ? 0 : Math.min(1, 0.5 + 0.12 * state.lvl);

/* ---------------- Yorug'lik ---------------- */
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5a4a35, 0.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 320 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const workL = new THREE.SpotLight(0xffe9c4, 0, 45, 0.95, 0.7, 1.3); scene.add(workL, workL.target);
const FOG_CLEAR = new THREE.Color(0xa6c0d8), FOG_RAIN = new THREE.Color(0x6a737b), FOG_SNOW = new THREE.Color(0xb4bec8), FOG_NIGHT = new THREE.Color(0x0c1320), FOG_GOLD = new THREE.Color(0xe8a070);
const SUN_DAY = new THREE.Color(0xffedd2), SUN_GOLD = new THREE.Color(0xffa060), MOON = new THREE.Color(0x9db4ff), HEMI_DAY = new THREE.Color(0xe6ecf2), HEMI_NIGHT = new THREE.Color(0x40568a);
if (PLACE && PLACE.fogC) { FOG_CLEAR.setHex(PLACE.fogC); FOG_RAIN.setHex(PLACE.fogC); }
scene.fog = new THREE.Fog(FOG_CLEAR.clone(), 120, 650);

/* ---------------- Dunyoni qurish ---------------- */
if (!PLACE) { prepTownLand(); prepJobs(); } land.snapshot();
const LAND_KEY = PLACE ? 'joy_' + PLACE.id : 'land_v1'; land.unpack(await idbGet(LAND_KEY)); land.saveDirty = false;
const saveLand = () => { if (G.noSave || !land.saveDirty || !started) return; if (dozer.heap && dozer.heap.vol > 0.05) { if (!document.hidden && Math.abs(dozer.spd) > 0.1) return; dozer.dropHeap(); } flushFalls(); land.saveDirty = false; return idbSet(LAND_KEY, land.pack()); };
buildTerrain(); buildVegetation(); if (PLACE) buildPlace(); else { buildProps(); buildScenery(); buildWater(); buildTown(addTree); buildFarm(); }
for (const b of buildingCols) land.lock(b.x, b.z, b.r + 0.6);

/* ---------------- Toshlar ---------------- */
const blocks = []; G.blocks = blocks;
const blockGeo = new RoundedBoxGeometry(1.3, 1.0, 1.3, 2, 0.07);
const eyeGeo = new THREE.TorusGeometry(0.16, 0.045, 8, 14);
function makeBlock(x, z) {
  const mat = MAT.stone.clone(); mat.color.offsetHSL(0, 0, (Math.random() - 0.5) * 0.15);
  const m = new THREE.Mesh(blockGeo, mat); m.castShadow = m.receiveShadow = true;
  const eye = new THREE.Mesh(eyeGeo, MAT.steelDark); eye.position.y = 0.55; m.add(eye);
  m.position.set(x, terrainH(x, z) + 0.5, z); m.rotation.y = (Math.random() - 0.5) * 0.2; scene.add(m);
  const b = { mesh: m, state: 'ground', vel: new THREE.Vector3(), delivered: false }; blocks.push(b); return b;
}
const YARD = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) YARD.push({ x: -248 - c * 2.6, z: 24 + r * 2.6 });
function refillYard() {
  if (blocks.filter(b => !b.delivered && !b.pal && !b.pipe).length >= 10) return;
  for (const s of YARD) if (!blocks.some(b => b.state === 'ground' && Math.abs(b.mesh.position.x - s.x) < 1.3 && Math.abs(b.mesh.position.z - s.z) < 1.3)) { makeBlock(s.x, s.z); return; }
}
if (!PLACE) for (let i = 0; i < 10; i++) refillYard();
function groundTopAt(x, z, ex) {
  let h = terrainH(x, z);
  for (const b of blocks) { if (b === ex || b.pipe || b.state !== 'ground') continue; const p = b.mesh.position; if (Math.abs(p.x - x) < 1.2 && Math.abs(p.z - z) < 1.2) h = Math.max(h, p.y + 0.5); }
  return h;
}

/* ---------------- Texnika ---------------- */
const kamaz = new Kamaz(), exc = new Excavator(), crane = new Crane(), dozer = new Bulldozer(), fura = new TimberTruck(), loader = new LogLoader();
const wl = new WheelLoader(), tractor = new Tractor(), fork = new Forklift(), adt = new ArticulatedHauler(), mine = new MiningTruck(), roller = new Roller();
FRZ.skip = true; const giant = new GiantExcavator(), miniX = new MiniExcavator(), EXCS = [exc, giant, miniX]; FRZ.skip = false;
const vehicles = [kamaz, exc, crane, dozer, fura, loader, wl, tractor, fork, adt, mine, roller, giant, miniX];
const TRUCKS = [kamaz, adt, mine], isHauler = v => v === adt || v === mine;
kamaz.pull = 20; exc.pull = 30; crane.pull = 22;
const massOf = v => isHauler(v) ? (v === adt ? 14 : 30) + v.loadT() : v.massT ?? (v === kamaz ? 9 + kamaz.loadT() : v === exc ? 22 : 24);
dozer.home = { x: -9, z: 53, yaw: 0 };
fura.home = { x: LOG.x + 6, z: LOG.z + 7.5, yaw: 0 };
loader.home = { x: LOG.x - 0.5, z: LOG.z + 1, yaw: Math.PI / 2 };
exc.home = { x: PILE.x + 15, z: PILE.z, yaw: -Math.PI / 2 };
kamaz.home = { x: PILE.x + 16.65, z: PILE.z + 7.2, yaw: Math.PI / 2 };
crane.home = { x: -236, z: 20, yaw: -Math.PI / 2 };
wl.home = { x: PILE.x + 20, z: PILE.z - 12, yaw: Math.atan2(-20, 12) };
fork.home = { x: FARM.x + 8, z: FARM.yz - 1, yaw: Math.PI / 2 };
mine.home = { x: PILE.x + 27, z: PILE.z + 17, yaw: Math.PI / 2 };
roller.home = { x: SITE.x + 21, z: SITE.z - 20, yaw: Math.PI / 2 };
giant.home = { x: PILE.x + 46, z: PILE.z - 24, yaw: -Math.PI / 2 };
miniX.home = { x: SITE.x + 33, z: SITE.z - 20, yaw: Math.PI / 2 };
adt.home = { x: SITE.x + 1, z: SITE.z - 20, yaw: Math.PI / 2 };
tractor.home = { x: FARM.x - 26, z: FARM.yz - 1, yaw: 0 };
if (PLACE) {
  const on = new Set(PLACE.veh.map(q => q[0])); for (const [i, x, z, yaw] of PLACE.veh) if (vehicles[i]) vehicles[i].home = { x, z, yaw };
  const rest = [9, 0, 1, 6, 3, 10, 11, 2, 7, 4, 5, 8, 13, 12].filter(i => !on.has(i)); rest.forEach((i, k) => {
    if (PLACE.pad) { const c = k % 5, r = (k / 5) | 0; vehicles[i].home = { x: PLACE.pad.x - 15 + c * 7.4, z: PLACE.pad.z - 7 + r * 15, yaw: 0 }; }
    else { const p = PLACE.parkLine, x = p.x0 + k * p.dx * 1.75, f1 = (p.f(x + 1) - p.f(x - 1)) / 2; vehicles[i].home = { x, z: p.f(x) + p.off, yaw: Math.atan2(1, f1) }; }
  });
}
for (const v of vehicles) v.setPose(v.home.x, v.home.z, v.home.yaw);
crane.group.updateMatrixWorld(true); crane.tip.getWorldPosition(crane.hook); crane.hook.y -= crane.cable; crane.hookMesh.position.copy(crane.hook);
hideLegacy(true);
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.0, 48), new THREE.MeshBasicMaterial({ color: 0x66ff88, transparent: true, opacity: 0.55, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(PILE.x + 15, terrainH(PILE.x + 15, PILE.z + 7.2) + 0.05, PILE.z + 7.2); scene.add(ring);
}
const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
hideLegacy(false);
const timber = new Timber({ truck: fura, loader, toast: (...a) => toast(...a), thud: () => playThud(), onDeliver: (n, total) => deliverLog(n, total) });
hideLegacy(true);
const site = new Site({ state, toast: (...a) => toast(...a), showCard: (...a) => showCard(...a), chime: ok => chime(ok), thud: () => playThud() });
const roads = PLACE ? { trees: null, hud: () => '', listHtml: () => '', select() {}, update() {} } : new Roads({ state, site, toast: (...a) => toast(...a), showCard: (...a) => showCard(...a), chime: () => chime(), save: () => save() });
let gravelMsg = 0;
const crusher = new Crusher({ site, kamaz, exc, state, thud: () => playThud(), toast: (...a) => toast(...a),
  onCrush: vol => { const pay = Math.round(vol * 4500 / 100) * 100; state.money += pay; state.crushed = (state.crushed || 0) + 1; toast(`⚙️ Xarsang maydalandi: ${vol.toFixed(1)} m³ shag'al · +${fmt(pay)} so'm`, '#7ee081', 'crush', 3); },
  onGravel: (v, inBed) => { if (inBed && v > 0) { gravelMsg += v; if (gravelMsg > 0.4) { gravelMsg = 0; toast(`🚛 Shag'al Kamazga yuklanmoqda: ${kamaz.sand.toFixed(1)} t`, '#ffd27a', 'gravel', 1.5); } } } });
land.wetAt = moistAt;
const farm = new Farm({ tractor, blocks, state, toast: (...a) => toast(...a), showCard: (...a) => showCard(...a), chime: () => chime(), thud: v => playThud(v) });
hideLegacy(false);
crane.onTip = () => { if (crane.held) { const b = crane.held; crane.held = null; b.state = 'fall'; b.vel.set(0, 0, 0); } showCard(`<h3>⚠️ Kran ag'darildi!</h3><div class="bad">Yuk shu masofa uchun juda og'ir edi</div><div>Strelani qisqartirib yoki ko'tarib, yukni yaqinroqdan oling. <b>T</b> — evakuator turg'izadi</div>`, 7); };
crane.onCrash = v => playThud(Math.min(1.5, v));
const nature = new Nature({ rocks: site.R, timber, state, vehicles, trucks: TRUCKS, dozer, exc, excs: EXCS, wl, crusher, active: () => active, toast: (...a) => toast(...a), thud: v => playThud(v), crack: (v, p) => playCrack(v, p), clack: v => burst(1500, 'bandpass', 0.09, v) });
roads.trees = nature.trees; timber.trees = nature.trees;
if (PLACE) { for (const b of blocks) limbo.add(b.mesh); blocks.length = 0; site.R.list.length = 0; farm.toggle = farm.unload = () => toast("Bu joyda tirkama asboblar yo'q", '#ddd', 'noimp', 2); }
if (!PLACE)
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(SAW.unload.r - 0.5, SAW.unload.r, 56), new THREE.MeshBasicMaterial({ color: 0xc8874a, transparent: true, opacity: 0.6, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(SAW.unload.x, terrainH(SAW.unload.x, SAW.unload.z) + 0.06, SAW.unload.z); scene.add(ring);
}

/* ---------------- To'qnashuv ---------------- */
/** Texnikaning joyidan qo'zg'alishga qarshiligi: massa, botish, yonlama surish, zanjir */
const resistOf = (o, lat = 0) => massOf(o) * ((0.25 + (o.wheels.length ? 0 : 0.2)) * (1 + 1.4 * lat) + 1.5 * o.sink) + (o.closed ? 2 : 0) + (o === fura ? fura.nLogs * 0.6 : 0) + (o === crane && crane.out > 0.3 ? 150 : 0);
function freed(b) { if (b.wasStuck && b.sink < 0.05) { b.wasStuck = false; state.tows = (state.tows || 0) + 1; state.money += 6000; toast(`🛟 ${b.name} qutqarildi! +6 000 so'm`, '#7ee081'); chime(); } }
/** (nx, nz) yo'nalishda p metr itarish. Kuch yetsa — o suriladi, buriladi va botqoqdan chiqadi. Itaruvchi qaytishi kerak bo'lgan ulush (0…1) qaytadi */
function shoveVeh(v, o, nx, nz, p, z, F, dt) {
  const lx = Math.cos(o.yaw), lz = -Math.sin(o.yaw), lat = Math.abs(nx * lx + nz * lz), R = resistOf(o, lat); if (F <= 0) return 1;
  if (o.blk > 0 || F < R * 0.9) { if (o.blk <= 0 || !o.blk) toast(`⛔ ${v.name} kuchi yetmayapti — og'irroq texnika bilan itaring`, '#ff8a80', 'weakp', 3); return 1; }
  const sh = clamp(R / (F + R), 0.08, 0.8), mv = Math.min(p * (1 - sh), 0.25);
  if (o.sink > 0.3) { toast(`💪 ${o.name} botqoqdan itarib chiqarilmoqda...`, '#ffd27a', 'pushing', 3); if (Math.random() < 0.5) emit(o.x + nx * o.halfW, o.group.position.y + 0.2, o.z + nz * o.halfW, nx * 1.5 + Math.random() - 0.5, 1.2 + Math.random() * 1.6, nz * 1.5 + Math.random() - 0.5, COL.mud, 1.2, 1); }
  o.shift(nx * mv, nz * mv, dt); o.yaw += clamp(mv * (nx * lx + nz * lz) * z / (o.halfL * o.halfL * 0.5 + z * z), -0.03, 0.03); o.shoved = 0.3; v.pushR = Math.max(v.pushR || 0, clamp(R / F, 0.1, 1)); v.pushT = 0.3; freed(o); return sh;
}
/** Itarish kuchi: shu tomonga gaz berilganda yoki zanjirli burilganda */
const effort = (v, nx, nz) => { if (v !== active) return 0; const i = v.inp || {}, k = nx * Math.sin(v.yaw) + nz * Math.cos(v.yaw), a = (i.y || 0) * k > 0.12 ? Math.min(1, Math.abs(i.y)) : 0, b = !v.wheels.length && Math.abs(i.x || 0) > 0.2 ? 0.55 : 0; return (v.pull || 18) * Math.max(a, b) * (1 - 0.5 * v.sink); };
function hitVehicles(v, dt) {
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); let top = 0, tn = null;
  for (const o of vehicles) if (o !== v && Math.abs(o.x - v.x) < 26 && Math.abs(o.z - v.z) < 26) {
    if (o === active && v.shoved > 0) continue;                                                     // juftlikni itarayotgan tomon hal qiladi
    const O = o.hull || o.circles, ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw), E = o.extra || [];
    for (const c of v.hull || v.circles) for (let q = 0; q < O.length + E.length; q++) {
      const cx = v.x + fx * c.z + fz * (c.x || 0), cz = v.z + fz * c.z - fx * (c.x || 0), e = q < O.length ? O[q] : null, t = e ? null : E[q - O.length], ox = e ? o.x + ofx * e.z + ofz * (e.x || 0) : t.x, oz = e ? o.z + ofz * e.z - ofx * (e.x || 0) : t.z, dx = cx - ox, dz = cz - oz, rr = c.r + (e || t).r, d2 = dx * dx + dz * dz; if (d2 >= rr * rr || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), p = rr - d, nx = dx / d, nz = dz / d, al = e ? 1 : Math.abs(nx * ofx + nz * ofz) > 0.7 ? 1 : 0, sh = al ? shoveVeh(v, o, -nx, -nz, p, e ? e.z : 0, effort(v, -nx, -nz), dt) : 1;
      v.x += nx * p * sh; v.z += nz * p * sh; if (sh > top) { top = sh; tn = [nx, nz]; }
    }
  }
  if (tn) {
    const vn = v.vx * tn[0] + v.vz * tn[1]; if (vn < 0) {
      if (top >= 1) { v.hitV = Math.max(v.hitV || 0, -vn); v.vx -= tn[0] * vn * 1.3; v.vz -= tn[1] * vn * 1.3; if (v.spd !== undefined) v.spd *= 0.5; }
      else { if (!(v.pushing > 0)) v.hitV = Math.max(v.hitV || 0, -vn * 0.6); const k = Math.min(0.5, top * 3 * dt); v.vx -= tn[0] * vn * k; v.vz -= tn[1] * vn * k; if (v.spd !== undefined) v.spd *= 1 - k; }
    }
    v.pushing = 0.4;
  }
}
/** Ekskavator cho'michi: yer yaqinida (kuzov polidan past) boshqa texnikaga tegsa — itaradi; kuchi yetmasa strela to'xtaydi */
const ARMK = ['swing', 'boomA', 'stickA', 'bucketA'];
function hitBucket(e, dt) {
  const i = e.inp || {}, mv = e.arm || Math.abs(i.y || 0) > 0.1, S = e.S || 1, F = 48 * (e.massT || 22) / 22, ps = [e.pose().clone(), e.bucket.getWorldPosition(new THREE.Vector3())]; let stop = false;
  for (const o of vehicles) if (o !== e && Math.hypot(o.x - ps[0].x, o.z - ps[0].z) < 14) for (const P of ps) {
    if (P.y > o.group.position.y + 1.45) continue; const ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw);
    for (const c of o.hull || o.circles) { const dx = o.x + ofx * c.z + ofz * (c.x || 0) - P.x, dz = o.z + ofz * c.z - ofx * (c.x || 0) - P.z, rr = c.r * 0.92 + 0.35 * S, d = Math.hypot(dx, dz); if (d >= rr || d < 1e-3) continue;
      if (mv && shoveVeh(e, o, dx / d, dz / d, rr - d, c.z, F, dt) >= 1) stop = true; }
  }
  for (const b of BRIDGES) { const q = ps[0], l = e._bt || q, k = 1 / Math.max(dt, 1e-3); if (b.hit(e, dt, true, { vx: clamp((q.x - l.x) * k, -4, 4), vy: clamp((q.y - l.y) * k, -4, 4), vz: clamp((q.z - l.z) * k, -4, 4) }) && mv) stop = true; } e._bt = ps[0];
  if (stop && e._pa) { ARMK.forEach((k, j) => { e[k] = e._pa[j]; e.W[j] = 0; }); e.applyArm(); } else e._pa = ARMK.map(k => e[k]);
}
/** Shu nuqtada boshqa texnika bormi — cho'mich uning tagini kovlamaydi, itaradi */
const vehAt = (v, x, z, r) => vehicles.some(o => o !== v && Math.hypot(o.x - x, o.z - z) < 9 && (o.hull || o.circles).some(c => Math.hypot(o.x + Math.sin(o.yaw) * c.z + Math.cos(o.yaw) * (c.x || 0) - x, o.z + Math.cos(o.yaw) * c.z - Math.sin(o.yaw) * (c.x || 0) - z) < c.r + r));
let cdt = 1 / 60;
function collide(v, dt = cdt) {
  hitVehicles(v, dt); for (const b of BRIDGES) b.hit(v, dt, v === active); const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), pas = v !== active;
  for (const c of v.circles) {
    let cx = v.x + fx * c.z, cz = v.z + fz * c.z;
    const push = (ox, oz, or) => {
      const dx = cx - ox, dz = cz - oz, d2 = dx * dx + dz * dz, rr = c.r + or;
      if (d2 < rr * rr && d2 > 1e-6) {
        const d = Math.sqrt(d2), p = rr - d, nx = dx / d, nz = dz / d;
        v.x += nx * p; v.z += nz * p; cx += nx * p; cz += nz * p; if (pas && p > 0.01) v.blk = 0.25;
        const vn = v.vx * nx + v.vz * nz; if (vn < 0) { v.hitV = Math.max(v.hitV || 0, -vn); v.vx -= nx * vn * 1.3; v.vz -= nz * vn * 1.3; if (v.spd !== undefined) v.spd *= 0.5; }
      }
    };
    if (!PLACE) farm.cols(v, push);
    timber.cols((x, z, r, o, t) => {
      const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), rr = c.r + r; if (d >= rr || d < 1e-3) return;
      const k = clamp((v.pull || 18) / 80, 0.3, 0.92), p = rr - d; timber.shove(o, t, dx / d, dz / d, p * k * 1.25); v.x -= dx / d * p * (1 - k); v.z -= dz / d * p * (1 - k); cx = v.x + fx * c.z; cz = v.z + fz * c.z;
    });
    for (const t of treeCols) if (Math.abs(t.x - cx) < 4 && Math.abs(t.z - cz) < 4) push(t.x + (t.lx || 0), t.z + (t.lz || 0), t.r);
    nature.trees.collide(v, cx, cz, c.r, 1 / 60);
    if (!PLACE) carCols((x, z, r) => { if (Math.abs(x - cx) < 5 && Math.abs(z - cz) < 5) push(x, z, r); });
    for (const b of nearCols(cx, cz)) if (Math.abs(b.x - cx) < 10 && Math.abs(b.z - cz) < 10) push(b.x, b.z, b.r);
    if (!PLACE) Pipes.collide(cx, cz, push);
    for (const b of blocks) if (b.state === 'ground' && !b.pipe) { const p = b.mesh.position; if (Math.abs(p.x - cx) < 3 && Math.abs(p.z - cz) < 3) push(p.x, p.z, 0.8); }
  }
  const LX = PLACE ? PLACE.lim.x : 292, LZ = PLACE ? PLACE.lim.z : 146; v.x = clamp(v.x, -LX, LX); v.z = clamp(v.z, -LZ, LZ);
}

/* ---------------- Xabarlar ---------------- */
const lastToast = {};
function toast(msg, color = '#fff', key = null, every = 2.5) {
  const now = performance.now() / 1000;
  if (key) { if (lastToast[key] && now - lastToast[key] < every) return; lastToast[key] = now; }
  const el = document.createElement('div'); el.className = 'toast panel'; el.textContent = msg; el.style.color = color;
  $('toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; }, 2400); setTimeout(() => el.remove(), 2900);
  while ($('toasts').children.length > 2) $('toasts').firstChild.remove();
}

/* ---------------- O'yin mantiqi ---------------- */
let active = exc;
function checkLevel() {
  const n = need(state.lvl);
  if (state.gotSand >= n.sand && state.gotStones >= n.stones && state.gotLogs >= n.logs) {
    const bonus = 30000 * state.lvl; state.money += bonus;
    showCard(`<h3>🏆 ${state.lvl}-buyurtma bajarildi!</h3>${starsHtml(3)}<div class="tot">Bonus +${fmt(bonus)} so'm</div><div>Keyingi daraja: ko'proq yuk, kuchliroq yomg'ir</div>`, 6); chime();
    state.lvl++; state.gotSand = 0; state.gotStones = 0; state.gotLogs = 0; G.weather = Math.min(1, 0.5 + 0.12 * state.lvl);
    setTimeout(() => toast(`🌧️ ${state.lvl}-daraja: yomg'ir kuchaydi!`, '#8fd3ff'), 1500); save();
  }
}
let pushBudget = 0, pushAcc = 0;
for (const e of EXCS) e.onThud = v => { playThud(v * clamp(Math.sqrt(e.S), 0.5, 1.4)); };
// uyum yonbag'ridan sirg'algan tuproq: kesaklar dumalaydi, chang ko'tariladi
land.onSlide = (x, z, dx, dz, m, mat) => { if (Math.abs(x - active.x) + Math.abs(z - active.z) > 60) return; const y = terrainH(x, z) + 0.12, j = () => (Math.random() - 0.5) * 0.5; if (Math.random() < 0.45) clod(x + j(), y, z + j(), dx * 1.3 + j(), 0.1, dz * 1.3 + j(), mat, 0.8); for (let i = 0; i < 3; i++) emit(x + j(), y, z + j(), dx * 1.1 + j(), 0.35, dz * 1.1 + j(), MAT_COL[mat], 0.7, 0.8); if (m > 0.02 && Math.random() < 0.3) puff(x, y + 0.1, z, dx * 0.5, 0.25, dz * 0.5, COL.dust, 1.5, -0.01); };
kamaz.onGate = () => playThud(0.35);
for (const v of [kamaz, adt, mine]) { v.onBed = k => { playThud(0.8 * k); SND.metal(0.7 * k, 170); }; v.onRattle = k => SND.metal(0.16 * k, 230 + Math.random() * 90); }
wl.onStop = () => SND.metal(0.4, 210);
for (const e of EXCS) e.onSweep = (x, y, z, dx, dz) => clod(x, y, z, dx * 0.8, 0.3, dz * 0.8, land.lastMat);
dozer.onHard = () => { if (active === dozer) toast("⛏️ Yer qattiq — otval sirg'alyapti. Riperni tushirib (Z) yumshating", '#ffb74d', 'hard', 25); };
dozer.onPush = (sx, sz, ax, az, got) => {
  if (!inDepot(ax, az) || pushBudget <= 0 || Math.hypot(ax - DEPOT.x, az - DEPOT.z) > Math.hypot(sx - DEPOT.x, sz - DEPOT.z)) return;
  const t = Math.min(pushBudget, got * SAND_DENS); pushBudget -= t; pushAcc += t; state.pushedT = (state.pushedT || 0) + t;
  if (pushAcc > 1) { const pay = pushAcc * PRICE_PUSH; state.money += pay; toast(`🚧 Qum to'dalandi: +${fmt(pay)} so'm`, '#7ee081', 'push', 1.5); pushAcc = 0; }
};
let logRun = 0;
let ftrip = null;
function furaTripLogic() {
  if (!ftrip && fura.nLogs >= 3 && Math.hypot(fura.x - LOG.x, fura.z - LOG.z) > LOG.r + 4) { ftrip = { t0: time, n0: fura.nLogs }; toast(`🚚 Yog'och reysi boshlandi: ${fura.nLogs} ta xoda. Lesopilkaga!`, '#ffc94d'); }
  if (ftrip && fura.nLogs === 0 && !timber.unloading && !logRun) { if (time - ftrip.t0 > 3) toast('❌ Reys bekor: xodalar lesopilkaga yetmadi', '#ff8a80'); ftrip = null; }
}
function deliverLog(n, total) {
  if (n) { state.gotLogs += n; state.totalLogs = (state.totalLogs || 0) + n; state.money += n * PRICE_LOG; logRun += n; rushAdd('log', n); checkLevel(); return; }
  let rows = '', nS = logRun >= 12 ? 3 : logRun >= 6 ? 2 : 1, bonus = 0;
  if (ftrip) {
    const dur = time - ftrip.t0, lost = Math.max(0, ftrip.n0 - logRun), target = 150 + 6 * ftrip.n0, s1 = dur <= target, s2 = lost === 0;
    nS = 1 + (s1 ? 1 : 0) + (s2 ? 1 : 0); bonus = [0, 0, 10000, 25000][nS] * (1 + 0.25 * (state.lvl - 1));
    rows = `<tr><td>Vaqt ${s1 ? '✅' : '⏱'} (me'yor ${mmss(target)})</td><td>${mmss(dur)}</td></tr><tr><td>Yo'qolgan xoda ${s2 ? '✅' : '⚠'}</td><td class="${s2 ? '' : 'bad'}">${lost} ta</td></tr><tr><td>Yulduz bonusi</td><td>${fmt(bonus)} so'm</td></tr>`;
    state.money += bonus; state.ftrips = (state.ftrips || 0) + 1; state.stars = (state.stars || 0) + nS; ftrip = null;
  }
  showCard(`<h3>🪵 Yog'och lesopilkaga yetkazildi</h3>${starsHtml(nS)}<table><tr><td>Xodalar</td><td>${logRun} ta (${(logRun * LOG_T).toFixed(1)} t)</td></tr><tr><td>To'lov</td><td>${fmt(logRun * PRICE_LOG)} so'm</td></tr>${rows}</table>`, 7);
  chime(); logRun = 0; save();
}
function deliverSand(t) { pushBudget += t; state.gotSand += t; state.totalSand += t; state.money += t * PRICE_SAND; if (trip) { trip.deliv += t; trip.pay += t * PRICE_SAND; } rushAdd('sand', t); checkLevel(); }
function deliverStone() { state.gotStones++; state.totalStones++; state.money += PRICE_STONE; if (trip) { trip.deliv += STONE_T; trip.pay += PRICE_STONE; } rushAdd('stone', 1); toast(`✅ Tosh yetkazildi: +${fmt(PRICE_STONE)} so'm`, '#7ee081'); checkLevel(); save(); }

/* ---------------- Reyslar, yulduzlar, shoshilinch buyurtmalar ---------------- */
let trip = null, rush = null, rushT = 75, cardT = 0;
const tripRef = () => trip;
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const starsHtml = n => `<div class="stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">⭐</i>`).join('')}</div>`;
function showCard(html, sec = 6) { const c = $('card'); c.innerHTML = html; c.classList.remove('hide'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; cardT = sec; }
function chime(ok = true) { (ok ? [660, 880, 1320] : [440, 330]).forEach((f, i) => SND.tone(f, f, 0.45, 0.16, 'triangle', i * 0.12)); }
function tripLogic(dt) {
  const k = kamaz, load = k.loadT(), cap = k.cap();
  if (PLACE) return; if (!trip && load >= 2 && !inQuarry(k.x, k.z) && k.bedA < 0.05) {
    trip = { t0: time, load0: load, spill: 0, drop: 0, deliv: 0, pay: 0, perfect: load / cap >= 0.92 && load / cap <= 1.06 };
    if (trip.perfect) { const b = 8000 + 2000 * state.lvl; state.money += b; toast(`🎯 Mukammal yuklash! +${fmt(b)} so'm`, '#7ee081'); chime(); }
    else toast(`🚛 Reys boshlandi: ${load.toFixed(1)} t. Manzilga eltib bering!`, '#ffc94d');
  }
  if (!trip) return;
  if (load < 0.05 && k.bedA < 0.12) {
    if (trip.deliv > 0.3) finishTrip(); else { showCard(`<h3>❌ Reys muvaffaqiyatsiz</h3><div class="bad">Yuk omborga yetib kelmadi</div>`, 4); chime(false); }
    trip = null;
  }
}
function finishTrip() {
  const dur = time - trip.t0, lost = (trip.spill + trip.drop * STONE_T) / trip.load0, target = 115 + 10 * Math.min(state.lvl, 5);
  const s1 = dur <= target, s2 = lost <= 0.05, n = 1 + (s1 ? 1 : 0) + (s2 ? 1 : 0);
  const bonus = [0, 0, 8000, 20000][n] * (1 + 0.25 * (state.lvl - 1));
  state.money += bonus; state.trips = (state.trips || 0) + 1; state.stars = (state.stars || 0) + n;
  const rec = !state.best || dur < state.best; if (rec) state.best = dur;
  showCard(`<h3>🏁 Reys #${state.trips} yakunlandi</h3>${starsHtml(n)}<table>
    <tr><td>Yetkazildi</td><td>${trip.deliv.toFixed(1)} t</td></tr>
    <tr><td>Vaqt ${s1 ? '✅' : '⏱'} (me'yor ${mmss(target)})</td><td>${mmss(dur)}${rec ? ' 🏆' : ''}</td></tr>
    <tr><td>Yo'qotish ${s2 ? '✅' : '⚠'}</td><td class="${s2 ? '' : 'bad'}">${(lost * 100).toFixed(0)}%</td></tr>
    <tr><td>Yuk uchun</td><td>${fmt(trip.pay)} so'm</td></tr>
    <tr><td>Yulduz bonusi</td><td>${fmt(bonus)} so'm</td></tr></table>
    ${rec && state.trips > 1 ? '<div class="tot">🏆 Yangi rekord!</div>' : ''}`, 7);
  chime(); save();
}
function rushAdd(kind, v) { if (rush && rush.kind === kind) { rush.got += v; if (rush.got >= rush.amt) { state.money += rush.reward; showCard(`<h3>⚡ Shoshilinch buyurtma bajarildi!</h3>${starsHtml(3)}<div class="tot">+${fmt(rush.reward)} so'm</div>`, 5); chime(); rush = null; rushT = 150 + Math.random() * 120; save(); } } }
function rushLogic(dt) {
  if (!rush) {
    rushT -= dt; if (rushT > 0) return;
    const r = Math.random(), l = state.lvl, kind = r < 0.5 ? 'sand' : r < 0.72 ? 'stone' : 'log';
    rush = kind === 'sand' ? { kind, amt: 8 + 2 * Math.min(l, 6), left: 330 + 20 * Math.min(l, 6), got: 0, reward: 45000 + 12000 * l }
         : kind === 'stone' ? { kind, amt: 2, left: 360, got: 0, reward: 55000 + 12000 * l }
         : { kind, amt: 5 + Math.min(l, 5), left: 420, got: 0, reward: 60000 + 14000 * l };
    const what = kind === 'sand' ? `Omborga <b>${rush.amt} t qum</b>` : kind === 'stone' ? `Omborga <b>${rush.amt} ta tosh</b>` : `Lesopilkaga <b>${rush.amt} ta xoda</b>`;
    showCard(`<h3>⚡ Shoshilinch buyurtma!</h3><div>${what} — <b>${mmss(rush.left)}</b> ichida</div><div class="tot">Mukofot: ${fmt(rush.reward)} so'm</div>`, 6);
    chime(); return;
  }
  rush.left -= dt;
  if (rush.left <= 0) { showCard(`<h3>⌛ Muddat tugadi</h3><div class="bad">Shoshilinch buyurtma bajarilmadi</div>`, 4); chime(false); rush = null; rushT = 120 + Math.random() * 90; }
}

function stackTopLocal(lp) {
  let f = 0.16; for (const o of kamaz.stones()) { const q = o.mesh.position; if (Math.abs(q.x - lp.x) < 1.2 && Math.abs(q.z - lp.z) < 1.2) f = Math.max(f, q.y + 0.5); }
  return Math.max(f, 0.16 + kamaz.bedF.sample(lp.x, lp.z) * 0.6);
}
function settleTruckStones() {
  const st = kamaz.stones().sort((a, b) => a.mesh.position.y - b.mesh.position.y), placed = [];
  for (const b of st) { const p = b.mesh.position; let f = 0.16; for (const o of placed) if (Math.abs(o.x - p.x) < 1.2 && Math.abs(o.z - p.z) < 1.2) f = Math.max(f, o.y + 0.5); p.y = f + 0.5; placed.push(p); }
}
function attachToTruck(b, lp) {
  kamaz.bed.attach(b.mesh); const p = b.mesh.position;
  p.set(clamp(lp.x, -0.55, 0.55), 0, clamp(lp.z, 0.8, 3.6)); b.mesh.rotation.set(0, 0, 0);
  p.y = stackTopLocal(p) + 0.5; b.state = 'truck'; toast('🪨 Tosh Kamazga ortildi', '#ffd27a');
}
function dropFromTruck(b, vel) { scene.attach(b.mesh); b.state = 'fall'; b.vel.copy(vel); settleTruckStones(); }

function updateBlocks(dt) {
  for (const b of blocks) {
    if (b.pipe) continue;
    if (b.state === 'hook') { b.mesh.position.set(crane.hook.x, crane.hook.y - 1.1, crane.hook.z); b.mesh.rotation.set(0, crane.yaw + crane.swing, 0); }
    else if (b.state === 'fall') {
      b.vel.y -= 9.8 * dt; b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += b.vel.z * dt * 0.3; b.mesh.rotation.z -= b.vel.x * dt * 0.3;
      const p = b.mesh.position;
      if (kamaz.bedA < 0.2) {
        const lp = kamaz.bed.worldToLocal(tB.copy(p));
        if (Math.abs(lp.x) < 1.35 && lp.z > 0 && lp.z < 4.3 && lp.y > -1 && lp.y < 0.65 + stackTopLocal(lp)) { attachToTruck(b, lp); continue; }
      }
      if (b.pal && !b.sell && b.vel.y < 0) { const s = farm.slotAt(p); if (s && p.y - 0.5 <= s.y + 0.1) { farm.put(b, s.i); continue; } }
      const gy = groundTopAt(p.x, p.z, b);
      if (p.y - 0.5 <= gy) {
        p.y = gy + 0.5; b.state = 'ground'; b.vel.set(0, 0, 0); b.mesh.rotation.set(0, b.mesh.rotation.y, 0);
        for (let i = 0; i < 8; i++) puff(p.x, gy + 0.2, p.z, (Math.random() - 0.5) * 3, 0.4 + Math.random(), (Math.random() - 0.5) * 3, COL.dust, 1.5, -0.02);
        playThud();
        if (b.pal) { b.sell = false; if (!b.delivered && farm.inMarket(p.x, p.z)) { if (trip) { trip.deliv += b.t; trip.pay += b.pal.pay; } farm.deliver(b); } }
        else if (!b.delivered && inDepot(p.x, p.z)) { b.delivered = true; deliverStone(); }
      }
    }
  }
  const del = blocks.filter(b => b.delivered);
  if (del.length > 24) { const o = del[0]; scene.remove(o.mesh); blocks.splice(blocks.indexOf(o), 1); }
}

function ohmToggle() { if (active !== crane) return; crane.byp = !crane.byp; toast(crane.byp ? "🔓 Himoya o'chdi — ortiqcha yukda kran ag'darilishi mumkin!" : '🛡 Yuk himoyasi yoqildi', crane.byp ? '#ff8a80' : '#7ee081', 'byp', 0.5); }
function hookToggle() {
  if (crane.tipped) return;
  if (crane.held) {
    const b = crane.held; crane.held = null; if (b.pipe) { Pipes.free(b, tC.copy(crane.hookV).multiplyScalar(0.5)); toast('Quvur qo\'yildi', '#ddd'); return; } b.state = 'fall'; b.vel.copy(crane.hookV).multiplyScalar(0.6);
    toast(`${b.pal ? b.pal.n : 'Tosh'} qo'yib yuborildi`, '#ddd'); return;
  }
  let best = null, bd = 1.9;
  for (const b of blocks) {
    if (b.delivered || (b.state !== 'ground' && b.state !== 'truck' && b.state !== 'trl')) continue;
    if (b.pipe && Pipes.buried(b) > 0.45) continue; b.mesh.getWorldPosition(tB); tB.y += b.pipe ? P_R + 0.1 : 0.55; const d = tB.distanceTo(crane.hook) - (b.pipe ? 0.5 : 0); if (d < bd) { bd = d; best = b; }
  }
  if (!best) { toast("Ilgakni tosh ustiga tushiring", '#ff8a80', 'nohook', 1.2); return; }
  if (best.state === 'truck') { scene.attach(best.mesh); settleTruckStones(); }
  if (best.state === 'trl') farm.take(best);
  best.state = 'hook'; crane.held = best; { const cap = crane.capAt(crane.radius()), t = best.t ?? STONE_T; toast(t > cap ? `⚠ Yuk ${t} t, bu masofada ruxsat ${cap.toFixed(1)} t — strelani ko'taring yoki qisqartiring` : `🪝 ${best.pipe ? 'Quvur' : best.pal ? best.pal.n : 'Tosh'} ilindi (${t} t)${best.pipe ? ' · < > — burish' : ''}`, t > cap ? '#ff8a80' : '#ffd27a'); }
}

function craneLogic(dt) {
  const c = crane; c.tip.getWorldPosition(tA);
  const H = c.hook, V = c.hookV;
  V.y -= 9.8 * dt; V.multiplyScalar(Math.exp(-1.3 * dt)); H.addScaledVector(V, dt);
  const dir = tB.subVectors(H, tA), len = dir.length();
  if (len > c.cable) { dir.multiplyScalar(1 / len); H.copy(tA).addScaledVector(dir, c.cable); const vr = V.dot(dir); if (vr > 0) V.addScaledVector(dir, -vr); }
  const minY = c.held?.pipe ? Pipes.bed(c.held, H.x, H.z).y + 1.85 : c.held ? groundTopAt(H.x, H.z, c.held) + 1.65 : terrainH(H.x, H.z) + 0.65;
  c.hung = !!c.held && H.y > minY + 0.04;
  if (c.lim && c === active) toast(`🛑 Himoya: yuk ${(c.held.t ?? STONE_T)} t, ruxsat ${c.capAt(c.radius()).toFixed(1)} t. Strelani ko'taring yoki qisqartiring`, '#ff8a80', 'ohm', 3); else if (c.ohm > 0.88 && c === active) toast(`⚠ Yuk chegaraga yaqin: ${Math.round(c.ohm * 100)}%`, '#ffb74d', 'ohm', 4);
  if (H.y < minY) { H.y = minY; if (V.y < 0) V.y = 0; V.x *= 0.9; V.z *= 0.9; }
  c.hookMesh.position.copy(H); c.hookMesh.rotation.y = c.yaw + c.swing;
  const pa = c.cableGeo.attributes.position, ry = c.yaw + c.swing, ox = Math.cos(ry) * 0.12, oz = -Math.sin(ry) * 0.12;
  pa.setXYZ(0, tA.x - ox, tA.y, tA.z - oz); pa.setXYZ(1, H.x - ox * 2.5, H.y + 0.5, H.z - oz * 2.5);
  pa.setXYZ(2, tA.x + ox, tA.y, tA.z + oz); pa.setXYZ(3, H.x + ox * 2.5, H.y + 0.5, H.z + oz * 2.5);
  c.drumPt.getWorldPosition(tB); pa.setXYZ(4, tB.x, tB.y, tB.z); c.tipTop.getWorldPosition(tB); pa.setXYZ(5, tB.x, tB.y, tB.z); pa.needsUpdate = true;
}

function excavatorLogic(dt, e) {
  if (e !== active && e.load <= 0.001 * e.cap) { e.soil.update(e.load / e.cap); return; }
  const S = e.S, CP = e.cap; e.tip.getWorldPosition(tA);
  const my = tB.set(0, -1, 0).transformDirection(e.bucket.matrixWorld).y;
  const f = fieldAt(tA.x, tA.z);
  if (f && !vehAt(e, tA.x, tA.z, 0.2) && !e.stoneIn && !e.sling && e.load < CP && my > -0.7 && tA.y < terrainH(tA.x, tA.z) + 0.15 * S) {
    const dig = CP * (Math.max(0, e.dBucket) * 0.8 + Math.max(0, e.dStick) * (e.grading ? 0 : 0.4)) * (1 - 0.45 * land.hardAt(tA.x, tA.z));
    if (dig > 0) {
      const dy = e.yaw + e.swing, got = land.cut(tA.x, tA.z, Math.sin(dy), Math.cos(dy), 0.63 * S, 0.62 * S, 0.12 * S, tA.y, Math.min(dig * 1.35, CP - e.load));
      if (got > 0) { if (e.load < 0.15 * CP) e.mat = land.lastMat; e.soil.setMat(LOAD_MAT[e.mat ?? 1]); } e.load += got;
      if (got > 0) { disturb(tA.x, tA.z); if (Math.random() < 0.35) clod(tA.x + (Math.random() - 0.5) * 1.1 * S, tA.y + 0.4, tA.z + (Math.random() - 0.5) * 1.1 * S, (Math.random() - 0.5) * 1.6, 0.6 + Math.random(), (Math.random() - 0.5) * 1.6, e.mat ?? 0); }
      if (got > 0) for (let i = 0; i < (S > 1 ? 7 : 2); i++) emit(tA.x + (Math.random() - 0.5) * S, tA.y + 0.2, tA.z, (Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2, MAT_COL[e.mat ?? 1], 0.7, 1);
    }
  }
  if (e.load > 0.001 * CP && my < 0.2 && (tA.y > terrainH(tA.x, tA.z) - 0.03 || e.dBucket < 0)) {
    const pour = Math.min(e.load, dt * (0.25 - my) * 2.4 * CP); e.load -= pour;
    if (tA.y > terrainH(tA.x, tA.z) + 0.6 * S) { const y = tA.y; e.heel[1].getWorldPosition(tB); tA.lerp(tB, S > 1 ? 0.75 : 0.4); tA.y = y; } // tuproq cho'mich og'zidan tushadi
    const { tk: kamaz, lp, inBed } = bedUnder(tA, S > 1 ? 2.4 : 1.45, S > 1 ? -1.3 : -0.3, S > 1 ? 5.7 : 4.6);
    let kill = -1e9;
    if (inBed) {
      bedMat(kamaz, e.mat ?? 1);
      let over = 0; if (S > 1) for (let i = 0; i < 6; i++) over += kamaz.addSandLocal(clamp(lp.x * 0.4 + (Math.random() - 0.5) * 1.5, -1.05, 1.05), clamp(lerp(lp.z, 2.2, 0.5) + (i - 2.5) * 0.55, 0.3, 4.1), pour / 6); else over = kamaz.addSandLocal(clamp(lp.x, -1.05, 1.05), clamp(lp.z, 0.2, 4.2), pour);
      spillOver(kamaz, lp, over, e.mat ?? 1);
      tB.set(clamp(lp.x, -1.1, 1.1), 0.16 + kamaz.bedF.sample(clamp(lp.x, -1.05, 1.05), clamp(lp.z, 0.2, 4.2)), clamp(lp.z, 0.2, 4.2));
      kill = kamaz.bed.localToWorld(tB).y;
      if (over > 0.002) { toast("Kuzov to'ldi — qum chetdan to'kilyapti!", '#ffb74d', 'overflow', 3); for (let i = 0; i < 6; i++) emit(tA.x + (Math.random() - 0.5) * 3, tA.y - 1, tA.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, -1, (Math.random() - 0.5) * 2, COL.sand, 2, 1); }
    } else { const g = fieldAt(tA.x, tA.z); if (g) { const X = tA.x, Z = tA.z, M = e.mat ?? 1; later(Math.sqrt(2 * Math.max(0.02, tA.y - terrainH(X, Z)) / 9.8), () => g.add(X, Z, pour, 0.8 * S, M)); if (Math.random() < pour * 30) clod(tA.x + (Math.random() - 0.5) * 0.8, tA.y - 0.2, tA.z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5), -1, (Math.random() - 0.5), e.mat ?? 1); } else addCone(tA.x, tA.z, pour * SAND_DENS); }
    { const a = e.yaw + e.swing, q = clamp(pour / CP / Math.max(dt, 1e-3), 0, 1.6); if (dt > 0) stream(e, tA.x, tA.y, tA.z, -Math.sin(a) * 0.25, -1.1, -Math.cos(a) * 0.25, Math.cos(a), -Math.sin(a), (0.36 + 0.16 * q) * S, (0.07 + 0.15 * q) * S, MAT_COL[e.mat ?? 1], kill); }
    if (pour > 0.002) veil(tA.x, tA.y - 0.3, tA.z, MAT_COL[e.mat ?? 1], 1); const n = 2 + Math.floor(pour / CP * 150 * Math.max(1, S));
    for (let i = 0; i < n; i++) emit(tA.x + (Math.random() - 0.5) * 0.9 * S, tA.y - 0.2, tA.z + (Math.random() - 0.5) * 0.9 * S, (Math.random() - 0.5) * 0.6, -1 - Math.random(), (Math.random() - 0.5) * 0.6, MAT_COL[e.mat ?? 1], 2.5, 1, kill);
    if (Math.random() < 0.3) puff(tA.x, tA.y - 1.5, tA.z, (Math.random() - 0.5), 0.3, (Math.random() - 0.5), COL.dust, 1.8, -0.01);
  }
  if (e.load > 0.55 * CP && e.arm && tA.y > terrainH(tA.x, tA.z) + 0.3 && Math.random() < 0.25) { e.tip.getWorldPosition(tA); const a = e.yaw + e.swing, u = (Math.random() - 0.5) * 1.1 * S; emit(tA.x + Math.cos(a) * u, tA.y + 0.05, tA.z - Math.sin(a) * u, 0, -0.2, 0, MAT_COL[e.mat ?? 1], 1.4, 1); }   // labdan to'kilib turadigan zarralar
  e.soil.update(e.load / CP);
}

/* Frontal yuklagich: haydab kirib cho'michni to'ldirish, ko'tarib to'kish */
function wheelLoaderLogic(dt) {
  const e = wl; e.tip.getWorldPosition(tA);
  const f = fieldAt(tA.x, tA.z), vf = e.vf;
  if (f && !vehAt(e, tA.x + Math.sin(e.yaw) * 0.8, tA.z + Math.cos(e.yaw) * 0.8, 1.3) && !e.stoneIn && e.load < e.cap && e.tilt > -0.35 && tA.y < terrainH(tA.x, tA.z) + 0.3) {
    const dig = (Math.max(0, vf) * 0.45 + Math.max(0, e.dTilt) * 6 + (e.lift > -0.3 || Math.abs(vf) < 0.05 ? 0 : 0.05)) * dt * 0.9;
    if (dig > 0) {
      const got = land.cut(tA.x, tA.z, Math.sin(e.yaw), Math.cos(e.yaw), 1.42, 0.75, 0.3, tA.y, Math.min(dig, e.cap - e.load));
      if (got > 0) { if (e.load < 0.15 * (e.cap || 1)) e.mat = land.lastMat; e.soil.setMat(LOAD_MAT[e.mat ?? 1]); } e.load += got; if (got > 0) {   // uyumga qancha chuqur kirsa, qarshilik shuncha katta: strelani ko'tarib borish kerak
        e.pen = clamp(terrainH(tA.x + Math.sin(e.yaw) * 0.9, tA.z + Math.cos(e.yaw) * 0.9) - tA.y, 0, 2); const m = Math.max(0, 1 - dt * (1.2 + 2.4 * e.pen)); e.vx *= m; e.vz *= m; if (e.pen > 1.1 && e === active && Math.abs(vf) < 0.5) toast("⬆ Uyum qarshilik qilyapti — strelani ozgina ko'taring", '#ffd27a', 'crowd', 5); }
      if (got > 0 && Math.random() < 0.4) { const u = (Math.random() - 0.5) * 2.8; disturb(tA.x, tA.z); clod(tA.x + Math.cos(e.yaw) * u, tA.y + 0.7, tA.z - Math.sin(e.yaw) * u, Math.sin(e.yaw) * 0.8 + (Math.random() - 0.5), 0.6 + Math.random() * 0.8, Math.cos(e.yaw) * 0.8 + (Math.random() - 0.5), e.mat ?? 0); }
      if (got > 0) for (let i = 0; i < 3; i++) emit(tA.x + (Math.random() - 0.5) * 2.6, tA.y + 0.3, tA.z, (Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2, MAT_COL[e.mat ?? 1], 0.8, 1);
    }
  }
  // loy va tuproq cho'mich tubiga yopishadi — silkitish kerak
  const glue = Math.min(e.load, [0.14, 0, 0, 0.42, 0][e.mat ?? 1]); if (e.load < 0.01 || e.tilt > -0.2) { e.stuck = glue; if (e.tilt > -0.2) e.shkN = 0; }
  if (e.shkN > 0 && e.tilt < -0.3 && e.stuck > 0) { e.stuck = Math.max(0, e.stuck - 0.11 * e.shkN); e.shkN = 0; playThud(0.8); }
  if (e.tilt < -0.9 && e.load > 0.02 && e.load <= (e.stuck || 0) + 0.002 && e === active) toast(`🪣 ${e.mat === 3 ? 'Loy' : 'Tuproq'} cho'michga yopishib qoldi — X bilan silkiting`, '#ffd27a', 'glue', 4);
  // haddan tashqari to'la cho'mich keskin burilishda yoki notekisda to'kiladi
  { const sp = Math.max(0, Math.abs((e.lastR?.vf || 0) * (e.lastR?.yawRate || 0)) - 2.6) * 0.25 + Math.max(0, Math.abs(e.ay) - 9) * 0.02; if (e.load > e.cap * 0.75 && sp > 0.02 && e.tilt > -0.4) { const a = Math.min(e.load * 0.1, sp * dt); e.load -= a; const g = fieldAt(tA.x, tA.z); if (g) g.add(tA.x, tA.z, a, 0.7, e.mat ?? 1); } }
  if (e.load > (e.stuck || 0) + 0.001 && e.tilt < -0.4) {
    const pour = Math.min(e.load - (e.stuck || 0), dt * (-0.3 - e.tilt) * 3.2); e.load -= pour;
    const sx0 = tA.x, sy0 = tA.y, sz0 = tA.z, uw = (Math.random() - 0.5) * 2.3; tA.x += Math.cos(e.yaw) * uw; tA.z -= Math.sin(e.yaw) * uw;
    const { tk: kamaz, lp, inBed } = bedUnder(tA, 2.75, -0.5, 4.8);
    let kill = -1e9;
    if (inBed) {
      bedMat(kamaz, e.mat ?? 1);
      const over = kamaz.addSandLocal(clamp(lp.x, -1.05, 1.05), clamp(lp.z, 0.2, 4.2), pour);
      spillOver(kamaz, lp, over, e.mat ?? 1);
      tB.set(clamp(lp.x, -1.1, 1.1), 0.16 + kamaz.bedF.sample(clamp(lp.x, -1.05, 1.05), clamp(lp.z, 0.2, 4.2)), clamp(lp.z, 0.2, 4.2));
      kill = kamaz.bed.localToWorld(tB).y;
      if (over > 0.002) toast("Kuzov to'ldi — qum chetdan to'kilyapti!", '#ffb74d', 'overflow', 3);
    } else { const g = fieldAt(tA.x, tA.z); if (g) { const X = tA.x, Z = tA.z, M = e.mat ?? 1; later(Math.sqrt(2 * Math.max(0.02, tA.y - terrainH(X, Z)) / 9.8), () => g.add(X, Z, pour, 1.0, M)); if (Math.random() < pour * 26) { const u = (Math.random() - 0.5) * 2.6; clod(tA.x + Math.cos(e.yaw) * u, tA.y - 0.2, tA.z - Math.sin(e.yaw) * u, Math.sin(e.yaw) + (Math.random() - 0.5), -1, Math.cos(e.yaw) + (Math.random() - 0.5), e.mat ?? 1); } } else addCone(tA.x, tA.z, pour * SAND_DENS); }
    { const q = clamp(pour / Math.max(dt, 1e-3), 0, 3), s = Math.sin(e.yaw), c = Math.cos(e.yaw); if (dt > 0) stream(e, sx0, sy0, sz0, e.vx + s * 0.7, -0.8, e.vz + c * 0.7, c, -s, 1.22, 0.05 + 0.09 * q, MAT_COL[e.mat ?? 1], kill); }
    if (pour > 0.002) { const u = (Math.random() - 0.5) * 2.4; veil(tA.x + Math.cos(e.yaw) * u, tA.y - 0.3, tA.z - Math.sin(e.yaw) * u, MAT_COL[e.mat ?? 1], 0.8, 1.6); } const n = 3 + Math.floor(pour * 160);
    for (let i = 0; i < n; i++) emit(tA.x + (Math.random() - 0.5) * 2.8, tA.y - 0.1, tA.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, -1 - Math.random(), (Math.random() - 0.5) * 0.6, MAT_COL[e.mat ?? 1], 2.5, 1, kill);
    if (Math.random() < 0.4) puff(tA.x, tA.y - 1.2, tA.z, (Math.random() - 0.5), 0.3, (Math.random() - 0.5), COL.dust, 2.2, -0.01);
  }
}
/* Avtopogruzchik: vilka bilan tosh blokni ko'tarish va qo'yish */
function forkLogic(dt) {
  const k = fork; k.forkPt.getWorldPosition(tA);
  if (!k.held) {
    if (k.forkV > 0.05) for (const b of blocks) {
      if (b.pipe || b.delivered || (b.state !== 'ground' && b.state !== 'truck' && b.state !== 'trl')) continue;
      const p = b.mesh.getWorldPosition(tB), lp = k.group.worldToLocal(tC.copy(p));
      if (Math.abs(lp.x) < 0.6 && lp.z > 1.25 && lp.z < 2.6 && p.y - 0.5 - tA.y > -0.45 && p.y - 0.5 - tA.y < 0.3) {
        if (b.state === 'truck') { scene.attach(b.mesh); settleTruckStones(); }
        if (b.state === 'trl') farm.take(b);
        b.state = 'fork'; k.held = b; toast(`📦 ${b.pal ? b.pal.n + ' poddoni' : 'Tosh blok'} vilkada. Q — machtani orqaga eging`, '#ffd27a', 'fork', 1.5); playThud(); break;
      }
    }
    return;
  }
  const b = k.held; k.car.getWorldQuaternion(b.mesh.quaternion); b.mesh.position.set(0, 0.5, 0).applyQuaternion(b.mesh.quaternion).add(tA);
  // machta tik yoki oldinga egilgan bo'lsa, keskin tormozda yuk vilkadan sirg'alib ketadi
  if (k.decel > 2.4 + k.mt * 30 || k.mt < -0.05 && Math.abs(k.vf) > 1.2) { b.state = 'fall'; b.vel.set(Math.sin(k.yaw) * (k.vf + 1.6), 0.2, Math.cos(k.yaw) * (k.vf + 1.6)); b.mesh.rotation.set(0, k.yaw, 0); k.held = null; toast("⚠ Yuk vilkadan sirg'alib tushdi! Yurishdan oldin machtani orqaga eging (Q)", '#ff8a80', 'slip', 2); return; }
  if (k.forkV < -0.02) {
    const p = b.mesh.position; let sup = groundTopAt(p.x, p.z, b);
    if (kamaz.bedA < 0.2) { const lp = kamaz.bed.worldToLocal(tC.copy(p)); if (Math.abs(lp.x) < 1.35 && lp.z > 0 && lp.z < 4.3) sup = Math.max(sup, kamaz.bed.localToWorld(tB.set(lp.x, 0.16 + stackTopLocal(lp), lp.z)).y); }
    const ts = b.pal && farm.slotAt(p); if (ts && p.y - 0.5 <= ts.y + 0.08) { k.held = null; farm.put(b, ts.i); return; }
    if (p.y - 0.5 <= sup + 0.08) { b.state = 'fall'; b.vel.set(0, 0, 0); b.mesh.rotation.set(0, k.yaw, 0); k.held = null; toast("Yuk qo'yildi", '#ddd', 'fork', 1.2); }
  }
}

/** Cho'mich ostidagi samosval kuzovi (Kamaz yoki sharnirli samosval) */
function bedUnder(p, hw, z0, z1) {
  let best = null;
  for (const tk of TRUCKS) {
    const lp = tk.bed.worldToLocal(tC.copy(p)).clone();
    const ok = Math.abs(lp.x) < Math.max(hw, tk.bedHW || 0) && lp.z > z0 && lp.z < z1 && lp.y > -0.3 && lp.y < 9 && tk.bedA < 0.3;
    if (ok) return { tk, lp, inBed: true };
    const d = Math.hypot(tk.x - p.x, tk.z - p.z); if (!best || d < best.d) best = { tk, lp, inBed: false, d };
  }
  return best;
}
/** Kuzovga sig'magan tuproq yo'qolmaydi: borti yonidan yerga tushadi */
function spillOver(k, lp, over, mat) {
  if (!(over > 1e-6)) return;
  const sd = (lp.x < 0 ? -1 : 1) * ((k.bedHW || 1.25) + 0.65), p = k.bed.localToWorld(tC.set(sd, 0, clamp(lp.z, 0.2, 4.2))), g = fieldAt(p.x, p.z);
  if (g) g.add(p.x, p.z, over, 0.6, mat); else addCone(p.x, p.z, over * SAND_DENS);
}
let sandMsgAcc = 0, convMsg = false;
/** Kuzovdagi yuk turi: bo'sh kuzovga birinchi tushgan material */
function bedMat(k, m) { if (k.sand < 0.3) k.setMat(m); const f = k.bedF; if (f) f.mesh.material = LOAD_MAT[k.mat ?? 1]; }
function truckLogic(dt, k = kamaz) {
  const trip = k === kamaz ? tripRef() : null, cap = k.cap(), r = k.lastR, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
  const spillAt = (amt, side) => {
    const n = Math.min(30, 2 + Math.floor(amt * 40)); k.bed.localToWorld(tA.set(side * 1.3, 1.5, 2.2));
    for (let i = 0; i < n; i++) emit(tA.x - fx * (Math.random() - 0.5) * 4, tA.y, tA.z - fz * (Math.random() - 0.5) * 4, k.vx * 0.6 + (Math.random() - 0.5), 0.5, k.vz * 0.6 + (Math.random() - 0.5), MAT_COL[k.mat ?? 1], 2, 1);
  };
  if (k.bedA < 0.1) {
    const tilt = Math.max(Math.abs(k.roll) - 0.2, 0) + Math.max(Math.abs(k.pitch) - 0.28, 0);
    const bump = Math.max(Math.abs(k.ay) - 9, 0) * 0.02 * Math.min(1, Math.abs(r.vf) / 4);
    const lat = Math.max(Math.abs(r.vf * r.yawRate) - 4.5, 0) * 0.1;
    if (k.sand > 0.05) {
      const full = k.sand / cap, mult = full > 0.8 ? 1 + (full - 0.8) * 4 : full * 1.25, rate = (tilt * 5 + bump + lat) * mult;
      if (rate > 0.01) {
        const amt = Math.min(k.sand, rate * dt); const sd = lat > 0.001 ? (r.yawRate * r.vf > 0 ? -1 : 1) : k.roll > 0 ? -1 : 1; k.bedF.shave(amt / k.dens(), sd); k.sand -= amt; spillAt(amt, sd); if (trip) trip.spill += amt;
        if (rate > 0.15) toast("⚠ Qum to'kilyapti! Sekinroq yuring!", '#ffb74d', 'spill', 3);
      }
    }
    k.stoneShake = Math.max(0, k.stoneShake + dt * (tilt * 3 + bump * 2 + lat - 0.1));
    const st = k.stones();
    if (k.stoneShake > 0.6 && st.length) {
      k.stoneShake = 0; const b = st.sort((a, c) => c.mesh.position.y - a.mesh.position.y)[0], sd = k.roll > 0 ? -1 : 1;
      if (trip) trip.drop++; dropFromTruck(b, tA.set(k.vx + fz * sd * 2.5, 1.5, k.vz - fx * sd * 2.5)); toast("⚠ Tosh yiqilib tushdi! Kran bilan qayta orting", '#ff8a80');
    }
  }
  const outV = k.flowBed(dt);
  if (k.bedA > 0.35 || outV > 0) {
    const w3 = (k.bedHW || 1.15) * 0.62; k.bed.localToWorld(tA.set(0, ...(k.tail || [0.2, -0.3])));
    // tushish: labdan yergacha uchish vaqti, orqaga sirg'alish tezligi va mashinaning o'z tezligi
    const fall = Math.sqrt(2 * Math.max(0.05, tA.y - terrainH(tA.x, tA.z)) / 9.8), back = 0.25 + (0.6 + 1.6 * k.bedA) * fall, dx = tA.x - fx * back + k.vx * fall, dz = tA.z - fz * back + k.vz * fall;
    if (outV > 0) {
      const flow = outV * k.dens(), m = k.mat ?? 1, q = [...k.bedF.out];
      if (dt > 0) { const r = clamp(outV / dt, 0, 5), s = 0.6 + 1.6 * k.bedA; stream(k, tA.x, tA.y + 0.12, tA.z, k.vx - fx * s, -0.5 - k.bedA, k.vz - fz * s, fz, -fx, w3 * 1.5, 0.07 + 0.075 * r, MAT_COL[m]); }
      const n = Math.min(48, 3 + Math.floor(outV * 170)); for (const q of [-1, 0, 1]) veil(tA.x - fx * 0.6 + fz * q * w3, tA.y - 0.2, tA.z - fz * 0.6 - fx * q * w3, MAT_COL[m], 1, 1.4);
      for (let i = 0; i < n; i++) { const u = (Math.random() - 0.5) * 2 * w3 * 1.4; emit(tA.x + fz * u, tA.y + Math.random() * 0.25, tA.z - fx * u, k.vx - fx * (0.8 + Math.random() * 1.6), -0.4, k.vz - fz * (0.8 + Math.random() * 1.6), MAT_COL[m], 2, 1); }
      if (Math.random() < 0.15 + outV * 9) puff(dx, terrainH(dx, dz) + 0.4, dz, (Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2, COL.dust, 2.5, -0.01);
      for (let c = 0; c < 3; c++) { if (q[c] <= 0) continue; const u = (c - 1) * w3, px = dx + fz * u, pz = dz - fx * u, f = fieldAt(px, pz); if (f) { const Q = q[c]; later(fall, () => f.add(px, pz, Q, 0.75, m)); } else addCone(px, pz, q[c] * k.dens()); }
      for (let c = 0; c < 2; c++) if (Math.random() < outV * 28) { const u = (Math.random() - 0.5) * 2.4 * w3; clod(tA.x + fz * u, tA.y + 0.2, tA.z - fx * u, k.vx - fx * (1 + Math.random() * 1.6), -0.4, k.vz - fz * (1 + Math.random() * 1.6), m, 1.2); }
      const soil = (k.mat ?? 1) !== M_SAND && k.mat !== M_GRAVEL;
      if (soil) { if (inDepot(dx, dz)) toast(`⚠ Ombor faqat qum va shag'al oladi, bu — ${MAT_NAME[k.mat]}`, '#ff8a80', 'wrongmat', 3); }
      else if (inDepot(dx, dz)) { deliverSand(flow); sandMsgAcc += flow; if (sandMsgAcc > 2) { toast(`✅ +${fmt(sandMsgAcc * PRICE_SAND)} so'm (qum)`, '#7ee081', 'sandpay', 1.2); sandMsgAcc = 0; } }
      else if (!PLACE && !inQuarry(dx, dz) && !site.inSite(dx, dz)) { if (trip) trip.spill += flow; toast("⚠ Qum ombordan tashqarida to'kilyapti!", '#ff8a80', 'wrongdump', 3); }
    }
    if (k.choked && k.sand > 0.3 && k === active) toast("⬆ Uyum kuzov labigacha yetdi — sekin oldinga yuring", '#ffd27a', 'choke', 4);
    for (const b of k.stones()) { b.mesh.position.z -= dt * 2.4 * (k.bedA - 0.3); if (b.mesh.position.z < -0.4) dropFromTruck(b, tB.set(k.vx - fx * 2, 0, k.vz - fz * 2)); }
  }
  if (k.bedA < 0.05 && k.sand < 0.05 && sandMsgAcc > 0.01) { toast(`✅ +${fmt(sandMsgAcc * PRICE_SAND)} so'm (qum)`, '#7ee081'); sandMsgAcc = 0; save(); }
  const still = Math.abs(r.vf) < 0.5;
  if (PLACE) k.fuel = 100; else if (still && (inQuarry(k.x, k.z) || inDepot(k.x, k.z) || Math.hypot(k.x - DEPOT.x + 12, k.z - DEPOT.z - 25) < 8) && k.fuel < 99.5) {
    const add = Math.min(100 - k.fuel, dt * 20);
    if (state.money >= add * FUEL_PRICE) { k.fuel += add; state.money -= add * FUEL_PRICE; toast("⛽ Yoqilg'i quyilmoqda", '#8fd3ff', 'fuel', 3); }
  }
  // Karyer uyumi kamaysa — konveyer to'ldiradi
  if (!PLACE && k === kamaz && quarryF.volume() < QUARRY_VOL0 * 0.6) {
    const e = G.conveyorEnd; quarryF.add(e.x, e.z, dt * 0.45, 1.4);
    for (let i = 0; i < 4; i++) emit(e.x + (Math.random() - 0.5) * 0.6, e.y, e.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.4, -0.5, (Math.random() - 0.5) * 0.4, COL.sand, 3, 1);
    if (!convMsg) { convMsg = true; toast('🏭 Konveyer qum uyumini to\'ldirmoqda', '#ffd27a'); }
  } else convMsg = false;
}

/* Avto-tekislash: qoziqlar bilan balandlik/qiyalik beriladi, otval shu chiziqni o'zi ushlab turadi (haqiqiy qurilishdagi lazerli nivelir kabi) */
function gradeToggle() {
  if (active.isExc) { active.setAuto(!active.auto); toast(active.auto ? "📐 Tekislash yordamchisi: cho'michni yerga qo'yib, dastani torting — uch bir sathda yuradi" : "Tekislash yordamchisi o'chdi", active.auto ? '#7ee081' : '#ddd', 'grade', 3); return; }
  if (active !== dozer) return; dozer.setAuto(!dozer.auto);
  toast(dozer.auto ? `📐 Avto-tekislash: ${dozer.gradeText()}` : "Avto-tekislash o'chdi — otval qo'lda", dozer.auto ? '#7ee081' : '#ddd', 'grade', 2);
}
function vibToggle() { if (active !== roller) return; roller.vib = !roller.vib; toast(roller.vib ? '📳 Titratish yoqildi — sekin yuring' : "Titratish o'chdi", roller.vib ? '#7ee081' : '#ddd', 'vib', 0.5); }
/** Ko'priklararo va g'ildiraklararo blokirovka: loyda tortadi, lekin burilish qiyinlashadi */
function lockToggle() { if (active !== kamaz && !isHauler(active)) return; active.lock = !active.lock; toast(active.lock ? "🔒 Ko'prik blokirovkasi yoqildi: loyda kuchli, burilish qiyin" : "🔓 Blokirovka o'chdi", active.lock ? '#7ee081' : '#ddd', 'lock', 0.5); }
function pegPlant() {
  if (active !== dozer) return; const n = dozer.plantPeg();
  toast(n === 1 ? "📍 1-qoziq: shu balandlik. Yo'lning narigi uchiga borib yana P bosing" : `📍 2-qoziq: ${dozer.gradeText()}. J — avto-tekislash`, '#ffd27a', 'peg', 4);
}
function towVehicle(v) {
  if (v === kamaz) {
    for (const b of kamaz.stones()) { scene.attach(b.mesh); b.state = 'fall'; b.vel.set(0, 0, 0); b.mesh.position.set(YARD[0].x + (Math.random() - 0.5) * 3, 6, YARD[0].z - 4); }
    kamaz.sand = 0; kamaz.syncSand(); kamaz.bedA = 0; kamaz.fuel = Math.max(kamaz.fuel, 35);
  }
  if (isHauler(v)) { v.sand = 0; v.syncSand(); v.bedA = 0; v.fuel = Math.max(v.fuel, 35); }
  if (v === tractor) farm.reset(); if (v === fork && fork.held) { fork.held.state = 'fall'; fork.held = null; }
  if (v === crane && crane.held) { crane.held.state = 'fall'; crane.held = null; }
  if (v === kamaz) trip = null;
  if (v === fura) timber.toPile();
  if (v === loader && loader.closed) timber.grip();
  if (tow && (tow.a === v || tow.b === v)) towOff(true);
  state.money = Math.max(0, state.money - TOW_PRICE);
  v.setPose(v.home.x, v.home.z, v.home.yaw); toast(`🚨 Evakuator: −${fmt(TOW_PRICE)} so'm`, '#ff8a80'); save();
}

/* ---------------- Tros bilan tortish (K) ---------------- */
let tow = null;
const towMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.6 });
function hitchOf(v, out) {
  if (v === fura) { fura.trlRear.getWorldPosition(out); return out; }
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); return out.set(v.x - fx * (v.halfL + 0.25), v.group.position.y + 0.9, v.z - fz * (v.halfL + 0.25));
}
function endOf(v, front, out) { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), s = front ? 1 : -1; return out.set(v.x + fx * s * (v.halfL + 0.25), v.group.position.y + 0.8, v.z + fz * s * (v.halfL + 0.25)); }
function towOff(quiet) { if (!tow) return; scene.remove(tow.mesh); tow.mesh.geometry.dispose(); tow = null; if (!quiet) toast('🔗 Tros yechildi', '#ddd'); }
function towToggle() {
  if (tow) { towOff(); return; }
  const a = active; a.group.updateMatrixWorld(true); hitchOf(a, tA);
  let best = null, bd = 10;
  for (const b of vehicles) {
    if (b === a) continue;
    for (const f of [true, false]) { endOf(b, f, tB); const d = Math.hypot(tB.x - tA.x, tB.z - tA.z); if (d < bd) { bd = d; best = { b, f }; } }
  }
  if (!best) { toast("Tros uchun boshqa texnikaga orqa tomoningiz bilan yaqinlashing (10 m)", '#ff8a80', 'notow', 2); return; }
  tow = { a, b: best.b, front: best.f, L: Math.max(3, bd + 0.3), mesh: new THREE.Mesh(new THREE.BufferGeometry(), towMat) };
  tow.mesh.castShadow = true; scene.add(tow.mesh);
  toast(`🔗 Tros ulandi: ${a.icon} → ${best.b.icon} ${best.b.name}. Oldinga yuring!`, '#ffd27a');
}
function towLogic(dt) {
  if (!tow) return;
  const { a, b } = tow; if (a !== active && b !== active) { /* tros qoladi */ }
  hitchOf(a, tA); endOf(b, tow.front, tB);
  const dx = tA.x - tB.x, dz = tA.z - tB.z, d = Math.hypot(dx, dz);
  if (d > 16) { towOff(); return; }
  if (d > tow.L) {
    const ex = d - tow.L, nx = dx / d, nz = dz / d;
    const strength = (a.pull || 18) * (1 - 0.5 * a.sink) * (a === active && Math.abs(readInput(a).y) > 0.1 ? 1 : 0.35);
    const resist = resistOf(b);
    const share = strength > resist * 0.6 ? clamp(resist / (strength + resist), 0.1, 0.85) : 1;
    a.x += nx * -ex * share; a.z += nz * -ex * share;
    if (share >= 1) {
      a.vx *= 0.5; a.vz *= 0.5; if (a.spd !== undefined) a.spd *= 0.6;
      if (a === active && Math.abs(readInput(a).y) > 0.1) toast(`⛓ ${a.name} kuchi yetmayapti — buldozer bilan torting!`, '#ff8a80', 'weak', 3);
      if (Math.random() < 0.6) emit(a.x - Math.sin(a.yaw) * a.halfL, a.group.position.y + 0.3, a.z - Math.cos(a.yaw) * a.halfL, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2, COL.mud, 1.2, 1);
    } else {
      const mv = ex * (1 - share);
      const s0 = b.sink; b.shift(nx * mv, nz * mv, dt);
      const want = Math.atan2(nx, nz) + (tow.front ? 0 : Math.PI);
      b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * Math.min(1, mv * 0.12);
      if (s0 > 0.02) { if (Math.random() < 0.5) emit(b.x, b.group.position.y + 0.2, b.z, (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3, COL.mud, 1.2, 1); }
      if (b.sink > 0.3) toast(`⛓ ${b.name} botqoqdan sug'urib olinmoqda...`, '#ffd27a', 'pulling', 3);
      freed(b);
    }
  }
  // tros: osilib turuvchi zanjir chizig'i
  hitchOf(a, tA); endOf(b, tow.front, tB);
  const dd = tA.distanceTo(tB), sag = Math.sqrt(Math.max(0, tow.L * tow.L - dd * dd)) * 0.5, pts = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, p = new THREE.Vector3().lerpVectors(tA, tB, t); p.y -= sag * 4 * t * (1 - t); p.y = Math.max(p.y, terrainH(p.x, p.z) + 0.05); pts.push(p); }
  tow.mesh.geometry.dispose(); tow.mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.035, 5);
}

/* ---------------- Kiritish ---------------- */
const keys = {}, joy = { x: 0, y: 0 };
const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);
addEventListener('keydown', e => {
  if (BLOCK.has(e.code)) e.preventDefault();
  if (e.code === 'Escape' && !e.repeat) { if (!$('jobs').classList.contains('hide')) return $('jobs').classList.add('hide'); if (!$('garage').classList.contains('hide')) return $('garage').classList.add('hide'); return Menu.toggle(); }
  if (!started || Menu.open) return;
  keys[e.code] = true; if (e.repeat) return;
  const dg = /^Digit([0-9])$/.exec(e.code); if (dg) setActive(dg[1] === '0' ? 9 : +dg[1] - 1);
  if (e.code === 'Minus') setActive(10);
  if (e.code === 'Equal') setActive(11); if (e.code === 'BracketLeft') setActive(12); if (e.code === 'BracketRight') setActive(13);
  if (e.code === 'KeyX' && active === roller) vibToggle();
  if (e.code === 'KeyX' && active === fura) timber.strap();
  if (e.code === 'KeyX' && active === crane) ohmToggle();
  if (e.code === 'KeyE' && active === tractor) farm.toggle();
  if (e.code === 'KeyU' && active === tractor) farm.unload();
  if (e.code === 'KeyO') lockToggle();
  if (e.code === 'KeyJ') gradeToggle();
  if (e.code === 'KeyP') pegPlant();
  if (e.code === 'Tab') setActive((vehicles.indexOf(active) + 1) % vehicles.length);
  if (e.code === 'Space' && active === crane) hookToggle();
  if (e.code === 'Space' && active === exc) { if (!Pipes.sling(exc) && Pipes.list.some(b => Math.hypot(b.mesh.position.x - exc.x, b.mesh.position.z - exc.z) < 14)) toast("Cho'mich uchini quvur ustiga keltiring", '#ffd27a', 'sling', 2); }
  if (e.code === 'Space' && active === loader) timber.grip();
  if (e.code === 'KeyU' && active === fura) timber.unload();
  if (e.code === 'KeyK') towToggle();
  if (e.code === 'KeyC') { cam.yawOff = 0; cam.zoom = 1; cam.pitch = 0.32; cam.lookYaw = 0; cam.lookPitch = 0; }
  if (e.code === 'KeyV') toggleCam();
  if (e.code === 'KeyH') toggleHelp();
  if (e.code === 'KeyG') openGarage();
  if (e.code === 'KeyL') $('jobs').classList.contains('hide') ? openJobs() : $('jobs').classList.add('hide');
  if (e.code === 'KeyT') towVehicle(active);
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyB') toggleMap();
  if (e.code === 'KeyN') horn();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space' && (active === kamaz || active === fura || isHauler(active))) airBrake(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function readInput(v) {
  const b = c => keys[c] ? 1 : 0;
  const inp = { x: b('KeyD') - b('KeyA') + joy.x, y: b('KeyW') - b('KeyS') + joy.y, brake: !!keys.Space, dumpUp: !!keys.KeyX, dumpDown: !!keys.KeyZ,
    swing: b('ArrowLeft') - b('ArrowRight'), boom: b('ArrowUp') - b('ArrowDown'), stick: b('KeyF') - b('KeyR'), bucket: b('KeyQ') - b('KeyE'),
    cable: b('KeyF') - b('KeyR'), tele: b('KeyE') - b('KeyQ'), rot: b('KeyE') - b('KeyQ'), blade: 0 };
  if (v === dozer) { inp.blade = b('ArrowUp') - b('ArrowDown'); inp.ang = b('KeyQ') - b('KeyE'); inp.tilt = b('KeyF') - b('KeyR'); inp.rip = b('KeyZ') - b('KeyX'); inp.x += b('ArrowRight') - b('ArrowLeft'); }
  if (v === kamaz || v === fura || v === tractor || v === roller || isHauler(v)) { inp.x += b('ArrowRight') - b('ArrowLeft'); inp.y += b('ArrowUp') - b('ArrowDown'); }
  if (v !== kamaz && v !== fura && v !== tractor && v !== roller && !isHauler(v)) inp.brake = false;
  inp.x = clamp(inp.x, -1, 1); inp.y = clamp(inp.y, -1, 1); return inp;
}

/* ---------------- Kamera ---------------- */
const cam = { k: 1, yaw: 0, pitch: 0.32, zoom: 1, yawOff: 0, mode: 'orbit', lookYaw: 0, lookPitch: 0, t: new THREE.Vector3() };
const ptrs = new Map(); let pinch0 = 0;
canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } });
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  if (ptrs.size === 2) {
    p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch0) cam.zoom = clamp(cam.zoom * pinch0 / d, 0.35, 2.6); pinch0 = d; return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (cam.mode === 'cab') { cam.lookYaw = clamp(cam.lookYaw - dx * 0.005 * SET.sens, -2.4, 2.4); cam.lookPitch = clamp(cam.lookPitch - dy * 0.004 * SET.sens * (SET.invY ? -1 : 1), -1, 0.8); }
  else { cam.yawOff -= dx * 0.006 * SET.sens; cam.pitch = clamp(cam.pitch + dy * 0.004 * SET.sens * (SET.invY ? -1 : 1), 0.04, 1.35); }
});
const endPtr = e => { ptrs.delete(e.pointerId); pinch0 = 0; };
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = clamp(cam.zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.35, 2.6); }, { passive: false });
canvas.addEventListener('dblclick', () => { cam.yawOff = 0; cam.lookYaw = 0; cam.lookPitch = 0; });
function toggleCam() { cam.mode = cam.mode === 'orbit' ? 'cab' : 'orbit'; cam.lookYaw = 0; cam.lookPitch = 0; toast(cam.mode === 'cab' ? '🎥 Kabina ichidan' : '🎥 Tashqaridan', '#ddd', 'cam', 0.3); }
$('camBtn').onclick = toggleCam;
/** Kamera baland bino ichiga tushsa, masofaning qancha qismi ochiq (0.05…1); qolgani — kamera tepaga ko'tariladi */
function camClear(full) {
  const cp = Math.cos(cam.pitch), dx = -Math.sin(cam.yaw) * cp * full, dz = -Math.cos(cam.yaw) * cp * full, dy = Math.sin(cam.pitch) * full, o = cam.t; let k = 1;
  for (const [x, z, w, d, h] of TALL) {
    const hw = w / 2 + 0.4, hd = d / 2 + 0.4; if (Math.abs(o.x - x) < hw && Math.abs(o.z - z) < hd) continue;
    let a = 0, b = 1;
    for (const [p, q, e] of [[o.x - x, dx, hw], [o.z - z, dz, hd]]) { if (Math.abs(q) < 1e-6) { if (Math.abs(p) > e) a = 2; continue; } const u = (-e - p) / q, v = (e - p) / q; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
    if (a < b && o.y + dy * a < h - 1.6) k = Math.min(k, a);
  }
  return clamp(k * 0.97, 0.05, 1);
}
function sunAt() { sun.position.copy(cam.t).addScaledVector(SUN_DIR, 160); sun.target.position.copy(cam.t); }
/** Joyda kamera: jar yoki tepalik ortiga kirib qolmaydi, tunnelda gumbaz ichida yuradi */
function placeCam(dt, first) {
  const p = camera.position, t = cam.t, T = PLACE.tunnel; let k = 1;
  for (let i = 2; i <= 12; i++) { const f = i / 12, x = t.x + (p.x - t.x) * f, z = t.z + (p.z - t.z) * f; if (terrainH(x, z) + 0.7 > t.y + (p.y - t.y) * f) { k = Math.max(0.3, (i - 1.5) / 12); break; } }
  cam.o = first || cam.o === undefined ? k : cam.o + (k - cam.o) * (1 - Math.exp(-(k < cam.o ? 12 : 2) * dt)); if (cam.o < 0.995) p.set(t.x + (p.x - t.x) * cam.o, t.y + (p.y - t.y) * cam.o + (1 - cam.o) * 2.5, t.z + (p.z - t.z) * cam.o);
  if (T && Math.abs(t.x - T.x) < T.w + 1 && t.z < T.z + 9) { const q = smooth(T.z + 9, T.z - 1, t.z); p.y = lerp(p.y, Math.min(p.y, 5), q); if (p.z < T.z + 3) { p.x = clamp(p.x, T.x - 3.6, T.x + 3.6); p.y = Math.min(p.y, 5); p.z = Math.max(p.z, T.z - T.L + 1.5); } }
}
let glassIn = null;
function updateCamera(dt, first) {
  if (!started && !first) { cam.t.copy(Menu.camera(dt)); uFoc.value = 0; sunAt(); return; } Menu.camOff();
  const v = active;
  const cabOn = cam.mode === 'cab';
  if (MAT.glass.opacity !== (cabOn ? 0.03 : 0.55)) { MAT.glass.opacity = cabOn ? 0.03 : 0.55; MAT.glass.color.setHex(cabOn ? 0x000000 : 0x0b141c); }
  // ichkaridan oyna deyarli ko'rinmaydi: o'z chirog'idan oqarib, manzarani xiralashtirmaydi
  if (cabOn !== glassIn) { glassIn = cabOn; MAT.cabGlass.opacity = cabOn ? 0.03 : 0.3; MAT.cabGlass.envMapIntensity = cabOn ? 0.3 : 1.5; MAT.cabGlass.color.setHex(cabOn ? 0x000000 : 0x7fb4cc); }
  if (cabOn) {
    const cv = v.cabView(), fr = cv.frame; fr.updateMatrixWorld(true);
    const hb = headBob(v, dt || 1 / 60); if (!SET.shake) hb.x = hb.y = hb.z = hb.roll = 0;
    const pos = fr.localToWorld(tA.set(cv.pos[0] + hb.x, cv.pos[1] + hb.y, cv.pos[2] + hb.z));
    const yy = cam.lookYaw, pp = cam.lookPitch + cv.pitch;
    tB.set(Math.sin(yy) * Math.cos(pp), Math.sin(pp), Math.cos(yy) * Math.cos(pp)).transformDirection(fr.matrixWorld);
    camera.up.set(0, 1, 0).applyAxisAngle(tB, hb.roll);
    camera.position.copy(pos); camera.lookAt(tC.copy(pos).add(tB)); camera.up.set(0, 1, 0); uFoc.value = 0;
    if (camera.near !== 0.03 || camera.fov !== SET.cabFov) { camera.near = 0.03; camera.fov = SET.cabFov; camera.updateProjectionMatrix(); }
    cam.t.copy(pos);
  } else {
    if (camera.near !== 0.1 || camera.fov !== SET.fov) { camera.near = 0.1; camera.fov = SET.fov; camera.updateProjectionMatrix(); }
    camera.up.set(0, 1, 0);
    tA.set(v.group.position.x, v.group.position.y + v.camH, v.group.position.z);
    if (first) cam.t.copy(tA); else cam.t.lerp(tA, 1 - Math.exp(-7 * dt));
    let d = v.yaw + v.swing + cam.yawOff - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    cam.yaw += first ? d : d * (1 - Math.exp(-3 * dt));
    const full = v.camD * cam.zoom, want = camClear(full);
    cam.k = first ? want : cam.k + (want - cam.k) * (1 - Math.exp(-(want < cam.k ? 14 : 2.5) * dt));
    const sh = 0.75 + 0.25 * cam.k, dist = full * sh, pit = Math.max(cam.pitch, Math.min(1.45, Math.acos(clamp(Math.cos(cam.pitch) * cam.k / sh, 0, 1)))), cp = Math.cos(pit);
    camera.position.set(cam.t.x - Math.sin(cam.yaw) * cp * dist, cam.t.y + Math.sin(pit) * dist, cam.t.z - Math.cos(cam.yaw) * cp * dist);
    if (PLACE) placeCam(dt, first);
    const gy = terrainH(camera.position.x, camera.position.z) + 1.2; if (camera.position.y < gy) camera.position.y = gy;
    camera.lookAt(cam.t); uFoc.value = camera.position.distanceTo(cam.t);
  }
  sky.position.copy(camera.position); clouds.position.copy(camera.position);
  sun.position.copy(cam.t).addScaledVector(SUN_DIR, 160); sun.target.position.copy(cam.t);
}

/* ---------------- Ovoz ---------------- */
setTimeout(() => { for (const b of BRIDGES) b.cb = { crack: (v, p) => playCrack(v, p), thud: v => playThud(v), creak: () => SND.sample('creak' + (Math.random() < 0.5 ? 0 : 1), 0.5, 0.7 + Math.random() * 0.3), toast }; });
const thunder = SND.thunder, playCrack = SND.crack, initAudio = SND.initAudio, burst = SND.burst;
const airBrake = () => { if (Math.abs(active.vf) < 1.5) SND.airBrake(); };
const playThud = (v = 1) => SND.thud(v);
const horn = far => SND.horn(active.name, far === true);
function uiTick() { burst(2400, 'bandpass', 0.025, 0.12); }
function toggleSound() { SND.setSound(!SND.A.on); $('sndBtn').textContent = SND.A.on ? '🔊' : '🔇'; }
$('sndBtn').onclick = toggleSound;
let carT = 1, carN = null, carP = new Map();
function nearCar(dt) { carT += dt; if (carT < 0.2) return carN; let b = null, i = 0; carCols((x, z) => { const k = i++; if (k & 1) return; const p = carP.get(k), s = p ? Math.hypot(x - p[0], z - p[1]) / carT : 0; carP.set(k, [x, z]); const d = Math.hypot(x - camera.position.x, z - camera.position.z); if (!b || d < b[0]) b = [d, s]; }); carT = 0; return carN = b; }

/* ---------------- HUD ---------------- */
const HELP = {
  Katok: `<h4>🛞 Katok</h4><kbd>W</kbd>/<kbd>S</kbd> — yurish, <kbd>A</kbd>/<kbd>D</kbd> — burilish, <kbd>Space</kbd> — tormoz<br><kbd>X</kbd> — titratishni yoqish / o'chirish<br><small>Bo'sh tuproqni titratib 2–3 marta bosing. Tuproqni yarim metrdan yupqa qatlamlab yoying: qalin qatlamning tubi zichlanmaydi. Botqoq loy zichlanmaydi — avval qurisin</small>`,
  Kamaz: `<h4>🚛 Kamaz</h4><kbd>W</kbd>/<kbd>S</kbd> yoki <kbd>↑</kbd>/<kbd>↓</kbd> — gaz / orqaga<br><kbd>A</kbd>/<kbd>D</kbd> yoki <kbd>←</kbd>/<kbd>→</kbd> — rul<br><kbd>Space</kbd> — tormoz<br><kbd>X</kbd> — kuzovni ko'tarish (to'kish), <kbd>Z</kbd> — tushirish`,
  Ekskavator: `<h4>🚜 Ekskavator</h4><kbd>W</kbd>/<kbd>S</kbd> — yurish, <kbd>A</kbd>/<kbd>D</kbd> — burilish<br><kbd>←</kbd>/<kbd>→</kbd> — kabinani aylantirish<br><kbd>↑</kbd>/<kbd>↓</kbd> — strelani ko'tarish / tushirish<br><kbd>R</kbd>/<kbd>F</kbd> — dastani uzatish / tortish<br><kbd>Q</kbd> — cho'mich bilan olish, <kbd>E</kbd> — to'kish<br><kbd>Space</kbd> — beton quvurni zanjirga osish / qo'yish, <kbd>&lt;</kbd>/<kbd>&gt;</kbd> — quvurni burish<br><kbd>J</kbd> — tekislash yordamchisi: dastani tortsangiz, cho'mich uchi bir sathda yuradi<br><small>Strelani yerga bossangiz, mashinaning oldi ko'tariladi — botgan joydan chiqishda yordam beradi. To'la cho'mich yoki cho'mich orqasi bilan yerni tekislang. Og'ir yuk uzoq qulochda sekin ko'tariladi</small>`,
  Kran: `<h4>🏗️ Kran</h4><kbd>W</kbd>/<kbd>S</kbd>, <kbd>A</kbd>/<kbd>D</kbd> — haydash<br><kbd>←</kbd>/<kbd>→</kbd> — aylantirish, <kbd>↑</kbd>/<kbd>↓</kbd> — strela<br><kbd>E</kbd>/<kbd>Q</kbd> — strelani uzaytirish / qisqartirish<br><kbd>R</kbd>/<kbd>F</kbd> — trosni ko'tarish / tushirish<br><kbd>Space</kbd> — tosh yoki quvurni ilish / qo'yish, <kbd>&lt;</kbd>/<kbd>&gt;</kbd> — quvurni burish<br><kbd>X</kbd> — yuk himoyasini o'chirish / yoqish<br><small>Strela ishlatilganda tayanchlar avtomatik tushadi. Yuk qancha uzoqda bo'lsa, kran shuncha kam ko'taradi. Himoya o'chirilsa, ortiqcha yukda kran ag'dariladi</small>`,
  Buldozer: `<h4>🚧 Buldozer</h4><kbd>W</kbd>/<kbd>S</kbd> — yurish, <kbd>A</kbd>/<kbd>D</kbd> — burilish<br><kbd>↑</kbd>/<kbd>↓</kbd> — otvalni ko'tarish / tushirish<br><kbd>Q</kbd>/<kbd>E</kbd> — otvalni chapga / o'ngga burish (tuproq yonga oqadi)<br><kbd>R</kbd>/<kbd>F</kbd> — otvalni chapga / o'ngga qiyshaytirish (ariq ochish)<br><kbd>Z</kbd>/<kbd>X</kbd> — riperni tushirish / ko'tarish: loy va toshloq qatlamni yumshatadi<br>Otvalni tushirib oldinga yuring — tuproq surilib to'planadi<br>Daraxtga tirab yursangiz — yiqiladi, xarsanglarni surasiz<br><small>Qurilish maydonida nivelir nuqtalari: 🟢 me'yor, 🔴 kesing, 🔵 to'ldiring</small><br><kbd>P</kbd> — tekislash qozig'i (2 tasi = qiyalik), <kbd>J</kbd> — otvalni avtomatik ushlash`,
  Lesovoz: `<h4>🚚 Lesovoz</h4><kbd>W</kbd>/<kbd>S</kbd> — gaz / orqaga, <kbd>A</kbd>/<kbd>D</kbd> — rul, <kbd>Space</kbd> — tormoz<br><kbd>U</kbd> — lesopilkada xodalarni tushirish, <kbd>X</kbd> — yukni bog'lash / yechish<br><small>O'rmon xo'jaligida yog'och krani ortib beradi. Botqoqda yuklangan fura botib qolishi mumkin!</small>`,
  'Frontal yuklagich': `<h4>🪣 Frontal yuklagich</h4><kbd>W</kbd>/<kbd>S</kbd> — yurish, <kbd>A</kbd>/<kbd>D</kbd> — rul (sharnirli rama)<br><kbd>↑</kbd>/<kbd>↓</kbd> — strelani ko'tarish / tushirish<br><kbd>Q</kbd> — cho'michni bukish (olish), <kbd>E</kbd> — to'kish, <kbd>X</kbd> — silkitish<br><small>Cho'michni yerga tushirib uyumga haydang, kirgan sari strelani ozgina ko'taring. Loy yopishib qolsa, silkiting. Kamaz ustiga ko'tarib <kbd>E</kbd> bilan to'king</small>`,
  'Karyer samosvali': `<h4>⛏️ Karyer samosvali</h4><kbd>W</kbd>/<kbd>S</kbd> yoki <kbd>↑</kbd>/<kbd>↓</kbd> — gaz / orqaga<br><kbd>A</kbd>/<kbd>D</kbd> — rul, <kbd>Space</kbd> — tormoz<br><kbd>X</kbd> — kuzovni ko'tarish, <kbd>Z</kbd> — tushirish<br><small>36 t sig'im — eng katta yuk. Og'ir va sekin: yumshoq loyda botadi, avval buldozer bilan yo'l tekislang</small>`,
  Samosval: `<h4>🚚 Sharnirli samosval (6×6)</h4><kbd>W</kbd>/<kbd>S</kbd> yoki <kbd>↑</kbd>/<kbd>↓</kbd> — gaz / orqaga<br><kbd>A</kbd>/<kbd>D</kbd> — rul (rama o'rtasidan bukiladi), <kbd>Space</kbd> — tormoz<br><kbd>X</kbd> — kuzovni ko'tarish, <kbd>Z</kbd> — tushirish<br><small>22 t sig'im, olti g'ildirak — loy va qiyalikda Kamazdan yaxshi yuradi. Ekskavator yoki frontal yuklagich bilan orting</small>`,
  Traktor: `<h4>🌾 Traktor</h4><kbd>W</kbd>/<kbd>S</kbd> yoki <kbd>↑</kbd>/<kbd>↓</kbd> — gaz / orqaga<br><kbd>A</kbd>/<kbd>D</kbd> yoki <kbd>←</kbd>/<kbd>→</kbd> — rul, <kbd>Space</kbd> — tormoz<br><kbd>E</kbd> — asbobni ulash / uzish, <kbd>Z</kbd>/<kbd>X</kbd> — osmani tushirish / ko'tarish<br><kbd>U</kbd> — tirkamadagi poddonlarni do'konda tushirish<br><small>Dalani omoch bilan haydang, seyalka bilan eking, bug'doy pishgach o'rgich bilan yig'ing. Botib qolgan texnikani <kbd>K</kbd> — tros bilan torting</small>`,
  Avtopogruzchik: `<h4>📦 Avtopogruzchik</h4><kbd>W</kbd>/<kbd>S</kbd> — yurish, <kbd>A</kbd>/<kbd>D</kbd> — rul (orqa g'ildiraklar)<br><kbd>↑</kbd>/<kbd>↓</kbd> — vilkalarni ko'tarish / tushirish<br><kbd>Q</kbd>/<kbd>E</kbd> — machtani orqaga / oldinga egish<br><small>Vilkani poddon ostiga kiritib ko'taring, machtani orqaga eging va traktor tirkamasiga yoki Kamazga qo'ying. Machta tik bo'lsa, keskin tormozda yuk tushib ketadi</small>`,
  "Yog'och krani": `<h4>🦾 Yog'och krani</h4><kbd>W</kbd>/<kbd>S</kbd>, <kbd>A</kbd>/<kbd>D</kbd> — yurish<br><kbd>←</kbd>/<kbd>→</kbd> — aylantirish, <kbd>↑</kbd>/<kbd>↓</kbd> — strela<br><kbd>R</kbd>/<kbd>F</kbd> — dasta, <kbd>Q</kbd>/<kbd>E</kbd> — changakni burish<br><kbd>Space</kbd> — changakni yopish (ushlash) / ochish`
};
HELP['Karyer ekskavatori'] = HELP.Ekskavator.replace('🚜 Ekskavator', '⛰️ Karyer ekskavatori') + "<br><small>8 m³ cho'mich: bitta to'la cho'mich Kamazni to'ldiradi. Og'ir va sekin — kuzovga yondan yaqinlashing.</small>"; HELP['Mini ekskavator'] = HELP.Ekskavator.replace('🚜 Ekskavator', '🦎 Mini ekskavator') + "<br><small>Kichik va chaqqon: ariq, tor joylar uchun. Ishlaganda otvali yerga tushib tayanch bo'ladi.</small>";
function toggleHelp(on) { const h = $('help'), v = on ?? h.classList.contains('hide'); h.classList.toggle('hide', !v); $('helpBtn').innerHTML = v ? '✖ Yopish<kbd>H</kbd>' : '❔ Boshqaruv<kbd>H</kbd>'; }
$('helpBtn').onclick = () => toggleHelp();
const COMMON = `<br><br><kbd>1</kbd>…<kbd>9</kbd> / <kbd>Tab</kbd> — texnika · <kbd>K</kbd> — tros (tortish) · <kbd>N</kbd> — signal · <kbd>V</kbd> — kabina kamerasi · <kbd>C</kbd> — kamerani tiklash<br><kbd>G</kbd> — garaj · <kbd>T</kbd> — evakuator · <kbd>H</kbd> — yordam · <kbd>M</kbd> — ovoz · <kbd>B</kbd> — xarita · <kbd>L</kbd> — ishlar ro'yxati`;
/* Boshqaruv paneli: 'v' — tik rokker (▲/▼), 'h' — gorizontal rokker, 'b' — dumaloq tugma */
const PAD = {
  Katok: [['b', '📳', 'Titratish', '!vib', 'X', 'gold'], ['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Kamaz: [['v', 'Kuzov', 'KeyX', 'KeyZ', 'X', 'Z'], ['b', '🔒', 'Blok', '!lock', 'O'], ['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Ekskavator: [['b', '📐', 'Avto', '!grade', 'J'], ['h', 'Burish', 'ArrowLeft', 'ArrowRight', '←', '→'], ['v', 'Strela', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['v', 'Dasta', 'KeyR', 'KeyF', 'R', 'F'], ['h', "Cho'mich", 'KeyQ', 'KeyE', 'Q', 'E', 'Olish', "To'kish"], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Kran: [['h', 'Burish', 'ArrowLeft', 'ArrowRight', '←', '→'], ['v', 'Strela', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['v', 'Tros', 'KeyR', 'KeyF', 'R', 'F'], ['v', 'Uzunlik', 'KeyE', 'KeyQ', 'E', 'Q'], ['b', '🪝', 'Ilgak', '!hook', 'Space', 'gold'], ['b', '🛡', 'Himoya', '!ohm', 'X'], ['b', '⛓', 'Tortish', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Buldozer: [['v', 'Riper', 'KeyX', 'KeyZ', 'X', 'Z'], ['h', 'Burish', 'KeyQ', 'KeyE', 'Q', 'E'], ['h', 'Qiyalik', 'KeyR', 'KeyF', 'R', 'F'], ['v', 'Otval', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['b', '📐', 'Avto', '!grade', 'J', 'gold'], ['b', '📍', 'Qoziq', '!peg', 'P'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K', 'gold'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Lesovoz: [['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '🪵', 'Tushirish', '!unload', 'U', 'gold'], ['b', '🔗', "Bog'lash", '!strap', 'X'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  'Frontal yuklagich': [['v', 'Strela', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['h', "Cho'mich", 'KeyQ', 'KeyE', 'Q', 'E', 'Olish', "To'kish"], ['b', '〰️', 'Silkitish', 'KeyX', 'X'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  'Karyer samosvali': [['v', 'Kuzov', 'KeyX', 'KeyZ', 'X', 'Z'], ['b', '🔒', 'Blok', '!lock', 'O'], ['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Samosval: [['v', 'Kuzov', 'KeyX', 'KeyZ', 'X', 'Z'], ['b', '🔒', 'Blok', '!lock', 'O'], ['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Traktor: [['v', 'Osma', 'KeyX', 'KeyZ', 'X', 'Z'], ['b', '🔗', 'Ulash', '!imp', 'E', 'gold'], ['b', '📦', 'Tushirish', '!unload', 'U'], ['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Avtopogruzchik: [['v', 'Vilka', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['h', 'Machta', 'KeyQ', 'KeyE', 'Q', 'E', 'Orqaga', 'Oldinga'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  "Yog'och krani": [['h', 'Burish', 'ArrowLeft', 'ArrowRight', '←', '→'], ['v', 'Strela', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['v', 'Dasta', 'KeyR', 'KeyF', 'R', 'F'], ['h', 'Rotator', 'KeyQ', 'KeyE', 'Q', 'E'], ['b', '✊', 'Changak', '!grip', 'Space', 'gold'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']]
};
PAD['Karyer ekskavatori'] = PAD['Mini ekskavator'] = PAD.Ekskavator;
const ACT = { '!grade': () => gradeToggle(), '!peg': () => pegPlant(), '!vib': () => vibToggle(), '!lock': () => lockToggle(), '!horn': () => horn(), '!hook': () => hookToggle(), '!cam': () => toggleCam(), '!tow': () => towToggle(), '!unload': () => active === tractor ? farm.unload() : timber.unload(), '!strap': () => timber.strap(), '!ohm': () => ohmToggle(), '!imp': () => farm.toggle(), '!grip': () => timber.grip() };
function holdBtn(b, code) {
  const down = e => { e.preventDefault(); b.classList.add('act'); navigator.vibrate?.(8); if (ACT[code]) ACT[code](); else keys[code] = true; };
  const up = e => { if (!b.classList.contains('act')) return; e.preventDefault(); b.classList.remove('act'); if (!ACT[code]) keys[code] = false; if (code === 'Space' && (active === kamaz || active === fura || isHauler(active))) airBrake(); };
  b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  b.addEventListener('contextmenu', e => e.preventDefault());
}
function buildTouch() {
  const w = $('pad'); w.innerHTML = '';
  const rocks = document.createElement('div'); rocks.className = 'rocks';
  const acts = document.createElement('div'); acts.className = 'acts';
  for (const c of PAD[active.name]) {
    if (c[0] === 'b') {
      const [, ic, label, code, key, cls] = c, b = document.createElement('button');
      b.className = 'ab' + (cls ? ' ' + cls : ''); b.innerHTML = `<span class="i">${ic}</span><span class="l">${label}</span><kbd>${key}</kbd>`;
      holdBtn(b, code); acts.appendChild(b); continue;
    }
    const [t, label, c1, c2, k1, k2, s1, s2] = c, box = document.createElement('div'); box.className = 'rk ' + t;
    const mk = (code, sym, key, sub) => { const b = document.createElement('button'); b.innerHTML = `<span class="i">${sym}</span>${sub ? `<span class="s">${sub}</span>` : ''}<kbd>${key}</kbd>`; holdBtn(b, code); return b; };
    const lb = document.createElement('div'); lb.className = 'lb'; lb.textContent = label;
    if (t === 'v') box.append(mk(c1, '▲', k1, s1), lb, mk(c2, '▼', k2, s2));
    else { box.append(lb); const row = document.createElement('div'); row.className = 'row'; row.append(mk(c1, label === 'Burish' || label === 'Rotator' ? '⟲' : '◀', k1, s1), mk(c2, label === 'Burish' || label === 'Rotator' ? '⟳' : '▶', k2, s2)); box.append(row); }
    rocks.appendChild(box);
  }
  w.append(acts, rocks);
}
function setActive(i) {
  const v = vehicles[i]; if (!v) return;
  for (const k in keys) keys[k] = false;
  active = v; cam.yawOff = 0; cam.lookYaw = 0;
  document.querySelectorAll('.vbtn[data-v]').forEach(b => b.classList.toggle('on', +b.dataset.v === i));
  $('help').innerHTML = HELP[v.name] + COMMON; buildTouch();
  toast(`${v.icon} ${v.name}`, '#ffc94d', 'switch', 0.3);
}
document.querySelectorAll('.vbtn[data-v]').forEach(b => b.onclick = () => setActive(+b.dataset.v));
{
  const j = $('joy'), knob = $('knob'); let id = null;
  const move = e => {
    const r = j.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    joy.x = Math.abs(dx) > 0.12 ? dx : 0; joy.y = Math.abs(dy) > 0.12 ? -dy : 0; knob.style.transform = `translate(${dx * 45}px, ${dy * 45}px)`;
  };
  j.addEventListener('pointerdown', e => { id = e.pointerId; j.setPointerCapture(id); move(e); });
  j.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  const end = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
}
const mini = $('mini'), mctx = mini.getContext('2d'), miniBg = document.createElement('canvas'); miniBg.width = 480; miniBg.height = 240;
{
  const c = miniBg.getContext('2d'), S = 0.8, X = x => (x + 300) * S, Z = z => (z + 150) * S;
  // xarita haqiqiy yerdan chiziladi: o't, tuproq, asfalt, suv, qiyalik soyasi
  const im = c.createImageData(480, 240), d = im.data;
  for (let j = 0, o = 0; j < 240; j++) for (let i = 0; i < 480; i++, o += 4) {
    const x = i / S - 300, z = j / S - 150, k = land.idx(x, z), s = (Math.round(z + HZ) * (HX * 2 + 1) + Math.round(x + HX)) * 8, a = land.sp, sh = clamp(1 + (land.height(x - 2, z - 2) - land.height(x + 2, z + 2)) * 0.16, 0.55, 1.4);
    let r = 92, g = 116, b = 56; const mix = (w, R, G0, B) => { r += (R - r) * w; g += (G0 - g) * w; b += (B - b) * w; };
    mix(a[s] / 255, 168, 138, 98); mix(a[s + 1] / 255, 84, 74, 52); mix(a[s + 2] / 255 * 0.8, 128, 120, 108); mix(a[s + 3] / 255, 160, 150, 132); mix(a[s + 4] / 255, 176, 176, 172);
    if (x > 84 && x < 172 && land.H[k] < -2.34) mix(0.8, 52, 84, 92); if (land.K[k]) { r = 74; g = 76; b = 80; }
    d[o] = r * sh; d[o + 1] = g * sh; d[o + 2] = b * sh; d[o + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  c.fillStyle = '#7a4a3a'; for (const b of buildingCols) if (b.r > 0.9) { c.beginPath(); c.arc(X(b.x), Z(b.z), Math.max(1.2, b.r * S), 0, 7); c.fill(); }
  c.strokeStyle = '#ffcc00'; c.lineWidth = 2.5; c.beginPath(); c.arc(X(DEPOT.x), Z(DEPOT.z), DEPOT.r * S, 0, 7); c.stroke();
  c.strokeStyle = '#ff9800'; c.lineWidth = 2; c.strokeRect(X(SITE.x - SITE.w / 2), Z(SITE.z - SITE.w / 2), SITE.w * S, SITE.w * S); c.strokeStyle = '#c5e1a5'; c.strokeRect(X(DALA.x - DALA.w / 2), Z(DALA.z - DALA.d / 2), DALA.w * S, DALA.d * S);
  c.textAlign = 'center'; const tx = (t, x, z, col = '#fff', f = 14) => { c.font = `bold ${f}px system-ui`; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.65)'; c.strokeText(t, X(x), Z(z)); c.fillStyle = col; c.fillText(t, X(x), Z(z)); };
  tx('KARYER', -240, -84, '#ffe0b2'); tx('OMBOR', DEPOT.x - 4, DEPOT.z + 38, '#fff59d'); tx('QURILISH', SITE.x, SITE.z + 4, '#ffe0b2', 13); tx('DALA', DALA.x, DALA.z + 4, '#f1f8e9', 13); c.strokeStyle = '#ffe082'; c.strokeRect(X(FARM.x - FARM.w / 2), Z(FARM.z - FARM.d / 2), FARM.w * S, FARM.d * S); tx('FERMA', FARM.x, FARM.z + 4, '#ffe082', 13); tx("DO'KON", MARKET.x, MARKET.z + 3, '#90caf9', 10); tx('SHAHARCHA', -10, 128, '#bbdefb', 15); tx("O'RMON", LOG.x, LOG.z + 32, '#d8f5c0', 13); tx('LESOPILKA', SAW.x, SAW.z - 22, '#ffe0b2', 12);
}
function drawMini() {
  const S = 0.8, X = x => (x + 300) * S, Z = z => (z + 150) * S;
  mctx.drawImage(miniBg, 0, 0); mctx.fillStyle = '#bbb';
  for (const j of JOBS) { const ok = state.roads[j.id], on = state.task === j.id; mctx.strokeStyle = ok ? '#d9cba8' : on ? (Math.floor(time * 3) % 2 ? '#fff' : '#ff5252') : '#ff5252'; mctx.lineWidth = ok ? 4 : 4.5;
    if (j.lot) { if (!ok) mctx.strokeRect(X(j.x - j.W / 2), Z(j.z - j.D / 2), j.W * S, j.D * S); } else { mctx.setLineDash(ok ? [] : [6, 4]); mctx.beginPath(); j.P.forEach(([x, z], i) => i ? mctx.lineTo(X(x), Z(z)) : mctx.moveTo(X(x), Z(z))); if (!(ok && j.slide)) mctx.stroke(); mctx.setLineDash([]); } }
  if (site.job) { const j = site.job; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2;
    if (j.path) { mctx.lineWidth = 3; mctx.beginPath(); j.path.forEach(([x, z], i) => i ? mctx.lineTo(X(x), Z(z)) : mctx.moveTo(X(x), Z(z))); mctx.stroke(); }
    else mctx.strokeRect(X(j.x - j.w / 2), Z(j.z - j.d / 2), j.w * S, j.d * S); }
  for (const b of blocks) if (b.state === 'ground' && !b.delivered) { const p = b.mesh.position; mctx.fillRect(X(p.x) - 2, Z(p.z) - 2, 4, 4); }
  mctx.strokeStyle = '#4f9cff'; mctx.lineWidth = 3; mctx.beginPath(); mctx.moveTo(X(fura.x), Z(fura.z)); mctx.lineTo(X(fura.R.x), Z(fura.R.z)); mctx.stroke();
  for (const v of vehicles) {
    const on = v === active; mctx.save(); mctx.translate(X(v.x), Z(v.z)); mctx.rotate(-v.yaw);
    mctx.fillStyle = v === kamaz ? '#ff7a2a' : v.isExc ? '#ffd000' : v === crane ? '#ffe680' : v === dozer ? '#f5b800' : v === fura ? '#4f9cff' : '#5fd17a'; mctx.strokeStyle = on ? '#fff' : '#000'; mctx.lineWidth = on ? 3 : 1.5;
    mctx.beginPath(); mctx.moveTo(0, 9); mctx.lineTo(6, -6); mctx.lineTo(-6, -6); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
  }
}
function updateHUD() {
  $('money').textContent = `💰 ${fmt(state.money)} so'm`;
  const n = need(state.lvl);
  let mh = `Buyurtma <b>${state.lvl}</b>: qum <b>${state.gotSand.toFixed(1)}</b>/${n.sand} t · tosh <b>${state.gotStones}</b>/${n.stones} · xoda <b>${state.gotLogs}</b>/${n.logs}`;
  if (trip) mh += ` · 🚛 reys <b>${mmss(time - trip.t0)}</b>`;
  if (rush) mh += ` · <span class="rush${rush.left < 60 ? ' hot' : ''}">⚡ ${rush.kind === 'sand' ? rush.got.toFixed(1) + '/' + rush.amt + ' t' : rush.got + '/' + rush.amt + (rush.kind === 'log' ? ' xoda' : ' tosh')} ${mmss(rush.left)}</span>`;
  $('mission').innerHTML = PLACE ? goals.head() : mh;
  { const h = state.hour ?? 9, hh = Math.floor(h), mm = Math.floor((h - hh) * 6) * 10, nt = h < 5.5 || h > 19.5;
    $('clock').textContent = `${nt ? '🌙' : h < 7.5 || h > 17.5 ? '🌇' : '☀️'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    if (nt !== G.wasNight) { if (G.wasNight !== undefined) toast(nt ? "🌙 Tun tushdi — faralar yoqildi, ehtiyot bo'ling" : '🌅 Tong otdi!', '#cfe3ff'); G.wasNight = nt; } }
  const v = active; $('vname').textContent = `${v.icon} ${v.name}`;
  let html = `Tezlik: <b>${Math.abs((v.spd !== undefined && v.beltMats ? v.spd : v.vf) * 3.6).toFixed(0)}</b> km/soat<br>`, status = '';
  if (isHauler(v)) {
    const load = v.loadT(), cap = v.cap();
    html += `Yoqilg'i: ${v.fuel.toFixed(0)} L<div class="bar"><i style="width:${v.fuel}%;background:#4fc3f7"></i></div>`;
    html += `Yuk: <b>${load.toFixed(1)}</b> / ${cap} t ${MAT_NAME[v.mat ?? 1]}<div class="bar"><i style="width:${Math.min(100, load / cap * 100)}%;background:#ffb74d"></i></div>`;
    if (v.bedA > 0.05) html += `Kuzov: ${(v.bedA * 100).toFixed(0)}%<br>`;
    if (v.lock) html += '🔒 Blokirovka yoqilgan<br>'; if (v.wslip > 0.2) status = "G'ildiraklar sirpanyapti" + (v.lock ? '' : ' — O: blokirovka');
    if (v.fuel <= 0) status = "Yoqilg'i tugadi! T — evakuator";
  } else if (v === kamaz) {
    const load = kamaz.loadT(), cap = kamaz.cap();
    html += `Yoqilg'i: ${kamaz.fuel.toFixed(0)} L<div class="bar"><i style="width:${kamaz.fuel}%;background:#4fc3f7"></i></div>`;
    html += `Yuk: <b>${load.toFixed(1)}</b> / ${cap} t (${MAT_NAME[kamaz.mat ?? 1]} ${kamaz.sand.toFixed(1)} t, tosh ${kamaz.stones().length})<div class="bar"><i style="width:${Math.min(100, load / cap * 100)}%;background:${load > cap ? '#ef5350' : '#ffb74d'}"></i></div>`;
    if (kamaz.bedA > 0.05) html += `Kuzov: ${(kamaz.bedA / 0.9 * 100).toFixed(0)}%<br>`;
    if (kamaz.fuel <= 0) status = "Yoqilg'i tugadi! T — evakuator"; else if (kamaz.fuel < 15) status = "Yoqilg'i kam! Karyer yoki omborda to'xtang";
    if (v.lock) html += '🔒 Blokirovka yoqilgan<br>'; if (v.wslip > 0.2) status = "G'ildiraklar sirpanyapti" + (v.lock ? '' : ' — O: blokirovka');
    if (load > cap) status = 'Ortiqcha yuk! Botqoqda botib qolish xavfi';
  } else if (v.isExc) {
    const D = densOf(v.mat); html += `Cho'mich: <b>${(v.load * D).toFixed(v.S < 1 ? 2 : 1)}</b> / ${(v.cap * D).toFixed(v.S < 1 ? 2 : 1)} t<div class="bar"><i style="width:${v.load / v.cap * 100}%;background:#ffd000"></i></div>`;
    if (v.stoneIn) html += `Cho'michda tosh: <b>${v.stoneIn.mass.toFixed(1)} t</b><br>`; if (v.pressing) html += '🔧 Strelaga tayanib turibdi<br>';
    html += `Kamazda: ${kamaz.sand.toFixed(1)} t qum · Uyum: ${(quarryF.volume() / QUARRY_VOL0 * 100).toFixed(0)}%`;
  } else if (v === roller) {
    const pc = Math.round(80 + 20 * roller.dens), ok = roller.dens >= 150 / 255;
    html += `Titratish: <b>${roller.vib ? '📳 yoqilgan' : "o'chiq"}</b><br>Baraban ostida zichlik: <b>${pc}%</b> ${ok ? "<b style='color:#7ee081'>yetarli</b>" : '(92% kerak)'}<div class="bar"><i style="width:${Math.min(100, roller.dens * 170)}%;background:${ok ? '#34c759' : '#ffb74d'}"></i></div>`;
    if (roller.wet > 0.75) status = 'Yer juda ho\'l — zichlanmaydi';
  } else if (v === dozer) {
    html += `Otval: <b>${dozer.bladeH < 0 ? (land.snowAt(v.x + Math.sin(v.yaw) * 3, v.z + Math.cos(v.yaw) * 3) > 0.05 ? 'qorni surmoqda' : 'tuproqni kesmoqda') : dozer.bladeH > 0.7 ? "ko'tarilgan" : 'ish holatida'}</b> (${(dozer.bladeH * 100).toFixed(0)} sm)<div class="bar"><i style="width:${(dozer.bladeH + 0.32) / 1.37 * 100}%;background:#f5b800"></i></div>`;
    if (dozer.ang || dozer.tilt) html += `Burilish: <b>${Math.abs(dozer.ang * 57.3).toFixed(0)}°</b>${dozer.ang > 0 ? ' chapga' : dozer.ang < 0 ? " o'ngga" : ''} · Qiyalik: <b>${(-dozer.tilt * 57.3).toFixed(0)}°</b><br>`;
    if (dozer.rip > 0.05) html += `Riper: <b>${dozer.rip > 0.55 ? `yerda, ${((dozer.rip - 0.52) * 100).toFixed(0)} sm` : 'tushyapti'}</b><br>`;
    if (dozer.slip > 0.3) status = "Gusenitsa sirpanyapti — otvalni biroz ko'taring";
    html += dozer.auto ? `📐 Avto-tekislash: <b>${dozer.gradeText()}</b><br>` : dozer.pegs.length ? `📍 Qoziq: ${dozer.pegs.length}/2 · J — avto<br>` : '';
    { const pc = Math.min(100, dozer.load / 6 * 100); html += `Otval oldida: <b>${dozer.load.toFixed(1)} m³</b>${pc >= 100 ? " — <b style='color:#ef5350'>to'la!</b>" : ''}<div class="bar"><i style="width:${pc}%;background:${pc >= 100 ? '#ef5350' : '#ffb74d'}"></i></div>`; }
  } else if (v === fura) {
    html += `Xodalar: <b>${fura.nLogs}</b> / ${fura.cap()} (${(fura.nLogs * LOG_T).toFixed(1)} t)<div class="bar"><i style="width:${fura.nLogs / fura.cap() * 100}%;background:#8d6e63"></i></div>`;
    if (fura.strap) html += "🔗 Yuk bog'langan<br>"; if (ftrip) html += `🚚 Reys: <b>${mmss(time - ftrip.t0)}</b><br>`;
    html += timber.unloading ? '🪵 Tushirilmoqda...' : fura.nLogs ? "Lesopilkaga eltib, jigarrang doirada <b>U</b>" : "O'rmon xo'jaligida yog'och kranini kuting";
  } else if (v === loader) {
    html += `Changak: <b>${loader.closed ? '✊ yopiq' : '🖐 ochiq'}</b> · ushlangan: <b>${loader.held}</b> ta xoda<br>Lesovozda: ${fura.nLogs}/${fura.cap()} · Uyumda: ${timber.logs.filter(o => o.state === 'ground' && !o.sold).length}`;
  } else if (v === wl) {
    html += `Cho'mich: <b>${(wl.load * densOf(wl.mat)).toFixed(1)}</b> / ${(wl.cap * densOf(wl.mat)).toFixed(1)} t<div class="bar"><i style="width:${wl.load / wl.cap * 100}%;background:#ffd000"></i></div>Strela: ${wl.lift > 0.5 ? "yuqorida" : wl.lift < -0.3 ? 'pastda' : "o'rtada"} · Kamazda: ${kamaz.sand.toFixed(1)} t`;
  } else if (v === tractor) {
{ const q = tractor.imp; html += `Asbob: <b>${q ? q.name : "yo'q"}</b>${q && !q.trl ? ` · osma: <b>${tractor.lift < 0.12 ? 'ishda' : tractor.lift > 0.8 ? "ko'tarilgan" : "o'rtada"}</b>` : ''}${q && q.trl ? ` · poddon: <b>${farm.onTrl.filter(Boolean).length}</b>/8 (${(tractor.extraT - 1.6).toFixed(1)} t)` : ''}<br>`; if (!q) html += `<small>Orqangiz bilan asbobga yaqinlashib <b>E</b> bosing</small>`; }
  } else if (v === fork) {
    html += `Vilka: <b>${fork.forkH.toFixed(1)} m</b><div class="bar"><i style="width:${fork.forkH / 3.6 * 100}%;background:#ffb74d"></i></div>Yuk: <b>${fork.held ? fork.held.pal ? `${fork.held.pal.ic} ${fork.held.pal.n}` : '🪨 tosh blok' : "bo'sh"}</b> · machta: <b>${fork.mt > 0.03 ? 'orqaga' : fork.mt < -0.02 ? 'oldinga' : 'tik'}</b><br>Tirkamada: ${farm.onTrl.filter(Boolean).length}/8 · Kamazda: ${kamaz.stones().length}`;
  } else {
    const R = crane.radius(), cap = crane.capAt(R), qt = crane.held ? crane.held.t ?? STONE_T : 0, pc = Math.min(100, qt / cap * 100); if (crane.tipped) status = "Kran ag'darilgan! T — evakuator"; else if (crane.byp) status = "Yuk himoyasi o'chiq!";
    html += `Ilgak: <b>${crane.held ? crane.held.pal ? crane.held.pal.n : crane.held.pipe ? 'quvur' : '🪨 tosh' : "bo'sh"}</b> · radius <b>${R.toFixed(1)} m</b><br>Yuk: <b>${qt.toFixed(1)}</b> / ${cap.toFixed(1)} t<div class="bar"><i style="width:${pc}%;background:${pc > 98 ? '#ef5350' : pc > 80 ? '#ffb74d' : '#34c759'}"></i></div>Tros: ${crane.cable.toFixed(1)} m · strela: ${(9 + crane.ext).toFixed(1)} m<br>Tayanchlar: ${crane.out > 0.95 ? '✅ tushirilgan' : crane.out > 0.02 ? '⏳ ...' : "yig'ilgan"}`;
  }
  if (tow) html += `<br>⛓ Tros: ${tow.a.icon} → ${tow.b.icon} ${tow.b.name}`;
  if (v.sink > 0.85) status = 'Botib qoldi! Boshqa texnika bilan torting (K — tros) yoki itaring, yoki T — evakuator';
  else if (v.sink > 0.4) status = 'Botib ketyapti! Tezlikni oshiring!';
  if (!status && surface(v.x, v.z).rain > 0.3) status = "🌧️ Yo'l sirpanchiq — ehtiyot bo'ling";
  if (PLACE) { const gh = goals.hud(v, Math.atan2(cam.t.x - camera.position.x, cam.t.z - camera.position.z)); if (gh) html += `<div style="margin-top:5px">${gh}</div>`; $('vinfo').innerHTML = html; $('status').textContent = status; return; }
  const rh = roads.hud(v, Math.atan2(cam.t.x - camera.position.x, cam.t.z - camera.position.z)); if (rh) html += `<div style="margin-top:5px">${rh}</div>`;
  const sh = site.hud(v); if (sh) html += `<div style="margin-top:5px">${sh}</div>`;
  const fh = farm.hud(v); if (fh) html += `<div style="margin-top:5px">${fh}</div>`;
  const wh = SnowJob.hud(v, cam.yaw); const ph = PipeJob.hud(v, cam.yaw); if (ph) html += `<div style="margin-top:5px">${ph}</div>`; if (wh) html += `<div style="margin-top:5px">${wh}</div>`;
  const ch = crusher.hud(v); if (ch) html += `<div style="margin-top:5px">${ch}</div>`;
  $('vinfo').innerHTML = html; $('status').textContent = status;
  $('mini').style.top = document.body.classList.contains('touch') ? ($('stats').getBoundingClientRect().bottom + 6) + 'px' : '';
}

/* ---------------- Garaj va sozlamalar ---------------- */
const UPS = [
  { k: 'motor', ic: '⚙️', name: 'Motor', d: "Ko'proq quvvat: tepalik va og'ir yukda tezroq", cost: [40000, 90000, 160000] },
  { k: 'tire', ic: '🛞', name: 'Shinalar', d: "Botqoq va yomg'irda yaxshiroq ilashish", cost: [35000, 80000, 150000] },
  { k: 'body', ic: '📦', name: 'Kuzov', d: "+4 tonna sig'im, balandroq bortlar", cost: [50000, 110000, 190000] },
  { k: 'trl', ic: '🪵', name: 'Lesovoz tirkamasi', d: "+5 xoda sig'imi (4-qavat, baland ustunlar)", cost: [75000] }
];
/* ---------------- Yutuqlar ---------------- */
const ACH = [
  { id: 'sand1', ic: '🏖️', n: 'Birinchi qum', d: 'Omborga qum yetkazing', ok: () => state.totalSand >= 1, r: 5000 },
  { id: 'sand100', ic: '⛰️', n: 'Qum qiroli', d: '100 t qum yetkazing', ok: () => state.totalSand >= 100, r: 40000 },
  { id: 'stone10', ic: '🪨', n: 'Tosh ustasi', d: '10 ta tosh yetkazing', ok: () => state.totalStones >= 10, r: 30000 },
  { id: 'log1', ic: '🪵', n: "Birinchi xoda", d: 'Lesopilkaga xoda yetkazing', ok: () => (state.totalLogs || 0) >= 1, r: 5000 },
  { id: 'log15', ic: '🚚', n: "To'la fura", d: "Jami 15 ta xoda sotish", ok: () => (state.totalLogs || 0) >= 15, r: 25000 },
  { id: 'log100', ic: '🌲', n: "O'rmonchi", d: '100 ta xoda sotish', ok: () => (state.totalLogs || 0) >= 100, r: 90000 },
  { id: 'push20', ic: '🚧', n: 'Buldozerchi', d: "Omborda 20 t qum to'dalash", ok: () => (state.pushedT || 0) >= 20, r: 20000 },
  { id: 'tow1', ic: '🛟', n: 'Qutqaruvchi', d: 'Botib qolgan texnikani tros bilan chiqaring', ok: () => (state.tows || 0) >= 1, r: 15000 },
  { id: 'trip10', ic: '🏁', n: 'Tajribali haydovchi', d: '10 ta Kamaz reysi', ok: () => (state.trips || 0) >= 10, r: 40000 },
  { id: 'star30', ic: '⭐', n: 'Yulduzlar yig\'uvchi', d: "30 ta yulduz to'plang", ok: () => (state.stars || 0) >= 30, r: 50000 },
  { id: 'lvl5', ic: '🏆', n: 'Bosh pudratchi', d: '5-darajaga chiqing', ok: () => state.lvl >= 5, r: 100000 },
  { id: 'site1', ic: '📐', n: 'Quruvchi', d: 'Qurilish maydonida birinchi buyurtma', ok: () => (state.siteDone || 0) >= 1, r: 15000 },
  { id: 'site10', ic: '🛣️', n: "Yo'l ustasi", d: '10 ta qurilish buyurtmasi', ok: () => (state.siteDone || 0) >= 10, r: 80000 },
  { id: 'crush5', ic: '⚙️', n: "Shag'al ustasi", d: '5 ta xarsangni maydalagichda maydalang', ok: () => (state.crushed || 0) >= 5, r: 25000 },
  { id: 'tree10', ic: '🌲', n: "Yo'l ochuvchi", d: 'Buldozer bilan 10 ta daraxt yiqiting', ok: () => (state.trees || 0) >= 10, r: 20000 },
  { id: 'road1', ic: '🛣️', n: "Yo'l ochildi", d: "Birinchi yopiq yo'lni oching", ok: () => (state.roadDone || 0) >= 1, r: 20000 },
  { id: 'road7', ic: '🏘️', n: 'Shahar quruvchisi', d: "Barcha yo'l va uchastkalarni tayyorlang", ok: () => JOBS.every(j => state.roads[j.id]), r: 150000 },
  { id: 'farm1', ic: '🌾', n: 'Dehqon', d: "Birinchi hosilni yig'ing", ok: () => (state.farm?.n || 0) >= 1, r: 40000 },
  { id: 'pal10', ic: '📦', n: 'Omborchi', d: "Do'konga 10 ta poddon eltib bering", ok: () => (state.pals || 0) >= 10, r: 40000 },
  { id: 'mln', ic: '💰', n: 'Millioner', d: "1 000 000 so'm to'plang", ok: () => state.money >= 1e6, r: 0 }
];
function achLogic() {
  for (const a of ACH) if (!state.ach[a.id] && a.ok()) {
    state.ach[a.id] = 1; state.money += a.r;
    showCard(`<h3>🏅 Yutuq: ${a.ic} ${a.n}</h3><div>${a.d}</div>${a.r ? `<div class="tot">+${fmt(a.r)} so'm</div>` : ''}`, 5); chime(); save(); return;
  }
}
function openGarage() {
  const w = $('ups'); w.innerHTML = `<div style="margin:0 0 10px;font-size:14px;opacity:.9">🚛 Reyslar: <b>${state.trips || 0}</b> · ⭐ <b>${state.stars || 0}</b> · 🏆 Rekord: <b>${state.best ? mmss(state.best) : '—'}</b> · Qum: <b>${(state.totalSand || 0).toFixed(0)} t</b> · Tosh: <b>${state.totalStones || 0}</b></div>`;
  for (const u of UPS) {
    const lv = state.up[u.k], max = lv >= u.cost.length, cost = u.cost[lv];
    const row = document.createElement('div'); row.className = 'up';
    row.innerHTML = `<div class="ic">${u.ic}</div><div class="t"><b>${u.name} <span class="dots">${'●'.repeat(lv)}${'○'.repeat(u.cost.length - lv)}</span></b><span>${u.d}</span></div>`;
    const b = document.createElement('button'); b.textContent = max ? 'Maksimal' : `${fmt(cost)} so'm`; b.disabled = max || state.money < cost;
    b.onclick = () => { state.money -= cost; state.up[u.k]++; save(); toast(`${u.ic} ${u.name} yaxshilandi!`, '#7ee081'); openGarage(); };
    row.appendChild(b); w.appendChild(row);
  }
  const got = ACH.filter(a => state.ach[a.id]).length;
  w.insertAdjacentHTML('beforeend', `<h3 style="margin:14px 0 8px">🏅 Yutuqlar ${got}/${ACH.length}</h3><div class="achs">${ACH.map(a => `<div class="ach${state.ach[a.id] ? ' on' : ''}" title="${a.d}"><span>${a.ic}</span><b>${a.n}</b><small>${a.d}${a.r ? ` · ${fmt(a.r)} so'm` : ''}</small></div>`).join('')}</div>`);
  document.querySelectorAll('#qsel button').forEach(b => b.classList.toggle('on', b.dataset.q === QUALITY));
  $('garage').classList.remove('hide');
}
$('garBtn').onclick = openGarage; $('garClose').onclick = () => $('garage').classList.add('hide');
function dayBtnTxt() { $('dayBtn').textContent = state.dayCycle === false ? "🌗 Kun va tun almashinuvi: o'chirilgan (doim kunduz)" : '🌗 Kun va tun almashinuvi: yoqilgan'; }
$('dayBtn').onclick = () => { state.dayCycle = state.dayCycle === false; if (state.dayCycle) state.hour = 9; dayBtnTxt(); save(); }; dayBtnTxt();
document.querySelectorAll('#qsel button').forEach(b => b.onclick = () => { if (b.dataset.q !== QUALITY) { save(); setQuality(b.dataset.q); } });
$('resetGame').onclick = () => { if (confirm("Barcha natijalar o'chiriladi. Davom etasizmi?")) { G.noSave = true; localStorage.removeItem(SAVE_KEY); idbSet(LAND_KEY, null).then(() => location.reload()); } };
function toggleMap(on) {
  const m = $('mini'), v = on ?? m.classList.contains('off'); m.classList.toggle('off', !v); $('mapBtn').classList.toggle('on', v);
  try { localStorage.setItem('yuk3d_map', v ? '1' : '0'); } catch (e) {}
}
$('mapBtn').onclick = () => toggleMap();
function openJobs() {
  if (PLACE) { const w = $('joblist'); $('jobs').querySelector('h2').textContent = `📋 ${PLACE.n} — vazifalar`; w.innerHTML = goals.listHtml(); if (BRIDGES.length) { const h = BRIDGES[0].hurt; w.insertAdjacentHTML('beforeend', `<div class="up job"><div class="ic">🌉</div><div class="t"><b>Ko'prikni tiklash</b><span>${h ? "Singan ko'prik yangidan yig'iladi. Ustida va tagida texnika bo'lmasin." : "Ko'prik butun. Buzilsa, shu yerdan tiklaysiz."}</span></div><button id="brFix" ${h ? '' : 'disabled'}>Tiklash</button></div>`); $('brFix').onclick = () => { const b = BRIDGES[0].b; if (vehicles.some(v => Math.abs(v.x - b.x) < b.w / 2 + 2 && Math.abs(v.z - b.z) < b.L / 2 - 1)) { toast("Avval texnikani ko'prik ostidan chiqaring", '#ffb74d'); return; } BRIDGES[0].repair(); toast("🌉 Ko'prik tiklandi", '#7ee081'); $('jobs').classList.add('hide'); }; } w.querySelectorAll('button[data-job]').forEach(b => b.onclick = () => { if (b.dataset.job !== 'reset') { goals.select(+b.dataset.job); $('jobs').classList.add('hide'); return; } if (!b.dataset.y) { b.dataset.y = 1; b.textContent = 'Ha, qaytarish'; return; } G.noSave = true; localStorage.removeItem(SAVE_KEY); idbSet(LAND_KEY, null).then(() => location.reload()); }); $('jobs').classList.remove('hide'); return; }
  const w = $('joblist'); w.innerHTML = roads.listHtml();
  w.querySelectorAll('button[data-job]').forEach(b => b.onclick = () => { roads.select(b.dataset.job); $('jobs').classList.add('hide'); });
  { const [t, p, k] = farm.text(); w.insertAdjacentHTML('beforeend', `<div class="up job"><div class="ic">🚜</div><div class="t"><b>Ferma: ${t.slice(t.indexOf(' ') + 1)}</b><span>Tayyor: ${p}%${k ? ` · traktorga ${k} ulang` : ''} · poddonlarni do'konga eltish: ${state.pals || 0} ta</span></div></div>`); }
  w.insertAdjacentHTML('beforeend', `<div class="up job${SnowJob.on ? ' on' : ''}"><div class="ic">❄️</div><div class="t"><b>Qor tozalash: ${SnowJob.z.n}</b><span>${SnowJob.on ? `Tozalandi: ${SnowJob.pct}%` : SnowJob.avail() ? "Yo'lni qordan oching · 45 000 so'm" : "Qishda ochiladi: Sozlamalar → Fasl → Qish"}</span></div><button id="snowGo" ${SnowJob.avail() && !SnowJob.on ? '' : 'disabled'}>Boshlash</button></div>`); $('snowGo').onclick = () => { SnowJob.start(JOBCB); $('jobs').classList.add('hide'); };
  w.insertAdjacentHTML('beforeend', `<div class="up job${PipeJob.on ? ' on' : ''}"><div class="ic">🌉</div><div class="t"><b>Soy ustidan quvurli o'tish joyi</b><span>${PipeJob.on ? `Quvur ${PipeJob.n || 0}/3 · tuproq ${PipeJob.fill}% · oqim ${PipeJob.q.toFixed(1)} m³/s` : "Quvur yotqizing, ko'ming, suv ichidan oqsin · 80 000 so'm"}</span></div><button id="pipeGo">${PipeJob.on ? 'Bekor qilish' : 'Boshlash'}</button></div>`); $('pipeGo').onclick = () => { PipeJob.on ? PipeJob.stop() : PipeJob.start(); $('jobs').classList.add('hide'); };
  $('jobs').classList.remove('hide');
}
$('jobBtn').onclick = openJobs; $('jobClose').onclick = () => $('jobs').classList.add('hide');
if (localStorage.getItem('yuk3d_map') === '1') toggleMap(true);
$('fsBtn').onclick = () => { const d = document.documentElement; if (!document.fullscreenElement) (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d).then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch?.(() => {}); else document.exitFullscreen?.(); };

/* ---------------- PWA ---------------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('installBtn').classList.remove('hide'); });
$('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('installBtn').classList.add('hide'); };

/* ---------------- Asosiy sikl ---------------- */
const FRESH = !localStorage.getItem(SAVE_KEY);
Menu.init({ state, vehicles, HELP, fmt, fresh: () => FRESH, started: () => started, setStarted: v => { let w; if (!v && started) { save(); w = saveLand(); } started = v; Menu.paused = false; return w; }, start: () => startGame(), setActive: i => setActive(i), save: () => { save(); saveLand(); }, openGarage, openJobs: () => openJobs(), dayTxt: () => dayBtnTxt(), tick: () => uiTick() });
const padVis = () => document.body.classList.toggle('nopad', !SET.pad); padVis(); onSet(k => { if (k === 'pad') padVis(); });
let began = false;
$('startBtn').onclick = () => startGame();
function startGame() {
  if (Menu.paused || started) { Menu.close(); return; }
  Menu.close(); started = true; initAudio(); for (const k in keys) keys[k] = false; if (began) return; began = true; if (SET.cabStart) cam.mode = 'cab';
  if (isTouch) $('fsBtn').click();
  if (PLACE) { setActive(PLACE.start); if (goals.cur) goals.card(); else toast(`📍 ${PLACE.n}: barcha vazifalar bajarilgan — erkin ish`, '#ffc94d'); return; }
  { const p = takePot(); if (p) { state.money += p; save(); setTimeout(() => toast(`💰 Joylardagi vazifalar uchun +${fmt(p)} so'm`, '#7ee081'), 1200); } }
  setActive(3); toast("Buldozer bilan yopiq yo'llarni oching! Sariq ustun — ish joyi", '#ffc94d');
  if (!isTouch && !localStorage.getItem('yuk3d_helpSeen')) { toggleHelp(true); localStorage.setItem('yuk3d_helpSeen', '1'); setTimeout(() => toggleHelp(false), 14000); }
  setTimeout(() => toast("📋 Ishlar — ro'yxat · Karyerda ekskavator bilan qum ortib, omborga eltish ham mumkin", '#ffc94d'), 3000);
}
for (const o of [exc.bucket, giant.bucket, miniX.bucket, dozer.blade, wl.bucket]) o.traverse(q => { if (q.material === MAT.yellow || q.material === MAT.yellowDark || q.material === MAT.orange) q.material = MAT.tool; });
initWeather(vehicles); const JOBCB = { toast, showCard, pay: n => { state.money += n; chime(); save(); } }; hideLegacy(true); Pipes.init(blocks, state, JOBCB); hideLegacy(false); if (PLACE) { blocks.length = 0; Pipes.list.length = 0; }
if (PLACE) dressSnow(); const goals = PLACE ? new Goals({ state, G, truck: fura, showCard, chime, save }) : null; setActive(PLACE ? PLACE.start : 1); updateCamera(0, true); landTick(0, true);
window.__post = Post; window.__yuk = { goals, giant, mini: miniX, vehicles, Post, Pipes, PipeJob, SND, Menu, WX, SET, setOpt, SnowJob, JOBCB, farm, roller, land, view, grassRing, roads, JOBS, scene, renderer, camera, G, mine, adt, wl, tractor, fork, kamaz, exc, crane, dozer, fura, loader, timber, keys, state, blocks, setActive, hookToggle, towToggle, getTow: () => tow, quarryF, depotF, site, crusher, waterStats, nature };
/* Ekran o'lchami: telefon burilganda (iOS kech xabar beradi) — kanvasning haqiqiy o'lchami bo'yicha */
let fitW = 0, fitH = 0;
function fitCanvas() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  if (w === fitW && h === fitH) return; fitW = w; fitH = h;
  camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); applyRes();
}
addEventListener('resize', fitCanvas); addEventListener('orientationchange', () => { fitCanvas(); setTimeout(fitCanvas, 300); setTimeout(fitCanvas, 900); });
window.visualViewport?.addEventListener('resize', fitCanvas); document.addEventListener('fullscreenchange', () => setTimeout(fitCanvas, 100));

let wasP = false, windT = 0, cabT = 1, achT = 0, fitT = 1, last = performance.now(), hudT = 0, saveT = 0, yardT = 0, flash = 0, rainI = 0, time = 0;
/* Moslashuvchi tiniqlik: kadr uzoq vaqt sekin bo'lsa, ichki tiniqlik pog'onama-pog'ona kamayadi */
/* Tiniqlik zinapoyasi. Post.scale — ekrandagidan necha barobar katta chizish. Ultra hech qachon ekran tiniqligidan pastga tushmaydi */
let lv = 0, slow = 0, seen = 0, good = 0, cool = 0;
const STEPS = () => { const u = QUALITY === 'ultra', s = SET.ss === 'auto' ? (u ? 1.5 : 1.25) : +SET.ss, L = Post.can ? [2, 1.5, 1.25, 1].filter(x => x <= s).map(x => [x, false]) : [[1, false]]; if (Post.can) L.push([1, true]); if (!u) L.push([QUALITY === 'high' ? 0.85 : 0.75, true]); return L; };
function applyRes() { const L = STEPS(); lv = clamp(lv, 0, L.length - 1); let [s, lite] = L[lv]; if (Post.can) { const w = canvas.clientWidth * Q.pr, h = canvas.clientHeight * Q.pr; if (s > 1) s = Math.max(1, Math.min(s, Math.sqrt(8.9e6 / Math.max(1, w * h)))); Post.scale = s; Post.lite = lite; } else renderer.setPixelRatio(Q.pr * s); }
function adapt(raw) {
  if (!SET.adapt || document.hidden || raw > 0.25 || !started) { slow = 0; seen = 0; return; } seen += raw; slow += raw > 1 / 38 ? raw : 0; cool -= raw; if (seen < 3) return;
  const bad = slow / seen; seen = slow = 0; if (bad > 0.6 && lv < STEPS().length - 1) { lv++; good = 0; cool = 25; applyRes(); } else if (bad < 0.04 && lv > 0) { if (++good > 5 && cool <= 0) { lv--; good = 0; cool = 60; applyRes(); } } else good = 0;
}
window.__adapt = adapt; onSet(k => { if (k === 'adapt' || k === 'ss') { lv = 0; applyRes(); } });
function frame(now) {
  requestAnimationFrame(frame); adapt((now - last) / 1000);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  fitT += dt; if (fitT > 0.25) { fitT = 0; fitCanvas(); document.body.classList.toggle('cabv', !isTouch && cam.mode === 'cab'); { const vb = document.getElementById('veh').getBoundingClientRect(); document.getElementById('center').style.top = vb.height ? vb.bottom + 8 + 'px' : ''; } }
  if (Menu.paused !== wasP) { wasP = Menu.paused; SND.pauseAudio(wasP); } if (Menu.paused) { if (Menu.cine) { cam.t.copy(Menu.camera(dt)); view.update(camera.position.x, camera.position.z); grassRing.update(camera.position.x, camera.position.z); sunAt(); } else Menu.camOff(); draw(); } else tick(dt); window.__yukOK = true;
}
// Telefon videokartasi xotirasi tugasa (kontekst yo'qoladi) — tiklanganda qayta yuklash
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); toast("⚠ Grafika qayta ishga tushirilmoqda... Garajda sifatni pasaytiring", '#ffb74d'); });
canvas.addEventListener('webglcontextrestored', () => location.reload());
window.__yuk.cam = cam;
window.__yuk.step = (sec, render = false) => { for (let t = 0; t < sec; t += 1 / 30) tick(1 / 30, true); if (render) draw(); }; window.__cull = cullStats; window.__dress = dressLog;
addEventListener('visibilitychange', () => { if (document.hidden) saveLand(); });
/** Yer ko'rinishi, o't, daraxt va butalar o'zgargan tuproqqa moslashadi */
function landTick(dt, all) {
  view.update(camera.position.x, camera.position.z, all); view.near(active.x, active.z);
  landT += dt; if (landT > 0.25 && land.chg) {
    landT = 0; const [i0, i1, j0, j1] = land.chg, x0 = i0 * CELL - HX, x1 = i1 * CELL - HX, z0 = j0 * CELL - HZ, z1 = j1 * CELL - HZ; land.chg = null; grassRing.touch(x0, x1, z0, z1);
    let n = 0; for (const c of [...treeCols]) if (c.tree && !c.tree.felled && c.x > x0 - 1 && c.x < x1 + 1 && c.z > z0 - 1 && c.z < z1 + 1 && c.tree.y + 0.15 - terrainH(c.x, c.z) > 0.6 && n++ < 2) { const e = 1.2, gx = terrainH(c.x + e, c.z) - terrainH(c.x - e, c.z), gz = terrainH(c.x, c.z + e) - terrainH(c.x, c.z - e); nature.trees.fell(c, -gx + 0.01, -gz, 'root', 0.12); }
    for (const s of SOFT) if (!s.off && s.x > x0 && s.x < x1 && s.z > z0 && s.z < z1 && Math.abs(terrainH(s.x, s.z) - s.y) > 0.25) { s.off = true; s.m.setMatrixAt(s.i, ZERO4); s.m.instanceMatrix.needsUpdate = true; }
  }
  const gx = camera.position.x + (active.x - camera.position.x) * 0.75, gz = camera.position.z + (active.z - camera.position.z) * 0.75; grassRing.update(cam.mode === 'cab' ? camera.position.x : gx, cam.mode === 'cab' ? camera.position.z : gz, all);
}
function tick(dt, noRender) {
  time += dt;
  if (started) {
    const inp = readInput(active);
    for (const v of vehicles) v.update(dt, v === active ? inp : null);
    cdt = dt; for (const v of vehicles) { v.blk = Math.max(0, (v.blk || 0) - dt); v.shoved = Math.max(0, (v.shoved || 0) - dt); v.pushing = Math.max(0, (v.pushing || 0) - dt); if ((v.pushT = Math.max(0, (v.pushT || 0) - dt)) <= 0) v.pushR = 0; }
    collide(active, dt); if (active.isExc) hitBucket(active, dt); for (const v of vehicles) if (v !== active && (v.shoved > 0 || (v.towSpd || 0) > 0.2 || Math.abs(v.vx) + Math.abs(v.vz) > 0.01)) collide(v, dt);
    for (const v of vehicles) v.place(0);
    if (active === crane && inp && (inp.swing || inp.boom || inp.tele || inp.cable) && crane.out < 0.95) toast('⏳ Tayanchlar tushirilmoqda...', '#ffd27a', 'outr', 2);
    if (active === crane && inp && Math.abs(inp.y) > 0.1 && crane.out > 0.02) toast("⏳ Tayanchlar yig'ilmoqda...", '#ffd27a', 'outr2', 2);
  } else cam.yawOff += dt * 0.12;
  scene.updateMatrixWorld();
  for (const v of vehicles) v.updateVisual();
  if (started) {
    for (const e of EXCS) excavatorLogic(dt, e); wheelLoaderLogic(dt); craneLogic(dt); forkLogic(dt); updateBlocks(dt); truckLogic(dt); truckLogic(dt, adt); truckLogic(dt, mine); timber.update(dt); towLogic(dt); nature.update(dt); if (!PLACE) { tripLogic(dt); rushLogic(dt); furaTripLogic(); farm.update(dt); site.update(dt, active); roads.update(dt, active, time); crusher.update(dt, vehicles, active); }
    if (!PLACE) achT += dt; if (achT > 1) { achT = 0; achLogic(); }
    if (!PLACE) yardT += dt; if (yardT > 4) { yardT = 0; refillYard(); }
  }
  if (started) cabAnim(active, dt, cam.mode === 'cab'); cabT += dt; if (cabT > 0.3) { cabT = 0; for (const v of vehicles) if (v.ck && v.ck.cabs) { const on = v === active && cam.mode === 'cab' || camera.position.distanceToSquared(v.group.position) < 900; for (const c of v.ck.cabs) c.visible = on; } }
  landTick(dt);
  if (KIT.lod.length) lodTick(camera.position); updateStreams(dt); land.update(); grains.update(dt); puffs.update(dt);
  updateCamera(dt);

  // ob-havo
  // kun va tun: kunduzi 1 soat = 60 s, tunda 1 soat = 18 s
  if (state.dayCycle === false) state.hour = state.holdHour ?? 11;
  else if (started) { const hh = state.hour ?? 9, night = hh % 24 < 5.5 || hh % 24 > 19.5; state.hour = (hh + dt / (night ? 18 : 60)) % 24; }
  const DL = dayLight(state.hour ?? 9), day = DL.day;
  updateWeather(dt, rainMask(cam.t.x) * G.weather, day, cam.mode === 'cab', vehicles); if (!PLACE) trafficTracks(dt, carCols); glassTick(dt); if (started && !PLACE) { SnowJob.update(dt, active); Pipes.update(dt, { crane, exc, active, day, turn: (keys.Comma ? 1 : 0) - (keys.Period ? 1 : 0) }); } rainI = WX.rain; const gloom = Math.max(rainI, WX.cloud * 0.78), fogK = Math.max(rainI * 0.75, WX.fog, PLACE ? (PLACE.haze || 0) * 0.36 : 0);
  G.rainI = rainI; updateSky(gloom, time, DL);
  uWet.value = clamp(Math.max(rainI * 1.3, WX.wet, PLACE ? PLACE.wet : 0) + 0.15, 0, 1);
  scene.fog.color.copy(FOG_CLEAR).lerp(FOG_GOLD, DL.gold * 0.55 * (1 - gloom)).lerp(WX.snow > 0.1 || WX.fog > 0.5 ? FOG_SNOW : FOG_RAIN, Math.max(gloom * 0.85, fogK)).lerp(FOG_NIGHT, 1 - day); scene.fog.near = lerp(150, 4, fogK); scene.fog.far = lerp(980, 85, Math.pow(fogK, 0.7)) * lerp(0.55, 1, day);
  if (rainI > 0.6 && Math.random() < dt * 0.07 * rainI) { flash = 1; thunder(); }
  flash = Math.max(0, flash - dt * 3); setFlash(flash);
  const lit = day > 0.04;
  sun.color.copy(lit ? SUN_DAY : MOON); if (lit) sun.color.lerp(SUN_GOLD, DL.gold);
  sun.intensity = (lit ? lerp(4.3, 0.35, gloom) * day : 1.15 * (1 - rainI * 0.7)) + flash * 4;
  hemi.color.copy(HEMI_DAY).lerp(HEMI_NIGHT, 1 - day); hemi.intensity = lerp(0.22, 0.75, gloom) * lerp(1.5, 1, day) + flash * 2;
  if (STY) { hemi.intensity += (PLACE && PLACE.amb || 0.3) * day * (1 - gloom); if (PLACE && PLACE.sunC && lit) sun.color.setHex(PLACE.sunC); }
  renderer.toneMappingExposure = lerp(0.95, 1.12, gloom) * (land.E ? 1 - 0.16 * clamp(land.G * 6, 0, 1) * day : 1) * lerp(1.6, 1, day);
  for (const m of [MAT.orange, MAT.yellow, MAT.white, MAT.green, MAT.blue]) m.roughness = lerp(0.36, 0.12, rainI);
  const headI = Math.max(rainI > 0.2 ? 90 * rainI : 0, WX.fog > 0.5 ? 60 * WX.fog : 0, day < 0.6 ? 120 * (1 - day) : 0);
  for (const v of [kamaz, fura, dozer, adt, mine]) v.head.intensity = headI;
  // ish chirog'i: faralari yo'q texnika (ekskavator, kran, yog'och krani) uchun tunda tepadan yoritadi
  const wlOn = !active.head && day < 0.6; workL.intensity = wlOn ? 260 * (1 - day) : 0;
  { const inC = cam.mode === 'cab', al = active.yaw + (active.swing || 0), fx = Math.sin(al), fz = Math.cos(al), gy = active.group.position.y; cabGlow(started && inC ? (1 - day) * 0.09 : 0);
    // kabinadan qaralganda chiroq oldinga ko'chadi: o'z kabinasi va strelasini oqartirib yubormaydi
    if (wlOn && inC) { const f = 2.2 + active.halfL * 0.5; workL.intensity *= 0.55; workL.position.set(camera.position.x + fx * f, camera.position.y + 2.2, camera.position.z + fz * f); workL.target.position.set(active.x + fx * (f + 12), gy, active.z + fz * (f + 12)); }
    else if (wlOn) { workL.position.set(active.x - fx * 1.5, gy + 7, active.z - fz * 1.5); workL.target.position.set(active.x + fx * 7, gy, active.z + fz * 7); } }
  if (G.water) { const n = G.water.material.normalMap; n.offset.x += dt * (0.012 + rainI * 0.05); n.offset.y += dt * 0.008; }
  if (PLACE) { tickPlace(dt, time, camera.position, active, vehicles); if (started) goals.update(dt, active, time); } else { updateScenery(dt, time, day < 0.45); updateTown(dt, vehicles, state.roads, 1 - clamp(day * 1.6, 0, 1), camera.position, () => horn(true)); updateRising(dt); updateWater(dt, vehicles); }
  if (G.stream) { const n = G.stream.material.normalMap; n.offset.x += dt * (0.09 + rainI * 0.08); n.offset.y += dt * 0.01 * Math.sin(time * 0.3); }
  if (started && (active.water || 0) > 0.7 && active.sink > 0.6) toast(`💧 ${active.name} suvga botib qoldi! Boshqa texnikaga o'tib, tros (K) bilan tortib chiqaring`, '#7fd3ff', 'drown', 8);
  if (G.mist) for (const s of G.mist) { s.position.x += dt * s.userData.v; if (s.position.x > 170) s.position.x = 90; }
  windT += dt * (0.6 + WX.wind * 0.9 + rainI * 0.4); G.windU.value = windT;

  if (started) SND.updateAudio(dt, time, active, cam.mode === 'cab', day, nearCar(dt), camera.position);
  hudT += dt; if (hudT > 0.1) { hudT = 0; updateHUD(); if (!PLACE && !$('mini').classList.contains('off')) drawMini(); }
  if (cardT > 0) { cardT -= dt; if (cardT <= 0) $('card').classList.add('hide'); }
  saveT += dt; if (saveT > 6) { saveT = 0; save(); if (++landN % 4 === 0) saveLand(); }
  if (!noRender) draw();
}
function draw() { syncSplits(); partTick(camera); cabRender(active, cam.mode === 'cab' && started); Post.render(); }
/* Oldindan tayyorlash: videokarta dasturlari va teksturalar o'yin boshlangunga qadar, foizi ko'rinib yuklanadi — keyin qotish bo'lmaydi */
const WL = window.__warm = [], wl_ = n => WL.push([n, Math.round(performance.now()), renderer.info.programs.length]);
async function warm() {
  wl_('bosh');
  const P = window.__prog, nap = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; setTimeout(f, 40); requestAnimationFrame(f); }); window.__yukOK = true; fitCanvas(); P(72); await nap();
  for (const v of vehicles) v.updateVisual(); scene.updateMatrixWorld(true); dressAll(vehicles); await nap(); const tg = Post.on ? Post.target : null;
  // yuk materiallari (tekis uyum va kesak ko'rinishi) ham tayyor bo'lsin
  const tmp = new THREE.Group(), g0 = new THREE.PlaneGeometry(0.01, 0.01); for (const m of LOAD_MAT) { const a = new THREE.Mesh(g0, m), b = new THREE.InstancedMesh(g0, m, 1); a.receiveShadow = b.receiveShadow = true; b.setMatrixAt(0, new THREE.Matrix4()); tmp.add(a, b); } tmp.position.y = -50; scene.add(tmp);
  try {
    renderer.setRenderTarget(tg); renderer.compile(scene, camera); renderer.setRenderTarget(null); wl_('compile'); const L = renderer.info.programs, t0 = performance.now(); let n = 0;
    while (n < L.length && performance.now() - t0 < 90000) { n = 0; for (const p of L) if (p.isReady()) n++; P(74 + 14 * n / L.length); await nap(); }
    wl_('dastur'); const S = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) if (m) for (const k in m) if (m[k] && m[k].isTexture && !m[k].isRenderTargetTexture && m[k].image) S.add(m[k]); }); let i = 0, t = performance.now(); for (const x of S) { try { renderer.initTexture(x); } catch (e) { } i++; if (performance.now() - t > 24) { P(88 + 5 * i / S.size); await nap(); t = performance.now(); } }
    wl_('tekstura');
    // birinchi chizish: har bir guruh alohida, kadrlar orasida
    const all = []; scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { all.push([o, o.layers.mask, o.frustumCulled]); o.layers.mask = 0; o.frustumCulled = false; } }); t = performance.now();   // chiroqlar yoqiq qoladi: soni o'zgarsa, dasturlar qayta tuziladi
    for (let a = 0; a < all.length; a += 60) { const B = all.slice(a, a + 60); for (const [o, m] of B) o.layers.mask = m; renderer.setRenderTarget(tg); renderer.render(scene, camera); for (const [o] of B) o.layers.mask = 0; if (performance.now() - t > 24) { P(93 + 6 * a / all.length); await nap(); t = performance.now(); } }
    for (const [o, m, f] of all) { o.layers.mask = m; o.frustumCulled = f; } renderer.setRenderTarget(null);
  } catch (e) { console.warn('tayyorlash', e); renderer.setRenderTarget(null); }
  scene.remove(tmp); wl_('chizish'); splitAll(scene); for (const v of vehicles) watchParts(v.group); partTick(camera, true); draw(); wl_('tayyor'); P(100); await nap();
  $('startBtn').disabled = false; $('startBtn').textContent = FRESH ? "O'yinni boshlash" : 'Davom etish'; Menu.ready?.(); last = performance.now(); requestAnimationFrame(frame);
}
warm();
