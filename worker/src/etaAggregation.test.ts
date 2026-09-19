import { describe, expect, it, vi } from 'vitest';
import type { StaticSnapshot } from '../../src/data/cache/staticSnapshot';
import { aggregateEta, type EtaCacheStore } from './etaAggregation';

const text = { tc: '目的地', sc: '目的地', en: 'Destination' };
function snapshot(routes: StaticSnapshot['routes'] = [], routeStops: StaticSnapshot['routeStops'] = []): StaticSnapshot {
  return { metadata: { version: 'test', schemaVersion: 1, coverage: 'development', capturedAt: '2026-09-19T05:00:00+08:00', emptyRouteIds: [] }, routes, stops: [], routeStops };
}
class MemoryCache implements EtaCacheStore {
  readonly records = new Map<string, Response>();
  async match(request: Request) { return this.records.get(request.url)?.clone(); }
  async put(request: Request, response: Response) { this.records.set(request.url, response.clone()); }
}
const kmbPayload = { type: 'ETA', version: '1.0', generated_timestamp: '2026-09-19T13:00:01+08:00', data: [{ co: 'KMB', route: '1A', dir: 'O', service_type: 1, seq: 3, dest_tc: '尖沙咀碼頭', dest_sc: '尖沙咀码头', dest_en: 'Star Ferry', eta_seq: 1, eta: '2026-09-19T13:08:00+08:00', rmk_tc: '', rmk_sc: '', rmk_en: '', data_timestamp: '2026-09-19T13:00:00+08:00' }] };

