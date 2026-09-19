import { expect, it } from 'vitest';
import { publishCatalogue, type CataloguePutOptions, type WritableCatalogueBucket } from './cataloguePublication';
import type { CatalogueObjectBody } from './catalogue';

const version = 'v1:live:2026-09-19:mtrbus2';
const candidate = { metadata: { version, capturedAt: '2026-09-19T05:12:34+08:00', mtrBusCapturedAt: '2026-09-19T05:11:02+08:00' }, routes: [{ id: 'route' }] };
function validate(value: unknown) {
  if (!value || typeof value !== 'object' || !Array.isArray((value as typeof candidate).routes) || !(value as typeof candidate).routes.length) throw new Error('Invalid snapshot');
  return value as typeof candidate;
}

class MemoryBucket implements WritableCatalogueBucket {
  records = new Map<string, { bytes: Uint8Array; options: CataloguePutOptions }>(); failManifest = false; corruptSnapshotRead = false;
  async put(key: string, value: string | Uint8Array, options: CataloguePutOptions) {
    if (key === 'catalogue/manifest.json' && this.failManifest) throw new Error('Promotion failed');
    this.records.set(key, { bytes: typeof value === 'string' ? new TextEncoder().encode(value) : value.slice(), options });
  }
  async get(key: string): Promise<CatalogueObjectBody | null> {
    const record = this.records.get(key); if (!record) return null; const bytes = record.bytes.slice();
    if (this.corruptSnapshotRead && key.startsWith('catalogue/snapshots/')) bytes[0] = bytes[0] === 123 ? 91 : 123;
    const text = new TextDecoder().decode(bytes);
    return { body: new Response(bytes).body!, size: bytes.byteLength, httpEtag: `"${key}"`, customMetadata: record.options.customMetadata, text: async () => text };
  }
}

it('writes and verifies an immutable snapshot before promoting its manifest', async () => {
  const bucket = new MemoryBucket(); const manifest = await publishCatalogue(bucket, candidate, validate);
  expect(manifest.version).toBe(version); expect(manifest.sha256).toMatch(/^[a-f0-9]{64}$/); expect(manifest.bytes).toBeGreaterThan(0);
  const snapshot = bucket.records.get(`catalogue/snapshots/${version}.json`)!; expect(snapshot.options.httpMetadata.cacheControl).toContain('immutable'); expect(snapshot.options.customMetadata).toEqual({ version, sha256: manifest.sha256 });
  expect(bucket.records.has('catalogue/manifest.json')).toBe(true);
});

it('leaves the previous manifest active when promotion fails', async () => {
  const bucket = new MemoryBucket(); const previous = JSON.stringify({ previous: true }); bucket.records.set('catalogue/manifest.json', { bytes: new TextEncoder().encode(previous), options: { httpMetadata: { contentType: 'application/json', cacheControl: '' }, customMetadata: {} } }); bucket.failManifest = true;
  await expect(publishCatalogue(bucket, candidate, validate)).rejects.toThrow('Promotion failed');
  expect(new TextDecoder().decode(bucket.records.get('catalogue/manifest.json')!.bytes)).toBe(previous); expect(bucket.records.has(`catalogue/snapshots/${version}.json`)).toBe(true);
});

it('never promotes a corrupt read-back or a candidate rejected by the shared validator', async () => {
  const bucket = new MemoryBucket(); bucket.corruptSnapshotRead = true;
  await expect(publishCatalogue(bucket, candidate, validate)).rejects.toThrow('byte verification'); expect(bucket.records.has('catalogue/manifest.json')).toBe(false);
  const rejected = new MemoryBucket(); await expect(publishCatalogue(rejected, { ...candidate, routes: [] }, validate)).rejects.toThrow('Invalid snapshot'); expect(rejected.records.size).toBe(0);
});
