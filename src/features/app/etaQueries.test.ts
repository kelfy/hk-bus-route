import { afterEach, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { etaQueryOptions, GroupServiceError, mergePartialResult } from './etaQueries';
import { fixtureEtaRepository } from '../../data/repositories/fixtureEtaRepository';
import type { EtaRepositoryResult } from '../../data/repositories/etaRepository';
afterEach(() => { vi.unstubAllGlobals(); });
it('isolates fixture/live caches and lets the shared transport own retries', () => {
  const live = etaQueryOptions('KMB', 'kmb:A3ADFCDF8487ADB9', 'live'); const sample = etaQueryOptions('KMB', 'A3ADFCDF8487ADB9', 'fixtures');
  expect(live.queryKey).not.toEqual(sample.queryKey); expect(live.staleTime).toBe(30_000); expect(live.retry).toBe(false); expect(live.refetchOnMount).toBe('always'); expect(live.networkMode).toBe('online'); expect(sample.networkMode).toBe('always');
});
it('preserves last-good data on a failed update rather than replacing it with empty arrivals', async () => {
  const client = new QueryClient(); const last = await fixtureEtaRepository.fetchEtaForStop('CTB', '001027');
  const options = etaQueryOptions('CTB', '001027', 'live'); client.setQueryData(options.queryKey, { ...last, mode: 'live' });
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 404 })));
  await expect(client.fetchQuery({ ...options, staleTime: 0 })).rejects.toBeInstanceOf(GroupServiceError);
  expect(client.getQueryData<EtaRepositoryResult>(options.queryKey)?.etas).toEqual(last.etas); client.clear();
});
it('retains only failed occurrence estimates during a partial Citybus update, preserving their timestamps', async () => {
  const previous = await fixtureEtaRepository.fetchEtaForStop('CTB', '001027');
  const next: EtaRepositoryResult = { ...previous, mode: 'live', etas: previous.etas.filter(eta => eta.direction === 'O'), failures: [{ routeId: 'ctb:1:I', stopSequence: 18, error: new Error('derived failure') }] };
  const merged = mergePartialResult(next, previous); expect(merged.etas).toHaveLength(6); expect(merged.etas.filter(eta => eta.direction === 'I')).toEqual(previous.etas.filter(eta => eta.direction === 'I'));
  expect(mergePartialResult({ ...next, failures: [] }, previous).etas).toHaveLength(3);
});
