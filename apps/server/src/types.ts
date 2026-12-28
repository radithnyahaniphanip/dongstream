export type UserRole = 'user' | 'admin';
export type SeriesType = 'donghua' | 'anime' | 'movie';
export type SeriesStatus = 'ongoing' | 'completed';
export type VideoFormat = 'mp4' | 'hls';

export interface UserRecord {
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

export interface PublicUser {
  id: number;
  username: string;
  email: string;
  displayName: string;
  avatarColor: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface Genre {
  id: number;
  name: string;
  slug: string;
  seriesCount?: number;
}

export interface SeriesSummary {
  id: number;
  title: string;
  altTitle: string | null;
  slug: string;
  synopsis: string;
  type: SeriesType;
  status: SeriesStatus;
  releaseYear: number;
  rating: number;
  studio: string;
  posterUrl: string;
  bannerUrl: string | null;
  scheduleDay: number | null; // 1=Senin .. 7=Minggu
  scheduleTime: string | null; // e.g. "10:00 WIB"
  totalEpisodes: number;
  viewsCount: number;
  genres: Genre[];
  latestEpisodeNumber: number | null;
  latestEpisodeId: number | null;
  latestEpisodeTitle: string | null;
  latestEpisodeCreatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VideoSource {
  id: number;
  episodeId: number;
  serverName: string;
  quality: string; // 360p | 480p | 720p | 1080p | auto
  format: VideoFormat;
  url: string;
  isDefault: boolean;
}

export interface SubtitleTrack {
  id: number;
  episodeId: number;
  language: string;
  label: string;
  url: string;
  isDefault: boolean;
}

export interface WatchProgress {
  positionSeconds: number;
  durationSeconds: number;
  progressPercent: number;
  completed: boolean;
  watchedAt: string;
}

export interface EpisodeSummary {
  id: number;
  seriesId: number;
  episodeNumber: number;
  title: string;
  synopsis: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number;
  releaseDate: string;
  viewsCount: number;
  createdAt: string;
  progress?: WatchProgress | null;
}

export interface LatestEpisodeItem {
  episodeId: number;
  episodeNumber: number;
  episodeTitle: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  releaseDate: string;
  seriesId: number;
  seriesSlug: string;
  seriesTitle: string;
  seriesType: SeriesType;
  seriesStatus: SeriesStatus;
  posterUrl: string;
  rating: number;
}

export interface EpisodeDetail extends EpisodeSummary {
  series: {
    id: number;
    slug: string;
    title: string;
    type: SeriesType;
    status: SeriesStatus;
    posterUrl: string;
    bannerUrl: string | null;
    rating: number;
    isBookmarked: boolean;
  };
  sources: VideoSource[];
  subtitles: SubtitleTrack[];
  prevEpisode: { id: number; episodeNumber: number; title: string } | null;
  nextEpisode: { id: number; episodeNumber: number; title: string } | null;
  allEpisodes: Array<{
    id: number;
    episodeNumber: number;
    title: string;
    durationSeconds: number;
    watched: boolean;
    completed: boolean;
    progressPercent: number;
  }>;
  watchProgress: WatchProgress | null;
}

export interface HeroBanner {
  id: number;
  seriesId: number | null;
  seriesSlug: string | null;
  seriesType: SeriesType | null;
  seriesRating: number | null;
  latestEpisodeId: number | null;
  latestEpisodeNumber: number | null;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface WatchHistoryItem {
  id: number;
  episodeId: number;
  seriesId: number;
  seriesSlug: string;
  seriesTitle: string;
  seriesType: SeriesType;
  posterUrl: string;
  episodeNumber: number;
  episodeTitle: string;
  positionSeconds: number;
  durationSeconds: number;
  progressPercent: number;
  completed: boolean;
  watchedAt: string;
}

export interface ScheduleDay {
  dayNumber: number;
  dayName: string;
  isToday: boolean;
  items: SeriesSummary[];
}

export const DAY_NAMES: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
};
