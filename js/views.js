'use strict';
/* =========================================================
   MNEMONIKA — sahifalar: bosh sahifa, darslar, o'yinlar,
   saroy, statistika, yutuqlar, sozlamalar, kirish darsi
   ========================================================= */

const NAV = [
  { id: 'home', icon: '🏠', label: 'Bosh sahifa' },
  { id: 'campaign', icon: '🗺️', label: 'Sarguzasht' },
  { id: 'play', icon: '🎮', label: 'O\'yinlar' },
  { id: 'learn', icon: '📚', label: 'Darslar' },
  { id: 'library', icon: '📖', label: 'Kutubxona' },
  { id: 'palace', icon: '🏛️', label: 'Saroyim' },
  { id: 'stats', icon: '📊', label: 'Statistika' },
  { id: 'badges', icon: '🏅', label: 'Yutuqlar' },
  { id: 'settings', icon: '⚙️', label: 'Sozlamalar' },
];
const Views = {};
let currentView = 'home';

function go(view, arg) {
  Timers.clear();
  G = null;
  currentView = view;
  renderNav();
  const v = $('#view');
  v.className = 'view fade-in';
  v.innerHTML = '';
  (Views[view] || Views.home)(v, arg);
  window.scrollTo({ top: 0 });
}
function refreshIfHome() { if (currentView === 'home' && !G) go('home'); }

function renderNav() {
  const active = currentView === 'lesson' ? 'learn' : currentView;
  const html = NAV.map(n => `<button class="nav-item ${n.id === active ? 'on' : ''}" data-nav="${n.id}"><span class="ni">${n.icon}</span><span class="nl">${n.label}</span></button>`).join('');
  $('#side-nav').innerHTML = html;
  const main = ['home', 'campaign', 'play', 'learn'];
  const moreOn = !main.includes(active);
  $('#bottom-nav').innerHTML = NAV.filter(n => main.includes(n.id)).map(n => `<button class="bn-item ${n.id === active ? 'on' : ''}" data-nav="${n.id}"><span>${n.icon}</span><small>${n.label.split(' ')[0]}</small></button>`).join('')
    + `<button class="bn-item ${moreOn ? 'on' : ''}" data-more><span>☰</span><small>Ko'proq</small></button>`;
  $$('[data-nav]').forEach(b => b.onclick = () => { Sound.play('click'); go(b.dataset.nav); });
  $('[data-more]').onclick = () => {
    const m = modal(`<h3>☰ Bo'limlar</h3><div class="more-grid">${NAV.filter(n => !main.includes(n.id)).map(n => `<button class="more-item" data-to="${n.id}"><span>${n.icon}</span>${n.label}</button>`).join('')}</div>`);
    $$('[data-to]', m.el).forEach(b => b.onclick = () => { m.close(); go(b.dataset.to); });
  };
}

function renderTopbar(gained) {
  const li = levelInfo();
  $('#tb-level').innerHTML = `<span class="lv-badge">${li.lvl}</span><span class="lv-text"><b>${levelTitle(li.lvl)}</b><small>${li.rem} / ${li.need} XP</small></span>`;
  $('#tb-xpbar').style.width = (li.pct * 100).toFixed(1) + '%';
  const alive = streakAlive();
  $('#tb-streak').innerHTML = `<span class="${S.streak.last === dayKey() ? 'lit' : ''}">🔥</span><b>${alive ? S.streak.count : 0}</b>`;
  $('#tb-streak').title = S.streak.last === dayKey() ? 'Bugun mashq qildingiz!' : 'Seriyani saqlash uchun bugun o\'ynang';
  $('#tb-theme').textContent = document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙';
  $('#tb-sound').textContent = S.settings.sound ? '🔊' : '🔇';
  if (gained) {
    const f = document.createElement('span');
    f.className = 'xp-float'; f.textContent = `+${gained} XP`;
    $('#tb-level').appendChild(f);
    setTimeout(() => f.remove(), 1400);
  }
}

// ---------- yordamchi ----------
const modeCard = (k, small = false) => {
  const m = MODES[k], b = S.best[k];
  const locked = m.unlock && levelInfo().lvl < m.unlock;
  return `<button class="mode-card ${small ? 'small' : ''} ${locked ? 'locked' : ''}" data-mode="${k}" style="--mc:${m.color}">
    <span class="mc-icon">${locked ? '🔒' : m.icon}</span>
    <span class="mc-body"><b>${m.name}</b>${small ? '' : `<small>${m.desc}</small>`}
      <span class="mc-foot">${locked ? `${m.unlock}-darajadan ochiladi` : b ? `🏆 ${pct(b.acc)} · ${b.score}/${b.total}` : 'Yangi'}</span></span>
  </button>`;
};
const bindModes = root => $$('[data-mode]', root).forEach(b => b.onclick = () => { Sound.play('click'); startMode(b.dataset.mode); });
function bar(p, color) { return `<div class="bar"><i style="width:${Math.round(Math.max(0, Math.min(1, p)) * 100)}%;${color ? `background:${color}` : ''}"></i></div>`; }

