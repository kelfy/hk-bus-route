import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useFocusEffect } from 'expo-router';
import { focusManager, onlineManager, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Operator } from '../../domain/models';
import { fixtureClock } from '../../data/repositories/fixtureEtaRepository';
import { etaQueryOptions } from './etaQueries';
import { useCatalogue } from './useCatalogue';
import { useAppStore } from './store';
export function useEta(operator: Operator, stopId: string, visible = true) {
  const mode = useAppStore(state => state.transport); const cacheReady = useAppStore(state => state.etaCacheReady); const client = useQueryClient();
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  const foreground = useSyncExternalStore(listener => focusManager.subscribe(listener), () => focusManager.isFocused(), () => true);
  const online = useSyncExternalStore(listener => onlineManager.subscribe(listener), () => onlineManager.isOnline(), () => true);
  const catalogue = useCatalogue(); const key = etaQueryOptions(operator, stopId, mode).queryKey;
  const query = useQuery({ ...etaQueryOptions(operator, stopId, mode, () => client.getQueryData(key), catalogue.snapshot), enabled: cacheReady && catalogue.ready && focused && foreground && visible, subscribed: focused && visible, refetchInterval: mode === 'live' && focused && foreground && visible ? 30_000 : false, refetchIntervalInBackground: false });
  const [, tick] = useState(0);
  useEffect(() => { if (!focused || !foreground || !visible || mode === 'fixtures') return; const timer = setInterval(() => tick(value => value + 1), 5_000); return () => clearInterval(timer); }, [focused, foreground, mode, visible]);
  return { ...query, now: mode === 'fixtures' ? new Date(operator === 'MTRBUS' && query.data?.etas[0] ? query.data.etas[0].observedAt : fixtureClock) : new Date(), online, mode };
}
