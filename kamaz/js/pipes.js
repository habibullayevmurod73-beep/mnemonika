/* Beton quvurlar: kran yoki ekskavator bilan ko'tariladi, uchma-uch ulanadi, tuproq bilan ko'miladi — soy suvi ichidan haqiqatan oqib o'tadi */
import { THREE, G, scene, clamp, lerp, MAT, smooth } from './core.js';
import { SITE, STREAM, streamZ, terrainH, waterDepth, waterLevel } from './world.js';
import { LINKS } from './water.js';
import { emit, puff, COL } from './fx.js';
import { metal, thud } from './audio.js';

export const P_R = 0.68, P_IN = 0.56, P_L = 3, P_T = 2.9;   // tashqi/ichki radius, uzunlik (m), massa (t)
const HL = P_L / 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), tA = V(), tB = V(), tC = V();
const pipeGeo = (() => {
  const p = [[P_IN, -HL], [P_IN + 0.02, -HL], [P_R - 0.02, -HL], [P_R, -HL + 0.03], [P_R, HL - 0.42], [P_R + 0.09, HL - 0.32], [P_R + 0.09, HL - 0.02], [P_R + 0.07, HL], [P_IN + 0.02, HL], [P_IN, HL - 0.02], [P_IN, -HL]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(p, 36); g.rotateX(Math.PI / 2); g.computeVertexNormals(); return g;
})();
/* Og'zi: yarim ko'milganda ham ichi bo'sh va qorong'i ko'rinadi, suv sathi chizilgan */
const mouthMat = () => new THREE.ShaderMaterial({ uniforms: { w: { value: 0 }, t: { value: 0 }, L: { value: 1 } }, vertexShader: 'varying vec2 p; void main(){ p=position.xy/' + P_IN.toFixed(2) + '; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 p; uniform float w,t,L; void main(){ float r=length(p); vec3 c=vec3(.10,.10,.095)*smoothstep(.15,1.,r)*L; float y=p.y*.5+.5; if(y<w){ float s=sin(p.x*9.+t*5.)*sin(p.x*4.-t*3.)*.5+.5; c=mix(vec3(.05,.12,.12),vec3(.22,.33,.31),smoothstep(.12,0.,w-y)*(.6+.4*s))*L; } gl_FragColor=vec4(c,1.); }`, side: THREE.DoubleSide });
const ringMat = new THREE.MeshBasicMaterial({ color: 0x39b6ff, transparent: true, opacity: 0.32, depthWrite: false });
const chainMat = new THREE.LineBasicMaterial({ color: 0x15171a });
const XS = [-10, -24, 18];                                  // o'tish joylari (maydon markazidan)
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const Pipes = {
  list: [], lines: [], t: 0, T: 0,
  init(blocks, state, o) {
    this.blocks = blocks; this.state = state; this.o = o; const s = state.pipes;
    if (Array.isArray(s)) for (const [x, y, z, yaw, pit] of s) { const b = this.make(x, z, yaw); b.mesh.position.y = y; b.pit = pit || 0; this.pose(b); } else this.stock();
  },
  make(x, z, yaw = 0) {
    const m = new THREE.Mesh(pipeGeo, MAT.concrete || MAT.stone); m.castShadow = m.receiveShadow = true; m.rotation.order = 'YXZ'; scene.add(m);
    m.ends = [-1, 1].map(s => { const d = new THREE.Mesh(new THREE.CircleGeometry(P_IN + 0.01, 28), mouthMat()); d.position.z = s * (HL - 0.12); d.visible = false; m.add(d); return d; });
    const b = { mesh: m, pipe: true, state: 'ground', vel: V(), yaw, pit: 0, t: P_T, delivered: false, pal: null, hh: P_R }; m.position.set(x, 0, z); this.seat(b); this.list.push(b); this.blocks.push(b); return b;
  },
  /** Maydondagi zaxira: yo'l bo'yida yonma-yon */
  stock(n = 5) { for (let i = 0; i < 7 && n > 0; i++) { const x = SITE.x - 21 + i * 1.75, z = SITE.z + 21.5; if (this.list.some(b => Math.hypot(b.mesh.position.x - x, b.mesh.position.z - z) < 1.5)) continue; this.make(x, z, 0); n--; } },
  pose(b) { b.mesh.rotation.set(b.pit, b.yaw, 0); },
  end(b, s, out = V()) { const c = Math.cos(b.pit); return out.set(Math.sin(b.yaw) * c, -Math.sin(b.pit), Math.cos(b.yaw) * c).multiplyScalar(s * HL).add(b.mesh.position); },
  /** Quvur yerga qanday yotadi: ikki uchi tagidagi yer bo'yicha markaz balandligi va qiyaligi */
  bed(b, x, z) {
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), h = s => terrainH(x + fx * s, z + fz * s); let a = Math.max(h(-1.3), h(-0.9)), c = Math.max(h(1.3), h(0.9)); const m = h(0);
    for (const o of this.list) if (o !== b && o.state === 'ground') for (const s of [-1.2, 0, 1.2]) { const p = o.mesh.position, dx = x + fx * s - p.x, dz = z + fz * s - p.z, al = dx * Math.sin(o.yaw) + dz * Math.cos(o.yaw), si = Math.abs(dx * Math.cos(o.yaw) - dz * Math.sin(o.yaw)); if (Math.abs(al) < HL - 0.1 && si < P_R * 1.5) { const t = p.y + Math.sqrt(Math.max(0, 4 * P_R * P_R - si * si)) - P_R; if (s <= 0) a = Math.max(a, t); if (s >= 0) c = Math.max(c, t); } }
    const y = Math.max((a + c) / 2, m); return { y: y + P_R, pit: clamp(-Math.atan2(c - a, 2.6), -0.35, 0.35) };
  },
  seat(b) { const p = b.mesh.position, r = this.bed(b, p.x, p.z); p.y = r.y; b.pit = r.pit; this.pose(b); },
  /** Yaqin uch yoki belgilangan joyga yo'naltirish: qaytaradi {x,z,yaw} */
  guide(b) {
    const p = b.mesh.position; let best = null, bd = 3.2;
    if (J.on) for (const s of J.slots) if (!s.full) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } }
    if (!best) for (const o of this.list) if (o !== b && o.state === 'ground') for (const s of [-1, 1]) { const q = o.mesh.position, x = q.x + Math.sin(o.yaw) * s * P_L, z = q.z + Math.cos(o.yaw) * s * P_L, d = Math.hypot(x - p.x, z - p.z); if (d < Math.min(bd, 1.8) && !this.list.some(k => k !== b && k !== o && k.state === 'ground' && Math.hypot(k.mesh.position.x - x, k.mesh.position.z - z) < 1.2)) { bd = d; best = { x, z, yaw: o.yaw }; } }
    return best && { ...best, d: bd };
  },
  /** Ilgakda yoki zanjirda: (x,y,z) — osish nuqtasi */
  carry(b, x, y, z, turn, dt, body) {
    const p = b.mesh.position; if (b.body !== undefined) b.yaw += wrap(body - b.body); b.body = body; b.yaw += turn * 0.8 * dt;
    const g = turn ? null : this.guide(b); if (g) { let d = wrap(g.yaw - b.yaw); if (Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI; b.yaw += d * Math.min(1, dt * 1.8); }
    if (g && g.d < 1.3) { const k = 0.8 * (1 - smooth(0.7, 1.3, g.d)) * (1 - smooth(1.6, 3.2, y - terrainH(g.x, g.z))); b.gk = lerp(b.gk || 0, k, Math.min(1, dt * 2)); x = lerp(x, g.x, b.gk); z = lerp(z, g.z, b.gk); } else b.gk = 0;
    b.yaw = wrap(b.yaw); b.pit *= Math.exp(-3 * dt); p.set(x, y, z); const f = this.bed(b, x, z); b.rest = y <= f.y + 0.02; if (b.rest) { p.y = f.y; b.pit = lerp(b.pit, f.pit, Math.min(1, dt * 6)); } this.pose(b); return b.rest;
  },
  free(b, vel) { b.state = 'fall'; b.vel.copy(vel); b.body = undefined; const g = this.guide(b); if (g && g.d < 0.9 && Math.abs(Math.sin(g.yaw - b.yaw)) < 0.35) b.snap = g; },
  /** Ekskavator: cho'mich ilgagiga zanjir bilan osish */
  sling(e) {
    if (e.sling) { const b = e.sling; e.sling = null; this.free(b, V()); this.o.toast('Quvur qo\'yildi', '#ddd', 'sling', 1.2); return true; }
    if (e.load > 0.05) { this.o.toast("Avval cho'michni bo'shating", '#ff8a80', 'sling', 1.5); return true; }
    e.tip.getWorldPosition(tA); let best = null, bd = 2.6; for (const b of this.list) if (b.state === 'ground') { const p = b.mesh.position; if (this.buried(b) > 0.45) continue; const d = Math.hypot(p.x - tA.x, p.z - tA.z) + Math.max(0, Math.abs(p.y + P_R + 0.6 - tA.y) - 1.2); if (d < bd) { bd = d; best = b; } }
    if (!best) return false; best.state = 'sling'; best.body = undefined; best.snap = null; e.sling = best; metal(0.6, 700); this.o.toast(`⛓ Quvur zanjirga osildi (${P_T} t) · < > — burish · Bo'shliq — qo'yish`, '#ffd27a', 'sling', 3); return true;
  },
  /** Ustidagi tuproq: 0 — ochiq, 1 — to'la ko'milgan */
  buried(b) { const p = b.mesh.position; let s = 0; for (const k of [-1, 0, 1]) s += smooth(p.y - P_R * 0.4, p.y + P_R, terrainH(p.x + Math.sin(b.yaw) * k, p.z + Math.cos(b.yaw) * k)); return s / 3; },
  collide(cx, cz, push) { for (const b of this.list) { if (b.state !== 'ground') continue; const p = b.mesh.position; if (Math.abs(p.x - cx) > 5 || Math.abs(p.z - cz) > 5) continue; for (const k of [-1.1, -0.4, 0.4, 1.1]) { const x = p.x + Math.sin(b.yaw) * k, z = p.z + Math.cos(b.yaw) * k; if (terrainH(x, z) < p.y + P_R * 0.45) push(x, z, 0.66); } } },
  relink() {
    const L = this.list.filter(b => b.state === 'ground'), E = []; for (const b of L) for (const s of [-1, 1]) E.push({ b, s, p: this.end(b, s), to: null });
    for (const e of E) { if (e.to) continue; let bd = 0.75, q = null; for (const f of E) if (f.b !== e.b && !f.to) { const d = f.p.distanceTo(e.p); if (d < bd) { bd = d; q = f; } } if (q) { e.to = q; q.to = e; } }
    const seen = new Set(), old = this.lines, out = []; const other = e => E.find(f => f.b === e.b && f.s === -e.s);
    for (const e of E) if (!e.to && !seen.has(e.b)) { const bs = []; let c = e; for (;;) { bs.push(c.b); seen.add(c.b); const o = other(c); if (!o.to || seen.has(o.to.b)) { c = o; break; } c = o.to; } const mk = q => { const d = tC.copy(q.p).sub(q.b.mesh.position).normalize(); return { x: q.p.x + d.x * 0.6, z: q.p.z + d.z * 0.6, inv: q.p.y - P_IN, dx: d.x, dz: d.z, b: q.b, s: q.s, p: q.p.clone(), wet: 0, open: 1 }; };
      const o = old.find(k => k.bs[0] === bs[0] && k.bs.length === bs.length); out.push({ a: mk(e), b: mk(c), r: P_IN, bs, q: o ? o.q : 0, jet: o ? o.jet : null }); }
    for (const k of old) if (k.jet && !out.some(l => l.jet === k.jet)) { scene.remove(k.jet); k.jet.geometry.dispose(); }
    this.lines = out; LINKS.length = 0; LINKS.push(...out);
    for (const b of this.list) b.mesh.ends.forEach(d => { d.visible = false; }); const bu = new Map(L.map(b => [b, this.buried(b)]));
    for (const l of out) for (const m of [l.a, l.b]) { const d = m.b.mesh.ends[m.s < 0 ? 0 : 1]; d.visible = l.bs.length > 1 || bu.get(m.b) > 0.15; m.disc = d; }
  },
  jet(l, m, v, w) {                                          // quvur og'zidan tushayotgan suv
    const drop = m.inv - Math.max(terrainH(m.x, m.z), waterLevel(m.x, m.z)); if (Math.abs(l.q) < 0.12 || drop < 0.12) { if (l.jet) l.jet.visible = false; return; }
    const NS = 9, NU = 7; if (!l.jet) { const g = new THREE.PlaneGeometry(1, 1, NU - 1, NS - 1); l.jet = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x9fc4c4, transparent: true, opacity: 0.72, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false })); l.jet.frustumCulled = false; scene.add(l.jet); }
    l.jet.visible = true; const P = l.jet.geometry.attributes.position, T = Math.sqrt(2 * (drop + 0.3) / 9.8), hw = P_IN * Math.sqrt(clamp(4 * w * (1 - w), 0.15, 1)), th = P_IN * 2 * w;
    for (let i = 0; i < NS; i++) { const t = T * i / (NS - 1), f = v * t, y = -4.9 * t * t, k = 1 - 0.25 * i / NS; for (let j = 0; j < NU; j++) { const u = j / (NU - 1) * 2 - 1, r = Math.sin(this.T * 17 + i * 2.1 + j * 1.7) * 0.02 * i; P.setXYZ(i * NU + j, m.p.x + m.dx * f - m.dz * u * hw * k + r, m.inv + th * (0.3 + 0.7 * (1 - u * u)) * k + y + r, m.p.z + m.dz * f + m.dx * u * hw * k); } }
    P.needsUpdate = true; l.jet.geometry.computeVertexNormals(); const n = 1 + Math.abs(l.q) * 2; for (let i = 0; i < n; i++) emit(m.p.x + m.dx * v * T + (Math.random() - 0.5) * hw * 2, m.inv - drop + 0.1, m.p.z + m.dz * v * T + (Math.random() - 0.5) * hw * 2, m.dx * v * 0.3 + (Math.random() - 0.5) * 2, 0.8 + Math.random() * 1.8, m.dz * v * 0.3 + (Math.random() - 0.5) * 2, COL.splash, 0.8, 1);
  },
  update(dt, { crane, exc, turn, active, day }) {
    this.T += dt;
    for (const b of this.list) {
      const p = b.mesh.position;
      if (b.state === 'hook') this.carry(b, crane.hook.x, crane.hook.y - 1.85, crane.hook.z, active === crane ? turn : 0, dt, crane.yaw + crane.swing), this.chain(b, tC.copy(crane.hook).setY(crane.hook.y - 0.55));
      else if (b.state === 'sling') { exc.tip.getWorldPosition(tA); const k = Math.min(1, dt * 7); this.carry(b, lerp(p.x, tA.x, k), tA.y - 1.05 - P_R, lerp(p.z, tA.z, k), active === exc ? turn : 0, dt, exc.yaw + (exc.swing || 0)); this.chain(b, tA); }
      else if (b.state === 'fall') {
        if (b.snap) { const s = b.snap, k = Math.min(1, dt * 5); p.x = lerp(p.x, s.x, k); p.z = lerp(p.z, s.z, k); let d = wrap(s.yaw - b.yaw); if (Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI; b.yaw += d * k; }
        b.vel.y -= 9.8 * dt * (waterDepth(p.x, p.z) > 0.6 ? 0.5 : 1); p.addScaledVector(b.vel, dt); const f = this.bed(b, p.x, p.z), v = -b.vel.y; b.pit = lerp(b.pit, f.pit, Math.min(1, dt * 4)); this.pose(b);
        if (p.y <= f.y) { if (b.snap) { p.x = b.snap.x; p.z = b.snap.z; b.snap = null; } b.state = 'ground'; b.vel.set(0, 0, 0); this.seat(b); thud(clamp(v * 0.25, 0.25, 1.2)); const wd = waterDepth(p.x, p.z); for (let i = 0; i < (wd ? 16 : 8) * clamp(v * 0.4, 0.3, 2); i++) wd ? emit(p.x + (Math.random() - 0.5) * 2, p.y + 0.3, p.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 4, COL.splash, 1, 1) : puff(p.x, p.y - 0.4, p.z, (Math.random() - 0.5) * 3, 0.5, (Math.random() - 0.5) * 3, COL.dust, 1.4, -0.02); this.t = 9; }
      }
      if (b.state !== 'sling' && b.state !== 'hook' && b.ch) b.ch.visible = false;
    }
    if ((this.t += dt) > 0.6) { this.t = 0;
      for (const b of this.list) if (b.state === 'ground') { const p = b.mesh.position, f = this.bed(b, p.x, p.z); if (f.y < p.y - 0.2) { b.state = 'fall'; b.vel.set(0, 0, 0); } else if (f.y < p.y + 0.12) { p.y = lerp(p.y, f.y, 0.5); b.pit = lerp(b.pit, f.pit, 0.5); this.pose(b); } }   // tagi qazilsa — tushadi
      this.relink(); }
    for (const l of this.lines) { const w = clamp(l.w || 0, 0, 1), out = l.q >= 0 ? l.b : l.a; for (const m of [l.a, l.b]) if (m.disc) { const u = m.disc.material.uniforms; u.w.value = w; u.t.value = this.T; u.L.value = 0.25 + 0.75 * (day ?? 1); } this.jet(l, out, clamp(Math.abs(l.q) / (Math.PI * P_IN * P_IN * Math.max(0.15, w)), 0.4, 5), w); }
    J.update(dt, active);
  },
  chain(b, tip) { if (!b.ch) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); b.ch = new THREE.LineSegments(g, chainMat); b.ch.frustumCulled = false; scene.add(b.ch); } b.ch.visible = true; const P = b.ch.geometry.attributes.position; [-0.75, 0.75].forEach((s, i) => { this.end(b, s / HL, tB); P.setXYZ(i * 2, tip.x, tip.y, tip.z); P.setXYZ(i * 2 + 1, tB.x, tB.y + P_R, tB.z); }); P.needsUpdate = true; },
  pack() { return this.list.map(b => { const p = b.mesh.position; return [p.x, p.y, p.z, b.yaw, b.pit].map(v => +v.toFixed(3)); }); }
};