/* ================= BOSH SAHIFA ================= */
Views.home = v => {
  ensureQuests();
  const li = levelInfo();
  const due = dueDelayed();
  const nxt = nextDelayed();
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Xayrli tun' : hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech';
  const tip = TIPS[hashStr(dayKey()) % TIPS.length];
  const playedToday = S.streak.last === dayKey();
  const total = S.history.length;
  const d1 = delayedAvg('1d');
  // tavsiya: hali o'ynalmagan yoki eng zaif rejim
  const playable = Object.keys(MODES).filter(k => !(MODES[k].unlock && li.lvl < MODES[k].unlock));
  const untried = playable.find(k => !S.history.some(h => h.mode === k));
  const weakest = playable.map(k => ({ k, a: avgAcc(S.history.filter(h => h.mode === k).slice(-5)) })).filter(x => x.a != null).sort((a, b) => a.a - b.a)[0];
  const rec = !Object.keys(S.lessons).length && !total ? null : untried || (weakest && weakest.k) || 'palace';
  const recWhy = untried ? 'Bu usulni hali sinab ko\'rmadingiz' : weakest ? `Oxirgi natijalar: ${pct(weakest.a)} — mustahkamlaymiz` : '';

  v.innerHTML = `
  <section class="hero">
    <div class="hero-text">
      <div class="eyebrow">${hello}${S.name ? ', ' + esc(S.name) : ''}! 👋</div>
      <h1>Xotirangizni <span class="grad">super kuchga</span> aylantiring</h1>
      <p class="muted">💡 Kun maslahati: ${esc(tip)}</p>
      <div class="row wrap mt">
        ${!total ? `<button class="btn primary lg" data-first>🗺️ Sarguzashtni boshlash</button><button class="btn ghost lg" data-go="learn">📚 Darslar</button>`
          : `<button class="btn primary lg" data-mode="${rec}">▶ ${MODES[rec].icon} ${MODES[rec].name}</button><span class="small muted rec-why">${recWhy}</span>`}
      </div>
    </div>
    <div class="hero-art" aria-hidden="true"><div class="brain">🧠</div><span class="orb o1">🏛️</span><span class="orb o2">🔢</span><span class="orb o3">🔗</span><span class="orb o4">🙂</span></div>
  </section>

  ${installPrompt && !isStandalone() ? `<div class="notice slim install-bar"><span>📲 Mnemonikani telefoningizga <b>ilova</b> qilib o'rnating — internetsiz ham ishlaydi.</span><button class="btn primary sm" data-install>O'rnatish</button></div>` : ''}

  ${due.length ? `<section class="card due-card">
    <div class="card-h"><h3>⏰ Kechikkan eslash vaqti keldi!</h3><span class="pill warn">${due.length} ta</span></div>
    <p class="small muted">Ilgari yodlaganlaringizni hozir eslash — ularni uzoq xotiraga o'tkazadi.</p>
    <div class="due-list">${due.map(({ s, st }) => `<button class="due-item" data-delayed="${s.id}" data-stage="${st.k}">
      <span class="di-icon">${MODES[s.mode]?.icon || '🧠'}</span><span><b>${esc(s.title)}</b><small>${st.label} oraliq · ${fmtAgo(Date.now() - s.created)} oldin</small></span><span class="go">Eslash →</span></button>`).join('')}</div>
  </section>` : nxt ? `<div class="notice slim">⏳ Keyingi kechikkan eslash: <b>${fmtAgo(nxt.at - Date.now())}</b>dan keyin (${esc(nxt.s.title)})</div>` : ''}

  <div class="grid two">
    <section class="card map-card">
      <div class="card-h"><h3>🗺️ Sarguzasht</h3><span class="pill">★ ${totalStars()}/${LEVELS.length * 3}</span></div>
      ${(() => { const nl = LEVELS.find(l => !S.campaign[l.id]) || LEVELS[LEVELS.length - 1]; const ch = CHAPTERS[nl.ch - 1]; return `
        <div class="next-level" style="--cc:${ch.color}"><span class="nl-icon">${nl.boss ? '👑' : MODES[nl.mode].icon}</span>
          <div><small class="muted">${ch.icon} ${ch.name} · ${nl.n}-bosqich</small><b>${esc(nl.t)}</b></div>
          <button class="btn primary" data-level="${nl.id}">${S.campaign[nl.id] ? 'Qayta' : 'O\'ynash'} ▶</button></div>
        ${bar(Object.keys(S.campaign).length / LEVELS.length)}<p class="small muted">${Object.keys(S.campaign).length}/${LEVELS.length} bosqich o'tildi · <a href="#" data-go="campaign">Xaritani ochish →</a></p>`; })()}
    </section>
    <section class="card daily-card">
      ${(() => { const p = dailyPlan(); const m = MODES[p.mode]; const d = S.daily[dayKey()]; return `
        <div class="card-h"><h3>📅 Kunlik chellenj</h3>${d ? `<span class="pill ok">✓ ${d.score}/${d.total}</span>` : '<span class="pill warn">Yangi</span>'}</div>
        <div class="next-level" style="--cc:${m.color}"><span class="nl-icon">${m.icon}</span><div><small class="muted">Bugungi topshiriq · hamma uchun bir xil</small><b>${m.name}${p.sub === 'phone' ? ' · telefon' : ''}</b></div>
          <button class="btn ${d ? 'ghost' : 'primary'}" data-daily>${d ? 'Yaxshilash' : 'Boshlash'} ▶</button></div>
        <p class="small muted">${d ? 'Natijangiz saqlandi. Yana urinib, rekordni yangilashingiz mumkin.' : 'Har kuni yangi topshiriq. Do\'stlaringiz bilan natijani solishtiring!'} ${Object.keys(S.daily).length ? `Jami ${Object.keys(S.daily).length} kun.` : ''}</p>`; })()}
    </section>
  </div>

  ${mascotSay(esc(RND.pick(MASCOT.hello)) + `<br><small>📖 <b>Bilasizmi?</b> ${esc(FACTS[hashStr('f' + dayKey()) % FACTS.length].p)}</small>`)}

  <div class="grid two">
    <section class="card">
      <div class="card-h"><h3>🎯 Kunlik vazifalar</h3><span class="pill">${S.quests.list.filter(q => q.done).length}/3</span></div>
      <div class="quests">${S.quests.list.map(q => { const d = QUEST_POOL.find(x => x.id === q.id); if (!d) return ''; return `
        <div class="quest ${q.done ? 'done' : ''}"><span class="q-icon">${q.done ? '✅' : d.icon}</span>
          <div class="q-body"><span>${esc(d.text)}</span>${bar(q.prog / d.goal)}<small>${q.prog}/${d.goal} · +30 XP</small></div></div>`; }).join('')}</div>
      <p class="small muted mt">${S.quests.bonus ? '🏅 Bugungi bonus olindi!' : 'Hammasini bajarsangiz +50 XP bonus.'}</p>
    </section>
    <section class="card">
      <div class="card-h"><h3>📈 Sizning yo'lingiz</h3></div>
      <div class="lvl-big"><div class="ring sm" style="--p:${li.pct * 100}"><div><b>${li.lvl}</b><small>daraja</small></div></div>
        <div><b>${levelTitle(li.lvl)}</b><p class="small muted">Keyingi darajagacha ${li.need - li.rem} XP</p></div></div>
      <div class="mini-stats">
        <div><b>${streakAlive() ? S.streak.count : 0}</b><small>🔥 kunlik seriya</small></div>
        <div><b>${total}</b><small>🎮 o'yinlar</small></div>
        <div><b>${d1 == null ? '—' : pct(d1)}</b><small>⏳ 1 kundan keyin</small></div>
      </div>
      <div class="week-dots">${weekDots()}</div>
      <p class="small muted">${playedToday ? '✅ Bugun mashq qildingiz — seriya saqlandi!' : '⚠️ Seriyani saqlash uchun bugun kamida 1 ta o\'yin o\'ynang.'}</p>
    </section>
  </div>

  <section>
    <div class="sec-h"><h3>🎮 Mashq rejimlari</h3><button class="btn link" data-go="play">Hammasi →</button></div>
    <div class="mode-grid">${Object.keys(MODES).map(k => modeCard(k, true)).join('')}</div>
  </section>

  ${!S.palace.custom ? `<section class="card cta">
    <div><h3>🏗️ O'z xotira saroyingizni quring</h3><p class="muted small">O'zingiz tanigan joylar eng yaxshi ishlaydi. Uyingiz yoki ko'changizdagi 10 ta joyni kiriting — natijangiz sezilarli oshadi.</p></div>
    <button class="btn primary" data-go="palace">Saroy qurish →</button></section>` : ''}
  `;
  bindModes(v);
  $$('[data-go]', v).forEach(b => b.onclick = () => go(b.dataset.go));
  const f = $('[data-first]', v); if (f) f.onclick = () => startLevel(1);
  $$('[data-level]', v).forEach(b => b.onclick = () => startLevel(+b.dataset.level));
  $$('[data-daily]', v).forEach(b => b.onclick = startDaily);
  $$('[data-install]', v).forEach(b => b.onclick = doInstall);
  $$('[data-delayed]', v).forEach(b => b.onclick = () => startDelayed(b.dataset.delayed, b.dataset.stage));
};
function weekDots() {
  const t = dayKey();
  let out = '';
  for (let k = 6; k >= 0; k--) {
    const key = dayShift(t, -k);
    const [y, m, d] = key.split('-').map(Number);
    const wd = WEEKDAYS[new Date(y, m - 1, d).getDay()];
    const g = S.days[key]?.games || 0;
    out += `<div class="wd ${g ? 'on' : ''} ${k === 0 ? 'today' : ''}"><i>${g ? '🔥' : ''}</i><small>${wd}</small></div>`;
  }
  return out;
}
const avgAcc = arr => arr.length ? arr.reduce((a, b) => a + b.acc, 0) / arr.length : null;

/* ================= SARGUZASHT XARITASI ================= */
Views.campaign = v => {
  const stars = totalStars();
  const nextId = (LEVELS.find(l => !S.campaign[l.id] && levelUnlocked(l.id)) || {}).id;
  v.innerHTML = `
    <div class="page-h map-h">
      <div><h1>🗺️ Xotira sarguzashti</h1><p class="muted">6 bob, ${LEVELS.length} bosqich. Har bosqichda 3 tagacha yulduz yig'ing — keyingi bosqich 1 yulduz bilan ochiladi.</p></div>
      <div class="star-total"><b>★ ${stars}</b><small>/ ${LEVELS.length * 3}</small></div>
    </div>
    ${CHAPTERS.map(ch => {
      const lv = LEVELS.filter(l => l.ch === ch.id);
      const chStars = lv.reduce((a, l) => a + (S.campaign[l.id] || 0), 0);
      const open = levelUnlocked(lv[0].id);
      return `<section class="chapter ${open ? '' : 'locked'}" style="--cc:${ch.color}">
        <div class="ch-head">
          <span class="ch-icon">${open ? ch.icon : '🔒'}</span>
          <div><small>${ch.id}-bob</small><h2>${ch.name}</h2><p>${ch.story}</p></div>
          <span class="ch-stars">★ ${chStars}/18</span>
        </div>
        <div class="trail">${lv.map(l => {
          const s = S.campaign[l.id] || 0, un = levelUnlocked(l.id);
          return `<button class="node ${un ? '' : 'lock'} ${l.boss ? 'boss' : ''} ${l.id === nextId ? 'cur' : ''} ${s ? 'done' : ''}" data-level="${l.id}" ${un ? '' : 'aria-disabled="true"'}>
            <span class="node-c">${un ? (l.boss ? '👑' : MODES[l.mode].icon) : '🔒'}<i>${l.n}</i></span>
            <span class="node-t">${esc(l.t)}</span>
            <span class="node-s">${un ? `<b>${'★'.repeat(s)}</b>${'☆'.repeat(3 - s)}` : DIFF_NAMES[l.diff]}</span>
          </button>`;
        }).join('')}</div>
      </section>`;
    }).join('')}`;
  $$('[data-level]', v).forEach(b => b.onclick = () => startLevel(+b.dataset.level));
  const cur = $('.node.cur', v);
  if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
};

/* ================= KUTUBXONA ================= */
Views.library = v => {
  v.innerHTML = `
    <div class="page-h"><h1>📖 Xotira kutubxonasi</h1><p class="muted">Xotira ilmi, tarix va qiziqarli faktlar. Har bir fakt — mnemonika nega ishlashining bir sababi.</p></div>
    <div class="tabs" role="tablist">
      <button class="tab on" data-tab="facts">💡 Bilasizmi? (${FACTS.length})</button>
      <button class="tab" data-tab="gloss">📘 Atamalar (${GLOSSARY.length})</button>
      <button class="tab" data-tab="tables">📋 Jadvallar</button>
    </div>
    <div data-pane="facts" class="fact-grid">${FACTS.map(f => `<article class="fact"><span class="f-i">${f.i}</span><h3>${esc(f.t)}</h3><p>${esc(f.p)}</p></article>`).join('')}</div>
    <div data-pane="gloss" hidden><dl class="gloss">${GLOSSARY.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></div>
    <div data-pane="tables" hidden>
      <section class="card"><h3>🔢 Raqam-shakl tizimi</h3>${shapesTable()}</section>
      <section class="card"><h3>📞 Major tizimi</h3>${majorTable()}
        <h4>So'z yasash misollari</h4><div class="chips">${['non', 'kitob', 'pul', 'mol', 'lola', 'rasm', 'tosh', 'muz', 'bobo', 'shina'].map(w => `<span class="chip">${majorHtml(w)} = <b>${majorCode(w)}</b></span>`).join('')}</div></section>
      <section class="card"><h3>🌐 Kalit so'z misollari</h3><div class="eng-list">${ENGLISH.slice(0, 12).map(w => `<div class="eng"><span>${w.e}</span><b>${esc(w.k)}</b><small>[${esc(w.say)}] — ${esc(w.v)}</small><em>${esc(w.hint)}</em></div>`).join('')}</div></section>
    </div>`;
  $$('[data-tab]', v).forEach(b => b.onclick = () => {
    $$('[data-tab]', v).forEach(x => x.classList.toggle('on', x === b));
    $$('[data-pane]', v).forEach(p => { p.hidden = p.dataset.pane !== b.dataset.tab; });
    Sound.play('click');
  });
};

/* ================= DARSLAR ================= */
Views.learn = v => {
  const done = LESSONS.filter(l => S.lessons[l.id]).length;
  v.innerHTML = `
    <div class="page-h"><h1>📚 Mnemonika akademiyasi</h1><p class="muted">Har bir dars 2–5 daqiqa. O'qing → savolga javob bering → darhol mashq qiling.</p>
      <div class="prog-line">${bar(done / LESSONS.length)}<small>${done}/${LESSONS.length} dars tugatildi</small></div></div>
    <div class="lesson-grid">${LESSONS.map((l, k) => `
      <button class="lesson-card ${S.lessons[l.id] ? 'done' : ''}" data-lesson="${l.id}">
        <span class="lc-num">${k + 1}</span><span class="lc-icon">${l.icon}</span>
        <b>${esc(l.title)}</b><small>${esc(l.intro)}</small>
        <span class="lc-foot">${S.lessons[l.id] ? '✅ Tugatilgan' : `⏱ ${l.time} · +20 XP`}</span>
      </button>`).join('')}</div>
    <section class="card mt"><h3>🔁 Kirish darsi</h3><p class="small muted">"Obraz qanday yorqin bo'ladi?" — 2 daqiqalik interaktiv yo'riqnoma.</p><button class="btn ghost" data-onb>Qayta ko'rish</button></section>`;
  $$('[data-lesson]', v).forEach(b => b.onclick = () => go('lesson', b.dataset.lesson));
  $('[data-onb]', v).onclick = () => onboarding(true);
};

Views.lesson = (v, id) => {
  const l = LESSONS.find(x => x.id === id) || LESSONS[0];
  const idx = LESSONS.indexOf(l);
  const nextL = LESSONS[idx + 1];
  const sec = s => {
    let h = `<h3>${s.h}</h3>`;
    if (s.p) h += `<p>${s.p}</p>`;
    if (s.list) h += `<ul class="nice">${s.list.map(x => `<li>${x}</li>`).join('')}</ul>`;
    if (s.steps) h += `<ol class="steps">${s.steps.map(x => `<li>${x}</li>`).join('')}</ol>`;
    if (s.ex) h += `<div class="example">${esc(s.ex).replace(/\n/g, '<br>')}</div>`;
    if (s.table === 'shapes') h += shapesTable();
    if (s.table === 'major') h += majorTable();
    if (s.curve) h += forgettingCurve();
    return `<section class="lsec">${h}</section>`;
  };
  v.innerHTML = `
    <button class="btn link" data-back>← Darslar</button>
    <article class="lesson">
      <div class="lesson-hero"><span class="lh-icon">${l.icon}</span><div><small class="muted">${idx + 1}-dars · ${l.time}</small><h1>${esc(l.title)}</h1><p class="muted">${esc(l.intro)}</p></div></div>
      ${l.sections.map(sec).join('')}
      <section class="lsec quiz" data-quiz>
        <h3>🧩 Tekshiruv savoli</h3><p><b>${esc(l.quiz.q)}</b></p>
        <div class="choices col">${l.quiz.opts.map((o, k) => `<button class="choice" data-k="${k}">${esc(o)}</button>`).join('')}</div>
        <div data-qfb></div>
      </section>
      <div class="row between wrap mt">
        ${l.mode ? `<button class="btn primary lg" data-practice>🎮 Darhol mashq qilish: ${MODES[l.mode].name}</button>` : '<span></span>'}
        ${nextL ? `<button class="btn ghost" data-next>Keyingi dars: ${nextL.icon} ${esc(nextL.title)} →</button>` : ''}
      </div>
    </article>`;
  $('[data-back]', v).onclick = () => go('learn');
  const p = $('[data-practice]', v); if (p) p.onclick = () => startMode(l.mode, { diff: 1 });
  const n = $('[data-next]', v); if (n) n.onclick = () => go('lesson', nextL.id);
  $$('[data-quiz] .choice', v).forEach(b => b.onclick = () => {
    const k = +b.dataset.k;
    const fb = $('[data-qfb]', v);
    if (k === l.quiz.a) {
      $$('[data-quiz] .choice', v).forEach(x => x.disabled = true);
      b.classList.add('ok');
      Sound.play('ok');
      const first = !S.lessons[l.id];
      fb.innerHTML = `<div class="fb ok">✅ To'g'ri! ${esc(l.quiz.why)} ${first ? '<span class="xp-tag">+20 XP</span>' : ''}</div>`;
      if (first) { S.lessons[l.id] = Date.now(); saveState(); questEvent('lesson'); addXP(20); }
    } else {
      b.classList.add('bad'); b.disabled = true;
      Sound.play('bad');
      fb.innerHTML = `<div class="fb bad">Yana o'ylab ko'ring 🙂</div>`;
    }
  });
};
function forgettingCurve() {
  // takrorsiz va takrorli unutish egri chiziqlari (sxematik)
  const W = 320, H = 150, pad = 26;
  const x = t => pad + t / 7 * (W - pad - 8), y = r => 10 + (1 - r) * (H - 36);
  let a = '', b = '';
  for (let t = 0; t <= 7; t += 0.1) a += `${t ? 'L' : 'M'}${x(t).toFixed(1)} ${y(Math.exp(-t / 1.2) * .8 + .2 * Math.exp(-t / 20)).toFixed(1)} `;
  const reviews = [0, 0.007, 1, 3];
  let strength = 1.2;
  for (let t = 0; t <= 7; t += 0.05) {
    const last = Math.max(...reviews.filter(r => r <= t));
    const k = reviews.indexOf(last);
    strength = 1.2 * Math.pow(3.2, k);
    b += `${t ? 'L' : 'M'}${x(t).toFixed(1)} ${y(Math.exp(-(t - last) / strength) * .85 + .15).toFixed(1)} `;
  }
  return `<figure class="curve"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Unutish egri chizig'i">
    <line x1="${pad}" y1="${H - 26}" x2="${W - 6}" y2="${H - 26}" class="ax"/><line x1="${pad}" y1="8" x2="${pad}" y2="${H - 26}" class="ax"/>
    <path d="${a}" class="c-bad"/><path d="${b}" class="c-good"/>
    ${[1, 3].map(t => `<circle cx="${x(t)}" cy="${y(1)}" r="3.5" class="dot"/>`).join('')}
    <text x="${pad}" y="${H - 10}" class="tx">bugun</text><text x="${x(1) - 8}" y="${H - 10}" class="tx">1 kun</text><text x="${x(3) - 8}" y="${H - 10}" class="tx">3 kun</text><text x="${x(7) - 22}" y="${H - 10}" class="tx">1 hafta</text>
  </svg><figcaption><span class="lg good">━ takrorlash bilan</span> <span class="lg bad">━ takrorlashsiz</span></figcaption></figure>`;
}

/* ================= O'YINLAR ================= */
Views.play = v => {
  v.innerHTML = `
    <div class="page-h"><h1>🎮 O'yin rejimlari</h1><p class="muted">Har bir rejim alohida usulni o'rgatadi. Qiyinlik darajangizga qarab avtomatik tavsiya qilinadi.</p></div>
    <div class="mode-grid big">${Object.keys(MODES).map(k => modeCard(k)).join('')}</div>
    <div class="grid two mt">
      <section class="card">
        <h3>📅 Kunlik chellenj</h3>
        <p class="small muted">Har kuni yangi topshiriq — bugun: <b>${MODES[dailyPlan().mode].icon} ${MODES[dailyPlan().mode].name}</b>. ${S.daily[dayKey()] ? `Natijangiz: <b>${S.daily[dayKey()].score}/${S.daily[dayKey()].total}</b>` : 'Hali o\'ynalmagan.'}</p>
        <button class="btn primary" data-daily>Boshlash ▶</button>
      </section>
      <section class="card">
        <h3>🗺️ Sarguzasht</h3>
        <p class="small muted">${LEVELS.length} bosqichli sayohat: oson boshlanib, chempionlar cho'qqisigacha. Yig'ilgan yulduzlar: <b>★ ${totalStars()}</b></p>
        <button class="btn ghost" data-go="campaign">Xaritani ochish →</button>
      </section>
      <section class="card">
        <h3>🤜 Do'st bilan musobaqa</h3>
        <p class="small muted">Do'stingiz yuborgan topshiriq kodini kiriting — aynan bir xil so'zlar/raqamlar bilan o'ynaysiz, keyin natijalarni solishtirasiz.</p>
        <form class="row" data-ch><input class="input mono" placeholder="Masalan: P2-48213"><button class="btn primary">Qabul qilish</button></form>
      </section>
      <section class="card">
        <h3>🎯 Xatolar mashqi</h3>
        <p class="small muted">Eng ko'p adashgan raqam, joy va ismlaringiz uchun maxsus mashqlar.</p>
        <div class="row wrap"><button class="btn ghost" data-drill="digits">🔢 Raqamlar</button><button class="btn ghost" data-drill="loci">🏛️ Joylar</button><button class="btn ghost" data-drill="names">🙂 Ismlar</button></div>
      </section>
    </div>`;
  bindModes(v);
  $('[data-ch]', v).onsubmit = e => {
    e.preventDefault();
    const c = parseChallenge($('input', e.target).value);
    if (!c) { toast('❌ Kod noto\'g\'ri. Masalan: P2-48213', 'warn'); return; }
    const g = gameShell(c.mode);
    showIntro(g, c.mode, c);
  };
  $$('[data-drill]', v).forEach(b => b.onclick = () => startDrill(b.dataset.drill));
  $('[data-daily]', v).onclick = startDaily;
  $$('[data-go]', v).forEach(b => b.onclick = () => go(b.dataset.go));
};

/* ================= SAROYIM ================= */
Views.palace = v => {
  const P = S.palace;
  let draft = P.loci.slice();
  const render = () => {
    v.innerHTML = `
      <div class="page-h"><h1>🏛️ Xotira saroyim</h1><p class="muted">Saroy — siz yaxshi biladigan joydagi tartiblangan "javonlar". Har bir joyga bitta obraz qo'yiladi.</p></div>
      <div class="grid two">
        <section class="card">
          <div class="card-h"><h3>${P.custom ? '✨' : '🏠'} ${esc(P.name)}</h3>${P.custom ? '<span class="pill ok">O\'zingizniki</span>' : '<span class="pill">Tayyor shablon</span>'}</div>
          <div class="path">${P.loci.map((l, k) => `<div class="path-step" style="animation-delay:${k * 50}ms"><i>${k + 1}</i><span>${esc(l)}</span></div>`).join('')}</div>
          <div class="row wrap mt"><button class="btn primary" data-walk>🚶 Yo'lni yodlash testi</button><button class="btn ghost" data-play>🎮 Saroyda o'ynash</button></div>
        </section>
        <section class="card">
          <h3>🏗️ O'z saroyingizni yarating</h3>
          <ol class="small tips">
            <li>Uyingiz eshigidan boshlang va <b>bir yo'nalishda</b> (masalan, soat mili bo'yicha) yuring.</li>
            <li>Har bir joy <b>boshqacha</b> bo'lsin: ikki xil stul emas, stul va deraza.</li>
            <li>Kichik emas, <b>ko'zga tashlanadigan</b> narsalarni tanlang: divan, muzlatgich, vanna.</li>
          </ol>
          <label class="lbl">Saroy nomi</label>
          <input class="input" data-pname value="${esc(P.custom ? P.name : 'Mening saroyim')}" maxlength="40">
          <label class="lbl">Joylar (5–15 ta, tartib bilan)</label>
          <div class="loci-edit">${draft.map((l, k) => `<div class="le"><i>${k + 1}</i><input class="input" data-loc="${k}" value="${esc(l)}" maxlength="40" placeholder="${k + 1}-joy"><button class="btn icon ghost" data-del="${k}" aria-label="O'chirish" ${draft.length <= 5 ? 'disabled' : ''}>✕</button></div>`).join('')}</div>
          <div class="row between wrap mt">
            <button class="btn ghost sm" data-add ${draft.length >= 15 ? 'disabled' : ''}>＋ Joy qo'shish</button>
            <button class="btn primary" data-save>💾 Saroyni saqlash</button>
          </div>
          <h4 class="mt">Yoki tayyor shablonni tanlang:</h4>
          <div class="presets">${PALACE_PRESETS.map(p => `<button class="preset ${!P.custom && P.preset === p.id ? 'on' : ''}" data-preset="${p.id}"><span>${p.icon}</span>${esc(p.name)}</button>`).join('')}</div>
        </section>
      </div>`;
    $$('[data-loc]', v).forEach(i => i.oninput = () => { draft[+i.dataset.loc] = i.value; });
    $$('[data-del]', v).forEach(b => b.onclick = () => { draft.splice(+b.dataset.del, 1); render(); });
    $('[data-add]', v).onclick = () => { draft.push(''); render(); const ins = $$('[data-loc]', v); ins[ins.length - 1].focus(); };
    $('[data-save]', v).onclick = () => {
      const clean = draft.map(x => x.trim()).filter(Boolean);
      if (clean.length < 5) { toast('Kamida 5 ta joy kiriting', 'warn'); return; }
      const dup = clean.find((x, k) => clean.findIndex(y => y.toLowerCase() === x.toLowerCase()) !== k);
      if (dup) { toast(`"${esc(dup)}" ikki marta yozilgan — har bir joy boshqacha bo'lsin`, 'warn'); return; }
      S.palace = { preset: 'custom', name: $('[data-pname]', v).value.trim() || 'Mening saroyim', loci: clean, custom: true };
      saveState(); checkBadges(); Sound.play('win');
      toast('🏛️ Saroyingiz saqlandi! Endi o\'yinlar shu joylardan foydalanadi.', 'ok');
      go('palace');
    };
    $$('[data-preset]', v).forEach(b => b.onclick = () => {
      const p = PALACE_PRESETS.find(x => x.id === b.dataset.preset);
      S.palace = { preset: p.id, name: p.name, loci: p.loci.slice(), custom: false };
      saveState(); Sound.play('click'); go('palace');
    });
    $('[data-walk]', v).onclick = walkTest;
    $('[data-play]', v).onclick = () => startMode('palace');
  };
  render();
};
function walkTest() {
  const g = gameShell('palace', 'Saroy yo\'lini yodlash', 'palace');
  const L = S.palace.loci;
  transition(g, '🚶', 'Yo\'lingizni bilasizmi?', 'Saroydagi joylar tartibini mustahkam bilish — muvaffaqiyat kaliti. Har bir raqamdagi joyni yozing.', 'Boshlash →', () => {
    recallSeq(g, L.map((l, k) => ({ html: `<div class="huge num">${k + 1}</div><div class="recall-q">${k ? `"${esc(L[k - 1])}"dan keyin qaysi joy?` : 'Birinchi joy qaysi?'}</div>`, answer: l })), {
      from: 0,
      onDone: res => {
        const sc = res.filter(r => r.ok).length;
        addXP(sc === L.length ? 15 : 5);
        g.progress(100);
        const st = g.set(`<div class="result"><div class="ring" style="--p:${sc / L.length * 100}"><div><b>${sc}/${L.length}</b><small>joy</small></div></div>
          <h2>${sc === L.length ? 'Yo\'lni a\'lo bilasiz! 🏛️' : 'Yo\'lni yana bir bor takrorlang'}</h2>
          <p class="muted">${sc === L.length ? 'Endi saroy har qanday ma\'lumotni joylashga tayyor.' : 'Joylarni xayolan 2–3 marta aylanib chiqing.'}</p>
          <div class="row center mt"><button class="btn ghost" data-b>← Saroyim</button><button class="btn primary" data-p>🎮 O'ynash</button></div></div>`);
        $('[data-b]', st).onclick = () => go('palace');
        $('[data-p]', st).onclick = () => startMode('palace');
      },
    });
  });
}

