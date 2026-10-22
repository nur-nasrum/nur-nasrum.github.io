const VISIBLE_COUNT = 6;

export function initNews() {
  const btn = document.getElementById('moreBtn');
  const items = document.querySelectorAll('#newsList .news-item');
  if (!btn || !items.length) return;

  let expanded = false;
  const render = () => {
    items.forEach((item, i) => {
      if (i >= VISIBLE_COUNT) item.style.display = expanded ? 'grid' : 'none';
    });
    btn.textContent = expanded ? 'Show less ↑' : 'Show more ↓';
    btn.setAttribute('aria-expanded', String(expanded));
  };

  render();
  btn.addEventListener('click', () => {
    expanded = !expanded;
    render();
  });
}
