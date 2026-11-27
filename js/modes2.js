'use strict';
/* =========================================================
   MNEMONIKA — yangi rejimlar: chet tili, bilim to'plamlari,
   juft kartalar; sarguzasht va kunlik chellenj yordamchilari
   ========================================================= */

// ---------- yordamchilar ----------
const starsFor = a => a >= 1 ? 3 : a >= .8 ? 2 : a >= .6 ? 1 : 0;
const starStr = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const mascotSay = html => `<div class="mascot"><span class="owl" aria-hidden="true">🦉</span><div class="bubble"><b>Donish:</b> ${html}</div></div>`;
const levelUnlocked = id => id === 1 || (S.campaign[id - 1] || 0) >= 1;
const totalStars = () => Object.values(S.campaign).reduce((a, b) => a + b, 0);
function startLevel(id) {
  const lv = LEVELS.find(x => x.id === id);
  if (!lv) return;
  if (!levelUnlocked(id)) { toast('🔒 Avval oldingi bosqichdan kamida 1 yulduz oling', 'warn'); return; }
  startMode(lv.mode, { diff: lv.diff, level: lv, ...lv.o });
}
function dailyPlan(k = dayKey()) {
  const h = hashStr('kunlik-' + k);
  const list = ['palace', 'story', 'numbers', 'names', 'match', 'english', 'text', 'major', 'packs'];
  const mode = list[h % list.length];
  return { mode, diff: 2, seed: 10000 + (h % 89990), sub: mode === 'major' ? (h % 2 ? 'phone' : 'quiz') : null };
}
function startDaily() { const p = dailyPlan(); startMode(p.mode, { diff: p.diff, seed: p.seed, sub: p.sub, daily: true }); }

