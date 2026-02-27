/**
 * BFL GALLERY — app.js
 * Photo Gallery Application Logic
 */

'use strict';

// ── State ──────────────────────────────────────────────────────
const state = {
  photos: JSON.parse(localStorage.getItem('bfl_photos') || '[]'),
  currentFile: null,
  filter: 'all',
  sort: 'newest',
  view: 'grid',
  search: '',
  lbIndex: 0,
};

// ── DOM References ──────────────────────────────────────────────
const $ = id => document.getElementById(id);
const gallery      = $('gallery');
const modal        = $('modal');
const lightbox     = $('lightbox');
const toast        = $('toast');
const searchInput  = $('searchInput');
const fileInput    = $('fileInput');
const dropZone     = $('dropZone');
const previewImg   = $('previewImg');

// ── Persist ────────────────────────────────────────────────────
function save() {
  localStorage.setItem('bfl_photos', JSON.stringify(state.photos));
}

// ── Stats ──────────────────────────────────────────────────────
function updateStats() {
  $('statTotal').textContent    = state.photos.length;
  $('statCreators').textContent = new Set(state.photos.map(p => p.author)).size;
  $('statLikes').textContent    = state.photos.reduce((a, b) => a + (b.likes || 0), 0);
}

// ── Filtering & Sorting ────────────────────────────────────────
function getFiltered() {
  let arr = state.filter === 'all'
    ? [...state.photos]
    : state.photos.filter(p => p.category === state.filter);

  if (state.search.trim()) {
    const q = state.search.toLowerCase();
    arr = arr.filter(p =>
      p.title.toLowerCase().includes(q) ||
      p.author.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      (p.location || '').toLowerCase().includes(q)
    );
  }

  if (state.sort === 'newest') arr.sort((a, b) => b.ts - a.ts);
  else if (state.sort === 'oldest') arr.sort((a, b) => a.ts - b.ts);
  else arr.sort((a, b) => (b.likes || 0) - (a.likes || 0));

  return arr;
}

