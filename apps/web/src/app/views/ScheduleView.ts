import { apiRequest } from '../../shared/api';
import type { ScheduleDay } from '../../shared/types';
import { esc, formatEpNum, ICONS, statusLabel, typeLabel } from '../../shared/utils';

export async function renderScheduleView(root: HTMLElement): Promise<void> {
  root.innerHTML = `<div class="spinner-center"><div class="spinner"></div></div>`;
  const data = await apiRequest<{ todayDayNumber: number; days: ScheduleDay[] }>('/api/schedule');
  let activeDay = data.todayDayNumber;

  const paint = () => {
    const selected = data.days.find((d) => d.dayNumber === activeDay) ?? data.days[0]!;
    root.innerHTML = `
      <div class="container">
        <header class="page-header">
          <h1 class="page-title">Jadwal Rilis Mingguan</h1>
          <p class="page-desc">Update episode terbaru Anime &amp; Donghua Sub Indo setiap hari (zona waktu WIB).</p>
        </header>

        <div class="day-tabs" role="tablist" aria-label="Pilih hari rilis">
          ${data.days
            .map(
              (d) => `
              <button
                class="day-tab ${d.dayNumber === activeDay ? 'active' : ''}"
                role="tab"
                aria-selected="${d.dayNumber === activeDay}"
                data-day="${d.dayNumber}"
              >
                <span>${esc(d.dayName)}</span>
                ${d.isToday ? `<span class="day-tab-today">Hari Ini</span>` : `<span class="day-tab-today" style="opacity:.65">${d.items.length} judul</span>`}
              </button>
            `
            )
            .join('')}
        </div>

        ${
          selected.items.length > 0
            ? `
            <div class="schedule-list">
              ${selected.items
                .map((s) => {
                  const watchHref = s.latestEpisodeId ? `/watch/${s.latestEpisodeId}` : `/series/${encodeURIComponent(s.slug)}`;
                  return `
                    <article class="schedule-card">
                      <a href="/series/${encodeURIComponent(s.slug)}" data-link>
                        <img class="schedule-poster" src="${esc(s.posterUrl)}" alt="${esc(s.title)}" loading="lazy" />
                      </a>
                      <div class="schedule-body">
                        <div>
                          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px">
                            <span class="badge badge-${s.type}">${esc(typeLabel(s.type))}</span>
                            <span class="badge badge-${s.status}">${esc(statusLabel(s.status))}</span>
                            <span class="rating-inline">${ICONS.star} ${s.rating.toFixed(1)}</span>
                          </div>
                          <a href="/series/${encodeURIComponent(s.slug)}" data-link>
                            <h3 class="card-title" style="font-size:1.02rem">${esc(s.title)}</h3>
                          </a>
                          <p class="card-sub" style="margin-top:4px;display:flex;align-items:center;gap:5px">
                            ${ICONS.clock} ${esc(s.scheduleTime || '19:00 WIB')} • ${esc(s.studio)}
                          </p>
                        </div>
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px">
                          <span style="font-size:0.8rem;color:var(--text-secondary)">
                            ${s.latestEpisodeNumber != null ? `Terbaru: <strong>Ep ${formatEpNum(s.latestEpisodeNumber)}</strong>` : 'Segera tayang'}
                          </span>
                          <a class="btn btn-primary btn-sm" href="${esc(watchHref)}" data-link>
                            ${ICONS.play} <span>Tonton</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          `
            : `
            <div class="empty-state">
              <h3>Belum ada jadwal untuk hari ${esc(selected.dayName)}</h3>
              <p>Admin dapat mengatur jadwal tayang serial melalui panel CMS.</p>
            </div>
          `
        }
      </div>
    `;

    root.querySelectorAll<HTMLButtonElement>('[data-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeDay = Number(btn.dataset.day);
        paint();
      });
    });
  };

  paint();
}
