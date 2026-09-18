import { describe, expect, it, vi } from 'vitest';
import { bindConnectivity, connected } from '../connectivity';
describe('connectivity observations', () => {
  it('does not label unknown as offline or assume Wi-Fi guarantees internet', () => { expect(connected({})).toBeUndefined(); expect(connected({ isConnected: true, isInternetReachable: false })).toBe(false); expect(connected({ isConnected: true })).toBe(true); });
  it('does not overwrite a newer offline event with an old asynchronous online read', async () => {
    let readDone: ((value: { isConnected: boolean }) => void) | undefined; let event: ((value: { isConnected: boolean }) => void) | undefined; const removed = vi.fn(); const update = vi.fn();
    const binding = bindConnectivity({ read: () => new Promise(resolve => { readDone = resolve; }), subscribe: listener => { event = listener; return removed; } }, update);
    event!({ isConnected: false }); readDone!({ isConnected: true }); await Promise.resolve(); expect(update).toHaveBeenCalledExactlyOnceWith(false);
    binding.dispose(); expect(removed).toHaveBeenCalledOnce(); event!({ isConnected: true }); expect(update).toHaveBeenCalledOnce();
  });
  it('keeps status unchanged if OS inspection fails and refreshes on resume', async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValueOnce({ isConnected: false }); const update = vi.fn(); const binding = bindConnectivity({ read, subscribe: () => () => {} }, update);
    await Promise.resolve(); expect(update).not.toHaveBeenCalled(); await binding.refresh(); expect(update).toHaveBeenCalledExactlyOnceWith(false); binding.dispose();
  });
});
