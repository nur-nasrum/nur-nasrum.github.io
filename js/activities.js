// Activities: a calm slideshow. Only one card changes at a time: every 3 s the
// next card in line moves to its next photo, so each photo stays up for 9 s,
// long enough to look at it and read its caption. A card holds still while it
// is hovered, focused or its description is opened, and nothing runs off screen.
// Each photo carries its own description (data-desc), clamped to two lines
// (Photography shows the photo's title, data-caption, instead);
// clicking the description shows all of it.
// Clicking a card opens a gallery with the description over the photo,
// tabs to switch activity, arrows / swipe / keyboard to move between photos.
const STEP_MS = 3000; // gap between one card changing and the next
const FOCUSABLE = 'button:not([disabled])';

export function initActivities() {
  const cards = [...document.querySelectorAll('.activity-card')];
  if (!cards.length) return;

  // Photography changes order on every load
  const photo = cards.find((c) => c.dataset.activity === 'photography');
  if (photo) {
    const slides = [...photo.querySelectorAll('.activity-slide')];
    for (let i = slides.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [slides[i], slides[k]] = [slides[k], slides[i]];
    }
    const anchor = photo.querySelector('.activity-count');
    slides.forEach((el, i) => {
      el.classList.toggle('is-active', i === 0);
      anchor.before(el);
    });
    photo.querySelector('.activity-desc').textContent = slides[0].dataset.caption || '';
  }

  const data = cards.map((card) => ({
    card,
    title: card.querySelector('.activity-title span').textContent,
    // Photography shows each photo's title rather than a description
    isPhoto: card.dataset.activity === 'photography',
    icon: card.querySelector('.act-icon').outerHTML,
    descEl: card.querySelector('.activity-desc'),
    slides: [...card.querySelectorAll('.activity-slide')],
    count: card.querySelector('.activity-count'),
    index: 0,
  }));

  const descOf = (d, i) => (d.isPhoto ? d.slides[i].dataset.caption : d.slides[i].dataset.desc) || '';

  const show = (d, i) => {
    const next = (i + d.slides.length) % d.slides.length;
    if (next === d.index) return;
    d.slides[d.index].classList.remove('is-active');
    d.index = next;
    d.slides[d.index].classList.add('is-active');
    d.count.textContent = `${d.index + 1} / ${d.slides.length}`;
    // fade the description out, swap it, fade back in
    d.descEl.classList.add('is-changing');
    clearTimeout(d.descTimer);
    d.descTimer = setTimeout(() => {
      d.descEl.textContent = descOf(d, d.index);
      d.descEl.classList.remove('is-changing', 'is-expanded');
      d.held = false;
      fit(d);
    }, 300);
  };

  // ---- descriptions: two lines, click to show the rest
  const fit = (d) => {
    const el = d.descEl;
    el.classList.remove('is-clamped');
    if (el.classList.contains('is-expanded')) return;
    const clamped = el.scrollHeight > el.clientHeight + 1;
    el.classList.toggle('is-clamped', clamped);
    if (clamped) {
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-expanded', 'false');
    } else {
      el.removeAttribute('role');
      el.removeAttribute('tabindex');
      el.removeAttribute('aria-expanded');
    }
  };
  const toggleDesc = (d) => {
    const el = d.descEl;
    if (!el.classList.contains('is-clamped') && !el.classList.contains('is-expanded')) return;
    const open = !el.classList.contains('is-expanded');
    el.classList.toggle('is-expanded', open);
    el.classList.toggle('is-clamped', !open);
    el.setAttribute('aria-expanded', String(open));
    d.held = open;
  };
  data.forEach((d) => {
    d.descEl.addEventListener('click', () => toggleDesc(d));
    d.descEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleDesc(d); }
    });
    d.descEl.addEventListener('transitionend', () => fit(d));
  });
  const fitAll = () => data.forEach(fit);
  window.addEventListener('resize', fitAll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  fitAll();

  // ---- slideshow: one card at a time, in turn
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let galleryOpen = false;
  let turn = 0;

  data.forEach((d) => {
    const media = d.card.querySelector('.activity-media');
    d.card.addEventListener('mouseenter', () => { d.hovered = true; });
    d.card.addEventListener('mouseleave', () => { d.hovered = false; });
    media.addEventListener('focus', () => { d.hovered = true; });
    media.addEventListener('blur', () => { d.hovered = false; });
  });

  const section = document.getElementById('activities');
  const onScreen = () => {
    if (!section) return true;
    const r = section.getBoundingClientRect();
    return r.top < window.innerHeight * 0.8 && r.bottom > window.innerHeight * 0.2;
  };

  const step = () => {
    if (galleryOpen || document.hidden || !onScreen()) return;
    const d = data[turn % data.length];
    turn += 1;
    if (!d.hovered && !d.held && d.slides.length > 1) show(d, d.index + 1);
  };
  if (!reduced) setInterval(step, STEP_MS);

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
            <div class="act-lb-rule" aria-hidden="true"></div>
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
      caption: box.querySelector('.act-lb-caption'),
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
    els.caption.classList.toggle('is-photo', d.isPhoto);
    els.photo.textContent = slide.dataset.caption || '';
    els.desc.textContent = d.isPhoto ? '' : descOf(d, idx);
    els.desc.hidden = d.isPhoto || !els.desc.textContent;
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
