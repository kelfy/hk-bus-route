import { ServiceNotices } from '../app/ServiceNotices';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { Stop } from '../../domain/models';
import { groupEtas } from '../../domain/eta';
import { timestampMillis } from '../../domain/etaTime';
import { copy } from '../../i18n';
import { OperatorChip } from '../../ui/OperatorChip';
import { FreshnessLine } from '../../ui/FreshnessLine';
import { useAppStore } from '../app/store';
import { AppButton, AppCard, AppText, EtaSkeleton } from '../app/ui';
import { useEta } from '../app/useEta';
import { EtaRow } from './EtaRow';
export function StopCard({ stop, visible = true }: { stop: Stop; visible?: boolean }) {
  const lang = useAppStore(state => state.lang); const query = useEta(stop.operator, stop.id, visible);
  const groups = groupEtas(query.data?.etas ?? [], query.now).slice(0, 3);
  const ages = (query.data?.etas ?? []).map(eta => eta.dataTimestamp === null ? null : (query.now.getTime() - timestampMillis(eta.dataTimestamp)) / 1000);
  const age = ages.some(value => value === null) || !ages.length ? null : Math.max(...ages.filter((value): value is number => value !== null));
  return <AppCard><Pressable accessibilityRole="button" accessibilityLabel={stop.name[lang]} onPress={() => router.push({ pathname: '/stop/[id]', params: { id: stop.id } })} style={{ minHeight: 44, justifyContent: 'center' }}><AppText>{stop.name[lang]}</AppText></Pressable><OperatorChip operator={stop.operator} />
    {query.mode === 'live' && !query.online && <AppText size={13} muted>{copy(lang, query.data ? 'demoSaved' : 'appOfflineFirst')}</AppText>}
    {!query.data && query.isPending && !query.isError && query.online ? <EtaSkeleton /> : groups.map((group, index) => <Pressable key={`${group.routeId}:${group.stopSequence}`} accessibilityRole="button" accessibilityLabel={`${group.arrivals[0].routeCode} ${group.arrivals[0].destination[lang]}`} onPress={() => router.push({ pathname: '/stop/[id]', params: { id: stop.id, route: group.routeId, seq: group.stopSequence } })}><EtaRow eta={group.arrivals[0]} now={query.now} emphasis={index === 0} /></Pressable>)}
    {query.isError && <View accessibilityLiveRegion="polite"><AppText size={13} warn>{copy(lang, query.data ? 'appServiceSaved' : 'appServiceError')}</AppText><AppButton onPress={() => void query.refetch()}><AppText size={13}>{copy(lang, 'appRetry')}</AppText></AppButton></View>}
    {!!query.data?.failures.length && <AppText size={13} warn>{copy(lang, 'appPartialError')}</AppText>}
    <ServiceNotices services={query.data?.services} />
    {query.data && !groups.length && !query.isError && <AppText size={15} muted>{copy(lang, 'demoNoService')}</AppText>}
    {query.data && <FreshnessLine ageSeconds={age} lang={lang} />}
  </AppCard>;
}
