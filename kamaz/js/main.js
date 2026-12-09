/* Yuk Tashuvchi 3D — o'yin mantiqi, boshqaruv, kamera, ovoz, HUD */
import { THREE, G, $, Q, QUALITY, setQuality, isTouch, T, MAT, renderer, scene, camera, canvas, clamp, lerp } from './core.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PILE, DEPOT, LOG, SAW, SITE, DALA, roadZ, rainMask, baseH, terrainH, surface, inDepot, inQuarry, quarryF, depotF, fields, fieldAt, QUARRY_VOL0,
  SUN_DIR, sky, clouds, updateSky, dayLight, uWet, buildTerrain, buildVegetation, buildProps, treeCols, buildingCols } from './world.js';
import { grains, puffs, emit, puff, updateRain, addCone, COL } from './fx.js';
import { Kamaz, Excavator, Crane, STONE_T, SAND_DENS } from './vehicles.js';
import { Bulldozer, TimberTruck, LogLoader, LOG_T } from './vehicles2.js';
import { Timber, PRICE_LOG } from './timber.js';
import { Site } from './site.js';
import { buildScenery, updateScenery } from './scenery.js';
import { WheelLoader, Tractor, Forklift, ArticulatedHauler } from './vehicles3.js';
import { Crusher, CRUSH } from './crusher.js';
import { headBob } from './cockpit.js';
import { buildWater, updateWater, waterStats } from './water.js';

if (isTouch) document.body.classList.add('touch');

/* ---------------- Saqlash ---------------- */
const SAVE_KEY = 'yuk3d_v1';
const DEF = { money: 30000, lvl: 1, gotSand: 0, gotStones: 0, gotLogs: 0, totalSand: 0, totalStones: 0, totalLogs: 0, up: { motor: 0, tire: 0, body: 0 } };
let state;
try { state = Object.assign({}, DEF, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { state = { ...DEF }; }
state.up = Object.assign({ motor: 0, tire: 0, body: 0, trl: 0 }, state.up); state.ach = state.ach || {};
G.state = state;
const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify(state));
const PRICE_SAND = 4000, PRICE_PUSH = 700, PRICE_STONE = 15000, FUEL_PRICE = 120, TOW_PRICE = 15000;
const need = l => ({ sand: 20 + 10 * (l - 1), stones: 2 + (l - 1), logs: 4 + 2 * (l - 1) });
const fmt = n => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ');
G.weather = Math.min(1, 0.5 + 0.12 * state.lvl);

/* ---------------- Yorug'lik ---------------- */
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5a4a35, 0.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 320 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const workL = new THREE.SpotLight(0xffe9c4, 0, 45, 0.95, 0.7, 1.3); scene.add(workL, workL.target);
const FOG_CLEAR = new THREE.Color(0xbfd3e3), FOG_RAIN = new THREE.Color(0x6a737b), FOG_NIGHT = new THREE.Color(0x0c1320), FOG_GOLD = new THREE.Color(0xe8a070);
const SUN_DAY = new THREE.Color(0xfff0d8), SUN_GOLD = new THREE.Color(0xffa060), MOON = new THREE.Color(0x9db4ff), HEMI_DAY = new THREE.Color(0xcfe3ff), HEMI_NIGHT = new THREE.Color(0x40568a);
scene.fog = new THREE.Fog(FOG_CLEAR.clone(), 120, 650);

/* ---------------- Dunyoni qurish ---------------- */
buildTerrain(); buildVegetation(); buildProps(); buildScenery(); buildWater();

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
  if (blocks.filter(b => !b.delivered).length >= 10) return;
  for (const s of YARD) if (!blocks.some(b => b.state === 'ground' && Math.abs(b.mesh.position.x - s.x) < 1.3 && Math.abs(b.mesh.position.z - s.z) < 1.3)) { makeBlock(s.x, s.z); return; }
}
for (let i = 0; i < 10; i++) refillYard();
function groundTopAt(x, z, ex) {
  let h = terrainH(x, z);
  for (const b of blocks) { if (b === ex || b.state !== 'ground') continue; const p = b.mesh.position; if (Math.abs(p.x - x) < 1.2 && Math.abs(p.z - z) < 1.2) h = Math.max(h, p.y + 0.5); }
  return h;
}

/* ---------------- Texnika ---------------- */
const kamaz = new Kamaz(), exc = new Excavator(), crane = new Crane(), dozer = new Bulldozer(), fura = new TimberTruck(), loader = new LogLoader();
const wl = new WheelLoader(), tractor = new Tractor(), fork = new Forklift(), adt = new ArticulatedHauler();
const vehicles = [kamaz, exc, crane, dozer, fura, loader, wl, tractor, fork, adt];
const TRUCKS = [kamaz, adt];
kamaz.pull = 20; exc.pull = 30; crane.pull = 22;
const massOf = v => v === adt ? 14 + adt.loadT() : v.massT ?? (v === kamaz ? 9 + kamaz.loadT() : v === exc ? 22 : 24);
dozer.home = { x: SITE.x - 4, z: SITE.z + SITE.w / 2 - 5, yaw: Math.PI };
fura.home = { x: LOG.x + 6, z: LOG.z + 7.5, yaw: 0 };
loader.home = { x: LOG.x - 0.5, z: LOG.z + 1, yaw: Math.PI / 2 };
exc.home = { x: PILE.x + 15, z: PILE.z, yaw: -Math.PI / 2 };
kamaz.home = { x: PILE.x + 16.65, z: PILE.z + 7.2, yaw: Math.PI / 2 };
crane.home = { x: -236, z: 20, yaw: -Math.PI / 2 };
wl.home = { x: PILE.x + 20, z: PILE.z - 12, yaw: Math.atan2(-20, 12) };
fork.home = { x: -242, z: 31, yaw: -Math.PI / 2 };
adt.home = { x: SITE.x + 6, z: SITE.z - 20, yaw: Math.PI / 2 };
tractor.home = { x: DALA.x - 8, z: DALA.z + DALA.d / 2 + 4, yaw: Math.PI };
for (const v of vehicles) v.setPose(v.home.x, v.home.z, v.home.yaw);
crane.group.updateMatrixWorld(true); crane.tip.getWorldPosition(crane.hook); crane.hook.y -= crane.cable;
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.0, 48), new THREE.MeshBasicMaterial({ color: 0x66ff88, transparent: true, opacity: 0.55, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(PILE.x + 15, terrainH(PILE.x + 15, PILE.z + 7.2) + 0.05, PILE.z + 7.2); scene.add(ring);
}
const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
const timber = new Timber({ truck: fura, loader, toast: (...a) => toast(...a), thud: () => playThud(), onDeliver: (n, total) => deliverLog(n, total) });
const site = new Site({ state, toast: (...a) => toast(...a), showCard: (...a) => showCard(...a), chime: ok => chime(ok), thud: () => playThud(),
  onTreeLog: (x, z, yaw) => { timber.make(x, z, yaw); state.trees = (state.trees || 0) + 1; } });
let gravelMsg = 0;
const crusher = new Crusher({ site, kamaz, exc, state, thud: () => playThud(), toast: (...a) => toast(...a),
  onCrush: vol => { const pay = Math.round(vol * 4500 / 100) * 100; state.money += pay; state.crushed = (state.crushed || 0) + 1; toast(`⚙️ Xarsang maydalandi: ${vol.toFixed(1)} m³ shag'al · +${fmt(pay)} so'm`, '#7ee081', 'crush', 3); },
  onGravel: (v, inBed) => { if (inBed && v > 0) { gravelMsg += v; if (gravelMsg > 0.4) { gravelMsg = 0; toast(`🚛 Shag'al Kamazga yuklanmoqda: ${kamaz.sand.toFixed(1)} t`, '#ffd27a', 'gravel', 1.5); } } } });
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(SAW.unload.r - 0.5, SAW.unload.r, 56), new THREE.MeshBasicMaterial({ color: 0xc8874a, transparent: true, opacity: 0.6, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(SAW.unload.x, terrainH(SAW.unload.x, SAW.unload.z) + 0.06, SAW.unload.z); scene.add(ring);
}

/* ---------------- To'qnashuv ---------------- */
function collide(v) {
  const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  for (const c of v.circles) {
    let cx = v.x + fx * c.z, cz = v.z + fz * c.z;
    const push = (ox, oz, or) => {
      const dx = cx - ox, dz = cz - oz, d2 = dx * dx + dz * dz, rr = c.r + or;
      if (d2 < rr * rr && d2 > 1e-6) {
        const d = Math.sqrt(d2), p = rr - d, nx = dx / d, nz = dz / d;
        v.x += nx * p; v.z += nz * p; cx += nx * p; cz += nz * p;
        const vn = v.vx * nx + v.vz * nz; if (vn < 0) { v.vx -= nx * vn * 1.3; v.vz -= nz * vn * 1.3; if (v.spd !== undefined) v.spd *= 0.5; }
      }
    };
    for (const o of vehicles) if (o !== v) { for (const oc of o.circles) push(o.x + Math.sin(o.yaw) * oc.z, o.z + Math.cos(o.yaw) * oc.z, oc.r); if (o.extra) for (const e of o.extra) push(e.x, e.z, e.r); }
    timber.cols((x, z, r) => { if (Math.abs(x - cx) < 3 && Math.abs(z - cz) < 3) push(x, z, r); });
    for (const t of treeCols) if (Math.abs(t.x - cx) < 4 && Math.abs(t.z - cz) < 4) push(t.x, t.z, t.r);
    for (const b of buildingCols) if (Math.abs(b.x - cx) < 10 && Math.abs(b.z - cz) < 10) push(b.x, b.z, b.r);
    for (const b of blocks) if (b.state === 'ground') { const p = b.mesh.position; if (Math.abs(p.x - cx) < 3 && Math.abs(p.z - cz) < 3) push(p.x, p.z, 0.8); }
  }
  v.x = clamp(v.x, -292, 292); v.z = clamp(v.z, -142, 142);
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
function showCard(html, sec = 6) { const c = $('card'); c.innerHTML = html; c.classList.remove('hide'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; cardT = sec; }
function chime(ok = true) { if (!actx || !soundOn) return; const at = actx.currentTime;
  (ok ? [660, 880, 1320] : [440, 330]).forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at + i * 0.12); g.gain.exponentialRampToValueAtTime(0.18, at + i * 0.12 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + i * 0.12 + 0.5); o.connect(g); g.connect(master); o.start(at + i * 0.12); o.stop(at + i * 0.12 + 0.6); }); }
const starsHtml = n => `<div class="stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">⭐</i>`).join('')}</div>`;
function tripLogic(dt) {
  const k = kamaz, load = k.loadT(), cap = k.cap();
  if (!trip && load >= 2 && !inQuarry(k.x, k.z) && k.bedA < 0.05) {
    trip = { t0: time, load0: load, spill: 0, drop: 0, deliv: 0, pay: 0, perfect: load / cap >= 0.92 && load / cap <= 1.06 };
    if (trip.perfect) { const b = 8000 + 2000 * state.lvl; state.money += b; toast(`🎯 Mukammal yuklash! +${fmt(b)} so'm`, '#7ee081'); chime(); }
    else toast(`🚛 Reys boshlandi: ${load.toFixed(1)} t. Omborga eltib bering!`, '#ffc94d');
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
    if (b.state === 'hook') { b.mesh.position.set(crane.hook.x, crane.hook.y - 1.1, crane.hook.z); b.mesh.rotation.set(0, crane.yaw + crane.swing, 0); }
    else if (b.state === 'fall') {
      b.vel.y -= 9.8 * dt; b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += b.vel.z * dt * 0.3; b.mesh.rotation.z -= b.vel.x * dt * 0.3;
      const p = b.mesh.position;
      if (kamaz.bedA < 0.2) {
        const lp = kamaz.bed.worldToLocal(tB.copy(p));
        if (Math.abs(lp.x) < 1.35 && lp.z > 0 && lp.z < 4.3 && lp.y > -1 && lp.y < 0.65 + stackTopLocal(lp)) { attachToTruck(b, lp); continue; }
      }
      const gy = groundTopAt(p.x, p.z, b);
      if (p.y - 0.5 <= gy) {
        p.y = gy + 0.5; b.state = 'ground'; b.vel.set(0, 0, 0); b.mesh.rotation.set(0, b.mesh.rotation.y, 0);
        for (let i = 0; i < 8; i++) puff(p.x, gy + 0.2, p.z, (Math.random() - 0.5) * 3, 0.4 + Math.random(), (Math.random() - 0.5) * 3, COL.dust, 1.5, -0.02);
        playThud();
        if (!b.delivered && inDepot(p.x, p.z)) { b.delivered = true; deliverStone(); }
      }
    }
  }
  const del = blocks.filter(b => b.delivered);
  if (del.length > 24) { const o = del[0]; scene.remove(o.mesh); blocks.splice(blocks.indexOf(o), 1); }
}

