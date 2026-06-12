/* ═══════════════════════════════════════════════════════════
   MyJournal — JavaScript Core
   Modern Minimalist Journaling App
═══════════════════════════════════════════════════════════ */

'use strict';

/* ══════════════════════════════════════════════
   1. STATE & CONSTANTS
══════════════════════════════════════════════ */

const STORAGE_KEY   = 'myjournal_entries';
const SETTINGS_KEY  = 'myjournal_settings';
const DRAFT_KEY     = 'myjournal_draft';

const MOODS = {
  Senang:   { emoji: '😊', color: '#48c78e' },
  Semangat: { emoji: '🤩', color: '#f5a623' },
  Tenang:   { emoji: '😌', color: '#5b8dee' },
  Bingung:  { emoji: '😕', color: '#a78bfa' },
  Capek:    { emoji: '😩', color: '#94a3b8' },
  Sedih:    { emoji: '😢', color: '#60a5fa' },
  Marah:    { emoji: '😠', color: '#f14668' },
};

const QUOTES = [
  { text: "Menulis bukan hanya tentang merekam; itu adalah cara memahami dirimu sendiri.", author: "Virginia Woolf" },
  { text: "Jurnal adalah tempat ajaib di mana kamu bisa jujur tanpa batas.", author: "Unknown" },
  { text: "Setiap hari adalah halaman baru yang menunggu untuk kamu isi.", author: "Unknown" },
  { text: "Hidup yang tidak direfleksikan tidak layak untuk dijalani.", author: "Socrates" },
  { text: "Dalam setiap momen ada keindahan tersembunyi, tulislah sebelum terlupakan.", author: "Unknown" },
  { text: "Kata-kata adalah jendela jiwa. Buka jendela itu setiap hari.", author: "Unknown" },
  { text: "Menulis adalah bernapas melalui kata-kata.", author: "Unknown" },
  { text: "Rahasiamu aman di halaman jurnalmu. Begitu juga mimpi-mimpimu.", author: "Unknown" },
  { text: "Kesadaran diri adalah langkah pertama menuju kehidupan yang lebih baik.", author: "Carl Jung" },
  { text: "Tulislah apa yang membuatmu tertawa, menangis, atau berpikir. Itulah hidupmu.", author: "Unknown" },
  { text: "Jurnal itu bukan tentang menjadi penulis. Ini tentang menjadi dirimu sendiri.", author: "Unknown" },
  { text: "Satu lembar penuh kejujuran lebih berharga dari seribu kata kepalsuan.", author: "Unknown" },
  { text: "Perjalanan terpanjang dimulai dari selangkah kecil — begitu juga jurnal pertamamu.", author: "Lao Tzu" },
  { text: "Di atas kertas, semua rasa memiliki tempatnya.", author: "Unknown" },
  { text: "Kamu tidak perlu sempurna untuk mulai menulis. Cukup mulai saja.", author: "Unknown" },
];

let journals       = [];
let currentView    = 'dashboard';
let calendarDate   = new Date();
let editingId      = null;
let currentTags    = [];
let currentModalId = null;
let draftTimer     = null;
let searchQuery    = '';

/* ══════════════════════════════════════════════
   2. INIT
══════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  loadFromLocalStorage();
  applySettings();
  initDateDisplay();
  loadRandomQuote();
  renderAll();
  initEventListeners();
  loadDraft();
});

function initEventListeners() {
  // Global search
  const globalSearch = document.getElementById('globalSearch');
  globalSearch.addEventListener('input', (e) => {
    searchQuery = e.target.value.trim();
    const clearBtn = document.getElementById('searchClear');
    clearBtn.classList.toggle('visible', searchQuery.length > 0);
    if (currentView === 'history') filterJournal();
    else if (searchQuery.length > 0) navigateTo('history');
  });

  // Title char count
  document.getElementById('journalTitle').addEventListener('input', function () {
    document.getElementById('titleCount').textContent = this.value.length + '/120';
    scheduleDraftSave();
  });

  // Content word count
  document.getElementById('journalContent').addEventListener('input', function () {
    const words = this.value.trim().split(/\s+/).filter(w => w).length;
    document.getElementById('contentCount').textContent = words + ' kata';
    scheduleDraftSave();
  });

  // Tag input
  document.getElementById('tagInput').addEventListener('keydown', handleTagInput);

  // Mood buttons
  document.querySelectorAll('.mood-btn').forEach(btn => {
    btn.addEventListener('click', () => selectMood(btn.dataset.mood));
  });

  // Weather buttons
  document.querySelectorAll('.weather-btn').forEach(btn => {
    btn.addEventListener('click', () => selectWeather(btn.dataset.weather));
  });

  // Other form fields for draft
  ['journalActivity', 'journalTarget'].forEach(id => {
    document.getElementById(id).addEventListener('input', scheduleDraftSave);
  });

  // Keyboard shortcut: Escape closes modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
}

/* ══════════════════════════════════════════════
   3. LOCAL STORAGE
══════════════════════════════════════════════ */

function saveToLocalStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(journals));
    updateStorageDisplay();
  } catch (e) {
    showToast('Penyimpanan penuh! Hapus beberapa jurnal.', 'error');
  }
}

function loadFromLocalStorage() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    journals = data ? JSON.parse(data) : [];
  } catch (e) {
    journals = [];
  }
}

function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
  } catch { return {}; }
}

function applySettings() {
  const settings = loadSettings();
  if (settings.darkMode) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
}

function updateStorageDisplay() {
  const count = journals.length;
  const text  = `${count} jurnal tersimpan`;
  document.getElementById('storageText').textContent  = text;
  document.getElementById('footerStorage').textContent = `${count} jurnal tersimpan di perangkat ini`;
  document.getElementById('journalCountBadge').textContent = count;
}

/* ══════════════════════════════════════════════
   4. DRAFT AUTO-SAVE
══════════════════════════════════════════════ */

function scheduleDraftSave() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraft, 1200);
}

function saveDraft() {
  const draft = {
    title:    sanitize(document.getElementById('journalTitle').value),
    content:  sanitize(document.getElementById('journalContent').value),
    mood:     document.getElementById('journalMood').value,
    weather:  document.getElementById('journalWeather').value,
    activity: sanitize(document.getElementById('journalActivity').value),
    target:   sanitize(document.getElementById('journalTarget').value),
    tags:     [...currentTags],
  };
  if (draft.title || draft.content) {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    const ind = document.getElementById('draftIndicator');
    ind.classList.add('visible');
    setTimeout(() => ind.classList.remove('visible'), 2500);
  }
}

function loadDraft() {
  if (editingId) return;
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (!draft) return;
    document.getElementById('journalTitle').value   = draft.title   || '';
    document.getElementById('journalContent').value = draft.content || '';
    document.getElementById('journalActivity').value = draft.activity || '';
    document.getElementById('journalTarget').value  = draft.target  || '';
    if (draft.mood)    selectMood(draft.mood);
    if (draft.weather) selectWeather(draft.weather);
    if (draft.tags?.length) {
      currentTags = draft.tags;
      renderTags();
    }
    const titleEl = document.getElementById('journalTitle');
    document.getElementById('titleCount').textContent = titleEl.value.length + '/120';
    const words = (draft.content || '').trim().split(/\s+/).filter(w => w).length;
    document.getElementById('contentCount').textContent = words + ' kata';
  } catch { /* silent */ }
}

function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

/* ══════════════════════════════════════════════
   5. NAVIGATION
══════════════════════════════════════════════ */

