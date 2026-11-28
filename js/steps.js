'use strict';
/*
 * StepCalc — "שלב אחר שלב": the exercise as an expression tree that the player reduces
 * one operation at a time (pure logic + HTML strings, no DOM access).
 *
 *   parse(exprString) → tree | null
 *     exprString: the generator's `q.expr` — may reuse the display string
 *     (× ÷ − and <sup>…</sup> are accepted) plus fraction literals {3/4} and mixed {1 2/3}.
 *   render(tree, selId)  → HTML (operators are <button class="sop" data-id>, non-integers <button class="snum">)
 *   plain(node)          → HTML of a sub-expression without buttons
 *   find(tree, id), ready(node), value(node) → {n,d} | null
 *   blocker(tree, id)    → { msg, nextId } why this operation can't be done yet
 *   replace(tree, id, raw) → new tree, the node replaced by the number typed by the player
 *   numValue(node), isNum(node), rawOf(node)
 * Values are exact rationals {n,d}; answers are checked with MathGen.parseAnswer.
 */
const StepCalc = (() => {
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const R = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
  const OPS = {
    '+': (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d),
    '-': (a, b) => R(a.n * b.d - b.n * a.d, a.d * b.d),
    '*': (a, b) => R(a.n * b.n, a.d * b.d),
    ':': (a, b) => (b.n === 0 ? null : R(a.n * b.d, a.d * b.n)),
  };
  const SYM = { '+': '+', '-': '−', '*': '×', ':': '÷' };
  const PREC = { '+': 1, '-': 1, '*': 2, ':': 2 };
  const MINUS = '−';
  const F = (n, d) => `<span class="frac"><span class="fn">${n}</span><span class="fd">${d}</span></span>`;

  let nextId = 1;
  const mk = o => Object.assign({ id: nextId++ }, o);

  // ---------- numbers typed by the player / literals ----------
  // raw: "12", "-5", "2.5", "3/4", "1 2/3"  (the form is kept for display — 6/8 stays 6/8)
  function numHTML(raw) {
    raw = String(raw).trim().replace(/[−–]/g, '-');
    const neg = raw.startsWith('-');
    const s = neg ? raw.slice(1).trim() : raw;
    let m, h;
    if ((m = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/))) h = `${m[1]}${F(m[2], m[3])}`;
    else if ((m = s.match(/^(\d+)\s*\/\s*(\d+)$/))) h = F(m[1], m[2]);
    else h = s;
    return (neg ? MINUS : '') + h;
  }
  function makeNum(raw, parse) {
    const v = parse(raw);
    if (!v) return null;
    return mk({ t: 'num', v, raw: String(raw).trim().replace(/[−–]/g, '-').replace(/\s+/g, ' ') });
  }
  const isInt = n => n.t === 'num' && n.v.d === 1 && !/[./]/.test(n.raw);

  // ---------- parser ----------
  function normalize(s) {
    return String(s)
      .replace(/<sup>(.*?)<\/sup>/g, '^($1)')
      .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')
      .replace(/[×·]/g, '*').replace(/÷/g, ':').replace(/[−–]/g, '-');
  }
  function tokenize(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === ' ') { i++; continue; }
      if (c === '{') {
        const j = s.indexOf('}', i);
        if (j < 0) throw new Error('unclosed literal');
        out.push({ k: 'num', raw: s.slice(i + 1, j) });
        i = j + 1; continue;
      }
      const m = s.slice(i).match(/^\d+(\.\d+)?/);
      if (m) { out.push({ k: 'num', raw: m[0] }); i += m[0].length; continue; }
      if ('+-*:^()√'.includes(c)) { out.push({ k: c }); i++; continue; }
      throw new Error('bad char ' + c);
    }
    return out;
  }
  function parse(src, parseAnswer) {
    try {
      const toks = tokenize(normalize(src));
      let p = 0;
      const peek = () => toks[p] && toks[p].k;
      const eat = k => { if (peek() !== k) throw new Error('expected ' + k); return toks[p++]; };
      const expr = () => {
        let n = term();
        while (peek() === '+' || peek() === '-') { const op = toks[p++].k; n = mk({ t: 'bin', op, a: n, b: term() }); }
        return n;
      };
      const term = () => {
        let n = unary();
        while (peek() === '*' || peek() === ':') { const op = toks[p++].k; n = mk({ t: 'bin', op, a: n, b: unary() }); }
        return n;
      };
      const unary = () => (peek() === '-' ? (p++, mk({ t: 'neg', a: unary() })) : power());
      const power = () => {
        const base = primary();
        if (peek() === '^') { p++; return mk({ t: 'pow', a: base, b: unary() }); }
        return base;
      };
      const primary = () => {
        const k = peek();
        if (k === 'num') {
          const n = makeNum(toks[p++].raw, parseAnswer);
          if (!n) throw new Error('bad number');
          return n;
        }
        if (k === '(') { p++; const e = expr(); eat(')'); return mk({ t: 'par', a: e }); }
        if (k === '√') { p++; return mk({ t: 'sqrt', a: primary() }); }
        throw new Error('unexpected ' + k);
      };
      const tree = expr();
      if (p !== toks.length) throw new Error('trailing tokens');
      return tidy(tree);
    } catch (e) {
      return null;
    }
  }

  // automatic, non-teaching simplifications: −(number) → negative number, (number) → number
  function tidy(n) {
    if (n.t === 'num') return n;
    n = Object.assign({}, n, { a: tidy(n.a) }, n.b ? { b: tidy(n.b) } : {});
    if (n.t === 'neg' && n.a.t === 'num') {
      const raw = n.a.raw.startsWith('-') ? n.a.raw.slice(1) : '-' + n.a.raw;
      return mk({ t: 'num', v: R(-n.a.v.n, n.a.v.d), raw });
    }
    if (n.t === 'par' && (n.a.t === 'num' || n.a.t === 'par')) return n.a;
    return n;
  }

  // ---------- queries ----------
  const kids = n => (n.t === 'num' ? [] : n.b ? [n.a, n.b] : [n.a]);
  function find(n, id) {
    if (n.id === id) return n;
    for (const k of kids(n)) { const f = find(k, id); if (f) return f; }
    return null;
  }
  const isNum = n => n.t === 'num';
  function ready(n) {
    if (n.t === 'bin' || n.t === 'pow') return isNum(n.a) && isNum(n.b);
    if (n.t === 'sqrt') return isNum(n.a);
    return false;
  }
  function isqrt(x) { if (x < 0) return null; const r = Math.round(Math.sqrt(x)); return r * r === x ? r : null; }
  function value(n) {
    if (n.t === 'num') return n.v;
    if (!ready(n)) return null;
    if (n.t === 'bin') return OPS[n.op](n.a.v, n.b.v);
    if (n.t === 'pow') {
      const e = n.b.v;
      if (e.d !== 1 || e.n < 0 || e.n > 12) return null;
      let r = R(1);
      for (let i = 0; i < e.n; i++) r = OPS['*'](r, n.a.v);
      return r;
    }
    if (n.t === 'sqrt') {
      const a = isqrt(n.a.v.n), b = isqrt(n.a.v.d);
      return a == null || b == null ? null : R(a, b);
    }
    return null;
  }
  // first operation that can be computed now inside n (leftmost)
  function firstReady(n) {
    if (ready(n)) return n;
    for (const k of kids(n)) { const f = firstReady(k); if (f) return f; }
    return null;
  }
  function blocker(tree, id) {
    const n = find(tree, id);
    if (!n) return null;
    const c = kids(n).find(k => !isNum(k));
    if (!c) return null;
    const next = firstReady(c);
    let core = c;
    while (core.t === 'neg') core = core.a;
    let msg;
    if (core.t === 'par') msg = 'קודם מחשבים את מה שבתוך הסוגריים.';
    else if (core.t === 'pow' || core.t === 'sqrt') msg = 'קודם מחשבים חזקות ושורשים.';
    else if (n.t === 'bin' && core.t === 'bin' && PREC[core.op] > PREC[n.op]) msg = 'כפל וחילוק באים לפני חיבור וחיסור.';
    else if (n.t === 'bin' && core.t === 'bin') msg = 'פעולות מאותה דרגה מחשבים לפי הסדר — משמאל לימין.';
    else msg = 'קודם צריך לחשב את החלק המסומן.';
    return { msg, nextId: next && next.id };
  }

  // ---------- transform ----------
  function replace(tree, id, raw, parseAnswer) {
    const num = makeNum(raw, parseAnswer);
    if (!num) return null;
    const rec = n => {
      if (n.id === id) return num;
      if (n.t === 'num') return n;
      return Object.assign({}, n, { a: rec(n.a) }, n.b ? { b: rec(n.b) } : {});
    };
    return tidy(rec(tree));
  }

  // ---------- rendering ----------
  // negative numbers get parentheses when they are a right operand or a power base
  function wrapNeg(n, h, parent, side) {
    return n.v.n < 0 && parent && (side === 'b' || parent.t === 'pow') ? `(${h})` : h;
  }
  function render(tree, selId, interactive = true) {
    const R_ = (n, parent, side) => {
      const sel = n.id === selId ? ' sel' : '';
      if (n.t === 'num') {
        const h = wrapNeg(n, numHTML(n.raw), parent, side);
        return interactive && !isInt(n) ? `<button class="snum${sel}" data-id="${n.id}">${h}</button>` : `<span class="sn${sel}">${h}</span>`;
      }
      const btn = (inner, extra = '') => (interactive
        ? `<button class="sop${ready(n) ? ' ready' : ''}${extra}" data-id="${n.id}">${inner}</button>`
        : `<span class="sop-p">${inner}</span>`);
      let h;
      if (n.t === 'bin') h = `${R_(n.a, n, 'a')}<span class="sp"></span>${btn(SYM[n.op])}<span class="sp"></span>${R_(n.b, n, 'b')}`;
      else if (n.t === 'pow') h = `${R_(n.a, n, 'a')}${btn(`<sup>${R_(n.b, n, 'e')}</sup>`, ' supb')}`;
      else if (n.t === 'sqrt') h = `${btn('√')}<span class="rad">${R_(n.a, n, 'r')}</span>`;
      else if (n.t === 'neg') h = `<span class="sn">${MINUS}</span>${R_(n.a, n, 'a')}`;
      else h = `<span class="pp">(</span>${R_(n.a, n, 'a')}<span class="pp">)</span>`;
      return `<span class="sx${sel}">${h}</span>`;
    };
    return R_(tree, null, null);
  }
  const plain = n => render(n, null, false);

  return { parse, render, plain, find, ready, value, blocker, replace, firstReady, isNum, numHTML };
})();
