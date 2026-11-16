// Opens certificates/badges (images and PDFs hosted on this site) in an overlay.
// Links: <a href="proofs/x.pdf" data-proof data-type="pdf|image" data-title="...">
// Add data-doc to a document that may be downloaded and whose links should work (the CV);
// certificates get no download/open buttons and no context menu.
// Without JS, or with Ctrl/Cmd/middle-click, the link opens the file normally.

const PDFJS_VERSION = '3.11.174';
const PDFJS_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.js`;
const PDFJS_WORKER = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.js`;
const FOCUSABLE = 'a[href], button:not([disabled])';

let root, panel, titleEl, stage, openLink, downloadLink, pager, pageLabel, closeBtn;
let lastTrigger = null;
let pdfDoc = null;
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
        <span class="proof-page-label"></span>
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
  closeBtn = root.querySelector('.proof-close');

  closeBtn.addEventListener('click', close);
  // Certificates: no right-click save or drag-out (a deterrent; the files are still public URLs).
  stage.addEventListener('contextmenu', (e) => { if (root.classList.contains('is-protected')) e.preventDefault(); });
  stage.addEventListener('dragstart', (e) => { if (root.classList.contains('is-protected')) e.preventDefault(); });
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  document.addEventListener('keydown', onKeydown);
}

function onKeydown(e) {
  if (!root || root.hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); close(); return; }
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

async function renderPage(n, width, withLinks) {
  const page = await pdfDoc.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.max(width / base.width, 0.1);
  const cssViewport = page.getViewport({ scale });
  const viewport = page.getViewport({ scale: scale * dpr });

  const wrap = document.createElement('div');
  wrap.className = 'proof-page';
  wrap.style.width = `${cssViewport.width}px`;
  wrap.style.height = `${cssViewport.height}px`;

  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  canvas.style.width = `${cssViewport.width}px`;
  canvas.style.height = `${cssViewport.height}px`;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${titleEl.textContent}, page ${n} of ${pdfDoc.numPages}`);
  wrap.appendChild(canvas);
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;

  // Clickable link areas on top of the rendered page (the CV's own hyperlinks).
  if (withLinks) {
    const annotations = await page.getAnnotations();
    annotations
      .filter((a) => a.subtype === 'Link' && a.url)
      .forEach((a) => {
        const [x1, y1, x2, y2] = cssViewport.convertToViewportRectangle(a.rect);
        const link = document.createElement('a');
        link.className = 'proof-pdf-link';
        link.href = a.url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.title = a.url;
        link.setAttribute('aria-label', a.url);
        link.style.left = `${Math.min(x1, x2)}px`;
        link.style.top = `${Math.min(y1, y2)}px`;
        link.style.width = `${Math.abs(x2 - x1)}px`;
        link.style.height = `${Math.abs(y2 - y1)}px`;
        wrap.appendChild(link);
      });
  }
  return wrap;
}

// Renders every page, stacked, so multi-page documents (the CV) scroll like a document.
async function showPdf(url, isDoc) {
  const myToken = token;
  try {
    const pdfjs = await loadPdfjs();
    const doc = await pdfjs.getDocument(url).promise;
    if (myToken !== token) { doc.destroy(); return; }
    pdfDoc = doc;
    // Comfortable reading width: fits the panel, never wider than a printed page reads well.
    const width = Math.min(stage.clientWidth - 24, isDoc ? 780 : 860);
    const pages = document.createElement('div');
    pages.className = 'proof-pages';
    for (let n = 1; n <= doc.numPages; n += 1) {
      const pageEl = await renderPage(n, width, isDoc);
      if (myToken !== token) return;
      pages.appendChild(pageEl);
      if (n === 1) { stage.replaceChildren(pages); stage.scrollTop = 0; }
    }
    if (doc.numPages > 1) {
      pageLabel.textContent = `${doc.numPages} pages`;
      pager.hidden = false;
    }
  } catch {
    if (myToken === token) showError(url);
  }
}

function showImage(url, title) {
  const img = document.createElement('img');
  img.className = 'proof-image';
  img.alt = title;
  img.draggable = false;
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
  const isDoc = link.hasAttribute('data-doc');
  titleEl.textContent = title;
  openLink.href = url;
  downloadLink.href = url;
  openLink.hidden = !isDoc;
  downloadLink.hidden = !isDoc;
  root.classList.toggle('is-protected', !isDoc);
  pager.hidden = true;

  const loading = document.createElement('p');
  loading.className = 'proof-loading';
  loading.textContent = 'Loading…';
  stage.replaceChildren(loading);

  root.hidden = false;
  document.documentElement.classList.add('proof-open');
  requestAnimationFrame(() => root.classList.add('is-visible'));
  closeBtn.focus();

  if (link.dataset.type === 'pdf') showPdf(url, isDoc);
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