function navigateTo(view) {
  currentView = view;

  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const target = document.getElementById('view-' + view);
  if (target) target.classList.add('active');

  const navTarget = document.querySelector(`.nav-item[data-view="${view}"]`);
  if (navTarget) navTarget.classList.add('active');

  // Refresh view content
  switch (view) {
    case 'dashboard': renderDashboard(); break;
    case 'history':   filterJournal();   break;
    case 'calendar':  renderCalendar();  break;
    case 'mood':      renderMoodChart(); break;
    case 'write':
      document.getElementById('writeDateDisplay').textContent = formatFullDate(new Date());
      if (!editingId) loadDraft();
      break;
  }

  closeSidebar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openNewJournalView() {
  editingId = null;
  document.getElementById('editJournalId').value = '';
  document.getElementById('saveBtnText').textContent = 'Simpan Jurnal';
  navigateTo('write');
}

/* ══════════════════════════════════════════════
   6. JOURNAL CRUD
══════════════════════════════════════════════ */

function addJournal() {
  if (!validateForm()) return;

  const id       = editingId || generateId();
  const now      = new Date();
  const existing = editingId ? journals.find(j => j.id === editingId) : null;

  const entry = {
    id,
    title:    sanitize(document.getElementById('journalTitle').value.trim()),
    content:  sanitize(document.getElementById('journalContent').value.trim()),
    mood:     document.getElementById('journalMood').value,
    weather:  document.getElementById('journalWeather').value,
    activity: sanitize(document.getElementById('journalActivity').value.trim()),
    target:   sanitize(document.getElementById('journalTarget').value.trim()),
    tags:     [...currentTags],
    createdAt: existing ? existing.createdAt : now.toISOString(),
    updatedAt: now.toISOString(),
  };

  if (editingId) {
    const idx = journals.findIndex(j => j.id === editingId);
    journals[idx] = entry;
    showToast('Jurnal berhasil diperbarui! ✨', 'success');
    editingId = null;
    document.getElementById('editJournalId').value = '';
    document.getElementById('saveBtnText').textContent = 'Simpan Jurnal';
  } else {
    journals.unshift(entry);
    showToast('Jurnal berhasil disimpan! 🎉', 'success');
  }

  saveToLocalStorage();
  clearDraft();
  resetForm(false);
  renderAll();
  setTimeout(() => navigateTo('history'), 400);
}

function deleteJournal(id) {
  if (!confirm('Yakin ingin menghapus jurnal ini? Tindakan ini tidak bisa dibatalkan.')) return;
  journals = journals.filter(j => j.id !== id);
  saveToLocalStorage();
  renderAll();
  closeModal();
  showToast('Jurnal dihapus.', 'warning');
}

function editJournal(id) {
  const entry = journals.find(j => j.id === id);
  if (!entry) return;

  editingId = id;
  document.getElementById('editJournalId').value = id;
  document.getElementById('saveBtnText').textContent = 'Update Jurnal';

  document.getElementById('journalTitle').value   = entry.title;
  document.getElementById('journalContent').value = entry.content;
  document.getElementById('journalActivity').value = entry.activity || '';
  document.getElementById('journalTarget').value  = entry.target   || '';

  if (entry.mood)    selectMood(entry.mood);
  if (entry.weather) selectWeather(entry.weather);

  currentTags = entry.tags ? [...entry.tags] : [];
  renderTags();

  document.getElementById('titleCount').textContent   = entry.title.length + '/120';
  const words = entry.content.trim().split(/\s+/).filter(w => w).length;
  document.getElementById('contentCount').textContent  = words + ' kata';

  navigateTo('write');
  closeModal();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function editFromModal() {
  if (currentModalId) editJournal(currentModalId);
}

function deleteFromModal() {
  if (currentModalId) deleteJournal(currentModalId);
}

/* ══════════════════════════════════════════════
   7. RENDER ALL
══════════════════════════════════════════════ */

function renderAll() {
  renderDashboard();
  filterJournal();
  updateStorageDisplay();
}

/* ──── DASHBOARD ──── */
function renderDashboard() {
  const total      = journals.length;
  const thisWeek   = getThisWeekCount();
  const streak     = getActiveStreak();
  const dominant   = getDominantMood();

  document.getElementById('statTotal').textContent    = total;
  document.getElementById('statThisWeek').textContent = thisWeek;
  document.getElementById('statStreak').textContent   = streak;

  if (dominant) {
    document.getElementById('statMoodIcon').textContent  = MOODS[dominant]?.emoji || '–';
    document.getElementById('statMoodText').textContent  = dominant;
  } else {
    document.getElementById('statMoodIcon').textContent  = '😊';
    document.getElementById('statMoodText').textContent  = '–';
  }

  // Recent journals (latest 4)
  const container = document.getElementById('recentJournals');
  const empty     = document.getElementById('dashboardEmpty');

  if (total === 0) {
    container.innerHTML = '';
    container.appendChild(empty);
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';
  const recent = journals.slice(0, 4);
  container.innerHTML = recent.map(j => buildJournalCard(j)).join('');
}

/* ──── JOURNAL CARD HTML ──── */
function buildJournalCard(j) {
  const mood    = MOODS[j.mood] || { emoji: '–', color: '#ccc' };
  const excerpt = j.content.length > 130 ? j.content.substring(0, 130) + '…' : j.content;
  const dateStr = formatShortDate(new Date(j.createdAt));
  const tags    = (j.tags || []).map(t => `<span class="tag-pill">${escapeHtml(t)}</span>`).join('');

  return `
    <div class="journal-card" onclick="openModal('${j.id}')">
      <div class="card-header">
        <span class="card-title">${escapeHtml(j.title)}</span>
        <span class="card-mood" title="${j.mood}">${mood.emoji}</span>
      </div>
      <div class="card-meta">
        <span class="card-date">📅 ${dateStr}</span>
        ${j.weather ? `<span class="card-weather">${getWeatherEmoji(j.weather)} ${j.weather}</span>` : ''}
      </div>
      <p class="card-excerpt">${escapeHtml(excerpt)}</p>
      ${tags ? `<div class="card-tags">${tags}</div>` : ''}
      <div class="card-actions" onclick="event.stopPropagation()">
        <button class="btn-sm btn-view"   onclick="openModal('${j.id}')">👁 Lihat</button>
        <button class="btn-sm btn-edit"   onclick="editJournal('${j.id}')">✏️ Edit</button>
        <button class="btn-sm btn-delete" onclick="deleteJournal('${j.id}')">🗑️ Hapus</button>
      </div>
    </div>
  `;
}

/* ──── RENDER JOURNAL (HISTORY) ──── */
function renderJournal(list) {
  const grid = document.getElementById('historyGrid');
  document.getElementById('historyCount').textContent = `${list.length} jurnal ditemukan`;

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-illustration">🔍</div>
        <h3>Tidak ada jurnal</h3>
        <p>Coba ubah filter atau kata kunci pencarian.</p>
      </div>`;
    return;
  }

  grid.innerHTML = list.map(j => buildJournalCard(j)).join('');
}

/* ══════════════════════════════════════════════
   8. SEARCH & FILTER
══════════════════════════════════════════════ */

function searchJournal(query) {
  const q = query.toLowerCase();
  return journals.filter(j =>
    j.title.toLowerCase().includes(q) ||
    j.content.toLowerCase().includes(q)
  );
}

function filterJournal() {
  const mood    = document.getElementById('filterMood')?.value  || '';
  const date    = document.getElementById('filterDate')?.value  || '';
  const tag     = document.getElementById('filterTag')?.value.trim().toLowerCase() || '';
  const sort    = document.getElementById('sortOrder')?.value   || 'newest';

  let list = [...journals];

  // Global search query
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(j =>
      j.title.toLowerCase().includes(q) ||
      j.content.toLowerCase().includes(q)
    );
  }

  if (mood) list = list.filter(j => j.mood === mood);
  if (date) list = list.filter(j => j.createdAt.startsWith(date));
  if (tag)  list = list.filter(j => (j.tags || []).some(t => t.toLowerCase().includes(tag)));

  list.sort((a, b) => {
    const da = new Date(a.createdAt), db = new Date(b.createdAt);
    return sort === 'newest' ? db - da : da - db;
  });

  renderJournal(list);
}

function clearFilters() {
  document.getElementById('filterMood').value = '';
  document.getElementById('filterDate').value = '';
  document.getElementById('filterTag').value  = '';
  document.getElementById('sortOrder').value  = 'newest';
  searchQuery = '';
  document.getElementById('globalSearch').value = '';
  document.getElementById('searchClear').classList.remove('visible');
  filterJournal();
}

function clearSearch() {
  searchQuery = '';
  document.getElementById('globalSearch').value = '';
  document.getElementById('searchClear').classList.remove('visible');
  if (currentView === 'history') filterJournal();
}

/* ══════════════════════════════════════════════
   9. MODAL
══════════════════════════════════════════════ */

function openModal(id) {
  const j = journals.find(e => e.id === id);
  if (!j) return;

  currentModalId = id;
  const mood    = MOODS[j.mood] || { emoji: '–', color: '#ccc' };
  const dateStr = formatFullDate(new Date(j.createdAt));
  const timeStr = formatTime(new Date(j.createdAt));
  const tags    = (j.tags || []).map(t => `<span class="tag-pill">${escapeHtml(t)}</span>`).join('');

  document.getElementById('modalContent').innerHTML = `
    <h2 class="modal-title">${escapeHtml(j.title)}</h2>
    <div class="modal-meta">
      <span class="modal-meta-item">📅 ${dateStr}</span>
      <span class="modal-meta-item">⏰ ${timeStr}</span>
      <span class="modal-meta-item">${mood.emoji} ${j.mood || '–'}</span>
      ${j.weather ? `<span class="modal-meta-item">${getWeatherEmoji(j.weather)} ${j.weather}</span>` : ''}
    </div>
    <div class="modal-body">${escapeHtml(j.content)}</div>
    ${j.activity ? `
    <div class="modal-section">
      <p class="modal-section-title">🏃 Aktivitas Hari Ini</p>
      <p class="modal-section-text">${escapeHtml(j.activity)}</p>
    </div>` : ''}
    ${j.target ? `
    <div class="modal-section">
      <p class="modal-section-title">🎯 Target Besok</p>
      <p class="modal-section-text">${escapeHtml(j.target)}</p>
    </div>` : ''}
    ${tags ? `
    <div class="modal-section">
      <p class="modal-section-title">🏷️ Tag</p>
      <div class="card-tags">${tags}</div>
    </div>` : ''}
    ${j.updatedAt !== j.createdAt ? `
    <p style="font-size:.75rem;color:var(--text-muted);margin-top:12px;">
      Terakhir diperbarui: ${formatFullDate(new Date(j.updatedAt))}
    </p>` : ''}
  `;

  document.getElementById('modalOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  document.body.style.overflow = '';
  currentModalId = null;
}

/* ══════════════════════════════════════════════
   10. CALENDAR
══════════════════════════════════════════════ */

function renderCalendar() {
  const year  = calendarDate.getFullYear();
  const month = calendarDate.getMonth();

  const monthNames = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  document.getElementById('calendarTitle').textContent = `${monthNames[month]} ${year}`;

  const firstDay  = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today     = new Date();

  // Journal dates set for this month
  const journalDates = new Set(
    journals
      .filter(j => {
        const d = new Date(j.createdAt);
        return d.getFullYear() === year && d.getMonth() === month;
      })
      .map(j => new Date(j.createdAt).getDate())
  );

  const dayHeaders = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
  let html = dayHeaders.map(d => `<div class="calendar-day-header">${d}</div>`).join('');

  // Empty cells before first day
  for (let i = 0; i < firstDay; i++) {
    html += `<div class="calendar-cell empty"></div>`;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const isToday     = today.getFullYear() === year && today.getMonth() === month && today.getDate() === d;
    const hasJournal  = journalDates.has(d);
    let classes = 'calendar-cell';
    if (isToday)    classes += ' today';
    if (hasJournal) classes += ' has-journal';

    html += `<div class="${classes}" onclick="selectCalendarDate(${year},${month},${d})">${d}</div>`;
  }

  document.getElementById('calendarGrid').innerHTML = html;
}

function changeMonth(delta) {
  calendarDate.setMonth(calendarDate.getMonth() + delta);
  renderCalendar();
  document.getElementById('calendarSelectedJournals').style.display = 'none';
}

function selectCalendarDate(year, month, day) {
  // Highlight selected
  document.querySelectorAll('.calendar-cell.selected').forEach(c => c.classList.remove('selected'));
  const cells = document.querySelectorAll('.calendar-cell:not(.empty)');
  const targetDay = day;
  cells.forEach(cell => {
    if (parseInt(cell.textContent) === targetDay) cell.classList.add('selected');
  });

  const dateStr = `${year}-${String(month + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const dayJournals = journals.filter(j => j.createdAt.startsWith(dateStr));

  const section = document.getElementById('calendarSelectedJournals');
  const monthNames = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

  if (dayJournals.length === 0) {
    section.style.display = 'block';
    document.getElementById('calendarSelectedDate').textContent = `${day} ${monthNames[month]} ${year}`;
    document.getElementById('calendarJournalList').innerHTML = `
      <div class="empty-state">
        <div class="empty-illustration">📭</div>
        <h3>Tidak ada jurnal</h3>
        <p>Kamu belum menulis jurnal pada tanggal ini.</p>
        <button class="btn-primary" onclick="navigateTo('write')">Tulis Sekarang</button>
      </div>`;
    return;
  }

  section.style.display = 'block';
  document.getElementById('calendarSelectedDate').textContent =
    `${dayJournals.length} jurnal pada ${day} ${monthNames[month]} ${year}`;
  document.getElementById('calendarJournalList').innerHTML =
    dayJournals.map(j => buildJournalCard(j)).join('');
}

/* ══════════════════════════════════════════════
   11. MOOD CHART
══════════════════════════════════════════════ */

function renderMoodChart() {
  // Stats grid
  const statsGrid = document.getElementById('moodStatsGrid');
  const counts    = getMoodCounts();
  const total     = journals.length;

  statsGrid.innerHTML = Object.entries(MOODS).map(([mood, data]) => {
    const count   = counts[mood] || 0;
    const percent = total > 0 ? Math.round((count / total) * 100) : 0;
    return `
      <div class="mood-stat-item">
        <div class="mood-stat-emoji">${data.emoji}</div>
        <span class="mood-stat-label">${mood}</span>
        <span class="mood-stat-count">${count}</span>
        <span style="font-size:.7rem;color:var(--text-muted)">${percent}%</span>
      </div>
    `;
  }).join('');

  // Bar chart
  drawMoodBarChart(counts);

  // Timeline (last 7 journals)
  renderMoodTimeline();
}

function drawMoodBarChart(counts) {
  const canvas = document.getElementById('moodChart');
  const empty  = document.getElementById('chartEmpty');
  const ctx    = canvas.getContext('2d');

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  if (total === 0) {
    canvas.style.display = 'none';
    empty.style.display  = 'block';
    return;
  }

  canvas.style.display = 'block';
  empty.style.display  = 'none';

  const dpr = window.devicePixelRatio || 1;
  const W   = canvas.parentElement.clientWidth || 700;
  const H   = 300;

  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width  = W + 'px';
  canvas.style.height = H + 'px';
  ctx.scale(dpr, dpr);

  ctx.clearRect(0, 0, W, H);

  const moodKeys  = Object.keys(MOODS);
  const barCount  = moodKeys.length;
  const maxVal    = Math.max(...moodKeys.map(m => counts[m] || 0), 1);
  const padding   = { top: 30, bottom: 60, left: 40, right: 20 };
  const chartW    = W - padding.left - padding.right;
  const chartH    = H - padding.top  - padding.bottom;
  const barWidth  = (chartW / barCount) * 0.55;
  const barSpacing = chartW / barCount;

  // Y-axis grid lines
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const gridColor  = isDark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.06)';
  const labelColor = isDark ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.45)';

  const steps = Math.min(maxVal, 5);
  ctx.strokeStyle = gridColor;
  ctx.lineWidth   = 1;
  ctx.font        = `11px 'Inter', sans-serif`;
  ctx.fillStyle   = labelColor;
  ctx.textAlign   = 'right';

  for (let i = 0; i <= steps; i++) {
    const val = Math.round((maxVal / steps) * i);
    const y   = padding.top + chartH - (chartH * i / steps);
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(W - padding.right, y);
    ctx.stroke();
    ctx.fillText(val, padding.left - 6, y + 4);
  }

  // Bars
  moodKeys.forEach((mood, i) => {
    const val    = counts[mood] || 0;
    const barH   = (val / maxVal) * chartH;
    const x      = padding.left + i * barSpacing + (barSpacing - barWidth) / 2;
    const y      = padding.top + chartH - barH;
    const color  = MOODS[mood].color;

    // Bar gradient
    const grad = ctx.createLinearGradient(0, y, 0, y + barH);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color + '80');

    const radius = Math.min(8, barH / 2, barWidth / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + barWidth - radius, y);
    ctx.quadraticCurveTo(x + barWidth, y, x + barWidth, y + radius);
    ctx.lineTo(x + barWidth, y + barH);
    ctx.lineTo(x, y + barH);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Value label on bar
    if (val > 0) {
      ctx.fillStyle   = isDark ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.65)';
      ctx.textAlign   = 'center';
      ctx.font        = `bold 12px 'Inter', sans-serif`;
      ctx.fillText(val, x + barWidth / 2, y - 6);
    }

    // Emoji label
    ctx.font      = `18px serif`;
    ctx.fillStyle = '#000';
    ctx.fillText(MOODS[mood].emoji, x + barWidth / 2, H - padding.bottom + 20);

    // Mood name
    ctx.font      = `11px 'Inter', sans-serif`;
    ctx.fillStyle = labelColor;
    ctx.fillText(mood, x + barWidth / 2, H - padding.bottom + 42);
  });
}

function renderMoodTimeline() {
  const timeline = document.getElementById('moodTimeline');
  const recent   = journals.slice(0, 7);

  if (recent.length === 0) {
    timeline.innerHTML = `<p style="color:var(--text-muted);font-size:.875rem;text-align:center;padding:20px;">Belum ada data mood.</p>`;
    return;
  }

  timeline.innerHTML = recent.map(j => {
    const mood = MOODS[j.mood] || { emoji: '–' };
    return `
      <div class="mood-timeline-item">
        <span class="mood-timeline-date">📅 ${formatShortDate(new Date(j.createdAt))}</span>
        <span class="mood-timeline-emoji">${mood.emoji}</span>
        <span class="mood-timeline-label">${j.mood || '–'}</span>
        <span class="mood-timeline-title">${escapeHtml(j.title)}</span>
      </div>
    `;
  }).join('');
}

/* ══════════════════════════════════════════════
   12. FORM HANDLING
══════════════════════════════════════════════ */

function validateForm() {
  let valid = true;

  const title   = document.getElementById('journalTitle');
  const content = document.getElementById('journalContent');
  const mood    = document.getElementById('journalMood');

  // Clear errors
  clearError('titleError', 'journalTitle');
  clearError('contentError', 'journalContent');
  clearError('moodError');

  if (!title.value.trim()) {
    showError('titleError', 'journalTitle', 'Judul tidak boleh kosong.');
    valid = false;
  }

  if (!content.value.trim()) {
    showError('contentError', 'journalContent', 'Isi jurnal tidak boleh kosong.');
    valid = false;
  } else if (content.value.trim().length < 10) {
    showError('contentError', 'journalContent', 'Isi jurnal terlalu pendek (minimal 10 karakter).');
    valid = false;
  }

  if (!mood.value) {
    showError('moodError', null, 'Pilih mood hari ini.');
    valid = false;
  }

  return valid;
}

function showError(errorId, inputId, message) {
  document.getElementById(errorId).textContent = message;
  if (inputId) document.getElementById(inputId).classList.add('error');
}

function clearError(errorId, inputId) {
  document.getElementById(errorId).textContent = '';
  if (inputId) document.getElementById(inputId).classList.remove('error');
}

function resetForm(clearDraftFlag = true) {
  document.getElementById('journalForm').reset();
  document.getElementById('journalMood').value    = '';
  document.getElementById('journalWeather').value = '';
  document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
  document.querySelectorAll('.weather-btn').forEach(b => b.classList.remove('selected'));
  currentTags = [];
  renderTags();
  clearError('titleError', 'journalTitle');
  clearError('contentError', 'journalContent');
  clearError('moodError');
  document.getElementById('titleCount').textContent   = '0/120';
  document.getElementById('contentCount').textContent = '0 kata';
  editingId = null;
  document.getElementById('editJournalId').value = '';
  document.getElementById('saveBtnText').textContent  = 'Simpan Jurnal';
  if (clearDraftFlag) clearDraft();
}

function selectMood(mood) {
  document.querySelectorAll('.mood-btn').forEach(b => {
    b.classList.toggle('selected', b.dataset.mood === mood);
  });
  document.getElementById('journalMood').value = mood;
  clearError('moodError');
  scheduleDraftSave();
}

function selectWeather(weather) {
  document.querySelectorAll('.weather-btn').forEach(b => {
    b.classList.toggle('selected', b.dataset.weather === weather);
  });
  document.getElementById('journalWeather').value = weather;
  scheduleDraftSave();
}

/* ──── TAG INPUT ──── */
function handleTagInput(e) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    const val = e.target.value.trim().replace(',', '');
    if (val && !currentTags.includes(val) && currentTags.length < 10) {
      currentTags.push(sanitize(val));
      renderTags();
      e.target.value = '';
      scheduleDraftSave();
    }
  } else if (e.key === 'Backspace' && !e.target.value && currentTags.length > 0) {
    currentTags.pop();
    renderTags();
  }
}

