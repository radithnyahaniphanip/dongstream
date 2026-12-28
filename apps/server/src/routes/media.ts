import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AppConfig } from '../config.ts';
import { AppError } from '../utils/http.ts';

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.ts': 'video/mp2t',
  '.vtt': 'text/vtt; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

export function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_BY_EXT[ext] ?? 'application/octet-stream';
}

export function resolveSafeSubPath(baseDir: string, relativePath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const decoded = decodeURIComponent(relativePath).replace(/^\/+/, '');
  const resolvedTarget = path.resolve(resolvedBase, decoded);

  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    throw new AppError(403, 'Akses path tidak diizinkan.', 'PATH_TRAVERSAL');
  }
  return resolvedTarget;
}

export function serveFileWithRange(
  req: IncomingMessage,
  res: ServerResponse,
  filePath: string,
  cacheControl = 'public, max-age=3600'
): void {
  if (!fs.existsSync(filePath)) {
    throw new AppError(404, 'Berkas media tidak ditemukan.', 'FILE_NOT_FOUND');
  }
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    throw new AppError(404, 'Berkas media tidak ditemukan.', 'FILE_NOT_FOUND');
  }

  const totalSize = stat.size;
  const contentType = getMimeType(filePath);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', cacheControl);

  const rangeHeader = req.headers.range;
  if (rangeHeader && rangeHeader.startsWith('bytes=')) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${totalSize}`);
      res.end();
      return;
    }

    const startRaw = match[1];
    const endRaw = match[2];
    let start: number;
    let end: number;

    if (startRaw === '' && endRaw !== '') {
      const suffix = Number(endRaw);
      start = Math.max(0, totalSize - suffix);
      end = totalSize - 1;
    } else {
      start = startRaw ? Number(startRaw) : 0;
      end = endRaw ? Number(endRaw) : totalSize - 1;
    }

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end < start ||
      start >= totalSize
    ) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${totalSize}`);
      res.end();
      return;
    }

    end = Math.min(end, totalSize - 1);
    const chunkSize = end - start + 1;

    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
    res.setHeader('Content-Length', chunkSize);

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath, { start, end });
    stream.on('error', () => {
      if (!res.headersSent) res.statusCode = 500;
      res.end();
    });
    stream.pipe(res);
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Length', totalSize);

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  });
  stream.pipe(res);
}

export function tryServeMediaOrUpload(
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
  config: AppConfig
): boolean {
  if (pathname.startsWith('/api/media/')) {
    const rel = pathname.slice('/api/media/'.length);
    const target = resolveSafeSubPath(config.demoMediaDir, rel);
    const cache =
      target.endsWith('.vtt') || target.endsWith('.m3u8')
        ? 'public, max-age=300'
        : 'public, max-age=86400';
    serveFileWithRange(req, res, target, cache);
    return true;
  }

  if (pathname.startsWith('/uploads/')) {
    const rel = pathname.slice('/uploads/'.length);
    const target = resolveSafeSubPath(config.uploadDir, rel);
    serveFileWithRange(req, res, target, 'public, max-age=3600');
    return true;
  }

  return false;
}
