import { ServiceNotices } from '../app/ServiceNotices';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCatalogue } from '../app/useCatalogue';
import { attribution } from '../../i18n/attribution';
import { copy } from '../../i18n';
import { countdown, groupEtas } from '../../domain/eta';
import { timestampMillis } from '../../domain/etaTime';
import { Countdown } from '../../ui/Countdown';
import { FreshnessLine } from '../../ui/FreshnessLine';
import { RoutePill } from '../../ui/RoutePill';
import { usePalette } from '../../ui/theme';
import { space } from '../../ui/tokens/space';
import { AppButton, AppCard, AppPage, AppText, EtaSkeleton } from '../app/ui';
import { useAppStore } from '../app/store';
import { useEta } from '../app/useEta';
import { EtaRow } from '../home/EtaRow';
import type { Stop } from '../../domain/models';
export function StopDetailScreen({ id, routeId, sequence }: { id: string; routeId?: string; sequence?: string }) {
  const lang = useAppStore(state => state.lang); const catalogue = useCatalogue();
  if (!catalogue.ready) return <AppPage title={copy(lang, 'demoStop')}><EtaSkeleton /></AppPage>;
  const stop = catalogue.stops.find(stop => stop.id === id);
  if (!stop || (stop.operator !== 'KMB' && stop.operator !== 'CTB' && stop.operator !== 'MTRBUS')) return <AppPage title={copy(lang, 'demoStop')}><AppText muted>{copy(lang, 'appUnavailableStop')}</AppText></AppPage>;
  return <LoadedStop stop={stop} routeId={routeId} sequence={sequence} />;
}
function LoadedStop({ stop, routeId, sequence }: { stop: Stop; routeId?: string; sequence?: string }) {
  const catalogue = useCatalogue(); const lang = useAppStore(state => state.lang); const transport = useAppStore(state => state.transport); const cacheError = useAppStore(state => state.etaCacheError); const pins = useAppStore(state => state.pins); const pinsReady = useAppStore(state => state.pinsReady); const togglePin = useAppStore(state => state.togglePin); const p = usePalette();
  const query = useEta(stop.operator, stop.id); const groups = groupEtas(query.data?.etas ?? [], query.now);
  const sequenceNumber = sequence === undefined ? undefined : Number(sequence);
  const chosen = routeId ? groups.find(group => group.routeId === routeId && (sequenceNumber === undefined || group.stopSequence === sequenceNumber)) : groups[0];
  const hero = chosen?.arrivals[0]; const requestedRoute = catalogue.routes.find(route => route.id === routeId);
  return <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }}>
    <View style={{ padding: space.gutter, gap: 12, width: '100%', maxWidth: space.maxContentWidth, alignSelf: 'center' }}><View style={{ flexDirection: 'row', gap: 12 }}><AppButton onPress={() => router.canGoBack() ? router.back() : router.replace('/')}><AppText size={13}>{copy(lang, 'back')}</AppText></AppButton><View style={{ flex: 1 }} /><AppButton onPress={() => router.push('/about')}><AppText size={13}>{copy(lang, 'demoAbout')}</AppText></AppButton></View><AppText size={22}>{stop.name[lang]}</AppText><AppText size={11} muted>{copy(lang, transport === 'fixtures' ? 'appSample' : 'appRefreshCadence')}</AppText></View>
    <ScrollView refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={p.accent} />} contentContainerStyle={{ padding: space.gutter, gap: space.sectionGap, width: '100%', maxWidth: space.maxContentWidth, alignSelf: 'center', paddingBottom: space.bottomInset }}>
      {cacheError && <AppText size={13} warn>{copy(lang, 'appCacheSaveError')}</AppText>}
      {transport === 'live' && !query.online && <AppText size={13} muted>{copy(lang, query.data ? 'demoSaved' : 'appOfflineFirst')}</AppText>}
      {!query.data && query.isPending && !query.isError && query.online && <EtaSkeleton />}
      {(query.isError || !!query.data?.failures.length) && <AppCard><AppText size={13} warn>{copy(lang, query.data ? 'appServiceSaved' : 'appServiceError')}</AppText><AppButton onPress={() => void query.refetch()}><AppText>{copy(lang, 'appRetry')}</AppText></AppButton></AppCard>}
      <ServiceNotices services={query.data?.services} />
      {hero ? <AppCard><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Pressable accessibilityRole="button" accessibilityLabel={hero.routeCode} onPress={() => router.push({ pathname: '/route/[id]', params: { id: hero.routeId } })}><RoutePill code={hero.routeCode} /></Pressable><View style={{ flex: 1 }} /><Countdown minutes={countdown(hero, query.now)} lang={lang} /></View><AppText>{hero.destination[lang]}</AppText>{hero.remark?.[lang] && <AppText size={13} warn>{hero.remark[lang]}</AppText>}
        <AppText size={13} muted>{copy(lang, 'nextThree')}</AppText>{chosen!.arrivals.slice(1, 3).map(eta => <View key={eta.arrivalSequence}><AppText size={11} muted>{copy(lang, 'arrivalNumber', { number: eta.arrivalSequence })}</AppText><EtaRow eta={eta} now={query.now} /></View>)}<FreshnessLine ageSeconds={hero.dataTimestamp === null ? null : (query.now.getTime() - timestampMillis(hero.dataTimestamp)) / 1000} lang={lang} />
      </AppCard> : query.data && !query.isError ? <AppCard>{requestedRoute && <AppText>{`${requestedRoute.code} · ${requestedRoute.destination[lang]}`}</AppText>}<AppText muted>{copy(lang, 'demoNoService')}</AppText></AppCard> : null}
      {groups.filter(group => group !== chosen).map(group => <AppCard key={`${group.routeId}:${group.stopSequence}`}><AppText size={15}>{`${group.arrivals[0].routeCode} · ${group.arrivals[0].destination[lang]}`}</AppText>{group.arrivals.slice(0, 3).map(eta => <EtaRow key={eta.arrivalSequence} eta={eta} now={query.now} />)}</AppCard>)}
      <AppButton testID="stop-pin" disabled={!pinsReady} selected={pins.includes(stop.id)} onPress={() => togglePin(stop.id)}><AppText>{copy(lang, pins.includes(stop.id) ? 'demoUnpin' : 'demoPin')}</AppText></AppButton><AppButton testID="stop-refresh" onPress={() => void query.refetch()}><AppText>{copy(lang, 'appRefresh')}</AppText></AppButton><AppText size={11} muted>{attribution}</AppText>
    </ScrollView>
  </SafeAreaView>;
}
