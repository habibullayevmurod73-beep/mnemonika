'use strict';
/* =========================================================
   MNEMONIKA — yadro: holat, XP, seriya, vazifalar, yutuqlar,
   kechikkan eslash, ovoz, yordamchi funksiyalar
   ========================================================= */

// ---------- DOM yordamchilari ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const pct = x => Math.round((x || 0) * 100) + '%';
const plural = (n, w) => `${n} ta ${w}`;

// ---------- Tasodifiy sonlar (seed bilan — do'st musobaqasi uchun) ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function makeRng(seed) {
  const r = mulberry32(seed >>> 0);
  const api = {
    seed,
    next: r,
    int: (a, b) => a + Math.floor(r() * (b - a + 1)),
    pick: arr => arr[Math.floor(r() * arr.length)],
    shuffle: arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  };
  api.sample = (arr, n) => api.shuffle(arr).slice(0, n);
  return api;
}
const newSeed = () => Math.floor(10000 + Math.random() * 89999);
const RND = makeRng(Date.now() % 1e9);
function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------- Sana ----------
function dayKey(d = new Date()) { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }
function dayShift(key, delta) { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + delta)); }
const WEEKDAYS = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
function fmtAgo(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return 'hozir';
  if (m < 60) return `${m} daqiqa`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} soat`;
  return `${Math.round(h / 24)} kun`;
}

// ---------- Matnni solishtirish ----------
function normText(s) {
  return String(s || '').toLowerCase()
    .replace(/[ʻʼ‘’`´']/g, "'")
    .replace(/[.,!?;:"«»()\-—–]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function sameWord(input, answer) {
  const a = normText(input), b = normText(answer);
  if (!a) return false;
  if (a === b) return true;
  const a2 = a.replace(/'/g, '').replace(/\s/g, ''), b2 = b.replace(/'/g, '').replace(/\s/g, '');
  if (a2 === b2) return true;
  if (b2.length >= 5 && lev(a2, b2) <= 1) return true;
  if (b2.length >= 9 && lev(a2, b2) <= 2) return true;
  return false;
}

// ---------- O'zbek qo'shimchalari ----------
const loc = w => w + 'da';
const acc = w => w + 'ni';
const dat = w => /k$/.test(w) ? w + 'ka' : /q$/.test(w) ? w + 'qa' : w + 'ga';
function fillTpl(tpl, map) { return cap(tpl.replace(/\{(\w)\}/g, (_, k) => map[k] ?? '')); }

// ---------- Major tizimi ----------
function majorParts(word) {
  const w = normText(word).replace(/\s/g, '');
  const parts = [];
  for (let i = 0; i < w.length; i++) {
    const c = w[i], n = w[i + 1];
    if ((c === 's' || c === 'c') && n === 'h') { parts.push({ t: c + n, d: 6 }); i++; continue; }
    if (c === 'g' && n === "'") { parts.push({ t: "g'", d: 7 }); i++; continue; }
    if (c === 'o' && n === "'") { parts.push({ t: "o'" }); i++; continue; }
    const d = MAJOR_LETTERS[c];
    parts.push(d != null ? { t: c, d } : { t: c });
  }
  return parts;
}
const majorCode = word => majorParts(word).filter(p => p.d != null).map(p => p.d).join('');
function majorHtml(word) {
  return majorParts(word).map(p => p.d != null ? `<b class="mj">${esc(p.t.toUpperCase())}<sub>${p.d}</sub></b>` : `<span class="mv">${esc(p.t)}</span>`).join('');
}
const MAJOR_POOL = (() => {
  const seen = new Set(), out = [];
  for (const x of [...MAJOR_EXTRA, ...WORDS]) {
    if (seen.has(x.w)) continue; seen.add(x.w);
    const code = majorCode(x.w);
    if (code) out.push({ ...x, code });
  }
  return out;
})();
const MAJOR_MAP = MAJOR_POOL.reduce((m, x) => { (m[x.code] = m[x.code] || []).push(x); return m; }, {});

// ---------- Holat (localStorage) ----------
const STORE_KEY = 'mnemonika.save.v1';
function defaultState() {
  return {
    v: 1, created: Date.now(), onboarded: false, name: '',
    xp: 0, level: 1,
    streak: { count: 0, best: 0, last: null },
    days: {},
    history: [],
    errors: { digits: {}, loci: {}, names: {}, major: {}, words: {} },
    palace: { preset: 'uy', name: PALACE_PRESETS[0].name, loci: PALACE_PRESETS[0].loci.slice(), custom: false },
    delayed: [],
    delayedLog: [],
    quests: { date: null, list: [], bonus: false },
    questDays: 0,
    badges: {},
    lessons: {},
    best: {},
    settings: { theme: 'auto', sound: true },
    challenges: [],
    campaign: {},
    daily: {},
    piBest: 0,
  };
}
let S;
function loadState() {
  const d = defaultState();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      S = { ...d, ...p, errors: { ...d.errors, ...(p.errors || {}) }, settings: { ...d.settings, ...(p.settings || {}) }, streak: { ...d.streak, ...(p.streak || {}) }, palace: { ...d.palace, ...(p.palace || {}) } };
      return;
    }
  } catch (e) { console.warn(e); }
  S = d;
}
function saveState() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* xotira to'la yoki bloklangan */ } }
const dayRec = k => (S.days[k] = S.days[k] || { games: 0, xp: 0 });

