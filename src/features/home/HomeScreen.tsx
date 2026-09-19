import { useState } from 'react';
import { View } from 'react-native';
import { intersectsViewport } from '../../domain/viewport';
import { router } from 'expo-router';
import { copy } from '../../i18n';
import { useCatalogue } from '../app/useCatalogue';
import { useAppStore } from '../app/store';
import { AppButton, AppCard, AppPage, AppText, EtaSkeleton } from '../app/ui';
import { StopCard } from './StopCard';
export function HomeScreen() {
  const [viewport, setViewport] = useState({ y: 0, height: 0 }); const [sectionY, setSectionY] = useState(0); const [layouts, setLayouts] = useState<Record<string, { y: number; height: number }>>({});
  const catalogue = useCatalogue(); const lang = useAppStore(state => state.lang); const pins = useAppStore(state => state.pins);
  const ready = useAppStore(state => state.pinsReady); const storageError = useAppStore(state => state.pinStorageError); const togglePin = useAppStore(state => state.togglePin);
  return <AppPage title={copy(lang, 'demoHome')} back={false} onViewport={(y, height) => setViewport(previous => previous.y === y && previous.height === height ? previous : { y, height })}><AppButton testID="home-search" onPress={() => router.push('/search')}><AppText muted>{copy(lang, 'demoSearchHint')}</AppText></AppButton>
    {!ready || !catalogue.ready ? <EtaSkeleton /> : pins.length ? <View onLayout={event => setSectionY(event.nativeEvent.layout.y)} style={{ gap: 24 }}>{pins.map(id => {
      const stop = catalogue.stops.find(stop => stop.id === id); const layout = layouts[id]; const visible = layout ? intersectsViewport(sectionY + layout.y, layout.height, viewport.y, viewport.height) : false;
      return <View key={id} onLayout={event => { const { y, height } = event.nativeEvent.layout; setLayouts(previous => previous[id]?.y === y && previous[id]?.height === height ? previous : { ...previous, [id]: { y, height } }); }}>{stop ? <StopCard stop={stop} visible={visible} /> : <AppCard><AppText muted>{copy(lang, 'appUnavailableStop')}</AppText><AppButton onPress={() => togglePin(id)}><AppText size={13}>{copy(lang, 'demoUnpin')}</AppText></AppButton></AppCard>}</View>;
    })}</View> : <AppCard><AppText muted>{copy(lang, 'demoNoPins')}</AppText><AppButton onPress={() => router.push('/search')}><AppText>{copy(lang, 'demoSearch')}</AppText></AppButton></AppCard>}
    {storageError && <AppText size={13} warn>{copy(lang, 'appPinSaveError')}</AppText>}
    <AppText size={11} muted>{copy(lang, catalogue.metadata.coverage === 'production' ? 'appProductionCatalogue' : 'appCatalogue')}</AppText><AppButton onPress={() => router.push('/demo/home')}><AppText size={13}>{copy(lang, 'appDemoGallery')}</AppText></AppButton>
  </AppPage>;
}
