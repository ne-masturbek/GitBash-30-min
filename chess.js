// Шахматы, где каждый ход «оплачивается» верным ответом. Бот и сила зависят от твоего Эло.
// Упрощения: без рокировки и взятия на проходе, пешка всегда становится ферзём.
(() => {
const G = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' }, V = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };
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
const ne = (a, b, s) => Math.max(100, Math.round(a + 32 * (s - 1 / (1 + 10 ** ((b - a) / 400)))));

// ---- мозг бота: оценка позиции + перебор ходов вперёд (глубина растёт с Эло) ----
function ev(b) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p) continue;
    const r = i >> 3, c = i & 7, t = p[1], cen = 4 - (Math.abs(r - 3.5) + Math.abs(c - 3.5));
    let v = V[t] + (t === 'N' || t === 'B' || t === 'P' ? cen * 6 : t === 'Q' ? cen * 2 : 0);
    if (t === 'P') v += (p[0] === 'w' ? 6 - r : r - 1) * 8;
    s += p[0] === 'w' ? v : -v;
  }
  return s;
}
function nm(b, s, d, al, be) {
  if (!d) return (s === 'w' ? 1 : -1) * ev(b);
  const ms = gen(b, s); if (!ms.length) return 0;
  ms.sort((x, y) => (b[y[1]] ? V[b[y[1]][1]] : 0) - (b[x[1]] ? V[b[x[1]][1]] : 0));
  let best = -1e9;
  for (const m of ms) {
    const t = b[m[1]]; if (t && t[1] === 'K') return 20000 + d;
    const sc = -nm(app(b, m), s === 'w' ? 'b' : 'w', d - 1, -be, -al);
    if (sc > best) best = sc; if (best > al) al = best; if (al >= be) break;
  }
  return best;
}
function pickMove(b, elo) {
  const ms = legal(b, 'b'); if (!ms.length) return null;
  const mate = ms.filter(m => { const n = app(b, m); return chk(n, 'w') && !legal(n, 'w').length; });
  if (mate.length && Math.random() < .9) return rnd(mate);
  if (Math.random() < Math.max(0, (700 - elo) / 1500)) return rnd(ms);
  const d = elo < 400 ? 1 : elo < 800 ? 2 : elo < 1600 ? 3 : 4, noise = Math.max(0, (1400 - elo) / 8);
  let best = ms[0], bs = -1e9;
  for (const m of ms) { const sc = -nm(app(b, m), 'w', d - 1, -1e9, 1e9) + (Math.random() * 2 - 1) * noise; if (sc > bs) { bs = sc; best = m; } }
  return best;
}

// ---- боты: имя и характер зависят от Эло (g — похвала, b — ругань, h — подставил фигуру, k — болтовня) ----
const T = [
{ m: 350, t: 'Новичок', c: '#2fa66a', n: ['Рома', 'Аля'], g: ['Молодец!', 'Верно! Ты умница!', 'Ого, правильно!'], b: ['Ничего, бывает!', 'Эх, почти угадал!', 'Не грусти, в следующий раз получится.'], h: ['Ой, фигурку жалко…', 'Кажется, ты её потерял.'], w: 'Ура, я выиграл?! Ты тоже молодец!', l: 'Ого, ты выиграл! Круто!', k: ['Давай не спеши.', 'Мне нравится с тобой играть!'] },
{ m: 700, t: 'Любитель', c: '#d99a00', n: ['Яна', 'Никон'], g: ['Хорошо знаешь Git!', 'Верно, засчитано.', 'Так держать!'], b: ['Мимо. Повтори команды.', 'Не угадал, ход пропущен.', 'Ой-ой, это же было в справочнике.'], h: ['Фигуру-то подарил.', 'Это было неосторожно.'], w: 'Мат! Потренируйся и приходи ещё.', l: 'Сдаюсь, ты сильнее. Реванш?', k: ['Не отвлекайся.', 'Думай, думай.'] },
{ m: 1050, t: 'Опытный', c: '#ec7a1c', n: ['Палий'], g: ['Неплохо.', 'Правильно. Продолжай.', 'Материал знаешь.'], b: ['Серьёзно? Это азы.', 'Неверно. Ход пропущен.', 'Вот поэтому и теряешь ходы.'], h: ['Спасибо за фигуру.', 'Подарки принимаю.'], w: 'Партия моя. Учи Git.', l: 'Хм. Ты меня обыграл. Уважаю.', k: ['Разговорами партию не выиграешь.', 'Ходи.'] },
{ m: 99999, t: 'Мастер', c: '#e5484d', n: ['Волков'], g: ['Засчитано. Не расслабляйся.', 'Правильно. Редкость.', 'Ну наконец-то.'], b: ['Ты издеваешься?! Это знает любой стажёр!', 'Позор! Учи матчасть!', 'Неверно! Ход пропущен. Соберись!'], h: ['Фигуру отдал? Бездарно.', 'Ха! Подарок. Ты вообще смотришь на доску?'], w: 'Конечно мат. Иди читай документацию.', l: 'Невозможно… Ладно, один раз повезло.', k: ['Не болтай, а думай.', 'Меньше слов, больше ходов.'] }
];

