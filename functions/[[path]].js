// Один файл-«роутер» для всего API. Привязка базы D1 должна называться DB.
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const hex = a => [...new Uint8Array(a)].map(x => x.toString(16).padStart(2, '0')).join('');
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const now = () => Date.now();
// Итераций мало, потому что на бесплатном тарифе у функции всего ~10 мс процессорного времени
const hashPw = async (pw, salt) => {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 10000 }, k, 256));
};
const ne = (a, b, s) => Math.max(100, Math.round(a + 32 * (s - 1 / (1 + 10 ** ((b - a) / 400)))));
const cookie = (t, age) => ({ 'set-cookie': `sid=${t}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax` });
const PUBLIC = new Set(['register', 'login', 'leaders']);

async function who(req, db) {
  const m = /(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.get('cookie') || '');
  if (!m) return null;
  return db.prepare('SELECT u.login,u.elo,u.quiz FROM sessions s JOIN users u ON u.login=s.login WHERE s.token=? AND s.exp>?').bind(m[1], now()).first();
}
async function startSession(db, user) {
  const t = rnd(24);
  await db.prepare('DELETE FROM sessions WHERE exp<?').bind(now()).run();
  await db.prepare('INSERT INTO sessions(token,login,exp) VALUES(?,?,?)').bind(t, user.login, now() + 2592000000).run();
  return J(user, 200, cookie(t, 2592000));
}
const getGame = (db, id) => db.prepare('SELECT * FROM games WHERE id=?').bind(id).first();
const member = (g, me) => g && (g.w === me.login || g.b === me.login);

