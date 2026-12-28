# DongStream — Ekosistem Streaming Anime & Donghua Sub Indo Lengkap

**DongStream** adalah platform streaming Anime & Donghua subtitle Indonesia yang terinspirasi dari pengalaman pengguna Donghive (`com.anichin.donghub`), dibangun sebagai ekosistem end-to-end siap jalan & siap deploy:

1. **Backend API & Media Server (`apps/server`)** — Node.js 22 native TypeScript + `node:sqlite` (zero-config lokal) + skema produksi PostgreSQL 16 (`schema.postgres.sql`), dukungan HTTP 206 Byte-Range streaming MP4/HLS, konversi otomatis `.srt` → `.vtt`, dan autentikasi JWT HMAC-SHA256 + `scrypt`.
2. **Consumer Streaming Web App / PWA (`apps/web`, route `/`)** — UI **Dark Cinema** responsif (desktop & mobile bottom-tab bar seperti aplikasi Android), Hero Banner Carousel, pencarian & filter lengkap, Jadwal Rilis Senin–Minggu (WIB), Bookmark, Riwayat Nonton (auto-resume), dan Custom HD Video Player (360p/480p/720p/1080p/HLS, multi-server, kecepatan putar, subtitle VTT).
3. **Admin Panel CMS (`apps/web`, route `/admin`)** — Dashboard KPI, CRUD Serial (+ upload poster/banner), CRUD Episode, Sumber Video (URL / upload MP4), Subtitle (URL / upload / paste `.vtt` atau `.srt`), Jadwal Rilis mingguan inline, Genre, Banner Hero, dan Manajemen Pengguna.
4. **Aplikasi Mobile Flutter Android & iOS (`apps/mobile`)** — Arsitektur bersih MVVM (`go_router`, `http`, `video_player`, `shared_preferences`, `wakelock_plus`), dukungan deep-link, rotasi layar penuh landscape, quality/server bottom sheet, overlay subtitle WebVTT, dan workflow GitHub Actions untuk build APK release otomatis.

> **Catatan Legalitas**: Seluruh karya seni poster/banner dibuat secara orisinal untuk demo ini dan video demo disintesis lokal dengan Pillow + PyAV (`libx264`/`aac`). Sistem menggunakan CMS mandiri — bukan scraper situs berhak cipta.

---

## Akun Demo Siap Pakai

| Peran | Email | Password | Akses |
| --- | --- | --- | --- |
| **Administrator** | `admin@dongstream.id` | `Admin123!` | Web App + Admin Panel CMS (`/admin`) |
| **Penonton (User)** | `penonton@dongstream.id` | `User123!` | Web App & Flutter Mobile (Bookmark & Riwayat sudah terisi contoh) |

---

## Mulai Cepat (Lokal)

Prasyarat: **Node.js ≥ 22.5**, **Bun** (untuk bundling web TypeScript), dan **Python 3 + PyAV/Pillow** (jika ingin regenerate media demo).

```bash
cd dongstream

# 1. Generate media demo multi-resolusi (360p, 480p, 720p, 1080p MP4, HLS & VTT)
npm run gen:media

# 2. Bundle Web App & Admin CMS
npm run build:web

# 3. Seed database SQLite lokal (otomatis juga dijalankan saat server pertama menyala)
npm run db:seed

# 4. Jalankan server
npm start
```

Buka di browser:
- **Web App / PWA**: `http://localhost:3000/`
- **Admin CMS**: `http://localhost:3000/admin`
- **API Health**: `http://localhost:3000/api/health`

---

## Perintah Pengujian

```bash
# Uji seluruh API Backend, Byte-Range 206, SRT->VTT, Auth, Bookmark, Riwayat & Admin CRUD
npm test

# Verifikasi format & test pure-Dart model/parser aplikasi Flutter (offline)
npm run verify:mobile
```

---

## Daftar Endpoint REST API Utama

### Publik & Katalog
- `GET /api/health` — Status server & jumlah serial
- `GET /api/home` — Banners, Lanjutkan Menonton (jika login), Episode Terbaru, Donghua Populer, Anime Populer, Genre
- `GET /api/series?q=&type=&status=&genre=&sort=&page=&limit=` — Pencarian & filter katalog
- `GET /api/series/:slugOrId` — Detail serial, daftar episode, status bookmark, episode terakhir ditonton, rekomendasi
- `GET /api/genres` — Daftar genre beserta jumlah serial
- `GET /api/schedule` — Jadwal tayang 7 hari (Senin–Minggu, WIB)
- `GET /api/episodes/:id` — Metadata episode, daftar multi-server & multi-resolusi, subtitle, prev/next episode
- `GET /api/media/*` & `GET /uploads/*` — Streaming media dengan dukungan **HTTP 206 Partial Content (`Range`)**

### Autentikasi & Koleksi Pengguna
- `POST /api/auth/register` — Daftar akun baru
- `POST /api/auth/login` — Login (`identifier`, `password`) → JWT token
- `GET /api/auth/me` — Info akun & statistik koleksi
- `PATCH /api/auth/profile` / `PATCH /api/auth/password` — Edit profil & kata sandi
- `GET /api/bookmarks` | `POST /api/bookmarks/:seriesId` | `DELETE /api/bookmarks/:seriesId`
- `GET /api/history` | `PUT /api/history/:episodeId` | `DELETE /api/history/:episodeId` | `DELETE /api/history`

### Admin CMS (Wajib `role = admin`)
- `GET /api/admin/stats` — KPI dashboard, serial terpopuler, episode terbaru
- `POST /api/admin/upload` — Upload poster, banner, MP4, atau subtitle `.vtt`/`.srt` (auto-convert SRT → VTT)
- `GET/POST /api/admin/series`, `PUT/DELETE /api/admin/series/:id`
- `GET/POST /api/admin/series/:seriesId/episodes`, `PUT/DELETE /api/admin/episodes/:id`
- `POST /api/admin/episodes/:episodeId/sources`, `DELETE /api/admin/sources/:id`
- `POST /api/admin/episodes/:episodeId/subtitles`, `DELETE /api/admin/subtitles/:id`
- `GET/POST /api/admin/genres`, `PUT/DELETE /api/admin/genres/:id`
- `GET/POST /api/admin/banners`, `PUT/DELETE /api/admin/banners/:id`
- `GET /api/admin/schedule`, `PATCH /api/admin/schedule/:seriesId`
- `GET /api/admin/users`, `PATCH /api/admin/users/:id`

---

## Deployment Produksi

### Docker Compose (Lokal / VPS)
```bash
# Mode embedded SQLite + persistent volume
docker compose up -d --build

# Mode siap PostgreSQL 16 (skema otomatis terpasang)
docker compose --profile postgres up -d --build
```

### Railway & Render
Repositori sudah menyertakan blueprint siap pakai:
- **Railway**: `railway.toml` (builder Dockerfile, healthcheck `/api/health`)
- **Render**: `render.yaml` (Docker web service + auto-generated `JWT_SECRET` + persistent disk `/app/data`)

---

## Build Aplikasi Android (Flutter)

```bash
cd apps/mobile
flutter pub get

# Jalankan di Android Emulator (terhubung ke backend lokal port 3000)
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000

# Build APK Release untuk server produksi
flutter build apk --release --dart-define=API_BASE_URL=https://api.dongstream.id
```

Atau gunakan workflow GitHub Actions siap pakai di `.github/workflows/android-apk.yml` untuk membangun APK release otomatis di cloud runner.
