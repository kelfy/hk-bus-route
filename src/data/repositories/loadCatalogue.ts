import { includeMtrBus } from './mtrBusCatalogue';
import type { TransportMode } from './etaRepository';
import { developmentCatalogue, productionBootstrap } from './staticCatalogue';
import { staticSnapshotSchema, type StaticSnapshot, type StaticSnapshotStorage } from '../cache/staticSnapshot';
/** Fixture seeding is explicit; a partial development catalogue is never persisted as live production. */
export async function loadCatalogue(mode: TransportMode, storage: StaticSnapshotStorage, bootstrap: StaticSnapshot | null = productionBootstrap) {
  const saved = await storage.load();
  if (saved) {
    if ((mode === 'live') !== (saved.metadata.coverage === 'production')) throw new Error('Stored catalogue mode mismatch');
    if (bootstrap === productionBootstrap) { const upgraded = includeMtrBus(saved); if (upgraded !== saved) await storage.replace(upgraded); return upgraded; }
    return saved;
  }
  const initial = mode === 'fixtures' ? developmentCatalogue : bootstrap;
  if (!initial) return developmentCatalogue; // labelled preview fallback while a production bundle is unavailable
  const valid = mode === 'live' && bootstrap === productionBootstrap ? includeMtrBus(staticSnapshotSchema.parse(initial)) : staticSnapshotSchema.parse(initial);
  if (mode === 'live' && valid.metadata.coverage !== 'production') throw new Error('A production bootstrap must cover the full captured source network');
  await storage.replace(valid); return valid;
}
