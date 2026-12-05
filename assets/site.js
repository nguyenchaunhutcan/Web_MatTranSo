const state = { data: null, category: 'Tất cả', user: null, documents: [], documentPage: 1, documentPages: 1, documentTotal: 0, documentLimit: 5, documentQuery: '', documentType: '', documentMonth: '', documentYear: '', allPosts: [], allPostPage: 1, allPostPages: 1, allPostTotal: 0, allPostQuery: '', allPostCategory: '', lightboxImages: [], lightboxIndex: 0 };
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
}
function formatDate(value, withYear = true) {
  if (!value) return 'Đang cập nhật';
  const d = new Date(value); if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('vi-VN', withYear ? {day:'2-digit',month:'2-digit',year:'numeric'} : {day:'2-digit',month:'2-digit'});
}
function parseEventDate(value) {
  if (!value) return null;
  const text = String(value);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(`${text}T00:00:00`) : new Date(text);
  return Number.isNaN(d.getTime()) ? null : d;
}
function formatEventDate(value) {
  const d = parseEventDate(value);
  return d ? d.toLocaleDateString('vi-VN', {day:'2-digit',month:'2-digit',year:'numeric'}) : 'Chưa cập nhật';
}
function initials(name = '') { return name.trim().split(/\s+/).slice(-2).map(x => x[0]).join('').toUpperCase(); }
function fileExt(name = '') { return (name.split('.').pop() || 'TỆP').toUpperCase().slice(0,4); }
function hasFileUrl(value) { return Boolean(value && value !== 'null' && value !== '#'); }
function pdfViewUrl(value) {
  if (!hasFileUrl(value)) return '#';
  try {
    const directUrl = new URL(value, window.location.origin).href;
    const direct = new URL(directUrl);
    if (/Android/i.test(navigator.userAgent) && direct.origin === window.location.origin && direct.pathname.startsWith('/uploads/')) {
      return `/assets/pdf-viewer.html?file=${encodeURIComponent(directUrl)}`;
    }
    return directUrl;
  } catch {
    return value;
  }
}
function parseGallery(value) {
  try {
    const images = Array.isArray(value) ? value : JSON.parse(value || '[]');
    return images.filter(image => typeof image === 'string' && image.trim());
  } catch { return []; }
}
function toast(message) { const el=$('#toast'); el.textContent=message; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),2600); }

function syncDialogScrollLock() {
  document.documentElement.classList.toggle('modal-open', Boolean($('dialog[open]')));
}
const dialogScrollObserver = new MutationObserver(syncDialogScrollLock);
$$('dialog').forEach(dialog => dialogScrollObserver.observe(dialog, { attributes:true, attributeFilter:['open'] }));

async function fetchJson(url, options) {
  const res = await fetch(url, options); const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không thể tải dữ liệu.');
  return data;
}

function renderPosts() {
  const all = state.data.posts || [];
  const posts = state.category === 'Tất cả' ? all : all.filter(p => p.category === state.category);
  $('#posts-grid').innerHTML = posts.length ? posts.map((p, index) => `
    <article class="post-card">
      <div class="post-image"><img src="${escapeHtml(p.cover_image || '/assets/news-community.svg')}" alt="" loading="lazy"></div>
      <div class="post-content">
        <div class="post-meta"><span>${escapeHtml(p.category)}</span><time datetime="${escapeHtml(p.published_at)}">${formatDate(p.published_at)}</time></div>
        <h3>${escapeHtml(p.title)}</h3>
        <p>${escapeHtml(p.excerpt || '')}</p>
        <button class="post-more" data-post="${p.id}">Xem chi tiết →</button>
      </div>
    </article>`).join('') : '<div class="empty-state">Chưa có bài viết trong chuyên mục này.</div>';
}

