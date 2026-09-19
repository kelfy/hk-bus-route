export interface WorkerEnv {
  ALLOWED_ORIGINS: string;
  VERSION?: { id: string; tag: string; timestamp: string };
  CATALOGUES?: CatalogueBucket;
}

export interface CatalogueObjectBody {
  body: ReadableStream;
  size: number;
  httpEtag: string;
  customMetadata?: Record<string, string>;
  text(): Promise<string>;
}
export interface CatalogueBucket { get(key: string): Promise<CatalogueObjectBody | null> }
export interface CatalogueManifest {
  schemaVersion: 1;
  version: string;
  capturedAt: string;
  mtrBusCapturedAt?: string;
  path: string;
  sha256: string;
  bytes: number;
}

interface OperationalLog { op: 'health' | 'preflight' | 'catalogueManifest' | 'catalogueSnapshot' | 'unknown'; status: number; latencyMs: number }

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

const versionPattern = /^v1:live:\d{4}-\d{2}-\d{2}:mtrbus2$/;
const shaPattern = /^[a-f0-9]{64}$/;
const offsetTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
function parseManifest(raw: string): CatalogueManifest | null {
  try {
    const value: unknown = JSON.parse(raw); if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const item = value as Record<string, unknown>; const allowed = new Set(['schemaVersion', 'version', 'capturedAt', 'mtrBusCapturedAt', 'path', 'sha256', 'bytes']);
    if (Object.keys(item).some(key => !allowed.has(key)) || item.schemaVersion !== 1 || typeof item.version !== 'string' || !versionPattern.test(item.version)) return null;
    if (typeof item.capturedAt !== 'string' || !offsetTimestamp.test(item.capturedAt) || typeof item.sha256 !== 'string' || !shaPattern.test(item.sha256)) return null;
    if (typeof item.bytes !== 'number' || !Number.isSafeInteger(item.bytes) || item.bytes <= 0 || item.path !== `/v1/catalogue/snapshots/${encodeURIComponent(item.version)}.json`) return null;
    if (item.mtrBusCapturedAt !== undefined && (typeof item.mtrBusCapturedAt !== 'string' || !offsetTimestamp.test(item.mtrBusCapturedAt))) return null;
    return item as unknown as CatalogueManifest;
  } catch { return null; }
}

async function activeManifest(env: WorkerEnv): Promise<{ manifest: CatalogueManifest; object: CatalogueObjectBody } | null> {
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
  } else response = errorResponse(request, env, requestId, 404, 'NOT_FOUND', 'Resource not found');
  writeLog({ op, status: response.status, latencyMs: Math.max(0, Math.round(performance.now() - started)) });
  return response;
}

export default { fetch: handleRequest } satisfies ExportedHandler<Env>;