/* ================= STATISTIKA ================= */
Views.stats = v => {
  const H = S.history.filter(h => h.mode !== 'drill');
  const t = dayKey();
  const days = Array.from({ length: 7 }, (_, k) => dayShift(t, k - 6));
  const maxG = Math.max(1, ...days.map(d => S.days[d]?.games || 0));
  const weekStart = new Date(dayShift(t, -6).replace(/-/g, '/')).getTime();
  const weekH = H.filter(h => h.t >= weekStart);
  const perMode = Object.keys(MODES).map(k => {
    const all = H.filter(h => h.mode === k), wk = weekH.filter(h => h.mode === k);
    return { k, n: all.length, a: avgAcc(all), w: avgAcc(wk), wn: wk.length };
  });
  const bestMode = perMode.filter(x => x.wn >= 1).sort((a, b) => b.w - a.w)[0];
  const first5 = avgAcc(H.slice(0, 5)), last5 = avgAcc(H.slice(-5));
  const d10 = delayedAvg('10m'), d1 = delayedAvg('1d'), d3 = delayedAvg('3d');
  const digitErr = S.errors.digits || {};
  const maxDE = Math.max(1, ...Object.values(digitErr));
  const weakLoci = topErrors('loci', 5), weakNames = topErrors('names', 5), weakWords = topErrors('words', 5);
  const weakMajor = topErrors('major', 5);

  v.innerHTML = `
    <div class="page-h"><h1>📊 Statistika</h1><p class="muted">Qaysi usul sizga yaxshiroq ishlayapti va qayerda o'sish kerak.</p></div>
    <div class="tiles">
      <div class="tile"><b>${H.length}</b><small>Jami o'yinlar</small></div>
      <div class="tile"><b>${avgAcc(H) == null ? '—' : pct(avgAcc(H))}</b><small>O'rtacha aniqlik</small></div>
      <div class="tile"><b>${S.streak.best}</b><small>Eng uzun seriya</small></div>
      <div class="tile"><b>${S.xp}</b><small>Jami XP</small></div>
    </div>

    <div class="grid two">
      <section class="card">
        <h3>📅 Oxirgi 7 kun</h3>
        <div class="chart">${days.map(d => { const r = S.days[d] || { games: 0, xp: 0 }; const [y, m, dd] = d.split('-').map(Number); return `
          <div class="col ${d === t ? 'today' : ''}" title="${r.games} o'yin, ${r.xp} XP"><span class="cv">${r.games || ''}</span><i style="height:${r.games / maxG * 100}%"></i><small>${WEEKDAYS[new Date(y, m - 1, dd).getDay()]}</small></div>`; }).join('')}</div>
        <p class="small muted">Haftada: <b>${weekH.length}</b> o'yin · <b>${days.reduce((a, d) => a + (S.days[d]?.xp || 0), 0)}</b> XP</p>
      </section>
      <section class="card">
        <h3>🧪 Usullar samaradorligi</h3>
        ${bestMode ? `<div class="notice slim">🏆 Bu hafta sizga eng yaxshi ishlagan usul: <b>${MODES[bestMode.k].icon} ${MODES[bestMode.k].name}</b> (${pct(bestMode.w)})</div>` : '<p class="small muted">Bu hafta hali o\'yin yo\'q.</p>'}
        <div class="mode-bars">${perMode.map(x => `<div class="mb"><span>${MODES[x.k].icon} ${MODES[x.k].name}</span>${bar(x.a || 0, MODES[x.k].color)}<small>${x.a == null ? '—' : pct(x.a)} · ${x.n} o'yin</small></div>`).join('')}</div>
      </section>
    </div>

    <section class="card">
      <h3>🎯 Muvaffaqiyat o'lchovlari</h3>
      <div class="metrics">
        <div class="metric"><span class="m-icon">🔥</span><b>${Math.min(7, streakAlive() ? S.streak.count : 0)}/7</b><small>7 kun ketma-ket qaytish</small>${bar(Math.min(7, streakAlive() ? S.streak.count : 0) / 7, '#f97316')}</div>
        <div class="metric"><span class="m-icon">📈</span><b>${first5 == null ? '—' : `${pct(first5)} → ${pct(last5)}`}</b><small>Daraja o'sishi bilan natija (ilk 5 vs oxirgi 5)</small>${last5 != null && first5 != null ? `<span class="trend ${last5 >= first5 ? 'up' : 'down'}">${last5 >= first5 ? '▲ saqlanmoqda' : '▼ pasaygan'}</span>` : ''}</div>
        <div class="metric"><span class="m-icon">⏳</span><b>${d1 == null ? '—' : pct(d1)}</b><small>1 kundan keyin esda qolgan</small>${bar(d1 || 0, '#10b981')}</div>
      </div>
      <h4 class="mt">Kechikkan eslash — xotirangiz egri chizig'i</h4>
      <div class="delay-bars">${[['Darhol', avgAcc(H.filter(h => ['palace', 'story', 'names', 'text'].includes(h.mode)))], ['10 daqiqa', d10], ['1 kun', d1], ['3 kun', d3]].map(([l, a]) => `
        <div class="dbc"><i style="height:${Math.round((a || 0) * 100)}%"></i><b>${a == null ? '—' : pct(a)}</b><small>${l}</small></div>`).join('')}</div>
    </section>

    <section class="card">
      <h3>🔍 Xatolar tahlili</h3>
      <div class="grid two">
        <div>
          <h4>🔢 Raqamlar (shakl tizimi)</h4>
          <div class="heat">${SHAPES.map(s => { const e = digitErr[s.d] || 0; return `<div class="hc" style="--h:${e / maxDE}" title="${e} xato"><b>${s.d}</b><span>${s.e}</span><small>${e}</small></div>`; }).join('')}</div>
          <button class="btn ghost sm mt" data-drill="digits" ${Object.keys(digitErr).length ? '' : 'disabled'}>🎯 Zaif raqamlar mashqi</button>
        </div>
        <div>
          <h4>🏛️ Eng ko'p adashilgan joylar</h4>
          ${weakLoci.length ? `<ul class="weak">${weakLoci.map(([l, c]) => `<li><span>📍 ${esc(l)}</span><b>${c}</b></li>`).join('')}</ul>` : '<p class="small muted">Hozircha xato yo\'q 👏</p>'}
          <button class="btn ghost sm mt" data-drill="loci" ${weakLoci.length ? '' : 'disabled'}>🎯 Zaif joylar mashqi</button>
        </div>
        <div>
          <h4>🙂 Ismlar</h4>
          ${weakNames.length ? `<ul class="weak">${weakNames.map(([l, c]) => `<li><span>${esc(l)}</span><b>${c}</b></li>`).join('')}</ul>` : '<p class="small muted">Hozircha xato yo\'q 👏</p>'}
          <button class="btn ghost sm mt" data-drill="names" ${weakNames.length ? '' : 'disabled'}>🎯 Ismlar mashqi</button>
        </div>
        <div>
          <h4>🔗 Zanjirda tushib qolgan so'zlar · 📞 Major</h4>
          ${weakWords.length ? `<div class="chips">${weakWords.map(([w, c]) => `<span class="chip">${esc(w)} ×${c}</span>`).join('')}</div>` : '<p class="small muted">Zanjirda xato yo\'q</p>'}
          ${weakMajor.length ? `<div class="chips mt">${weakMajor.map(([d, c]) => `<span class="chip">${d} = ${MAJOR_TABLE[+d].l} ×${c}</span>`).join('')}</div>` : ''}
        </div>
      </div>
    </section>

    <section class="card">
      <h3>🕘 Oxirgi o'yinlar</h3>
      ${S.history.length ? `<div class="hist">${S.history.slice(-12).reverse().map(h => { const m = MODES[h.mode] || { icon: '🎯', name: 'Xatolar mashqi' }; return `
        <div class="hrow"><span>${m.icon}</span><span class="hn">${m.name}${h.sub === 'phone' ? ' · telefon' : ''}<small>${new Date(h.t).toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${DIFF_NAMES[h.diff] || ''}</small></span><span class="hs">${h.score}/${h.total}</span><span class="ha ${h.acc >= .8 ? 'ok' : h.acc >= .5 ? 'mid' : 'bad'}">${pct(h.acc)}</span></div>`; }).join('')}</div>` : '<p class="muted">Hali o\'yin yo\'q. Birinchi mashqni boshlang!</p>'}
    </section>`;
  $$('[data-drill]', v).forEach(b => b.onclick = () => startDrill(b.dataset.drill));
};

/* ================= YUTUQLAR ================= */
Views.badges = v => {
  const got = BADGES.filter(b => S.badges[b.id]).length;
  v.innerHTML = `
    <div class="page-h"><h1>🏅 Yutuqlar va nishonlar</h1><p class="muted">${got} / ${BADGES.length} nishon to'plandi</p><div class="prog-line">${bar(got / BADGES.length)}</div></div>
    <div class="badge-grid">${BADGES.map(b => `<div class="badge ${S.badges[b.id] ? 'got' : ''}">
      <span class="b-icon">${b.icon}</span><b>${esc(b.name)}</b><small>${esc(b.desc)}</small>
      ${S.badges[b.id] ? `<span class="b-date">✓ ${new Date(S.badges[b.id]).toLocaleDateString('uz-UZ')}</span>` : '<span class="b-date">🔒</span>'}</div>`).join('')}</div>
    <section class="card mt"><h3>📈 Darajalar</h3><div class="levels">${LEVEL_TITLES.map((t, k) => { const lv = k * 2 + 1; const on = levelInfo().lvl >= lv; return `<div class="lvl ${on ? 'on' : ''}"><b>${lv}+</b><span>${t}</span></div>`; }).join('')}</div></section>`;
};

/* ================= SOZLAMALAR ================= */
Views.settings = v => {
  v.innerHTML = `
    <div class="page-h"><h1>⚙️ Sozlamalar</h1></div>
    <section class="card">
      <label class="lbl">Ismingiz</label>
      <div class="row"><input class="input" data-name value="${esc(S.name)}" maxlength="30" placeholder="Ismingiz"><button class="btn" data-savename>Saqlash</button></div>
      <label class="lbl mt">Mavzu</label>
      <div class="seg-ctl">${[['auto', '🌗 Avtomatik'], ['light', '☀️ Yorug\''], ['dark', '🌙 Qorong\'i']].map(([k, l]) => `<button class="${S.settings.theme === k ? 'on' : ''}" data-theme="${k}">${l}</button>`).join('')}</div>
      <label class="lbl mt">Ovoz effektlari</label>
      <div class="seg-ctl">${[[true, '🔊 Yoqilgan'], [false, '🔇 O\'chirilgan']].map(([k, l]) => `<button class="${S.settings.sound === k ? 'on' : ''}" data-snd="${k}">${l}</button>`).join('')}</div>
    </section>
    ${installCard()}
    <section class="card">
      <h3>☁️ Qurilmalar orasida ko'chirish</h3>
      <p class="small muted">Natijalaringiz shu brauzerda saqlanadi. Boshqa telefon yoki kompyuterga o'tkazish uchun faylni yuklab oling va u yerda yuklang.</p>
      <div class="row wrap"><button class="btn primary" data-export>⬇️ Natijalarni yuklab olish</button><label class="btn ghost">⬆️ Fayldan tiklash<input type="file" accept=".json,application/json" data-import hidden></label><button class="btn ghost" data-paste>📋 Matndan tiklash</button></div>
    </section>
    <section class="card">
      <h3>🔁 Boshqa</h3>
      <div class="row wrap"><button class="btn ghost" data-onb>Kirish darsini qayta ko'rish</button><button class="btn danger" data-reset>🗑 Barcha natijalarni o'chirish</button></div>
      <p class="small muted mt">Mnemonika · ${S.history.length} o'yin · boshlangan sana: ${new Date(S.created).toLocaleDateString('uz-UZ')}</p>
    </section>`;
  const ib = $('[data-install]', v); if (ib) ib.onclick = doInstall;
  $('[data-savename]', v).onclick =() => { S.name = $('[data-name]', v).value.trim(); saveState(); toast('✅ Saqlandi', 'ok'); };
  $$('[data-theme]', v).forEach(b => b.onclick = () => { S.settings.theme = b.dataset.theme; saveState(); applyTheme(); renderTopbar(); go('settings'); });
  $$('[data-snd]', v).forEach(b => b.onclick = () => { S.settings.sound = b.dataset.snd === 'true'; saveState(); renderTopbar(); Sound.play('ok'); go('settings'); });
  $('[data-export]', v).onclick = () => {
    const json = JSON.stringify(S);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `mnemonika-${dayKey()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { }
    // yuklab olish bloklangan bo'lsa — matnni nusxalash
    const m = modal(`<h3>⬇️ Natijalar</h3><p class="small muted">Fayl yuklanmagan bo'lsa, quyidagi matnni nusxalab, boshqa qurilmada "Matndan tiklash" orqali kiriting.</p>
      <textarea class="input" id="export-text" rows="6" readonly>${esc(json)}</textarea>
      <div class="row end mt"><button class="btn ghost" data-close>Yopish</button><button class="btn primary" data-cp>📋 Nusxalash</button></div>`);
    $('[data-cp]', m.el).onclick = () => copyText(json, $('#export-text', m.el));
  };
  $('[data-paste]', v).onclick = () => {
    const m = modal(`<h3>⬆️ Matndan tiklash</h3><p class="small muted">Boshqa qurilmadan nusxalangan natijalar matnini shu yerga joylang.</p>
      <textarea class="input" id="import-text" rows="6"></textarea>
      <div class="row end mt"><button class="btn ghost" data-close>Bekor qilish</button><button class="btn primary" data-ok>Tiklash</button></div>`);
    $('[data-ok]', m.el).onclick = () => { m.close(); restoreFrom($('#import-text', m.el).value); };
  };
  const restoreFrom = async text => {
    try {
      const p = JSON.parse(text);
      if (typeof p.xp !== 'number' || !Array.isArray(p.history)) throw new Error('format');
      if (!await confirmBox('Joriy natijalar yangilari bilan almashtiriladi. Davom etamizmi?', 'Tiklash')) return;
      localStorage.setItem(STORE_KEY, JSON.stringify(p));
      loadState(); applyTheme(); renderTopbar(); toast('✅ Natijalar tiklandi', 'ok'); go('home');
    } catch (err) { toast('❌ Matn yoki fayl noto\'g\'ri', 'warn'); }
  };
  $('[data-import]', v).onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => restoreFrom(r.result);
    r.readAsText(f);
  };
  $('[data-onb]', v).onclick = () => onboarding(true);
  $('[data-reset]', v).onclick = async () => {
    if (!await confirmBox('Barcha XP, seriya, yutuqlar va saroyingiz o\'chiriladi. Buni qaytarib bo\'lmaydi. Ishonchingiz komilmi?', 'O\'chirish')) return;
    localStorage.removeItem(STORE_KEY); loadState(); applyTheme(); renderTopbar(); go('home'); onboarding();
  };
};