function renderAllPosts() {
  $('#all-posts-grid').innerHTML = state.allPosts.length ? state.allPosts.map(p => `
    <article class="post-card">
      <div class="post-image"><img src="${escapeHtml(p.cover_image || '/assets/news-community.svg')}" alt="" loading="lazy"></div>
      <div class="post-content">
        <div class="post-meta"><span>${escapeHtml(p.category)}</span><time datetime="${escapeHtml(p.published_at)}">${formatDate(p.published_at)}</time></div>
        <h3>${escapeHtml(p.title)}</h3>
        <p>${escapeHtml(p.excerpt || '')}</p>
        <button class="post-more" data-post="${p.id}">Xem chi tiết →</button>
      </div>
    </article>`).join('') : '<div class="empty-state">Không tìm thấy bài viết phù hợp.</div>';
}

function renderAllPostPagination() {
  const start=state.allPostTotal?(state.allPostPage-1)*12+1:0,end=Math.min(state.allPostPage*12,state.allPostTotal);
  const pages=pageNumbers(state.allPostPage,state.allPostPages);
  $('#all-posts-pagination').innerHTML=`
    <span>Hiển thị <b>${start}–${end}</b> trong tổng số <b>${state.allPostTotal}</b> bài viết</span>
    <div class="pagination-buttons">
      <button data-post-page="${state.allPostPage-1}" ${state.allPostPage<=1?'disabled':''}>‹ Trước</button>
      ${pages.map(p=>p==='…'?'<i>…</i>':`<button data-post-page="${p}" class="${p===state.allPostPage?'active':''}" ${p===state.allPostPage?'aria-current="page"':''}>${p}</button>`).join('')}
      <button data-post-page="${state.allPostPage+1}" ${state.allPostPage>=state.allPostPages?'disabled':''}>Sau ›</button>
    </div>`;
}

async function loadAllPosts(page=1) {
  $('#all-posts-grid').innerHTML='<div class="loading-card"></div><div class="loading-card"></div><div class="loading-card"></div>';
  const params=new URLSearchParams({page:String(page),limit:'12'});
  if(state.allPostQuery)params.set('q',state.allPostQuery);
  if(state.allPostCategory)params.set('category',state.allPostCategory);
  try {
    const result=await fetchJson(`/api/public/posts?${params}`);
    state.allPosts=result.items;state.allPostPage=result.page;state.allPostPages=result.pages;state.allPostTotal=result.total;
    const select=$('#all-posts-category'),value=state.allPostCategory;
    select.innerHTML='<option value="">Tất cả chuyên mục</option>'+result.categories.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('');
    select.value=value;renderAllPosts();renderAllPostPagination();
  } catch(error) {
    $('#all-posts-grid').innerHTML='<div class="empty-state">Không thể tải danh sách bài viết.</div>';
    toast(error.message);
  }
}

function renderEvents() {
  const events = state.data.events || [];
  $('#events-list').innerHTML = events.length ? events.slice(0,4).map(e => {
    const d = parseEventDate(e.event_date);
    return `<article class="event-item">
      <div class="event-date"><strong>${d ? String(d.getDate()).padStart(2,'0') : '--'}</strong><small>${d ? `Tháng ${d.getMonth()+1}` : 'Chưa rõ'}</small></div>
      <div class="event-info"><b>${escapeHtml(e.title)}</b><span>Từ ngày ${formatEventDate(e.event_date)} đến ngày ${formatEventDate(e.end_date || e.event_date)}</span></div>
      <div class="event-actions">${hasFileUrl(e.file_url) ? `<a class="event-file" href="${escapeHtml(pdfViewUrl(e.file_url))}" target="_blank" rel="noopener" title="Xem tệp lịch PDF">📄 Xem tệp</a>` : ''}</div>
    </article>`;
  }).join('') : '<div class="empty-state">Chưa có lịch làm việc.</div>';
  renderAllEvents();
}

