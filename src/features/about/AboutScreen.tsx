import { attribution } from '../../i18n/attribution';
import { copy } from '../../i18n';
import { useAppStore } from '../app/store';
import { AppCard, AppPage, AppText } from '../app/ui';
export function AboutScreen() { const lang = useAppStore(state => state.lang); return <AppPage title={copy(lang, 'demoAbout')}><AppCard><AppText>{attribution}</AppText><AppText muted size={13}>{copy(lang, 'appCatalogue')}</AppText><AppText muted size={13}>{copy(lang, 'appModeNotice')}</AppText></AppCard><AppCard><AppText size={22}>{copy(lang, 'demoLicenses')}</AppText><AppText muted>{copy(lang, 'demoLicenseNote')}</AppText></AppCard></AppPage>; }
