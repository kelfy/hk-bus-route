import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { fixtureRoutes, fixtureRouteStops, fixtureStops } from '../../data/repositories/fixtureStaticData';
import { copy } from '../../i18n';
import { OperatorChip } from '../../ui/OperatorChip';
import { usePalette } from '../../ui/theme';
import { useAppStore } from '../app/store';
import { AppButton, AppCard, AppPage, AppText } from '../app/ui';
const previews: Record<string, string> = { 'kmb:1A:O:1': 'kmb1a', 'ctb:1:O': 'ctb1', 'ctb:1:I': 'ctb1in', 'ctb:A11:I': 'a11' };
export function RouteDetailScreen({ id }: { id: string }) {
  const lang = useAppStore(state => state.lang); const p = usePalette(); const route = fixtureRoutes.find(route => route.id === id);
  const sequence = fixtureRouteStops.filter(item => item.routeId === id).sort((a, b) => a.sequence - b.sequence);
  return <AppPage title={route ? `${route.code} · ${route.destination[lang]}` : copy(lang, 'demoRoute')}>
    {route && <OperatorChip operator={route.operator} />}
    {!!previews[id] && <AppButton onPress={() => router.push({ pathname: '/demo/[page]', params: { page: 'route', route: previews[id] } })}><AppText>{copy(lang, 'appRouteMapDemo')}</AppText></AppButton>}
    {!route || !sequence.length ? <AppCard><AppText muted>{copy(lang, 'appRouteUnavailable')}</AppText></AppCard> : <AppCard><View>{sequence.map((item, index) => { const stop = fixtureStops.find(stop => stop.id === item.stopId); return <View key={`${item.stopId}:${item.sequence}`} style={{ position: 'relative', minHeight: 64, paddingLeft: 24, paddingVertical: 8 }}>
      <View pointerEvents="none" accessible={false} style={{ position: 'absolute', left: 7, top: index === 0 ? 32 : 0, bottom: index === sequence.length - 1 ? 32 : 0, width: 2, backgroundColor: p.accent }} /><View pointerEvents="none" accessible={false} style={{ position: 'absolute', left: 5, top: 29, width: 6, height: 6, borderRadius: 3, backgroundColor: p.textSecondary }} />
      {stop ? <Pressable accessibilityRole="button" accessibilityLabel={`${item.sequence} ${stop.name[lang]}`} onPress={() => router.push({ pathname: '/stop/[id]', params: { id: stop.id, route: route.id, seq: item.sequence } })} style={{ minHeight: 48, justifyContent: 'center' }}><AppText>{`${item.sequence}. ${stop.name[lang]}`}</AppText></Pressable> : <AppText muted>{copy(lang, 'appUnavailableStop')}</AppText>}
    </View>; })}</View></AppCard>}
    <AppText size={11} muted>{copy(lang, 'appCatalogue')}</AppText>
  </AppPage>;
}