function removeTag(tag) {
  currentTags = currentTags.filter(t => t !== tag);
  renderTags();
}

function renderTags() {
  const container = document.getElementById('tagsContainer');
  container.innerHTML = currentTags.map(t => `
    <span class="tag-item">
      ${escapeHtml(t)}
      <button type="button" class="tag-remove" onclick="removeTag('${escapeHtml(t)}')">✕</button>
    </span>
  `).join('');
}

/* ══════════════════════════════════════════════
   13. EXPORT
══════════════════════════════════════════════ */

function exportTXT() {
  if (journals.length === 0) {
    showToast('Belum ada jurnal untuk diekspor.', 'warning');
    return;
  }

  let text = '══════════════════════════════════════════\n';
  text    += '        MyJournal — Export TXT\n';
  text    += `        Diekspor pada: ${formatFullDate(new Date())}\n`;
  text    += '══════════════════════════════════════════\n\n';

  journals.forEach((j, i) => {
    const mood = MOODS[j.mood] || { emoji: '' };
    text += `────────────────────────────────────────\n`;
    text += `[${i + 1}] ${j.title}\n`;
    text += `Tanggal  : ${formatFullDate(new Date(j.createdAt))}\n`;
    text += `Mood     : ${mood.emoji} ${j.mood || '–'}\n`;
    text += `Cuaca    : ${j.weather || '–'}\n`;
    text += `Aktivitas: ${j.activity || '–'}\n`;
    text += `Tag      : ${(j.tags || []).join(', ') || '–'}\n\n`;
    text += `${j.content}\n\n`;
    if (j.target) text += `🎯 Target Besok: ${j.target}\n`;
    text += '\n';
  });

  text += '══════════════════════════════════════════\n';
  text += `Total: ${journals.length} jurnal\n`;

  downloadFile(`myjournal_export_${dateStamp()}.txt`, text, 'text/plain');
  showToast('Export TXT berhasil! 📄', 'success');
}

