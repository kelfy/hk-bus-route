import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { productionBootstrap } from '../repositories/staticCatalogue';
import { fetchProxyCatalogue, type ProxyManifest } from './proxyCatalogue';
import { AdapterError } from './parseContext';

const snapshot = productionBootstrap!; const raw = JSON.stringify(snapshot); const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const manifest: ProxyManifest = { schemaVersion: 1, version: snapshot.metadata.version, capturedAt: snapshot.metadata.capturedAt, mtrBusCapturedAt: snapshot.metadata.mtrBusCapturedAt, path: `/v1/catalogue/snapshots/${encodeURIComponent(snapshot.metadata.version)}.json`, sha256: hash(raw), bytes: new TextEncoder().encode(raw).byteLength };
function fetcher(current: ProxyManifest = manifest, body = raw) {
  return vi.fn<typeof fetch>(async url => String(url).endsWith('/manifest') ? new Response(JSON.stringify(current), { headers: { 'Content-Type': 'application/json' } }) : new Response(body, { headers: { 'Content-Type': 'application/json' } }));
}
const hasher = async (value: string) => hash(value);

it('downloads a complete proxy catalogue only after size, digest and schema validation', async () => {
  const request = fetcher(); const result = await fetchProxyCatalogue('https://transit.example/', { fetcher: request, hasher });
  expect(result.metadata.version).toBe(manifest.version); expect(result.routes.length).toBe(snapshot.routes.length); expect(request).toHaveBeenCalledTimes(2);
});

it('rejects size, digest, schema and manifest/snapshot identity mismatches', async () => {
  await expect(fetchProxyCatalogue('https://transit.example/', { fetcher: fetcher({ ...manifest, bytes: manifest.bytes + 1 }), hasher })).rejects.toMatchObject({ code: 'INVALID_PAYLOAD' });
  await expect(fetchProxyCatalogue('https://transit.example/', { fetcher: fetcher({ ...manifest, sha256: '00'.repeat(32) }), hasher })).rejects.toMatchObject({ code: 'INVALID_PAYLOAD' });
  const invalid = JSON.stringify({ metadata: snapshot.metadata }); await expect(fetchProxyCatalogue('https://transit.example/', { fetcher: fetcher({ ...manifest, sha256: hash(invalid), bytes: new TextEncoder().encode(invalid).byteLength }, invalid), hasher })).rejects.toMatchObject({ code: 'INVALID_PAYLOAD' });
  const changed = JSON.stringify({ ...snapshot, metadata: { ...snapshot.metadata, capturedAt: '2026-09-20T00:00:00+08:00' } }); await expect(fetchProxyCatalogue('https://transit.example/', { fetcher: fetcher({ ...manifest, sha256: hash(changed), bytes: new TextEncoder().encode(changed).byteLength }, changed), hasher })).rejects.toMatchObject({ code: 'INVALID_PAYLOAD' });
});

it('accepts HTTPS origins plus local development HTTP and rejects unsafe base URLs before fetch', async () => {
  expect((await fetchProxyCatalogue('http://localhost:8787/', { fetcher: fetcher(), hasher })).metadata.version).toBe(manifest.version);
  const request = fetcher(); await expect(fetchProxyCatalogue('http://transit.example/', { fetcher: request, hasher })).rejects.toBeInstanceOf(AdapterError); expect(request).not.toHaveBeenCalled();
  await expect(fetchProxyCatalogue('https://user:secret@transit.example/', { fetcher: request, hasher })).rejects.toBeInstanceOf(AdapterError);
});
