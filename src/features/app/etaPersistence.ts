import type { QueryClient } from '@tanstack/react-query';
import { cacheRecord, cachedResult, etaCacheKeySchema, type EtaCacheStorage } from '../../data/cache/etaCache';
import type { EtaRepositoryResult } from '../../data/repositories/etaRepository';
/** Hydration precedes queries; success writes are ordered, failure never changes provider timestamps. */
export async function connectEtaPersistence(client: QueryClient, storage: EtaCacheStorage, onError: (failed: boolean) => void, alive: () => boolean = () => true): Promise<() => void> {
  const records = await storage.load(); if (!alive()) return () => {};
  for (const record of records) client.setQueryData(record.key, cachedResult(record), { updatedAt: record.updatedAt });
  let writes = Promise.resolve();
  return client.getQueryCache().subscribe(event => {
    if (event.type !== 'updated' || event.action.type !== 'success' || !etaCacheKeySchema.safeParse(event.query.queryKey).success) return;
    const data = client.getQueryData<EtaRepositoryResult>(event.query.queryKey); if (!data) return;
    const key = event.query.queryKey; const updatedAt = event.query.state.dataUpdatedAt;
    writes = writes.then(async () => { try { await storage.save(cacheRecord(key, data, updatedAt)); if (alive()) onError(false); } catch { if (alive()) onError(true); } });
  });
}
