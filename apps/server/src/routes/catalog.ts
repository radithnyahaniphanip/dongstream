import type { DatabaseSync } from 'node:sqlite';
import {
  SERIES_SELECT_WITH_LATEST,
  computeProgressPercent,
  mapEpisodeRow,
  mapSeriesRows,
} from '../db/queries.ts';
import { DAY_NAMES } from '../types.ts';
import type { HeroBanner, LatestEpisodeItem, ScheduleDay, WatchHistoryItem } from '../types.ts';
import { AppError, getWibDayNumber, sendJson } from '../utils/http.ts';
import type { Router } from '../utils/http.ts';

function fetchBanners(db: DatabaseSync): HeroBanner[] {
  const rows = db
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
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: r.id as number,
    seriesId: (r.series_id as number | null) ?? null,
    seriesSlug: (r.series_slug as string | null) ?? null,
    seriesType: (r.series_type as HeroBanner['seriesType']) ?? null,
    seriesRating: r.series_rating != null ? Number(r.series_rating) : null,
    latestEpisodeId: (r.latest_episode_id as number | null) ?? null,
    latestEpisodeNumber:
      r.latest_episode_number != null ? Number(r.latest_episode_number) : null,
    title: r.title as string,
    subtitle: r.subtitle as string,
    imageUrl: r.image_url as string,
    ctaUrl: r.cta_url as string,
    sortOrder: r.sort_order as number,
    isActive: r.is_active === 1,
  }));
}

