import { expect, it } from 'vitest';
import { JsonPreferenceStorage, type Preferences } from '../preferences';
const profile: Preferences = { version: 1, lang: 'en', theme: 'light', big: true };
it('retains a versioned preference profile when reopening the string storage', async () => {
  const entries = new Map<string, string>(); const storage = { read: (key: string) => entries.get(key), write: (key: string, value: string) => { entries.set(key, value); } };
  expect(await new JsonPreferenceStorage(storage).load()).toBeNull(); await new JsonPreferenceStorage(storage).save(profile); expect(await new JsonPreferenceStorage(storage).load()).toEqual(profile);
  expect(entries.size).toBe(1); expect([...entries.values()][0]).not.toContain('pins'); expect([...entries.values()][0]).not.toContain('transport');
});
it('rejects invalid/future profiles without modifying their original data', async () => {
  for (const raw of [{ ...profile, version: 2 }, { ...profile, lang: 'unknown' }, { ...profile, big: 'true' }, { ...profile, pins: ['removed'] }, {}, 'invalid JSON']) {
    const saved = typeof raw === 'string' ? raw : JSON.stringify(raw); let wrote = false; const storage = new JsonPreferenceStorage({ read: () => saved, write: () => { wrote = true; } }); await expect(storage.load()).rejects.toThrow(); expect(wrote).toBe(false);
  }
});
