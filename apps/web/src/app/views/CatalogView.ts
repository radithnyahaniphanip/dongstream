import { apiRequest } from '../../shared/api';
import type { Genre, SeriesSummary } from '../../shared/types';
import { esc } from '../../shared/utils';
import { renderSeriesCard } from '../components';

export async function renderCatalogView(
  root: HTMLElement,
  query: URLSearchParams,
  onNavigate: (url: string) => void
): Promise<void> {
  const q = query.get('q') ?? '';
  const type = query.get('type') ?? '';
  const status = query.get('status') ?? '';
  const genre = query.get('genre') ?? '';
  const sort = query.get('sort') ?? 'latest';
  const page = Number(query.get('page') ?? 1) || 1;

  root.innerHTML = `<div class="spinner-center"><div class="spinner"></div></div>`;

  const [genresRes, listRes] = await Promise.all([
    apiRequest<{ genres: Genre[] }>('/api/genres'),
    apiRequest<{
      items: SeriesSummary[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(`/api/series?${query.toString()}`),
  ]);

  const buildUrl = (updates: Record<string, string | number>) => {
    const next = new URLSearchParams(query.toString());
    for (const [k, v] of Object.entries(updates)) {
      const s = String(v);
      if (s === '') next.delete(k);
      else next.set(k, s);
    }
    if (!('page' in updates)) next.delete('page');
    const qs = next.toString();
    return qs ? `/catalog?${qs}` : '/catalog';
  };

  root.innerHTML = `
    <div class="container">
      <header class="page-header">
        <h1 class="page-title">Katalog Anime &amp; Donghua</h1>
        <p class="page-desc">Jelajahi ${listRes.pagination.total} judul sub Indo HD berdasarkan genre, tipe, dan status rilis.</p>
      </header>

      <section class="filter-panel" aria-label="Filter katalog">
        <div class="filter-row">
          <input
            id="cat-search"
            class="input"
            type="search"
            placeholder="Cari judul, judul Mandarin/Jepang, atau studio..."
            value="${esc(q)}"
          />
          <select id="cat-type" class="select" aria-label="Tipe serial">
            <option value="" ${type === '' ? 'selected' : ''}>Semua Tipe</option>
            <option value="donghua" ${type === 'donghua' ? 'selected' : ''}>Donghua</option>
            <option value="anime" ${type === 'anime' ? 'selected' : ''}>Anime</option>
            <option value="movie" ${type === 'movie' ? 'selected' : ''}>Movie</option>
          </select>
          <select id="cat-status" class="select" aria-label="Status tayang">
            <option value="" ${status === '' ? 'selected' : ''}>Semua Status</option>
            <option value="ongoing" ${status === 'ongoing' ? 'selected' : ''}>Ongoing</option>
            <option value="completed" ${status === 'completed' ? 'selected' : ''}>Tamat</option>
          </select>
          <select id="cat-sort" class="select" aria-label="Urutkan berdasarkan">
            <option value="latest" ${sort === 'latest' ? 'selected' : ''}>Terbaru</option>
            <option value="popular" ${sort === 'popular' ? 'selected' : ''}>Terpopuler</option>
            <option value="rating" ${sort === 'rating' ? 'selected' : ''}>Rating Tertinggi</option>
            <option value="az" ${sort === 'az' ? 'selected' : ''}>Judul A–Z</option>
          </select>
        </div>

        <div class="chip-row wrap">
          <button class="chip ${!genre ? 'active' : ''}" data-genre="">Semua</button>
          ${genresRes.genres
            .map(
              (g) =>
                `<button class="chip ${genre === g.slug ? 'active' : ''}" data-genre="${esc(g.slug)}">${esc(g.name)} (${g.seriesCount ?? 0})</button>`
            )
            .join('')}
        </div>
      </section>

      ${
        listRes.items.length > 0
          ? `<div class="poster-grid">${listRes.items.map(renderSeriesCard).join('')}</div>`
          : `
            <div class="empty-state">
              <h3>Tidak ada judul yang cocok</h3>
              <p>Coba ubah kata kunci pencarian atau reset filter genre.</p>
              <a class="btn btn-secondary btn-sm" href="/catalog" data-link>Reset Filter</a>
            </div>
          `
      }

      ${
        listRes.pagination.totalPages > 1
          ? `
          <div class="pagination">
            <button class="btn btn-ghost btn-sm" id="pg-prev" ${page <= 1 ? 'disabled' : ''}>Sebelumnya</button>
            <span style="color:var(--text-secondary);font-size:0.88rem">Halaman ${page} dari ${listRes.pagination.totalPages}</span>
            <button class="btn btn-ghost btn-sm" id="pg-next" ${page >= listRes.pagination.totalPages ? 'disabled' : ''}>Berikutnya</button>
          </div>
        `
          : ''
      }
    </div>
  `;

  const searchInput = root.querySelector('#cat-search') as HTMLInputElement;
  let debounce: number | null = null;
  searchInput.addEventListener('input', () => {
    if (debounce) window.clearTimeout(debounce);
    debounce = window.setTimeout(() => {
      onNavigate(buildUrl({ q: searchInput.value.trim() }));
    }, 320);
  });

  const readCurrentFilters = () => ({
    q: searchInput.value.trim(),
    type: (root.querySelector('#cat-type') as HTMLSelectElement).value,
    status: (root.querySelector('#cat-status') as HTMLSelectElement).value,
    sort: (root.querySelector('#cat-sort') as HTMLSelectElement).value,
  });

  root.querySelector('#cat-type')?.addEventListener('change', (e) => {
    onNavigate(buildUrl({ ...readCurrentFilters(), type: (e.target as HTMLSelectElement).value }));
  });
  root.querySelector('#cat-status')?.addEventListener('change', (e) => {
    onNavigate(buildUrl({ ...readCurrentFilters(), status: (e.target as HTMLSelectElement).value }));
  });
  root.querySelector('#cat-sort')?.addEventListener('change', (e) => {
    onNavigate(buildUrl({ ...readCurrentFilters(), sort: (e.target as HTMLSelectElement).value }));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-genre]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onNavigate(buildUrl({ ...readCurrentFilters(), genre: btn.dataset.genre ?? '' }));
    });
  });

  root.querySelector('#pg-prev')?.addEventListener('click', () => {
    if (page > 1) onNavigate(buildUrl({ page: page - 1 }));
  });
  root.querySelector('#pg-next')?.addEventListener('click', () => {
    if (page < listRes.pagination.totalPages) onNavigate(buildUrl({ page: page + 1 }));
  });
}
