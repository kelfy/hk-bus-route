import { z } from 'zod';
export const preferencesSchema = z.object({ version: z.literal(1), lang: z.enum(['tc', 'sc', 'en']), theme: z.enum(['dark', 'light']), big: z.boolean() }).strict();
export type Preferences = z.infer<typeof preferencesSchema>;
export interface PreferenceStorage { load(): Promise<Preferences | null>; save(preferences: Preferences): Promise<void> }
export interface StringStorage { read(key: string): string | null | undefined; write(key: string, value: string): void }
/** One versioned record makes updates atomic and excludes pins, location and transport mode. */
export class JsonPreferenceStorage implements PreferenceStorage {
  constructor(private readonly storage: StringStorage, private readonly key = 'hk-transit:prefs:v1') {}
  async load() { const text = this.storage.read(this.key); if (text === null || text === undefined) return null; const raw: unknown = JSON.parse(text); return preferencesSchema.parse(raw); }
  async save(preferences: Preferences) { this.storage.write(this.key, JSON.stringify(preferencesSchema.parse(preferences))); }
}