function renderAllEvents() {
  const events = state.data?.events || [];
  $('#all-events-list').innerHTML = events.length ? events.map(e => {
    const d = parseEventDate(e.event_date);
    return `<article class="all-event-item">
      <time class="all-event-date" datetime="${escapeHtml(e.event_date || '')}">
        <strong>${d ? String(d.getDate()).padStart(2,'0') : '--'}</strong>
        <span>${d ? `Tháng ${d.getMonth()+1}/${d.getFullYear()}` : 'Chưa rõ ngày'}</span>
      </time>
      <div class="all-event-info">
        <h3>${escapeHtml(e.title)}</h3>
        <p><b>Từ ngày ${formatEventDate(e.event_date)} đến ngày ${formatEventDate(e.end_date || e.event_date)}</b></p>
      </div>
      ${hasFileUrl(e.file_url) ? `<a class="all-event-file" href="${escapeHtml(pdfViewUrl(e.file_url))}" target="_blank" rel="noopener">📄 Xem tệp PDF</a>` : ''}
    </article>`;
  }).join('') : '<div class="empty-state">Chưa có lịch làm việc.</div>';
}

function renderDocuments() {
  const docs = state.documents;
  $('#documents-list').innerHTML = docs.length ? docs.map(d => {
    const extension = fileExt(d.file_name);
    const hasFile = Boolean(d.file_url && d.file_url !== '#');
    return `
    <div class="document-row">
      <div class="doc-name"><span class="file-icon">${extension}</span><span><b title="${escapeHtml(d.title)}">${escapeHtml(d.title)}</b><small>${escapeHtml(d.file_name || 'Tệp đính kèm')}</small></span></div>
      <span class="doc-type">${escapeHtml(d.document_type)}</span>
      <time class="doc-date">${formatDate(d.issue_date)}</time>
      <div class="doc-actions">
        ${hasFile && extension === 'PDF' ? `<a class="doc-view" href="${escapeHtml(pdfViewUrl(d.file_url))}" target="_blank" rel="noopener">👁 Xem</a>` : ''}
        ${hasFile ? `<a class="doc-download" href="/api/documents/${encodeURIComponent(d.id)}/download">⇩ Tải xuống</a>` : '<span>Chưa có tệp</span>'}
      </div>
    </div>`;
  }).join('') : '<div class="empty-state">Không tìm thấy văn bản phù hợp.</div>';
}

function pageNumbers(current, total) {
  if (total <= 7) return Array.from({length:total},(_,i)=>i+1);
  const values = new Set([1,total,current-1,current,current+1].filter(x=>x>=1&&x<=total));
  const sorted = [...values].sort((a,b)=>a-b), result=[];
  sorted.forEach((value,index)=>{ if(index&&value-sorted[index-1]>1) result.push('…'); result.push(value); });
  return result;
}

function renderDocumentPagination() {
  const start=state.documentTotal?(state.documentPage-1)*state.documentLimit+1:0;
  const end=Math.min(state.documentPage*state.documentLimit,state.documentTotal);
  const pages=pageNumbers(state.documentPage,state.documentPages);
  $('#documents-pagination').innerHTML=`
    <span>Hiển thị <b>${start}–${end}</b> trong tổng số <b>${state.documentTotal}</b> văn bản</span>
    <div class="pagination-buttons">
      <button data-doc-page="${state.documentPage-1}" ${state.documentPage<=1?'disabled':''} aria-label="Trang trước">‹ Trước</button>
      ${pages.map(p=>p==='…'?'<i>…</i>':`<button data-doc-page="${p}" class="${p===state.documentPage?'active':''}" aria-label="Trang ${p}" ${p===state.documentPage?'aria-current="page"':''}>${p}</button>`).join('')}
      <button data-doc-page="${state.documentPage+1}" ${state.documentPage>=state.documentPages?'disabled':''} aria-label="Trang sau">Sau ›</button>
    </div>`;
}

function updateDocumentFilters(types,years) {
  const typeSelect=$('#doc-type-filter'),monthSelect=$('#doc-month-filter'),yearSelect=$('#doc-year-filter');
  typeSelect.innerHTML='<option value="">Tất cả loại</option>'+types.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('');
  monthSelect.innerHTML='<option value="">Tất cả tháng</option>'+Array.from({length:12},(_,i)=>`<option value="${i+1}">Tháng ${i+1}</option>`).join('');
  yearSelect.innerHTML='<option value="">Tất cả năm</option>'+years.map(x=>`<option value="${x}">Năm ${x}</option>`).join('');
  typeSelect.value=state.documentType;monthSelect.value=state.documentMonth;yearSelect.value=state.documentYear;
}