/* ================= KIRISH DARSI (onboarding) ================= */
function onboarding(again = false) {
  const slides = [
    { art: '🧠', h: 'Mnemonikaga xush kelibsiz!', p: 'Bu yerda siz xotira chempionlari ishlatadigan usullarni o\'rganasiz: <b>joylar</b>, <b>obrazlar</b> va <b>bog\'lanish</b>. 2 daqiqalik qisqa yo\'riqnoma bilan boshlaymiz.' },
    { art: '🖼️', h: 'Miya rasmlarni yaxshi eslaydi', p: 'Quruq so\'zni eslash qiyin. Lekin <b>g\'alati, katta, harakatli</b> rasmni unutish qiyin. Mnemonikaning siri — har bir ma\'lumotni yorqin obrazga aylantirish.' },
    { art: '✨', h: 'Obraz qanday yorqin bo\'ladi?', p: '', rules: true },
    { art: '🤔', h: 'Sinab ko\'ramiz!', p: 'So\'z: <b>"kalit" 🔑</b>, joy: <b>eshik</b>. Qaysi obraz yaxshiroq esda qoladi?', quiz: [
      ['Eshikda kalit osilib turibdi.', false],
      ['Eshik o\'rnida odam bo\'yidagi oltin kalit — u jiringlab, o\'zi qulfga kirib aylanyapti!', true],
    ] },
    { art: '🏛️', h: 'Joylar usuli', p: 'Endi obrazlarni <b>tanish joylarga</b> qo\'yamiz: eshik → dahliz → oshxona... Eslash uchun xayolan shu yo\'ldan yurasiz — obrazlar o\'z joyida kutib turadi.' },
    { art: '🚀', h: 'Tayyormisiz?', p: 'Ismingizni yozing va <b>Xotira sarguzashti</b>ga yo\'l oling: 6 bob, 36 bosqich, yuzlab yulduzlar. Yo\'lda sizga boyo\'g\'li <b>Donish</b> 🦉 maslahat berib boradi. Har kuni 10 daqiqa — va bir oyda xotirangiz tanib bo\'lmas darajada o\'zgaradi!', name: true },
  ];
  let k = 0;
  const m = modal('<div data-onb-body></div>', { wide: true, sticky: !again });
  const body = $('[data-onb-body]', m.el);
  const render = () => {
    const s = slides[k];
    body.innerHTML = `<div class="onb pop">
      <div class="onb-art float">${s.art}</div>
      <h2>${s.h}</h2>${s.p ? `<p>${s.p}</p>` : ''}
      ${s.rules ? `<div class="rules">${[['🔍', 'Kattalashtiring', 'Juda katta yoki juda kichik'], ['🏃', 'Harakatlantiring', 'Uchsin, portlasin, raqs tushsin'], ['👃', 'His qiling', 'Hid, ovoz, ta\'m, harorat'], ['😂', 'Kuldiring', 'Bema\'ni — esda qoladi'], ['🤯', 'G\'alati qiling', 'Kutilmagan holat']].map(([i, t, d], j) => `<div class="rule" style="animation-delay:${j * 90}ms"><span>${i}</span><b>${t}</b><small>${d}</small></div>`).join('')}</div>` : ''}
      ${s.quiz ? `<div class="choices col">${s.quiz.map(([t, ok], j) => `<button class="choice" data-ok="${ok}">${esc(t)}</button>`).join('')}</div><div data-fb></div>` : ''}
      ${s.name ? `<input class="input" data-oname placeholder="Ismingiz (ixtiyoriy)" value="${esc(S.name)}" maxlength="30">` : ''}
      <div class="onb-foot">
        <div class="dots">${slides.map((_, j) => `<i class="${j === k ? 'on' : ''}"></i>`).join('')}</div>
        <div class="row">${k ? '<button class="btn ghost" data-pv>←</button>' : ''}
          <button class="btn primary" data-nx ${s.quiz ? 'disabled' : ''}>${k === slides.length - 1 ? 'Boshlash 🚀' : 'Keyingi →'}</button></div>
      </div></div>`;
    const nx = $('[data-nx]', body);
    $$('.choice', body).forEach(b => b.onclick = () => {
      const ok = b.dataset.ok === 'true';
      b.classList.add(ok ? 'ok' : 'bad');
      Sound.play(ok ? 'ok' : 'bad');
      $('[data-fb]', body).innerHTML = ok ? '<div class="fb ok">✅ Aynan shunday! Kattalik, harakat, ovoz va g\'alatilik — 4 ta qoida birdan.</div>' : '<div class="fb bad">Bu juda oddiy — miya uni darrov unutadi. Ikkinchisini tanlab ko\'ring!</div>';
      if (ok) { nx.disabled = false; $$('.choice', body).forEach(x => x.disabled = true); }
    });
    const pv = $('[data-pv]', body); if (pv) pv.onclick = () => { k--; render(); };
    nx.onclick = () => {
      Sound.play('click');
      if (k < slides.length - 1) { k++; render(); return; }
      const nm = $('[data-oname]', body);
      if (nm) S.name = nm.value.trim();
      const first = !S.onboarded;
      S.onboarded = true;
      saveState();
      m.close();
      if (first) { addXP(10); startLevel(1); } else go(currentView === 'settings' ? 'settings' : 'home');
    };
  };
  render();
}