const { el, ask, all, shuf, open } = GQ;
const root = el('div'), tabs = el('div', 'tabs'), tb = el('button', 'tab on', 'С ботом'), tf = el('button', 'tab', 'С другом');
const invr = el('div', 'invrow'), il = el('input', 'in'), ib = el('button', 'mini', 'Позвать');
const opp = el('div', 'opp'), st = el('p', 'st'), bw = el('div', 'bw'), bd = el('div', 'board'), cq = el('div', 'cq');
const chat = el('div', 'chat'), log = el('div', 'log'), cf = el('form', 'cf'), ci = el('input', 'in'), cs = el('button', 'mini', 'Отправить');
const ng = el('button', 'lv', 'Новая партия с ботом'), rs = el('button', 'lv', 'Сдаться');
[tb, tf, ib, cs, ng, rs].forEach(x => x.type = 'button'); cs.type = 'submit';
il.placeholder = 'Логин друга'; ci.placeholder = 'Написать в чат…'; ci.maxLength = 200; invr.hidden = true;
tabs.append(tb, tf); invr.append(il, ib); bw.append(bd); cf.append(ci, cs); chat.append(log, cf);
root.append(el('h2', 'ph', 'Шахматы с тестом'), tabs, invr, opp, st, bw, cq, chat, ng, rs);

let mode = 'bot', b, hist, last, hit, sel, tgm = new Map(), pend, busy, over, flip = false, me = 'w', bot, gid, oppName, pollT, chatSince = 0, post = Promise.resolve(), started = false, deck = [];
const nextQ = () => { if (!deck.length) deck = shuf(all()); return deck.pop(); };
const say = t => st.textContent = t;
const turn = () => hist.length % 2 ? 'b' : 'w';
const myTurn = () => turn() === me;
function addMsg(who, t, cls) { const d = el('div', 'msg ' + (cls || '')); d.append(el('b', '', who + ': '), document.createTextNode(t)); log.append(d); log.scrollTop = log.scrollHeight; }
const botSay = (t, cls) => addMsg(bot.name, t, 'bot ' + (cls || ''));
function setOpp(name, sub, c) {
  const av = el('span', 'av', name[0].toUpperCase()); av.style.setProperty('--c', c);
  const i = el('div'); i.append(el('b', '', name), el('small', '', sub)); opp.replaceChildren(av, i);
}
function reset() { b = fresh(); hist = []; last = null; hit = 0; sel = null; tgm = new Map(); pend = null; over = null; cq.replaceChildren(); }

