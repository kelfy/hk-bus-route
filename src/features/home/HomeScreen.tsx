import { router } from 'expo-router';
import { copy } from '../../i18n';
import { fixtureStops } from '../../data/repositories/fixtureStaticData';
import { useAppStore } from '../app/store';
import { AppButton, AppCard, AppPage, AppText } from '../app/ui';
import { StopCard } from './StopCard';
export function HomeScreen() {
  const lang = useAppStore(state => state.lang); const pins = useAppStore(state => state.pins);
  return <AppPage title={copy(lang, 'demoHome')} back={false}><AppButton onPress={() => router.push('/search')}><AppText muted>{copy(lang, 'demoSearchHint')}</AppText></AppButton>
    {pins.length ? pins.map(id => { const stop = fixtureStops.find(stop => stop.id === id); return stop ? <StopCard key={id} stop={stop} /> : <AppCard key={id}><AppText muted>{copy(lang, 'appUnavailableStop')}</AppText></AppCard>; }) : <AppCard><AppText muted>{copy(lang, 'demoNoPins')}</AppText><AppButton onPress={() => router.push('/search')}><AppText>{copy(lang, 'demoSearch')}</AppText></AppButton></AppCard>}
    <AppText size={11} muted>{copy(lang, 'appCatalogue')}</AppText><AppButton onPress={() => router.push('/demo/home')}><AppText size={13}>{copy(lang, 'appDemoGallery')}</AppText></AppButton>
  </AppPage>;
}
