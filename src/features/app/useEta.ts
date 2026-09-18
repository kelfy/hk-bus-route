import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useFocusEffect } from 'expo-router';
import { focusManager, onlineManager, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Operator } from '../../domain/models';
import { fixtureClock } from '../../data/repositories/fixtureEtaRepository';
import { etaQueryOptions } from './etaQueries';
import { useAppStore } from './store';
export function useEta(operator: Operator, stopId: string) {
  const mode = useAppStore(state => state.transport); const cacheReady = useAppStore(state => state.etaCacheReady); const client = useQueryClient();
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  const foreground = useSyncExternalStore(listener => focusManager.subscribe(listener), () => focusManager.isFocused(), () => true);
  const online = useSyncExternalStore(listener => onlineManager.subscribe(listener), () => onlineManager.isOnline(), () => true);
  const key = etaQueryOptions(operator, stopId, mode).queryKey;
  const query = useQuery({ ...etaQueryOptions(operator, stopId, mode, () => client.getQueryData(key)), enabled: cacheReady && focused && foreground, subscribed: focused, refetchInterval: mode === 'live' && focused && foreground ? 30_000 : false, refetchIntervalInBackground: false });
  const [, tick] = useState(0);
  useEffect(() => { if (!focused || !foreground || mode === 'fixtures') return; const timer = setInterval(() => tick(value => value + 1), 5_000); return () => clearInterval(timer); }, [focused, foreground, mode]);
  return { ...query, now: mode === 'fixtures' ? new Date(fixtureClock) : new Date(), online, mode };
}