// ---------- umumiy: o'rganish kartalari + eslash ----------
// items: [{k, sub?, v, e, hint}]
function learnAndRecall(g, { mode, sub = null, diff, seed, rng, items, q, qRev, reverse = false, choices = false, title, opts = {} }) {
  const n = items.length;
  const t0 = Date.now();
  let i = 0;
  const mem = () => {
    const it = items[i];
    g.progress(i / n * 50);
    g.meta(`${MODES[mode].icon} ${i + 1}/${n}`);
    const st = g.set(`<div class="mem">
      <div class="small muted">${esc(title)}</div>
      <div class="pair-card">
        <div class="pc-k"><b>${esc(it.k)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div>
        <div class="pc-arrow">→</div>
        <div class="pc-v"><span class="e float">${it.e}</span><b>${esc(it.v)}</b></div>
      </div>
      ${diff < 3 || mode === 'packs' ? `<div class="scene">💡 ${esc(it.hint)}</div>` : `<details class="scene-d"><summary>💡 Bog'lanish kerakmi?</summary><div class="scene">${esc(it.hint)}</div></details>`}
      <input class="input" data-img placeholder="✍️ O'z bog'lanishingiz (ixtiyoriy)">
      <div class="breathe"><span></span>Sahnani 3 soniya tasavvur qiling${it.sub ? ' va so\'zni ovoz chiqarib ayting' : ''}</div>
      <div class="row between mt">
        <button class="btn ghost" data-prev ${i ? '' : 'disabled'}>← Orqaga</button>
        <button class="btn primary lg" data-next>${i < n - 1 ? 'Keyingisi →' : 'Eslashga o\'tish 🧠'}</button>
      </div></div>`);
    const inp = $('[data-img]', st);
    inp.value = it.img || ''; inp.oninput = () => { it.img = inp.value; };
    inp.onkeydown = e => { if (e.key === 'Enter') $('[data-next]', st).click(); };
    $('[data-prev]', st).onclick = () => { i--; Sound.play('flip'); mem(); };
    $('[data-next]', st).onclick = () => { Sound.play('flip'); if (i < n - 1) { i++; mem(); } else recall(); };
  };
  const recall = () => {
    const order = rng.shuffle(items);
    transition(g, '🧠', 'Endi eslaymiz!', 'Har bir savolda avval sahnani eslang — javob uning ichida.', 'Boshlash →', () => {
      recallSeq(g, order.map((it, k) => {
        const rev = reverse && k % 2 === 1;
        const ask = rev ? it.v : it.k, ans = rev ? it.k : it.v;
        const pool = items.filter(x => x !== it);
        return {
          src: it,
          html: `<div class="huge">${rev ? it.e : '❓'}</div><div class="big-word">${esc(ask)}</div>${!rev && it.sub ? `<div class="muted">${esc(it.sub)}</div>` : ''}<div class="recall-q">${esc(rev ? qRev : q)}</div>`,
          answer: ans, answerLabel: `${it.e} ${esc(ans)}`, badNote: esc(it.hint),
          choices: choices ? rng.shuffle([it, ...rng.sample(pool, Math.min(3, pool.length))]).map(x => ({ v: rev ? x.k : x.v, label: esc(rev ? x.k : x.v) })) : null,
        };
      }), {
        onDone: res => {
          res.forEach(r => bumpErr('words', r.it.src.k, r.ok));
          finishGame(g, {
            mode, sub, score: res.filter(r => r.ok).length, total: n, diff, seed, dur: Date.now() - t0,
            details: detailsList(res, r => `${r.it.src.e} <b>${esc(r.it.src.k)}</b> → ${esc(r.it.src.v)}`),
            delayed: { title: `${title}: ${items.slice(0, 3).map(x => x.k).join(', ')}…`, items: items.map(x => ({ p: x.k, a: x.v, e: x.e, q })) },
          });
        },
      });
    });
  };
  mem();
}

/* ================= CHET TILI SO'ZLARI ================= */
Modes.english = {
  howto: [
    'Har bir inglizcha so\'z <b>talaffuzi</b> va tarjimasi bilan chiqadi.',
    'Talaffuzga <b>ovozdosh o\'zbekcha so\'z</b> topilgan: <i>bed</i> → BEDana. Uni tarjima bilan g\'alati sahnaga birlashtiring.',
    'Eslashda inglizcha so\'zni ko\'rib, tarjimasini topasiz (qiyin darajada — teskarisi ham).',
  ],
  diffs: { 1: '5 ta so\'z, javob variantlari bilan', 2: '8 ta so\'z, tarjimani yozasiz', 3: '12 ta so\'z, ikki tomonlama' },
  tips: ['Yangi so\'zni bugun 3 marta gapda ishlating.', 'Ovozdosh so\'z to\'liq mos bo\'lishi shart emas — bitta bo\'g\'in yetarli.', 'Kalit so\'z usuli bilan kuniga 10 ta so\'z — oyiga 300 ta so\'z!'],
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    const rng = makeRng(seed);
    const n = opts.count || [0, 5, 8, 12][diff];
    const items = rng.sample(ENGLISH, n).map(w => ({ k: w.k, sub: `[${w.say}]`, v: w.v, e: w.e, hint: w.hint }));
    learnAndRecall(g, { mode: 'english', diff, seed, rng, items, q: 'Tarjimasi nima?', qRev: 'Inglizchasi qanday?', reverse: diff === 3, choices: diff === 1, title: '🌐 Inglizcha so\'zlar', opts });
  },
};

/* ================= BILIM TO'PLAMLARI ================= */
Modes.packs = {
  howto: [
    'Foydali bilimlar to\'plamini tanlang: viloyat markazlari, poytaxtlar, kimyoviy elementlar yoki Pi soni.',
    'Har bir juftlik uchun tayyor <b>mnemonik bog\'lanish</b> beriladi — uni tasavvur qiling yoki o\'zingiznikini yarating.',
    'Keyin aralash tartibda so\'raladi. Pi sonida esa raqamlar Major so\'zlariga bo\'lib beriladi.',
  ],
  diffs: { 1: '6 ta juftlik, variantlar bilan · Pi: 10 raqam', 2: '10 ta, javobni yozasiz · Pi: 20 raqam', 3: 'To\'liq to\'plam · Pi: 30 raqam' },
  tips: ['Faqat qiyin juftliklarga obraz yasang — osonlari o\'zi esda qoladi.', 'Bilimni do\'stingizga gapirib bering — eng yaxshi takror.', 'Tartib muhim bo\'lsa, juftliklarni saroy joylariga qo\'ying.'],
  introExtra: opts => opts.pack || opts.seedFixed ? '' : `<h4>To'plamni tanlang</h4><div class="text-pick">${PACKS.map((p, k) => `
      <label class="tp"><input type="radio" name="pk" value="${k}" ${k === 0 ? 'checked' : ''}><span class="tp-i">${p.icon}</span><span><b>${esc(p.title)}</b><small>${esc(p.desc)}${p.digits && S.piBest ? ` · rekord: ${S.piBest}` : ''}</small></span></label>`).join('')}</div>`,
  introState: st => { const r = $('input[name="pk"]:checked', st); return r ? +r.value : 0; },
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    let idx = null;
    if (opts.pack) idx = Math.max(0, PACKS.findIndex(p => p.id === opts.pack));
    else if (!opts.seedFixed) idx = opts.intro || 0;
    if (idx != null) seed = seed - (seed % PACKS.length) + idx;
    const pack = PACKS[seed % PACKS.length];
    const rng = makeRng(seed);
    if (pack.digits) { piRun(g, diff, seed, rng); return; }
    const n = Math.min(pack.items.length, [0, 6, 10, 99][diff]);
    const items = pack.items.slice(0, n).map(([k, v, e, hint]) => ({ k, v, e, hint }));
    learnAndRecall(g, { mode: 'packs', sub: pack.id, diff, seed, rng, items, q: pack.q, choices: diff === 1, title: `${pack.icon} ${pack.title}`, opts });
  },
};
function piRun(g, diff, seed, rng) {
  const n = [0, 10, 20, 30][diff];
  const digits = PI_DIGITS.slice(0, n);
  const segs = segmentDigits(digits, rng);
  const words = segs.filter(s => s.w).map(s => s.w.w);
  const storyTxt = words.slice(1).map((b, k) => fillTpl(rng.pick(LINKS).replace('{B}ga', dat(b)), { A: words[k], B: b })).join(' ');
  const t0 = Date.now();
  g.progress(15);
  g.meta('π Pi');
  const st = g.set(`<div class="phone">
    <div class="phone-num">3,${digits.replace(/(\d{5})(?=\d)/g, '$1 ')}</div>
    <p class="muted small">"3," dan keyingi ${n} ta raqam Major so'zlariga bo'lindi${S.piBest ? ` · sizning rekordingiz: <b>${S.piBest}</b>` : ''}:</p>
    ${segCards(segs)}
    ${diff < 3 ? `<div class="scene">💡 Hikoya: ${esc(storyTxt)}</div>` : `<div class="scene soft">🎨 So'zlarni saroy joylariga birma-bir qo'ying!</div>`}
    <div class="row end mt"><button class="btn primary lg" data-done>Yodladim ✓</button></div>
  </div>`);
  $('[data-done]', st).onclick = () => {
    g.progress(60);
    const s2 = g.set(`<div class="recall">
      <div class="recall-prompt"><div class="huge num">π</div><div class="recall-q">"3," dan keyingi ${n} ta raqamni yozing</div></div>
      <form class="answer" autocomplete="off"><input class="input xl mono" id="pi-input" inputmode="numeric" placeholder="14159…"><button class="btn primary">Tekshirish ↵</button></form>
    </div>`);
    const inp = $('input', s2);
    setTimeout(() => inp.focus(), 60);
    $('form', s2).onsubmit = e => {
      e.preventDefault();
      let got = inp.value.replace(/\D/g, '');
      if (got.startsWith('314')) got = got.slice(1);
      let score = 0, prefix = 0, broken = false;
      const cells = digits.split('').map((d, k) => {
        const ok = got[k] === d;
        if (ok) score++;
        if (ok && !broken) prefix++; else broken = true;
        return `<span class="pc ${ok ? 'ok' : 'bad'}">${d}</span>`;
      }).join('');
      if (prefix > (S.piBest || 0)) { S.piBest = prefix; saveState(); toast(`π Yangi rekord: ${prefix} ta raqam!`, 'gold'); }
      finishGame(g, {
        mode: 'packs', sub: 'pi', score, total: n, diff, seed, dur: Date.now() - t0,
        details: `<div class="phone-cmp">${cells}</div><p class="small muted">Boshidan xatosiz: <b>${prefix}</b> ta raqam</p>${segCards(segs)}`,
      });
    };
  };
}

/* ================= JUFT KARTALAR ================= */
Modes.match = {
  howto: [
    'Avval barcha kartalar bir necha soniya <b>ochiq</b> turadi — joylarini eslang.',
    'Keyin kartalar yopiladi. Ikkitadan ochib, juftini toping: <b>so\'z</b> va uning <b>rasmi</b>.',
    'Maslahat: kartalar to\'rini kichik "saroy" deb tasavvur qiling — har qatorga hikoya bog\'lang.',
  ],
  diffs: { 1: '6 juft, 6 soniya ko\'rish', 2: '8 juft, 7 soniya', 3: '10 juft, 8 soniya' },
  tips: ['Qatorlarni hikoya qilib eslang: "yuqori chapda olma mushukni urdi..."', 'Avval ishonchli juftlarni oching, keyin shubhalilarini.'],
  run(g, diff, seed, opts) {
    g._challenge = !!opts.challenge;
    const rng = makeRng(seed);
    const pairs = opts.pairs || [0, 6, 8, 10][diff];
    const peek = [0, 6, 7, 8][diff];
    const words = rng.sample(WORDS.filter(w => !w.w.includes(' ') && w.w.length <= 10), pairs);
    const cards = rng.shuffle(words.flatMap((w, id) => [{ id, kind: 'e', label: w.e }, { id, kind: 'w', label: w.w }]));
    const cols = pairs <= 6 ? 4 : pairs <= 8 ? 4 : 5;
    const t0 = Date.now();
    let open = [], found = 0, mistakes = 0, moves = 0, busy = true;
    g.progress(5);
    const st = g.set(`<div class="match">
      <div class="row between"><span class="small muted" data-info>👀 Eslab qoling: <b data-peek>${peek}</b> s</span><span class="small muted" data-moves></span></div>
      <div class="mgrid" style="--cols:${cols}">${cards.map((c, k) => `<button class="mcard up" data-k="${k}" aria-label="Karta ${k + 1}"><span class="mc-in"><span class="mc-back">?</span><span class="mc-front ${c.kind === 'e' ? 'emo' : 'wrd'}">${c.kind === 'e' ? c.label : esc(c.label)}</span></span></button>`).join('')}</div>
    </div>`);
    const btns = $$('.mcard', st);
    let left = peek;
    const iv = Timers.interval(() => {
      left--;
      const p = $('[data-peek]', st); if (p) p.textContent = left;
      if (left <= 0) {
        clearInterval(iv);
        btns.forEach(b => b.classList.remove('up'));
        Sound.play('flip');
        busy = false;
        $('[data-info]', st).innerHTML = '🃏 Juftlarni toping: so\'z + rasm';
        upd();
      }
    }, 1000);
    const upd = () => { $('[data-moves]', st).textContent = `Topildi: ${found}/${pairs} · Xato: ${mistakes}`; g.progress(10 + found / pairs * 85); };
    btns.forEach(b => b.onclick = () => {
      if (busy || b.classList.contains('up') || b.classList.contains('done')) return;
      b.classList.add('up'); Sound.play('click');
      open.push(b);
      if (open.length < 2) return;
      moves++;
      const [a, c] = open.map(x => cards[+x.dataset.k]);
      if (a.id === c.id && a.kind !== c.kind) {
        open.forEach(x => x.classList.add('done'));
        open = []; found++; Sound.play('ok'); upd();
        if (found === pairs) Timers.timeout(finish, 600);
      } else {
        mistakes++; busy = true; Sound.play('bad'); upd();
        Timers.timeout(() => { open.forEach(x => x.classList.remove('up')); open = []; busy = false; }, 850);
      }
    });
    const finish = () => {
      const free = Math.floor(pairs / 4);
      const score = Math.max(0, pairs - Math.max(0, mistakes - free));
      finishGame(g, {
        mode: 'match', score, total: pairs, diff, seed, dur: Date.now() - t0,
        details: `<p class="small">Urinishlar: <b>${moves}</b> · Xatolar: <b>${mistakes}</b> (${free} tasi kechiriladi)</p>
          <div class="pg small">${words.map(w => `<span class="pg-item ok"><span>${w.e}</span>${esc(w.w)}</span>`).join('')}</div>`,
      });
    };
  },
};
