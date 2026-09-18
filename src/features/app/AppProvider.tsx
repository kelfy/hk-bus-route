import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { focusManager, onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { bindConnectivity } from './connectivity';
import { ThemeProvider } from '../../ui/theme';
import { getEtaCacheStorage } from '../../data/cache/etaCacheStorage';
import { connectEtaPersistence } from './etaPersistence';
import { getPinStorage } from '../../data/cache/pinStorage';
import { connectPinPersistence } from './pinPersistence';
import { useAppStore } from './store';
export function AppProvider({ children }: { children: ReactNode }) {
  const mode = useAppStore(state => state.mode);
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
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
  return <QueryClientProvider client={client}><ThemeProvider mode={mode}>{children}</ThemeProvider></QueryClientProvider>;
}
