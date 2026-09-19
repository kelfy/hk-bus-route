import { afterEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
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
it('keeps arrivals available throughout a background refresh and replaces them only when it completes', async () => {
  const client = new QueryClient(); const previous = await fixtureEtaRepository.fetchEtaForStop('KMB', 'A3ADFCDF8487ADB9');
  const options = etaQueryOptions('KMB', 'A3ADFCDF8487ADB9', 'live'); client.setQueryData(options.queryKey, previous);
  let complete!: (result: EtaRepositoryResult) => void;
  const response = new Promise<EtaRepositoryResult>(resolve => { complete = resolve; });
  const observer = new QueryObserver(client, { ...options, enabled: false, queryFn: () => response });
  const unsubscribe = observer.subscribe(() => {});
  try {
    const refresh = observer.refetch();
    expect(observer.getCurrentResult()).toMatchObject({ data: previous, isFetching: true, isPending: false });
    const next = { ...previous, etas: previous.etas.slice(1) }; complete(next); await refresh;
    expect(observer.getCurrentResult()).toMatchObject({ data: next, isFetching: false, isPending: false });
  } finally { unsubscribe(); client.clear(); }
});
it('retains only failed occurrence estimates during a partial Citybus update, preserving their timestamps', async () => {
  const previous = await fixtureEtaRepository.fetchEtaForStop('CTB', '001027');
  const next: EtaRepositoryResult = { ...previous, mode: 'live', etas: previous.etas.filter(eta => eta.direction === 'O'), failures: [{ routeId: 'ctb:1:I', stopSequence: 18, error: new Error('derived failure') }] };
  const merged = mergePartialResult(next, previous); expect(merged.etas).toHaveLength(6); expect(merged.etas.filter(eta => eta.direction === 'I')).toEqual(previous.etas.filter(eta => eta.direction === 'I'));
  expect(mergePartialResult({ ...next, failures: [] }, previous).etas).toHaveLength(3);
});
it('uses the active catalogue for Citybus occurrence fan-out rather than the development index', async () => {
  const { developmentSnapshot } = await import('../../data/cache/__tests__/staticHelpers'); const catalogue = developmentSnapshot(); const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 404 })); vi.stubGlobal('fetch', fetcher);
  const airport = catalogue.stops.find(stop => stop.operator === 'CTB' && catalogue.routeStops.some(join => join.stopId === stop.id && join.routeId === 'ctb:A11:I'))!;
  const client = new QueryClient(); const options = etaQueryOptions('CTB', airport.id, 'live', undefined, catalogue);
  await expect(client.fetchQuery(options)).rejects.toBeInstanceOf(GroupServiceError); expect(fetcher).toHaveBeenCalled(); expect(fetcher.mock.calls.every(([url]) => String(url).endsWith('/A11'))).toBe(true); client.clear();
});
it('uses only the configured proxy in proxy mode and never falls back to an operator endpoint', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 404 })); vi.stubGlobal('fetch', fetcher);
  const client = new QueryClient(); const options = etaQueryOptions('KMB', 'A3ADFCDF8487ADB9', 'live', undefined, undefined, 'https://transit.example/');
  await expect(client.fetchQuery(options)).rejects.toMatchObject({ code: 'HTTP', status: 404 });
  expect(fetcher).toHaveBeenCalledOnce(); expect(fetcher.mock.calls[0][0]).toBe('https://transit.example/v1/eta/KMB/A3ADFCDF8487ADB9'); client.clear();
});
