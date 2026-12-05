import * as pdfjsLib from '/assets/vendor/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdf.worker.min.mjs';

const fileParam = new URLSearchParams(window.location.search).get('file');
const stage = document.querySelector('#page-stage');
const canvas = document.querySelector('#pdf-page');
const status = document.querySelector('#viewer-status');
const pageInfo = document.querySelector('#page-info');
const previousButton = document.querySelector('#previous-page');
const nextButton = document.querySelector('#next-page');
const zoomOutButton = document.querySelector('#zoom-out');
const zoomInButton = document.querySelector('#zoom-in');
const downloadLink = document.querySelector('#download-file');

let documentHandle = null;
let pageNumber = 1;
let zoom = 1;
let renderJob = null;
let resizeTimer = null;

function safeFileUrl(value) {
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/uploads/')) return null;
    return url.href;
  } catch {
    return null;
  }
}

function setError(message) {
  status.hidden = false;
  status.classList.add('error');
  status.textContent = message;
  canvas.hidden = true;
  pageInfo.textContent = 'Không thể mở tài liệu';
}

function updateControls() {
  const total = documentHandle?.numPages || 0;
  previousButton.disabled = pageNumber <= 1;
  nextButton.disabled = !total || pageNumber >= total;
  zoomOutButton.disabled = zoom <= 0.7;
  zoomInButton.disabled = zoom >= 2.2;
  pageInfo.textContent = total ? `Trang ${pageNumber} / ${total} · ${Math.round(zoom * 100)}%` : 'Đang mở tài liệu…';
}

async function renderPage() {
  if (!documentHandle) return;
  if (renderJob) renderJob.cancel();

  const page = await documentHandle.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const availableWidth = Math.max(280, stage.clientWidth - 24);
  const fitScale = availableWidth / baseViewport.width;
  const viewport = page.getViewport({ scale: fitScale * zoom });
  const outputScale = Math.min(window.devicePixelRatio || 1, 2);
  const context = canvas.getContext('2d', { alpha: false });

  canvas.width = Math.floor(viewport.width * outputScale);
  canvas.height = Math.floor(viewport.height * outputScale);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;
  canvas.hidden = false;
  status.hidden = true;
  updateControls();

  renderJob = page.render({
    canvasContext: context,
    viewport,
    transform: outputScale === 1 ? null : [outputScale, 0, 0, outputScale, 0, 0]
  });
  try {
    await renderJob.promise;
  } catch (error) {
    if (error?.name !== 'RenderingCancelledException') throw error;
  } finally {
    renderJob = null;
  }
}

async function openDocument() {
  const fileUrl = safeFileUrl(fileParam);
  if (!fileUrl) {
    setError('Đường dẫn tài liệu không hợp lệ. Vui lòng quay lại website và mở lại tệp.');
    return;
  }

  downloadLink.href = fileUrl;
  try {
    documentHandle = await pdfjsLib.getDocument({
      url: fileUrl,
      standardFontDataUrl: '/assets/vendor/standard_fonts/'
    }).promise;
    await renderPage();
  } catch (error) {
    console.error(error);
    setError('Điện thoại chưa thể hiển thị tệp này. Bạn vẫn có thể bấm “Tải xuống” để mở bằng ứng dụng đọc PDF.');
  }
}

previousButton.addEventListener('click', () => {
  if (pageNumber > 1) { pageNumber -= 1; stage.scrollTo({ top: 0 }); renderPage(); }
});
nextButton.addEventListener('click', () => {
  if (documentHandle && pageNumber < documentHandle.numPages) { pageNumber += 1; stage.scrollTo({ top: 0 }); renderPage(); }
});
zoomOutButton.addEventListener('click', () => { zoom = Math.max(0.7, zoom - 0.15); renderPage(); });
zoomInButton.addEventListener('click', () => { zoom = Math.min(2.2, zoom + 0.15); renderPage(); });
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(renderPage, 180);
});

updateControls();
openDocument();
