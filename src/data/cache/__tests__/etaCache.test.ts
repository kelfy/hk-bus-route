import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { BrowserEtaCache, SqlEtaCache, cacheRecord, cachedResult } from '../etaCache';
import { fixtureEtaRepository, fixtureClock } from '../../repositories/fixtureEtaRepository';
import { countdown } from '../../../domain/eta';
import type { SqlConnection } from '../pinRepository';
const key = ['eta', 'live', 'KMB', 'A3ADFCDF8487ADB9'] as const;
async function observation() { const fixture = await fixtureEtaRepository.fetchEtaForStop('KMB', 'kmb:A3ADFCDF8487ADB9'); return { ...fixture, mode: 'live' as const }; }
function connection(db: DatabaseSync): SqlConnection {
  return { async execAsync(sql) { db.exec(sql); }, async runAsync(sql, ...params) { return db.prepare(sql).run(...params); }, async getAllAsync(sql) { return db.prepare(sql).all(); }, async withTransactionAsync(task) { await task(); } };
}
describe('persisted operator observations', () => {
  it('reopens SQLite cache without changing original observations or caching display minutes', async () => {
    const db = new DatabaseSync(':memory:');
    try {
      const cache = new SqlEtaCache(connection(db)); await cache.initialise(); const source = await observation(); const record = cacheRecord(key, source, Date.parse(fixtureClock)); await cache.save(record);
      const restored = await new SqlEtaCache(connection(db)).load(); expect(restored).toEqual([record]); expect(cachedResult(restored[0])).toEqual(source);
      const first = source.etas.find(eta => eta.arrivalSequence === 1 && eta.direction === 'O')!;
      expect(countdown(first, new Date(fixtureClock))).toBe(4); expect(countdown(cachedResult(restored[0]).etas.find(eta => eta.routeId === first.routeId && eta.arrivalSequence === 1)!, new Date(Date.parse(fixtureClock) + 121_000))).toBeNull();
    } finally { db.close(); }
  });
  it('validates mode, stop identity and real calendar timestamps', async () => {
    const source = await observation();
    expect(() => cacheRecord(['eta', 'fixtures', 'KMB', key[3]], source, 10)).toThrow();
    expect(() => cacheRecord(['eta', 'live', 'KMB', 'other-stop'], source, 10)).toThrow();
    expect(() => cacheRecord(key, { ...source, etas: source.etas.map(eta => ({ ...eta, observedAt: '2026-02-30T00:00:00+08:00' })) }, 10)).toThrow();
  });
  it('keeps partial-failure identity and timestamps but only serialises error messages', async () => {
    const source = await observation(); const failure = { routeId: source.etas[0].routeId, stopSequence: 1, error: new Error('Unavailable') };
    const record = cacheRecord(key, { ...source, failures: [failure] }, 10); expect(JSON.stringify(record)).not.toContain('stack'); expect(cachedResult(record).failures[0].error.message).toBe('Unavailable'); expect(record.result.etas).toEqual(source.etas);
  });
  it('replaces a browser entry and separates fixture from live records', async () => {
    const data = new Map<string, string>(); const browser = { getItem: (id: string) => data.get(id) ?? null, setItem: (id: string, value: string) => { data.set(id, value); } }; const cache = new BrowserEtaCache(browser);
    const source = await observation(); await cache.save(cacheRecord(key, source, 10)); await cache.save(cacheRecord(key, source, 20));
    await cache.save(cacheRecord(['eta', 'fixtures', key[2], key[3]], { ...source, mode: 'fixtures' }, 30));
    expect(await new BrowserEtaCache(browser).load()).toHaveLength(2); expect((await cache.load()).map(record => record.updatedAt)).toEqual([30, 20]);
  });
  it('does not accept a corrupted/future-version row as an arrival estimate', async () => {
    const db = new DatabaseSync(':memory:');
    try { const cache = new SqlEtaCache(connection(db)); await cache.initialise(); db.prepare('INSERT INTO eta_cache VALUES (?, ?, ?)').run(JSON.stringify(key), 10, JSON.stringify({ version: 2 })); await expect(cache.load()).rejects.toThrow(); }
    finally { db.close(); }
  });
});
