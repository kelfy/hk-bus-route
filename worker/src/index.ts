import { parseManifest, shaPattern, versionPattern, type CatalogueBucket } from './catalogue';
import { aggregateEta, EtaAggregationError, loadActiveSnapshot, type EtaCacheStore } from './etaAggregation';

export interface WorkerEnv {
  ALLOWED_ORIGINS: string;
  VERSION?: { id: string; tag: string; timestamp: string };
  CATALOGUES?: CatalogueBucket;
  ETA_CACHE?: EtaCacheStore;
  UPSTREAM_FETCH?: typeof fetch;
  NOW?: () => number;
}

interface OperationalLog { op: 'health' | 'preflight' | 'catalogueManifest' | 'catalogueSnapshot' | 'eta' | 'unknown'; status: number; latencyMs: number }

const securityHeaders = {
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
} as const;

function allowedOrigin(request: Request, env: WorkerEnv): string | undefined {
  const origin = request.headers.get('Origin');
  if (!origin) return undefined;
  return env.ALLOWED_ORIGINS.split(',').map(value => value.trim()).filter(Boolean).includes(origin) ? origin : undefined;
}

function responseHeaders(request: Request, env: WorkerEnv, requestId: string): Headers {
  const headers = new Headers({ ...securityHeaders, 'X-Request-Id': requestId });
  const origin = allowedOrigin(request, env);
  if (origin) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'If-None-Match');
    headers.set('Access-Control-Max-Age', '86400');
    headers.set('Vary', 'Origin');
  }
  return headers;
}

function json(request: Request, env: WorkerEnv, requestId: string, value: unknown, status = 200): Response {
  const headers = responseHeaders(request, env, requestId);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(value), { status, headers });
}

function errorResponse(request: Request, env: WorkerEnv, requestId: string, status: number, code: string, message: string): Response {
  return json(request, env, requestId, { error: { code, message } }, status);
}

async function activeManifest(env: WorkerEnv) {
  if (!env.CATALOGUES) return null; const object = await env.CATALOGUES.get('catalogue/manifest.json'); if (!object) return null;
  const manifest = parseManifest(await object.text()); return manifest ? { manifest, object } : null;
}

function notModified(request: Request, env: WorkerEnv, requestId: string, etag: string, cacheControl: string): Response {
  const headers = responseHeaders(request, env, requestId); headers.set('ETag', etag); headers.set('Cache-Control', cacheControl); return new Response(null, { status: 304, headers });
}

function digestHeader(hex: string): string {
  let binary = ''; for (let index = 0; index < hex.length; index += 2) binary += String.fromCharCode(Number.parseInt(hex.slice(index, index + 2), 16));
  return `sha-256=${btoa(binary)}`;
}

async function catalogueManifest(request: Request, env: WorkerEnv, requestId: string): Promise<Response> {
  try {
    const active = await activeManifest(env); if (!active) return errorResponse(request, env, requestId, 503, 'CATALOGUE_UNAVAILABLE', 'Catalogue is unavailable');
    if (request.headers.get('If-None-Match') === active.object.httpEtag) return notModified(request, env, requestId, active.object.httpEtag, 'public, max-age=60');
    const headers = responseHeaders(request, env, requestId); headers.set('Content-Type', 'application/json; charset=utf-8'); headers.set('Cache-Control', 'public, max-age=60'); headers.set('ETag', active.object.httpEtag);
    return new Response(JSON.stringify(active.manifest), { status: 200, headers });
  } catch { return errorResponse(request, env, requestId, 503, 'CATALOGUE_UNAVAILABLE', 'Catalogue is unavailable'); }
}

async function catalogueSnapshot(request: Request, env: WorkerEnv, requestId: string, version: string): Promise<Response> {
  if (!env.CATALOGUES || !versionPattern.test(version)) return errorResponse(request, env, requestId, 404, 'NOT_FOUND', 'Resource not found');
  try {
    const object = await env.CATALOGUES.get(`catalogue/snapshots/${version}.json`); const sha256 = object?.customMetadata?.sha256; const objectVersion = object?.customMetadata?.version;
    if (!object || !sha256 || !shaPattern.test(sha256) || objectVersion !== version) return errorResponse(request, env, requestId, 404, 'NOT_FOUND', 'Resource not found');
    const cacheControl = 'public, max-age=31536000, immutable';
    if (request.headers.get('If-None-Match') === object.httpEtag) return notModified(request, env, requestId, object.httpEtag, cacheControl);
    const headers = responseHeaders(request, env, requestId); headers.set('Content-Type', 'application/json; charset=utf-8'); headers.set('Cache-Control', cacheControl); headers.set('ETag', object.httpEtag); headers.set('Content-Length', String(object.size)); headers.set('Digest', digestHeader(sha256));
    return new Response(object.body, { status: 200, headers });
  } catch { return errorResponse(request, env, requestId, 503, 'CATALOGUE_UNAVAILABLE', 'Catalogue is unavailable'); }
}

