'use strict';
/*
 * Column — "לפתור במאונך": written (column) arithmetic for one operation of the step tool.
 * Pure model + HTML strings (no DOM access).
 *
 *   build(op, aRaw, bRaw) → model | null      op: '+', '-', '*', ':'   (null = not supported for these numbers)
 *     supported: + / − of non-negative numbers (≤3 decimals, aligned on the point; − only if a ≥ b),
 *                × of non-negative integers, ÷ integer by integer ≤ 99 with a terminating quotient (≤2 decimals).
 *   render(model) → HTML (cells are <input class="cell kt" data-cid>)
 *   check(model, get(cid) → string) → { ok, raw, wrong:[cid], partialWrong:bool, incomplete:bool }
 *   model.order: cell ids in typing order (results right→left, quotient left→right), model.carry: free scratch cells.
 */
const Column = (() => {
  const MAXD = 3;
  const isNonNegNum = s => /^\d+(\.\d+)?$/.test(s);
  const isNonNegInt = s => /^\d+$/.test(s);
  const strip0 = s => s.replace(/^0+(?=\d)/, '');

  // exact decimal string with exactly k decimals from an integer count of 10^-k units
  const fmt = (units, k) => {
    const s = String(units).padStart(k + 1, '0');
    return k ? s.slice(0, -k) + '.' + s.slice(-k) : s;
  };
  const split = s => { const [i, f = ''] = s.split('.'); return { i: strip0(i), f }; };
  const toUnits = (s, k) => { const { i, f } = split(s); return BigInt(i + f.padEnd(k, '0')); };

  let uid = 0;
  const cell = (kind, exp) => ({ t: 'cell', id: 'c' + (++uid), kind, exp });
  const dig = ch => ({ t: 'dig', ch });
  const blank = () => ({ t: 'blank' });
  const dot = () => ({ t: 'dot' });
  const faint = ch => ({ t: 'faint', ch });

  // place a decimal string into W digit columns (+ point column) right-aligned on the point
  function placeStatic(s, intW, k) {
    const { i, f } = split(s);
    const out = [];
    for (let c = 0; c < intW - i.length; c++) out.push(blank());
    for (const ch of i) out.push(dig(ch));
    if (k) { out.push(f ? dot() : blank()); for (let c = 0; c < k; c++) out.push(c < f.length ? dig(f[c]) : (f ? dig('0') : blank())); }
    return out;
  }
  // a row of result cells with expected digits (leading positions expect '' or '0')
  function placeCells(expStr, intW, k, kind) {
    const { i, f } = split(expStr);
    const ip = i.padStart(intW, ' ');
    const out = [];
    for (let c = 0; c < intW; c++) out.push(cell(kind, ip[c] === ' ' ? '' : ip[c]));
    if (k) { out.push(dot()); for (let c = 0; c < k; c++) out.push(cell(kind, f[c] || '0')); }
    return out;
  }

  function build(op, aRaw, bRaw) {
    const a = String(aRaw).trim(), b = String(bRaw).trim();
    if (op === '+' || op === '-') {
      if (!isNonNegNum(a) || !isNonNegNum(b)) return null;
      const k = Math.max(split(a).f.length, split(b).f.length);
      if (k > MAXD) return null;
      const A = toUnits(a, k), B = toUnits(b, k);
      if (op === '-' && A < B) return null;
      const res = fmt(op === '+' ? A + B : A - B, k);
      const intW = Math.max(split(a).i.length, split(b).i.length, split(res).i.length);
      if (intW + k > 9) return null;
      const W = intW + (k ? k + 1 : 0);
      const carry = []; for (let c = 0; c < W; c++) carry.push(c === W - 1 || (k && c === intW) ? blank() : cell('carry', null));
      const resRow = placeCells(res, intW, k, 'res');
      return finish({ kind: op === '+' ? 'add' : 'sub', W, k, res, rows: [
        { sym: '', items: carry, cls: 'carry' },
        { sym: '', items: placeStatic(a, intW, k) },
        { sym: op === '+' ? '+' : '−', items: placeStatic(b, intW, k), cls: 'line' },
        { sym: '', items: resRow, check: true, final: true, exp: res },
      ] });
    }
    if (op === '*') {
      if (!isNonNegInt(a) || !isNonNegInt(b)) return null;
      let top = strip0(a), bot = strip0(b);
      if (bot.length > top.length) [top, bot] = [bot, top];
      if (top.length > 5 || bot.length > 3) return null;
      const P = (BigInt(top) * BigInt(bot)).toString();
      const W = Math.max(P.length, top.length + 1);
      const rows = [];
      const carry = []; for (let c = 0; c < W; c++) carry.push(c === W - 1 ? blank() : cell('carry', null));
      rows.push({ sym: '', items: carry, cls: 'carry' });
      rows.push({ sym: '', items: placeStatic(top, W, 0) });
      rows.push({ sym: '×', items: placeStatic(bot, W, 0), cls: 'line' });
      if (bot.length > 1) {
        const digs = bot.split('').reverse();
        digs.forEach((d, i) => {
          const part = (BigInt(top) * BigInt(d)).toString();
          const cells = placeCells(part, W - i, 0, 'part');
          for (let s = 0; s < i; s++) cells.push(faint('0'));
          rows.push({ sym: i === digs.length - 1 ? '+' : '', items: cells, check: true, exp: part + '0'.repeat(i), cls: i === digs.length - 1 ? 'line' : '' });
        });
      }
      rows.push({ sym: '', items: placeCells(P, W, 0, 'res'), check: true, final: true, exp: P });
      return finish({ kind: 'mul', W, k: 0, res: P, rows });
    }
    if (op === ':') {
      if (!isNonNegInt(a) || !isNonNegInt(b)) return null;
      const A = BigInt(strip0(a)), Bv = BigInt(strip0(b));
      if (Bv === 0n || Bv > 99n) return null;
      let k = 0;
      while (k <= 2 && (A * 10n ** BigInt(k)) % Bv !== 0n) k++;
      if (k > 2) return null;
      const qUnits = (A * 10n ** BigInt(k)) / Bv;
      const q = fmt(qUnits, k);
      const D = strip0(a) + (k ? '.' + '0'.repeat(k) : '');
      const intW = strip0(a).length;
      if (intW + k > 8) return null;
      const W = intW + (k ? k + 1 : 0);
      const qRow = placeCells(q.padStart(q.length, '0'), intW, k, 'res');
      // leading quotient positions: expect '' or '0' (placeCells already pads with '')
      const divRow = [];
      for (const ch of D) {
        if (ch === '.') divRow.push(dot());
        else divRow.push({ t: 'digrem', ch, rem: divRow.length ? cell('carry', null) : null });
      }
      return finish({ kind: 'div', W, k, res: q, divisor: strip0(b), rows: [
        { sym: '', items: qRow, check: true, final: true, exp: q, cls: 'quot' },
        { sym: strip0(b), items: divRow, cls: 'house' },
      ] });
    }
    return null;
  }

  function finish(m) {
    // typing order: result-like rows right→left (quotient left→right), rows top→bottom
    m.order = [];
    m.carry = [];
    for (const r of m.rows) {
      const cells = r.items.filter(x => x.t === 'cell');
      r.items.forEach(x => { if (x.t === 'digrem' && x.rem) m.carry.push(x.rem.id); });
      if (r.check) m.order.push(...(m.kind === 'div' ? cells : cells.slice().reverse()).map(c => c.id));
      else m.carry.push(...cells.map(c => c.id));
    }
    return m;
  }

  // ---------- render ----------
  function render(m) {
    const inp = (c, extra = '') => `<input class="cell kt ${c.kind}${extra}" data-cid="${c.id}" type="text" maxlength="1" autocomplete="off" inputmode="none">`;
    const item = x => {
      if (x.t === 'cell') return `<div class="cc">${inp(x)}</div>`;
      if (x.t === 'dig') return `<div class="cc d">${x.ch}</div>`;
      if (x.t === 'faint') return `<div class="cc d faint">${x.ch}</div>`;
      if (x.t === 'dot') return '<div class="cc dot">.</div>';
      if (x.t === 'digrem') return `<div class="cc d rem-wrap">${x.rem ? inp(x.rem, ' rem') : ''}${x.ch}</div>`;
      return '<div class="cc"></div>';
    };
    const rows = m.rows.map(r => `<div class="crow ${r.cls || ''}" style="grid-template-columns: var(--symw) repeat(${m.W}, var(--cw))">
        <div class="cc sym">${r.sym}</div>${r.items.map(item).join('')}</div>`).join('');
    return `<div class="colgrid ${m.kind}" dir="ltr">${rows}</div>`;
  }

  // ---------- check ----------
  function readRow(r, get) {
    let s = '', started = false, gap = false;
    for (const x of r.items) {
      if (x.t === 'dot') { s += '.'; continue; }
      if (x.t === 'faint') { s += x.ch; continue; }
      if (x.t !== 'cell') continue;
      const v = (get(x.id) || '').trim();
      if (!v) { if (started) gap = true; continue; }
      if (gap) return { s: null };
      started = true; s += v;
    }
    s = s.replace(/^\./, '0.');
    return { s: started ? s : '' };
  }
  const same = (x, y) => {
    if (x == null || y == null || x === '') return false;
    const n = t => { let [i, f = ''] = t.split('.'); i = strip0(i || '0'); f = f.replace(/0+$/, ''); return i + (f ? '.' + f : ''); };
    return n(x) === n(y);
  };
  function check(m, get) {
    const wrong = [];
    let ok = false, raw = null, incomplete = false, partialWrong = false;
    for (const r of m.rows) {
      if (!r.check) continue;
      const { s } = readRow(r, get);
      const good = same(s, r.exp);
      if (r.final) { ok = good; raw = s; if (s === '' || s === null) incomplete = true; }
      else if (s && !good) partialWrong = true;
      if (!good && s !== '') {
        r.items.forEach(x => {
          if (x.t !== 'cell') return;
          const v = (get(x.id) || '').trim();
          const e = x.exp;
          if (e === '' ? v !== '' && v !== '0' : v !== e) wrong.push(x.id);
        });
      }
    }
    return { ok, raw: ok ? m.res : raw, wrong, partialWrong, incomplete };
  }

  return { build, render, check };
})();