function hookToggle() {
  if (crane.held) {
    const b = crane.held; crane.held = null; b.state = 'fall'; b.vel.copy(crane.hookV).multiplyScalar(0.6);
    toast("Tosh qo'yib yuborildi", '#ddd'); return;
  }
  let best = null, bd = 1.9;
  for (const b of blocks) {
    if (b.delivered || (b.state !== 'ground' && b.state !== 'truck')) continue;
    b.mesh.getWorldPosition(tB); tB.y += 0.55; const d = tB.distanceTo(crane.hook); if (d < bd) { bd = d; best = b; }
  }
  if (!best) { toast("Ilgakni tosh ustiga tushiring", '#ff8a80', 'nohook', 1.2); return; }
  if (best.state === 'truck') { scene.attach(best.mesh); settleTruckStones(); }
  best.state = 'hook'; crane.held = best; toast('🪝 Tosh ilindi', '#ffd27a');
}

function craneLogic(dt) {
  const c = crane; c.tip.getWorldPosition(tA);
  const H = c.hook, V = c.hookV;
  V.y -= 9.8 * dt; V.multiplyScalar(Math.exp(-1.3 * dt)); H.addScaledVector(V, dt);
  const dir = tB.subVectors(H, tA), len = dir.length();
  if (len > c.cable) { dir.multiplyScalar(1 / len); H.copy(tA).addScaledVector(dir, c.cable); const vr = V.dot(dir); if (vr > 0) V.addScaledVector(dir, -vr); }
  const minY = c.held ? groundTopAt(H.x, H.z, c.held) + 1.65 : terrainH(H.x, H.z) + 0.65;
  if (H.y < minY) { H.y = minY; if (V.y < 0) V.y = 0; V.x *= 0.9; V.z *= 0.9; }
  c.hookMesh.position.copy(H); c.hookMesh.rotation.y = c.yaw + c.swing;
  const pa = c.cableGeo.attributes.position, ry = c.yaw + c.swing, ox = Math.cos(ry) * 0.12, oz = -Math.sin(ry) * 0.12;
  pa.setXYZ(0, tA.x - ox, tA.y, tA.z - oz); pa.setXYZ(1, H.x - ox * 2.5, H.y + 0.5, H.z - oz * 2.5);
  pa.setXYZ(2, tA.x + ox, tA.y, tA.z + oz); pa.setXYZ(3, H.x + ox * 2.5, H.y + 0.5, H.z + oz * 2.5);
  c.drumPt.getWorldPosition(tB); pa.setXYZ(4, tB.x, tB.y, tB.z); c.tipTop.getWorldPosition(tB); pa.setXYZ(5, tB.x, tB.y, tB.z); pa.needsUpdate = true;
}