async function loadDocuments(page=1,scroll=false) {
  $('#documents-list').innerHTML='<div class="loading-line"></div><div class="loading-line"></div>';
  const params=new URLSearchParams({page:String(page),limit:String(state.documentLimit)});
  if(state.documentQuery)params.set('q',state.documentQuery);
  if(state.documentType)params.set('type',state.documentType);
  if(state.documentMonth)params.set('month',state.documentMonth);
  if(state.documentYear)params.set('year',state.documentYear);
  try {
    const result=await fetchJson(`/api/public/documents?${params}`);
    state.documents=result.items;state.documentPage=result.page;state.documentPages=result.pages;state.documentTotal=result.total;
    updateDocumentFilters(result.types,result.years);renderDocuments();renderDocumentPagination();
    if(scroll)$('#van-ban').scrollIntoView({behavior:'smooth',block:'start'});
  } catch(error) {
    $('#documents-list').innerHTML='<div class="empty-state">Không thể tải danh sách văn bản.</div>';
    toast(error.message);
  }
}

function renderPeople() {
  const people = state.data.staff || [];
  $('#people-grid').innerHTML = people.length ? people.map(p => `
    <article class="person-card">
      <div class="person-avatar">${p.avatar ? `<img src="${escapeHtml(p.avatar)}" alt="Ảnh ${escapeHtml(p.full_name)}">` : escapeHtml(initials(p.full_name))}</div>
      <h3>${escapeHtml(p.full_name)}</h3>
      <div class="position">${escapeHtml(p.position)}</div>
      <div class="person-contact">
        ${p.phone ? `<a href="tel:${escapeHtml(p.phone.replace(/\s/g,''))}">☎ ${escapeHtml(p.phone)}</a>` : ''}
        ${p.email ? `<a href="mailto:${escapeHtml(p.email)}">✉ Email</a>` : ''}
      </div>
    </article>`).join('') : '<div class="empty-state">Thông tin nhân sự đang được cập nhật.</div>';
}

async function openPost(id, sourceDialog = null) {
  try {
    const p = await fetchJson(`/api/posts/${id}`);
    const gallery = [...new Set(parseGallery(p.gallery))].filter(image => image !== p.cover_image);
    $('#post-detail').innerHTML = `
      <img class="post-detail-cover" src="${escapeHtml(p.cover_image || '/assets/news-community.svg')}" alt="">
      <div class="post-detail-body">
        <span class="kicker">${escapeHtml(p.category)}</span>
        <h1>${escapeHtml(p.title)}</h1>
        <div class="detail-meta">${formatDate(p.published_at)} · ${escapeHtml(p.author || 'Ban biên tập')}</div>
        <div class="article-content">${p.content}</div>
        ${gallery.length ? `<section class="post-gallery" aria-label="Hình ảnh bài viết">
          <div class="post-gallery-heading"><h2>Hình ảnh hoạt động</h2><span>${gallery.length} ảnh</span></div>
          <div class="post-gallery-grid">${gallery.map((image,index) => `<button type="button" class="post-gallery-item" data-gallery-index="${index}" aria-label="Xem ảnh ${index+1}/${gallery.length}"><img src="${escapeHtml(image)}" alt="Hình ảnh hoạt động ${index+1}" loading="lazy"><span>⌕ Xem ảnh</span></button>`).join('')}</div>
        </section>` : ''}
        ${p.external_link ? `<a class="external-link" href="${escapeHtml(p.external_link)}" target="_blank" rel="noopener">Xem bài viết liên quan ↗</a>` : ''}
      </div>`;
    state.lightboxImages = gallery;
    if (sourceDialog?.open) sourceDialog.close();
    $('#post-dialog').showModal();
  } catch (e) { toast(e.message); }
}