function exportJSON() {
  if (journals.length === 0) {
    showToast('Belum ada jurnal untuk diekspor.', 'warning');
    return;
  }

  const data = {
    exported_at: new Date().toISOString(),
    app: 'MyJournal',
    version: '1.0',
    total: journals.length,
    journals,
  };

  downloadFile(`myjournal_export_${dateStamp()}.json`, JSON.stringify(data, null, 2), 'application/json');
  showToast('Export JSON berhasil! 📦', 'success');
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType + ';charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ══════════════════════════════════════════════
   14. DARK MODE
══════════════════════════════════════════════ */

function toggleDarkMode() {
  const html     = document.documentElement;
  const isDark   = html.getAttribute('data-theme') === 'dark';
  const newTheme = isDark ? 'light' : 'dark';
  html.setAttribute('data-theme', newTheme);
  saveSettings({ darkMode: newTheme === 'dark' });

  // Re-draw chart if on mood page
  if (currentView === 'mood') {
    setTimeout(renderMoodChart, 100);
  }
}

/* ══════════════════════════════════════════════
   15. SIDEBAR (MOBILE)
══════════════════════════════════════════════ */

function toggleSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const overlay  = document.getElementById('sidebarOverlay');
  const isOpen   = sidebar.classList.contains('open');
  sidebar.classList.toggle('open', !isOpen);
  overlay.classList.toggle('open', !isOpen);
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('open');
}

