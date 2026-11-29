'use strict';
/*
 * מחולל תרגילים — "שביל המספרים"
 * כל מחולל מקבל רמת קושי d (1..5) ומחזיר אובייקט שאלה:
 *   { key, topic, text, fig?, answer (שבר מצומצם {n,d}) | choices+correct, hint, solution }
 */
const MathGen = (() => {
  // ---------- כלים ----------
  const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const lcm = (a, b) => a / gcd(a, b) * b;
  const nz = (a, b) => { let v; do { v = ri(a, b); } while (v === 0); return v; };

  // ---------- שברים (רציונליים) ----------
  const R = (n, d = 1) => {
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d);
    return { n: n / g, d: d / g };
  };
  const rAdd = (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d);
  const rSub = (a, b) => R(a.n * b.d - b.n * a.d, a.d * b.d);
  const rMul = (a, b) => R(a.n * b.n, a.d * b.d);
  const rDiv = (a, b) => R(a.n * b.d, a.d * b.n);
  const rEq = (a, b) => a.n === b.n && a.d === b.d;

  // ---------- תצוגה ----------
  const MINUS = '−';
  const X = '<i>x</i>';
  const Y = '<i>y</i>';
  const num = n => (n < 0 ? MINUS + Math.abs(n) : String(n));
  const par = n => (n < 0 ? `(${num(n)})` : String(n)); // מספר שלילי בסוגריים
  const F = (n, d) => `<span class="frac"><span class="fn">${n}</span><span class="fd">${d}</span></span>`;
  const Fx = (n, d) => (d === 1 ? num(n) : F(n, d));
  const M = s => `<span class="math" dir="ltr">${s}</span>`;
  const sup = (b, e) => `${b}<sup>${e}</sup>`;

  function isTerminating(r) {
    let d = r.d;
    while (d % 2 === 0) d /= 2;
    while (d % 5 === 0) d /= 5;
    return d === 1;
  }
  function decStr(r) {
    if (!isTerminating(r)) return null;
    return num(parseFloat((r.n / r.d).toFixed(6)));
  }
  // שבר → HTML (מספר מעורב אם צריך)
  function rHTML(r) {
    if (r.d === 1) return num(r.n);
    const s = r.n < 0 ? MINUS : '';
    const a = Math.abs(r.n);
    const w = Math.floor(a / r.d), rem = a % r.d;
    return s + (w ? `${w}${F(rem, r.d)}` : F(rem, r.d));
  }
  // תשובה סופית לתצוגה: שבר + עשרוני אם אפשר
  function ansHTML(r) {
    if (r.d === 1) return num(r.n);
    const ds = decStr(r);
    return ds ? `${rHTML(r)} = ${ds}` : rHTML(r);
  }
  const dec = (intVal, places) => num(parseFloat((intVal / 10 ** places).toFixed(places)));

  // ---------- פענוח תשובה ----------
  function parseAnswer(s) {
    if (s == null) return null;
    s = String(s).trim()
      .replace(/[−–—]/g, '-')
      .replace(/,/g, '.')
      .replace(/\s+/g, ' ');
    s = s.replace(/^[a-zA-Zא-ת]+\s*=\s*/, ''); // "x = 5" → "5"
    let m;
    if ((m = s.match(/^(-)?\s*(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) {
      const d = +m[4];
      if (!d) return null;
      const v = R(+m[2] * d + +m[3], d);
      return m[1] ? R(-v.n, v.d) : v;
    }
    if ((m = s.match(/^(-?\s*\d+)\s*\/\s*(-?\s*\d+)$/))) {
      const d = parseInt(m[2].replace(/\s/g, ''), 10);
      if (!d) return null;
      return R(parseInt(m[1].replace(/\s/g, ''), 10), d);
    }
    if ((m = s.match(/^(-?)\s*(\d*)\.?(\d*)$/)) && (m[2] || m[3])) {
      const k = m[3].length;
      const n = parseInt((m[2] || '0') + m[3], 10);
      return R((m[1] ? -1 : 1) * n, 10 ** k);
    }
    return null;
  }

  // שבר אמיתי אקראי (מצומצם)
  function rp(maxD, minD = 2) {
    let r;
    do { r = R(ri(1, maxD - 1), ri(minD, maxD)); } while (r.d === 1 || r.n >= r.d);
    return r;
  }
  const fo = r => ({ v: r, html: F(r.n, r.d), dsl: `{${r.n}/${r.d}}` });           // שבר → אובייקט תצוגה
  const wo = w => ({ v: R(w), html: String(w), dsl: String(w) });          // שלם → אובייקט תצוגה
  function rm(maxW, maxD) {                                // מספר מעורב
    const w = ri(1, maxW), f = rp(maxD);
    return { v: R(w * f.d + f.n, f.d), html: `${w}${F(f.n, f.d)}`, dsl: `{${w} ${f.n}/${f.d}}`, mixed: true };
  }
  const impHTML = r => Fx(r.n, r.d); // שבר מדומה

  // ============================================================
  //                       גיל 11 (כיתה ו')
  // ============================================================
  const g11 = {};

  g11.mult = d => {
    let a, b, ans, sol, text;
    if (d <= 4) {
      const rg = { 1: [[12, 99], [3, 9]], 2: [[101, 999], [3, 9]], 3: [[12, 99], [12, 99]], 4: [[101, 999], [12, 99]] }[d];
      a = ri(...rg[0]); b = ri(...rg[1]);
      ans = R(a * b);
      if (b >= 10) {
        const t = Math.floor(b / 10) * 10, o = b % 10;
        sol = o
          ? `${a} × ${b} = ${a} × ${t} + ${a} × ${o} = ${a * t} + ${a * o} = ${a * b}`
          : `${a} × ${b} = ${a * b}`;
      } else {
        const p = a >= 100 ? 100 : 10;
        const hi = Math.floor(a / p) * p, lo = a - hi;
        sol = lo
          ? `${a} × ${b} = ${hi} × ${b} + ${lo} × ${b} = ${hi * b} + ${lo * b} = ${a * b}`
          : `${a} × ${b} = ${a * b}`;
      }
      text = `כמה זה ${M(`${a} × ${b}`)} ?`;
      return { topic: 'כפל', text, expr: `${a} × ${b}`, answer: ans, hint: 'פרקו את אחד המספרים לעשרות ויחידות, כפלו כל חלק בנפרד וחברו.', solution: M(sol) };
    }
    let a10; do { a10 = ri(11, 99); } while (a10 % 10 === 0);
    b = ri(4, 30);
    ans = R(a10 * b, 10);
    return {
      topic: 'כפל', text: `כמה זה ${M(`${dec(a10, 1)} × ${b}`)} ?`, expr: `${dec(a10, 1)} × ${b}`, answer: ans,
      hint: 'כפלו בלי הנקודה העשרונית, ואז החזירו אותה: ספרה אחת אחרי הנקודה.',
      solution: `${M(`${a10} × ${b} = ${a10 * b}`)}, ואז מזיזים את הנקודה ספרה אחת: ${M(decStr(ans))}`
    };
  };

  g11.div = d => {
    if (d === 5) {
      const b = pick([4, 5, 8, 2, 4, 8]);
      let a; do { a = ri(11, 99); } while (a % b === 0);
      const ans = R(a, b);
      return {
        topic: 'חילוק', text: `כמה זה ${M(`${a} ÷ ${b}`)} ?<div class="note">אפשר לענות במספר עשרוני או בשבר</div>`, expr: `${a} ÷ ${b}`, answer: ans,
        hint: 'כשנשארת שארית — ממשיכים לחלק אחרי הנקודה העשרונית (מוסיפים אפסים).',
        solution: M(`${a} ÷ ${b} = ${rHTML(ans)} = ${decStr(ans)}`)
      };
    }
    const rg = { 1: [[3, 9], [3, 12]], 2: [[3, 9], [13, 40]], 3: [[4, 9], [41, 199]], 4: [[11, 25], [12, 45]] }[d];
    const b = ri(...rg[0]), q = ri(...rg[1]), a = b * q;
    return {
      topic: 'חילוק', text: `כמה זה ${M(`${a} ÷ ${b}`)} ?`, expr: `${a} ÷ ${b}`, answer: R(q),
      hint: d <= 2 ? `חשבו: איזה מספר כפול ${b} נותן ${a}?` : 'חלקו בחילוק ארוך: ספרה אחר ספרה משמאל לימין.',
      solution: `${M(`${a} ÷ ${b} = ${q}`)} &nbsp;כי&nbsp; ${M(`${q} × ${b} = ${a}`)}`
    };
  };

  g11.fracMul = d => {
    let A, B;
    if (d === 1) { A = wo(ri(2, 9)); B = fo(rp(10)); }
    else if (d === 2) { A = fo(rp(6)); B = fo(rp(6)); }
    else if (d === 3) { A = fo(rp(12)); B = fo(rp(12)); }
    else if (d === 4) { A = rm(3, 6); B = fo(rp(8)); }
    else { A = rm(3, 5); B = rm(3, 5); }
    const ans = rMul(A.v, B.v);
    const mixed = A.mixed || B.mixed;
    const raw = Fx(A.v.n * B.v.n, A.v.d * B.v.d);
    return {
      topic: 'כפל שברים', text: `כמה זה ${M(`${A.html} × ${B.html}`)} ?`, expr: `${A.dsl} × ${B.dsl}`, answer: ans,
      hint: (mixed ? 'קודם הופכים מספר מעורב לשבר מדומה. ' : '') + 'כופלים מונה במונה ומכנה במכנה, ואז מצמצמים.',
      solution: M(`${A.html} × ${B.html} = ${mixed ? `${impHTML(A.v)} × ${impHTML(B.v)} = ` : ''}${raw} = ${ansHTML(ans)}`)
    };
  };

  g11.fracDiv = d => {
    let A, B;
    if (d === 1) { A = fo(rp(9)); B = wo(ri(2, 6)); }
    else if (d === 2) { A = fo(rp(8)); B = fo(rp(8)); }
    else if (d === 3) { A = wo(ri(2, 9)); B = fo(rp(8)); }
    else if (d === 4) { A = rm(3, 6); B = fo(rp(6)); }
    else { A = rm(3, 5); B = rm(2, 5); }
    const ans = rDiv(A.v, B.v);
    const mixed = A.mixed || B.mixed;
    const recip = Fx(B.v.d, B.v.n);
    return {
      topic: 'חילוק שברים', text: `כמה זה ${M(`${A.html} ÷ ${B.html}`)} ?`, expr: `${A.dsl} ÷ ${B.dsl}`, answer: ans,
      hint: (mixed ? 'קודם הופכים מספר מעורב לשבר מדומה. ' : '') + 'לחלק בשבר = לכפול בשבר ההופכי (הופכים את המחלק "על הראש").',
      solution: M(`${A.html} ÷ ${B.html} = ${impHTML(A.v)} × ${recip} = ${Fx(A.v.n * B.v.d, A.v.d * B.v.n)} = ${ansHTML(ans)}`)
    };
  };

  function addSolution(terms, ops) {
    const L = terms.reduce((acc, t) => lcm(acc, t.d), 1);
    const conv = terms.map(t => F(t.n * L / t.d, L));
    let s = conv[0];
    let tot = terms[0].n * L / terms[0].d;
    ops.forEach((op, i) => {
      s += ` ${op} ${conv[i + 1]}`;
      const v = terms[i + 1].n * L / terms[i + 1].d;
      tot += op === '+' ? v : -v;
    });
    return { s, tot, L };
  }

  g11.fracAdd = d => {
    let parts, ops;
    if (d <= 2) {
      const d1 = ri(2, 6), d2 = d1 * ri(2, 3);
      parts = [fo(R(ri(1, d1 - 1), d1)), fo(R(ri(1, d2 - 1), d2))].map(p => fo(p.v));
      ops = ['+'];
    } else if (d === 3) {
      let a, b; do { a = rp(10); b = rp(10); } while (a.d === b.d);
      const op = pick(['+', MINUS]);
      if (op === MINUS && a.n * b.d < b.n * a.d) [a, b] = [b, a];
      if (rEq(a, b)) return g11.fracAdd(d);
      parts = [fo(a), fo(b)]; ops = [op];
    } else if (d === 4) {
      const A = rm(4, 8), B = pick([rm(2, 8), fo(rp(8))]);
      const op = pick(['+', MINUS]);
      parts = (op === MINUS && rSub(A.v, B.v).n <= 0) ? [B, A] : [A, B];
      if (op === MINUS && rSub(parts[0].v, parts[1].v).n <= 0) return g11.fracAdd(d);
      ops = [op];
    } else {
      let a, b, c;
      do { a = rp(8); b = rp(8); c = rp(8); } while (rSub(rAdd(a, b), c).n <= 0 || a.d === b.d);
      parts = [fo(a), fo(b), fo(c)]; ops = ['+', MINUS];
    }
    let ans = parts[0].v;
    ops.forEach((op, i) => { ans = op === '+' ? rAdd(ans, parts[i + 1].v) : rSub(ans, parts[i + 1].v); });
    const expr = parts.map(p => p.html).reduce((acc, h, i) => acc + ` ${ops[i - 1]} ` + h);
    const dsl = parts.map(p => p.dsl).reduce((acc, h, i) => acc + ` ${ops[i - 1]} ` + h);
    const { s, tot, L } = addSolution(parts.map(p => p.v), ops);
    return {
      topic: 'חיבור וחיסור שברים', text: `כמה זה ${M(expr)} ?`, expr: dsl, answer: ans,
      hint: 'מביאים למכנה משותף, ואז מחברים/מחסרים רק את המונים.',
      solution: M(`${expr} = ${s} = ${F(tot, L)} = ${ansHTML(ans)}`)
    };
  };

  g11.orderOps = d => {
    let expr, ans, sol;
    const t = d <= 2 ? ri(0, 1) : d === 3 ? ri(2, 3) : d === 4 ? ri(4, 5) : ri(6, 7);
    if (t === 0) { const a = ri(2, 20), b = ri(2, 9), c = ri(2, 9); expr = `${a} + ${b} × ${c}`; ans = a + b * c; sol = `${a} + ${b * c} = ${ans}`; }
    else if (t === 1) { const a = ri(3, 9), b = ri(3, 9), c = ri(1, a * b - 1); expr = `${a} × ${b} − ${c}`; ans = a * b - c; sol = `${a * b} − ${c} = ${ans}`; }
    else if (t === 2) { const a = ri(2, 12), b = ri(2, 12), c = ri(2, 6), e = ri(1, (a + b) * c - 1); expr = `(${a} + ${b}) × ${c} − ${e}`; ans = (a + b) * c - e; sol = `${a + b} × ${c} − ${e} = ${(a + b) * c} − ${e} = ${ans}`; }
    else if (t === 3) { const a = ri(2, 9), b = ri(2, 9), c = ri(2, 9), e = ri(2, 9); expr = `${a} × ${b} + ${c} × ${e}`; ans = a * b + c * e; sol = `${a * b} + ${c * e} = ${ans}`; }
    else if (t === 4) { const e = ri(2, 9), k = ri(2, 9), c = e * k; let a, b; do { a = ri(3, 12); b = ri(3, 12); } while (a * b <= k); expr = `${a} × ${b} − ${c} ÷ ${e}`; ans = a * b - k; sol = `${a * b} − ${k} = ${ans}`; }
    else if (t === 5) { const b = ri(2, 9), a = b + ri(1, 9), c = ri(2, 9), e = ri(1, 9); expr = `(${a} − ${b}) × (${c} + ${e})`; ans = (a - b) * (c + e); sol = `${a - b} × ${c + e} = ${ans}`; }
    else if (t === 6) { const a = ri(3, 12), e = ri(1, 6), c = e + ri(1, 6), b = ri(2, 8); expr = `${sup(a, 2)} + ${b} × (${c} − ${e})`; ans = a * a + b * (c - e); sol = `${a * a} + ${b} × ${c - e} = ${a * a} + ${b * (c - e)} = ${ans}`; }
    else { const a = ri(5, 12), b = ri(2, 6), c = ri(2, 6), e = ri(1, 20); if (a * a <= b * c) return g11.orderOps(d); expr = `${sup(a, 2)} − ${b} × ${c} + ${e}`; ans = a * a - b * c + e; sol = `${a * a} − ${b * c} + ${e} = ${ans}`; }
    return {
      topic: 'סדר פעולות', text: `כמה זה ${M(expr)} ?`, expr, answer: R(ans),
      hint: 'קודם סוגריים, אחר כך חזקות, אחר כך כפל וחילוק, ובסוף חיבור וחיסור.',
      solution: M(`${expr} = ${sol}`)
    };
  };

  g11.decimals = d => {
    let expr, ans, hint;
    if (d <= 2) {
      const a = ri(11, 99), b = ri(11, 99);
      expr = `${dec(a, 1)} + ${dec(b, 1)}`; ans = R(a + b, 10);
      hint = 'כתבו את המספרים אחד מתחת לשני כשהנקודות מיושרות.';
    } else if (d === 3) {
      let a = ri(101, 999), b = ri(11, 99);
      if (Math.random() < 0.5) { expr = `${dec(a, 2)} + ${dec(b, 1)}`; ans = R(a + b * 10, 100); }
      else { a = ri(300, 999); expr = `${dec(a, 2)} − ${dec(b, 1)}`; ans = R(a - b * 10, 100); }
      hint = 'יישרו את הנקודות העשרוניות. אפשר להוסיף 0 בסוף כדי שיהיה אותו מספר ספרות.';
    } else if (d === 4) {
      if (Math.random() < 0.5) { const a = ri(1, 9), b = ri(1, 9); expr = `${dec(a, 1)} × ${dec(b, 1)}`; ans = R(a * b, 100); }
      else { const a = pick([25, 75, 5, 15, 35]), b = ri(4, 16); expr = `${dec(a, 2)} × ${b}`; ans = R(a * b, 100); }
      hint = 'כפלו בלי נקודות, ואז ספרו כמה ספרות יש אחרי הנקודה בשני המספרים ביחד.';
    } else {
      const b = ri(2, 9), q = ri(2, 12), a = b * q;
      expr = `${dec(a, 1)} ÷ ${dec(b, 1)}`; ans = R(q);
      hint = 'כפלו את שני המספרים ב-10 כדי להיפטר מהנקודה — התוצאה לא משתנה!';
    }
    return { topic: 'מספרים עשרוניים', text: `כמה זה ${M(expr)} ?`, expr, answer: ans, hint, solution: M(`${expr} = ${decStr(ans)}`) };
  };

  g11.compare = d => {
    let fr;
    do {
      fr = [rp(d >= 4 ? 12 : 8), rp(d >= 4 ? 12 : 8), rp(d >= 4 ? 12 : 8)];
    } while (rEq(fr[0], fr[1]) || rEq(fr[0], fr[2]) || rEq(fr[1], fr[2]));
    const wantMax = d < 4 || Math.random() < 0.5;
    const vals = fr.map(f => f.n / f.d);
    const target = wantMax ? Math.max(...vals) : Math.min(...vals);
    const correct = vals.indexOf(target);
    const L = fr.reduce((a, f) => lcm(a, f.d), 1);
    return {
      topic: 'השוואת שברים', text: `איזה שבר ${wantMax ? 'הכי גדול' : 'הכי קטן'}?`,
      choices: fr.map(f => M(F(f.n, f.d))), correct,
      hint: 'הביאו את כל השברים למכנה משותף — ואז משווים רק את המונים.',
      solution: `במכנה משותף ${L}: ${fr.map(f => M(`${F(f.n, f.d)} = ${F(f.n * L / f.d, L)}`)).join(' , ')}`
    };
  };

  g11.word = d => {
    const T = [];
    T.push({ min: 2, f: () => {
      const den = pick([3, 4, 5, 6]), n = ri(1, den - 1), k = ri(3, 8), tot = den * k;
      const ctx = pick([['בכיתה', 'תלמידים', 'הלכו לטיול'], ['בסל', 'תפוחים', 'היו אדומים'], ['בספרייה של נועה', 'ספרים', 'הם ספרי הרפתקאות']]);
      return { text: `${ctx[0]} ${tot} ${ctx[1]}. ${M(F(n, den))} מהם ${ctx[2]}. כמה זה?`, ans: R(n * k),
        hint: `מצאו קודם ${M(F(1, den))} מ-${tot} (חלקו ב-${den}), ואז כפלו ב-${n}.`,
        sol: M(`${tot} ÷ ${den} = ${k}`) + ' , ' + M(`${k} × ${n} = ${n * k}`) };
    }});
    T.push({ min: 2, f: () => {
      const friends = ri(3, 9), each = ri(4, 15);
      const bagOpts = [2, 3, 4, 5, 6].filter(b => (friends * each) % b === 0);
      const bags = bagOpts.length ? pick(bagOpts) : 1;
      const per = friends * each / bags;
      return { text: `לדני יש ${bags} שקיות, ובכל שקית ${per} סוכריות. הוא חילק את כל הסוכריות שווה בשווה בין ${friends} חברים. כמה סוכריות קיבל כל חבר?`,
        ans: R(each), hint: 'קודם מצאו כמה סוכריות יש בסך הכול, ואז חלקו.',
        sol: M(`${bags} × ${per} = ${bags * per}`) + ' , ' + M(`${bags * per} ÷ ${friends} = ${each}`) };
    }});
    T.push({ min: 3, f: () => {
      const den = pick([2, 3, 4]), n = ri(1, den - 1), m = den * ri(2, 4);
      const ans = R(n * m, den);
      return { text: `לנועה חבל באורך ${M(F(n, den))} מטר. היא חותכת אותו לחתיכות באורך ${M(F(1, m))} מטר כל אחת. כמה חתיכות תקבל?`,
        ans, hint: 'כמה פעמים נכנס החלק הקטן בחבל? זה תרגיל חילוק שברים!',
        sol: M(`${F(n, den)} ÷ ${F(1, m)} = ${F(n, den)} × ${m} = ${ansHTML(ans)}`) };
    }});
    T.push({ min: 3, f: () => {
      const k = ri(2, 5), p = ri(3, 9), m = ri(4, 12);
      return { text: `${k} מחברות עולות ${k * p} ש"ח. כמה יעלו ${m} מחברות?`, ans: R(m * p),
        hint: 'מצאו קודם כמה עולה מחברת אחת.', sol: M(`${k * p} ÷ ${k} = ${p}`) + ' , ' + M(`${p} × ${m} = ${p * m}`) };
    }});
    T.push({ min: 4, f: () => {
      const v = ri(4, 9) * 10, t = pick([R(3, 2), R(5, 2), R(7, 2), R(9, 4), R(5, 4)]);
      const ans = rMul(R(v), t);
      return { text: `מכונית נוסעת במהירות ${v} קמ"ש. כמה קילומטרים תעבור ב-${decStr(t)} שעות?`, ans,
        hint: 'דרך = מהירות × זמן.', sol: M(`${v} × ${decStr(t)} = ${ansHTML(ans)}`) };
    }});
    T.push({ min: 4, f: () => {
      let g; do { g = [ri(60, 100), ri(60, 100), ri(60, 100), ri(60, 100)]; } while (g.reduce((a, b) => a + b) % 4);
      const s = g.reduce((a, b) => a + b);
      return { text: `הציונים של מאיה במבחנים: ${g.join(', ')}. מה הממוצע שלה?`, ans: R(s / 4),
        hint: 'ממוצע = סכום כל הציונים ÷ מספר המבחנים.', sol: M(`(${g.join(' + ')}) ÷ 4 = ${s} ÷ 4 = ${s / 4}`) };
    }});
    T.push({ min: 5, f: () => {
      const a = rp(5), b = rp(4);
      const left = rMul(rSub(R(1), a), rSub(R(1), b));
      return { text: `בפיצה אכלו קודם ${M(F(a.n, a.d))} ממנה. אחר כך אכלו ${M(F(b.n, b.d))} ממה שנשאר. איזה חלק מהפיצה נשאר בסוף?`,
        ans: left, hint: 'אחרי האכילה הראשונה נשאר 1 פחות החלק שנאכל. "חלק ממה שנשאר" = כפל.',
        sol: M(`(1 − ${F(a.n, a.d)}) × (1 − ${F(b.n, b.d)}) = ${F(a.d - a.n, a.d)} × ${F(b.d - b.n, b.d)} = ${ansHTML(left)}`) };
    }});
    const q = pick(T.filter(t => t.min <= d)).f();
    return { topic: 'בעיה מילולית', text: q.text, answer: q.ans, hint: q.hint, solution: q.sol };
  };

  g11.percent = d => {
    if (d === 3) {
      const p = pick([10, 20, 25, 50]), base = 20 * ri(2, 15), ans = base * p / 100;
      return { topic: 'אחוזים', text: `כמה זה ${M(`${p}%`)} מתוך ${base}?`, answer: R(ans),
        hint: `${p}% זה ${M(F(p / gcd(p, 100), 100 / gcd(p, 100)))} מהמספר.`, solution: M(`${base} × ${p} ÷ 100 = ${ans}`) };
    }
    if (d === 4) {
      const p = pick([5, 15, 30, 40, 75, 60]), base = 20 * ri(2, 10), ans = base * p / 100;
      return { topic: 'אחוזים', text: `כמה זה ${M(`${p}%`)} מתוך ${base}?`, answer: R(ans),
        hint: 'מצאו קודם 1% או 10% ואז הרכיבו.', solution: M(`${base} × ${p} ÷ 100 = ${ans}`) };
    }
    const p = pick([10, 20, 25, 30, 50]), base = 20 * ri(3, 20), ans = base * (100 - p) / 100;
    return { topic: 'אחוזים', text: `חולצה עלתה ${base} ש"ח וקיבלה הנחה של ${M(`${p}%`)}. כמה היא עולה עכשיו?`, answer: R(ans),
      hint: 'חשבו כמה שקלים זו ההנחה, והחסירו מהמחיר.', solution: M(`${base} × ${p} ÷ 100 = ${base * p / 100}`) + ' , ' + M(`${base} − ${base * p / 100} = ${ans}`) };
  };

  function rectSVG(w, h, lw, lh) {
    const W = 170, H = Math.max(50, Math.min(110, 170 * h / w));
    return `<svg class="fig" viewBox="0 0 240 ${H + 50}"><rect x="35" y="15" width="${W}" height="${H}" rx="3" class="shape"/>
      <text x="${35 + W / 2}" y="${H + 40}" text-anchor="middle">${lw}</text>
      <text x="22" y="${15 + H / 2 + 5}" text-anchor="middle">${lh}</text></svg>`;
  }
  function triAreaSVG(b, h) {
    return `<svg class="fig" viewBox="0 0 240 150"><polygon points="30,120 210,120 90,20" class="shape"/>
      <line x1="90" y1="20" x2="90" y2="120" class="dash"/><rect x="90" y="110" width="10" height="10" class="tick"/>
      <text x="120" y="142" text-anchor="middle">${b}</text><text x="78" y="78" text-anchor="end">${h}</text></svg>`;
  }

  g11.area = d => {
    if (d === 3) {
      const w = ri(4, 15), h = ri(3, 12);
      const ask = pick(['שטח', 'היקף']);
      const ans = ask === 'שטח' ? w * h : 2 * (w + h);
      return { topic: 'גאומטריה', text: `מה ה${ask} של המלבן? (ס"מ)`, fig: rectSVG(w, h, w, h), answer: R(ans),
        hint: ask === 'שטח' ? 'שטח מלבן = אורך × רוחב.' : 'היקף = סכום כל הצלעות.',
        solution: M(ask === 'שטח' ? `${w} × ${h} = ${ans}` : `2 × (${w} + ${h}) = ${ans}`) };
    }
    if (d === 4) {
      let b, h; do { b = ri(4, 16); h = ri(3, 12); } while ((b * h) % 2);
      return { topic: 'גאומטריה', text: 'מה השטח של המשולש? (סמ"ר)', fig: triAreaSVG(b, h), answer: R(b * h / 2),
        hint: 'שטח משולש = (בסיס × גובה) ÷ 2.', solution: M(`${b} × ${h} ÷ 2 = ${b * h / 2}`) };
    }
    const s = ri(3, 13);
    return { topic: 'גאומטריה', text: `שטח של ריבוע הוא ${s * s} סמ"ר. מה ההיקף שלו?`, answer: R(4 * s),
      hint: 'איזה מספר כפול עצמו נותן את השטח? זו אורך הצלע.', solution: `צלע = ${s} (כי ${M(`${s} × ${s} = ${s * s}`)}), היקף = ${M(`4 × ${s} = ${4 * s}`)}` };
  };

  g11.gcdLcm = d => {
    if (Math.random() < 0.5) {
      const g = ri(2, 12);
      let m, n; do { m = ri(2, 7); n = ri(2, 7); } while (m === n || gcd(m, n) !== 1);
      return { topic: 'מחלקים וכפולות', text: `מה המחלק המשותף הגדול ביותר של ${g * m} ו-${g * n}?`, answer: R(g),
        hint: 'רשמו את המחלקים של כל מספר וחפשו את הגדול ביותר שמופיע בשתי הרשימות.', solution: M(`${g * m} = ${g} × ${m} , ${g * n} = ${g} × ${n}`) + ` ← התשובה ${g}` };
    }
    let a, b; do { a = ri(3, d === 5 ? 15 : 10); b = ri(3, d === 5 ? 15 : 10); } while (a === b || a % b === 0 || b % a === 0);
    const L = lcm(a, b);
    return { topic: 'מחלקים וכפולות', text: `מה הכפולה המשותפת הקטנה ביותר של ${a} ו-${b}?`, answer: R(L),
      hint: `רשמו כפולות של ${Math.max(a, b)} ובדקו מי הראשונה שמתחלקת גם ב-${Math.min(a, b)}.`, solution: `${L} מתחלק גם ב-${a} וגם ב-${b}, וזו הכפולה הראשונה כזו.` };
  };

  g11.pattern = d => {
    let seq, next, hint;
    if (d === 3) { const a = ri(1, 20), s = ri(3, 12); seq = [0, 1, 2, 3].map(i => a + i * s); next = a + 4 * s; hint = 'בכמה גדל המספר בכל צעד?'; }
    else if (d === 4) { const a = ri(1, 5), m = pick([2, 3]); seq = [0, 1, 2, 3].map(i => a * m ** i); next = a * m ** 4; hint = 'בדקו אם כל מספר הוא כפולה של הקודם.'; }
    else { const a = ri(1, 5), s = ri(1, 4); seq = [a]; for (let i = 1; i < 5; i++) seq.push(seq[i - 1] + s + i - 1); next = seq[4]; seq = seq.slice(0, 4); hint = 'בדקו את ההפרשים בין המספרים — הם עצמם יוצרים סדרה!'; }
    return { topic: 'סדרות', text: `מה המספר הבא בסדרה? ${M(seq.join(', ') + ', ?')}`, answer: R(next), hint, solution: `המספר הבא הוא ${next}` };
  };

  g11.negatives = () => {
    const a = ri(2, 15), b = a + ri(1, 15), c = ri(1, 10);
    const expr = `${a} − ${b} + ${c}`;
    const ans = a - b + c;
    return { topic: 'מספרים שליליים', text: `כמה זה ${M(expr)} ?`, expr, answer: R(ans),
      hint: 'דמיינו ציר מספרים: מתחילים ב-' + a + ', הולכים שמאלה ' + b + ' צעדים, ואז ימינה ' + c + '.', solution: M(`${expr} = ${num(a - b)} + ${c} = ${num(ans)}`) };
  };

  const TOPICS11 = [
    { key: 'mult', w: 3, min: 1 }, { key: 'div', w: 3, min: 1 },
    { key: 'fracMul', w: 3, min: 1 }, { key: 'fracDiv', w: 3, min: 1 },
    { key: 'fracAdd', w: 2, min: 2 }, { key: 'orderOps', w: 2, min: 2 },
    { key: 'decimals', w: 1, min: 2 }, { key: 'compare', w: 1, min: 2 },
    { key: 'word', w: 2, min: 2 }, { key: 'percent', w: 1, min: 3 },
    { key: 'area', w: 1, min: 3 }, { key: 'pattern', w: 1, min: 3 },
    { key: 'gcdLcm', w: 1, min: 4 }, { key: 'negatives', w: 1, min: 5 },
  ];

  // ============================================================
  //                       גיל 13 (כיתה ח')
  // ============================================================
  const g13 = {};

  function lin(a, b, v = X) { // a·v + b
    let s = '';
    if (a !== 0) s = a === 1 ? v : a === -1 ? MINUS + v : num(a) + v;
    if (b !== 0) s = s ? s + (b > 0 ? ` + ${b}` : ` ${MINUS} ${-b}`) : num(b);
    return s || '0';
  }

  // ASCII form for EqSteps (q.eq): a·x + b
  const linS = (a, b) => {
    let s = a === 0 ? '' : a === 1 ? 'x' : a === -1 ? '-x' : `${a}x`;
    if (b !== 0) s = s ? s + (b > 0 ? ` + ${b}` : ` - ${-b}`) : String(b);
    return s || '0';
  };
  g13.linEq = d => {
    const q = linEq(d);
    q.eq = q._eq; delete q._eq;
    return q;
  };
  const linEq = d => {
    const x = d <= 1 ? ri(2, 20) : ri(-8, 14);
    if (d === 1) {
      if (Math.random() < 0.5) {
        const a = ri(2, 30);
        return { topic: 'משוואות', text: `פתרו: ${M(`${X} + ${a} = ${x + a}`)}`, answer: R(x), _eq: `x + ${a} = ${x + a}`,
          hint: `העבירו את ${a} לצד השני (מחסרים ${a} משני האגפים).`, solution: M(`${X} = ${x + a} − ${a} = ${x}`) };
      }
      const a = ri(2, 12);
      return { topic: 'משוואות', text: `פתרו: ${M(`${a}${X} = ${a * x}`)}`, answer: R(x), _eq: `${a}x = ${a * x}`,
        hint: `חלקו את שני האגפים ב-${a}.`, solution: M(`${X} = ${a * x} ÷ ${a} = ${x}`) };
    }
    if (d === 2) {
      const a = ri(2, 9), b = nz(-20, 20), c = a * x + b;
      return { topic: 'משוואות', text: `פתרו: ${M(`${lin(a, b)} = ${num(c)}`)}`, answer: R(x), _eq: `${linS(a, b)} = ${c}`,
        hint: 'קודם מעבירים את המספר החופשי לצד השני, אחר כך מחלקים במקדם של x.',
        solution: M(`${a}${X} = ${num(c)} ${b > 0 ? '−' : '+'} ${Math.abs(b)} = ${num(c - b)}`) + '<br>' + M(`${X} = ${num(c - b)} ÷ ${a} = ${num(x)}`) };
    }
    if (d === 3) {
      let a, c; do { a = ri(2, 9); c = ri(1, 9); } while (a === c);
      const b = nz(-15, 15), e = a * x + b - c * x;
      return { topic: 'משוואות', text: `פתרו: ${M(`${lin(a, b)} = ${lin(c, e)}`)}`, answer: R(x), _eq: `${linS(a, b)} = ${linS(c, e)}`,
        hint: 'אספו את כל האיקסים לצד אחד ואת המספרים לצד השני.',
        solution: M(`${lin(a, 0)} − ${lin(c, 0)} = ${num(e)} − ${par(b)}`) + '<br>' + M(`${lin(a - c, 0)} = ${num(e - b)}`) + '<br>' + M(`${X} = ${num(x)}`) };
    }
    if (d === 4) {
      let a, c; do { a = ri(2, 6); c = ri(2, 6); } while (a === c);
      const b = nz(-6, 6), e = nz(-6, 6), f = a * (x + b) - c * (x - e);
      const left = `${a}(${lin(1, b)})`, right = `${c}(${lin(1, -e)})${f === 0 ? '' : f > 0 ? ` + ${f}` : ` − ${-f}`}`;
      return { topic: 'משוואות', text: `פתרו: ${M(`${left} = ${right}`)}`, answer: R(x),
        _eq: `${a}(${linS(1, b)}) = ${c}(${linS(1, -e)})${f === 0 ? '' : f > 0 ? ` + ${f}` : ` - ${-f}`}`,
        hint: 'פתחו סוגריים (כפלו את המספר שבחוץ בכל איבר בפנים), ואז אספו איברים.',
        solution: M(`${lin(a, a * b)} = ${lin(c, -c * e + f)}`) + '<br>' + M(`${lin(a - c, 0)} = ${num(-c * e + f - a * b)}`) + '<br>' + M(`${X} = ${num(x)}`) };
    }
    // d === 5
    if (Math.random() < 0.5) {
      const a = ri(2, 6), k = ri(-5, 9), xx = a * k, b = nz(-10, 10), c = k + b;
      return { topic: 'משוואות', text: `פתרו: ${M(`${F(X, a)} ${b > 0 ? '+' : '−'} ${Math.abs(b)} = ${num(c)}`)}`, answer: R(xx), _eq: `x/${a} ${b > 0 ? '+' : '-'} ${Math.abs(b)} = ${c}`,
        hint: `העבירו את ${Math.abs(b)} לצד השני, ואז כפלו ב-${a}.`,
        solution: M(`${F(X, a)} = ${num(k)}`) + '<br>' + M(`${X} = ${num(k)} × ${a} = ${num(xx)}`) };
    }
    const a = ri(2, 8), b = nz(-12, 12);
    let c; do { c = ri(-20, 25); } while ((c - b) % a === 0);
    const ans = R(c - b, a);
    return { topic: 'משוואות', text: `פתרו: ${M(`${lin(a, b)} = ${num(c)}`)}<div class="note">התשובה יכולה להיות שבר — כתבו למשל 7/2</div>`, answer: ans, _eq: `${linS(a, b)} = ${c}`,
      hint: 'אותו דבר כמו תמיד — רק שהתשובה לא יוצאת שלמה.',
      solution: M(`${a}${X} = ${num(c - b)}`) + '<br>' + M(`${X} = ${F(num(c - b), a)} = ${ansHTML(ans)}`) };
  };

  g13.ratio = d => {
    if (d === 1) {
      const pair = pick([['חתולים', 'כלבים'], ['בנים', 'בנות'], ['תפוחים', 'תפוזים'], ['עפרונות', 'עטים']]);
      let a, b; do { a = ri(1, 7); b = ri(2, 9); } while (a === b || gcd(a, b) !== 1);
      const k = ri(2, 8);
      return { topic: 'יחס ופרופורציה', text: `היחס בין ${pair[0]} ל${pair[1]} הוא ${M(`${a} : ${b}`)}. יש ${a * k} ${pair[0]}. כמה ${pair[1]} יש?`, answer: R(b * k),
        hint: `פי כמה ${a * k} גדול מ-${a}? הכפילו גם את ${b} באותו מספר.`, solution: M(`${a * k} ÷ ${a} = ${k}`) + ' , ' + M(`${b} × ${k} = ${b * k}`) };
    }
    if (d === 2) {
      let p, q; do { p = ri(1, 9); q = ri(2, 9); } while (gcd(p, q) !== 1 || p === q);
      const m1 = ri(2, 5), m2 = ri(2, 6);
      const B = p * m1, C = q * m1, A = q * m2, ans = p * m2;
      return { topic: 'יחס ופרופורציה', text: `מצאו את ${X}: ${M(`${F(X, A)} = ${F(B, C)}`)}`, answer: R(ans),
        hint: 'כפל בהצלבה: x כפול המכנה מצד ימין = המונה מצד ימין כפול המכנה של x.', solution: M(`${X} = ${B} × ${A} ÷ ${C} = ${ans}`) };
    }
    if (d === 3) {
      let a, b; do { a = ri(1, 7); b = ri(2, 9); } while (a === b || gcd(a, b) !== 1);
      const k = ri(5, 30), tot = (a + b) * k;
      const names = shuffle(['רון', 'גל', 'שירה', 'עומר', 'נועה', 'איתי']).slice(0, 2);
      return { topic: 'יחס ופרופורציה', text: `${names[0]} ו${names[1]} חילקו ${tot} ש"ח ביחס ${M(`${a} : ${b}`)} (${names[0]} : ${names[1]}). כמה קיבל/ה ${names[1]}?`, answer: R(b * k),
        hint: `כמה "חלקים" יש בסך הכול? (${a} + ${b}). מצאו כמה שווה חלק אחד.`,
        solution: M(`${tot} ÷ ${a + b} = ${k}`) + ' (חלק אחד) , ' + M(`${b} × ${k} = ${b * k}`) };
    }
    if (d === 4) {
      if (Math.random() < 0.5) {
        const S = pick([10000, 20000, 25000, 50000, 100000]), c = ri(2, 12);
        const ans = R(c * S, 100000);
        return { topic: 'יחס ופרופורציה', text: `קנה המידה של מפה הוא ${M(`1 : ${S.toLocaleString('en')}`)}. המרחק במפה בין שני כפרים הוא ${c} ס"מ. מה המרחק האמיתי בקילומטרים?`, answer: ans,
          hint: '1 ק"מ = 100,000 ס"מ.', solution: M(`${c} × ${S} = ${c * S}`) + ' ס"מ = ' + M(ansHTML(ans)) + ' ק"מ' };
      }
      const r = [ri(1, 5), ri(1, 5), ri(1, 5)], k = ri(3, 15), s = r[0] + r[1] + r[2], tot = s * k, i = ri(0, 2);
      const lbl = ['הראשון', 'השני', 'השלישי'];
      return { topic: 'יחס ופרופורציה', text: `${tot} גולות חולקו בין שלושה ילדים ביחס ${M(r.join(' : '))}. כמה גולות קיבל הילד ${lbl[i]}?`, answer: R(r[i] * k),
        hint: 'חברו את כל החלקים כדי לדעת לכמה חלקים מחלקים.', solution: M(`${tot} ÷ ${s} = ${k}`) + ' , ' + M(`${r[i]} × ${k} = ${r[i] * k}`) };
    }
    if (Math.random() < 0.5) {
      const w1 = pick([2, 3, 4, 6, 8, 12]), days = ri(3, 15), work = w1 * days;
      const opts = [2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24].filter(w => w !== w1 && work % w === 0);
      if (!opts.length) return g13.ratio(d);
      const w2 = pick(opts);
      return { topic: 'יחס ופרופורציה', text: `${w1} פועלים בונים גדר ב-${days} ימים. בכמה ימים יבנו את אותה גדר ${w2} פועלים (באותו קצב)?`, answer: R(work / w2),
        hint: 'יותר פועלים ← פחות ימים (יחס הפוך). חשבו כמה "ימי עבודה" צריך בסך הכול.',
        solution: M(`${w1} × ${days} = ${work}`) + ' ימי עבודה , ' + M(`${work} ÷ ${w2} = ${work / w2}`) };
    }
    const p1 = pick([2, 4, 6, 8]), g = pick([150, 200, 250, 300, 120]), p2 = ri(3, 12);
    const ans = R(g * p2, p1);
    return { topic: 'יחס ופרופורציה', text: `מתכון לעוגה ל-${p1} אנשים דורש ${g} גרם קמח. כמה גרם קמח צריך ל-${p2} אנשים?`, answer: ans,
      hint: 'כמה קמח לאדם אחד?', solution: M(`${g} ÷ ${p1} × ${p2} = ${ansHTML(ans)}`) };
  };

  function triSVG(la, lb, lc) {
    return `<svg class="fig" viewBox="0 0 240 160"><polygon points="45,15 45,125 205,125" class="shape"/>
      <rect x="45" y="113" width="12" height="12" class="tick"/>
      <text x="32" y="75" text-anchor="end">${la}</text>
      <text x="125" y="150" text-anchor="middle">${lb}</text>
      <text x="138" y="62" text-anchor="start">${lc}</text></svg>`;
  }
  const TRIPLES_EASY = [[3, 4, 5], [6, 8, 10]];
  const TRIPLES_MED = [[5, 12, 13], [8, 15, 17], [7, 24, 25], [9, 12, 15], [20, 21, 29], [12, 16, 20]];

  g13.pythag = d => {
    const hint = 'משפט פיתגורס: במשולש ישר-זווית, a² + b² = c² (c — היתר, הצלע מול הזווית הישרה).';
    if (d <= 3) {
      let t;
      if (d === 3) t = pick(TRIPLES_MED);
      else { const k = ri(1, 3), base = pick(TRIPLES_EASY); t = base.map(v => v * (base[0] === 6 ? 1 : k)); }
      if (Math.random() < 0.5) [t[0], t[1]] = [t[1], t[0]];
      const [a, b, c] = t;
      const findHyp = d === 1 || (d === 3 && Math.random() < 0.5);
      if (findHyp) {
        return { topic: 'משפט פיתגורס', text: 'מצאו את אורך היתר (הצלע המסומנת ב-?)', fig: triSVG(a, b, '?'), answer: R(c), hint,
          solution: M(`${sup(a, 2)} + ${sup(b, 2)} = ${a * a} + ${b * b} = ${c * c}`) + ' , ' + M(`√${c * c} = ${c}`) };
      }
      return { topic: 'משפט פיתגורס', text: 'מצאו את אורך הניצב המסומן ב-?', fig: triSVG('?', b, c), answer: R(a), hint,
        solution: M(`${sup(c, 2)} − ${sup(b, 2)} = ${c * c} − ${b * b} = ${a * a}`) + ' , ' + M(`√${a * a} = ${a}`) };
    }
    if (d === 4) {
      const t = pick([...TRIPLES_MED, [3, 4, 5].map(v => v * 2), [3, 4, 5].map(v => v * 3)]);
      const kind = ri(0, 2);
      if (kind === 0) {
        return { topic: 'משפט פיתגורס', text: `סולם באורך ${t[2]} מטר נשען על קיר. רגל הסולם נמצאת ${t[0]} מטר מהקיר. לאיזה גובה מגיע הסולם על הקיר?`, answer: R(t[1]), hint,
          solution: M(`√(${sup(t[2], 2)} − ${sup(t[0], 2)}) = √${t[2] ** 2 - t[0] ** 2} = ${t[1]}`) };
      }
      if (kind === 1) {
        return { topic: 'משפט פיתגורס', text: `מלבן שאורכו ${t[1]} ס"מ ורוחבו ${t[0]} ס"מ. מה אורך האלכסון שלו?`, fig: rectSVG(t[1], t[0], t[1], t[0]).replace('</svg>', '<line x1="35" y1="15" x2="205" y2="' + (15 + Math.max(50, Math.min(110, 170 * t[0] / t[1]))) + '" class="dash"/></svg>'), answer: R(t[2]), hint,
          solution: M(`√(${sup(t[1], 2)} + ${sup(t[0], 2)}) = √${t[2] ** 2} = ${t[2]}`) };
      }
      return { topic: 'משפט פיתגורס', text: `יעל הלכה ${t[0]} ק"מ צפונה ואז ${t[1]} ק"מ מזרחה. מה המרחק בקו ישר בינה לבין נקודת ההתחלה?`, answer: R(t[2]), hint,
        solution: M(`√(${sup(t[0], 2)} + ${sup(t[1], 2)}) = √${t[2] ** 2} = ${t[2]}`) };
    }
    if (Math.random() < 0.5) {
      const t = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]]);
      const x1 = ri(-5, 5), y1 = ri(-5, 5), sx = pick([1, -1]), sy = pick([1, -1]);
      const x2 = x1 + sx * t[0], y2 = y1 + sy * t[1];
      return { topic: 'משפט פיתגורס', text: `מה המרחק בין הנקודות ${M(`(${num(x1)}, ${num(y1)})`)} ו-${M(`(${num(x2)}, ${num(y2)})`)} ?`, answer: R(t[2]),
        hint: 'ההפרש ב-x וההפרש ב-y הם הניצבים של משולש ישר-זווית.',
        solution: `הפרשים: ${t[0]} ו-${t[1]} ← ` + M(`√(${t[0] ** 2} + ${t[1] ** 2}) = ${t[2]}`) };
    }
    const box = pick([[1, 2, 2, 3], [2, 3, 6, 7], [1, 4, 8, 9], [2, 6, 9, 11], [4, 4, 7, 9], [2, 10, 11, 15]]);
    return { topic: 'משפט פיתגורס', text: `לקופסה (תיבה) מידות ${box[0]} × ${box[1]} × ${box[2]} ס"מ. מה אורך האלכסון הפנימי שלה (מפינה לפינה הרחוקה)?`, answer: R(box[3]),
      hint: 'השתמשו בפיתגורס פעמיים: קודם אלכסון הבסיס, ואחר כך עם הגובה. או ישר: √(a² + b² + c²).',
      solution: M(`√(${box[0] ** 2} + ${box[1] ** 2} + ${box[2] ** 2}) = √${box[3] ** 2} = ${box[3]}`) };
  };

  g13.powers = d => {
    if (d === 1) {
      const a = ri(2, 15);
      if (Math.random() < 0.5) return { topic: 'חזקות ושורשים', text: `כמה זה ${M(sup(a, 2))} ?`, expr: sup(a, 2), answer: R(a * a), hint: `${sup(a, 2)} = ${a} × ${a}`, solution: M(`${a} × ${a} = ${a * a}`) };
      return { topic: 'חזקות ושורשים', text: `כמה זה ${M(`√${a * a}`)} ?`, expr: `√${a * a}`, answer: R(a), hint: `איזה מספר כפול עצמו נותן ${a * a}?`, solution: M(`${a} × ${a} = ${a * a}`) + ` ולכן התשובה ${a}` };
    }
    if (d === 2) {
      const [b, e] = pick([[2, ri(3, 10)], [3, ri(2, 5)], [ri(4, 6), 3], [10, ri(2, 6)], [5, 3]]);
      return { topic: 'חזקות ושורשים', text: `כמה זה ${M(sup(b, e))} ?`, expr: sup(b, e), answer: R(b ** e), hint: `כפלו את ${b} בעצמו ${e} פעמים.`, solution: M(`${Array(e).fill(b).join(' × ')} = ${b ** e}`) };
    }
    if (d === 3) {
      const k = ri(0, 2);
      if (k === 0) { const a = ri(2, 5), e = ri(2, 4); const ans = (-a) ** e;
        return { topic: 'חזקות ושורשים', text: `כמה זה ${M(sup(`(${MINUS}${a})`, e))} ?`, expr: sup(`(${MINUS}${a})`, e), answer: R(ans), hint: 'שלילי בחזקה זוגית ← חיובי. בחזקה אי-זוגית ← שלילי.', solution: M(`${Array(e).fill(`(${MINUS}${a})`).join(' × ')} = ${num(ans)}`) }; }
      if (k === 1) { const a = ri(2, 9);
        return { topic: 'חזקות ושורשים', text: `כמה זה ${M(`${MINUS}${sup(a, 2)}`)} ? <div class="note">שימו לב — אין סוגריים!</div>`, expr: `${MINUS}${sup(a, 2)}`, answer: R(-a * a), hint: 'בלי סוגריים, החזקה חלה רק על המספר — המינוס נשאר בחוץ.', solution: M(`${MINUS}(${a} × ${a}) = ${num(-a * a)}`) }; }
      const a = ri(2, 9), b = ri(2, 9);
      return { topic: 'חזקות ושורשים', text: `כמה זה ${M(`√${a * a} + ${sup(b, 2)}`)} ?`, expr: `√${a * a} + ${sup(b, 2)}`, answer: R(a + b * b), hint: 'חשבו כל חלק בנפרד.', solution: M(`${a} + ${b * b} = ${a + b * b}`) };
    }
    if (d === 4) {
      const b = pick([2, 3, 5, 7, 'a']), m = ri(2, 9), n = ri(2, 7), k = ri(0, 2);
      if (k === 0) return { topic: 'חוקי חזקות', text: `${M(`${sup(b, m)} × ${sup(b, n)} = ${sup(b, '?')}`)} &nbsp; מה המעריך?`, answer: R(m + n), hint: 'בכפל חזקות עם אותו בסיס — מחברים מעריכים.', solution: M(`${m} + ${n} = ${m + n}`) };
      if (k === 1) return { topic: 'חוקי חזקות', text: `${M(`(${sup(b, m)})<sup>${n}</sup> = ${sup(b, '?')}`)} &nbsp; מה המעריך?`, answer: R(m * n), hint: 'חזקה של חזקה — כופלים מעריכים.', solution: M(`${m} × ${n} = ${m * n}`) };
      const mm = m + n;
      return { topic: 'חוקי חזקות', text: `${M(`${sup(b, mm)} ÷ ${sup(b, n)} = ${sup(b, '?')}`)} &nbsp; מה המעריך?`, answer: R(m), hint: 'בחילוק חזקות עם אותו בסיס — מחסרים מעריכים.', solution: M(`${mm} − ${n} = ${m}`) };
    }
    const a = ri(2, 3), e = ri(2, 4), b = ri(2, 5), s = ri(2, 12);
    const ans = a ** e * b * b - s;
    return { topic: 'חזקות ושורשים', text: `כמה זה ${M(`${sup(a, e)} × ${sup(b, 2)} − √${s * s}`)} ?`, expr: `${sup(a, e)} × ${sup(b, 2)} − √${s * s}`, answer: R(ans), hint: 'חשבו קודם את החזקות והשורש, אחר כך כפל, ובסוף חיסור.', solution: M(`${a ** e} × ${b * b} − ${s} = ${a ** e * b * b} − ${s} = ${num(ans)}`) };
  };

  g13.negatives = d => {
    if (d === 1) {
      const a = ri(2, 20), b = ri(2, 20);
      const v = pick([[`${MINUS}${a} + ${b}`, -a + b], [`${a} − ${a + b}`, -b], [`${MINUS}${a} − ${b}`, -a - b]]);
      return { topic: 'מספרים מכוונים', text: `כמה זה ${M(v[0])} ?`, expr: v[0], answer: R(v[1]), hint: 'חשבו על ציר המספרים: פלוס ← ימינה, מינוס ← שמאלה.', solution: M(`${v[0]} = ${num(v[1])}`) };
    }
    if (d === 2) {
      const a = ri(2, 12), b = ri(2, 12);
      const v = pick([[`(${MINUS}${a}) × (${MINUS}${b})`, a * b], [`(${MINUS}${a}) × ${b}`, -a * b], [`(${MINUS}${a * b}) ÷ ${b}`, -a], [`(${MINUS}${a * b}) ÷ (${MINUS}${a})`, b], [`${a} − (${MINUS}${b})`, a + b]]);
      return { topic: 'מספרים מכוונים', text: `כמה זה ${M(v[0])} ?`, expr: v[0], answer: R(v[1]), hint: 'מינוס כפול מינוס = פלוס. מינוס כפול פלוס = מינוס. "מינוס מינוס" הופך לפלוס.', solution: M(`${v[0]} = ${num(v[1])}`) };
    }
    const a = ri(2, 6), b = ri(1, 5), c = b + ri(1, 8), e = ri(1, 9);
    const ans = -a * (b - c) - e;
    const expr = `${MINUS}${a} × (${b} − ${c}) + (${MINUS}${e})`;
    return { topic: 'מספרים מכוונים', text: `כמה זה ${M(expr)} ?`, expr, answer: R(ans), hint: 'קודם סוגריים, שימו לב לסימנים.', solution: M(`${MINUS}${a} × (${num(b - c)}) − ${e} = ${-a * (b - c)} − ${e} = ${num(ans)}`) };
  };

  g13.percentChange = d => {
    if (d <= 2) {
      const p = pick([10, 15, 20, 25, 30, 40, 60, 75]), base = 20 * ri(2, 20), ans = base * p / 100;
      return { topic: 'אחוזים', text: `כמה זה ${M(`${p}%`)} מתוך ${base}?`, answer: R(ans), hint: 'מספר × אחוז ÷ 100.', solution: M(`${base} × ${p} ÷ 100 = ${ans}`) };
    }
    if (d === 3) {
      const up = Math.random() < 0.5, p = pick([10, 20, 25, 30, 40, 50]), base = 20 * ri(3, 25);
      const ans = base * (100 + (up ? p : -p)) / 100;
      return { topic: 'אחוזים', text: `מחיר של אופניים היה ${base} ש"ח. המחיר ${up ? 'עלה' : 'ירד'} ב-${M(`${p}%`)}. מה המחיר החדש?`, answer: R(ans),
        hint: up ? `המחיר החדש הוא ${100 + p}% מהמחיר הישן.` : `המחיר החדש הוא ${100 - p}% מהמחיר הישן.`, solution: M(`${base} × ${(100 + (up ? p : -p)) / 100} = ${ans}`) };
    }
    if (d === 4) {
      const b = pick([20, 25, 40, 50, 80, 200, 400]), p = 5 * ri(1, 19);
      if ((b * p) % 100) return g13.percentChange(d);
      const a = b * p / 100;
      return { topic: 'אחוזים', text: `במבחן היו ${b} שאלות ודנה ענתה נכון על ${a}. כמה אחוזים מהשאלות היא ענתה נכון?`, answer: R(p),
        hint: 'אחוז = (חלק ÷ שלם) × 100.', solution: M(`${a} ÷ ${b} × 100 = ${p}%`) };
    }
    const p = pick([10, 20, 25, 40, 50]), orig = 20 * ri(3, 30), now = orig * (100 - p) / 100;
    if (now % 1) return g13.percentChange(d);
    return { topic: 'אחוזים', text: `אחרי הנחה של ${M(`${p}%`)} מחיר המשחק הוא ${now} ש"ח. מה היה המחיר המקורי?`, answer: R(orig),
      hint: `${now} ש"ח הם ${100 - p}% מהמחיר המקורי. מצאו 1% ואז 100%.`, solution: M(`${now} ÷ ${100 - p} × 100 = ${orig}`) };
  };

  g13.evalExpr = d => {
    if (d === 2) {
      const a = ri(2, 9), b = nz(-10, 10), x = ri(1, 10);
      return { topic: 'ביטויים אלגבריים', text: `מה ערך הביטוי ${M(lin(a, b))} כאשר ${M(`${X} = ${x}`)} ?`, expr: `${a} × ${x} ${b > 0 ? '+' : '−'} ${Math.abs(b)}`, answer: R(a * x + b), hint: 'הציבו את המספר במקום x.', solution: M(`${a} × ${x} ${b > 0 ? '+' : '−'} ${Math.abs(b)} = ${num(a * x + b)}`) };
    }
    if (d === 3) {
      const a = ri(2, 4), b = ri(1, 6), x = ri(-5, -1);
      const ans = a * x * x - b * x;
      return { topic: 'ביטויים אלגבריים', text: `מה ערך הביטוי ${M(`${a}${X}<sup>2</sup> − ${b}${X}`)} כאשר ${M(`${X} = ${num(x)}`)} ?`, expr: `${a} × ${sup(`(${num(x)})`, 2)} − ${b} × (${num(x)})`, answer: R(ans),
        hint: 'הציבו בסוגריים! (−3)² = 9.', solution: M(`${a} × (${num(x)})<sup>2</sup> − ${b} × (${num(x)}) = ${a * x * x} + ${-b * x} = ${num(ans)}`) };
    }
    if (d === 4) {
      const a = ri(-5, 6), b = ri(-5, 6);
      const ans = 3 * a - 2 * b + a * b;
      return { topic: 'ביטויים אלגבריים', text: `מה ערך הביטוי ${M('3<i>a</i> − 2<i>b</i> + <i>ab</i>')} כאשר ${M(`<i>a</i> = ${num(a)} , <i>b</i> = ${num(b)}`)} ?`, expr: `3 × ${par(a)} − 2 × ${par(b)} + ${par(a)} × ${par(b)}`, answer: R(ans),
        hint: 'הציבו כל משתנה בסוגריים, ושימו לב לסימנים.', solution: M(`3·${par(a)} − 2·${par(b)} + ${par(a)}·${par(b)} = ${num(3 * a)} ${-2 * b >= 0 ? '+' : '−'} ${Math.abs(2 * b)} ${a * b >= 0 ? '+' : '−'} ${Math.abs(a * b)} = ${num(ans)}`) };
    }
    const x = ri(-5, 6), y = ri(-5, 6);
    const ans = (x - y) ** 2 - x * y;
    return { topic: 'ביטויים אלגבריים', text: `מה ערך הביטוי ${M(`(${X} − ${Y})<sup>2</sup> − ${X}${Y}`)} כאשר ${M(`${X} = ${num(x)} , ${Y} = ${num(y)}`)} ?`, expr: `${sup(`(${num(x)} − ${par(y)})`, 2)} − ${par(x)} × ${par(y)}`, answer: R(ans),
      hint: 'קודם הסוגריים, אחר כך החזקה.', solution: M(`(${num(x - y)})<sup>2</sup> − (${num(x * y)}) = ${(x - y) ** 2} ${x * y > 0 ? '−' : '+'} ${Math.abs(x * y)} = ${num(ans)}`) };
  };

  g13.angles = d => {
    if (d === 2) {
      const a = ri(25, 90), b = ri(20, 150 - a);
      return { topic: 'זוויות', text: `במשולש שתי זוויות הן ${a}° ו-${b}°. מה גודל הזווית השלישית?`, answer: R(180 - a - b), hint: 'סכום הזוויות במשולש הוא 180°.', solution: M(`180 − ${a} − ${b} = ${180 - a - b}`) };
    }
    if (d === 3) {
      const apex = 2 * ri(10, 70);
      return { topic: 'זוויות', text: `במשולש שווה-שוקיים זווית הראש היא ${apex}°. מה גודל כל אחת מזוויות הבסיס?`, answer: R((180 - apex) / 2), hint: 'זוויות הבסיס שוות, וסכום כל הזוויות 180°.', solution: M(`(180 − ${apex}) ÷ 2 = ${(180 - apex) / 2}`) };
    }
    if (d === 4) {
      const n = ri(5, 12);
      return { topic: 'זוויות', text: `מה סכום הזוויות הפנימיות במצולע בעל ${n} צלעות?`, answer: R((n - 2) * 180), hint: 'אפשר לחלק מצולע בן n צלעות ל-(n − 2) משולשים.', solution: M(`(${n} − 2) × 180 = ${(n - 2) * 180}`) };
    }
    const n = pick([5, 6, 8, 9, 10, 12]);
    return { topic: 'זוויות', text: `מה גודלה של כל זווית פנימית במצולע משוכלל בעל ${n} צלעות?`, answer: R((n - 2) * 180 / n), hint: 'מצאו את סכום הזוויות, וחלקו במספר הזוויות.', solution: M(`(${n} − 2) × 180 ÷ ${n} = ${(n - 2) * 180 / n}`) };
  };

  g13.sequence = d => {
    const a1 = ri(-10, 15), s = nz(-6, 9);
    const terms = [0, 1, 2, 3].map(i => a1 + i * s);
    if (d === 5 && Math.random() < 0.6) {
      const n = ri(12, 40), v = a1 + (n - 1) * s;
      return { topic: 'סדרות', text: `בסדרה ${M(terms.map(num).join(', ') + ', ...')} — באיזה מקום נמצא האיבר ${M(num(v))} ?`, answer: R(n),
        hint: 'האיבר במקום n הוא: האיבר הראשון + (n − 1) × ההפרש.', solution: M(`${num(a1)} + (n − 1) × ${par(s)} = ${num(v)}`) + ` ← ${M(`n = ${n}`)}` };
    }
    const n = ri(10, 30), v = a1 + (n - 1) * s;
    return { topic: 'סדרות', text: `הסדרה: ${M(terms.map(num).join(', ') + ', ...')} . מה האיבר ה-${n} בסדרה?`, answer: R(v),
      hint: 'ההפרש בין שני איברים קבוע. האיבר במקום n = הראשון + (n − 1) × ההפרש.', solution: M(`${num(a1)} + ${n - 1} × ${par(s)} = ${num(v)}`) };
  };

  g13.probability = d => {
    if (d === 3) {
      const r = ri(1, 8), b = ri(1, 8), g = ri(1, 8), tot = r + b + g;
      const c = pick([['אדום', r], ['כחול', b], ['ירוק', g]]);
      return { topic: 'הסתברות', text: `בשקית ${r} כדורים אדומים, ${b} כחולים ו-${g} ירוקים. מוציאים כדור אחד באקראי. מה ההסתברות שהוא ${c[0]}? (כתבו כשבר)`, answer: R(c[1], tot),
        hint: 'הסתברות = מספר האפשרויות הרצויות ÷ מספר כל האפשרויות.', solution: M(`${F(c[1], tot)} = ${rHTML(R(c[1], tot))}`) };
    }
    if (d === 4) {
      const q = pick([
        ['מטילים קובייה. מה ההסתברות לקבל מספר ראשוני?', R(3, 6), 'המספרים הראשוניים בקובייה: 2, 3, 5.'],
        ['מטילים קובייה. מה ההסתברות לקבל מספר גדול מ-4?', R(2, 6), 'רק 5 ו-6.'],
        ['מטילים שני מטבעות. מה ההסתברות ששניהם יראו "עץ"?', R(1, 4), 'האפשרויות: עץ-עץ, עץ-פלי, פלי-עץ, פלי-פלי.'],
        ['מטילים קובייה. מה ההסתברות לקבל מספר שמתחלק ב-3?', R(2, 6), '3 ו-6.'],
      ]);
      return { topic: 'הסתברות', text: q[0] + ' (כתבו כשבר)', answer: q[1], hint: q[2], solution: `התשובה: ${M(rHTML(q[1]))}` };
    }
    const q = pick([
      ['מטילים שתי קוביות. מה ההסתברות שסכום המספרים יהיה 7?', R(6, 36), 'יש 36 צירופים. אילו מהם נותנים 7? (1,6), (2,5)...'],
      ['מטילים שתי קוביות. מה ההסתברות ששתיהן יראו אותו מספר?', R(6, 36), 'יש 36 צירופים, ו-6 מהם "כפולים".'],
      ['מטילים שלושה מטבעות. מה ההסתברות שכולם יראו "פלי"?', R(1, 8), 'כל מטבע: חצי. כופלים: ½ × ½ × ½.'],
      ['מטילים שתי קוביות. מה ההסתברות שסכום המספרים יהיה 10 או יותר?', R(6, 36), '(4,6),(5,5),(6,4),(5,6),(6,5),(6,6).'],
    ]);
    return { topic: 'הסתברות', text: q[0] + ' (כתבו כשבר)', answer: q[1], hint: q[2], solution: `התשובה: ${M(rHTML(q[1]))}` };
  };

  g13.linFunc = d => {
    if (d === 3) {
      const x1 = ri(-5, 3), m = nz(-4, 5), dx = ri(1, 5), y1 = ri(-6, 6);
      const x2 = x1 + dx, y2 = y1 + m * dx;
      return { topic: 'פונקציה קווית', text: `מה השיפוע של הישר שעובר בנקודות ${M(`(${num(x1)}, ${num(y1)})`)} ו-${M(`(${num(x2)}, ${num(y2)})`)} ?`, answer: R(m),
        hint: 'שיפוע = (הפרש ה-y) ÷ (הפרש ה-x).', solution: M(`(${num(y2)} − ${par(y1)}) ÷ (${num(x2)} − ${par(x1)}) = ${num(y2 - y1)} ÷ ${dx} = ${num(m)}`) };
    }
    if (d === 4) {
      const m = nz(-4, 5), b = ri(-8, 8), x = ri(-4, 6);
      return { topic: 'פונקציה קווית', text: `נתונה הפונקציה ${M(`${Y} = ${lin(m, b)}`)}. מה ערך ${M(Y)} כאשר ${M(`${X} = ${num(x)}`)} ?`, answer: R(m * x + b),
        hint: 'הציבו את x בפונקציה.', solution: M(`${Y} = ${num(m)} × ${par(x)} ${b >= 0 ? '+' : '−'} ${Math.abs(b)} = ${num(m * x + b)}`) };
    }
    const m = nz(-5, 5), b = nz(-12, 12), ans = R(-b, m);
    return { topic: 'פונקציה קווית', text: `באיזה ערך של ${M(X)} הישר ${M(`${Y} = ${lin(m, b)}`)} חותך את ציר ה-${M(X)} ? (אפשר שבר)`, answer: ans,
      hint: 'על ציר ה-x מתקיים y = 0. פתרו את המשוואה.', solution: M(`0 = ${lin(m, b)}`) + ' ← ' + M(`${X} = ${ansHTML(ans)}`) };
  };

  g13.systems = d => {
    const x = ri(-5, 10), y = ri(-5, 10);
    const askX = Math.random() < 0.5;
    const target = askX ? x : y;
    const lbl = askX ? X : Y;
    if (d === 4) {
      const s = x + y, t = x - y;
      return { topic: 'מערכת משוואות', text: `פתרו את המערכת ומצאו את ${M(lbl)}:<div class="sys">${M(`${X} + ${Y} = ${num(s)}`)}<br>${M(`${X} − ${Y} = ${num(t)}`)}</div>`, answer: R(target),
        hint: 'חברו את שתי המשוואות — ה-y "ייעלם".', solution: M(`2${X} = ${num(s + t)}`) + ' ← ' + M(`${X} = ${x}`) + ' , ' + M(`${Y} = ${num(s)} − ${par(x)} = ${y}`) };
    }
    let a, b, c, e;
    do { a = ri(1, 5); b = nz(-4, 5); c = ri(1, 5); e = nz(-4, 5); } while (a * e - b * c === 0);
    const r1 = a * x + b * y, r2 = c * x + e * y;
    return { topic: 'מערכת משוואות', text: `פתרו את המערכת ומצאו את ${M(lbl)}:<div class="sys">${M(`${lin(a, 0)} ${b > 0 ? '+' : '−'} ${Math.abs(b) === 1 ? '' : Math.abs(b)}${Y} = ${num(r1)}`)}<br>${M(`${lin(c, 0)} ${e > 0 ? '+' : '−'} ${Math.abs(e) === 1 ? '' : Math.abs(e)}${Y} = ${num(r2)}`)}</div>`, answer: R(target),
      hint: 'שיטת השוואת מקדמים: כפלו משוואה (או שתיהן) כך שלאחד המשתנים יהיה אותו מקדם, ואז חסרו. או: בודדו משתנה והציבו.',
      solution: `הפתרון: ${M(`${X} = ${num(x)} , ${Y} = ${num(y)}`)}<br>בדיקה: ${M(`${a}·${par(x)} + ${par(b)}·${par(y)} = ${num(r1)}`)} ✔` };
  };

  g13.inequality = d => {
    const a = ri(2, 7), b = nz(-12, 12), c = ri(-10, 30);
    if (d === 4 || Math.random() < 0.5) {
      const bound = (c - b) / a, ans = Math.floor(bound) + 1;
      return { topic: 'אי-שוויונים', text: `מה המספר השלם הקטן ביותר שמקיים ${M(`${lin(a, b)} > ${num(c)}`)} ?`, answer: R(ans),
        hint: 'פתרו כמו משוואה, ואז חשבו: איזה מספר שלם ראשון גדול מהתוצאה?', solution: M(`${a}${X} > ${num(c - b)}`) + ' ← ' + M(`${X} > ${rHTML(R(c - b, a))}`) + ` ← התשובה ${num(ans)}` };
    }
    // מקדם שלילי — הופכים את סימן אי-השוויון
    const bound = R(c - b, -a);
    const ans = Math.ceil((c - b) / -a) - 1;
    return { topic: 'אי-שוויונים', text: `מה המספר השלם הגדול ביותר שמקיים ${M(`${lin(-a, b)} > ${num(c)}`)} ?`, answer: R(ans),
      hint: 'זהירות! כשמחלקים במספר שלילי — סימן אי-השוויון מתהפך.', solution: M(`${MINUS}${a}${X} > ${num(c - b)}`) + ' ← ' + M(`${X} &lt; ${rHTML(bound)}`) + ` ← התשובה ${num(ans)}` };
  };

  g13.circle = d => {
    const r = ri(1, 10), area = Math.random() < 0.5;
    const ans = area ? R(314 * r * r, 100) : R(2 * 314 * r, 100);
    return { topic: 'מעגל', text: `מה ${area ? 'השטח' : 'ההיקף'} של מעגל שרדיוסו ${r} ס"מ? (השתמשו ב-${M('π = 3.14')})`, answer: ans,
      hint: area ? 'שטח מעגל = π × r².' : 'היקף מעגל = 2 × π × r.', solution: M(area ? `3.14 × ${sup(r, 2)} = ${decStr(ans)}` : `2 × 3.14 × ${r} = ${decStr(ans)}`) };
  };

  g13.quadratic = () => {
    const k = ri(0, 2);
    if (k === 0) {
      const a = ri(2, 15);
      return { topic: 'משוואה ריבועית', text: `מצאו את הפתרון החיובי של ${M(`${X}<sup>2</sup> = ${a * a}`)}`, answer: R(a), hint: 'איזה מספר בריבוע נותן את זה? (יש גם פתרון שלילי!)', solution: M(`${X} = ±${a}`) + ` , החיובי: ${a}` };
    }
    if (k === 1) {
      const p = ri(1, 9), q = ri(1, 9);
      return { topic: 'משוואה ריבועית', text: `מצאו את הפתרון החיובי של ${M(`(${X} − ${p})(${X} + ${q}) = 0`)}`, answer: R(p), hint: 'מכפלה שווה 0 רק אם אחד הגורמים שווה 0.', solution: M(`${X} − ${p} = 0 → ${X} = ${p}`) + ' , ' + M(`${X} + ${q} = 0 → ${X} = ${MINUS}${q}`) };
    }
    let p, q; do { p = ri(1, 9); q = ri(1, 9); } while (p === q);
    const s = p + q, prod = p * q;
    return { topic: 'משוואה ריבועית', text: `מצאו את הפתרון הגדול של ${M(`${X}<sup>2</sup> − ${s}${X} + ${prod} = 0`)}`, answer: R(Math.max(p, q)),
      hint: `חפשו שני מספרים שמכפלתם ${prod} וסכומם ${s}.`, solution: M(`(${X} − ${p})(${X} − ${q}) = 0`) + ` ← הפתרונות ${p} ו-${q}` };
  };

  const TOPICS13 = [
    { key: 'linEq', w: 4, min: 1 }, { key: 'ratio', w: 3, min: 1 }, { key: 'pythag', w: 3, min: 1 },
    { key: 'negatives', w: 2, min: 1, max: 3 }, { key: 'powers', w: 2, min: 1 },
    { key: 'percentChange', w: 2, min: 2 }, { key: 'evalExpr', w: 1, min: 2 }, { key: 'angles', w: 1, min: 2 },
    { key: 'sequence', w: 1, min: 3 }, { key: 'probability', w: 1, min: 3 }, { key: 'linFunc', w: 1, min: 3 },
    { key: 'systems', w: 2, min: 4 }, { key: 'inequality', w: 1, min: 4 }, { key: 'circle', w: 1, min: 4 },
    { key: 'quadratic', w: 2, min: 5 },
  ];

  // ---------- בחירת שאלה ----------
  function generate(age, level, recentKeys = []) {
    const d = Math.max(1, Math.min(5, level));
    const table = age === 13 ? TOPICS13 : TOPICS11;
    const gens = age === 13 ? g13 : g11;
    const avail = table.filter(t => t.min <= d && (!t.max || t.max >= d));
    const weighted = avail.map(t => ({ ...t, w: recentKeys.includes(t.key) ? t.w * 0.15 : t.w }));
    const total = weighted.reduce((s, t) => s + t.w, 0);
    let r = Math.random() * total, chosen = weighted[0];
    for (const t of weighted) { r -= t.w; if (r <= 0) { chosen = t; break; } }
    for (let tries = 0; tries < 5; tries++) {
      try {
        const q = gens[chosen.key](d);
        q.key = chosen.key;
        q.level = d;
        return q;
      } catch (e) { console.error('generator failed', chosen.key, e); }
    }
    return { key: 'mult', level: 1, topic: 'כפל', text: `כמה זה ${M('6 × 7')} ?`, answer: R(42), hint: '', solution: M('6 × 7 = 42') };
  }

  function check(q, input) {
    const v = parseAnswer(input);
    if (!v) return null; // לא הובן
    return rEq(v, q.answer);
  }

  return { generate, check, parseAnswer, ansHTML, M };
})();
