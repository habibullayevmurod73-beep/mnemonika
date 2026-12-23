/* Bosh menyu, pauza, texnika ko'rgazmasi va sozlamalar oynasi. Orqa fonda o'yin dunyosi — kamera sahnadan sahnaga uchadi */
import { THREE, $, camera, QUALITY, setQuality, clamp, lerp, isTouch } from './core.js';
import { SET, setOpt } from './settings.js';
import { KINDS } from './weather.js';
import { PLACE, PLACES } from './places.js';
import { starsOf, starsAll } from './goals.js';
import { terrainH, sky, clouds, treeCols, buildingCols } from './world.js';
/** Kamera bilan mo'ljal orasida daraxt yoki bino bo'lmagan burchak */
function clearA(cx, cz, R, a0, h) { let best = a0, bs = 1e9; for (let i = 0; i < 24; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.26; let s = Math.abs(a - a0) * 0.5; const sx = Math.sin(a), sz = Math.cos(a), chk = (o, r, w) => { const dx = o.x - cx, dz = o.z - cz, f = dx * sx + dz * sz; if (f > 2.5 && f < R + 3 && Math.abs(dx * sz - dz * sx) < r + 1.6 + (1 - f / R) * R * 0.22) s += w; }; for (const o of treeCols) chk(o, 1.4, 3); if (h < 9) for (const o of buildingCols) chk(o, o.r || 1, 4); if (s < bs) { bs = s; best = a; } } return best; }

