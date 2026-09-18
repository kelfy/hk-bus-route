import { Linking } from 'react-native';
import { router } from 'expo-router';
import { licenses } from '../../data/repositories/licenses';
import { copy } from '../../i18n';
import { useAppStore } from '../app/store';
import { AppButton, AppCard, AppPage, AppText } from '../app/ui';
export function LicensesScreen() {
  const lang = useAppStore(state => state.lang);
  return <AppPage title={copy(lang, 'demoLicenses')}><AppText muted size={13}>{copy(lang, 'licenseScope')}</AppText>{licenses.entries.map(entry => <AppButton key={entry.id} onPress={() => router.push({ pathname: '/licenses/[id]', params: { id: entry.id } })}><AppText>{entry.name}</AppText><AppText size={13} muted>{`${entry.version} · ${entry.license}`}</AppText></AppButton>)}</AppPage>;
}
export function LicenseDetailScreen({ id }: { id: string }) {
  const lang = useAppStore(state => state.lang); const entry = licenses.entries.find(entry => entry.id === id);
  return <AppPage title={entry?.name ?? copy(lang, 'demoLicenses')}>{entry ? <><AppText muted>{`${entry.version} · ${entry.license}`}</AppText>{entry.source && <AppButton onPress={() => { void Linking.openURL(entry.source!).catch(() => {}); }}><AppText>{copy(lang, 'licenseSource')}</AppText></AppButton>}{entry.notices.map(notice => <AppCard key={notice.file}><AppText size={13} muted>{notice.file}</AppText><AppText size={13}>{notice.text}</AppText></AppCard>)}</> : <AppText muted>{copy(lang, 'licenseUnavailable')}</AppText>}</AppPage>;
}
