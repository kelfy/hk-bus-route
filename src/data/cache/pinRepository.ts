import { z } from 'zod';
const pinId = z.string().regex(/^(kmb|ctb|mtrbus|mtr|lrt|gmb):[^:]+$/);
export const pinListSchema = z.array(pinId).refine(pins => new Set(pins).size === pins.length, 'Duplicate pins');
export interface PinStorage { load(): Promise<string[] | null>; save(pins: readonly string[]): Promise<void> }
export interface KeyValueStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface SqlConnection {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown>;
  getAllAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
const metadata = z.array(z.object({ schema_version: z.literal(1) })).max(1);
const rows = z.array(z.object({ id: pinId, position: z.number().int().nonnegative() }));
/** No foreign key to the current stop snapshot: removed-stop pins must survive refresh. */
export class SqlPinRepository implements PinStorage {
  constructor(private readonly db: SqlConnection) {}
  async initialise(): Promise<void> {
    await this.db.execAsync('CREATE TABLE IF NOT EXISTS pin_metadata (singleton INTEGER PRIMARY KEY CHECK(singleton = 1), schema_version INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS pinned_stops (id TEXT PRIMARY KEY, position INTEGER NOT NULL);');
    metadata.parse(await this.db.getAllAsync('SELECT schema_version FROM pin_metadata WHERE singleton = 1'));
  }
  async load(): Promise<string[] | null> {
    const version = metadata.parse(await this.db.getAllAsync('SELECT schema_version FROM pin_metadata WHERE singleton = 1'));
    if (!version.length) return null;
    return pinListSchema.parse(rows.parse(await this.db.getAllAsync('SELECT id, position FROM pinned_stops ORDER BY position')).map(row => row.id));
  }
  async save(pins: readonly string[]): Promise<void> {
    const valid = pinListSchema.parse(pins);
    // Reject unsupported metadata before opening a write transaction; do not reset user data.
    metadata.parse(await this.db.getAllAsync('SELECT schema_version FROM pin_metadata WHERE singleton = 1'));
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync('DELETE FROM pinned_stops');
      for (const [position, id] of valid.entries()) await this.db.runAsync('INSERT INTO pinned_stops (id, position) VALUES (?, ?)', id, position);
      await this.db.runAsync('INSERT INTO pin_metadata (singleton, schema_version) VALUES (1, 1) ON CONFLICT(singleton) DO NOTHING');
    });
  }
}
export const browserPinSchema = z.object({ version: z.literal(1), pins: pinListSchema });
export class BrowserPinStorage implements PinStorage {
  constructor(private readonly storage: KeyValueStorage, private readonly key = 'hk-transit:pins:v1') {}
  async load(): Promise<string[] | null> { const saved = this.storage.getItem(this.key); if (saved === null) return null; const raw: unknown = JSON.parse(saved); return browserPinSchema.parse(raw).pins; }
  async save(pins: readonly string[]): Promise<void> { this.storage.setItem(this.key, JSON.stringify(browserPinSchema.parse({ version: 1, pins }))); }
}