function showGalleryImage(index) {
  if (!state.lightboxImages.length) return;
  state.lightboxIndex = (index + state.lightboxImages.length) % state.lightboxImages.length;
  $('#image-viewer-photo').src = state.lightboxImages[state.lightboxIndex];
  $('#image-viewer-count').textContent = `Ảnh ${state.lightboxIndex + 1} / ${state.lightboxImages.length}`;
  const hasMultiple = state.lightboxImages.length > 1;
  $('.image-viewer-prev').hidden = !hasMultiple;
  $('.image-viewer-next').hidden = !hasMultiple;
  if (!$('#image-viewer').open) $('#image-viewer').showModal();
}

async function init() {
  try {
    const [homeData, sessionData] = await Promise.all([fetchJson('/api/public/home'), fetchJson('/api/session')]);
    state.data = homeData;
    updateAuth(sessionData.user);
    if (sessionData.publicOnly) {
      $$('[data-login-trigger]').forEach(el => { el.hidden = true; });
    }
    renderPosts(); renderEvents(); renderPeople();
    await loadDocuments(1);
    const s = state.data.settings || {};
    $$('[data-feedback]').forEach(a => a.href = s.feedback_url || '#');
    const fanpageLink = $('#footer-fanpage-link');
    const fanpageUrl = String(s.fanpage_url || '').trim();
    if (/^https?:\/\//i.test(fanpageUrl)) {
      fanpageLink.href = fanpageUrl;
      fanpageLink.hidden = false;
    } else {
      fanpageLink.hidden = true;
    }
    const mapLink = $('#footer-map-link');
    const mapUrl = String(s.google_maps_url || '').trim();
    if (/^https?:\/\//i.test(mapUrl)) {
      mapLink.href = mapUrl;
      mapLink.hidden = false;
    } else {
      mapLink.hidden = true;
    }
    if (new URLSearchParams(location.search).has('dang-nhap')) openPortalLogin();
  } catch (e) {
    toast(e.message);
    $('#posts-grid').innerHTML = '<div class="empty-state">Không thể tải dữ liệu. Vui lòng thử lại.</div>';
  }
}

function updateAuth(user) {
  state.user = user || null;
  $$('[data-login-label]').forEach(el => el.textContent = user ? 'Mở trang quản trị' : (el.closest('.login-trigger') ? 'ĐĂNG NHẬP' : 'Đăng nhập quản trị'));
  $$('.login-trigger').forEach(el => el.classList.toggle('authenticated', Boolean(user)));
}

function openPortalLogin() {
  if (state.user) { location.href = '/quan-tri'; return; }
  $('.main-nav').classList.remove('open');
  $('#portal-login-error').textContent = '';
  $('#login-dialog').showModal();
  setTimeout(() => $('#portal-login-form [name="username"]').focus(), 50);
}