// ---------- Taymerlar (o'yindan chiqqanda tozalanadi) ----------
const Timers = {
  ids: [],
  timeout(fn, ms) { const id = setTimeout(fn, ms); this.ids.push(['t', id]); return id; },
  interval(fn, ms) { const id = setInterval(fn, ms); this.ids.push(['i', id]); return id; },
  clear() { for (const [k, id] of this.ids) k === 't' ? clearTimeout(id) : clearInterval(id); this.ids = []; },
};

// ---------- Ovoz ----------
const Sound = {
  ctx: null,
  play(type) {
    if (!S.settings.sound) return;
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const c = this.ctx; if (c.state === 'suspended') c.resume();
      const seqs = {
        ok: [[660, .07], [990, .12]],
        bad: [[240, .12], [190, .2]],
        click: [[600, .035]],
        flip: [[480, .05]],
        tick: [[1200, .025]],
        win: [[523, .09], [659, .09], [784, .09], [1047, .25]],
        level: [[392, .09], [523, .09], [659, .09], [784, .09], [1047, .32]],
        badge: [[880, .08], [1175, .08], [1568, .2]],
      };
      let t = c.currentTime;
      for (const [f, d] of seqs[type] || []) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = type === 'bad' ? 'triangle' : 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(c.destination);
        o.start(t); o.stop(t + d + 0.03);
        t += d * 0.85;
      }
    } catch (e) { /* ovoz ishlamasa — jim davom etamiz */ }
  },
};

// ---------- Toast, modal, konfetti ----------
function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = msg;
  $('#toast-root').appendChild(el);
  setTimeout(() => el.classList.add('out'), 3000);
  setTimeout(() => el.remove(), 3500);
}
function modal(html, { onClose, wide = false, sticky = false } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  $('#modal-root').appendChild(wrap);
  const close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 220); onClose && onClose(); };
  if (!sticky) wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
  $$('[data-close]', wrap).forEach(b => b.addEventListener('click', close));
  return { el: wrap.firstElementChild, close };
}
function confirmBox(text, okLabel = 'Ha') {
  return new Promise(res => {
    const m = modal(`<h3>${text}</h3><div class="row end mt"><button class="btn ghost" data-no>Bekor qilish</button><button class="btn danger" data-yes>${okLabel}</button></div>`, { onClose: () => res(false) });
    $('[data-no]', m.el).onclick = () => m.close();
    $('[data-yes]', m.el).onclick = () => { res(true); m.close(); };
  });
}
const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function confetti() {
  if (reduceMotion()) return;
  const c = $('#confetti'), ctx = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight; c.style.display = 'block';
  const colors = ['#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#f43f5e'];
  const ps = Array.from({ length: 150 }, () => ({
    x: innerWidth / 2 + (Math.random() - .5) * 240, y: innerHeight / 3,
    vx: (Math.random() - .5) * 15, vy: -Math.random() * 13 - 4,
    s: Math.random() * 7 + 4, c: colors[Math.random() * colors.length | 0],
    r: Math.random() * 6, vr: (Math.random() - .5) * .35,
  }));
  let t = 0;
  setTimeout(() => { t = 999; ctx.clearRect(0, 0, c.width, c.height); c.style.display = 'none'; }, 4500);
  (function frame() {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const p of ps) {
      p.x += p.vx; p.y += p.vy; p.vy += .33; p.vx *= .99; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
    }
    if (++t < 170) requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, c.width, c.height); c.style.display = 'none'; }
  })();
}

// ---------- Daraja va XP ----------
const xpNeed = lvl => 100 + (lvl - 1) * 60;
function levelInfo(xp = S.xp) {
  let lvl = 1, rem = xp;
  while (rem >= xpNeed(lvl)) { rem -= xpNeed(lvl); lvl++; }
  return { lvl, rem, need: xpNeed(lvl), pct: rem / xpNeed(lvl) };
}
const LEVEL_TITLES = ['Yangi boshlovchi', 'Qiziquvchi', 'Shogird', 'Izlanuvchi', 'Obrazchi', 'Saroy quruvchi', 'Xotira ustasi', 'Mnemonist', 'Akademik', 'Xotira sultoni', 'Afsonaviy'];
const levelTitle = l => LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((l - 1) / 2))];
const suggestedDiff = () => { const l = levelInfo().lvl; return l < 3 ? 1 : l < 6 ? 2 : 3; };

