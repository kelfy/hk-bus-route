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

export const versionPattern = /^v1:live:\d{4}-\d{2}-\d{2}:mtrbus2$/;
export const shaPattern = /^[a-f0-9]{64}$/;
const offsetTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
export function parseManifest(raw: string): CatalogueManifest | null {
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
