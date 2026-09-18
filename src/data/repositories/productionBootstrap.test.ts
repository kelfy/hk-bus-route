import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { z } from 'zod';
import bootstrapRaw from '../../../assets/data/bus-bootstrap.json';
import { staticSnapshotSchema, SqlStaticSnapshot } from '../cache/staticSnapshot';
import manifestRaw from '../../../assets/data/bus-bootstrap.manifest.json';
import { productionBootstrap } from './staticCatalogue';
import { includeMtrBus } from './mtrBusCatalogue';
import { loadCatalogue } from './loadCatalogue';
import { sqliteConnection } from '../cache/__tests__/staticHelpers';
const manifest = z.object({ version: z.string(), counts: z.object({ routes: z.number(), stops: z.number(), routeStops: z.number(), emptyRoutes: z.number() }), requests: z.array(z.object({ url: z.string().url(), status: z.number(), captured_at: z.string().datetime({ offset: true }), generated_at: z.string().datetime({ offset: true }).nullable() })) }).parse(manifestRaw);
it('ships a complete captured bus bootstrap with request provenance for every variant and CTB station', () => {
  const data = staticSnapshotSchema.parse(bootstrapRaw); const urls = new Set(manifest.requests.filter(request => request.status === 200).map(request => request.url));
  expect(data.metadata.coverage).toBe('production'); expect(data.metadata.version).toBe(manifest.version);
  expect({ routes: data.routes.length, stops: data.stops.length, routeStops: data.routeStops.length, emptyRoutes: data.metadata.emptyRouteIds.length }).toEqual(manifest.counts);
  expect(urls.has('https://data.etabus.gov.hk/v1/transport/kmb/route/')).toBe(true);
  expect(urls.has('https://data.etabus.gov.hk/v1/transport/kmb/stop')).toBe(true);
  expect(urls.has('https://rt.data.gov.hk/v2/transport/citybus/route/CTB')).toBe(true);
  for (const route of data.routes) {
    const direction = route.direction === 'O' ? 'outbound' : 'inbound';
    if (route.operator === 'MTRBUS') { expect(urls.has('https://opendata.mtr.com.hk/data/mtr_bus_routes.csv')).toBe(true); expect(urls.has('https://opendata.mtr.com.hk/data/mtr_bus_stops.csv')).toBe(true); continue; }
    const url = route.operator === 'KMB' ? `https://data.etabus.gov.hk/v1/transport/kmb/route-stop/${route.code}/${direction}/${route.serviceType}` : `https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/${route.code}/${direction}`;
    expect(urls.has(url), route.id).toBe(true);
  }
  for (const stop of data.stops.filter(stop => stop.operator === 'CTB')) expect(urls.has(`https://rt.data.gov.hk/v2/transport/citybus/stop/${stop.id.slice(4)}`), stop.id).toBe(true);
});
it('seeds and reloads the complete production catalogue in actual SQLite without network', async () => {
  const expected = includeMtrBus(productionBootstrap); const db = new DatabaseSync(':memory:'); const storage = new SqlStaticSnapshot(sqliteConnection(db));
  try { await storage.initialise(); await loadCatalogue('live', storage); const restored = await new SqlStaticSnapshot(sqliteConnection(db)).load(); expect(restored?.metadata).toEqual(expected.metadata); expect(restored?.routes).toHaveLength(expected.routes.length); expect(restored?.stops).toHaveLength(expected.stops.length); expect(restored?.routeStops).toHaveLength(expected.routeStops.length); const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id); const byOccurrence = (a: { routeId: string; sequence: number }, b: { routeId: string; sequence: number }) => a.routeId.localeCompare(b.routeId) || a.sequence - b.sequence; expect(restored?.routes.slice().sort(byId)).toEqual(expected.routes.slice().sort(byId)); expect(restored?.stops.slice().sort(byId)).toEqual(expected.stops.slice().sort(byId)); expect(restored?.routeStops.slice().sort(byOccurrence)).toEqual(expected.routeStops.slice().sort(byOccurrence)); }
  finally { db.close(); }
});