function addXP(n) {
  if (!n) return false;
  const before = levelInfo().lvl;
  S.xp += n;
  dayRec(dayKey()).xp += n;
  const after = levelInfo().lvl;
  S.level = after;
  saveState();
  questEvent('xp', { n });
  if (typeof renderTopbar === 'function') renderTopbar(n);
  if (after > before) {
    Sound.play('level');
    setTimeout(() => { toast(`🎉 <b>Yangi daraja: ${after}!</b> — ${levelTitle(after)}`, 'gold'); confetti(); }, 300);
  }
  checkBadges();
  return after > before;
}

function markActive() {
  const today = dayKey();
  const st = S.streak;
  if (st.last === today) return;
  st.count = st.last === dayShift(today, -1) ? st.count + 1 : 1;
  st.last = today;
  st.best = Math.max(st.best, st.count);
  if (st.count > 1) setTimeout(() => toast(`🔥 Seriya: <b>${st.count} kun</b> ketma-ket!`, 'fire'), 600);
}
function streakAlive() { const t = dayKey(); return S.streak.last === t || S.streak.last === dayShift(t, -1); }

const DIFF_MULT = [1, 1, 1.5, 2];
function recordGame({ mode, score, total, dur = 0, diff = 2, extra = {} }) {
  const accy = total ? score / total : 0;
  let xp = Math.round(total * accy * 6 * (DIFF_MULT[diff] || 1)) + (accy === 1 ? 20 : 0);
  xp = Math.max(5, xp);
  const entry = { t: Date.now(), mode, score, total, acc: accy, dur, diff, xp, ...extra };
  S.history.push(entry);
  if (S.history.length > 600) S.history.shift();
  dayRec(dayKey()).games++;
  markActive();
  const b = S.best[mode];
  if (!b || accy > b.acc || (accy === b.acc && total > b.total)) S.best[mode] = { acc: accy, score, total, t: entry.t };
  saveState();
  questEvent('game', entry);
  const leveled = addXP(xp);
  checkBadges();
  return { xp, acc: accy, leveled };
}

