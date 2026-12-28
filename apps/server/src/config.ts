import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
export const WEB_PUBLIC_DIR = path.join(ROOT_DIR, 'apps', 'web', 'public');
export const DEMO_MEDIA_DIR = path.join(WEB_PUBLIC_DIR, 'assets', 'media');

export interface AppConfig {
  port: number;
  nodeEnv: string;
  jwtSecret: string;
  dbPath: string;
  uploadDir: string;
  corsOrigin: string;
  webPublicDir: string;
  demoMediaDir: string;
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const defaultSecret = 'dongstream-dev-jwt-secret-change-in-production-2026';
  const jwtSecret = process.env.JWT_SECRET?.trim() || defaultSecret;

  if (nodeEnv === 'production' && jwtSecret === defaultSecret) {
    console.warn(
      '[DongStream][WARN] JWT_SECRET masih memakai nilai default development. ' +
        'Set environment variable JWT_SECRET dengan string acak 32+ karakter.'
    );
  }

  return {
    port: Number(process.env.PORT ?? 3000),
    nodeEnv,
    jwtSecret,
    dbPath: path.resolve(ROOT_DIR, process.env.DB_PATH ?? './data/dongstream.db'),
    uploadDir: path.resolve(ROOT_DIR, process.env.UPLOAD_DIR ?? './data/uploads'),
    corsOrigin: process.env.CORS_ORIGIN ?? '*',
    webPublicDir: WEB_PUBLIC_DIR,
    demoMediaDir: DEMO_MEDIA_DIR,
  };
}
