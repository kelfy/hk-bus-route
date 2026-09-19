import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { focusManager, onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { bindConnectivity } from './connectivity';
import { widgetSync } from '../widgets/widgetSync';
import { widgetSupported, publishWidget } from '../widgets/widgetBridge';
import { ThemeProvider, palettes } from '../../ui/theme';
import { getStaticStorage } from '../../data/cache/staticStorage';
import { liveStaticSource } from '../../data/repositories/liveStaticSource';
import { catalogueRefresh } from './catalogueRefresh';
import { proxyCatalogueRefresh } from './proxyCatalogueRefresh';
import { loadCatalogue } from '../../data/repositories/loadCatalogue';
import { developmentCatalogue, productionBootstrap } from '../../data/repositories/staticCatalogue';
import { getEtaCacheStorage } from '../../data/cache/etaCacheStorage';
import { connectEtaPersistence } from './etaPersistence';
import { getPinStorage } from '../../data/cache/pinStorage';
import { connectPinPersistence } from './pinPersistence';
import { useAppStore } from './store';
import { getPreferenceStorage } from '../../data/cache/preferenceStorage';
import { connectPreferencePersistence } from './preferencePersistence';
export function AppProvider({ children }: { children: ReactNode }) {
  const mode = useAppStore(state => state.mode); const transport = useAppStore(state => state.transport); const catalogueReady = useAppStore(state => state.catalogueReady); const catalogueVersion = useAppStore(state => state.catalogue?.metadata.version); const retry = useAppStore(state => state.catalogueRetry); const productionReady = useAppStore(state => state.catalogue?.metadata.coverage === 'production'); const etaCacheReady = useAppStore(state => state.etaCacheReady); const pinsReady = useAppStore(state => state.pinsReady);
  const preferencesReady = useAppStore(state => state.preferencesReady);
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  useEffect(() => {
    let alive = true; let disconnect: (() => void) | undefined;
    getPreferenceStorage().then(storage => { if (!storage) throw new Error('Persistent preferences unavailable'); return connectPreferencePersistence(storage, () => alive); }).then(stop => { if (alive) disconnect = stop; else stop(); }).catch(() => { if (alive) useAppStore.setState({ preferencesReady: true, preferencesError: true }); });
    return () => { alive = false; disconnect?.(); };
  }, []);
  useEffect(() => {
    const connection = bindConnectivity({ read: Network.getNetworkStateAsync, subscribe: listener => { const subscription = Network.addNetworkStateListener(listener); return () => subscription.remove(); } }, online => {
      onlineManager.setOnline(online);
      if (!online) void client.cancelQueries({ predicate: query => query.queryKey[0] === 'eta' && query.queryKey[1] === 'live' });
    });
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void connection.refresh(); });
    return () => { connection.dispose(); subscription.remove(); };
  }, [client]);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const change = (state: string) => { focusManager.setFocused(state === 'active'); if (state !== 'active') void client.cancelQueries({ queryKey: ['eta'] }); };
    if (AppState.currentState) change(AppState.currentState);
    const subscription = AppState.addEventListener('change', change); return () => subscription.remove();
  }, [client]);
  useEffect(() => {
    let alive = true; let disconnect: (() => void) | undefined;
    getPinStorage().then(storage => connectPinPersistence(storage, () => alive)).then(stop => { if (alive) disconnect = stop; else stop(); }).catch(() => { if (alive) useAppStore.setState({ pinsReady: true, pinStorageError: true }); });
    return () => { alive = false; disconnect?.(); };
  }, []);
  useEffect(() => {
    let alive = true; let disconnect: (() => void) | undefined;
    getEtaCacheStorage().then(storage => connectEtaPersistence(client, storage, failed => useAppStore.setState({ etaCacheError: failed }), () => alive)).then(stop => {
      if (alive) { disconnect = stop; useAppStore.setState({ etaCacheReady: true }); } else stop();
    }).catch(() => { if (alive) useAppStore.setState({ etaCacheReady: true, etaCacheError: true }); });
    return () => { alive = false; disconnect?.(); };
  }, [client]);
  useEffect(() => {
    let alive = true;
    useAppStore.setState({ catalogueReady: false, catalogueError: false });
    getStaticStorage(transport).then(storage => loadCatalogue(transport, storage.snapshots)).then(catalogue => {
      if (alive) useAppStore.setState({ catalogue, catalogueReady: true });
    }).catch(() => { if (alive) useAppStore.setState({ catalogue: transport === 'live' ? productionBootstrap ?? developmentCatalogue : developmentCatalogue, catalogueReady: true, catalogueError: true }); });
    return () => { alive = false; };
  }, [transport]);
  const previousVersion = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!catalogueVersion) return;
    if (previousVersion.current && previousVersion.current !== catalogueVersion) void client.invalidateQueries({ queryKey: ['eta', transport] });
    previousVersion.current = catalogueVersion;
  }, [catalogueVersion, client, transport]);
  useEffect(() => {
    if (transport !== 'live' || !catalogueReady || !productionReady) return;
    let alive = true; let dispose: (() => void) | undefined;
    getStaticStorage('live').then(storage => {
      if (!alive) return;
      const common = { target: storage.snapshots, foreground: () => focusManager.isFocused(), online: () => onlineManager.isOnline(), onSuccess: (catalogue: import('../../data/cache/staticSnapshot').StaticSnapshot) => useAppStore.setState({ catalogue, catalogueError: false }), onError: () => useAppStore.setState({ catalogueError: true }), onBusy: (catalogueUpdating: boolean) => useAppStore.setState({ catalogueUpdating, catalogueProgress: undefined }) };
      const backend = process.env.EXPO_PUBLIC_BACKEND_URL;
      const refresh = backend ? proxyCatalogueRefresh({ ...common, baseUrl: backend }) : catalogueRefresh({ ...common, source: liveStaticSource, journal: storage.journal, now: () => new Date(), onProgress: catalogueProgress => useAppStore.setState({ catalogueProgress }) });
      const focus = focusManager.subscribe(() => { void refresh.check(); }); const connection = onlineManager.subscribe(() => { void refresh.check(); });
      dispose = () => { refresh.dispose(); focus(); connection(); }; void refresh.check(retry > 0);
    }).catch(() => { if (alive) useAppStore.setState({ catalogueError: true }); });
    return () => { alive = false; dispose?.(); useAppStore.setState({ catalogueUpdating: false, catalogueProgress: undefined }); };
  }, [catalogueReady, productionReady, transport, retry]);
  useEffect(() => {
    if (!widgetSupported() || !preferencesReady || !catalogueReady || !etaCacheReady || !pinsReady) return;
    const sync = widgetSync({ client, inputs: () => { const state = useAppStore.getState(); return { pins: state.pins, catalogue: state.catalogue ?? developmentCatalogue, lang: state.lang, mode: state.transport, palette: palettes[state.mode] }; }, now: () => new Date(), foreground: () => focusManager.isFocused(), online: () => onlineManager.isOnline(), send: publishWidget, error: widgetError => useAppStore.setState({ widgetError }) });
    const focus = focusManager.subscribe(foreground => { if (foreground) void sync.refresh(); });
    const preferences = useAppStore.subscribe((next, previous) => { if (next.pins !== previous.pins || next.lang !== previous.lang || next.mode !== previous.mode) void sync.refresh(); });
    void sync.refresh(); return () => { sync.dispose(); focus(); preferences(); };
  }, [client, preferencesReady, catalogueReady, etaCacheReady, pinsReady, transport]);
  return <QueryClientProvider client={client}><ThemeProvider mode={mode}>{children}</ThemeProvider></QueryClientProvider>;
}
