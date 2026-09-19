import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { productionBootstrap } from '../../data/repositories/staticCatalogue';
import { proxyCatalogueRefresh } from './proxyCatalogueRefresh';

const snapshot = productionBootstrap!; const raw = JSON.stringify(snapshot); const sha256 = createHash('sha256').update(raw).digest('hex');
const manifest = { schemaVersion: 1, version: snapshot.metadata.version, capturedAt: snapshot.metadata.capturedAt, mtrBusCapturedAt: snapshot.metadata.mtrBusCapturedAt, path: `/v1/catalogue/snapshots/${encodeURIComponent(snapshot.metadata.version)}.json`, sha256, bytes: new TextEncoder().encode(raw).byteLength };
const hasher = async (value: string) => createHash('sha256').update(value).digest('hex');
it('skips current proxy snapshots and atomically replaces only verified newer data', async () => {
  let current = snapshot; const replace = vi.fn(async value => { current = value; }); const success = vi.fn(); const error = vi.fn(); const busy = vi.fn();
  const sameFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify(manifest), { headers: { ETag: '"manifest-1"' } })).mockResolvedValueOnce(new Response(null, { status: 304, headers: { ETag: '"manifest-1"' } })); const same = proxyCatalogueRefresh({ baseUrl: 'https://transit.example/', target: { metadata: async () => snapshot.metadata, load: async () => current, replace }, foreground: () => true, online: () => true, fetchOptions: { fetcher: sameFetch, hasher }, onSuccess: success, onError: error, onBusy: busy });
  await same.check(); await same.check(true); expect(sameFetch).toHaveBeenCalledTimes(2); expect(sameFetch.mock.calls[1][1]?.headers).toMatchObject({ 'If-None-Match': '"manifest-1"' }); expect(replace).not.toHaveBeenCalled(); expect(error).not.toHaveBeenCalled(); same.dispose();
  const old = { ...snapshot.metadata, version: 'v1:live:2000-01-01:mtrbus2' }; const fetcher = vi.fn<typeof fetch>(async url => new Response(String(url).endsWith('/manifest') ? JSON.stringify(manifest) : raw));
  const update = proxyCatalogueRefresh({ baseUrl: 'https://transit.example/', target: { metadata: async () => old, load: async () => current, replace }, foreground: () => true, online: () => true, fetchOptions: { fetcher, hasher }, onSuccess: success, onError: error, onBusy: busy });
  await update.check(); expect(replace).toHaveBeenCalledWith(snapshot); expect(success).toHaveBeenCalledWith(snapshot); update.dispose();
});
