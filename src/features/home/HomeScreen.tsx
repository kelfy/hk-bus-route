import { router } from 'expo-router';
import { copy } from '../../i18n';
import { fixtureStops } from '../../data/repositories/fixtureStaticData';
import { useAppStore } from '../app/store';
import { AppButton, AppCard, AppPage, AppText, EtaSkeleton } from '../app/ui';
import { StopCard } from './StopCard';
export function HomeScreen() {
  const lang = useAppStore(state => state.lang); const pins = useAppStore(state => state.pins);
  const ready = useAppStore(state => state.pinsReady); const storageError = useAppStore(state => state.pinStorageError); const togglePin = useAppStore(state => state.togglePin);
  return <AppPage title={copy(lang, 'demoHome')} back={false}><AppButton onPress={() => router.push('/search')}><AppText muted>{copy(lang, 'demoSearchHint')}</AppText></AppButton>
    {!ready ? <EtaSkeleton /> : pins.length ? pins.map(id => { const stop = fixtureStops.find(stop => stop.id === id); return stop ? <StopCard key={id} stop={stop} /> : <AppCard key={id}><AppText muted>{copy(lang, 'appUnavailableStop')}</AppText><AppButton onPress={() => togglePin(id)}><AppText size={13}>{copy(lang, 'demoUnpin')}</AppText></AppButton></AppCard>; }) : <AppCard><AppText muted>{copy(lang, 'demoNoPins')}</AppText><AppButton onPress={() => router.push('/search')}><AppText>{copy(lang, 'demoSearch')}</AppText></AppButton></AppCard>}
    {storageError && <AppText size={13} warn>{copy(lang, 'appPinSaveError')}</AppText>}
    <AppText size={11} muted>{copy(lang, 'appCatalogue')}</AppText><AppButton onPress={() => router.push('/demo/home')}><AppText size={13}>{copy(lang, 'appDemoGallery')}</AppText></AppButton>
  </AppPage>;
}
