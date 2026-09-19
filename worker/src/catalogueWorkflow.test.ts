import { expect, it, vi } from 'vitest';
import type { Route, RouteStop, Stop } from '../../src/domain/models';
import type { ImportJournal, StaticSource } from '../../src/data/repositories/staticImporter';
import type { CatalogueObjectBody, CatalogueManifest } from './catalogue';
import { type CataloguePutOptions, type WritableCatalogueBucket } from './cataloguePublication';
import { runCatalogueWorkflow } from './catalogueWorkflow';

const name = { tc: '站', sc: '站', en: 'Stop' };
const routes: Route[] = [
  { id: 'kmb:1:O:1', operator: 'KMB', code: '1', direction: 'O', origin: name, destination: name, serviceType: 1 },
  { id: 'ctb:1:O', operator: 'CTB', code: '1', direction: 'O', origin: name, destination: name },
];
const stops: Stop[] = [{ id: 'kmb:K1', operator: 'KMB', name, lat: 22.3, long: 114.1 }, { id: 'ctb:C1', operator: 'CTB', name, lat: 22.31, long: 114.11 }];
const routeStops: RouteStop[] = [{ routeId: routes[0].id, stopId: stops[0].id, sequence: 1 }, { routeId: routes[1].id, stopId: stops[1].id, sequence: 1 }];
const mtrRoute: Route = { id: 'mtrbus:REF:O', operator: 'MTRBUS', code: 'K12', direction: 'O', origin: name, destination: name, referenceId: 'REF', providerLineRef: 'K12-U' };
const mtrStop: Stop = { id: 'mtrbus:M1', operator: 'MTRBUS', name, lat: 22.32, long: 114.12 };

class MemoryBucket implements WritableCatalogueBucket {
  records = new Map<string, { bytes: Uint8Array; options: CataloguePutOptions }>();
  async put(key: string, value: string | Uint8Array, options: CataloguePutOptions) { this.records.set(key, { bytes: typeof value === 'string' ? new TextEncoder().encode(value) : value.slice(), options }); }
  async get(key: string): Promise<CatalogueObjectBody | null> {
    const record = this.records.get(key); if (!record) return null; const bytes = record.bytes.slice(); const text = new TextDecoder().decode(bytes);
    return { body: new Response(bytes).body!, size: bytes.byteLength, httpEtag: `"${key}"`, customMetadata: record.options.customMetadata, text: async () => text };
  }
  seedManifest(manifest: CatalogueManifest) { this.records.set('catalogue/manifest.json', { bytes: new TextEncoder().encode(JSON.stringify(manifest)), options: { httpMetadata: { contentType: 'application/json', cacheControl: '' }, customMetadata: {} } }); }
}
function setup() {
  const checkpoints = new Map<string, unknown>();
  const journal: ImportJournal = { load: async (run, key) => checkpoints.get(`${run}:${key}`), save: async (run, key, value) => { checkpoints.set(`${run}:${key}`, value); }, retainRun: vi.fn() };
  const source: StaticSource = {
    routes: vi.fn(async provider => routes.filter(route => route.operator === (provider === 'kmb' ? 'KMB' : 'CTB'))),
    kmbStops: vi.fn(async () => stops.filter(stop => stop.operator === 'KMB')),
    routeStops: vi.fn(async route => routeStops.filter(join => join.routeId === route.id)),
    ctbStop: vi.fn(async () => stops[1]),
    mtrBusCatalogue: vi.fn(async () => ({ routes: [mtrRoute], stops: [mtrStop], routeStops: [{ routeId: mtrRoute.id, stopId: mtrStop.id, sequence: 1 }] })),
  };
  return { source, journal, checkpoints, bucket: new MemoryBucket() };
}
const now = new Date('2026-09-19T05:01:00+08:00');

it('publishes a fully validated daily snapshot and makes the next run zero-upstream idempotent', async () => {
  const test = setup(); const first = await runCatalogueWorkflow({ ...test, now });
  expect(first.status).toBe('published'); expect(first.manifest.version).toBe('v1:live:2026-09-19:mtrbus2'); expect(test.bucket.records.has('catalogue/manifest.json')).toBe(true);
  const calls = vi.mocked(test.source.routes).mock.calls.length; const second = await runCatalogueWorkflow({ ...test, now: new Date('2026-09-19T20:00:00+08:00') });
  expect(second).toEqual({ status: 'unchanged', manifest: first.manifest }); expect(test.source.routes).toHaveBeenCalledTimes(calls);
});

it('uses the 05:00 HKT service day and resumes saved checkpoints after interruption', async () => {
  const test = setup(); const original = test.source.routeStops; let fail = true;
  test.source.routeStops = vi.fn(async route => { if (fail && route.operator === 'CTB') throw new Error('derived interruption'); return original(route); });
  await expect(runCatalogueWorkflow({ ...test, now: new Date('2026-09-19T04:59:59+08:00') })).rejects.toThrow('derived interruption');
  const completedKmb = vi.mocked(test.source.routeStops).mock.calls.filter(([route]) => route.operator === 'KMB').length; fail = false;
  const result = await runCatalogueWorkflow({ ...test, now: new Date('2026-09-19T04:59:59+08:00') });
  expect(result.manifest.version).toBe('v1:live:2026-09-18:mtrbus2'); expect(vi.mocked(test.source.routeStops).mock.calls.filter(([route]) => route.operator === 'KMB')).toHaveLength(completedKmb);
});

it('leaves the previous manifest active when an upstream task fails', async () => {
  const test = setup(); const previous: CatalogueManifest = { schemaVersion: 1, version: 'v1:live:2026-09-18:mtrbus2', capturedAt: '2026-09-18T05:01:00+08:00', path: '/v1/catalogue/snapshots/v1%3Alive%3A2026-09-18%3Amtrbus2.json', sha256: 'ab'.repeat(32), bytes: 123 };
  test.bucket.seedManifest(previous); test.source.routes = vi.fn(async () => { throw new Error('derived upstream failure'); });
  await expect(runCatalogueWorkflow({ ...test, now })).rejects.toThrow('derived upstream failure');
  expect(JSON.parse(await (await test.bucket.get('catalogue/manifest.json'))!.text())).toEqual(previous);
});
