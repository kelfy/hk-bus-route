import { afterEach, expect, it, vi } from 'vitest';
import type { Preferences, PreferenceStorage } from '../../../data/cache/preferences';
import { connectPreferencePersistence } from '../preferencePersistence';
import { useAppStore } from '../store';
const initial = useAppStore.getState(); const saved: Preferences = { version: 1, lang: 'en', theme: 'light', big: true }; let disconnect: (() => void) | undefined;
afterEach(() => { disconnect?.(); disconnect = undefined; useAppStore.setState(initial, true); });
it('hydrates preferences without changing pins or the current transport mode', async () => {
  const save = vi.fn(); disconnect = await connectPreferencePersistence({ load: async () => saved, save }); const state = useAppStore.getState(); expect({ lang: state.lang, mode: state.mode, big: state.big }).toEqual({ lang: 'en', mode: 'light', big: true }); expect(state.pins).toEqual(initial.pins); expect(state.transport).toBe(initial.transport); expect(state.preferencesReady).toBe(true); expect(save).not.toHaveBeenCalled();
});
it('serialises rapid edits, recovers write errors and skips transport/pin changes', async () => {
  const profiles: Preferences[] = []; let release: (() => void) | undefined; let active = 0; let maximum = 0; let fail = false;
  const storage: PreferenceStorage = { load: async () => saved, async save(profile) { active++; maximum = Math.max(maximum, active); try { if (!profiles.length) await new Promise<void>(resolve => { release = resolve; }); if (fail) throw new Error('Disk full'); profiles.push(profile); } finally { active--; } } };
  disconnect = await connectPreferencePersistence(storage); useAppStore.getState().togglePin('ctb:removed'); useAppStore.getState().setTransport('fixtures'); expect(profiles).toEqual([]);
  useAppStore.getState().setLang('tc'); useAppStore.getState().setBig(false); await vi.waitFor(() => expect(release).toBeDefined()); release!(); await vi.waitFor(() => expect(profiles).toHaveLength(2)); expect(maximum).toBe(1); expect(profiles[1]).toMatchObject({ lang: 'tc', big: false });
  fail = true; useAppStore.getState().setMode('dark'); await vi.waitFor(() => expect(useAppStore.getState().preferencesError).toBe(true)); fail = false; useAppStore.getState().setMode('light'); await vi.waitFor(() => expect(useAppStore.getState().preferencesError).toBe(false));
});
it('does not seed or hydrate disposed connections and preserves unreadable future profiles', async () => {
  const save = vi.fn(); disconnect = await connectPreferencePersistence({ load: async () => null, save }, () => false); expect(save).not.toHaveBeenCalled(); expect(useAppStore.getState().preferencesReady).toBe(false);
  await expect(connectPreferencePersistence({ load: async () => { throw new Error('Future schema'); }, save })).rejects.toThrow('Future schema'); useAppStore.getState().setLang('en'); expect(save).not.toHaveBeenCalled();
});
