import { apiRequest } from '../shared/api';
import { getToken, setToken } from '../shared/storage';
import type { PublicUser } from '../shared/types';
import { esc, ICONS } from '../shared/utils';
import { renderCatalogView } from './views/CatalogView';
import { renderDetailView } from './views/DetailView';
import { renderHomeView } from './views/HomeView';
import { renderLibraryView } from './views/LibraryView';
import { renderProfileView } from './views/ProfileView';
import { renderScheduleView } from './views/ScheduleView';
import { renderWatchView } from './views/WatchView';

let currentUser: PublicUser | null = null;
let activeCleanup: Array<() => void> = [];

const appEl = document.getElementById('app')!;

function runCleanups(): void {
  while (activeCleanup.length > 0) {
    const fn = activeCleanup.pop();
    try {
      fn?.();
    } catch {
      // ignore cleanup error
    }
  }
}

function registerCleanup(fn: () => void): void {
  activeCleanup.push(fn);
}

function renderShell(pathname: string): HTMLElement {
  const isActive = (prefix: string) =>
    prefix === '/' ? pathname === '/' : pathname.startsWith(prefix);

  const initials = currentUser
    ? currentUser.displayName
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('')
    : '';

  appEl.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="container topbar-inner">
          <a class="brand" href="/" data-link>
            <img class="brand-mark" src="/assets/icon.svg" alt="DongStream" />
            <span>Dong<span class="brand-accent">Stream</span></span>
          </a>

          <nav class="desktop-nav" aria-label="Navigasi utama">
            <a class="nav-link ${isActive('/') ? 'active' : ''}" href="/" data-link>Beranda</a>
            <a class="nav-link ${isActive('/catalog') ? 'active' : ''}" href="/catalog" data-link>Katalog</a>
            <a class="nav-link ${isActive('/schedule') ? 'active' : ''}" href="/schedule" data-link>Jadwal</a>
            <a class="nav-link ${isActive('/library') ? 'active' : ''}" href="/library" data-link>Koleksi</a>
          </nav>

          <div class="topbar-spacer"></div>

          <form class="topbar-search" id="global-search-form" role="search">
            <span class="search-ico">${ICONS.search}</span>
            <input id="global-search-input" type="search" placeholder="Cari anime atau donghua..." aria-label="Cari serial" />
          </form>

          <div class="topbar-actions">
            <a class="icon-btn" href="/catalog" data-link aria-label="Cari katalog" id="mobile-search-trigger">${ICONS.search}</a>
            ${
              currentUser?.role === 'admin'
                ? `<a class="admin-pill" href="/admin">${ICONS.shield}<span>Admin CMS</span></a>`
                : ''
            }
            ${
              currentUser
                ? `
                <a class="avatar-btn" href="/profile" data-link aria-label="Profil akun">
                  <span class="avatar-circle" style="background:${esc(currentUser.avatarColor)}">${esc(initials || 'U')}</span>
                  <span class="avatar-name">${esc(currentUser.displayName)}</span>
                </a>
              `
                : `<a class="btn btn-primary btn-sm" href="/profile" data-link>Masuk</a>`
            }
          </div>
        </div>
      </header>

      <main class="main-content" id="view-root"></main>

      <footer class="footer">
        <div class="container footer-inner">
          <div>
            <strong style="color:var(--text-primary)">DongStream</strong> — Ekosistem Streaming Anime &amp; Donghua Sub Indo (Web, Admin CMS, Backend API &amp; Flutter Android).
          </div>
          <div style="display:flex;gap:16px;flex-wrap:wrap">
            <a href="/catalog" data-link>Katalog</a>
            <a href="/schedule" data-link>Jadwal Rilis</a>
            <a href="/library" data-link>Bookmark &amp; Riwayat</a>
            <a href="/admin">Admin CMS</a>
          </div>
        </div>
      </footer>

      <nav class="bottom-nav" aria-label="Navigasi seluler">
        <a class="bottom-nav-item ${isActive('/') ? 'active' : ''}" href="/" data-link>
          ${ICONS.home}<span>Beranda</span>
        </a>
        <a class="bottom-nav-item ${isActive('/catalog') ? 'active' : ''}" href="/catalog" data-link>
          ${ICONS.grid}<span>Katalog</span>
        </a>
        <a class="bottom-nav-item ${isActive('/schedule') ? 'active' : ''}" href="/schedule" data-link>
          ${ICONS.calendar}<span>Jadwal</span>
        </a>
        <a class="bottom-nav-item ${isActive('/library') ? 'active' : ''}" href="/library" data-link>
          ${ICONS.bookmark}<span>Koleksi</span>
        </a>
      </nav>
    </div>
  `;

  const searchForm = appEl.querySelector('#global-search-form') as HTMLFormElement;
  searchForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (appEl.querySelector('#global-search-input') as HTMLInputElement).value.trim();
    navigate(val ? `/catalog?q=${encodeURIComponent(val)}` : '/catalog');
  });

  // Hide mobile search icon on wide screens where inline search box shows
  const mobileSearch = appEl.querySelector('#mobile-search-trigger') as HTMLElement | null;
  if (mobileSearch && window.innerWidth >= 960) {
    mobileSearch.style.display = 'none';
  }

  return appEl.querySelector('#view-root') as HTMLElement;
}

async function route(rawPath?: string): Promise<void> {
  runCleanups();
  const targetUrl = new URL(rawPath ?? window.location.href, window.location.origin);
  const pathname = targetUrl.pathname;
  const query = targetUrl.searchParams;
  const viewRoot = renderShell(pathname);

  try {
    if (pathname === '/') {
      document.title = 'DongStream — Nonton Anime & Donghua Sub Indo HD';
      await renderHomeView(viewRoot, currentUser, registerCleanup);
    } else if (pathname === '/catalog') {
      document.title = 'Katalog Anime & Donghua — DongStream';
      await renderCatalogView(viewRoot, query, navigate);
    } else if (pathname === '/schedule') {
      document.title = 'Jadwal Rilis Mingguan — DongStream';
      await renderScheduleView(viewRoot);
    } else if (pathname === '/library') {
      document.title = 'Koleksi & Riwayat Nonton — DongStream';
      await renderLibraryView(viewRoot, query, currentUser, navigate);
    } else if (pathname === '/profile') {
      document.title = 'Akun Pengguna — DongStream';
      await renderProfileView(
        viewRoot,
        currentUser,
        (next) => {
          currentUser = next;
        },
        navigate
      );
    } else if (pathname.startsWith('/series/')) {
      const slug = decodeURIComponent(pathname.slice('/series/'.length).replace(/\/+$/, ''));
      document.title = 'Detail Serial — DongStream';
      await renderDetailView(viewRoot, slug, currentUser);
    } else if (pathname.startsWith('/watch/')) {
      const epId = Number(pathname.slice('/watch/'.length).replace(/\/+$/, ''));
      document.title = 'Pemutar Video HD — DongStream';
      if (!Number.isInteger(epId) || epId <= 0) {
        viewRoot.innerHTML = `<div class="container" style="padding-top:40px"><div class="empty-state"><h3>Episode tidak valid</h3><a class="btn btn-primary btn-sm" href="/" data-link>Kembali ke Beranda</a></div></div>`;
        return;
      }
      await renderWatchView(viewRoot, epId, currentUser, navigate, registerCleanup);
    } else {
      viewRoot.innerHTML = `
        <div class="container" style="padding-top:48px">
          <div class="empty-state">
            <h3>Halaman tidak ditemukan (404)</h3>
            <p>Alamat <code>${esc(pathname)}</code> tidak tersedia.</p>
            <a class="btn btn-primary btn-sm" href="/" data-link>Kembali ke Beranda</a>
          </div>
        </div>
      `;
    }
  } catch (err) {
    viewRoot.innerHTML = `
      <div class="container" style="padding-top:48px">
        <div class="empty-state">
          <h3>Gagal memuat halaman</h3>
          <p>${esc(err instanceof Error ? err.message : 'Terjadi kesalahan jaringan.')}</p>
          <a class="btn btn-primary btn-sm" href="/" data-link>Kembali ke Beranda</a>
        </div>
      </div>
    `;
  }
}

export function navigate(url: string): void {
  const full = new URL(url, window.location.origin);
  if (full.pathname.startsWith('/admin')) {
    window.location.href = full.toString();
    return;
  }
  if (full.href !== window.location.href) {
    window.history.pushState({}, '', full.pathname + full.search);
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
  void route(full.href);
}

async function bootstrap(): Promise<void> {
  if (getToken()) {
    try {
      const me = await apiRequest<{ user: PublicUser }>('/api/auth/me');
      currentUser = me.user;
    } catch {
      setToken(null);
      currentUser = null;
    }
  }

  document.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[data-link]');
    if (!target) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || target.target === '_blank') return;
    e.preventDefault();
    navigate(target.getAttribute('href') ?? '/');
  });

  window.addEventListener('popstate', () => {
    void route(window.location.href);
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  await route(window.location.href);
}

void bootstrap();
