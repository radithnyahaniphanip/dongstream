import assert from 'node:assert/strict';
import fs from 'node:fs';
import type http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { closeDatabase } from '../src/db/database.ts';
import { createAppServer } from '../src/index.ts';
import { srtToVtt } from '../src/utils/subtitles.ts';

let server: http.Server;
let baseUrl: string;
let tempDir: string;
let userToken = '';
let adminToken = '';
let createdSeriesId = 0;
let createdEpisodeId = 0;
let createdSourceId = 0;
let createdSubtitleId = 0;
let createdGenreId = 0;
let createdBannerId = 0;

async function req(
  urlPath: string,
  options?: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> }
): Promise<{ status: number; headers: Headers; json: any; text: string }> {
  const headers: Record<string, string> = { ...(options?.headers ?? {}) };
  if (options?.token) headers.Authorization = `Bearer ${options.token}`;
  let body: string | undefined;
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: options?.method ?? 'GET',
    headers,
    body,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dongstream-test-'));
  const dbPath = path.join(tempDir, 'test.db');
  const uploadDir = path.join(tempDir, 'uploads');

  server = createAppServer({
    dbPath,
    uploadDir,
    jwtSecret: 'unit-test-secret-key-dongstream-2026',
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind ephemeral port');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  closeDatabase();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('Subtitle Utility', () => {
  it('converts SRT comma timestamps to valid WebVTT', () => {
    const srt = '1\r\n00:00:01,250 --> 00:00:04,500\r\nHalo DongStream!\r\n';
    const vtt = srtToVtt(srt);
    assert.ok(vtt.startsWith('WEBVTT\n\n'));
    assert.ok(vtt.includes('00:00:01.250 --> 00:00:04.500'));
    assert.ok(vtt.includes('Halo DongStream!'));
  });
});

describe('Catalog, Schedule & Streaming Media API', () => {
  it('returns healthy status and seeded catalog', async () => {
    const r = await req('/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.json.status, 'ok');
    assert.ok(r.json.seriesCount >= 8);
  });

  it('returns home payload with banners, latest episodes, donghua & anime', async () => {
    const r = await req('/api/home');
    assert.equal(r.status, 200);
    assert.ok(r.json.banners.length >= 3);
    assert.ok(r.json.latestEpisodes.length >= 8);
    assert.ok(r.json.popularDonghua.length >= 4);
    assert.ok(r.json.popularAnime.length >= 2);
    assert.ok(r.json.genres.length >= 10);
  });

  it('filters catalog by query, type, status, genre, and sort', async () => {
    const r = await req('/api/series?type=donghua&status=ongoing&genre=cultivation&sort=rating');
    assert.equal(r.status, 200);
    assert.ok(r.json.items.length >= 2);
    for (const s of r.json.items) {
      assert.equal(s.type, 'donghua');
      assert.equal(s.status, 'ongoing');
    }

    const q = await req('/api/series?q=Pedang');
    assert.equal(q.status, 200);
    assert.ok(q.json.items.some((s: any) => s.slug === 'langit-sembilan-pedang'));
  });

  it('returns 7-day weekly schedule (Senin–Minggu)', async () => {
    const r = await req('/api/schedule');
    assert.equal(r.status, 200);
    assert.equal(r.json.days.length, 7);
    assert.equal(r.json.days[0].dayName, 'Senin');
    assert.equal(r.json.days[6].dayName, 'Minggu');
    assert.ok(r.json.days.some((d: any) => d.isToday === true));
  });

  it('returns series detail and ordered episode list', async () => {
    const r = await req('/api/series/langit-sembilan-pedang');
    assert.equal(r.status, 200);
    assert.equal(r.json.series.slug, 'langit-sembilan-pedang');
    assert.ok(r.json.episodes.length >= 4);
    assert.ok(r.json.related.length >= 1);
  });

  it('returns episode metadata with multi-server HD sources & subtitles', async () => {
    const r = await req('/api/episodes/1');
    assert.equal(r.status, 200);
    const ep = r.json.episode;
    assert.ok(ep.sources.length >= 6);
    assert.ok(ep.sources.some((s: any) => s.quality === '1080p'));
    assert.ok(ep.sources.some((s: any) => s.format === 'hls'));
    assert.ok(ep.subtitles.some((s: any) => s.language === 'id'));
    assert.ok(ep.subtitles.some((s: any) => s.language === 'en'));
  });

  it('supports HTTP 206 Partial Content byte-range streaming for MP4', async () => {
    const r = await fetch(`${baseUrl}/api/media/demo_donghua_720p.mp4`, {
      headers: { Range: 'bytes=0-1023' },
    });
    assert.equal(r.status, 206);
    assert.equal(r.headers.get('accept-ranges'), 'bytes');
    assert.ok(r.headers.get('content-range')?.startsWith('bytes 0-1023/'));
    const buf = await r.arrayBuffer();
    assert.equal(buf.byteLength, 1024);
  });

  it('serves valid HLS playlist and WebVTT subtitles', async () => {
    const hls = await req('/api/media/demo_donghua_hls/master.m3u8');
    assert.equal(hls.status, 200);
    assert.ok(hls.text.includes('#EXTM3U'));
    assert.ok(hls.text.includes('720p/720p.m3u8'));

    const vtt = await req('/api/media/subs/demo_donghua_id.vtt');
    assert.equal(vtt.status, 200);
    assert.ok(vtt.headers.get('content-type')?.includes('text/vtt'));
    assert.ok(vtt.text.includes('WEBVTT'));
  });

  it('blocks path traversal attempts on media endpoint', async () => {
    const res = await req('/api/media/..%2F..%2Fpackage.json');
    assert.ok(res.status === 403 || res.status === 404);
  });
});

describe('Authentication, Bookmarks & Watch History', () => {
  it('registers a new user and logs in as seeded demo user & admin', async () => {
    const reg = await req('/api/auth/register', {
      method: 'POST',
      body: {
        username: 'budi_test',
        email: 'budi@test.id',
        password: 'Password123!',
        displayName: 'Budi Tester',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.json.user.role, 'user');
    userToken = reg.json.token;

    const adm = await req('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'admin@dongstream.id', password: 'Admin123!' },
    });
    assert.equal(adm.status, 200);
    assert.equal(adm.json.user.role, 'admin');
    adminToken = adm.json.token;
  });

  it('rejects unauthenticated access to bookmarks & history', async () => {
    const r = await req('/api/bookmarks');
    assert.equal(r.status, 401);
  });

  it('toggles bookmark and tracks resume watch progress', async () => {
    const bmAdd = await req('/api/bookmarks/1', { method: 'POST', token: userToken });
    assert.equal(bmAdd.status, 201);
    assert.equal(bmAdd.json.bookmarked, true);

    const bmList = await req('/api/bookmarks', { token: userToken });
    assert.equal(bmList.status, 200);
    assert.equal(bmList.json.items.length, 1);

    const saveHist = await req('/api/history/1', {
      method: 'PUT',
      token: userToken,
      body: { positionSeconds: 5.5, durationSeconds: 12 },
    });
    assert.equal(saveHist.status, 200);
    assert.equal(saveHist.json.progressPercent, 46);
    assert.equal(saveHist.json.completed, false);

    const histList = await req('/api/history', { token: userToken });
    assert.equal(histList.status, 200);
    assert.equal(histList.json.items.length, 1);
    assert.equal(histList.json.items[0].positionSeconds, 5.5);

    const completeHist = await req('/api/history/1', {
      method: 'PUT',
      token: userToken,
      body: { positionSeconds: 11.2, durationSeconds: 12 },
    });
    assert.equal(completeHist.json.completed, true);

    const bmDel = await req('/api/bookmarks/1', { method: 'DELETE', token: userToken });
    assert.equal(bmDel.status, 200);
    const histClear = await req('/api/history', { method: 'DELETE', token: userToken });
    assert.equal(histClear.status, 200);
  });
});

describe('Admin CMS RBAC & Full CRUD', () => {
  it('blocks non-admin user from admin endpoints (403)', async () => {
    const r = await req('/api/admin/stats', { token: userToken });
    assert.equal(r.status, 403);
  });

  it('returns dashboard stats to admin', async () => {
    const r = await req('/api/admin/stats', { token: adminToken });
    assert.equal(r.status, 200);
    assert.ok(r.json.kpis.seriesCount >= 8);
    assert.ok(r.json.kpis.episodeCount >= 20);
  });

  it('creates, updates, uploads SRT subtitle, and deletes series/episode/source/subtitle/genre/banner', async () => {
    // Create Genre
    const g = await req('/api/admin/genres', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Mecha Test' },
    });
    assert.equal(g.status, 201);
    createdGenreId = g.json.item.id;

    // Create Series
    const s = await req('/api/admin/series', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Uji Serial Legenda',
        type: 'donghua',
        status: 'ongoing',
        scheduleDay: 5,
        scheduleTime: '20:00 WIB',
        genreIds: [createdGenreId],
        posterUrl: '/assets/posters/poster_northern_star.jpg',
      },
    });
    assert.equal(s.status, 201);
    createdSeriesId = s.json.item.id;
    assert.equal(s.json.item.slug, 'uji-serial-legenda');

    // Create Episode
    const e = await req(`/api/admin/series/${createdSeriesId}/episodes`, {
      method: 'POST',
      token: adminToken,
      body: { episodeNumber: 1, title: 'Episode Uji 1', durationSeconds: 12 },
    });
    assert.equal(e.status, 201);
    createdEpisodeId = e.json.item.id;

    // Reject third-party iframe / embed URLs
    const badIframe = await req(`/api/admin/episodes/${createdEpisodeId}/sources`, {
      method: 'POST',
      token: adminToken,
      body: {
        serverName: 'Bad Embed',
        quality: '720p',
        format: 'mp4',
        url: '<iframe src="https://evil.example/embed/1"></iframe>',
      },
    });
    assert.equal(badIframe.status, 400);
    assert.equal(badIframe.json.code, 'EMBED_NOT_ALLOWED');

    const badEmbed = await req(`/api/admin/episodes/${createdEpisodeId}/sources`, {
      method: 'POST',
      token: adminToken,
      body: {
        serverName: 'Bad Embed 2',
        quality: '720p',
        format: 'mp4',
        url: 'https://thirdparty.example/embed/video123',
      },
    });
    assert.equal(badEmbed.status, 400);
    assert.equal(badEmbed.json.code, 'EMBED_NOT_ALLOWED');

    // Create Video Source
    const vs = await req(`/api/admin/episodes/${createdEpisodeId}/sources`, {
      method: 'POST',
      token: adminToken,
      body: {
        serverName: 'Server Test',
        quality: '1080p',
        format: 'mp4',
        url: '/api/media/demo_donghua_1080p.mp4',
        isDefault: true,
      },
    });
    assert.equal(vs.status, 201);
    createdSourceId = vs.json.item.id;

    // Create Subtitle via inline SRT (auto-converted to VTT!)
    const sb = await req(`/api/admin/episodes/${createdEpisodeId}/subtitles`, {
      method: 'POST',
      token: adminToken,
      body: {
        language: 'id',
        label: 'Indonesia SRT',
        filename: 'uji.srt',
        content: '1\n00:00:00,500 --> 00:00:03,000\nSubtitle hasil konversi otomatis!\n',
        isDefault: true,
      },
    });
    assert.equal(sb.status, 201);
    createdSubtitleId = sb.json.item.id;
    assert.ok(sb.json.item.url.endsWith('.vtt'));

    const subFile = await req(sb.json.item.url);
    assert.equal(subFile.status, 200);
    assert.ok(subFile.text.includes('WEBVTT'));
    assert.ok(subFile.text.includes('00:00:00.500 --> 00:00:03.000'));

    // Create Banner
    const bn = await req('/api/admin/banners', {
      method: 'POST',
      token: adminToken,
      body: {
        seriesId: createdSeriesId,
        title: 'Banner Uji',
        imageUrl: '/assets/posters/banner_nine_heavens.jpg',
        ctaUrl: '/series/uji-serial-legenda',
      },
    });
    assert.equal(bn.status, 201);
    createdBannerId = bn.json.item.id;

    // Cleanup
    assert.equal((await req(`/api/admin/banners/${createdBannerId}`, { method: 'DELETE', token: adminToken })).status, 200);
    assert.equal((await req(`/api/admin/subtitles/${createdSubtitleId}`, { method: 'DELETE', token: adminToken })).status, 200);
    assert.equal((await req(`/api/admin/sources/${createdSourceId}`, { method: 'DELETE', token: adminToken })).status, 200);
    assert.equal((await req(`/api/admin/episodes/${createdEpisodeId}`, { method: 'DELETE', token: adminToken })).status, 200);
    assert.equal((await req(`/api/admin/series/${createdSeriesId}`, { method: 'DELETE', token: adminToken })).status, 200);
    assert.equal((await req(`/api/admin/genres/${createdGenreId}`, { method: 'DELETE', token: adminToken })).status, 200);
  });

  it('prevents admin from self-disabling account', async () => {
    const usersRes = await req('/api/admin/users', { token: adminToken });
    const adminRow = usersRes.json.items.find((u: any) => u.email === 'admin@dongstream.id');
    const selfBlock = await req(`/api/admin/users/${adminRow.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(selfBlock.status, 400);
  });
});