// ── Render Gallery ─────────────────────────────────────────────
function render() {
  updateStats();
  const filtered = getFiltered();

  if (!filtered.length) {
    gallery.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">🌌</span>
        <div class="empty-title">NO PHOTOS FOUND</div>
        <p class="empty-desc">
          ${state.search ? 'No results for "' + escHtml(state.search) + '". Try a different keyword.' : 'Upload the first photo and start the gallery.'}
        </p>
      </div>`;
    return;
  }

  gallery.innerHTML = '';

  filtered.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = 'photo-card';
    card.style.animationDelay = `${i * 35}ms`;

    if (state.view === 'list') {
      card.innerHTML = `
        <img class="card-img" src="${escHtml(p.src)}" alt="${escHtml(p.title)}" loading="lazy">
        <div class="list-meta">
          <span class="card-badge">${escHtml(p.category)}</span>
          <div class="card-title">${escHtml(p.title)}</div>
          <div class="card-meta">${escHtml(p.author)} · ${p.location ? escHtml(p.location) : 'Unknown'} · ${fmtDate(p.ts)}</div>
        </div>
        <button class="card-like ${p.liked ? 'liked' : ''}" data-id="${p.id}" title="Like" aria-label="Like photo">
          ${p.liked ? '♥' : '♡'} ${p.likes || 0}
        </button>`;
    } else {
      card.innerHTML = `
        <img class="card-img" src="${escHtml(p.src)}" alt="${escHtml(p.title)}" loading="lazy">
        <span class="card-badge">${escHtml(p.category)}</span>
        <button class="card-like ${p.liked ? 'liked' : ''}" data-id="${p.id}" title="Like" aria-label="Like photo">
          ${p.liked ? '♥' : '♡'}
        </button>
        <div class="card-overlay">
          <div class="card-title">${escHtml(p.title)}</div>
          <div class="card-meta">${escHtml(p.author)} · ${p.likes || 0} likes</div>
        </div>`;
    }

    // Events
    card.addEventListener('click', e => {
      if (!e.target.closest('.card-like')) openLightbox(p.id);
    });

    card.querySelector('.card-like').addEventListener('click', e => {
      e.stopPropagation();
      toggleLike(p.id);
    });

    gallery.appendChild(card);
  });
}

// ── Like ──────────────────────────────────────────────────────
function toggleLike(id) {
  const idx = state.photos.findIndex(p => p.id === id);
  if (idx < 0) return;
  const p = state.photos[idx];
  p.liked = !p.liked;
  p.likes = Math.max(0, (p.likes || 0) + (p.liked ? 1 : -1));
  save();
  render();

  // Update lightbox like btn if open
  if (lightbox.classList.contains('open')) {
    const filtered = getFiltered();
    const lbP = filtered[state.lbIndex];
    if (lbP) updateLightboxLikeBtn(lbP);
  }
}

// ── Filter / Sort / View ───────────────────────────────────────
function setFilter(cat) {
  state.filter = cat;
  document.querySelectorAll('.nav-pill').forEach(b => {
    b.classList.toggle('active', b.dataset.cat === cat);
  });
  render();
}

function setSort(sort, el) {
  state.sort = sort;
  document.querySelectorAll('.sort-pill').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  render();
}

function setView(view, el) {
  state.view = view;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  gallery.className = view === 'list' ? 'view-list' : '';
  gallery.id = 'gallery';
  render();
}

// ── Search ────────────────────────────────────────────────────
searchInput.addEventListener('input', () => {
  state.search = searchInput.value;
  render();
});

// ── Modal ─────────────────────────────────────────────────────
function openModal() {
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

modal.addEventListener('click', e => {
  if (e.target === modal) closeModal();
});

// Drop Zone
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  const f = e.dataTransfer.files[0];
  if (f) handleFile(f);
});

fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) handleFile(fileInput.files[0]);
});

function handleFile(file) {
  if (!file.type.startsWith('image/')) {
    showToast('⚠ Please select a valid image file.');
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    showToast('⚠ File too large. Max 20MB.');
    return;
  }
  state.currentFile = file;
  const reader = new FileReader();
  reader.onload = e => {
    previewImg.src = e.target.result;
    previewImg.style.display = 'block';
    dropZone.querySelector('.drop-title').innerHTML = `<span>${escHtml(file.name)}</span>`;
  };
  reader.readAsDataURL(file);
}

// Submit
function submitPhoto() {
  if (!state.currentFile) { showToast('⚠ Please select a photo first.'); return; }

  const title    = $('photoTitle').value.trim() || 'Untitled';
  const author   = $('photoAuthor').value.trim() || 'Anonymous';
  const category = $('photoCategory').value;
  const location = $('photoLocation').value.trim();

  const reader = new FileReader();
  reader.onload = e => {
    const photo = {
      id:       uid(),
      src:      e.target.result,
      title, author, category, location,
      ts:       Date.now(),
      likes:    0,
      liked:    false,
    };
    state.photos.unshift(photo);
    save();
    closeModal();
    resetForm();
    render();
    showToast('✓ Photo published to BFL Gallery!');
  };
  reader.readAsDataURL(state.currentFile);
}

function resetForm() {
  state.currentFile = null;
  fileInput.value = '';
  $('photoTitle').value = '';
  $('photoAuthor').value = '';
  $('photoCategory').value = 'uncategorized';
  $('photoLocation').value = '';
  previewImg.src = '';
  previewImg.style.display = 'none';
  dropZone.querySelector('.drop-title').innerHTML = 'Drop or <span>browse file</span>';
}

// ── Lightbox ──────────────────────────────────────────────────
function openLightbox(id) {
  const filtered = getFiltered();
  const idx = filtered.findIndex(p => p.id === id);
  if (idx < 0) return;
  state.lbIndex = idx;
  populateLightbox(filtered[idx]);
  lightbox.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function populateLightbox(p) {
  $('lbImg').src        = p.src;
  $('lbImg').alt        = p.title;
  $('lbTitle').textContent    = p.title;
  $('lbAuthor').textContent   = p.author;
  $('lbCategory').textContent = p.category.toUpperCase();
  $('lbLocation').textContent = p.location || '—';
  $('lbDate').textContent     = fmtDateFull(p.ts);
  updateLightboxLikeBtn(p);
}

function updateLightboxLikeBtn(p) {
  const btn = $('lbLikeBtn');
  btn.textContent = (p.liked ? '♥' : '♡') + ` Like  ·  ${p.likes || 0}`;
  btn.className = 'btn-lb-like' + (p.liked ? ' liked' : '');
}

function closeLightbox(e) {
  if (!e || e.target === lightbox) {
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
  }
}

function lbNavigate(dir) {
  const filtered = getFiltered();
  state.lbIndex = (state.lbIndex + dir + filtered.length) % filtered.length;
  populateLightbox(filtered[state.lbIndex]);
}

function lbLike() {
  const filtered = getFiltered();
  const p = filtered[state.lbIndex];
  if (p) {
    toggleLike(p.id);
    const updated = getFiltered()[state.lbIndex];
    if (updated) updateLightboxLikeBtn(updated);
  }
}

lightbox.addEventListener('click', closeLightbox);

// ── Keyboard ──────────────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (lightbox.classList.contains('open')) {
    if (e.key === 'ArrowLeft')  lbNavigate(-1);
    if (e.key === 'ArrowRight') lbNavigate(1);
    if (e.key === 'Escape')     closeLightbox();
  } else if (modal.classList.contains('open')) {
    if (e.key === 'Escape') closeModal();
  }
});

// ── Toast ─────────────────────────────────────────────────────
let toastTimer = null;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

// ── Helpers ───────────────────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(ts) {
  return new Date(ts).toLocaleDateString('id-ID');
}

function fmtDateFull(ts) {
  return new Date(ts).toLocaleDateString('id-ID', {
    year: 'numeric', month: 'long', day: 'numeric'
  });
}

// ── Sample Data ───────────────────────────────────────────────
function loadSamples() {
  if (state.photos.length > 0) return;

  const samples = [
    { title: 'Neon Horizon',    author: 'Reza Pratama',  category: 'urban',        location: 'Jakarta, Indonesia',   color: '0d0d1a/c8ff3e', h: 320 },
    { title: 'Emerald Forest',  author: 'Siti Rahmawati',category: 'nature',       location: 'Bogor, Indonesia',     color: '0a1a10/3eff9e', h: 250 },
    { title: 'Golden Dusk',     author: 'Budi Santoso',  category: 'landscape',    location: 'Bali, Indonesia',      color: '1a0e04/ffb340', h: 280 },
    { title: 'Midnight Soul',   author: 'Dewi Lestari',  category: 'portrait',     location: 'Bandung, Indonesia',   color: '100816/d060ff', h: 380 },
    { title: 'Steel Lattice',   author: 'Ahmad Fauzi',   category: 'architecture', location: 'Surabaya, Indonesia',  color: '04101a/40b0ff', h: 265 },
    { title: 'Liquid Chrome',   author: 'Nila Sari',     category: 'abstract',     location: '',                     color: '10041a/ff40c8', h: 300 },
    { title: 'Wet Asphalt',     author: 'Hendra Wijaya', category: 'street',       location: 'Yogyakarta, Indonesia',color: '101008/ffe040', h: 220 },
    { title: 'Pacific Drift',   author: 'Putri Andini',  category: 'nature',       location: 'Lombok, Indonesia',    color: '04181a/40ffe8', h: 355 },
    { title: 'Urban Jungle',    author: 'Fajar Nugroho', category: 'urban',        location: 'Medan, Indonesia',     color: '141414/e8ff3e', h: 240 },
    { title: 'Sakura Dawn',     author: 'Yuki Tanaka',   category: 'travel',       location: 'Kyoto, Japan',         color: '1a0a10/ff60a0', h: 310 },
    { title: 'Lava Fields',     author: 'Andi Kurniawan',category: 'landscape',    location: 'Bromo, Indonesia',     color: '1a0800/ff6020', h: 270 },
    { title: 'Market Hours',    author: 'Maria Santos',  category: 'street',       location: 'Denpasar, Indonesia',  color: '0a0a0a/60d0ff', h: 290 },
  ];

  samples.forEach((s, i) => {
    const [bg, fg] = s.color.split('/');
    state.photos.push({
      id:       'sample_' + i,
      src:      `https://placehold.co/400x${s.h}/${bg}/${fg}?text=${encodeURIComponent(s.title)}`,
      title:    s.title,
      author:   s.author,
      category: s.category,
      location: s.location,
      ts:       Date.now() - i * 4_200_000,
      likes:    Math.floor(Math.random() * 120 + 8),
      liked:    false,
    });
  });

  save();
}

// ── Init ──────────────────────────────────────────────────────
loadSamples();
render();

// Expose to HTML onclick handlers
window.openModal      = openModal;
window.closeModal     = closeModal;
window.submitPhoto    = submitPhoto;
window.setFilter      = setFilter;
window.setSort        = setSort;
window.setView        = setView;
window.closeLightbox  = closeLightbox;
window.lbNavigate     = lbNavigate;
window.lbLike         = lbLike;
