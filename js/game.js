'use strict';
(() => {
  const $ = id => document.getElementById(id);
  // טלפון/טאבלט: מקלדת מספרים בתוך המשחק במקום מקלדת המערכת
  const TOUCH = (navigator.maxTouchPoints || 0) > 0 || !!(window.matchMedia && window.matchMedia('(any-pointer: coarse)').matches);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  };

  // ---------- הגדרות ----------
  const MAX_HEARTS = 3;
  const AVATARS = [['🧒', 0], ['👧', 0], ['👦', 0], ['🦊', 3], ['🐼', 6], ['🐸', 10], ['🧑‍🚀', 15], ['🦄', 20], ['🐲', 30], ['🤖', 45]];
  const FORESTS = [
    { name: 'יער האורנים', boss: '🧌', bossName: 'הטרול השומר' },
    { name: 'יער הפטריות הקסומות', boss: '🧙', bossName: 'הקוסם הסגול' },
    { name: 'יער השקיעה', boss: '🐗', bossName: 'חזיר הבר הענק' },
    { name: 'יער הערפל', boss: '👻', bossName: 'רוח הערפל' },
    { name: 'היער הלילי', boss: '🐉', bossName: 'הדרקון הלילי' },
    { name: 'פסגת השלג', boss: '🦣', bossName: 'הממותה הקפואה' },
  ];
  const RIDDLE_FLAVOR = [
    [['🌼', 'שביל הפרחים'], ['🦋', 'שביל הפרפרים'], ['💧', 'שביל הנחל'], ['🍓', 'שביל התותים'], ['🐞', 'שביל החיפושיות']],
    [['🌰', 'שביל הבלוטים'], ['🐿️', 'שביל הסנאים'], ['🦉', 'עץ הינשוף'], ['🪨', 'שביל הסלעים'], ['🦔', 'מחילת הקיפוד']],
    [['🐺', 'מאורת הזאב'], ['🐻', 'מערת הדוב'], ['🦅', 'צוק הנשרים'], ['🕷️', 'סבך העכבישים'], ['🌋', 'הר הגעש']],
  ];
  const CHEERS = ['כל הכבוד!', 'מעולה!', 'אלופים!', 'יש!', 'בדיוק!', 'גאוני!', 'וואו, איזה מהר!'];
  const WALK_TALK = ['הולכים, הולכים... 🎵', 'איזה יער יפה!', 'שמעתי ציפור! 🐦', 'מה יחכה בצומת הבא?', 'אני מרגיש חכם היום!', 'קדימה להרפתקה!'];
  const FACTS = [
    'כל מספר שסכום ספרותיו מתחלק ב-3 — מתחלק בעצמו ב-3.',
    '3, 4, 5 היא "שלשה פיתגורית": 9 + 16 = 25.',
    'לחלק בחצי זה כמו לכפול ב-2!',
    '½ = 0.5 = 50% — שלוש דרכים לכתוב אותו דבר.',
    'מינוס כפול מינוס נותן פלוס.',
    'סכום הזוויות בכל משולש הוא תמיד 180°.',
    'π (פאי) הוא בערך 3.14, והספרות שלו לא נגמרות לעולם.',
    '1 + 3 + 5 + 7 = 16 = 4². סכום המספרים האי-זוגיים הראשונים הוא תמיד ריבוע!',
    'כל מספר (חוץ מ-0) בחזקת 0 שווה 1.',
    '111,111,111 × 111,111,111 = 12,345,678,987,654,321',
    'מספר ראשוני מתחלק רק ב-1 ובעצמו: 2, 3, 5, 7, 11, 13...',
    '10% מ-50 שווה ל-50% מ-10!',
    'כדי לכפול ב-5: כופלים ב-10 ומחלקים ב-2.',
    'במשוואה, מה שעושים לצד אחד — עושים גם לצד השני.',
  ];

  // ---------- מצב ----------
  const S = {
    age: store.get('age', 11), avatar: store.get('avatar', '🧒'), sound: store.get('sound', true),
    forest: 0, score: 0, forestStartScore: 0, hearts: MAX_HEARTS, streak: 0,
    gems: 0, totalGems: store.get('gems', 0), feathers: 0,
    map: null, cur: null, visited: [], choices: [], phase: 'idle',
    q: null, ctx: null, level: 1, attempts: 0, usedHint: false, busy: false,
    timerId: null, tLeft: 0, tTotal: 0, boss: null,
    recent: [], stats: {}, answered: 0, correct: 0,
  };

  // ---------- צליל ----------
  let actx = null;
  function tone(freq, dur = 0.15, type = 'sine', delay = 0, vol = 0.18) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = freq;
      const t = actx.currentTime + delay;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.05);
    } catch { /* ignore */ }
  }
  const sfx = {
    good: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', i * 0.08)),
    bad: () => { tone(220, 0.25, 'sawtooth', 0, 0.08); tone(180, 0.3, 'sawtooth', 0.12, 0.08); },
    click: () => tone(660, 0.06, 'square', 0, 0.05),
    step: () => tone(300, 0.05, 'triangle', 0, 0.04),
    tick: () => tone(1200, 0.04, 'square', 0, 0.04),
    hit: () => { tone(160, 0.12, 'square', 0, 0.12); tone(90, 0.25, 'sawtooth', 0.05, 0.1); },
    gem: () => [1319, 1568, 2093].forEach((f, i) => tone(f, 0.12, 'sine', i * 0.07, 0.12)),
    win: () => [523, 587, 659, 784, 880, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', i * 0.1)),
  };

  // ---------- מסכים ----------
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    window.scrollTo(0, 0);
  }

  // ---------- מסך פתיחה ----------
  function renderStart() {
    const av = $('avatars');
    av.innerHTML = '';
    AVATARS.forEach(([a, cost]) => {
      const locked = S.totalGems < cost;
      const b = document.createElement('button');
      b.className = 'avatar' + (a === S.avatar ? ' selected' : '') + (locked ? ' locked' : '');
      b.innerHTML = locked ? `<span class="av-e">${a}</span><span class="av-cost">🔒${cost}💎</span>` : a;
      b.onclick = () => {
        if (locked) { tone(200, 0.1, 'square', 0, 0.05); flashMsg(`צריך ${cost} 💎 כדי לפתוח את הדמות הזאת — אספו יהלומים בתיבות אוצר ובקרבות!`); return; }
        S.avatar = a; store.set('avatar', a); sfx.click(); renderStart();
      };
      av.appendChild(b);
    });
    // הרמה נבחרת פעם אחת (בפתיחה הראשונה) ואז נשמרת; שינוי — דרך ⚙️ הגדרות
    const hasAge = store.get('age', null) != null;
    $('age-pick').hidden = hasAge;
    $('play-area').hidden = !hasAge;
    if (hasAge) $('level-chip').innerHTML = `רמה: <b>גיל ${S.age}</b> · ⚙️ שינוי`;
    const b11 = store.get('best11', 0), b13 = store.get('best13', 0);
    $('best').innerHTML = `💎 ${S.totalGems} יהלומים` + ((b11 || b13) ? ` &nbsp;|&nbsp; 🏆 שיא: גיל 11 — ${b11} ⭐ · גיל 13 — ${b13} ⭐` : '');
  }
  function flashMsg(text) { $('best').innerHTML = text; setTimeout(renderStart, 3500); }
  document.querySelectorAll('.age-card').forEach(btn => {
    btn.onclick = () => { sfx.click(); setAge(+btn.dataset.age); renderForests(); show('screen-forests'); };
  });
  function setAge(a) { S.age = a; store.set('age', a); }
  $('btn-play').onclick = () => { sfx.click(); renderForests(); show('screen-forests'); };
  $('btn-settings').onclick = () => { sfx.click(); openSettings(); };
  $('level-chip').onclick = () => { sfx.click(); openSettings(); };

  // ---------- הגדרות ----------
  function openSettings() {
    if (document.querySelector('.modal-back')) return;
    const back = document.createElement('div');
    back.className = 'modal-back';
    const paint = () => {
      back.innerHTML = `<div class="modal settings">
        <p>⚙️ הגדרות</p>
        <div class="set-label">רמת התרגילים</div>
        <div class="set-levels">
          ${[[11, 'כפל, חילוק, שברים, אחוזים'], [13, 'משוואות, יחס, פיתגורס, חזקות']].map(([a, d]) =>
            `<button class="set-level${S.age === a ? ' on' : ''}" data-age="${a}"><b>גיל ${a}</b><small>${d}</small></button>`).join('')}
        </div>
        <div class="set-note">לכל רמה יש התקדמות נפרדת ביערות</div>
        <div class="set-label">צלילים</div>
        <button class="set-toggle${S.sound ? ' on' : ''}" data-a="sound">${S.sound ? '🔊 פועלים' : '🔇 כבויים'}</button>
        <div class="modal-actions"><button class="btn orange" data-a="close">סגירה ✔</button></div>
      </div>`;
    };
    paint();
    back.onclick = e => {
      const t = e.target.closest('[data-age],[data-a]');
      if (e.target === back || (t && t.dataset.a === 'close')) { back.remove(); renderStart(); return; }
      if (!t) return;
      if (t.dataset.age) { setAge(+t.dataset.age); sfx.click(); renderStart(); }
      else if (t.dataset.a === 'sound') { S.sound = !S.sound; store.set('sound', S.sound); sfx.click(); }
      paint();
    };
    document.body.appendChild(back);
  }

  // ---------- התקדמות ובחירת יער ----------
  // נשמר לכל גיל בנפרד: כמה יערות פתוחים + השיא בכל יער
  function getProg(age) {
    const p = store.get('prog' + age, null) || {};
    return { unlocked: Math.max(1, Math.min(FORESTS.length, p.unlocked || 1)), best: p.best || {} };
  }
  function forestCompleted(age, forest, pts) {
    const p = getProg(age);
    p.unlocked = Math.min(FORESTS.length, Math.max(p.unlocked, forest + 2));
    p.best[forest] = Math.max(p.best[forest] || 0, pts);
    store.set('prog' + age, p);
  }
  function renderForests() {
    const p = getProg(S.age);
    const done = Object.keys(p.best).length;
    $('forests-title').textContent = `בחרו יער — גיל ${S.age}`;
    $('forests-sub').textContent = `${done} מתוך ${FORESTS.length} יערות הושלמו · 💎 ${S.totalGems}`;
    $('forest-list').innerHTML = FORESTS.map((f, i) => {
      const t = Scene3D.THEMES[i % Scene3D.THEMES.length];
      const locked = i >= p.unlocked, best = p.best[i];
      const bg = `linear-gradient(180deg, ${t.sky[0]}, ${t.sky[1]} 52%, ${t.treeLine} 53%, ${t.grass[0]} 70%, ${t.grass[1]})`;
      const status = locked ? '🔒 נפתח אחרי ניצחון ביער הקודם'
        : best != null ? `✅ הושלם · שיא ${best} ⭐` : '▶ פתוח — יוצאים לדרך!';
      return `<button class="forest-card${locked ? ' locked' : ''}${best != null ? ' done' : ''}" data-i="${i}" ${locked ? 'aria-disabled="true"' : ''}>
        <span class="fc-scene" style="background:${bg}"><span class="fc-boss">${locked ? '🔒' : f.boss}</span></span>
        <span class="fc-body"><span class="fc-num">יער ${i + 1}</span><b class="fc-name">${f.name}</b>
          <span class="fc-level">${'⭐'.repeat(Math.min(5, i + 1))}</span><span class="fc-status">${status}</span></span>
      </button>`;
    }).join('');
    $('forest-list').querySelectorAll('.forest-card').forEach(c => {
      c.onclick = () => {
        const i = +c.dataset.i;
        if (i >= getProg(S.age).unlocked) {
          tone(200, 0.1, 'square', 0, 0.05);
          $('forests-sub').textContent = `🔒 קודם צריך לנצח את ${FORESTS[i - 1].bossName} ב${FORESTS[i - 1].name}`;
          return;
        }
        sfx.click(); startGame(S.age, i);
      };
    });
  }
  $('btn-forests-back').onclick = () => { sfx.click(); renderStart(); show('screen-start'); };

  // ---------- HUD ----------
  function renderHud() {
    let h = '';
    for (let i = 0; i < MAX_HEARTS; i++) h += `<span class="${i < S.hearts ? '' : 'lost'}">❤️</span>`;
    $('hearts').innerHTML = h;
    $('score').textContent = S.score;
    $('gems').textContent = S.gems;
    $('feathers').innerHTML = S.feathers ? `🪶${S.feathers}` : '';
    $('streak').textContent = S.streak >= 2 ? `🔥×${S.streak}` : '';
    $('btn-sound').textContent = S.sound ? '🔊' : '🔇';
    const f = FORESTS[S.forest % FORESTS.length];
    const row = S.cur ? S.cur.row : 0;
    $('forest-name').textContent = `${f.name} (יער ${S.forest + 1}) · שלב ${Math.min(row + 1, ForestMap.ROWS)} מתוך ${ForestMap.ROWS}`;
    const pct = (row / ForestMap.ROWS) * 100;
    $('progress-fill').style.width = pct + '%';
    $('progress-hero').style.right = pct + '%';
    $('progress-hero').textContent = S.avatar;
    $('progress-goal').textContent = f.boss;
  }
  $('btn-sound').onclick = () => { S.sound = !S.sound; store.set('sound', S.sound); renderHud(); };
  $('btn-map').onclick = () => { sfx.click(); openMap(); };
  $('btn-home').onclick = () => {
    askConfirm('לצאת לתפריט הראשי?<br><small>ההתקדמות ביער הזה תאבד.</small>', 'כן, לתפריט', 'להמשיך לשחק', () => {
      stopTimer(); saveBest(); renderStart(); show('screen-start');
    });
  };

  // ---------- דיבור ----------
  let bubbleTimer;
  function say(text, ms = 2400) {
    const b = $('bubble');
    b.textContent = text;
    b.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => b.classList.remove('show'), ms);
  }

  // ---------- צמתים ----------
  const baseLevel = row => Math.min(5, 1 + S.forest + Math.floor(Math.max(0, row - 1) / 3));
  const clampL = l => Math.max(1, Math.min(5, l));
  function levelFor(n) {
    const b = baseLevel(n.row);
    switch (n.type) {
      case 'riddle': return clampL(b + n.off);
      case 'chest': return clampL(b + 2);
      case 'bridge': return clampL(b + 1);
      case 'mystery': return clampL(b + 1);
      case 'boss': return clampL(b + 1);
      default: return b;
    }
  }
  function nodeInfo(n) {
    const f = FORESTS[S.forest % FORESTS.length];
    const L = levelFor(n);
    switch (n.type) {
      case 'riddle': {
        const [icon, name] = RIDDLE_FLAVOR[Math.min(2, n.off)][n.flavor % 5];
        return { icon, name, desc: 'חידה בדרך', L, tier: ['easy', 'mid', 'hard'][Math.min(2, n.off)] };
      }
      case 'chest': return { icon: '🎁', name: 'תיבת אוצר', desc: 'שאלה קשה · נקודות כפולות + 💎', L, tier: 'gold' };
      case 'bridge': return { icon: '🌉', name: 'הגשר המתנדנד', desc: 'שאלה נגד השעון ⏱️', L, tier: 'mid' };
      case 'campfire': return { icon: '🔥', name: 'מדורת מנוחה', desc: 'נחים ומקבלים ❤️', L: 0, tier: 'rest' };
      case 'mystery': return { icon: '❓', name: 'שביל המסתורין', desc: 'מה מחכה שם? אף אחד לא יודע…', L: 0, tier: 'mystery' };
      case 'boss': return { icon: f.boss, name: f.bossName, desc: 'הקרב האחרון! 3 פגיעות לניצחון ⚔️', L, tier: 'boss' };
      default: return { icon: '🚩', name: 'התחלה', desc: '', L: 0, tier: 'easy' };
    }
  }

  // ---------- התחלה ----------
  function startGame(age, forest = 0) {
    Object.assign(S, {
      age, forest, score: 0, forestStartScore: 0, hearts: MAX_HEARTS, streak: 0, gems: 0, feathers: 0,
      recent: [], stats: {}, answered: 0, correct: 0,
    });
    beginForest();
  }
  function beginForest() {
    S.forestStartScore = S.score;
    const dev = (location.hash.match(/dev=([\w-]+)/) || [])[1];
    S.map = ForestMap.generate(dev ? dev.split('-') : null);
    S.cur = S.map.start;
    S.visited = [S.cur.id];
    S.boss = null;
    show('screen-game');
    Scene3D.setTheme(S.forest);
    Scene3D.setAvatar(S.avatar);
    Scene3D.reset();
    renderHud();
    const f = FORESTS[S.forest % FORESTS.length];
    $('panel').innerHTML = `<div class="walk-msg intro"><span class="big">${f.boss}</span>
      <b>ברוכים הבאים ל${f.name}!</b><br>בסוף היער מחכה ${f.bossName}. בחרו מסלול חכם במפה — יש בדרך אוצרות, גשרים ומדורות.
      <div class="intro-actions"><button class="btn orange" id="btn-go">יוצאים לדרך 🥾</button><button class="btn ghost" id="btn-intro-map">🗺️ מפת היער</button></div></div>`;
    $('btn-go').onclick = () => { sfx.click(); nextJunction(); };
    $('btn-intro-map').onclick = () => openMap();
  }

  function nextJunction() {
    S.choices = S.cur.next.map(id => S.map.nodes[id]).sort((a, b) => a.x - b.x);
    S.phase = 'walk';
    renderHud();
    $('panel').innerHTML = `<div class="walk-msg"><span class="big">🥾</span>
      <div class="fact">💡 <b>הידעת?</b> ${pick(FACTS)}</div></div>`;
    say(pick(WALK_TALK));
    let steps = 0;
    const stepTimer = setInterval(() => { if (++steps > 7 || !Scene3D.isMoving()) clearInterval(stepTimer); else sfx.step(); }, 420);
    Scene3D.prepareJunction(
      S.choices.map(n => ({ e: nodeInfo(n).icon, size: n.type === 'boss' ? 3600 : 1900 })),
      showChoices
    );
  }

  function showChoices() {
    S.phase = 'choose';
    const isBoss = S.choices.length === 1 && S.choices[0].type === 'boss';
    say(isBoss ? 'מישהו חוסם את הדרך…' : S.choices.length === 1 ? 'יש רק דרך אחת קדימה' : 'צומת! לאן נלך? 🤔');
    const cards = S.choices.map((n, k) => {
      const inf = nodeInfo(n);
      const stars = inf.L ? '⭐'.repeat(inf.L) + `<span class="dim">${'⭐'.repeat(5 - inf.L)}</span>` : '&nbsp;';
      return `<button class="path-card tier-${inf.tier}" data-k="${k}">
        <span class="p-icon">${inf.icon}</span><span class="p-name">${inf.name}</span>
        <span class="p-stars">${stars}</span><span class="p-desc">${inf.desc}</span></button>`;
    }).join('');
    $('panel').innerHTML = `
      <div class="panel-title">${isBoss ? `${nodeInfo(S.choices[0]).name} חוסם את היציאה מהיער!` : 'הגעתם לצומת! באיזה שביל תבחרו?'}</div>
      <div class="panel-sub">${isBoss ? 'נצחו אותו בעזרת החשבון כדי לצאת מהיער' : 'הכרטיסים מסודרים כמו השבילים שלפניכם'}</div>
      <div class="paths" dir="ltr">${cards}</div>
      <button class="btn ghost small map-btn" id="btn-choose-map">🗺️ הצגת המפה המלאה</button>`;
    $('panel').querySelectorAll('.path-card').forEach(c => { c.onclick = () => choose(+c.dataset.k); });
    $('btn-choose-map').onclick = () => openMap();
  }

  function choose(k) {
    if (S.phase !== 'choose') return;
    closeOverlays();
    sfx.click();
    S.phase = 'going';
    const node = S.choices[k];
    const inf = nodeInfo(node);
    $('panel').innerHTML = `<div class="walk-msg"><span class="big">${inf.icon}</span>הולכים אל <b>${inf.name}</b>…</div>`;
    Scene3D.choose(k, node.type, () => encounter(node));
  }

  // ---------- מפגשים ----------
  function encounter(node) {
    S.cur = node;
    S.visited.push(node.id);
    S.phase = 'encounter';
    renderHud();
    const L = levelFor(node);
    const inf = nodeInfo(node);
    switch (node.type) {
      case 'riddle':
        say('חידה! בואו נפתור');
        askQuestion(L, { tag: `${inf.icon} ${inf.name}`, mult: 1, next: nextJunction });
        break;
      case 'chest':
        say('תיבת אוצר! אבל היא נעולה בחידה…');
        askQuestion(L, {
          tag: '🎁 תיבת אוצר', mult: 2,
          onWin: () => { const g = L >= 4 ? 2 : 1; addGems(g); Scene3D.setEncounter('💎'); return `התיבה נפתחה! מצאתם ${g} 💎`; },
          onLose: () => { Scene3D.setEncounter('🔒'); return 'התיבה נשארה נעולה…'; },
          next: nextJunction,
        });
        break;
      case 'bridge': {
        say('הגשר מתנדנד! מהר!');
        const sec = 35 + 9 * L + (S.age === 11 ? 10 : 0);
        askQuestion(L, {
          tag: '🌉 הגשר המתנדנד', mult: 1.5, timer: sec,
          onWin: () => { const tb = Math.max(0, Math.ceil(S.tLeft)); S.score += tb; return `עברתם את הגשר! בונוס זמן: +${tb}`; },
          onLose: () => { Scene3D.flash('#3a7bd5', 0.6); Scene3D.shake(1.2); return '💦 הגשר קרס ונפלתם לנחל! טיפסתם בחזרה, אבל איבדתם לב.'; },
          next: nextJunction,
        });
        break;
      }
      case 'campfire': {
        sfx.good();
        Scene3D.flash('#ff9a3c', 0.3);
        let msg;
        if (S.hearts < MAX_HEARTS) { S.hearts++; msg = 'התחממתם ליד המדורה וקיבלתם ❤️ בחזרה!'; }
        else { S.score += 25; msg = 'הלבבות שלכם מלאים — קיבלתם 25 ⭐ במקום!'; }
        renderHud();
        say('איזה כיף לנוח… 🔥');
        $('panel').innerHTML = `<div class="event-card"><span class="big">🔥</span><h3>מדורת מנוחה</h3><p>${msg}</p>
          <button class="btn orange" id="btn-next">ממשיכים ללכת 🥾</button></div>`;
        $('btn-next').onclick = () => { sfx.click(); nextJunction(); };
        break;
      }
      case 'mystery': mystery(node); break;
      case 'boss': startBoss(node); break;
      default: nextJunction();
    }
  }

  function mystery(node) {
    const r = Math.random();
    const L = levelFor(node);
    if (r < 0.35) {
      S.feathers++;
      Scene3D.setEncounter('🦉');
      sfx.gem();
      renderHud();
      say('הו-הו! 🦉');
      eventCard('🦉', 'הינשוף החכם', 'הינשוף נתן לכם <b>נוצה קסומה 🪶</b>. בשאלה הבאה תוכלו לקבל רמז בחינם, בלי להפסיד נקודות!');
    } else if (r < 0.6) {
      const pts = 20 + 10 * L;
      S.score += pts;
      Scene3D.setEncounter('💰');
      sfx.gem(); burst();
      renderHud();
      say('אוצר!!');
      eventCard('💰', 'שק זהב נשכח', `מצאתם שק מלא מטבעות: +${pts} ⭐`);
    } else {
      Scene3D.setEncounter('🦊');
      say('השועל מאתגר אתכם!');
      askQuestion(L, { tag: '🦊 אתגר השועל', mult: 2, onWin: () => 'השועל מורה בכבוד ונותן לכם לעבור 🦊', next: nextJunction });
    }
  }
  function eventCard(icon, title, text) {
    $('panel').innerHTML = `<div class="event-card"><span class="big">${icon}</span><h3>${title}</h3><p>${text}</p>
      <button class="btn orange" id="btn-next">ממשיכים ללכת 🥾</button></div>`;
    $('btn-next').onclick = () => { sfx.click(); nextJunction(); };
  }

  // ---------- קרב בוס ----------
  function startBoss(node) {
    S.boss = { hp: 3, max: 3, node, round: 0 };
    say('הקרב מתחיל! ⚔️');
    bossRound();
  }
  function bossHeader() {
    const f = FORESTS[S.forest % FORESTS.length], b = S.boss;
    return `<div class="boss-bar"><span class="boss-name">${f.boss} ${f.bossName}</span>
      <div class="hp"><div style="width:${(b.hp / b.max) * 100}%"></div></div><span class="hp-num">${'💚'.repeat(b.hp)}${'🖤'.repeat(b.max - b.hp)}</span></div>`;
  }
  function bossRound() {
    const b = S.boss;
    b.round++;
    const L = clampL(levelFor(b.node) + (b.round >= 3 ? 1 : 0));
    const f = FORESTS[S.forest % FORESTS.length];
    askQuestion(L, {
      header: bossHeader(), tag: '⚔️ קרב', mult: 1.5,
      onWin: () => {
        b.hp--;
        Scene3D.hitEncounter();
        const bar = document.querySelector('.boss-bar');
        if (bar) bar.outerHTML = bossHeader();
        sfx.hit();
        return b.hp > 0 ? `פגיעה ישירה! ל${f.bossName} נשארו ${b.hp} 💚` : `${f.bossName} מובס!`;
      },
      onLose: () => { Scene3D.shake(0.8); return `${f.bossName} התקיף!`; },
      nextLabel: () => (b.hp > 0 ? 'לסיבוב הבא ⚔️' : 'ניצחון! 🏆'),
      next: () => (b.hp > 0 ? bossRound() : bossDefeated()),
    });
  }
  function bossDefeated() {
    const f = FORESTS[S.forest % FORESTS.length];
    Scene3D.setEncounter('🏆');
    S.score += 100;
    addGems(3);
    forestCompleted(S.age, S.forest, S.score - S.forestStartScore);
    sfx.win(); burst(40);
    renderHud();
    say('ניצחנו!!! 🎉', 3500);
    $('panel').innerHTML = `<div class="event-card"><span class="big">🏆</span><h3>ניצחתם את ${f.bossName}!</h3>
      <p>+100 ⭐ ו-3 💎. הדרך החוצה מ${f.name} פתוחה!</p>
      <button class="btn orange" id="btn-next">יוצאים מהיער 🏡</button></div>`;
    $('btn-next').onclick = () => endScreen(true);
  }

  function addGems(n) {
    S.gems += n;
    S.totalGems += n;
    store.set('gems', S.totalGems);
    sfx.gem();
    renderHud();
  }

  // ---------- שאלה ----------
  function askQuestion(level, ctx) {
    S.ctx = ctx;
    S.level = level;
    S.q = MathGen.generate(S.age, level, S.recent);
    S.recent = [S.q.key, ...S.recent].slice(0, 3);
    S.attempts = 0;
    S.usedHint = false;
    S.busy = false;
    S.stepTree = null; S.stepHist = []; S.stepSel = null; S.col = null; S.eq = null;
    const q = S.q;
    const canSteps = !q.choices && ((q.eq && EqSteps.parse(q.eq)) || (q.expr && StepCalc.parse(q.expr, MathGen.parseAnswer)));
    const im = TOUCH ? 'none' : 'decimal';
    const answerUI = (q.choices
      ? `<div class="choices">${q.choices.map((c, i) => `<button class="choice" data-i="${i}">${c}</button>`).join('')}</div>`
      : `<div class="answer-row">
           <input id="ans" type="text" inputmode="${im}" autocomplete="off" placeholder="התשובה שלך">
           <button class="btn" id="btn-check">בדיקה ✔</button>
         </div>`)
      + `<div class="keypad${q.choices ? ' kp-off' : ''}" id="keypad" dir="ltr">
           ${['7','8','9','⌫','4','5','6','/','1','2','3','-','0','.',' ','?'].map(k =>
             k === '⌫' ? '<button class="key fn" data-act="del" aria-label="מחיקה">⌫</button>'
             : k === '?' ? '<button class="key fn help" id="btn-help" aria-label="איך לכתוב?">?</button>'
             : k === ' ' ? '<button class="key fn small" data-k=" " title="רווח (למספר מעורב)">רווח</button>'
             : `<button class="key${/\d/.test(k) ? ' digit' : ' fn'}" data-k="${k}">${k === '-' ? '−' : k}</button>`).join('')}
           <div class="kp-ops" id="kp-ops" hidden>
             ${['+', '×', '÷', '(', ')', '='].map(k => `<button class="key fn" data-k=" ${k} ">${k}</button>`).join('')}
           </div>
         </div>`;
    $('panel').innerHTML = `
      <div class="qcard" id="qcard">
        ${ctx.header || ''}
        <div class="qmeta"><span class="chip">${q.topic}</span><span class="chip tag">${ctx.tag || ''}</span><span class="qstars">${'⭐'.repeat(level)}</span></div>
        ${ctx.timer ? '<div class="timer"><div id="timer-fill"></div><span id="timer-num"></span></div>' : ''}
        <div class="qtext">${q.text}</div>
        ${q.fig || ''}
        <div class="tool steps" id="steps" hidden></div>
        <div class="tool draft" id="draft" hidden></div>
        ${answerUI}
        <div class="feedback" id="feedback"></div>
        <div class="actions" id="actions">
          <button class="btn ghost small" id="btn-hint">${S.feathers ? `🪶 רמז חינם (${S.feathers})` : '💡 רמז'}</button>
          <span class="tool-btns">
            ${canSteps ? '<button class="btn ghost small" id="btn-steps">🧮 שלב אחר שלב</button>' : ''}
            <button class="btn ghost small" id="btn-draft">📝 טיוטה</button>
          </span>
        </div>
      </div>`;
    S.hintShown = false;
    $('btn-hint').onclick = () => {
      if (S.hintShown) return;
      S.hintShown = true;
      if (S.usedHint !== true) {           // a wrong step already "paid" for the hint
        if (S.feathers > 0) { S.feathers--; S.usedHint = 'free'; renderHud(); }
        else S.usedHint = true;
      }
      showFeedback('hint', `💡 ${q.hint}`);
      $('btn-hint').disabled = true;
    };

    // ---- keypad: types into the active field (answer / step result / draft line) ----
    let target = $('ans');
    const setTarget = el => {
      target = el;
      $('panel').querySelectorAll('.kt').forEach(x => x.classList.toggle('kt-on', x === el));
      $('kp-ops').hidden = !(el && el.classList.contains('draft-line'));
    };
    S.setTarget = setTarget;
    const edit = (fn) => {
      const inp = target;
      if (!inp || inp.disabled || !document.body.contains(inp)) return;
      const v = inp.value;
      const focused = document.activeElement === inp;
      const a = focused ? (inp.selectionStart ?? v.length) : v.length, b = focused ? (inp.selectionEnd ?? v.length) : v.length;
      const r = fn(v, a, b);
      inp.value = r.v;
      inp.focus({ preventScroll: true }); inp.setSelectionRange(r.c, r.c);
      inp.classList.remove('pop'); void inp.offsetWidth; inp.classList.add('pop');
    };
    const maxLen = () => (target && target.classList.contains('draft-line') ? 40 : 14);
    $('panel').querySelectorAll('.key[data-k]').forEach(k => {
      k.onclick = () => {
        if (target && target.classList.contains('cell')) { if (/^\d$/.test(k.dataset.k)) cellType(target, k.dataset.k); return; }
        if (!target || target.value.length >= maxLen()) return;
        const t = target.classList.contains('draft-line') ? k.dataset.k : k.dataset.k.trim() || ' ';
        edit((v, a, b) => ({ v: v.slice(0, a) + t + v.slice(b), c: a + t.length }));
      };
    });
    $('panel').querySelector('.key[data-act="del"]').onclick = () =>
      (target && target.classList.contains('cell')) ? cellDel(target) : edit((v, a, b) => a !== b ? { v: v.slice(0, a) + v.slice(b), c: a } : { v: v.slice(0, Math.max(0, a - 1)) + v.slice(a), c: Math.max(0, a - 1) });
    $('btn-help').onclick = () => showFeedback('hint',
      'אפשר לכתוב: מספר שלם (<b dir="ltr">12</b>), שלילי (<b dir="ltr">-5</b>), עשרוני (<b dir="ltr">2.5</b>), שבר (<b dir="ltr">3/4</b>) או מספר מעורב עם רווח (<b dir="ltr">1 1/2</b>).');

    if (q.choices) {
      $('panel').querySelectorAll('.choice').forEach(b => { b.onclick = () => submitChoice(+b.dataset.i, b); });
      target = null;
    } else {
      const inp = $('ans');
      inp.classList.add('kt');
      // במחשב — פוקוס מיידי + מקלדת רגילה; בטלפון — רק המקלדת שעל המסך (בלי מקלדת המערכת)
      // (inputmode="none" מסתיר את מקלדת המערכת, אבל מקלדת פיזית עדיין עובדת)
      if (!TOUCH) inp.focus({ preventScroll: true });
      inp.addEventListener('focus', () => setTarget(inp));
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
      $('btn-check').onclick = submit;
    }
    if (canSteps) $('btn-steps').onclick = () => { sfx.click(); toggleSteps(); };
    $('btn-draft').onclick = () => { sfx.click(); toggleDraft(); };
    if (ctx.timer) startTimer(ctx.timer);
  }

  // ---------- 🧮 שלב אחר שלב ----------
  // The expression is shown with tappable operations; the player computes one at a time.
  // A wrong step costs like a hint (once per question). Steps never cost hearts.
  function toggleSteps() {
    const box = $('steps');
    if (!box.hidden) { box.hidden = true; $('btn-steps').classList.remove('on'); S.setTarget($('ans')); return; }
    if (S.q.eq) {                                     // equations: line-by-line solving (EqSteps)
      if (!S.eq) S.eq = { st: EqSteps.parse(S.q.eq), hist: [], pend: null, op: '-', x: false, val: '' };
      box.hidden = false;
      $('btn-steps').classList.add('on');
      renderEq('בחרו צעד: פתיחת סוגריים, כינוס איברים, או פעולה על שני האגפים.<br><small>טיפ: לחיצה על איבר במשוואה מציעה איך להעביר אותו.</small>');
      return;
    }
    if (!S.stepTree) {
      S.stepTree = StepCalc.parse(S.q.expr, MathGen.parseAnswer); S.stepHist = []; S.stepSel = null; S.col = null;
      if (StepCalc.ready(S.stepTree)) S.stepSel = S.stepTree.id;   // a single operation → already selected
    }
    box.hidden = false;
    $('btn-steps').classList.add('on');
    renderSteps(S.stepSel ? 'חשבו וכתבו את התוצאה — או פתרו במאונך ✏️' : 'בחרו פעולה לחישוב (לחיצה על הסימן שלה) 👆');
  }
  function renderSteps(msg, kind = '') {
    const box = $('steps'), t = S.stepTree;
    const sel = S.stepSel && StepCalc.find(t, S.stepSel);
    const done = StepCalc.isNum(t);
    const colM = sel && sel.t === 'bin' && StepCalc.isNum(sel.a) && StepCalc.isNum(sel.b) && Column.build(sel.op, sel.a.raw, sel.b.raw);
    const colOpen = sel && S.col && S.col.id === sel.id;
    box.innerHTML = `
      <div class="st-head"><b>🧮 שלב אחר שלב</b>
        <span><button class="st-mini" id="st-undo" ${S.stepHist.length ? '' : 'disabled'} title="ביטול צעד">↶ ביטול</button>
        <button class="st-mini" id="st-close" title="סגירה">✕</button></span></div>
      <div class="st-expr" dir="ltr">${StepCalc.render(t, sel ? sel.id : null)}</div>
      ${colOpen ? `<div class="st-col">${Column.render(S.col.m)}</div>
          <div class="st-col-actions"><button class="btn small" id="col-ok">✔ בדיקת התרגיל</button>
          <button class="st-mini" id="col-back">חזרה לחישוב בראש</button></div>`
        : sel ? `<div class="st-ask" dir="ltr"><span class="st-q">${StepCalc.plain(sel)} =</span>
          <input id="step-in" class="kt" type="text" inputmode="${TOUCH ? 'none' : 'decimal'}" autocomplete="off">
          <button class="btn small" id="st-ok">✔</button>
          ${colM ? '<button class="btn ghost small col-btn" id="st-col">✏️ במאונך</button>' : ''}</div>` : ''}
      <div class="st-msg ${kind}" id="st-msg">${msg || ''}</div>`;
    box.querySelectorAll('.sop, .snum').forEach(b => { b.onclick = () => pickStep(+b.dataset.id); });
    $('st-close').onclick = () => toggleSteps();
    $('st-undo').onclick = () => {
      if (!S.stepHist.length || S.busy) return;
      S.stepTree = S.stepHist.pop(); S.stepSel = null; sfx.click();
      renderSteps('הצעד האחרון בוטל.');
    };
    if (colOpen) {
      const grid = box.querySelector('.colgrid');
      grid.querySelectorAll('.cell').forEach(c => {
        c.value = S.col.vals[c.dataset.cid] || '';
        if (S.col.bad && S.col.bad.includes(c.dataset.cid)) c.classList.add('bad');
        c.addEventListener('focus', () => S.setTarget(c));
        c.addEventListener('input', () => { const d = (c.value.match(/\d/g) || []).pop() || ''; c.value = ''; if (d) cellType(c, d); else S.col.vals[c.dataset.cid] = ''; });
        c.addEventListener('keydown', e => { if (e.key === 'Backspace' && !c.value) { e.preventDefault(); cellDel(c); } if (e.key === 'Enter') colCheck(); });
      });
      $('col-ok').onclick = colCheck;
      $('col-back').onclick = () => { S.col = null; sfx.click(); renderSteps('חשבו וכתבו את התוצאה.'); };
      const first = grid.querySelector(`.cell[data-cid="${S.col.m.order.find(id => !S.col.vals[id]) || S.col.m.order[0]}"]`);
      if (first) { S.setTarget(first); if (!TOUCH) first.focus({ preventScroll: true }); }
    } else if (sel) {
      const si = $('step-in');
      if ($('st-col')) $('st-col').onclick = () => {
        sfx.click();
        S.col = { id: sel.id, m: Column.build(sel.op, sel.a.raw, sel.b.raw), vals: {}, bad: null };
        renderSteps(S.col.m.kind === 'div' ? 'כתבו את ספרות המנה למעלה, משמאל לימין. הריבועים הקטנים — לשארית (לא חובה).'
          : 'כתבו את התוצאה ספרה אחר ספרה, מימין לשמאל. הריבועים הקטנים למעלה — לנשיאה (לא חובה).');
      };
      si.addEventListener('focus', () => S.setTarget(si));
      si.addEventListener('keydown', e => { if (e.key === 'Enter') doStep(); });
      $('st-ok').onclick = doStep;
      S.setTarget(si);
      if (!TOUCH) si.focus({ preventScroll: true });
    } else S.setTarget($('ans'));
    if (done && $('ans') && !S.busy) {
      $('ans').value = t.raw;
      $('st-msg').className = 'st-msg good';
      $('st-msg').innerHTML = `סיימתם את כל השלבים! התוצאה <b dir="ltr">${StepCalc.numHTML(t.raw)}</b> הועתקה לתשובה — לחצו <b>בדיקה ✔</b>`;
    }
  }
  function pickStep(id) {
    if (S.busy) return;
    const t = S.stepTree, n = StepCalc.find(t, id);
    if (!n) return;
    if (StepCalc.isNum(n)) {
      S.stepSel = id; sfx.click();
      renderSteps('כתבו את המספר בצורה אחרת (למשל: שבר מדומה, צמצום, עשרוני).');
      return;
    }
    if (!StepCalc.ready(n)) {
      const b = StepCalc.blocker(t, id);
      tone(260, 0.08, 'triangle', 0, 0.06);
      S.stepSel = null;
      renderSteps(`✋ עוד לא! ${b ? b.msg : ''}`, 'warn');
      if (b && b.nextId) {
        const el = $('steps').querySelector(`.sop[data-id="${b.nextId}"]`);
        if (el) { el.classList.add('nudge'); }
      }
      return;
    }
    S.stepSel = id; sfx.click();
    renderSteps('חשבו את החלק המסומן וכתבו את התוצאה.');
  }
  function doStep() {
    if (S.busy) return;
    const t = S.stepTree, n = StepCalc.find(t, S.stepSel), si = $('step-in');
    if (!n || !si) return;
    const raw = si.value.trim();
    const v = MathGen.parseAnswer(raw);
    if (!raw || !v) { $('st-msg').className = 'st-msg warn'; $('st-msg').textContent = 'כתבו מספר, שבר (3/4) או מספר מעורב (1 1/2).'; return; }
    const want = StepCalc.value(n);
    const same = want && v.n === want.n && v.d === want.d;
    if (StepCalc.isNum(n) && same && raw.replace(/\s+/g, ' ') === n.raw) {
      $('st-msg').className = 'st-msg warn'; $('st-msg').textContent = 'זה אותו מספר 🙂 נסו לכתוב אותו בצורה אחרת.'; return;
    }
    if (!same) {
      sfx.bad();
      si.classList.remove('shake'); void si.offsetWidth; si.classList.add('shake');
      $('st-msg').className = 'st-msg bad';
      $('st-msg').innerHTML = `לא מדויק — בדקו שוב את ${'<span dir="ltr">' + StepCalc.plain(n) + '</span>'}${stepPenalty()}`;
      si.select();
      return;
    }
    applyStep(raw);
  }
  // a wrong step costs like a hint — once per question
  function stepPenalty() {
    if (S.usedHint === true) return '';
    S.usedHint = true;
    return '<br><small>⚠️ טעות בשלב — הניקוד בשאלה הזאת יהיה כמו עם רמז.</small>';
  }
  function applyStep(raw) {
    sfx.good();
    const t = S.stepTree;
    S.stepHist.push(t);
    S.stepTree = StepCalc.replace(t, S.stepSel, raw, MathGen.parseAnswer);
    S.stepSel = null; S.col = null;
    renderSteps(StepCalc.isNum(S.stepTree) ? '' : '✔ נכון! בחרו את הפעולה הבאה.', 'good');
  }

  // ---------- 🧮 משוואות שלב אחר שלב (EqSteps) ----------
  // The player picks a move (expand / collect / an operation on both sides); the engine writes the next
  // line with blanks; the player fills them. A wrong blank costs like a hint (stepPenalty), never hearts.
  const rawOf = r => (r.d === 1 ? String(r.n) : `${r.n}/${r.d}`);
  function eqSync() { const v = $('eq-v'); if (v && S.eq) S.eq.val = v.value; }
  function renderEq(msg, kind = '') {
    const E = S.eq, box = $('steps');
    const sol = EqSteps.solved(E.st);
    const hist = E.hist.slice(-4).map(h => `<div class="eq-line old" dir="ltr">${EqSteps.render(h)}</div>`).join('');
    const opc = (op, sym) => `<button class="sop eq-opc eqb${E.op === op ? ' on' : ''}" data-op="${op}">${sym}</button>`;
    let work = '';
    if (E.pend) {
      work = `${E.pend.written ? `<div class="eq-written" dir="ltr">${E.pend.written}</div>` : ''}
        <div class="eq-tmpl" dir="ltr">${EqSteps.renderTmpl(E.pend.tmpl)}</div>
        <div class="st-ask"><button class="btn small eqb" id="eq-ok">✔ בדיקה</button>
          <button class="st-mini eqb" id="eq-cancel">ביטול הצעד</button></div>`;
    } else if (!sol) {
      const mv = (EqSteps.canExpand(E.st) ? '<button class="btn ghost small eqb" id="eq-exp">פתיחת סוגריים</button>' : '')
        + (EqSteps.canCollect(E.st) ? '<button class="btn ghost small eqb" id="eq-col">כינוס איברים</button>' : '');
      work = `${mv ? `<div class="eq-moves">${mv}</div>` : ''}
        <div class="eq-lbl">פעולה על שני האגפים:</div>
        <div class="eq-oprow" dir="ltr">${opc('+', '+')}${opc('-', '−')}${opc('*', '×')}${opc(':', '÷')}
          <input id="eq-v" class="kt eqb" type="text" autocomplete="off" value="${E.val.replace(/"/g, '')}">
          <button class="eq-xbtn eqb${E.x ? ' on' : ''}" id="eq-x" title="איבר עם x"><i>x</i></button>
          <button class="btn small eqb" id="eq-go">✔</button></div>
        <div class="eq-tipline"><button class="st-mini eqb" id="eq-tip">💡 מה עושים עכשיו?</button></div>`;
    }
    box.innerHTML = `
      <div class="st-head"><b>🧮 פתרון שלב אחר שלב</b>
        <span><button class="st-mini eqb" id="st-undo" ${E.hist.length || E.pend ? '' : 'disabled'} title="ביטול צעד">↶ ביטול</button>
        <button class="st-mini" id="st-close" title="סגירה">✕</button></span></div>
      <div class="eq-hist">${hist}</div>
      <div class="st-expr eq-cur" dir="ltr">${EqSteps.render(E.st, !E.pend && !sol)}</div>
      ${work}
      <div class="st-msg ${kind}" id="st-msg">${msg || ''}</div>`;
    box.querySelectorAll('input').forEach(i => i.setAttribute('inputmode', TOUCH ? 'none' : i.id === 'eq-v' ? 'text' : 'decimal'));
    $('st-close').onclick = () => { eqSync(); toggleSteps(); };
    $('st-undo').onclick = () => {
      if (S.busy) return;
      sfx.click();
      if (E.pend) { E.pend = null; renderEq('הצעד בוטל.'); return; }
      if (!E.hist.length) return;
      E.st = E.hist.pop();
      renderEq('השורה האחרונה בוטלה.');
    };
    box.querySelectorAll('.eterm').forEach(b => { b.onclick = () => eqTap(b.dataset.s, +b.dataset.i); });
    box.querySelectorAll('.eq-opc').forEach(b => {
      b.onclick = () => { eqSync(); E.op = b.dataset.op; if (E.op === '*' || E.op === ':') E.x = false; sfx.click(); renderEq(msg, kind); };
    });
    if ($('eq-exp')) $('eq-exp').onclick = () => eqMove({ kind: 'expand' });
    if ($('eq-col')) $('eq-col').onclick = () => eqMove({ kind: 'collect' });
    if ($('eq-x')) $('eq-x').onclick = () => {
      eqSync();
      if (E.op === '*' || E.op === ':') { renderEq('כופלים ומחלקים רק במספר (לא ב-x).', 'warn'); return; }
      E.x = !E.x; sfx.click(); renderEq(msg, kind);
    };
    if ($('eq-tip')) $('eq-tip').onclick = () => {
      const p = EqSteps.plan(E.st);
      sfx.click();
      if (p.move && p.move.kind === 'op') { E.op = p.move.op; E.val = rawOf(p.move.v); E.x = p.move.x; renderEq(`💡 ${p.tip}<br><small>מילאתי את הפעולה — לחצו ✔</small>`); }
      else renderEq(`💡 ${p.tip}`);
    };
    if ($('eq-go')) {
      const v = $('eq-v');
      v.addEventListener('focus', () => S.setTarget(v));
      v.addEventListener('keydown', e => { if (e.key === 'Enter') eqGo(); });
      $('eq-go').onclick = eqGo;
      S.setTarget(v);
    }
    if (E.pend) {
      const bl = [...box.querySelectorAll('.eq-blank')];
      bl.forEach((b, i) => {
        b.addEventListener('focus', () => S.setTarget(b));
        b.addEventListener('input', () => b.classList.remove('bad'));
        b.addEventListener('keydown', e => { if (e.key === 'Enter') { if (bl[i + 1]) bl[i + 1].focus(); else eqCheck(); } });
      });
      $('eq-ok').onclick = eqCheck;
      $('eq-cancel').onclick = () => { sfx.click(); E.pend = null; renderEq('הצעד בוטל.'); };
      if (bl[0]) { S.setTarget(bl[0]); if (!TOUCH) bl[0].focus({ preventScroll: true }); }
    }
    if (!E.pend && !$('eq-go')) S.setTarget($('ans'));
    if (sol && $('ans') && !S.busy) {
      $('ans').value = rawOf(sol);
      $('st-msg').className = 'st-msg good';
      $('st-msg').innerHTML = `פתרתם את המשוואה! ${MathGen.M('<i>x</i> = ' + EqSteps.sfr(sol))} הועתק לתשובה — לחצו <b>בדיקה ✔</b>`;
    }
  }
  function eqTap(s, i) {
    if (S.busy) return;
    const E = S.eq, m = EqSteps.tapMove(E.st, s, i);
    if (!m) { renderEq('האיבר הזה כבר במקום הנכון 🙂'); return; }
    if (m.kind !== 'op') { eqMove(m); return; }
    sfx.click();
    E.op = m.op; E.val = rawOf(m.v); E.x = m.x;
    const what = m.op === '*' || m.op === ':' ? 'כדי להשאיר את x לבד' : 'כדי להעלים את האיבר הזה מהאגף שלו';
    renderEq(`${what}: <b dir="ltr">${EqSteps.opHTML(m)}</b> לשני האגפים — לחצו ✔`);
  }
  function eqGo() {
    if (S.busy) return;
    eqSync();
    const E = S.eq;
    let raw = E.val.trim().replace(/\s+/g, ' '), x = E.x;
    if (/x$/i.test(raw)) { x = true; raw = raw.replace(/\s*x$/i, ''); }
    if (x && (raw === '' || raw === '-' || raw === '−')) raw += '1';
    const v = MathGen.parseAnswer(raw);
    if (!raw || !v) { renderEq('בחרו פעולה (+ − × ÷) וכתבו מספר, ואז ✔', 'warn'); return; }
    if (x && (E.op === '*' || E.op === ':')) { renderEq('כופלים ומחלקים רק במספר (לא ב-x).', 'warn'); return; }
    eqMove({ kind: 'op', op: E.op, v, x });
  }
  function eqMove(m) {
    if (S.busy) return;
    eqSync();
    const E = S.eq, r = EqSteps.move(E.st, m);
    if (r.err) { tone(260, 0.08, 'triangle', 0, 0.06); renderEq(r.err, 'warn'); return; }
    sfx.click();
    E.pend = r;
    if (!EqSteps.blanks(r.tmpl).length) { eqAccept(); return; }   // nothing to compute (e.g. adding a new term)
    renderEq(m.kind === 'expand' ? 'כפלו את המספר שלפני הסוגריים בכל איבר שבתוכם, וכתבו את התוצאות.'
      : m.kind === 'collect' ? 'חברו את האיברים הדומים וכתבו את התוצאה.'
      : 'חשבו וכתבו בכל ריבוע את התוצאה (מספר שלילי — עם מינוס, למשל <b dir="ltr">-3</b>).');
  }
  function eqCheck() {
    if (S.busy) return;
    const E = S.eq, want = EqSteps.blanks(E.pend.tmpl);
    const bl = [...$('steps').querySelectorAll('.eq-blank')];
    const vals = bl.map(b => MathGen.parseAnswer(b.value));
    if (vals.some(v => !v)) { $('st-msg').className = 'st-msg warn'; $('st-msg').textContent = 'השלימו את כל הריבועים (מספר, שבר 3/4 או 0).'; return; }
    const wrong = vals.map((v, i) => !(v.n === want[i].n && v.d === want[i].d));
    bl.forEach((b, i) => b.classList.toggle('bad', wrong[i]));
    if (wrong.some(w => w)) {
      sfx.bad();
      $('st-msg').className = 'st-msg bad';
      $('st-msg').innerHTML = `יש תוצאה שגויה (מסומנת באדום) — תקנו ובדקו שוב.${stepPenalty()}`;
      return;
    }
    eqAccept();
  }
  function eqAccept() {
    const E = S.eq, before = EqSteps.score(E.st);
    sfx.good();
    E.hist.push(E.st);
    E.st = EqSteps.finalize(E.pend.tmpl);
    E.pend = null; E.val = '';
    const helped = EqSteps.score(E.st) < before;
    renderEq(helped ? '✔ נכון! מה הצעד הבא?' : '✔ החישוב נכון — אבל הצעד הזה לא קירב אותנו לפתרון 🤔 (אפשר ↶ לבטל)', helped ? 'good' : 'warn');
  }

  // ---------- ✏️ במאונך (calcul posé) ----------
  function cellType(c, d) {
    if (!S.col || c.disabled) return;
    c.value = d;
    c.classList.remove('bad');
    S.col.vals[c.dataset.cid] = d;
    c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
    const order = S.col.m.order, i = order.indexOf(c.dataset.cid);
    if (i >= 0 && i < order.length - 1) {
      const nx = $('steps').querySelector(`.cell[data-cid="${order[i + 1]}"]`);
      if (nx) { S.setTarget(nx); if (!TOUCH) nx.focus({ preventScroll: true }); }
    }
  }
  function cellDel(c) {
    if (!S.col || c.disabled) return;
    if (c.value) { c.value = ''; S.col.vals[c.dataset.cid] = ''; return; }
    const order = S.col.m.order, i = order.indexOf(c.dataset.cid);
    if (i > 0) {
      const pv = $('steps').querySelector(`.cell[data-cid="${order[i - 1]}"]`);
      if (pv) { pv.value = ''; S.col.vals[pv.dataset.cid] = ''; S.setTarget(pv); if (!TOUCH) pv.focus({ preventScroll: true }); }
    }
  }
  function colCheck() {
    if (!S.col || S.busy) return;
    const r = Column.check(S.col.m, id => S.col.vals[id] || '');
    const msg = $('st-msg');
    if (r.ok) { applyStep(S.col.m.res); return; }
    if (r.incomplete) { msg.className = 'st-msg warn'; msg.textContent = 'השלימו את שורת התוצאה ואז בדקו.'; return; }
    sfx.bad();
    S.col.bad = r.wrong;
    $('steps').querySelectorAll('.colgrid .cell').forEach(c => c.classList.toggle('bad', r.wrong.includes(c.dataset.cid)));
    msg.className = 'st-msg bad';
    msg.innerHTML = `יש ספרות שגויות (מסומנות באדום) — תקנו ובדקו שוב.${r.partialWrong ? '<br><small>גם באחת משורות הביניים יש טעות.</small>' : ''}${stepPenalty()}`;
  }

  // ---------- 📝 טיוטה ----------
  // free notes typed with the keypad (+ × ÷ ( ) = row). Nothing is computed for the player.
  function toggleDraft() {
    const box = $('draft');
    if (!box.hidden) {
      box.hidden = true; $('btn-draft').classList.remove('on');
      if (S.q.choices) $('keypad').classList.add('kp-off');
      S.setTarget($('ans'));
      return;
    }
    box.hidden = false;
    $('btn-draft').classList.add('on');
    $('keypad').classList.remove('kp-off');
    if (!box.firstChild) {
      box.innerHTML = `<div class="st-head"><b>📝 טיוטה</b><span>
          <button class="st-mini" id="dr-new">↵ שורה חדשה</button><button class="st-mini" id="dr-close">✕</button></span></div>
        <div class="dr-lines" id="dr-lines"></div>`;
      $('dr-new').onclick = () => addDraftLine();
      $('dr-close').onclick = () => toggleDraft();
      addDraftLine();
    } else {
      const lines = box.querySelectorAll('.draft-line');
      S.setTarget(lines[lines.length - 1]);
    }
  }
  function addDraftLine() {
    const wrap = $('dr-lines');
    if (wrap.children.length >= 8) return;
    const inp = document.createElement('input');
    inp.className = 'draft-line kt';
    inp.type = 'text'; inp.dir = 'ltr'; inp.autocomplete = 'off';
    inp.setAttribute('inputmode', TOUCH ? 'none' : 'text');
    inp.addEventListener('focus', () => S.setTarget(inp));
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') addDraftLine(); });
    wrap.appendChild(inp);
    S.setTarget(inp);
    if (!TOUCH) inp.focus({ preventScroll: true });
  }

  // ---------- טיימר (גשר) ----------
  function startTimer(sec) {
    stopTimer();
    S.tLeft = sec; S.tTotal = sec;
    let lastTick = Math.ceil(sec);
    const paint = () => {
      const f = Math.max(0, S.tLeft / S.tTotal);
      const fill = $('timer-fill'), num = $('timer-num');
      if (fill) { fill.style.width = (f * 100) + '%'; fill.className = f < 0.25 ? 'danger' : f < 0.5 ? 'warn' : ''; }
      if (num) num.textContent = `⏱️ ${Math.ceil(S.tLeft)}`;
      Scene3D.setTension(f < 0.35 ? (0.35 - f) / 0.35 * 0.7 : 0);
    };
    paint();
    S.timerId = setInterval(() => {
      S.tLeft -= 0.1;
      paint();
      const c = Math.ceil(S.tLeft);
      if (c !== lastTick) { lastTick = c; if (S.tLeft / S.tTotal < 0.3) sfx.tick(); }
      if (S.tLeft <= 0) { stopTimer(); if (!S.busy) finalFail('⏱️ הזמן נגמר!'); }
    }, 100);
  }
  function stopTimer() {
    if (S.timerId) clearInterval(S.timerId);
    S.timerId = null;
    Scene3D.setTension(0);
  }

  function showFeedback(kind, html) {
    const fb = $('feedback');
    fb.className = `feedback show ${kind}`;
    fb.innerHTML = html;
    setTimeout(() => {
      try { ($('actions') || fb).scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch { /* ignore */ }
    }, 50);
  }

  function submit() {
    if (S.busy) return;
    const inp = $('ans');
    const res = MathGen.check(S.q, inp.value);
    if (res === null) {
      showFeedback('hint', inp.value.trim() ? '🤔 לא הבנתי את התשובה. כתבו מספר, שבר (כמו 3/4) או מספר מעורב (כמו 1 1/2).' : 'כתבו תשובה בתיבה 🙂');
      inp.focus({ preventScroll: true });
      return;
    }
    handleResult(res);
  }
  function submitChoice(i, btn) {
    if (S.busy) return;
    const ok = i === S.q.correct;
    if (!ok) btn.disabled = true; else btn.classList.add('right');
    handleResult(ok);
  }

  function handleResult(ok) {
    const q = S.q, ctx = S.ctx;
    S.attempts++;
    if (ok) {
      stopTimer();
      S.busy = true;
      const st = S.stats[q.topic] || (S.stats[q.topic] = { ok: 0, total: 0 });
      st.total++; st.ok++;
      S.answered++; S.correct++;
      S.streak++;
      let pts = Math.round(10 * S.level * (ctx.mult || 1));
      if (S.attempts > 1) pts = Math.round(pts / 2);
      else if (S.usedHint === true) pts = Math.round(pts * 0.75);
      const bonus = S.attempts === 1 && S.streak >= 3 ? Math.min(25, 5 * (S.streak - 2)) : 0;
      S.score += pts + bonus;
      sfx.good(); burst();
      floatPts(`+${pts + bonus}`);
      const extra = ctx.onWin ? ctx.onWin() : '';
      showFeedback('good', `🎉 <b>${pick(CHEERS)}</b> +${pts} ⭐${bonus ? ` · בונוס רצף +${bonus} 🔥` : ''}${extra ? `<br>${extra}` : ''}`);
      say(pick(CHEERS));
      lockInputs();
      const label = typeof ctx.nextLabel === 'function' ? ctx.nextLabel() : (ctx.nextLabel || 'ממשיכים ללכת 🥾');
      setActions(`<span></span><button class="btn orange" id="btn-next">${label}</button>`);
      $('btn-next').onclick = () => { sfx.click(); ctx.next(); };
      renderHud();
      return;
    }
    sfx.bad();
    const card = $('qcard');
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    S.streak = 0;
    if (S.attempts === 1) {
      const bh = $('btn-hint');
      if (bh) bh.disabled = true;
      showFeedback('bad', `לא בדיוק... נסו שוב! 💪<div class="sol">💡 ${q.hint}</div>`);
      if ($('ans')) $('ans').select();
      renderHud();
      return;
    }
    finalFail('😕 הפעם זה לא הצליח.');
  }

  function finalFail(reason) {
    const q = S.q, ctx = S.ctx;
    stopTimer();
    S.busy = true;
    const st = S.stats[q.topic] || (S.stats[q.topic] = { ok: 0, total: 0 });
    st.total++;
    S.answered++;
    S.streak = 0;
    S.hearts--;
    sfx.bad();
    const extra = ctx.onLose ? ctx.onLose() : '';
    const answerShown = q.choices ? q.choices[q.correct] : MathGen.M(MathGen.ansHTML(q.answer));
    showFeedback('bad', `${reason}${extra ? ' ' + extra : ''} התשובה הנכונה: <b>${answerShown}</b><div class="sol">📝 פתרון: ${q.solution}</div>`);
    if (q.choices) $('panel').querySelectorAll('.choice')[q.correct].classList.add('right');
    lockInputs();
    renderHud();
    say(S.hearts > 0 ? 'לא נורא, לומדים מטעויות!' : 'אוי... נגמרו הלבבות', 2600);
    if (S.hearts <= 0) {
      setActions(`<span></span><button class="btn orange" id="btn-next">הבנתי 👍</button>`);
      $('btn-next').onclick = () => endScreen(false);
    } else {
      const label = typeof ctx.nextLabel === 'function' ? ctx.nextLabel() : 'הבנתי, ממשיכים 🥾';
      setActions(`<span></span><button class="btn orange" id="btn-next">${label}</button>`);
      $('btn-next').onclick = () => { sfx.click(); ctx.next(); };
    }
  }

  function lockInputs() {
    const inp = $('ans');
    if (inp) inp.disabled = true;
    ['btn-check', 'btn-hint'].forEach(id => { const b = $(id); if (b) b.disabled = true; });
    $('panel').querySelectorAll('.key, .choice, .sop, .snum, #st-ok, #step-in, #st-undo, #btn-steps, #btn-draft, .draft-line, #dr-new, .cell, #col-ok, #col-back, #st-col, .eqb').forEach(b => { b.disabled = true; });
  }
  function setActions(html) { $('actions').innerHTML = html; }

  // ---------- מפה ----------
  function iconOf(n) { return n.type === 'start' ? '🚩' : nodeInfo(n).icon; }
  function closeOverlays() { document.querySelectorAll('.modal-back').forEach(m => m.remove()); }
  function openMap() {
    closeOverlays();
    const chooseMode = S.phase === 'choose';
    const reach = chooseMode ? S.choices.map(n => n.id) : [];
    const f = FORESTS[S.forest % FORESTS.length];
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="map-card">
      <div class="map-title">🗺️ מפת ${f.name}</div>
      <div class="map-sub">${chooseMode ? 'הקישו על צומת זוהר כדי ללכת אליו' : 'אתם ב-📍. היציאה מהיער למעלה, אחרי ' + f.bossName}</div>
      ${ForestMap.render(S.map, { cur: S.cur.id, visited: S.visited, reachable: reach, iconOf })}
      <div class="map-legend">
        <span>🌼🍄🐺 חידה</span><span>🎁 אוצר</span><span>🌉 גשר בזמן</span><span>🔥 מנוחה</span><span>❓ הפתעה</span><span>${f.boss} שומר</span>
      </div>
      <button class="btn ghost" data-a="close">סגירה</button></div>`;
    back.onclick = e => {
      const g = e.target.closest('.m-node.reach');
      if (g) { const k = S.choices.findIndex(n => n.id === +g.dataset.id); if (k >= 0) choose(k); return; }
      if (e.target === back || (e.target.dataset && e.target.dataset.a === 'close')) back.remove();
    };
    document.body.appendChild(back);
  }

  // ---------- חלון אישור ----------
  function askConfirm(text, yesLabel, noLabel, onYes) {
    if (document.querySelector('.modal-back')) return;
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal"><p>${text}</p><div class="modal-actions">
      <button class="btn orange" data-a="yes">${yesLabel}</button>
      <button class="btn ghost" data-a="no">${noLabel}</button></div></div>`;
    back.onclick = e => {
      const a = e.target.dataset && e.target.dataset.a;
      if (e.target === back || a === 'no') back.remove();
      else if (a === 'yes') { back.remove(); onYes(); }
    };
    document.body.appendChild(back);
  }

  // ---------- סיום ----------
  function saveBest() {
    const k = 'best' + S.age;
    if (S.score > store.get(k, 0)) { store.set(k, S.score); return true; }
    return false;
  }
  function endScreen(won) {
    stopTimer();
    closeOverlays();
    const newBest = saveBest();
    if (won) sfx.win();
    const acc = S.answered ? Math.round(100 * S.correct / S.answered) : 0;
    const rows = Object.entries(S.stats).sort((a, b) => (a[1].ok / a[1].total) - (b[1].ok / b[1].total));
    const weak = rows.filter(([, v]) => v.ok < v.total).map(([k]) => k).slice(0, 3);
    const table = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v.ok}/${v.total}</td><td><div class="bar"><div style="width:${100 * v.ok / v.total}%"></div></div></td></tr>`).join('');
    const f = FORESTS[S.forest % FORESTS.length];
    const hasNext = S.forest + 1 < FORESTS.length;
    const nextName = hasNext ? FORESTS[S.forest + 1].name : '';
    $('end-card').innerHTML = `
      <div class="big">${won ? '🏡🎉' : '💔🌲'}</div>
      <h2>${won ? `יצאתם מ${f.name}!` : 'נגמרו הלבבות...'}</h2>
      <p>${won ? `ניצחתם את ${f.bossName} — כל הכבוד!${hasNext ? `<br>🔓 ${nextName} נפתח!` : '<br>👑 עברתם את כל היערות! אלופי המספרים!'}` : 'לא נורא! כל טעות היא הזדמנות ללמוד. נסו שוב!'}${newBest ? '<br>🏆 <b>שיא חדש!</b>' : ''}</p>
      <div class="stats">
        <div class="stat"><b>${S.score}</b><span>נקודות</span></div>
        <div class="stat"><b>${S.gems}</b><span>💎 יהלומים</span></div>
        <div class="stat"><b>${S.correct}/${S.answered}</b><span>נכונות</span></div>
        <div class="stat"><b>${acc}%</b><span>דיוק</span></div>
      </div>
      ${weak.length ? `<div class="practice">📚 כדאי לתרגל עוד: <b>${weak.join(', ')}</b></div>` : (S.answered ? '<div class="practice">🌟 מושלם! לא הייתה אף טעות סופית.</div>' : '')}
      ${table ? `<table class="topic-table"><tr><th>נושא</th><th>הצלחות</th><th></th></tr>${table}</table>` : ''}
      <div class="end-actions">
        ${won ? (hasNext ? `<button class="btn orange" id="end-next">ליער הבא: ${nextName} ➜</button>` : '')
              : `<button class="btn orange" id="end-retry">נסו שוב את היער 🔄</button>`}
        <button class="btn ghost" id="end-forests">🗺️ כל היערות</button>
        <button class="btn ghost" id="end-menu">לתפריט 🏠</button>
      </div>`;
    show('screen-end');
    if (won) {
      burst(40);
      if (hasNext) $('end-next').onclick = () => { S.forest++; S.hearts = Math.min(MAX_HEARTS, S.hearts + 1); beginForest(); };
    } else {
      $('end-retry').onclick = () => { S.score = S.forestStartScore; S.hearts = MAX_HEARTS; S.streak = 0; beginForest(); };
    }
    $('end-menu').onclick = () => { renderStart(); show('screen-start'); };
    $('end-forests').onclick = () => { sfx.click(); renderForests(); show('screen-forests'); };
  }

  // ---------- אפקטים ----------
  function burst(n = 18) {
    const fx = $('fx');
    const cx = window.innerWidth / 2, cy = window.innerHeight * 0.4;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'particle';
      p.textContent = pick(['⭐', '✨', '🍃', '🌟', '🎉']);
      const ang = Math.random() * Math.PI * 2, dist = 80 + Math.random() * 180;
      p.style.left = cx + 'px'; p.style.top = cy + 'px';
      p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      p.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      p.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      fx.appendChild(p);
      setTimeout(() => p.remove(), 1400);
    }
  }
  function floatPts(text) {
    const el = document.createElement('div');
    el.className = 'float-pts';
    el.textContent = text;
    const s = $('score').getBoundingClientRect();
    el.style.left = (s.left - 10) + 'px';
    el.style.top = (s.bottom + 10) + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  // כפתור "חזרה" של אנדרואיד: true = טופל, false = לצאת מהאפליקציה
  window.handleBack = () => {
    const modal = document.querySelector('.modal-back');
    if (modal) { modal.remove(); return true; }
    const active = document.querySelector('.screen.active');
    if (!active || active.id === 'screen-start') return false;
    if (active.id === 'screen-game') { $('btn-home').click(); return true; }
    if (active.id === 'screen-end') { renderForests(); show('screen-forests'); return true; }
    renderStart(); show('screen-start');
    return true;
  };

  Scene3D.init($('cv'));
  renderStart();
  // testing hook (dev mode only: index.html#dev=…)
  if (/dev=/.test(location.hash)) window.__dev = { S, startGame, askQuestion };
})();
