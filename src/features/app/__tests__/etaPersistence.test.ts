import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { fixtureEtaRepository } from '../../../data/repositories/fixtureEtaRepository';
import { cacheRecord, type EtaCacheRecord } from '../../../data/cache/etaCache';
import { connectEtaPersistence } from '../etaPersistence';
const key = ['eta', 'live', 'KMB', 'A3ADFCDF8487ADB9'] as const;
describe('query cache persistence', () => {
  it('hydrates last-good estimates before fetching, preserves them on failure, and saves only success', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); const sample = { ...await fixtureEtaRepository.fetchEtaForStop('KMB', 'kmb:A3ADFCDF8487ADB9'), mode: 'live' as const }; const record = cacheRecord(key, sample, 100); const saved: EtaCacheRecord[] = []; const onError = vi.fn();
    const disconnect = await connectEtaPersistence(client, { load: async () => [record], save: async value => { saved.push(value); } }, onError);
    try {
      expect(client.getQueryState(key)?.dataUpdatedAt).toBe(100); expect(client.getQueryData(key)).toEqual(sample);
      await expect(client.fetchQuery({ queryKey: key, queryFn: async () => { throw new Error('Network'); } })).rejects.toThrow('Network'); expect(client.getQueryData(key)).toEqual(sample); expect(saved).toEqual([]);
      await client.fetchQuery({ queryKey: key, queryFn: async () => sample }); await vi.waitFor(() => expect(saved).toHaveLength(1)); expect(saved[0].result.etas).toEqual(sample.etas);
      client.setQueryData(['unrelated'], {}); expect(saved).toHaveLength(1);
    } finally { disconnect(); client.clear(); }
  });
  it('reports storage failure without making the successful query fail', async () => {
    const client = new QueryClient(); const onError = vi.fn(); const disconnect = await connectEtaPersistence(client, { load: async () => [], save: async () => { throw new Error('Storage quota'); } }, onError);
    try { const sample = { ...await fixtureEtaRepository.fetchEtaForStop('KMB', 'kmb:A3ADFCDF8487ADB9'), mode: 'live' as const }; client.setQueryData(key, sample); await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(true)); expect(client.getQueryData(key)).toEqual(sample); }
    finally { disconnect(); client.clear(); }
  });
});