/* ══════════════════════════════════════════════
   16. TOAST NOTIFICATIONS
══════════════════════════════════════════════ */

function showToast(message, type = 'success') {
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const container = document.getElementById('toastContainer');

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type] || '💬'}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastOut .3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

/* ══════════════════════════════════════════════
   17. QUOTE
══════════════════════════════════════════════ */

function loadRandomQuote() {
  const q   = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  const txt = document.getElementById('quoteText');
  const au  = document.getElementById('quoteAuthor');

  txt.style.opacity = '0';
  au.style.opacity  = '0';

  setTimeout(() => {
    txt.textContent = `"${q.text}"`;
    au.textContent  = `— ${q.author}`;
    txt.style.transition = 'opacity .4s';
    au.style.transition  = 'opacity .4s';
    txt.style.opacity = '1';
    au.style.opacity  = '1';
  }, 200);
}

/* ══════════════════════════════════════════════
   18. DATE & TIME HELPERS
══════════════════════════════════════════════ */

function initDateDisplay() {
  const now  = new Date();
  const hour = now.getHours();
  let greeting = 'Selamat malam';
  if (hour >= 5  && hour < 12) greeting = 'Selamat pagi';
  else if (hour >= 12 && hour < 15) greeting = 'Selamat siang';
  else if (hour >= 15 && hour < 19) greeting = 'Selamat sore';

  document.getElementById('greetingText').textContent = `${greeting}, selamat datang kembali! 👋`;
  document.getElementById('todayDate').textContent    = formatFullDate(now);
  document.getElementById('writeDateDisplay').textContent = formatFullDate(now);
}

