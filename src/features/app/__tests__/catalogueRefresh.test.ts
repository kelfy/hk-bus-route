import { expect, it, vi } from 'vitest';
import { catalogueRefresh } from '../catalogueRefresh';
import { developmentSnapshot } from '../../../data/cache/__tests__/staticHelpers';
import type { StaticSource } from '../../../data/repositories/staticImporter';
function setup() {
  const snapshot = developmentSnapshot('v1:live:2026-09-18'); let foreground = true; let online = true; let now = new Date('2026-09-18T13:00:00+08:00');
  const source: StaticSource = { routes: vi.fn(async () => { throw new Error('Network failure'); }), kmbStops: vi.fn(), routeStops: vi.fn(), ctbStop: vi.fn() }; const load = vi.fn(async () => snapshot); const metadata = vi.fn(async () => snapshot.metadata);
  const onError = vi.fn(); const onSuccess = vi.fn(); const onBusy = vi.fn(); const refresh = catalogueRefresh({ source, target: { load, metadata, replace: vi.fn() }, journal: { load: async () => undefined, save: vi.fn() }, now: () => now, foreground: () => foreground, online: () => online, onError, onSuccess, onBusy });
  return { refresh, source, load, metadata, onError, onSuccess, onBusy, setForeground: (value: boolean) => { foreground = value; }, setOnline: (value: boolean) => { online = value; }, setNow: (value: Date) => { now = value; } };
}
it('checks only metadata when the daily catalogue version is already present', async () => {
  const test = setup(); await test.refresh.check(); expect(test.metadata).toHaveBeenCalledOnce(); expect(test.load).not.toHaveBeenCalled(); expect(test.source.routes).not.toHaveBeenCalled(); expect(test.onSuccess).not.toHaveBeenCalled(); test.refresh.dispose();
});
it('does not import in background/offline and throttles failure until retry or five minutes', async () => {
  const test = setup(); test.setForeground(false); await test.refresh.check(); test.setForeground(true); test.setOnline(false); await test.refresh.check(); expect(test.metadata).not.toHaveBeenCalled();
  test.setOnline(true); test.setNow(new Date('2026-09-19T13:00:00+08:00')); await test.refresh.check(); expect(test.onError).toHaveBeenCalledOnce(); expect(test.source.routes).toHaveBeenCalledOnce();
  await test.refresh.check(); expect(test.source.routes).toHaveBeenCalledOnce(); await test.refresh.check(true); expect(test.source.routes).toHaveBeenCalledTimes(2);
  test.setNow(new Date('2026-09-19T13:05:00+08:00')); await test.refresh.check(); expect(test.source.routes).toHaveBeenCalledTimes(3); test.refresh.dispose();
});
it('aborts a current import when connectivity is lost and does not report that as service failure', async () => {
  const test = setup(); test.setNow(new Date('2026-09-19T13:00:00+08:00')); let reject: ((error: Error) => void) | undefined; let signal: AbortSignal | undefined;
  test.source.routes = vi.fn<StaticSource['routes']>(async (_, current) => { signal = current; return new Promise<Awaited<ReturnType<StaticSource['routes']>>>((_, fail) => { reject = fail; }); });
  const pending = test.refresh.check(); await vi.waitFor(() => expect(signal).toBeDefined()); test.setOnline(false); await test.refresh.check(); expect(signal!.aborted).toBe(true); reject!(new Error('Aborted')); await pending; expect(test.onError).not.toHaveBeenCalled(); expect(test.onSuccess).not.toHaveBeenCalled(); test.refresh.dispose();
});

it('reports bounded phase progress and publishes only after successful promotion', async () => {
  const snapshot = developmentSnapshot('v1:live:2026-09-18'); const replace = vi.fn(); const onProgress = vi.fn(); const onSuccess = vi.fn(() => { expect(replace).toHaveBeenCalledOnce(); }); const onBusy = vi.fn(); const onError = vi.fn();
  const source: StaticSource = { routes: async op => snapshot.routes.filter(route => route.operator === (op === 'kmb' ? 'KMB' : 'CTB')), kmbStops: async () => snapshot.stops.filter(stop => stop.operator === 'KMB'), routeStops: async route => snapshot.routeStops.filter(join => join.routeId === route.id), ctbStop: async id => snapshot.stops.find(stop => stop.id === `ctb:${id}`)! };
  const refresh = catalogueRefresh({ source, target: { load: async () => snapshot, replace }, journal: { load: async () => undefined, save: vi.fn() }, now: () => new Date('2026-09-19T13:00:00+08:00'), foreground: () => true, online: () => true, onBusy, onError, onSuccess, onProgress });
  await refresh.check(); expect(onError).not.toHaveBeenCalled(); expect(onSuccess).toHaveBeenCalledOnce(); expect(onProgress).toHaveBeenCalledWith({ phase: 'routeStops', completed: snapshot.routes.length, total: snapshot.routes.length }); expect(onProgress).toHaveBeenLastCalledWith({ phase: 'promote', completed: 1, total: 1 }); expect(onBusy.mock.calls).toEqual([[true], [false]]); refresh.dispose();
});