// ---------- Kunlik vazifalar ----------
const QUEST_POOL = [
  { id: 'play2', icon: '🎮', text: 'Istalgan 2 ta o\'yin o\'ynang', goal: 2, on: (e) => e === 'game' ? 1 : 0 },
  { id: 'palace3', icon: '🏛️', text: 'Bugun 3 ta saroy xonasini to\'g\'ri to\'ldiring', goal: 3, on: (e, d) => e === 'game' && d.mode === 'palace' ? d.score : 0 },
  { id: 'acc90', icon: '🎯', text: 'Biror o\'yinda 90%+ natija oling', goal: 1, on: (e, d) => e === 'game' && d.acc >= 0.9 ? 1 : 0 },
  { id: 'lesson', icon: '📚', text: '1 ta darsni o\'qib, savolga javob bering', goal: 1, on: e => e === 'lesson' ? 1 : 0 },
  { id: 'numbers', icon: '🔢', text: 'Raqam obrazlarida 8 ta raqamni to\'g\'ri eslang', goal: 8, on: (e, d) => e === 'game' && d.mode === 'numbers' ? d.score : 0 },
  { id: 'story', icon: '🔗', text: 'Hikoya zanjirida 1 ta raund o\'ynang', goal: 1, on: (e, d) => e === 'game' && d.mode === 'story' ? 1 : 0 },
  { id: 'names', icon: '🙂', text: '5 ta ismni to\'g\'ri eslang', goal: 5, on: (e, d) => e === 'game' && d.mode === 'names' ? d.score : 0 },
  { id: 'xp150', icon: '⭐', text: 'Bugun 150 XP yig\'ing', goal: 150, on: (e, d) => e === 'xp' ? d.n : 0 },
  { id: 'major', icon: '📞', text: 'Major tizimida 1 ta mashq bajaring', goal: 1, on: (e, d) => e === 'game' && d.mode === 'major' ? 1 : 0 },
  { id: 'text', icon: '📜', text: 'She\'r va matn rejimida 1 ta matn yodlang', goal: 1, on: (e, d) => e === 'game' && d.mode === 'text' ? 1 : 0 },
  { id: 'delayed', icon: '⏰', text: 'Kechikkan eslash testidan o\'ting', goal: 1, on: e => e === 'delayed' ? 1 : 0, cond: () => S.delayed.length > 0 },
  { id: 'level', icon: '🗺️', text: 'Sarguzashtda 1 ta bosqichni yulduz bilan o\'ting', goal: 1, on: (e, d) => e === 'level' && d.stars > 0 ? 1 : 0 },
  { id: 'stars3', icon: '⭐', text: 'Sarguzashtda 3 yulduz oling', goal: 1, on: (e, d) => e === 'level' && d.stars === 3 ? 1 : 0 },
  { id: 'daily', icon: '📅', text: 'Kunlik chellenjni o\'ynang', goal: 1, on: e => e === 'daily' ? 1 : 0 },
  { id: 'match', icon: '🃏', text: 'Juft kartalarda 1 ta raund o\'ynang', goal: 1, on: (e, d) => e === 'game' && d.mode === 'match' ? 1 : 0 },
  { id: 'english', icon: '🌐', text: '5 ta inglizcha so\'zni to\'g\'ri eslang', goal: 5, on: (e, d) => e === 'game' && d.mode === 'english' ? d.score : 0 },
];
function ensureQuests() {
  const k = dayKey();
  if (S.quests.date === k && S.quests.list.length) return;
  const r = makeRng(hashStr(k + (S.created || '')));
  const pool = QUEST_POOL.filter(q => !q.cond || q.cond());
  // birinchisi doim oson bo'lsin
  const first = pool.find(q => q.id === 'play2');
  const rest = r.sample(pool.filter(q => q !== first), 2);
  S.quests = { date: k, list: [first, ...rest].map(q => ({ id: q.id, prog: 0, done: false })), bonus: false };
  saveState();
}
let questBusy = false;
function questEvent(e, d = {}) {
  ensureQuests();
  const rewards = [];
  for (const q of S.quests.list) {
    if (q.done) continue;
    const def = QUEST_POOL.find(x => x.id === q.id);
    if (!def) continue;
    const inc = def.on(e, d);
    if (inc > 0) {
      q.prog = Math.min(def.goal, q.prog + inc);
      if (q.prog >= def.goal) { q.done = true; rewards.push(def); }
    }
  }
  saveState();
  if (rewards.length) {
    setTimeout(() => {
      for (const def of rewards) { toast(`✅ Kunlik vazifa: <b>${esc(def.text)}</b> <span class="xp-tag">+30 XP</span>`, 'ok'); Sound.play('badge'); addXP(30); }
      if (!S.quests.bonus && S.quests.list.every(q => q.done)) {
        S.quests.bonus = true; S.questDays = (S.questDays || 0) + 1; saveState();
        toast('🏅 Barcha kunlik vazifalar bajarildi! <span class="xp-tag">+50 XP</span>', 'gold');
        addXP(50);
      }
      if (typeof refreshIfHome === 'function') refreshIfHome();
    }, 400);
  }
}

// ---------- Kechikkan eslash ----------
const DELAY_STAGES = [
  { k: '10m', ms: 10 * 60e3, label: '10 daqiqa' },
  { k: '1d', ms: 864e5, label: '1 kun' },
  { k: '3d', ms: 3 * 864e5, label: '3 kun' },
];
function addDelayed(mode, title, items) {
  S.delayed.push({ id: Date.now().toString(36) + RND.int(10, 99), mode, title, created: Date.now(), items, res: {} });
  S.delayed = S.delayed.slice(-10);
  saveState();
}
function dueDelayed() {
  const now = Date.now(), out = [];
  for (const s of S.delayed) {
    let due = null;
    for (const st of DELAY_STAGES) if (now >= s.created + st.ms && s.res[st.k] == null) due = st;
    if (due) out.push({ s, st: due });
  }
  return out;
}
function nextDelayed() {
  const now = Date.now(); let best = null;
  for (const s of S.delayed) for (const st of DELAY_STAGES) {
    if (s.res[st.k] != null) continue;
    const at = s.created + st.ms;
    if (at > now && (!best || at < best.at)) best = { at, s, st };
  }
  return best;
}
function finishDelayed(s, st, accy) {
  for (const x of DELAY_STAGES) { if (x === st) break; if (s.res[x.k] == null) s.res[x.k] = -1; }
  s.res[st.k] = accy;
  S.delayedLog.push({ t: Date.now(), stage: st.k, acc: accy, mode: s.mode });
  if (S.delayedLog.length > 300) S.delayedLog.shift();
  if (DELAY_STAGES.every(x => s.res[x.k] != null)) S.delayed = S.delayed.filter(x => x !== s);
  markActive();
  saveState();
  questEvent('delayed');
}
function delayedAvg(stage) {
  const xs = S.delayedLog.filter(x => x.stage === stage);
  return xs.length ? xs.reduce((a, b) => a + b.acc, 0) / xs.length : null;
}