function platformEtaCache(env: WorkerEnv): EtaCacheStore | undefined {
  if (env.ETA_CACHE) return env.ETA_CACHE;
  if (typeof caches === 'undefined') return undefined;
  return caches.default;
}

async function etaResponse(request: Request, env: WorkerEnv, requestId: string, operator: string, encodedStopId: string): Promise<Response> {
  try {
    let stopId = ''; try { stopId = decodeURIComponent(encodedStopId); } catch { throw new EtaAggregationError('INVALID_REQUEST', 400); }
    const active = await activeManifest(env); if (!active) throw new EtaAggregationError('CATALOGUE_UNAVAILABLE', 503);
    const snapshot = await loadActiveSnapshot(env.CATALOGUES, active.manifest);
    const response = await aggregateEta(operator, stopId, { snapshot, fetcher: env.UPSTREAM_FETCH, cache: platformEtaCache(env), now: env.NOW });
    const standard = responseHeaders(request, env, requestId); standard.forEach((value, key) => response.headers.set(key, value)); return response;
  } catch (error) {
    if (error instanceof EtaAggregationError) return errorResponse(request, env, requestId, error.status, error.code, error.code === 'INVALID_REQUEST' ? 'Invalid request' : error.code === 'SOURCE_UNAVAILABLE' ? 'Source is unavailable' : error.code === 'CATALOGUE_UNAVAILABLE' ? 'Catalogue is unavailable' : 'ETA source is unavailable');
    return errorResponse(request, env, requestId, 503, 'ETA_UNAVAILABLE', 'ETA is unavailable');
  }
}

function writeLog(log: OperationalLog): void {
  console.log(JSON.stringify(log));
}

async function handleRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const started = performance.now(); const requestId = crypto.randomUUID(); const url = new URL(request.url);
  let op: OperationalLog['op'] = url.pathname === '/v1/health' ? 'health' : 'unknown'; let response: Response;
  const origin = request.headers.get('Origin');
  if (origin && !allowedOrigin(request, env)) response = errorResponse(request, env, requestId, 403, 'ORIGIN_NOT_ALLOWED', 'Origin is not allowed');
  else if (request.method === 'OPTIONS') {
    op = 'preflight'; const headers = responseHeaders(request, env, requestId); response = new Response(null, { status: 204, headers });
  } else if (request.method !== 'GET') {
    response = errorResponse(request, env, requestId, 405, 'METHOD_NOT_ALLOWED', 'Method is not allowed'); response.headers.set('Allow', 'GET, OPTIONS');
  } else if (url.pathname === '/v1/health') {
    try { const active = await activeManifest(env); response = json(request, env, requestId, { status: 'ok', schemaVersion: 1, revision: env.VERSION?.id ?? 'local', catalogue: active ? { version: active.manifest.version, capturedAt: active.manifest.capturedAt } : null }); }
    catch { response = errorResponse(request, env, requestId, 503, 'BACKEND_UNAVAILABLE', 'Backend is unavailable'); }
  } else if (url.pathname === '/v1/catalogue/manifest') {
    op = 'catalogueManifest'; response = await catalogueManifest(request, env, requestId);
  } else if (url.pathname.startsWith('/v1/catalogue/snapshots/') && url.pathname.endsWith('.json')) {
    op = 'catalogueSnapshot'; const encoded = url.pathname.slice('/v1/catalogue/snapshots/'.length, -'.json'.length); let version = '';
    try { version = decodeURIComponent(encoded); } catch { /* Invalid encoded paths stay unavailable. */ }
    response = await catalogueSnapshot(request, env, requestId, version);
  } else if (url.pathname.startsWith('/v1/eta/')) {
    op = 'eta'; const parts = url.pathname.slice('/v1/eta/'.length).split('/');
    response = parts.length === 2 && parts.every(Boolean) ? await etaResponse(request, env, requestId, parts[0], parts[1]) : errorResponse(request, env, requestId, 400, 'INVALID_REQUEST', 'Invalid request');
  } else response = errorResponse(request, env, requestId, 404, 'NOT_FOUND', 'Resource not found');
  writeLog({ op, status: response.status, latencyMs: Math.max(0, Math.round(performance.now() - started)) });
  return response;
}

export default { fetch: handleRequest } satisfies ExportedHandler<Env>;
