/* Tovushlar — yozuvlar (snd/) va ular yuklanmasa ishlaydigan sintez: dizel dvigateli silindr zarblaridan yig'iladi, gusenitsa, shina, gidravlika, tuproq, yog'in, shamol, qushlar */
import { clamp, lerp, mulberry, smooth } from './core.js';
import { SET, onSet } from './settings.js';
import { WX } from './weather.js';
import { land, surface, SITE, streamZ } from './world.js';
import { PLACE } from './places.js';

let cx = null, master, bus, on = true, N = null; const R = Math.random;
export const A = { get ctx() { return cx; }, get master() { return bus ? bus.fx : null; }, get on() { return on; } };
const buf = (sec, fn) => { const n = Math.floor(cx.sampleRate * sec), b = cx.createBuffer(1, n, cx.sampleRate), d = b.getChannelData(0); fn(d, n, cx.sampleRate); return b; };
const seam = (d, n, m) => { for (let i = 0; i < m; i++) { const k = i / m; d[i] = d[i] * k + d[n - m + i] * (1 - k); } };
/** Halqali shovqin: brown — past, white — baland */
const noise = (sec, brown) => buf(sec, (d, n) => { let l = 0, mx = 0; for (let i = 0; i < n; i++) { const w = R() * 2 - 1; if (brown) { l = l * 0.985 + w * 0.12; d[i] = l; } else d[i] = w; mx = Math.max(mx, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] /= mx; seam(d, n, 2000); });
/** Dizel halqasi: har silindr zarbi — tana rezonansi + yonish «taqillashi». f0 — halqadagi zarblar chastotasi (Gz) */
function diesel(cyl, f0, body, knock, seed) {
  const r = mulberry(seed), cyc = 10, fires = cyl * cyc; return buf(fires / f0, (d, n, sr) => {
    const step = n / fires, am = Array.from({ length: cyl }, () => 0.72 + r() * 0.5), of = Array.from({ length: cyl }, () => (r() - 0.5) * 0.14);
    for (let k = 0; k < fires; k++) {
      const c = k % cyl, s0 = Math.floor((k + of[c]) * step), a = am[c] * (0.9 + r() * 0.2), len = Math.floor(sr * 0.09), kf = 1300 + r() * 900; let nz = 0;
      for (let i = 0; i < len; i++) { const t = i / sr, w = ((s0 + i) % n + n) % n; nz = nz * 0.55 + (r() * 2 - 1) * 0.45;
        d[w] += a * (Math.sin(6.283 * body * t) * Math.exp(-t * 34) + 0.6 * Math.sin(6.283 * body * 2.13 * t + 0.6) * Math.exp(-t * 52) + 0.32 * Math.sin(6.283 * body * 4.7 * t) * Math.exp(-t * 85) + nz * 0.5 * Math.exp(-t * 60)) + a * knock * (Math.sin(6.283 * kf * t) * 0.5 + (r() * 2 - 1) * 0.6) * Math.exp(-t * 420); }
    } let mx = 0; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i])); for (let i = 0; i < n; i++) { const v = d[i] / mx * 1.5; d[i] = v / (1 + Math.abs(v)) * 1.4; }
  });
}
/** Gusenitsa: zveno urilishi va g'ijirlashi */
const track = () => buf(2, (d, n, sr) => { const L = 16, r = mulberry(5); for (let k = 0; k < L; k++) { const s = Math.floor(k * n / L + r() * 400), f = [900, 1450, 2300, 610].map(q => q * (0.9 + r() * 0.2)), a = 0.5 + r() * 0.6; for (let i = 0; i < sr * 0.14; i++) { const t = i / sr, w = (s + i) % n; d[w] += a * ((f.reduce((q, e, j) => q + Math.sin(6.283 * e * t) * Math.exp(-t * (30 + j * 16)), 0)) * 0.2 + (r() * 2 - 1) * 0.5 * Math.exp(-t * 55)); } } });
function loop(b, rate = 1) { const s = cx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, R() * b.duration); return s; }
const gain = (v, to) => { const g = cx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filt = (type, f, q, to) => { const b = cx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
/** Zanjir: manba → filtr → balandlik → shina */
const chan = (b, type, f, q, to, rate = 1) => { const g = gain(0, to), fl = filt(type, f, q, g), s = loop(b, rate); s.connect(fl); return { s, f: fl, g }; };
/* nomi: [silindr, tana rezonansi Gz, taqillash, salt ayl/min, maks ayl/min, turbo, balandlik] */
const ENG = { Kamaz: [8, 74, .55, 620, 2300, 1, 1], Ekskavator: [6, 92, .7, 850, 1950, .7, .85], Kran: [8, 78, .55, 650, 2200, .9, .95], Buldozer: [6, 66, .75, 700, 2000, .8, 0.88], Lesovoz: [6, 62, .5, 560, 2000, 1.2, 1.05], "Yog'och krani": [6, 92, .7, 850, 1950, .7, .85], 'Frontal yuklagich': [6, 80, .65, 750, 2150, .9, 1], Traktor: [4, 104, .9, 750, 2250, .5, .9], Avtopogruzchik: [4, 128, .6, 800, 2400, .15, .72], Samosval: [6, 70, .6, 650, 2100, 1.1, 1.05], 'Karyer samosvali': [12, 50, .5, 620, 1900, 1.4, 0.95], 'Karyer ekskavatori': [12, 46, .55, 600, 1800, 1.3, 1], 'Mini ekskavator': [3, 132, .8, 950, 2300, .15, .68], Katok: [4, 96, .8, 850, 2150, .5, .85] };
/* Haqiqiy yozuvlar (tools/snd.py → snd/*.ogg; USC Cinema / Sunset Editorial to'plami, CC0). Yuklanmasa — sintez tovush qoladi */
const SF = ['truck_idle', 'truck_work', 'truck_low', 'dozer', 'exc', 'crane', 'track', 'pump', 'gravel', 'dig', 'pour', 'creak0', 'creak1'], SB = {}; let real = false;
/* nomi: [salt yozuvi, zo'riqish yozuvi, ohang] */
const REC = { Kamaz: ['truck_idle', 'truck_work', 1], Ekskavator: ['exc', 'exc', 0.92], Kran: ['truck_idle', 'crane', 1], Buldozer: ['dozer', 'dozer', 0.9], Lesovoz: ['truck_idle', 'truck_low', 0.95], "Yog'och krani": ['exc', 'exc', 1.02], 'Frontal yuklagich': ['exc', 'truck_work', 0.97], Traktor: ['truck_idle', 'truck_work', 1.24], Avtopogruzchik: ['truck_idle', 'truck_low', 1.4], Samosval: ['truck_idle', 'truck_low', 0.86], 'Karyer samosvali': ['truck_idle', 'dozer', 0.76], 'Karyer ekskavatori': ['truck_idle', 'exc', 0.7], 'Mini ekskavator': ['exc', 'exc', 1.38], Katok: ['exc', 'dozer', 1.25] };
async function loadReal() {
  try { const q = new URL(import.meta.url).search; await Promise.all(SF.map(async n => { const r = await fetch(new URL('../snd/' + n + '.ogg' + q, import.meta.url)); if (!r.ok) throw new Error(n); SB[n] = await cx.decodeAudioData(await r.arrayBuffer()); })); } catch (e) { console.warn('snd', e); return; }
  const swap = (ch, n) => { ch.s.stop(); ch.s.disconnect(); ch.s = loop(SB[n]); ch.s.connect(ch.f); };
  swap(N.track, 'track'); swap(N.grav, 'gravel'); N.grav.f.type = 'highpass'; N.grav.f.frequency.value = 450; swap(N.dig, 'dig'); swap(N.digH, 'gravel'); swap(N.pour, 'pour'); N.pump = chan(SB.pump, 'lowpass', 2600, 0.5, N.cabF); real = true;
}
/** Bir martalik yozuv: metall g'ijirlashi va h.k. */
export function sample(n, vol = 1, rate = 1, to = null) { if (!cx || !on || !SB[n]) return; const s = cx.createBufferSource(), g = gain(vol, to || bus.fx); s.buffer = SB[n]; s.playbackRate.value = rate; s.connect(g); s.start(); }
let crk = 2;
let eng = null; const engs = {};
function engine(v) {
  if (engs[v.name]) return engs[v.name]; const [cyl, body, kn, idle, max, tb, lv] = ENG[v.name] || ENG.Kamaz, f0 = 40, out = gain(0, N.cabF), bd = filt('lowshelf', 160, 0.7, out); bd.gain.value = 5; const b = diesel(cyl, f0, body, kn, cyl * 31 + body);
  const sy = gain(1, bd), rg = gain(1, bd), lo = gain(1, sy), lp = filt('lowpass', 700, 0.5, lo), hi = gain(0, sy), hp = filt('bandpass', 1500, 0.4, hi), s = loop(b); s.connect(lp); s.connect(hp);
  const fan = gain(0, out), ff = filt('bandpass', 700, 0.6, fan); N.wn.connect(ff); const tg = gain(0, out), to = cx.createOscillator(); to.type = 'sine'; const t2 = cx.createOscillator(); t2.type = 'triangle'; to.connect(tg); const t2g = gain(0.25, tg); t2.connect(t2g); to.start(); t2.start();
  return engs[v.name] = { sy, rg, rec: REC[v.name] || REC.Kamaz, cyl, f0, idle, max, tb, lv, out, lp, hi, s, fan, ff, tg, to, t2, rpm: idle, sp: 0 };
}
export function initAudio() {
  if (cx) { cx.resume?.(); return; } try { cx = new (window.AudioContext || window.webkitAudioContext)(); } catch { cx = null; return; }
  master = gain(SET.vol); const comp = cx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2; master.connect(comp); comp.connect(cx.destination); A.out = comp;
  bus = { eng: gain(SET.volEng, master), fx: gain(SET.volFx, master), amb: gain(SET.volAmb, master) }; N = {};
  const wh = N.wh = noise(4), br = N.br = noise(5, true); N.wn = loop(wh);
  N.cabF = filt('lowpass', 9000, 0.4, bus.eng); N.outF = filt('lowpass', 12000, 0.4, bus.amb);                        // kabina ichida tashqi tovushlar bo'g'iqroq
  N.track = chan(track(), 'highshelf', 1800, 0.5, N.cabF); N.track.f.gain.value = -8; N.roll = chan(br, 'lowpass', 420, 0.4, N.cabF); N.grav = chan(wh, 'bandpass', 1700, 0.7, N.cabF); N.snow = chan(wh, 'bandpass', 520, 1.1, N.cabF);
  N.hydO = cx.createOscillator(); N.hydO.type = 'sawtooth'; N.hydG = gain(0, N.cabF); const hf = filt('bandpass', 620, 2.2, N.hydG); N.hydO.connect(hf); N.hydO.start(); N.hydN = chan(wh, 'bandpass', 2900, 1.2, N.cabF);
  N.dig = chan(br, 'lowpass', 900, 0.5, bus.fx, 1.7); N.digH = chan(wh, 'bandpass', 2100, 0.6, bus.fx); N.pour = chan(wh, 'bandpass', 1100, 0.5, bus.fx); N.pourL = chan(br, 'lowpass', 300, 0.5, bus.fx, 1.3);
  N.rain = chan(wh, 'bandpass', 3600, 0.35, N.outF); N.rainL = chan(br, 'lowpass', 700, 0.4, N.outF, 1.5); N.roof = chan(wh, 'bandpass', 480, 0.9, bus.amb); N.wind = chan(br, 'bandpass', 260, 0.8, N.outF); N.howl = chan(wh, 'bandpass', 640, 9, N.outF);
  N.water = chan(wh, 'bandpass', 900, 0.5, N.outF); N.waterL = chan(br, 'lowpass', 380, 0.5, N.outF); N.car = chan(br, 'lowpass', 240, 0.6, N.outF, 1.2); N.night = gain(0, N.outF); const cr = cx.createOscillator(); cr.type = 'sine'; cr.frequency.value = 4300; const am = gain(0, N.night), l1 = cx.createOscillator(); l1.type = 'square'; l1.frequency.value = 17; l1.connect(gain(0.5, am.gain)); cr.connect(am); cr.start(); l1.start();
  loadReal(); N.beep = gain(0, bus.fx); const bo = cx.createOscillator(); bo.type = 'square'; bo.frequency.value = 1180; const bf = filt('bandpass', 1200, 2, N.beep); bo.connect(gain(0.12, bf)); bo.start(); N.vib = chan(br, 'lowpass', 90, 2, N.cabF, 1.1);
}
onSet(k => { if (!cx) return; if (k === 'vol') master.gain.value = on ? SET.vol : 0; if (k === 'volEng') bus.eng.gain.value = SET.volEng; if (k === 'volFx') bus.fx.gain.value = SET.volFx; if (k === 'volAmb') bus.amb.gain.value = SET.volAmb; });
export const sndReady = () => real;
export function setSound(v) { on = v; if (cx) master.gain.value = v ? SET.vol : 0; }
/** Bir martalik shovqin zarbi */
export function burst(freq, type, dur, vol, delay = 0, to = null, q = 1) {
  if (!cx || !on || vol < 0.004) return; const s = cx.createBufferSource(); s.buffer = N.wh; const g = cx.createGain(), f = filt(type, freq, q, g), t = cx.currentTime + delay; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); g.connect(to || bus.fx); s.start(t, R() * 3, dur + 0.05);
}
export function tone(f0, f1, dur, vol, type = 'sine', delay = 0, to = null) { if (!cx || !on) return; const o = cx.createOscillator(), g = cx.createGain(), t = cx.currentTime + delay; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0002, t + dur); o.connect(g); g.connect(to || bus.fx); o.start(t); o.stop(t + dur + 0.02); }
export const metal = (v = 1, f = 520) => { for (const [k, d] of [[1, .5], [2.76, .3], [5.4, .16], [8.9, .08]]) tone(f * k, f * k * 0.995, d * (0.7 + 0.5 * v), 0.14 * v / Math.sqrt(k)); burst(2600, 'bandpass', 0.05, 0.4 * v); };
export const thud = (v = 1) => { tone(92, 38, 0.28, 0.5 * v); burst(240, 'lowpass', 0.32, 0.7 * v); };
export const thunder = () => { const d = 0.4 + R() * 1.6, near = d < 0.9; if (near) burst(2600, 'highpass', 0.18, 0.4, d, bus.amb); for (let i = 0; i < 9; i++) burst(70 + R() * 150, 'lowpass', 1 + R() * 2.4, (near ? 0.9 : 0.55) * (1 - i * 0.07), d + i * (0.1 + R() * 0.28), bus.amb); };
export const airBrake = () => { burst(4200, 'highpass', 0.55, 0.2); burst(1500, 'bandpass', 0.18, 0.2); };
/** Yog'och qarsillashi: v — kuchi, p — ohang */
export const crack = (v = 1, p = 1) => { burst(2100 * p, 'bandpass', 0.05, 1.0 * v); burst(850 * p, 'bandpass', 0.2, 0.8 * v, 0.015); tone(190 * p, 80 * p, 0.16, 0.25 * v, 'triangle'); for (let i = 0; i < 9 * v; i++) burst((900 + R() * 2600) * p, 'bandpass', 0.025 + R() * 0.05, (0.2 + R() * 0.5) * v, 0.05 + Math.pow(R(), 1.6) * 0.9, null, 3); };
/** Barglar shitirlashi va yerga urilish */
export const treeFall = (v = 1) => { for (let i = 0; i < 12; i++) burst(3000 + R() * 2500, 'bandpass', 0.25, 0.16 * v, i * 0.05 + R() * 0.05); thud(v); };
export function horn(name, far) {
  if (!cx || !on) return; const t = cx.currentTime, big = /Kamaz|Lesovoz|Kran|samosval/i.test(name) && !far, F = far ? [392, 494] : big ? [155, 196, 233] : name === 'Buldozer' ? [196, 247] : [311, 392], g = cx.createGain(), f = filt('lowpass', big ? 2400 : 1900, 0.8, g), v = far ? 0.05 : 0.2; g.connect(bus.fx); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.05); g.gain.setValueAtTime(v, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
  for (const fr of F) for (const d of [0.997, 1.004]) { const o = cx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(fr * d * 0.94, t); o.frequency.linearRampToValueAtTime(fr * d, t + 0.09); o.connect(f); o.start(t); o.stop(t + 0.9); }
}
function bird() { const f = 2300 + R() * 2200, n = 2 + R() * 5 | 0, v = 0.018 + R() * 0.03, k = R(); for (let i = 0; i < n; i++) tone(f * (k < 0.5 ? 1 : 0.8 + 0.08 * i), f * (k < 0.5 ? 1.35 : 0.7), 0.06 + 0.07 * k, v, 'sine', i * (0.09 + 0.08 * k), N.outF); }
const set = (p, v, t = 0.08) => p.setTargetAtTime(v, cx.currentTime, t);
let pl = 0, pv = null, tb = 0, ts = 0, te = 0, digL = 0, pourL = 0, gustT = 0, pArm = 0, cabO = null;
/** Har kadr: v — tanlangan texnika, day — kun yorug'ligi, cars — yaqin mashinagacha masofa va tezligi */
export function updateAudio(dt, t, v, inCab, day, cars, camP) {
  if (!cx || !on) return; if (dt <= 0) dt = 1 / 60; const e = engine(v), sp = Math.abs(v.vf ?? v.spd ?? 0), lug = v.lug || 0, trk = v.vf === undefined || !v.wheels.length, inp = v.inp || {};
  if (eng !== e) { if (eng) set(eng.out.gain, 0, 0.12); eng = e; pv = null; }
  // aylanishlar soni: g'ildiraklida uzatmalar almashadi, gusenitsalida gidrouzatma — deyarli o'zgarmas
  let want; if (trk || v.name === 'Avtopogruzchik') want = e.idle + (e.max - e.idle) * clamp(0.62 * (v.thr || 0) + 0.45 * (v.arm ? 1 : 0) + sp * 0.03, 0, 0.92); else { const g = [0, 2.2, 4.2, 6.8, 10, 14, 40]; let k = 1; while (sp > g[k]) k++; const f = (sp - g[k - 1] * 0.55) / (g[k] - g[k - 1] * 0.55); if (e.k !== undefined && e.k !== k && sp > 1) e.cut = 0.28; e.k = k; want = e.idle + (e.max - e.idle) * clamp((sp > 0.3 ? 0.2 + 0.72 * f : 0) + (v.thr || 0) * 0.2 + (v.arm || v.wslip ? 0.3 : 0), 0, 1); }
  if (e.cut > 0) { e.cut -= dt; want *= 0.72; } want *= 1 - 0.24 * lug; e.rpm = lerp(e.rpm, want, 1 - Math.exp(-(want > e.rpm ? 3.2 : 2.2) * dt)); const rp = (e.rpm - e.idle) / (e.max - e.idle), load = clamp((e.cut > 0 ? 0 : v.thr || 0) * 0.65 + lug * 0.6 + (v.arm ? 0.35 : 0), 0, 1), fire = e.rpm / 120 * e.cyl;
  e.sp = lerp(e.sp, load, 1 - Math.exp(-2 * dt)); const wob = 1 + 0.012 * Math.sin(t * 9) * (1 - rp);
  if (real) {   // yozuv: salt va zo'riqish qatlamlari aylanish va yukka qarab aralashadi; sintezdan faqat past bas qoladi
    if (!e.ra) { const mk = n => { const g = gain(0, e.rg), f = filt('lowpass', 3000, 0.4, g), s = loop(SB[n]); s.connect(f); return { s, f, g }; }; e.ra = mk(e.rec[0]); e.rb = mk(e.rec[1]); }
    const k = clamp(rp * 0.75 + load * 0.6, 0, 1), P = e.rec[2]; set(e.ra.s.playbackRate, P * clamp(e.rpm / e.idle, 0.6, 1.8) * wob, 0.06); set(e.rb.s.playbackRate, P * clamp(e.rpm / (e.idle + 0.62 * (e.max - e.idle)), 0.5, 1.6) * wob, 0.06);
    set(e.ra.g.gain, 2.1 * Math.cos(k * 1.571), 0.12); set(e.rb.g.gain, 2.6 * Math.sin(k * 1.571), 0.12); set(e.ra.f.frequency, 1800 + 3000 * rp, 0.1); set(e.rb.f.frequency, 1500 + 5500 * load, 0.1); set(e.sy.gain, 0.3, 0.2);
  }
  set(e.s.playbackRate, fire / e.f0 * wob, 0.05); set(e.lp.frequency, real ? 130 : 420 + 900 * rp + 1300 * load, 0.1); set(e.hi.gain, real ? 0 : 0.12 + 0.3 * load + 0.16 * rp, 0.1); set(e.out.gain, e.lv * (0.2 + 0.13 * rp + 0.2 * load) * (inCab ? 0.72 : 1), 0.1);
  set(e.fan.gain, 0.025 + 0.1 * rp, 0.15); set(e.ff.frequency, 500 + 700 * rp, 0.15); const tf = 1900 + 5200 * (0.3 * rp + 0.7 * e.sp); set(e.to.frequency, tf, 0.2); set(e.t2.frequency, tf * 1.5, 0.2); set(e.tg.gain, 0.011 * e.tb * smooth(0.25, 0.9, e.sp) * (0.4 + rp), 0.2);
  if (e.pl > 0.75 && load < 0.35 && e.tb > 0.6 && R() < 0.5) burst(3000, 'highpass', 0.28, 0.07 * e.tb); e.pl = lerp(e.pl || 0, load, 1 - Math.exp(-5 * dt));
  if (cabO !== inCab) { cabO = inCab; set(N.cabF.frequency, inCab ? 950 : 9500, 0.15); set(N.outF.frequency, inCab ? 700 : 14000, 0.15); }
  // yurish: gusenitsa, shina, shag'al, qor
  const s = v.lastR && v.lastR.s || surface(v.x, v.z), sn = s.snow || 0, hard = s.hard || 0; if (trk) { set(N.track.s.playbackRate, clamp(sp * 0.62, 0.15, 2.2)); set(N.track.g.gain, clamp(sp * 0.35, 0, 0.42) * (1 - 0.5 * sn) * (hard ? 1.25 : 0.8)); } else set(N.track.g.gain, 0);
  set(N.roll.g.gain, trk ? sp * 0.03 : clamp(sp * 0.035, 0, 0.45)); set(N.roll.f.frequency, 160 + sp * 26); set(N.grav.g.gain, (hard ? 0.006 : 0.028) * sp * (1 - sn) * (1 - 0.6 * (s.mud || 0)) * (0.8 + 0.4 * R()), 0.05); set(N.snow.g.gain, clamp(sp * 0.05, 0, 0.3) * sn * (0.75 + 0.5 * R()), 0.04);
  if (trk && sp > 0.4 && (ts -= dt) < 0) { ts = 0.5 + R() * 2.4; const f = 1500 + R() * 1500; tone(f, f * (0.75 + R() * 0.5), 0.14 + R() * 0.25, 0.018, 'triangle', 0, N.cabF); }
  // gidravlika: nasos ohangi yuk bilan ko'tariladi
  const ar = v.arm ? 1 : 0; pArm = lerp(pArm, ar, 1 - Math.exp(-9 * dt)); set(N.hydO.frequency, (280 + 240 * rp) * (1 - 0.18 * lug), 0.06); set(N.hydG.gain, real ? 0 : 0.05 * pArm * (1 + lug), 0.05); set(N.hydN.g.gain, (real ? 0.012 : 0.025) * pArm * (1 + 2 * lug), 0.05); if (real) { set(N.pump.s.playbackRate, (0.7 + 0.45 * rp + 0.12 * pArm) * (1 - 0.2 * lug), 0.09); set(N.pump.g.gain, (0.02 + 0.26 * pArm * (1 + 0.7 * lug)) * (trk || v.arm ? 1 : 0), 0.06); set(N.pump.f.frequency, 1500 + 2600 * lug, 0.1); if ((crk -= dt * (lug > 0.45 ? 1 : 0)) < 0) { crk = 2.5 + R() * 5; sample(R() < 0.5 ? 'creak0' : 'creak1', 0.1 + 0.3 * lug, 0.6 + R() * 0.35, N.cabF); } } if (ar !== e.par) { if (!ar) { burst(500, 'lowpass', 0.09, 0.22, 0, N.cabF); } e.par = ar; }
  // tuproq: qazish va to'kish yuk o'zgarishidan bilinadi
  const ld = v.name === 'Buldozer' ? null : v.sand !== undefined ? v.sand : v.load !== undefined && typeof v.load === 'number' ? (v.isExc ? v.load / v.cap : v.load) : null; let dg = 0, pr = 0; if (ld !== null) { if (pv === v) { const q = (ld - pl) / dt; if (q > 0.02) dg = clamp(q * 1.2, 0, 1); else if (q < -0.02) pr = clamp(-q * (v.sand !== undefined ? 0.3 : 1), 0, 1); } pl = ld; pv = v; }
  if (v.name === 'Buldozer') dg = clamp((v.moved || 0) / dt * 0.35, 0, 1) * 0.8 + (v.block || 0) * 0.3; const m = v.mat ?? land.lastMat, st = m === 2 || m === 4 ? 1 : m === 5 ? -1 : 0; digL = lerp(digL, dg, 1 - Math.exp(-(dg > digL ? 14 : 5) * dt)); pourL = lerp(pourL, pr, 1 - Math.exp(-(pr > pourL ? 12 : 4) * dt));
  const cr = 0.7 + 0.6 * R(), ic = inCab ? 0.6 : 1; set(N.dig.g.gain, digL * 0.75 * cr * ic, 0.03); set(N.dig.f.frequency, (st > 0 ? 1500 : st < 0 ? 500 : 850) * (real ? 3 : 1)); if (real) set(N.dig.s.playbackRate, st > 0 ? 1.15 : st < 0 ? 0.7 : 0.9); set(N.digH.g.gain, digL * (st > 0 ? 0.2 : 0.07) * cr * ic, 0.03); if (digL > 0.2 && st > 0 && R() < dt * 16) burst(1800 + R() * 2400, 'bandpass', 0.03, 0.3 * digL, 0, null, 5);
  set(N.pour.g.gain, pourL * (st > 0 ? 0.36 : 0.2) * cr * ic, 0.04); set(N.pour.f.frequency, st > 0 ? 1700 : st < 0 ? 600 : 950); set(N.pourL.g.gain, pourL * 0.45 * cr * ic, 0.04); set(N.vib.g.gain, (v.vk || 0) * 0.9, 0.1);
  // tabiat
  gustT += dt; const gu = 0.6 + 0.4 * Math.sin(gustT * 0.43) * Math.sin(gustT * 0.17 + 1), W = WX.wind * gu; set(N.rain.g.gain, WX.rain * (inCab ? 0.1 : 0.26), 0.3); set(N.rainL.g.gain, WX.rain * 0.35, 0.3); set(N.roof.g.gain, inCab ? WX.rain * 0.3 : 0, 0.2); if (inCab && WX.rain > 0.1 && R() < WX.rain * dt * 40) burst(380 + R() * 900, 'bandpass', 0.03, 0.1 + R() * 0.14, 0, bus.amb, 4);
  set(N.wind.g.gain, 0.05 + W * 0.3, 0.4); set(N.wind.f.frequency, 190 + W * 170, 0.5); set(N.howl.g.gain, clamp(W - 0.7, 0, 1.6) * 0.16, 0.4); set(N.howl.f.frequency, 480 + 260 * gu, 0.4);
  const dw = PLACE ? PLACE.waterDist(camP.x, camP.z) : Math.hypot(Math.max(0, Math.abs(camP.x - SITE.x) - SITE.w / 2), camP.z - streamZ(clamp(camP.x, SITE.x - SITE.w / 2, SITE.x + SITE.w / 2))), wt = clamp(1 - dw / 34, 0, 1) ** 2; set(N.water.g.gain, wt * 0.17 * (0.85 + 0.3 * R()), 0.1); set(N.waterL.g.gain, wt * 0.2, 0.2); set(N.car.g.gain, cars ? clamp(1 - cars[0] / 32, 0, 1) ** 2 * clamp(cars[1] / 8, 0, 1) * 0.5 : 0, 0.2);
  const quiet = (1 - clamp(WX.rain * 3, 0, 1)) * (land.G > 0.05 ? 0 : 1); set(N.night.gain, quiet * (1 - day) * 0.011, 0.6); if ((tb -= dt) < 0) { tb = 1.2 + R() * 6; if (quiet > 0.5 && day > 0.4) bird(); }
  const rev = (v.vf ?? v.spd ?? 0) < -0.3; te += dt; set(N.beep.gain, rev && te % 1 < 0.5 ? 1 : 0, 0.008);
}
export function pauseAudio(p) { if (!cx) return; if (p) cx.suspend(); else cx.resume(); }
