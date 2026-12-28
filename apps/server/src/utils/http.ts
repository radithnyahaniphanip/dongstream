import type { IncomingMessage, ServerResponse } from 'node:http';
import type { PublicUser } from '../types.ts';

export class AppError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, message: string, code = 'ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface RequestContext {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  method: string;
  pathname: string;
  params: Record<string, string>;
  query: URLSearchParams;
  user: PublicUser | null;
}

export type RouteHandler = (ctx: RequestContext) => Promise<void> | void;

interface CompiledRoute {
  method: string;
  pattern: string;
  keys: string[];
  regex: RegExp;
  handler: RouteHandler;
}

function compilePattern(pattern: string): { regex: RegExp; keys: string[] } {
  const keys: string[] = [];
  const escaped = pattern
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) {
        keys.push(segment.slice(1));
        return '([^/]+)';
      }
      if (segment === '*') {
        keys.push('wildcard');
        return '(.*)';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return {
    regex: new RegExp(`^${escaped}$`),
    keys,
  };
}

export class Router {
  routes: CompiledRoute[] = [];

  add(method: string, pattern: string, handler: RouteHandler): void {
    const { regex, keys } = compilePattern(pattern);
    this.routes.push({
      method: method.toUpperCase(),
      pattern,
      keys,
      regex,
      handler,
    });
  }

  get(pattern: string, handler: RouteHandler): void {
    this.add('GET', pattern, handler);
  }

  post(pattern: string, handler: RouteHandler): void {
    this.add('POST', pattern, handler);
  }

  put(pattern: string, handler: RouteHandler): void {
    this.add('PUT', pattern, handler);
  }

  patch(pattern: string, handler: RouteHandler): void {
    this.add('PATCH', pattern, handler);
  }

  delete(pattern: string, handler: RouteHandler): void {
    this.add('DELETE', pattern, handler);
  }

  match(
    method: string,
    pathname: string
  ): { handler: RouteHandler; params: Record<string, string> } | null {
    const upper = method.toUpperCase();
    for (const route of this.routes) {
      if (route.method !== upper) continue;
      const m = route.regex.exec(pathname);
      if (!m) continue;
      const params: Record<string, string> = {};
      for (let i = 0; i < route.keys.length; i += 1) {
        params[route.keys[i]] = decodeURIComponent(m[i + 1] ?? '');
      }
      return { handler: route.handler, params };
    }
    return null;
  }
}

export function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  const payload = JSON.stringify(data);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

export function sendText(
  res: ServerResponse,
  statusCode: number,
  text: string,
  contentType = 'text/plain; charset=utf-8'
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Length', Buffer.byteLength(text));
  res.end(text);
}

export function sendError(res: ServerResponse, err: unknown): void {
  if (err instanceof AppError) {
    sendJson(res, err.statusCode, { error: err.message, code: err.code });
    return;
  }
  const message = err instanceof Error ? err.message : 'Internal server error';
  console.error('[DongStream][API Error]', err);
  sendJson(res, 500, { error: message, code: 'INTERNAL_ERROR' });
}

export function getWibDayNumber(date: Date = new Date()): number {
  // WIB = UTC+7, JS getUTCDay(): 0=Sun .. 6=Sat -> map to 1=Senin .. 7=Minggu
  const wibTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const utcDay = wibTime.getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}
