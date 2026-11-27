'use strict';
/* =========================================================
   MNEMONIKA — o'yin rejimlari
   ========================================================= */

const Modes = {};
let G = null;
const DIFF_NAMES = ['', 'Oson', 'O\'rta', 'Qiyin'];
const fmtSec = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const bumpErr = (bucket, key, ok) => {
  const e = S.errors[bucket];
  if (!ok) e[key] = (e[key] || 0) + 1;
  else if (e[key] > 0) { e[key]--; if (!e[key]) delete e[key]; }
};

// ---------- O'yin qobig'i ----------
function gameShell(mode, title, back = 'play') {
  Timers.clear();
  const m = MODES[mode] || { name: title, icon: '🎯', color: '#6366f1' };
  const v = $('#view');
  v.className = 'view';
  v.innerHTML = `<div class="game" style="--mc:${m.color}">
    <div class="game-top">
      <button class="btn ghost sm" data-exit aria-label="Chiqish">✕ <span class="hide-sm">Chiqish</span></button>
      <div class="game-title"><span class="gt-icon">${m.icon}</span><span>${esc(title || m.name)}</span></div>
      <div class="game-meta" data-meta></div>
    </div>
    <div class="gprogress"><i data-prog></i></div>
    <div class="stage" data-stage></div>
  </div>`;
  const g = {
    mode,
    stage: $('[data-stage]', v),
    progress(p) { $('[data-prog]', v).style.width = Math.max(0, Math.min(100, p)) + '%'; },
    meta(html) { $('[data-meta]', v).innerHTML = html; },
    set(html) {
      const st = g.stage;
      st.innerHTML = html;
      st.classList.remove('pop'); void st.offsetWidth; st.classList.add('pop');
      $$('[data-go]', st).forEach(a => a.addEventListener('click', e => { e.preventDefault(); go(a.dataset.go); }));
      return st;
    },
  };
  $('[data-exit]', v).onclick = () => go(back);
  G = g;
  window.scrollTo({ top: 0 });
  return g;
}

function startMode(mode, opts = {}) {
  const m = MODES[mode];
  if (m.unlock && levelInfo().lvl < m.unlock && !opts.challenge && !opts.level && !opts.daily) {
    toast(`🔒 Bu rejim ${m.unlock}-darajadan ochiladi`, 'warn');
    return;
  }
  const g = gameShell(mode);
  showIntro(g, mode, opts);
}

