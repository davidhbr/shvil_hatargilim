'use strict';
/*
 * EqSteps — "🧮 פתרון שלב אחר שלב" for linear equations (pure logic + HTML strings, no DOM access).
 *
 * The player rewrites the equation line after line, like in a notebook:
 *   • chooses a move:  פתיחת סוגריים (expand) / כינוס איברים (collect) / an operation on both sides (+ − × ÷)
 *   • the engine writes the next line with blanks where something must be computed
 *   • the player fills the blanks (exact rational check) → the line becomes the current equation.
 *
 *   parse("3(x-2) = 2x + 5") → state {L:[items], R:[items]} | null
 *       item: {k:'x', c} (c·x) | {k:'c', c} (constant) | {k:'g', c, items} (c·(…), inner items are x/c only)
 *       syntax: numbers, x, x/4, 3x/4, {p/q} fraction literal, k(…), + − (also −), one '='.
 *   render(state, interactive)        → HTML (interactive: every term is <button class="eterm" data-s data-i>)
 *   move(state, m)                    → { tmpl, written } | { err }   m: {kind:'expand'|'collect'} | {kind:'op', op:'+'|'-'|'*'|':', v:{n,d}, x:bool}
 *   renderTmpl(tmpl)                  → HTML with <input class="eq-blank" data-b=k> for every blank (in order)
 *   blanks(tmpl)                      → [expected {n,d}] in the same order
 *   finalize(tmpl)                    → new state (zero terms dropped)
 *   plan(state)                       → { kind, move?, tip } suggested next move (kind 'done' when solved)
 *   tapMove(state, side, i)           → the move suggested by tapping a term (or null)
 *   solved(state) → {n,d} | null,  canExpand, canCollect, score, opHTML, linear (a·x+b per side, for tests)
 */
