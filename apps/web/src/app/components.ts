import type { LatestEpisodeItem, SeriesSummary, WatchHistoryItem } from '../shared/types';
import { esc, formatEpNum, formatTime, ICONS, typeLabel } from '../shared/utils';

export function renderSeriesCard(series: SeriesSummary): string {
  const epText =
    series.latestEpisodeNumber != null
      ? series.type === 'movie'
        ? 'MOVIE'
        : `EP ${formatEpNum(series.latestEpisodeNumber)}`
      : series.status === 'completed'
        ? 'TAMAT'
        : 'BARU';
  const typeClass =
    series.type === 'donghua'
      ? 'badge-donghua'
      : series.type === 'movie'
        ? 'badge-movie'
        : 'badge-anime';

  return `
    <a class="series-card" href="/series/${encodeURIComponent(series.slug)}" data-link>
      <div class="poster-wrap">
        <img src="${esc(series.posterUrl)}" alt="${esc(series.title)}" loading="lazy" />
        <div class="poster-overlay-top">
          <span class="badge ${typeClass}">${esc(typeLabel(series.type))}</span>
          <span class="rating-inline">${ICONS.star} ${series.rating.toFixed(1)}</span>
        </div>
        <div class="poster-overlay-bottom">
          <span class="ep-pill">${esc(epText)}</span>
          <span class="badge badge-hd">HD</span>
        </div>
      </div>
      <div>
        <h3 class="card-title">${esc(series.title)}</h3>
        <p class="card-sub">${esc(series.studio)} • ${series.releaseYear}</p>
      </div>
    </a>
  `;
}

export function renderLatestEpisodeCard(ep: LatestEpisodeItem): string {
  const typeClass =
    ep.seriesType === 'donghua'
      ? 'badge-donghua'
      : ep.seriesType === 'movie'
        ? 'badge-movie'
        : 'badge-anime';
  return `
    <a class="series-card" href="/watch/${ep.episodeId}" data-link>
      <div class="poster-wrap">
        <img src="${esc(ep.posterUrl)}" alt="${esc(ep.seriesTitle)}" loading="lazy" />
        <div class="poster-overlay-top">
          <span class="badge ${typeClass}">${esc(typeLabel(ep.seriesType))}</span>
          <span class="rating-inline">${ICONS.star} ${ep.rating.toFixed(1)}</span>
        </div>
        <div class="poster-overlay-bottom">
          <span class="ep-pill">EP ${formatEpNum(ep.episodeNumber)}</span>
          <span class="badge badge-hd">Sub Indo</span>
        </div>
      </div>
      <div>
        <h3 class="card-title">${esc(ep.seriesTitle)}</h3>
        <p class="card-sub">${esc(ep.episodeTitle)}</p>
      </div>
    </a>
  `;
}

export function renderContinueCard(item: WatchHistoryItem): string {
  return `
    <a class="continue-card" href="/watch/${item.episodeId}" data-link>
      <div class="continue-thumb">
        <img src="${esc(item.posterUrl)}" alt="${esc(item.seriesTitle)}" loading="lazy" />
        <div class="continue-play">
          <span class="play-fab">${ICONS.play}</span>
        </div>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${Math.max(3, item.progressPercent)}%"></div>
      </div>
      <div class="continue-body">
        <div class="continue-info">
          <h3 class="card-title" style="-webkit-line-clamp:1">${esc(item.seriesTitle)}</h3>
          <p class="card-sub">Ep ${formatEpNum(item.episodeNumber)} • ${formatTime(item.positionSeconds)} / ${formatTime(item.durationSeconds)}</p>
        </div>
        <span class="badge badge-ongoing">${item.completed ? 'Selesai' : `${item.progressPercent}%`}</span>
      </div>
    </a>
  `;
}
