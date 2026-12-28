import type { DatabaseSync } from 'node:sqlite';
import {
  computeProgressPercent,
  mapEpisodeRow,
  mapSubtitleRow,
  mapVideoSourceRow,
} from '../db/queries.ts';
import type { EpisodeDetail, WatchProgress } from '../types.ts';
import { AppError, sendJson } from '../utils/http.ts';
import type { Router } from '../utils/http.ts';

export function registerEpisodeRoutes(router: Router, db: DatabaseSync): void {
  router.get('/api/episodes/:id', (ctx) => {
    const episodeId = Number(ctx.params.id);
    if (!Number.isInteger(episodeId) || episodeId <= 0) {
      throw new AppError(400, 'ID episode tidak valid.', 'INVALID_EPISODE_ID');
    }

    const epRow = db.prepare('SELECT * FROM episodes WHERE id = ?').get(episodeId) as any;
    if (!epRow) {
      throw new AppError(404, 'Episode tidak ditemukan.', 'EPISODE_NOT_FOUND');
    }

    const seriesRow = db.prepare('SELECT * FROM series WHERE id = ?').get(epRow.series_id) as any;
    if (!seriesRow) {
      throw new AppError(404, 'Serial induk tidak ditemukan.', 'SERIES_NOT_FOUND');
    }

    // Increment view counts
    db.prepare('UPDATE episodes SET views_count = views_count + 1 WHERE id = ?').run(episodeId);
    db.prepare('UPDATE series SET views_count = views_count + 1 WHERE id = ?').run(seriesRow.id);

    const sourceRows = db
      .prepare(
        `SELECT * FROM video_sources WHERE episode_id = ? ORDER BY is_default DESC, id ASC`
      )
      .all(episodeId) as Array<any>;
    const subtitleRows = db
      .prepare(
        `SELECT * FROM subtitles WHERE episode_id = ? ORDER BY is_default DESC, id ASC`
      )
      .all(episodeId) as Array<any>;

    const allEpRows = db
      .prepare(
        `SELECT id, episode_number, title, duration_seconds
         FROM episodes
         WHERE series_id = ?
         ORDER BY episode_number ASC, id ASC`
      )
      .all(seriesRow.id) as Array<{
      id: number;
      episode_number: number;
      title: string;
      duration_seconds: number;
    }>;

    const currentIndex = allEpRows.findIndex((e) => e.id === episodeId);
    const prevRaw = currentIndex > 0 ? allEpRows[currentIndex - 1] : null;
    const nextRaw =
      currentIndex >= 0 && currentIndex < allEpRows.length - 1
        ? allEpRows[currentIndex + 1]
        : null;

    let isBookmarked = false;
    let watchProgress: WatchProgress | null = null;
    const progressByEp = new Map<number, { completed: boolean; pct: number }>();

    if (ctx.user) {
      isBookmarked = Boolean(
        db
          .prepare('SELECT 1 FROM bookmarks WHERE user_id = ? AND series_id = ?')
          .get(ctx.user.id, seriesRow.id)
      );
      const histRows = db
        .prepare(
          `SELECT episode_id, position_seconds, duration_seconds, completed, watched_at
           FROM watch_history
           WHERE user_id = ? AND series_id = ?`
        )
        .all(ctx.user.id, seriesRow.id) as Array<any>;

      for (const h of histRows) {
        const pct = computeProgressPercent(Number(h.position_seconds), Number(h.duration_seconds));
        progressByEp.set(h.episode_id as number, {
          completed: h.completed === 1,
          pct,
        });
        if (h.episode_id === episodeId) {
          watchProgress = {
            positionSeconds: Number(h.position_seconds),
            durationSeconds: Number(h.duration_seconds),
            progressPercent: pct,
            completed: h.completed === 1,
            watchedAt: h.watched_at as string,
          };
        }
      }
    }

    const base = mapEpisodeRow({ ...epRow, views_count: epRow.views_count + 1 }, watchProgress);
    const detail: EpisodeDetail = {
      ...base,
      series: {
        id: seriesRow.id as number,
        slug: seriesRow.slug as string,
        title: seriesRow.title as string,
        type: seriesRow.type,
        status: seriesRow.status,
        posterUrl: seriesRow.poster_url as string,
        bannerUrl: (seriesRow.banner_url as string | null) ?? null,
        rating: Number(seriesRow.rating),
        isBookmarked,
      },
      sources: sourceRows.map(mapVideoSourceRow),
      subtitles: subtitleRows.map(mapSubtitleRow),
      prevEpisode: prevRaw
        ? { id: prevRaw.id, episodeNumber: Number(prevRaw.episode_number), title: prevRaw.title }
        : null,
      nextEpisode: nextRaw
        ? { id: nextRaw.id, episodeNumber: Number(nextRaw.episode_number), title: nextRaw.title }
        : null,
      allEpisodes: allEpRows.map((e) => {
        const p = progressByEp.get(e.id);
        return {
          id: e.id,
          episodeNumber: Number(e.episode_number),
          title: e.title,
          durationSeconds: e.duration_seconds,
          watched: Boolean(p),
          completed: p?.completed ?? false,
          progressPercent: p?.pct ?? 0,
        };
      }),
      watchProgress,
    };

    sendJson(ctx.res, 200, { episode: detail });
  });
}
