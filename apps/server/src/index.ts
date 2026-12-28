import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadConfig } from './config.ts';
import type { AppConfig } from './config.ts';
import { initDatabase } from './db/database.ts';
import { seedDatabase } from './db/seed.ts';
import { resolveUserFromRequest } from './middleware/auth.ts';
import { applySecurityAndCorsHeaders } from './middleware/security.ts';
import { registerAdminRoutes } from './routes/admin.ts';
import { registerAuthRoutes } from './routes/auth.ts';
import { registerCatalogRoutes } from './routes/catalog.ts';
import { registerEpisodeRoutes } from './routes/episodes.ts';
import {
  resolveSafeSubPath,
  serveFileWithRange,
  tryServeMediaOrUpload,
} from './routes/media.ts';
import { registerUserLibraryRoutes } from './routes/user-library.ts';
import { AppError, Router, sendError, sendJson } from './utils/http.ts';

export function createAppServer(overrides?: Partial<AppConfig>): http.Server {
  const config: AppConfig = { ...loadConfig(), ...overrides };
  fs.mkdirSync(config.uploadDir, { recursive: true });

  const db = initDatabase(config.dbPath);
  seedDatabase(db);

  const router = new Router();
  registerAuthRoutes(router, db, config);
  registerCatalogRoutes(router, db);
  registerEpisodeRoutes(router, db);
  registerUserLibraryRoutes(router, db);
  registerAdminRoutes(router, db, config);

  const server = http.createServer(async (req, res) => {
    try {
      applySecurityAndCorsHeaders(req, res, config.corsOrigin);
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }

      const host = req.headers.host ?? `localhost:${config.port}`;
      const url = new URL(req.url ?? '/', `http://${host}`);
      const pathname = url.pathname;
      const method = (req.method ?? 'GET').toUpperCase();

      // 1. Media streaming & uploads (with HTTP 206 Byte-Range support)
      if ((method === 'GET' || method === 'HEAD') && tryServeMediaOrUpload(req, res, pathname, config)) {
        return;
      }

      // 2. API Routes
      if (pathname.startsWith('/api/')) {
        const match = router.match(method, pathname);
        if (!match) {
          sendJson(res, 404, { error: 'Endpoint API tidak ditemukan.', code: 'NOT_FOUND' });
          return;
        }
        const ctx = {
          req,
          res,
          url,
          method,
          pathname,
          params: match.params,
          query: url.searchParams,
          user: null as ReturnType<typeof resolveUserFromRequest>,
        };
        ctx.user = resolveUserFromRequest(ctx, db, config.jwtSecret);
        await match.handler(ctx);
        return;
      }

      // 3. Static web assets & SPA routing
      if (method !== 'GET' && method !== 'HEAD') {
        throw new AppError(405, 'Metode tidak diizinkan.', 'METHOD_NOT_ALLOWED');
      }

      if (pathname === '/admin' || pathname.startsWith('/admin/')) {
        const adminHtml = path.join(config.webPublicDir, 'admin.html');
        serveFileWithRange(req, res, adminHtml, 'no-cache');
        return;
      }

      // Try direct file match inside apps/web/public
      if (pathname !== '/' && path.extname(pathname) !== '') {
        const candidate = resolveSafeSubPath(config.webPublicDir, pathname);
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          const cache = pathname.startsWith('/assets/')
            ? 'public, max-age=86400'
            : pathname.startsWith('/dist/')
              ? 'no-cache'
              : 'public, max-age=300';
          serveFileWithRange(req, res, candidate, cache);
          return;
        }
        throw new AppError(404, 'Berkas tidak ditemukan.', 'NOT_FOUND');
      }

      // SPA Fallback -> index.html
      const indexHtml = path.join(config.webPublicDir, 'index.html');
      serveFileWithRange(req, res, indexHtml, 'no-cache');
    } catch (err) {
      if (!res.headersSent) {
        sendError(res, err);
      } else {
        res.end();
      }
    }
  });

  return server;
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const cfg = loadConfig();
  const server = createAppServer(cfg);
  server.listen(cfg.port, '0.0.0.0', () => {
    console.log(`\n🚀 DongStream Server berjalan di http://localhost:${cfg.port}`);
    console.log(`   Web App / PWA : http://localhost:${cfg.port}/`);
    console.log(`   Admin CMS     : http://localhost:${cfg.port}/admin`);
    console.log(`   API Health    : http://localhost:${cfg.port}/api/health`);
    console.log(`   Database      : ${cfg.dbPath}`);
    console.log(`   Demo Admin    : admin@dongstream.id / Admin123!`);
    console.log(`   Demo User     : penonton@dongstream.id / User123!\n`);
  });
}
