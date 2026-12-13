// Мини-игра: шахматы, где каждый твой ход нужно «оплатить» верным ответом.
// Упрощения: без рокировки и взятия на проходе, пешка всегда превращается в ферзя.
(() => {
const G = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' }, V = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
const fresh = () => {
  const b = [];
  for (const ch of 'rnbqkbnrpppppppp8888PPPPPPPPRNBQKBNR') {
    if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) b.push(null);
    else b.push((ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase());
  }
  return b;
};
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const RD = [[1, 0], [-1, 0], [0, 1], [0, -1]], BD = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
function gen(b, s) {
  const o = [];
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || p[0] !== s) continue;
    const r = i >> 3, c = i & 7, t = p[1];
    const add = (rr, cc) => {
      if (rr < 0 || rr > 7 || cc < 0 || cc > 7) return false;
      const j = rr * 8 + cc, q = b[j]; if (q && q[0] === s) return false;
      o.push([i, j]); return !q;
    };
    if (t === 'P') {
      const d = s === 'w' ? -1 : 1, st = s === 'w' ? 6 : 1, nr = r + d;
      if (nr < 0 || nr > 7) continue;
      if (!b[nr * 8 + c]) { o.push([i, nr * 8 + c]); if (r === st && !b[(r + 2 * d) * 8 + c]) o.push([i, (r + 2 * d) * 8 + c]); }
      for (const dc of [-1, 1]) { const nc = c + dc; if (nc < 0 || nc > 7) continue; const q = b[nr * 8 + nc]; if (q && q[0] !== s) o.push([i, nr * 8 + nc]); }
    } else if (t === 'N') KN.forEach(([a, e]) => add(r + a, c + e));
    else if (t === 'K') [...RD, ...BD].forEach(([a, e]) => add(r + a, c + e));
    else (t === 'B' ? BD : t === 'R' ? RD : [...RD, ...BD]).forEach(([a, e]) => { let rr = r + a, cc = c + e; while (add(rr, cc)) { rr += a; cc += e; } });
  }
  return o;
}
const app = (b, [f, t]) => { const n = b.slice(); let p = n[f]; if (p[1] === 'P' && ((t >> 3) === 0 || (t >> 3) === 7)) p = p[0] + 'Q'; n[t] = p; n[f] = null; return n; };
const chk = (b, s) => { const k = b.indexOf(s + 'K'), e = s === 'w' ? 'b' : 'w'; return k < 0 || gen(b, e).some(m => m[1] === k); };
const legal = (b, s) => gen(b, s).filter(m => !chk(app(b, m), s));
const rnd = a => a[Math.random() * a.length | 0];

// Бот примерно на 500 Эло: чаще всего играет случайно, иногда берёт фигуры и ставит мат в 1 ход
function pick(b, ms) {
  const mate = ms.filter(m => { const n = app(b, m); return chk(n, 'w') && !legal(n, 'w').length; });
  if (mate.length && Math.random() < .75) return rnd(mate);
  const caps = ms.filter(m => b[m[1]]);
  if (caps.length && Math.random() < .45) { const sc = m => V[b[m[1]][1]], mx = Math.max(...caps.map(sc)); return rnd(caps.filter(m => sc(m) === mx)); }
  return rnd(ms);
}

const { el, ask, all, shuf, open } = GQ;
const root = el('div'), st = el('p', 'st'), bd = el('div', 'board'), cq = el('div', 'cq'), ng = el('button', 'lv', 'Новая партия');
ng.type = 'button';
root.append(el('h2', 'ph', 'Шахматы с тестом'), st, bd, cq, ng);
let b, sel, tgm, last, hit, busy, over, pend, deck = [];
const nextQ = () => { if (!deck.length) deck = shuf(all()); return deck.pop(); };

function draw(anim) {
  bd.replaceChildren(); bd.classList.toggle('win', over === 'win');
  const wk = b.indexOf('wK'), bk = b.indexOf('bK'), cw = chk(b, 'w'), cb = chk(b, 'b');
  for (let i = 0; i < 64; i++) {
    const c = el('div', 'cell ' + (((i >> 3) + (i & 7)) % 2 ? 'd' : 'l'));
    if (last && (i === last[0] || i === last[1])) c.classList.add('last');
    if (sel === i) c.classList.add('sel');
    if (tgm.has(i)) c.classList.add('tg', ...(b[i] ? ['cap'] : []));
    if (pend && pend[1] === i) c.classList.add('want');
    if ((cw && i === wk) || (cb && i === bk)) c.classList.add('chk');
    if (anim && hit && last && i === last[1]) c.classList.add('hit');
    const p = b[i];
    if (p) {
      const s = el('span', 'pc ' + p[0], G[p[1]] + '\uFE0E');
      if (anim && last && i === last[1]) { s.classList.add('mv'); s.style.setProperty('--dx', ((last[0] & 7) - (i & 7)) * 100 + '%'); s.style.setProperty('--dy', ((last[0] >> 3) - (i >> 3)) * 100 + '%'); }
      c.append(s);
    }
    c.onclick = () => click(i); bd.append(c);
  }
}
const say = t => st.textContent = t;
function finish(side) {
  if (legal(b, side).length) return false;
  over = chk(b, side) ? (side === 'b' ? 'win' : 'lose') : 'draw'; busy = true;
  say(over === 'win' ? 'Мат! Ты победил 🎉' : over === 'lose' ? 'Мат. Бот победил. Подтяни Git!' : 'Пат. Ничья.');
  return true;
}
function move(m) { hit = !!b[m[1]]; last = m; b = app(b, m); }
function botTurn() {
  const ms = legal(b, 'b'); if (!ms.length) return finish('b');
  move(pick(b, ms)); sel = null; tgm = new Map(); pend = null; draw(true);
  if (finish('w')) return draw(true);
  busy = false; say(chk(b, 'w') ? 'Шах! Защити короля.' : 'Твой ход: выбери белую фигуру.');
}
function click(i) {
  if (busy || over) return;
  if (sel !== null && tgm.has(i)) { pend = tgm.get(i); busy = true; draw(false); return quiz(); }
  const p = b[i];
  if (p && p[0] === 'w') { sel = i; tgm = new Map(legal(b, 'w').filter(m => m[0] === i).map(m => [m[1], m])); }
  else { sel = null; tgm = new Map(); }
  draw(false);
}
function quiz() {
  say('Ответь верно, и ход сделается. Ошибка: ход пропускается.');
  const box = el('div', 'qbox'); cq.replaceChildren(box);
  ask(box, nextQ(), ok => {
    cq.replaceChildren();
    if (ok) { move(pend); sel = null; tgm = new Map(); pend = null; draw(true); if (finish('b')) return draw(true); say('Ход сделан. Думает бот…'); }
    else { sel = null; tgm = new Map(); pend = null; draw(false); say('Ход пропущен. Ходит бот…'); }
    setTimeout(botTurn, 800);
  });
}
function start() {
  b = fresh(); sel = null; tgm = new Map(); last = null; hit = false; busy = false; over = null; pend = null; cq.replaceChildren();
  draw(false); say('Ты играешь белыми (снизу). Выбери фигуру, затем клетку.');
}
ng.onclick = start; start();
document.getElementById('ch').onclick = () => open(root);
})();
