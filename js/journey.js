// The intro journey: a vertical line from 2020 (bottom) to today (top), as tall as
// the intro. While it fits, the whole line is filled and every milestone shown.
// Once it outgrows the intro it scrolls: it opens at 2020, scrolling up fills the
// line to the middle of the view, and the ends fade with an arrow where more is.
export function initJourney() {
  const journey = document.querySelector('.journey');
  if (!journey) return;
  const scroller = journey.querySelector('.journey-scroll');
  const map = journey.querySelector('.journey-map');
  const line = journey.querySelector('.journey-line');
  const words = [...map.querySelectorAll('.j-word')];

  const update = () => {
    const scrollable = scroller.scrollHeight > scroller.clientHeight + 6;
    journey.classList.toggle('can-up', scrollable && scroller.scrollTop > 2);
    journey.classList.toggle('can-down', scrollable && scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2);
    if (!scrollable) {
      map.style.setProperty('--fill', `${line.offsetHeight}px`);
      words.forEach((w) => w.classList.add('is-passed'));
      return;
    }
    const mid = scroller.scrollTop + scroller.clientHeight / 2;
    const lineBottom = line.offsetTop + line.offsetHeight;
    const fill = Math.max(0, Math.min(line.offsetHeight, lineBottom - mid));
    map.style.setProperty('--fill', `${fill}px`);
    words.forEach((w) => {
      const center = w.offsetTop + w.offsetHeight; // drawn shifted down by half its height
      w.classList.toggle('is-passed', center >= mid - 6);
    });
  };

  const toStart = () => { scroller.scrollTop = scroller.scrollHeight; update(); };
  let ticking = false;
  scroller.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', update);
  toStart();
  window.addEventListener('load', toStart, { once: true });
}
