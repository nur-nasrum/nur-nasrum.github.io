export function initTheme() {
  const root = document.documentElement;
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;

  const sync = () => {
    btn.setAttribute('aria-pressed', String(root.getAttribute('data-theme') === 'dark'));
  };

  sync();
  btn.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    if (next === 'light') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', 'dark');
    localStorage.setItem('theme', next);
    sync();
  });
}
