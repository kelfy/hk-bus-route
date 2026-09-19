import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, TextInput, View } from 'react-native';
import { stopsInBounds, type Bounds } from '../../data/adapters/mapStops';
import { toGeoJSON, type MapStop } from '../../domain/mapStops';
import { groupEtas } from '../../domain/eta';
import { search } from '../../domain/search';
import { attribution } from '../../i18n/attribution';
import { copy } from '../../i18n';
import { OperatorChip } from '../../ui/OperatorChip';
import { RoutePill } from '../../ui/RoutePill';
import { usePalette } from '../../ui/theme';
import { radius } from '../../ui/tokens/space';
import { AppButton, AppCard, AppPage, AppText, EtaSkeleton } from '../app/ui';
import { useAppStore } from '../app/store';
import { useCatalogue } from '../app/useCatalogue';
import { useEta } from '../app/useEta';
import { EtaRow } from '../home/EtaRow';
import { StopMap } from './StopMap';
import type { CameraTarget } from './mapStyle';
import { catalogueMapStops } from './catalogueStops';
const hongKong: CameraTarget = { longitude: 114.17, latitude: 22.32, zoom: 10.5, revision: 0 };
const central = { longitude: 114.1588, latitude: 22.2819 };

export function CatalogueMapScreen() {
  const catalogue = useCatalogue(); const lang = useAppStore(state => state.lang); const p = usePalette();
  const stops = useMemo(() => catalogueMapStops(catalogue.snapshot), [catalogue.snapshot]); const data = useMemo(() => toGeoJSON(stops), [stops]);
  const [bounds, setBounds] = useState<Bounds | null>(null); const [selectedId, setSelectedId] = useState<string>(); const [camera, setCamera] = useState(hongKong); const [error, setError] = useState(false); const [ready, setReady] = useState(false); const [query, setQuery] = useState('');
  const visible = useMemo(() => bounds ? stopsInBounds(stops, bounds) : [], [bounds, stops]); const selected = catalogue.stops.find(stop => stop.id === selectedId);
  const matches = useMemo(() => query.trim() ? search(query, catalogue.index, 1_000).filter(result => result.kind === 'stop').slice(0, 8) : [], [catalogue.index, query]);
  const focus = (stop: MapStop) => { setSelectedId(stop.id); setCamera(current => ({ longitude: stop.longitude, latitude: stop.latitude, zoom: 16, revision: current.revision + 1 })); };
  const move = (longitude: number, latitude: number, zoom: number) => { setSelectedId(undefined); setCamera(current => ({ longitude, latitude, zoom, revision: current.revision + 1 })); };
  return <AppPage title={copy(lang, 'demoNearby')} back={false}>
    <AppText size={13} muted>{copy(lang, 'appNearbyHint')}</AppText>
    <TextInput testID="nearby-search-input" accessibilityLabel={copy(lang, 'appNearbySearch')} placeholder={copy(lang, 'appNearbySearch')} placeholderTextColor={p.textSecondary} value={query} onChangeText={setQuery} autoCapitalize="none" style={{ minHeight: 52, backgroundColor: p.surface, color: p.textPrimary, borderWidth: 1, borderColor: p.border, borderRadius: 10, padding: 16, fontSize: 17 }} />
    {!!query.trim() && !matches.length && <AppText muted>{copy(lang, 'demoNoResults')}</AppText>}
    {!!matches.length && <View style={{ gap: 8 }}>{matches.map(result => <AppButton testID={`nearby-search-result-${result.id}`} key={result.id} onPress={() => focus(stops.find(stop => stop.id === result.id)!)}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1 }}><AppText>{result.stop.name[lang]}</AppText></View><OperatorChip operator={result.stop.operator} /></View></AppButton>)}</View>}
    <View style={{ flexDirection: 'row', gap: 12 }}><AppButton testID="nearby-show-hong-kong" onPress={() => move(hongKong.longitude, hongKong.latitude, hongKong.zoom)}><AppText size={13}>{copy(lang, 'appNearbyAll')}</AppText></AppButton><AppButton testID="nearby-show-central" onPress={() => move(central.longitude, central.latitude, 15)}><AppText size={13}>{copy(lang, 'mapCentral')}</AppText></AppButton></View>
    <View testID="nearby-map" style={{ height: 420, borderRadius: radius.card, borderWidth: 1, borderColor: p.border, overflow: 'hidden', backgroundColor: p.surfaceRaised }}>
      <StopMap data={data} cluster zoomInLabel={copy(lang, 'mapZoomIn')} zoomOutLabel={copy(lang, 'mapZoomOut')} camera={camera} onSelect={setSelectedId} onBounds={setBounds} onError={() => setError(true)} onReady={() => { setReady(true); setError(false); }} accessibilityLabel={copy(lang, 'demoNearby')} nativeMessage={copy(lang, 'mapNative')} />
      {selected && <View style={{ pointerEvents: 'none', position: 'absolute', top: 12, left: 12, right: 52, borderRadius: 10, backgroundColor: p.surface, padding: 12 }}><AppText size={13}>{selected.name[lang]}</AppText></View>}
    </View>
    {(!ready || error) && <AppText size={13} warn={error}>{copy(lang, error ? 'mapError' : 'mapLoading')}</AppText>}
    <AppText size={13} muted>{copy(lang, 'appNearbyVisible', { count: visible.length })}</AppText>
    {selected && <SelectedStop id={selected.id} />}
    <AppText size={22}>{copy(lang, 'appNearbyList')}</AppText>
    {ready && !visible.length && <AppText muted>{copy(lang, 'mapNothing')}</AppText>}
    <View style={{ gap: 12 }}>{visible.slice(0, 20).map(stop => <Pressable testID={`nearby-stop-${stop.id}`} key={stop.id} accessibilityRole="button" accessibilityLabel={stop.names[lang]} accessibilityState={{ selected: stop.id === selectedId }} onPress={() => focus(stop)} style={{ minHeight: 52, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: stop.id === selectedId ? p.accent : p.border, backgroundColor: p.surface, flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1 }}><AppText>{stop.names[lang]}</AppText></View><OperatorChip operator={stop.operator} /></Pressable>)}</View>
    <AppText size={11} muted>{copy(lang, 'appNearbyScope')}</AppText><AppText size={11} muted>{attribution}</AppText>
  </AppPage>;
}