// Ход (m = null — ход пропущен из-за неверного ответа)
function play(m) {
  const side = turn(), nx = side === 'w' ? 'b' : 'w'; hist.push(m); hit = 0;
  if (m) { hit = b[m[1]] ? V[b[m[1]][1]] : 0; last = m; b = app(b, m); }
  const ck = chk(b, nx), none = !legal(b, nx).length;
  if (none) over = { win: ck ? side : 'd' }; else if (hist.length >= 240) over = { win: 'd' };
  return { next: nx, check: ck && !none };
}
function draw(anim) {
  bd.className = 'board'; bd.replaceChildren();
  const cw = chk(b, 'w'), cb = chk(b, 'b');
  for (let d = 0; d < 64; d++) {
    const i = flip ? 63 - d : d, c = el('div', 'cell ' + (((d >> 3) + (d & 7)) % 2 ? 'd' : 'l')), p = b[i];
    if (last && (i === last[0] || i === last[1])) c.classList.add('last');
    if (sel === i) c.classList.add('sel');
    if (tgm.has(i)) { c.classList.add('tg'); if (p) c.classList.add('cap'); }
    if (pend && pend[1] === i) c.classList.add('want');
    if (p && p[1] === 'K' && (p[0] === 'w' ? cw : cb)) c.classList.add('chk');
    if (anim && hit && last && i === last[1]) c.classList.add('hit');
    if (p) {
      const s = el('span', 'pc ' + p[0], G[p[1]] + '\uFE0E');
      if (anim && last && i === last[1]) {
        const sg = flip ? -1 : 1; s.classList.add('mv');
        s.style.setProperty('--dx', sg * ((last[0] & 7) - (i & 7)) * 100 + '%'); s.style.setProperty('--dy', sg * ((last[0] >> 3) - (i >> 3)) * 100 + '%');
      }
      c.append(s);
    }
    c.onclick = () => click(i); bd.append(c);
  }
}
function banner(t, c) { const x = el('div', 'banner', t); x.style.color = c; bw.append(x); setTimeout(() => x.remove(), 1500); }
// Шах: все фигуры атакованной стороны убегают от короля за край доски и возвращаются
function flee(side) {
  const cells = [...bd.children], kc = cells.findIndex(c => c.classList.contains('chk')); if (kc < 0) return;
  cells.forEach((c, d) => {
    const p = c.querySelector('.pc.' + side); if (!p) return;
    const dx = (d & 7) - (kc & 7), dy = (d >> 3) - (kc >> 3), len = Math.hypot(dx, dy) || 1, k = 260 + Math.random() * 180;
    p.style.setProperty('--fx', dx / len * k + '%'); p.style.setProperty('--fy', dy / len * k + '%');
    p.style.animationDelay = Math.random() * .25 + 's'; p.classList.add(d === kc ? 'shk' : 'flee');
  });
  banner('ШАХ!', '#ff5a5f');
}
// Победа: фигуры победителя крутятся в ауре, над ними бьют молнии, фигуры проигравшего падают
function win(w) {
  if (w === 'd') return banner('Ничья', '#9db4d8');
  bd.classList.add('win-' + w);
  const cells = [...bd.children].filter(c => c.querySelector('.pc.' + w));
  for (let k = 0; k < 18; k++) {
    const z = el('span', 'bolt', '⚡'); z.style.left = Math.random() * 55 + '%'; z.style.top = Math.random() * 45 + '%'; z.style.animationDelay = Math.random() * 1.3 + 's'; rnd(cells).append(z);
  }
  const f = el('div', 'flashw'); bw.append(f); setTimeout(() => f.remove(), 1100); banner('МАТ!', '#ffe14d');
}
function after(r) { if (over) win(over.win); else if (r.check) flee(r.next); }

function click(i) {
  if (busy || over || !myTurn()) return;
  if (sel !== null && tgm.has(i)) { pend = tgm.get(i); busy = true; draw(false); return quiz(); }
  const p = b[i];
  if (p && p[0] === me) { sel = i; tgm = new Map(legal(b, me).filter(m => m[0] === i).map(m => [m[1], m])); } else { sel = null; tgm = new Map(); }
  draw(false);
}
function quiz() {
  say('Ответь верно, и ход сделается. Ошибка: ход пропускается.');
  const box = el('div', 'qbox'); cq.replaceChildren(box);
  ask(box, nextQ(), ok => {
    cq.replaceChildren();
    const m = ok ? pend : null, n = hist.length; sel = null; tgm = new Map(); pend = null;
    const r = play(m); draw(!!m); after(r);
    if (mode === 'bot') botSay(rnd(ok ? bot.t.g : bot.t.b), ok ? 'ok' : 'no');
    else post = NET.api('game/move', { id: gid, n, move: m }).catch(resync);
    if (over) return settle();
    busy = true;
    if (mode === 'bot') { say('Думает ' + bot.name + '…'); botTurn(); } else say('Ход отправлен. Ждём соперника…');
  });
}
function botTurn() {
  setTimeout(() => {
    const r = play(pickMove(b, bot.elo)); draw(true); after(r);
    if (hit >= 300 && !over && Math.random() < .8) botSay(rnd(bot.t.h), 'no');
    if (over) return settle();
    busy = false; say(r.check ? 'Шах! Защити короля.' : 'Твой ход: выбери белую фигуру.');
  }, 800);
}
async function settle() {
  const w = over.win; busy = true;
  if (mode === 'bot') {
    botSay(w === 'b' ? bot.t.w : w === 'w' ? bot.t.l : 'Ничья. Неплохо сыграли.');
    let t = w === 'w' ? 'Мат! Ты победил 🎉' : w === 'b' ? 'Победил бот. Подтяни Git!' : 'Ничья.', old, nw;
    if (NET.user) { try { const j = await NET.api('result', { r: w === 'w' ? 'w' : w === 'b' ? 'l' : 'd', bot: bot.elo }); old = j.old; nw = j.elo; NET.setElo(nw); } catch { } }
    else { old = +localStorage.gelo || 100; nw = ne(old, bot.elo, w === 'w' ? 1 : w === 'b' ? 0 : .5); localStorage.gelo = nw; }
    say(nw === undefined ? t : t + ' Эло: ' + old + ' → ' + nw + ' (' + (nw >= old ? '+' : '') + (nw - old) + ')');
  } else {
    say(w === 'd' ? 'Ничья.' : w === me ? 'Мат! Ты победил 🎉' : 'Победил ' + oppName + '.');
    stopPoll();
    try { await post; await NET.api('game/end', { id: gid, result: w }); } catch { }
    NET.refresh();
  }
}

