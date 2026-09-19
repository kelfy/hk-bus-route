import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { copy } from '../../i18n';
import { demoRoutes } from '../../data/repositories/demoRoutes';
import { routeBounds } from '../../domain/routeMap';
import { toGeoJSON } from '../../domain/mapStops';
import { useDemo } from '../demo/state';
import { NextArrivals } from '../demo/NextArrivals';
import { StopMap } from '../nearby/StopMap';
import { usePalette } from '../../ui/theme';
import { RoutePill } from '../../ui/RoutePill';
import { OperatorChip } from '../../ui/OperatorChip';
import { radius } from '../../ui/tokens/space';

export function RouteMapScreen({ routeId, stopId }: { routeId?: string; stopId?: string }) {
  const { lang, big } = useDemo(); const p = usePalette();
  const [activeId, setActiveId] = useState(routeId ?? (stopId === '001027' ? 'ctb1' : 'kmb1a'));
  const route = demoRoutes.find(route => route.id === activeId) ?? demoRoutes[0];
  const [selectedId, setSelectedId] = useState<string>(); const [expandedId, setExpandedId] = useState<string>();
  const [error, setError] = useState(false); const [reset, setReset] = useState(0);
  const bounds = useMemo(() => routeBounds(route.stops), [route]);
  const data = useMemo(() => toGeoJSON(route.stops), [route]);
  const [target, setTarget] = useState<{ longitude: number; latitude: number; zoom: number; revision: number }>();
  const camera = useMemo(() => target ?? { longitude: (bounds[0] + bounds[2]) / 2, latitude: (bounds[1] + bounds[3]) / 2, zoom: 11, revision: 0 }, [target, bounds]);
  const selected = route.stops.find(stop => stop.id === selectedId);
  const list = useRef<ScrollView>(null); const positions = useRef<Record<string, number>>({});
  const text = { color: p.textSecondary, fontSize: (lang === 'en' ? 15 : 13) * (big ? 1.35 : 1), lineHeight: 22 };
  const button = { minHeight: 44, padding: 12, borderWidth: 1, borderColor: p.border, borderRadius: 10, backgroundColor: p.surface };
  const switchRoute = (id: string) => { setActiveId(id); setSelectedId(undefined); setExpandedId(undefined); setTarget(undefined); setError(false); positions.current = {}; list.current?.scrollTo({ y: 0, animated: false }); };
  const selectPin = (id: string) => { setSelectedId(id); setExpandedId(undefined); list.current?.scrollTo({ y: positions.current[id] ?? 0, animated: false }); };
  return <View style={{ gap: 16 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{demoRoutes.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.code} · ${item.destination[lang]}`} accessibilityState={{ selected: item.id === route.id }} style={{ ...button, borderColor: item.id === route.id ? p.accent : p.border }} onPress={() => switchRoute(item.id)}><Text style={text}>{`${item.code} · ${copy(lang, item.direction === 'O' ? 'routeOutbound' : 'routeInbound')}`}</Text></Pressable>)}</View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><RoutePill code={route.code} /><OperatorChip operator={route.operator} /><Text style={{ ...text, color: p.textPrimary, flex: 1 }}>{route.destination[lang]}</Text><Pressable accessibilityRole="button" style={button} onPress={() => { setTarget(undefined); setReset(current => current + 1); }}><Text style={text}>{copy(lang, 'routeFit')}</Text></Pressable></View>
    <Text style={text}>{copy(lang, 'routeHint')}</Text>
    <View style={{ height: 320, borderRadius: radius.card, borderWidth: 1, borderColor: p.border, overflow: 'hidden', backgroundColor: p.surfaceRaised }}>
      <StopMap key={`${route.id}:${reset}`} data={data} routeBounds={bounds} selectedId={selectedId} camera={camera} onSelect={selectPin} onBounds={() => {}} onError={() => setError(true)} onReady={() => setError(false)} zoomInLabel={copy(lang, 'mapZoomIn')} zoomOutLabel={copy(lang, 'mapZoomOut')} accessibilityLabel={copy(lang, 'routeFull')} nativeMessage={copy(lang, 'mapNative')} />
      {selected && <View style={{ pointerEvents: 'none', position: 'absolute', top: 12, left: 12, right: 52, borderRadius: 10, backgroundColor: p.surface, padding: 12 }}><Text style={{ ...text, color: p.textPrimary }}>{`${selected.seq}. ${selected.names[lang]}`}</Text></View>}
    </View>
    {error && <Text style={{ ...text, color: p.warn }}>{copy(lang, 'routeLoadError')}</Text>}
    <Text style={{ ...text, color: p.textPrimary, fontSize: 22 }}>{copy(lang, 'routeCount', { count: route.stops.length })}</Text>
    <ScrollView ref={list} nestedScrollEnabled style={{ maxHeight: 420, borderRadius: radius.card, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface }}>
      {route.stops.map((stop, index) => <View key={stop.id} onLayout={event => { positions.current[stop.id] = event.nativeEvent.layout.y; }} style={{ borderBottomWidth: 1, borderColor: p.border, padding: 16, gap: 12, backgroundColor: selectedId === stop.id ? p.surfaceRaised : p.surface }}>
        <View accessible={false} style={{ pointerEvents: 'none', position: 'absolute', left: 24, top: 0, bottom: 0, width: 16 }}>
          {index > 0 && <View style={{ position: 'absolute', left: 7, top: 0, height: 38, width: 2, backgroundColor: p.accent }} />}
          {index < route.stops.length - 1 && <View style={{ position: 'absolute', left: 7, top: 38, bottom: -1, width: 2, backgroundColor: p.accent }} />}
          <View style={{ position: 'absolute', left: 5, top: 35, width: 6, height: 6, borderRadius: 3, backgroundColor: selectedId === stop.id ? p.accent : p.textSecondary }} />
        </View>
        <View style={{ marginLeft: 32, gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: expandedId === stop.id, selected: selectedId === stop.id }} onPress={() => {
          setSelectedId(stop.id); setExpandedId(current => current === stop.id ? undefined : stop.id);
          setTarget(current => ({ longitude: stop.longitude, latitude: stop.latitude, zoom: 16, revision: (current?.revision ?? 0) + 1 }));
        }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Text style={{ ...text, color: selectedId === stop.id ? p.accent : p.textPrimary, fontVariant: ['tabular-nums'] }}>{stop.seq}</Text><Text style={{ ...text, color: p.textPrimary, flex: 1 }}>{stop.names[lang]}</Text></Pressable>
        {expandedId === stop.id && <NextArrivals minutes={route.operator === 'KMB' ? [4, 12, 19] : [2, 9, 17]} code={route.code} />}
        </View>
      </View>)}
    </ScrollView>
    <Text style={text}>{copy(lang, 'routeDemo')}</Text>
  </View>;
}
