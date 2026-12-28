-- DongStream PostgreSQL 16 Production Schema
-- Digunakan saat deployment produksi skala besar dengan docker-compose --profile postgres
-- atau managed PostgreSQL (Railway / Render / Supabase / RDS).

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  avatar_color VARCHAR(16) NOT NULL DEFAULT '#E53935',
  role VARCHAR(16) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genres (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS series (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  alt_title VARCHAR(255),
  slug VARCHAR(255) NOT NULL UNIQUE,
  synopsis TEXT NOT NULL DEFAULT '',
  type VARCHAR(16) NOT NULL DEFAULT 'donghua' CHECK (type IN ('donghua', 'anime', 'movie')),
  status VARCHAR(16) NOT NULL DEFAULT 'ongoing' CHECK (status IN ('ongoing', 'completed')),
  release_year INTEGER NOT NULL DEFAULT 2026,
  rating NUMERIC(3, 1) NOT NULL DEFAULT 8.5,
  studio VARCHAR(160) NOT NULL DEFAULT 'DongStream Studio',
  poster_url TEXT NOT NULL,
  banner_url TEXT,
  schedule_day SMALLINT CHECK (schedule_day IS NULL OR (schedule_day >= 1 AND schedule_day <= 7)),
  schedule_time VARCHAR(32),
  total_episodes INTEGER NOT NULL DEFAULT 0,
  views_count BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS series_genres (
  series_id BIGINT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
  genre_id BIGINT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (series_id, genre_id)
);

CREATE TABLE IF NOT EXISTS episodes (
  id BIGSERIAL PRIMARY KEY,
  series_id BIGINT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
  episode_number NUMERIC(8, 2) NOT NULL,
  title VARCHAR(255) NOT NULL,
  synopsis TEXT,
  thumbnail_url TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 12,
  release_date DATE NOT NULL DEFAULT CURRENT_DATE,
  views_count BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (series_id, episode_number)
);

CREATE TABLE IF NOT EXISTS video_sources (
  id BIGSERIAL PRIMARY KEY,
  episode_id BIGINT NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  server_name VARCHAR(120) NOT NULL,
  quality VARCHAR(32) NOT NULL,
  format VARCHAR(16) NOT NULL DEFAULT 'mp4' CHECK (format IN ('mp4', 'hls')),
  url TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS subtitles (
  id BIGSERIAL PRIMARY KEY,
  episode_id BIGINT NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  language VARCHAR(16) NOT NULL,
  label VARCHAR(80) NOT NULL,
  url TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS banners (
  id BIGSERIAL PRIMARY KEY,
  series_id BIGINT REFERENCES series(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  cta_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS bookmarks (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  series_id BIGINT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, series_id)
);

CREATE TABLE IF NOT EXISTS watch_history (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  episode_id BIGINT NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  series_id BIGINT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
  position_seconds DOUBLE PRECISION NOT NULL DEFAULT 0,
  duration_seconds DOUBLE PRECISION NOT NULL DEFAULT 12,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, episode_id)
);

CREATE INDEX IF NOT EXISTS idx_series_type_status ON series(type, status);
CREATE INDEX IF NOT EXISTS idx_series_schedule_day ON series(schedule_day);
CREATE INDEX IF NOT EXISTS idx_series_views ON series(views_count DESC);
CREATE INDEX IF NOT EXISTS idx_episodes_series_num ON episodes(series_id, episode_number DESC);
CREATE INDEX IF NOT EXISTS idx_episodes_created ON episodes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sources_episode ON video_sources(episode_id);
CREATE INDEX IF NOT EXISTS idx_subtitles_episode ON subtitles(episode_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_history_user_watched ON watch_history(user_id, watched_at DESC);