function showIntro(g, mode, opts) {
  const m = MODES[mode], def = Modes[mode];
  let diff = opts.diff || suggestedDiff();
  const lesson = LESSONS.find(l => l.id === m.lesson);
  const best = S.best[mode];
  g.progress(0);
  const locked = !!(opts.challenge || opts.level || opts.daily);
  if (opts.challenge || opts.daily) opts.seedFixed = true;
  const lv = opts.level;
  g.meta(opts.challenge ? '🤜 Musobaqa' : opts.daily ? '📅 Kunlik' : lv ? `🗺️ ${lv.ch}-${lv.n}` : '');
  const st = g.set(`<div class="intro">
    <div class="intro-hero">
      <div class="intro-icon">${lv && lv.boss ? '👑' : m.icon}</div>
      <div>${lv ? `<small class="muted">🗺️ ${CHAPTERS[lv.ch - 1].name} · ${lv.n}-bosqich${lv.boss ? ' · BOSS' : ''}</small>` : ''}<h2>${lv ? esc(lv.t) : m.name}</h2><p class="muted">${lv ? `${m.icon} ${m.name} — ${m.desc}` : m.desc}</p></div>
    </div>
    ${lv ? `<div class="notice">⭐ <b>Yulduzlar:</b> 60% — 1 yulduz, 80% — 2 yulduz, 100% — 3 yulduz. Keyingi bosqich 1 yulduz bilan ochiladi.${S.campaign[lv.id] ? ` Hozirgi: ${starStr(S.campaign[lv.id])}` : ''}</div>` : ''}
    ${opts.daily ? `<div class="notice">📅 <b>Kunlik chellenj</b> — bugun hamma uchun bir xil topshiriq. Eng yaxshi natijangiz saqlanadi.</div>` : ''}
    ${opts.challenge ? `<div class="notice">🤜 <b>Do'st musobaqasi</b> — siz ham do'stingiz bilan aynan bir xil topshiriqni bajarasiz. Kod: <code>${esc(challengeCode(mode, diff, opts.seed, opts.sub))}</code></div>` : ''}
    <div class="howto"><h4>Qanday o'ynaladi?</h4><ol>${def.howto.map(x => `<li>${x}</li>`).join('')}</ol></div>
    ${def.introExtra ? def.introExtra(opts) : ''}
    <h4>Qiyinlik darajasi</h4>
    <div class="diff-pick">${[1, 2, 3].map(d => `<button class="diff ${d === diff ? 'on' : ''}" data-d="${d}" ${locked && d !== diff ? 'disabled' : ''}>
        <b>${DIFF_NAMES[d]}</b><small>${def.diffs[d]}</small><span class="mult">×${DIFF_MULT[d]} XP</span></button>`).join('')}</div>
    <div class="intro-foot">
      ${lesson && !S.lessons[lesson.id] ? `<button class="btn ghost" data-lesson>📚 Avval darsni o'qish</button>`
        : `<span class="muted small">${best ? `🏆 Eng yaxshi natija: <b>${pct(best.acc)}</b> (${best.score}/${best.total})` : '✨ Birinchi urinish!'}</span>`}
      <div class="row wrap">${def.startButtons && !locked ? def.startButtons() : `<button class="btn primary lg" data-start="${opts.sub || ''}">Boshlash ▶</button>`}</div>
    </div>
  </div>`);
  $$('.diff', st).forEach(b => b.onclick = () => {
    diff = +b.dataset.d;
    $$('.diff', st).forEach(x => x.classList.toggle('on', x === b));
    Sound.play('click');
  });
  const L = $('[data-lesson]', st);
  if (L) L.onclick = () => go('lesson', lesson.id);
  if (def.introBind) def.introBind(st, opts);
  $$('[data-start]', st).forEach(b => b.onclick = () => {
    Sound.play('click');
    const sub = b.dataset.start || null;
    const seed = opts.seed || newSeed();
    g._level = opts.level || null;
    g._daily = !!opts.daily;
    g.maxCombo = 0;
    def.run(g, diff, seed, { ...opts, sub, intro: def.introState ? def.introState(st) : null });
  });
}

function transition(g, icon, title, sub, btn, cb) {
  const st = g.set(`<div class="transition">
    <div class="huge float">${icon}</div><h2>${title}</h2><p class="muted">${sub}</p>
    <button class="btn primary lg" data-go-on>${btn}</button></div>`);
  const b = $('[data-go-on]', st);
  b.focus();
  b.onclick = () => { Sound.play('click'); cb(); };
}

// ---------- Eslash ketma-ketligi (umumiy komponent) ----------
function recallSeq(g, items, { onDone, from = 50, to = 100 }) {
  let i = 0, combo = 0;
  const res = [];
  g.maxCombo = g.maxCombo || 0;
  const next = () => {
    if (i >= items.length) { onDone(res); return; }
    const it = items[i];
    g.progress(from + (to - from) * i / items.length);
    const st = g.set(`<div class="recall">
      <div class="recall-count">${i + 1} / ${items.length}${combo >= 2 ? ` <span class="combo">🔥 Kombo ×${combo}</span>` : ''}</div>
      <div class="recall-prompt">${it.html}</div>
      ${it.choices
        ? `<div class="choices ${it.choices.length > 4 ? 'many' : ''}">${it.choices.map(c => `<button class="choice" data-v="${esc(c.v)}">${c.label}</button>`).join('')}</div>`
        : `<form class="answer" autocomplete="off">
             <input class="input xl" ${it.numeric ? 'inputmode="numeric"' : ''} placeholder="${esc(it.ph || 'Javobingizni yozing...')}" autocapitalize="off" autocorrect="off" spellcheck="false">
             <button class="btn primary">Tekshirish ↵</button>
           </form>
           <button class="btn link" data-skip>🤷 Eslay olmadim</button>`}
      <div class="feedback" data-fb></div>
    </div>`);
    const input = $('input', st);
    if (input) setTimeout(() => input.focus(), 60);
    let answered = false;
    const answer = val => {
      if (answered) return;
      answered = true;
      const ok = it.check ? it.check(val) : sameWord(val, it.answer);
      res.push({ it, val, ok });
      combo = ok ? combo + 1 : 0;
      g.maxCombo = Math.max(g.maxCombo, combo);
      if (input) { input.disabled = true; input.classList.add(ok ? 'ok' : 'bad'); }
      const sk = $('[data-skip]', st); if (sk) sk.remove();
      $$('.choice', st).forEach(b => {
        b.disabled = true;
        if (b.dataset.v === String(it.answer)) b.classList.add('ok');
        else if (b.dataset.v === String(val)) b.classList.add('bad');
      });
      Sound.play(ok ? 'ok' : 'bad');
      const fb = $('[data-fb]', st);
      if (ok) {
        fb.innerHTML = `<div class="fb ok">✅ To'g'ri!${combo >= 3 ? ` <b class="combo">Kombo ×${combo}!</b>` : ''} ${it.okNote || ''}</div>`;
        Timers.timeout(() => { i++; next(); }, it.okNote ? 1300 : 750);
      } else {
        fb.innerHTML = `<div class="fb bad">❌ To'g'ri javob: <b>${it.answerLabel || esc(it.answer)}</b>${it.badNote ? `<div class="fb-note">${it.badNote}</div>` : ''}</div>
          <button class="btn primary mt" data-cont>Davom etish →</button>`;
        $('.recall', st).classList.add('shake');
        const c = $('[data-cont]', st);
        setTimeout(() => c.focus(), 30);
        c.onclick = () => { i++; next(); };
      }
    };
    const form = $('form', st);
    if (form) form.onsubmit = e => { e.preventDefault(); if (!input.value.trim()) { input.focus(); return; } answer(input.value); };
    const sk = $('[data-skip]', st); if (sk) sk.onclick = () => answer('');
    $$('.choice', st).forEach(b => b.onclick = () => answer(b.dataset.v));
  };
  next();
}

function detailsList(res, fmt) {
  return `<div class="dlist">${res.map(r => `<div class="drow ${r.ok ? 'ok' : 'bad'}">
    <span class="di">${r.ok ? '✅' : '❌'}</span><span class="dt">${fmt(r)}</span>
    ${!r.ok && r.val ? `<span class="dv">siz: ${esc(r.val)}</span>` : ''}</div>`).join('')}</div>`;
}

// ---------- Do'st musobaqasi ----------
function challengeCode(mode, diff, seed, sub) { return `${MODES[mode].code}${diff}${sub === 'phone' ? 'F' : ''}-${seed}`; }
function parseChallenge(str) {
  const m = String(str || '').trim().toUpperCase().match(/^([PHNIMTZBEJ])([123])(F?)-(\d{4,6})$/);
  if (!m) return null;
  const mode = Object.keys(MODES).find(k => MODES[k].code === m[1]);
  return { mode, diff: +m[2], sub: m[3] ? 'phone' : (mode === 'major' ? 'quiz' : null), seed: +m[4], challenge: true };
}
function copyText(t, field) {
  const fallback = () => {
    if (field) { field.focus(); field.select(); toast('Matn belgilandi — nusxalang (Ctrl+C)', 'warn'); }
    else toast(`Nusxalang: <code>${esc(t)}</code>`, 'warn');
  };
  try {
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('📋 Nusxa olindi', 'ok'), fallback);
    else fallback();
  } catch (e) { fallback(); }
}
function challengeBox(code, score, total, dur) {
  const rc = `${code}:${score}/${total}:${Math.round(dur / 1000)}s`;
  return `<div class="challenge">
    <h4>🤜 Do'st bilan musobaqa</h4>
    <p class="small muted">Do'stingizga topshiriq kodini yuboring — u <b>O'yinlar</b> bo'limida kiritib, aynan shu topshiriqni o'ynaydi.</p>
    <div class="codebox"><span>Topshiriq:</span><code>${code}</code><button class="btn sm" data-copy="${code}">📋</button></div>
    <div class="codebox"><span>Natijangiz:</span><code>${rc}</code><button class="btn sm" data-copy="${rc}">📋</button></div>
    <form class="row mt" data-cmp><input class="input" placeholder="Do'stingiz natija kodi: ${code}:7/10:95s"><button class="btn">Solishtirish</button></form>
    <div data-verdict></div>
  </div>`;
}
function bindChallenge(st, code, score, total, dur) {
  $$('[data-copy]', st).forEach(b => b.onclick = () => copyText(b.dataset.copy));
  const f = $('[data-cmp]', st);
  if (!f) return;
  f.onsubmit = e => {
    e.preventDefault();
    const v = $('input', f).value.trim().toUpperCase();
    const m = v.match(/^(.+?):(\d+)\/(\d+):(\d+)S?$/);
    const out = $('[data-verdict]', st);
    if (!m) { out.innerHTML = `<div class="fb bad">Kod noto'g'ri. Masalan: <code>${code}:7/10:95s</code></div>`; return; }
    if (m[1] !== code) { out.innerHTML = `<div class="fb bad">Bu boshqa topshiriqning natijasi (${esc(m[1])}).</div>`; return; }
    const fs = +m[2], ft = +m[4], my = Math.round(dur / 1000);
    let verdict;
    if (score > fs || (score === fs && my < ft)) verdict = `🏆 <b>Siz yutdingiz!</b> ${score}/${total} vs ${fs}/${m[3]}`;
    else if (score === fs && my === ft) verdict = `🤝 <b>Durrang!</b> ${score}/${total}`;
    else verdict = `💪 <b>Do'stingiz yutdi</b> (${fs}/${m[3]}). Qayta urinib ko'ring!`;
    out.innerHTML = `<div class="fb ok">${verdict}</div>`;
    S.challenges.push({ code, score, total, fs, t: Date.now() }); saveState(); checkBadges();
  };
}

// ---------- Natija ekrani ----------
function finishGame(g, { mode, score, total, diff, seed, sub = null, details = '', delayed = null, dur = 0, again, bonusXP = 0 }) {
  const combo = g.maxCombo || 0;
  if (combo >= 3) bonusXP += combo * 2;
  const lv = g._level;
  const extra = sub ? { sub } : {};
  if (lv) extra.level = lv.id;
  if (combo) extra.combo = combo;
  if (g._daily) extra.daily = true;
  const r = recordGame({ mode, score, total, dur, diff, extra });
  // sarguzasht yulduzlari
  let stars = 0, prevStars = 0, nextLv = null;
  if (lv) {
    stars = starsFor(r.acc);
    prevStars = S.campaign[lv.id] || 0;
    if (stars > prevStars) { S.campaign[lv.id] = stars; bonusXP += (stars - prevStars) * 15; }
    nextLv = LEVELS.find(x => x.id === lv.id + 1);
    saveState();
    questEvent('level', { stars });
  }
  if (g._daily) {
    const k = dayKey(), cur = S.daily[k];
    if (!cur || score > cur.score) S.daily[k] = { score, total, mode };
    saveState();
    questEvent('daily');
  }
  if (bonusXP) addXP(bonusXP);
  checkBadges();
  if (delayed) addDelayed(mode, delayed.title, delayed.items);
  const a = r.acc;
  const isChallengeable = mode !== 'drill' && MODES[mode] && !lv && !g._daily;
  const code = isChallengeable ? challengeCode(mode, diff, seed, sub) : null;
  const msg = a === 1 ? ['Mukammal! 🧠✨', 'Xotirangiz chaqmoqdek ishladi!']
    : a >= .8 ? ['Ajoyib natija! 🌟', 'Yana ozgina — va mukammal bo\'ladi.']
      : a >= .5 ? ['Yaxshi! 👍', 'Obrazlarni kattaroq va harakatliroq qiling — natija albatta oshadi.']
        : ['Davom eting! 💪', 'Har bir urinish xotira "mushagi"ni kuchaytiradi. Darsni qayta ko\'rib chiqing.'];
  if (a === 1) { confetti(); Sound.play('win'); } else Sound.play(a >= .5 ? 'ok' : 'flip');
  if (isChallengeable && g._challenge) { S.challenges.push({ code, score, total, t: Date.now() }); saveState(); checkBadges(); }
  g.progress(100);
  g.meta('');
  const tips = (Modes[mode] && Modes[mode].tips) || TIPS;
  const st = g.set(`<div class="result">
    <div class="ring" style="--p:${a * 100}"><div><b>${pct(a)}</b><small>${score} / ${total}</small></div></div>
    ${lv ? `<div class="stars-big">${[1, 2, 3].map(k => `<span class="${k <= stars ? 'on' : ''}" style="animation-delay:${k * 180}ms">★</span>`).join('')}</div>
      ${stars > prevStars ? `<div class="pill ok">Yangi rekord: ${stars} yulduz! +${(stars - prevStars) * 15} XP</div>` : ''}
      ${!stars ? `<div class="pill warn">Keyingi bosqich uchun kamida 60% kerak</div>` : ''}` : ''}
    <h2>${msg[0]}</h2><p class="muted">${msg[1]}</p>
    <div class="res-stats">
      <div><b class="xp-c">+${r.xp + bonusXP}</b><small>XP</small></div>
      <div><b>${dur ? fmtSec(dur) : '—'}</b><small>Vaqt</small></div>
      ${combo >= 2 ? `<div><b>🔥 ×${combo}</b><small>Eng uzun kombo</small></div>` : `<div><b>📆 ${S.streak.count}</b><small>Seriya</small></div>`}
    </div>
    ${mascotSay(a === 1 ? RND.pick(MASCOT.win) : `${RND.pick(a >= .6 ? MASCOT.good : MASCOT.low)} <br><small>💡 ${esc(RND.pick(tips))}</small>`)}
    <div class="fact-mini">💡 <b>Bilasizmi?</b> ${esc(RND.pick(FACTS).p)}</div>
    ${delayed ? `<div class="notice">⏰ <b>Kechikkan eslash rejalashtirildi:</b> 10 daqiqa, 1 kun va 3 kundan keyin shu ma'lumotlarni yana so'raymiz — shunda ular uzoq xotiraga o'tadi.</div>` : ''}
    ${details ? `<details class="details" ${a < 1 ? 'open' : ''}><summary>📋 Batafsil tahlil</summary>${details}</details>` : ''}
    ${code ? challengeBox(code, score, total, dur) : ''}
    <div class="row center mt wrap">
      ${lv ? `<button class="btn ghost" data-act="map">🗺️ Xarita</button>
        <button class="btn ${S.campaign[lv.id] ? 'ghost' : 'primary'}" data-act="again">🔁 Qayta urinish</button>
        ${nextLv && S.campaign[lv.id] ? `<button class="btn primary" data-act="next">Keyingi bosqich →</button>` : ''}
        ${!nextLv && S.campaign[lv.id] ? `<button class="btn primary" data-act="map">🏆 Sarguzasht yakunlandi!</button>` : ''}`
      : `<button class="btn ghost" data-act="home">🏠 Bosh sahifa</button>
        <button class="btn ghost" data-act="play">🎮 Boshqa rejim</button>
        <button class="btn primary" data-act="again">🔁 Yana o'ynash</button>`}
    </div>
  </div>`);
  if (code) bindChallenge(st, code, score, total, dur);
  const on = (k, fn) => $$(`[data-act="${k}"]`, st).forEach(b => b.onclick = fn);
  on('home', () => go('home'));
  on('play', () => go('play'));
  on('map', () => go('campaign'));
  on('next', () => startLevel(nextLv.id));
  on('again', () => lv ? startLevel(lv.id) : g._daily ? startDaily() : again ? again() : startMode(mode, { diff, sub }));
}

/* ================= 1. XOTIRA SAROYI ================= */
Modes.palace = {
  howto: [
    'Har bir so\'z saroyingizning navbatdagi joyida paydo bo\'ladi.',
    'So\'zni o\'sha joy bilan <b>yorqin, g\'alati sahnaga</b> birlashtiring va 3 soniya tasavvur qiling.',
    'Keyin xayolan saroyni aylanib, har bir joyda nima borligini yozasiz.',
  ],
  diffs: { 1: '5 ta so\'z, sahna g\'oyalari bilan', 2: '7 ta so\'z, g\'oyalar yashirin', 3: '10 ta so\'z, g\'oyalarsiz' },
  tips: ['Joylarni doim bir xil yo\'nalishda aylaning.', 'Obrazni joyga "yopishtiring": ular bir-biriga ta\'sir qilsin.', 'O\'z uyingiz joylarini "Saroyim" bo\'limida kiriting — natija sezilarli oshadi.', ...TIPS.slice(0, 4)],
  introExtra: () => `<div class="palace-mini">
      <div class="small">🏛️ Saroyingiz: <b>${esc(S.palace.name)}</b> · <a href="#" data-go="palace">o'zgartirish</a></div>
      <div class="loci-strip">${S.palace.loci.map((l, i) => `<span><i>${i + 1}</i>${esc(l)}</span>`).join('')}</div>
    </div>`,
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    const rng = makeRng(seed);
    const loci = opts.loci || S.palace.loci;
    const n = Math.min(loci.length, opts.count || [0, 5, 7, 10][diff]);
    const low = loci.map(l => l.toLowerCase());
    const pool = WORDS.filter(w => !low.some(l => l.includes(w.w)));
    const items = rng.sample(pool, n).map((w, i) => ({
      ...w, locus: loci[i],
      scene: fillTpl(rng.pick(SCENES), { W: w.w, L: loci[i], l: loci[i].toLowerCase() }),
    }));
    const t0 = Date.now();
    let i = 0;
    const mem = () => {
      const it = items[i];
      g.progress(i / n * 50);
      g.meta(`📍 ${i + 1}/${n}`);
      const st = g.set(`<div class="mem">
        <div class="locus-chip">📍 ${i + 1}-joy · <b>${esc(it.locus)}</b></div>
        <div class="mem-visual"><div class="big-emoji float">${it.e}</div><div class="big-word">${esc(it.w)}</div></div>
        ${diff === 1 ? `<div class="scene">💡 ${esc(it.scene)}</div>`
          : diff === 2 ? `<details class="scene-d"><summary>💡 G'oya kerakmi?</summary><div class="scene">${esc(it.scene)}</div></details>`
            : `<div class="scene soft">🎨 Sahnani o'zingiz yarating: o'lcham, harakat, ovoz, hid!</div>`}
        <input class="input" data-img placeholder="✍️ O'z obrazingizni yozing (ixtiyoriy)">
        <div class="breathe"><span></span>Ko'zingizni yumib, sahnani 3 soniya "ko'ring"</div>
        <div class="row between mt">
          <button class="btn ghost" data-prev ${i ? '' : 'disabled'}>← Orqaga</button>
          <button class="btn primary lg" data-next>${i < n - 1 ? 'Keyingi joy →' : 'Eslashga o\'tish 🧠'}</button>
        </div></div>`);
      const inp = $('[data-img]', st);
      inp.value = it.img || '';
      inp.oninput = () => { it.img = inp.value; };
      inp.onkeydown = e => { if (e.key === 'Enter') $('[data-next]', st).click(); };
      $('[data-prev]', st).onclick = () => { i--; Sound.play('flip'); mem(); };
      $('[data-next]', st).onclick = () => { Sound.play('flip'); if (i < n - 1) { i++; mem(); } else recall(); };
    };
    const recall = () => {
      g.meta('🧠 Eslash');
      transition(g, '🚶', 'Endi saroyingizni aylanib chiqing', 'Xayolan birinchi joydan boshlang. Har bir joyda nima "turgan"ini eslang.', 'Eslashni boshlash →', () => {
        recallSeq(g, items.map((it, k) => ({
          locus: it.locus,
          html: `<div class="locus-chip lg">📍 ${k + 1}-joy</div><div class="recall-q">${esc(it.locus)}da nima bor edi?</div>`,
          answer: it.w, answerLabel: `${it.e} ${esc(it.w)}`,
          badNote: it.scene ? `Sahna: ${esc(it.scene)}` : '',
        })), {
          onDone: res => {
            res.forEach(r => bumpErr('loci', r.it.locus, r.ok));
            const score = res.filter(r => r.ok).length;
            finishGame(g, {
              mode: opts.drill ? 'drill' : 'palace', score, total: n, diff, seed, dur: Date.now() - t0,
              details: detailsList(res, r => `📍 ${esc(r.it.locus)} — ${r.it.answerLabel}`),
              delayed: opts.drill ? null : { title: `Saroy: ${items.slice(0, 3).map(x => x.w).join(', ')}…`, items: items.map(x => ({ p: x.locus, a: x.w, e: x.e })) },
              again: opts.drill ? () => startDrill('loci') : null,
            });
          },
        });
      });
    };
    mem();
  },
};

/* ================= 2. HIKOYA ZANJIRI ================= */
Modes.story = {
  howto: [
    'Sizga bir qator so\'zlar beriladi.',
    'Ularni <b>ketma-ket bog\'lab</b>, g\'alati hikoya to\'qing: 1-so\'z 2-sini nimadir qiladi, 2-si 3-sini...',
    'Eslashda har bir so\'zdan keyin qaysi so\'z kelganini yozasiz.',
  ],
  diffs: { 1: '6 ta so\'z, bog\'lanish g\'oyalari bilan', 2: '9 ta so\'z, g\'oyalar yashirin', 3: '12 ta so\'z, g\'oyalarsiz' },
  tips: ['Har bir juftlik orasida harakat bo\'lsin: yutish, urish, aylanish.', 'Hikoyani ovoz chiqarib aytib ko\'ring — eshitish ham xotirani kuchaytiradi.', ...TIPS.slice(4, 9)],
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    const rng = makeRng(seed);
    const n = opts.count || [0, 6, 9, 12][diff];
    const words = rng.sample(WORDS, n);
    const links = words.slice(1).map((b, k) => fillTpl(rng.pick(LINKS).replace('{B}ga', dat(b.w)), { A: words[k].w, B: b.w }));
    const t0 = Date.now();
    g.progress(10);
    g.meta(`🔗 ${n} so'z`);
    const st = g.set(`<div class="story">
      <h3>Zanjirni tuzing</h3>
      <p class="muted small">Har bir so'zni keyingisi bilan bog'lang. ${diff === 1 ? 'G\'oyalar yordam beradi, lekin o\'zingiznikilar yanada kuchliroq!' : ''}</p>
      <div class="chain">${words.map((w, k) => `
        <div class="link-word" style="animation-delay:${k * 70}ms"><i>${k + 1}</i><span class="e">${w.e}</span><b>${esc(w.w)}</b></div>
        ${k < n - 1 ? (diff === 1 ? `<div class="link-arrow"><span>↓</span><em>${esc(links[k])}</em></div>`
          : diff === 2 ? `<details class="link-arrow"><summary>↓ <small>g'oya</small></summary><em>${esc(links[k])}</em></details>`
            : `<div class="link-arrow"><span>↓</span></div>`) : ''}`).join('')}
      </div>
      <label class="lbl">✍️ Hikoyangizni yozing (ixtiyoriy, lekin +10 XP bonus):</label>
      <textarea class="input" rows="4" data-story placeholder="Bir kuni ulkan ${esc(words[0].w)}..."></textarea>
      <div class="small muted" data-used></div>
      <div class="row end mt"><button class="btn primary lg" data-go-recall>Eslashga o'tish 🧠</button></div>
    </div>`);
    const ta = $('[data-story]', st), used = $('[data-used]', st);
    const countUsed = () => words.filter(w => normText(ta.value).includes(normText(w.w).slice(0, Math.max(3, w.w.length - 2)))).length;
    ta.oninput = () => { const c = countUsed(); used.textContent = `Hikoyada ${c}/${n} so'z ishlatildi ${c === n ? '🎉' : ''}`; };
    $('[data-go-recall]', st).onclick = () => {
      const bonus = countUsed() === n ? 10 : 0;
      Sound.play('flip');
      transition(g, '🔗', 'Zanjirni tiklang', 'Birinchi so\'zdan boshlab, har bir halqani eslang.', 'Boshlash →', () => {
        recallSeq(g, words.map((w, k) => ({
          html: k === 0 ? `<div class="recall-q">Hikoya qaysi so'z bilan boshlangan edi?</div>`
            : `<div class="cue">${words[k - 1].e} <b>${esc(words[k - 1].w)}</b></div><div class="recall-q">${esc(words[k - 1].w)}dan keyin nima keldi?</div>`,
          answer: w.w, answerLabel: `${w.e} ${esc(w.w)}`, w: w.w,
          badNote: k > 0 ? `Bog'lanish: ${esc(links[k - 1])}` : '',
        })), {
          from: 20,
          onDone: res => {
            res.forEach(r => bumpErr('words', r.it.w, r.ok));
            finishGame(g, {
              mode: 'story', score: res.filter(r => r.ok).length, total: n, diff, seed, dur: Date.now() - t0, bonusXP: bonus,
              details: detailsList(res, r => r.it.answerLabel),
              delayed: { title: `Zanjir: ${words.slice(0, 3).map(x => x.w).join(' → ')}…`, items: words.map((w, k) => ({ p: `${k + 1}-so'z`, a: w.w, e: w.e })) },
            });
          },
        });
      });
    };
  },
};

