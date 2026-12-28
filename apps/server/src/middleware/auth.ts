import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { PublicUser, UserRecord, UserRole } from '../types.ts';
import { AppError } from '../utils/http.ts';
import type { RequestContext } from '../utils/http.ts';

const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export interface JwtPayload {
  sub: number;
  username: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  let base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf8');
}

export function signToken(user: Pick<PublicUser, 'id' | 'username' | 'role'>, secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      username: user.username,
      role: user.role,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  );
  const signingInput = `${header}.${payload}`;
  const sig = crypto.createHmac('sha256', secret).update(signingInput).digest();
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

export function verifyToken(token: string, secret: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(signingInput).digest()
  );

  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(payloadB64)) as JwtPayload;
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp < now) {
      return null;
    }
    if (typeof payload.sub !== 'number') {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function toPublicUser(row: UserRecord): PublicUser {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    avatarColor: row.avatar_color,
    role: row.role,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  };
}

export function resolveUserFromRequest(
  ctx: RequestContext,
  db: DatabaseSync,
  jwtSecret: string
): PublicUser | null {
  const header = ctx.req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;
  const payload = verifyToken(token, jwtSecret);
  if (!payload) return null;

  const row = db
    .prepare(
      `SELECT id, username, email, password_hash, display_name, avatar_color, role, is_active, created_at
       FROM users WHERE id = ?`
    )
    .get(payload.sub) as UserRecord | undefined;

  if (!row || row.is_active !== 1) return null;
  return toPublicUser(row);
}

export function requireAuth(ctx: RequestContext): PublicUser {
  if (!ctx.user) {
    throw new AppError(401, 'Silakan masuk terlebih dahulu.', 'UNAUTHORIZED');
  }
  return ctx.user;
}

export function requireAdmin(ctx: RequestContext): PublicUser {
  const user = requireAuth(ctx);
  if (user.role !== 'admin') {
    throw new AppError(403, 'Akses ditolak. Hanya admin yang diizinkan.', 'FORBIDDEN');
  }
  return user;
}
