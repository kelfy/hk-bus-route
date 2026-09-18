import { ServiceNotices } from '../app/ServiceNotices';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { Route, Stop } from '../../domain/models';
import { groupEtas } from '../../domain/eta';
import { timestampMillis } from '../../domain/etaTime';
import { copy } from '../../i18n';
import { FreshnessLine } from '../../ui/FreshnessLine';
import { useAppStore } from '../app/store';
import { useEta } from '../app/useEta';
import { AppButton, AppText, EtaSkeleton } from '../app/ui';
import { EtaRow } from '../home/EtaRow';
/** Mounted for one expanded occurrence only: opening a route never fans out to every stop. */
export function RouteArrivals({ stop, route, sequence }: { stop: Stop; route: Route; sequence: number }) {
  const lang = useAppStore(state => state.lang); const query = useEta(stop.operator, stop.id);
  const group = groupEtas(query.data?.etas ?? [], query.now).find(group => group.routeId === route.id && group.stopSequence === sequence);
  const first = group?.arrivals[0];
  return <View style={{ gap: 12 }}>
    <AppText size={11} muted>{copy(lang, query.mode === 'fixtures' ? 'appSample' : 'appRefreshCadence')}</AppText>
    {query.mode === 'live' && !query.online && <AppText size={13} muted>{copy(lang, query.data ? 'demoSaved' : 'appOfflineFirst')}</AppText>}
    {!query.data && query.isPending && !query.isError && (query.online || query.mode === 'fixtures') && <EtaSkeleton />}
    {(query.isError || !!query.data?.failures.length) && <><AppText size={13} warn>{copy(lang, query.data ? 'appServiceSaved' : 'appServiceError')}</AppText><AppButton onPress={() => void query.refetch()}><AppText size={13}>{copy(lang, 'appRetry')}</AppText></AppButton></>}
    <ServiceNotices services={query.data?.services.filter(service => service.routeId === route.id && service.stopSequence === sequence)} />
    {group ? <><AppText size={13} muted>{copy(lang, 'nextThree')}</AppText>{group.arrivals.slice(0, 3).map(eta => <View key={eta.arrivalSequence}><AppText size={11} muted>{copy(lang, 'arrivalNumber', { number: eta.arrivalSequence })}</AppText><EtaRow eta={eta} now={query.now} /></View>)}{first && <FreshnessLine ageSeconds={first.dataTimestamp === null ? null : (query.now.getTime() - timestampMillis(first.dataTimestamp)) / 1000} lang={lang} />}</> : query.data && !query.isError ? <AppText muted>{copy(lang, 'demoNoService')}</AppText> : null}
    <AppButton onPress={() => router.push({ pathname: '/stop/[id]', params: { id: stop.id, route: route.id, seq: sequence } })}><AppText size={13}>{copy(lang, 'demoStop')}</AppText></AppButton>
  </View>;
}
