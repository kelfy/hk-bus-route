import { parseManifest, type CatalogueBucket, type CatalogueManifest } from './catalogue';

export interface CataloguePutOptions {
  httpMetadata: { contentType: string; cacheControl: string };
  customMetadata: Record<string, string>;
}
export interface WritableCatalogueBucket extends CatalogueBucket {
  put(key: string, value: string | Uint8Array, options: CataloguePutOptions): Promise<unknown>;
}

interface SnapshotIdentity { metadata: { version: string; capturedAt: string; mtrBusCapturedAt?: string } }
const versionPattern = /^v1:live:\d{4}-\d{2}-\d{2}:mtrbus2$/;
function identity(value: unknown): SnapshotIdentity {
  if (!value || typeof value !== 'object' || !('metadata' in value)) throw new Error('Snapshot metadata is missing');
  const metadata = (value as { metadata?: unknown }).metadata;
  if (!metadata || typeof metadata !== 'object') throw new Error('Snapshot metadata is missing');
  const item = metadata as Record<string, unknown>;
  if (typeof item.version !== 'string' || !versionPattern.test(item.version) || typeof item.capturedAt !== 'string') throw new Error('Snapshot identity is invalid');
  if (item.mtrBusCapturedAt !== undefined && typeof item.mtrBusCapturedAt !== 'string') throw new Error('Snapshot identity is invalid');
  return { metadata: { version: item.version, capturedAt: item.capturedAt, ...(item.mtrBusCapturedAt ? { mtrBusCapturedAt: item.mtrBusCapturedAt as string } : {}) } };
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)); return [...hash].map(value => value.toString(16).padStart(2, '0')).join('');
}

/** Writes an immutable object, verifies it from storage, then moves the small active pointer last. */
export async function publishCatalogue<T>(bucket: WritableCatalogueBucket, candidate: unknown, validate: (value: unknown) => T): Promise<CatalogueManifest> {
  const snapshot = validate(candidate); const { metadata } = identity(snapshot); const text = JSON.stringify(snapshot); const bytes = new TextEncoder().encode(text); const sha256 = await sha256Hex(bytes);
  const key = `catalogue/snapshots/${metadata.version}.json`; const cacheControl = 'public, max-age=31536000, immutable';
  await bucket.put(key, bytes, { httpMetadata: { contentType: 'application/json; charset=utf-8', cacheControl }, customMetadata: { version: metadata.version, sha256 } });
  const saved = await bucket.get(key); if (!saved || saved.size !== bytes.byteLength || saved.customMetadata?.version !== metadata.version || saved.customMetadata.sha256 !== sha256) throw new Error('Stored snapshot metadata verification failed');
  const savedText = await saved.text(); if (savedText !== text || await sha256Hex(new TextEncoder().encode(savedText)) !== sha256) throw new Error('Stored snapshot byte verification failed');
  validate(JSON.parse(savedText));
  const manifest: CatalogueManifest = { schemaVersion: 1, version: metadata.version, capturedAt: metadata.capturedAt, ...(metadata.mtrBusCapturedAt ? { mtrBusCapturedAt: metadata.mtrBusCapturedAt } : {}), path: `/v1/catalogue/snapshots/${encodeURIComponent(metadata.version)}.json`, sha256, bytes: bytes.byteLength };
  const manifestText = JSON.stringify(manifest);
  await bucket.put('catalogue/manifest.json', manifestText, { httpMetadata: { contentType: 'application/json; charset=utf-8', cacheControl: 'public, max-age=60' }, customMetadata: { version: metadata.version, sha256 } });
  const active = await bucket.get('catalogue/manifest.json'); const verified = active ? parseManifest(await active.text()) : null;
  if (!verified || JSON.stringify(verified) !== manifestText) throw new Error('Manifest promotion verification failed');
  return manifest;
}