// ---- игра с другом: опрос сервера раз в 1,5 секунды ----
function stopPoll() { clearInterval(pollT); pollT = null; }
async function resync() {
  try { const g = await NET.api('game?id=' + gid); reset(); g.moves.forEach(play); busy = !myTurn() || !!over; draw(false); } catch { }
}
function startPoll() {
  stopPoll();
  pollT = setInterval(async () => {
    if (document.hidden || mode !== 'pvp') return;
    try {
      const g = await NET.api('game?id=' + gid + '&since=' + chatSince);
      g.chat.forEach(c => { chatSince = Math.max(chatSince, c.id); if (c.u !== NET.user.login) addMsg(c.u, c.m); });
      if (g.moves.length > hist.length) {
        let r; while (hist.length < g.moves.length) r = play(g.moves[hist.length]);
        draw(!!g.moves[g.moves.length - 1]); after(r);
        if (over) return settle();
        busy = !myTurn(); say('Твой ход: выбери свою фигуру.');
      }
      if (g.status === 'end' && !over) {
        over = { win: g.result }; busy = true; win(g.result); stopPoll();
        say(g.result === 'd' ? 'Ничья.' : g.result === me ? 'Соперник сдался. Победа! 🎉' : 'Партия окончена. Победил ' + oppName + '.'); NET.refresh();
      }
    } catch { }
  }, 1500);
}
async function startPvp(id) {
  try {
    const g = await NET.api('game?id=' + id);
    mode = 'pvp'; gid = id; me = g.w === NET.user.login ? 'w' : 'b'; flip = me === 'b'; chatSince = 0; reset(); g.moves.forEach(play);
    oppName = me === 'w' ? g.b : g.w; setOpp(oppName, 'Эло ' + (me === 'w' ? g.be : g.we), '#6a40c9');
    log.replaceChildren(); invr.hidden = true; tf.classList.add('on'); tb.classList.remove('on'); ng.hidden = true;
    busy = !myTurn() || !!over; draw(false);
    say('Ты играешь ' + (me === 'w' ? 'белыми' : 'чёрными') + '. ' + (myTurn() ? 'Твой ход!' : 'Ходит соперник.'));
    open(root); startPoll();
  } catch (e) { NET.toast(e.message); }
}
NET.onGame = startPvp;

function startBot() {
  stopPoll(); mode = 'bot'; me = 'w'; flip = false; gid = 0;
  const pe = NET.user ? NET.user.elo : (+localStorage.gelo || 100), be = pe + 60 + (Math.random() * 100 | 0), t = T.find(x => be < x.m);
  bot = { elo: be, t, name: rnd(t.n) }; reset(); busy = false; invr.hidden = true; ng.hidden = false;
  tb.classList.add('on'); tf.classList.remove('on'); log.replaceChildren();
  setOpp(bot.name, t.t + ' · Эло ' + be, t.c); botSay('Привет! Я ' + bot.name + '. Играем?'); draw(false);
  say('Ты белыми (снизу). Твоё Эло: ' + pe + '. Выбери фигуру, затем клетку.');
}
tb.onclick = startBot; ng.onclick = startBot;
tf.onclick = () => {
  if (!NET.user) { NET.auth(); return; }
  tb.classList.remove('on'); tf.classList.add('on'); invr.hidden = false;
  say('Введи логин друга и нажми «Позвать». Приглашение живёт 10 секунд, слать можно раз в 10 секунд.');
};
ib.onclick = async () => {
  const to = il.value.trim(); if (!to) return;
  if (await NET.invite(to)) {
    ib.disabled = true; let s = 10; ib.textContent = 'Ждём ' + s + ' с';
    const t = setInterval(() => { if (--s <= 0) { clearInterval(t); ib.disabled = false; ib.textContent = 'Позвать'; } else ib.textContent = 'Ждём ' + s + ' с'; }, 1000);
  }
};
rs.onclick = () => {
  if (over || !hist) return;
  over = { win: mode === 'bot' ? 'b' : (me === 'w' ? 'b' : 'w') }; win(over.win); settle();
};
cf.onsubmit = e => {
  e.preventDefault(); const t = ci.value.trim(); if (!t) return; ci.value = ''; addMsg('Ты', t, 'me');
  if (mode === 'bot') setTimeout(() => botSay(rnd(bot.t.k)), 700 + Math.random() * 800);
  else NET.api('game/chat', { id: gid, text: t }).catch(() => { });
};
document.getElementById('ch').onclick = () => { open(root); if (!started) { started = true; startBot(); } };
})();