/* ---------------- Ish: soy ustidan quvurli o'tish joyi ---------------- */
const J = {
  on: false, slots: [], fill: 0, q: 0, side: 0, grp: null, t: 0,
  get x() { return SITE.x + XS[(Pipes.state.pipeJobs || 0) % XS.length]; },
  start() {
    this.stop(); const x = this.x, z = streamZ(x), sl = (streamZ(x + 0.5) - streamZ(x - 0.5)), yaw = Math.atan2(1, sl), fx = Math.sin(yaw), fz = Math.cos(yaw); Object.assign(this, { on: true, cx: x, cz: z, yaw, side: 0, fill: 0, pass: false });
    this.slots = [-1, 0, 1].map(k => ({ x: x + fx * k * P_L, z: z + fz * k * P_L, yaw, full: false }));
    const loose = Pipes.list.filter(b => b.state === 'ground' && Pipes.buried(b) < 0.4).length; if (loose < 3 && Pipes.list.length < 18) Pipes.stock(4);
    const g = this.grp = new THREE.Group(), cg = new THREE.CylinderGeometry(P_R, P_R, P_L - 0.1, 20, 1, true); cg.rotateX(Math.PI / 2); this.slots.forEach(s => { const m = s.m = new THREE.Mesh(cg, ringMat); m.position.set(s.x, STREAM.WL - 1.2 + P_R, s.z); m.rotation.y = yaw; g.add(m); });
    const pg = new THREE.CylinderGeometry(0.05, 0.05, 2, 8), pm = new THREE.MeshStandardMaterial({ color: 0x1e88e5 }); for (const u of [-2.7, 2.7]) for (const v of [-6, 6]) { const X = x + fx * u + fz * v, Z = z + fz * u - fx * v, m = new THREE.Mesh(pg, pm); m.position.set(X, terrainH(X, Z) + 0.9, Z); m.castShadow = true; g.add(m); } scene.add(g);
    Pipes.o.showCard("<h3>🌉 Quvurli o'tish joyi</h3><div>1. Uchta beton quvurni soy tubiga, <b>ko'k belgiga</b> uchma-uch yotqizing (kran yoki ekskavator, <b>Bo'shliq</b> — ilish, <b>&lt; &gt;</b> — burish).<br>2. Ustini tuproq bilan ko'mib, qirg'oq bilan tenglang. Suv quvurdan oqadi!<br>3. Ustidan haydab o'ting.</div><div class=\"tot\">Mukofot: 80 000 so'm</div>", 12);
  },
  stop() { if (this.grp) scene.remove(this.grp); this.grp = null; this.on = false; },
  /** Holatlar: joylashgan quvurlar, to'ldirish foizi, oqim */
  measure() {
    for (const s of this.slots) { s.full = Pipes.list.some(b => b.state === 'ground' && Math.hypot(b.mesh.position.x - s.x, b.mesh.position.z - s.z) < 0.6 && Math.abs(Math.sin(b.yaw - s.yaw)) < 0.3); s.m.visible = !s.full; } this.n = this.slots.filter(s => s.full).length;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); let c = 0, ok = 0; for (let u = -2; u <= 2; u += 1) for (let v = -5; v <= 5; v += 0.5) { c++; if (terrainH(this.cx + fx * u + fz * v, this.cz + fz * u - fx * v) > SITE.L - 0.22) ok++; } this.fill = Math.min(100, Math.round(ok / c * 100 / 0.92));
    const l = Pipes.lines.find(k => k.bs.length >= 3 && k.bs.some(b => Math.hypot(b.mesh.position.x - this.cx, b.mesh.position.z - this.cz) < 1.6)); this.q = l ? Math.abs(l.q) : 0; this.link = l; return this;
  },
  update(dt, a) {
    if (!this.on) return; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), dx = a.x - this.cx, dz = a.z - this.cz, u = dx * fx + dz * fz, v = dx * fz - dz * fx; if (Math.abs(u) < 5 && Math.abs(v) > 5.5) { const s = Math.sign(v); if (this.side && s !== this.side && this.mid) this.pass = true; this.side = s; this.mid = false; } if (Math.abs(u) < 3.5 && Math.abs(v) < 1.5) this.mid = true; if (Math.abs(u) > 7) { this.side = 0; this.mid = false; }
    if ((this.t += dt) < 0.4) return; this.t = 0; this.measure(); if (this.n < 3 || this.fill < 100 || this.q < 0.5) { this.pass = false; return; }
    if (this.pass) { this.stop(); Pipes.state.pipeJobs = (Pipes.state.pipeJobs || 0) + 1; Pipes.o.pay(80000); Pipes.o.showCard(`<h3>✅ O'tish joyi tayyor!</h3><div>Quvurdan sekundiga ${this.q.toFixed(1)} m³ suv o'tyapti, ustidan texnika yuradi.</div><div class="tot">+80 000 so'm</div>`, 7); }
  },
  hud(v, yaw) { if (!this.on) return ''; const d = Math.hypot(v.x - this.cx, v.z - this.cz), a = Math.atan2(this.cx - v.x, this.cz - v.z) - yaw, k = (o, t) => `${o ? '✅' : '▫️'} ${t}`; return `🌉 <b>Quvurli o'tish joyi</b><br>${k(this.n >= 3, `Quvur: ${this.n || 0}/3`)} · ${k(this.fill >= 100, `Tuproq: ${this.fill}%`)}<br>${k(this.q >= 0.5, `Oqim: ${this.q.toFixed(1)} m³/s`)} · ${k(false, "O'tish")}${d > 20 ? `<br><span class="nav" style="transform:rotate(${(-a).toFixed(2)}rad)">⬆</span> ${Math.round(d)} m` : ''}`; }
};
export const PipeJob = J; void G;
