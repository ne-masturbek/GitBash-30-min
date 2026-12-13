// Связь с сервером: аккаунт, лидеры, приглашения на партию
(() => {
const { el, open, close, fx } = GQ;
const api = async (p, b) => {
  let r;
  try { r = await fetch('/api/' + p, b === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); }
  catch { throw Object.assign(new Error('Нет связи с сервером'), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Сервер не отвечает (бэкенд не подключён?)'), { status: r.status });
  return j;
};
const NET = window.NET = { user: null, api, onGame: null };
const au = document.getElementById('au'), lb = document.getElementById('lb');
const paint = () => { au.textContent = NET.user ? NET.user.login + ' · ' + NET.user.elo : 'Войти'; };
NET.setElo = e => { if (NET.user) { NET.user.elo = e; paint(); } };
NET.refresh = async () => { try { NET.user = await api('me'); } catch { NET.user = null; } paint(); };
const toast = t => { const d = el('div', 'toast', t); document.body.append(d); setTimeout(() => d.remove(), 3500); };
NET.toast = toast;
const btn = (t, f, c) => { const b = el('button', c || 'lv', t); b.type = 'button'; b.onclick = f; return b; };

NET.auth = () => {
  const f = el('form'), l = el('input', 'in'), p = el('input', 'in'), m = el('p', 'fb no');
  l.placeholder = 'Логин (3–16 символов)'; l.maxLength = 16; l.autocomplete = 'username';
  p.type = 'password'; p.placeholder = 'Пароль (от 6 символов)'; p.autocomplete = 'current-password';
  const go = async k => {
    m.textContent = '';
    try { NET.user = await api(k, { login: l.value.trim(), password: p.value }); paint(); close(); toast('Привет, ' + NET.user.login + '!'); }
    catch (e) { m.textContent = e.message; fx(); }
  };
  f.onsubmit = e => { e.preventDefault(); go('login'); };
  const b1 = el('button', 'lv', 'Войти'); b1.type = 'submit';
  f.append(el('h2', 'ph', 'Вход'), el('p', 'note', 'Нет аккаунта? Придумай логин и пароль и нажми «Зарегистрироваться».'), l, p, m, b1, btn('Зарегистрироваться', () => go('register')));
  open(f);
};
function profile() {
  const w = el('div');
  w.append(el('h2', 'ph', NET.user.login), el('p', 'note', 'Эло в шахматах: ' + NET.user.elo + ' · очки теста: ' + NET.user.quiz),
    btn('Выйти', async () => { try { await api('logout', {}); } catch { } NET.user = null; paint(); close(); }));
  open(w);
}
au.onclick = () => NET.user ? profile() : NET.auth();

async function leaders() {
  const w = el('div'), tabs = el('div', 'tabs'), list = el('div');
  w.append(el('h2', 'ph', '🏆 Лидеры'), tabs, list); open(w);
  let d;
  try { d = await api('leaders'); } catch (e) { list.append(el('p', 'note', 'Не удалось загрузить: ' + e.message)); return; }
  const show = k => {
    list.replaceChildren();
    d[k].forEach((r, i) => {
      const row = el('div', 'lr' + (NET.user && NET.user.login === r.login ? ' me' : ''));
      row.append(el('span', 'pl', ['🥇', '🥈', '🥉'][i] || i + 1), el('b', '', r.login), el('span', 'v', k === 'elo' ? 'Эло ' + r.elo : r.quiz + ' очк.'));
      if (NET.user && NET.user.login !== r.login) row.append(btn('Позвать', () => NET.invite(r.login), 'mini'));
      list.append(row);
    });
    if (!d[k].length) list.append(el('p', 'note', 'Пока пусто. Стань первым!'));
  };
  [['elo', 'Шахматы'], ['quiz', 'Тест']].forEach(([k, n]) => {
    const t = btn(n, () => { [...tabs.children].forEach(x => x.classList.remove('on')); t.classList.add('on'); show(k); }, 'tab'); tabs.append(t);
  });
  tabs.firstChild.click();
}
lb.onclick = leaders;

NET.invite = async to => {
  if (!NET.user) { toast('Сначала войди в аккаунт'); NET.auth(); return false; }
  try { await api('invite', { to }); toast('Приглашение отправлено. Оно живёт 10 секунд.'); return true; }
  catch (e) { toast(e.message); fx(); return false; }
};

// Баннер входящего приглашения (исчезает через 10 секунд)
const inv = el('div'); inv.id = 'inv'; inv.hidden = true; document.body.append(inv);
let shown = 0, it;
function showInv(i) {
  shown = i.id; inv.replaceChildren();
  const cd = el('div', 'cd'); cd.append(el('i'));
  inv.append(el('span', '', i.from_user + ' зовёт тебя сыграть в шахматы'), btn('Принять', () => ans(i.id, true), 'mini ok'), btn('Отклонить', () => ans(i.id, false), 'mini no'), cd);
  inv.hidden = false; clearTimeout(it); it = setTimeout(() => { inv.hidden = true; }, 10000);
}
async function ans(id, ok) {
  inv.hidden = true; clearTimeout(it);
  try { const j = await api('invite/answer', { id, accept: ok }); if (ok && j.game && NET.onGame) NET.onGame(j.game); }
  catch (e) { toast(e.message); }
}
// Опрос раз в 4 секунды, только когда вкладка открыта (экономим бесплатные лимиты)
async function tick() {
  if (!NET.user || document.hidden) return;
  try {
    const j = await api('poll');
    if (j.invite && j.invite.id !== shown) showInv(j.invite);
    if (j.game && NET.onGame) NET.onGame(j.game);
    if (j.declined) toast(j.declined + ' отклонил(а) приглашение');
  } catch { }
}
setInterval(tick, 4000);
NET.refresh();
})();
