// Activities: every 4 seconds the next card (in turn) advances to its next photo.
// Clicking a card opens a gallery with the description over the photo,
// tabs to switch activity, arrows / swipe / keyboard to move between photos.
const STEP_MS = 4000;
const FOCUSABLE = 'button:not([disabled])';

export function initActivities() {
  const cards = [...document.querySelectorAll('.activity-card')];
  if (!cards.length) return;

  const data = cards.map((card) => ({
    card,
    title: card.querySelector('.activity-title span').textContent,
    icon: card.querySelector('.act-icon').outerHTML,
    desc: card.querySelector('.activity-desc').textContent,
    slides: [...card.querySelectorAll('.activity-slide')],
    count: card.querySelector('.activity-count'),
    index: 0,
  }));

  const show = (d, i) => {
    d.slides[d.index].classList.remove('is-active');
    d.index = (i + d.slides.length) % d.slides.length;
    d.slides[d.index].classList.add('is-active');
    d.count.textContent = `${d.index + 1} / ${d.slides.length}`;
  };

  // ---- auto rotation, one card per step
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let turn = 0;
  let timer = null;
  let hovered = null;
  let galleryOpen = false;

  const step = () => {
    if (galleryOpen || document.hidden) return;
    const d = data[turn % data.length];
    turn += 1;
    if (d.card !== hovered && d.slides.length > 1) show(d, d.index + 1);
  };
  const start = () => { if (!reduced && !timer) timer = setInterval(step, STEP_MS); };
  const stop = () => { clearInterval(timer); timer = null; };

  cards.forEach((card) => {
    card.addEventListener('mouseenter', () => { hovered = card; });
    card.addEventListener('mouseleave', () => { hovered = null; });
  });

  // Only rotate while the section is on screen.
  const section = document.getElementById('activities');
  if ('IntersectionObserver' in window && section) {
    new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()), { threshold: 0.15 }).observe(section);
  } else {
    start();
  }

  // ---- gallery
  let box = null;
  let current = 0;
  let lastTrigger = null;
  let els = {};

  const build = () => {
    box = document.createElement('div');
    box.className = 'act-lightbox';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Activities gallery');
    box.innerHTML = `
      <div class="act-lb-bar">
        <div class="act-lb-tabs" role="tablist">
          ${data.map((d, i) => `<button class="act-lb-tab" type="button" role="tab" data-i="${i}">${d.title}</button>`).join('')}
        </div>
        <span class="act-lb-count" aria-live="polite"></span>
        <button class="act-lb-btn act-lb-close" type="button" aria-label="Close gallery">✕</button>
      </div>
      <div class="act-lb-stage">
        <button class="act-lb-nav act-lb-prev" type="button" aria-label="Previous photo"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
        <figure class="act-lb-figure">
          <img class="act-lb-img" alt="" draggable="false">
          <figcaption class="act-lb-caption">
            <div class="act-lb-title"></div>
            <div class="act-lb-photo"></div>
            <p class="act-lb-desc"></p>
          </figcaption>
        </figure>
        <button class="act-lb-nav act-lb-next" type="button" aria-label="Next photo"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
      </div>`;
    document.body.appendChild(box);
    els = {
      tabs: [...box.querySelectorAll('.act-lb-tab')],
      count: box.querySelector('.act-lb-count'),
      img: box.querySelector('.act-lb-img'),
      title: box.querySelector('.act-lb-title'),
      photo: box.querySelector('.act-lb-photo'),
      desc: box.querySelector('.act-lb-desc'),
      close: box.querySelector('.act-lb-close'),
      stage: box.querySelector('.act-lb-stage'),
    };
    els.tabs.forEach((tab) => tab.addEventListener('click', () => render(Number(tab.dataset.i), 0)));
    els.close.addEventListener('click', close);
    box.querySelector('.act-lb-prev').addEventListener('click', () => move(-1));
    box.querySelector('.act-lb-next').addEventListener('click', () => move(1));
    els.stage.addEventListener('click', (e) => { if (e.target === els.stage) close(); });
    els.img.addEventListener('contextmenu', (e) => e.preventDefault());

    let x0 = null;
    els.stage.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    els.stage.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) move(dx < 0 ? 1 : -1);
      x0 = null;
    });

    document.addEventListener('keydown', (e) => {
      if (box.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowRight') move(1);
      else if (e.key === 'ArrowLeft') move(-1);
      else if (e.key === 'Tab') {
        const items = [...box.querySelectorAll(FOCUSABLE)];
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  };

  const render = (a, i) => {
    current = a;
    const d = data[a];
    const idx = (i + d.slides.length) % d.slides.length;
    const slide = d.slides[idx];
    show(d, idx); // keep the card in sync with the gallery
    els.img.src = slide.currentSrc || slide.src;
    els.img.alt = slide.alt;
    els.img.style.animation = 'none';
    void els.img.offsetWidth; // restart the fade-in
    els.img.style.animation = '';
    els.title.innerHTML = `${d.icon}<span></span>`;
    els.title.querySelector('span').textContent = d.title;
    els.photo.textContent = slide.dataset.caption || '';
    els.desc.textContent = d.desc;
    els.count.textContent = `${idx + 1} / ${d.slides.length}`;
    els.tabs.forEach((tab, t) => tab.setAttribute('aria-selected', String(t === a)));
  };

  // Past the last photo of an activity, continue into the next activity.
  const move = (dir) => {
    const d = data[current];
    const next = d.index + dir;
    if (next >= d.slides.length) render((current + 1) % data.length, 0);
    else if (next < 0) {
      const a = (current - 1 + data.length) % data.length;
      render(a, data[a].slides.length - 1);
    } else render(current, next);
  };

  const open = (a) => {
    if (!box) build();
    lastTrigger = document.activeElement;
    galleryOpen = true;
    render(a, data[a].index);
    box.hidden = false;
    document.documentElement.classList.add('act-open');
    requestAnimationFrame(() => box.classList.add('is-visible'));
    els.close.focus({ preventScroll: true });
  };

  const close = () => {
    if (!box || box.hidden) return;
    galleryOpen = false;
    box.classList.remove('is-visible');
    box.hidden = true;
    document.documentElement.classList.remove('act-open');
    if (lastTrigger) lastTrigger.focus({ preventScroll: true });
  };

  data.forEach((d, a) => d.card.querySelector('.activity-media').addEventListener('click', () => open(a)));
}
