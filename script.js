// Полоса прогресса
const fill = document.querySelector('#bar i');
addEventListener('scroll', () => {
  const h = document.documentElement;
  fill.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight || 1) * 100) + '%';
}, { passive: true });

// Боковое меню строится само из заголовков зон и статей
const side = document.createElement('aside'); side.id = 'side';
side.innerHTML = '<a class="home" href="#top">Git без паники</a>';
let n = 0;
document.querySelectorAll('.zone').forEach(z => {
  const c = z.style.getPropertyValue('--c');
  side.insertAdjacentHTML('beforeend', `<h4 style="--c:${c}"><i></i>${z.querySelector('h2').textContent}</h4>`);
  z.querySelectorAll('article').forEach(a => {
    a.id = a.id || 'a' + (++n);
    const l = document.createElement('a'); l.className = 'l'; l.href = '#' + a.id;
    l.textContent = a.querySelector('h3').textContent; side.appendChild(l);
  });
});
document.body.prepend(side);
const burger = document.createElement('button'); burger.className = 'burger'; burger.textContent = '☰';
burger.setAttribute('aria-label', 'Меню'); burger.onclick = () => side.classList.toggle('open');
document.body.prepend(burger);
side.addEventListener('click', e => { if (e.target.closest('a')) side.classList.remove('open'); });
document.body.id = 'top';

// Плавное появление карточек
document.querySelectorAll('.zone').forEach(z => z.classList.add('pre'));
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: 0.05 });
document.querySelectorAll('.zone article').forEach(a => io.observe(a));

// Подсветка текущего раздела в меню и в чипах
const links = [...side.querySelectorAll('a.l')], chips = [...document.querySelectorAll('#nav a')];
const aio = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) {
    links.forEach(l => l.classList.toggle('on', l.hash === '#' + e.target.id));
    const zid = '#' + e.target.closest('.zone').id;
    chips.forEach(c => c.classList.toggle('on', c.hash === zid));
  }
}), { rootMargin: '-20% 0px -70% 0px' });
document.querySelectorAll('.zone article').forEach(a => aio.observe(a));

// Кнопка «Копировать»
document.querySelectorAll('pre').forEach(pre => {
  const b = document.createElement('button');
  b.className = 'copy'; b.textContent = 'Копировать';
  b.style.setProperty('--c', getComputedStyle(pre.closest('.zone')).getPropertyValue('--c'));
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(pre.querySelector('code').innerText); b.textContent = 'Готово'; }
    catch { b.textContent = 'Не вышло'; }
    setTimeout(() => b.textContent = 'Копировать', 1500);
  };
  pre.appendChild(b);
});
