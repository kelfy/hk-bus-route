import type { StaticSnapshot, StaticSnapshotStorage } from '../../data/cache/staticSnapshot';
import { fetchProxyCatalogueUpdate, type ProxyCatalogueOptions } from '../../data/adapters/proxyCatalogue';

export interface ProxyRefreshOptions {
  baseUrl: string; target: StaticSnapshotStorage; foreground: () => boolean; online: () => boolean;
  fetchOptions?: ProxyCatalogueOptions; onSuccess: (snapshot: StaticSnapshot) => void; onError: () => void; onBusy: (busy: boolean) => void;
}
export function proxyCatalogueRefresh(options: ProxyRefreshOptions) {
  let alive = true; let running: AbortController | undefined; let lastAttempt: number | undefined; let manifestEtag = options.fetchOptions?.manifestEtag;
  const check = async (force = false) => {
    if (!alive) return; if (!options.foreground() || !options.online()) { running?.abort(); return; } if (running) return;
    const now = Date.now(); if (!force && lastAttempt !== undefined && now - lastAttempt < 300_000) return;
    const controller = new AbortController(); running = controller;
    try {
      const current = options.target.metadata ? await options.target.metadata() : (await options.target.load())?.metadata; if (!alive || controller.signal.aborted) return;
      lastAttempt = now; options.onBusy(true);
      const update = await fetchProxyCatalogueUpdate(options.baseUrl, { ...options.fetchOptions, currentVersion: current?.version, manifestEtag, signal: controller.signal });
      manifestEtag = update.manifestEtag;
      const snapshot = update.snapshot;
      if (snapshot && alive && !controller.signal.aborted) { await options.target.replace(snapshot); if (alive && !controller.signal.aborted) options.onSuccess(snapshot); }
    } catch { if (alive && !controller.signal.aborted) { lastAttempt = now; options.onError(); } }
    finally { if (alive) options.onBusy(false); running = undefined; }
  };
  return { check, dispose: () => { alive = false; running?.abort(); } };
}
