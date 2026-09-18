import type { Route, RouteStop, Stop } from '../../domain/models';
import { staticVersion } from '../../domain/staticVersion';
import { staticSnapshotSchema, staticRoutesSchema, staticStopsSchema, staticRouteStopsSchema, type StaticSnapshot, type StaticSnapshotStorage } from '../cache/staticSnapshot';
import type { SqlConnection } from '../cache/pinRepository';
import { z } from 'zod';
export interface ImportJournal { load(runId: string, key: string): Promise<unknown | undefined>; save(runId: string, key: string, value: unknown): Promise<void>; retainRun?(runId: string): Promise<void> }
export interface StaticSource {
  mtrBusCatalogue?(signal?: AbortSignal): Promise<import('../adapters/mtrBus').BusCatalogue>;
  routes(source: 'kmb' | 'ctb', signal?: AbortSignal): Promise<Route[]>;
  kmbStops(signal?: AbortSignal): Promise<Stop[]>;
  routeStops(route: Route, signal?: AbortSignal): Promise<RouteStop[]>;
  ctbStop(id: string, signal?: AbortSignal): Promise<Stop>;
}
export type ImportPhase = 'routes' | 'routeStops' | 'ctbStops' | 'promote';
export interface ImportProgress { phase: ImportPhase; completed: number; total: number }
export interface ImportOptions { now: Date; mode: 'live' | 'fixtures'; signal?: AbortSignal; progress?: (phase: ImportPhase, completed: number, total: number) => void }
function checkAbort(signal?: AbortSignal) { if (signal?.aborted) throw new Error('Static import cancelled'); }
async function boundedMap<T, U>(items: readonly T[], task: (item: T) => Promise<U>): Promise<U[]> {
  const results: U[] = new Array(items.length); let cursor = 0; let failed = false; let failure: unknown;
  const worker = async () => { while (!failed && cursor < items.length) { const index = cursor++; try { results[index] = await task(items[index]); } catch (error) { if (!failed) failure = error; failed = true; } } };
  await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker)); if (failed) throw failure; return results;
}
/** Journal entries are mode/day/schema-scoped and validated again on resume. Never use test captures as production. */
export async function importStaticSnapshot(source: StaticSource, journal: ImportJournal, target: StaticSnapshotStorage, options: ImportOptions): Promise<StaticSnapshot> {
  const runId = `v1:${options.mode}:${staticVersion(options.now)}`; const version = source.mtrBusCatalogue ? `${runId}:mtrbus2` : runId; checkAbort(options.signal);
  const current = await target.load(); if (current?.metadata.version === version) return current;
  const task = async <T>(key: string, schema: z.ZodType<T>, fetch: () => Promise<unknown>): Promise<T> => {
    checkAbort(options.signal); const saved = await journal.load(runId, key); checkAbort(options.signal);
    if (saved !== undefined) return schema.parse(saved);
    const value = schema.parse(await fetch()); checkAbort(options.signal); await journal.save(runId, key, value); return value;
  };
  const kmbRoutes = await task('kmb:routes', staticRoutesSchema, () => source.routes('kmb', options.signal));
  const ctbRoutes = await task('ctb:routes', staticRoutesSchema, () => source.routes('ctb', options.signal));
  if (kmbRoutes.some(route => route.operator !== 'KMB') || ctbRoutes.some(route => route.operator !== 'CTB')) throw new Error('Static route source mismatch');
  const routes = [...kmbRoutes, ...ctbRoutes]; const kmbStops = await task('kmb:stops', staticStopsSchema, () => source.kmbStops(options.signal));
  if (kmbStops.some(stop => stop.operator !== 'KMB')) throw new Error('Static stop source mismatch'); options.progress?.('routes', routes.length, routes.length);
  let completed = 0;
  const sequences = await boundedMap(routes, async route => {
    const joins = await task(`sequence:${route.id}`, staticRouteStopsSchema, () => source.routeStops(route, options.signal));
    if (joins.some(join => join.routeId !== route.id)) throw new Error('Route-stop response identity mismatch'); options.progress?.('routeStops', ++completed, routes.length); return joins;
  });
  const routeStops = sequences.flat(); const ctbIds = [...new Set(routeStops.filter(item => item.stopId.startsWith('ctb:')).map(item => item.stopId))]; completed = 0;
  const ctbStops = (await boundedMap(ctbIds, async id => {
    const stops = await task(`stop:${id}`, staticStopsSchema.length(1), async () => [await source.ctbStop(id.slice(4), options.signal)]);
    if (stops[0].id !== id || stops[0].operator !== 'CTB') throw new Error('Citybus stop response identity mismatch'); options.progress?.('ctbStops', ++completed, ctbIds.length); return stops[0];
  }));
  const mtrBus = source.mtrBusCatalogue ? await task('mtrbus:catalogue', z.object({ routes: staticRoutesSchema, stops: staticStopsSchema, routeStops: staticRouteStopsSchema }), () => source.mtrBusCatalogue!(options.signal)) : { routes: [], stops: [], routeStops: [] };
  if (source.mtrBusCatalogue && !mtrBus.routes.length) throw new Error('MTR bus static catalogue is empty');
  if (mtrBus.routes.some(route => route.operator !== 'MTRBUS') || mtrBus.stops.some(stop => stop.operator !== 'MTRBUS')) throw new Error('MTR bus static source mismatch');
  const snapshot = staticSnapshotSchema.parse({ metadata: { version, schemaVersion: 1, coverage: options.mode === 'live' ? 'production' : 'development', capturedAt: options.now.toISOString(), ...(source.mtrBusCatalogue ? { mtrBusCapturedAt: options.now.toISOString() } : {}), emptyRouteIds: routes.filter((_, index) => !sequences[index].length).map(route => route.id) }, routes: [...routes, ...mtrBus.routes], stops: [...kmbStops, ...ctbStops, ...mtrBus.stops], routeStops: [...routeStops, ...mtrBus.routeStops] });
  checkAbort(options.signal); options.progress?.('promote', 0, 1); await target.replace(snapshot);
  // Maintenance cannot turn a committed, usable catalogue into an import failure.
  try { await journal.retainRun?.(runId); } catch { /* Retry maintenance after the next successful promotion. */ }
  options.progress?.('promote', 1, 1); return snapshot;
}
export class SqlImportJournal implements ImportJournal {
  constructor(private readonly db: SqlConnection) {}
  async load(runId: string, key: string): Promise<unknown | undefined> {
    // sqlite connection interface uses parameter binding for reads as well as writes.
    const rows = z.array(z.object({ payload: z.string() })).max(1).parse(await this.db.getAllAsync('SELECT payload FROM static_import_journal WHERE run_id=? AND task_key=?', runId, key));
    if (!rows.length) return undefined; const raw: unknown = JSON.parse(rows[0].payload); return raw;
  }
  async save(runId: string, key: string, value: unknown) { await this.db.runAsync('INSERT INTO static_import_journal VALUES (?, ?, ?) ON CONFLICT(run_id,task_key) DO UPDATE SET payload=excluded.payload', runId, key, JSON.stringify(value)); }
  async retainRun(runId: string) { await this.db.runAsync('DELETE FROM static_import_journal WHERE run_id<>?', runId); }
}
