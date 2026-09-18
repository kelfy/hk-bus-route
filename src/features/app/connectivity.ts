interface ConnectionState { isConnected?: boolean; isInternetReachable?: boolean }
export interface ConnectionSource { read(): Promise<ConnectionState>; subscribe(listener: (state: ConnectionState) => void): () => void }
export function connected(state: ConnectionState): boolean | undefined {
  if (state.isConnected === false || state.isInternetReachable === false) return false;
  if (state.isConnected === true || state.isInternetReachable === true) return true;
  return undefined;
}
/** A slow initial read must never override a newer connectivity event. Unknown is not offline. */
export function bindConnectivity(source: ConnectionSource, update: (online: boolean) => void) {
  let alive = true; let revision = 0;
  const apply = (state: ConnectionState) => { const online = connected(state); if (alive && online !== undefined) update(online); };
  const unsubscribe = source.subscribe(state => { revision++; apply(state); });
  const refresh = async () => { const request = ++revision; try { const state = await source.read(); if (request === revision) apply(state); } catch { /* Failed OS inspection is not evidence of an offline device. */ } };
  void refresh();
  return { refresh, dispose: () => { alive = false; revision++; unsubscribe(); } };
}
