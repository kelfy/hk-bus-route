import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { copy } from '../../i18n';
import { mapStops } from '../../data/repositories/demoMapStops';
import { stopsInBounds, type Bounds } from '../../data/adapters/mapStops';
import { OperatorChip } from '../../ui/OperatorChip';
import { usePalette } from '../../ui/theme';
import { space, radius } from '../../ui/tokens/space';
import { useDemo } from '../demo/state';
import { NextArrivals } from '../demo/NextArrivals';
import { stops } from '../demo/data';
import { StopMap } from './StopMap';
import { initialCamera } from './mapStyle';

export function NearbyMapScreen({ onFocusMap }: { onFocusMap?: () => void }) {
  const p = usePalette(); const { lang, big } = useDemo();
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [camera, setCamera] = useState(initialCamera);
  const [error, setError] = useState(false); const [ready, setReady] = useState(false);
  const visible = useMemo(() => bounds ? stopsInBounds(mapStops, bounds) : [], [bounds]);
  const selected = mapStops.find(stop => stop.id === selectedId);
  const sample = selected && stops.find(stop => stop.operator === selected.operator && stop.id === selected.sourceId);
  const text = { color: p.textSecondary, fontSize: (lang === 'en' ? 15 : 13) * (big ? 1.35 : 1), lineHeight: 21 };
  const button = { minHeight: space.minTapTarget, padding: 12, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface, borderRadius: 10, justifyContent: 'center' as const };
  const focus = (longitude: number, latitude: number) => setCamera(current => ({ longitude, latitude, zoom: 16, revision: current.revision + 1 }));
  return <View style={{ gap: 12 }}>
    <Text style={text}>{copy(lang, 'mapHint')}</Text>
    <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
      <Pressable accessibilityRole="button" style={button} onPress={() => { setSelectedId(null); focus(initialCamera.longitude, initialCamera.latitude); }}><Text style={text}>{copy(lang, 'mapCenter')}</Text></Pressable>
      <Pressable accessibilityRole="button" style={button} onPress={() => { setSelectedId(null); focus(114.15042248053, 22.288274152091); }}><Text style={text}>{copy(lang, 'mapCentral')}</Text></Pressable>
    </View>
    <View style={{ height: 420, borderRadius: radius.card, borderWidth: 1, borderColor: p.border, overflow: 'hidden', backgroundColor: p.surfaceRaised }}>
      <StopMap zoomInLabel={copy(lang, 'mapZoomIn')} zoomOutLabel={copy(lang, 'mapZoomOut')} camera={camera} onSelect={setSelectedId} onBounds={setBounds} onError={() => setError(true)} onReady={() => { setReady(true); setError(false); }} accessibilityLabel={copy(lang, 'demoNearby')} nativeMessage={copy(lang, 'mapNative')} />
      {selected && <View style={{ position: 'absolute', bottom: 32, left: 12, right: 12, borderRadius: radius.card, backgroundColor: p.surface, borderWidth: 1, borderColor: p.border, padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Text style={{ ...text, color: p.textPrimary, flex: 1 }}>{selected.names[lang]}</Text><Pressable accessibilityRole="button" style={button} onPress={() => setSelectedId(null)}><Text style={text}>{copy(lang, 'close')}</Text></Pressable></View>
        <NextArrivals minutes={sample?.minutes ?? null} code={sample?.code} />
        {sample && <Pressable accessibilityRole="button" style={button} onPress={() => router.push({ pathname: '/demo/[page]', params: { page: 'stop', stop: sample.id } })}><Text style={text}>{copy(lang, 'demoOpenStop')}</Text></Pressable>}
      </View>}
    </View>
    <Text accessibilityLiveRegion="polite" style={text}>{copy(lang, 'mapVisible', { count: visible.length })}</Text>
    {(!ready || error) && <Text accessibilityRole="alert" style={{ ...text, color: error ? p.warn : p.textSecondary }}>{copy(lang, error ? 'mapError' : 'mapLoading')}</Text>}
    {selected && <View style={{ backgroundColor: p.surface, borderWidth: 1, borderColor: p.border, borderRadius: radius.card, padding: 16, gap: 12 }}>
      <Text style={text}>{copy(lang, 'mapSelected')}</Text>
      <Text style={{ ...text, color: p.textPrimary, fontSize: 22 }}>{selected.names[lang]}</Text><OperatorChip operator={selected.operator} />
      <Text style={text}>{`${copy(lang, 'mapCoordinates')}: ${selected.latitude.toFixed(6)} / ${selected.longitude.toFixed(6)}`}</Text>
      {!sample && <Text style={text}>{copy(lang, 'mapNoEta')}</Text>}
      {sample && <Pressable accessibilityRole="button" style={button} onPress={() => router.push({ pathname: '/demo/[page]', params: { page: 'stop', stop: sample.id } })}><Text style={text}>{copy(lang, 'mapDemoEta')}</Text></Pressable>}
    </View>}
    <Text style={text}>{copy(lang, 'mapScope')}</Text>
    <Text style={{ ...text, color: p.textPrimary, fontSize: 22 }}>{copy(lang, 'mapList')}</Text>
    {ready && visible.length === 0 && <Text style={text}>{copy(lang, 'mapNothing')}</Text>}
    {visible.slice(0, 20).map(stop => <Pressable key={stop.id} accessibilityRole="button" onPress={() => { setSelectedId(stop.id); focus(stop.longitude, stop.latitude); onFocusMap?.(); }} style={{ ...button, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}><Text style={{ ...text, color: p.textPrimary, flex: 1 }}>{stop.names[lang]}</Text><OperatorChip operator={stop.operator} /></Pressable>)}
  </View>;
}
