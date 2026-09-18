import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PinStorage } from '../../../data/cache/pinRepository';
import { connectPinPersistence } from '../pinPersistence';
import { useAppStore } from '../store';
const initial = useAppStore.getState(); let disconnect: (() => void) | undefined;
afterEach(() => { disconnect?.(); disconnect = undefined; useAppStore.setState(initial, true); });
describe('pin hydration and writes', () => {
  it('does not recreate defaults when the stored list is empty', async () => {
    const save = vi.fn(); disconnect = await connectPinPersistence({ load: async () => [], save });
    expect(useAppStore.getState().pins).toEqual([]); expect(useAppStore.getState().pinsReady).toBe(true); expect(save).not.toHaveBeenCalled();
  });
  it('seeds only first launch and serialises rapid toggles', async () => {
    const saved: string[][] = []; let release: (() => void) | undefined; let active = 0; let maxActive = 0;
    const storage: PinStorage = { load: async () => null, async save(pins) { active++; maxActive = Math.max(active, maxActive); if (saved.length === 1) await new Promise<void>(resolve => { release = resolve; }); saved.push([...pins]); active--; } };
    disconnect = await connectPinPersistence(storage); useAppStore.getState().togglePin('ctb:003333'); useAppStore.getState().togglePin('ctb:003333');
    await vi.waitFor(() => expect(release).toBeDefined()); release!(); await vi.waitFor(() => expect(saved).toHaveLength(3));
    expect(maxActive).toBe(1); expect(saved[1]).toContain('ctb:003333'); expect(saved[2]).toEqual(initial.pins);
  });
  it('reports a write failure and retries the next edit without breaking the chain', async () => {
    let fail = true; const storage: PinStorage = { load: async () => [], async save() { if (fail) throw new Error('Quota'); } };
    disconnect = await connectPinPersistence(storage); useAppStore.getState().togglePin('ctb:001027'); await vi.waitFor(() => expect(useAppStore.getState().pinStorageError).toBe(true));
    fail = false; useAppStore.getState().clearPins(); await vi.waitFor(() => expect(useAppStore.getState().pinStorageError).toBe(false));
  });
  it('does not hydrate or seed after the provider was disposed', async () => {
    const save = vi.fn(); disconnect = await connectPinPersistence({ load: async () => null, save }, () => false); expect(save).not.toHaveBeenCalled(); expect(useAppStore.getState().pinsReady).toBe(false);
  });
});
