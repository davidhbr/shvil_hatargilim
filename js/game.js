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
    const q = S.q;
    const answerUI = q.choices
      ? `<div class="choices">${q.choices.map((c, i) => `<button class="choice" data-i="${i}">${c}</button>`).join('')}</div>`
      : `<div class="answer-row">
           <input id="ans" type="text" inputmode="${TOUCH ? 'none' : 'decimal'}" autocomplete="off" placeholder="התשובה שלך">
           <button class="btn" id="btn-check">בדיקה ✔</button>
         </div>
         <div class="keypad" dir="ltr">
           ${['7','8','9','⌫','4','5','6','/','1','2','3','-','0','.',' ','?'].map(k =>
             k === '⌫' ? '<button class="key fn" data-act="del" aria-label="מחיקה">⌫</button>'
             : k === '?' ? '<button class="key fn help" id="btn-help" aria-label="איך לכתוב?">?</button>'
             : k === ' ' ? '<button class="key fn small" data-k=" " title="רווח (למספר מעורב)">רווח</button>'
             : `<button class="key${/\d/.test(k) ? ' digit' : ' fn'}" data-k="${k}">${k === '-' ? '−' : k}</button>`).join('')}
         </div>`;
    $('panel').innerHTML = `
      <div class="qcard" id="qcard">
        ${ctx.header || ''}
        <div class="qmeta"><span class="chip">${q.topic}</span><span class="chip tag">${ctx.tag || ''}</span><span class="qstars">${'⭐'.repeat(level)}</span></div>
        ${ctx.timer ? '<div class="timer"><div id="timer-fill"></div><span id="timer-num"></span></div>' : ''}
        <div class="qtext">${q.text}</div>
        ${q.fig || ''}
        ${answerUI}
        <div class="feedback" id="feedback"></div>
        <div class="actions" id="actions">
          <button class="btn ghost small" id="btn-hint">${S.feathers ? `🪶 רמז חינם (${S.feathers})` : '💡 רמז'}</button>
        </div>
      </div>`;
    $('btn-hint').onclick = () => {
      if (S.usedHint) return;
      if (S.feathers > 0) { S.feathers--; S.usedHint = 'free'; renderHud(); }
      else S.usedHint = true;
      showFeedback('hint', `💡 ${q.hint}`);
      $('btn-hint').disabled = true;
    };
    if (q.choices) {
      $('panel').querySelectorAll('.choice').forEach(b => { b.onclick = () => submitChoice(+b.dataset.i, b); });
    } else {
      const inp = $('ans');
      // במחשב — פוקוס מיידי + מקלדת רגילה; בטלפון — רק המקלדת שעל המסך (בלי מקלדת המערכת)
      // (inputmode="none" מסתיר את מקלדת המערכת, אבל מקלדת פיזית עדיין עובדת)
      if (!TOUCH) inp.focus({ preventScroll: true });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
      $('btn-check').onclick = submit;
      const edit = (fn) => {
        if (inp.disabled) return;
        const v = inp.value;
        const focused = document.activeElement === inp;
        const a = focused ? (inp.selectionStart ?? v.length) : v.length, b = focused ? (inp.selectionEnd ?? v.length) : v.length;
        const r = fn(v, a, b);
        inp.value = r.v;
        inp.focus({ preventScroll: true }); inp.setSelectionRange(r.c, r.c);
        inp.classList.remove('pop'); void inp.offsetWidth; inp.classList.add('pop');
      };
      $('panel').querySelectorAll('.key[data-k]').forEach(k => {
        k.onclick = () => { if (inp.value.length < 14) edit((v, a, b) => ({ v: v.slice(0, a) + k.dataset.k + v.slice(b), c: a + 1 })); };
      });
      $('panel').querySelector('.key[data-act="del"]').onclick = () =>
        edit((v, a, b) => a !== b ? { v: v.slice(0, a) + v.slice(b), c: a } : { v: v.slice(0, Math.max(0, a - 1)) + v.slice(a), c: Math.max(0, a - 1) });
      $('btn-help').onclick = () => showFeedback('hint',
        'אפשר לכתוב: מספר שלם (<b dir="ltr">12</b>), שלילי (<b dir="ltr">-5</b>), עשרוני (<b dir="ltr">2.5</b>), שבר (<b dir="ltr">3/4</b>) או מספר מעורב עם רווח (<b dir="ltr">1 1/2</b>).');
    }
    if (ctx.timer) startTimer(ctx.timer);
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
    $('panel').querySelectorAll('.key, .choice').forEach(b => { b.disabled = true; });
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
})();