/* ================= ILOVA SIFATIDA O'RNATISH (PWA) ================= */
let installPrompt = null;
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (!G && (currentView === 'home' || currentView === 'settings')) go(currentView); });
window.addEventListener('appinstalled', () => { installPrompt = null; toast('📲 Mnemonika telefoningizga o\'rnatildi!', 'ok'); });
async function doInstall() {
  if (!installPrompt) return;
  installPrompt.prompt();
  try { await installPrompt.userChoice; } catch (e) { }
  installPrompt = null;
  if (!G) go(currentView);
}
function installCard() {
  if (isStandalone()) return `<section class="card"><h3>📲 Ilova</h3><p class="small muted">✅ Mnemonika ilova sifatida o'rnatilgan. Internetsiz ham ishlaydi.</p></section>`;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<section class="card install-card">
    <h3>📲 Telefonga ilova sifatida o'rnatish</h3>
    <p class="small muted">O'rnatilgan ilova bosh ekranda ikonka bo'lib turadi, to'liq ekranda va internetsiz ishlaydi.</p>
    ${installPrompt ? `<button class="btn primary" data-install>📲 O'rnatish</button>`
      : ios ? `<ol class="small tips"><li>Safari'da pastdagi <b>Ulashish</b> (⬆️) tugmasini bosing.</li><li><b>"Bosh ekranga qo'shish"</b> (Add to Home Screen) ni tanlang.</li></ol>`
        : `<ol class="small tips"><li>Chrome'da yuqoridagi <b>⋮</b> menyuni oching.</li><li><b>"Ilovani o'rnatish"</b> yoki <b>"Bosh ekranga qo'shish"</b> ni tanlang.</li></ol>`}
  </section>`;
}
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  if (!/^https:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  navigator.serviceWorker.register('sw.js').catch(() => { /* artifact yoki cheklangan muhit — e'tiborsiz */ });
}

/* ================= ISHGA TUSHIRISH ================= */
function init() {
  registerSW();
  loadState();
  applyTheme();
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { applyTheme(); renderTopbar(); });
  ensureQuests();
  renderTopbar();
  $('#tb-theme').onclick = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    S.settings.theme = dark ? 'light' : 'dark'; saveState(); applyTheme(); renderTopbar(); Sound.play('click');
  };
  $('#tb-sound').onclick = () => { S.settings.sound = !S.settings.sound; saveState(); renderTopbar(); Sound.play('ok'); };
  $('#tb-level').onclick = () => go('badges');
  $('#tb-streak').onclick = () => go('stats');
  $('#tb-settings').onclick = () => go('settings');
  $('#logo').onclick = () => go('home');
  go('home');
  if (!S.onboarded) setTimeout(() => onboarding(), 300);
  checkBadges();
  // har daqiqada kechikkan eslashni tekshirish
  let lastDue = dueDelayed().length;
  setInterval(() => {
    const n = dueDelayed().length;
    if (n > lastDue) { toast('⏰ Kechikkan eslash vaqti keldi! Bosh sahifaga o\'ting.', 'warn'); Sound.play('badge'); refreshIfHome(); }
    lastDue = n;
    if (S.quests.date !== dayKey()) { ensureQuests(); refreshIfHome(); }
  }, 30000);
}
document.addEventListener('DOMContentLoaded', init);
