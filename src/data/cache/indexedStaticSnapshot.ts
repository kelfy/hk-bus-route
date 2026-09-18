import { staticSnapshotSchema, snapshotMetadataSchema, type SnapshotMetadata, type StaticSnapshot, type StaticSnapshotStorage } from './staticSnapshot';
/** Browser preview uses IndexedDB: a full network catalogue can exceed localStorage quotas. */
export class IndexedStaticSnapshot implements StaticSnapshotStorage {
  constructor(private readonly db: IDBDatabase) {}
  async metadata(): Promise<SnapshotMetadata | null> {
    return new Promise((resolve, reject) => {
      const request = this.db.transaction('snapshots', 'readonly').objectStore('snapshots').get('metadata'); request.onerror = () => reject(request.error);
      request.onsuccess = () => { try { const raw: unknown = request.result; resolve(raw === undefined ? null : snapshotMetadataSchema.parse(raw)); } catch (error) { reject(error); } };
    });
  }
  async load(): Promise<StaticSnapshot | null> {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction('snapshots', 'readonly'); const request = transaction.objectStore('snapshots').get('current');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => { try { const raw: unknown = request.result; resolve(raw === undefined ? null : staticSnapshotSchema.parse(raw)); } catch (error) { reject(error); } };
    });
  }
  async replace(snapshot: StaticSnapshot): Promise<void> {
    const valid = staticSnapshotSchema.parse(snapshot);
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction('snapshots', 'readwrite'); const store = transaction.objectStore('snapshots'); const current = store.get('current'); let failure: unknown;
      current.onsuccess = () => { try { const raw: unknown = current.result; if (raw !== undefined) store.put(staticSnapshotSchema.parse(raw), 'previous'); store.put(valid, 'current'); store.put(valid.metadata, 'metadata'); } catch (error) { failure = error; transaction.abort(); } };
      transaction.oncomplete = () => resolve(); transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Catalogue transaction aborted'));
    });
  }
}
export async function openIndexedStaticSnapshot(name: string, onVersionChange?: () => void): Promise<IndexedStaticSnapshot> {
  return new Promise((resolve, reject) => {
    let blocked = false; const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('snapshots'); };
    request.onerror = () => reject(request.error); request.onblocked = () => { blocked = true; reject(new Error('Catalogue database upgrade blocked')); };
    request.onsuccess = () => { const db = request.result; if (blocked) { db.close(); return; } db.onversionchange = () => { db.close(); onVersionChange?.(); }; resolve(new IndexedStaticSnapshot(db)); };
  });
}
