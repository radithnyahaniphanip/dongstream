import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { AppConfig } from '../config.ts';
import { runInTransaction, slugify } from '../db/database.ts';
import {
  SERIES_SELECT_WITH_LATEST,
  mapEpisodeRow,
  mapSeriesRows,
  mapSubtitleRow,
  mapVideoSourceRow,
  syncSeriesEpisodeCount,
} from '../db/queries.ts';
import { requireAdmin } from '../middleware/auth.ts';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  MAX_UPLOAD_BYTES,
  readJsonBody,
  readRawBody,
  sanitizeFilename,
} from '../middleware/security.ts';
import type { SeriesStatus, SeriesType, UserRole, VideoFormat } from '../types.ts';
import { AppError, sendJson } from '../utils/http.ts';
import type { Router } from '../utils/http.ts';
import { normalizeSubtitleContent } from '../utils/subtitles.ts';

function ensurePositiveInt(raw: string | undefined, label: string): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, `${label} tidak valid.`, 'INVALID_ID');
  }
  return n;
}

function saveUploadedBytes(
  uploadDir: string,
  originalName: string,
  data: Buffer,
  folder = ''
): { filename: string; url: string; sizeBytes: number } {
  const safeBase = sanitizeFilename(originalName || 'file.bin');
  const rawExt = path.extname(safeBase).toLowerCase();
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(rawExt)) {
    throw new AppError(
      400,
      `Ekstensi file ${rawExt || '(kosong)'} tidak didukung. Gunakan: ${Array.from(ALLOWED_UPLOAD_EXTENSIONS).join(', ')}`,
      'UNSUPPORTED_FILE_TYPE'
    );
  }

  let finalExt = rawExt;
  let finalBytes = data;
  if (rawExt === '.srt') {
    const vttText = normalizeSubtitleContent(data.toString('utf8'), '.srt');
    finalBytes = Buffer.from(vttText, 'utf8');
    finalExt = '.vtt';
  } else if (rawExt === '.vtt') {
    const vttText = normalizeSubtitleContent(data.toString('utf8'), '.vtt');
    finalBytes = Buffer.from(vttText, 'utf8');
  }

  const stem = path.basename(safeBase, rawExt).slice(0, 40) || 'asset';
  const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${stem}${finalExt}`;
  const cleanFolder = folder ? sanitizeFilename(folder) : '';
  const targetDir = cleanFolder ? path.join(uploadDir, cleanFolder) : uploadDir;
  fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, unique);
  fs.writeFileSync(targetPath, finalBytes);

  const relUrl = cleanFolder ? `/uploads/${cleanFolder}/${unique}` : `/uploads/${unique}`;
  return { filename: unique, url: relUrl, sizeBytes: finalBytes.length };
}

function parseSimpleMultipart(
  buf: Buffer,
  contentType: string
): { filename: string; data: Buffer; folder: string } | null {
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  if (!boundaryMatch) return null;
  const boundary = `--${boundaryMatch[1] ?? boundaryMatch[2]}`.trim();
  const boundaryBuf = Buffer.from(boundary, 'utf8');
  const headerEndMarker = Buffer.from('\r\n\r\n', 'utf8');

  let filename = 'upload.bin';
  let fileData: Buffer | null = null;
  let folder = '';

  let pos = buf.indexOf(boundaryBuf);
  while (pos !== -1) {
    const partStart = pos + boundaryBuf.length;
    if (buf.subarray(partStart, partStart + 2).toString('utf8') === '--') break;
    const nextPos = buf.indexOf(boundaryBuf, partStart);
    if (nextPos === -1) break;

    const part = buf.subarray(partStart, nextPos);
    const trimmed =
      part.subarray(0, 2).toString('utf8') === '\r\n' ? part.subarray(2) : part;
    const splitIdx = trimmed.indexOf(headerEndMarker);
    if (splitIdx !== -1) {
      const headersText = trimmed.subarray(0, splitIdx).toString('utf8');
      let body = trimmed.subarray(splitIdx + 4);
      if (body.length >= 2 && body[body.length - 2] === 13 && body[body.length - 1] === 10) {
        body = body.subarray(0, body.length - 2);
      }

      const fnMatch = /filename="([^"]+)"/i.exec(headersText);
      const nameMatch = /name="([^"]+)"/i.exec(headersText);
      if (fnMatch) {
        filename = fnMatch[1]!;
        fileData = body;
      } else if (nameMatch?.[1] === 'folder') {
        folder = body.toString('utf8').trim();
      }
    }
    pos = nextPos;
  }

  if (!fileData) return null;
  return { filename, data: fileData, folder };
}

export function registerAdminRoutes(
  router: Router,
  db: DatabaseSync,
  config: AppConfig
): void {
  // Dashboard Stats
  router.get('/api/admin/stats', (ctx) => {
    requireAdmin(ctx);
    const seriesCount = (db.prepare('SELECT COUNT(*) AS cnt FROM series').get() as { cnt: number })
      .cnt;
    const episodeCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM episodes').get() as { cnt: number }
    ).cnt;
    const sourceCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM video_sources').get() as { cnt: number }
    ).cnt;
    const subtitleCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM subtitles').get() as { cnt: number }
    ).cnt;
    const userCount = (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
    const totalViews = (
      db.prepare('SELECT COALESCE(SUM(views_count), 0) AS total FROM series').get() as {
        total: number;
      }
    ).total;
    const ongoingCount = (
      db.prepare("SELECT COUNT(*) AS cnt FROM series WHERE status = 'ongoing'").get() as {
        cnt: number;
      }
    ).cnt;

    const topSeriesRaw = db
      .prepare(`${SERIES_SELECT_WITH_LATEST} ORDER BY s.views_count DESC LIMIT 6`)
      .all() as Array<any>;

    const recentEpisodes = db
      .prepare(
        `SELECT e.id, e.episode_number, e.title, e.release_date, e.views_count, e.created_at,
                s.id AS series_id, s.title AS series_title, s.slug AS series_slug, s.type AS series_type
         FROM episodes e
         INNER JOIN series s ON s.id = e.series_id
         ORDER BY e.created_at DESC, e.id DESC
         LIMIT 8`
      )
      .all()
      .map((r: any) => ({
        id: r.id as number,
        episodeNumber: Number(r.episode_number),
        title: r.title as string,
        releaseDate: r.release_date as string,
        viewsCount: r.views_count as number,
        createdAt: r.created_at as string,
        seriesId: r.series_id as number,
        seriesTitle: r.series_title as string,
        seriesSlug: r.series_slug as string,
        seriesType: r.series_type as SeriesType,
      }));

    sendJson(ctx.res, 200, {
      kpis: {
        seriesCount,
        ongoingCount,
        episodeCount,
        sourceCount,
        subtitleCount,
        userCount,
        totalViews,
      },
      topSeries: mapSeriesRows(db, topSeriesRaw),
      recentEpisodes,
    });
  });

  // Upload endpoint (supports multipart/form-data OR JSON { filename, contentBase64, folder })
  router.post('/api/admin/upload', async (ctx) => {
    requireAdmin(ctx);
    const contentType = ctx.req.headers['content-type'] ?? '';

    if (contentType.includes('multipart/form-data')) {
      const buf = await readRawBody(ctx.req, MAX_UPLOAD_BYTES);
      const parsed = parseSimpleMultipart(buf, contentType);
      if (!parsed) {
        throw new AppError(400, 'File upload tidak ditemukan dalam request multipart.', 'MISSING_FILE');
      }
      const saved = saveUploadedBytes(config.uploadDir, parsed.filename, parsed.data, parsed.folder);
      sendJson(ctx.res, 201, saved);
      return;
    }

    const body = await readJsonBody<{
      filename?: string;
      contentBase64?: string;
      textContent?: string;
      folder?: string;
    }>(ctx.req);

    if (!body.filename) {
      throw new AppError(400, 'Nama file wajib diisi.', 'MISSING_FILENAME');
    }

    let bytes: Buffer;
    if (typeof body.contentBase64 === 'string' && body.contentBase64.length > 0) {
      const cleanBase64 = body.contentBase64.replace(/^data:[^;]+;base64,/, '');
      bytes = Buffer.from(cleanBase64, 'base64');
    } else if (typeof body.textContent === 'string') {
      bytes = Buffer.from(body.textContent, 'utf8');
    } else {
      throw new AppError(400, 'Isi file wajib disertakan (base64 atau teks).', 'MISSING_CONTENT');
    }

    if (bytes.length > MAX_UPLOAD_BYTES) {
      throw new AppError(413, 'Ukuran file melebihi 50 MB.', 'PAYLOAD_TOO_LARGE');
    }

    const saved = saveUploadedBytes(config.uploadDir, body.filename, bytes, body.folder ?? '');
    sendJson(ctx.res, 201, saved);
  });

  // SERIES CRUD
  router.get('/api/admin/series', (ctx) => {
    requireAdmin(ctx);
    const q = (ctx.query.get('q') ?? '').trim();
    const rows = (
      q
        ? db
            .prepare(
              `${SERIES_SELECT_WITH_LATEST}
               WHERE s.title LIKE ? OR COALESCE(s.alt_title, '') LIKE ? OR s.studio LIKE ?
               ORDER BY s.updated_at DESC, s.id DESC`
            )
            .all(`%${q}%`, `%${q}%`, `%${q}%`)
        : db.prepare(`${SERIES_SELECT_WITH_LATEST} ORDER BY s.updated_at DESC, s.id DESC`).all()
    ) as Array<any>;

    sendJson(ctx.res, 200, { items: mapSeriesRows(db, rows) });
  });

  router.post('/api/admin/series', async (ctx) => {
    requireAdmin(ctx);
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
    }>(ctx.req);

    const title = (body.title ?? '').trim();
    if (!title) throw new AppError(400, 'Judul serial wajib diisi.', 'MISSING_TITLE');

    const slug = slugify(body.slug?.trim() || title);
    if (!slug) throw new AppError(400, 'Slug tidak valid.', 'INVALID_SLUG');

    const exists = db.prepare('SELECT id FROM series WHERE slug = ?').get(slug);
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

    const newId = runInTransaction(db, () => {
      const res = db
        .prepare(
          `INSERT INTO series (
            title, alt_title, slug, synopsis, type, status, release_year, rating,
            studio, poster_url, banner_url, schedule_day, schedule_time
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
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
        );
      const id = Number(res.lastInsertRowid);
      if (Array.isArray(body.genreIds)) {
        const ins = db.prepare(
          'INSERT OR IGNORE INTO series_genres (series_id, genre_id) VALUES (?, ?)'
        );
        for (const gid of body.genreIds) {
          if (Number.isInteger(Number(gid))) ins.run(id, Number(gid));
        }
      }
      return id;
    });

    const created = db.prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.id = ?`).get(newId) as any;
    sendJson(ctx.res, 201, { item: mapSeriesRows(db, [created])[0] });
  });

  router.put('/api/admin/series/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID serial');
    const existing = db.prepare('SELECT * FROM series WHERE id = ?').get(id) as any;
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
    }>(ctx.req);

    const title = (body.title ?? existing.title).trim();
    const slug = body.slug ? slugify(body.slug) : existing.slug;
    if (slug !== existing.slug) {
      const dup = db.prepare('SELECT id FROM series WHERE slug = ? AND id != ?').get(slug, id);
      if (dup) throw new AppError(409, 'Slug sudah digunakan serial lain.', 'SLUG_EXISTS');
    }

    const type: SeriesType = ['donghua', 'anime', 'movie'].includes(body.type ?? '')
      ? body.type!
      : existing.type;
    const status: SeriesStatus = ['ongoing', 'completed'].includes(body.status ?? '')
      ? body.status!
      : existing.status;
    const releaseYear = Number(body.releaseYear ?? existing.release_year) || existing.release_year;
    const rating = Math.max(0, Math.min(10, Number(body.rating ?? existing.rating)));
    const scheduleDay =
      body.scheduleDay === null
        ? null
        : body.scheduleDay !== undefined
          ? Math.min(7, Math.max(1, Number(body.scheduleDay)))
          : existing.schedule_day;
    const scheduleTime =
      body.scheduleTime === undefined ? existing.schedule_time : body.scheduleTime?.trim() || null;

    runInTransaction(db, () => {
      db.prepare(
        `UPDATE series
         SET title = ?, alt_title = ?, slug = ?, synopsis = ?, type = ?, status = ?,
             release_year = ?, rating = ?, studio = ?, poster_url = ?, banner_url = ?,
             schedule_day = ?, schedule_time = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ?`
      ).run(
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
      );

      if (Array.isArray(body.genreIds)) {
        db.prepare('DELETE FROM series_genres WHERE series_id = ?').run(id);
        const ins = db.prepare(
          'INSERT OR IGNORE INTO series_genres (series_id, genre_id) VALUES (?, ?)'
        );
        for (const gid of body.genreIds) {
          if (Number.isInteger(Number(gid))) ins.run(id, Number(gid));
        }
      }
    });

    const updated = db.prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.id = ?`).get(id) as any;
    sendJson(ctx.res, 200, { item: mapSeriesRows(db, [updated])[0] });
  });

  router.delete('/api/admin/series/:id', (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID serial');
    const info = db.prepare('DELETE FROM series WHERE id = ?').run(id);
    if (info.changes === 0) throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');
    sendJson(ctx.res, 200, { ok: true, id });
  });

  // EPISODES + VIDEO SOURCES + SUBTITLES CRUD
  router.get('/api/admin/series/:seriesId/episodes', (ctx) => {
    requireAdmin(ctx);
    const seriesId = ensurePositiveInt(ctx.params.seriesId, 'ID serial');
    const epRows = db
      .prepare('SELECT * FROM episodes WHERE series_id = ? ORDER BY episode_number ASC, id ASC')
      .all(seriesId) as Array<any>;

    const items = epRows.map((ep) => {
      const sources = db
        .prepare('SELECT * FROM video_sources WHERE episode_id = ? ORDER BY is_default DESC, id ASC')
        .all(ep.id) as Array<any>;
      const subtitles = db
        .prepare('SELECT * FROM subtitles WHERE episode_id = ? ORDER BY is_default DESC, id ASC')
        .all(ep.id) as Array<any>;
      return {
        ...mapEpisodeRow(ep),
        sources: sources.map(mapVideoSourceRow),
        subtitles: subtitles.map(mapSubtitleRow),
      };
    });

    sendJson(ctx.res, 200, { items });
  });

  router.post('/api/admin/series/:seriesId/episodes', async (ctx) => {
    requireAdmin(ctx);
    const seriesId = ensurePositiveInt(ctx.params.seriesId, 'ID serial');
    const seriesExists = db.prepare('SELECT id, banner_url, poster_url FROM series WHERE id = ?').get(seriesId) as any;
    if (!seriesExists) throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');

    const body = await readJsonBody<{
      episodeNumber?: number;
      title?: string;
      synopsis?: string;
      thumbnailUrl?: string;
      durationSeconds?: number;
      releaseDate?: string;
    }>(ctx.req);

    const episodeNumber = Number(body.episodeNumber);
    if (!Number.isFinite(episodeNumber) || episodeNumber <= 0) {
      throw new AppError(400, 'Nomor episode harus lebih dari 0.', 'INVALID_EPISODE_NUMBER');
    }
    const title = (body.title ?? `Episode ${episodeNumber}`).trim();
    const durationSeconds = Math.max(1, Number(body.durationSeconds ?? 12) || 12);
    const releaseDate =
      body.releaseDate?.trim() || new Date().toISOString().slice(0, 10);

    const dup = db
      .prepare('SELECT id FROM episodes WHERE series_id = ? AND episode_number = ?')
      .get(seriesId, episodeNumber);
    if (dup) {
      throw new AppError(409, `Episode ${episodeNumber} sudah ada di serial ini.`, 'EPISODE_EXISTS');
    }

    const res = db
      .prepare(
        `INSERT INTO episodes (series_id, episode_number, title, synopsis, thumbnail_url, duration_seconds, release_date)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        seriesId,
        episodeNumber,
        title,
        body.synopsis?.trim() || null,
        body.thumbnailUrl?.trim() || seriesExists.banner_url || seriesExists.poster_url,
        durationSeconds,
        releaseDate
      );
    syncSeriesEpisodeCount(db, seriesId);

    const created = db.prepare('SELECT * FROM episodes WHERE id = ?').get(Number(res.lastInsertRowid)) as any;
    sendJson(ctx.res, 201, { item: { ...mapEpisodeRow(created), sources: [], subtitles: [] } });
  });

  router.put('/api/admin/episodes/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID episode');
    const existing = db.prepare('SELECT * FROM episodes WHERE id = ?').get(id) as any;
    if (!existing) throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');

    const body = await readJsonBody<{
      episodeNumber?: number;
      title?: string;
      synopsis?: string | null;
      thumbnailUrl?: string | null;
      durationSeconds?: number;
      releaseDate?: string;
    }>(ctx.req);

    const episodeNumber =
      body.episodeNumber !== undefined ? Number(body.episodeNumber) : Number(existing.episode_number);
    if (!Number.isFinite(episodeNumber) || episodeNumber <= 0) {
      throw new AppError(400, 'Nomor episode tidak valid.', 'INVALID_EPISODE_NUMBER');
    }

    db.prepare(
      `UPDATE episodes
       SET episode_number = ?, title = ?, synopsis = ?, thumbnail_url = ?, duration_seconds = ?, release_date = ?
       WHERE id = ?`
    ).run(
      episodeNumber,
      body.title?.trim() || existing.title,
      body.synopsis === undefined ? existing.synopsis : body.synopsis?.trim() || null,
      body.thumbnailUrl === undefined ? existing.thumbnail_url : body.thumbnailUrl?.trim() || null,
      body.durationSeconds !== undefined
        ? Math.max(1, Number(body.durationSeconds) || 12)
        : existing.duration_seconds,
      body.releaseDate?.trim() || existing.release_date,
      id
    );

    const updated = db.prepare('SELECT * FROM episodes WHERE id = ?').get(id) as any;
    sendJson(ctx.res, 200, { item: mapEpisodeRow(updated) });
  });

  router.delete('/api/admin/episodes/:id', (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID episode');
    const ep = db.prepare('SELECT series_id FROM episodes WHERE id = ?').get(id) as
      | { series_id: number }
      | undefined;
    if (!ep) throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');
    db.prepare('DELETE FROM episodes WHERE id = ?').run(id);
    syncSeriesEpisodeCount(db, ep.series_id);
    sendJson(ctx.res, 200, { ok: true, id });
  });

  // VIDEO SOURCES — strictly native direct streams (.mp4 / .m3u8) only, no embeds/iframes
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

  function validateDirectStreamUrl(rawUrl: string): string {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      throw new AppError(400, 'URL sumber video wajib diisi.', 'MISSING_URL');
    }

    const isInternalPath = trimmed.startsWith('/api/media/') || trimmed.startsWith('/uploads/');
    if (isInternalPath) {
      if (/[<>]/.test(trimmed) || /\.\./.test(trimmed)) {
        throw new AppError(
          400,
          'Path sumber video internal tidak valid.',
          'INVALID_STREAM_URL'
        );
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
      throw new AppError(
        400,
        'Protokol URL harus http:// atau https://.',
        'INVALID_STREAM_URL'
      );
    }

    return parsed.toString();
  }

  router.post('/api/admin/episodes/:episodeId/sources', async (ctx) => {
    requireAdmin(ctx);
    const episodeId = ensurePositiveInt(ctx.params.episodeId, 'ID episode');
    if (!db.prepare('SELECT id FROM episodes WHERE id = ?').get(episodeId)) {
      throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');
    }

    const body = await readJsonBody<{
      serverName?: string;
      quality?: string;
      format?: VideoFormat;
      url?: string;
      isDefault?: boolean;
    }>(ctx.req);

    const serverName = (body.serverName ?? 'Server ID-1 (Fast CDN)').trim();
    const quality = (body.quality ?? '720p').trim();
    const format: VideoFormat = body.format === 'hls' ? 'hls' : 'mp4';
    const url = validateDirectStreamUrl(body.url ?? '');

    const isDefault = body.isDefault === true ? 1 : 0;
    const id = runInTransaction(db, () => {
      if (isDefault === 1) {
        db.prepare('UPDATE video_sources SET is_default = 0 WHERE episode_id = ?').run(episodeId);
      }
      const res = db
        .prepare(
          `INSERT INTO video_sources (episode_id, server_name, quality, format, url, is_default)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(episodeId, serverName, quality, format, url, isDefault);
      return Number(res.lastInsertRowid);
    });

    const row = db.prepare('SELECT * FROM video_sources WHERE id = ?').get(id) as any;
    sendJson(ctx.res, 201, { item: mapVideoSourceRow(row) });
  });

  router.delete('/api/admin/sources/:id', (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID sumber video');
    const info = db.prepare('DELETE FROM video_sources WHERE id = ?').run(id);
    if (info.changes === 0) throw new AppError(404, 'Sumber video tidak ditemukan.', 'NOT_FOUND');
    sendJson(ctx.res, 200, { ok: true, id });
  });

  // SUBTITLES (supports URL or raw VTT/SRT text auto-converted to VTT)
  router.post('/api/admin/episodes/:episodeId/subtitles', async (ctx) => {
    requireAdmin(ctx);
    const episodeId = ensurePositiveInt(ctx.params.episodeId, 'ID episode');
    if (!db.prepare('SELECT id FROM episodes WHERE id = ?').get(episodeId)) {
      throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');
    }

    const body = await readJsonBody<{
      language?: string;
      label?: string;
      url?: string;
      content?: string;
      filename?: string;
      isDefault?: boolean;
    }>(ctx.req);

    const language = (body.language ?? 'id').trim().toLowerCase().slice(0, 12);
    const label = (body.label ?? (language === 'id' ? 'Indonesia (Sub Indo)' : 'English')).trim();
    let finalUrl = (body.url ?? '').trim();

    if (!finalUrl && typeof body.content === 'string' && body.content.trim().length > 0) {
      const ext = (body.filename ?? '').toLowerCase().endsWith('.srt') ? '.srt' : '.vtt';
      const saved = saveUploadedBytes(
        config.uploadDir,
        body.filename || `ep-${episodeId}-${language}${ext}`,
        Buffer.from(body.content, 'utf8'),
        'subs'
      );
      finalUrl = saved.url;
    }

    if (!finalUrl) {
      throw new AppError(400, 'URL atau isi subtitle (.vtt/.srt) wajib diisi.', 'MISSING_SUBTITLE');
    }

    const isDefault = body.isDefault === true ? 1 : 0;
    const id = runInTransaction(db, () => {
      if (isDefault === 1) {
        db.prepare('UPDATE subtitles SET is_default = 0 WHERE episode_id = ?').run(episodeId);
      }
      const res = db
        .prepare(
          `INSERT INTO subtitles (episode_id, language, label, url, is_default)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(episodeId, language, label, finalUrl, isDefault);
      return Number(res.lastInsertRowid);
    });

    const row = db.prepare('SELECT * FROM subtitles WHERE id = ?').get(id) as any;
    sendJson(ctx.res, 201, { item: mapSubtitleRow(row) });
  });

  router.delete('/api/admin/subtitles/:id', (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID subtitle');
    const info = db.prepare('DELETE FROM subtitles WHERE id = ?').run(id);
    if (info.changes === 0) throw new AppError(404, 'Subtitle tidak ditemukan.', 'NOT_FOUND');
    sendJson(ctx.res, 200, { ok: true, id });
  });

  // GENRES CRUD
  router.get('/api/admin/genres', (ctx) => {
    requireAdmin(ctx);
    const items = db
      .prepare(
        `SELECT g.id, g.name, g.slug, COUNT(sg.series_id) AS series_count
         FROM genres g
         LEFT JOIN series_genres sg ON sg.genre_id = g.id
         GROUP BY g.id
         ORDER BY g.name ASC`
      )
      .all()
      .map((g: any) => ({
        id: g.id as number,
        name: g.name as string,
        slug: g.slug as string,
        seriesCount: Number(g.series_count),
      }));
    sendJson(ctx.res, 200, { items });
  });

  router.post('/api/admin/genres', async (ctx) => {
    requireAdmin(ctx);
    const body = await readJsonBody<{ name?: string; slug?: string }>(ctx.req);
    const name = (body.name ?? '').trim();
    if (!name) throw new AppError(400, 'Nama genre wajib diisi.', 'MISSING_NAME');
    const slug = slugify(body.slug?.trim() || name);
    if (db.prepare('SELECT id FROM genres WHERE slug = ? OR name = ?').get(slug, name)) {
      throw new AppError(409, 'Genre sudah ada.', 'GENRE_EXISTS');
    }
    const res = db.prepare('INSERT INTO genres (name, slug) VALUES (?, ?)').run(name, slug);
    sendJson(ctx.res, 201, {
      item: { id: Number(res.lastInsertRowid), name, slug, seriesCount: 0 },
    });
  });

  router.put('/api/admin/genres/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID genre');
    const existing = db.prepare('SELECT * FROM genres WHERE id = ?').get(id) as any;
    if (!existing) throw new AppError(404, 'Genre tidak ditemukan.', 'NOT_FOUND');

    const body = await readJsonBody<{ name?: string; slug?: string }>(ctx.req);
    const name = (body.name ?? existing.name).trim();
    const slug = slugify(body.slug?.trim() || name);
    db.prepare('UPDATE genres SET name = ?, slug = ? WHERE id = ?').run(name, slug, id);
    sendJson(ctx.res, 200, { item: { id, name, slug } });
  });

  router.delete('/api/admin/genres/:id', (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID genre');
    const info = db.prepare('DELETE FROM genres WHERE id = ?').run(id);
    if (info.changes === 0) throw new AppError(404, 'Genre tidak ditemukan.', 'NOT_FOUND');
    sendJson(ctx.res, 200, { ok: true, id });
  });

  // BANNERS CRUD
  router.get('/api/admin/banners', (ctx) => {
    requireAdmin(ctx);
    const items = db
      .prepare(
        `SELECT b.*, s.title AS series_title
         FROM banners b
         LEFT JOIN series s ON s.id = b.series_id
         ORDER BY b.sort_order ASC, b.id DESC`
      )
      .all()
      .map((r: any) => ({
        id: r.id as number,
        seriesId: (r.series_id as number | null) ?? null,
        seriesTitle: (r.series_title as string | null) ?? null,
        title: r.title as string,
        subtitle: r.subtitle as string,
        imageUrl: r.image_url as string,
        ctaUrl: r.cta_url as string,
        sortOrder: r.sort_order as number,
        isActive: r.is_active === 1,
      }));
    sendJson(ctx.res, 200, { items });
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
    }>(ctx.req);

    const title = (body.title ?? '').trim();
    const imageUrl = (body.imageUrl ?? '').trim();
    if (!title || !imageUrl) {
      throw new AppError(400, 'Judul dan gambar banner wajib diisi.', 'MISSING_FIELDS');
    }
    const res = db
      .prepare(
        `INSERT INTO banners (series_id, title, subtitle, image_url, cta_url, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        body.seriesId ? Number(body.seriesId) : null,
        title,
        (body.subtitle ?? '').trim(),
        imageUrl,
        (body.ctaUrl ?? '/catalog').trim(),
        Number(body.sortOrder ?? 0) || 0,
        body.isActive === false ? 0 : 1
      );
    const row = db.prepare('SELECT * FROM banners WHERE id = ?').get(Number(res.lastInsertRowid)) as any;
    sendJson(ctx.res, 201, {
      item: {
        id: row.id,
        seriesId: row.series_id,
        title: row.title,
        subtitle: row.subtitle,
        imageUrl: row.image_url,
        ctaUrl: row.cta_url,
        sortOrder: row.sort_order,
        isActive: row.is_active === 1,
      },
    });
  });

  router.put('/api/admin/banners/:id', async (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID banner');
    const existing = db.prepare('SELECT * FROM banners WHERE id = ?').get(id) as any;
    if (!existing) throw new AppError(404, 'Banner tidak ditemukan.', 'NOT_FOUND');

    const body = await readJsonBody<{
      seriesId?: number | null;
      title?: string;
      subtitle?: string;
      imageUrl?: string;
      ctaUrl?: string;
      sortOrder?: number;
      isActive?: boolean;
    }>(ctx.req);

    db.prepare(
      `UPDATE banners
       SET series_id = ?, title = ?, subtitle = ?, image_url = ?, cta_url = ?, sort_order = ?, is_active = ?
       WHERE id = ?`
    ).run(
      body.seriesId === undefined ? existing.series_id : body.seriesId || null,
      body.title?.trim() || existing.title,
      body.subtitle === undefined ? existing.subtitle : body.subtitle.trim(),
      body.imageUrl?.trim() || existing.image_url,
      body.ctaUrl?.trim() || existing.cta_url,
      body.sortOrder !== undefined ? Number(body.sortOrder) || 0 : existing.sort_order,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active,
      id
    );

    const row = db.prepare('SELECT * FROM banners WHERE id = ?').get(id) as any;
    sendJson(ctx.res, 200, {
      item: {
        id: row.id,
        seriesId: row.series_id,
        title: row.title,
        subtitle: row.subtitle,
        imageUrl: row.image_url,
        ctaUrl: row.cta_url,
        sortOrder: row.sort_order,
        isActive: row.is_active === 1,
      },
    });
  });

  router.delete('/api/admin/banners/:id', (ctx) => {
    requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID banner');
    const info = db.prepare('DELETE FROM banners WHERE id = ?').run(id);
    if (info.changes === 0) throw new AppError(404, 'Banner tidak ditemukan.', 'NOT_FOUND');
    sendJson(ctx.res, 200, { ok: true, id });
  });

  // SCHEDULE MANAGEMENT
  router.get('/api/admin/schedule', (ctx) => {
    requireAdmin(ctx);
    const rows = db
      .prepare(
        `${SERIES_SELECT_WITH_LATEST}
         ORDER BY COALESCE(s.schedule_day, 99) ASC, COALESCE(s.schedule_time, '23:59') ASC, s.title ASC`
      )
      .all() as Array<any>;
    sendJson(ctx.res, 200, { items: mapSeriesRows(db, rows) });
  });

  router.patch('/api/admin/schedule/:seriesId', async (ctx) => {
    requireAdmin(ctx);
    const seriesId = ensurePositiveInt(ctx.params.seriesId, 'ID serial');
    if (!db.prepare('SELECT id FROM series WHERE id = ?').get(seriesId)) {
      throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');
    }

    const body = await readJsonBody<{
      scheduleDay?: number | null;
      scheduleTime?: string | null;
      status?: SeriesStatus;
    }>(ctx.req);

    const day =
      body.scheduleDay === null || body.scheduleDay === undefined
        ? null
        : Math.min(7, Math.max(1, Number(body.scheduleDay)));
    const time = body.scheduleTime?.trim() || null;

    if (body.status && ['ongoing', 'completed'].includes(body.status)) {
      db.prepare(
        `UPDATE series SET schedule_day = ?, schedule_time = ?, status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?`
      ).run(day, time, body.status, seriesId);
    } else {
      db.prepare(
        `UPDATE series SET schedule_day = ?, schedule_time = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?`
      ).run(day, time, seriesId);
    }

    const updated = db.prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.id = ?`).get(seriesId) as any;
    sendJson(ctx.res, 200, { item: mapSeriesRows(db, [updated])[0] });
  });

  // USERS MANAGEMENT
  router.get('/api/admin/users', (ctx) => {
    requireAdmin(ctx);
    const q = (ctx.query.get('q') ?? '').trim();
    const rows = (
      q
        ? db
            .prepare(
              `SELECT u.id, u.username, u.email, u.display_name, u.avatar_color, u.role, u.is_active, u.created_at,
                      (SELECT COUNT(*) FROM bookmarks b WHERE b.user_id = u.id) AS bookmark_count,
                      (SELECT COUNT(*) FROM watch_history h WHERE h.user_id = u.id) AS history_count
               FROM users u
               WHERE u.username LIKE ? OR u.email LIKE ? OR u.display_name LIKE ?
               ORDER BY u.created_at DESC`
            )
            .all(`%${q}%`, `%${q}%`, `%${q}%`)
        : db
            .prepare(
              `SELECT u.id, u.username, u.email, u.display_name, u.avatar_color, u.role, u.is_active, u.created_at,
                      (SELECT COUNT(*) FROM bookmarks b WHERE b.user_id = u.id) AS bookmark_count,
                      (SELECT COUNT(*) FROM watch_history h WHERE h.user_id = u.id) AS history_count
               FROM users u
               ORDER BY u.created_at DESC`
            )
            .all()
    ) as Array<any>;

    sendJson(ctx.res, 200, {
      items: rows.map((r) => ({
        id: r.id as number,
        username: r.username as string,
        email: r.email as string,
        displayName: r.display_name as string,
        avatarColor: r.avatar_color as string,
        role: r.role as UserRole,
        isActive: r.is_active === 1,
        createdAt: r.created_at as string,
        bookmarkCount: Number(r.bookmark_count),
        historyCount: Number(r.history_count),
      })),
    });
  });

  router.patch('/api/admin/users/:id', async (ctx) => {
    const admin = requireAdmin(ctx);
    const id = ensurePositiveInt(ctx.params.id, 'ID pengguna');
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
    if (!existing) throw new AppError(404, 'Pengguna tidak ditemukan.', 'NOT_FOUND');

    const body = await readJsonBody<{ role?: UserRole; isActive?: boolean }>(ctx.req);
    const role: UserRole = body.role === 'admin' || body.role === 'user' ? body.role : existing.role;
    const isActive =
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active;

    if (id === admin.id && (role !== 'admin' || isActive !== 1)) {
      throw new AppError(
        400,
        'Tidak dapat menonaktifkan atau menurunkan peran akun admin yang sedang dipakai.',
        'SELF_LOCKOUT'
      );
    }

    db.prepare('UPDATE users SET role = ?, is_active = ? WHERE id = ?').run(role, isActive, id);
    sendJson(ctx.res, 200, {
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
}
