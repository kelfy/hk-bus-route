import { z } from 'zod';
import { requestConditionalJson, requestText, type HttpOptions } from '../http';
import { staticSnapshotSchema, type StaticSnapshot } from '../cache/staticSnapshot';
import { AdapterError } from './parseContext';

const version = z.string().regex(/^v1:live:\d{4}-\d{2}-\d{2}:mtrbus2$/);
export const proxyManifestSchema = z.object({
  schemaVersion: z.literal(1), version, capturedAt: z.string().datetime({ offset: true }), mtrBusCapturedAt: z.string().datetime({ offset: true }).optional(),
  path: z.string().regex(/^\/v1\/catalogue\/snapshots\/[^/]+\.json$/), sha256: z.string().regex(/^[a-f0-9]{64}$/), bytes: z.number().int().positive(),
}).strict().superRefine((manifest, context) => {
  if (manifest.path !== `/v1/catalogue/snapshots/${encodeURIComponent(manifest.version)}.json`) context.addIssue({ code: 'custom', message: 'Snapshot path/version mismatch' });
});
export type ProxyManifest = z.infer<typeof proxyManifestSchema>;
export type ProxyHasher = (text: string) => Promise<string>;
export interface ProxyCatalogueOptions extends HttpOptions { hasher?: ProxyHasher; currentVersion?: string; manifestEtag?: string }
export interface ProxyCatalogueUpdate { snapshot: StaticSnapshot | null; manifestEtag?: string }

export function proxyOrigin(baseUrl: string): URL {
  const url = new URL(baseUrl); const local = (url.hostname === 'localhost' || url.hostname === '127.0.0.1') && url.protocol === 'http:';
  if ((!local && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new AdapterError('INVALID_PAYLOAD', 'Invalid proxy origin');
  return url;
}
async function expoSha256(text: string): Promise<string> {
  const Crypto = await import('expo-crypto'); return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text, { encoding: Crypto.CryptoEncoding.HEX });
}
function invalid(message: string): never { throw new AdapterError('INVALID_PAYLOAD', message); }

/** Downloads an immutable Worker snapshot and proves bytes, digest, identity and the complete app schema. */
export async function fetchProxyCatalogueUpdate(baseUrl: string, options: ProxyCatalogueOptions = {}): Promise<ProxyCatalogueUpdate> {
  const origin = proxyOrigin(baseUrl); const response = await requestConditionalJson(new URL('/v1/catalogue/manifest', origin).toString(), proxyManifestSchema, options.manifestEtag, options);
  if (response.notModified) return { snapshot: null, manifestEtag: response.etag };
  const manifest = response.data;
  if (!manifest) return invalid('Proxy manifest response is empty');
  if (manifest.version === options.currentVersion) return { snapshot: null, manifestEtag: response.etag };
  const raw = await requestText(new URL(manifest.path, origin).toString(), options); const bytes = new TextEncoder().encode(raw).byteLength;
  if (bytes !== manifest.bytes) return invalid('Proxy snapshot size mismatch');
  if (await (options.hasher ?? expoSha256)(raw) !== manifest.sha256) return invalid('Proxy snapshot digest mismatch');
  let decoded: unknown; try { decoded = JSON.parse(raw); } catch { return invalid('Proxy snapshot is not JSON'); }
  const parsed = staticSnapshotSchema.safeParse(decoded); if (!parsed.success) return invalid('Proxy snapshot failed validation');
  const snapshot = parsed.data;
  if (snapshot.metadata.version !== manifest.version || snapshot.metadata.capturedAt !== manifest.capturedAt || snapshot.metadata.mtrBusCapturedAt !== manifest.mtrBusCapturedAt) return invalid('Proxy snapshot identity mismatch');
  return { snapshot, manifestEtag: response.etag };
}
export async function fetchProxyCatalogue(baseUrl: string, options: ProxyCatalogueOptions = {}): Promise<StaticSnapshot> {
  const { snapshot } = await fetchProxyCatalogueUpdate(baseUrl, options); if (!snapshot) return invalid('Proxy catalogue is already current'); return snapshot;
}
