// Полоса прогресса
const fill = document.querySelector('#bar i');
addEventListener('scroll', () => {
  const h = document.documentElement;
  const p = h.scrollTop / (h.scrollHeight - h.clientHeight || 1);
  fill.style.width = (p * 100) + '%';
}, { passive: true });

// Плавное появление карточек
document.querySelectorAll('.zone').forEach(z => z.classList.add('pre'));
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: 0.12 });
document.querySelectorAll('.zone article').forEach(a => io.observe(a));

// Подсветка текущей категории в меню
const links = [...document.querySelectorAll('#nav a')];
const zio = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(l => l.classList.toggle('on', l.hash === '#' + e.target.id));
}), { rootMargin: '-40% 0px -55% 0px' });
document.querySelectorAll('.zone').forEach(z => zio.observe(z));

// Кнопка «Копировать» у каждого блока кода
document.querySelectorAll('pre').forEach(pre => {
  const b = document.createElement('button');
  b.className = 'copy'; b.textContent = 'Копировать';
  b.style.setProperty('--c', getComputedStyle(pre.closest('.zone')).getPropertyValue('--c'));
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(pre.innerText.replace(/Копировать$/, '').trim()); b.textContent = 'Готово'; }
    catch { b.textContent = 'Не вышло'; }
    setTimeout(() => b.textContent = 'Копировать', 1500);
  };
  pre.appendChild(b);
});
