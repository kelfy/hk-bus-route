import { openDatabaseAsync } from 'expo-sqlite';
import { SqlEtaCache } from './etaCache';
let current: Promise<SqlEtaCache> | undefined;
export function getEtaCacheStorage(): Promise<SqlEtaCache> {
  current ??= (async () => { const storage = new SqlEtaCache(await openDatabaseAsync('hk-transit-eta.db')); await storage.initialise(); return storage; })();
  return current;
}
