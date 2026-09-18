import { openDatabaseAsync } from 'expo-sqlite';
import { SqlPinRepository } from './pinRepository';
let current: Promise<SqlPinRepository> | undefined;
export function getPinStorage(): Promise<SqlPinRepository> {
  current ??= (async () => { const storage = new SqlPinRepository(await openDatabaseAsync('hk-transit.db')); await storage.initialise(); return storage; })();
  return current;
}
