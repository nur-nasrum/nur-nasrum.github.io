// Highlights the nav link of the section in view, with a sliding underline,
// and lifts the bar with a shadow once the page is scrolled.
export function initNav() {
  const nav = document.querySelector('nav');
  const list = nav && nav.querySelector('.nav-links');
  const indicator = list && list.querySelector('.nav-indicator');
  if (!list) return;

  const links = [...list.querySelectorAll('a[href^="#"]')];
  const sections = links
    .map((a) => document.getElementById(a.getAttribute('href').slice(1)))
    .filter(Boolean);

  let active = null;

  const moveIndicator = (link) => {
    if (!indicator) return;
    if (!link) { indicator.style.opacity = '0'; return; }
    indicator.style.width = `${link.offsetWidth}px`;
    indicator.style.transform = `translate(${link.offsetLeft}px, ${link.offsetTop + link.offsetHeight}px)`;
    indicator.style.opacity = '1';
    // On phones the links scroll sideways; keep the active one in view.
    if (list.scrollWidth > list.clientWidth) {
      const left = link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2;
      list.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
  };

  const setActive = (id) => {
    const link = links.find((a) => a.getAttribute('href') === `#${id}`) || null;
    if (link === active) return;
    if (active) active.classList.remove('is-active');
    if (link) link.classList.add('is-active');
    active = link;
    moveIndicator(link);
  };

  // On narrow screens the bar lives under the hero instead of above it.
  const home = { parent: nav.parentNode, next: nav.nextSibling };
  const rail = document.querySelector('.rail');
  const stacked = window.matchMedia('(max-width: 900px)');
  const place = () => {
    if (stacked.matches && rail) rail.after(nav);
    else home.parent.insertBefore(nav, home.next);
    moveIndicator(active);
  };

  const update = () => {
    nav.classList.toggle('is-scrolled', window.scrollY > 4 && nav.getBoundingClientRect().top <= 0.5);
    const line = nav.offsetHeight + window.innerHeight * 0.3;
    let current = null;
    for (const s of sections) {
      if (s.getBoundingClientRect().top <= line) current = s.id;
    }
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atBottom && sections.length) current = sections[sections.length - 1].id;
    setActive(current);
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  };

  stacked.addEventListener('change', () => { place(); onScroll(); });
  place();

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { moveIndicator(active); onScroll(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveIndicator(active));
  update();
}