describe('Worker ETA aggregation', () => {
  it('preserves canonical observations and uses only the public operator/stop cache key for ten seconds', async () => {
    const cache = new MemoryCache(); let now = Date.parse('2026-09-19T05:00:02Z');
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(kmbPayload)));
    const first = await aggregateEta('KMB', 'STOP_1', { snapshot: snapshot(), fetcher, cache, now: () => now });
    expect(first.headers.get('X-ETA-Cache')).toBe('MISS');
    expect(await first.json()).toEqual(expect.objectContaining({ operator: 'KMB', stopId: 'STOP_1', observedAt: '2026-09-19T13:00:01.000+08:00', etas: [expect.objectContaining({ arrivalAt: '2026-09-19T13:08:00.000+08:00', dataTimestamp: '2026-09-19T13:00:00.000+08:00' })] }));
    now += 9_999; const second = await aggregateEta('KMB', 'STOP_1', { snapshot: snapshot(), fetcher, cache, now: () => now });
    expect(second.headers.get('X-ETA-Cache')).toBe('HIT'); expect(fetcher).toHaveBeenCalledOnce();
    expect([...cache.records.keys()]).toEqual(['https://eta-cache.internal/v1/KMB/STOP_1']);
  });

  it('serves a validated last-good value for up to 120 seconds after a refresh failure', async () => {
    const cache = new MemoryCache(); let now = Date.parse('2026-09-19T05:00:02Z');
    const good = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(kmbPayload)));
    await aggregateEta('KMB', 'STOP_1', { snapshot: snapshot(), fetcher: good, cache, now: () => now });
    now += 11_000; const failed = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 400 }));
    const response = await aggregateEta('KMB', 'STOP_1', { snapshot: snapshot(), fetcher: failed, cache, now: () => now });
    expect(response.headers.get('X-ETA-Cache')).toBe('STALE'); expect(response.headers.get('Warning')).toContain('stale');
    expect((await response.json() as { etas: unknown[] }).etas).toHaveLength(1);
  });

  it('returns a valid live response when the edge cache cannot write', async () => {
    const cache: EtaCacheStore = { match: async () => undefined, put: async () => { throw new Error('derived cache outage'); } };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(kmbPayload)));
    const response = await aggregateEta('KMB', 'STOP_1', { snapshot: snapshot(), fetcher, cache, now: () => Date.parse('2026-09-19T05:00:02Z') });
    expect(response.status).toBe(200); expect(response.headers.get('X-ETA-Cache')).toBe('MISS');
  });

  it('limits Citybus fan-out to three and retains successful route groups after a partial failure', async () => {
    const routes = Array.from({ length: 5 }, (_, index) => ({ id: `ctb:${index + 1}:O`, operator: 'CTB' as const, code: String(index + 1), direction: 'O' as const, origin: text, destination: text }));
    const routeStops = routes.map(route => ({ routeId: route.id, stopId: 'ctb:001027', sequence: 1 }));
    let active = 0; let maximum = 0;
    const fetcher = vi.fn<typeof fetch>(async input => {
      active += 1; maximum = Math.max(maximum, active); await new Promise(resolve => setTimeout(resolve, 5)); active -= 1;
      const route = new URL(String(input)).pathname.split('/').at(-1)!;
      if (route === '3') return new Response('{}', { status: 400 });
      return new Response(JSON.stringify({ type: 'ETA', version: '1.0', generated_timestamp: '2026-09-19T13:00:01+08:00', data: [{ co: 'CTB', route, dir: 'O', seq: 1, stop: '001027', dest_tc: '目的地', dest_sc: '目的地', dest_en: 'Destination', eta: '2026-09-19T13:05:00+08:00', eta_seq: 1, rmk_tc: '', rmk_sc: '', rmk_en: '', data_timestamp: '2026-09-19T13:00:00+08:00' }] }));
    });
    const response = await aggregateEta('CTB', '001027', { snapshot: snapshot(routes, routeStops), fetcher, now: () => Date.parse('2026-09-19T05:00:02Z') });
    const body = await response.json() as { etas: unknown[]; failures: { routeId: string; code: string }[] };
    expect(maximum).toBe(3); expect(fetcher).toHaveBeenCalledTimes(5); expect(body.etas).toHaveLength(4);
    expect(body.failures).toEqual([{ routeId: 'ctb:3:O', stopSequence: 1, code: 'UPSTREAM_UNAVAILABLE' }]);
  });

  it('routes MTR bus through the official POST endpoint and line reference index', async () => {
    const route = { id: 'mtrbus:K12-1:O', operator: 'MTRBUS' as const, code: 'K12', direction: 'O' as const, origin: text, destination: text, referenceId: 'K12-1', providerLineRef: 'K12-U' };
    const fetcher = vi.fn<typeof fetch>(async (_input, init) => {
      expect(init?.method).toBe('POST'); expect(JSON.parse(String(init?.body))).toEqual({ language: 'zh', routeName: 'K12' });
      return new Response(JSON.stringify({ routeName: 'K12', routeStatusTime: '2026/09/19 13:00', status: '1', footerRemarks: null, busStop: [{ busStopId: 'ST1', isSuspended: '0', bus: [{ arrivalTimeInSecond: '300', arrivalTimeText: '5 分鐘', departureTimeInSecond: '0', departureTimeText: '', lineRef: 'K12-U', isScheduled: '0' }] }] }));
    });
    const response = await aggregateEta('MTRBUS', 'ST1', { snapshot: snapshot([route], [{ routeId: route.id, stopId: 'mtrbus:ST1', sequence: 2 }]), fetcher, now: () => Date.parse('2026-09-19T05:00:30Z') });
    const body = await response.json() as { etas: { routeId: string; arrivalAt: string }[] };
    expect(body.etas).toEqual([expect.objectContaining({ routeId: route.id, arrivalAt: '2026-09-19T05:05:30.000Z' })]); expect(fetcher).toHaveBeenCalledOnce();
  });

  it('rejects unsupported sources and identifiers before an upstream request', async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(aggregateEta('MTR', 'ADM', { snapshot: snapshot(), fetcher })).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE', status: 503 });
    await expect(aggregateEta('KMB', '../secret', { snapshot: snapshot(), fetcher })).rejects.toMatchObject({ code: 'INVALID_REQUEST', status: 400 });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
