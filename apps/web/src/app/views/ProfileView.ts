import { apiRequest } from '../../shared/api';
import { setToken } from '../../shared/storage';
import type { PublicUser } from '../../shared/types';
import { esc, ICONS, showToast } from '../../shared/utils';

export async function renderProfileView(
  root: HTMLElement,
  user: PublicUser | null,
  onAuthChange: (nextUser: PublicUser | null) => void,
  onNavigate: (url: string) => void
): Promise<void> {
  if (!user) {
    let mode: 'login' | 'register' = 'login';

    const paintAuth = () => {
      root.innerHTML = `
        <div class="container">
          <div class="auth-wrap">
            <h1 style="margin:0 0 6px;font-size:1.5rem;font-weight:800">
              ${mode === 'login' ? 'Masuk ke DongStream' : 'Buat Akun DongStream'}
            </h1>
            <p style="margin:0 0 20px;color:var(--text-secondary);font-size:0.9rem">
              Sinkronkan bookmark dan riwayat tontonan di semua perangkat.
            </p>

            <div class="tabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr">
              <button class="tab-btn ${mode === 'login' ? 'active' : ''}" id="tab-login">Masuk</button>
              <button class="tab-btn ${mode === 'register' ? 'active' : ''}" id="tab-register">Daftar</button>
            </div>

            <form id="auth-form">
              ${
                mode === 'register'
                  ? `
                  <div class="field">
                    <label for="f-display">Nama Tampilan</label>
                    <input class="input" id="f-display" name="displayName" required placeholder="Contoh: Raka Pratama" />
                  </div>
                  <div class="field">
                    <label for="f-username">Username</label>
                    <input class="input" id="f-username" name="username" required pattern="[a-zA-Z0-9_.-]{3,30}" placeholder="raka_pratama" />
                  </div>
                `
                  : ''
              }
              <div class="field">
                <label for="f-email">${mode === 'login' ? 'Email atau Username' : 'Email'}</label>
                <input class="input" id="f-email" name="email" type="${mode === 'login' ? 'text' : 'email'}" required placeholder="penonton@dongstream.id" />
              </div>
              <div class="field">
                <label for="f-password">Kata Sandi</label>
                <input class="input" id="f-password" name="password" type="password" required minlength="6" placeholder="Minimal 6 karakter" />
              </div>
              <button class="btn btn-primary" type="submit" style="width:100%;margin-top:6px" id="auth-submit">
                ${mode === 'login' ? 'Masuk Sekarang' : 'Daftar Akun'}
              </button>
            </form>

            ${
              mode === 'login'
                ? `
                <div class="demo-box">
                  <strong style="color:var(--text-primary)">Akun Demo Siap Pakai:</strong>
                  <div style="display:flex;flex-wrap:wrap;gap:8px">
                    <button type="button" class="btn btn-secondary btn-sm" id="fill-user">Demo Penonton</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="fill-admin">Demo Admin</button>
                  </div>
                  <span>Penonton: <code>penonton@dongstream.id</code> / <code>User123!</code></span>
                  <span>Admin: <code>admin@dongstream.id</code> / <code>Admin123!</code></span>
                </div>
              `
                : ''
            }
          </div>
        </div>
      `;

      root.querySelector('#tab-login')?.addEventListener('click', () => {
        mode = 'login';
        paintAuth();
      });
      root.querySelector('#tab-register')?.addEventListener('click', () => {
        mode = 'register';
        paintAuth();
      });

      root.querySelector('#fill-user')?.addEventListener('click', () => {
        (root.querySelector('#f-email') as HTMLInputElement).value = 'penonton@dongstream.id';
        (root.querySelector('#f-password') as HTMLInputElement).value = 'User123!';
      });
      root.querySelector('#fill-admin')?.addEventListener('click', () => {
        (root.querySelector('#f-email') as HTMLInputElement).value = 'admin@dongstream.id';
        (root.querySelector('#f-password') as HTMLInputElement).value = 'Admin123!';
      });

      root.querySelector('#auth-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget as HTMLFormElement;
        const submitBtn = root.querySelector('#auth-submit') as HTMLButtonElement;
        submitBtn.disabled = true;
        try {
          const email = (form.querySelector('#f-email') as HTMLInputElement).value.trim();
          const password = (form.querySelector('#f-password') as HTMLInputElement).value;

          if (mode === 'login') {
            const res = await apiRequest<{ token: string; user: PublicUser }>('/api/auth/login', {
              method: 'POST',
              body: { identifier: email, password },
            });
            setToken(res.token);
            onAuthChange(res.user);
            showToast(`Selamat datang kembali, ${res.user.displayName}!`, 'success');
            onNavigate('/');
          } else {
            const displayName = (form.querySelector('#f-display') as HTMLInputElement).value.trim();
            const username = (form.querySelector('#f-username') as HTMLInputElement).value.trim();
            const res = await apiRequest<{ token: string; user: PublicUser }>(
              '/api/auth/register',
              {
                method: 'POST',
                body: { displayName, username, email, password },
              }
            );
            setToken(res.token);
            onAuthChange(res.user);
            showToast('Akun berhasil dibuat!', 'success');
            onNavigate('/');
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Gagal memproses akun.', 'error');
          submitBtn.disabled = false;
        }
      });
    };

    paintAuth();
    return;
  }

  root.innerHTML = `<div class="spinner-center"><div class="spinner"></div></div>`;
  const me = await apiRequest<{
    user: PublicUser;
    stats: { bookmarkCount: number; historyCount: number };
  }>('/api/auth/me');

  const u = me.user;
  const initials = u.displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  root.innerHTML = `
    <div class="container">
      <div class="auth-wrap" style="max-width:620px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:16px;margin-bottom:22px">
          <div class="avatar-circle" style="width:62px;height:62px;font-size:1.35rem;background:${esc(u.avatarColor)}">
            ${esc(initials || 'U')}
          </div>
          <div style="flex:1;min-width:160px">
            <h1 style="margin:0;font-size:1.35rem;font-weight:800">${esc(u.displayName)}</h1>
            <p style="margin:2px 0 6px;color:var(--text-muted);font-size:0.88rem">@${esc(u.username)} • ${esc(u.email)}</p>
            <span class="badge ${u.role === 'admin' ? 'badge-movie' : 'badge-ongoing'}">${u.role === 'admin' ? 'Administrator' : 'Member'}</span>
          </div>
          <button class="btn btn-danger btn-sm" id="logout-btn">Keluar</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:22px">
          <a class="demo-box" style="margin-top:0;text-align:center" href="/library" data-link>
            <strong style="font-size:1.5rem;color:var(--text-primary)">${me.stats.bookmarkCount}</strong>
            <span>Bookmark Tersimpan</span>
          </a>
          <a class="demo-box" style="margin-top:0;text-align:center" href="/library?tab=history" data-link>
            <strong style="font-size:1.5rem;color:var(--text-primary)">${me.stats.historyCount}</strong>
            <span>Episode Ditonton</span>
          </a>
        </div>

        ${
          u.role === 'admin'
            ? `
            <a class="btn btn-primary" href="/admin" style="width:100%;margin-bottom:22px">
              ${ICONS.shield} <span>Buka Admin Panel CMS</span>
            </a>
          `
            : ''
        }

        <h2 style="margin:0 0 12px;font-size:1rem;font-weight:800">Ubah Profil</h2>
        <form id="profile-form" style="margin-bottom:24px">
          <div class="field">
            <label for="p-display">Nama Tampilan</label>
            <input class="input" id="p-display" value="${esc(u.displayName)}" required />
          </div>
          <div class="field">
            <label for="p-color">Warna Avatar</label>
            <input class="input" id="p-color" type="color" value="${esc(u.avatarColor)}" style="height:40px;padding:4px 8px;width:90px" />
          </div>
          <button class="btn btn-secondary btn-sm" type="submit">Simpan Profil</button>
        </form>

        <h2 style="margin:0 0 12px;font-size:1rem;font-weight:800">Ganti Kata Sandi</h2>
        <form id="password-form">
          <div class="field">
            <label for="pw-cur">Kata Sandi Saat Ini</label>
            <input class="input" id="pw-cur" type="password" required />
          </div>
          <div class="field">
            <label for="pw-new">Kata Sandi Baru</label>
            <input class="input" id="pw-new" type="password" minlength="6" required />
          </div>
          <button class="btn btn-secondary btn-sm" type="submit">Perbarui Kata Sandi</button>
        </form>
      </div>
    </div>
  `;

  root.querySelector('#logout-btn')?.addEventListener('click', () => {
    setToken(null);
    onAuthChange(null);
    showToast('Anda telah keluar.', 'info');
    onNavigate('/');
  });

  root.querySelector('#profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const displayName = (root.querySelector('#p-display') as HTMLInputElement).value.trim();
      const avatarColor = (root.querySelector('#p-color') as HTMLInputElement).value;
      const res = await apiRequest<{ user: PublicUser }>('/api/auth/profile', {
        method: 'PATCH',
        body: { displayName, avatarColor },
      });
      onAuthChange(res.user);
      showToast('Profil berhasil diperbarui.', 'success');
      void renderProfileView(root, res.user, onAuthChange, onNavigate);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui profil.', 'error');
    }
  });

  root.querySelector('#password-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const currentPassword = (root.querySelector('#pw-cur') as HTMLInputElement).value;
      const newPassword = (root.querySelector('#pw-new') as HTMLInputElement).value;
      await apiRequest('/api/auth/password', {
        method: 'PATCH',
        body: { currentPassword, newPassword },
      });
      (e.currentTarget as HTMLFormElement).reset();
      showToast('Kata sandi berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengganti kata sandi.', 'error');
    }
  });
}
