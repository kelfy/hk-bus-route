import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import bootstrapRaw from '../../../assets/data/bus-bootstrap.json';
import { staticSnapshotSchema, SqlStaticSnapshot } from '../cache/staticSnapshot';
import raw from '../../../fixtures/mtr_bus_eta_K12.json';
import { productionBootstrap } from './staticCatalogue';
import { includeMtrBus, mtrBusBootstrap } from './mtrBusCatalogue';
import { createEtaRepository } from './etaRepository';
import { loadCatalogue } from './loadCatalogue';
import { importStaticSnapshot, type StaticSource } from './staticImporter';
import { SqlPinRepository } from '../cache/pinRepository';
import { sqliteConnection, developmentSnapshot } from '../cache/__tests__/staticHelpers';
import { cacheRecord, cachedResult } from '../cache/etaCache';
import { canonicalRouteStops } from '../../domain/routeMap';
import { createSearchIndex, search } from '../../domain/search';
it('upgrades an old persisted catalogue atomically, preserves ordered pins, and reopens without duplicate promotion', async () => {
  const db = new DatabaseSync(':memory:'); const connection = sqliteConnection(db); const storage = new SqlStaticSnapshot(connection); const pins = new SqlPinRepository(connection);
  try {
    await storage.initialise(); await pins.initialise(); await storage.replace(staticSnapshotSchema.parse(bootstrapRaw)); await pins.save(['ctb:001027', 'mtrbus:K12-U020']);
    const upgraded = await loadCatalogue('live', storage); expect(upgraded.routes.filter(route => route.operator === 'MTRBUS')).toHaveLength(57); expect(upgraded.metadata.capturedAt).toBe(productionBootstrap.metadata.capturedAt);
    expect(await pins.load()).toEqual(['ctb:001027', 'mtrbus:K12-U020']); expect((await loadCatalogue('live', storage)).metadata).toEqual(upgraded.metadata);
    const index = createSearchIndex(upgraded.routes, upgraded.stops); expect(search('k12', index).filter(result => result.kind === 'route')).toHaveLength(2);
    expect(search('tai po market', index).some(result => result.kind === 'stop' && result.stop.operator === 'MTRBUS')).toBe(true);
    const stops = canonicalRouteStops('mtrbus:K12:O', upgraded.routeStops, upgraded.stops); expect(stops[1]).toMatchObject({ sourceId: 'K12-U020', operator: 'MTRBUS', seq: 2 });
  } finally { db.close(); }
});
it('retrieves all indexed occurrences with one route POST and persists the original observations/alerts', async () => {
  const data = includeMtrBus(productionBootstrap); const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(raw)));
  const result = await createEtaRepository({ ...data, mode: 'live' }).fetchEtaForStop('MTRBUS', 'mtrbus:K12-D020', { fetcher });
  expect(result.failures).toEqual([]); expect(result.etas).toHaveLength(5); expect(fetcher).toHaveBeenCalledOnce();
  const record = cacheRecord(['eta', 'live', 'MTRBUS', 'K12-D020'], result, Date.now()); expect(cachedResult(record)).toEqual(result);
  await expect(createEtaRepository({ mode: 'live' }).fetchEtaForStop('MTRBUS', 'mtrbus:K12-D020')).rejects.toMatchObject({ code: 'INCOMPLETE_STATIC_DATA' });
});
it('keeps explicit fixture requests offline and separate from real-time observations', async () => {
  const { fixtureEtaRepository } = await import('./fixtureEtaRepository'); const result = await fixtureEtaRepository.fetchEtaForStop('MTRBUS', 'mtrbus:K12-D020');
  expect(result.mode).toBe('fixtures'); expect(result.etas[0].observedAt).toBe('2026-09-19T06:19:00+08:00');
});
it('includes refreshed MTR bus data in a daily atomic promotion and retains it when the provider fails', async () => {
  const base = developmentSnapshot(); let active = base; const target = { load: async () => active, replace: vi.fn(async snapshot => { active = snapshot; }) };
  const source: StaticSource = {
    routes: async op => base.routes.filter(route => route.operator === (op === 'kmb' ? 'KMB' : 'CTB')), kmbStops: async () => base.stops.filter(stop => stop.operator === 'KMB'), routeStops: async route => base.routeStops.filter(join => join.routeId === route.id), ctbStop: async id => base.stops.find(stop => stop.id === `ctb:${id}`)!, mtrBusCatalogue: async () => mtrBusBootstrap,
  };
  const journal = { load: async () => undefined, save: async () => {} };
  const snapshot = await importStaticSnapshot(source, journal, target, { mode: 'live', now: new Date('2026-09-19T12:00:00+08:00') });
  expect(snapshot.metadata.version).toBe('v1:live:2026-09-19:mtrbus2'); expect(snapshot.routes.some(route => route.operator === 'MTRBUS')).toBe(true);
  source.mtrBusCatalogue = async () => { throw new Error('provider unavailable'); };
  await expect(importStaticSnapshot(source, journal, target, { mode: 'live', now: new Date('2026-09-20T12:00:00+08:00') })).rejects.toThrow('provider unavailable'); expect(active).toBe(snapshot); expect(target.replace).toHaveBeenCalledOnce();
});
it('keeps the embedded raw bootstrap identical to the captured official CSV records', async () => {
  const { csvRecords } = await import('../adapters/csv'); const embedded = JSON.parse(readFileSync(new URL('../../../assets/data/mtr-bus-bootstrap.json', import.meta.url), 'utf8'));
  expect(embedded.routes).toEqual(csvRecords(readFileSync(new URL('../../../fixtures/mtr_bus_routes.csv', import.meta.url), 'utf8'))); expect(embedded.stops).toEqual(csvRecords(readFileSync(new URL('../../../fixtures/mtr_bus_stops.csv', import.meta.url), 'utf8')));
});
