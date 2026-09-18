import { z } from 'zod';
import { timestampMillis } from '../../domain/etaTime';
import type { SqlConnection } from './pinRepository';
const localised = z.object({ tc: z.string(), sc: z.string(), en: z.string() });
const bus = z.enum(['KMB', 'CTB', 'MTRBUS']);
const stop = z.object({ id: z.string().regex(/^(kmb|ctb|mtrbus):[^:]+$/), operator: bus, name: localised, lat: z.number().min(-90).max(90), long: z.number().min(-180).max(180) }).refine(item => item.id.startsWith(`${item.operator.toLowerCase()}:`), 'Stop source mismatch');
const route = z.object({ id: z.string().min(1), operator: bus, code: z.string().min(1), direction: z.enum(['O', 'I']), origin: localised, destination: localised, serviceType: z.number().int().positive().optional(), providerLineRef: z.string().min(1).optional(), referenceId: z.string().min(1).optional(), serviceName: localised.optional() }).refine(item => item.operator !== 'MTRBUS' || !!item.referenceId && !!item.providerLineRef, 'Missing MTR bus line identity').refine(item => item.id === (item.operator === 'KMB' ? `kmb:${item.code}:${item.direction}:${item.serviceType}` : item.operator === 'CTB' ? `ctb:${item.code}:${item.direction}` : `mtrbus:${item.referenceId}:${item.direction}`), 'Route source identity mismatch');
export const staticStopsSchema = z.array(stop);
export const staticRoutesSchema = z.array(route);
export const staticRouteStopsSchema = z.array(z.object({ routeId: z.string(), stopId: z.string(), sequence: z.number().int().positive() }));
export const snapshotMetadataSchema = z.object({ version: z.string().min(1), schemaVersion: z.literal(1), coverage: z.enum(['development', 'production']), capturedAt: z.string().refine(value => { try { timestampMillis(value); return true; } catch { return false; } }), mtrBusCapturedAt: z.string().datetime({ offset: true }).optional(), emptyRouteIds: z.array(z.string()) });
export const staticSnapshotSchema = z.object({ metadata: snapshotMetadataSchema, routes: staticRoutesSchema, stops: staticStopsSchema, routeStops: staticRouteStopsSchema }).superRefine((snapshot, context) => {
  const invalid = (message: string) => context.addIssue({ code: 'custom', message });
  const routes = new Map(snapshot.routes.map(item => [item.id, item])); const stops = new Map(snapshot.stops.map(item => [item.id, item])); const empty = new Set(snapshot.metadata.emptyRouteIds);
  if (routes.size !== snapshot.routes.length || stops.size !== snapshot.stops.length || empty.size !== snapshot.metadata.emptyRouteIds.length) invalid('Duplicate snapshot identity');
  if ([...empty].some(id => !routes.has(id))) invalid('Unknown empty route');
  const sequences = new Map<string, number[]>();
  for (const item of snapshot.routeStops) {
    if (!routes.has(item.routeId) || !stops.has(item.stopId) || routes.get(item.routeId)?.operator !== stops.get(item.stopId)?.operator) invalid('Missing/cross-source route-stop join');
    const previous = sequences.get(item.routeId) ?? []; previous.push(item.sequence); sequences.set(item.routeId, previous);
  }
  for (const [id, positions] of sequences) {
    if (empty.has(id)) invalid('Empty route also contains stops');
    if (positions.sort((a, b) => a - b).some((position, index) => position !== index + 1)) invalid('Route sequence must be contiguous and unique');
  }
  if (snapshot.metadata.mtrBusCapturedAt && !snapshot.routes.some(route => route.operator === 'MTRBUS')) invalid('Missing captured MTR bus coverage');
  if (snapshot.metadata.coverage === 'production') {
    if (!snapshot.routes.some(item => item.operator === 'KMB') || !snapshot.routes.some(item => item.operator === 'CTB')) invalid('Production snapshot must cover both bus sources');
    if ([...routes.keys()].some(id => !sequences.has(id) && !empty.has(id))) invalid('Incomplete production route coverage');
  }
});
export type StaticSnapshot = z.infer<typeof staticSnapshotSchema>;
export type SnapshotMetadata = z.infer<typeof snapshotMetadataSchema>;
export interface StaticSnapshotStorage { metadata?: () => Promise<SnapshotMetadata | null>; load(): Promise<StaticSnapshot | null>; replace(snapshot: StaticSnapshot): Promise<void> }
/** Promotion is the final statement of a transaction; failed imports never replace usable data. */
export class SqlStaticSnapshot implements StaticSnapshotStorage {
  constructor(private readonly db: SqlConnection) {}
  async initialise() {
    await this.db.execAsync('CREATE TABLE IF NOT EXISTS static_snapshots (version TEXT PRIMARY KEY, metadata TEXT NOT NULL); CREATE TABLE IF NOT EXISTS static_active (singleton INTEGER PRIMARY KEY CHECK(singleton=1), version TEXT NOT NULL); CREATE TABLE IF NOT EXISTS static_routes (version TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(version,id)); CREATE TABLE IF NOT EXISTS static_stops (version TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(version,id)); CREATE TABLE IF NOT EXISTS static_route_stops (version TEXT NOT NULL, route_id TEXT NOT NULL, sequence INTEGER NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(version,route_id,sequence)); CREATE TABLE IF NOT EXISTS static_import_journal (run_id TEXT NOT NULL, task_key TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(run_id,task_key));');
  }
  async metadata(): Promise<SnapshotMetadata | null> {
    const rows = z.array(z.object({ metadata: z.string() })).max(1).parse(await this.db.getAllAsync('SELECT metadata FROM static_snapshots s JOIN static_active a ON a.version=s.version WHERE a.singleton=1'));
    if (!rows.length) return null; const raw: unknown = JSON.parse(rows[0].metadata); return snapshotMetadataSchema.parse(raw);
  }
  async load(): Promise<StaticSnapshot | null> {
    // One SELECT gives a consistent active version even while another connection promotes a snapshot.
    const records = z.array(z.object({ metadata: z.string(), routes: z.string(), stops: z.string(), route_stops: z.string() })).max(1).parse(await this.db.getAllAsync(`SELECT s.metadata,
      (SELECT json_group_array(json(payload)) FROM static_routes WHERE version=s.version) AS routes,
      (SELECT json_group_array(json(payload)) FROM static_stops WHERE version=s.version) AS stops,
      (SELECT json_group_array(json(payload)) FROM static_route_stops WHERE version=s.version) AS route_stops
      FROM static_snapshots s JOIN static_active a ON a.version=s.version WHERE a.singleton=1`));
    if (!records.length) return null; const row = records[0];
    const raw: unknown = { metadata: JSON.parse(row.metadata), routes: JSON.parse(row.routes), stops: JSON.parse(row.stops), routeStops: JSON.parse(row.route_stops) }; return staticSnapshotSchema.parse(raw);
  }
  private async insertRows(table: 'static_routes' | 'static_stops' | 'static_route_stops', rows: (string | number)[][]) {
    // Keep below SQLite's conservative 999-variable limit and avoid one native bridge call per row.
    for (let offset = 0; offset < rows.length; offset += 200) {
      const batch = rows.slice(offset, offset + 200); const placeholders = batch.map(row => `(${row.map(() => '?').join(',')})`).join(',');
      await this.db.runAsync(`INSERT INTO ${table} VALUES ${placeholders}`, ...batch.flat());
    }
  }
  async replace(snapshot: StaticSnapshot) {
    const valid = staticSnapshotSchema.parse(snapshot); const version = valid.metadata.version;
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync('INSERT INTO static_snapshots (version, metadata) VALUES (?, ?)', version, JSON.stringify(valid.metadata));
      await this.insertRows('static_routes', valid.routes.map(item => [version, item.id, JSON.stringify(item)]));
      await this.insertRows('static_stops', valid.stops.map(item => [version, item.id, JSON.stringify(item)]));
      await this.insertRows('static_route_stops', valid.routeStops.map(item => [version, item.routeId, item.sequence, JSON.stringify(item)]));
      // Keep current and previous snapshots; discarded snapshots have no relationship to user pins.
      for (const table of ['static_routes', 'static_stops', 'static_route_stops', 'static_snapshots']) await this.db.runAsync(`DELETE FROM ${table} WHERE version != ? AND version NOT IN (SELECT version FROM static_active)`, version);
      await this.db.runAsync('INSERT INTO static_active VALUES (1, ?) ON CONFLICT(singleton) DO UPDATE SET version=excluded.version', version);
    });
  }
}
export class BrowserStaticSnapshot implements StaticSnapshotStorage {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'>, private readonly key = 'hk-transit:static:v1') {}
  async load() { const saved = this.storage.getItem(this.key); if (saved === null) return null; const raw: unknown = JSON.parse(saved); return staticSnapshotSchema.parse(raw); }
  async replace(snapshot: StaticSnapshot) { this.storage.setItem(this.key, JSON.stringify(staticSnapshotSchema.parse(snapshot))); }
}
