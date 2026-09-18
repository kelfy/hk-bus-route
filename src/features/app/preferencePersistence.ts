import type { Preferences, PreferenceStorage } from '../../data/cache/preferences';
import { useAppStore } from './store';
const profile = (): Preferences => { const state = useAppStore.getState(); return { version: 1, lang: state.lang, theme: state.mode, big: state.big }; };
/** Read before enabling edits; preserve invalid/future records rather than silently overwriting. */
export async function connectPreferencePersistence(storage: PreferenceStorage, alive: () => boolean = () => true): Promise<() => void> {
  const saved = await storage.load(); if (!alive()) return () => {};
  if (saved === null) await storage.save(profile()); if (!alive()) return () => {};
  useAppStore.setState({ ...(saved ? { lang: saved.lang, mode: saved.theme, big: saved.big } : {}), preferencesReady: true, preferencesError: false });
  let writes = Promise.resolve();
  return useAppStore.subscribe((next, previous) => {
    if (!next.preferencesReady || (next.lang === previous.lang && next.mode === previous.mode && next.big === previous.big)) return;
    const preferences = profile(); writes = writes.then(async () => { if (!alive()) return; try { await storage.save(preferences); if (alive()) useAppStore.setState({ preferencesError: false }); } catch { if (alive()) useAppStore.setState({ preferencesError: true }); } });
  });
}
