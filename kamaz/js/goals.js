/* Joylardagi vazifalar. Hisob yerning haqiqiy o'zgarishidan olinadi: uyum kamaydimi, chuqur chuqurlashdimi, qor ochildimi.
   Har joyda 3 vazifa, har biriga 1–3 yulduz (vaqtga qarab). Pul asosiy dunyoga o'tadi. */
import { THREE, scene, clamp } from './core.js';
import { land, terrainH } from './world.js';
import { CELL, HX, HZ } from './land.js';
import { PLACE, PLACES } from './places.js';

const NX = Math.round(HX * 2 / CELL) + 1, POT = 'yuk3d_pot', STARS = 'yuk3d_stars', get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
/** Joylarda topilgan pul: asosiy dunyo ochilganda olinadi */
export function takePot() { const p = Math.max(0, +get(POT, 0) || 0); if (p) put(POT, 0); return p; }
export const starsOf = id => (get(STARS, {})[id] || []).reduce((a, b) => a + (b || 0), 0), starsAll = () => PLACES.reduce((a, p) => a + starsOf(p.id), 0);
const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, som = n => n.toLocaleString('ru-RU') + " so'm";
export const starStr = (n, m = 3) => '⭐'.repeat(n) + '☆'.repeat(m - n);

/** Doira ichidagi kataklar */
function cells(g) { const o = [], i0 = Math.ceil((g.x - g.r + HX) / CELL), i1 = Math.floor((g.x + g.r + HX) / CELL), j0 = Math.ceil((g.z - g.r + HZ) / CELL), j1 = Math.floor((g.z + g.r + HZ) / CELL); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if ((i * CELL - HX - g.x) ** 2 + (j * CELL - HZ - g.z) ** 2 <= g.r * g.r) o.push(j * NX + i); return o; }
export class Goals {
  constructor(o) {
    Object.assign(this, o); this.L = PLACE.goals || []; const s = this.state.goals = Object.assign({ cur: 0, got: [], t: [] }, this.state.goals); this.s = s; this.pr = 0; this.T = 0;
    for (const g of this.L) {
      if (g.t === 'snow') { g.P = []; for (let x = g.x0; x <= g.x1; x += 0.8) for (let k = -g.w; k <= g.w; k += 0.8) g.P.push([x, g.f(x) + k]); g.x = (g.x0 + g.x1) / 2; g.z = g.f(g.x); }
      else if (g.t === 'clear' || g.t === 'fill' || g.t === 'dig') { g.c = cells(g); g.V0 = 0; for (const k of g.c) g.V0 += Math.max(0, land.H1[k] - land.S0[k]) * land.area; }
    }
    // doira belgisi: yerga yotadigan halqa va uzoqdan ko'rinadigan nur
    const mt = new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.ring = new THREE.Mesh(new THREE.BufferGeometry(), mt); this.ring.frustumCulled = false; this.ring.renderOrder = 2; this.ring.visible = false; scene.add(this.ring);
    this.bea = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 34, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); this.bea.visible = false; scene.add(this.bea);
    if (s.got[s.cur]) this.next(); this.mark();
  }
  get cur() { const i = this.s.cur; return i >= 0 && !this.s.got[i] ? this.L[i] : null; }
  next() { const i = this.L.findIndex((g, k) => !this.s.got[k]); this.s.cur = i; this.pr = 0; }
  select(i) { if (this.s.got[i]) return; this.s.cur = i; this.pr = 0; this.mark(); this.card(); this.save(); }
  /** Bajarilgan qismi 0…1 va matni */
  measure(g) {
    const H = land.H, A = land.area; let v = 0;
    if (g.t === 'clear') { for (const k of g.c) v += Math.max(0, H[k] - land.S0[k]); v *= A; const left = v / g.V0; const q = g.k || 0.8; return [clamp((1 - left) / q, 0, 1), `yana <b>${Math.max(0, v - g.V0 * (1 - q)).toFixed(1)}</b> m³`]; }
    if (g.t === 'fill') { for (const k of g.c) v += H[k] - land.H1[k]; v = Math.max(0, v * A); return [clamp(v / g.v, 0, 1), `<b>${v.toFixed(1)}</b> / ${g.v} m³`]; }
    if (g.t === 'dig') { for (const k of g.c) v += land.H1[k] - H[k]; v = Math.max(0, v * A); return [clamp(v / g.v, 0, 1), `<b>${v.toFixed(1)}</b> / ${g.v} m³`]; }
    if (g.t === 'snow') { for (const [x, z] of g.P) if (land.snowAt(x, z) < 0.1) v++; v /= g.P.length; g.q0 ??= Math.min(v, 0.5); return [clamp((v - g.q0) / (0.75 - g.q0), 0, 1), `ochilgan <b>${Math.round(v * 100)}</b>% / 75%`]; }
    const n = this.truck.nLogs, d = Math.hypot(this.truck.x - g.x, this.truck.z - g.z);
    if (g.t === 'load') return [clamp(n / g.v, 0, 1), `<b>${n}</b> / ${g.v} xoda`];
    return n < g.v ? [0, `lesovozda <b>${n}</b> / ${g.v} xoda`] : [d < g.r ? (Math.abs(this.truck.vf) < 0.4 ? 1 : 0.95) : clamp(0.9 - d / 140, 0.05, 0.9), `<b>${Math.round(d)}</b> m qoldi`];
  }
  update(dt, v, time) {
    const g = this.cur, s = this.s; if (!g) { this.ring.visible = this.bea.visible = false; return; }
    if (this.pr > 0.015) s.t[s.cur] = (s.t[s.cur] || 0) + dt; this.T += dt;
    if (this.T > 0.35) { this.T = 0; const [p, tx] = this.measure(g); this.pr = p; this.tx = tx; this.rt = (this.rt || 0) + 1; if (this.rt % 4 === 0) this.mark(); if (p >= 1) return this.done(g); }
    this.ring.material.opacity = 0.6 + 0.2 * Math.sin(time * 3); const d = Math.hypot(v.x - g.x, v.z - g.z); this.bea.visible = d > 32; if (d > 32) { this.bea.position.set(g.x, terrainH(g.x, g.z) + 16, g.z); this.bea.material.opacity = 0.13 + 0.05 * Math.sin(time * 2.4); }
  }
  done(g) {
    const s = this.s, i = s.cur, t = s.t[i] || 0, n = t <= g.par[0] ? 3 : t <= g.par[1] ? 2 : 1, all = get(STARS, {}), a = all[PLACE.id] = all[PLACE.id] || [], first = !a[i], pay = Math.round(g.pay * (first ? 1 : 0.25) * (1 + (n - 1) * 0.25) / 1000) * 1000;
    s.got[i] = n; a[i] = Math.max(a[i] || 0, n); if (!this.G.noSave) { put(STARS, all); put(POT, (+get(POT, 0) || 0) + pay); } this.last = { i, n, pay, t }; this.next(); this.mark(); const nx = this.cur;
    this.showCard(`<h3>${g.ic} Vazifa bajarildi!</h3><div>${g.n}</div><div style="font-size:26px;letter-spacing:4px">${starStr(n)}</div><div>Vaqt: <b>${mm(t)}</b>${n < 3 ? ` · 3 yulduz uchun ${mm(g.par[0])}` : ''}</div><div class="tot">+${som(pay)}</div>${nx ? `<div>Keyingisi: ${nx.ic} <b>${nx.n}</b></div>` : "<div>🏆 Bu joydagi barcha vazifalar bajarildi!</div>"}`, 8); this.chime(); this.save();
  }
  card() { const g = this.cur; if (g) this.showCard(`<h3>${g.ic} ${g.n}</h3><div>${g.d}</div><div>⭐⭐⭐ ${mm(g.par[0])} gacha · ⭐⭐ ${mm(g.par[1])} gacha</div><div class="tot">Mukofot: ${som(g.pay)}</div>`, 8); }
  hud(v, yaw) {
    const g = this.cur; if (!g) return this.L.length ? '🏆 Barcha vazifalar bajarildi — erkin ish' : ''; const d = Math.hypot(v.x - g.x, v.z - g.z), a = Math.atan2(g.x - v.x, g.z - v.z) - yaw, t = this.s.t[this.s.cur] || 0, k = t <= g.par[0] ? 3 : t <= g.par[1] ? 2 : 1;
    return `${g.ic} <b>${g.n}</b>: ${this.tx || ''}<div class="bar"><i style="width:${Math.round(this.pr * 100)}%;background:${this.pr > 0.8 ? '#34c759' : '#ffb74d'}"></i></div><small>${d > g.r || g.t === 'snow' && d > 12 ? `<span class="nav" style="transform:rotate(${(-a).toFixed(2)}rad)">⬆</span> ${Math.round(d)} m · ` : ''}${t ? '⏱ ' + mm(t) + ' · ' : ''}${starStr(k)}</small>`;
  }
  head() { return `📍 <b>${PLACE.n}</b> · ⭐ <b>${this.s.got.reduce((a, b) => a + (b || 0), 0)}</b>/${this.L.length * 3}`; }
  listHtml() { return this.L.map((g, i) => { const ok = this.s.got[i], on = this.s.cur === i && !ok; return `<div class="up job${on ? ' on' : ''}"><div class="ic">${g.ic}</div><div class="t"><b>${g.n}</b><span>${ok ? `${starStr(ok)} bajarildi · ${mm(this.s.t[i] || 0)}` : `${g.d} · ${som(g.pay)}`}</span></div>${ok ? '' : `<button data-job="${i}">${on ? 'Tanlangan' : 'Tanlash'}</button>`}</div>`; }).join('') + `<div class="up job"><div class="ic">🔄</div><div class="t"><b>Joyni boshidan boshlash</b><span>Yer, uyumlar va vazifalar asl holiga qaytadi. Eng yaxshi yulduzlaringiz saqlanadi, takroriy mukofot 25%.</span></div><button data-job="reset">Boshidan</button></div>`; }
  /** Halqa yer shakliga yotadi; qor vazifasida yo'lning ikki cheti chiziladi */
  mark() {
    const g = this.cur; this.ring.visible = !!g; if (!g) return; const p = [], ix = [], y = (x, z) => land.topH(x, z) + 0.09, seg = (pts, w) => { const n0 = p.length / 3; pts.forEach(([x, z, nx, nz], i) => { p.push(x - nx * w, y(x - nx * w, z - nz * w), z - nz * w, x + nx * w, y(x + nx * w, z + nz * w), z + nz * w); if (i) { const q = n0 + i * 2 - 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }); };
    if (g.t === 'snow') for (const sd of [-1, 1]) { const a = []; for (let x = g.x0; x <= g.x1 + 0.01; x += 0.5) a.push([x, g.f(x) + sd * (g.w + 0.2), 0, 1]); seg(a, 0.09); }
    else { const a = [], n = Math.round(g.r * 16); for (let i = 0; i <= n; i++) { const f = i / n * Math.PI * 2; a.push([g.x + Math.sin(f) * g.r, g.z + Math.cos(f) * g.r, Math.sin(f), Math.cos(f)]); } seg(a, 0.13); }
    const G = this.ring.geometry; if (!G.attributes.position || G.attributes.position.count !== p.length / 3) { G.dispose(); this.ring.geometry = new THREE.BufferGeometry(); this.ring.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.ring.geometry.setIndex(ix); } else { G.attributes.position.array.set(p); G.attributes.position.needsUpdate = true; }
  }
}
