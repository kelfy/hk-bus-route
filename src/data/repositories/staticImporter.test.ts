import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { developmentSnapshot, sqliteConnection } from '../cache/__tests__/staticHelpers';
import { SqlStaticSnapshot, type StaticSnapshot, type StaticSnapshotStorage } from '../cache/staticSnapshot';
import { importStaticSnapshot, SqlImportJournal, type StaticSource, type ImportJournal } from './staticImporter';
import { staticVersion } from '../../domain/staticVersion';
function setup() {
  const snapshot = developmentSnapshot(); const checkpoints = new Map<string, unknown>(); let active: StaticSnapshot | null = null;
  const journal: ImportJournal = { load: async (run, key) => checkpoints.get(`${run}:${key}`), save: async (run, key, value) => { checkpoints.set(`${run}:${key}`, value); } };
  const target: StaticSnapshotStorage = { load: async () => active, replace: async snapshot => { active = snapshot; } };
  const source: StaticSource = { routes: vi.fn(async op => snapshot.routes.filter(route => route.operator === (op === 'kmb' ? 'KMB' : 'CTB'))), kmbStops: vi.fn(async () => snapshot.stops.filter(stop => stop.operator === 'KMB')), routeStops: vi.fn(async route => snapshot.routeStops.filter(join => join.routeId === route.id)), ctbStop: vi.fn(async id => snapshot.stops.find(stop => stop.id === `ctb:${id}`)!) };
  return { source, journal, target, snapshot, checkpoints };
}
const options = { now: new Date('2026-09-19T13:00:00+08:00'), mode: 'fixtures' as const };
describe('resumable static import', () => {
  it('builds joined development data, fetches Citybus stop details only once, and skips the same daily version', async () => {
    const { source, journal, target, snapshot } = setup(); const result = await importStaticSnapshot(source, journal, target, options);
    expect(result.metadata.coverage).toBe('development'); expect(result.routeStops).toEqual(snapshot.routeStops);
    expect(source.ctbStop).toHaveBeenCalledTimes(new Set(snapshot.routeStops.filter(join => join.stopId.startsWith('ctb:')).map(join => join.stopId)).size);
    const calls = vi.mocked(source.routes).mock.calls.length; expect(await importStaticSnapshot(source, journal, target, options)).toEqual(result); expect(source.routes).toHaveBeenCalledTimes(calls);
  });
  it('resumes completed tasks after failure and leaves the prior snapshot usable', async () => {
    const { source, journal, target, snapshot } = setup(); await target.replace(snapshot); const fetch = source.routeStops; let failed = true;
    source.routeStops = vi.fn(async route => { if (failed && route.id === 'ctb:1:I') throw new Error('Interrupted'); return fetch(route); });
    await expect(importStaticSnapshot(source, journal, target, options)).rejects.toThrow('Interrupted'); expect((await target.load())?.metadata.version).toBe(snapshot.metadata.version);
    const completedCalls = vi.mocked(source.routeStops).mock.calls.filter(([route]) => route.id === 'kmb:1A:O:1').length;
    failed = false; await importStaticSnapshot(source, journal, target, options); expect(source.routes).toHaveBeenCalledTimes(2); expect(source.kmbStops).toHaveBeenCalledOnce(); expect(vi.mocked(source.routeStops).mock.calls.filter(([route]) => route.id === 'kmb:1A:O:1')).toHaveLength(completedCalls);
  });
  it('prunes only after promotion and preserves a committed snapshot if maintenance fails', async () => {
    const first = setup(); first.journal.retainRun = vi.fn(async () => { expect((await first.target.load())?.metadata.version).toBe(`v1:fixtures:${staticVersion(options.now)}`); throw new Error('Maintenance failed'); });
    expect((await importStaticSnapshot(first.source, first.journal, first.target, options)).metadata.version).toBe(`v1:fixtures:${staticVersion(options.now)}`); expect(first.journal.retainRun).toHaveBeenCalledOnce();
    const second = setup(); second.journal.retainRun = vi.fn(); second.target.replace = async () => { throw new Error('Promotion failed'); }; await expect(importStaticSnapshot(second.source, second.journal, second.target, options)).rejects.toThrow('Promotion failed'); expect(second.journal.retainRun).not.toHaveBeenCalled();
  });
  it('limits each network phase to three concurrent tasks', async () => {
    const { source, journal, target } = setup(); let active = 0; let maximum = 0; const fetch = source.routeStops;
    source.routeStops = async route => { active++; maximum = Math.max(maximum, active); await new Promise(resolve => setTimeout(resolve, 2)); const result = await fetch(route); active--; return result; };
    await importStaticSnapshot(source, journal, target, options); expect(maximum).toBe(3);
  });
  it('does not promote malformed request identities or corrupted checkpoints', async () => {
    const first = setup(); first.source.ctbStop = async () => first.snapshot.stops[0]; await expect(importStaticSnapshot(first.source, first.journal, first.target, options)).rejects.toThrow('identity'); expect(await first.target.load()).toBeNull();
    const second = setup(); second.journal.load = async () => [{ id: 'wrong' }]; await expect(importStaticSnapshot(second.source, second.journal, second.target, options)).rejects.toThrow(); expect(await second.target.load()).toBeNull();
  });
  it('does not fetch or promote after cancellation', async () => {
    const { source, journal, target } = setup(); const signal = AbortSignal.abort(); await expect(importStaticSnapshot(source, journal, target, { ...options, signal })).rejects.toThrow('cancelled'); expect(source.routes).not.toHaveBeenCalled(); expect(await target.load()).toBeNull();
  });
  it('stores restart journals in actual SQLite without mixing fixture/live runs', async () => {
    const db = new DatabaseSync(':memory:'); const sql = sqliteConnection(db);
    try { await new SqlStaticSnapshot(sql).initialise(); const journal = new SqlImportJournal(sql); await journal.save('v1:fixtures:2026-09-19', 'routes', [{ preserved: 'unknown JSON, validated on resume' }]); expect(await new SqlImportJournal(sql).load('v1:fixtures:2026-09-19', 'routes')).toEqual([{ preserved: 'unknown JSON, validated on resume' }]); expect(await journal.load('v1:live:2026-09-19', 'routes')).toBeUndefined(); await journal.save('v1:fixtures:2026-09-18', 'routes', []); await journal.retainRun('v1:fixtures:2026-09-19'); expect(await journal.load('v1:fixtures:2026-09-18', 'routes')).toBeUndefined(); expect(await journal.load('v1:fixtures:2026-09-19', 'routes')).toBeDefined(); }
    finally { db.close(); }
  });
});
describe('HKT daily version', () => {
  it('rolls exactly at 05:00 HKT regardless of timestamp offset', () => { expect(staticVersion(new Date('2026-09-19T04:59:59+08:00'))).toBe('2026-09-18'); expect(staticVersion(new Date('2026-09-19T05:00:00+08:00'))).toBe('2026-09-19'); expect(staticVersion(new Date('2026-09-18T21:00:00Z'))).toBe('2026-09-19'); });
});
