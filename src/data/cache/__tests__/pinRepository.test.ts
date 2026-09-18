import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BrowserPinStorage, SqlPinRepository, type SqlConnection } from '../pinRepository';
function connection(db: DatabaseSync): SqlConnection {
  return {
    async execAsync(sql) { db.exec(sql); },
    async runAsync(sql, ...params) { return db.prepare(sql).run(...params); },
    async getAllAsync(sql) { return db.prepare(sql).all(); },
    async withTransactionAsync(task) { db.exec('BEGIN'); try { await task(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
  };
}
describe('SQLite pinned stops', () => {
  it('retains order and missing-stop IDs after closing and reopening the database', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'hk-transit-pins-')); const filename = join(directory, 'pins.db');
    let db = new DatabaseSync(filename);
    try {
      let repository = new SqlPinRepository(connection(db)); await repository.initialise(); expect(await repository.load()).toBeNull();
      await repository.save(['ctb:001027', 'kmb:removed-from-latest-snapshot']); db.close(); db = new DatabaseSync(filename);
      repository = new SqlPinRepository(connection(db)); await repository.initialise();
      expect(await repository.load()).toEqual(['ctb:001027', 'kmb:removed-from-latest-snapshot']);
      await repository.save([]); expect(await new SqlPinRepository(connection(db)).load()).toEqual([]);
    } finally { db.close(); rmSync(directory, { recursive: true }); }
  });
  it('rolls back a failed multi-pin update without losing the previous list', async () => {
    const db = new DatabaseSync(':memory:'); const sql = connection(db);
    try {
      const repository = new SqlPinRepository(sql); await repository.initialise(); await repository.save(['ctb:001027']);
      const failing = new SqlPinRepository({ ...sql, async runAsync(statement, ...params) { if (params[0] === 'kmb:fail') throw new Error('Disk write failed'); return sql.runAsync(statement, ...params); } });
      await expect(failing.save(['kmb:ok', 'kmb:fail'])).rejects.toThrow('Disk write failed'); expect(await repository.load()).toEqual(['ctb:001027']);
    } finally { db.close(); }
  });
  it('rejects invalid/duplicate pins and future versions without resetting the database', async () => {
    const db = new DatabaseSync(':memory:'); const repository = new SqlPinRepository(connection(db));
    try {
      await repository.initialise(); await repository.save(['ctb:001027']);
      await expect(repository.save(['ctb:001027', 'ctb:001027'])).rejects.toThrow(); await expect(repository.save(['unqualified'])).rejects.toThrow();
      db.exec('UPDATE pin_metadata SET schema_version = 2');
      await expect(repository.initialise()).rejects.toThrow(); await expect(repository.load()).rejects.toThrow(); await expect(repository.save([])).rejects.toThrow();
      expect(db.prepare('SELECT id FROM pinned_stops').all()).toEqual([{ id: 'ctb:001027' }]);
    } finally { db.close(); }
  });
});
describe('browser preview pin storage', () => {
  it('distinguishes first launch from deliberately clearing every pin across instances', async () => {
    const values = new Map<string, string>(); const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    const first = new BrowserPinStorage(storage); expect(await first.load()).toBeNull(); await first.save([]);
    expect(await new BrowserPinStorage(storage).load()).toEqual([]); await first.save(['ctb:001027']); expect(await first.load()).toEqual(['ctb:001027']);
  });
  it('rejects corrupt data, future versions and unqualified IDs', async () => {
    for (const payload of ['{', '{"version":2,"pins":[]}', '{"version":1,"pins":["bad"]}']) {
      const repository = new BrowserPinStorage({ getItem: () => payload, setItem: () => {} }); await expect(repository.load()).rejects.toThrow();
    }
  });
});
