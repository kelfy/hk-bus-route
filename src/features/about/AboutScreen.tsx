import { staticCaptureDay } from '../../domain/staticVersion';
import { useCatalogue } from '../app/useCatalogue';
import { router } from 'expo-router';
import { attribution } from '../../i18n/attribution';
import { copy } from '../../i18n';
import { useAppStore } from '../app/store';
import { AppButton, AppCard, AppPage, AppText } from '../app/ui';
export function AboutScreen() { const catalogue = useCatalogue(); const lang = useAppStore(state => state.lang); return <AppPage title={copy(lang, 'demoAbout')}><AppCard><AppText>{attribution}</AppText><AppText muted size={13}>{copy(lang, catalogue.metadata.coverage === 'production' ? 'appProductionCatalogue' : 'appCatalogue')}</AppText><AppText muted size={13}>{`${copy(lang, 'appCatalogueDate')} ${staticCaptureDay(catalogue.metadata.capturedAt)} HKT`}</AppText>{catalogue.metadata.mtrBusCapturedAt && <AppText muted size={13}>{`${copy(lang, 'appMtrBusCatalogueDate')} ${staticCaptureDay(catalogue.metadata.mtrBusCapturedAt)} HKT`}</AppText>}<AppText muted size={13}>{copy(lang, 'appModeNotice')}</AppText></AppCard><AppButton onPress={() => router.push('/licenses')}><AppText>{copy(lang, 'demoLicenses')}</AppText></AppButton></AppPage>; }
