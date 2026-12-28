// DongStream — Cloudflare Workers + D1 Edge Backend & Native Streaming Proxy
// Zero npm dependencies; 100% API parity with apps/server.

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<{ meta?: { last_row_id?: number; changes?: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
  MEDIA_ORIGIN: string;
}

type SeriesType = 'donghua' | 'anime' | 'movie';
type SeriesStatus = 'ongoing' | 'completed';
type UserRole = 'user' | 'admin';
type VideoFormat = 'mp4' | 'hls';

interface PublicUser {
  id: number;
  username: string;
  email: string;
  displayName: string;
  avatarColor: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

interface UserRecord {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  display_name: string;
  avatar_color: string;
  role: UserRole;
  is_active: number;
  created_at: string;
}

interface Genre {
  id: number;
  name: string;
  slug: string;
}

interface WorkerContext {
  request: Request;
  env: Env;
  url: URL;
  method: string;
  pathname: string;
  params: Record<string, string>;
  query: URLSearchParams;
  user: PublicUser | null;
}

class AppError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, message: string, code = 'ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const DAY_NAMES: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};

const AVATAR_COLORS = ['#E53935', '#F5A623', '#2E7D32', '#0288D1', '#C2185B', '#D84315'];
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_D1_UPLOAD_BYTES = 1_572_864; // 1.5 MB safe limit for D1 row storage

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  '.mp4',
  '.m3u8',
  '.ts',
  '.vtt',
  '.srt',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.ts': 'video/mp2t',
  '.vtt': 'text/vtt; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const EMBED_BLOCK_PATTERNS = [
  /<iframe/i,
  /<embed/i,
  /<script/i,
  /^javascript:/i,
  /^data:text\/html/i,
  /\/embed\//i,
  /player\.php/i,
  /\/e\//i,
  /\biframe\b/i,
  /watch\?v=/i,
  /\bdood(stream|cdn)?\./i,
  /\bstreamtape\./i,
  /\bfilemoon\./i,
  /\bmixdrop\./i,
  /blogger\.com\/video\.g/i,
];

const SERIES_SELECT_WITH_LATEST = `
  SELECT
    s.*,
    (SELECT e.id FROM episodes e WHERE e.series_id = s.id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_id,
    (SELECT e.episode_number FROM episodes e WHERE e.series_id = s.id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_number,
    (SELECT e.title FROM episodes e WHERE e.series_id = s.id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_title,
    (SELECT e.created_at FROM episodes e WHERE e.series_id = s.id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_created_at
  FROM series s
`;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getSecurityHeaders(extra?: Record<string, string>): Headers {
  const headers = new Headers();
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, Range');
  headers.set('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      headers.set(k, v);
    }
  }
  return headers;
}

function jsonResponse(status: number, data: unknown): Response {
  const headers = getSecurityHeaders({ 'Content-Type': 'application/json; charset=utf-8' });
  return new Response(JSON.stringify(data), { status, headers });
}

function errorResponse(err: unknown): Response {
  if (err instanceof AppError) {
    return jsonResponse(err.statusCode, { error: err.message, code: err.code });
  }
  const message = err instanceof Error ? err.message : 'Internal server error';
  console.error('[DongStream][Worker Error]', message);
  return jsonResponse(500, { error: message, code: 'INTERNAL_ERROR' });
}

function getExtname(pathStr: string): string {
  const lastSlash = pathStr.lastIndexOf('/');
  const base = lastSlash >= 0 ? pathStr.slice(lastSlash + 1) : pathStr;
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot).toLowerCase() : '';
}

function getMimeType(filePath: string): string {
  return MIME_BY_EXT[getExtname(filePath)] ?? 'application/octet-stream';
}

function sanitizeFilename(rawName: string): string {
  const base = rawName.replace(/\\/g, '/').split('/').pop() ?? 'file.bin';
  return base
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function getWibDayNumber(date: Date = new Date()): number {
  const wibTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const utcDay = wibTime.getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

function computeProgressPercent(positionSeconds: number, durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((positionSeconds / durationSeconds) * 100)));
}

function isWebVtt(content: string): boolean {
  return content.replace(/^\uFEFF/, '').trimStart().startsWith('WEBVTT');
}

function srtToVtt(raw: string): string {
  const normalized = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
  if (!normalized) return 'WEBVTT\n\n';
  if (normalized.startsWith('WEBVTT')) return normalized + '\n';
  const converted = normalized
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
    .replace(/(\d{2}:\d{2}),(\d{3})/g, '00:$1.$2');
  return `WEBVTT\n\n${converted}\n`;
}

function normalizeSubtitleContent(raw: string, filenameOrExt = ''): string {
  const lower = filenameOrExt.toLowerCase();
  if (lower.endsWith('.vtt') || isWebVtt(raw)) {
    const clean = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    return clean.startsWith('WEBVTT') ? clean + '\n' : `WEBVTT\n\n${clean}\n`;
  }
  return srtToVtt(raw);
}

// Binary & Web Crypto Helpers

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i]!.toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function base64UrlEncode(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Uint8Array {
  let b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  return base64ToBytes(b64);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

function randomHex(byteLen: number): string {
  const buf = new Uint8Array(byteLen);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

async function hashPassword(plain: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const key = await crypto.subtle.importKey('raw', textEncoder.encode(plain), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 10000, hash: 'SHA-256' },
    key,
    256
  );
  return `pbkdf2$10000$${bytesToHex(saltBytes)}$${bytesToHex(new Uint8Array(derived))}`;
}

async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations <= 0 || iterations > 200000) return false;
  const saltBytes = hexToBytes(parts[2] ?? '');
  const expected = hexToBytes(parts[3] ?? '');
  if (saltBytes.length === 0 || expected.length === 0) return false;

  const key = await crypto.subtle.importKey('raw', textEncoder.encode(plain), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
      key,
      expected.length * 8
    )
  );
  return timingSafeEqual(derived, expected);
}

async function signJwt(user: PublicUser, secret: string): Promise<string> {
  const header = base64UrlEncode(textEncoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
  const payload = base64UrlEncode(
    textEncoder.encode(
      JSON.stringify({
        sub: user.id,
        role: user.role,
        username: user.username,
        exp,
      })
    )
  );
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, textEncoder.encode(signingInput))
  );
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

async function verifyJwt(
  token: string,
  secret: string
): Promise<{ sub: number; role: UserRole; exp: number } | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const signingInput = `${parts[0]}.${parts[1]}`;
    const providedSig = base64UrlDecode(parts[2]!);
    const key = await crypto.subtle.importKey(
      'raw',
      textEncoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const expectedSig = new Uint8Array(
      await crypto.subtle.sign('HMAC', key, textEncoder.encode(signingInput))
    );
    if (!timingSafeEqual(providedSig, expectedSig)) return null;

    const payload = JSON.parse(textDecoder.decode(base64UrlDecode(parts[1]!))) as {
      sub?: number;
      role?: UserRole;
      exp?: number;
    };
    if (!payload.sub || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { sub: Number(payload.sub), role: payload.role ?? 'user', exp: payload.exp };
  } catch {
    return null;
  }
}

function toPublicUser(row: UserRecord): PublicUser {
  return {
    id: Number(row.id),
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    avatarColor: row.avatar_color,
    role: row.role,
    isActive: Number(row.is_active) === 1,
    createdAt: row.created_at,
  };
}

async function resolveUser(request: Request, env: Env): Promise<PublicUser | null> {
  const authHeader = request.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const claims = await verifyJwt(token, env.JWT_SECRET);
  if (!claims) return null;
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1')
    .bind(claims.sub)
    .first<UserRecord>();
  return row ? toPublicUser(row) : null;
}

function requireAuth(ctx: WorkerContext): PublicUser {
  if (!ctx.user) {
    throw new AppError(401, 'Silakan masuk terlebih dahulu.', 'UNAUTHORIZED');
  }
  return ctx.user;
}

function requireAdmin(ctx: WorkerContext): PublicUser {
  const user = requireAuth(ctx);
  if (user.role !== 'admin') {
    throw new AppError(403, 'Akses ditolak. Diperlukan hak administrator.', 'FORBIDDEN');
  }
  return user;
}

async function readJsonBody<T = Record<string, unknown>>(request: Request): Promise<T> {
  const contentLen = Number(request.headers.get('Content-Length') ?? '0');
  if (contentLen > MAX_JSON_BYTES) {
    throw new AppError(413, 'Ukuran data melebihi batas maksimum.', 'PAYLOAD_TOO_LARGE');
  }
  const text = (await request.text()).trim();
  if (text.length > MAX_JSON_BYTES) {
    throw new AppError(413, 'Ukuran data melebihi batas maksimum.', 'PAYLOAD_TOO_LARGE');
  }
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AppError(400, 'Format JSON tidak valid.', 'INVALID_JSON');
  }
}

function ensurePositiveInt(raw: string | undefined, label: string): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, `${label} tidak valid.`, 'INVALID_ID');
  }
  return n;
}

function validateDirectStreamUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new AppError(400, 'URL sumber video wajib diisi.', 'MISSING_URL');
  }
  const isInternalPath = trimmed.startsWith('/api/media/') || trimmed.startsWith('/uploads/');
  if (isInternalPath) {
    if (/[<>]/.test(trimmed) || /\.\./.test(trimmed)) {
      throw new AppError(400, 'Path sumber video internal tidak valid.', 'INVALID_STREAM_URL');
    }
    return trimmed;
  }
  for (const pattern of EMBED_BLOCK_PATTERNS) {
    if (pattern.test(trimmed)) {
      throw new AppError(
        400,
        'URL embed/iframe pihak ketiga tidak diizinkan. Gunakan link stream langsung (.mp4 / .m3u8) atau upload file MP4 agar pemutaran tetap di dalam Web & APK tanpa iklan mengganggu.',
        'EMBED_NOT_ALLOWED'
      );
    }
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError(
      400,
      'Format URL sumber video tidak valid. Gunakan /api/media/..., /uploads/..., atau URL http(s) langsung.',
      'INVALID_STREAM_URL'
    );
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError(400, 'Protokol URL harus http:// atau https://.', 'INVALID_STREAM_URL');
  }
  return parsed.toString();
}

function validateSafeRelativePath(rawRel: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawRel);
  } catch {
    throw new AppError(400, 'Path tidak valid.', 'INVALID_PATH');
  }
  const cleaned = decoded.replace(/^\/+/, '');
  if (
    !cleaned ||
    cleaned.includes('..') ||
    cleaned.includes('\\') ||
    cleaned.includes('\0') ||
    /[<>]/.test(cleaned)
  ) {
    throw new AppError(403, 'Akses path tidak diizinkan.', 'PATH_TRAVERSAL');
  }
  return cleaned;
}

// D1 Row Mappers

