// Low power mode: a one-screen overview styled like a watch's always-on display.
// A signal line sits above the highlights. At rest it is a flat line; hovering or
// focusing a highlight makes it oscillate by that highlight's data-energy (the A1
// patent most, then -4 s, then ICPC, then the blue ones). All changes are eased.
// Clicking a highlight wakes the full site at the matching section.
// Colours come from the CSS, so the screen follows the light or dark theme.

const parseColor = (() => {
  const ctx = document.createElement('canvas').getContext('2d');
  return (value) => {
    ctx.fillStyle = '#000';
    ctx.fillStyle = value.trim() || '#000';
    const v = ctx.fillStyle;
    if (v.startsWith('#')) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
    return v.match(/[\d.]+/g).slice(0, 3).map(Number);
  };
})();

function initWave(canvas, face) {
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let raf = null;
  let last = 0;
  let phase = 0;
  let palette = { idle: [128, 128, 128], gold: [255, 209, 102], blue: [88, 166, 255] };
  let target = { energy: 0, color: palette.idle, glow: 0 };
  const now = { energy: 0, color: [...palette.idle], glow: 0 };

  const readPalette = () => {
    const css = getComputedStyle(canvas.closest('.aod'));
    palette = {
      idle: parseColor(css.getPropertyValue('--aod-wave-idle')),
      gold: parseColor(css.getPropertyValue('--aod-gold')),
      blue: parseColor(css.getPropertyValue('--aod-blue')),
    };
    target.color = palette.idle;
    now.color = [...palette.idle];
    now.energy = 0;
    now.glow = 0;
  };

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
    const amp = now.energy * (h * 0.44); // zero energy: a plain straight line
    const cycles = 1.5 + now.energy * 5; // more waves across the line at higher energy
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
    phase += dt * now.energy * 10; // speed rises with energy
    draw();
    raf = requestAnimationFrame(frame);
  };

  const setTarget = (item) => {
    if (!item) {
      target = { energy: 0, color: palette.idle, glow: 0 };
      face.classList.remove('is-focusing');
    } else {
      const gold = item.classList.contains('gold');
      target = { energy: Number(item.dataset.energy) || 0.5, color: gold ? palette.gold : palette.blue, glow: 1 };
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
  });

  window.addEventListener('resize', () => { if (raf || reduced) { resize(); draw(); } });

  return {
    start() {
      readPalette();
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

  const close = ({ focus = true } = {}) => {
    if (aod.hidden) return;
    wave.stop();
    aod.classList.remove('is-visible');
    aod.hidden = true;
    document.documentElement.classList.remove('aod-open');
    toggle.setAttribute('aria-pressed', 'false');
    if (focus) toggle.focus({ preventScroll: true });
  };

  // A highlight wakes the site straight at its section.
  const goTo = (item) => {
    const section = document.querySelector(item.dataset.target);
    close({ focus: false });
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  face.querySelectorAll('.aod-hl[data-target]').forEach((item) => {
    item.addEventListener('click', () => goTo(item));
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goTo(item); }
    });
  });

  toggle.addEventListener('click', open);
  exitBtn.addEventListener('click', () => close());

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
