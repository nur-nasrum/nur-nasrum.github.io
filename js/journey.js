// The intro journey: a vertical timeline that starts at 2020 (bottom) and is
// scrolled upward to today. The accent line fills up to the middle of the view,
// and the steps below that point are marked as passed.
export function initJourney() {
  const journey = document.querySelector('.journey');
  if (!journey) return;
  const scroller = journey.querySelector('.journey-scroll');
  const list = journey.querySelector('.journey-list');
  const steps = [...list.querySelectorAll('.j-step')];
  const PAD = 40; // matches .journey-list padding

  const update = () => {
    const mid = scroller.scrollTop + scroller.clientHeight / 2;
    const bottom = list.offsetHeight - PAD;
    list.style.setProperty('--fill', `${Math.max(0, Math.min(bottom - PAD, bottom - mid))}px`);
    steps.forEach((s) => {
      const center = s.offsetTop + s.offsetHeight / 2;
      s.classList.toggle('is-passed', center >= mid - 4);
    });
    journey.classList.toggle('is-top', scroller.scrollTop < 8);
  };

  // Steps fade in as they enter the timeline's own view.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting));
    }, { root: scroller, rootMargin: '-8% 0px -8% 0px' });
    steps.forEach((s) => io.observe(s));
  } else {
    steps.forEach((s) => s.classList.add('is-in'));
  }

  // Start at the beginning of the story: 2020, at the bottom.
  const toStart = () => { scroller.scrollTop = scroller.scrollHeight; update(); };
  let ticking = false;
  scroller.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', update);
  toStart();
  window.addEventListener('load', toStart, { once: true }); // after logos/fonts settle
}
