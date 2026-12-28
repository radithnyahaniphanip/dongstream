import { apiRequest } from '../../shared/api';
import {
  getGuestHistory,
  isGuestBookmarked,
  toggleGuestBookmark,
  upsertGuestHistory,
} from '../../shared/storage';
import type { EpisodeDetail, PublicUser, SeriesSummary, VideoSource } from '../../shared/types';
import { esc, formatEpNum, formatTime, ICONS, showToast, typeLabel } from '../../shared/utils';
import { DongStreamPlayer } from '../../player/VideoPlayer';

export async function renderWatchView(
  root: HTMLElement,
  episodeId: number,
  user: PublicUser | null,
  onNavigate: (url: string) => void,
  onCleanup: (fn: () => void) => void
): Promise<void> {
  root.innerHTML = `<div class="spinner-center"><div class="spinner"></div></div>`;
  const res = await apiRequest<{ episode: EpisodeDetail }>(`/api/episodes/${episodeId}`);
  const ep = res.episode;

  // Determine initial resume position (account or guest localStorage)
  let resumeSeconds = ep.watchProgress?.positionSeconds ?? 0;
  if (!user) {
    const guestItem = getGuestHistory().find((h) => h.episodeId === ep.id);
    if (guestItem) resumeSeconds = guestItem.positionSeconds;
  }
  if (ep.watchProgress?.completed) resumeSeconds = 0;

  let bookmarked = user ? ep.series.isBookmarked : isGuestBookmarked(ep.series.id);

  // Group sources by serverName
  const servers = Array.from(new Set(ep.sources.map((s) => s.serverName)));
  const defaultSource =
    ep.sources.find((s) => s.isDefault) ??
    ep.sources.find((s) => s.format === 'mp4') ??
    ep.sources[0] ??
    null;

  let activeServer = defaultSource?.serverName ?? servers[0] ?? '';
  let activeSource: VideoSource | null = defaultSource;
  let activeSubId: number | null =
    ep.subtitles.find((s) => s.isDefault)?.id ?? ep.subtitles[0]?.id ?? null;

  root.innerHTML = `
    <div class="container">
      <div class="watch-layout">
        <div>
          <div id="player-mount"></div>

          <section class="watch-meta-card">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:flex-start">
              <div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
                  <span class="badge badge-${ep.series.type}">${esc(typeLabel(ep.series.type))}</span>
                  <span class="badge badge-hd">EP ${formatEpNum(ep.episodeNumber)}</span>
                  <span class="badge badge-rating">${ICONS.star} ${ep.series.rating.toFixed(1)}</span>
                  <span class="badge badge-ongoing">Native Player • Bebas Embed</span>
                </div>
                <h1 style="margin:0;font-size:clamp(1.25rem,2.4vw,1.65rem);font-weight:800;letter-spacing:-0.02em">
                  <a href="/series/${encodeURIComponent(ep.series.slug)}" data-link style="color:var(--text-primary)">
                    ${esc(ep.series.title)}
                  </a>
                </h1>
                <p style="margin:4px 0 0;color:var(--text-secondary);font-size:0.95rem">
                  Episode ${formatEpNum(ep.episodeNumber)} — ${esc(ep.title)}
                </p>
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:8px">
                ${
                  ep.prevEpisode
                    ? `<a class="btn btn-secondary btn-sm" href="/watch/${ep.prevEpisode.id}" data-link>${ICONS.chevLeft} Prev</a>`
                    : `<button class="btn btn-ghost btn-sm" disabled>${ICONS.chevLeft} Prev</button>`
                }
                ${
                  ep.nextEpisode
                    ? `<a class="btn btn-primary btn-sm" href="/watch/${ep.nextEpisode.id}" data-link>Next ${ICONS.chevRight}</a>`
                    : `<button class="btn btn-ghost btn-sm" disabled>Next ${ICONS.chevRight}</button>`
                }
                <button class="btn ${bookmarked ? 'btn-bookmarked' : 'btn-secondary'} btn-sm" id="watch-bm-btn">
                  ${bookmarked ? ICONS.bookmarkFilled : ICONS.bookmark}
                  <span>${bookmarked ? 'Disimpan' : 'Bookmark'}</span>
                </button>
              </div>
            </div>

            <div class="watch-server-bar">
              <div class="picker-group">
                <span class="picker-label">Server Streaming</span>
                <div class="pill-list" id="server-pills"></div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Resolusi Video</span>
                <div class="pill-list" id="quality-pills"></div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Subtitle</span>
                <div class="pill-list" id="sub-pills"></div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Kecepatan</span>
                <div class="pill-list" id="speed-pills">
                  ${[0.75, 1, 1.25, 1.5, 2]
                    .map((r) => `<button class="pill-btn ${r === 1 ? 'active' : ''}" data-speed="${r}">${r}x</button>`)
                    .join('')}
                </div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Ukuran Sub</span>
                <div class="pill-list" id="subsize-pills">
                  <button class="pill-btn" data-subsize="sm">Kecil</button>
                  <button class="pill-btn active" data-subsize="md">Sedang</button>
                  <button class="pill-btn" data-subsize="lg">Besar</button>
                </div>
              </div>

              <div class="picker-group">
                <span class="picker-label">Auto-Next</span>
                <div class="pill-list" id="autonext-pills">
                  <button class="pill-btn active" id="autonext-toggle" data-autonext="on">Aktif</button>
                </div>
              </div>
            </div>
            ${
              ep.synopsis
                ? `<p style="margin:14px 0 0;padding-top:12px;border-top:1px solid var(--border-subtle);color:var(--text-secondary);font-size:0.88rem">${esc(ep.synopsis)}</p>`
                : ''
            }
          </section>
        </div>

        <aside class="ep-sidebar" aria-label="Daftar Episode">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <h2 style="margin:0;font-size:1rem;font-weight:800">Daftar Episode (${ep.allEpisodes.length})</h2>
            <a class="section-link" href="/series/${encodeURIComponent(ep.series.slug)}" data-link>Detail</a>
          </div>
          <div class="ep-sidebar-list">
            ${ep.allEpisodes
              .map(
                (item) => `
                <a class="ep-card ${item.id === ep.id ? 'active' : ''}" href="/watch/${item.id}" data-link style="padding:10px 12px">
                  <div class="ep-card-top">
                    <span class="ep-card-num">Ep ${formatEpNum(item.episodeNumber)}</span>
                    ${
                      item.id === ep.id
                        ? `<span class="badge badge-donghua" style="font-size:0.62rem">Diputar</span>`
                        : item.completed
                          ? `<span class="badge badge-ongoing" style="font-size:0.62rem">Selesai</span>`
                          : `<span style="font-size:0.72rem;color:var(--text-muted)">${formatTime(item.durationSeconds)}</span>`
                    }
                  </div>
                  <div class="ep-card-title">${esc(item.title)}</div>
                  ${
                    item.progressPercent > 0
                      ? `<div class="ep-card-progress"><div class="progress-fill" style="width:${item.progressPercent}%"></div></div>`
                      : ''
                  }
                </a>
              `
              )
              .join('')}
          </div>
        </aside>
      </div>
    </div>
  `;

  const mount = root.querySelector('#player-mount') as HTMLElement;
  const player = new DongStreamPlayer(mount, ep, resumeSeconds, {
    onProgress: (positionSeconds, durationSeconds, completed) => {
      const pct = Math.max(0, Math.min(100, Math.round((positionSeconds / Math.max(1, durationSeconds)) * 100)));
      if (user) {
        void apiRequest(`/api/history/${ep.id}`, {
          method: 'PUT',
          body: { positionSeconds, durationSeconds, completed },
        }).catch(() => {});
      } else {
        upsertGuestHistory({
          episodeId: ep.id,
          seriesId: ep.series.id,
          seriesSlug: ep.series.slug,
          seriesTitle: ep.series.title,
          seriesType: ep.series.type,
          posterUrl: ep.series.posterUrl,
          episodeNumber: ep.episodeNumber,
          episodeTitle: ep.title,
          positionSeconds,
          durationSeconds,
          progressPercent: pct,
          completed,
          watchedAt: new Date().toISOString(),
        });
      }
    },
    onPrevEpisode: ep.prevEpisode ? () => onNavigate(`/watch/${ep.prevEpisode!.id}`) : undefined,
    onNextEpisode: ep.nextEpisode ? () => onNavigate(`/watch/${ep.nextEpisode!.id}`) : undefined,
  });

  onCleanup(() => player.destroy());

  const paintControls = () => {
    const serverPills = root.querySelector('#server-pills')!;
    serverPills.innerHTML = servers
      .map(
        (srv) =>
          `<button class="pill-btn ${srv === activeServer ? 'active' : ''}" data-srv="${esc(srv)}">${esc(srv)}</button>`
      )
      .join('');

    const qualityOptions = ep.sources.filter((s) => s.serverName === activeServer);
    const qualityPills = root.querySelector('#quality-pills')!;
    qualityPills.innerHTML = qualityOptions
      .map(
        (src) =>
          `<button class="pill-btn ${activeSource?.id === src.id ? 'active' : ''}" data-srcid="${src.id}">${esc(src.quality.toUpperCase())}${src.format === 'hls' ? ' HLS' : ''}</button>`
      )
      .join('');

    const subPills = root.querySelector('#sub-pills')!;
    subPills.innerHTML = [
      ...ep.subtitles.map(
        (sub) =>
          `<button class="pill-btn ${activeSubId === sub.id ? 'active' : ''}" data-subid="${sub.id}">${esc(sub.label)}</button>`
      ),
      `<button class="pill-btn ${activeSubId == null ? 'active' : ''}" data-subid="off">Matikan</button>`,
    ].join('');

    serverPills.querySelectorAll<HTMLButtonElement>('[data-srv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeServer = btn.dataset.srv ?? '';
        const matching = ep.sources.filter((s) => s.serverName === activeServer);
        const preferred =
          matching.find((s) => s.quality === activeSource?.quality) ??
          matching.find((s) => s.quality === '720p') ??
          matching[0];
        if (preferred) {
          activeSource = preferred;
          player.switchSource(preferred);
          showToast(`Beralih ke ${activeServer} (${preferred.quality.toUpperCase()})`, 'info');
        }
        paintControls();
      });
    });

    qualityPills.querySelectorAll<HTMLButtonElement>('[data-srcid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = ep.sources.find((s) => s.id === Number(btn.dataset.srcid));
        if (src) {
          activeSource = src;
          player.switchSource(src);
          showToast(`Resolusi diubah ke ${src.quality.toUpperCase()}`, 'info');
          paintControls();
        }
      });
    });

    subPills.querySelectorAll<HTMLButtonElement>('[data-subid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.subid;
        activeSubId = raw === 'off' ? null : Number(raw);
        player.setSubtitle(activeSubId);
        paintControls();
      });
    });
  };

  paintControls();

  root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rate = Number(btn.dataset.speed);
      player.setPlaybackRate(rate);
      root.querySelectorAll('[data-speed]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-subsize]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const size = btn.dataset.subsize as 'sm' | 'md' | 'lg';
      player.setSubtitleSize(size);
      root.querySelectorAll('[data-subsize]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  const autoNextBtn = root.querySelector('#autonext-toggle') as HTMLButtonElement | null;
  let autoNextOn = true;
  autoNextBtn?.addEventListener('click', () => {
    autoNextOn = !autoNextOn;
    player.setAutoNext(autoNextOn);
    autoNextBtn.classList.toggle('active', autoNextOn);
    autoNextBtn.textContent = autoNextOn ? 'Aktif' : 'Mati';
    autoNextBtn.dataset.autonext = autoNextOn ? 'on' : 'off';
    showToast(`Auto-Next ${autoNextOn ? 'diaktifkan' : 'dimatikan'}.`, 'info');
  });

  const bmBtn = root.querySelector('#watch-bm-btn') as HTMLButtonElement;
  bmBtn?.addEventListener('click', async () => {
    if (user) {
      const r = await apiRequest<{ bookmarked: boolean }>(`/api/bookmarks/${ep.series.id}`, {
        method: 'POST',
      });
      bookmarked = r.bookmarked;
    } else {
      const fakeSeries: SeriesSummary = {
        id: ep.series.id,
        title: ep.series.title,
        altTitle: null,
        slug: ep.series.slug,
        synopsis: '',
        type: ep.series.type,
        status: ep.series.status,
        releaseYear: 2026,
        rating: ep.series.rating,
        studio: 'DongStream',
        posterUrl: ep.series.posterUrl,
        bannerUrl: ep.series.bannerUrl,
        scheduleDay: null,
        scheduleTime: null,
        totalEpisodes: ep.allEpisodes.length,
        viewsCount: 0,
        genres: [],
        latestEpisodeId: ep.id,
        latestEpisodeNumber: ep.episodeNumber,
        latestEpisodeTitle: ep.title,
      };
      bookmarked = toggleGuestBookmark(fakeSeries);
    }
    bmBtn.className = `btn ${bookmarked ? 'btn-bookmarked' : 'btn-secondary'} btn-sm`;
    bmBtn.innerHTML = `${bookmarked ? ICONS.bookmarkFilled : ICONS.bookmark} <span>${bookmarked ? 'Disimpan' : 'Bookmark'}</span>`;
    showToast(bookmarked ? 'Tersimpan di Bookmark.' : 'Dihapus dari Bookmark.', 'success');
  });
}
