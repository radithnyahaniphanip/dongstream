import { apiRequest } from '../../shared/api';
import {
  clearGuestHistory,
  getGuestBookmarks,
  getGuestHistory,
  removeGuestHistory,
  toggleGuestBookmark,
} from '../../shared/storage';
import type { PublicUser, SeriesSummary, WatchHistoryItem } from '../../shared/types';
import { esc, formatEpNum, formatTime, ICONS, showToast, typeLabel } from '../../shared/utils';
import { renderSeriesCard } from '../components';

export async function renderLibraryView(
  root: HTMLElement,
  query: URLSearchParams,
  user: PublicUser | null,
  onNavigate: (url: string) => void
): Promise<void> {
  let tab = query.get('tab') === 'history' ? 'history' : 'bookmarks';

  const loadAndPaint = async () => {
    root.innerHTML = `<div class="spinner-center"><div class="spinner"></div></div>`;

    let bookmarks: SeriesSummary[] = [];
    let history: WatchHistoryItem[] = [];

    if (user) {
      const [bmRes, hRes] = await Promise.all([
        apiRequest<{ items: SeriesSummary[] }>('/api/bookmarks'),
        apiRequest<{ items: WatchHistoryItem[] }>('/api/history'),
      ]);
      bookmarks = bmRes.items;
      history = hRes.items;
    } else {
      bookmarks = getGuestBookmarks();
      history = getGuestHistory();
    }

    root.innerHTML = `
      <div class="container">
        <header class="page-header">
          <h1 class="page-title">Koleksi Saya</h1>
          <p class="page-desc">Kelola daftar bookmark favorit dan riwayat tontonan terakhir Anda.</p>
        </header>

        ${
          !user
            ? `
            <div class="info-banner">
              <span>Mode tamu aktif: Bookmark &amp; riwayat disimpan sementara di browser ini. Masuk akun untuk sinkronisasi lintas perangkat (Web &amp; Android).</span>
              <a class="btn btn-primary btn-sm" href="/profile" data-link>Masuk / Daftar</a>
            </div>
          `
            : ''
        }

        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px">
          <div class="tabs" role="tablist" style="margin-bottom:0">
            <button class="tab-btn ${tab === 'bookmarks' ? 'active' : ''}" data-tab="bookmarks" role="tab">
              Bookmark (${bookmarks.length})
            </button>
            <button class="tab-btn ${tab === 'history' ? 'active' : ''}" data-tab="history" role="tab">
              Riwayat Nonton (${history.length})
            </button>
          </div>
          ${
            tab === 'history' && history.length > 0
              ? `<button class="btn btn-danger btn-sm" id="clear-history-btn">${ICONS.trash} Hapus Semua Riwayat</button>`
              : ''
          }
        </div>

        ${
          tab === 'bookmarks'
            ? bookmarks.length > 0
              ? `
                <div class="poster-grid">
                  ${bookmarks
                    .map(
                      (s) => `
                      <div style="position:relative">
                        ${renderSeriesCard(s)}
                        <button
                          class="icon-btn"
                          data-unbm="${s.id}"
                          title="Hapus dari bookmark"
                          aria-label="Hapus ${esc(s.title)} dari bookmark"
                          style="position:absolute;top:46px;right:8px;width:30px;height:30px;background:rgba(11,13,18,0.82);border:1px solid var(--border-strong);color:#ff8a80"
                        >${ICONS.trash}</button>
                      </div>
                    `
                    )
                    .join('')}
                </div>
              `
              : `
                <div class="empty-state">
                  <h3>Belum ada serial di Bookmark</h3>
                  <p>Simpan anime atau donghua favorit agar mudah diakses kapan saja.</p>
                  <a class="btn btn-primary btn-sm" href="/catalog" data-link>Jelajahi Katalog</a>
                </div>
              `
            : history.length > 0
              ? `
                <div class="history-list">
                  ${history
                    .map(
                      (h) => `
                      <article class="history-item">
                        <a href="/watch/${h.episodeId}" data-link>
                          <img class="history-poster" src="${esc(h.posterUrl)}" alt="${esc(h.seriesTitle)}" loading="lazy" />
                        </a>
                        <div class="history-body">
                          <div style="display:flex;gap:6px;margin-bottom:4px">
                            <span class="badge badge-${h.seriesType}" style="font-size:0.65rem">${esc(typeLabel(h.seriesType))}</span>
                            <span class="badge ${h.completed ? 'badge-ongoing' : 'badge-rating'}" style="font-size:0.65rem">
                              ${h.completed ? 'Selesai' : `${h.progressPercent}%`}
                            </span>
                          </div>
                          <a href="/series/${encodeURIComponent(h.seriesSlug)}" data-link>
                            <h3 class="card-title" style="-webkit-line-clamp:1">${esc(h.seriesTitle)}</h3>
                          </a>
                          <p class="card-sub">Ep ${formatEpNum(h.episodeNumber)} • ${esc(h.episodeTitle)}</p>
                          <div class="progress-track" style="margin:8px 0 6px;border-radius:999px;overflow:hidden">
                            <div class="progress-fill" style="width:${Math.max(4, h.progressPercent)}%"></div>
                          </div>
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                            <span style="font-size:0.74rem;color:var(--text-muted)">${formatTime(h.positionSeconds)} / ${formatTime(h.durationSeconds)}</span>
                            <div style="display:flex;gap:6px">
                              <a class="btn btn-primary btn-sm" style="height:28px;padding:0 10px;font-size:0.76rem" href="/watch/${h.episodeId}" data-link>
                                ${ICONS.play} Lanjut
                              </a>
                              <button class="icon-btn" style="width:28px;height:28px" data-delhist="${h.episodeId}" aria-label="Hapus riwayat">
                                ${ICONS.trash}
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    `
                    )
                    .join('')}
                </div>
              `
              : `
                <div class="empty-state">
                  <h3>Riwayat nonton masih kosong</h3>
                  <p>Setiap episode yang Anda tonton otomatis tersimpan di sini agar bisa dilanjutkan kapan saja.</p>
                  <a class="btn btn-primary btn-sm" href="/" data-link>Mulai Menonton</a>
                </div>
              `
        }
      </div>
    `;

    root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tab = btn.dataset.tab === 'history' ? 'history' : 'bookmarks';
        onNavigate(`/library?tab=${tab}`);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-unbm]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sid = Number(btn.dataset.unbm);
        if (user) {
          await apiRequest(`/api/bookmarks/${sid}`, { method: 'DELETE' });
        } else {
          const target = bookmarks.find((b) => b.id === sid);
          if (target) toggleGuestBookmark(target);
        }
        showToast('Dihapus dari Bookmark.', 'success');
        void loadAndPaint();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-delhist]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const eid = Number(btn.dataset.delhist);
        if (user) {
          await apiRequest(`/api/history/${eid}`, { method: 'DELETE' });
        } else {
          removeGuestHistory(eid);
        }
        showToast('Item riwayat dihapus.', 'success');
        void loadAndPaint();
      });
    });

    root.querySelector('#clear-history-btn')?.addEventListener('click', async () => {
      if (!window.confirm('Yakin ingin menghapus seluruh riwayat nonton?')) return;
      if (user) {
        await apiRequest('/api/history', { method: 'DELETE' });
      } else {
        clearGuestHistory();
      }
      showToast('Semua riwayat berhasil dihapus.', 'success');
      void loadAndPaint();
    });
  };

  await loadAndPaint();
}
