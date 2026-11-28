'use strict';
/*
 * ForestMap — מפת יער עם מסלולים מתפצלים.
 * שורה 0 = התחלה, שורות 1..ROWS-1 = צמתים, שורה ROWS = שומר היער (בוס).
 * כל צומת מחובר ל-1–2 צמתים סמוכים בשורה הבאה, כך שהשחקן מתכנן מסלול.
 */
const ForestMap = (() => {
  const ROWS = 7;
  const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function pickType(row, usedCampfire) {
    const table = [['riddle', 46], ['chest', 14], ['bridge', 14], ['mystery', 16]];
    if (row >= 3 && row < ROWS - 1 && !usedCampfire) table.push(['campfire', 5]);
    let r = Math.random() * table.reduce((s, t) => s + t[1], 0);
    for (const [t, w] of table) { r -= w; if (r <= 0) return t; }
    return 'riddle';
  }

  function generate(devTypes) {
    let id = 0;
    const nodes = {};
    const mk = (row, x, type) => { const n = { id: id++, row, x, type, next: [], off: 0, flavor: ri(0, 4) }; nodes[n.id] = n; return n; };
    const rows = [[mk(0, 0.5, 'start')]];
    for (let r = 1; r < ROWS; r++) {
      const count = r === 1 ? 3 : ri(2, 4);
      const row = [];
      let usedCamp = false;
      const offs = shuffle([0, 1, 2]).concat(shuffle([0, 1, 2]));
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5) / count + (Math.random() - 0.5) * (0.1 / count);
        let type = r === 1 ? 'riddle' : pickType(r, usedCamp);
        if (type === 'campfire') usedCamp = true;
        const n = mk(r, x, type);
        n.off = offs[i];
        row.push(n);
      }
      // לפני הבוס תמיד יש מדורה באחד השבילים
      if (r === ROWS - 1 && !row.some(n => n.type === 'campfire')) row[ri(0, row.length - 1)].type = 'campfire';
      // לפחות חידה רגילה אחת בכל שורה
      if (!row.some(n => n.type === 'riddle')) {
        const cand = row.filter(n => n.type !== 'campfire');
        cand[ri(0, cand.length - 1)].type = 'riddle';
      }
      rows.push(row);
    }
    rows.push([mk(ROWS, 0.5, 'boss')]);
    // מצב בדיקה בלבד (adb): קובע את סוגי הצמתים בשורה הראשונה
    if (devTypes && devTypes.length) rows[1].forEach((n, i) => { if (devTypes[i]) n.type = devTypes[i]; });

    for (let r = 0; r < ROWS; r++) {
      const A = rows[r], B = rows[r + 1];
      const link = (a, b) => { if (!a.next.includes(b.id)) a.next.push(b.id); };
      for (const a of A) {
        const near = B.slice().sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x));
        link(a, near[0]);
        if (near[1] && Math.abs(near[1].x - a.x) < 0.42 && (Math.random() < 0.65 || A.length === 1)) link(a, near[1]);
        if (A.length === 1) B.forEach(b => link(a, b)); // מההתחלה — אפשר ללכת לכל מקום
      }
      for (const b of B) {
        if (!A.some(a => a.next.includes(b.id))) {
          const a = A.slice().sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0];
          link(a, b);
        }
      }
      // מגבלה: מקסימום 3 יציאות מכל צומת
      for (const a of A) {
        if (a.next.length > 3) a.next = a.next.sort((p, q) => Math.abs(nodes[p].x - a.x) - Math.abs(nodes[q].x - a.x)).slice(0, 3);
      }
    }
    // וידוא שכל צומת עדיין נגיש אחרי החיתוך
    for (let r = 1; r <= ROWS; r++) {
      for (const b of rows[r]) {
        if (!rows[r - 1].some(a => a.next.includes(b.id))) {
          const a = rows[r - 1].slice().sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0];
          a.next.push(b.id);
        }
      }
    }
    return { rows, nodes, ROWS, start: rows[0][0] };
  }

  // ---------- ציור המפה כ-SVG ----------
  function render(map, { cur, visited, reachable, iconOf }) {
    const RH = 15, W = 100, Hh = (ROWS + 1) * RH + 12;
    const px = n => 10 + n.x * 80;
    const py = n => Hh - 9 - n.row * RH;
    const vis = new Set(visited);
    let deco = '';
    // עצים קטנים לקישוט הרקע (קבועים לפי זרע פשוט)
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let i = 0; i < 38; i++) {
      const x = rnd() * 100, y = rnd() * Hh;
      deco += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${(3 + rnd() * 2.5).toFixed(1)}" opacity="0.35">${rnd() < 0.7 ? '🌲' : '🌳'}</text>`;
    }
    let edges = '';
    for (const id in map.nodes) {
      const a = map.nodes[id];
      for (const bid of a.next) {
        const b = map.nodes[bid];
        const walked = vis.has(a.id) && vis.has(b.id);
        const open = a.id === cur && reachable.includes(b.id);
        const cls = walked ? 'm-edge walked' : open ? 'm-edge open' : 'm-edge';
        const mx = (px(a) + px(b)) / 2 + (a.x < b.x ? -2 : a.x > b.x ? 2 : 0);
        edges += `<path class="${cls}" d="M${px(a)},${py(a)} Q${mx},${(py(a) + py(b)) / 2} ${px(b)},${py(b)}"/>`;
      }
    }
    let nodesSvg = '';
    for (const id in map.nodes) {
      const n = map.nodes[id];
      const isCur = n.id === cur, isReach = reachable.includes(n.id), wasVis = vis.has(n.id);
      const r = n.type === 'boss' ? 7.5 : 5.6;
      const cls = ['m-node', `t-${n.type}`, isCur ? 'cur' : '', isReach ? 'reach' : '', wasVis && !isCur ? 'done' : ''].join(' ');
      nodesSvg += `<g class="${cls}" data-id="${n.id}" transform="translate(${px(n)},${py(n)})">
        ${isReach ? `<circle class="m-pulse" r="${r + 1.5}"/>` : ''}
        <circle class="m-dot" r="${r}"/>
        <text y="${n.type === 'boss' ? 2.9 : 2.1}" font-size="${n.type === 'boss' ? 8.5 : 6}" text-anchor="middle">${iconOf(n)}</text>
        ${isCur ? `<text class="m-you" y="-7.5" font-size="5" text-anchor="middle">📍</text>` : ''}
      </g>`;
    }
    return `<svg class="map-svg" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="xMidYMid meet">${deco}${edges}${nodesSvg}</svg>`;
  }

  return { generate, render, ROWS };
})();
