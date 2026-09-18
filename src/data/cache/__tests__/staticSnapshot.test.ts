import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { developmentCatalogue } from '../../repositories/staticCatalogue';
import { fixtureRoutes } from '../../repositories/fixtureStaticData';
import { SqlStaticSnapshot, staticSnapshotSchema } from '../staticSnapshot';
import { developmentSnapshot, sqliteConnection } from './staticHelpers';
describe('validated static snapshots', () => {
  it('promotes a complete fixture snapshot and retains its canonical joins', async () => {
    const db = new DatabaseSync(':memory:'); const repository = new SqlStaticSnapshot(sqliteConnection(db));
    try { await repository.initialise(); expect(await repository.load()).toBeNull(); const snapshot = developmentSnapshot(); await repository.replace(snapshot); const restored = await new SqlStaticSnapshot(sqliteConnection(db)).load(); expect(restored?.metadata).toEqual(snapshot.metadata); expect(restored?.routes).toEqual(expect.arrayContaining(snapshot.routes)); expect(restored?.routes).toHaveLength(snapshot.routes.length); expect(restored?.stops).toEqual(expect.arrayContaining(snapshot.stops)); expect(restored?.stops).toHaveLength(snapshot.stops.length); expect(restored?.routeStops).toEqual(expect.arrayContaining(snapshot.routeStops)); expect(restored?.routeStops).toHaveLength(snapshot.routeStops.length); }
    finally { db.close(); }
  });
  it('does not replace the active snapshot if a write fails halfway through promotion', async () => {
    const db = new DatabaseSync(':memory:'); const sql = sqliteConnection(db); const repository = new SqlStaticSnapshot(sql);
    try {
      await repository.initialise(); const before = developmentSnapshot('first'); await repository.replace(before);
      const failing = new SqlStaticSnapshot({ ...sql, async runAsync(statement, ...params) { if (statement.startsWith('INSERT INTO static_stops')) throw new Error('Disk full'); return sql.runAsync(statement, ...params); } });
      await expect(failing.replace(developmentSnapshot('second'))).rejects.toThrow('Disk full'); expect((await repository.load())?.metadata.version).toBe('first');
      expect(db.prepare('SELECT version FROM static_snapshots ORDER BY version').all()).toEqual([{ version: 'first' }]);
    } finally { db.close(); }
  });
  it('retains only current/previous snapshots and does not mutate user pins', async () => {
    const db = new DatabaseSync(':memory:'); const repository = new SqlStaticSnapshot(sqliteConnection(db));
    try { await repository.initialise(); db.exec("CREATE TABLE pinned_stops (id TEXT PRIMARY KEY); INSERT INTO pinned_stops VALUES ('ctb:removed')"); for (const version of ['one', 'two', 'three']) await repository.replace(developmentSnapshot(version)); expect(db.prepare('SELECT version FROM static_snapshots ORDER BY version').all()).toEqual([{ version: 'three' }, { version: 'two' }]); expect(db.prepare('SELECT id FROM pinned_stops').all()).toEqual([{ id: 'ctb:removed' }]); }
    finally { db.close(); }
  });
  it('rejects missing joins, source mismatches, duplicate identities and gapped sequences', () => {
    const source = developmentSnapshot();
    for (const derived of [
      { ...source, stops: source.stops.slice(1) },
      { ...source, routes: [...source.routes, source.routes[0]] },
      { ...source, routeStops: [...source.routeStops, source.routeStops[0]] },
      { ...source, routeStops: source.routeStops.slice(1) },
      { ...source, stops: source.stops.map((stop, index) => index ? stop : { ...stop, operator: 'CTB' }) },
      { ...source, metadata: { ...source.metadata, schemaVersion: 2 } },
    ]) expect(() => staticSnapshotSchema.parse(derived)).toThrow();
  });
  it('requires complete production route coverage, with explicitly recorded empty API sequences', () => {
    const source = developmentSnapshot(); const extra = fixtureRoutes.find(route => !source.routes.some(existing => existing.id === route.id))!;
    const derived = { ...source, routes: [...source.routes, extra], metadata: { ...source.metadata, coverage: 'production' } };
    expect(() => staticSnapshotSchema.parse(derived)).toThrow('Incomplete'); expect(staticSnapshotSchema.parse({ ...derived, metadata: { ...derived.metadata, emptyRouteIds: [extra.id] } })).toBeDefined();
  });
});

it('seeds the full captured development catalogue across batch boundaries without dropping rows', async () => {
  const db = new DatabaseSync(':memory:'); const repository = new SqlStaticSnapshot(sqliteConnection(db));
  try { await repository.initialise(); await repository.replace(developmentCatalogue); const restored = await repository.load(); expect(restored?.stops).toHaveLength(developmentCatalogue.stops.length); expect(restored?.routes).toHaveLength(developmentCatalogue.routes.length); for (const index of [0, 199, 200, developmentCatalogue.stops.length - 1]) expect(restored?.stops.find(stop => stop.id === developmentCatalogue.stops[index].id)).toEqual(developmentCatalogue.stops[index]); expect((await repository.metadata())?.version).toBe(developmentCatalogue.metadata.version); }
  finally { db.close(); }
});
