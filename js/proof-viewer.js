// Opens certificates/badges (images and PDFs hosted on this site) in an overlay.
// Links: <a href="proofs/x.pdf" data-proof data-type="pdf|image" data-title="...">
// Without JS, or with Ctrl/Cmd/middle-click, the link opens the file normally.

const PDFJS_VERSION = '3.11.174';
const PDFJS_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.js`;
const PDFJS_WORKER = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.js`;
const FOCUSABLE = 'a[href], button:not([disabled])';

let root, panel, titleEl, stage, openLink, downloadLink, pager, pageLabel, prevBtn, nextBtn, closeBtn;
let lastTrigger = null;
let pdfDoc = null;
let pageNum = 1;
let token = 0;
let pdfjsPromise = null;

function build() {
  root = document.createElement('div');
  root.className = 'proof-overlay';
  root.hidden = true;
  root.innerHTML = `
    <div class="proof-panel" role="dialog" aria-modal="true" aria-labelledby="proof-title">
      <header class="proof-bar">
        <h3 class="proof-title" id="proof-title"></h3>
        <div class="proof-actions">
          <a class="proof-action" data-role="open" target="_blank" rel="noopener">Open in new tab</a>
          <a class="proof-action" data-role="download" download>Download</a>
          <button class="proof-action proof-close" type="button" aria-label="Close">✕</button>
        </div>
      </header>
      <div class="proof-stage" aria-live="polite"></div>
      <footer class="proof-pager" hidden>
        <button class="proof-action" type="button" data-role="prev" aria-label="Previous page">←</button>
        <span class="proof-page-label"></span>
        <button class="proof-action" type="button" data-role="next" aria-label="Next page">→</button>
      </footer>
    </div>`;
  document.body.appendChild(root);

  panel = root.querySelector('.proof-panel');
  titleEl = root.querySelector('.proof-title');
  stage = root.querySelector('.proof-stage');
  openLink = root.querySelector('[data-role="open"]');
  downloadLink = root.querySelector('[data-role="download"]');
  pager = root.querySelector('.proof-pager');
  pageLabel = root.querySelector('.proof-page-label');
  prevBtn = root.querySelector('[data-role="prev"]');
  nextBtn = root.querySelector('[data-role="next"]');
  closeBtn = root.querySelector('.proof-close');

  closeBtn.addEventListener('click', close);
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  prevBtn.addEventListener('click', () => goTo(pageNum - 1));
  nextBtn.addEventListener('click', () => goTo(pageNum + 1));
  document.addEventListener('keydown', onKeydown);
}

function onKeydown(e) {
  if (!root || root.hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); close(); return; }
  if (e.key === 'ArrowLeft' && pdfDoc) goTo(pageNum - 1);
  if (e.key === 'ArrowRight' && pdfDoc) goTo(pageNum + 1);
  if (e.key !== 'Tab') return;
  const items = [...panel.querySelectorAll(FOCUSABLE)].filter((el) => !el.closest('[hidden]'));
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

function loadPdfjs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!pdfjsPromise) {
    pdfjsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PDFJS_URL;
      s.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        resolve(window.pdfjsLib);
      };
      s.onerror = () => { pdfjsPromise = null; reject(new Error('pdf.js failed to load')); };
      document.head.appendChild(s);
    });
  }
  return pdfjsPromise;
}

function showError(url) {
  stage.replaceChildren();
  const p = document.createElement('p');
  p.className = 'proof-error';
  p.textContent = 'Could not display this file here. ';
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = 'Open it directly ↗';
  p.appendChild(a);
  stage.appendChild(p);
  pager.hidden = true;
}

async function renderPage(n, myToken) {
  const page = await pdfDoc.getPage(n);
  if (myToken !== token) return;
  const base = page.getViewport({ scale: 1 });
  const width = Math.min(stage.clientWidth - 24, 1000);
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.max(width / base.width, 0.1);
  const viewport = page.getViewport({ scale: scale * dpr });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  canvas.style.width = `${viewport.width / dpr}px`;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${titleEl.textContent}, page ${n}`);
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  if (myToken !== token) return;
  stage.replaceChildren(canvas);
  stage.scrollTop = 0;
}

async function goTo(n) {
  if (!pdfDoc || n < 1 || n > pdfDoc.numPages) return;
  pageNum = n;
  pageLabel.textContent = `Page ${n} of ${pdfDoc.numPages}`;
  prevBtn.disabled = n === 1;
  nextBtn.disabled = n === pdfDoc.numPages;
  try { await renderPage(n, token); } catch { showError(openLink.href); }
}

async function showPdf(url) {
  const myToken = token;
  try {
    const pdfjs = await loadPdfjs();
    const doc = await pdfjs.getDocument(url).promise;
    if (myToken !== token) { doc.destroy(); return; }
    pdfDoc = doc;
    pager.hidden = doc.numPages < 2;
    await goTo(1);
  } catch {
    if (myToken === token) showError(url);
  }
}

function showImage(url, title) {
  const img = document.createElement('img');
  img.className = 'proof-image';
  img.alt = title;
  img.onerror = () => showError(url);
  img.src = url;
  stage.replaceChildren(img);
}

function open(link) {
  if (!root) build();
  token += 1;
  pdfDoc = null;
  lastTrigger = link;

  const url = link.href;
  const title = link.dataset.title || 'Document';
  titleEl.textContent = title;
  openLink.href = url;
  downloadLink.href = url;
  pager.hidden = true;

  const loading = document.createElement('p');
  loading.className = 'proof-loading';
  loading.textContent = 'Loading…';
  stage.replaceChildren(loading);

  root.hidden = false;
  document.documentElement.classList.add('proof-open');
  requestAnimationFrame(() => root.classList.add('is-visible'));
  closeBtn.focus();

  if (link.dataset.type === 'pdf') showPdf(url);
  else showImage(url, title);
}

function close() {
  if (!root || root.hidden) return;
  token += 1;
  if (pdfDoc) { pdfDoc.destroy(); pdfDoc = null; }
  root.classList.remove('is-visible');
  root.hidden = true;
  stage.replaceChildren();
  document.documentElement.classList.remove('proof-open');
  if (lastTrigger) lastTrigger.focus();
}

export function initProofViewer() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[data-proof]');
    if (!link) return;
    e.preventDefault();
    open(link);
  });
}
