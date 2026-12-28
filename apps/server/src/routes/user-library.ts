import type { DatabaseSync } from 'node:sqlite';
import {
  SERIES_SELECT_WITH_LATEST,
  computeProgressPercent,
  mapSeriesRows,
} from '../db/queries.ts';
import { requireAuth } from '../middleware/auth.ts';
import { readJsonBody } from '../middleware/security.ts';
import type { WatchHistoryItem } from '../types.ts';
import { AppError, sendJson } from '../utils/http.ts';
import type { Router } from '../utils/http.ts';

export function registerUserLibraryRoutes(router: Router, db: DatabaseSync): void {
  // Bookmarks
  router.get('/api/bookmarks', (ctx) => {
    const user = requireAuth(ctx);
    const rows = db
      .prepare(
        `${SERIES_SELECT_WITH_LATEST}
         INNER JOIN bookmarks b ON b.series_id = s.id
         WHERE b.user_id = ?
         ORDER BY b.created_at DESC`
      )
      .all(user.id) as Array<any>;

    sendJson(ctx.res, 200, { items: mapSeriesRows(db, rows) });
  });

  router.post('/api/bookmarks/:seriesId', (ctx) => {
    const user = requireAuth(ctx);
    const seriesId = Number(ctx.params.seriesId);
    if (!Number.isInteger(seriesId) || seriesId <= 0) {
      throw new AppError(400, 'ID serial tidak valid.', 'INVALID_SERIES_ID');
    }

    const exists = db.prepare('SELECT id FROM series WHERE id = ?').get(seriesId);
    if (!exists) {
      throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');
    }

    const existingBm = db
      .prepare('SELECT 1 FROM bookmarks WHERE user_id = ? AND series_id = ?')
      .get(user.id, seriesId);

    if (existingBm) {
      db.prepare('DELETE FROM bookmarks WHERE user_id = ? AND series_id = ?').run(
        user.id,
        seriesId
      );
      sendJson(ctx.res, 200, { bookmarked: false, seriesId });
      return;
    }

    db.prepare('INSERT INTO bookmarks (user_id, series_id) VALUES (?, ?)').run(user.id, seriesId);
    sendJson(ctx.res, 201, { bookmarked: true, seriesId });
  });

  router.delete('/api/bookmarks/:seriesId', (ctx) => {
    const user = requireAuth(ctx);
    const seriesId = Number(ctx.params.seriesId);
    if (!Number.isInteger(seriesId) || seriesId <= 0) {
      throw new AppError(400, 'ID serial tidak valid.', 'INVALID_SERIES_ID');
    }
    db.prepare('DELETE FROM bookmarks WHERE user_id = ? AND series_id = ?').run(user.id, seriesId);
    sendJson(ctx.res, 200, { bookmarked: false, seriesId });
  });

  // Watch History
  router.get('/api/history', (ctx) => {
    const user = requireAuth(ctx);
    const rows = db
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
         LIMIT 100`
      )
      .all(user.id) as Array<any>;

    const items: WatchHistoryItem[] = rows.map((r) => ({
      id: r.id as number,
      episodeId: r.episode_id as number,
      seriesId: r.series_id as number,
      seriesSlug: r.series_slug as string,
      seriesTitle: r.series_title as string,
      seriesType: r.series_type,
      posterUrl: r.poster_url as string,
      episodeNumber: Number(r.episode_number),
      episodeTitle: r.episode_title as string,
      positionSeconds: Number(r.position_seconds),
      durationSeconds: Number(r.duration_seconds),
      progressPercent: computeProgressPercent(
        Number(r.position_seconds),
        Number(r.duration_seconds)
      ),
      completed: r.completed === 1,
      watchedAt: r.watched_at as string,
    }));

    sendJson(ctx.res, 200, { items });
  });

  router.put('/api/history/:episodeId', async (ctx) => {
    const user = requireAuth(ctx);
    const episodeId = Number(ctx.params.episodeId);
    if (!Number.isInteger(episodeId) || episodeId <= 0) {
      throw new AppError(400, 'ID episode tidak valid.', 'INVALID_EPISODE_ID');
    }

    const ep = db
      .prepare('SELECT id, series_id, duration_seconds FROM episodes WHERE id = ?')
      .get(episodeId) as { id: number; series_id: number; duration_seconds: number } | undefined;
    if (!ep) {
      throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');
    }

    const body = await readJsonBody<{
      positionSeconds?: number;
      durationSeconds?: number;
      completed?: boolean;
    }>(ctx.req);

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

    db.prepare(
      `INSERT INTO watch_history (user_id, episode_id, series_id, position_seconds, duration_seconds, completed, watched_at)
       VALUES (?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
       ON CONFLICT(user_id, episode_id) DO UPDATE SET
         position_seconds = excluded.position_seconds,
         duration_seconds = excluded.duration_seconds,
         completed = excluded.completed,
         watched_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`
    ).run(user.id, ep.id, ep.series_id, positionSeconds, durationSeconds, completed);

    sendJson(ctx.res, 200, {
      ok: true,
      episodeId: ep.id,
      positionSeconds,
      durationSeconds,
      progressPercent: pct,
      completed: completed === 1,
    });
  });

  router.delete('/api/history/:episodeId', (ctx) => {
    const user = requireAuth(ctx);
    const episodeId = Number(ctx.params.episodeId);
    if (!Number.isInteger(episodeId) || episodeId <= 0) {
      throw new AppError(400, 'ID episode tidak valid.', 'INVALID_EPISODE_ID');
    }
    db.prepare('DELETE FROM watch_history WHERE user_id = ? AND episode_id = ?').run(
      user.id,
      episodeId
    );
    sendJson(ctx.res, 200, { ok: true, episodeId });
  });

  router.delete('/api/history', (ctx) => {
    const user = requireAuth(ctx);
    db.prepare('DELETE FROM watch_history WHERE user_id = ?').run(user.id);
    sendJson(ctx.res, 200, { ok: true });
  });
}