// ---------- Yutuqlar ----------
const countPerfect = () => S.history.filter(h => h.acc === 1 && h.mode !== 'drill').length;
const BADGES = [
  { id: 'first', icon: '👣', name: 'Birinchi qadam', desc: 'Birinchi o\'yinni yakunlang', check: () => S.history.length >= 1 },
  { id: 'lesson1', icon: '📖', name: 'Bilimga chanqoq', desc: 'Birinchi darsni tugating', check: () => Object.keys(S.lessons).length >= 1 },
  { id: 'scholar', icon: '🎓', name: 'Akademik', desc: 'Barcha darslarni tugating', check: () => LESSONS.every(l => S.lessons[l.id]) },
  { id: 'streak3', icon: '🔥', name: 'Uch kunlik olov', desc: '3 kun ketma-ket o\'ynang', check: () => S.streak.best >= 3 },
  { id: 'streak7', icon: '🌋', name: 'Haftalik seriya', desc: '7 kun ketma-ket o\'ynang', check: () => S.streak.best >= 7 },
  { id: 'streak30', icon: '☄️', name: 'Oylik afsona', desc: '30 kun ketma-ket o\'ynang', check: () => S.streak.best >= 30 },
  { id: 'perfect', icon: '💯', name: 'Mukammal', desc: 'Biror o\'yinda 100% natija', check: () => countPerfect() >= 1 },
  { id: 'perfect5', icon: '💎', name: 'Olmos xotira', desc: '5 marta 100% natija', check: () => countPerfect() >= 5 },
  { id: 'games10', icon: '🎮', name: 'Faol o\'yinchi', desc: '10 ta o\'yin o\'ynang', check: () => S.history.length >= 10 },
  { id: 'games50', icon: '🏆', name: 'Fidoyi', desc: '50 ta o\'yin o\'ynang', check: () => S.history.length >= 50 },
  { id: 'builder', icon: '🏗️', name: 'Saroy quruvchi', desc: 'O\'z xotira saroyingizni yarating', check: () => !!S.palace.custom },
  { id: 'allmodes', icon: '🧭', name: 'Kashfiyotchi', desc: 'Barcha 10 ta rejimni sinab ko\'ring', check: () => Object.keys(MODES).every(m => S.history.some(h => h.mode === m)) },
  { id: 'delayed80', icon: '⏳', name: 'Uzoq xotira', desc: '1 kundan keyingi eslashda 80%+', check: () => S.delayedLog.some(x => (x.stage === '1d' || x.stage === '3d') && x.acc >= 0.8) },
  { id: 'level5', icon: '⭐', name: '5-daraja', desc: '5-darajaga yeting', check: () => levelInfo().lvl >= 5 },
  { id: 'level10', icon: '🌟', name: '10-daraja', desc: '10-darajaga yeting', check: () => levelInfo().lvl >= 10 },
  { id: 'speed', icon: '⚡', name: 'Chaqmoq', desc: 'Tezkor raundda 100%', check: () => S.history.some(h => h.mode === 'speed' && h.acc === 1) },
  { id: 'names8', icon: '🤝', name: 'Do\'stona xotira', desc: '8 ta ismni xatosiz eslang', check: () => S.history.some(h => h.mode === 'names' && h.total >= 8 && h.acc === 1) },
  { id: 'digits14', icon: '🧮', name: 'Raqamlar sehrgari', desc: '14 ta raqamni xatosiz eslang', check: () => S.history.some(h => h.mode === 'numbers' && h.total >= 14 && h.acc === 1) },
  { id: 'phone', icon: '📱', name: 'Telefon daftari', desc: 'Telefon raqamini xatosiz eslang', check: () => S.history.some(h => h.mode === 'major' && h.sub === 'phone' && h.acc === 1) },
  { id: 'quests', icon: '📅', name: 'Intizomli', desc: 'Bir kunda barcha vazifalarni bajaring', check: () => (S.questDays || 0) >= 1 },
  { id: 'friend', icon: '🤜', name: 'Musobaqachi', desc: 'Do\'st musobaqasida qatnashing', check: () => S.challenges.length >= 1 },
  { id: 'map1', icon: '🗺️', name: 'Sayohatchi', desc: 'Sarguzashtning 1-bobini tugating', check: () => LEVELS.filter(l => l.ch === 1).every(l => S.campaign[l.id]) },
  { id: 'map3', icon: '⛰️', name: 'Alpinist', desc: '3-bob — Raqamlar tog\'ini tugating', check: () => LEVELS.filter(l => l.ch === 3).every(l => S.campaign[l.id]) },
  { id: 'stars30', icon: '🌠', name: 'Yulduz terimchi', desc: 'Sarguzashtda 30 ta yulduz to\'plang', check: () => Object.values(S.campaign).reduce((a, b) => a + b, 0) >= 30 },
  { id: 'champion', icon: '👑', name: 'Xotira chempioni', desc: 'Sarguzashtning so\'nggi bosqichini o\'ting', check: () => !!S.campaign[LEVELS.length] },
  { id: 'allstars', icon: '💫', name: 'Mukammal sayohat', desc: 'Barcha bosqichlarda 3 yulduz', check: () => LEVELS.every(l => S.campaign[l.id] === 3) },
  { id: 'polyglot', icon: '🌐', name: 'Poliglot', desc: 'Chet tili rejimida 12 so\'zni xatosiz eslang', check: () => S.history.some(h => h.mode === 'english' && h.total >= 12 && h.acc === 1) },
  { id: 'pi20', icon: 'π', name: 'Pi ixlosmandi', desc: 'Pi sonining 20 raqamini xatosiz ayting', check: () => (S.piBest || 0) >= 20 },
  { id: 'scholarpack', icon: '🎓', name: 'Bilimdon', desc: 'Bilim to\'plamida 100% natija', check: () => S.history.some(h => h.mode === 'packs' && h.sub !== 'pi' && h.acc === 1 && h.total >= 6) },
  { id: 'cards', icon: '🃏', name: 'Fotografik xotira', desc: 'Juft kartalarda 10 juftni xatosiz toping', check: () => S.history.some(h => h.mode === 'match' && h.total >= 10 && h.acc === 1) },
  { id: 'daily3', icon: '📅', name: 'Kunlik qahramon', desc: '3 ta turli kunda kunlik chellenj', check: () => Object.keys(S.daily || {}).length >= 3 },
  { id: 'combo7', icon: '🔥', name: 'Kombo ustasi', desc: 'Ketma-ket 7 ta to\'g\'ri javob', check: () => S.history.some(h => (h.combo || 0) >= 7) },
];
function checkBadges() {
  const fresh = [];
  for (const b of BADGES) if (!S.badges[b.id] && b.check()) { S.badges[b.id] = Date.now(); fresh.push(b); }
  if (fresh.length) {
    saveState();
    fresh.forEach((b, i) => setTimeout(() => { toast(`<span class="toast-badge">${b.icon}</span> Yangi nishon: <b>${esc(b.name)}</b>`, 'gold'); Sound.play('badge'); }, 900 + i * 700));
  }
  return fresh;
}

