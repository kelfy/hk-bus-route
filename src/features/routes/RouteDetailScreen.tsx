import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useCatalogue } from '../app/useCatalogue';
import { canonicalRouteStops, routeBounds, type RouteMapStop } from '../../domain/routeMap';
import { toGeoJSON } from '../../domain/mapStops';
import type { Route } from '../../domain/models';
import { copy } from '../../i18n';
import { OperatorChip } from '../../ui/OperatorChip';
import { usePalette } from '../../ui/theme';
import { radius } from '../../ui/tokens/space';
import { useAppStore } from '../app/store';
import { AppButton, AppCard, AppPage, AppText, EtaSkeleton } from '../app/ui';
import { StopMap } from '../nearby/StopMap';
import type { CameraTarget } from '../nearby/mapStyle';
import { RouteArrivals } from './RouteArrivals';
const StableStopMap = memo(StopMap);
const ignoreBounds = () => {};
export function RouteDetailScreen({ id }: { id: string }) {
  const lang = useAppStore(state => state.lang); const catalogue = useCatalogue();
  if (!catalogue.ready) return <AppPage showCatalogueStatus={false} title={copy(lang, 'demoRoute')}><EtaSkeleton /></AppPage>;
  const route = catalogue.routes.find(route => route.id === id);
  const joins = catalogue.routeStops.filter(item => item.routeId === id);
  if (!route || !joins.length) return <AppPage showCatalogueStatus={false} title={route ? `${route.code} · ${route.destination[lang]}` : copy(lang, 'demoRoute')}><AppCard><AppText muted>{copy(lang, catalogue.metadata.emptyRouteIds.includes(id) ? 'appRouteEmpty' : 'appRouteUnavailable')}</AppText></AppCard></AppPage>;
  return <MappedRoute key={route.id} route={route} />;
}
function MappedRoute({ route }: { route: Route }) {
  const catalogue = useCatalogue(); const lang = useAppStore(state => state.lang); const p = usePalette();
  const stops = useMemo(() => canonicalRouteStops(route.id, catalogue.routeStops, catalogue.stops), [route.id, catalogue.routeStops, catalogue.stops]); const bounds = useMemo(() => routeBounds(stops), [stops]); const data = useMemo(() => toGeoJSON(stops), [stops]);
  const [selectedId, setSelectedId] = useState<string>(); const [expandedId, setExpandedId] = useState<string>(); const [error, setError] = useState(false); const [reset, setReset] = useState(0); const [target, setTarget] = useState<CameraTarget>();
  const [initialCamera] = useState<CameraTarget>(() => ({ longitude: (bounds[0] + bounds[2]) / 2, latitude: (bounds[1] + bounds[3]) / 2, zoom: 11, revision: 0 }));
  const camera = target ?? initialCamera;
  const selected = stops.find(stop => stop.id === selectedId); const list = useRef<ScrollView>(null); const positions = useRef<Record<string, number>>({});
  const selectPin = useCallback((id: string) => { if (!stops.some(stop => stop.id === id)) return; setSelectedId(id); setExpandedId(id); list.current?.scrollTo({ y: positions.current[id] ?? 0, animated: false }); }, [stops]);
  const selectRow = (stop: RouteMapStop) => { setSelectedId(stop.id); setExpandedId(current => current === stop.id ? undefined : stop.id); setTarget(current => ({ longitude: stop.longitude, latitude: stop.latitude, zoom: 16, revision: (current?.revision ?? 0) + 1 })); };
  const onMapError = useCallback(() => setError(true), []); const onMapReady = useCallback(() => setError(false), []);
  const alternate = catalogue.routes.find(item => item.operator === route.operator && item.code === route.code && item.serviceType === route.serviceType && (route.operator !== 'MTRBUS' || item.referenceId === route.referenceId) && item.direction !== route.direction && catalogue.routeStops.some(join => join.routeId === item.id));
  return <AppPage showCatalogueStatus={false} title={`${route.code} · ${route.destination[lang]}`}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><OperatorChip operator={route.operator} />{route.serviceType !== undefined && route.serviceType !== 1 && <AppText size={13} muted>{copy(lang, 'appSpecialService', { number: route.serviceType })}</AppText>}<View style={{ flex: 1 }} /><AppButton onPress={() => { setTarget(undefined); setReset(value => value + 1); }}><AppText size={13}>{copy(lang, 'routeFit')}</AppText></AppButton></View>
    {route.serviceName && <AppText size={13} muted>{route.serviceName[lang]}</AppText>}
    {alternate && <AppButton onPress={() => router.replace({ pathname: '/route/[id]', params: { id: alternate.id } })}><AppText size={13}>{`${copy(lang, 'appSwitchDirection')} ${alternate.destination[lang]}`}</AppText></AppButton>}
    <AppText size={13} muted>{copy(lang, 'routeHint')}</AppText>
    <View testID="route-map" style={{ height: 320, borderRadius: radius.card, borderWidth: 1, borderColor: p.border, overflow: 'hidden', backgroundColor: p.surfaceRaised }}>
      <StableStopMap key={`${route.id}:${reset}:${lang}`} data={data} routeBounds={bounds} selectedId={selectedId} camera={camera} onSelect={selectPin} onBounds={ignoreBounds} onError={onMapError} onReady={onMapReady} zoomInLabel={copy(lang, 'mapZoomIn')} zoomOutLabel={copy(lang, 'mapZoomOut')} accessibilityLabel={copy(lang, 'routeFull')} nativeMessage={copy(lang, 'mapNative')} />
      {selected && <View style={{ pointerEvents: 'none', position: 'absolute', top: 12, left: 12, right: 52, borderRadius: 10, backgroundColor: p.surface, padding: 12 }}><AppText size={13}>{`${selected.seq}. ${selected.names[lang]}`}</AppText></View>}
    </View>
    {error && <AppText size={13} warn>{copy(lang, 'routeLoadError')}</AppText>}
    <AppText size={22}>{copy(lang, 'routeCount', { count: stops.length })}</AppText>
    <ScrollView ref={list} nestedScrollEnabled style={{ maxHeight: 420, borderRadius: radius.card, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface }}>
      {stops.map((stop, index) => <View key={stop.id} onLayout={event => { positions.current[stop.id] = event.nativeEvent.layout.y; }} style={{ borderBottomWidth: 1, borderColor: p.border, padding: 16, gap: 12, backgroundColor: selectedId === stop.id ? p.surfaceRaised : p.surface }}>
        <View accessible={false} style={{ pointerEvents: 'none', position: 'absolute', left: 24, top: 0, bottom: 0, width: 16 }}>
          {index > 0 && <View style={{ position: 'absolute', left: 7, top: 0, height: 38, width: 2, backgroundColor: p.accent }} />}
          {index < stops.length - 1 && <View style={{ position: 'absolute', left: 7, top: 38, bottom: -1, width: 2, backgroundColor: p.accent }} />}
          <View style={{ position: 'absolute', left: 5, top: 35, width: 6, height: 6, borderRadius: 3, backgroundColor: selectedId === stop.id ? p.accent : p.textSecondary }} />
        </View>
        <View style={{ marginLeft: 32, gap: 12 }}><Pressable testID={`route-stop-${stop.seq}`} accessibilityRole="button" accessibilityLabel={`${stop.seq} ${stop.names[lang]}`} accessibilityState={{ expanded: expandedId === stop.id, selected: selectedId === stop.id }} onPress={() => selectRow(stop)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }}><AppText size={13}>{stop.seq}</AppText><View style={{ flex: 1 }}><AppText>{stop.names[lang]}</AppText></View></Pressable>
          {expandedId === stop.id && <View testID={`route-arrivals-${stop.seq}`}><RouteArrivals stop={catalogue.stops.find(item => item.id === `${stop.operator.toLowerCase()}:${stop.sourceId}`)!} route={route} sequence={stop.seq} /></View>}
        </View>
      </View>)}
    </ScrollView>
    <AppText size={11} muted>{copy(lang, catalogue.metadata.coverage === 'production' ? 'appProductionCatalogue' : 'appCatalogue')}</AppText>
  </AppPage>;
}