function fetchContinueWatching(db: DatabaseSync, userId: number, limit = 8): WatchHistoryItem[] {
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
       LIMIT ?`
    )
    .all(userId, limit) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: r.id as number,
    episodeId: r.episode_id as number,
    seriesId: r.series_id as number,
    seriesSlug: r.series_slug as string,
    seriesTitle: r.series_title as string,
    seriesType: r.series_type as WatchHistoryItem['seriesType'],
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
}

export function registerCatalogRoutes(router: Router, db: DatabaseSync): void {
  router.get('/api/health', (ctx) => {
    const seriesCount = (db.prepare('SELECT COUNT(*) AS cnt FROM series').get() as { cnt: number })
      .cnt;
    sendJson(ctx.res, 200, {
      status: 'ok',
      service: 'dongstream-api',
      timestamp: new Date().toISOString(),
      seriesCount,
    });
  });

  router.get('/api/home', (ctx) => {
    const banners = fetchBanners(db);
    const continueWatching = ctx.user ? fetchContinueWatching(db, ctx.user.id, 8) : [];

    const latestEpRows = db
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
      .all() as Array<Record<string, unknown>>;

    const latestEpisodes: LatestEpisodeItem[] = latestEpRows.map((r) => ({
      episodeId: r.episode_id as number,
      episodeNumber: Number(r.episode_number),
      episodeTitle: r.episode_title as string,
      thumbnailUrl: (r.thumbnail_url as string | null) ?? null,
      durationSeconds: r.duration_seconds as number,
      releaseDate: r.release_date as string,
      seriesId: r.series_id as number,
      seriesSlug: r.series_slug as string,
      seriesTitle: r.series_title as string,
      seriesType: r.series_type as LatestEpisodeItem['seriesType'],
      seriesStatus: r.series_status as LatestEpisodeItem['seriesStatus'],
      posterUrl: r.poster_url as string,
      rating: Number(r.rating),
    }));

    const popularDonghuaRaw = db
      .prepare(
        `${SERIES_SELECT_WITH_LATEST} WHERE s.type = 'donghua' ORDER BY s.views_count DESC LIMIT 10`
      )
      .all() as Array<any>;
    const popularAnimeRaw = db
      .prepare(
        `${SERIES_SELECT_WITH_LATEST} WHERE s.type IN ('anime', 'movie') ORDER BY s.views_count DESC LIMIT 10`
      )
      .all() as Array<any>;
    const trendingRaw = db
      .prepare(`${SERIES_SELECT_WITH_LATEST} ORDER BY s.rating DESC, s.views_count DESC LIMIT 10`)
      .all() as Array<any>;

    const genres = db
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

    sendJson(ctx.res, 200, {
      banners,
      continueWatching,
      latestEpisodes,
      popularDonghua: mapSeriesRows(db, popularDonghuaRaw),
      popularAnime: mapSeriesRows(db, popularAnimeRaw),
      trending: mapSeriesRows(db, trendingRaw),
      genres,
      todayDayNumber: getWibDayNumber(),
    });
  });

  router.get('/api/genres', (ctx) => {
    const genres = db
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
    sendJson(ctx.res, 200, { genres });
  });

  router.get('/api/series', (ctx) => {
    const q = (ctx.query.get('q') ?? '').trim();
    const type = (ctx.query.get('type') ?? '').trim().toLowerCase();
    const status = (ctx.query.get('status') ?? '').trim().toLowerCase();
    const genre = (ctx.query.get('genre') ?? '').trim().toLowerCase();
    const sort = (ctx.query.get('sort') ?? 'latest').trim().toLowerCase();
    const page = Math.max(1, Number(ctx.query.get('page') ?? 1) || 1);
    const limit = Math.min(48, Math.max(1, Number(ctx.query.get('limit') ?? 24) || 24));
    const offset = (page - 1) * limit;

    const where: string[] = [];
    const params: Array<string | number> = [];

    if (q) {
      where.push('(s.title LIKE ? OR COALESCE(s.alt_title, \'\') LIKE ? OR s.synopsis LIKE ? OR s.studio LIKE ?)');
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

    const countRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM series s ${whereClause}`)
      .get(...params) as { cnt: number };
    const total = Number(countRow.cnt);

    const rows = db
      .prepare(`${SERIES_SELECT_WITH_LATEST} ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as Array<any>;

    sendJson(ctx.res, 200, {
      items: mapSeriesRows(db, rows),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  });

  router.get('/api/series/:slugOrId', (ctx) => {
    const slugOrId = ctx.params.slugOrId ?? '';
    const isNumeric = /^\d+$/.test(slugOrId);

    const rawSeries = (
      isNumeric
        ? db.prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.id = ?`).get(Number(slugOrId))
        : db.prepare(`${SERIES_SELECT_WITH_LATEST} WHERE s.slug = ?`).get(slugOrId)
    ) as any;

    if (!rawSeries) {
      throw new AppError(404, 'Serial tidak ditemukan.', 'SERIES_NOT_FOUND');
    }

    const series = mapSeriesRows(db, [rawSeries])[0]!;
    const epRows = db
      .prepare(
        `SELECT * FROM episodes WHERE series_id = ? ORDER BY episode_number ASC, id ASC`
      )
      .all(series.id) as Array<any>;

    const progressMap = new Map<
      number,
      {
        positionSeconds: number;
        durationSeconds: number;
        progressPercent: number;
        completed: boolean;
        watchedAt: string;
      }
    >();

    let isBookmarked = false;
    let resumeEpisode: {
      episodeId: number;
      episodeNumber: number;
      positionSeconds: number;
      progressPercent: number;
    } | null = null;

    if (ctx.user) {
      const bm = db
        .prepare('SELECT 1 FROM bookmarks WHERE user_id = ? AND series_id = ?')
        .get(ctx.user.id, series.id);
      isBookmarked = Boolean(bm);

      const histRows = db
        .prepare(
          `SELECT h.*, e.episode_number
           FROM watch_history h
           INNER JOIN episodes e ON e.id = h.episode_id
           WHERE h.user_id = ? AND h.series_id = ?
           ORDER BY h.watched_at DESC`
        )
        .all(ctx.user.id, series.id) as Array<any>;

      for (const h of histRows) {
        const pct = computeProgressPercent(Number(h.position_seconds), Number(h.duration_seconds));
        progressMap.set(h.episode_id as number, {
          positionSeconds: Number(h.position_seconds),
          durationSeconds: Number(h.duration_seconds),
          progressPercent: pct,
          completed: h.completed === 1,
          watchedAt: h.watched_at as string,
        });
      }

      if (histRows.length > 0) {
        const latest = histRows[0];
        resumeEpisode = {
          episodeId: latest.episode_id as number,
          episodeNumber: Number(latest.episode_number),
          positionSeconds: Number(latest.position_seconds),
          progressPercent: computeProgressPercent(
            Number(latest.position_seconds),
            Number(latest.duration_seconds)
          ),
        };
      }
    }

    const episodes = epRows.map((ep) => mapEpisodeRow(ep, progressMap.get(ep.id as number) ?? null));
    if (!resumeEpisode && episodes.length > 0) {
      resumeEpisode = {
        episodeId: episodes[0]!.id,
        episodeNumber: episodes[0]!.episodeNumber,
        positionSeconds: 0,
        progressPercent: 0,
      };
    }

    const relatedRaw = db
      .prepare(
        `${SERIES_SELECT_WITH_LATEST}
         WHERE s.id != ? AND s.type = ?
         ORDER BY s.rating DESC, s.views_count DESC
         LIMIT 6`
      )
      .all(series.id, series.type) as Array<any>;

    sendJson(ctx.res, 200, {
      series: {
        ...series,
        isBookmarked,
        resumeEpisode,
      },
      episodes,
      related: mapSeriesRows(db, relatedRaw),
    });
  });

  router.get('/api/schedule', (ctx) => {
    const today = getWibDayNumber();
    const rows = db
      .prepare(
        `${SERIES_SELECT_WITH_LATEST}
         WHERE s.schedule_day IS NOT NULL
         ORDER BY s.schedule_day ASC, COALESCE(s.schedule_time, '23:59') ASC, s.rating DESC`
      )
      .all() as Array<any>;

    const mapped = mapSeriesRows(db, rows);
    const days: ScheduleDay[] = [];
    for (let d = 1; d <= 7; d += 1) {
      days.push({
        dayNumber: d,
        dayName: DAY_NAMES[d]!,
        isToday: d === today,
        items: mapped.filter((s) => s.scheduleDay === d),
      });
    }

    sendJson(ctx.res, 200, { todayDayNumber: today, days });
  });
}