// ---------- Mavzu ----------
function applyTheme() {
  const t = S.settings.theme;
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = $('meta[name="theme-color"]'); if (meta) meta.content = dark ? '#0f0c1d' : '#f6f4ff';
}

// ---------- Yuz generatori (SVG) ----------
function makeFace(seed, gender) {
  const r = makeRng(seed);
  const skin = r.pick(['#f8d9bf', '#efc29b', '#dca47c', '#c08660', '#94603f']);
  const hairC = r.pick(['#1f1612', '#3b2417', '#6b3f22', '#a0692f', '#d9b36c', '#8a8a8a', '#9c3b1f']);
  const bg = r.pick(['#c7d2fe', '#fbcfe8', '#bbf7d0', '#fde68a', '#bae6fd', '#ddd6fe', '#fecaca', '#a7f3d0']);
  const shirt = r.pick(['#4f46e5', '#db2777', '#059669', '#d97706', '#0284c7', '#7c3aed', '#dc2626', '#334155']);
  const f = gender === 'f';
  const style = f ? r.pick(['long', 'bun', 'bob', 'braid', 'long']) : r.pick(['short', 'bald', 'curly', 'spiky', 'side', 'short']);
  const glasses = r.next() < 0.3;
  const beard = !f && r.next() < 0.3;
  const mustache = !f && !beard && r.next() < 0.3;
  const doppi = !f && style !== 'spiky' && style !== 'curly' && r.next() < 0.25;
  const scarf = f && r.next() < 0.2;
  const scarfC = r.pick(['#e11d48', '#0ea5e9', '#16a34a', '#9333ea', '#f59e0b']);
  const earrings = f && !scarf && r.next() < 0.5;
  const freckles = r.next() < 0.15;
  const mole = r.next() < 0.2;
  const eyeC = r.pick(['#2b1a10', '#3d6b35', '#2f5d8a', '#5a3a1a']);
  const thick = r.next() < 0.35;
  const mouth = r.pick(['smile', 'grin', 'flat', 'open', 'smile']);
  const bigEars = r.next() < 0.15;

  const feats = [];
  if (glasses) feats.push('ko\'zoynak');
  if (beard) feats.push('soqol');
  if (mustache) feats.push('mo\'ylov');
  if (doppi) feats.push('do\'ppi');
  if (scarf) feats.push('rangli ro\'mol');
  if (earrings) feats.push('oltin sirg\'a');
  if (freckles) feats.push('sepkillar');
  if (mole) feats.push('yuzidagi xol');
  if (bigEars) feats.push('katta quloqlar');
  if (thick) feats.push('qalin qoshlar');
  if (mouth === 'grin') feats.push('keng tabassum');
  if (!scarf && !doppi) {
    ({ curly: 'jingalak soch', bald: 'kal bosh', spiky: 'tikka soch', bun: 'tugilgan soch', braid: 'o\'rilgan soch', bob: 'kalta qirqilgan soch' })[style] && feats.push(({ curly: 'jingalak soch', bald: 'kal bosh', spiky: 'tikka soch', bun: 'tugilgan soch', braid: 'o\'rilgan soch', bob: 'kalta qirqilgan soch' })[style]);
    if (style !== 'bald') { if (hairC === '#d9b36c') feats.push('sariq soch'); if (hairC === '#9c3b1f') feats.push('malla soch'); if (hairC === '#8a8a8a') feats.push('oqargan soch'); }
  }
  if (!feats.length) feats.push(mouth === 'flat' ? 'jiddiy chehra' : 'samimiy tabassum');

  let s = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="face-svg" aria-hidden="true">`;
  s += `<rect width="120" height="120" rx="26" fill="${bg}"/>`;
  if (scarf) s += `<path d="M22 72 Q20 18 60 16 Q100 18 98 72 Q100 104 60 108 Q20 104 22 72Z" fill="${scarfC}"/>`;
  if (!scarf && (style === 'long' || style === 'braid')) s += `<path d="M28 54 Q24 104 40 112 L80 112 Q96 104 92 54 Z" fill="${hairC}"/>`;
  s += `<path d="M16 122 Q20 92 60 90 Q100 92 104 122 Z" fill="${shirt}"/>`;
  s += `<rect x="51" y="78" width="18" height="16" rx="6" fill="${skin}"/><rect x="51" y="80" width="18" height="5" fill="rgba(0,0,0,.08)"/>`;
  if (!scarf) { const er = bigEars ? 8.5 : 6; s += `<circle cx="31" cy="60" r="${er}" fill="${skin}"/><circle cx="89" cy="60" r="${er}" fill="${skin}"/>`; }
  s += `<ellipse cx="60" cy="57" rx="29" ry="33" fill="${skin}"/>`;
  if (earrings) s += `<circle cx="31" cy="69" r="3" fill="#f5c542" stroke="#b4891f"/><circle cx="89" cy="69" r="3" fill="#f5c542" stroke="#b4891f"/>`;
  // soch
  if (scarf) {
    s += `<path d="M30 50 Q31 24 60 23 Q89 24 90 50 Q77 36 60 36 Q43 36 30 50Z" fill="${scarfC}"/><g fill="rgba(255,255,255,.55)"><circle cx="44" cy="31" r="2"/><circle cx="60" cy="27" r="2"/><circle cx="76" cy="31" r="2"/></g>`;
  } else if (doppi) {
    s += `<path d="M31 50 Q31 36 36 33 L84 33 Q89 36 89 50 Q84 40 60 39 Q36 40 31 50Z" fill="${hairC}"/>`;
    s += `<path d="M33 37 L37 19 Q60 12 83 19 L87 37 Q60 31 33 37Z" fill="#1f2937"/><g stroke="#f8fafc" stroke-width="2" fill="none" stroke-linecap="round"><path d="M47 23 q4 5 0 10"/><path d="M60 20 q4 6 0 12"/><path d="M73 23 q4 5 0 10"/></g>`;
  } else {
    const H = {
      short: `<path d="M31 53 Q29 23 60 21 Q91 23 89 53 Q85 35 60 33 Q35 35 31 53Z" fill="${hairC}"/>`,
      side: `<path d="M31 55 Q27 21 62 20 Q93 23 89 51 Q76 30 46 41 Q36 45 31 55Z" fill="${hairC}"/>`,
      spiky: `<path d="M31 52 L30 30 L38 34 L40 18 L49 29 L55 14 L62 28 L70 15 L74 30 L83 19 L84 34 L90 30 L89 52 Q84 36 60 34 Q36 36 31 52Z" fill="${hairC}"/>`,
      bald: `<path d="M31 62 Q30 47 35 43 L37 62Z M89 62 Q90 47 85 43 L83 62Z" fill="${hairC}"/><ellipse cx="50" cy="32" rx="8" ry="4" fill="rgba(255,255,255,.35)"/>`,
      curly: (() => { let g = ''; for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.05 + i * 0.09); g += `<circle cx="${(60 + Math.cos(a) * 30).toFixed(1)}" cy="${(52 + Math.sin(a) * 31).toFixed(1)}" r="8" fill="${hairC}"/>`; } return g + `<path d="M34 50 Q36 30 60 28 Q84 30 86 50 Q80 38 60 37 Q40 38 34 50Z" fill="${hairC}"/>`; })(),
      long: `<path d="M29 66 Q25 22 60 21 Q95 22 91 66 L86 66 Q88 40 64 36 Q52 46 36 44 Q33 54 34 66Z" fill="${hairC}"/>`,
      braid: `<path d="M29 62 Q25 22 60 21 Q95 22 91 62 L86 60 Q86 38 60 36 Q34 38 34 60Z" fill="${hairC}"/>` + [0, 1, 2, 3].map(i => `<ellipse cx="94" cy="${70 + i * 11}" rx="6" ry="6.5" fill="${hairC}"/>`).join(''),
      bob: `<path d="M28 72 Q24 22 60 21 Q96 22 92 72 L84 72 Q87 40 60 37 Q33 40 36 72Z" fill="${hairC}"/>`,
      bun: `<circle cx="60" cy="18" r="12" fill="${hairC}"/><path d="M30 54 Q28 24 60 23 Q92 24 90 54 Q84 36 60 35 Q36 36 30 54Z" fill="${hairC}"/>`,
    };
    s += H[style];
  }
  // qoshlar va ko'zlar
  const bw = thick ? 4.2 : 2.2;
  s += `<g stroke="${hairC === '#d9b36c' ? '#8a6a2e' : hairC}" stroke-width="${bw}" fill="none" stroke-linecap="round"><path d="M40 45 Q47 41 55 45"/><path d="M65 45 Q73 41 80 45"/></g>`;
  s += `<ellipse cx="48" cy="55" rx="5.4" ry="4.2" fill="#fff"/><ellipse cx="72" cy="55" rx="5.4" ry="4.2" fill="#fff"/>`;
  s += `<circle cx="48.5" cy="55.5" r="2.8" fill="${eyeC}"/><circle cx="72.5" cy="55.5" r="2.8" fill="${eyeC}"/><circle cx="49.5" cy="54.3" r="1" fill="#fff"/><circle cx="73.5" cy="54.3" r="1" fill="#fff"/>`;
  if (glasses) s += `<g fill="rgba(255,255,255,.18)" stroke="#111827" stroke-width="2.3"><circle cx="48" cy="55" r="9"/><circle cx="72" cy="55" r="9"/></g><path d="M57 55 Q60 52 63 55 M39 53 L31 51 M81 53 L89 51" stroke="#111827" stroke-width="2.3" fill="none"/>`;
  s += `<path d="M60 59 Q56 68 59.5 70 Q62.5 70.5 64 68.5" stroke="rgba(0,0,0,.28)" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  s += `<circle cx="41" cy="67" r="5" fill="rgba(255,90,90,.16)"/><circle cx="79" cy="67" r="5" fill="rgba(255,90,90,.16)"/>`;
  if (freckles) s += `<g fill="rgba(120,60,20,.45)"><circle cx="40" cy="64" r="1"/><circle cx="44" cy="66" r="1"/><circle cx="38" cy="68" r="1"/><circle cx="80" cy="64" r="1"/><circle cx="76" cy="66" r="1"/><circle cx="82" cy="68" r="1"/></g>`;
  if (mole) s += `<circle cx="71" cy="71" r="1.6" fill="#3b2417"/>`;
  if (beard) s += `<path d="M31 60 Q32 95 60 99 Q88 95 89 60 Q87 79 74 85 Q60 91 46 85 Q33 79 31 60Z" fill="${hairC}"/>`;
  if (mustache) s += `<path d="M48 73 Q54 68.5 60 71.5 Q66 68.5 72 73 Q66 76 60 74 Q54 76 48 73Z" fill="${hairC}"/>`;
  const M = {
    smile: `<path d="M50 77 Q60 85 70 77" stroke="#7a2e2e" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    grin: `<path d="M48 76 Q60 91 72 76 Z" fill="#7a2e2e"/><path d="M50 77 Q60 80 70 77 L69.5 79 Q60 82.5 50.5 79Z" fill="#fff"/>`,
    flat: `<path d="M52 79 L68 79" stroke="#7a2e2e" stroke-width="2.6" stroke-linecap="round"/>`,
    open: `<ellipse cx="60" cy="79" rx="5" ry="4" fill="#7a2e2e"/>`,
  };
  s += M[mouth] + `</svg>`;
  return { svg: s, feats };
}
