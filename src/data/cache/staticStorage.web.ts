import { openIndexedStaticSnapshot } from './indexedStaticSnapshot';
import type { ImportJournal } from '../repositories/staticImporter';
import type { StaticStorage } from './staticStorage.types';
import type { TransportMode } from '../repositories/etaRepository';
// Journal checkpoints share an IndexedDB database but never the snapshot promotion transaction.
const connections = new Map<TransportMode, Promise<StaticStorage>>();
async function openStorage(mode: TransportMode): Promise<StaticStorage> {
  const snapshots = await openIndexedStaticSnapshot(`hk-transit-static-${mode}`, () => connections.delete(mode));
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    let blocked = false; const request = indexedDB.open(`hk-transit-import-${mode}`, 1); request.onupgradeneeded = () => { request.result.createObjectStore('tasks'); }; request.onerror = () => reject(request.error); request.onblocked = () => { blocked = true; reject(new Error('Import database upgrade blocked')); }; request.onsuccess = () => { const database = request.result; if (blocked) { database.close(); return; } database.onversionchange = () => { database.close(); connections.delete(mode); }; resolve(database); };
  });
  const journal: ImportJournal = {
    async load(run, key) { return new Promise<unknown>((resolve, reject) => { const request = db.transaction('tasks', 'readonly').objectStore('tasks').get([run, key]); request.onsuccess = () => { const raw: unknown = request.result; resolve(raw); }; request.onerror = () => reject(request.error); }); },
    async save(run, key, value) { return new Promise<void>((resolve, reject) => { const transaction = db.transaction('tasks', 'readwrite'); transaction.objectStore('tasks').put(value, [run, key]); transaction.oncomplete = () => resolve(); transaction.onabort = () => reject(transaction.error); }); },
    async retainRun(run) { return new Promise<void>((resolve, reject) => { const transaction = db.transaction('tasks', 'readwrite'); const cursor = transaction.objectStore('tasks').openCursor(); cursor.onsuccess = () => { const item = cursor.result; if (!item) return; const key: unknown = item.key; if (!Array.isArray(key) || key[0] !== run) item.delete(); item.continue(); }; transaction.oncomplete = () => resolve(); transaction.onabort = () => reject(transaction.error); }); },
  };
  return { snapshots, journal };
}

export function getStaticStorage(mode: TransportMode): Promise<StaticStorage> {
  const saved = connections.get(mode); if (saved) return saved;
  const current = openStorage(mode).catch(error => { connections.delete(mode); throw error; }); connections.set(mode, current); return current;
}
