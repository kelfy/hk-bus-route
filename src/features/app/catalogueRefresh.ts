import { staticVersion } from '../../domain/staticVersion';
import type { StaticSnapshot, StaticSnapshotStorage } from '../../data/cache/staticSnapshot';
import { importStaticSnapshot, type StaticSource, type ImportJournal, type ImportProgress } from '../../data/repositories/staticImporter';
export interface RefreshOptions {
  source: StaticSource; journal: ImportJournal; target: StaticSnapshotStorage; now: () => Date; foreground: () => boolean; online: () => boolean;
  onSuccess: (snapshot: StaticSnapshot) => void; onError: () => void; onBusy: (busy: boolean) => void;
  onProgress?: (progress: ImportProgress) => void;
}
/** Foreground inspects only metadata. Failed attempts wait five minutes or an explicit retry. */
export function catalogueRefresh(options: RefreshOptions) {
  let alive = true; let running: AbortController | undefined; let lastAttempt: number | undefined;
  const check = async (force = false) => {
    if (!alive) return;
    if (!options.foreground() || !options.online()) { running?.abort(); return; }
    if (running) return;
    const now = options.now(); if (!force && lastAttempt !== undefined && now.getTime() - lastAttempt < 300_000) return;
    const controller = new AbortController(); running = controller;
    try {
      const metadata = options.target.metadata ? await options.target.metadata() : (await options.target.load())?.metadata;
      if (!alive || controller.signal.aborted || metadata?.version === `v1:live:${staticVersion(now)}${options.source.mtrBusCatalogue ? ':mtrbus2' : ''}`) return;
      lastAttempt = now.getTime(); options.onBusy(true);
      const snapshot = await importStaticSnapshot(options.source, options.journal, options.target, { mode: 'live', now, signal: controller.signal, progress: (phase, completed, total) => { if (alive && !controller.signal.aborted) options.onProgress?.({ phase, completed, total }); } });
      if (alive && !controller.signal.aborted) options.onSuccess(snapshot);
    } catch { if (alive && !controller.signal.aborted) { lastAttempt = now.getTime(); options.onError(); } }
    finally { if (alive) options.onBusy(false); running = undefined; }
  };
  return { check, dispose: () => { alive = false; running?.abort(); } };
}