$('.menu-toggle').addEventListener('click', e => {
  const nav=$('.main-nav'); nav.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', nav.classList.contains('open'));
});
const backToTop = $('#back-to-top');
function updateBackToTop() { backToTop.classList.toggle('visible', window.scrollY > 450); }
window.addEventListener('scroll', updateBackToTop, { passive:true });
backToTop.addEventListener('click', () => window.scrollTo({ top:0, behavior:'smooth' }));
updateBackToTop();
$$('.nav-inner a').forEach(a => a.addEventListener('click',()=>$('.main-nav').classList.remove('open')));
$('.category-tabs').addEventListener('click', e => { if(!e.target.matches('button')) return; $$('.category-tabs button').forEach(b=>b.classList.remove('active')); e.target.classList.add('active'); state.category=e.target.dataset.category; renderPosts(); });
$('#posts-grid').addEventListener('click', e => { const b=e.target.closest('[data-post]'); if(b) openPost(b.dataset.post); });
$('#show-all-posts').addEventListener('click',async()=>{const dialog=$('#all-posts-dialog');dialog.showModal();await loadAllPosts(1)});
$('.all-posts-dialog-close').addEventListener('click',()=>$('#all-posts-dialog').close());
$('#all-posts-dialog').addEventListener('click',e=>{if(e.target===$('#all-posts-dialog'))e.currentTarget.close()});
$('#all-posts-grid').addEventListener('click',e=>{const b=e.target.closest('[data-post]');if(b)openPost(b.dataset.post,$('#all-posts-dialog'))});
let allPostSearchTimer;
$('#all-posts-search').addEventListener('input',e=>{clearTimeout(allPostSearchTimer);allPostSearchTimer=setTimeout(()=>{state.allPostQuery=e.target.value.trim();loadAllPosts(1)},350)});
$('#all-posts-category').addEventListener('change',e=>{state.allPostCategory=e.target.value;loadAllPosts(1)});
$('#all-posts-pagination').addEventListener('click',e=>{const button=e.target.closest('[data-post-page]');if(button&&!button.disabled)loadAllPosts(Number(button.dataset.postPage))});
$('#post-detail').addEventListener('click',e=>{const image=e.target.closest('[data-gallery-index]');if(image)showGalleryImage(Number(image.dataset.galleryIndex))});
let documentSearchTimer;
$('#doc-search').addEventListener('input', e => { clearTimeout(documentSearchTimer);documentSearchTimer=setTimeout(()=>{state.documentQuery=e.target.value.trim();loadDocuments(1)},350); });
$('#doc-type-filter').addEventListener('change',e=>{state.documentType=e.target.value;loadDocuments(1)});
$('#doc-month-filter').addEventListener('change',e=>{state.documentMonth=e.target.value;loadDocuments(1)});
$('#doc-year-filter').addEventListener('change',e=>{state.documentYear=e.target.value;loadDocuments(1)});
$('#documents-pagination').addEventListener('click',e=>{const button=e.target.closest('[data-doc-page]');if(button&&!button.disabled)loadDocuments(Number(button.dataset.docPage),true)});
$('.dialog-close').addEventListener('click',()=>$('#post-dialog').close());
$('#post-dialog').addEventListener('click',e=>{if(e.target===$('#post-dialog')) $('#post-dialog').close()});
$('.image-viewer-close').addEventListener('click',()=>$('#image-viewer').close());
$('.image-viewer-prev').addEventListener('click',()=>showGalleryImage(state.lightboxIndex-1));
$('.image-viewer-next').addEventListener('click',()=>showGalleryImage(state.lightboxIndex+1));
$('#image-viewer').addEventListener('click',e=>{if(e.target===$('#image-viewer')) $('#image-viewer').close()});
$('#show-all-events').addEventListener('click',()=>$('#events-dialog').showModal());
$('.events-dialog-close').addEventListener('click',()=>$('#events-dialog').close());
$('#events-dialog').addEventListener('click',e=>{if(e.target===$('#events-dialog')) $('#events-dialog').close()});
$$('[data-login-trigger]').forEach(button => button.addEventListener('click', openPortalLogin));
$('.login-dialog-close').addEventListener('click', () => $('#login-dialog').close());
$('#login-dialog').addEventListener('click', e => { if (e.target === $('#login-dialog')) $('#login-dialog').close(); });
$('[data-portal-toggle-password]').addEventListener('click', () => {
  const input = $('#portal-login-form [name="password"]');
  input.type = input.type === 'password' ? 'text' : 'password';
});
$('#portal-login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  const data = new FormData(form);
  $('#portal-login-error').textContent = '';
  submit.disabled = true; submit.firstChild.textContent = 'Đang đăng nhập ';
  try {
    const result = await fetchJson('/api/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ username:data.get('username'), password:data.get('password') }) });
    updateAuth(result.user); toast(`Xin chào ${result.user.full_name}`);
    setTimeout(() => { location.href = '/quan-tri'; }, 350);
  } catch (error) {
    $('#portal-login-error').textContent = error.message;
    submit.disabled = false; submit.firstChild.textContent = 'Đăng nhập ';
  }
});
init();
