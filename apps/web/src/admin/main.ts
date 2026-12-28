import { apiRequest } from '../shared/api';
import { getToken, setToken } from '../shared/storage';
import type {
  Genre,
  HeroBanner,
  PublicUser,
  SeriesSummary,
  SubtitleTrack,
  VideoSource,
} from '../shared/types';
import { DAY_NAME_MAP, esc, formatEpNum, formatViews, showToast, statusLabel, typeLabel } from '../shared/utils';

type AdminSection = 'dashboard' | 'series' | 'episodes' | 'schedule' | 'genres' | 'banners' | 'users';

interface AdminEpisode {
  id: number;
  seriesId: number;
  episodeNumber: number;
  title: string;
  synopsis: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number;
  releaseDate: string;
  viewsCount: number;
  sources: VideoSource[];
  subtitles: SubtitleTrack[];
}

interface AdminUser extends PublicUser {
  bookmarkCount: number;
  historyCount: number;
}

const root = document.getElementById('admin-root')!;
const modalEl = document.getElementById('admin-modal') as HTMLDialogElement;

let currentUser: PublicUser | null = null;
let activeSection: AdminSection = 'dashboard';
let selectedEpisodeSeriesId: number | null = null;

function openModal(title: string, bodyHtml: string, footerHtml: string): void {
  modalEl.innerHTML = `
    <div class="modal-header">
      <h2 class="modal-title">${esc(title)}</h2>
      <button type="button" class="icon-btn" id="modal-close-x" aria-label="Tutup">✕</button>
    </div>
    <div class="modal-body">${bodyHtml}</div>
    <div class="modal-footer">${footerHtml}</div>
  `;
  modalEl.querySelector('#modal-close-x')?.addEventListener('click', () => modalEl.close());
  modalEl.showModal();
}

async function uploadFileInput(file: File, folder: string): Promise<string> {
  const form = new FormData();
  form.append('folder', folder);
  form.append('file', file, file.name);
  const res = await apiRequest<{ url: string }>('/api/admin/upload', {
    method: 'POST',
    body: form,
  });
  return res.url;
}

function renderLogin(): void {
  root.innerHTML = `
    <div class="container" style="padding-top:64px">
      <div class="auth-wrap">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
          <img src="/assets/icon.svg" alt="DongStream" style="width:36px;height:36px;border-radius:10px" />
          <div>
            <h1 style="margin:0;font-size:1.35rem;font-weight:800">DongStream Admin CMS</h1>
            <p style="margin:0;color:var(--text-muted);font-size:0.84rem">Panel Manajemen Konten, Episode, Subtitle &amp; Jadwal</p>
          </div>
        </div>
        <form id="admin-login-form">
          <div class="field">
            <label for="al-email">Email / Username Admin</label>
            <input class="input" id="al-email" required placeholder="admin@dongstream.id" />
          </div>
          <div class="field">
            <label for="al-pass">Kata Sandi</label>
            <input class="input" id="al-pass" type="password" required placeholder="••••••••" />
          </div>
          <button class="btn btn-primary" type="submit" style="width:100%" id="al-btn">Masuk ke Panel Admin</button>
        </form>
        <div class="demo-box">
          <strong style="color:var(--text-primary)">Kredensial Demo Admin:</strong>
          <span><code>admin@dongstream.id</code> / <code>Admin123!</code></span>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-secondary btn-sm" id="al-fill">Isi Otomatis Demo Admin</button>
            <a href="/" class="btn btn-ghost btn-sm">Kembali ke Web App</a>
          </div>
        </div>
      </div>
    </div>
  `;

  root.querySelector('#al-fill')?.addEventListener('click', () => {
    (root.querySelector('#al-email') as HTMLInputElement).value = 'admin@dongstream.id';
    (root.querySelector('#al-pass') as HTMLInputElement).value = 'Admin123!';
  });

  root.querySelector('#admin-login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = root.querySelector('#al-btn') as HTMLButtonElement;
    btn.disabled = true;
    try {
      const identifier = (root.querySelector('#al-email') as HTMLInputElement).value.trim();
      const password = (root.querySelector('#al-pass') as HTMLInputElement).value;
      const res = await apiRequest<{ token: string; user: PublicUser }>('/api/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      if (res.user.role !== 'admin') {
        throw new Error('Akun ini bukan administrator. Gunakan akun admin.');
      }
      setToken(res.token);
      currentUser = res.user;
      showToast('Berhasil masuk ke Admin CMS.', 'success');
      renderLayout();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Login gagal.', 'error');
      btn.disabled = false;
    }
  });
}

function renderLayout(): void {
  const navItems: Array<{ key: AdminSection; label: string }> = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'series', label: 'Kelola Serial' },
    { key: 'episodes', label: 'Episode, Video & Sub' },
    { key: 'schedule', label: 'Jadwal Rilis' },
    { key: 'genres', label: 'Genre' },
    { key: 'banners', label: 'Banner Hero' },
    { key: 'users', label: 'Pengguna' },
  ];

  root.innerHTML = `
    <div class="admin-shell">
      <div class="admin-backdrop" id="admin-backdrop"></div>
      <aside class="admin-sidebar" id="admin-sidebar">
        <a href="/" class="brand" style="padding:4px 8px 14px;border-bottom:1px solid var(--border-subtle);margin-bottom:8px">
          <img class="brand-mark" src="/assets/icon.svg" alt="DongStream" />
          <span>Dong<span class="brand-accent">CMS</span></span>
        </a>
        ${navItems
          .map(
            (n) =>
              `<button class="admin-nav-btn ${activeSection === n.key ? 'active' : ''}" data-sec="${n.key}">${esc(n.label)}</button>`
          )
          .join('')}
        <div style="flex:1"></div>
        <a href="/" class="admin-nav-btn" style="color:var(--gold)">← Lihat Web Streaming</a>
        <button class="admin-nav-btn" id="admin-logout-btn" style="color:#ff8a80">Keluar Admin</button>
      </aside>

      <div class="admin-main">
        <header class="admin-topbar">
          <div style="display:flex;align-items:center;gap:10px">
            <button class="icon-btn admin-menu-btn" id="admin-menu-btn" aria-label="Buka menu">☰</button>
            <strong style="font-size:1rem">${esc(navItems.find((n) => n.key === activeSection)?.label ?? 'Dashboard')}</strong>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="badge badge-movie">ADMIN</span>
            <span style="font-size:0.86rem;color:var(--text-secondary)">${esc(currentUser?.displayName ?? '')}</span>
          </div>
        </header>
        <main class="admin-content" id="admin-view"></main>
      </div>
    </div>
  `;

  const sidebar = root.querySelector('#admin-sidebar')!;
  const backdrop = root.querySelector('#admin-backdrop')!;
  root.querySelector('#admin-menu-btn')?.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    backdrop.classList.toggle('open');
  });
  backdrop.addEventListener('click', () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('open');
  });

  root.querySelectorAll<HTMLButtonElement>('[data-sec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSection = btn.dataset.sec as AdminSection;
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
      renderLayout();
    });
  });

  root.querySelector('#admin-logout-btn')?.addEventListener('click', () => {
    setToken(null);
    currentUser = null;
    renderLogin();
  });

  const view = root.querySelector('#admin-view') as HTMLElement;
  void loadSection(view);
}

