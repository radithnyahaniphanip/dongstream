import { apiRequest } from '../../shared/api';
import { isGuestBookmarked, toggleGuestBookmark } from '../../shared/storage';
import type { EpisodeSummary, PublicUser, SeriesSummary } from '../../shared/types';
import {
  DAY_NAME_MAP,
  esc,
  formatEpNum,
  formatTime,
  formatViews,
  ICONS,
  showToast,
  statusLabel,
  typeLabel,
} from '../../shared/utils';
import { renderSeriesCard } from '../components';

export async function renderDetailView(
  root: HTMLElement,
  slug: string,
  user: PublicUser | null
): Promise<void> {
  root.innerHTML = `<div class="spinner-center"><div class="spinner"></div></div>`;
  const data = await apiRequest<{
    series: SeriesSummary;
    episodes: EpisodeSummary[];
    related: SeriesSummary[];
  }>(`/api/series/${encodeURIComponent(slug)}`);

  const s = data.series;
  let bookmarked = user ? Boolean(s.isBookmarked) : isGuestBookmarked(s.id);
  let descOrder = false;
  let epSearch = '';

  const renderEpisodes = () => {
    const filtered = data.episodes
      .filter((ep) => {
        if (!epSearch) return true;
        const t = epSearch.toLowerCase();
        return (
          String(ep.episodeNumber).includes(t) || ep.title.toLowerCase().includes(t)
        );
      })
      .sort((a, b) =>
        descOrder ? b.episodeNumber - a.episodeNumber : a.episodeNumber - b.episodeNumber
      );

    const grid = root.querySelector('#ep-list-grid');
    if (!grid) return;
    if (filtered.length === 0) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Episode tidak ditemukan</h3></div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((ep) => {
        const pct = ep.progress?.progressPercent ?? 0;
        const statusTag = ep.progress?.completed
          ? `<span class="badge badge-ongoing" style="font-size:0.65rem">Selesai</span>`
          : pct > 0
            ? `<span class="badge badge-rating" style="font-size:0.65rem">${pct}%</span>`
            : `<span style="font-size:0.74rem;color:var(--text-muted)">${formatTime(ep.durationSeconds)}</span>`;
        return `
          <a class="ep-card" href="/watch/${ep.id}" data-link>
            <div class="ep-card-top">
              <span class="ep-card-num">Episode ${formatEpNum(ep.episodeNumber)}</span>
              ${statusTag}
            </div>
            <div class="ep-card-title">${esc(ep.title)}</div>
            <div style="font-size:0.72rem;color:var(--text-muted)">Rilis: ${esc(ep.releaseDate)}</div>
            ${
              pct > 0
                ? `<div class="ep-card-progress"><div class="progress-fill" style="width:${pct}%"></div></div>`
                : ''
            }
          </a>
        `;
      })
      .join('');
  };

  const firstPlayEp = s.resumeEpisode ?? (data.episodes[0] ? { episodeId: data.episodes[0].id, episodeNumber: data.episodes[0].episodeNumber, positionSeconds: 0, progressPercent: 0 } : null);
  const playLabel =
    firstPlayEp && firstPlayEp.positionSeconds > 0
      ? `Lanjutkan Ep ${formatEpNum(firstPlayEp.episodeNumber)}`
      : firstPlayEp
        ? `Tonton Ep ${formatEpNum(firstPlayEp.episodeNumber)}`
        : 'Belum Ada Episode';

  root.innerHTML = `
    <section class="detail-hero">
      <img class="detail-backdrop" src="${esc(s.bannerUrl || s.posterUrl)}" alt="" aria-hidden="true" />
      <div class="detail-scrim"></div>
      <div class="container detail-layout">
        <img class="detail-poster" src="${esc(s.posterUrl)}" alt="${esc(s.title)}" />
        <div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            <span class="badge badge-${s.type}">${esc(typeLabel(s.type))}</span>
            <span class="badge badge-${s.status}">${esc(statusLabel(s.status))}</span>
            <span class="badge badge-rating">${ICONS.star} ${s.rating.toFixed(1)}</span>
            <span class="badge badge-hd">HD 1080p</span>
          </div>
          <h1 class="detail-title">${esc(s.title)}</h1>
          ${s.altTitle ? `<p class="detail-alt">${esc(s.altTitle)}</p>` : ''}

          <div class="detail-stats">
            <span>Studio: <strong>${esc(s.studio)}</strong></span>
            <span>Tahun: <strong>${s.releaseYear}</strong></span>
            <span>Episode: <strong>${data.episodes.length}</strong></span>
            <span>Tayangan: <strong>${formatViews(s.viewsCount)}</strong></span>
            ${
              s.scheduleDay
                ? `<span>Jadwal: <strong>${DAY_NAME_MAP[s.scheduleDay]} ${esc(s.scheduleTime ?? '')}</strong></span>`
                : ''
            }
          </div>

          <div class="chip-row wrap" style="margin-bottom:14px">
            ${s.genres
              .map(
                (g) =>
                  `<a class="chip" href="/catalog?genre=${encodeURIComponent(g.slug)}" data-link>${esc(g.name)}</a>`
              )
              .join('')}
          </div>

          <p class="detail-synopsis">${esc(s.synopsis)}</p>

          <div style="display:flex;flex-wrap:wrap;gap:10px">
            ${
              firstPlayEp
                ? `<a class="btn btn-primary" href="/watch/${firstPlayEp.episodeId}" data-link>${ICONS.play} <span>${esc(playLabel)}</span></a>`
                : ''
            }
            <button class="btn ${bookmarked ? 'btn-bookmarked' : 'btn-secondary'}" id="btn-bookmark">
              ${bookmarked ? ICONS.bookmarkFilled : ICONS.bookmark}
              <span>${bookmarked ? 'Tersimpan di Bookmark' : 'Tambah Bookmark'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <div class="container">
      <section class="section">
        <div class="section-header" style="flex-wrap:wrap">
          <h2 class="section-title">Daftar Episode (${data.episodes.length})</h2>
          <div style="display:flex;gap:8px;align-items:center">
            <input id="ep-filter-input" class="input" style="height:36px;width:180px" type="search" placeholder="Cari episode..." />
            <button id="ep-sort-btn" class="btn btn-ghost btn-sm">Terlama ↑</button>
          </div>
        </div>
        <div class="ep-grid" id="ep-list-grid"></div>
      </section>

      ${
        data.related.length > 0
          ? `
          <section class="section">
            <div class="section-header">
              <h2 class="section-title">Rekomendasi Serupa</h2>
            </div>
            <div class="h-scroll">
              ${data.related.map((r) => `<div class="card-slot">${renderSeriesCard(r)}</div>`).join('')}
            </div>
          </section>
        `
          : ''
      }
    </div>
  `;

  renderEpisodes();

  root.querySelector('#ep-filter-input')?.addEventListener('input', (e) => {
    epSearch = (e.target as HTMLInputElement).value.trim();
    renderEpisodes();
  });

  const sortBtn = root.querySelector('#ep-sort-btn') as HTMLButtonElement;
  sortBtn?.addEventListener('click', () => {
    descOrder = !descOrder;
    sortBtn.textContent = descOrder ? 'Terbaru ↓' : 'Terlama ↑';
    renderEpisodes();
  });

  const bmBtn = root.querySelector('#btn-bookmark') as HTMLButtonElement;
  bmBtn?.addEventListener('click', async () => {
    if (user) {
      const res = await apiRequest<{ bookmarked: boolean }>(`/api/bookmarks/${s.id}`, {
        method: 'POST',
      });
      bookmarked = res.bookmarked;
    } else {
      bookmarked = toggleGuestBookmark(s);
    }
    bmBtn.className = `btn ${bookmarked ? 'btn-bookmarked' : 'btn-secondary'}`;
    bmBtn.innerHTML = `${bookmarked ? ICONS.bookmarkFilled : ICONS.bookmark} <span>${bookmarked ? 'Tersimpan di Bookmark' : 'Tambah Bookmark'}</span>`;
    showToast(
      bookmarked ? `${s.title} ditambahkan ke Bookmark.` : `${s.title} dihapus dari Bookmark.`,
      'success'
    );
  });
}
