import { z } from 'zod';
import { timestampMillis } from '../../domain/etaTime';
import type { EtaRepositoryResult } from '../repositories/etaRepository';
import type { SqlConnection } from './pinRepository';
const timestamp = z.string().refine(value => { try { timestampMillis(value); return true; } catch { return false; } }, 'Invalid timestamp');
const text = z.object({ tc: z.string(), sc: z.string(), en: z.string() });
const operator = z.enum(['KMB', 'LWB', 'CTB', 'MTRBUS', 'MTR', 'LRT', 'GMB']);
const qualifiedId = z.string().regex(/^(kmb|ctb|mtrbus|mtr|lrt|gmb):[^:]+$/);
const eta = z.object({
  operator, routeCode: z.string().min(1), destination: text, stopId: qualifiedId, routeId: z.string().min(1),
  serviceType: z.number().int().nonnegative().optional(), region: z.enum(['HKI', 'KLN', 'NT']).optional(), providerRouteId: z.number().int().optional(), routeSequence: z.number().int().optional(),
  stopSequence: z.number().int().positive().optional(), arrivalSequence: z.number().int().positive(), arrivalAt: timestamp.nullable(),
  reportedMinutes: z.number().finite().nullable(), observedAt: timestamp, remark: text.nullable(), dataTimestamp: timestamp.nullable(), platform: z.string().optional(), direction: z.string().optional(),
});
const result = z.object({
  mode: z.enum(['live', 'fixtures']), etas: z.array(eta),
  services: z.array(z.object({ stopId: qualifiedId, routeId: z.string(), stopSequence: z.number().int().positive(), name: text, state: z.enum(['available', 'empty', 'disabled']), description: text.nullable() })),
  failures: z.array(z.object({ routeId: z.string(), stopSequence: z.number().int().positive(), message: z.string() })),
});
export const etaCacheKeySchema = z.tuple([z.literal('eta'), z.enum(['live', 'fixtures']), z.enum(['KMB', 'CTB', 'MTRBUS', 'MTR', 'LRT', 'GMB']), z.string().min(1).refine(value => !value.includes(':'))]);
export type EtaCacheKey = z.infer<typeof etaCacheKeySchema>;
export const etaCacheRecordSchema = z.object({ version: z.literal(1), key: etaCacheKeySchema, updatedAt: z.number().int().nonnegative(), result }).superRefine((record, context) => {
  const [, mode, source, rawStop] = record.key; const stop = `${source.toLowerCase()}:${rawStop}`;
  if (record.result.mode !== mode || record.result.etas.some(item => item.stopId !== stop || (item.operator === 'LWB' ? 'KMB' : item.operator) !== source) || record.result.services.some(item => item.stopId !== stop)) context.addIssue({ code: 'custom', message: 'Cache query identity mismatch' });
});
export type EtaCacheRecord = z.infer<typeof etaCacheRecordSchema>;
export interface EtaCacheStorage { load(): Promise<EtaCacheRecord[]>; save(record: EtaCacheRecord): Promise<void> }
export function cacheRecord(key: unknown, data: EtaRepositoryResult, updatedAt: number): EtaCacheRecord {
  return etaCacheRecordSchema.parse({ version: 1, key, updatedAt, result: { ...data, failures: data.failures.map(failure => ({ routeId: failure.routeId, stopSequence: failure.stopSequence, message: failure.error.message })) } });
}
export function cachedResult(record: EtaCacheRecord): EtaRepositoryResult { return { ...record.result, failures: record.result.failures.map(failure => ({ routeId: failure.routeId, stopSequence: failure.stopSequence, error: new Error(failure.message) })) }; }
/** Raw provider observations only; display countdowns are always recomputed by domain logic. */
export class SqlEtaCache implements EtaCacheStorage {
  constructor(private readonly db: SqlConnection) {}
  async initialise() { await this.db.execAsync('CREATE TABLE IF NOT EXISTS eta_cache (query_key TEXT PRIMARY KEY, updated_at INTEGER NOT NULL, payload TEXT NOT NULL)'); }
  async load(): Promise<EtaCacheRecord[]> {
    const rows = z.array(z.object({ query_key: z.string(), updated_at: z.number().int().nonnegative(), payload: z.string() })).parse(await this.db.getAllAsync('SELECT query_key, updated_at, payload FROM eta_cache ORDER BY updated_at DESC LIMIT 128'));
    return rows.map(row => { const raw: unknown = JSON.parse(row.payload); const parsed = etaCacheRecordSchema.parse(raw); if (JSON.stringify(parsed.key) !== row.query_key || parsed.updatedAt !== row.updated_at) throw new Error('Cache row identity mismatch'); return parsed; });
  }
  async save(record: EtaCacheRecord) {
    const valid = etaCacheRecordSchema.parse(record);
    await this.db.runAsync('INSERT INTO eta_cache (query_key, updated_at, payload) VALUES (?, ?, ?) ON CONFLICT(query_key) DO UPDATE SET updated_at = excluded.updated_at, payload = excluded.payload', JSON.stringify(valid.key), valid.updatedAt, JSON.stringify(valid));
    await this.db.runAsync('DELETE FROM eta_cache WHERE query_key NOT IN (SELECT query_key FROM eta_cache ORDER BY updated_at DESC LIMIT 128)');
  }
}
export class BrowserEtaCache implements EtaCacheStorage {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'>, private readonly key = 'hk-transit:eta:v1') {}
  async load() { const value = this.storage.getItem(this.key); if (value === null) return []; const raw: unknown = JSON.parse(value); return z.array(etaCacheRecordSchema).max(128).parse(raw); }
  async save(record: EtaCacheRecord) { const valid = etaCacheRecordSchema.parse(record); const previous = await this.load(); const key = JSON.stringify(valid.key); const next = [valid, ...previous.filter(item => JSON.stringify(item.key) !== key)].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 128); this.storage.setItem(this.key, JSON.stringify(next)); }
}