async function loadSection(view: HTMLElement): Promise<void> {
  view.innerHTML = `<div class="spinner-center"><div class="spinner"></div></div>`;
  try {
    if (activeSection === 'dashboard') await renderDashboard(view);
    else if (activeSection === 'series') await renderSeriesManager(view);
    else if (activeSection === 'episodes') await renderEpisodesManager(view);
    else if (activeSection === 'schedule') await renderScheduleManager(view);
    else if (activeSection === 'genres') await renderGenresManager(view);
    else if (activeSection === 'banners') await renderBannersManager(view);
    else if (activeSection === 'users') await renderUsersManager(view);
  } catch (err) {
    view.innerHTML = `<div class="empty-state"><h3>Gagal memuat data</h3><p>${esc(err instanceof Error ? err.message : 'Error')}</p></div>`;
  }
}

async function renderDashboard(view: HTMLElement): Promise<void> {
  const data = await apiRequest<{
    kpis: {
      seriesCount: number;
      ongoingCount: number;
      episodeCount: number;
      sourceCount: number;
      subtitleCount: number;
      userCount: number;
      totalViews: number;
    };
    topSeries: SeriesSummary[];
    recentEpisodes: Array<{
      id: number;
      episodeNumber: number;
      title: string;
      releaseDate: string;
      viewsCount: number;
      seriesTitle: string;
      seriesType: string;
    }>;
  }>('/api/admin/stats');

  view.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Total Serial</div><div class="kpi-value">${data.kpis.seriesCount}</div><div class="card-sub">${data.kpis.ongoingCount} ongoing</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Episode</div><div class="kpi-value">${data.kpis.episodeCount}</div><div class="card-sub">${data.kpis.subtitleCount} trek subtitle</div></div>
      <div class="kpi-card"><div class="kpi-label">Sumber Video</div><div class="kpi-value">${data.kpis.sourceCount}</div><div class="card-sub">Multi-server HD &amp; HLS</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Pengguna</div><div class="kpi-value">${data.kpis.userCount}</div><div class="card-sub">Akun terdaftar</div></div>
      <div class="kpi-card"><div class="kpi-label">Total Penayangan</div><div class="kpi-value kpi-accent">${formatViews(data.kpis.totalViews)}</div><div class="card-sub">Seluruh katalog</div></div>
    </div>

    <div class="panel-card">
      <div class="panel-head">
        <h2 class="panel-title">Serial Terpopuler</h2>
        <button class="btn btn-primary btn-sm" id="dash-add-series">+ Tambah Serial</button>
      </div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Poster</th><th>Judul</th><th>Tipe</th><th>Status</th><th>Ep</th><th>Rating</th><th>Tayangan</th></tr></thead>
          <tbody>
            ${data.topSeries
              .map(
                (s) => `
                <tr>
                  <td><img class="thumb-sm" src="${esc(s.posterUrl)}" alt="" /></td>
                  <td><strong>${esc(s.title)}</strong><div class="card-sub">${esc(s.studio)}</div></td>
                  <td><span class="badge badge-${s.type}">${esc(typeLabel(s.type))}</span></td>
                  <td><span class="badge badge-${s.status}">${esc(statusLabel(s.status))}</span></td>
                  <td>${s.totalEpisodes}</td>
                  <td>★ ${s.rating.toFixed(1)}</td>
                  <td>${formatViews(s.viewsCount)}</td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-head"><h2 class="panel-title">Episode Terbaru Ditambahkan</h2></div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Serial</th><th>Episode</th><th>Judul Episode</th><th>Tanggal Rilis</th><th>Views</th><th></th></tr></thead>
          <tbody>
            ${data.recentEpisodes
              .map(
                (e) => `
                <tr>
                  <td><strong>${esc(e.seriesTitle)}</strong></td>
                  <td>Ep ${formatEpNum(e.episodeNumber)}</td>
                  <td>${esc(e.title)}</td>
                  <td>${esc(e.releaseDate)}</td>
                  <td>${formatViews(e.viewsCount)}</td>
                  <td><a class="btn btn-ghost btn-sm" href="/watch/${e.id}" target="_blank">Putar ↗</a></td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  view.querySelector('#dash-add-series')?.addEventListener('click', () => {
    activeSection = 'series';
    renderLayout();
  });
}

async function renderSeriesManager(view: HTMLElement): Promise<void> {
  const [seriesRes, genresRes] = await Promise.all([
    apiRequest<{ items: SeriesSummary[] }>('/api/admin/series'),
    apiRequest<{ items: Genre[] }>('/api/admin/genres'),
  ]);
  let search = '';

  const openSeriesForm = (existing?: SeriesSummary) => {
    const selectedGenreIds = new Set(existing?.genres.map((g) => g.id) ?? []);
    openModal(
      existing ? `Edit Serial: ${existing.title}` : 'Tambah Serial Baru',
      `
      <form id="sf">
        <div class="form-grid-2">
          <div class="field"><label>Judul Serial *</label><input class="input" id="sf-title" required value="${esc(existing?.title ?? '')}" /></div>
          <div class="field"><label>Judul Alternatif</label><input class="input" id="sf-alt" value="${esc(existing?.altTitle ?? '')}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label>Slug URL</label><input class="input" id="sf-slug" placeholder="otomatis-dari-judul" value="${esc(existing?.slug ?? '')}" /></div>
          <div class="field"><label>Studio</label><input class="input" id="sf-studio" value="${esc(existing?.studio ?? 'DongStream Studio')}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="field">
            <label>Tipe</label>
            <select class="select" id="sf-type">
              <option value="donghua" ${existing?.type === 'donghua' ? 'selected' : ''}>Donghua</option>
              <option value="anime" ${existing?.type === 'anime' ? 'selected' : ''}>Anime</option>
              <option value="movie" ${existing?.type === 'movie' ? 'selected' : ''}>Movie</option>
            </select>
          </div>
          <div class="field">
            <label>Status</label>
            <select class="select" id="sf-status">
              <option value="ongoing" ${existing?.status === 'ongoing' ? 'selected' : ''}>Ongoing</option>
              <option value="completed" ${existing?.status === 'completed' ? 'selected' : ''}>Tamat</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label>Tahun Rilis</label><input class="input" id="sf-year" type="number" value="${existing?.releaseYear ?? 2026}" /></div>
          <div class="field"><label>Rating (0–10)</label><input class="input" id="sf-rating" type="number" step="0.1" min="0" max="10" value="${existing?.rating ?? 8.5}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="field">
            <label>Hari Jadwal Rilis</label>
            <select class="select" id="sf-day">
              <option value="">Tidak dijadwalkan</option>
              ${Object.entries(DAY_NAME_MAP)
                .map(
                  ([n, label]) =>
                    `<option value="${n}" ${existing?.scheduleDay === Number(n) ? 'selected' : ''}>${label}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="field"><label>Jam Tayang (WIB)</label><input class="input" id="sf-time" placeholder="19:00 WIB" value="${esc(existing?.scheduleTime ?? '')}" /></div>
        </div>
        <div class="field">
          <label>Poster URL (atau Upload File)</label>
          <div class="upload-row">
            <input class="input" id="sf-poster" value="${esc(existing?.posterUrl ?? '/assets/posters/poster_nine_heavens.jpg')}" />
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload<input type="file" accept="image/*" id="sf-poster-file" hidden /></label>
          </div>
        </div>
        <div class="field">
          <label>Banner 16:9 URL (atau Upload File)</label>
          <div class="upload-row">
            <input class="input" id="sf-banner" value="${esc(existing?.bannerUrl ?? '')}" />
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload<input type="file" accept="image/*" id="sf-banner-file" hidden /></label>
          </div>
        </div>
        <div class="field">
          <label>Sinopsis</label>
          <textarea class="textarea" id="sf-synopsis">${esc(existing?.synopsis ?? '')}</textarea>
        </div>
        <div class="field">
          <label>Genre</label>
          <div class="genre-check-grid">
            ${genresRes.items
              .map(
                (g) => `
                <label class="genre-check">
                  <input type="checkbox" class="sf-genre" value="${g.id}" ${selectedGenreIds.has(g.id) ? 'checked' : ''} />
                  <span>${esc(g.name)}</span>
                </label>
              `
              )
              .join('')}
          </div>
        </div>
      </form>
      `,
      `
      <button type="button" class="btn btn-ghost btn-sm" id="sf-cancel">Batal</button>
      <button type="button" class="btn btn-primary btn-sm" id="sf-save">${existing ? 'Simpan Perubahan' : 'Buat Serial'}</button>
      `
    );

    modalEl.querySelector('#sf-cancel')?.addEventListener('click', () => modalEl.close());
    modalEl.querySelector('#sf-poster-file')?.addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      try {
        const url = await uploadFileInput(f, 'posters');
        (modalEl.querySelector('#sf-poster') as HTMLInputElement).value = url;
        showToast('Poster berhasil diupload.', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upload gagal.', 'error');
      }
    });
    modalEl.querySelector('#sf-banner-file')?.addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      try {
        const url = await uploadFileInput(f, 'banners');
        (modalEl.querySelector('#sf-banner') as HTMLInputElement).value = url;
        showToast('Banner berhasil diupload.', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upload gagal.', 'error');
      }
    });

    modalEl.querySelector('#sf-save')?.addEventListener('click', async () => {
      const dayVal = (modalEl.querySelector('#sf-day') as HTMLSelectElement).value;
      const genreIds = Array.from(modalEl.querySelectorAll<HTMLInputElement>('.sf-genre:checked')).map((c) => Number(c.value));
      const payload = {
        title: (modalEl.querySelector('#sf-title') as HTMLInputElement).value.trim(),
        altTitle: (modalEl.querySelector('#sf-alt') as HTMLInputElement).value.trim() || null,
        slug: (modalEl.querySelector('#sf-slug') as HTMLInputElement).value.trim() || undefined,
        studio: (modalEl.querySelector('#sf-studio') as HTMLInputElement).value.trim(),
        type: (modalEl.querySelector('#sf-type') as HTMLSelectElement).value,
        status: (modalEl.querySelector('#sf-status') as HTMLSelectElement).value,
        releaseYear: Number((modalEl.querySelector('#sf-year') as HTMLInputElement).value),
        rating: Number((modalEl.querySelector('#sf-rating') as HTMLInputElement).value),
        scheduleDay: dayVal ? Number(dayVal) : null,
        scheduleTime: (modalEl.querySelector('#sf-time') as HTMLInputElement).value.trim() || null,
        posterUrl: (modalEl.querySelector('#sf-poster') as HTMLInputElement).value.trim(),
        bannerUrl: (modalEl.querySelector('#sf-banner') as HTMLInputElement).value.trim() || null,
        synopsis: (modalEl.querySelector('#sf-synopsis') as HTMLTextAreaElement).value.trim(),
        genreIds,
      };
      try {
        if (existing) {
          await apiRequest(`/api/admin/series/${existing.id}`, { method: 'PUT', body: payload });
          showToast('Serial diperbarui.', 'success');
        } else {
          await apiRequest('/api/admin/series', { method: 'POST', body: payload });
          showToast('Serial baru ditambahkan.', 'success');
        }
        modalEl.close();
        await renderSeriesManager(view);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal menyimpan serial.', 'error');
      }
    });
  };

  const paint = () => {
    const filtered = seriesRes.items.filter(
      (s) =>
        !search ||
        s.title.toLowerCase().includes(search.toLowerCase()) ||
        s.studio.toLowerCase().includes(search.toLowerCase())
    );
    view.innerHTML = `
      <div class="panel-card">
        <div class="panel-head">
          <h2 class="panel-title">Daftar Serial (${filtered.length})</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input class="input" id="sm-search" style="height:36px;width:220px" placeholder="Cari serial..." value="${esc(search)}" />
            <button class="btn btn-primary btn-sm" id="sm-add">+ Tambah Serial</button>
          </div>
        </div>
        <div class="table-scroll">
          <table class="ds-table">
            <thead><tr><th>Poster</th><th>Judul</th><th>Tipe / Status</th><th>Jadwal</th><th>Ep</th><th>Rating</th><th>Aksi</th></tr></thead>
            <tbody>
              ${filtered
                .map(
                  (s) => `
                  <tr>
                    <td><img class="thumb-sm" src="${esc(s.posterUrl)}" alt="" /></td>
                    <td><strong>${esc(s.title)}</strong><div class="card-sub">${esc(s.studio)} • ${s.releaseYear}</div></td>
                    <td><div class="badge-row"><span class="badge badge-${s.type}">${esc(typeLabel(s.type))}</span><span class="badge badge-${s.status}">${esc(statusLabel(s.status))}</span></div></td>
                    <td>${s.scheduleDay ? `${DAY_NAME_MAP[s.scheduleDay]}<div class="card-sub">${esc(s.scheduleTime ?? '')}</div>` : '—'}</td>
                    <td>${s.totalEpisodes}</td>
                    <td>★ ${s.rating.toFixed(1)}</td>
                    <td>
                      <div style="display:flex;gap:6px">
                        <button class="btn btn-secondary btn-sm" data-ep="${s.id}">Episode</button>
                        <button class="btn btn-ghost btn-sm" data-edit="${s.id}">Edit</button>
                        <button class="btn btn-danger btn-sm" data-del="${s.id}">Hapus</button>
                      </div>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const si = view.querySelector('#sm-search') as HTMLInputElement;
    si.addEventListener('input', () => {
      search = si.value;
      paint();
    });
    view.querySelector('#sm-add')?.addEventListener('click', () => openSeriesForm());
    view.querySelectorAll<HTMLButtonElement>('[data-edit]').forEach((b) => {
      b.addEventListener('click', () => {
        const s = seriesRes.items.find((x) => x.id === Number(b.dataset.edit));
        if (s) openSeriesForm(s);
      });
    });
    view.querySelectorAll<HTMLButtonElement>('[data-ep]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedEpisodeSeriesId = Number(b.dataset.ep);
        activeSection = 'episodes';
        renderLayout();
      });
    });
    view.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = Number(b.dataset.del);
        const s = seriesRes.items.find((x) => x.id === id);
        if (!window.confirm(`Hapus serial "${s?.title}" beserta seluruh episodenya?`)) return;
        await apiRequest(`/api/admin/series/${id}`, { method: 'DELETE' });
        showToast('Serial berhasil dihapus.', 'success');
        await renderSeriesManager(view);
      });
    });
  };

  paint();
}

async function renderEpisodesManager(view: HTMLElement): Promise<void> {
  const seriesRes = await apiRequest<{ items: SeriesSummary[] }>('/api/admin/series');
  if (seriesRes.items.length === 0) {
    view.innerHTML = `<div class="empty-state"><h3>Belum ada serial</h3><p>Tambahkan serial terlebih dahulu sebelum membuat episode.</p></div>`;
    return;
  }
  if (!selectedEpisodeSeriesId || !seriesRes.items.some((s) => s.id === selectedEpisodeSeriesId)) {
    selectedEpisodeSeriesId = seriesRes.items[0]!.id;
  }

  const epRes = await apiRequest<{ items: AdminEpisode[] }>(
    `/api/admin/series/${selectedEpisodeSeriesId}/episodes`
  );
  const currentSeries = seriesRes.items.find((s) => s.id === selectedEpisodeSeriesId)!;

  view.innerHTML = `
    <div class="panel-card">
      <div class="panel-head">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <h2 class="panel-title">Kelola Episode:</h2>
          <select class="select" id="ep-series-select" style="width:280px;height:38px">
            ${seriesRes.items
              .map(
                (s) =>
                  `<option value="${s.id}" ${s.id === selectedEpisodeSeriesId ? 'selected' : ''}>${esc(s.title)} (${s.totalEpisodes} ep)</option>`
              )
              .join('')}
          </select>
        </div>
        <button class="btn btn-primary btn-sm" id="add-ep-btn">+ Tambah Episode</button>
      </div>

      ${
        epRes.items.length === 0
          ? `<div class="empty-state"><h3>Belum ada episode untuk ${esc(currentSeries.title)}</h3></div>`
          : epRes.items
              .map(
                (ep) => `
                <div class="sub-card">
                  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center;margin-bottom:10px">
                    <div>
                      <strong>Episode ${formatEpNum(ep.episodeNumber)} — ${esc(ep.title)}</strong>
                      <div class="card-sub">Rilis: ${esc(ep.releaseDate)} • Durasi: ${ep.durationSeconds} dtk • Views: ${formatViews(ep.viewsCount)}</div>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap">
                      <a class="btn btn-ghost btn-sm" href="/watch/${ep.id}" target="_blank">Preview ↗</a>
                      <button class="btn btn-secondary btn-sm" data-addsrc="${ep.id}">+ Video Source</button>
                      <button class="btn btn-secondary btn-sm" data-addsub="${ep.id}">+ Subtitle</button>
                      <button class="btn btn-danger btn-sm" data-delep="${ep.id}">Hapus</button>
                    </div>
                  </div>

                  <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px">Sumber Video (${ep.sources.length}):</div>
                  <div class="badge-row" style="margin-bottom:10px">
                    ${
                      ep.sources.length > 0
                        ? ep.sources
                            .map(
                              (src) => `
                              <span class="badge badge-hd" style="text-transform:none">
                                ${esc(src.serverName)} • ${esc(src.quality.toUpperCase())} (${esc(src.format)})
                                <button data-delsrc="${src.id}" style="background:none;border:0;color:#ff8a80;padding:0 0 0 6px;font-weight:800" title="Hapus sumber">×</button>
                              </span>
                            `
                            )
                            .join('')
                        : `<span class="card-sub">Belum ada sumber video.</span>`
                    }
                  </div>

                  <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px">Subtitle (${ep.subtitles.length}):</div>
                  <div class="badge-row">
                    ${
                      ep.subtitles.length > 0
                        ? ep.subtitles
                            .map(
                              (sub) => `
                              <span class="badge badge-ongoing" style="text-transform:none">
                                ${esc(sub.label)} (${esc(sub.language)})
                                <button data-delsub="${sub.id}" style="background:none;border:0;color:#ff8a80;padding:0 0 0 6px;font-weight:800" title="Hapus subtitle">×</button>
                              </span>
                            `
                            )
                            .join('')
                        : `<span class="card-sub">Belum ada subtitle.</span>`
                    }
                  </div>
                </div>
              `
              )
              .join('')
      }
    </div>
  `;

  view.querySelector('#ep-series-select')?.addEventListener('change', (e) => {
    selectedEpisodeSeriesId = Number((e.target as HTMLSelectElement).value);
    void renderEpisodesManager(view);
  });

  view.querySelector('#add-ep-btn')?.addEventListener('click', () => {
    const nextNum = (epRes.items.at(-1)?.episodeNumber ?? 0) + 1;
    openModal(
      `Tambah Episode Baru — ${currentSeries.title}`,
      `
      <div class="form-grid-2">
        <div class="field"><label>Nomor Episode *</label><input class="input" id="ep-num" type="number" step="0.5" value="${nextNum}" /></div>
        <div class="field"><label>Durasi (detik)</label><input class="input" id="ep-dur" type="number" value="12" /></div>
      </div>
      <div class="field"><label>Judul Episode *</label><input class="input" id="ep-title" value="Episode ${nextNum}" /></div>
      <div class="field"><label>Tanggal Rilis</label><input class="input" id="ep-date" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
      <div class="field"><label>Sinopsis Singkat</label><textarea class="textarea" id="ep-syn"></textarea></div>
      `,
      `
      <button type="button" class="btn btn-ghost btn-sm" id="m-cancel">Batal</button>
      <button type="button" class="btn btn-primary btn-sm" id="m-save">Simpan Episode</button>
      `
    );
    modalEl.querySelector('#m-cancel')?.addEventListener('click', () => modalEl.close());
    modalEl.querySelector('#m-save')?.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/admin/series/${selectedEpisodeSeriesId}/episodes`, {
          method: 'POST',
          body: {
            episodeNumber: Number((modalEl.querySelector('#ep-num') as HTMLInputElement).value),
            durationSeconds: Number((modalEl.querySelector('#ep-dur') as HTMLInputElement).value),
            title: (modalEl.querySelector('#ep-title') as HTMLInputElement).value.trim(),
            releaseDate: (modalEl.querySelector('#ep-date') as HTMLInputElement).value,
            synopsis: (modalEl.querySelector('#ep-syn') as HTMLTextAreaElement).value.trim(),
          },
        });
        modalEl.close();
        showToast('Episode ditambahkan.', 'success');
        await renderEpisodesManager(view);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal membuat episode.', 'error');
      }
    });
  });

  view.querySelectorAll<HTMLButtonElement>('[data-delep]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!window.confirm('Hapus episode ini beserta video & subtitle-nya?')) return;
      await apiRequest(`/api/admin/episodes/${b.dataset.delep}`, { method: 'DELETE' });
      showToast('Episode dihapus.', 'success');
      await renderEpisodesManager(view);
    });
  });

  view.querySelectorAll<HTMLButtonElement>('[data-addsrc]').forEach((b) => {
    b.addEventListener('click', () => {
      const epId = Number(b.dataset.addsrc);
      openModal(
        'Tambah Sumber Video (MP4 / HLS)',
        `
        <div class="field"><label>Nama Server</label><input class="input" id="vs-srv" value="Server ID-1 (Fast CDN)" /></div>
        <div class="form-grid-2">
          <div class="field">
            <label>Resolusi</label>
            <select class="select" id="vs-qual">
              <option value="360p">360p</option>
              <option value="480p">480p</option>
              <option value="720p" selected>720p HD</option>
              <option value="1080p">1080p Full HD</option>
              <option value="1440p">1440p 2K</option>
              <option value="4k">4K UHD</option>
              <option value="auto">Auto (HLS)</option>
            </select>
          </div>
          <div class="field">
            <label>Format</label>
            <select class="select" id="vs-fmt">
              <option value="mp4">MP4</option>
              <option value="hls">HLS (.m3u8)</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>URL Video atau Upload File MP4</label>
          <div class="upload-row">
            <input class="input" id="vs-url" value="/api/media/demo_donghua_720p.mp4" />
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload MP4<input type="file" accept="video/mp4,.m3u8" id="vs-file" hidden /></label>
          </div>
          <p class="card-sub" style="margin:6px 0 0">Hanya mendukung stream langsung (<code>.mp4</code> / <code>.m3u8</code>) atau Upload MP4. Link iframe/embed pihak ketiga otomatis ditolak agar video selalu diputar langsung di dalam Web &amp; APK.</p>
        </div>
        <label class="genre-check"><input type="checkbox" id="vs-def" /><span>Jadikan sumber default</span></label>
        `,
        `
        <button type="button" class="btn btn-ghost btn-sm" id="m-cancel">Batal</button>
        <button type="button" class="btn btn-primary btn-sm" id="m-save">Simpan Sumber</button>
        `
      );
      modalEl.querySelector('#m-cancel')?.addEventListener('click', () => modalEl.close());
      modalEl.querySelector('#vs-file')?.addEventListener('change', async (e) => {
        const f = (e.target as HTMLInputElement).files?.[0];
        if (!f) return;
        try {
          const url = await uploadFileInput(f, 'videos');
          (modalEl.querySelector('#vs-url') as HTMLInputElement).value = url;
          showToast('Video berhasil diupload.', 'success');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Upload gagal.', 'error');
        }
      });
      modalEl.querySelector('#m-save')?.addEventListener('click', async () => {
        try {
          await apiRequest(`/api/admin/episodes/${epId}/sources`, {
            method: 'POST',
            body: {
              serverName: (modalEl.querySelector('#vs-srv') as HTMLInputElement).value.trim(),
              quality: (modalEl.querySelector('#vs-qual') as HTMLSelectElement).value,
              format: (modalEl.querySelector('#vs-fmt') as HTMLSelectElement).value,
              url: (modalEl.querySelector('#vs-url') as HTMLInputElement).value.trim(),
              isDefault: (modalEl.querySelector('#vs-def') as HTMLInputElement).checked,
            },
          });
          modalEl.close();
          showToast('Sumber video ditambahkan.', 'success');
          await renderEpisodesManager(view);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Gagal menambah sumber video.', 'error');
        }
      });
    });
  });

  view.querySelectorAll<HTMLButtonElement>('[data-delsrc]').forEach((b) => {
    b.addEventListener('click', async () => {
      await apiRequest(`/api/admin/sources/${b.dataset.delsrc}`, { method: 'DELETE' });
      showToast('Sumber video dihapus.', 'success');
      await renderEpisodesManager(view);
    });
  });

  view.querySelectorAll<HTMLButtonElement>('[data-addsub]').forEach((b) => {
    b.addEventListener('click', () => {
      const epId = Number(b.dataset.addsub);
      openModal(
        'Tambah Subtitle (.VTT atau .SRT otomatis dikonversi)',
        `
        <div class="form-grid-2">
          <div class="field"><label>Kode Bahasa</label><input class="input" id="sb-lang" value="id" /></div>
          <div class="field"><label>Label Tampilan</label><input class="input" id="sb-label" value="Indonesia (Sub Indo)" /></div>
        </div>
        <div class="field">
          <label>URL File Subtitle (opsional jika upload/paste)</label>
          <div class="upload-row">
            <input class="input" id="sb-url" placeholder="/api/media/subs/demo_donghua_id.vtt" />
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload .VTT/.SRT<input type="file" accept=".vtt,.srt,text/vtt" id="sb-file" hidden /></label>
          </div>
        </div>
        <div class="field">
          <label>Atau Tempel Teks VTT / SRT Langsung (SRT otomatis jadi WebVTT)</label>
          <textarea class="textarea" id="sb-content" placeholder="1&#10;00:00:01,000 --> 00:00:04,000&#10;Halo dari subtitle SRT!"></textarea>
        </div>
        <label class="genre-check"><input type="checkbox" id="sb-def" checked /><span>Jadikan subtitle default</span></label>
        `,
        `
        <button type="button" class="btn btn-ghost btn-sm" id="m-cancel">Batal</button>
        <button type="button" class="btn btn-primary btn-sm" id="m-save">Simpan Subtitle</button>
        `
      );
      modalEl.querySelector('#m-cancel')?.addEventListener('click', () => modalEl.close());
      modalEl.querySelector('#sb-file')?.addEventListener('change', async (e) => {
        const f = (e.target as HTMLInputElement).files?.[0];
        if (!f) return;
        try {
          const url = await uploadFileInput(f, 'subs');
          (modalEl.querySelector('#sb-url') as HTMLInputElement).value = url;
          showToast('Subtitle diupload (SRT otomatis dikonversi ke VTT).', 'success');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Upload gagal.', 'error');
        }
      });
      modalEl.querySelector('#m-save')?.addEventListener('click', async () => {
        try {
          const content = (modalEl.querySelector('#sb-content') as HTMLTextAreaElement).value.trim();
          await apiRequest(`/api/admin/episodes/${epId}/subtitles`, {
            method: 'POST',
            body: {
              language: (modalEl.querySelector('#sb-lang') as HTMLInputElement).value.trim(),
              label: (modalEl.querySelector('#sb-label') as HTMLInputElement).value.trim(),
              url: (modalEl.querySelector('#sb-url') as HTMLInputElement).value.trim() || undefined,
              content: content || undefined,
              filename: content.includes('-->') && content.includes(',') ? `sub-${epId}.srt` : `sub-${epId}.vtt`,
              isDefault: (modalEl.querySelector('#sb-def') as HTMLInputElement).checked,
            },
          });
          modalEl.close();
          showToast('Subtitle berhasil ditambahkan.', 'success');
          await renderEpisodesManager(view);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Gagal menambah subtitle.', 'error');
        }
      });
    });
  });

  view.querySelectorAll<HTMLButtonElement>('[data-delsub]').forEach((b) => {
    b.addEventListener('click', async () => {
      await apiRequest(`/api/admin/subtitles/${b.dataset.delsub}`, { method: 'DELETE' });
      showToast('Subtitle dihapus.', 'success');
      await renderEpisodesManager(view);
    });
  });
}

