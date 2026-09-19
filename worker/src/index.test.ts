import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type WorkerEnv } from './index';

const env: WorkerEnv = { ALLOWED_ORIGINS: 'https://app.example.test,http://localhost:8099', VERSION: { id: 'preview-123', tag: '', timestamp: '' } };

afterEach(() => vi.restoreAllMocks());

describe('Worker request shell', () => {
  it('serves a versioned health response with fixed security headers', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const response = await worker.fetch(new Request('https://worker.example.test/v1/health'), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', schemaVersion: 1, revision: 'preview-123', catalogue: null });
    expect(response.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('X-Request-Id')).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('allows only configured browser origins and handles preflight without credentials', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const allowed = await worker.fetch(new Request('https://worker.example.test/v1/health', { method: 'OPTIONS', headers: { Origin: 'https://app.example.test' } }), env);
    expect(allowed.status).toBe(204); expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe('https://app.example.test'); expect(allowed.headers.get('Access-Control-Allow-Credentials')).toBeNull();
    const blocked = await worker.fetch(new Request('https://worker.example.test/v1/health', { headers: { Origin: 'https://attacker.example' } }), env);
    expect(blocked.status).toBe(403); expect(blocked.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('uses generic errors and operational logs that never contain paths, stop IDs or queries', async () => {
    const logged: string[] = []; vi.spyOn(console, 'log').mockImplementation(value => logged.push(String(value)));
    const secret = 'SECRET-STOP-ID'; const response = await worker.fetch(new Request(`https://worker.example.test/v1/eta/KMB/${secret}?search=PRIVATE`), env);
    expect(response.status).toBe(404); expect(await response.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'Resource not found' } });
    expect(logged.join(' ')).not.toContain(secret); expect(logged.join(' ')).not.toContain('PRIVATE');
    expect(JSON.parse(logged[0])).toEqual(expect.objectContaining({ op: 'unknown', status: 404, latencyMs: expect.any(Number) }));
  });

  it('rejects unsupported methods and advertises the permitted methods', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const response = await worker.fetch(new Request('https://worker.example.test/v1/health', { method: 'POST' }), env);
    expect(response.status).toBe(405); expect(response.headers.get('Allow')).toBe('GET, OPTIONS');
  });
});