/* ================= 3. RAQAM OBRAZLARI ================= */
function shapesTable() {
  return `<div class="shape-grid">${SHAPES.map(s => `<div class="shape"><b>${s.d}</b><span>${s.e}</span><small>${s.w}</small></div>`).join('')}</div>`;
}
Modes.numbers = {
  howto: [
    'Har bir raqam shakliga o\'xshash obrazga aylanadi: 0 — tuxum, 1 — sham, 2 — oqqush...',
    'Raqamlar ketma-ketligini obrazlar <b>hikoyasiga</b> aylantiring.',
    'Keyin hikoyadan raqamlarni tiklab yozasiz.',
  ],
  diffs: { 1: '6 ta raqam, obrazlar va hikoya bilan', 2: '10 ta raqam, obrazlar bilan', 3: '14 ta raqam, faqat raqamlar' },
  tips: ['Ikki raqamni bitta sahnaga birlashtiring: "sham tuxumni yoqdi" = 10.', 'Raqamlarni saroy joylariga ham qo\'yish mumkin — har joyga 2 tadan.', ...TIPS.slice(8, 12)],
  introExtra: () => `<details class="ref"><summary>🔢 Raqam-shakl jadvali</summary>${shapesTable()}
      <button class="btn sm mt" data-shapequiz>🎯 Shakllarni mashq qilish</button></details>`,
  introBind: st => { const b = $('[data-shapequiz]', st); if (b) b.onclick = () => startShapeQuiz(); },
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    const rng = makeRng(seed);
    const n = opts.count || [0, 6, 10, 14][diff];
    const digits = Array.from({ length: n }, () => rng.int(0, 9));
    const t0 = Date.now();
    g.progress(15);
    const st = g.set(`<div class="numbers">
      <h3>Raqamlarni yodlang</h3>
      <div class="digits">${digits.map((d, k) => `<div class="dg ${k % 2 ? 'b' : ''}" style="animation-delay:${k * 55}ms">
        <b>${d}</b>${diff < 3 ? `<span class="e">${SHAPES[d].e}</span><small>${SHAPES[d].w}</small>` : ''}</div>`).join('')}</div>
      ${diff === 1 ? `<div class="scene">💡 Hikoya: ${digits.map(d => `<b>${SHAPES[d].w}</b>`).join(' → ')}. Ularni bir-biriga ta'sir qildiring!</div>` : ''}
      ${diff === 3 ? `<details class="ref"><summary>🔢 Jadval</summary>${shapesTable()}</details>` : ''}
      <div class="row between mt"><span class="muted small" data-clock>⏱ 0:00</span><button class="btn primary lg" data-done>Yodladim ✓</button></div>
    </div>`);
    Timers.interval(() => { const c = $('[data-clock]', st); if (c) c.textContent = '⏱ ' + fmtSec(Date.now() - t0); }, 1000);
    $('[data-done]', st).onclick = () => {
      Timers.clear();
      g.progress(60);
      const s2 = g.set(`<div class="recall">
        <div class="recall-prompt"><div class="huge">🧠</div><div class="recall-q">Raqamlarni tartib bilan yozing</div><div class="muted small">${n} ta raqam</div></div>
        <form class="answer" autocomplete="off"><input class="input xl mono" inputmode="numeric" maxlength="${n + 6}" placeholder="${'•'.repeat(n)}"><button class="btn primary">Tekshirish ↵</button></form>
      </div>`);
      const inp = $('input', s2);
      setTimeout(() => inp.focus(), 60);
      $('form', s2).onsubmit = e => {
        e.preventDefault();
        const got = inp.value.replace(/\D/g, '').split('').map(Number);
        let score = 0;
        const cells = digits.map((d, k) => {
          const ok = got[k] === d;
          if (ok) score++;
          bumpErr('digits', d, ok);
          return `<div class="dg sm ${ok ? 'ok' : 'bad'}"><b>${d}</b><span class="e">${SHAPES[d].e}</span><small>${got[k] ?? '–'}</small></div>`;
        }).join('');
        finishGame(g, {
          mode: 'numbers', score, total: n, diff, seed, dur: Date.now() - t0,
          details: `<p class="small muted">Yuqorida — to'g'ri raqam, pastda — siz yozgan:</p><div class="digits">${cells}</div>`,
        });
      };
    };
  },
};

function startShapeQuiz(focus = []) {
  const g = gameShell('numbers', 'Shakl obrazlari mashqi');
  const seed = newSeed();
  const rng = makeRng(seed);
  const all = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const qs = Array.from({ length: 10 }, (_, k) => ({ d: focus.length && rng.next() < 0.7 ? rng.pick(focus) : rng.int(0, 9), type: k % 2 }));
  const t0 = Date.now();
  recallSeq(g, qs.map(q => {
    const opts = rng.shuffle([q.d, ...rng.sample(all.filter(x => x !== q.d), 3)]);
    return q.type === 0
      ? { d: q.d, html: `<div class="huge num">${q.d}</div><div class="recall-q">Bu raqamning obrazi qaysi?</div>`, answer: String(q.d), answerLabel: `${SHAPES[q.d].e} ${SHAPES[q.d].w}`, badNote: SHAPES[q.d].why, choices: opts.map(d => ({ v: String(d), label: `<span class="ce">${SHAPES[d].e}</span>${SHAPES[d].w}` })) }
      : { d: q.d, html: `<div class="huge">${SHAPES[q.d].e}</div><div class="recall-q">${SHAPES[q.d].w} — qaysi raqam?</div>`, answer: String(q.d), answerLabel: String(q.d), badNote: SHAPES[q.d].why, choices: opts.map(d => ({ v: String(d), label: `<span class="cd">${d}</span>` })) };
  }), {
    from: 0,
    onDone: res => {
      res.forEach(r => bumpErr('digits', r.it.d, r.ok));
      finishGame(g, { mode: 'drill', score: res.filter(r => r.ok).length, total: 10, diff: 1, seed, dur: Date.now() - t0, again: () => startShapeQuiz(focus), details: shapesTable() });
    },
  });
}

/* ================= 4. ISM VA YUZLAR ================= */
Modes.names = {
  howto: [
    'Yangi odamlar bilan "tanishasiz": yuz + ism.',
    'Yuzdagi <b>ko\'zga tashlanadigan belgini</b> toping va ismni obrazga aylantirib, ularni bog\'lang.',
    'Keyin yuzlar aralash tartibda chiqadi — ismini eslang.',
  ],
  diffs: { 1: '4 ta odam, tanlov variantlari bilan', 2: '6 ta odam, ismni yozasiz', 3: '8 ta odam, maslahatsiz' },
  tips: ['Ismni eshitishingiz bilan ovoz chiqarib takrorlang.', 'Ismni tanigan odamingizga bog\'lang: "xuddi sinfdoshim Sardordek".', 'Xayrlashayotganda ismni yana bir bor ayting.'],
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    const rng = makeRng(seed);
    const pool = opts.names ? NAMES.filter(x => opts.names.includes(x.n)) : NAMES;
    const n = Math.min(pool.length, opts.count || [0, 4, 6, 8][diff]);
    const people = rng.sample(pool, n).map(p => {
      const fseed = rng.int(1, 999999999);
      const face = makeFace(fseed, p.g);
      return { ...p, fseed, face, feat: rng.pick(face.feats) };
    });
    const t0 = Date.now();
    let i = 0;
    const mem = () => {
      const p = people[i];
      g.progress(i / n * 50);
      g.meta(`🙂 ${i + 1}/${n}`);
      const st = g.set(`<div class="mem person">
        <div class="face big">${p.face.svg}</div>
        <div class="hello">Salom! Mening ismim <b>${esc(p.n)}</b></div>
        <div class="feat">👀 Ko'zga tashlanadigan belgi: <b>${esc(p.feat)}</b></div>
        ${diff < 3 ? `<div class="scene">💡 ${p.e} ${esc(p.hint)}.<br><small>Bog'lang: <b>${esc(p.feat)}</b> + ${p.e} — ikkalasini bitta g'alati, harakatli sahnaga birlashtiring!</small></div>`
          : `<div class="scene soft">🎨 Ismni obrazga aylantiring va <b>${esc(p.feat)}</b>ga bog'lang.</div>`}
        <input class="input" data-img placeholder="✍️ Bog'lanish obrazingiz (ixtiyoriy)">
        <div class="small muted">🗣️ Ovoz chiqarib ayting: "Tanishganimdan xursandman, ${esc(p.n)}!"</div>
        <div class="row between mt">
          <button class="btn ghost" data-prev ${i ? '' : 'disabled'}>← Orqaga</button>
          <button class="btn primary lg" data-next>${i < n - 1 ? 'Keyingi odam →' : 'Eslashga o\'tish 🧠'}</button>
        </div></div>`);
      const inp = $('[data-img]', st);
      inp.value = p.img || ''; inp.oninput = () => { p.img = inp.value; };
      inp.onkeydown = e => { if (e.key === 'Enter') $('[data-next]', st).click(); };
      $('[data-prev]', st).onclick = () => { i--; Sound.play('flip'); mem(); };
      $('[data-next]', st).onclick = () => { Sound.play('flip'); if (i < n - 1) { i++; mem(); } else recall(); };
    };
    const recall = () => {
      const order = rng.shuffle(people);
      const allNames = rng.shuffle(people.map(p => p.n));
      transition(g, '🤝', 'Ular kim edi?', 'Yuzlar aralash tartibda chiqadi. Avval belgini toping — u ismni eslatadi.', 'Boshlash →', () => {
        recallSeq(g, order.map(p => ({
          name: p.n,
          html: `<div class="face mid">${p.face.svg}</div><div class="recall-q">Bu kim edi?</div>`,
          answer: p.n, answerLabel: `${p.e} ${esc(p.n)}`, badNote: `Belgi: ${esc(p.feat)} · ${esc(p.hint)}`,
          choices: diff === 1 ? allNames.map(x => ({ v: x, label: esc(x) })) : null,
        })), {
          onDone: res => {
            res.forEach(r => bumpErr('names', r.it.name, r.ok));
            finishGame(g, {
              mode: opts.drill ? 'drill' : 'names', score: res.filter(r => r.ok).length, total: n, diff, seed, dur: Date.now() - t0,
              details: detailsList(res, r => r.it.answerLabel),
              delayed: opts.drill ? null : { title: `Ismlar: ${people.slice(0, 3).map(p => p.n).join(', ')}…`, items: people.map(p => ({ f: p.fseed, g: p.g, a: p.n, e: p.e })) },
              again: opts.drill ? () => startDrill('names') : null,
            });
          },
        });
      });
    };
    mem();
  },
};

/* ================= 5. MAJOR TIZIMI ================= */
function majorTable() {
  return `<div class="major-grid">${MAJOR_TABLE.map(m => `<div class="mj-cell"><b>${m.d}</b><span>${m.l}</span><small>${esc(m.hint)}</small></div>`).join('')}</div>
    <p class="small muted">Unlilar (a, e, i, o, u, o') hamda h, x, y — hisobga olinmaydi.</p>`;
}
Modes.major = {
  howto: [
    'Har bir raqam undosh harfga mos: <b>1=T/D, 2=N, 3=M, 4=R, 5=L, 6=J/Sh/Ch, 7=K/G/Q, 8=F/V, 9=P/B, 0=S/Z</b>.',
    '<b>Kodlash mashqi:</b> so\'zni raqamga va raqamni so\'zga aylantiring.',
    '<b>Telefon raqami:</b> uzun raqamni 3–4 ta so\'zga aylantirib, hikoya qiling va eslang.',
  ],
  diffs: { 1: 'Mashq: 1–2 xonali · Telefon: 7 raqam', 2: 'Mashq: 2–3 xonali · Telefon: 9 raqam', 3: 'Mashq: 3–4 xonali · Telefon: 12 raqam' },
  tips: ['Major tizimini o\'rganish 1 hafta oladi, lekin umrbod xizmat qiladi.', 'Har kuni ko\'chadagi avtomobil raqamlarini so\'zga aylantirib mashq qiling.', 'Tug\'ilgan kunlarni ham so\'zga aylantiring: 25 → NoL? NiL — Nil daryosi!'],
  introExtra: () => `<details class="ref" open><summary>📞 Raqam → undosh jadvali</summary>${majorTable()}</details>`,
  startButtons: () => `<button class="btn ghost lg" data-start="quiz">📝 Kodlash mashqi</button><button class="btn primary lg" data-start="phone">📱 Telefon raqami</button>`,
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    (opts.sub === 'phone' ? majorPhone : majorQuiz)(g, diff, seed);
  },
};
function majorQuiz(g, diff, seed) {
  const rng = makeRng(seed);
  const [lo, hi] = { 1: [1, 2], 2: [2, 3], 3: [3, 4] }[diff];
  const pool = MAJOR_POOL.filter(x => x.code.length >= lo && x.code.length <= hi);
  const qs = rng.sample(pool, 10);
  const t0 = Date.now();
  recallSeq(g, qs.map((x, k) => k % 2 === 0
    ? { x, html: `<div class="huge">${x.e}</div><div class="big-word">${esc(x.w)}</div><div class="recall-q">Bu so'z qaysi raqamni bildiradi?</div>`,
      answer: x.code, numeric: true, ph: 'Raqamni yozing...', check: v => String(v).replace(/\D/g, '') === x.code,
      okNote: `<div class="mjrow">${majorHtml(x.w)}</div>`, badNote: `<div class="mjrow">${majorHtml(x.w)}</div>` }
    : { x, html: `<div class="huge num">${x.code}</div><div class="recall-q">Qaysi so'z bu raqamni kodlaydi?</div>`,
      answer: x.w, answerLabel: `${x.e} ${esc(x.w)}`, badNote: `<div class="mjrow">${majorHtml(x.w)}</div>`,
      choices: rng.shuffle([x, ...rng.sample(pool.filter(y => y.code !== x.code), 3)]).map(y => ({ v: y.w, label: `<span class="ce">${y.e}</span>${esc(y.w)}` })) }
  ), {
    from: 0,
    onDone: res => {
      res.forEach(r => { if (!r.ok) for (const d of r.it.x.code) bumpErr('major', d, false); else for (const d of r.it.x.code) bumpErr('major', d, true); });
      finishGame(g, {
        mode: 'major', sub: 'quiz', score: res.filter(r => r.ok).length, total: 10, diff, seed, dur: Date.now() - t0,
        details: detailsList(res, r => `${r.it.x.e} <span class="mjrow inline">${majorHtml(r.it.x.w)}</span> = <b>${r.it.x.code}</b>`),
      });
    },
  });
}
// raqamlarni eng kam so'zga bo'lish (dinamik dasturlash)
function segmentDigits(digits, rng) {
  const len = digits.length;
  const best = Array(len + 1).fill(null);
  best[len] = { cost: 0, segs: [] };
  for (let p = len - 1; p >= 0; p--) {
    for (const L of [3, 2, 1]) {
      if (p + L > len || !best[p + L]) continue;
      const c = digits.substr(p, L);
      const hit = MAJOR_MAP[c];
      if (!hit && L > 1) continue;
      const cost = best[p + L].cost + (hit ? 1 : 10);
      if (!best[p] || cost < best[p].cost) best[p] = { cost, segs: [{ c, w: hit ? rng.pick(hit) : null }, ...best[p + L].segs] };
    }
  }
  return best[0].segs;
}
function segCards(segs) {
  return `<div class="segs">${segs.map((s, k) => `<div class="seg" style="animation-delay:${k * 90}ms">
      <b class="num">${s.c}</b>
      ${s.w ? `<span class="e">${s.w.e}</span><span class="mjrow">${majorHtml(s.w.w)}</span>` : `<span class="e">🔤</span><small>${MAJOR_TABLE[+s.c].l} — o'zingiz so'z toping</small>`}
    </div>`).join('')}</div>`;
}
function majorPhone(g, diff, seed) {
  const rng = makeRng(seed);
  const len = { 1: 7, 2: 9, 3: 12 }[diff];
  let digits = len === 9 ? rng.pick(['90', '91', '93', '94', '95', '97', '98', '99', '88', '33', '77']) : '';
  while (digits.length < len) digits += rng.int(0, 9);
  const segs = segmentDigits(digits, rng);
  const pretty = len === 9 ? `+998 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}` : digits.replace(/(\d{3})(?=\d)/g, '$1 ');
  const story = segs.filter(s => s.w).map(s => s.w.w);
  const storyTxt = story.slice(1).map((b, k) => fillTpl(rng.pick(LINKS).replace('{B}ga', dat(b)), { A: story[k], B: b })).join(' ');
  const t0 = Date.now();
  g.progress(15);
  g.meta('📱 Telefon');
  const st = g.set(`<div class="phone">
    <div class="phone-num">${pretty}</div>
    <p class="muted small">Raqam so'zlarga bo'lindi. Har bir undosh — bitta raqam:</p>
    <div class="segs">${segs.map((s, k) => `<div class="seg" style="animation-delay:${k * 90}ms">
      <b class="num">${s.c}</b>
      ${s.w ? `<span class="e">${s.w.e}</span><span class="mjrow">${majorHtml(s.w.w)}</span>` : `<span class="e">🔤</span><small>${MAJOR_TABLE[+s.c].l} — o'zingiz so'z toping</small>`}
    </div>`).join('')}</div>
    ${diff < 3 && storyTxt ? `<div class="scene">💡 Hikoya: ${esc(storyTxt)}</div>` : `<div class="scene soft">🎨 So'zlarni bitta hikoyaga birlashtiring!</div>`}
    <div class="row end mt"><button class="btn primary lg" data-done>Yodladim ✓</button></div>
  </div>`);
  $('[data-done]', st).onclick = () => {
    g.progress(60);
    transition(g, '🙈', 'Raqam yashirildi', 'Hikoyani eslang va so\'zlarni qayta raqamga aylantiring.', 'Davom etish →', () => {
      const s2 = g.set(`<div class="recall">
        <div class="recall-prompt"><div class="huge">📱</div><div class="recall-q">Telefon raqamini yozing</div><div class="muted small">${len} ta raqam${len === 9 ? ' (+998 siz)' : ''}</div></div>
        <form class="answer" autocomplete="off"><input class="input xl mono" inputmode="numeric" placeholder="${'•'.repeat(len)}"><button class="btn primary">Tekshirish ↵</button></form>
      </div>`);
      const inp = $('input', s2);
      setTimeout(() => inp.focus(), 60);
      $('form', s2).onsubmit = e => {
        e.preventDefault();
        let got = inp.value.replace(/\D/g, '');
        if (len === 9 && got.length === 12 && got.startsWith('998')) got = got.slice(3);
        let score = 0;
        const cells = digits.split('').map((d, k) => { const ok = got[k] === d; if (ok) score++; bumpErr('major', d, ok); return `<span class="pc ${ok ? 'ok' : 'bad'}">${d}</span>`; }).join('');
        finishGame(g, {
          mode: 'major', sub: 'phone', score, total: len, diff, seed, dur: Date.now() - t0,
          details: `<div class="phone-cmp">${cells}</div><p class="small muted">Siz yozdingiz: ${esc(got || '—')}</p>
            <div class="segs small">${segs.map(s => `<div class="seg"><b class="num">${s.c}</b>${s.w ? `<span class="e">${s.w.e}</span><span>${esc(s.w.w)}</span>` : ''}</div>`).join('')}</div>`,
        });
      };
    });
  };
}

/* ================= 6. SHE'R VA MATN ================= */
const parseChunk = t => { const m = t.match(/^(.*?)\[(.+?)\](.*)$/); return m ? { before: m[1], key: m[2], after: m[3], plain: m[1] + m[2] + m[3] } : { before: t, key: '', after: '', plain: t }; };
Modes.text = {
  howto: [
    'Matn bo\'laklarga ajratilgan. Har bir bo\'lak saroyingizning bir joyiga qo\'yiladi.',
    'Bo\'lakning <b>kalit so\'zini</b> obrazga aylantiring va joy bilan bog\'lang.',
    'Eslash: avval bo\'laklarni <b>tartib bilan</b> tering, keyin tushib qolgan kalit so\'zlarni yozing.',
  ],
  diffs: { 1: 'Kalit so\'zning birinchi harfi ko\'rsatiladi', 2: 'Harf maslahatisiz', 3: 'Obraz va joy maslahatisiz' },
  tips: ['Uzun matnni kuniga 1–2 bo\'lakdan yodlang.', 'Bosh harflar usuli: har so\'zning bosh harfini yozib, matnni tiklang.', 'She\'rni ritm bilan, ovoz chiqarib o\'qing.'],
  introExtra: opts => opts.textId || opts.seedFixed ? '' : `<h4>Matnni tanlang</h4><div class="text-pick">${TEXTS.map((t, k) => `
      <label class="tp"><input type="radio" name="tx" value="${k}" ${k === 0 ? 'checked' : ''}><span class="tp-i">${t.icon}</span><span><b>${esc(t.title)}</b><small>${esc(t.desc)}</small></span></label>`).join('')}</div>`,
  introState: st => { const r = $('input[name="tx"]:checked', st); return r ? +r.value : 0; },
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    if (opts.textId) { const idx = TEXTS.findIndex(t => t.id === opts.textId); seed = seed - (seed % TEXTS.length) + Math.max(0, idx); }
    else if (!opts.seedFixed) { const idx = opts.intro || 0; seed = seed - (seed % TEXTS.length) + idx; }
    const text = TEXTS[seed % TEXTS.length];
    const rng = makeRng(seed);
    const loci = S.palace.loci;
    const chunks = text.chunks.map(([t, e], k) => ({ ...parseChunk(t), e, k, locus: loci[k % loci.length] }));
    const n = chunks.length;
    const t0 = Date.now();
    let i = 0;
    const hi = c => `${esc(c.before)}<mark>${esc(c.key)}</mark>${esc(c.after)}`;
    const initials = c => c.plain.split(/\s+/).map(w => (w.match(/[A-Za-zА-Яа-яЎўҚқҒғҲҳ']/) || [''])[0]).filter(Boolean).join(' ');
    const mem = () => {
      const c = chunks[i];
      g.progress(i / n * 40);
      g.meta(`📜 ${i + 1}/${n}`);
      const st = g.set(`<div class="mem">
        <div class="small muted">${text.icon} ${esc(text.title)}</div>
        <div class="locus-chip">📍 ${i + 1}-joy · <b>${esc(c.locus)}</b></div>
        <div class="chunk-card"><div class="big-emoji sm float">${c.e}</div><div class="chunk-text">${hi(c)}</div></div>
        ${diff < 3 ? `<div class="scene">💡 Kalit so'z <b>${esc(c.key)}</b> → ${c.e}. Uni <b>${esc(c.locus.toLowerCase())}</b>ga qo'ying: masalan, ${esc(c.locus.toLowerCase())}da ulkan ${c.e} paydo bo'ldi!</div>`
          : `<div class="scene soft">🎨 Kalit so'zni obrazga aylantirib, joyga qo'ying.</div>`}
        <div class="initials">Bosh harflar: <code>${esc(initials(c))}</code></div>
        <input class="input" data-img placeholder="✍️ Obrazingiz (ixtiyoriy)">
        <div class="row between mt">
          <button class="btn ghost" data-prev ${i ? '' : 'disabled'}>← Orqaga</button>
          <button class="btn primary lg" data-next>${i < n - 1 ? 'Keyingi bo\'lak →' : 'Eslashga o\'tish 🧠'}</button>
        </div></div>`);
      const inp = $('[data-img]', st);
      inp.value = c.img || ''; inp.oninput = () => { c.img = inp.value; };
      inp.onkeydown = e => { if (e.key === 'Enter') $('[data-next]', st).click(); };
      $('[data-prev]', st).onclick = () => { i--; Sound.play('flip'); mem(); };
      $('[data-next]', st).onclick = () => { Sound.play('flip'); if (i < n - 1) { i++; mem(); } else orderStage(); };
    };
    let orderScore = 0;
    const orderStage = () => {
      g.progress(45);
      g.meta('1-bosqich: tartib');
      const shuffled = rng.shuffle(chunks);
      let pos = 0;
      const missed = new Set();
      const st = g.set(`<div class="order">
        <h3>1-bosqich: bo'laklarni tartib bilan tering</h3>
        <p class="muted small">Saroy joylarini xayolan aylaning: 1-joyda qaysi bo'lak edi?</p>
        <ol class="placed" data-placed></ol>
        <div class="pool">${shuffled.map(c => `<button class="pool-item" data-k="${c.k}">${esc(c.plain.length > 60 ? c.plain.slice(0, 58) + '…' : c.plain)}</button>`).join('')}</div>
      </div>`);
      $$('.pool-item', st).forEach(b => b.onclick = () => {
        const k = +b.dataset.k;
        if (k === pos) {
          Sound.play('ok');
          b.classList.add('gone');
          setTimeout(() => b.remove(), 250);
          $('[data-placed]', st).insertAdjacentHTML('beforeend', `<li class="${missed.has(pos) ? 'late' : ''} pop">${chunks[k].e} ${esc(chunks[k].plain)}</li>`);
          if (!missed.has(pos)) orderScore++;
          pos++;
          if (pos === n) Timers.timeout(clozeStage, 700);
        } else {
          Sound.play('bad');
          missed.add(pos);
          b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        }
      });
    };
    const clozeStage = () => {
      transition(g, '✍️', '2-bosqich: kalit so\'zlar', 'Har bir bo\'lakda tushib qolgan so\'zni yozing.', 'Boshlash →', () => {
        recallSeq(g, chunks.map(c => ({
          html: `${diff < 3 ? `<div class="locus-chip">📍 ${esc(c.locus)} ${c.e}</div>` : ''}<div class="cloze">${esc(c.before)}<span class="blank">${diff === 1 ? esc(c.key[0]) + '…' : '_____'}</span>${esc(c.after)}</div>`,
          answer: c.key, plain: c.plain,
        })), {
          from: 70,
          onDone: res => {
            const cl = res.filter(r => r.ok).length;
            finishGame(g, {
              mode: 'text', score: orderScore + cl, total: n * 2, diff, seed, dur: Date.now() - t0,
              details: `<p class="small">Tartib: <b>${orderScore}/${n}</b> · Kalit so'zlar: <b>${cl}/${n}</b></p>` + detailsList(res, r => esc(r.it.plain)),
              delayed: { title: `Matn: ${text.title}`, items: chunks.map(c => ({ p: `${c.before}_____${c.after}`, a: c.key, e: c.e })) },
            });
          },
        });
      });
    };
    mem();
  },
};

