// Тест + общий оверлей для шахмат. Вопрос: [текст, правильный, неверный1, неверный2]
(() => {
const Q = {
easy: [
['Что показывает команда pwd?','Папку, в которой ты находишься','Список файлов в папке','Версию Git'],
['Что делает mkdir?','Создаёт новую папку','Удаляет папку','Показывает файлы'],
['Что такое Git?','Система контроля версий','Сайт в интернете','Окно с командами'],
['Что такое GitHub?','Сайт для хранения репозиториев','Программа для печати команд','Папка на компьютере'],
['Что делает ls?','Показывает файлы в папке','Создаёт файл','Удаляет все файлы'],
['Какая команда проверяет, что Git установлен?','git --version','git install','git start'],
['Что делает git init?','Создаёт репозиторий в папке','Скачивает проект с GitHub','Отправляет проект на GitHub'],
['Что показывает git status?','Какие файлы изменились','Историю всех коммитов','Версию Git'],
['Что такое Git Bash?','Окно, куда вводят команды','Сайт для проектов','Облако с файлами'],
['Что делает cd ..?','Поднимает на уровень выше','Создаёт папку','Удаляет текущую папку']],
mid: [
['Что делает git add .?','Добавляет все изменения в очередь на коммит','Отправляет проект на GitHub','Создаёт новую ветку'],
['Что значит -m в git commit -m?','Сообщение к коммиту','Слияние веток','Главная ветка'],
['Что делает git push?','Отправляет коммиты на GitHub','Скачивает изменения','Создаёт ветку'],
['Что делает git pull?','Забирает новое с GitHub и вливает','Отправляет коммиты на GitHub','Удаляет ветку'],
['Что делает git clone?','Копирует репозиторий с GitHub на компьютер','Создаёт пустую папку','Стирает историю'],
['Что такое origin?','Имя адреса репозитория на GitHub','Название главной ветки','Имя пользователя'],
['Что делает git switch -c new?','Создаёт ветку new и переходит в неё','Удаляет ветку new','Сливает ветку new в main'],
['Что покажет git log --oneline?','Коммиты по одной строке','Изменённые файлы','Список веток'],
['Для чего нужен .gitignore?','Список файлов, которые Git не отслеживает','Список коммитов','Хранение паролей от GitHub'],
['Что делает git merge имя?','Сливает ветку в текущую','Удаляет ветку','Отправляет ветку на GitHub']],
hard: [
['Какой SSH-ключ нельзя никому показывать?','Приватный, без .pub','Публичный, с .pub','Можно показывать оба'],
['Какой ключ вставляют на GitHub?','Публичный (.pub)','Приватный','Любой из двух'],
['Что такое HEAD?','Указатель на текущий коммит','Главная ветка проекта','Адрес на GitHub'],
['Что означает HEAD~1?','Коммит на шаг назад от текущего','Следующий коммит','Самый первый коммит'],
['Что такое конфликт в Git?','Две разные правки одной строки','Ошибка при установке','Забытый пароль'],
['Что означают метки <<<<<<< и >>>>>>>?','Границы двух конфликтующих вариантов','Новые ветки','Комментарии автора'],
['Чем revert безопаснее reset?','Создаёт новый коммит и не переписывает историю','Работает быстрее','Удаляет лишние файлы'],
['Что делает git stash?','Прячет текущие правки в тайник','Удаляет последний коммит','Создаёт ветку'],
['Чем fetch отличается от pull?','fetch скачивает, но не вливает','fetch сразу вливает','Ничем, это одно и то же'],
['Что делает git push -u origin main?','Отправляет main и запоминает связку','Удаляет main с GitHub','Создаёт SSH-ключ']]
};
const all = () => [...Q.easy, ...Q.mid, ...Q.hard];
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };

const ov = el('div'); ov.id = 'ov'; ov.hidden = true;
const panel = el('div', 'panel'), x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Закрыть');
const pc = el('div'); panel.append(x, pc); ov.append(panel);
const flash = el('div'); flash.id = 'flash';
document.body.append(ov, flash);
const close = () => { ov.hidden = true; document.body.style.overflow = ''; };
x.onclick = close; ov.onclick = e => { if (e.target === ov) close(); };
addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

function open(node) { pc.replaceChildren(node); ov.hidden = false; document.body.style.overflow = 'hidden'; }
function fx() {
  flash.classList.remove('on'); panel.classList.remove('shake'); void panel.offsetWidth;
  flash.classList.add('on'); panel.classList.add('shake');
}
function ask(box, it, cb) {
  const [q, r, ...w] = it, fb = el('p', 'fb');
  box.replaceChildren(el('p', 'qq', q));
  const opts = shuf([r, ...w]).map(t => { const b = el('button', 'opt', t); b.type = 'button'; return b; });
  box.append(...opts, fb);
  opts.forEach(b => b.onclick = () => {
    opts.forEach(o => o.disabled = true);
    if (b.textContent === r) { b.classList.add('good'); fb.className = 'fb ok'; fb.textContent = 'Верно!'; setTimeout(() => cb(true), 800); }
    else {
      b.classList.add('bad'); opts.find(o => o.textContent === r).classList.add('good');
      fb.className = 'fb no'; fb.textContent = 'Неверно. Правильный ответ: ' + r; fx(); setTimeout(() => cb(false), 2300);
    }
  });
}
window.GQ = { open, ask, all, shuf, el, fx, close };

const LV = [
  ['easy', 'Лёгкий', 'Папки, Git, GitHub: самые основы', '#2fa66a'],
  ['mid', 'Средний', 'Коммиты, ветки, push и pull', '#ec7a1c'],
  ['hard', 'Сложный', 'SSH, HEAD, конфликты, откаты', '#e5484d'],
  ['mix', 'Всё вместе', '10 случайных вопросов изо всех уровней', '#6a9cf0']
];
function levels() {
  const w = el('div');
  w.append(el('h2', 'ph', 'Тест по Git Bash'), el('p', 'note', 'Выбери уровень. 10 вопросов, у каждого 3 варианта. Ошибёшься: экран затрясётся и покажет правильный ответ.'));
  LV.forEach(([k, n, d, c]) => {
    const b = el('button', 'lv'); b.type = 'button'; b.style.setProperty('--c', c);
    b.append(el('b', '', n), el('span', '', d)); b.onclick = () => run(k); w.append(b);
  });
  open(w);
}
function run(k) {
  const list = shuf(k === 'mix' ? all() : Q[k]).slice(0, 10); let i = 0, ok = 0;
  const w = el('div'); open(w);
  const next = () => {
    if (i >= list.length) return done(w, ok, list.length);
    const bar = el('div', 'pg'), f = el('i'); f.style.width = i / list.length * 100 + '%'; bar.append(f);
    const box = el('div', 'qbox');
    w.replaceChildren(el('p', 'note', 'Вопрос ' + (i + 1) + ' из ' + list.length + ' · верно: ' + ok), bar, box);
    ask(box, list[i], g => { if (g) ok++; i++; next(); });
  };
  next();
}
function done(w, ok, n) {
  if (window.NET && NET.user) NET.api('quiz', { points: ok }).then(() => NET.refresh()).catch(() => {});
  const m = ok >= 9 ? 'Ты Git-бог. Учитель в шоке.' : ok >= 6 ? 'Неплохо! Ещё немного практики.' : 'Загляни в справочник и попробуй снова.';
  const r = el('div', 'score', ok + ' / ' + n);
  const a = el('button', 'lv'), b = el('button', 'lv');
  a.textContent = 'Выбрать уровень'; b.textContent = 'Закрыть'; a.type = b.type = 'button'; a.onclick = levels; b.onclick = close;
  w.replaceChildren(el('h2', 'ph', 'Результат'), r, el('p', 'note', m), a, b);
}
document.getElementById('qz').onclick = levels;
})();
