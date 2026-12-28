import type { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { loadConfig } from '../config.ts';
import { hashPassword } from '../middleware/auth.ts';
import { initDatabase, runInTransaction } from './database.ts';
import { syncSeriesEpisodeCount } from './queries.ts';

interface SeedSeries {
  title: string;
  altTitle: string;
  slug: string;
  synopsis: string;
  type: 'donghua' | 'anime' | 'movie';
  status: 'ongoing' | 'completed';
  releaseYear: number;
  rating: number;
  studio: string;
  posterUrl: string;
  bannerUrl: string | null;
  scheduleDay: number | null;
  scheduleTime: string | null;
  viewsCount: number;
  genres: string[];
  sceneKey: 'demo_donghua' | 'demo_anime';
  episodes: Array<{ num: number; title: string; synopsis: string; releaseDate: string }>;
}

const GENRES = [
  { name: 'Action', slug: 'action' },
  { name: 'Cultivation', slug: 'cultivation' },
  { name: 'Fantasy', slug: 'fantasy' },
  { name: 'Martial Arts', slug: 'martial-arts' },
  { name: 'Adventure', slug: 'adventure' },
  { name: 'Sci-Fi', slug: 'sci-fi' },
  { name: 'Historical', slug: 'historical' },
  { name: 'Mystery', slug: 'mystery' },
  { name: 'Drama', slug: 'drama' },
  { name: 'Romance', slug: 'romance' },
];

const SERIES_SEED: SeedSeries[] = [
  {
    title: 'Langit Sembilan Pedang',
    altTitle: 'Jiu Tian Jian Di',
    slug: 'langit-sembilan-pedang',
    synopsis:
      'Setelah sepuluh tahun bertapa di puncak jurang terlarang, pendekar muda Lin Chen membangkitkan Sembilan Pedang Roh Kuno. Kini ia harus menembus sembilan alam kultivasi untuk memulihkan kehormatan klan dan melindungi benua dari kebangkitan Sekte Bayangan.',
    type: 'donghua',
    status: 'ongoing',
    releaseYear: 2026,
    rating: 9.4,
    studio: 'Jade Peak Animation',
    posterUrl: '/assets/posters/poster_nine_heavens.jpg',
    bannerUrl: '/assets/posters/banner_nine_heavens.jpg',
    scheduleDay: 1,
    scheduleTime: '10:00 WIB',
    viewsCount: 284500,
    genres: ['action', 'cultivation', 'fantasy', 'martial-arts'],
    sceneKey: 'demo_donghua',
    episodes: [
      { num: 1, title: 'Segel Pedang Pertama', synopsis: 'Kebangkitan qi emas di Puncak Sembilan Pedang.', releaseDate: '2026-12-07' },
      { num: 2, title: 'Sumpah di Bawah Awan Merah', synopsis: 'Lin Chen menghadapi utusan pertama Sekte Bayangan.', releaseDate: '2026-12-14' },
      { num: 3, title: 'Ujian Sekte Langit Utara', synopsis: 'Turnamen kultivasi dimulai dengan taruhan artefak kuno.', releaseDate: '2026-12-21' },
      { num: 4, title: 'Gema Pedang Sembilan Langit', synopsis: 'Formasi sembilan pedang akhirnya tersingkap sempurna.', releaseDate: '2026-12-28' },
    ],
  },
  {
    title: 'Kaisar Api Abadi',
    altTitle: 'Yong Heng Yan Di',
    slug: 'kaisar-api-abadi',
    synopsis:
      'Di tengah reruntuhan kuil vulkanik, seorang pewaris tahta yang terbuang menemukan inti api phoenix legendaris. Bersama pasukan penjaga fajar, ia menantang para kaisar abadi demi menyatukan tiga dunia.',
    type: 'donghua',
    status: 'ongoing',
    releaseYear: 2026,
    rating: 9.2,
    studio: 'Crimson Phoenix Studio',
    posterUrl: '/assets/posters/poster_flame_emperor.jpg',
    bannerUrl: '/assets/posters/banner_flame_emperor.jpg',
    scheduleDay: 2,
    scheduleTime: '19:00 WIB',
    viewsCount: 241900,
    genres: ['action', 'cultivation', 'fantasy', 'adventure'],
    sceneKey: 'demo_anime',
    episodes: [
      { num: 1, title: 'Api Pertama di Abu Vulkanik', synopsis: 'Inti api phoenix memilih pewaris barunya.', releaseDate: '2026-12-08' },
      { num: 2, title: 'Tombak Penjaga Fajar', synopsis: 'Pertarungan sengit di gerbang benteng selatan.', releaseDate: '2026-12-15' },
      { num: 3, title: 'Kebangkitan Sayap Phoenix', synopsis: 'Segel kuno di bawah kuil mulai retak oleh panas membara.', releaseDate: '2026-12-22' },
    ],
  },
  {
    title: 'Kronik Naga Giok',
    altTitle: 'Yu Long Ji',
    slug: 'kronik-naga-giok',
    synopsis:
      'Ketika hujan badai melanda Istana Giok, seorang pengawal muda mewarisi roh Naga Giok yang telah tertidur lima abad. Konspirasi antar keluarga bangsawan menyeretnya ke medan perang seni bela diri paling berbahaya.',
    type: 'donghua',
    status: 'ongoing',
    releaseYear: 2026,
    rating: 8.9,
    studio: 'Emerald Gate Pictures',
    posterUrl: '/assets/posters/poster_jade_dragon.jpg',
    bannerUrl: '/assets/posters/banner_nine_heavens.jpg',
    scheduleDay: 3,
    scheduleTime: '20:00 WIB',
    viewsCount: 193400,
    genres: ['martial-arts', 'historical', 'action', 'mystery'],
    sceneKey: 'demo_donghua',
    episodes: [
      { num: 1, title: 'Malam Naga di Pelataran Istana', synopsis: 'Bayangan naga hijau menampakkan diri di tengah hujan.', releaseDate: '2026-12-09' },
      { num: 2, title: 'Tombak Pusaka Klan Shen', synopsis: 'Jejak pengkhianatan mulai terungkap dari arsip kerajaan.', releaseDate: '2026-12-16' },
      { num: 3, title: 'Duel Lentera Merah', synopsis: 'Pertarungan senyap di atas atap kota kuno.', releaseDate: '2026-12-23' },
    ],
  },
  {
    title: 'Bayangan Akademi Astral',
    altTitle: 'Astral Academy Chronicles',
    slug: 'bayangan-akademi-astral',
    synopsis:
      'Dua siswa penyihir muda diterima di Akademi Astral yang melayang di atas awan senja. Namun di balik menara emas yang megah, mereka menemukan celah sihir kuno yang mengancam keseimbangan dunia manusia.',
    type: 'anime',
    status: 'ongoing',
    releaseYear: 2026,
    rating: 9.1,
    studio: 'Solstice Works',
    posterUrl: '/assets/posters/poster_astral_academy.jpg',
    bannerUrl: '/assets/posters/banner_astral_academy.jpg',
    scheduleDay: 4,
    scheduleTime: '21:00 WIB',
    viewsCount: 215700,
    genres: ['fantasy', 'adventure', 'mystery', 'drama'],
    sceneKey: 'demo_anime',
    episodes: [
      { num: 1, title: 'Gerbang Menuju Benteng Awan', synopsis: 'Hari pertama di akademi sihir terapung.', releaseDate: '2026-12-10' },
      { num: 2, title: 'Rune yang Terlupakan', synopsis: 'Sinyal cahaya misterius muncul di perpustakaan barat.', releaseDate: '2026-12-17' },
      { num: 3, title: 'Ujian Langit Senja', synopsis: 'Misi lapangan berubah menjadi pertarungan sungguhan.', releaseDate: '2026-12-24' },
    ],
  },
  {
    title: 'Samurai Lembah Kabut',
    altTitle: 'Kiri no Tani no Samurai',
    slug: 'samurai-lembah-kabut',
    synopsis:
      'Di hutan bambu yang selalu diselimuti kabut bulan purnama, seorang ronin tanpa nama memburu sisa-sisa klan pembunuh yang menghancurkan desanya. Setiap helai daun maple merah menjadi pertanda datangnya duel terakhir.',
    type: 'anime',
    status: 'ongoing',
    releaseYear: 2026,
    rating: 9.0,
    studio: 'Kuroha Animation',
    posterUrl: '/assets/posters/poster_mist_samurai.jpg',
    bannerUrl: '/assets/posters/banner_flame_emperor.jpg',
    scheduleDay: 5,
    scheduleTime: '22:00 WIB',
    viewsCount: 168200,
    genres: ['action', 'historical', 'drama', 'martial-arts'],
    sceneKey: 'demo_anime',
    episodes: [
      { num: 1, title: 'Daun Maple di Bawah Bulan', synopsis: 'Langkah pertama ronin kembali ke Lembah Kabut.', releaseDate: '2026-12-11' },
      { num: 2, title: 'Pedang Tanpa Nama', synopsis: 'Pertemuan singkat dengan musuh lama di jembatan bambu.', releaseDate: '2026-12-18' },
      { num: 3, title: 'Bayangan Pengembara', synopsis: 'Rahasia masa lalu mulai menghantui misi balas dendam.', releaseDate: '2026-12-25' },
    ],
  },
  {
    title: 'Bintang Utara: Dunia Tanpa Batas',
    altTitle: 'Bei Xing: Wu Jin Zhi Jie',
    slug: 'bintang-utara-dunia-tanpa-batas',
    synopsis:
      'Pada tahun 2180, umat manusia bertahan di stasiun orbit yang mengitari Bumi. Pilot muda Kai terpilih mengemudikan mecha Obsidian-01 untuk menyelidiki sinyal misterius dari perbatasan tata surya.',
    type: 'donghua',
    status: 'ongoing',
    releaseYear: 2026,
    rating: 8.8,
    studio: 'Orbit Core Studio',
    posterUrl: '/assets/posters/poster_northern_star.jpg',
    bannerUrl: '/assets/posters/banner_nine_heavens.jpg',
    scheduleDay: 6,
    scheduleTime: '18:30 WIB',
    viewsCount: 152800,
    genres: ['sci-fi', 'action', 'adventure', 'mystery'],
    sceneKey: 'demo_donghua',
    episodes: [
      { num: 1, title: 'Peluncuran Hangar Orbit 7', synopsis: 'Aktivasi perdana unit mecha Obsidian-01.', releaseDate: '2026-12-12' },
      { num: 2, title: 'Sinyal dari Sisi Gelap', synopsis: 'Skuadron pengintai menerima transmisi tak dikenal.', releaseDate: '2026-12-19' },
      { num: 3, title: 'Perisai Cakrawala', synopsis: 'Pertempuran gravitasi nol di sabuk asteroid.', releaseDate: '2026-12-26' },
    ],
  },
  {
    title: 'Pedang Jiwa Senja',
    altTitle: 'Huang Hun Jian Hun',
    slug: 'pedang-jiwa-senja',
    synopsis:
      'Kisah tamat tentang dua pendekar rival yang terpaksa bersatu menembus menara surgawi demi menyelamatkan negeri dari musim dingin abadi. Penuh pertarungan pedang dan kisah persahabatan yang mengharukan.',
    type: 'donghua',
    status: 'completed',
    releaseYear: 2025,
    rating: 8.7,
    studio: 'Jade Peak Animation',
    posterUrl: '/assets/posters/poster_nine_heavens.jpg',
    bannerUrl: '/assets/posters/banner_nine_heavens.jpg',
    scheduleDay: 7,
    scheduleTime: '10:30 WIB',
    viewsCount: 134500,
    genres: ['cultivation', 'martial-arts', 'drama', 'romance'],
    sceneKey: 'demo_donghua',
    episodes: [
      { num: 1, title: 'Pertemuan di Gerbang Salju', synopsis: 'Awal perseteruan sekaligus aliansi tak terduga.', releaseDate: '2025-11-01' },
      { num: 2, title: 'Puncak Seribu Pedang', synopsis: 'Ujian puncak yang menguji kesetiaan keduanya.', releaseDate: '2025-11-08' },
      { num: 3, title: 'Fajar Setelah Musim Dingin', synopsis: 'Akhir perjalanan yang membuka lembaran baru.', releaseDate: '2025-11-15' },
    ],
  },
  {
    title: 'Akademi Astral: Gerbang Abadi',
    altTitle: 'Astral Academy: The Movie',
    slug: 'akademi-astral-gerbang-abadi',
    synopsis:
      'Film layar lebar yang mengisahkan malam gerhana bintang ketika seluruh menara sihir kehilangan daya. Para penyihir muda harus menyatukan kristal kuno sebelum langit jatuh ke kegelapan.',
    type: 'movie',
    status: 'completed',
    releaseYear: 2026,
    rating: 9.3,
    studio: 'Solstice Works',
    posterUrl: '/assets/posters/poster_astral_academy.jpg',
    bannerUrl: '/assets/posters/banner_astral_academy.jpg',
    scheduleDay: 7,
    scheduleTime: '19:30 WIB',
    viewsCount: 189000,
    genres: ['fantasy', 'adventure', 'drama', 'romance'],
    sceneKey: 'demo_anime',
    episodes: [
      { num: 1, title: 'Full Movie — Gerbang Abadi', synopsis: 'Petualangan penuh layar lebar di Akademi Astral.', releaseDate: '2026-10-15' },
    ],
  },
];

export function seedDatabase(db: DatabaseSync, options?: { force?: boolean }): { seeded: boolean } {
  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
  const existingSeries = db.prepare('SELECT COUNT(*) AS cnt FROM series').get() as { cnt: number };

  if (!options?.force && existingUsers.cnt > 0 && existingSeries.cnt > 0) {
    return { seeded: false };
  }

  runInTransaction(db, () => {
    if (options?.force) {
      db.exec(`
        DELETE FROM watch_history;
        DELETE FROM bookmarks;
        DELETE FROM banners;
        DELETE FROM subtitles;
        DELETE FROM video_sources;
        DELETE FROM episodes;
        DELETE FROM series_genres;
        DELETE FROM series;
        DELETE FROM genres;
        DELETE FROM users;
      `);
    }

    // 1. Seed Users
    const insertUser = db.prepare(
      `INSERT OR IGNORE INTO users (username, email, password_hash, display_name, avatar_color, role)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertUser.run(
      'admin',
      'admin@dongstream.id',
      hashPassword('Admin123!'),
      'Administrator DongStream',
      '#E53935',
      'admin'
    );
    insertUser.run(
      'penonton',
      'penonton@dongstream.id',
      hashPassword('User123!'),
      'Raka Pratama',
      '#F5A623',
      'user'
    );

    const demoUser = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get('penonton@dongstream.id') as { id: number } | undefined;

    // 2. Seed Genres
    const insertGenre = db.prepare('INSERT OR IGNORE INTO genres (name, slug) VALUES (?, ?)');
    for (const g of GENRES) {
      insertGenre.run(g.name, g.slug);
    }
    const genreRows = db.prepare('SELECT id, slug FROM genres').all() as Array<{
      id: number;
      slug: string;
    }>;
    const genreIdBySlug = new Map(genreRows.map((g) => [g.slug, g.id]));

    // 3. Seed Series, Episodes, Video Sources & Subtitles
    const insertSeries = db.prepare(
      `INSERT INTO series (
        title, alt_title, slug, synopsis, type, status, release_year, rating,
        studio, poster_url, banner_url, schedule_day, schedule_time, views_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertSeriesGenre = db.prepare(
      'INSERT OR IGNORE INTO series_genres (series_id, genre_id) VALUES (?, ?)'
    );
    const insertEpisode = db.prepare(
      `INSERT INTO episodes (series_id, episode_number, title, synopsis, thumbnail_url, duration_seconds, release_date, views_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertSource = db.prepare(
      `INSERT INTO video_sources (episode_id, server_name, quality, format, url, is_default)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insertSubtitle = db.prepare(
      `INSERT INTO subtitles (episode_id, language, label, url, is_default)
       VALUES (?, ?, ?, ?, ?)`
    );

    const seriesIdBySlug = new Map<string, number>();
    const firstEpisodeBySlug = new Map<string, number>();
    const secondEpisodeBySlug = new Map<string, number>();

    for (const s of SERIES_SEED) {
      const existing = db.prepare('SELECT id FROM series WHERE slug = ?').get(s.slug) as
        | { id: number }
        | undefined;
      if (existing) {
        seriesIdBySlug.set(s.slug, existing.id);
        continue;
      }

      const seriesRes = insertSeries.run(
        s.title,
        s.altTitle,
        s.slug,
        s.synopsis,
        s.type,
        s.status,
        s.releaseYear,
        s.rating,
        s.studio,
        s.posterUrl,
        s.bannerUrl,
        s.scheduleDay,
        s.scheduleTime,
        s.viewsCount
      );
      const seriesId = Number(seriesRes.lastInsertRowid);
      seriesIdBySlug.set(s.slug, seriesId);

      for (const gSlug of s.genres) {
        const gid = genreIdBySlug.get(gSlug);
        if (gid) insertSeriesGenre.run(seriesId, gid);
      }

      const sk = s.sceneKey;
      for (const ep of s.episodes) {
        const epRes = insertEpisode.run(
          seriesId,
          ep.num,
          ep.title,
          ep.synopsis,
          s.bannerUrl ?? s.posterUrl,
          12,
          ep.releaseDate,
          Math.floor(s.viewsCount / Math.max(1, s.episodes.length * 2))
        );
        const epId = Number(epRes.lastInsertRowid);
        if (ep.num === 1) firstEpisodeBySlug.set(s.slug, epId);
        if (ep.num === 2) secondEpisodeBySlug.set(s.slug, epId);

        // Multi-server & multi-resolution video sources
        insertSource.run(epId, 'Server ID-1 (Fast CDN)', '360p', 'mp4', `/api/media/${sk}_360p.mp4`, 0);
        insertSource.run(epId, 'Server ID-1 (Fast CDN)', '480p', 'mp4', `/api/media/${sk}_480p.mp4`, 0);
        insertSource.run(epId, 'Server ID-1 (Fast CDN)', '720p', 'mp4', `/api/media/${sk}_720p.mp4`, 1);
        insertSource.run(epId, 'Server ID-1 (Fast CDN)', '1080p', 'mp4', `/api/media/${sk}_1080p.mp4`, 0);
        insertSource.run(epId, 'Server SG-2 (HD Mirror)', '720p', 'mp4', `/api/media/${sk}_720p.mp4`, 0);
        insertSource.run(epId, 'Server SG-2 (HD Mirror)', '1080p', 'mp4', `/api/media/${sk}_1080p.mp4`, 0);
        insertSource.run(epId, 'Server HLS Adaptif', 'auto', 'hls', `/api/media/${sk}_hls/master.m3u8`, 0);

        // Subtitles
        insertSubtitle.run(epId, 'id', 'Indonesia (Sub Indo)', `/api/media/subs/${sk}_id.vtt`, 1);
        insertSubtitle.run(epId, 'en', 'English', `/api/media/subs/${sk}_en.vtt`, 0);
      }

      syncSeriesEpisodeCount(db, seriesId);
    }

    // 4. Seed Hero Banners
    const existingBanners = db.prepare('SELECT COUNT(*) AS cnt FROM banners').get() as {
      cnt: number;
    };
    if (existingBanners.cnt === 0) {
      const insertBanner = db.prepare(
        `INSERT INTO banners (series_id, title, subtitle, image_url, cta_url, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      );
      const s1 = seriesIdBySlug.get('langit-sembilan-pedang') ?? null;
      const s2 = seriesIdBySlug.get('kaisar-api-abadi') ?? null;
      const s3 = seriesIdBySlug.get('bayangan-akademi-astral') ?? null;

      insertBanner.run(
        s1,
        'Langit Sembilan Pedang',
        'Sembilan pedang roh kuno bangkit menantang Sekte Bayangan. Episode 4 Sub Indo HD sudah tayang!',
        '/assets/posters/banner_nine_heavens.jpg',
        '/series/langit-sembilan-pedang',
        1
      );
      insertBanner.run(
        s2,
        'Kaisar Api Abadi',
        'Warisan api phoenix kembali berkobar di atas kuil vulkanik. Streaming cepat tanpa buffering hingga 1080p.',
        '/assets/posters/banner_flame_emperor.jpg',
        '/series/kaisar-api-abadi',
        2
      );
      insertBanner.run(
        s3,
        'Bayangan Akademi Astral',
        'Petualangan sihir di benteng terapung di atas awan senja. Jadwal update rutin setiap Kamis malam.',
        '/assets/posters/banner_astral_academy.jpg',
        '/series/bayangan-akademi-astral',
        3
      );
    }

    // 5. Seed Demo User Bookmarks & Watch History for immediate "Lanjutkan Menonton"
    if (demoUser) {
      const insertBookmark = db.prepare(
        'INSERT OR IGNORE INTO bookmarks (user_id, series_id) VALUES (?, ?)'
      );
      for (const slug of ['langit-sembilan-pedang', 'kaisar-api-abadi', 'bayangan-akademi-astral']) {
        const sid = seriesIdBySlug.get(slug);
        if (sid) insertBookmark.run(demoUser.id, sid);
      }

      const insertHistory = db.prepare(
        `INSERT OR IGNORE INTO watch_history (user_id, episode_id, series_id, position_seconds, duration_seconds, completed, watched_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      const s1 = seriesIdBySlug.get('langit-sembilan-pedang');
      const e1 = firstEpisodeBySlug.get('langit-sembilan-pedang');
      if (s1 && e1) {
        insertHistory.run(demoUser.id, e1, s1, 4.2, 12, 0, '2026-12-28T10:30:00Z');
      }
      const s2 = seriesIdBySlug.get('kaisar-api-abadi');
      const e2 = secondEpisodeBySlug.get('kaisar-api-abadi');
      if (s2 && e2) {
        insertHistory.run(demoUser.id, e2, s2, 6.5, 12, 0, '2026-12-28T09:15:00Z');
      }
    }
  });

  return { seeded: true };
}

// Allow running directly via `node apps/server/src/db/seed.ts [--force]`
const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const cfg = loadConfig();
  const db = initDatabase(cfg.dbPath);
  const force = process.argv.includes('--force');
  const res = seedDatabase(db, { force });
  console.log(
    res.seeded
      ? `[DongStream] Seed database berhasil (${cfg.dbPath}).`
      : `[DongStream] Database sudah terisi. Gunakan --force untuk reset.`
  );
  console.log('  Admin demo : admin@dongstream.id / Admin123!');
  console.log('  User demo  : penonton@dongstream.id / User123!');
}