async function renderScheduleManager(view: HTMLElement): Promise<void> {
  const res = await apiRequest<{ items: SeriesSummary[] }>('/api/admin/schedule');
  view.innerHTML = `
    <div class="panel-card">
      <div class="panel-head"><h2 class="panel-title">Atur Jadwal Rilis Mingguan (WIB)</h2></div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Serial</th><th>Status</th><th>Hari Rilis</th><th>Jam (WIB)</th><th>Aksi</th></tr></thead>
          <tbody>
            ${res.items
              .map(
                (s) => `
                <tr data-sched-row="${s.id}">
                  <td><strong>${esc(s.title)}</strong><div class="card-sub">${esc(typeLabel(s.type))}</div></td>
                  <td>
                    <select class="select" data-st style="height:34px;min-width:120px">
                      <option value="ongoing" ${s.status === 'ongoing' ? 'selected' : ''}>Ongoing</option>
                      <option value="completed" ${s.status === 'completed' ? 'selected' : ''}>Tamat</option>
                    </select>
                  </td>
                  <td>
                    <select class="select" data-day style="height:34px;min-width:130px">
                      <option value="">—</option>
                      ${Object.entries(DAY_NAME_MAP)
                        .map(
                          ([num, name]) =>
                            `<option value="${num}" ${s.scheduleDay === Number(num) ? 'selected' : ''}>${name}</option>`
                        )
                        .join('')}
                    </select>
                  </td>
                  <td><input class="input" data-time style="height:34px;width:130px" value="${esc(s.scheduleTime ?? '')}" placeholder="19:00 WIB" /></td>
                  <td><button class="btn btn-primary btn-sm" data-save-sched="${s.id}">Simpan</button></td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  view.querySelectorAll<HTMLButtonElement>('[data-save-sched]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sid = Number(btn.dataset.saveSched);
      const row = view.querySelector(`[data-sched-row="${sid}"]`)!;
      const dayVal = (row.querySelector('[data-day]') as HTMLSelectElement).value;
      const timeVal = (row.querySelector('[data-time]') as HTMLInputElement).value.trim();
      const statusVal = (row.querySelector('[data-st]') as HTMLSelectElement).value;
      await apiRequest(`/api/admin/schedule/${sid}`, {
        method: 'PATCH',
        body: {
          scheduleDay: dayVal ? Number(dayVal) : null,
          scheduleTime: timeVal || null,
          status: statusVal,
        },
      });
      showToast('Jadwal berhasil disimpan.', 'success');
    });
  });
}