const SPEC = [
  ["Og'ir samosval", "Karyerdan omborga qum va tosh tashiydigan 6×4 mashina. Yo'lda tez, loyda ehtiyot bo'ling.", [['Quvvat', '300 o.k.', .5], ["Yuk ko'tarishi", '15 t', .45], ['Tezlik', '60 km/soat', .85], ["O'tuvchanlik", "o'rta", .4]]],
  ['Gusenitsali ekskavator', "Qazish, ariq ochish, suv yo'lini to'sish, quvur yotqizish. Ikki joystik bilan kabinadan boshqariladi.", [['Quvvat', '160 o.k.', .35], ["Cho'mich", '1,2 m³', .4], ['Qulochi', '9,5 m', .8], ["O'tuvchanlik", 'yuqori', .85]]],
  ['Avtokran', "Teleskopik strela, tayanchlar va yuk momenti himoyasi. Tosh bloklar va beton quvurlarni ko'taradi.", [['Quvvat', '240 o.k.', .42], ["Yuk ko'tarishi", '6 t', .5], ['Strela', '16 m', .9], ["O'tuvchanlik", "o'rta", .4]]],
  ['Buldozer', "Otval bilan tuproq va qor suradi, riper bilan qattiq qatlamni yumshatadi, daraxt yiqitadi.", [['Quvvat', '215 o.k.', .45], ['Otval', '6 m³', .75], ['Tezlik', '12 km/soat', .2], ["O'tuvchanlik", 'juda yuqori', .95]]],
  ['Lesovoz', "O'rmondan lesopilkaga xoda tashiydi. Yukni bog'lamay yurmang.", [['Quvvat', '400 o.k.', .62], ["Sig'imi", '15–20 xoda', .7], ['Tezlik', '60 km/soat', .85], ["O'tuvchanlik", 'past', .3]]],
  ["Yog'och krani", "Changakli gusenitsali yuklagich: xodalarni ushlab, burib, mashinaga taxlaydi.", [['Quvvat', '160 o.k.', .35], ['Changak', '5 xoda', .55], ['Qulochi', '9,9 m', .82], ["O'tuvchanlik", 'yuqori', .85]]],
  ['Frontal yuklagich', "Sharnirli rama va katta cho'mich. Samosvalni ikki-uch martada to'ldiradi, qor ham ortadi.", [['Quvvat', '220 o.k.', .45], ["Cho'mich", '3 m³', .7], ['Tezlik', '36 km/soat', .5], ["O'tuvchanlik", 'yuqori', .7]]],
  ['Traktor', "Haydaydi, ekadi, hosil yig'adi, tirkamada poddon tashiydi va botganlarni tortib chiqaradi.", [['Quvvat', '130 o.k.', .3], ['Tortish', '6 t', .6], ['Tezlik', '40 km/soat', .55], ["O'tuvchanlik", 'yuqori', .8]]],
  ['Avtopogruzchik', "Poddonlarni vilka bilan ko'tarib, tirkama yoki kuzovga qo'yadi.", [['Quvvat', '55 o.k.', .15], ["Yuk ko'tarishi", '2,5 t', .25], ['Ko\'tarish', '3 m', .4], ["O'tuvchanlik", 'past', .2]]],
  ['Sharnirli samosval', "Olti g'ildirak yetakchi, rama o'rtasidan bukiladi: loy va qiyalikdan qo'rqmaydi.", [['Quvvat', '315 o.k.', .55], ["Yuk ko'tarishi", '22 t', .65], ['Tezlik', '50 km/soat', .7], ["O'tuvchanlik", 'juda yuqori', .9]]],
  ['Karyer samosvali', "Eng katta yuk: 36 tonna. Unga avval mustahkam yo'l kerak.", [['Quvvat', '500 o.k.', .9], ["Yuk ko'tarishi", '36 t', 1], ['Tezlik', '45 km/soat', .62], ["O'tuvchanlik", 'past', .3]]],
  ['Katok', "Titratma baraban to'kilgan tuproqni zichlaydi — yo'l va uy asosi uchun shart.", [['Quvvat', '130 o.k.', .3], ["Og'irligi", '12 t', .55], ['Tezlik', '11 km/soat', .18], ["O'tuvchanlik", "o'rta", .5]]],
  ['Ulkan ekskavator', "180 tonnalik karyer mashinasi: bitta cho'michi Kamazni to'ldiradi. Sekin, lekin tog'ni suradi.", [['Quvvat', '1000 o.k.', 1], ["Cho'mich", '8 m³', 1], ['Qulochi', '19 m', 1], ["O'tuvchanlik", "o'rta", .5]]],
  ['Kichik ekskavator', "3,6 tonnalik chaqqon mashina: ariq, tor joy va mayda ishlar uchun. Oldida tayanch otvali bor.", [['Quvvat', '35 o.k.', .1], ["Cho'mich", '0,14 m³', .12], ['Qulochi', '4,8 m', .4], ["O'tuvchanlik", 'yuqori', .8]]]
];
let O, root, body, view = null, garI = 3, t = 0, shotI = 0, mode = 'main', seg = 0;
const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };
export const Menu = {
  open: true, paused: false, get cine() { return this.open && (!O.started() || view === 'gar'); },
  init(o) {
    O = o; root = $('intro'); body = $('mBody'); root.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => this.act(b.dataset.m); b.onmouseenter = () => O.tick(); });
    if (!O.fresh()) $('startBtn').dataset.t = 'Davom etish'; this.stat();
  },
  stat() { if (PLACE) { $('mStat').innerHTML = `<span>📍 <b>${PLACE.n}</b></span><i></i><span>⭐ <b>${starsOf(PLACE.id)}</b>/9</span>`; return; } const s = O.state; $('mStat').innerHTML = `<b>${O.fmt(s.money)}</b> so'm`.replace(/^(.*)$/, '<span>$1</span>') + `<i></i><span><b>${s.lvl}</b>-daraja</span><i></i><span><b>${Object.keys(s.ach).length}</b> yutuq</span>`; },
  act(a) {
    if (a === 'pause') return this.close(); if (a === 'gar') return this.garage(); if (a === 'joy') return this.places(); if (a === 'set') return this.settings(); if (a === 'help') return this.help(); if (a === 'prog') return O.openGarage(); if (a === 'jobs') return O.openJobs(); if (a === 'home') { this.panel(null); this.toMain(); return; } if (a === 'back') return this.panel(null);
  },
  ready() { root.classList.add('ready'); },
  toMain() { root.classList.remove('pause'); mode = 'main'; O.setStarted(false); $('startBtn').textContent = 'Davom etish'; },
  toggle() { if (!O.started() && this.open) { if (view) this.panel(null); return; } if (this.open) { if (view) this.panel(null); else this.close(); } else this.pause(); },
  pause() { this.open = true; this.paused = true; mode = 'pause'; root.classList.remove('hide'); root.classList.add('pause'); $('startBtn').textContent = 'Davom etish'; document.body.classList.add('inmenu'); this.stat(); this.panel(null); O.save(); },
  close() { this.open = false; this.paused = false; this.panel(null); root.classList.add('hide'); root.classList.remove('pause'); document.body.classList.remove('inmenu'); },
  panel(name, html) { view = name; body.className = 'mBody' + (name ? ' on ' + name : ''); body.innerHTML = html || ''; root.classList.toggle('sub', !!name); root.querySelectorAll('nav [data-m]').forEach(b => b.classList.toggle('sel', b.dataset.m === name)); },
  garage(i = garI) {
    garI = (i + SPEC.length) % SPEC.length; const [ty, d, sp] = SPEC[garI], v = O.vehicles[garI];
    this.panel('gar', `<div class="gTop"><small>${String(garI + 1).padStart(2, '0')} / ${SPEC.length} · ${ty}</small><h2>${v.name}</h2><p>${d}</p></div>
      <div class="gSpec">${sp.map(([n, x, k]) => `<div><span>${n}</span><b>${x}</b><em><i style="width:${k * 100}%"></i></em></div>`).join('')}</div>
      <div class="gNav"><button id="gP" aria-label="Oldingi">‹</button><button id="gGo" class="pri">Shu texnikada ishlash</button><button id="gN" aria-label="Keyingi">›</button></div>`);
    $('gP').onclick = () => this.garage(garI - 1); $('gN').onclick = () => this.garage(garI + 1); $('gGo').onclick = () => { const k = garI; O.start(); O.setActive(k); }; seg = 0;
  },
  /** Joy tanlash: har kartochka — alohida xarita, o'z saqlanishi bilan */
  places() {
    const card = (id, n, d, on) => `<button class="jc${on ? ' on' : ''}" data-joy="${id}"><i style="background-image:url(./img/joy/${id || 'asosiy'}.webp)"></i><b>${n}${id ? ` <span style="float:right;font-size:14px">⭐ ${starsOf(id)}/9</span>` : ''}</b><small>${d}</small></button>`;
    this.panel('joy', `<h2>Joylar <small style="font-size:16px;font-weight:400">⭐ ${starsAll()} / 90</small></h2><div class="jg">${card('', 'Asosiy dunyo', "Shahar, karyer, ferma, buyurtmalar va daraja. Joylardagi mukofot ham shu yerga tushadi.", !PLACE)}${PLACES.map(p => card(p.id, p.n, p.d, PLACE === p)).join('')}</div>`);
    body.querySelectorAll('[data-joy]').forEach(b => b.onclick = async () => { if (b.classList.contains('on')) return this.panel(null); try { await O.setStarted(false); } catch (e) { } root.classList.add('cut'); location.href = location.pathname + (b.dataset.joy ? '?joy=' + b.dataset.joy : ''); });
  },
  settings(tab = this.tab || 'gr') {
    this.tab = tab; const sl = (k, n, a, b, s, f) => `<label class="row"><span>${n}</span><input type="range" min="${a}" max="${b}" step="${s}" value="${SET[k]}" data-r="${k}"><b data-v="${k}">${f(SET[k])}</b></label>`, sw = (k, n, h = '') => `<label class="row"><span>${n}${h ? `<small>${h}</small>` : ''}</span><input type="checkbox" data-c="${k}" ${SET[k] ? 'checked' : ''}><u></u></label>`, ch = (k, n, l, cur) => `<div class="row"><span>${n}</span><div class="seg">${l.map(([v, t]) => `<button data-s="${k}" data-x="${v}" class="${v === cur ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
    const pc = v => Math.round(v * 100) + '%', dg = v => v + '°', F = { fov: dg, cabFov: dg, sens: v => (+v).toFixed(1) + '×', vol: pc, volEng: pc, volFx: pc, volAmb: pc };
    const T = {
      gr: ch('q', 'Grafika sifati', [['low', 'Past'], ['mid', "O'rta"], ['high', 'Yuqori'], ['ultra', 'Ultra']], QUALITY) + ch('look', "Tabiat ko'rinishi", [['rasm', 'Rasmdagidek'], ['real', 'Realistik']], SET.look) + ch('ss', 'Tasvir tiniqligi (Yuqori va Ultra)', [['auto', 'Avto'], ['1', '1×'], ['1.5', '1,5×'], ['2', '2× eng tiniq']], SET.ss) + sw('adapt', 'Tezlikni ushlab turish', "Kadr sekinlashsa, avval ortiqcha effektlarni kamaytiradi. Ekran tiniqligidan pastga tushmaydi") + sw('bloom', "Yorug'lik taralishi", 'Yuqori va Ultra sifatda') + sw('ao', 'Chuqur soyalar', 'Faqat Ultra sifatda') + sl('fov', "Tashqi kamera ko'rish burchagi", 45, 85, 1, dg) + sl('cabFov', "Kabina ko'rish burchagi", 55, 95, 1, dg),
      so: sl('vol', 'Umumiy', 0, 1, 0.05, pc) + sl('volEng', 'Dvigatel', 0, 1.5, 0.05, pc) + sl('volFx', 'Ish tovushlari', 0, 1.5, 0.05, pc) + sl('volAmb', "Tabiat va ob-havo", 0, 1.5, 0.05, pc),
      bo: sl('sens', 'Sichqoncha sezgirligi', 0.3, 2.5, 0.1, F.sens) + sw('invY', "Tik o'qni teskari qilish") + sw('shake', 'Kabinada tebranish') + sw('pad', 'Ekrandagi tugmalar', "Faqat klaviatura bilan o'ynasangiz, o'chiring") + sw('cabStart', "O'yinni kabina ichidan boshlash"),
      ob: ch('season', 'Fasl', [['yoz', 'Yoz'], ['qish', 'Qish']], SET.season) + ch('weather', 'Ob-havo', [['auto', "O'zgaruvchan"], ...Object.entries(KINDS).map(([k, v]) => [k, v.ic + ' ' + v.n])], SET.weather) + `<div class="row"><span>Kun vaqti</span><div class="seg">${[[7, 'Tong'], [11, 'Kunduz'], [18, 'Shom'], [23, 'Tun']].map(([h, n]) => `<button data-h="${h}">${n}</button>`).join('')}</div></div>` + `<label class="row"><span>Kun va tun almashinuvi</span><input type="checkbox" id="mDay" ${O.state.dayCycle === false ? '' : 'checked'}><u></u></label>`
    };
    this.panel('set', `<h2>Sozlamalar</h2><div class="tabs">${[['gr', 'Grafika'], ['so', 'Ovoz'], ['bo', 'Boshqaruv'], ['ob', 'Ob-havo va vaqt']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div class="rows">${T[tab]}</div>`);
    body.querySelectorAll('[data-t]').forEach(b => b.onclick = () => this.settings(b.dataset.t));
    body.querySelectorAll('[data-r]').forEach(r => { const f = () => { r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); }; f(); r.oninput = () => { setOpt(r.dataset.r, +r.value); body.querySelector(`[data-v="${r.dataset.r}"]`).textContent = F[r.dataset.r](+r.value); f(); }; });
    body.querySelectorAll('[data-c]').forEach(c => c.onchange = () => setOpt(c.dataset.c, c.checked)); if ($('mDay')) $('mDay').onchange = e => { O.state.dayCycle = e.target.checked; O.dayTxt(); O.save(); };
    body.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { O.state.hour = +b.dataset.h; O.state.holdHour = +b.dataset.h; body.querySelectorAll('[data-h]').forEach(q => q.classList.toggle('on', q === b)); });
    body.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { if (b.dataset.s === 'q') { if (b.dataset.x !== QUALITY) { O.save(); setQuality(b.dataset.x); } return; } const lk = b.dataset.s === 'look' && b.dataset.x !== SET.look; setOpt(b.dataset.s, b.dataset.x); if (lk) { O.save(); location.reload(); return; } this.settings(tab); });
  },
  help(i = 0) {
    const V = O.vehicles; this.panel('help', `<h2>Boshqaruv</h2><div class="tabs v">${V.map((v, k) => `<button data-k="${k}" class="${k === i ? 'on' : ''}">${v.name}</button>`).join('')}</div><div class="hp">${O.HELP[V[i].name]}<h4>Umumiy</h4><kbd>1</kbd>…<kbd>0</kbd> <kbd>−</kbd> <kbd>=</kbd> yoki <kbd>Tab</kbd> — texnikani almashtirish<br><kbd>V</kbd> — kabina ichi / tashqarisi, sichqoncha bilan atrofga qarang<br><kbd>L</kbd> — ishlar, <kbd>B</kbd> — xarita, <kbd>G</kbd> — garaj, <kbd>N</kbd> — signal<br><kbd>K</kbd> — tros ulash, <kbd>T</kbd> — evakuator<br><kbd>Esc</kbd> — pauza</div>`);
    body.querySelectorAll('[data-k]').forEach(b => b.onclick = () => this.help(+b.dataset.k));
  },
  /** Menyu kamerasi: ko'rgazmada tanlangan texnika atrofida, bosh ekranda manzaralar */
  camera(dt) {
    t += dt; seg += dt; const w = root.clientWidth || innerWidth, off = innerWidth > 700 ? 0.17 : 0;
    if (view === 'gar') { const v = O.vehicles[garI], R = (v.camD || 14) * 0.84, y = v.group.position.y; if (this.gi !== garI) { this.gi = garI; this.ga = clearA(v.x, v.z, R, v.yaw + 0.7, 2); } const a = this.ga + Math.sin(t * 0.22) * 0.16; tgt.set(v.group.position.x, y + (v.camH || 2) * 0.7, v.group.position.z); pos.set(tgt.x + Math.sin(a) * R, y + 2.4 + Math.sin(t * 0.2) * 0.5, tgt.z + Math.cos(a) * R); }
    else {
      const S = SHOTS[shotI % SHOTS.length]; if (seg > 11) { seg = 0; shotI++; root.classList.add('cut'); setTimeout(() => root.classList.remove('cut'), 60); }
      if (S.cam) { const c = S.cam, u = (seg / 11 - 0.5) * 3, gx = c[3] - c[0], gz = c[5] - c[2], l = Math.hypot(gx, gz); pos.set(c[0] + gz / l * u, terrainH(c[0], c[2]) + c[1], c[2] - gx / l * u); tgt.set(c[3], c[4], c[5]); }
      else {
      const v = S.v !== undefined ? O.vehicles[S.v] : null, k = seg / 11, cx = v ? v.group.position.x : S.x, cz = v ? v.group.position.z : S.z, R0 = S.r[0]; if (this.si !== shotI) { this.si = shotI; const a0 = (v ? v.yaw : 0) + (S.a[0] + S.a[1]) / 2; this.sa = clearA(cx, cz, R0, a0, S.h[0]) - a0; } const a = (v ? v.yaw : 0) + this.sa + lerp(S.a[0], S.a[1], k), R = lerp(S.r[0], S.r[1], k), g = terrainH(cx, cz); tgt.set(cx, g + (S.ty || 1.6), cz); pos.set(cx + Math.sin(a) * R, g + lerp(S.h[0], S.h[1], k), cz + Math.cos(a) * R); }
    }
    const gy = terrainH(pos.x, pos.z) + 0.7; if (pos.y < gy) pos.y = gy; if (seg < dt * 1.5 || view === 'gar' && seg < 0.1) cur.copy(pos); cur.lerp(pos, 1 - Math.exp(-3 * dt)); camera.position.copy(cur); camera.up.set(0, 1, 0); camera.lookAt(tgt);
    if (camera.near !== 0.1 || camera.fov !== 42) { camera.near = 0.1; camera.fov = 42; } camera.setViewOffset(w, innerHeight, (view === 'gar' ? -off * 0.2 : -off) * w, 0, w, innerHeight); camera.updateProjectionMatrix(); sky.position.copy(cur); clouds.position.copy(cur); return tgt;
  },
  camOff() { if (camera.view && camera.view.enabled) { camera.clearViewOffset(); camera.updateProjectionMatrix(); } }
};
const tgt = new THREE.Vector3(), pos = new THREE.Vector3(), cur = new THREE.Vector3();
const SHOTS = [{ v: 1, a: [0.9, 0.35], r: [17, 13], h: [3.2, 2.2] }, { x: -9, z: 58, a: [-2.6, -2.1], r: [62, 48], h: [22, 13], ty: 3 }, { v: 10, a: [0.7, 1.2], r: [16, 14], h: [2.2, 3.4] }, { v: 3, a: [-0.7, -0.25], r: [14, 11], h: [1.6, 2.4] }, { x: -45, z: -45, a: [2.4, 1.9], r: [58, 46], h: [18, 11] }, { v: 5, a: [0.5, 1.0], r: [16, 13], h: [2.4, 4] }, { x: 36, z: -70, a: [0.3, 0.8], r: [44, 36], h: [12, 8] }];
if (PLACE) { SHOTS.length = 0; const H = PLACE.hero; SHOTS.push({ cam: H }); for (const [x, z, y, a, R, h] of PLACE.shots) SHOTS.push({ x, z, a: [y + a, y + a + 0.45], r: [R, R * 0.8], h: [h, h * 0.75] }); }
void clamp; void el; void isTouch;
