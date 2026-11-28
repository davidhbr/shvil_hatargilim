'use strict';
/*
 * Scene3D — יער בתלת-ממד מדומה (pseudo-3D) על canvas.
 * הדרך בנויה ממקטעים (segments) עם עיקולים וגבעות; עצים וחפצים הם ספרייטים (אימוג'י)
 * שגודלם משתנה לפי המרחק. בצומת הדרך מתפצלת ל-2–3 שבילים, והמצלמה עוקבת אחרי השביל שנבחר.
 *
 * API: init(canvas), setTheme(i), reset(), setAvatar(e),
 *      prepareJunction([{e,size}], onArrive), choose(k, nodeType, onArrive),
 *      setEncounter(e), hitEncounter(), flash(color), shake(v), setTension(0..1)
 */
const Scene3D = (() => {
  const SEG = 200, ROAD = 1000, CAM_H = 1000;
  const DEPTH = 1 / Math.tan((100 / 2) * Math.PI / 180);
  const PLAYER_Z = CAM_H * DEPTH;
  const DRAW = 120;
  const FORK_LEN = 34, NODE_AT = 22, STOP_GAP = 5, SPREAD = 6.5 * ROAD;
  const SPEED = 7000;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeIn = (a, b, p) => a + (b - a) * p * p;
  const easeInOut = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);

  const THEMES = [
    { // יער האורנים
      sky: ['#4fa8f5', '#d6efff'], sunCol: '#fff6c2', sunGlow: 'rgba(255,240,170,0.75)', sunX: 0.8, sunY: 0.16,
      mount: ['#a5c6dc', '#7aa6bf'], treeLine: '#2c6b45', grass: ['#62b24f', '#59a847'], road: ['#c99a6a', '#bf9061'],
      rumble: ['#8c5c33', '#7d512c'], fog: '#d4ecf7', fogDensity: 4, trees: ['🌲', '🌲', '🌳'], small: ['🌼', '🍄', '🪨', '🌿', '🌷'],
      weather: 'leaves', leafCols: ['#7ccf4f', '#5aa83a', '#9be06a'], chasm: ['#163047', '#1b3955'], rope: '#e2cfa2',
    },
    { // יער הפטריות הקסומות
      sky: ['#6d4bf0', '#ffc4ef'], sunCol: '#fff0fb', sunGlow: 'rgba(255,200,250,0.7)', sunX: 0.25, sunY: 0.2,
      mount: ['#b8a0ff', '#9077e8'], treeLine: '#4a3a92', grass: ['#5bbd70', '#52b266'], road: ['#d2a8e0', '#c79dd6'],
      rumble: ['#93609f', '#845591'], fog: '#efd9ff', fogDensity: 4.5, trees: ['🍄', '🌳', '🍄', '🌲'], small: ['🍄', '🌸', '🪻', '🦋'],
      weather: 'sparkles', chasm: ['#2a1650', '#331c60'], rope: '#f1d4ff',
    },
    { // יער השקיעה
      sky: ['#ff6f61', '#ffc48a'], sunCol: '#ffe38a', sunGlow: 'rgba(255,190,110,0.85)', sunX: 0.7, sunY: 0.4,
      mount: ['#cf7471', '#984f66'], treeLine: '#5c2d3f', grass: ['#87a13d', '#7c9636'], road: ['#cf9258', '#c48850'],
      rumble: ['#86502c', '#784626'], fog: '#ffcda6', fogDensity: 4, trees: ['🌳', '🌲', '🌴'], small: ['🌾', '🍂', '🪨', '🌻'],
      weather: 'leaves', leafCols: ['#e0782f', '#c9452a', '#f0b030', '#b5562a'], chasm: ['#3b1a2a', '#472035'], rope: '#f3d29b',
    },
    { // יער הערפל
      sky: ['#8197a8', '#dbe3e8'], sunCol: '#f7f7f2', sunGlow: 'rgba(255,255,255,0.35)', sunX: 0.3, sunY: 0.18,
      mount: ['#bac7d0', '#a1b0bb'], treeLine: '#5e766b', grass: ['#728f77', '#6a8770'], road: ['#a08c76', '#97836e'],
      rumble: ['#6d5c4b', '#645444'], fog: '#e2e8ec', fogDensity: 9, trees: ['🌲', '🌲', '🌳'], small: ['🍄', '🪨', '🌿'],
      weather: 'mist', chasm: ['#2c3a44', '#33434e'], rope: '#d8cbb5',
    },
    { // היער הלילי
      sky: ['#050a24', '#1f3364'], sunCol: '#f6f3cf', sunGlow: 'rgba(246,243,207,0.35)', sunX: 0.75, sunY: 0.17, moon: true, stars: true,
      mount: ['#1f2d57', '#172243'], treeLine: '#0c1f1a', grass: ['#1f4b34', '#1b442f'], road: ['#5e4c3b', '#564535'],
      rumble: ['#3b3026', '#352b22'], fog: '#15224d', fogDensity: 5, trees: ['🌲', '🌳', '🌲'], small: ['🍄', '🪨', '🌿'],
      weather: 'fireflies', chasm: ['#03061a', '#060b24'], rope: '#a89270',
    },
    { // פסגת השלג
      sky: ['#8ecbff', '#f0f9ff'], sunCol: '#fffbe3', sunGlow: 'rgba(255,255,230,0.7)', sunX: 0.2, sunY: 0.15,
      mount: ['#eef4fa', '#cfdeec'], treeLine: '#3f6d5e', grass: ['#f5f9fc', '#e9f1f7'], road: ['#cad5de', '#c0cbd5'],
      rumble: ['#9fb3c3', '#93a8b9'], fog: '#f3f8ff', fogDensity: 5, trees: ['🌲', '🌲', '🌲', '⛄'], small: ['🪨', '❄️', '🌲'],
      weather: 'snow', chasm: ['#30475e', '#3a536c'], rope: '#c9a77a',
    },
  ];

  let cv, ctx, W = 1, H = 1, dpr = 1;
  let segs = [], pos = 0, camX = 0, theme = THEMES[0], avatar = '🧒';
  let walk = null, moving = false, speed = 0;
  let time = 0, lastT = 0, skyX = 0, heroTilt = 0;
  let flashState = { col: '#fff', a: 0 }, shakeAmt = 0, tension = 0;
  let fork = null, encounter = null;
  let particles = [], stars = [], ridges = [], treeLine = [];
  // איכות אדפטיבית: בטלפונים חלשים מורידים רזולוציה ומרחק ציור
  let quality = 1, drawDist = DRAW, ema = 16, emaT = 0, idleSkip = 0;
  const cache = new Map();

  const EMOJI_FONT = '"Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji","Twemoji Mozilla",sans-serif';
  function img(e) {
    let c = cache.get(e);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = 144;
    const g = c.getContext('2d');
    g.font = `118px ${EMOJI_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(e, 72, 126);
    cache.set(e, c);
    return c;
  }

  let glowC = null;
  function glowImg() {
    if (glowC) return glowC;
    glowC = document.createElement('canvas'); glowC.width = glowC.height = 32;
    const g = glowC.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,250,150,1)'); gr.addColorStop(0.35, 'rgba(255,240,120,0.6)'); gr.addColorStop(1, 'rgba(255,250,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    return glowC;
  }

  // ---------- בניית הדרך ----------
  const last = () => segs[segs.length - 1];
  const segOff = s => (s.roads ? s.roads[s.follow] : s.off);
  const lastY = () => (segs.length ? last().y2 : 0);

  function addSeg(curve, y, o = {}) {
    const l = last();
    segs.push({
      i: segs.length, curve, y1: l ? l.y2 : 0, y2: y,
      off: o.off !== undefined ? o.off : (l ? segOff(l) : 0),
      roads: o.roads || null, follow: 0, kind: '', sprites: [],
    });
  }
  function addRoad(enter, hold, leave, curve, hill) {
    const sy = lastY(), ey = sy + hill * SEG, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSeg(easeIn(0, curve, n / enter), easeInOut(sy, ey, n / total));
    for (let n = 0; n < hold; n++) addSeg(curve, easeInOut(sy, ey, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSeg(easeInOut(curve, 0, n / leave), easeInOut(sy, ey, (enter + hold + n) / total));
  }
  function decorate(s, leftEdge, rightEdge) {
    const T = theme;
    if (Math.random() < 0.8) s.sprites.push({ e: pick(T.trees), wx: leftEdge - ROAD * rnd(1.7, 5), size: rnd(2300, 3800) });
    if (Math.random() < 0.8) s.sprites.push({ e: pick(T.trees), wx: rightEdge + ROAD * rnd(1.7, 5), size: rnd(2300, 3800) });
    if (Math.random() < 0.3) s.sprites.push({ e: pick(T.trees), wx: leftEdge - ROAD * rnd(5, 10), size: rnd(3200, 4800) });
    if (Math.random() < 0.3) s.sprites.push({ e: pick(T.trees), wx: rightEdge + ROAD * rnd(5, 10), size: rnd(3200, 4800) });
    if (Math.random() < 0.3) {
      const left = Math.random() < 0.5;
      s.sprites.push({ e: pick(T.small), wx: left ? leftEdge - ROAD * rnd(0.15, 0.6) : rightEdge + ROAD * rnd(0.15, 0.6), size: rnd(380, 650) });
    }
  }
  function addChunk(len) {
    const start = segs.length;
    while (segs.length - start < len) {
      if (Math.random() < 0.3) addRoad(8, ri(6, 16), 8, 0, rnd(-6, 6));
      else addRoad(ri(8, 14), ri(10, 24), ri(8, 14), (Math.random() < 0.5 ? -1 : 1) * rnd(1.5, 4.5), rnd(-10, 10));
    }
    addRoad(6, 8, 6, 0, 0); // קטע שטוח וישר לפני הצומת
    for (let i = start; i < segs.length; i++) {
      const o = segOff(segs[i]);
      decorate(segs[i], o - ROAD, o + ROAD);
    }
  }
  function addFork(icons) {
    const n = icons.length;
    const dirs = n === 1 ? [0] : n === 2 ? [-1, 1] : [-1, 0, 1];
    const base = segs.length ? segOff(last()) : 0, y = lastY(), start = segs.length;
    for (let i = 0; i < FORK_LEN; i++) {
      const t = i / FORK_LEN;
      addSeg(0, y, { roads: dirs.map(d => base + d * SPREAD * Math.pow(t, 1.35)), off: base });
      const s = last();
      decorate(s, s.roads[0] - ROAD, s.roads[n - 1] + ROAD);
      for (let j = 0; j + 1 < n; j++) {
        const gap = s.roads[j + 1] - s.roads[j];
        if (i < NODE_AT - 4 && gap > 3.8 * ROAD && Math.random() < 0.5) s.sprites.push({ e: pick(theme.trees), wx: (s.roads[j] + s.roads[j + 1]) / 2, size: rnd(1800, Math.min(3400, gap * 0.7)) });
      }
    }
    if (n > 1) segs[start + 1].sprites.push({ e: '🪧', wx: base - ROAD * 1.9, size: 1100 });
    const nodes = icons.map((ic, k) => {
      const sp = { e: ic.e, wx: segs[start + NODE_AT].roads[k], size: ic.size || 1900, node: true, glow: true };
      segs[start + NODE_AT].sprites.push(sp);
      return sp;
    });
    fork = { start, n, nodes, chosen: -1 };
  }

  // ---------- תנועה ----------
  function walkTo(idx, cb) {
    const target = idx * SEG - PLAYER_Z;
    const dist = Math.max(0, target - pos);
    walk = { from: pos, to: target, t: 0, dur: Math.max(1.1, dist / SPEED), cb };
  }

  function prepareJunction(icons, cb) {
    if (!segs.length) reset();
    addChunk(ri(55, 80));
    addFork(icons);
    walkTo(fork.start - 1, cb);
  }

  function choose(k, nodeType, cb) {
    if (!fork) return;
    fork.chosen = k;
    for (let i = fork.start; i < fork.start + FORK_LEN; i++) segs[i].follow = k;
    fork.nodes.forEach((sp, j) => { if (j !== k) sp.dim = true; });
    encounter = fork.nodes[k];
    let stop = fork.start + NODE_AT - STOP_GAP;
    if (nodeType === 'bridge') {
      const a = fork.start + NODE_AT - 10, b = fork.start + NODE_AT + 6;
      for (let i = a; i <= b; i++) {
        segs[i].kind = 'bridge';
        segs[i].sprites = [];
      }
      encounter.hidden = true;
      stop = fork.start + NODE_AT - 2;
    }
    walkTo(stop, cb);
  }

  function reset() {
    segs = []; pos = 0; fork = null; encounter = null; walk = null; moving = false;
    addRoad(0, 30, 0, 0, 0);
    segs.forEach(s => decorate(s, s.off - ROAD, s.off + ROAD));
  }

  // ---------- רקע ----------
  function buildBackdrop() {
    stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(0.8, 2), tw: rnd(1, 3), ph: rnd(0, 6) }));
    ridges = [0, 1].map(() => {
      const ph = [rnd(0, 6), rnd(0, 6), rnd(0, 6)];
      return Array.from({ length: 64 }, (_, i) => {
        const t = i / 64 * Math.PI * 2;
        return 0.5 + 0.28 * Math.sin(t * 2 + ph[0]) + 0.15 * Math.sin(t * 5 + ph[1]) + 0.07 * Math.sin(t * 11 + ph[2]);
      });
    });
    treeLine = Array.from({ length: 34 }, () => ({ x: Math.random(), h: rnd(0.05, 0.11), w: rnd(0.025, 0.05) }));
  }
  function initParticles() {
    const w = theme.weather;
    const n = w === 'snow' ? 70 : w === 'fireflies' ? 32 : w === 'sparkles' ? 22 : w === 'mist' ? 5 : 14;
    particles = Array.from({ length: n }, () => newParticle(true));
  }
  function newParticle(init) {
    const w = theme.weather;
    return {
      x: Math.random(), y: init ? Math.random() : -0.05,
      vx: rnd(-0.03, 0.03), vy: w === 'snow' ? rnd(0.06, 0.14) : w === 'leaves' ? rnd(0.04, 0.09) : rnd(-0.02, 0.02),
      s: rnd(0.6, 1.4), ph: rnd(0, 6), rot: rnd(0, 6),
      e: '✨', col: pick(theme.leafCols || ['#7ccf4f']),
    };
  }

  // ---------- ציור ----------
  const fogAt = n => 1 - Math.exp(-Math.pow(n / drawDist, 2) * theme.fogDensity);
  const SX = (sc, o, xa) => W / 2 + sc * (o - camX + xa) * W / 2;

  function poly(c, x1, y1, w1, x2, y2, w2, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x1 - w1, y1); c.lineTo(x2 - w2, y2); c.lineTo(x2 + w2, y2); c.lineTo(x1 + w1, y1);
    c.closePath();
    c.fill();
  }

  function drawRidge(c, arr, col, baseY, amp, par) {
    const step = W / 20, off = skyX * par;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-10, H);
    for (let x = -step; x <= W + step; x += step / 2) {
      const f = ((x + off) / step % arr.length + arr.length) % arr.length;
      const i0 = Math.floor(f), t = f - i0;
      const v = lerp(arr[i0], arr[(i0 + 1) % arr.length], t);
      c.lineTo(x, baseY - v * amp);
    }
    c.lineTo(W + 10, H);
    c.closePath();
    c.fill();
  }

  function drawSky(c) {
    const T = theme, hor = H * 0.5;
    const g = c.createLinearGradient(0, 0, 0, hor);
    g.addColorStop(0, T.sky[0]);
    g.addColorStop(1, T.sky[1]);
    c.fillStyle = g;
    c.fillRect(-20, -20, W + 40, H + 40);
    if (T.stars) {
      c.fillStyle = '#fff';
      for (const st of stars) {
        c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * st.tw + st.ph));
        c.fillRect(st.x * W, st.y * hor * 0.9, st.r, st.r);
      }
      c.globalAlpha = 1;
    }
    const span = W + 240;
    const cx = (((T.sunX * W - skyX * 0.04) % span) + span) % span - 120, cy = H * T.sunY, r = Math.min(W, H) * 0.075;
    const gl = c.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 4);
    gl.addColorStop(0, T.sunGlow);
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl;
    c.fillRect(cx - r * 4, cy - r * 4, r * 8, r * 8);
    c.fillStyle = T.sunCol;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    if (T.moon) {
      c.fillStyle = T.sky[0];
      c.beginPath(); c.arc(cx + r * 0.45, cy - r * 0.3, r * 0.86, 0, Math.PI * 2); c.fill();
    }
    drawRidge(c, ridges[0], T.mount[0], hor - H * 0.1, H * 0.2, 0.06);
    drawRidge(c, ridges[1], T.mount[1], hor - H * 0.02, H * 0.13, 0.13);
    // קו עצים רחוק
    const tileW = W * 1.6, off = ((skyX * 0.25) % tileW + tileW) % tileW, base = hor + H * 0.02;
    c.fillStyle = T.treeLine;
    c.fillRect(-10, base - 1, W + 20, H - base + 1);
    for (let rep = -1; rep <= 1; rep++) {
      for (const t of treeLine) {
        const x = t.x * tileW - off + rep * tileW;
        if (x < -60 || x > W + 60) continue;
        const h = t.h * H, w = t.w * W * 1.3;
        c.beginPath(); c.moveTo(x - w / 2, base); c.lineTo(x, base - h); c.lineTo(x + w / 2, base); c.fill();
        c.beginPath(); c.moveTo(x - w * 0.38, base - h * 0.45); c.lineTo(x, base - h * 1.25); c.lineTo(x + w * 0.38, base - h * 0.45); c.fill();
      }
    }
  }

  function drawSeg(c, L) {
    const { s, sc1, sc2, Y1, Y2, x1, x2 } = L, T = theme;
    const alt = Math.floor(s.i / 3) % 2;
    const bridge = s.kind === 'bridge';
    c.fillStyle = bridge ? T.chasm[alt] : T.grass[alt];
    c.fillRect(-20, Y2, W + 40, Y1 - Y2 + 1);
    const roads = s.roads || [s.off];
    const w1 = sc1 * ROAD * W / 2, w2 = sc2 * ROAD * W / 2;
    for (let k = 0; k < roads.length; k++) {
      if (bridge && k !== s.follow) continue;
      const a = SX(sc1, roads[k], x1), b = SX(sc2, roads[k], x2);
      if (bridge) {
        poly(c, a, Y1, w1 * 1.12, b, Y2, w2 * 1.12, T.rope);
        poly(c, a, Y1, w1, b, Y2, w2, s.i % 2 ? '#8b5a2b' : '#a5703f');
      } else {
        poly(c, a, Y1, w1 * 1.16, b, Y2, w2 * 1.16, T.rumble[alt]);
        poly(c, a, Y1, w1, b, Y2, w2, T.road[alt]);
      }
    }
    const f = fogAt(L.n);
    if (f > 0.01) {
      c.globalAlpha = f;
      c.fillStyle = T.fog;
      c.fillRect(-20, Y2, W + 40, Y1 - Y2 + 1);
      c.globalAlpha = 1;
    }
  }

  function drawSprites(c, L) {
    const { s, sc1, Y1, x1, n } = L;
    if (!s.sprites.length) return;
    const f = fogAt(n);
    for (const sp of s.sprites) {
      if (sp.hidden) continue;
      let h = sc1 * sp.size * W / 2;
      if (sp.node) h = Math.min(h, H * 0.62); // יעד/בוס תמיד נראה, גם בסצנה קטנה
      if (h < 2 || h > H * 2.4) continue;
      let px = SX(sc1, sp.wx, x1), py = Y1;
      if (px + h < 0 || px - h > W) continue;
      if (sp.node) {
        py -= Math.abs(Math.sin(time * 2.6 + sp.wx)) * h * 0.1;
        if (sp.pop) { const t = time - sp.pop; if (t < 0.6) h *= 1 + Math.sin(t / 0.6 * Math.PI) * 0.45; }
        if (sp.hit) { const t = time - sp.hit; if (t < 0.7) px += Math.sin(t * 55) * h * 0.09 * (1 - t / 0.7); }
      }
      c.globalAlpha = Math.max(0, (sp.node ? 1 : 1 - f * 0.92) * (sp.dim ? 0.35 : 1));
      if (sp.glow && !sp.dim) {
        const gr = c.createRadialGradient(px, py - h / 2, 0, px, py - h / 2, h);
        gr.addColorStop(0, 'rgba(255,244,160,0.6)');
        gr.addColorStop(1, 'rgba(255,244,160,0)');
        c.fillStyle = gr;
        c.fillRect(px - h, py - h * 1.5, h * 2, h * 2);
      }
      c.drawImage(img(sp.e), px - h / 2, py - h, h, h);
    }
    c.globalAlpha = 1;
  }

  function drawHero(c) {
    const size = Math.min(H * 0.27, W * 0.24);
    const bob = moving ? Math.abs(Math.sin(time * 11)) * size * 0.08 : Math.sin(time * 2) * size * 0.02;
    const x = W / 2, y = H - size * 0.05;
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.beginPath(); c.ellipse(x, y - 2, size * 0.3, size * 0.07, 0, 0, Math.PI * 2); c.fill();
    c.save();
    c.translate(x, y - bob);
    c.rotate(heroTilt);
    c.drawImage(img(avatar), -size / 2, -size, size, size);
    c.restore();
  }

  function drawParticles(c) {
    const w = theme.weather;
    for (const p of particles) {
      const x = p.x * W, y = p.y * H;
      if (w === 'leaves') {
        const s = 7 * p.s;
        c.save(); c.translate(x, y); c.rotate(p.rot); c.globalAlpha = 0.9;
        c.scale(1, Math.abs(Math.sin(time * 3 + p.ph)) * 0.7 + 0.3); // מתהפך באוויר
        c.fillStyle = p.col;
        c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.8, s, 0); c.quadraticCurveTo(0, s * 0.8, -s, 0); c.fill();
        c.restore();
      } else if (w === 'snow') {
        c.globalAlpha = 0.9; c.fillStyle = '#fff';
        c.beginPath(); c.arc(x, y, 1.6 * p.s + 0.5, 0, Math.PI * 2); c.fill();
      } else if (w === 'fireflies') {
        c.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(time * 2 + p.ph));
        c.drawImage(glowImg(), x - 10 * p.s, y - 10 * p.s, 20 * p.s, 20 * p.s);
      } else if (w === 'sparkles') {
        const s = 13 * p.s;
        c.globalAlpha = Math.abs(Math.sin(time * 1.7 + p.ph));
        c.drawImage(img('✨'), x - s / 2, y - s / 2, s, s);
      } else if (w === 'mist') {
        const gr = c.createRadialGradient(x, H * (0.45 + p.y * 0.3), 0, x, H * (0.45 + p.y * 0.3), W * 0.45);
        gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.globalAlpha = 1; c.fillStyle = gr; c.fillRect(x - W * 0.5, H * 0.1, W, H * 0.9);
      }
    }
    c.globalAlpha = 1;
  }

  function render() {
    const c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sh = shakeAmt + tension * 0.6;
    if (sh > 0.01) c.translate((Math.random() - 0.5) * 16 * sh, (Math.random() - 0.5) * 10 * sh);
    drawSky(c);
    if (segs.length) {
      const baseIdx = Math.min(Math.floor(pos / SEG), segs.length - 1);
      const base = segs[baseIdx], basePct = (pos % SEG) / SEG;
      const pz = pos + PLAYER_Z;
      const pIdx = Math.min(Math.floor(pz / SEG), segs.length - 1);
      const pSeg = segs[pIdx], pNext = segs[Math.min(pIdx + 1, segs.length - 1)], pPct = (pz % SEG) / SEG;
      const camY = lerp(pSeg.y1, pSeg.y2, pPct) + CAM_H;
      camX = lerp(segOff(pSeg), segOff(pNext), pPct);
      let maxy = H, x = 0, dx = -(base.curve * basePct);
      const list = [];
      for (let n = 0; n < drawDist; n++) {
        const s = segs[baseIdx + n];
        if (!s) break;
        const z1 = s.i * SEG - pos, z2 = z1 + SEG;
        const x1 = x, x2 = x + dx;
        x += dx; dx += s.curve;
        if (z1 <= DEPTH) continue;
        const sc1 = DEPTH / z1, sc2 = DEPTH / z2;
        const Y1 = H / 2 - sc1 * (s.y1 - camY) * H / 2, Y2 = H / 2 - sc2 * (s.y2 - camY) * H / 2;
        const vis = !(Y2 >= Y1 || Y2 >= maxy);
        list.push({ s, n, sc1, sc2, Y1, Y2, x1, x2, vis });
        if (vis) maxy = Y2;
      }
      for (let j = list.length - 1; j >= 0; j--) {
        if (list[j].vis) drawSeg(c, list[j]);
        drawSprites(c, list[j]);
      }
      // הטיית הדמות לפי העיקול
      const target = moving ? Math.sin(time * 11) * 0.05 - pSeg.curve * 0.02 : 0;
      heroTilt = lerp(heroTilt, target, 0.15);
    }
    drawHero(c);
    drawParticles(c);
    if (flashState.a > 0.01) {
      c.globalAlpha = flashState.a; c.fillStyle = flashState.col;
      c.fillRect(-20, -20, W + 40, H + 40); c.globalAlpha = 1;
    }
  }

  function update(dt) {
    if (walk) {
      walk.t += dt;
      const p = Math.min(1, walk.t / walk.dur);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const np = lerp(walk.from, walk.to, e);
      speed = (np - pos) / dt;
      pos = np;
      moving = p < 0.97;
      if (p >= 1) { const cb = walk.cb; walk = null; moving = false; speed = 0; if (cb) cb(); }
    }
    if (segs.length && speed > 0) {
      const s = segs[Math.min(Math.floor((pos + PLAYER_Z) / SEG), segs.length - 1)];
      skyX += s.curve * (speed / SPEED) * dt * 160;
    }
    flashState.a *= Math.pow(0.04, dt);
    shakeAmt *= Math.pow(0.02, dt);
    const w = theme.weather, mv = speed / SPEED;
    for (const p of particles) {
      if (w === 'fireflies' || w === 'sparkles') {
        p.vx += rnd(-0.08, 0.08) * dt; p.vy += rnd(-0.08, 0.08) * dt;
        p.vx = Math.max(-0.05, Math.min(0.05, p.vx)); p.vy = Math.max(-0.04, Math.min(0.04, p.vy));
        p.x += p.vx * dt; p.y += p.vy * dt + mv * 0.05 * dt;
        if (p.x < 0) p.x += 1; if (p.x > 1) p.x -= 1;
        if (p.y < 0.15) p.y = 0.15; if (p.y > 0.95) p.y = 0.2;
      } else if (w === 'mist') {
        p.x += (0.01 + p.vx * 0.3) * dt; if (p.x > 1.4) p.x = -0.4;
      } else {
        p.x += (p.vx + Math.sin(time * 1.3 + p.ph) * 0.03) * dt + (p.x - 0.5) * mv * 0.25 * dt;
        p.y += p.vy * dt * (1 + mv);
        p.rot += dt * (p.vx * 30);
        if (p.y > 1.05 || p.x < -0.1 || p.x > 1.1) Object.assign(p, newParticle(false));
      }
    }
  }

  function resize() {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, window.devicePixelRatio || 1) * quality;
    W = w; H = h;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }

  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden || !cv.offsetParent || (!walk && document.querySelector('.modal-back'))) { lastT = t; return; }
    const raw = t - lastT;
    // כשהדמות עומדת — מספיקים ~30 פריימים בשנייה (חוסך סוללה)
    const busy = walk || flashState.a > 0.02 || shakeAmt > 0.02 || tension > 0;
    if (!busy && raw < 30) return;
    const dt = Math.min(0.05, Math.max(0.001, raw / 1000 || 0.016));
    lastT = t;
    if (cv.clientWidth !== W || cv.clientHeight !== H) resize();
    time += dt;
    update(dt);
    const t0 = performance.now();
    render();
    adapt(raw, performance.now() - t0);
  }
  function adapt(interval, cost) {
    ema = ema * 0.9 + Math.max(cost, Math.min(interval, 200)) * 0.1;
    emaT += interval;
    if (emaT < 1500) return;
    if (ema > 40 && quality > 0.3) {
      quality = Math.max(0.3, quality * 0.7);
      drawDist = quality < 0.6 ? 70 : 95;
      resize(); emaT = 0; ema = 20;
    } else if (ema < 14 && quality < 1 && emaT > 6000) {
      quality = Math.min(1, quality / 0.8);
      drawDist = quality < 0.6 ? 70 : quality < 0.95 ? 95 : DRAW;
      resize(); emaT = 0;
    } else if (emaT > 6000) emaT = 1500;
  }

  return {
    THEMES,
    init(canvas) {
      cv = canvas; ctx = cv.getContext('2d');
      buildBackdrop(); initParticles(); resize();
      requestAnimationFrame(frame);
    },
    setTheme(i) { theme = THEMES[i % THEMES.length]; buildBackdrop(); initParticles(); },
    setAvatar(e) { avatar = e; },
    reset,
    prepareJunction,
    choose,
    setEncounter(e) { if (encounter) { encounter.e = e; encounter.hidden = false; encounter.dim = false; encounter.pop = time; } },
    hitEncounter() { if (encounter) encounter.hit = time; flashState = { col: '#ffffff', a: 0.5 }; shakeAmt = 0.6; },
    flash(col, a = 0.45) { flashState = { col, a }; },
    shake(v = 1) { shakeAmt = v; },
    setTension(v) { tension = v; },
    isMoving: () => !!walk,
  };
})();
