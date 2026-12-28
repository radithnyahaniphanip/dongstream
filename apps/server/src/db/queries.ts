import type { DatabaseSync } from 'node:sqlite';
import type {
  EpisodeSummary,
  Genre,
  SeriesStatus,
  SeriesSummary,
  SeriesType,
  SubtitleTrack,
  VideoFormat,
  VideoSource,
  WatchProgress,
} from '../types.ts';

interface RawSeriesRow {
  id: number;
  title: string;
  alt_title: string | null;
  slug: string;
  synopsis: string;
  type: SeriesType;
  status: SeriesStatus;
  release_year: number;
  rating: number;
  studio: string;
  poster_url: string;
  banner_url: string | null;
  schedule_day: number | null;
  schedule_time: string | null;
  total_episodes: number;
  views_count: number;
  created_at: string;
  updated_at: string;
  latest_episode_id?: number | null;
  latest_episode_number?: number | null;
  latest_episode_title?: string | null;
  latest_episode_created_at?: string | null;
}

export function loadGenresForSeriesIds(
  db: DatabaseSync,
  seriesIds: number[]
): Map<number, Genre[]> {
  const map = new Map<number, Genre[]>();
  if (seriesIds.length === 0) return map;

  const placeholders = seriesIds.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT sg.series_id, g.id, g.name, g.slug
       FROM series_genres sg
       INNER JOIN genres g ON g.id = sg.genre_id
       WHERE sg.series_id IN (${placeholders})
       ORDER BY g.name ASC`
    )
    .all(...seriesIds) as Array<{ series_id: number; id: number; name: string; slug: string }>;

  for (const row of rows) {
    const list = map.get(row.series_id) ?? [];
    list.push({ id: row.id, name: row.name, slug: row.slug });
    map.set(row.series_id, list);
  }
  return map;
}

export function mapSeriesRows(db: DatabaseSync, rows: RawSeriesRow[]): SeriesSummary[] {
  const ids = rows.map((r) => r.id);
  const genresMap = loadGenresForSeriesIds(db, ids);

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    altTitle: r.alt_title,
    slug: r.slug,
    synopsis: r.synopsis,
    type: r.type,
    status: r.status,
    releaseYear: r.release_year,
    rating: Number(r.rating),
    studio: r.studio,
    posterUrl: r.poster_url,
    bannerUrl: r.banner_url,
    scheduleDay: r.schedule_day,
    scheduleTime: r.schedule_time,
    totalEpisodes: r.total_episodes,
    viewsCount: r.views_count,
    genres: genresMap.get(r.id) ?? [],
    latestEpisodeId: r.latest_episode_id ?? null,
    latestEpisodeNumber: r.latest_episode_number ?? null,
    latestEpisodeTitle: r.latest_episode_title ?? null,
    latestEpisodeCreatedAt: r.latest_episode_created_at ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export const SERIES_SELECT_WITH_LATEST = `
  SELECT
    s.*,
    (SELECT e.id FROM episodes e WHERE e.series_id = s.id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_id,
    (SELECT e.episode_number FROM episodes e WHERE e.series_id = s.id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_number,
    (SELECT e.title FROM episodes e WHERE e.series_id = s.id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_title,
    (SELECT e.created_at FROM episodes e WHERE e.series_id = s.id ORDER BY e.episode_number DESC LIMIT 1) AS latest_episode_created_at
  FROM series s
`;

export function mapEpisodeRow(
  row: {
    id: number;
    series_id: number;
    episode_number: number;
    title: string;
    synopsis: string | null;
    thumbnail_url: string | null;
    duration_seconds: number;
    release_date: string;
    views_count: number;
    created_at: string;
  },
  progress?: WatchProgress | null
): EpisodeSummary {
  return {
    id: row.id,
    seriesId: row.series_id,
    episodeNumber: Number(row.episode_number),
    title: row.title,
    synopsis: row.synopsis,
    thumbnailUrl: row.thumbnail_url,
    durationSeconds: row.duration_seconds,
    releaseDate: row.release_date,
    viewsCount: row.views_count,
    createdAt: row.created_at,
    progress: progress ?? null,
  };
}

export function mapVideoSourceRow(row: {
  id: number;
  episode_id: number;
  server_name: string;
  quality: string;
  format: VideoFormat;
  url: string;
  is_default: number;
}): VideoSource {
  return {
    id: row.id,
    episodeId: row.episode_id,
    serverName: row.server_name,
    quality: row.quality,
    format: row.format,
    url: row.url,
    isDefault: row.is_default === 1,
  };
}

export function mapSubtitleRow(row: {
  id: number;
  episode_id: number;
  language: string;
  label: string;
  url: string;
  is_default: number;
}): SubtitleTrack {
  return {
    id: row.id,
    episodeId: row.episode_id,
    language: row.language,
    label: row.label,
    url: row.url,
    isDefault: row.is_default === 1,
  };
}

export function computeProgressPercent(positionSeconds: number, durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((positionSeconds / durationSeconds) * 100)));
}

export function syncSeriesEpisodeCount(db: DatabaseSync, seriesId: number): void {
  db.prepare(
    `UPDATE series
     SET total_episodes = (SELECT COUNT(*) FROM episodes WHERE series_id = ?),
         updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
     WHERE id = ?`
  ).run(seriesId, seriesId);
}
