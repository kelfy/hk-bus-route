import { copy } from '../../i18n';
import { useAppStore } from '../app/store';
import { AppButton, AppCard, AppPage, AppText } from '../app/ui';
import { View } from 'react-native';
export function SettingsScreen() {
  const state = useAppStore(); const t = (key: keyof typeof import('../../i18n/tc').tc) => copy(state.lang, key);
  return <AppPage title={t('demoSettings')} back={false}>
    <AppCard><AppText size={22}>{t('demoLanguage')}</AppText><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{(['tc', 'sc', 'en'] as const).map(lang => <AppButton key={lang} disabled={!state.preferencesReady} selected={state.lang === lang} onPress={() => state.setLang(lang)}><AppText>{t(lang === 'tc' ? 'demoTc' : lang === 'sc' ? 'demoSc' : 'demoEn')}</AppText></AppButton>)}</View></AppCard>
    <AppCard><AppText size={22}>{t('demoTheme')}</AppText>{(['dark', 'light'] as const).map(mode => <AppButton key={mode} disabled={!state.preferencesReady} selected={state.mode === mode} onPress={() => state.setMode(mode)}><AppText>{t(mode === 'dark' ? 'demoDark' : 'demoLight')}</AppText></AppButton>)}</AppCard>
    <AppCard><AppText size={22}>{t('demoBig')}</AppText><AppButton disabled={!state.preferencesReady} selected={state.big} onPress={() => state.setBig(!state.big)}><AppText>{t(state.big ? 'demoOn' : 'demoOff')}</AppText></AppButton></AppCard>
    <AppCard><AppText size={22}>{t('appDataMode')}</AppText>{(['live', 'fixtures'] as const).map(mode => <AppButton key={mode} selected={state.transport === mode} onPress={() => state.setTransport(mode)}><AppText>{t(mode === 'live' ? 'appLive' : 'appSample')}</AppText></AppButton>)}<AppText size={13} muted>{t('appModeNotice')}</AppText></AppCard>
    <AppCard><AppText size={22}>{t('appCatalogueTitle')}</AppText><AppText size={13} muted>{t(state.catalogue?.metadata.coverage !== 'production' ? 'appCataloguePreview' : state.catalogueUpdating ? 'appCatalogueUpdating' : state.catalogueError ? 'appCatalogueUpdateError' : 'appCatalogueReady')}</AppText><AppButton disabled={state.catalogueUpdating || state.transport === 'fixtures' || state.catalogue?.metadata.coverage !== 'production'} onPress={state.retryCatalogue}><AppText>{t('appUpdateCatalogue')}</AppText></AppButton></AppCard>
    {state.preferencesError && <AppText size={13} warn>{t('appPreferenceSaveError')}</AppText>}{state.widgetError && <AppText size={13} warn>{t('widgetUpdateError')}</AppText>}{state.pinStorageError && <AppText size={13} warn>{t('appPinSaveError')}</AppText>}<AppText size={13} muted>{t('appStorageNotice')}</AppText><AppButton disabled={!state.pinsReady} onPress={state.clearPins}><AppText>{t('appClearPins')}</AppText></AppButton>
  </AppPage>;
}
