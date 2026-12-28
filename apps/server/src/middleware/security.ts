import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppError } from '../utils/http.ts';

const MAX_JSON_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  '.mp4',
  '.m3u8',
  '.ts',
  '.vtt',
  '.srt',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

export function applySecurityAndCorsHeaders(
  req: IncomingMessage,
  res: ServerResponse,
  corsOrigin: string
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const requestOrigin = req.headers.origin;
  if (corsOrigin === '*') {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (requestOrigin) {
    const allowed = corsOrigin.split(',').map((s) => s.trim());
    if (allowed.includes(requestOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      res.setHeader('Vary', 'Origin');
    }
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Range');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');
}

export async function readRawBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new AppError(413, 'Ukuran data melebihi batas maksimum.', 'PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      resolve(Buffer.concat(chunks));
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
}

export async function readJsonBody<T = Record<string, unknown>>(req: IncomingMessage): Promise<T> {
  const buf = await readRawBody(req, MAX_JSON_BYTES);
  const text = buf.toString('utf8').trim();
  if (!text) {
    return {} as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AppError(400, 'Format JSON tidak valid.', 'INVALID_JSON');
  }
}

export function sanitizeFilename(rawName: string): string {
  return rawName
    .replace(/\\/g, '/')
    .split('/')
    .pop()!
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
