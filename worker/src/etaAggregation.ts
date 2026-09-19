import { z } from 'zod';
import { staticSnapshotSchema, type StaticSnapshot } from '../../src/data/cache/staticSnapshot';
import { AdapterError } from '../../src/data/adapters/parseContext';
import { HttpError } from '../../src/data/http';
import { createEtaRepository, type GroupFailure } from '../../src/data/repositories/etaRepository';
import type { Operator } from '../../src/domain/models';
import type { CatalogueBucket, CatalogueManifest } from './catalogue';

const busOperator = z.enum(['KMB', 'CTB', 'MTRBUS']);
const failureCode = z.enum(['UPSTREAM_TIMEOUT', 'UPSTREAM_UNAVAILABLE', 'INVALID_UPSTREAM', 'INCOMPLETE_CATALOGUE']);
const localised = z.object({ tc: z.string(), sc: z.string(), en: z.string() });
const timestamp = z.string().datetime({ offset: true });
const eta = z.object({
  operator: z.enum(['KMB', 'LWB', 'CTB', 'MTRBUS']), routeCode: z.string().min(1), destination: localised,
  stopId: z.string().min(1), routeId: z.string().min(1), serviceType: z.number().int().positive().optional(),
  stopSequence: z.number().int().positive().optional(), arrivalSequence: z.number().int().positive(),
  arrivalAt: timestamp.nullable(), reportedMinutes: z.number().finite().nullable(), observedAt: timestamp,
  remark: localised.nullable(), dataTimestamp: timestamp.nullable(), direction: z.string().optional(),
});
const service = z.object({ stopId: z.string().min(1), routeId: z.string().min(1), stopSequence: z.number().int().positive(), name: localised, state: z.enum(['available', 'empty', 'disabled']), description: localised.nullable() });
export const etaResponseSchema = z.object({
  schemaVersion: z.literal(1), operator: busOperator, stopId: z.string().min(1), observedAt: timestamp,
  etas: z.array(eta), services: z.array(service), failures: z.array(z.object({ routeId: z.string().min(1), stopSequence: z.number().int().positive(), code: failureCode })),
}).strict();
export type EtaResponse = z.infer<typeof etaResponseSchema>;

const cachedSchema = z.object({ cachedAt: z.number().int().nonnegative(), value: etaResponseSchema }).strict();
export interface EtaCacheStore { match(request: Request): Promise<Response | undefined>; put(request: Request, response: Response): Promise<void> }
export interface EtaDependencies {
  snapshot: StaticSnapshot;
  fetcher?: typeof fetch;
  cache?: EtaCacheStore;
  now?: () => number;
}
export class EtaAggregationError extends Error {
  constructor(readonly code: 'INVALID_REQUEST' | 'SOURCE_UNAVAILABLE' | 'UPSTREAM_UNAVAILABLE' | 'CATALOGUE_UNAVAILABLE', readonly status: number) {
    super(code); this.name = 'EtaAggregationError';
  }
}

function cacheRequest(operator: string, stopId: string): Request {
  return new Request(`https://eta-cache.internal/v1/${operator}/${encodeURIComponent(stopId)}`);
}
function failureCodeFor(failure: GroupFailure): z.infer<typeof failureCode> {
  const error = failure.error;
  if (error instanceof HttpError) {
    if (error.code === 'TIMEOUT') return 'UPSTREAM_TIMEOUT';
    if (error.code === 'INVALID_PAYLOAD') return 'INVALID_UPSTREAM';
    return 'UPSTREAM_UNAVAILABLE';
  }
  if (error instanceof AdapterError) return error.code === 'INCOMPLETE_STATIC_DATA' ? 'INCOMPLETE_CATALOGUE' : 'INVALID_UPSTREAM';
  return 'UPSTREAM_UNAVAILABLE';
}
function publicResponse(value: EtaResponse, state: 'HIT' | 'MISS' | 'STALE'): Response {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=10, stale-if-error=120', 'X-ETA-Cache': state });
  if (state === 'STALE') headers.set('Warning', '110 - "Response is stale"');
  return new Response(JSON.stringify(value), { headers });
}
async function readCache(cache: EtaCacheStore | undefined, key: Request) {
  if (!cache) return null;
  try { const response = await cache.match(key); if (!response) return null; const raw: unknown = await response.json(); return cachedSchema.parse(raw); }
  catch { return null; }
}

/** Aggregates only the bus operators present in the validated v1 static snapshot. */
export async function aggregateEta(operatorInput: string, stopId: string, dependencies: EtaDependencies): Promise<Response> {
  const parsedOperator = busOperator.safeParse(operatorInput);
  if (!parsedOperator.success) throw new EtaAggregationError('SOURCE_UNAVAILABLE', 503);
  if (!/^[A-Za-z0-9._-]{1,128}$/.test(stopId)) throw new EtaAggregationError('INVALID_REQUEST', 400);
  const operator = parsedOperator.data; const now = (dependencies.now ?? Date.now)(); const key = cacheRequest(operator, stopId);
  const cached = await readCache(dependencies.cache, key); const age = cached ? now - cached.cachedAt : Number.POSITIVE_INFINITY;
  if (cached && age >= 0 && age < 10_000) return publicResponse(cached.value, 'HIT');
  try {
    const repository = createEtaRepository({ mode: 'live', routes: dependencies.snapshot.routes, routeStops: dependencies.snapshot.routeStops });
    const result = await repository.fetchEtaForStop(operator as Operator, stopId, { fetcher: dependencies.fetcher, now: () => now });
    const observedAt = result.etas.map(item => item.observedAt).sort().at(-1) ?? new Date(now).toISOString();
    const value = etaResponseSchema.parse({ schemaVersion: 1, operator, stopId, observedAt, etas: result.etas, services: result.services, failures: result.failures.map(item => ({ routeId: item.routeId, stopSequence: item.stopSequence, code: failureCodeFor(item) })) });
    if (dependencies.cache) {
      const stored = new Response(JSON.stringify({ cachedAt: now, value }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=130' } });
      try { await dependencies.cache.put(key, stored); } catch { /* A cache outage must not hide a valid live response. */ }
    }
    return publicResponse(value, 'MISS');
  } catch (error) {
    if (cached && age >= 0 && age < 130_000) return publicResponse(cached.value, 'STALE');
    if (error instanceof AdapterError && error.code === 'INCOMPLETE_STATIC_DATA') throw new EtaAggregationError('CATALOGUE_UNAVAILABLE', 503);
    throw new EtaAggregationError('UPSTREAM_UNAVAILABLE', 502);
  }
}

let memo: { bucket: CatalogueBucket; version: string; snapshot: StaticSnapshot } | undefined;
export async function loadActiveSnapshot(bucket: CatalogueBucket | undefined, manifest: CatalogueManifest): Promise<StaticSnapshot> {
  if (!bucket) throw new EtaAggregationError('CATALOGUE_UNAVAILABLE', 503);
  if (memo?.bucket === bucket && memo.version === manifest.version) return memo.snapshot;
  try {
    const object = await bucket.get(`catalogue/snapshots/${manifest.version}.json`);
    if (!object || object.size !== manifest.bytes || object.customMetadata?.version !== manifest.version || object.customMetadata.sha256 !== manifest.sha256) throw new Error('missing');
    const raw: unknown = JSON.parse(await object.text()); const snapshot = staticSnapshotSchema.parse(raw);
    if (snapshot.metadata.version !== manifest.version) throw new Error('identity');
    memo = { bucket, version: manifest.version, snapshot }; return snapshot;
  } catch { throw new EtaAggregationError('CATALOGUE_UNAVAILABLE', 503); }
}
