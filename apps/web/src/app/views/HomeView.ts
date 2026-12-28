import { apiRequest } from '../../shared/api';
import { getGuestHistory } from '../../shared/storage';
import type { HomeResponse, PublicUser } from '../../shared/types';
import { DAY_NAME_MAP, esc, formatEpNum, ICONS, typeLabel } from '../../shared/utils';
import { renderContinueCard, renderLatestEpisodeCard, renderSeriesCard } from '../components';

export async function renderHomeView(
  root: HTMLElement,
  user: PublicUser | null,
  onCleanup: (fn: () => void) => void
): Promise<void> {
  root.innerHTML = `<div class="spinner-center"><div class="spinner" aria-label="Memuat beranda"></div></div>`;
  const data = await apiRequest<HomeResponse>('/api/home');

  const continueList = user ? data.continueWatching : getGuestHistory().slice(0, 8);
  const banners = data.banners;
  const todayName = DAY_NAME_MAP[data.todayDayNumber] ?? 'Hari Ini';

  const heroHtml =
    banners.length > 0
      ? `
      <section class="hero" aria-label="Sorotan Utama">
        <div class="hero-slides">
          ${banners
            .map((b, i) => {
              const playHref = b.latestEpisodeId ? `/watch/${b.latestEpisodeId}` : b.ctaUrl;
              const detailHref = b.seriesSlug ? `/series/${encodeURIComponent(b.seriesSlug)}` : b.ctaUrl;
              return `
                <article class="hero-slide ${i === 0 ? 'active' : ''}" data-slide="${i}">
                  <img class="hero-bg" src="${esc(b.imageUrl)}" alt="${esc(b.title)}" ${i === 0 ? 'fetchpriority="high"' : 'decoding="async"'} />
                  <div class="hero-scrim"></div>
                  <div class="container hero-content">
                    <div class="hero-meta">
                      ${b.seriesType ? `<span class="badge badge-${b.seriesType}">${esc(typeLabel(b.seriesType))}</span>` : ''}
                      ${b.seriesRating ? `<span class="badge badge-rating">${ICONS.star} ${b.seriesRating.toFixed(1)}</span>` : ''}
                      ${b.latestEpisodeNumber != null ? `<span class="badge badge-hd">EP ${formatEpNum(b.latestEpisodeNumber)} • Sub Indo HD</span>` : ''}
                    </div>
                    <h1 class="hero-title">${esc(b.title)}</h1>
                    <p class="hero-subtitle">${esc(b.subtitle)}</p>
                    <div class="hero-actions">
                      <a class="btn btn-primary" href="${esc(playHref)}" data-link>
                        ${ICONS.play} <span>Tonton Sekarang</span>
                      </a>
                      <a class="btn btn-secondary" href="${esc(detailHref)}" data-link>
                        Detail Serial
                      </a>
                    </div>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
        ${
          banners.length > 1
            ? `
            <div class="container hero-controls">
              <div class="hero-dots">
                ${banners
                  .map(
                    (_, i) =>
                      `<button class="hero-dot ${i === 0 ? 'active' : ''}" data-dot="${i}" aria-label="Slide ${i + 1}"></button>`
                  )
                  .join('')}
              </div>
              <div class="hero-arrows">
                <button class="hero-arrow" id="hero-prev" aria-label="Slide sebelumnya">${ICONS.chevLeft}</button>
                <button class="hero-arrow" id="hero-next" aria-label="Slide berikutnya">${ICONS.chevRight}</button>
              </div>
            </div>
          `
            : ''
        }
      </section>
    `
      : '';

  root.innerHTML = `
    ${heroHtml}
    <div class="container">
      ${
        data.genres.length > 0
          ? `
          <section class="section" style="margin-top:22px">
            <div class="chip-row" aria-label="Telusuri genre cepat">
              <a class="chip active" href="/catalog" data-link>Semua Genre</a>
              ${data.genres
                .map(
                  (g) =>
                    `<a class="chip" href="/catalog?genre=${encodeURIComponent(g.slug)}" data-link>${esc(g.name)}</a>`
                )
                .join('')}
            </div>
          </section>
        `
          : ''
      }

      ${
        continueList.length > 0
          ? `
          <section class="section">
            <div class="section-header">
              <h2 class="section-title">Lanjutkan Menonton</h2>
              <a class="section-link" href="/library?tab=history" data-link>Riwayat Lengkap ${ICONS.chevRight}</a>
            </div>
            <div class="h-scroll">
              ${continueList.map((item) => `<div class="continue-slot">${renderContinueCard(item)}</div>`).join('')}
            </div>
          </section>
        `
          : ''
      }

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Episode Terbaru</h2>
          <a class="section-link" href="/schedule" data-link>Jadwal ${esc(todayName)} ${ICONS.chevRight}</a>
        </div>
        <div class="poster-grid">
          ${data.latestEpisodes.map(renderLatestEpisodeCard).join('')}
        </div>
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Donghua Populer</h2>
          <a class="section-link" href="/catalog?type=donghua&sort=popular" data-link>Lihat Semua ${ICONS.chevRight}</a>
        </div>
        <div class="h-scroll">
          ${data.popularDonghua.map((s) => `<div class="card-slot">${renderSeriesCard(s)}</div>`).join('')}
        </div>
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Anime &amp; Movie Pilihan</h2>
          <a class="section-link" href="/catalog?type=anime&sort=popular" data-link>Lihat Semua ${ICONS.chevRight}</a>
        </div>
        <div class="h-scroll">
          ${data.popularAnime.map((s) => `<div class="card-slot">${renderSeriesCard(s)}</div>`).join('')}
        </div>
      </section>
    </div>
  `;

  // Hero carousel interactions
  if (banners.length > 1) {
    let idx = 0;
    const slides = Array.from(root.querySelectorAll<HTMLElement>('.hero-slide'));
    const dots = Array.from(root.querySelectorAll<HTMLButtonElement>('.hero-dot'));
    const setSlide = (next: number) => {
      idx = (next + banners.length) % banners.length;
      slides.forEach((el, i) => el.classList.toggle('active', i === idx));
      dots.forEach((el, i) => el.classList.toggle('active', i === idx));
    };

    dots.forEach((dot, i) => dot.addEventListener('click', () => setSlide(i)));
    root.querySelector('#hero-prev')?.addEventListener('click', () => setSlide(idx - 1));
    root.querySelector('#hero-next')?.addEventListener('click', () => setSlide(idx + 1));

    const timer = window.setInterval(() => setSlide(idx + 1), 6500);
    onCleanup(() => window.clearInterval(timer));
  }
}