async function loadGenresForSeriesIds(
  db: D1Database,
  seriesIds: number[]
): Promise<Map<number, Genre[]>> {
  const map = new Map<number, Genre[]>();
  if (seriesIds.length === 0) return map;
  const placeholders = seriesIds.map(() => '?').join(',');
  const res = await db
    .prepare(
      `SELECT sg.series_id, g.id, g.name, g.slug
       FROM series_genres sg
       INNER JOIN genres g ON g.id = sg.genre_id
       WHERE sg.series_id IN (${placeholders})
       ORDER BY g.name ASC`
    )
    .bind(...seriesIds)
    .all<{ series_id: number; id: number; name: string; slug: string }>();

  for (const row of res.results ?? []) {
    const sid = Number(row.series_id);
    const list = map.get(sid) ?? [];
    list.push({ id: Number(row.id), name: row.name, slug: row.slug });
    map.set(sid, list);
  }
  return map;
}

async function mapSeriesRows(db: D1Database, rows: Array<Record<string, unknown>>) {
  const ids = rows.map((r) => Number(r.id));
  const genresMap = await loadGenresForSeriesIds(db, ids);
  return rows.map((r) => ({
    id: Number(r.id),
    title: r.title as string,
    altTitle: (r.alt_title as string | null) ?? null,
    slug: r.slug as string,
    synopsis: (r.synopsis as string) ?? '',
    type: r.type as SeriesType,
    status: r.status as SeriesStatus,
    releaseYear: Number(r.release_year),
    rating: Number(r.rating),
    studio: r.studio as string,
    posterUrl: r.poster_url as string,
    bannerUrl: (r.banner_url as string | null) ?? null,
    scheduleDay: r.schedule_day != null ? Number(r.schedule_day) : null,
    scheduleTime: (r.schedule_time as string | null) ?? null,
    totalEpisodes: Number(r.total_episodes),
    viewsCount: Number(r.views_count),
    genres: genresMap.get(Number(r.id)) ?? [],
    latestEpisodeId: r.latest_episode_id != null ? Number(r.latest_episode_id) : null,
    latestEpisodeNumber: r.latest_episode_number != null ? Number(r.latest_episode_number) : null,
    latestEpisodeTitle: (r.latest_episode_title as string | null) ?? null,
    latestEpisodeCreatedAt: (r.latest_episode_created_at as string | null) ?? null,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  }));
}

function mapEpisodeRow(
  row: Record<string, unknown>,
  progress?: Record<string, unknown> | null
) {
  return {
    id: Number(row.id),
    seriesId: Number(row.series_id),
    episodeNumber: Number(row.episode_number),
    title: row.title as string,
    synopsis: (row.synopsis as string | null) ?? null,
    thumbnailUrl: (row.thumbnail_url as string | null) ?? null,
    durationSeconds: Number(row.duration_seconds),
    releaseDate: row.release_date as string,
    viewsCount: Number(row.views_count),
    createdAt: row.created_at as string,
    progress: progress ?? null,
  };
}

function mapVideoSourceRow(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    episodeId: Number(row.episode_id),
    serverName: row.server_name as string,
    quality: row.quality as string,
    format: row.format as VideoFormat,
    url: row.url as string,
    isDefault: Number(row.is_default) === 1,
  };
}

function mapSubtitleRow(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    episodeId: Number(row.episode_id),
    language: row.language as string,
    label: row.label as string,
    url: row.url as string,
    isDefault: Number(row.is_default) === 1,
  };
}

async function syncSeriesEpisodeCount(db: D1Database, seriesId: number): Promise<void> {
  await db
    .prepare(
      `UPDATE series
       SET total_episodes = (SELECT COUNT(*) FROM episodes WHERE series_id = ?),
           updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
       WHERE id = ?`
    )
    .bind(seriesId, seriesId)
    .run();
}

async function saveUploadedToD1(
  db: D1Database,
  originalName: string,
  bytes: Uint8Array,
  folder = ''
): Promise<{ filename: string; url: string; sizeBytes: number }> {
  const safeBase = sanitizeFilename(originalName || 'file.bin');
  const rawExt = getExtname(safeBase);
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(rawExt)) {
    throw new AppError(
      400,
      `Ekstensi file ${rawExt || '(kosong)'} tidak didukung. Gunakan: ${Array.from(ALLOWED_UPLOAD_EXTENSIONS).join(', ')}`,
      'UNSUPPORTED_FILE_TYPE'
    );
  }

  let finalExt = rawExt;
  let finalBytes = bytes;
  if (rawExt === '.srt' || rawExt === '.vtt') {
    const vttText = normalizeSubtitleContent(textDecoder.decode(bytes), rawExt);
    finalBytes = textEncoder.encode(vttText);
    finalExt = '.vtt';
  }

  if (finalBytes.length > MAX_D1_UPLOAD_BYTES) {
    throw new AppError(
      413,
      'Ukuran file upload langsung melebihi batas 1.5 MB pada penyimpanan D1. Untuk video besar, masukkan URL langsung (.mp4/.m3u8).',
      'PAYLOAD_TOO_LARGE'
    );
  }

  const stem = safeBase.slice(0, safeBase.length - rawExt.length).slice(0, 40) || 'asset';
  const unique = `${Date.now()}-${randomHex(4)}-${stem}${finalExt}`;
  const cleanFolder = folder ? sanitizeFilename(folder) : '';
  const relPath = cleanFolder ? `${cleanFolder}/${unique}` : unique;
  const contentType = getMimeType(unique);
  const dataBase64 = bytesToBase64(finalBytes);

  await db
    .prepare(
      `INSERT INTO uploaded_files (path, content_type, data_base64, size_bytes)
       VALUES (?, ?, ?, ?)`
    )
    .bind(relPath, contentType, dataBase64, finalBytes.length)
    .run();

  return {
    filename: unique,
    url: `/uploads/${relPath}`,
    sizeBytes: finalBytes.length,
  };
}

// Simple Pattern Router

type RouteHandler = (ctx: WorkerContext) => Promise<Response>;

interface CompiledRoute {
  method: string;
  keys: string[];
  regex: RegExp;
  handler: RouteHandler;
}

class WorkerRouter {
  routes: CompiledRoute[] = [];

  add(method: string, pattern: string, handler: RouteHandler): void {
    const keys: string[] = [];
    const escaped = pattern
      .split('/')
      .map((seg) => {
        if (seg.startsWith(':')) {
          keys.push(seg.slice(1));
          return '([^/]+)';
        }
        return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      })
      .join('/');
    this.routes.push({
      method: method.toUpperCase(),
      keys,
      regex: new RegExp(`^${escaped}$`),
      handler,
    });
  }

  get(p: string, h: RouteHandler) {
    this.add('GET', p, h);
  }
  post(p: string, h: RouteHandler) {
    this.add('POST', p, h);
  }
  put(p: string, h: RouteHandler) {
    this.add('PUT', p, h);
  }
  patch(p: string, h: RouteHandler) {
    this.add('PATCH', p, h);
  }
  delete(p: string, h: RouteHandler) {
    this.add('DELETE', p, h);
  }

  match(
    method: string,
    pathname: string
  ): { handler: RouteHandler; params: Record<string, string> } | null {
    const upper = method.toUpperCase();
    for (const r of this.routes) {
      if (r.method !== upper) continue;
      const m = r.regex.exec(pathname);
      if (!m) continue;
      const params: Record<string, string> = {};
      for (let i = 0; i < r.keys.length; i += 1) {
        params[r.keys[i]!] = decodeURIComponent(m[i + 1] ?? '');
      }
      return { handler: r.handler, params };
    }
    return null;
  }
}

