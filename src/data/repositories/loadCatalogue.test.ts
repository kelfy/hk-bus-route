import { expect, it, vi } from 'vitest';
import { loadCatalogue } from './loadCatalogue';
import { developmentCatalogue } from './staticCatalogue';
import { developmentSnapshot } from '../cache/__tests__/staticHelpers';
import { staticSnapshotSchema } from '../cache/staticSnapshot';
it('seeds fixtures explicitly but does not persist a development catalogue in live mode', async () => {
  const replace = vi.fn(); const storage = { load: async () => null, replace }; expect(await loadCatalogue('fixtures', storage)).toEqual(developmentCatalogue); expect(replace).toHaveBeenCalledOnce(); replace.mockClear(); expect(await loadCatalogue('live', storage, null)).toEqual(developmentCatalogue); expect(replace).not.toHaveBeenCalled();
});
it('uses a validated production bootstrap and rejects mismatched stored modes', async () => {
  const limited = developmentSnapshot(); const derived = staticSnapshotSchema.parse({ ...limited, metadata: { ...limited.metadata, coverage: 'production' } }); const replace = vi.fn();
  expect(await loadCatalogue('live', { load: async () => null, replace }, derived)).toEqual(derived); expect(replace).toHaveBeenCalledExactlyOnceWith(derived);
  await expect(loadCatalogue('live', { load: async () => limited, replace }, derived)).rejects.toThrow('mode mismatch'); await expect(loadCatalogue('fixtures', { load: async () => derived, replace })).rejects.toThrow('mode mismatch');
});