/* ================= 7. TEZKOR RAUND ================= */
Modes.speed = {
  howto: [
    'So\'zlar ekranda <b>juda qisqa vaqt</b> chaqnaydi — tez obraz yaratib, saroyga "otib" qo\'ying.',
    'Keyin so\'zlar to\'plamidan faqat ko\'rganlaringizni tanlaysiz.',
    'Noto\'g\'ri tanlov ochkoni kamaytiradi — ehtiyot bo\'ling!',
  ],
  diffs: { 1: '8 ta so\'z, 2.2 soniyadan', 2: '12 ta so\'z, 1.6 soniyadan', 3: '16 ta so\'z, 1.1 soniyadan' },
  tips: ['Tezlikda sifat muhim: bitta yorqin detal yetarli.', 'So\'zni ko\'rishingiz bilan saroy joyiga "otib" yuboring.'],
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    const rng = makeRng(seed);
    const n = opts.count || [0, 8, 12, 16][diff], ms = [0, 2200, 1600, 1100][diff];
    const all = rng.sample(WORDS, n * 2);
    const shown = all.slice(0, n);
    const t0 = Date.now();
    let c = 3;
    const count = () => {
      g.set(`<div class="transition"><div class="countdown">${c}</div><p class="muted">Tayyorlaning...</p></div>`);
      Sound.play('tick');
      if (--c > 0) Timers.timeout(count, 750); else Timers.timeout(() => flash(0), 750);
    };
    const flash = k => {
      if (k >= n) { pick(); return; }
      const w = shown[k];
      g.progress(k / n * 60);
      g.meta(`⚡ ${k + 1}/${n}`);
      g.set(`<div class="flash"><div class="big-emoji">${w.e}</div><div class="big-word">${esc(w.w)}</div><div class="flash-bar"><i style="animation-duration:${ms}ms"></i></div></div>`);
      Timers.timeout(() => flash(k + 1), ms);
    };
    const pick = () => {
      const grid = rng.shuffle(all);
      const sel = new Set();
      let left = 25 + n * 2;
      g.progress(65);
      const st = g.set(`<div class="pickgrid">
        <h3>Qaysi so'zlarni ko'rdingiz?</h3>
        <p class="muted small">${n} ta so'zni toping. Noto'g'ri tanlov −1 ochko.</p>
        <div class="pg">${grid.map(w => `<button class="pg-item" data-w="${esc(w.w)}"><span>${w.e}</span>${esc(w.w)}</button>`).join('')}</div>
        <div class="row between mt"><span class="small muted" data-sel>Tanlandi: 0/${n}</span><button class="btn primary lg" data-fin>Tayyor ✓</button></div>
      </div>`);
      const tick = () => { g.meta(`⏱ <b class="${left <= 10 ? 'warn-t' : ''}">${left}s</b>`); if (left <= 0) finish(); left--; };
      tick();
      Timers.interval(tick, 1000);
      $$('.pg-item', st).forEach(b => b.onclick = () => {
        const w = b.dataset.w;
        sel.has(w) ? sel.delete(w) : sel.add(w);
        b.classList.toggle('on', sel.has(w));
        Sound.play('click');
        $('[data-sel]', st).textContent = `Tanlandi: ${sel.size}/${n}`;
      });
      let ended = false;
      const finish = () => {
        if (ended) return; ended = true;
        Timers.clear();
        const shownSet = new Set(shown.map(w => w.w));
        const right = [...sel].filter(w => shownSet.has(w)).length;
        const wrong = sel.size - right;
        const score = Math.max(0, right - wrong);
        finishGame(g, {
          mode: 'speed', score, total: n, diff, seed, dur: Date.now() - t0,
          details: `<p class="small">To'g'ri: <b>${right}</b> · Noto'g'ri: <b>${wrong}</b> · Topilmagan: <b>${n - right}</b></p>
            <div class="pg small">${shown.map(w => `<span class="pg-item ${sel.has(w.w) ? 'ok' : 'miss'}"><span>${w.e}</span>${esc(w.w)}</span>`).join('')}
            ${[...sel].filter(w => !shownSet.has(w)).map(w => `<span class="pg-item bad">${esc(w)}</span>`).join('')}</div>`,
        });
      };
      $('[data-fin]', st).onclick = finish;
    };
    count();
  },
};