function buildRouter(): WorkerRouter {
  const router = new WorkerRouter();

  // HEALTH
  router.get('/api/health', async (ctx) => {
    const row = await ctx.env.DB.prepare('SELECT COUNT(*) AS cnt FROM series').first<{
      cnt: number;
    }>();
    return jsonResponse(200, {
      status: 'ok',
      service: 'dongstream-api',
      runtime: 'cloudflare-workers-d1',
      timestamp: new Date().toISOString(),
      seriesCount: Number(row?.cnt ?? 0),
    });
  });

  // AUTH
  router.post('/api/auth/register', async (ctx) => {
    const body = await readJsonBody<{
      username?: string;
      email?: string;
      password?: string;
      displayName?: string;
    }>(ctx.request);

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

    const exists = await ctx.env.DB.prepare(
      'SELECT id FROM users WHERE username = ? OR email = ?'
    )
      .bind(username, email)
      .first();
    if (exists) {
      throw new AppError(409, 'Username atau email sudah terdaftar.', 'USER_EXISTS');
    }

    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)] ?? '#E53935';
    const pwHash = await hashPassword(password);
    const res = await ctx.env.DB.prepare(
      `INSERT INTO users (username, email, password_hash, display_name, avatar_color, role)
       VALUES (?, ?, ?, ?, ?, 'user')`
    )
      .bind(username, email, pwHash, displayName.slice(0, 60), color)
      .run();

    const userRow = await ctx.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(res.meta?.last_row_id)
      .first<UserRecord>();
    if (!userRow) throw new AppError(500, 'Gagal memuat akun baru.');
    const user = toPublicUser(userRow);
    const token = await signJwt(user, ctx.env.JWT_SECRET);
    return jsonResponse(201, { token, user });
  });

  router.post('/api/auth/login', async (ctx) => {
    const body = await readJsonBody<{
      identifier?: string;
      email?: string;
      username?: string;
      password?: string;
    }>(ctx.request);

    const identifier = (body.identifier ?? body.email ?? body.username ?? '').trim();
    const password = body.password ?? '';
    if (!identifier || !password) {
      throw new AppError(400, 'Email/username dan kata sandi wajib diisi.', 'MISSING_CREDENTIALS');
    }

    const row = await ctx.env.DB.prepare('SELECT * FROM users WHERE email = ? OR username = ?')
      .bind(identifier, identifier)
      .first<UserRecord>();
    if (!row || !(await verifyPassword(password, row.password_hash))) {
      throw new AppError(401, 'Email/username atau kata sandi salah.', 'INVALID_CREDENTIALS');
    }
    if (Number(row.is_active) !== 1) {
      throw new AppError(403, 'Akun ini sedang dinonaktifkan oleh administrator.', 'ACCOUNT_DISABLED');
    }

    const user = toPublicUser(row);
    const token = await signJwt(user, ctx.env.JWT_SECRET);
    return jsonResponse(200, { token, user });
  });

  router.get('/api/auth/me', async (ctx) => {
    const user = requireAuth(ctx);
    const bmRow = await ctx.env.DB.prepare(
      'SELECT COUNT(*) AS cnt FROM bookmarks WHERE user_id = ?'
    )
      .bind(user.id)
      .first<{ cnt: number }>();
    const hRow = await ctx.env.DB.prepare(
      'SELECT COUNT(*) AS cnt FROM watch_history WHERE user_id = ?'
    )
      .bind(user.id)
      .first<{ cnt: number }>();
    return jsonResponse(200, {
      user,
      stats: {
        bookmarkCount: Number(bmRow?.cnt ?? 0),
        historyCount: Number(hRow?.cnt ?? 0),
      },
    });
  });

  router.patch('/api/auth/profile', async (ctx) => {
    const user = requireAuth(ctx);
    const body = await readJsonBody<{ displayName?: string; avatarColor?: string }>(ctx.request);
    const displayName = (body.displayName ?? user.displayName).trim().slice(0, 60);
    const avatarColor = /^#[0-9a-fA-F]{6}$/.test(body.avatarColor ?? '')
      ? body.avatarColor!
      : user.avatarColor;
    if (!displayName) {
      throw new AppError(400, 'Nama tampilan tidak boleh kosong.', 'INVALID_DISPLAY_NAME');
    }
    await ctx.env.DB.prepare('UPDATE users SET display_name = ?, avatar_color = ? WHERE id = ?')
      .bind(displayName, avatarColor, user.id)
      .run();
    const updated = await ctx.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(user.id)
      .first<UserRecord>();
    return jsonResponse(200, { user: updated ? toPublicUser(updated) : user });
  });

  router.patch('/api/auth/password', async (ctx) => {
    const user = requireAuth(ctx);
    const body = await readJsonBody<{ currentPassword?: string; newPassword?: string }>(ctx.request);
    const currentPassword = body.currentPassword ?? '';
    const newPassword = body.newPassword ?? '';
    if (newPassword.length < 6) {
      throw new AppError(400, 'Kata sandi baru minimal 6 karakter.', 'WEAK_PASSWORD');
    }
    const row = await ctx.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(user.id)
      .first<UserRecord>();
    if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
      throw new AppError(400, 'Kata sandi saat ini tidak sesuai.', 'INVALID_PASSWORD');
    }
    const newHash = await hashPassword(newPassword);
    await ctx.env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .bind(newHash, user.id)
      .run();
    return jsonResponse(200, { ok: true, message: 'Kata sandi berhasil diperbarui.' });
  });

  // HOME & CATALOG
  router.get('/api/home', async (ctx) => {
    const db = ctx.env.DB;
    const bannersRes = await db
      .prepare(
        `SELECT
          b.*,
          s.slug AS series_slug,
          s.type AS series_type,
          s.rating AS series_rating,
          (SELECT e.id FROM episodes e WHERE e.series_id = b.series_id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_id,
          (SELECT e.episode_number FROM episodes e WHERE e.series_id = b.series_id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_number
         FROM banners b
         LEFT JOIN series s ON s.id = b.series_id
         WHERE b.is_active = 1
         ORDER BY b.sort_order ASC, b.id DESC`
      )
      .all();

    const banners = (bannersRes.results ?? []).map((r) => ({
      id: Number(r.id),
      seriesId: r.series_id != null ? Number(r.series_id) : null,
      seriesSlug: (r.series_slug as string | null) ?? null,
      seriesType: (r.series_type as SeriesType | null) ?? null,
      seriesRating: r.series_rating != null ? Number(r.series_rating) : null,
      latestEpisodeId: r.latest_episode_id != null ? Number(r.latest_episode_id) : null,
      latestEpisodeNumber:
        r.latest_episode_number != null ? Number(r.latest_episode_number) : null,
      title: r.title as string,
      subtitle: (r.subtitle as string) ?? '',
      imageUrl: r.image_url as string,
      ctaUrl: r.cta_url as string,
      sortOrder: Number(r.sort_order),
      isActive: Number(r.is_active) === 1,
    }));

    let continueWatching: Array<Record<string, unknown>> = [];
    if (ctx.user) {
      const cwRes = await db
        .prepare(
          `SELECT
            h.id, h.episode_id, h.series_id, h.position_seconds, h.duration_seconds, h.completed, h.watched_at,
            e.episode_number, e.title AS episode_title,
            s.slug AS series_slug, s.title AS series_title, s.type AS series_type, s.poster_url
           FROM watch_history h
           INNER JOIN episodes e ON e.id = h.episode_id
           INNER JOIN series s ON s.id = h.series_id
           WHERE h.user_id = ?
           ORDER BY h.watched_at DESC
           LIMIT 8`
        )
        .bind(ctx.user.id)
        .all();
      continueWatching = (cwRes.results ?? []).map((r) => ({
        id: Number(r.id),
        episodeId: Number(r.episode_id),
        seriesId: Number(r.series_id),
        seriesSlug: r.series_slug as string,
        seriesTitle: r.series_title as string,
        seriesType: r.series_type as SeriesType,
        posterUrl: r.poster_url as string,
        episodeNumber: Number(r.episode_number),
        episodeTitle: r.episode_title as string,
        positionSeconds: Number(r.position_seconds),
        durationSeconds: Number(r.duration_seconds),
        progressPercent: computeProgressPercent(
          Number(r.position_seconds),
          Number(r.duration_seconds)
        ),
        completed: Number(r.completed) === 1,
        watchedAt: r.watched_at as string,
      }));
    }

    const latestEpRes = await db
      .prepare(
        `SELECT
          e.id AS episode_id, e.episode_number, e.title AS episode_title, e.thumbnail_url,
          e.duration_seconds, e.release_date,
          s.id AS series_id, s.slug AS series_slug, s.title AS series_title,
          s.type AS series_type, s.status AS series_status, s.poster_url, s.rating
         FROM episodes e
         INNER JOIN series s ON s.id = e.series_id
         ORDER BY e.release_date DESC, e.created_at DESC, e.id DESC
         LIMIT 12`
      )
      .all();

    const latestEpisodes = (latestEpRes.results ?? []).map((r) => ({
      episodeId: Number(r.episode_id),
      episodeNumber: Number(r.episode_number),
      episodeTitle: r.episode_title as string,
      thumbnailUrl: (r.thumbnail_url as string | null) ?? null,
      durationSeconds: Number(r.duration_seconds),
      releaseDate: r.release_date as string,
      seriesId: Number(r.series_id),
      seriesSlug: r.series_slug as string,
      seriesTitle: r.series_title as string,
      seriesType: r.series_type as SeriesType,
      seriesStatus: r.series_status as SeriesStatus,
      posterUrl: r.poster_url as string,
      rating: Number(r.rating),
    }));

    const [popDonghuaRes, popAnimeRes, trendingRes, genresRes] = await Promise.all([
      db
        .prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.type = 'donghua' ORDER BY s.views_count DESC LIMIT 10`)
        .all(),
      db
        .prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.type IN ('anime', 'movie') ORDER BY s.views_count DESC LIMIT 10`)
        .all(),
      db
        .prepare(`${SERIES_SELECT_WITH_LATEST} ORDER BY s.rating DESC, s.views_count DESC LIMIT 10`)
        .all(),
      db
        .prepare(
          `SELECT g.id, g.name, g.slug, COUNT(sg.series_id) AS series_count
           FROM genres g
           LEFT JOIN series_genres sg ON sg.genre_id = g.id
           GROUP BY g.id
           ORDER BY g.name ASC`
        )
        .all(),
    ]);

    const [popularDonghua, popularAnime, trending] = await Promise.all([
      mapSeriesRows(db, popDonghuaRes.results ?? []),
      mapSeriesRows(db, popAnimeRes.results ?? []),
      mapSeriesRows(db, trendingRes.results ?? []),
    ]);

    const genres = (genresRes.results ?? []).map((g) => ({
      id: Number(g.id),
      name: g.name as string,
      slug: g.slug as string,
      seriesCount: Number(g.series_count),
    }));

    return jsonResponse(200, {
      banners,
      continueWatching,
      latestEpisodes,
      popularDonghua,
      popularAnime,
      trending,
      genres,
      todayDayNumber: getWibDayNumber(),
    });
  });

  router.get('/api/genres', async (ctx) => {
    const res = await ctx.env.DB.prepare(
      `SELECT g.id, g.name, g.slug, COUNT(sg.series_id) AS series_count
       FROM genres g
       LEFT JOIN series_genres sg ON sg.genre_id = g.id
       GROUP BY g.id
       ORDER BY g.name ASC`
    ).all();
    return jsonResponse(200, {
      genres: (res.results ?? []).map((g) => ({
        id: Number(g.id),
        name: g.name as string,
        slug: g.slug as string,
        seriesCount: Number(g.series_count),
      })),
    });
  });

  router.get('/api/series', async (ctx) => {
    const q = (ctx.query.get('q') ?? '').trim();
    const type = (ctx.query.get('type') ?? '').trim().toLowerCase();
    const status = (ctx.query.get('status') ?? '').trim().toLowerCase();
    const genre = (ctx.query.get('genre') ?? '').trim().toLowerCase();
    const sort = (ctx.query.get('sort') ?? 'latest').trim().toLowerCase();
    const page = Math.max(1, Number(ctx.query.get('page') ?? 1) || 1);
    const limit = Math.min(48, Math.max(1, Number(ctx.query.get('limit') ?? 24) || 24));
    const offset = (page - 1) * limit;

    const where: string[] = [];
    const params: unknown[] = [];

    if (q) {
      where.push(
        "(s.title LIKE ? OR COALESCE(s.alt_title, '') LIKE ? OR s.synopsis LIKE ? OR s.studio LIKE ?)"
      );
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }
    if (['donghua', 'anime', 'movie'].includes(type)) {
      where.push('s.type = ?');
      params.push(type);
    }
    if (['ongoing', 'completed'].includes(status)) {
      where.push('s.status = ?');
      params.push(status);
    }
    if (genre && genre !== 'all') {
      where.push(
        `EXISTS (
          SELECT 1 FROM series_genres sg
          INNER JOIN genres g ON g.id = sg.genre_id
          WHERE sg.series_id = s.id AND g.slug = ?
        )`
      );
      params.push(genre);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    let orderBy = 's.updated_at DESC, s.id DESC';
    if (sort === 'popular') orderBy = 's.views_count DESC, s.rating DESC';
    else if (sort === 'rating') orderBy = 's.rating DESC, s.views_count DESC';
    else if (sort === 'az') orderBy = 's.title ASC';

    const countRow = await ctx.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM series s ${whereClause}`
    )
      .bind(...params)
      .first<{ cnt: number }>();
    const total = Number(countRow?.cnt ?? 0);

    const rowsRes = await ctx.env.DB.prepare(
      `${SERIES_SELECT_WITH_LATEST} ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`
    )
      .bind(...params, limit, offset)
      .all();

    return jsonResponse(200, {
      items: await mapSeriesRows(ctx.env.DB, rowsRes.results ?? []),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  });

  router.get('/api/series/:slugOrId', async (ctx) => {
    const db = ctx.env.DB;
    const slugOrId = ctx.params.slugOrId ?? '';
    const isNumeric = /^\d+$/.test(slugOrId);
    const rawSeries = isNumeric
      ? await db
          .prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.id = ?`)
          .bind(Number(slugOrId))
          .first()
      : await db.prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.slug = ?`).bind(slugOrId).first();

    if (!rawSeries) {
      throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');
    }

    const series = (await mapSeriesRows(db, [rawSeries]))[0]!;
    const epRes = await db
      .prepare('SELECT * FROM episodes WHERE series_id = ? ORDER BY episode_number ASC, id ASC')
      .bind(series.id)
      .all();
    const epRows = epRes.results ?? [];

    const progressMap = new Map<number, Record<string, unknown>>();
    let isBookmarked = false;
    let resumeEpisode: Record<string, unknown> | null = null;

    if (ctx.user) {
      const bm = await db
        .prepare('SELECT 1 FROM bookmarks WHERE user_id = ? AND series_id = ?')
        .bind(ctx.user.id, series.id)
        .first();
      isBookmarked = Boolean(bm);

      const histRes = await db
        .prepare(
          `SELECT h.*, e.episode_number
           FROM watch_history h
           INNER JOIN episodes e ON e.id = h.episode_id
           WHERE h.user_id = ? AND h.series_id = ?
           ORDER BY h.watched_at DESC`
        )
        .bind(ctx.user.id, series.id)
        .all();
      const histRows = histRes.results ?? [];
      for (const h of histRows) {
        progressMap.set(Number(h.episode_id), {
          positionSeconds: Number(h.position_seconds),
          durationSeconds: Number(h.duration_seconds),
          progressPercent: computeProgressPercent(
            Number(h.position_seconds),
            Number(h.duration_seconds)
          ),
          completed: Number(h.completed) === 1,
          watchedAt: h.watched_at as string,
        });
      }
      if (histRows.length > 0) {
        const latest = histRows[0]!;
        resumeEpisode = {
          episodeId: Number(latest.episode_id),
          episodeNumber: Number(latest.episode_number),
          positionSeconds: Number(latest.position_seconds),
          progressPercent: computeProgressPercent(
            Number(latest.position_seconds),
            Number(latest.duration_seconds)
          ),
        };
      }
    }

    const episodes = epRows.map((ep) => mapEpisodeRow(ep, progressMap.get(Number(ep.id)) ?? null));
    if (!resumeEpisode && episodes.length > 0) {
      resumeEpisode = {
        episodeId: episodes[0]!.id,
        episodeNumber: episodes[0]!.episodeNumber,
        positionSeconds: 0,
        progressPercent: 0,
      };
    }

    const relatedRes = await db
      .prepare(
        `${SERIES_SELECT_WITH_LATEST}
         WHERE s.id != ? AND s.type = ?
         ORDER BY s.rating DESC, s.views_count DESC
         LIMIT 6`
      )
      .bind(series.id, series.type)
      .all();

    return jsonResponse(200, {
      series: { ...series, isBookmarked, resumeEpisode },
      episodes,
      related: await mapSeriesRows(db, relatedRes.results ?? []),
    });
  });

  router.get('/api/schedule', async (ctx) => {
    const today = getWibDayNumber();
    const res = await ctx.env.DB.prepare(
      `${SERIES_SELECT_WITH_LATEST}
       WHERE s.schedule_day IS NOT NULL
       ORDER BY s.schedule_day ASC, COALESCE(s.schedule_time, '23:59') ASC, s.rating DESC`
    ).all();
    const mapped = await mapSeriesRows(ctx.env.DB, res.results ?? []);
    const days = [];
    for (let d = 1; d <= 7; d += 1) {
      days.push({
        dayNumber: d,
        dayName: DAY_NAMES[d]!,
        isToday: d === today,
        items: mapped.filter((s) => s.scheduleDay === d),
      });
    }
    return jsonResponse(200, { todayDayNumber: today, days });
  });

  // EPISODE DETAIL
  router.get('/api/episodes/:id', async (ctx) => {
    const db = ctx.env.DB;
    const episodeId = ensurePositiveInt(ctx.params.id, 'ID episode');
    const epRow = await db
      .prepare('SELECT * FROM episodes WHERE id = ?')
      .bind(episodeId)
      .first();
    if (!epRow) {
      throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');
    }
    const seriesRow = await db
      .prepare('SELECT * FROM series WHERE id = ?')
      .bind(Number(epRow.series_id))
      .first();
    if (!seriesRow) {
      throw new AppError(404, 'Serial induk tidak ditemukan.', 'SERIES_NOT_FOUND');
    }

    await db.prepare('UPDATE episodes SET views_count = views_count + 1 WHERE id = ?').bind(episodeId).run();
    await db
      .prepare('UPDATE series SET views_count = views_count + 1 WHERE id = ?')
      .bind(Number(seriesRow.id))
      .run();

    const [sourceRes, subtitleRes, allEpRes] = await Promise.all([
      db
        .prepare('SELECT * FROM video_sources WHERE episode_id = ? ORDER BY is_default DESC, id ASC')
        .bind(episodeId)
        .all(),
      db
        .prepare('SELECT * FROM subtitles WHERE episode_id = ? ORDER BY is_default DESC, id ASC')
        .bind(episodeId)
        .all(),
      db
        .prepare(
          `SELECT id, episode_number, title, duration_seconds
           FROM episodes
           WHERE series_id = ?
           ORDER BY episode_number ASC, id ASC`
        )
        .bind(Number(seriesRow.id))
        .all(),
    ]);

    const allEpRows = allEpRes.results ?? [];
    const currentIndex = allEpRows.findIndex((e) => Number(e.id) === episodeId);
    const prevRaw = currentIndex > 0 ? allEpRows[currentIndex - 1] : null;
    const nextRaw =
      currentIndex >= 0 && currentIndex < allEpRows.length - 1
        ? allEpRows[currentIndex + 1]
        : null;

    let isBookmarked = false;
    let watchProgress: Record<string, unknown> | null = null;
    const progressByEp = new Map<number, { completed: boolean; pct: number }>();

    if (ctx.user) {
      const bm = await db
        .prepare('SELECT 1 FROM bookmarks WHERE user_id = ? AND series_id = ?')
        .bind(ctx.user.id, Number(seriesRow.id))
        .first();
      isBookmarked = Boolean(bm);

      const histRes = await db
        .prepare(
          `SELECT episode_id, position_seconds, duration_seconds, completed, watched_at
           FROM watch_history
           WHERE user_id = ? AND series_id = ?`
        )
        .bind(ctx.user.id, Number(seriesRow.id))
        .all();

      for (const h of histRes.results ?? []) {
        const eid = Number(h.episode_id);
        const pct = computeProgressPercent(Number(h.position_seconds), Number(h.duration_seconds));
        progressByEp.set(eid, { completed: Number(h.completed) === 1, pct });
        if (eid === episodeId) {
          watchProgress = {
            positionSeconds: Number(h.position_seconds),
            durationSeconds: Number(h.duration_seconds),
            progressPercent: pct,
            completed: Number(h.completed) === 1,
            watchedAt: h.watched_at as string,
          };
        }
      }
    }

    const base = mapEpisodeRow({ ...epRow, views_count: Number(epRow.views_count) + 1 }, watchProgress);
    return jsonResponse(200, {
      episode: {
        ...base,
        series: {
          id: Number(seriesRow.id),
          slug: seriesRow.slug as string,
          title: seriesRow.title as string,
          type: seriesRow.type as SeriesType,
          status: seriesRow.status as SeriesStatus,
          posterUrl: seriesRow.poster_url as string,
          bannerUrl: (seriesRow.banner_url as string | null) ?? null,
          rating: Number(seriesRow.rating),
          isBookmarked,
        },
        sources: (sourceRes.results ?? []).map(mapVideoSourceRow),
        subtitles: (subtitleRes.results ?? []).map(mapSubtitleRow),
        prevEpisode: prevRaw
          ? {
              id: Number(prevRaw.id),
              episodeNumber: Number(prevRaw.episode_number),
              title: prevRaw.title as string,
            }
          : null,
        nextEpisode: nextRaw
          ? {
              id: Number(nextRaw.id),
              episodeNumber: Number(nextRaw.episode_number),
              title: nextRaw.title as string,
            }
          : null,
        allEpisodes: allEpRows.map((e) => {
          const eid = Number(e.id);
          const p = progressByEp.get(eid);
          return {
            id: eid,
            episodeNumber: Number(e.episode_number),
            title: e.title as string,
            durationSeconds: Number(e.duration_seconds),
            watched: Boolean(p),
            completed: p?.completed ?? false,
            progressPercent: p?.pct ?? 0,
          };
        }),
        watchProgress,
      },
    });
  });

  // BOOKMARKS & WATCH HISTORY
  router.get('/api/bookmarks', async (ctx) => {
    const user = requireAuth(ctx);
    const res = await ctx.env.DB.prepare(
      `${SERIES_SELECT_WITH_LATEST}
       INNER JOIN bookmarks b ON b.series_id = s.id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`
    )
      .bind(user.id)
      .all();
    return jsonResponse(200, { items: await mapSeriesRows(ctx.env.DB, res.results ?? []) });
  });

  router.post('/api/bookmarks/:seriesId', async (ctx) => {
    const user = requireAuth(ctx);
    const seriesId = ensurePositiveInt(ctx.params.seriesId, 'ID serial');
    const exists = await ctx.env.DB.prepare('SELECT id FROM series WHERE id = ?')
      .bind(seriesId)
      .first();
    if (!exists) throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');

    const existingBm = await ctx.env.DB.prepare(
      'SELECT 1 FROM bookmarks WHERE user_id = ? AND series_id = ?'
    )
      .bind(user.id, seriesId)
      .first();

    if (existingBm) {
      await ctx.env.DB.prepare('DELETE FROM bookmarks WHERE user_id = ? AND series_id = ?')
        .bind(user.id, seriesId)
        .run();
      return jsonResponse(200, { bookmarked: false, seriesId });
    }
    await ctx.env.DB.prepare('INSERT INTO bookmarks (user_id, series_id) VALUES (?, ?)')
      .bind(user.id, seriesId)
      .run();
    return jsonResponse(201, { bookmarked: true, seriesId });
  });

  router.delete('/api/bookmarks/:seriesId', async (ctx) => {
    const user = requireAuth(ctx);
    const seriesId = ensurePositiveInt(ctx.params.seriesId, 'ID serial');
    await ctx.env.DB.prepare('DELETE FROM bookmarks WHERE user_id = ? AND series_id = ?')
      .bind(user.id, seriesId)
      .run();
    return jsonResponse(200, { bookmarked: false, seriesId });
  });

  router.get('/api/history', async (ctx) => {
    const user = requireAuth(ctx);
    const res = await ctx.env.DB.prepare(
      `SELECT
        h.id, h.episode_id, h.series_id, h.position_seconds, h.duration_seconds, h.completed, h.watched_at,
        e.episode_number, e.title AS episode_title,
        s.slug AS series_slug, s.title AS series_title, s.type AS series_type, s.poster_url
       FROM watch_history h
       INNER JOIN episodes e ON e.id = h.episode_id
       INNER JOIN series s ON s.id = h.series_id
       WHERE h.user_id = ?
       ORDER BY h.watched_at DESC
       LIMIT 100`
    )
      .bind(user.id)
      .all();

    const items = (res.results ?? []).map((r) => ({
      id: Number(r.id),
      episodeId: Number(r.episode_id),
      seriesId: Number(r.series_id),
      seriesSlug: r.series_slug as string,
      seriesTitle: r.series_title as string,
      seriesType: r.series_type as SeriesType,
      posterUrl: r.poster_url as string,
      episodeNumber: Number(r.episode_number),
      episodeTitle: r.episode_title as string,
      positionSeconds: Number(r.position_seconds),
      durationSeconds: Number(r.duration_seconds),
      progressPercent: computeProgressPercent(
        Number(r.position_seconds),
        Number(r.duration_seconds)
      ),
      completed: Number(r.completed) === 1,
      watchedAt: r.watched_at as string,
    }));
    return jsonResponse(200, { items });
  });

  router.put('/api/history/:episodeId', async (ctx) => {
    const user = requireAuth(ctx);
    const episodeId = ensurePositiveInt(ctx.params.episodeId, 'ID episode');
    const ep = await ctx.env.DB.prepare(
      'SELECT id, series_id, duration_seconds FROM episodes WHERE id = ?'
    )
      .bind(episodeId)
      .first<{ id: number; series_id: number; duration_seconds: number }>();
    if (!ep) throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');

    const body = await readJsonBody<{
      positionSeconds?: number;
      durationSeconds?: number;
      completed?: boolean;
    }>(ctx.request);

    const durationSeconds = Math.max(
      1,
      Number(body.durationSeconds ?? ep.duration_seconds ?? 12) || 12
    );
    const positionSeconds = Math.max(
      0,
      Math.min(durationSeconds, Number(body.positionSeconds ?? 0) || 0)
    );
    const pct = computeProgressPercent(positionSeconds, durationSeconds);
    const completed = body.completed === true || pct >= 90 ? 1 : 0;

    await ctx.env.DB.prepare(
      `INSERT INTO watch_history (user_id, episode_id, series_id, position_seconds, duration_seconds, completed, watched_at)
       VALUES (?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
       ON CONFLICT(user_id, episode_id) DO UPDATE SET
         position_seconds = excluded.position_seconds,
         duration_seconds = excluded.duration_seconds,
         completed = excluded.completed,
         watched_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`
    )
      .bind(user.id, Number(ep.id), Number(ep.series_id), positionSeconds, durationSeconds, completed)
      .run();

    return jsonResponse(200, {
      ok: true,
      episodeId: Number(ep.id),
      positionSeconds,
      durationSeconds,
      progressPercent: pct,
      completed: completed === 1,
    });
  });

  router.delete('/api/history/:episodeId', async (ctx) => {
    const user = requireAuth(ctx);
    const episodeId = ensurePositiveInt(ctx.params.episodeId, 'ID episode');
    await ctx.env.DB.prepare('DELETE FROM watch_history WHERE user_id = ? AND episode_id = ?')
      .bind(user.id, episodeId)
      .run();
    return jsonResponse(200, { ok: true, episodeId });
  });

  router.delete('/api/history', async (ctx) => {
    const user = requireAuth(ctx);
    await ctx.env.DB.prepare('DELETE FROM watch_history WHERE user_id = ?').bind(user.id).run();
    return jsonResponse(200, { ok: true });
  });

  // ADMIN CMS ROUTES
  router.get('/api/admin/stats', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const [sc, ec, srcC, subC, uc, views, ongoing, topRaw, recentRes] = await Promise.all([
      db.prepare('SELECT COUNT(*) AS cnt FROM series').first<{ cnt: number }>(),
      db.prepare('SELECT COUNT(*) AS cnt FROM episodes').first<{ cnt: number }>(),
      db.prepare('SELECT COUNT(*) AS cnt FROM video_sources').first<{ cnt: number }>(),
      db.prepare('SELECT COUNT(*) AS cnt FROM subtitles').first<{ cnt: number }>(),
      db.prepare('SELECT COUNT(*) AS cnt FROM users').first<{ cnt: number }>(),
      db.prepare('SELECT COALESCE(SUM(views_count), 0) AS total FROM series').first<{ total: number }>(),
      db.prepare("SELECT COUNT(*) AS cnt FROM series WHERE status = 'ongoing'").first<{ cnt: number }>(),
      db.prepare(`${SERIES_SELECT_WITH_LATEST} ORDER BY s.views_count DESC LIMIT 6`).all(),
      db
        .prepare(
          `SELECT e.id, e.episode_number, e.title, e.release_date, e.views_count, e.created_at,
                  s.id AS series_id, s.title AS series_title, s.slug AS series_slug, s.type AS series_type
           FROM episodes e
           INNER JOIN series s ON s.id = e.series_id
           ORDER BY e.created_at DESC, e.id DESC
           LIMIT 8`
        )
        .all(),
    ]);

    return jsonResponse(200, {
      kpis: {
        seriesCount: Number(sc?.cnt ?? 0),
        ongoingCount: Number(ongoing?.cnt ?? 0),
        episodeCount: Number(ec?.cnt ?? 0),
        sourceCount: Number(srcC?.cnt ?? 0),
        subtitleCount: Number(subC?.cnt ?? 0),
        userCount: Number(uc?.cnt ?? 0),
        totalViews: Number(views?.total ?? 0),
      },
      topSeries: await mapSeriesRows(db, topRaw.results ?? []),
      recentEpisodes: (recentRes.results ?? []).map((r) => ({
        id: Number(r.id),
        episodeNumber: Number(r.episode_number),
        title: r.title as string,
        releaseDate: r.release_date as string,
        viewsCount: Number(r.views_count),
        createdAt: r.created_at as string,
        seriesId: Number(r.series_id),
        seriesTitle: r.series_title as string,
        seriesSlug: r.series_slug as string,
        seriesType: r.series_type as SeriesType,
      })),
    });
  });

  router.post('/api/admin/upload', async (ctx) => {
    requireAdmin(ctx);
    const contentType = ctx.request.headers.get('Content-Type') ?? '';
    if (contentType.includes('multipart/form-data')) {
      const form = await ctx.request.formData();
      let fileEntry: File | null = null;
      let folder = '';
      for (const [k, v] of form.entries()) {
        if (typeof v === 'string') {
          if (k === 'folder') folder = v.trim();
        } else {
          fileEntry = v;
        }
      }
      if (!fileEntry) {
        throw new AppError(400, 'File upload tidak ditemukan dalam request multipart.', 'MISSING_FILE');
      }
      const bytes = new Uint8Array(await fileEntry.arrayBuffer());
      const saved = await saveUploadedToD1(ctx.env.DB, fileEntry.name || 'upload.bin', bytes, folder);
      return jsonResponse(201, saved);
    }

    const body = await readJsonBody<{
      filename?: string;
      contentBase64?: string;
      textContent?: string;
      folder?: string;
    }>(ctx.request);
    if (!body.filename) {
      throw new AppError(400, 'Nama file wajib diisi.', 'MISSING_FILENAME');
    }
    let bytes: Uint8Array;
    if (typeof body.contentBase64 === 'string' && body.contentBase64.length > 0) {
      const cleanBase64 = body.contentBase64.replace(/^data:[^;]+;base64,/, '');
      bytes = base64ToBytes(cleanBase64);
    } else if (typeof body.textContent === 'string') {
      bytes = textEncoder.encode(body.textContent);
    } else {
      throw new AppError(400, 'Isi file wajib disertakan (base64 atau teks).', 'MISSING_CONTENT');
    }
    const saved = await saveUploadedToD1(ctx.env.DB, body.filename, bytes, body.folder ?? '');
    return jsonResponse(201, saved);
  });

  // ADMIN SERIES
  router.get('/api/admin/series', async (ctx) => {
    requireAdmin(ctx);
    const q = (ctx.query.get('q') ?? '').trim();
    const res = q
      ? await ctx.env.DB.prepare(
          `${SERIES_SELECT_WITH_LATEST}
           WHERE s.title LIKE ? OR COALESCE(s.alt_title, '') LIKE ? OR s.studio LIKE ?
           ORDER BY s.updated_at DESC, s.id DESC`
        )
          .bind(`%${q}%`, `%${q}%`, `%${q}%`)
          .all()
      : await ctx.env.DB.prepare(
          `${SERIES_SELECT_WITH_LATEST} ORDER BY s.updated_at DESC, s.id DESC`
        ).all();
    return jsonResponse(200, { items: await mapSeriesRows(ctx.env.DB, res.results ?? []) });
  });

  router.post('/api/admin/series', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const body = await readJsonBody<{
      title?: string;
      altTitle?: string;
      slug?: string;
      synopsis?: string;
      type?: SeriesType;
      status?: SeriesStatus;
      releaseYear?: number;
      rating?: number;
      studio?: string;
      posterUrl?: string;
      bannerUrl?: string;
      scheduleDay?: number | null;
      scheduleTime?: string | null;
      genreIds?: number[];
    }>(ctx.request);

    const title = (body.title ?? '').trim();
    if (!title) throw new AppError(400, 'Judul serial wajib diisi.', 'MISSING_TITLE');
    const slug = slugify(body.slug?.trim() || title);
    if (!slug) throw new AppError(400, 'Slug tidak valid.', 'INVALID_SLUG');

    const exists = await db.prepare('SELECT id FROM series WHERE slug = ?').bind(slug).first();
    if (exists) throw new AppError(409, 'Slug serial sudah digunakan.', 'SLUG_EXISTS');

    const type: SeriesType = ['donghua', 'anime', 'movie'].includes(body.type ?? '')
      ? body.type!
      : 'donghua';
    const status: SeriesStatus = ['ongoing', 'completed'].includes(body.status ?? '')
      ? body.status!
      : 'ongoing';
    const releaseYear = Number(body.releaseYear ?? 2026) || 2026;
    const rating = Math.max(0, Math.min(10, Number(body.rating ?? 8.5) || 8.5));
    const posterUrl = (body.posterUrl ?? '').trim() || '/assets/posters/poster_nine_heavens.jpg';
    const bannerUrl = (body.bannerUrl ?? '').trim() || null;
    const scheduleDay =
      body.scheduleDay != null && Number(body.scheduleDay) >= 1 && Number(body.scheduleDay) <= 7
        ? Number(body.scheduleDay)
        : null;
    const scheduleTime = body.scheduleTime?.trim() || null;

    const insRes = await db
      .prepare(
        `INSERT INTO series (
          title, alt_title, slug, synopsis, type, status, release_year, rating,
          studio, poster_url, banner_url, schedule_day, schedule_time
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        title,
        body.altTitle?.trim() || null,
        slug,
        (body.synopsis ?? '').trim(),
        type,
        status,
        releaseYear,
        rating,
        (body.studio ?? 'DongStream Studio').trim(),
        posterUrl,
        bannerUrl,
        scheduleDay,
        scheduleTime
      )
      .run();
    const newId = Number(insRes.meta?.last_row_id);
    if (Array.isArray(body.genreIds)) {
      for (const gid of body.genreIds) {
        if (Number.isInteger(Number(gid))) {
          await db
            .prepare('INSERT OR IGNORE INTO series_genres (series_id, genre_id) VALUES (?, ?)')
            .bind(newId, Number(gid))
            .run();
        }
      }
    }
    const created = await db
      .prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.id = ?`)
      .bind(newId)
      .first();
    return jsonResponse(201, { item: created ? (await mapSeriesRows(db, [created]))[0] : null });
  });

  router.put('/api/admin/series/:id', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const id = ensurePositiveInt(ctx.params.id, 'ID serial');
    const existing = await db.prepare('SELECT * FROM series WHERE id = ?').bind(id).first();
    if (!existing) throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');

    const body = await readJsonBody<{
      title?: string;
      altTitle?: string | null;
      slug?: string;
      synopsis?: string;
      type?: SeriesType;
      status?: SeriesStatus;
      releaseYear?: number;
      rating?: number;
      studio?: string;
      posterUrl?: string;
      bannerUrl?: string | null;
      scheduleDay?: number | null;
      scheduleTime?: string | null;
      genreIds?: number[];
    }>(ctx.request);

    const title = (body.title ?? (existing.title as string)).trim();
    const slug = body.slug ? slugify(body.slug) : (existing.slug as string);
    if (slug !== existing.slug) {
      const dup = await db
        .prepare('SELECT id FROM series WHERE slug = ? AND id != ?')
        .bind(slug, id)
        .first();
      if (dup) throw new AppError(409, 'Slug sudah digunakan serial lain.', 'SLUG_EXISTS');
    }

    const type: SeriesType = ['donghua', 'anime', 'movie'].includes(body.type ?? '')
      ? body.type!
      : (existing.type as SeriesType);
    const status: SeriesStatus = ['ongoing', 'completed'].includes(body.status ?? '')
      ? body.status!
      : (existing.status as SeriesStatus);
    const releaseYear =
      Number(body.releaseYear ?? existing.release_year) || Number(existing.release_year);
    const rating = Math.max(0, Math.min(10, Number(body.rating ?? existing.rating)));
    const scheduleDay =
      body.scheduleDay === null
        ? null
        : body.scheduleDay !== undefined
          ? Math.min(7, Math.max(1, Number(body.scheduleDay)))
          : existing.schedule_day;
    const scheduleTime =
      body.scheduleTime === undefined ? existing.schedule_time : body.scheduleTime?.trim() || null;

    await db
      .prepare(
        `UPDATE series
         SET title = ?, alt_title = ?, slug = ?, synopsis = ?, type = ?, status = ?,
             release_year = ?, rating = ?, studio = ?, poster_url = ?, banner_url = ?,
             schedule_day = ?, schedule_time = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ?`
      )
      .bind(
        title,
        body.altTitle === undefined ? existing.alt_title : body.altTitle?.trim() || null,
        slug,
        body.synopsis === undefined ? existing.synopsis : body.synopsis.trim(),
        type,
        status,
        releaseYear,
        rating,
        body.studio === undefined ? existing.studio : body.studio.trim(),
        body.posterUrl?.trim() || existing.poster_url,
        body.bannerUrl === undefined ? existing.banner_url : body.bannerUrl?.trim() || null,
        scheduleDay,
        scheduleTime,
        id
      )
      .run();

    if (Array.isArray(body.genreIds)) {
      await db.prepare('DELETE FROM series_genres WHERE series_id = ?').bind(id).run();
      for (const gid of body.genreIds) {
        if (Number.isInteger(Number(gid))) {
          await db
            .prepare('INSERT OR IGNORE INTO series_genres (series_id, genre_id) VALUES (?, ?)')
            .bind(id, Number(gid))
            .run();
        }
      }
    }
    const updated = await db
      .prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.id = ?`)
      .bind(id)
      .first();
    return jsonResponse(200, { item: updated ? (await mapSeriesRows(db, [updated]))[0] : null });
  });

  router.delete('/api/admin/series/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID serial');
    const info = await ctx.env.DB.prepare('DELETE FROM series WHERE id = ?').bind(id).run();
    if (!info.meta?.changes) throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');
    return jsonResponse(200, { ok: true, id });
  });

  // ADMIN EPISODES
  router.get('/api/admin/series/:seriesId/episodes', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const seriesId = ensurePositiveInt(ctx.params.seriesId, 'ID serial');
    const epRes = await db
      .prepare('SELECT * FROM episodes WHERE series_id = ? ORDER BY episode_number ASC, id ASC')
      .bind(seriesId)
      .all();

    const items = [];
    for (const ep of epRes.results ?? []) {
      const epId = Number(ep.id);
      const [srcRes, subRes] = await Promise.all([
        db
          .prepare('SELECT * FROM video_sources WHERE episode_id = ? ORDER BY is_default DESC, id ASC')
          .bind(epId)
          .all(),
        db
          .prepare('SELECT * FROM subtitles WHERE episode_id = ? ORDER BY is_default DESC, id ASC')
          .bind(epId)
          .all(),
      ]);
      items.push({
        ...mapEpisodeRow(ep),
        sources: (srcRes.results ?? []).map(mapVideoSourceRow),
        subtitles: (subRes.results ?? []).map(mapSubtitleRow),
      });
    }
    return jsonResponse(200, { items });
  });

  router.post('/api/admin/series/:seriesId/episodes', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const seriesId = ensurePositiveInt(ctx.params.seriesId, 'ID serial');
    const seriesExists = await db
      .prepare('SELECT id, banner_url, poster_url FROM series WHERE id = ?')
      .bind(seriesId)
      .first();
    if (!seriesExists) throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');

    const body = await readJsonBody<{
      episodeNumber?: number;
      title?: string;
      synopsis?: string;
      thumbnailUrl?: string;
      durationSeconds?: number;
      releaseDate?: string;
    }>(ctx.request);
    const episodeNumber = Number(body.episodeNumber);
    if (!Number.isFinite(episodeNumber) || episodeNumber <= 0) {
      throw new AppError(400, 'Nomor episode harus lebih dari 0.', 'INVALID_EPISODE_NUMBER');
    }
    const title = (body.title ?? `Episode ${episodeNumber}`).trim();
    const durationSeconds = Math.max(1, Number(body.durationSeconds ?? 12) || 12);
    const releaseDate = body.releaseDate?.trim() || new Date().toISOString().slice(0, 10);

    const dup = await db
      .prepare('SELECT id FROM episodes WHERE series_id = ? AND episode_number = ?')
      .bind(seriesId, episodeNumber)
      .first();
    if (dup) {
      throw new AppError(409, `Episode ${episodeNumber} sudah ada di serial ini.`, 'EPISODE_EXISTS');
    }

    const res = await db
      .prepare(
        `INSERT INTO episodes (series_id, episode_number, title, synopsis, thumbnail_url, duration_seconds, release_date)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        seriesId,
        episodeNumber,
        title,
        body.synopsis?.trim() || null,
        body.thumbnailUrl?.trim() || seriesExists.banner_url || seriesExists.poster_url,
        durationSeconds,
        releaseDate
      )
      .run();
    await syncSeriesEpisodeCount(db, seriesId);
    const created = await db
      .prepare('SELECT * FROM episodes WHERE id = ?')
      .bind(Number(res.meta?.last_row_id))
      .first();
    return jsonResponse(201, {
      item: created ? { ...mapEpisodeRow(created), sources: [], subtitles: [] } : null,
    });
  });

  router.put('/api/admin/episodes/:id', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const id = ensurePositiveInt(ctx.params.id, 'ID episode');
    const existing = await db.prepare('SELECT * FROM episodes WHERE id = ?').bind(id).first();
    if (!existing) throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');

    const body = await readJsonBody<{
      episodeNumber?: number;
      title?: string;
      synopsis?: string | null;
      thumbnailUrl?: string | null;
      durationSeconds?: number;
      releaseDate?: string;
    }>(ctx.request);
    const episodeNumber =
      body.episodeNumber !== undefined
        ? Number(body.episodeNumber)
        : Number(existing.episode_number);
    if (!Number.isFinite(episodeNumber) || episodeNumber <= 0) {
      throw new AppError(400, 'Nomor episode tidak valid.', 'INVALID_EPISODE_NUMBER');
    }

    await db
      .prepare(
        `UPDATE episodes
         SET episode_number = ?, title = ?, synopsis = ?, thumbnail_url = ?, duration_seconds = ?, release_date = ?
         WHERE id = ?`
      )
      .bind(
        episodeNumber,
        body.title?.trim() || existing.title,
        body.synopsis === undefined ? existing.synopsis : body.synopsis?.trim() || null,
        body.thumbnailUrl === undefined
          ? existing.thumbnail_url
          : body.thumbnailUrl?.trim() || null,
        body.durationSeconds !== undefined
          ? Math.max(1, Number(body.durationSeconds) || 12)
          : Number(existing.duration_seconds),
        body.releaseDate?.trim() || existing.release_date,
        id
      )
      .run();
    const updated = await db.prepare('SELECT * FROM episodes WHERE id = ?').bind(id).first();
    return jsonResponse(200, { item: updated ? mapEpisodeRow(updated) : null });
  });

  router.delete('/api/admin/episodes/:id', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const id = ensurePositiveInt(ctx.params.id, 'ID episode');
    const ep = await db
      .prepare('SELECT series_id FROM episodes WHERE id = ?')
      .bind(id)
      .first<{ series_id: number }>();
    if (!ep) throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');
    await db.prepare('DELETE FROM episodes WHERE id = ?').bind(id).run();
    await syncSeriesEpisodeCount(db, Number(ep.series_id));
    return jsonResponse(200, { ok: true, id });
  });

  // ADMIN VIDEO SOURCES (STRICTLY DIRECT STREAMS — EMBEDS/IFRAMES BLOCKED)
  router.post('/api/admin/episodes/:episodeId/sources', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const episodeId = ensurePositiveInt(ctx.params.episodeId, 'ID episode');
    const epExists = await db
      .prepare('SELECT id FROM episodes WHERE id = ?')
      .bind(episodeId)
      .first();
    if (!epExists) throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');

    const body = await readJsonBody<{
      serverName?: string;
      quality?: string;
      format?: VideoFormat;
      url?: string;
      isDefault?: boolean;
    }>(ctx.request);
    const serverName = (body.serverName ?? 'Server ID-1').trim();
    const quality = (body.quality ?? '720p').trim().toLowerCase();
    const format: VideoFormat = body.format === 'hls' ? 'hls' : 'mp4';
    const url = validateDirectStreamUrl(body.url ?? '');
    const isDefault = body.isDefault === true ? 1 : 0;

    if (isDefault === 1) {
      await db
        .prepare('UPDATE video_sources SET is_default = 0 WHERE episode_id = ?')
        .bind(episodeId)
        .run();
    }
    const res = await db
      .prepare(
        `INSERT INTO video_sources (episode_id, server_name, quality, format, url, is_default)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(episodeId, serverName, quality, format, url, isDefault)
      .run();
    const row = await db
      .prepare('SELECT * FROM video_sources WHERE id = ?')
      .bind(Number(res.meta?.last_row_id))
      .first();
    return jsonResponse(201, { item: row ? mapVideoSourceRow(row) : null });
  });

  router.delete('/api/admin/sources/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID sumber video');
    const info = await ctx.env.DB.prepare('DELETE FROM video_sources WHERE id = ?').bind(id).run();
    if (!info.meta?.changes) throw new AppError(404, 'Sumber video tidak ditemukan.', 'NOT_FOUND');
    return jsonResponse(200, { ok: true, id });
  });

  // ADMIN SUBTITLES
  router.post('/api/admin/episodes/:episodeId/subtitles', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const episodeId = ensurePositiveInt(ctx.params.episodeId, 'ID episode');
    const epExists = await db
      .prepare('SELECT id FROM episodes WHERE id = ?')
      .bind(episodeId)
      .first();
    if (!epExists) throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');

    const body = await readJsonBody<{
      language?: string;
      label?: string;
      url?: string;
      content?: string;
      filename?: string;
      isDefault?: boolean;
    }>(ctx.request);
    const language = (body.language ?? 'id').trim().toLowerCase().slice(0, 12);
    const label = (body.label ?? (language === 'id' ? 'Indonesia (Sub Indo)' : 'English')).trim();
    let finalUrl = (body.url ?? '').trim();

    if (!finalUrl && typeof body.content === 'string' && body.content.trim().length > 0) {
      const ext = (body.filename ?? '').toLowerCase().endsWith('.srt') ? '.srt' : '.vtt';
      const saved = await saveUploadedToD1(
        db,
        body.filename || `ep-${episodeId}-${language}${ext}`,
        textEncoder.encode(body.content),
        'subs'
      );
      finalUrl = saved.url;
    }
    if (!finalUrl) {
      throw new AppError(400, 'URL atau isi subtitle (.vtt/.srt) wajib diisi.', 'MISSING_SUBTITLE');
    }

    const isDefault = body.isDefault === true ? 1 : 0;
    if (isDefault === 1) {
      await db
        .prepare('UPDATE subtitles SET is_default = 0 WHERE episode_id = ?')
        .bind(episodeId)
        .run();
    }
    const res = await db
      .prepare(
        `INSERT INTO subtitles (episode_id, language, label, url, is_default)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(episodeId, language, label, finalUrl, isDefault)
      .run();
    const row = await db
      .prepare('SELECT * FROM subtitles WHERE id = ?')
      .bind(Number(res.meta?.last_row_id))
      .first();
    return jsonResponse(201, { item: row ? mapSubtitleRow(row) : null });
  });

  router.delete('/api/admin/subtitles/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID subtitle');
    const info = await ctx.env.DB.prepare('DELETE FROM subtitles WHERE id = ?').bind(id).run();
    if (!info.meta?.changes) throw new AppError(404, 'Subtitle tidak ditemukan.', 'NOT_FOUND');
    return jsonResponse(200, { ok: true, id });
  });

  // ADMIN GENRES
  router.get('/api/admin/genres', async (ctx) => {
    requireAdmin(ctx);
    const res = await ctx.env.DB.prepare(
      `SELECT g.id, g.name, g.slug, COUNT(sg.series_id) AS series_count
       FROM genres g
       LEFT JOIN series_genres sg ON sg.genre_id = g.id
       GROUP BY g.id
       ORDER BY g.name ASC`
    ).all();
    return jsonResponse(200, {
      items: (res.results ?? []).map((g) => ({
        id: Number(g.id),
        name: g.name as string,
        slug: g.slug as string,
        seriesCount: Number(g.series_count),
      })),
    });
  });

  router.post('/api/admin/genres', async (ctx) => {
    requireAdmin(ctx);
    const body = await readJsonBody<{ name?: string; slug?: string }>(ctx.request);
    const name = (body.name ?? '').trim();
    if (!name) throw new AppError(400, 'Nama genre wajib diisi.', 'MISSING_NAME');
    const slug = slugify(body.slug?.trim() || name);
    const exists = await ctx.env.DB.prepare('SELECT id FROM genres WHERE slug = ? OR name = ?')
      .bind(slug, name)
      .first();
    if (exists) throw new AppError(409, 'Genre sudah ada.', 'GENRE_EXISTS');
    const res = await ctx.env.DB.prepare('INSERT INTO genres (name, slug) VALUES (?, ?)')
      .bind(name, slug)
      .run();
    return jsonResponse(201, {
      item: { id: Number(res.meta?.last_row_id), name, slug, seriesCount: 0 },
    });
  });

  router.put('/api/admin/genres/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID genre');
    const existing = await ctx.env.DB.prepare('SELECT * FROM genres WHERE id = ?').bind(id).first();
    if (!existing) throw new AppError(404, 'Genre tidak ditemukan.', 'NOT_FOUND');
    const body = await readJsonBody<{ name?: string; slug?: string }>(ctx.request);
    const name = (body.name ?? (existing.name as string)).trim();
    const slug = slugify(body.slug?.trim() || name);
    await ctx.env.DB.prepare('UPDATE genres SET name = ?, slug = ? WHERE id = ?')
      .bind(name, slug, id)
      .run();
    return jsonResponse(200, { item: { id, name, slug } });
  });

  router.delete('/api/admin/genres/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID genre');
    const info = await ctx.env.DB.prepare('DELETE FROM genres WHERE id = ?').bind(id).run();
    if (!info.meta?.changes) throw new AppError(404, 'Genre tidak ditemukan.', 'NOT_FOUND');
    return jsonResponse(200, { ok: true, id });
  });

  // ADMIN BANNERS
  router.get('/api/admin/banners', async (ctx) => {
    requireAdmin(ctx);
    const res = await ctx.env.DB.prepare(
      `SELECT b.*, s.title AS series_title
       FROM banners b
       LEFT JOIN series s ON s.id = b.series_id
       ORDER BY b.sort_order ASC, b.id DESC`
    ).all();
    return jsonResponse(200, {
      items: (res.results ?? []).map((r) => ({
        id: Number(r.id),
        seriesId: r.series_id != null ? Number(r.series_id) : null,
        seriesTitle: (r.series_title as string | null) ?? null,
        title: r.title as string,
        subtitle: (r.subtitle as string) ?? '',
        imageUrl: r.image_url as string,
        ctaUrl: r.cta_url as string,
        sortOrder: Number(r.sort_order),
        isActive: Number(r.is_active) === 1,
      })),
    });
  });

  router.post('/api/admin/banners', async (ctx) => {
    requireAdmin(ctx);
    const body = await readJsonBody<{
      seriesId?: number | null;
      title?: string;
      subtitle?: string;
      imageUrl?: string;
      ctaUrl?: string;
      sortOrder?: number;
      isActive?: boolean;
    }>(ctx.request);
    const title = (body.title ?? '').trim();
    const imageUrl = (body.imageUrl ?? '').trim();
    if (!title || !imageUrl) {
      throw new AppError(400, 'Judul dan gambar banner wajib diisi.', 'MISSING_FIELDS');
    }
    const res = await ctx.env.DB.prepare(
      `INSERT INTO banners (series_id, title, subtitle, image_url, cta_url, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        body.seriesId ? Number(body.seriesId) : null,
        title,
        (body.subtitle ?? '').trim(),
        imageUrl,
        (body.ctaUrl ?? '/catalog').trim(),
        Number(body.sortOrder ?? 0) || 0,
        body.isActive === false ? 0 : 1
      )
      .run();
    const row = await ctx.env.DB.prepare('SELECT * FROM banners WHERE id = ?')
      .bind(Number(res.meta?.last_row_id))
      .first();
    return jsonResponse(201, {
      item: row
        ? {
            id: Number(row.id),
            seriesId: row.series_id != null ? Number(row.series_id) : null,
            title: row.title,
            subtitle: row.subtitle,
            imageUrl: row.image_url,
            ctaUrl: row.cta_url,
            sortOrder: Number(row.sort_order),
            isActive: Number(row.is_active) === 1,
          }
        : null,
    });
  });

  router.put('/api/admin/banners/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID banner');
    const existing = await ctx.env.DB.prepare('SELECT * FROM banners WHERE id = ?').bind(id).first();
    if (!existing) throw new AppError(404, 'Banner tidak ditemukan.', 'NOT_FOUND');

    const body = await readJsonBody<{
      seriesId?: number | null;
      title?: string;
      subtitle?: string;
      imageUrl?: string;
      ctaUrl?: string;
      sortOrder?: number;
      isActive?: boolean;
    }>(ctx.request);
    await ctx.env.DB.prepare(
      `UPDATE banners
       SET series_id = ?, title = ?, subtitle = ?, image_url = ?, cta_url = ?, sort_order = ?, is_active = ?
       WHERE id = ?`
    )
      .bind(
        body.seriesId === undefined ? existing.series_id : body.seriesId || null,
        body.title?.trim() || existing.title,
        body.subtitle === undefined ? existing.subtitle : body.subtitle.trim(),
        body.imageUrl?.trim() || existing.image_url,
        body.ctaUrl?.trim() || existing.cta_url,
        body.sortOrder !== undefined ? Number(body.sortOrder) || 0 : Number(existing.sort_order),
        body.isActive !== undefined ? (body.isActive ? 1 : 0) : Number(existing.is_active),
        id
      )
      .run();
    const row = await ctx.env.DB.prepare('SELECT * FROM banners WHERE id = ?').bind(id).first();
    return jsonResponse(200, {
      item: row
        ? {
            id: Number(row.id),
            seriesId: row.series_id != null ? Number(row.series_id) : null,
            title: row.title,
            subtitle: row.subtitle,
            imageUrl: row.image_url,
            ctaUrl: row.cta_url,
            sortOrder: Number(row.sort_order),
            isActive: Number(row.is_active) === 1,
          }
        : null,
    });
  });

  router.delete('/api/admin/banners/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID banner');
    const info = await ctx.env.DB.prepare('DELETE FROM banners WHERE id = ?').bind(id).run();
    if (!info.meta?.changes) throw new AppError(404, 'Banner tidak ditemukan.', 'NOT_FOUND');
    return jsonResponse(200, { ok: true, id });
  });

  // ADMIN SCHEDULE
  router.get('/api/admin/schedule', async (ctx) => {
    requireAdmin(ctx);
    const res = await ctx.env.DB.prepare(
      `${SERIES_SELECT_WITH_LATEST}
       ORDER BY COALESCE(s.schedule_day, 99) ASC, COALESCE(s.schedule_time, '23:59') ASC, s.title ASC`
    ).all();
    return jsonResponse(200, { items: await mapSeriesRows(ctx.env.DB, res.results ?? []) });
  });

  router.patch('/api/admin/schedule/:seriesId', async (ctx) => {
    requireAdmin(ctx);
    const db = ctx.env.DB;
    const seriesId = ensurePositiveInt(ctx.params.seriesId, 'ID serial');
    const exists = await db.prepare('SELECT id FROM series WHERE id = ?').bind(seriesId).first();
    if (!exists) throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');
    const body = await readJsonBody<{
      scheduleDay?: number | null;
      scheduleTime?: string | null;
      status?: SeriesStatus;
    }>(ctx.request);
    const day =
      body.scheduleDay === null || body.scheduleDay === undefined
        ? null
        : Math.min(7, Math.max(1, Number(body.scheduleDay)));
    const time = body.scheduleTime?.trim() || null;
    if (body.status && ['ongoing', 'completed'].includes(body.status)) {
      await db
        .prepare(
          `UPDATE series SET schedule_day = ?, schedule_time = ?, status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?`
        )
        .bind(day, time, body.status, seriesId)
        .run();
    } else {
      await db
        .prepare(
          `UPDATE series SET schedule_day = ?, schedule_time = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?`
        )
        .bind(day, time, seriesId)
        .run();
    }
    const updated = await db
      .prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.id = ?`)
      .bind(seriesId)
      .first();
    return jsonResponse(200, { item: updated ? (await mapSeriesRows(db, [updated]))[0] : null });
  });

  // ADMIN USERS
  router.get('/api/admin/users', async (ctx) => {
    requireAdmin(ctx);
    const q = (ctx.query.get('q') ?? '').trim();
    const res = q
      ? await ctx.env.DB.prepare(
          `SELECT u.id, u.username, u.email, u.display_name, u.avatar_color, u.role, u.is_active, u.created_at,
                  (SELECT COUNT(*) FROM bookmarks b WHERE b.user_id = u.id) AS bookmark_count,
                  (SELECT COUNT(*) FROM watch_history h WHERE h.user_id = u.id) AS history_count
           FROM users u
           WHERE u.username LIKE ? OR u.email LIKE ? OR u.display_name LIKE ?
           ORDER BY u.created_at DESC`
        )
          .bind(`%${q}%`, `%${q}%`, `%${q}%`)
          .all()
      : await ctx.env.DB.prepare(
          `SELECT u.id, u.username, u.email, u.display_name, u.avatar_color, u.role, u.is_active, u.created_at,
                  (SELECT COUNT(*) FROM bookmarks b WHERE b.user_id = u.id) AS bookmark_count,
                  (SELECT COUNT(*) FROM watch_history h WHERE h.user_id = u.id) AS history_count
           FROM users u
           ORDER BY u.created_at DESC`
        ).all();

    return jsonResponse(200, {
      items: (res.results ?? []).map((r) => ({
        id: Number(r.id),
        username: r.username as string,
        email: r.email as string,
        displayName: r.display_name as string,
        avatarColor: r.avatar_color as string,
        role: r.role as UserRole,
        isActive: Number(r.is_active) === 1,
        createdAt: r.created_at as string,
        bookmarkCount: Number(r.bookmark_count),
        historyCount: Number(r.history_count),
      })),
    });
  });

  router.patch('/api/admin/users/:id', async (ctx) => {
    const admin = requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID pengguna');
    const existing = await ctx.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    if (!existing) throw new AppError(404, 'Pengguna tidak ditemukan.', 'NOT_FOUND');

    const body = await readJsonBody<{ role?: UserRole; isActive?: boolean }>(ctx.request);
    const role: UserRole =
      body.role === 'admin' || body.role === 'user' ? body.role : (existing.role as UserRole);
    const isActive =
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : Number(existing.is_active);
    if (id === admin.id && (role !== 'admin' || isActive !== 1)) {
      throw new AppError(
        400,
        'Tidak dapat menonaktifkan atau menurunkan peran akun admin yang sedang dipakai.',
        'SELF_LOCKOUT'
      );
    }
    await ctx.env.DB.prepare('UPDATE users SET role = ?, is_active = ? WHERE id = ?')
      .bind(role, isActive, id)
      .run();
    return jsonResponse(200, {
      item: {
        id,
        username: existing.username,
        email: existing.email,
        displayName: existing.display_name,
        avatarColor: existing.avatar_color,
        role,
        isActive: isActive === 1,
        createdAt: existing.created_at,
      },
    });
  });

  return router;
}

// Proxy & Range Serving Helpers

async function serveUploadFromD1(request: Request, env: Env, relPath: string): Promise<Response> {
  const safePath = validateSafeRelativePath(relPath);
  const row = await env.DB.prepare(
    'SELECT content_type, data_base64, size_bytes FROM uploaded_files WHERE path = ?'
  )
    .bind(safePath)
    .first<{ content_type: string; data_base64: string; size_bytes: number }>();
  if (!row) {
    throw new AppError(404, 'Berkas media tidak ditemukan.', 'FILE_NOT_FOUND');
  }

  const data = base64ToBytes(row.data_base64);
  const totalSize = data.byteLength;
  const headers = getSecurityHeaders({
    'Content-Type': row.content_type || getMimeType(safePath),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=3600',
  });

  const rangeHeader = request.headers.get('Range');
  if (rangeHeader && rangeHeader.startsWith('bytes=')) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match) {
      headers.set('Content-Range', `bytes */${totalSize}`);
      return new Response(null, { status: 416, headers });
    }
    const startRaw = match[1];
    const endRaw = match[2];
    let start: number;
    let end: number;
    if (startRaw === '' && endRaw !== '') {
      start = Math.max(0, totalSize - Number(endRaw));
      end = totalSize - 1;
    } else {
      start = startRaw ? Number(startRaw) : 0;
      end = endRaw ? Number(endRaw) : totalSize - 1;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || start >= totalSize) {
      headers.set('Content-Range', `bytes */${totalSize}`);
      return new Response(null, { status: 416, headers });
    }
    end = Math.min(end, totalSize - 1);
    const slice = data.subarray(start, end + 1);
    headers.set('Content-Range', `bytes ${start}-${end}/${totalSize}`);
    headers.set('Content-Length', String(slice.byteLength));
    return new Response(request.method === 'HEAD' ? null : slice, { status: 206, headers });
  }

  headers.set('Content-Length', String(totalSize));
  return new Response(request.method === 'HEAD' ? null : data, { status: 200, headers });
}

async function proxyOriginAsset(
  request: Request,
  env: Env,
  originRelPath: string,
  opts: { cacheControl: string; cfCacheTtl: number; forceContentType?: string }
): Promise<Response> {
  const safePath = validateSafeRelativePath(originRelPath);
  const baseOrigin = env.MEDIA_ORIGIN.replace(/\/+$/, '');
  const targetUrl = `${baseOrigin}/${safePath}`;

  const upstreamHeaders = new Headers();
  const rangeHeader = request.headers.get('Range');
  if (rangeHeader) {
    upstreamHeaders.set('Range', rangeHeader);
  }

  const upstream = await fetch(targetUrl, {
    method: request.method === 'HEAD' ? 'HEAD' : 'GET',
    headers: upstreamHeaders,
    cf: {
      cacheEverything: true,
      cacheTtl: opts.cfCacheTtl,
    },
  } as RequestInit);

  if (upstream.status === 404) {
    return jsonResponse(404, { error: 'Berkas tidak ditemukan.', code: 'NOT_FOUND' });
  }

  const mime = opts.forceContentType ?? getMimeType(safePath);
  const headers = getSecurityHeaders({
    'Content-Type': mime,
    'Cache-Control': opts.cacheControl,
    'Accept-Ranges': 'bytes',
  });

  const contentRange = upstream.headers.get('Content-Range');
  if (contentRange) headers.set('Content-Range', contentRange);
  const contentLength = upstream.headers.get('Content-Length');
  if (contentLength) headers.set('Content-Length', contentLength);
  const etag = upstream.headers.get('ETag');
  if (etag) headers.set('ETag', etag);

  return new Response(request.method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}

const router = buildRouter();

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const method = request.method.toUpperCase();
      if (method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: getSecurityHeaders() });
      }

      const url = new URL(request.url);
      const pathname = url.pathname;

      // 1. Native Media Streaming (/api/media/*) & D1 Uploads (/uploads/*)
      if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/api/media/')) {
        const rel = pathname.slice('/api/media/'.length);
        const isMeta = rel.endsWith('.vtt') || rel.endsWith('.m3u8');
        return await proxyOriginAsset(request, env, `assets/media/${rel}`, {
          cacheControl: isMeta ? 'public, max-age=300' : 'public, max-age=86400',
          cfCacheTtl: isMeta ? 300 : 86400,
        });
      }

      if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/uploads/')) {
        const rel = pathname.slice('/uploads/'.length);
        return await serveUploadFromD1(request, env, rel);
      }

      // 2. REST API (/api/*)
      if (pathname.startsWith('/api/')) {
        const matched = router.match(method, pathname);
        if (!matched) {
          return jsonResponse(404, { error: 'Endpoint API tidak ditemukan.', code: 'NOT_FOUND' });
        }
        const user = await resolveUser(request, env);
        const ctx: WorkerContext = {
          request,
          env,
          url,
          method,
          pathname,
          params: matched.params,
          query: url.searchParams,
          user,
        };
        return await matched.handler(ctx);
      }

      // 3. Static Web App & Admin CMS
      if (method !== 'GET' && method !== 'HEAD') {
        throw new AppError(405, 'Metode tidak diizinkan.', 'METHOD_NOT_ALLOWED');
      }

      if (pathname === '/admin' || pathname.startsWith('/admin/')) {
        return await proxyOriginAsset(request, env, 'admin.html', {
          cacheControl: 'no-cache',
          cfCacheTtl: 60,
          forceContentType: 'text/html; charset=utf-8',
        });
      }

      if (pathname !== '/' && getExtname(pathname) !== '') {
        const rel = pathname.replace(/^\/+/, '');
        const isAsset = rel.startsWith('assets/');
        const isDist = rel.startsWith('dist/');
        return await proxyOriginAsset(request, env, rel, {
          cacheControl: isAsset ? 'public, max-age=86400' : isDist ? 'no-cache' : 'public, max-age=300',
          cfCacheTtl: isAsset ? 86400 : 60,
        });
      }

      // SPA Fallback -> index.html
      return await proxyOriginAsset(request, env, 'index.html', {
        cacheControl: 'no-cache',
        cfCacheTtl: 60,
        forceContentType: 'text/html; charset=utf-8',
      });
    } catch (err) {
      return errorResponse(err);
    }
  },
};