function SelectedStop({ id }: { id: string }) {
  const catalogue = useCatalogue(); const lang = useAppStore(state => state.lang); const stop = catalogue.stops.find(item => item.id === id)!; const query = useEta(stop.operator, stop.id); const groups = groupEtas(query.data?.etas ?? [], query.now);
  return <AppCard><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1 }}><AppText size={22}>{stop.name[lang]}</AppText></View><OperatorChip operator={stop.operator} /></View>
    {!query.data && query.isPending && !query.isError && <EtaSkeleton />}
    {(query.isError || !!query.data?.failures.length) && <AppText size={13} warn>{copy(lang, query.data ? 'appPartialError' : 'appServiceError')}</AppText>}
    {query.data && !groups.length && <AppText muted>{copy(lang, 'demoNoService')}</AppText>}
    {groups.slice(0, 3).map(group => <View testID={`nearby-arrivals-${group.routeId}`} key={`${group.routeId}:${group.stopSequence}`} style={{ gap: 8 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><RoutePill code={group.arrivals[0].routeCode} /><AppText size={13}>{group.arrivals[0].destination[lang]}</AppText></View>{group.arrivals.slice(0, 3).map(eta => <EtaRow key={eta.arrivalSequence} eta={eta} now={query.now} />)}</View>)}
    <AppButton testID="nearby-open-stop" onPress={() => router.push({ pathname: '/stop/[id]', params: { id: stop.id } })}><AppText>{copy(lang, 'appNearbyOpenStop')}</AppText></AppButton>
  </AppCard>;
}