/* ================= XATOLAR MASHQI ================= */
const topErrors = (bucket, k = 5) => Object.entries(S.errors[bucket] || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, k);
function startDrill(kind) {
  if (kind === 'digits') {
    const f = topErrors('digits', 4).map(([d]) => +d);
    startShapeQuiz(f);
  } else if (kind === 'loci') {
    const weak = topErrors('loci', 6).map(([l]) => l).filter(l => S.palace.loci.includes(l));
    const loci = weak.length >= 3 ? weak : [...new Set([...weak, ...S.palace.loci])].slice(0, 5);
    const g = gameShell('palace', 'Xatolar mashqi: zaif joylar', 'stats');
    transition(g, '🎯', 'Zaif joylaringizni mustahkamlaymiz', `Bu joylarda ko'proq adashgansiz: <b>${loci.map(esc).join(', ')}</b>. Ularga atayin juda yorqin obrazlar qo'ying!`, 'Boshlash →',
      () => Modes.palace.run(g, 1, newSeed(), { loci, count: loci.length, drill: true }));
  } else if (kind === 'names') {
    const weak = topErrors('names', 6).map(([n]) => n);
    const names = weak.length >= 3 ? weak : [...new Set([...weak, ...NAMES.map(x => x.n)])].slice(0, 4);
    const g = gameShell('names', 'Xatolar mashqi: ismlar', 'stats');
    Modes.names.run(g, 2, newSeed(), { names, count: names.length, drill: true });
  }
}

