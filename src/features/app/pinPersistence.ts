import type { PinStorage } from '../../data/cache/pinRepository';
import { useAppStore } from './store';
/** Hydrate before subscribing; serialise writes so rapid toggles never resurrect older pins. */
export async function connectPinPersistence(storage: PinStorage, alive: () => boolean = () => true): Promise<() => void> {
  const saved = await storage.load();
  if (!alive()) return () => {};
  const initial = saved ?? useAppStore.getState().pins;
  if (saved === null) await storage.save(initial);
  if (!alive()) return () => {};
  useAppStore.setState({ pins: initial, pinsReady: true, pinStorageError: false });
  let writes = Promise.resolve();
  return useAppStore.subscribe((state, previous) => {
    if (state.pins === previous.pins || !state.pinsReady) return;
    const pins = [...state.pins];
    writes = writes.then(async () => {
      try { await storage.save(pins); if (alive()) useAppStore.setState({ pinStorageError: false }); }
      catch { if (alive()) useAppStore.setState({ pinStorageError: true }); }
    });
  });
}