const H = {
  'POST register': async c => {
    const { login, password } = c.body;
    if (!/^[\wА-Яа-яЁё]{3,16}$/.test(login || '') || typeof password !== 'string' || password.length < 6 || password.length > 64)
      return J({ error: 'Логин: 3–16 букв или цифр. Пароль: от 6 символов.' }, 400);
    if (await c.db.prepare('SELECT 1 FROM users WHERE login=?').bind(login).first()) return J({ error: 'Такой логин уже занят' }, 409);
    const salt = rnd(16);
    await c.db.prepare('INSERT INTO users(login,salt,hash,created) VALUES(?,?,?,?)').bind(login, salt, await hashPw(password, salt), now()).run();
    return startSession(c.db, { login, elo: 100, quiz: 0 });
  },
  'POST login': async c => {
    const { login, password } = c.body;
    const u = await c.db.prepare('SELECT * FROM users WHERE login=?').bind(String(login || '')).first();
    if (!u || u.hash !== await hashPw(String(password || ''), u.salt)) return J({ error: 'Неверный логин или пароль' }, 401);
    return startSession(c.db, { login: u.login, elo: u.elo, quiz: u.quiz });
  },
  'POST logout': async c => {
    const m = /(?:^|; )sid=([a-f0-9]+)/.exec(c.req.headers.get('cookie') || '');
    if (m) await c.db.prepare('DELETE FROM sessions WHERE token=?').bind(m[1]).run();
    return J({ ok: 1 }, 200, cookie('', 0));
  },
  'GET me': async c => J(c.me),
  'GET leaders': async c => J({
    elo: (await c.db.prepare('SELECT login,elo FROM users ORDER BY elo DESC LIMIT 30').all()).results,
    quiz: (await c.db.prepare('SELECT login,quiz FROM users WHERE quiz>0 ORDER BY quiz DESC LIMIT 30').all()).results
  }),
  'POST quiz': async c => {
    const p = Math.min(10, Math.max(0, c.body.points | 0));
    await c.db.prepare('UPDATE users SET quiz=quiz+? WHERE login=?').bind(p, c.me.login).run();
    return J({ ok: 1 });
  },
  'POST result': async c => {
    const s = { w: 1, d: .5, l: 0 }[c.body.r], bot = c.body.bot | 0;
    if (s === undefined || bot < 100 || bot > 3000) return J({ error: 'Плохой результат' }, 400);
    const elo = ne(c.me.elo, bot, s);
    await c.db.prepare('UPDATE users SET elo=? WHERE login=?').bind(elo, c.me.login).run();
    return J({ old: c.me.elo, elo, d: elo - c.me.elo });
  },
  // ---- приглашения: раз в 10 секунд, живут 10 секунд ----
  'POST invite': async c => {
    const to = String(c.body.to || '');
    if (to === c.me.login) return J({ error: 'Себя звать нельзя' }, 400);
    if (!await c.db.prepare('SELECT 1 FROM users WHERE login=?').bind(to).first()) return J({ error: 'Нет такого игрока' }, 404);
    const last = await c.db.prepare('SELECT MAX(t) AS t FROM invites WHERE a=?').bind(c.me.login).first();
    const wait = 10000 - (now() - (last && last.t || 0));
    if (wait > 0) return J({ error: 'Приглашать можно раз в 10 секунд. Подожди ' + Math.ceil(wait / 1000) + ' с' }, 429);
    await c.db.prepare('INSERT INTO invites(a,b,t) VALUES(?,?,?)').bind(c.me.login, to, now()).run();
    return J({ ok: 1 });
  },
  'GET poll': async c => {
    const L = c.me.login, out = {};
    out.invite = await c.db.prepare("SELECT id,a AS from_user FROM invites WHERE b=? AND status='p' AND t>? ORDER BY t DESC LIMIT 1").bind(L, now() - 10000).first() || null;
    const acc = await c.db.prepare("SELECT id,game FROM invites WHERE a=? AND status='a' LIMIT 1").bind(L).first();
    if (acc) { out.game = acc.game; await c.db.prepare("UPDATE invites SET status='d' WHERE id=?").bind(acc.id).run(); }
    const dec = await c.db.prepare("SELECT id,b FROM invites WHERE a=? AND status='x' LIMIT 1").bind(L).first();
    if (dec) { out.declined = dec.b; await c.db.prepare("UPDATE invites SET status='z' WHERE id=?").bind(dec.id).run(); }
    return J(out);
  },
  'POST invite/answer': async c => {
    const i = await c.db.prepare("SELECT * FROM invites WHERE id=? AND b=? AND status='p' AND t>?").bind(c.body.id | 0, c.me.login, now() - 10000).first();
    if (!i) return J({ error: 'Приглашение уже пропало' }, 410);
    if (!c.body.accept) { await c.db.prepare("UPDATE invites SET status='x' WHERE id=?").bind(i.id).run(); return J({ ok: 1 }); }
    const [w, b] = Math.random() < .5 ? [i.a, i.b] : [i.b, i.a];
    const g = await c.db.prepare('INSERT INTO games(w,b,t) VALUES(?,?,?)').bind(w, b, now()).run();
    const gid = g.meta.last_row_id;
    await c.db.prepare("UPDATE invites SET status='a',game=? WHERE id=?").bind(gid, i.id).run();
    return J({ game: gid });
  },
  // ---- партия между игроками ----
  'GET game': async c => {
    const id = +c.u.searchParams.get('id'), since = +c.u.searchParams.get('since') || 0;
    const g = await c.db.prepare('SELECT g.*,uw.elo AS we,ub.elo AS be FROM games g JOIN users uw ON uw.login=g.w JOIN users ub ON ub.login=g.b WHERE g.id=?').bind(id).first();
    if (!member(g, c.me)) return J({ error: 'Нет такой партии' }, 404);
    const chat = (await c.db.prepare('SELECT id,u,m FROM chat WHERE game=? AND id>? ORDER BY id LIMIT 50').bind(id, since).all()).results;
    return J({ w: g.w, b: g.b, we: g.we, be: g.be, moves: JSON.parse(g.moves), status: g.status, result: g.result, chat });
  },
  'POST game/move': async c => {
    const { id, n, move } = c.body, g = await getGame(c.db, id);
    if (!member(g, c.me) || g.status !== 'on') return J({ error: 'Партия закончена' }, 409);
    const mv = JSON.parse(g.moves);
    if ((mv.length % 2 ? g.b : g.w) !== c.me.login || n !== mv.length) return J({ error: 'Сейчас не твой ход' }, 409);
    if (move !== null && !(Array.isArray(move) && move.length === 2 && move.every(x => Number.isInteger(x) && x >= 0 && x < 64))) return J({ error: 'Плохой ход' }, 400);
    mv.push(move);
    await c.db.prepare('UPDATE games SET moves=? WHERE id=?').bind(JSON.stringify(mv), id).run();
    return J({ ok: 1 });
  },
  'POST game/chat': async c => {
    const g = await getGame(c.db, c.body.id), text = String(c.body.text || '').trim().slice(0, 200);
    if (!member(g, c.me) || !text) return J({ error: 'Нельзя' }, 400);
    await c.db.prepare('INSERT INTO chat(game,u,m,t) VALUES(?,?,?,?)').bind(g.id, c.me.login, text, now()).run();
    return J({ ok: 1 });
  },
  'POST game/end': async c => {
    const { id, result } = c.body, g = await getGame(c.db, id);
    if (!['w', 'b', 'd'].includes(result) || !member(g, c.me)) return J({ error: 'Нельзя' }, 400);
    const r = await c.db.prepare("UPDATE games SET status='end',result=? WHERE id=? AND status='on'").bind(result, id).run();
    if (!r.meta.changes) return J({ done: 1 });
    const ew = (await c.db.prepare('SELECT elo FROM users WHERE login=?').bind(g.w).first()).elo;
    const eb = (await c.db.prepare('SELECT elo FROM users WHERE login=?').bind(g.b).first()).elo;
    const s = result === 'w' ? 1 : result === 'b' ? 0 : .5;
    await c.db.batch([
      c.db.prepare('UPDATE users SET elo=? WHERE login=?').bind(ne(ew, eb, s), g.w),
      c.db.prepare('UPDATE users SET elo=? WHERE login=?').bind(ne(eb, ew, 1 - s), g.b)
    ]);
    return J({ ok: 1 });
  }
};


export async function onRequest({ request, env, params, next }) {
  const u = new URL(request.url);
  const path = [].concat(params.path || []).join('/');

  // Отдаём главную страницу и статические файлы Cloudflare Pages
  if (
    request.method === 'GET' &&
    (!path || path.includes('.'))
  ) {
    return next();
  }

  const db = env.DB;
  if (!db) {
    return J({ error: 'База не подключена: добавь D1 binding с именем DB' }, 500);
  }

  const h = H[request.method + ' ' + path];
  if (!h) return J({ error: 'Не найдено' }, 404);

  let body = {};
  if (request.method === 'POST') {
    try {
      body = await request.json();
    } catch {}
  }

  const me = await who(request, db);
  if (!me && !PUBLIC.has(path)) {
    return J({ error: 'Сначала войди в аккаунт' }, 401);
  }

  try {
    return await h({ db, body, me, u, req: request });
  } catch (e) {
    return J({ error: 'Ошибка сервера' }, 500);
  }
}

