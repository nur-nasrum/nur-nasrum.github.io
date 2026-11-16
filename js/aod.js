// Low power mode: a one-screen overview styled like a watch's always-on display.
export function initLowPower() {
  const aod = document.getElementById('aod');
  const toggle = document.getElementById('lp-toggle');
  if (!aod || !toggle) return;

  const timeEl = document.getElementById('aod-time');
  const dateEl = document.getElementById('aod-date');
  const exitBtn = aod.querySelector('.aod-exit');
  let clock = null;

  const tick = () => {
    const now = new Date();
    timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    dateEl.textContent = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  };

  const open = () => {
    tick();
    clock = setInterval(tick, 15000);
    aod.hidden = false;
    document.documentElement.classList.add('aod-open');
    requestAnimationFrame(() => aod.classList.add('is-visible'));
    toggle.setAttribute('aria-pressed', 'true');
    aod.scrollTop = 0;
    exitBtn.focus({ preventScroll: true });
  };

  const close = () => {
    if (aod.hidden) return;
    clearInterval(clock);
    aod.classList.remove('is-visible');
    aod.hidden = true;
    document.documentElement.classList.remove('aod-open');
    toggle.setAttribute('aria-pressed', 'false');
    toggle.focus();
  };

  toggle.addEventListener('click', open);
  exitBtn.addEventListener('click', close);

  // Tapping anywhere that isn't a link or button wakes the full site.
  aod.addEventListener('click', (e) => {
    if (!e.target.closest('a, button')) close();
  });

  document.addEventListener('keydown', (e) => {
    if (aod.hidden || e.key !== 'Escape') return;
    // Let the document viewer close first if it is open on top.
    const viewer = document.querySelector('.proof-overlay');
    if (viewer && !viewer.hidden) return;
    close();
  });
}
