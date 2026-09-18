import type { DatabaseSync } from 'node:sqlite';
import { fixtureRoutes, fixtureStops, fixtureRouteStops } from '../../repositories/fixtureStaticData';
import { staticSnapshotSchema, type StaticSnapshot } from '../staticSnapshot';
import type { SqlConnection } from '../pinRepository';
export function developmentSnapshot(version = 'fixtures:test'): StaticSnapshot {
  const routes = fixtureRoutes.filter(route => fixtureRouteStops.some(join => join.routeId === route.id));
  const stops = fixtureStops.filter(stop => fixtureRouteStops.some(join => join.stopId === stop.id));
  return staticSnapshotSchema.parse({ metadata: { version, schemaVersion: 1, coverage: 'development', capturedAt: '2026-09-17T13:37:00+08:00', emptyRouteIds: [] }, routes, stops, routeStops: fixtureRouteStops });
}
export function sqliteConnection(db: DatabaseSync): SqlConnection {
  return { async execAsync(sql) { db.exec(sql); }, async runAsync(sql, ...params) { return db.prepare(sql).run(...params); }, async getAllAsync(sql, ...params) { return db.prepare(sql).all(...params); }, async withTransactionAsync(task) { db.exec('BEGIN'); try { await task(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } } };
}
