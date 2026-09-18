import type { StaticSnapshotStorage } from './staticSnapshot';
import type { ImportJournal } from '../repositories/staticImporter';
export interface StaticStorage { snapshots: StaticSnapshotStorage; journal: ImportJournal }
