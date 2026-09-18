import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../../ui/theme';
import { useAppStore } from './store';
export function AppProvider({ children }: { children: ReactNode }) {
  const mode = useAppStore(state => state.mode);
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const change = (state: string) => { focusManager.setFocused(state === 'active'); if (state !== 'active') void client.cancelQueries({ queryKey: ['eta'] }); };
    if (AppState.currentState) change(AppState.currentState);
    const subscription = AppState.addEventListener('change', change); return () => subscription.remove();
  }, [client]);
  return <QueryClientProvider client={client}><ThemeProvider mode={mode}>{children}</ThemeProvider></QueryClientProvider>;
}