async function renderGenresManager(view: HTMLElement): Promise<void> {
  const res = await apiRequest<{ items: Genre[] }>('/api/admin/genres');
  view.innerHTML = `
    <div class="panel-card">
      <div class="panel-head">
        <h2 class="panel-title">Kelola Genre (${res.items.length})</h2>
        <form id="genre-add-form" style="display:flex;gap:8px">
          <input class="input" id="gn-name" style="height:36px;width:200px" placeholder="Genre baru (misal: Mecha)" required />
          <button class="btn btn-primary btn-sm" type="submit">+ Tambah</button>
        </form>
      </div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Nama Genre</th><th>Slug</th><th>Jumlah Serial</th><th>Aksi</th></tr></thead>
          <tbody>
            ${res.items
              .map(
                (g) => `
                <tr>
                  <td><strong>${esc(g.name)}</strong></td>
                  <td><code>${esc(g.slug)}</code></td>
                  <td>${g.seriesCount ?? 0}</td>
                  <td>
                    <div style="display:flex;gap:6px">
                      <button class="btn btn-ghost btn-sm" data-ren-g="${g.id}" data-name="${esc(g.name)}">Ubah</button>
                      <button class="btn btn-danger btn-sm" data-del-g="${g.id}">Hapus</button>
                    </div>
                  </td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  view.querySelector('#genre-add-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = (view.querySelector('#gn-name') as HTMLInputElement).value.trim();
    if (!name) return;
    try {
      await apiRequest('/api/admin/genres', { method: 'POST', body: { name } });
      showToast('Genre ditambahkan.', 'success');
      await renderGenresManager(view);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah genre.', 'error');
    }
  });

  view.querySelectorAll<HTMLButtonElement>('[data-ren-g]').forEach((b) => {
    b.addEventListener('click', async () => {
      const next = window.prompt('Nama genre baru:', b.dataset.name);
      if (!next?.trim()) return;
      await apiRequest(`/api/admin/genres/${b.dataset.renG}`, {
        method: 'PUT',
        body: { name: next.trim() },
      });
      showToast('Genre diperbarui.', 'success');
      await renderGenresManager(view);
    });
  });

  view.querySelectorAll<HTMLButtonElement>('[data-del-g]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!window.confirm('Hapus genre ini?')) return;
      await apiRequest(`/api/admin/genres/${b.dataset.delG}`, { method: 'DELETE' });
      showToast('Genre dihapus.', 'success');
      await renderGenresManager(view);
    });
  });
}

