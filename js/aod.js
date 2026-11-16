// Low power mode: a one-screen overview styled like a watch's always-on display.
// A signal line sits above the highlights. At rest it barely moves; hovering or
// focusing a highlight makes it oscillate, harder and faster for the gold
// (top-priority) ones than for the blue ones. All changes are eased.

const IDLE = { energy: 0.08, color: [59, 74, 93] };
const COLORS = { gold: [255, 209, 102], blue: [88, 166, 255] };

function initWave(canvas, face) {
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let raf = null;
  let last = 0;
  let phase = 0;
  let target = { energy: IDLE.energy, color: IDLE.color, glow: 0 };
  const now = { energy: IDLE.energy, color: [...IDLE.color], glow: 0 };

  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    const mid = h / 2;
    const amp = 2 + now.energy * (h * 0.42);
    const cycles = 2.2 + now.energy * 4.5; // more waves across the line at higher energy
    const k = (Math.PI * 2 * cycles) / w;
    const [r, g, b] = now.color.map(Math.round);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${0.6 * now.glow})`;
    ctx.shadowBlur = 14 * now.glow;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const envelope = Math.sin((Math.PI * x) / w); // tapers to the ends: a clean line
      const y = mid + amp * envelope * (0.72 * Math.sin(k * x - phase) + 0.28 * Math.sin(2.3 * k * x + phase * 1.6));
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  const frame = (t) => {
    const dt = Math.min((t - last) / 1000 || 0, 0.05);
    last = t;
    const ease = 1 - Math.pow(0.02, dt); // frame-rate independent smoothing
    now.energy += (target.energy - now.energy) * ease;
    now.glow += (target.glow - now.glow) * ease;
    now.color = now.color.map((c, i) => c + (target.color[i] - c) * ease);
    phase += dt * (0.8 + now.energy * 9); // speed rises with energy
    draw();
    raf = requestAnimationFrame(frame);
  };

  const setTarget = (item) => {
    if (!item) {
      target = { energy: IDLE.energy, color: IDLE.color, glow: 0 };
      face.classList.remove('is-focusing');
    } else {
      const gold = item.classList.contains('gold');
      target = { energy: Number(item.dataset.energy) || 0.5, color: gold ? COLORS.gold : COLORS.blue, glow: 1 };
      face.classList.add('is-focusing');
    }
    face.querySelectorAll('.aod-hl').forEach((el) => el.classList.toggle('is-hot', el === item));
    if (reduced) { Object.assign(now, { energy: target.energy * 0.5, color: [...target.color], glow: target.glow }); draw(); }
  };

  face.querySelectorAll('.aod-hl').forEach((item) => {
    item.addEventListener('mouseenter', () => setTarget(item));
    item.addEventListener('mouseleave', () => setTarget(null));
    item.addEventListener('focus', () => setTarget(item));
    item.addEventListener('blur', () => setTarget(null));
    item.addEventListener('click', () => setTarget(item)); // touch screens have no hover
  });

  window.addEventListener('resize', () => { if (raf || reduced) { resize(); draw(); } });

  return {
    start() {
      resize();
      if (reduced) { draw(); return; }
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = null;
      setTarget(null);
    },
  };
}

export function initLowPower() {
  const aod = document.getElementById('aod');
  const toggle = document.getElementById('lp-toggle');
  if (!aod || !toggle) return;

  const face = aod.querySelector('.aod-face');
  const exitBtn = aod.querySelector('.aod-exit');
  const wave = initWave(aod.querySelector('.aod-wave'), face);

  const open = () => {
    aod.hidden = false;
    document.documentElement.classList.add('aod-open');
    requestAnimationFrame(() => aod.classList.add('is-visible'));
    toggle.setAttribute('aria-pressed', 'true');
    aod.scrollTop = 0;
    exitBtn.focus({ preventScroll: true });
    wave.start();
  };

  const close = () => {
    if (aod.hidden) return;
    wave.stop();
    aod.classList.remove('is-visible');
    aod.hidden = true;
    document.documentElement.classList.remove('aod-open');
    toggle.setAttribute('aria-pressed', 'false');
    toggle.focus();
  };

  toggle.addEventListener('click', open);
  exitBtn.addEventListener('click', close);

  // Tapping anywhere that isn't a link, button or highlight wakes the full site.
  aod.addEventListener('click', (e) => {
    if (!e.target.closest('a, button, .aod-hl')) close();
  });

  document.addEventListener('keydown', (e) => {
    if (aod.hidden || e.key !== 'Escape') return;
    // Let the document viewer close first if it is open on top.
    const viewer = document.querySelector('.proof-overlay');
    if (viewer && !viewer.hidden) return;
    close();
  });
}
