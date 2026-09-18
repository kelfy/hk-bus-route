import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { Route, RouteStop } from '../../domain/models';
import { countdown, groupEtas } from '../../domain/eta';
import { HttpError } from '../http';
import { AdapterError } from '../adapters/parseContext';
import * as gmb from '../adapters/gmb';
import * as mtr from '../adapters/mtr';
import * as lrt from '../adapters/lrt';
import rawKmb from '../../../fixtures/kmb_stop_eta.json';
import rawCtb from '../../../fixtures/ctb_eta.json';
import rawMtr from '../../../fixtures/mtr_schedule_TML_TWW.json';
import rawLrt from '../../../fixtures/mtr_lrt_600.json';
import rawGmb from '../../../fixtures/gmb_stop_eta.json';
import rawOccurrences from '../../../fixtures/gmb_stop_routes_20000010.json';
import { createEtaRepository, etaQueryKey } from './etaRepository';
import { fixtureClock, fixtureEtaRepository } from './fixtureEtaRepository';
const text = { tc: 'derived test', sc: 'derived test', en: 'derived test' };
const route = (code: string): Route => ({ id: `ctb:${code}:O`, operator: 'CTB', code, direction: 'O', origin: text, destination: text });
const index = (code: string, sequence = 1): RouteStop => ({ routeId: `ctb:${code}:O`, stopId: 'ctb:001027', sequence });
const json = (value: unknown) => new Response(JSON.stringify(value));
describe('T0.6 ETA repository and operator fetches, offline', () => {
  it('returns captured KMB arrivals in explicitly labelled fixture mode without network access', async () => {
    const result = await fixtureEtaRepository.fetchEtaForStop('KMB', 'kmb:A3ADFCDF8487ADB9');
    expect(result.mode).toBe('fixtures'); expect(result.etas).toHaveLength(6); expect(result.failures).toEqual([]);
    expect(result.etas.filter(eta => eta.direction === 'O').map(eta => countdown(eta, new Date(fixtureClock)))).toEqual([4, 12, 19]);
    expect(etaQueryKey('LWB', 'A3ADFCDF8487ADB9')).toEqual(etaQueryKey('KMB', 'kmb:A3ADFCDF8487ADB9'));
  });
  it('honours the explicit fixture environment switch; otherwise defaults to live', () => {
    const previous = process.env.EXPO_PUBLIC_USE_FIXTURES;
    try { process.env.EXPO_PUBLIC_USE_FIXTURES = '1'; expect(createEtaRepository().mode).toBe('fixtures'); delete process.env.EXPO_PUBLIC_USE_FIXTURES; expect(createEtaRepository().mode).toBe('live'); }
    finally { if (previous === undefined) delete process.env.EXPO_PUBLIC_USE_FIXTURES; else process.env.EXPO_PUBLIC_USE_FIXTURES = previous; }
  });
  it('uses KMB source for LWB and never silently falls back to fixture data', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(rawKmb));
    const result = await createEtaRepository({ mode: 'live' }).fetchEtaForStop('LWB', 'kmb:A3ADFCDF8487ADB9', { fetcher }); expect(result.etas).toHaveLength(6);
    expect(fetcher.mock.calls[0][0]).toBe('https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/A3ADFCDF8487ADB9');
    const broken = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 404 }));
    await expect(createEtaRepository({ mode: 'live', fixtureLoader: async () => rawKmb }).fetchEtaForStop('KMB', 'x', { fetcher: broken })).rejects.toMatchObject({ code: 'HTTP', status: 404 });
    await expect(fixtureEtaRepository.fetchEtaForStop('KMB', 'unknown')).rejects.toBeInstanceOf(AdapterError);
  });
  it('deduplicates Citybus directions into one route request and filters by indexed occurrence', async () => {
    const result = await fixtureEtaRepository.fetchEtaForStop('CTB', 'ctb:001027'); expect(groupEtas(result.etas, new Date(fixtureClock))).toHaveLength(2);
    const loader = vi.fn(async () => rawCtb);
    const repo = createEtaRepository({ mode: 'fixtures', routes: [route('1'), { ...route('1'), id: 'ctb:1:I', direction: 'I' }], routeStops: [index('1'), { ...index('1', 18), routeId: 'ctb:1:I' }], fixtureLoader: loader });
    expect((await repo.fetchEtaForStop('CTB', '001027')).etas).toHaveLength(6); expect(loader).toHaveBeenCalledTimes(1);
    const onlyOutbound = createEtaRepository({ mode: 'fixtures', routes: [route('1')], routeStops: [index('1')], fixtureLoader: loader });
    expect((await onlyOutbound.fetchEtaForStop('CTB', '001027')).etas.every(eta => eta.direction === 'O' && eta.stopSequence === 1)).toBe(true);
  });
  it('bounds Citybus concurrency to three and retains partial failures per route occurrence', async () => {
    const codes = ['1', '2', '3', '4', '5']; let active = 0, peak = 0;
    const loader = vi.fn(async (_op, _stop, code?: string) => {
      active++; peak = Math.max(active, peak); await Promise.resolve(); await Promise.resolve(); active--;
      if (code === '3') throw new HttpError('HTTP', 'derived provider error', 1, 503);
      return { ...rawCtb, data: rawCtb.data.filter(row => row.dir === 'O').map(row => ({ ...row, route: code })) };
    });
    const repo = createEtaRepository({ mode: 'fixtures', routes: codes.map(route), routeStops: codes.map(code => index(code)), fixtureLoader: loader });
    const result = await repo.fetchEtaForStop('CTB', '001027'); expect(peak).toBe(3); expect(result.etas).toHaveLength(12); expect(result.failures).toHaveLength(1); expect(result.failures[0].routeId).toBe('ctb:3:O'); expect(result.failures[0].error).toBeInstanceOf(HttpError);
  });
  it('requires complete request/static context and propagates cancellation', async () => {
    await expect(createEtaRepository({ mode: 'live' }).fetchEtaForStop('CTB', '001027')).rejects.toMatchObject({ code: 'INCOMPLETE_STATIC_DATA' });
    await expect(fixtureEtaRepository.fetchEtaForStop('KMB', 'ctb:001027')).rejects.toMatchObject({ code: 'REQUEST_MISMATCH' });
    const cancel = new AbortController(); cancel.abort(); await expect(fixtureEtaRepository.fetchEtaForStop('KMB', 'x', { signal: cancel.signal })).rejects.toMatchObject({ code: 'ABORTED' });
  });
  it('fetches rail using exact captured endpoints with supplied static destination context', async () => {
    const names = { TUM: { tc: 'TUM', sc: 'TUM', en: 'TUM' }, WKS: { tc: 'WKS', sc: 'WKS', en: 'WKS' } };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(json(rawMtr)).mockResolvedValueOnce(json(rawLrt));
    expect(await mtr.fetchEtaForStop({ line: 'TML', station: 'TWW', destinationNames: names }, { fetcher })).toHaveLength(8);
    expect(await lrt.fetchEtaForStop({ stopId: '600' }, { fetcher })).toHaveLength(1);
    expect(fetcher.mock.calls[0][0]).toBe('https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=TML&sta=TWW');
    expect(fetcher.mock.calls[1][0]).toBe('https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=600&with_special=1');
  });
  it('fetches GMB through the supplied join index preserving empty statuses', async () => {
    const root = new URL('../../../fixtures/', import.meta.url);
    const routes = readdirSync(root).filter(file => /^gmb_route_\d+\.json$/.test(file)).flatMap(file => { const raw: unknown = JSON.parse(readFileSync(new URL(file, root), 'utf8')); return gmb.parseRoutes(raw); });
    const repo = createEtaRepository({ mode: 'live', routes, gmbOccurrences: gmb.parseOccurrences(rawOccurrences) });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(rawGmb)); const result = await repo.fetchEtaForStop('GMB', '20000010', { fetcher }); expect(result.etas).toHaveLength(7); expect(result.services).toHaveLength(7); expect(fetcher.mock.calls[0][0]).toBe('https://data.etagmb.gov.hk/eta/stop/20000010');
  });
});