async function renderBannersManager(view: HTMLElement): Promise<void> {
  const [bannerRes, seriesRes] = await Promise.all([
    apiRequest<{ items: Array<HeroBanner & { seriesTitle?: string | null }> }>('/api/admin/banners'),
    apiRequest<{ items: SeriesSummary[] }>('/api/admin/series'),
  ]);

  const openBannerModal = (existing?: HeroBanner) => {
    openModal(
      existing ? 'Edit Banner Hero' : 'Tambah Banner Hero',
      `
      <div class="field"><label>Judul *</label><input class="input" id="bn-title" value="${esc(existing?.title ?? '')}" /></div>
      <div class="field"><label>Subjudul / Ringkasan</label><textarea class="textarea" id="bn-sub">${esc(existing?.subtitle ?? '')}</textarea></div>
      <div class="field">
        <label>Tautkan Serial</label>
        <select class="select" id="bn-series">
          <option value="">Tidak ditautkan</option>
          ${seriesRes.items
            .map(
              (s) =>
                `<option value="${s.id}" ${existing?.seriesId === s.id ? 'selected' : ''}>${esc(s.title)}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="field">
        <label>URL Gambar 16:9 *</label>
        <div class="upload-row">
          <input class="input" id="bn-img" value="${esc(existing?.imageUrl ?? '/assets/posters/banner_nine_heavens.jpg')}" />
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">Upload<input type="file" accept="image/*" id="bn-file" hidden /></label>
        </div>
      </div>
      <div class="form-grid-2">
        <div class="field"><label>CTA URL</label><input class="input" id="bn-cta" value="${esc(existing?.ctaUrl ?? '/catalog')}" /></div>
        <div class="field"><label>Urutan Tampil</label><input class="input" id="bn-order" type="number" value="${existing?.sortOrder ?? 1}" /></div>
      </div>
      <label class="genre-check"><input type="checkbox" id="bn-active" ${existing?.isActive !== false ? 'checked' : ''} /><span>Aktif di Carousel Beranda</span></label>
      `,
      `
      <button type="button" class="btn btn-ghost btn-sm" id="m-cancel">Batal</button>
      <button type="button" class="btn btn-primary btn-sm" id="m-save">Simpan Banner</button>
      `
    );
    modalEl.querySelector('#m-cancel')?.addEventListener('click', () => modalEl.close());
    modalEl.querySelector('#bn-file')?.addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      const url = await uploadFileInput(f, 'banners');
      (modalEl.querySelector('#bn-img') as HTMLInputElement).value = url;
      showToast('Gambar banner diupload.', 'success');
    });
    modalEl.querySelector('#m-save')?.addEventListener('click', async () => {
      const sidVal = (modalEl.querySelector('#bn-series') as HTMLSelectElement).value;
      const payload = {
        seriesId: sidVal ? Number(sidVal) : null,
        title: (modalEl.querySelector('#bn-title') as HTMLInputElement).value.trim(),
        subtitle: (modalEl.querySelector('#bn-sub') as HTMLTextAreaElement).value.trim(),
        imageUrl: (modalEl.querySelector('#bn-img') as HTMLInputElement).value.trim(),
        ctaUrl: (modalEl.querySelector('#bn-cta') as HTMLInputElement).value.trim(),
        sortOrder: Number((modalEl.querySelector('#bn-order') as HTMLInputElement).value),
        isActive: (modalEl.querySelector('#bn-active') as HTMLInputElement).checked,
      };
      if (existing) {
        await apiRequest(`/api/admin/banners/${existing.id}`, { method: 'PUT', body: payload });
      } else {
        await apiRequest('/api/admin/banners', { method: 'POST', body: payload });
      }
      modalEl.close();
      showToast('Banner disimpan.', 'success');
      await renderBannersManager(view);
    });
  };

  view.innerHTML = `
    <div class="panel-card">
      <div class="panel-head">
        <h2 class="panel-title">Banner Carousel Beranda (${bannerRes.items.length})</h2>
        <button class="btn btn-primary btn-sm" id="bn-add">+ Tambah Banner</button>
      </div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Preview</th><th>Judul</th><th>Urutan</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${bannerRes.items
              .map(
                (b) => `
                <tr>
                  <td><img class="banner-thumb-sm" src="${esc(b.imageUrl)}" alt="" /></td>
                  <td><strong>${esc(b.title)}</strong><div class="card-sub">${esc(b.subtitle)}</div></td>
                  <td>#${b.sortOrder}</td>
                  <td><span class="badge ${b.isActive ? 'badge-ongoing' : 'badge-completed'}">${b.isActive ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td>
                    <div style="display:flex;gap:6px">
                      <button class="btn btn-ghost btn-sm" data-eb="${b.id}">Edit</button>
                      <button class="btn btn-danger btn-sm" data-db="${b.id}">Hapus</button>
                    </div>
                  </td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  view.querySelector('#bn-add')?.addEventListener('click', () => openBannerModal());
  view.querySelectorAll<HTMLButtonElement>('[data-eb]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = bannerRes.items.find((x) => x.id === Number(btn.dataset.eb));
      if (b) openBannerModal(b);
    });
  });
  view.querySelectorAll<HTMLButtonElement>('[data-db]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Hapus banner ini?')) return;
      await apiRequest(`/api/admin/banners/${btn.dataset.db}`, { method: 'DELETE' });
      showToast('Banner dihapus.', 'success');
      await renderBannersManager(view);
    });
  });
}

async function renderUsersManager(view: HTMLElement): Promise<void> {
  const res = await apiRequest<{ items: AdminUser[] }>('/api/admin/users');
  view.innerHTML = `
    <div class="panel-card">
      <div class="panel-head"><h2 class="panel-title">Manajemen Pengguna (${res.items.length})</h2></div>
      <div class="table-scroll">
        <table class="ds-table">
          <thead><tr><th>Pengguna</th><th>Email</th><th>Peran</th><th>Status</th><th>Aktivitas</th><th>Aksi</th></tr></thead>
          <tbody>
            ${res.items
              .map(
                (u) => `
                <tr>
                  <td><strong>${esc(u.displayName)}</strong><div class="card-sub">@${esc(u.username)}</div></td>
                  <td>${esc(u.email)}</td>
                  <td><span class="badge ${u.role === 'admin' ? 'badge-movie' : 'badge-anime'}">${esc(u.role)}</span></td>
                  <td><span class="badge ${u.isActive ? 'badge-ongoing' : 'badge-completed'}">${u.isActive ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td>${u.bookmarkCount} BM • ${u.historyCount} Riwayat</td>
                  <td>
                    ${
                      u.id === currentUser?.id
                        ? `<span class="card-sub">Akun Anda</span>`
                        : `
                        <div style="display:flex;gap:6px">
                          <button class="btn btn-secondary btn-sm" data-role="${u.id}" data-next="${u.role === 'admin' ? 'user' : 'admin'}">
                            Set ${u.role === 'admin' ? 'User' : 'Admin'}
                          </button>
                          <button class="btn ${u.isActive ? 'btn-danger' : 'btn-primary'} btn-sm" data-act="${u.id}" data-next="${u.isActive ? '0' : '1'}">
                            ${u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </div>
                      `
                    }
                  </td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  view.querySelectorAll<HTMLButtonElement>('[data-role]').forEach((b) => {
    b.addEventListener('click', async () => {
      await apiRequest(`/api/admin/users/${b.dataset.role}`, {
        method: 'PATCH',
        body: { role: b.dataset.next },
      });
      showToast('Peran pengguna diperbarui.', 'success');
      await renderUsersManager(view);
    });
  });

  view.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => {
    b.addEventListener('click', async () => {
      await apiRequest(`/api/admin/users/${b.dataset.act}`, {
        method: 'PATCH',
        body: { isActive: b.dataset.next === '1' },
      });
      showToast('Status pengguna diperbarui.', 'success');
      await renderUsersManager(view);
    });
  });
}

async function bootstrap(): Promise<void> {
  if (getToken()) {
    try {
      const me = await apiRequest<{ user: PublicUser }>('/api/auth/me');
      if (me.user.role === 'admin') {
        currentUser = me.user;
        renderLayout();
        return;
      }
    } catch {
      setToken(null);
    }
  }
  renderLogin();
}

void bootstrap();