/* ================= KECHIKKAN ESLASH ================= */
function startDelayed(id, stageK) {
  const s = S.delayed.find(x => x.id === id);
  const st0 = DELAY_STAGES.find(x => x.k === stageK);
  if (!s || !st0) { go('home'); return; }
  const g = gameShell(s.mode, `Kechikkan eslash · ${st0.label}`, 'home');
  const ago = fmtAgo(Date.now() - s.created);
  transition(g, '⏰', `${ago} oldin yodlagan edingiz`, `<b>${esc(s.title)}</b><br>Qani, nimalar esda qoldi? Bu — haqiqiy uzoq xotira sinovi.`, 'Eslashni boshlash →', () => {
    const items = s.items.map((x, k) => {
      const base = { answer: x.a, answerLabel: `${x.e || ''} ${esc(x.a)}` };
      if (s.mode === 'palace') return { ...base, html: `<div class="locus-chip lg">📍 ${k + 1}-joy</div><div class="recall-q">${esc(x.p)}da nima bor edi?</div>` };
      if (s.mode === 'story') return { ...base, html: k === 0 ? `<div class="recall-q">Zanjir qaysi so'z bilan boshlangan edi?</div>` : `<div class="cue">${s.items[k - 1].e} <b>${esc(s.items[k - 1].a)}</b></div><div class="recall-q">${esc(s.items[k - 1].a)}dan keyin nima keldi?</div>` };
      if (s.mode === 'names') return { ...base, html: `<div class="face mid">${makeFace(x.f, x.g).svg}</div><div class="recall-q">Bu kim edi?</div>` };
      if (x.q) return { ...base, html: `<div class="huge">${x.e || '❓'}</div><div class="big-word">${esc(x.p)}</div><div class="recall-q">${esc(x.q)}</div>` };
      return { ...base, html: `<div class="cloze">${esc(x.p).replace('_____', '<span class="blank">_____</span>')}</div>` };
    });
    recallSeq(g, items, {
      from: 0,
      onDone: res => {
        const score = res.filter(r => r.ok).length, a = score / res.length;
        finishDelayed(s, st0, a);
        const xp = Math.max(5, Math.round(score * 8 * (st0.k === '3d' ? 1.5 : st0.k === '1d' ? 1.2 : 1)));
        addXP(xp);
        checkBadges();
        if (a === 1) { confetti(); Sound.play('win'); }
        g.progress(100);
        const st = g.set(`<div class="result">
          <div class="ring" style="--p:${a * 100}"><div><b>${pct(a)}</b><small>${score} / ${res.length}</small></div></div>
          <h2>${a >= .8 ? 'Uzoq xotira ishlayapti! 🧠' : a >= .5 ? 'Yaxshi saqlangan! 👍' : 'Unutish — tabiiy jarayon 🌱'}</h2>
          <p class="muted">${a >= .8 ? 'Bu ma\'lumot uzoq xotiraga o\'tmoqda. Keyingi takror uni yanada mustahkamlaydi.' : 'Xato qilgan obrazlarni hozir yorqinroq qilib qayta tasavvur qiling — keyingi safar albatta eslaysiz.'}</p>
          <div class="res-stats"><div><b class="xp-c">+${xp}</b><small>XP</small></div><div><b>${st0.label}</b><small>Oraliq</small></div></div>
          <details class="details" open><summary>📋 Javoblar</summary>${detailsList(res, r => r.it.answerLabel)}</details>
          <div class="row center mt"><button class="btn primary" data-home>🏠 Bosh sahifa</button></div>
        </div>`);
        $('[data-home]', st).onclick = () => go('home');
      },
    });
  });
}