function formatFullDate(date) {
  const days   = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  const months = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  return `${days[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function formatShortDate(date) {
  const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function formatTime(date) {
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function dateStamp() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
}

/* ══════════════════════════════════════════════
   19. STATISTICS HELPERS
══════════════════════════════════════════════ */

function getThisWeekCount() {
  const now   = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay());
  start.setHours(0,0,0,0);
  return journals.filter(j => new Date(j.createdAt) >= start).length;
}

function getActiveStreak() {
  if (journals.length === 0) return 0;
  const dates = [...new Set(journals.map(j => j.createdAt.substring(0, 10)))].sort().reverse();
  let streak  = 0;
  let current = new Date();
  current.setHours(0,0,0,0);

  for (const d of dates) {
    const jDate = new Date(d);
    const diff  = Math.round((current - jDate) / 86400000);
    if (diff === 0 || diff === 1) {
      streak++;
      current = jDate;
    } else { break; }
  }
  return streak;
}

function getDominantMood() {
  if (journals.length === 0) return null;
  const counts = getMoodCounts();
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}

function getMoodCounts() {
  const counts = {};
  Object.keys(MOODS).forEach(m => counts[m] = 0);
  journals.forEach(j => { if (j.mood && counts[j.mood] !== undefined) counts[j.mood]++; });
  return counts;
}

/* ══════════════════════════════════════════════
   20. SECURITY & UTILITY
══════════════════════════════════════════════ */

function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/`/g, '&#x60;')
    .replace(/\//g, '&#x2F;');
}

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  const map = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' };
  return str.replace(/[&<>"']/g, m => map[m]);
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

function getWeatherEmoji(weather) {
  const map = { Cerah:'☀️', Berawan:'⛅', Hujan:'🌧️', Badai:'⛈️', Dingin:'❄️', Berangin:'🌬️' };
  return map[weather] || '🌤️';
}
