import { openDatabaseAsync } from 'expo-sqlite';
import { SqlStaticSnapshot } from './staticSnapshot';
import { SqlImportJournal } from '../repositories/staticImporter';
import type { TransportMode } from '../repositories/etaRepository';
import type { StaticStorage } from './staticStorage.types';
const connections = new Map<TransportMode, Promise<StaticStorage>>();
export function getStaticStorage(mode: TransportMode): Promise<StaticStorage> {
  const saved = connections.get(mode); if (saved) return saved;
  const current = (async () => { const db = await openDatabaseAsync(`hk-transit-static-${mode}.db`); const snapshots = new SqlStaticSnapshot(db); await snapshots.initialise(); return { snapshots, journal: new SqlImportJournal(db) }; })().catch(error => { connections.delete(mode); throw error; });
  connections.set(mode, current); return current;
}
