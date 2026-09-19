import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type WorkerEnv } from './index';
import type { CatalogueManifest, CatalogueObjectBody } from './catalogue';

const env: WorkerEnv = { ALLOWED_ORIGINS: 'https://app.example.test,http://localhost:8099', VERSION: { id: 'preview-123', tag: '', timestamp: '' } };
const version = 'v1:live:2026-09-19:mtrbus2'; const sha256 = 'ab'.repeat(32); const snapshot = JSON.stringify({ metadata: { version } });
const manifest: CatalogueManifest = { schemaVersion: 1, version, capturedAt: '2026-09-19T05:12:34+08:00', mtrBusCapturedAt: '2026-09-19T05:11:02+08:00', path: `/v1/catalogue/snapshots/${encodeURIComponent(version)}.json`, sha256, bytes: new TextEncoder().encode(snapshot).byteLength };
function object(text: string, etag: string, customMetadata?: Record<string, string>): CatalogueObjectBody {
  const bytes = new TextEncoder().encode(text); return { body: new Response(bytes).body!, size: bytes.byteLength, httpEtag: etag, customMetadata, text: async () => text };
}
function catalogueEnv(overrides: Record<string, string> = {}): WorkerEnv {
  const records = new Map<string, { text: string; etag: string; metadata?: Record<string, string> }>([
    ['catalogue/manifest.json', { text: JSON.stringify({ ...manifest, ...overrides }), etag: '"manifest-etag"' }],
    [`catalogue/snapshots/${version}.json`, { text: snapshot, etag: '"snapshot-etag"', metadata: { version, sha256 } }],
  ]);
  return { ...env, CATALOGUES: { get: async key => { const value = records.get(key); return value ? object(value.text, value.etag, value.metadata) : null; } } };
}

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

  it('exposes the active validated manifest and honours conditional requests', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {}); const active = catalogueEnv();
    const health = await worker.fetch(new Request('https://worker.example.test/v1/health'), active);
    expect((await health.json() as { catalogue: unknown }).catalogue).toEqual({ version, capturedAt: manifest.capturedAt });
    const response = await worker.fetch(new Request('https://worker.example.test/v1/catalogue/manifest'), active);
    expect(response.status).toBe(200); expect(await response.json()).toEqual(manifest); expect(response.headers.get('ETag')).toBe('"manifest-etag"');
    const unchanged = await worker.fetch(new Request('https://worker.example.test/v1/catalogue/manifest', { headers: { 'If-None-Match': '"manifest-etag"' } }), active);
    expect(unchanged.status).toBe(304); expect(await unchanged.text()).toBe('');
  });

  it('streams immutable snapshots only when their version and digest metadata match', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {}); const active = catalogueEnv();
    const response = await worker.fetch(new Request(`https://worker.example.test${manifest.path}`), active);
    expect(response.status).toBe(200); expect(await response.text()).toBe(snapshot); expect(response.headers.get('Content-Length')).toBe(String(manifest.bytes));
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable'); expect(response.headers.get('Digest')).toMatch(/^sha-256=/);
    const bad = catalogueEnv(); bad.CATALOGUES = { get: async key => key.endsWith('.json') && key !== 'catalogue/manifest.json' ? object(snapshot, '"bad"', { version, sha256: 'invalid' }) : object(JSON.stringify(manifest), '"manifest"') };
    expect((await worker.fetch(new Request(`https://worker.example.test${manifest.path}`), bad)).status).toBe(404);
  });

  it('does not expose corrupt manifests or arbitrary snapshot keys', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    expect((await worker.fetch(new Request('https://worker.example.test/v1/catalogue/manifest'), catalogueEnv({ sha256: 'wrong' }))).status).toBe(503);
    expect((await worker.fetch(new Request('https://worker.example.test/v1/catalogue/snapshots/..%2Fsecret.json'), catalogueEnv())).status).toBe(404);
    const unavailable: WorkerEnv = { ...env, CATALOGUES: { get: async () => { throw new Error('private storage detail'); } } };
    const response = await worker.fetch(new Request('https://worker.example.test/v1/catalogue/manifest'), unavailable);
    expect(response.status).toBe(503); expect(await response.text()).not.toContain('private storage detail');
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