const EqSteps = (() => {
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const R = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
  const add = (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d);
  const mul = (a, b) => R(a.n * b.n, a.d * b.d);
  const div = (a, b) => R(a.n * b.d, a.d * b.n);
  const neg = a => R(-a.n, a.d);
  const abs = a => R(Math.abs(a.n), a.d);
  const eq = (a, b) => a.n === b.n && a.d === b.d;
  const isZero = a => a.n === 0;
  const ONE = R(1);

  const MINUS = '−';
  const X = '<i>x</i>';
  const F = (n, d) => `<span class="frac"><span class="fn">${n}</span><span class="fd">${d}</span></span>`;
  const fr = r => (r.d === 1 ? String(Math.abs(r.n)) : F(Math.abs(r.n), r.d));      // |r|
  const sfr = r => (r.n < 0 ? MINUS : '') + fr(r);                                   // signed
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- parser ----------
  function tokenize(s) {
    s = String(s).replace(/[−–]/g, '-').replace(/[×·]/g, '*');
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === ' ') { i++; continue; }
      if (c === '{') {
        const j = s.indexOf('}', i);
        const m = j > 0 && s.slice(i + 1, j).trim().match(/^(\d+)\s*\/\s*(\d+)$/);
        if (!m || +m[2] === 0) throw new Error('bad literal');
        out.push({ k: 'num', v: R(+m[1], +m[2]) }); i = j + 1; continue;
      }
      const m = s.slice(i).match(/^\d+(\.\d+)?/);
      if (m) {
        const dec = m[1] ? m[1].length - 1 : 0;
        out.push({ k: 'num', v: R(Math.round(parseFloat(m[0]) * 10 ** dec), 10 ** dec) }); i += m[0].length; continue;
      }
      if ('+-*/()=x'.includes(c)) { out.push({ k: c }); i++; continue; }
      throw new Error('bad char ' + c);
    }
    return out;
  }
  function parse(src) {
    try {
      const toks = tokenize(src);
      let p = 0;
      const peek = () => toks[p] && toks[p].k;
      const side = inner => {
        const items = [];
        let sign = 1;
        if (peek() === '+' || peek() === '-') sign = toks[p++].k === '-' ? -1 : 1;
        items.push(term(sign, inner));
        while (peek() === '+' || peek() === '-') { const s = toks[p++].k === '-' ? -1 : 1; items.push(term(s, inner)); }
        return items;
      };
      const term = (sign, inner) => {
        let c = R(sign), hasNum = false;
        if (peek() === 'num') { c = mul(c, toks[p++].v); hasNum = true; if (peek() === '*') p++; }
        if (peek() === 'x') {
          p++;
          if (peek() === '/') { p++; if (peek() !== 'num') throw new Error('x/?'); const d = toks[p++].v; if (isZero(d)) throw new Error('/0'); c = div(c, d); }
          return { k: 'x', c };
        }
        if (peek() === '(') {
          if (inner) throw new Error('nested group');
          p++;
          const items = side(true);
          if (peek() !== ')') throw new Error('expected )');
          p++;
          return { k: 'g', c, items };
        }
        if (!hasNum) throw new Error('empty term');
        return { k: 'c', c };
      };
      const L = side(false);
      if (peek() !== '=') throw new Error('expected =');
      p++;
      const Rt = side(false);
      if (p !== toks.length) throw new Error('trailing');
      const st = { L, R: Rt };
      const lin = linear(st);
      if (eq(lin.L.a, lin.R.a)) return null;          // no unique solution
      return st;
    } catch (e) {
      return null;
    }
  }

  // ---------- algebra ----------
  function linSide(items) {
    let a = R(0), b = R(0);
    for (const it of items) {
      if (it.k === 'x') a = add(a, it.c);
      else if (it.k === 'c') b = add(b, it.c);
      else { const s = linSide(it.items); a = add(a, mul(it.c, s.a)); b = add(b, mul(it.c, s.b)); }
    }
    return { a, b };
  }
  const linear = st => ({ L: linSide(st.L), R: linSide(st.R) });
  function solution(st) {                         // the value of x (for tests / checks)
    const l = linear(st);
    return div(add(l.R.b, neg(l.L.b)), add(l.L.a, neg(l.R.a)));
  }
  const hasX = items => items.some(it => it.k === 'x' || (it.k === 'g' && it.items.some(s => s.k === 'x')));
  const canExpand = st => [...st.L, ...st.R].some(it => it.k === 'g');
  const collectable = items => items.filter(it => it.k === 'x').length > 1 || items.filter(it => it.k === 'c').length > 1;
  const canCollect = st => collectable(st.L) || collectable(st.R);
  function solved(st) {
    for (const [a, b] of [[st.L, st.R], [st.R, st.L]]) {
      if (a.length === 1 && a[0].k === 'x' && eq(a[0].c, ONE) && b.length === 1 && b[0].k === 'c') return b[0].c;
    }
    return null;
  }
  // how "far" from x = number (used to tell the player a move did not help)
  function score(st) {
    let s = 0;
    for (const side of [st.L, st.R]) for (const it of side) s += it.k === 'g' ? 4 : 1;
    if (hasX(st.L) && hasX(st.R)) s += 2;
    const xs = [...st.L, ...st.R].filter(it => it.k === 'x');
    if (xs.length === 1 && !eq(xs[0].c, ONE)) s += 1;
    return s;
  }

  // ---------- rendering ----------
  function body(it) {                              // |item| without sign
    const a = abs(it.c);
    if (it.k === 'c') return fr(a);
    if (it.k === 'x') return eq(a, ONE) ? X : a.n === 1 ? F(X, a.d) : fr(a) + X;
    return (eq(a, ONE) ? '' : fr(a)) + `<span class="pp">(</span>${sideHTML(it.items)}<span class="pp">)</span>`;
  }
  const signed = (it, first) => (first ? (it.c.n < 0 ? MINUS : '') : (it.c.n < 0 ? ` ${MINUS} ` : ' + ')) + body(it);
  function sideHTML(items, wrap) {
    return items.map((it, i) => (wrap ? wrap(it, i, signed(it, i === 0)) : signed(it, i === 0))).join('');
  }
  function render(st, interactive = false) {
    const w = s => (interactive ? (it, i, h) => `<button class="eterm eqb" data-s="${s}" data-i="${i}">${h.trim()}</button>` : null);
    const sp = interactive ? '<span class="sp"></span>' : '';
    return `${sideHTML(st.L, w('L'))}${sp}<span class="eqs"> = </span>${sp}${sideHTML(st.R, w('R'))}`;
  }
  const valHTML = (v, x) => (x ? (eq(v, ONE) ? X : v.n === 1 ? F(X, v.d) : fr(v) + X) : fr(v));
  const OPSYM = { '+': '+', '-': MINUS, '*': '×', ':': '÷' };
  function opHTML(m) {                             // "− 5", "÷ 3", "× (−2)"
    const v = m.v.n < 0 ? `(${MINUS}${valHTML(abs(m.v), m.x)})` : valHTML(m.v, m.x);
    return `${OPSYM[m.op]} ${v}`;
  }
  function renderTmpl(t) {
    let k = 0;
    const one = (items) => items.map((it, i) => {
      if (!it.blank) return signed(it, i === 0);
      const inp = `<input class="eq-blank kt eqb" data-b="${k++}" type="text" autocomplete="off">`;
      const pre = i === 0 ? '' : ' + ';
      if (it.k === 'c') return pre + inp;
      if (it.k === 'x') return pre + inp + X;
      return pre + inp + `<span class="pp">(</span>${sideHTML(it.items)}<span class="pp">)</span>`;
    }).join('');
    return `${one(t.L)}<span class="eqs"> = </span>${one(t.R)}`;
  }
  function blanks(t) {
    return [...t.L, ...t.R].filter(it => it.blank).map(it => it.c);
  }

  // ---------- moves ----------
  function move(st, m) {
    const L = clone(st.L), Rt = clone(st.R);
    if (m.kind === 'expand') {
      if (!canExpand(st)) return { err: 'אין כאן סוגריים לפתוח.' };
      const ex = items => items.flatMap(it => (it.k === 'g' ? it.items.map(s => ({ k: s.k, c: mul(it.c, s.c), blank: true })) : [it]));
      return { tmpl: { L: ex(L), R: ex(Rt) }, written: null };
    }
    if (m.kind === 'collect') {
      if (!canCollect(st)) return { err: 'אין איברים דומים לכנס באותו אגף.' };
      // like terms merge into the position of the first one (a blank holding their sum)
      const collect = items => {
        let res = items.slice();
        for (const kind of ['x', 'c']) {
          const same = res.filter(it => it.k === kind && !it.blank);
          if (same.length < 2) continue;
          const sum = same.reduce((s, it) => add(s, it.c), R(0));
          res = res.flatMap(it => (it === same[0] ? [{ k: kind, c: sum, blank: true }] : same.includes(it) ? [] : [it]));
        }
        return res;
      };
      return { tmpl: { L: collect(L), R: collect(Rt) }, written: null };
    }
    // operation on both sides
    const v = m.v;
    if (!v) return { err: 'כתבו מספר.' };
    if (m.op === '+' || m.op === '-') {
      if (isZero(v)) return { err: 'הוספה או חיסור של 0 לא משנים כלום 🙂' };
      const t = m.op === '+' ? v : neg(v), kind = m.x ? 'x' : 'c';
      const one = items => {
        const i = items.findIndex(it => it.k === kind);
        if (i >= 0) return items.map((it, j) => (j === i ? { k: kind, c: add(it.c, t), blank: true } : it));
        return [...items, { k: kind, c: t, blank: false, added: true }];
      };
      const written = `${sideHTML(L)} <span class="eq-add">${opHTML(m)}</span><span class="eqs"> = </span>${sideHTML(Rt)} <span class="eq-add">${opHTML(m)}</span>`;
      return { tmpl: { L: one(L), R: one(Rt) }, written };
    }
    if (m.x) return { err: 'כופלים ומחלקים רק במספר (לא ב-x).' };
    if (isZero(v)) return { err: m.op === ':' ? 'אסור לחלק ב-0!' : 'כפל ב-0 מוחק את כל המשוואה — אסור!' };
    const f = m.op === '*' ? c => mul(c, v) : c => div(c, v);
    const one = items => items.map(it => Object.assign({}, it, { c: f(it.c), blank: true }));
    const wr = items => (items.length > 1 ? `<span class="pp">(</span>${sideHTML(items)}<span class="pp">)</span>` : sideHTML(items));
    const written = `${wr(L)} <span class="eq-add">${opHTML(m)}</span><span class="eqs"> = </span>${wr(Rt)} <span class="eq-add">${opHTML(m)}</span>`;
    return { tmpl: { L: one(L), R: one(Rt) }, written };
  }
  function finalize(t) {
    const one = items => {
      const res = items.filter(it => !isZero(it.c)).map(it => (it.k === 'g' ? { k: 'g', c: it.c, items: it.items } : { k: it.k, c: it.c }));
      return res.length ? res : [{ k: 'c', c: R(0) }];
    };
    return { L: one(t.L), R: one(t.R) };
  }

  // ---------- suggestions ----------
  const opMove = (op, v, x) => ({ kind: 'op', op, v, x: !!x });
  const removeTerm = it => opMove(it.c.n > 0 ? '-' : '+', abs(it.c), it.k === 'x');
  function isolateCoef(c) {                         // makes c·x into x
    if (Math.abs(c.n) === 1 && c.d > 1) return opMove('*', R(c.d * Math.sign(c.n)));
    return opMove(':', c);
  }
  function tapMove(st, s, i) {
    const side = st[s], it = side && side[i];
    if (!it) return null;
    if (it.k === 'g') return { kind: 'expand' };
    if (it.k === 'c') return isZero(it.c) ? null : removeTerm(it);
    const other = s === 'L' ? st.R : st.L;
    if (side.length === 1 && !hasX(other)) return eq(it.c, ONE) ? null : isolateCoef(it.c);
    return removeTerm(it);
  }
  function tipOf(m) {
    const v = `<b dir="ltr">${valHTML(abs(m.v), m.x)}</b>`, vs = `<b dir="ltr">${m.v.n < 0 ? MINUS : ''}${valHTML(abs(m.v), m.x)}</b>`;
    return { '+': `נוסיף ${v} לשני האגפים`, '-': `נחסר ${v} משני האגפים`, '*': `נכפול את שני האגפים ב-${vs}`, ':': `נחלק את שני האגפים ב-${vs}` }[m.op];
  }
  function plan(st) {
    const sol = solved(st);
    if (sol) return { kind: 'done', value: sol, tip: 'המשוואה פתורה!' };
    if (canExpand(st)) return { kind: 'expand', move: { kind: 'expand' }, tip: 'קודם פותחים סוגריים: כופלים את המספר שלפני הסוגריים בכל איבר שבתוכם.' };
    if (canCollect(st)) return { kind: 'collect', move: { kind: 'collect' }, tip: 'מכנסים איברים דומים באותו אגף: איקסים עם איקסים, מספרים עם מספרים.' };
    const xL = hasX(st.L), xR = hasX(st.R);
    if (xL && xR) {
      const m = removeTerm(st.R.find(it => it.k === 'x'));
      return { kind: 'op', move: m, tip: `מעבירים את כל האיקסים לאגף אחד: ${tipOf(m)}.` };
    }
    const xs = xL ? st.L : st.R;
    const c = xs.find(it => it.k === 'c');
    if (c) { const m = removeTerm(c); return { kind: 'op', move: m, tip: `משאירים את ה-x לבד באגף שלו: ${tipOf(m)}.` }; }
    const other = xL ? st.R : st.L;
    if (other.length > 1) return { kind: 'collect', move: { kind: 'collect' }, tip: 'מכנסים איברים דומים.' };
    const m = isolateCoef(xs[0].c);
    return { kind: 'op', move: m, tip: `נשאר רק להיפטר מהמקדם של x: ${tipOf(m)}.` };
  }

  return { parse, render, move, renderTmpl, blanks, finalize, plan, tapMove, solved, canExpand, canCollect, score, opHTML, linear, solution, sfr };
})();
