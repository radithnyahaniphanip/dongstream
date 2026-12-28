# Arsitektur Sistem DongStream

Dokumen ini menjelaskan arsitektur teknis, model data, mekanisme streaming video, dan strategi skalabilitas ekosistem **DongStream**.

## 1. Gambaran Umum Arsitektur

```mermaid
flowchart LR
  subgraph Clients["Klien Pengguna & Admin"]
    Web["Web App / PWA (/)"]
    Admin["Admin Panel CMS (/admin)"]
    Mobile["Flutter Android / iOS App"]
  end

  subgraph Backend["DongStream Server (Node.js 22 TypeScript)"]
    API["REST API Router & Auth (JWT + scrypt)"]
    Media["Media Range Streamer (HTTP 206)"]
    SubConv["Subtitle Converter (SRT -> WebVTT)"]
    Upload["File Upload Manager"]
  end

  subgraph Storage["Penyimpanan Data & Aset"]
    SQLite["SQLite WAL (Default Lokal)"]
    PG["PostgreSQL 16 (Skala Produksi)"]
    Disk["Local Disk / S3 / R2 Object Storage"]
  end

  Web --> API
  Web --> Media
  Admin --> API
  Admin --> Upload
  Upload --> SubConv
  Mobile --> API
  Mobile --> Media

  API --> SQLite
  API -. "Migrasi produksi" .-> PG
  Media --> Disk
  Upload --> Disk
```

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
  users ||--o{ bookmarks : saves
  users ||--o{ watch_history : tracks
  series ||--o{ series_genres : categorized
  genres ||--o{ series_genres : contains
  series ||--o{ episodes : has
  series ||--o{ banners : featured_in
  series ||--o{ bookmarks : bookmarked_by
  episodes ||--o{ video_sources : streams_from
  episodes ||--o{ subtitles : captioned_with
  episodes ||--o{ watch_history : resumed_at

  users {
    int id PK
    string username UK
    string email UK
    string password_hash
    string display_name
    string role "user | admin"
    bool is_active
  }

  series {
    int id PK
    string title
    string slug UK
    string type "donghua | anime | movie"
    string status "ongoing | completed"
    int schedule_day "1=Senin..7=Minggu"
    string schedule_time
    real rating
    int views_count
  }

  episodes {
    int id PK
    int series_id FK
    real episode_number
    string title
    int duration_seconds
    string release_date
  }

  video_sources {
    int id PK
    int episode_id FK
    string server_name
    string quality "360p | 480p | 720p | 1080p | auto"
    string format "mp4 | hls"
    string url
    bool is_default
  }

  subtitles {
    int id PK
    int episode_id FK
    string language
    string label
    string url
    bool is_default
  }
```

## 3. Desain Pipeline Streaming Video & Subtitle

1. **Multi-Resolusi MP4 (`faststart` H.264/AAC)**:
   - Setiap episode demo memiliki 4 profil resolusi (`360p`, `480p`, `720p`, `1080p`) dengan metadata atom `moov` di depan (`+faststart`) sehingga pemutaran instan tanpa menunggu seluruh file terunduh.
   - Server menangani header `Range: bytes=start-end` dengan balasan **HTTP 206 Partial Content** agar scrub/seek timeline dan perpindahan resolusi tetap mempertahankan `currentTime` dengan mulus.
2. **Adaptive HLS (`.m3u8` + MPEG-TS `.ts`)**:
   - Playlist master `master.m3u8` memuat varian `480p` & `720p` beserta segmen `.ts` berdurasi 4 detik.
   - Didukung native di Safari/iOS/ExoPlayer (Android) dan dilengkapi pesan fallback rapi ke MP4 HD pada browser tanpa dukungan HLS native.
3. **Custom WebVTT Cue Renderer (Web & Flutter)**:
   - Subtitle `.srt` yang diunggah melalui Admin CMS otomatis dikonversi server ke `.vtt`.
   - Baik Web Player maupun Flutter Player mem-parse file `.vtt` secara langsung untuk merender teks subtitle yang tajam, responsif, mendukung fullscreen, dan ukuran huruf yang dapat diubah (`Kecil / Sedang / Besar`).

## 4. Keamanan

- Kata sandi di-hash menggunakan `crypto.scryptSync` dengan salt acak 16-byte dan diverifikasi via `crypto.timingSafeEqual`.
- Token sesi menggunakan **HMAC-SHA256 JWT** (masa berlaku 7 hari) dengan proteksi RBAC ketat (`requireAdmin` untuk seluruh endpoint `/api/admin/*` dan pencegahan self-lockout admin).
- Seluruh query database menggunakan parameterized statements (`?`) untuk mencegah SQL Injection.
- Serving media/upload dilengkapi proteksi path traversal (`path.resolve` prefix validation) dan whitelist ekstensi file upload.
- Output HTML pada Web App & Admin CMS melewati fungsi escaping `esc()` untuk mencegah XSS.

## 5. Rencana Skalabilitas Produksi

- **Database**: Migrasi mulus dari SQLite ke PostgreSQL 16 memakai `apps/server/src/db/schema.postgres.sql` yang sudah terintegrasi dalam `docker-compose.yml`.
- **Media Storage & CDN**: Pindahkan direktori `uploads/` & aset video ke **Cloudflare R2** atau **AWS S3** di belakang CDN agar bandwidth streaming tidak membebani server API.
- **Transcoding Worker**: Untuk unggahan video episode asli berukuran besar, tambahkan worker queue (BullMQ / FFmpeg) yang otomatis men-transcode satu sumber master menjadi 360p/480p/720p/1080p HLS & mengunggah hasilnya ke object storage.
