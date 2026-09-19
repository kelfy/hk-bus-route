export interface WorkerEnv {
  ALLOWED_ORIGINS: string;
  VERSION?: { id: string; tag: string; timestamp: string };
}

interface OperationalLog { op: 'health' | 'preflight' | 'unknown'; status: number; latencyMs: number }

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
    response = json(request, env, requestId, { status: 'ok', schemaVersion: 1, revision: env.VERSION?.id ?? 'local', catalogue: null });
  } else response = errorResponse(request, env, requestId, 404, 'NOT_FOUND', 'Resource not found');
  writeLog({ op, status: response.status, latencyMs: Math.max(0, Math.round(performance.now() - started)) });
  return response;
}

export default { fetch: handleRequest } satisfies ExportedHandler<Env>;
