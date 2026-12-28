import type { DatabaseSync } from 'node:sqlite';
import type { AppConfig } from '../config.ts';
import {
  hashPassword,
  requireAuth,
  signToken,
  toPublicUser,
  verifyPassword,
} from '../middleware/auth.ts';
import { readJsonBody } from '../middleware/security.ts';
import type { UserRecord } from '../types.ts';
import { AppError, sendJson } from '../utils/http.ts';
import type { Router } from '../utils/http.ts';

const AVATAR_COLORS = ['#E53935', '#F5A623', '#2E7D32', '#0288D1', '#C2185B', '#D84315'];

export function registerAuthRoutes(router: Router, db: DatabaseSync, config: AppConfig): void {
  router.post('/api/auth/register', async (ctx) => {
    const body = await readJsonBody<{
      username?: string;
      email?: string;
      password?: string;
      displayName?: string;
    }>(ctx.req);

    const username = (body.username ?? '').trim();
    const email = (body.email ?? '').trim().toLowerCase();
    const password = body.password ?? '';
    const displayName = (body.displayName ?? username).trim();

    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
      throw new AppError(
        400,
        'Username harus 3–30 karakter (huruf, angka, titik, strip, atau underscore).',
        'INVALID_USERNAME'
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError(400, 'Format email tidak valid.', 'INVALID_EMAIL');
    }
    if (password.length < 6) {
      throw new AppError(400, 'Kata sandi minimal 6 karakter.', 'WEAK_PASSWORD');
    }

    const exists = db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .get(username, email) as { id: number } | undefined;
    if (exists) {
      throw new AppError(409, 'Username atau email sudah terdaftar.', 'USER_EXISTS');
    }

    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)] ?? '#E53935';
    const result = db
      .prepare(
        `INSERT INTO users (username, email, password_hash, display_name, avatar_color, role)
         VALUES (?, ?, ?, ?, ?, 'user')`
      )
      .run(username, email, hashPassword(password), displayName.slice(0, 60), color);

    const userRow = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as UserRecord;
    const user = toPublicUser(userRow);
    const token = signToken(user, config.jwtSecret);

    sendJson(ctx.res, 201, { token, user });
  });

  router.post('/api/auth/login', async (ctx) => {
    const body = await readJsonBody<{
      identifier?: string;
      email?: string;
      username?: string;
      password?: string;
    }>(ctx.req);

    const identifier = (body.identifier ?? body.email ?? body.username ?? '').trim();
    const password = body.password ?? '';

    if (!identifier || !password) {
      throw new AppError(400, 'Email/username dan kata sandi wajib diisi.', 'MISSING_CREDENTIALS');
    }

    const row = db
      .prepare('SELECT * FROM users WHERE email = ? OR username = ?')
      .get(identifier, identifier) as UserRecord | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      throw new AppError(401, 'Email/username atau kata sandi salah.', 'INVALID_CREDENTIALS');
    }
    if (row.is_active !== 1) {
      throw new AppError(403, 'Akun ini sedang dinonaktifkan oleh administrator.', 'ACCOUNT_DISABLED');
    }

    const user = toPublicUser(row);
    const token = signToken(user, config.jwtSecret);
    sendJson(ctx.res, 200, { token, user });
  });

  router.get('/api/auth/me', (ctx) => {
    const user = requireAuth(ctx);
    const bookmarkCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM bookmarks WHERE user_id = ?').get(user.id) as {
        cnt: number;
      }
    ).cnt;
    const historyCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM watch_history WHERE user_id = ?').get(user.id) as {
        cnt: number;
      }
    ).cnt;
    sendJson(ctx.res, 200, { user, stats: { bookmarkCount, historyCount } });
  });

  router.patch('/api/auth/profile', async (ctx) => {
    const user = requireAuth(ctx);
    const body = await readJsonBody<{ displayName?: string; avatarColor?: string }>(ctx.req);
    const displayName = (body.displayName ?? user.displayName).trim().slice(0, 60);
    const avatarColor = /^#[0-9a-fA-F]{6}$/.test(body.avatarColor ?? '')
      ? body.avatarColor!
      : user.avatarColor;

    if (!displayName) {
      throw new AppError(400, 'Nama tampilan tidak boleh kosong.', 'INVALID_DISPLAY_NAME');
    }

    db.prepare('UPDATE users SET display_name = ?, avatar_color = ? WHERE id = ?').run(
      displayName,
      avatarColor,
      user.id
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as UserRecord;
    sendJson(ctx.res, 200, { user: toPublicUser(updated) });
  });

  router.patch('/api/auth/password', async (ctx) => {
    const user = requireAuth(ctx);
    const body = await readJsonBody<{ currentPassword?: string; newPassword?: string }>(ctx.req);
    const currentPassword = body.currentPassword ?? '';
    const newPassword = body.newPassword ?? '';

    if (newPassword.length < 6) {
      throw new AppError(400, 'Kata sandi baru minimal 6 karakter.', 'WEAK_PASSWORD');
    }
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as UserRecord;
    if (!verifyPassword(currentPassword, row.password_hash)) {
      throw new AppError(400, 'Kata sandi saat ini tidak sesuai.', 'INVALID_PASSWORD');
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword(newPassword),
      user.id
    );
    sendJson(ctx.res, 200, { ok: true, message: 'Kata sandi berhasil diperbarui.' });
  });
}