function excavatorLogic(dt) {
  const e = exc; e.tip.getWorldPosition(tA);
  const my = tB.set(0, -1, 0).transformDirection(e.bucket.matrixWorld).y;
  const f = fieldAt(tA.x, tA.z);
  if (f && e.load < 1 && my > -0.7 && tA.y < terrainH(tA.x, tA.z) + 0.15) {
    const dig = Math.max(0, e.dBucket) * 0.8 + Math.max(0, e.dStick) * 0.4;
    if (dig > 0) {
      const got = f.remove(tA.x, tA.z, Math.min(dig, 1 - e.load), 0.85);
      e.load += got;
      if (got > 0) for (let i = 0; i < 3; i++) emit(tA.x, tA.y + 0.2, tA.z, (Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2, COL.sand, 0.7, 1);
    }
  }
  if (e.load > 0.001 && my < 0.2) {
    const pour = Math.min(e.load, dt * (0.25 - my) * 2.4); e.load -= pour;
    const { tk: kamaz, lp, inBed } = bedUnder(tA, 1.45, -0.3, 4.6);
    let kill = -1e9;
    if (inBed) {
      const over = kamaz.addSandLocal(clamp(lp.x, -1.05, 1.05), clamp(lp.z, 0.2, 4.2), pour);
      tB.set(clamp(lp.x, -1.1, 1.1), 0.16 + kamaz.bedF.sample(clamp(lp.x, -1.05, 1.05), clamp(lp.z, 0.2, 4.2)), clamp(lp.z, 0.2, 4.2));
      kill = kamaz.bed.localToWorld(tB).y;
      if (over > 0.002) { toast("Kuzov to'ldi — qum chetdan to'kilyapti!", '#ffb74d', 'overflow', 3); for (let i = 0; i < 6; i++) emit(tA.x + (Math.random() - 0.5) * 3, tA.y - 1, tA.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, -1, (Math.random() - 0.5) * 2, COL.sand, 2, 1); }
    } else { const g = fieldAt(tA.x, tA.z); if (g) g.add(tA.x, tA.z, pour, 0.8); else addCone(tA.x, tA.z, pour * SAND_DENS); }
    const n = 2 + Math.floor(pour * 70);
    for (let i = 0; i < n; i++) emit(tA.x + (Math.random() - 0.5) * 0.9, tA.y - 0.2, tA.z + (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.6, -1 - Math.random(), (Math.random() - 0.5) * 0.6, COL.sand, 2.5, 1, kill);
    if (Math.random() < 0.3) puff(tA.x, tA.y - 1.5, tA.z, (Math.random() - 0.5), 0.3, (Math.random() - 0.5), COL.dust, 1.8, -0.01);
  }
  e.content.visible = e.load > 0.02;
  e.content.scale.set(0.5 + 0.5 * e.load, 0.35 + 0.55 * e.load, 0.5 + 0.5 * e.load);
}

/* Frontal yuklagich: haydab kirib cho'michni to'ldirish, ko'tarib to'kish */
function wheelLoaderLogic(dt) {
  const e = wl; e.tip.getWorldPosition(tA);
  const f = fieldAt(tA.x, tA.z), vf = e.vf;
  if (f && e.load < e.cap && e.tilt > -0.35 && tA.y < terrainH(tA.x, tA.z) + 0.3) {
    const dig = (Math.max(0, vf) * 0.45 + Math.max(0, e.dTilt) * 6 + (e.lift > -0.3 ? 0 : 0.05)) * dt * 0.9;
    if (dig > 0) {
      const got = f.remove(tA.x + Math.sin(e.yaw) * 0.3, tA.z + Math.cos(e.yaw) * 0.3, Math.min(dig, e.cap - e.load), 1.35);
      e.load += got; if (got > 0) { e.vx *= 1 - dt * 1.5; e.vz *= 1 - dt * 1.5; }
      if (got > 0) for (let i = 0; i < 3; i++) emit(tA.x + (Math.random() - 0.5) * 2.6, tA.y + 0.3, tA.z, (Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2, COL.sand, 0.8, 1);
    }
  }
  if (e.load > 0.001 && e.tilt < -0.4) {
    const pour = Math.min(e.load, dt * (-0.3 - e.tilt) * 3.2); e.load -= pour;
    const { tk: kamaz, lp, inBed } = bedUnder(tA, 2.75, -0.5, 4.8);
    let kill = -1e9;
    if (inBed) {
      const over = kamaz.addSandLocal(clamp(lp.x, -1.05, 1.05), clamp(lp.z, 0.2, 4.2), pour);
      tB.set(clamp(lp.x, -1.1, 1.1), 0.16 + kamaz.bedF.sample(clamp(lp.x, -1.05, 1.05), clamp(lp.z, 0.2, 4.2)), clamp(lp.z, 0.2, 4.2));
      kill = kamaz.bed.localToWorld(tB).y;
      if (over > 0.002) toast("Kuzov to'ldi — qum chetdan to'kilyapti!", '#ffb74d', 'overflow', 3);
    } else { const g = fieldAt(tA.x, tA.z); if (g) g.add(tA.x, tA.z, pour, 1.0); else addCone(tA.x, tA.z, pour * SAND_DENS); }
    const n = 3 + Math.floor(pour * 80);
    for (let i = 0; i < n; i++) emit(tA.x + (Math.random() - 0.5) * 2.8, tA.y - 0.1, tA.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, -1 - Math.random(), (Math.random() - 0.5) * 0.6, COL.sand, 2.5, 1, kill);
    if (Math.random() < 0.4) puff(tA.x, tA.y - 1.2, tA.z, (Math.random() - 0.5), 0.3, (Math.random() - 0.5), COL.dust, 2.2, -0.01);
  }
}
/* Avtopogruzchik: vilka bilan tosh blokni ko'tarish va qo'yish */
function forkLogic(dt) {
  const k = fork; k.forkPt.getWorldPosition(tA);
  if (!k.held) {
    if (k.forkV > 0.05) for (const b of blocks) {
      if (b.delivered || (b.state !== 'ground' && b.state !== 'truck')) continue;
      const p = b.mesh.getWorldPosition(tB), lp = k.group.worldToLocal(tC.copy(p));
      if (Math.abs(lp.x) < 0.6 && lp.z > 1.25 && lp.z < 2.6 && p.y - 0.5 - tA.y > -0.45 && p.y - 0.5 - tA.y < 0.3) {
        if (b.state === 'truck') { scene.attach(b.mesh); settleTruckStones(); }
        b.state = 'fork'; k.held = b; toast('📦 Tosh blok vilkada', '#ffd27a', 'fork', 1.5); playThud(); break;
      }
    }
    return;
  }
  const b = k.held; b.mesh.position.set(tA.x, tA.y + 0.53, tA.z); b.mesh.rotation.set(0, k.yaw, 0);
  if (k.forkV < -0.02) {
    const p = b.mesh.position; let sup = groundTopAt(p.x, p.z, b);
    if (kamaz.bedA < 0.2) { const lp = kamaz.bed.worldToLocal(tC.copy(p)); if (Math.abs(lp.x) < 1.35 && lp.z > 0 && lp.z < 4.3) sup = Math.max(sup, kamaz.bed.localToWorld(tB.set(lp.x, 0.16 + stackTopLocal(lp), lp.z)).y); }
    if (p.y - 0.5 <= sup + 0.08) { b.state = 'fall'; b.vel.set(0, 0, 0); k.held = null; toast("Tosh blok qo'yildi", '#ddd', 'fork', 1.2); }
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
let sandMsgAcc = 0, convMsg = false;
function truckLogic(dt, k = kamaz) {
  const trip = k === kamaz ? tripRef() : null, cap = k.cap(), r = k.lastR, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
  const spillAt = (amt, side) => {
    const n = Math.min(30, 2 + Math.floor(amt * 40)); k.bed.localToWorld(tA.set(side * 1.3, 1.5, 2.2));
    for (let i = 0; i < n; i++) emit(tA.x - fx * (Math.random() - 0.5) * 4, tA.y, tA.z - fz * (Math.random() - 0.5) * 4, k.vx * 0.6 + (Math.random() - 0.5), 0.5, k.vz * 0.6 + (Math.random() - 0.5), COL.sand, 2, 1);
  };
  if (k.bedA < 0.1) {
    const tilt = Math.max(Math.abs(k.roll) - 0.2, 0) + Math.max(Math.abs(k.pitch) - 0.28, 0);
    const bump = Math.max(Math.abs(k.ay) - 9, 0) * 0.02 * Math.min(1, Math.abs(r.vf) / 4);
    const lat = Math.max(Math.abs(r.vf * r.yawRate) - 4.5, 0) * 0.1;
    if (k.sand > 0.05) {
      const full = k.sand / cap, mult = full > 0.8 ? 1 + (full - 0.8) * 4 : full * 1.25, rate = (tilt * 5 + bump + lat) * mult;
      if (rate > 0.01) {
        const amt = Math.min(k.sand, rate * dt); k.sand -= amt; k.syncSand(); spillAt(amt, k.roll > 0 ? -1 : 1); if (trip) trip.spill += amt;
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
  if (k.bedA > 0.35) {
    k.bed.localToWorld(tA.set(0, 0.3, -0.4));
    const dx = tA.x - fx * 1.4, dz = tA.z - fz * 1.4;
    if (k.sand > 0.001) {
      const flow = Math.min(k.sand, dt * (k.bedA - 0.3) * 10); k.sand -= flow; k.syncSand();
      const n = 4 + Math.floor(flow * 50);
      for (let i = 0; i < n; i++) emit(tA.x + (Math.random() - 0.5) * 2, tA.y, tA.z + (Math.random() - 0.5) * 0.6, -fx * (1 + Math.random() * 2), -0.5, -fz * (1 + Math.random() * 2), COL.sand, 2, 1);
      if (Math.random() < 0.5) puff(dx, terrainH(dx, dz) + 0.5, dz, (Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2, COL.dust, 2.5, -0.01);
      const f = fieldAt(dx, dz); if (f) f.add(dx, dz, flow / SAND_DENS, 1.3); else addCone(dx, dz, flow);
      if (inDepot(dx, dz)) { deliverSand(flow); sandMsgAcc += flow; if (sandMsgAcc > 2) { toast(`✅ +${fmt(sandMsgAcc * PRICE_SAND)} so'm (qum)`, '#7ee081', 'sandpay', 1.2); sandMsgAcc = 0; } }
      else if (!inQuarry(dx, dz) && !site.inSite(dx, dz)) { if (trip) trip.spill += flow; toast("⚠ Qum ombordan tashqarida to'kilyapti!", '#ff8a80', 'wrongdump', 3); }
    }
    for (const b of k.stones()) { b.mesh.position.z -= dt * 2.4 * (k.bedA - 0.3); if (b.mesh.position.z < -0.4) dropFromTruck(b, tB.set(k.vx - fx * 2, 0, k.vz - fz * 2)); }
  }
  if (k.bedA < 0.05 && k.sand < 0.05 && sandMsgAcc > 0.01) { toast(`✅ +${fmt(sandMsgAcc * PRICE_SAND)} so'm (qum)`, '#7ee081'); sandMsgAcc = 0; save(); }
  const still = Math.abs(r.vf) < 0.5;
  if (still && (inQuarry(k.x, k.z) || inDepot(k.x, k.z) || Math.hypot(k.x - DEPOT.x + 12, k.z - DEPOT.z - 25) < 8) && k.fuel < 99.5) {
    const add = Math.min(100 - k.fuel, dt * 20);
    if (state.money >= add * FUEL_PRICE) { k.fuel += add; state.money -= add * FUEL_PRICE; toast("⛽ Yoqilg'i quyilmoqda", '#8fd3ff', 'fuel', 3); }
  }
  // Karyer uyumi kamaysa — konveyer to'ldiradi
  if (k === kamaz && quarryF.volume() < QUARRY_VOL0 * 0.6) {
    const e = G.conveyorEnd; quarryF.add(e.x, e.z, dt * 0.45, 1.4);
    for (let i = 0; i < 4; i++) emit(e.x + (Math.random() - 0.5) * 0.6, e.y, e.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.4, -0.5, (Math.random() - 0.5) * 0.4, COL.sand, 3, 1);
    if (!convMsg) { convMsg = true; toast('🏭 Konveyer qum uyumini to\'ldirmoqda', '#ffd27a'); }
  } else convMsg = false;
}

function towVehicle(v) {
  if (v === kamaz) {
    for (const b of kamaz.stones()) { scene.attach(b.mesh); b.state = 'fall'; b.vel.set(0, 0, 0); b.mesh.position.set(YARD[0].x + (Math.random() - 0.5) * 3, 6, YARD[0].z - 4); }
    kamaz.sand = 0; kamaz.syncSand(); kamaz.bedA = 0; kamaz.fuel = Math.max(kamaz.fuel, 35);
  }
  if (v === adt) { adt.sand = 0; adt.syncSand(); adt.bedA = 0; adt.fuel = Math.max(adt.fuel, 35); }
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
  tow = { a, b: best.b, front: best.f, stuck0: best.b.sink, L: Math.max(3, bd + 0.3), mesh: new THREE.Mesh(new THREE.BufferGeometry(), towMat) };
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
    const resist = massOf(b) * (0.25 + 1.5 * b.sink) + (b.closed ? 2 : 0);
    const share = strength > resist * 0.6 ? clamp(resist / (strength + resist), 0.1, 0.85) : 1;
    a.x += nx * -ex * share; a.z += nz * -ex * share;
    if (share >= 1) {
      a.vx *= 0.5; a.vz *= 0.5; if (a.spd !== undefined) a.spd *= 0.6;
      if (a === active && Math.abs(readInput(a).y) > 0.1) toast(`⛓ ${a.name} kuchi yetmayapti — buldozer bilan torting!`, '#ff8a80', 'weak', 3);
      if (Math.random() < 0.6) emit(a.x - Math.sin(a.yaw) * a.halfL, a.group.position.y + 0.3, a.z - Math.cos(a.yaw) * a.halfL, (Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2, COL.mud, 1.2, 1);
    } else {
      const mv = ex * (1 - share);
      b.x += nx * mv; b.z += nz * mv; b.towSpd = mv / Math.max(dt, 1e-3);
      const want = Math.atan2(nx, nz) + (tow.front ? 0 : Math.PI);
      b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * Math.min(1, mv * 0.12);
      if (b.sink > 0.02) { b.sink = Math.max(0, b.sink - mv * 0.22); if (Math.random() < 0.5) emit(b.x, b.group.position.y + 0.2, b.z, (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3, COL.mud, 1.2, 1); }
      if (b.sink > 0.3) toast(`⛓ ${b.name} botqoqdan sug'urib olinmoqda...`, '#ffd27a', 'pulling', 3);
      if (tow.stuck0 > 0.5 && b.sink < 0.05) { tow.stuck0 = 0; state.tows = (state.tows || 0) + 1; state.money += 6000; toast(`🛟 ${b.name} qutqarildi! +6 000 so'm`, '#7ee081'); chime(); }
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
  if (!started) return;
  keys[e.code] = true; if (e.repeat) return;
  const dg = /^Digit([0-9])$/.exec(e.code); if (dg) setActive(dg[1] === '0' ? 9 : +dg[1] - 1);
  if (e.code === 'Tab') setActive((vehicles.indexOf(active) + 1) % vehicles.length);
  if (e.code === 'Space' && active === crane) hookToggle();
  if (e.code === 'Space' && active === loader) timber.grip();
  if (e.code === 'KeyU' && active === fura) timber.unload();
  if (e.code === 'KeyK') towToggle();
  if (e.code === 'KeyC') { cam.yawOff = 0; cam.zoom = 1; cam.pitch = 0.32; cam.lookYaw = 0; cam.lookPitch = 0; }
  if (e.code === 'KeyV') toggleCam();
  if (e.code === 'KeyH') toggleHelp();
  if (e.code === 'KeyG') openGarage();
  if (e.code === 'KeyT') towVehicle(active);
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyB') toggleMap();
  if (e.code === 'KeyN') horn();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space' && (active === kamaz || active === fura || active === adt)) airBrake(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function readInput(v) {
  const b = c => keys[c] ? 1 : 0;
  const inp = { x: b('KeyD') - b('KeyA') + joy.x, y: b('KeyW') - b('KeyS') + joy.y, brake: !!keys.Space, dumpUp: !!keys.KeyX, dumpDown: !!keys.KeyZ,
    swing: b('ArrowLeft') - b('ArrowRight'), boom: b('ArrowUp') - b('ArrowDown'), stick: b('KeyF') - b('KeyR'), bucket: b('KeyQ') - b('KeyE'),
    cable: b('KeyF') - b('KeyR'), tele: b('KeyE') - b('KeyQ'), rot: b('KeyE') - b('KeyQ'), blade: 0 };
  if (v === dozer) { inp.blade = b('ArrowUp') - b('ArrowDown'); inp.x += b('ArrowRight') - b('ArrowLeft'); }
  if (v === kamaz || v === fura || v === tractor || v === adt) { inp.x += b('ArrowRight') - b('ArrowLeft'); inp.y += b('ArrowUp') - b('ArrowDown'); }
  if (v !== kamaz && v !== fura && v !== tractor && v !== adt) inp.brake = false;
  inp.x = clamp(inp.x, -1, 1); inp.y = clamp(inp.y, -1, 1); return inp;
}

/* ---------------- Kamera ---------------- */
const cam = { yaw: 0, pitch: 0.32, zoom: 1, yawOff: 0, mode: 'orbit', lookYaw: 0, lookPitch: 0, t: new THREE.Vector3() };
const ptrs = new Map(); let pinch0 = 0;
canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); } });
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  if (ptrs.size === 2) {
    p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch0) cam.zoom = clamp(cam.zoom * pinch0 / d, 0.35, 2.6); pinch0 = d; return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (cam.mode === 'cab') { cam.lookYaw = clamp(cam.lookYaw - dx * 0.005, -2.4, 2.4); cam.lookPitch = clamp(cam.lookPitch - dy * 0.004, -1, 0.8); }
  else { cam.yawOff -= dx * 0.006; cam.pitch = clamp(cam.pitch + dy * 0.004, 0.04, 1.35); }
});
const endPtr = e => { ptrs.delete(e.pointerId); pinch0 = 0; };
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = clamp(cam.zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.35, 2.6); }, { passive: false });
canvas.addEventListener('dblclick', () => { cam.yawOff = 0; cam.lookYaw = 0; cam.lookPitch = 0; });
function toggleCam() { cam.mode = cam.mode === 'orbit' ? 'cab' : 'orbit'; cam.lookYaw = 0; cam.lookPitch = 0; toast(cam.mode === 'cab' ? '🎥 Kabina ichidan' : '🎥 Tashqaridan', '#ddd', 'cam', 0.3); }
$('camBtn').onclick = toggleCam;
function updateCamera(dt, first) {
  const v = active;
  const cabOn = cam.mode === 'cab';
  if (MAT.glass.opacity !== (cabOn ? 0.12 : 0.55)) { MAT.glass.opacity = cabOn ? 0.12 : 0.55; MAT.glass.color.setHex(cabOn ? 0x6a7c88 : 0x0b141c); }
  if (cabOn) {
    const cv = v.cabView(), fr = cv.frame; fr.updateMatrixWorld(true);
    const hb = headBob(v, dt || 1 / 60);
    const pos = fr.localToWorld(tA.set(cv.pos[0] + hb.x, cv.pos[1] + hb.y, cv.pos[2] + hb.z));
    const yy = cam.lookYaw, pp = cam.lookPitch + cv.pitch;
    tB.set(Math.sin(yy) * Math.cos(pp), Math.sin(pp), Math.cos(yy) * Math.cos(pp)).transformDirection(fr.matrixWorld);
    camera.up.set(0, 1, 0).applyAxisAngle(tB, hb.roll);
    camera.position.copy(pos); camera.lookAt(tC.copy(pos).add(tB)); camera.up.set(0, 1, 0);
    if (camera.near !== 0.03) { camera.near = 0.03; camera.updateProjectionMatrix(); }
    cam.t.copy(pos);
  } else {
    if (camera.near !== 0.1) { camera.near = 0.1; camera.updateProjectionMatrix(); }
    camera.up.set(0, 1, 0);
    tA.set(v.group.position.x, v.group.position.y + v.camH, v.group.position.z);
    if (first) cam.t.copy(tA); else cam.t.lerp(tA, 1 - Math.exp(-7 * dt));
    let d = v.yaw + v.swing + cam.yawOff - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    cam.yaw += first ? d : d * (1 - Math.exp(-3 * dt));
    const dist = v.camD * cam.zoom, cp = Math.cos(cam.pitch);
    camera.position.set(cam.t.x - Math.sin(cam.yaw) * cp * dist, cam.t.y + Math.sin(cam.pitch) * dist, cam.t.z - Math.cos(cam.yaw) * cp * dist);
    const gy = terrainH(camera.position.x, camera.position.z) + 1.2; if (camera.position.y < gy) camera.position.y = gy;
    camera.lookAt(cam.t);
  }
  sky.position.copy(camera.position); clouds.position.copy(camera.position);
  sun.position.copy(cam.t).addScaledVector(SUN_DIR, 160); sun.target.position.copy(cam.t);
}

/* ---------------- Ovoz ---------------- */
let actx = null, master, engOsc, engOsc2, engGain, lfo, hydOsc, hydGain, rainGain, beepGain, soundOn = true;
function noiseBuf(sec) { const b = actx.createBuffer(1, actx.sampleRate * sec, actx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function initAudio() {
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain(); master.gain.value = 0.7; master.connect(actx.destination);
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.connect(master);
    engGain = actx.createGain(); engGain.gain.value = 0; engGain.connect(lp);
    engOsc = actx.createOscillator(); engOsc.type = 'sawtooth'; engOsc.connect(engGain); engOsc.start();
    engOsc2 = actx.createOscillator(); engOsc2.type = 'square'; const g2 = actx.createGain(); g2.gain.value = 0.5; engOsc2.connect(g2); g2.connect(engGain); engOsc2.start();
    lfo = actx.createOscillator(); lfo.frequency.value = 12; const lg = actx.createGain(); lg.gain.value = 0.03; lfo.connect(lg); lg.connect(engGain.gain); lfo.start();
    const rumble = actx.createBufferSource(); rumble.buffer = noiseBuf(2); rumble.loop = true; const rf = actx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 160; const rg = actx.createGain(); rg.gain.value = 0.35; rumble.connect(rf); rf.connect(rg); rg.connect(engGain); rumble.start();
    hydGain = actx.createGain(); hydGain.gain.value = 0; hydGain.connect(master);
    hydOsc = actx.createOscillator(); hydOsc.type = 'triangle'; hydOsc.frequency.value = 180; hydOsc.connect(hydGain); hydOsc.start();
    const noise = actx.createBufferSource(); noise.buffer = noiseBuf(2); noise.loop = true;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2500; bp.Q.value = 0.4;
    rainGain = actx.createGain(); rainGain.gain.value = 0; noise.connect(bp); bp.connect(rainGain); rainGain.connect(master); noise.start();
    beepGain = actx.createGain(); beepGain.gain.value = 0; beepGain.connect(master);
    const bo = actx.createOscillator(); bo.type = 'square'; bo.frequency.value = 1150; const bf = actx.createGain(); bf.gain.value = 0.06; bo.connect(bf); bf.connect(beepGain); bo.start();
  } catch { actx = null; }
}
function burst(freq, type, dur, vol, delay = 0) {
  if (!actx || !soundOn) return;
  const s = actx.createBufferSource(); s.buffer = noiseBuf(dur);
  const f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = actx.createGain(); const t = actx.currentTime + delay; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
const thunder = () => burst(160, 'lowpass', 2.5, 0.9, 0.6 + Math.random());
const airBrake = () => { if (Math.abs(active.vf) < 1.5) burst(3500, 'highpass', 0.6, 0.18); };
const playThud = () => burst(220, 'lowpass', 0.35, 0.5);
function horn() {
  if (!actx || !soundOn) return; const at = actx.currentTime, g = actx.createGain(), f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.22, at + 0.03); g.gain.setValueAtTime(0.22, at + 0.55); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.75);
  for (const fr of active === dozer ? [196, 247] : [311, 392]) { const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(at); o.stop(at + 0.8); }
  f.connect(g); g.connect(master);
}
function toggleSound() { soundOn = !soundOn; $('sndBtn').textContent = soundOn ? '🔊' : '🔇'; if (master) master.gain.value = soundOn ? 0.7 : 0; }
$('sndBtn').onclick = toggleSound;
function updateAudio(rainI, t) {
  if (!actx) return;
  const at = actx.currentTime, v = active, sp = Math.abs(v.vf || v.spd || 0), rpm = 34 + sp * 2.4 + v.thr * 24;
  engOsc.frequency.setTargetAtTime(rpm, at, 0.1); engOsc2.frequency.setTargetAtTime(rpm / 2, at, 0.1); lfo.frequency.setTargetAtTime(rpm / 3, at, 0.1);
  engGain.gain.setTargetAtTime(0.05 + v.thr * 0.08 + v.arm * 0.03, at, 0.1);
  hydGain.gain.setTargetAtTime(v.arm ? 0.022 : 0, at, 0.08); hydOsc.frequency.setTargetAtTime(v.arm ? 210 : 150, at, 0.2);
  rainGain.gain.setTargetAtTime(rainI * 0.22, at, 0.3);
  const rev = (v === kamaz || v === crane || v === fura || v === wl || v === fork || v === tractor || v === adt) && v.vf < -0.3 || ((v === exc || v === dozer || v === loader) && v.spd < -0.3);
  beepGain.gain.setTargetAtTime(rev && (t % 1) < 0.5 ? 1 : 0, at, 0.01);
}

/* ---------------- HUD ---------------- */
const HELP = {
  Kamaz: `<h4>🚛 Kamaz</h4><kbd>W</kbd>/<kbd>S</kbd> yoki <kbd>↑</kbd>/<kbd>↓</kbd> — gaz / orqaga<br><kbd>A</kbd>/<kbd>D</kbd> yoki <kbd>←</kbd>/<kbd>→</kbd> — rul<br><kbd>Space</kbd> — tormoz<br><kbd>X</kbd> — kuzovni ko'tarish (to'kish), <kbd>Z</kbd> — tushirish`,
  Ekskavator: `<h4>🚜 Ekskavator</h4><kbd>W</kbd>/<kbd>S</kbd> — yurish, <kbd>A</kbd>/<kbd>D</kbd> — burilish<br><kbd>←</kbd>/<kbd>→</kbd> — kabinani aylantirish<br><kbd>↑</kbd>/<kbd>↓</kbd> — strelani ko'tarish / tushirish<br><kbd>R</kbd>/<kbd>F</kbd> — dastani uzatish / tortish<br><kbd>Q</kbd> — cho'mich bilan olish, <kbd>E</kbd> — to'kish`,
  Kran: `<h4>🏗️ Kran</h4><kbd>W</kbd>/<kbd>S</kbd>, <kbd>A</kbd>/<kbd>D</kbd> — haydash<br><kbd>←</kbd>/<kbd>→</kbd> — aylantirish, <kbd>↑</kbd>/<kbd>↓</kbd> — strela<br><kbd>E</kbd>/<kbd>Q</kbd> — strelani uzaytirish / qisqartirish<br><kbd>R</kbd>/<kbd>F</kbd> — trosni ko'tarish / tushirish<br><kbd>Space</kbd> — toshni ilish / qo'yib yuborish<br><small>Strela ishlatilganda tayanchlar avtomatik tushadi</small>`,
  Buldozer: `<h4>🚧 Buldozer</h4><kbd>W</kbd>/<kbd>S</kbd> — yurish, <kbd>A</kbd>/<kbd>D</kbd> — burilish<br><kbd>↑</kbd>/<kbd>↓</kbd> — otvalni ko'tarish / tushirish<br>Otvalni tushirib oldinga yuring — tuproq surilib to'planadi<br>Daraxtga tirab yursangiz — yiqiladi, xarsanglarni surasiz<br><small>Qurilish maydonida nivelir nuqtalari: 🟢 me'yor, 🔴 kesing, 🔵 to'ldiring</small>`,
  Lesovoz: `<h4>🚚 Lesovoz</h4><kbd>W</kbd>/<kbd>S</kbd> — gaz / orqaga, <kbd>A</kbd>/<kbd>D</kbd> — rul, <kbd>Space</kbd> — tormoz<br><kbd>U</kbd> — lesopilkada xodalarni tushirish<br><small>O'rmon xo'jaligida yog'och krani ortib beradi. Botqoqda yuklangan fura botib qolishi mumkin!</small>`,
  'Frontal yuklagich': `<h4>🪣 Frontal yuklagich</h4><kbd>W</kbd>/<kbd>S</kbd> — yurish, <kbd>A</kbd>/<kbd>D</kbd> — rul (sharnirli rama)<br><kbd>↑</kbd>/<kbd>↓</kbd> — strelani ko'tarish / tushirish<br><kbd>Q</kbd> — cho'michni bukish (olish), <kbd>E</kbd> — to'kish<br><small>Cho'michni yerga tushirib uyumga haydang — qum to'ladi. Kamaz ustiga ko'tarib <kbd>E</kbd> bilan to'king</small>`,
  Samosval: `<h4>🚚 Sharnirli samosval (6×6)</h4><kbd>W</kbd>/<kbd>S</kbd> yoki <kbd>↑</kbd>/<kbd>↓</kbd> — gaz / orqaga<br><kbd>A</kbd>/<kbd>D</kbd> — rul (rama o'rtasidan bukiladi), <kbd>Space</kbd> — tormoz<br><kbd>X</kbd> — kuzovni ko'tarish, <kbd>Z</kbd> — tushirish<br><small>22 t sig'im, olti g'ildirak — loy va qiyalikda Kamazdan yaxshi yuradi. Ekskavator yoki frontal yuklagich bilan orting</small>`,
  Traktor: `<h4>🌾 Traktor</h4><kbd>W</kbd>/<kbd>S</kbd> yoki <kbd>↑</kbd>/<kbd>↓</kbd> — gaz / orqaga<br><kbd>A</kbd>/<kbd>D</kbd> yoki <kbd>←</kbd>/<kbd>→</kbd> — rul, <kbd>Space</kbd> — tormoz<br><small>Katta g'ildiraklar loyda yaxshi yuradi. Botib qolgan texnikani <kbd>K</kbd> — tros bilan torting</small>`,
  Avtopogruzchik: `<h4>📦 Avtopogruzchik</h4><kbd>W</kbd>/<kbd>S</kbd> — yurish, <kbd>A</kbd>/<kbd>D</kbd> — rul (orqa g'ildiraklar)<br><kbd>↑</kbd>/<kbd>↓</kbd> — vilkalarni ko'tarish / tushirish<br><small>Vilkani tosh blok ostiga kiritib ko'taring, Kamaz kuzoviga olib borib tushiring</small>`,
  "Yog'och krani": `<h4>🦾 Yog'och krani</h4><kbd>W</kbd>/<kbd>S</kbd>, <kbd>A</kbd>/<kbd>D</kbd> — yurish<br><kbd>←</kbd>/<kbd>→</kbd> — aylantirish, <kbd>↑</kbd>/<kbd>↓</kbd> — strela<br><kbd>R</kbd>/<kbd>F</kbd> — dasta, <kbd>Q</kbd>/<kbd>E</kbd> — changakni burish<br><kbd>Space</kbd> — changakni yopish (ushlash) / ochish`
};
function toggleHelp(on) { const h = $('help'), v = on ?? h.classList.contains('hide'); h.classList.toggle('hide', !v); $('helpBtn').innerHTML = v ? '✖ Yopish<kbd>H</kbd>' : '❔ Boshqaruv<kbd>H</kbd>'; }
$('helpBtn').onclick = () => toggleHelp();
const COMMON = `<br><br><kbd>1</kbd>…<kbd>9</kbd> / <kbd>Tab</kbd> — texnika · <kbd>K</kbd> — tros (tortish) · <kbd>N</kbd> — signal · <kbd>V</kbd> — kabina kamerasi · <kbd>C</kbd> — kamerani tiklash<br><kbd>G</kbd> — garaj · <kbd>T</kbd> — evakuator · <kbd>H</kbd> — yordam · <kbd>M</kbd> — ovoz · <kbd>B</kbd> — xarita`;
/* Boshqaruv paneli: 'v' — tik rokker (▲/▼), 'h' — gorizontal rokker, 'b' — dumaloq tugma */
const PAD = {
  Kamaz: [['v', 'Kuzov', 'KeyX', 'KeyZ', 'X', 'Z'], ['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Ekskavator: [['h', 'Burish', 'ArrowLeft', 'ArrowRight', '←', '→'], ['v', 'Strela', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['v', 'Dasta', 'KeyR', 'KeyF', 'R', 'F'], ['h', "Cho'mich", 'KeyQ', 'KeyE', 'Q', 'E', 'Olish', "To'kish"], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Kran: [['h', 'Burish', 'ArrowLeft', 'ArrowRight', '←', '→'], ['v', 'Strela', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['v', 'Tros', 'KeyR', 'KeyF', 'R', 'F'], ['v', 'Uzunlik', 'KeyE', 'KeyQ', 'E', 'Q'], ['b', '🪝', 'Ilgak', '!hook', 'Space', 'gold'], ['b', '⛓', 'Tortish', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Buldozer: [['v', 'Otval', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K', 'gold'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Lesovoz: [['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '🪵', 'Tushirish', '!unload', 'U', 'gold'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  'Frontal yuklagich': [['v', 'Strela', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['h', "Cho'mich", 'KeyQ', 'KeyE', 'Q', 'E', 'Olish', "To'kish"], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Samosval: [['v', 'Kuzov', 'KeyX', 'KeyZ', 'X', 'Z'], ['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Traktor: [['b', '🛑', 'Tormoz', 'Space', 'Space', 'red'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K', 'gold'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  Avtopogruzchik: [['v', 'Vilka', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['b', '📯', 'Signal', '!horn', 'N'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']],
  "Yog'och krani": [['h', 'Burish', 'ArrowLeft', 'ArrowRight', '←', '→'], ['v', 'Strela', 'ArrowUp', 'ArrowDown', '↑', '↓'], ['v', 'Dasta', 'KeyR', 'KeyF', 'R', 'F'], ['h', 'Rotator', 'KeyQ', 'KeyE', 'Q', 'E'], ['b', '✊', 'Changak', '!grip', 'Space', 'gold'], ['b', '⛓', 'Tros', '!tow', 'K'], ['b', '🎥', 'Kamera', '!cam', 'V']]
};
const ACT = { '!horn': () => horn(), '!hook': () => hookToggle(), '!cam': () => toggleCam(), '!tow': () => towToggle(), '!unload': () => timber.unload(), '!grip': () => timber.grip() };
function holdBtn(b, code) {
  const down = e => { e.preventDefault(); b.classList.add('act'); navigator.vibrate?.(8); if (ACT[code]) ACT[code](); else keys[code] = true; };
  const up = e => { if (!b.classList.contains('act')) return; e.preventDefault(); b.classList.remove('act'); if (!ACT[code]) keys[code] = false; if (code === 'Space' && (active === kamaz || active === fura || active === adt)) airBrake(); };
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
  c.fillStyle = '#4a6b35'; c.fillRect(0, 0, 480, 240);
  c.fillStyle = 'rgba(80,120,180,.35)'; c.fillRect(X(-150), 0, 180 * S, 240);
  c.fillStyle = '#3a3a26'; c.fillRect(X(88), 0, 80 * S, 240);
  c.fillStyle = '#9c8b6c'; c.fillRect(X(-300), Z(-75), 132 * S, 150 * S);
  c.fillStyle = '#9a9a96'; c.beginPath(); c.arc(X(DEPOT.x), Z(DEPOT.z), 30 * S, 0, 7); c.fill();
  c.strokeStyle = '#c9b38a'; c.lineWidth = 7; c.beginPath();
  for (let x = -200; x <= 240; x += 4) { const px = X(x), pz = Z(roadZ(x)); x === -200 ? c.moveTo(px, pz) : c.lineTo(px, pz); } c.stroke();
  c.fillStyle = '#e0c080'; c.beginPath(); c.arc(X(PILE.x), Z(PILE.z), PILE.r * S, 0, 7); c.fill();
  c.strokeStyle = '#ffcc00'; c.lineWidth = 3; c.beginPath(); c.arc(X(DEPOT.x), Z(DEPOT.z), DEPOT.r * S, 0, 7); c.stroke();
  c.font = 'bold 16px system-ui'; c.fillStyle = '#fff'; c.fillText('KARYER', X(-285), Z(-62)); c.fillText('OMBOR', X(220), Z(DEPOT.z - 26));
  c.fillStyle = '#cfe6ff'; c.fillText("YOMG'IR", X(-80), 20); c.fillStyle = '#e8e0a0'; c.fillText('BOTQOQ', X(100), 230);
  c.strokeStyle = '#8a7a5a'; c.lineWidth = 5; c.beginPath(); c.moveTo(X(LOG.x), Z(roadZ(LOG.x))); c.lineTo(X(LOG.x), Z(LOG.z)); c.stroke();
  c.fillStyle = '#2f5a2a'; c.beginPath(); c.arc(X(LOG.x), Z(LOG.z), LOG.r * S, 0, 7); c.fill(); c.strokeStyle = '#9ccc65'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#8a6a48'; c.beginPath(); c.arc(X(SAW.x), Z(SAW.z), SAW.r * S, 0, 7); c.fill(); c.strokeStyle = '#ffb74d'; c.stroke();
  c.fillStyle = '#a8714a'; c.fillRect(X(SITE.x - SITE.w / 2), Z(SITE.z - SITE.w / 2), SITE.w * S, SITE.w * S); c.strokeStyle = '#ff9800'; c.lineWidth = 2; c.strokeRect(X(SITE.x - SITE.w / 2), Z(SITE.z - SITE.w / 2), SITE.w * S, SITE.w * S);
  c.font = 'bold 13px system-ui'; c.fillStyle = '#ffe0b2'; c.fillText('QURILISH', X(SITE.x) - 30, Z(SITE.z) + 5);
  c.fillStyle = '#c62828'; c.fillRect(X(CRUSH.x - 5), Z(CRUSH.z - 1.6), 15 * S, 3.2 * S + 1); c.font = 'bold 10px system-ui'; c.fillStyle = '#ffcdd2'; c.fillText('DROBILKA', X(CRUSH.x) - 22, Z(CRUSH.z) - 5);
  c.fillStyle = '#5d7d33'; c.fillRect(X(DALA.x - DALA.w / 2), Z(DALA.z - DALA.d / 2), DALA.w * S, DALA.d * S); c.strokeStyle = '#c5e1a5'; c.strokeRect(X(DALA.x - DALA.w / 2), Z(DALA.z - DALA.d / 2), DALA.w * S, DALA.d * S);
  c.fillStyle = '#f1f8e9'; c.fillText('DALA', X(DALA.x) - 16, Z(DALA.z) + 5);
  c.font = 'bold 13px system-ui'; c.fillStyle = '#d8f5c0'; c.fillText("O'RMON", X(LOG.x) - 24, Z(LOG.z) - 16); c.fillStyle = '#ffe0b2'; c.fillText('LESOPILKA', X(SAW.x) - 34, Z(SAW.z) + 28);
}
function drawMini() {
  const S = 0.8, X = x => (x + 300) * S, Z = z => (z + 150) * S;
  mctx.drawImage(miniBg, 0, 0); mctx.fillStyle = '#bbb';
  if (site.job) { const j = site.job; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2;
    if (j.path) { mctx.lineWidth = 3; mctx.beginPath(); j.path.forEach(([x, z], i) => i ? mctx.lineTo(X(x), Z(z)) : mctx.moveTo(X(x), Z(z))); mctx.stroke(); }
    else mctx.strokeRect(X(j.x - j.w / 2), Z(j.z - j.d / 2), j.w * S, j.d * S); }
  for (const b of blocks) if (b.state === 'ground' && !b.delivered) { const p = b.mesh.position; mctx.fillRect(X(p.x) - 2, Z(p.z) - 2, 4, 4); }
  mctx.strokeStyle = '#4f9cff'; mctx.lineWidth = 3; mctx.beginPath(); mctx.moveTo(X(fura.x), Z(fura.z)); mctx.lineTo(X(fura.R.x), Z(fura.R.z)); mctx.stroke();
  for (const v of vehicles) {
    const on = v === active; mctx.save(); mctx.translate(X(v.x), Z(v.z)); mctx.rotate(-v.yaw);
    mctx.fillStyle = v === kamaz ? '#ff7a2a' : v === exc ? '#ffd000' : v === crane ? '#ffe680' : v === dozer ? '#f5b800' : v === fura ? '#4f9cff' : '#5fd17a'; mctx.strokeStyle = on ? '#fff' : '#000'; mctx.lineWidth = on ? 3 : 1.5;
    mctx.beginPath(); mctx.moveTo(0, 9); mctx.lineTo(6, -6); mctx.lineTo(-6, -6); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
  }
}
function updateHUD() {
  $('money').textContent = `💰 ${fmt(state.money)} so'm`;
  const n = need(state.lvl);
  let mh = `Buyurtma <b>${state.lvl}</b>: qum <b>${state.gotSand.toFixed(1)}</b>/${n.sand} t · tosh <b>${state.gotStones}</b>/${n.stones} · xoda <b>${state.gotLogs}</b>/${n.logs}`;
  if (trip) mh += ` · 🚛 reys <b>${mmss(time - trip.t0)}</b>`;
  if (rush) mh += ` · <span class="rush${rush.left < 60 ? ' hot' : ''}">⚡ ${rush.kind === 'sand' ? rush.got.toFixed(1) + '/' + rush.amt + ' t' : rush.got + '/' + rush.amt + (rush.kind === 'log' ? ' xoda' : ' tosh')} ${mmss(rush.left)}</span>`;
  $('mission').innerHTML = mh;
  { const h = state.hour ?? 9, hh = Math.floor(h), mm = Math.floor((h - hh) * 6) * 10, nt = h < 5.5 || h > 19.5;
    $('clock').textContent = `${nt ? '🌙' : h < 7.5 || h > 17.5 ? '🌇' : '☀️'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    if (nt !== G.wasNight) { if (G.wasNight !== undefined) toast(nt ? "🌙 Tun tushdi — faralar yoqildi, ehtiyot bo'ling" : '🌅 Tong otdi!', '#cfe3ff'); G.wasNight = nt; } }
  const v = active; $('vname').textContent = `${v.icon} ${v.name}`;
  let html = `Tezlik: <b>${Math.abs((v.spd !== undefined && v.beltMats ? v.spd : v.vf) * 3.6).toFixed(0)}</b> km/soat<br>`, status = '';
  if (v === adt) {
    const load = adt.loadT(), cap = adt.cap();
    html += `Yoqilg'i: ${adt.fuel.toFixed(0)} L<div class="bar"><i style="width:${adt.fuel}%;background:#4fc3f7"></i></div>`;
    html += `Yuk: <b>${load.toFixed(1)}</b> / ${cap} t qum<div class="bar"><i style="width:${Math.min(100, load / cap * 100)}%;background:#ffb74d"></i></div>`;
    if (adt.bedA > 0.05) html += `Kuzov: ${(adt.bedA * 100).toFixed(0)}%<br>`;
    if (adt.fuel <= 0) status = "Yoqilg'i tugadi! T — evakuator";
  } else if (v === kamaz) {
    const load = kamaz.loadT(), cap = kamaz.cap();
    html += `Yoqilg'i: ${kamaz.fuel.toFixed(0)} L<div class="bar"><i style="width:${kamaz.fuel}%;background:#4fc3f7"></i></div>`;
    html += `Yuk: <b>${load.toFixed(1)}</b> / ${cap} t (qum ${kamaz.sand.toFixed(1)} t, tosh ${kamaz.stones().length})<div class="bar"><i style="width:${Math.min(100, load / cap * 100)}%;background:${load > cap ? '#ef5350' : '#ffb74d'}"></i></div>`;
    if (kamaz.bedA > 0.05) html += `Kuzov: ${(kamaz.bedA / 0.9 * 100).toFixed(0)}%<br>`;
    if (kamaz.fuel <= 0) status = "Yoqilg'i tugadi! T — evakuator"; else if (kamaz.fuel < 15) status = "Yoqilg'i kam! Karyer yoki omborda to'xtang";
    if (load > cap) status = 'Ortiqcha yuk! Botqoqda botib qolish xavfi';
  } else if (v === exc) {
    html += `Cho'mich: <b>${(exc.load * SAND_DENS).toFixed(1)}</b> / ${SAND_DENS} t<div class="bar"><i style="width:${exc.load * 100}%;background:#ffd000"></i></div>`;
    html += `Kamazda: ${kamaz.sand.toFixed(1)} t qum · Uyum: ${(quarryF.volume() / QUARRY_VOL0 * 100).toFixed(0)}%`;
  } else if (v === dozer) {
    html += `Otval: <b>${dozer.bladeH < 0 ? 'qumni kesmoqda' : dozer.bladeH > 0.7 ? "ko'tarilgan" : 'ish holatida'}</b> (${(dozer.bladeH * 100).toFixed(0)} sm)<div class="bar"><i style="width:${(dozer.bladeH + 0.22) / 1.27 * 100}%;background:#f5b800"></i></div>`;
    { const pc = Math.min(100, dozer.load / 6 * 100); html += `Otval oldida: <b>${dozer.load.toFixed(1)} m³</b>${pc >= 100 ? " — <b style='color:#ef5350'>to'la!</b>" : ''}<div class="bar"><i style="width:${pc}%;background:${pc >= 100 ? '#ef5350' : '#ffb74d'}"></i></div>`; }
  } else if (v === fura) {
    html += `Xodalar: <b>${fura.nLogs}</b> / ${fura.cap()} (${(fura.nLogs * LOG_T).toFixed(1)} t)<div class="bar"><i style="width:${fura.nLogs / fura.cap() * 100}%;background:#8d6e63"></i></div>`;
    if (ftrip) html += `🚚 Reys: <b>${mmss(time - ftrip.t0)}</b><br>`;
    html += timber.unloading ? '🪵 Tushirilmoqda...' : fura.nLogs ? "Lesopilkaga eltib, jigarrang doirada <b>U</b>" : "O'rmon xo'jaligida yog'och kranini kuting";
  } else if (v === loader) {
    html += `Changak: <b>${loader.closed ? '✊ yopiq' : '🖐 ochiq'}</b> · ushlangan: <b>${loader.held}</b> ta xoda<br>Lesovozda: ${fura.nLogs}/${fura.cap()} · Uyumda: ${timber.logs.filter(o => o.state === 'ground' && !o.sold).length}`;
  } else if (v === wl) {
    html += `Cho'mich: <b>${(wl.load * SAND_DENS).toFixed(1)}</b> / ${(wl.cap * SAND_DENS).toFixed(1)} t<div class="bar"><i style="width:${wl.load / wl.cap * 100}%;background:#ffd000"></i></div>Strela: ${wl.lift > 0.5 ? "yuqorida" : wl.lift < -0.3 ? 'pastda' : "o'rtada"} · Kamazda: ${kamaz.sand.toFixed(1)} t`;
  } else if (v === tractor) {
    html += `Loyda yaxshi yuradi · tortish kuchi: <b>${tractor.pull}</b><br><small>Botib qolgan texnika yoniga borib <b>K</b> — tros</small>`;
  } else if (v === fork) {
    html += `Vilka: <b>${fork.forkH.toFixed(1)} m</b><div class="bar"><i style="width:${fork.forkH / 3.6 * 100}%;background:#ffb74d"></i></div>Yuk: <b>${fork.held ? '🪨 tosh blok' : "bo'sh"}</b> · Kamazda tosh: ${kamaz.stones().length}`;
  } else {
    html += `Ilgak: <b>${crane.held ? '🪨 tosh' : "bo'sh"}</b><br>Tros: ${crane.cable.toFixed(1)} m · strela: ${(9 + crane.ext).toFixed(1)} m<br>Tayanchlar: ${crane.out > 0.95 ? '✅ tushirilgan' : crane.out > 0.02 ? '⏳ ...' : "yig'ilgan"}`;
  }
  if (tow) html += `<br>⛓ Tros: ${tow.a.icon} → ${tow.b.icon} ${tow.b.name}`;
  if (v.sink > 0.85) status = 'Botib qoldi! Boshqa texnika bilan K — tros, yoki T — evakuator';
  else if (v.sink > 0.4) status = 'Botib ketyapti! Tezlikni oshiring!';
  if (!status && surface(v.x, v.z).rain > 0.3) status = "🌧️ Yo'l sirpanchiq — ehtiyot bo'ling";
  const sh = site.hud(v); if (sh) html += `<div style="margin-top:5px">${sh}</div>`;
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
$('resetGame').onclick = () => { if (confirm("Barcha natijalar o'chiriladi. Davom etasizmi?")) { localStorage.removeItem(SAVE_KEY); location.reload(); } };
function toggleMap(on) {
  const m = $('mini'), v = on ?? m.classList.contains('off'); m.classList.toggle('off', !v); $('mapBtn').classList.toggle('on', v);
  try { localStorage.setItem('yuk3d_map', v ? '1' : '0'); } catch (e) {}
}
$('mapBtn').onclick = () => toggleMap();
if (localStorage.getItem('yuk3d_map') === '1') toggleMap(true);
$('fsBtn').onclick = () => { const d = document.documentElement; if (!document.fullscreenElement) (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d).then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch?.(() => {}); else document.exitFullscreen?.(); };

/* ---------------- PWA ---------------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('installBtn').classList.remove('hide'); });
$('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('installBtn').classList.add('hide'); };

/* ---------------- Asosiy sikl ---------------- */
let started = false;
$('startBtn').disabled = false; $('startBtn').textContent = 'Boshlash ▶';
$('startBtn').onclick = () => {
  started = true; $('intro').classList.add('hide'); initAudio();
  if (isTouch) $('fsBtn').click();
  toast('Ekskavator bilan Kamazga qum yuklang!', '#ffc94d');
  if (!isTouch && !localStorage.getItem('yuk3d_helpSeen')) { toggleHelp(true); localStorage.setItem('yuk3d_helpSeen', '1'); setTimeout(() => toggleHelp(false), 14000); }
  setTimeout(() => toast("Keyin 3 — kran bilan tosh, 1 — Kamazni omborga haydang", '#ffc94d'), 2600);
};
setActive(1); updateCamera(0, true);
window.__yuk = { adt, wl, tractor, fork, kamaz, exc, crane, dozer, fura, loader, timber, keys, state, blocks, setActive, hookToggle, towToggle, getTow: () => tow, quarryF, depotF, site, crusher, waterStats };
/* Ekran o'lchami: telefon burilganda (iOS kech xabar beradi) — kanvasning haqiqiy o'lchami bo'yicha */
let fitW = 0, fitH = 0;
function fitCanvas() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  if (w === fitW && h === fitH) return; fitW = w; fitH = h;
  camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
}
addEventListener('resize', fitCanvas); addEventListener('orientationchange', () => { fitCanvas(); setTimeout(fitCanvas, 300); setTimeout(fitCanvas, 900); });
window.visualViewport?.addEventListener('resize', fitCanvas); document.addEventListener('fullscreenchange', () => setTimeout(fitCanvas, 100));

let achT = 0, fitT = 1, last = performance.now(), hudT = 0, saveT = 0, yardT = 0, flash = 0, rainI = 0, time = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  fitT += dt; if (fitT > 0.5) { fitT = 0; fitCanvas(); }
  tick(dt); window.__yukOK = true;
}
// Telefon videokartasi xotirasi tugasa (kontekst yo'qoladi) — tiklanganda qayta yuklash
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); toast("⚠ Grafika qayta ishga tushirilmoqda... Garajda sifatni pasaytiring", '#ffb74d'); });
canvas.addEventListener('webglcontextrestored', () => location.reload());
window.__yuk.cam = cam;
window.__yuk.step = (sec, render = false) => { for (let t = 0; t < sec; t += 1 / 30) tick(1 / 30, !render); if (render) renderer.render(scene, camera); };
function tick(dt, noRender) {
  time += dt;
  if (started) {
    const inp = readInput(active);
    for (const v of vehicles) v.update(dt, v === active ? inp : null);
    for (const v of vehicles) if (v === active || Math.abs(v.vx) + Math.abs(v.vz) > 0.01) collide(v);
    for (const v of vehicles) v.place(0);
    if (active === crane && inp && (inp.swing || inp.boom || inp.tele || inp.cable) && crane.out < 0.95) toast('⏳ Tayanchlar tushirilmoqda...', '#ffd27a', 'outr', 2);
    if (active === crane && inp && Math.abs(inp.y) > 0.1 && crane.out > 0.02) toast("⏳ Tayanchlar yig'ilmoqda...", '#ffd27a', 'outr2', 2);
  } else cam.yawOff += dt * 0.12;
  scene.updateMatrixWorld();
  for (const v of vehicles) v.updateVisual();
  if (started) {
    excavatorLogic(dt); wheelLoaderLogic(dt); craneLogic(dt); forkLogic(dt); updateBlocks(dt); truckLogic(dt); truckLogic(dt, adt); tripLogic(dt); rushLogic(dt); timber.update(dt); towLogic(dt); furaTripLogic(); site.update(dt, vehicles, active, dozer, exc); crusher.update(dt, vehicles, active);
    achT += dt; if (achT > 1) { achT = 0; achLogic(); }
    yardT += dt; if (yardT > 4) { yardT = 0; refillYard(); }
  }
  for (const f of fields) f.update();
  grains.update(dt); puffs.update(dt);
  updateCamera(dt);

  // ob-havo
  const target = clamp(rainMask(cam.t.x) * G.weather + (state.lvl >= 4 ? 0.15 : 0), 0, 1);
  rainI = lerp(rainI, target, 1 - Math.exp(-1.2 * dt));
  // kun va tun: kunduzi 1 soat = 60 s, tunda 1 soat = 18 s
  if (state.dayCycle === false) state.hour = 11;
  else if (started) { const hh = state.hour ?? 9, night = hh % 24 < 5.5 || hh % 24 > 19.5; state.hour = (hh + dt / (night ? 18 : 60)) % 24; }
  const DL = dayLight(state.hour ?? 9), day = DL.day;
  G.rainI = rainI; updateRain(dt, rainI); updateSky(rainI, time, DL);
  uWet.value = clamp(rainI * 1.3 + 0.15, 0, 1);
  scene.fog.color.copy(FOG_CLEAR).lerp(FOG_GOLD, DL.gold * 0.55).lerp(FOG_RAIN, rainI).lerp(FOG_NIGHT, 1 - day); scene.fog.near = lerp(120, 25, rainI); scene.fog.far = lerp(650, 190, rainI) * lerp(0.55, 1, day);
  if (rainI > 0.6 && Math.random() < dt * 0.07 * rainI) { flash = 1; thunder(); }
  flash = Math.max(0, flash - dt * 3);
  const lit = day > 0.04;
  sun.color.copy(lit ? SUN_DAY : MOON); if (lit) sun.color.lerp(SUN_GOLD, DL.gold);
  sun.intensity = (lit ? lerp(3.2, 0.35, rainI) * day : 0.5 * (1 - rainI * 0.7)) + flash * 4;
  hemi.color.copy(HEMI_DAY).lerp(HEMI_NIGHT, 1 - day); hemi.intensity = lerp(0.35, 0.55, rainI) * lerp(0.45, 1, day) + flash * 2;
  renderer.toneMappingExposure = lerp(0.95, 1.15, rainI) * lerp(1.3, 1, day);
  for (const m of [MAT.orange, MAT.yellow, MAT.white, MAT.green, MAT.blue]) m.roughness = lerp(0.36, 0.12, rainI);
  const headI = Math.max(rainI > 0.2 ? 90 * rainI : 0, day < 0.6 ? 120 * (1 - day) : 0);
  for (const v of [kamaz, fura, dozer]) v.head.intensity = headI;
  // ish chirog'i: faralari yo'q texnika (ekskavator, kran, yog'och krani) uchun tunda tepadan yoritadi
  const wlOn = !active.head && day < 0.6; workL.intensity = wlOn ? 260 * (1 - day) : 0;
  if (wlOn) { const fx = Math.sin(active.yaw), fz = Math.cos(active.yaw); workL.position.set(active.x - fx * 1.5, active.group.position.y + 7, active.z - fz * 1.5); workL.target.position.set(active.x + fx * 7, active.group.position.y, active.z + fz * 7); }
  if (G.water) { const n = G.water.material.normalMap; n.offset.x += dt * (0.012 + rainI * 0.05); n.offset.y += dt * 0.008; }
  updateScenery(dt, time, day < 0.45); updateWater(dt, vehicles);
  if (G.stream) { const n = G.stream.material.normalMap; n.offset.x += dt * (0.09 + rainI * 0.08); n.offset.y += dt * 0.01 * Math.sin(time * 0.3); }
  if (started && (active.water || 0) > 0.7 && active.sink > 0.6) toast(`💧 ${active.name} suvga botib qoldi! Boshqa texnikaga o'tib, tros (K) bilan tortib chiqaring`, '#7fd3ff', 'drown', 8);
  if (G.mist) for (const s of G.mist) { s.position.x += dt * s.userData.v; if (s.position.x > 170) s.position.x = 90; }
  G.windU.value = time * (1 + rainI);

  updateAudio(rainI, time);
  hudT += dt; if (hudT > 0.1) { hudT = 0; updateHUD(); if (!$('mini').classList.contains('off')) drawMini(); }
  if (cardT > 0) { cardT -= dt; if (cardT <= 0) $('card').classList.add('hide'); }
  saveT += dt; if (saveT > 6) { saveT = 0; save(); }
  if (!noRender) renderer.render(scene, camera);
}
requestAnimationFrame(frame);
