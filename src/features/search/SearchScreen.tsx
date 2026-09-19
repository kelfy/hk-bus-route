import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { TextInput, View } from 'react-native';
import { copy } from '../../i18n';
import { search } from '../../domain/search';
import { useCatalogue } from '../app/useCatalogue';
import { usePalette } from '../../ui/theme';
import { OperatorChip } from '../../ui/OperatorChip';
import { RoutePill } from '../../ui/RoutePill';
import { useAppStore } from '../app/store';
import { AppButton, AppPage, AppText } from '../app/ui';
export function SearchScreen() {
  const catalogue = useCatalogue(); const [query, setQuery] = useState(''); const p = usePalette(); const lang = useAppStore(state => state.lang); const results = useMemo(() => search(query, catalogue.index), [query, catalogue.index]);
  return <AppPage title={copy(lang, 'demoSearch')}><TextInput testID="search-input" accessibilityLabel={copy(lang, 'demoSearchHint')} placeholder={copy(lang, 'demoSearchHint')} placeholderTextColor={p.textSecondary} value={query} onChangeText={setQuery} autoCapitalize="none" style={{ minHeight: 52, backgroundColor: p.surface, color: p.textPrimary, borderWidth: 1, borderColor: p.border, borderRadius: 10, padding: 16, fontSize: 17 }} />
    <AppText size={13} muted>{copy(lang, catalogue.metadata.coverage === 'production' ? 'appProductionCatalogue' : 'appCatalogue')}</AppText>
    {!query.trim() ? <AppText muted>{copy(lang, 'appSearchStart')}</AppText> : !results.length ? <AppText muted>{copy(lang, 'demoNoResults')}</AppText> : results.map(result => <AppButton testID={`search-result-${result.kind}-${result.id}`} key={result.id} onPress={() => router.push({ pathname: result.kind === 'route' ? '/route/[id]' : '/stop/[id]', params: { id: result.id } })}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>{result.kind === 'route' ? <><RoutePill code={result.route.code} /><View style={{ flex: 1 }}><AppText size={15}>{result.route.destination[lang]}</AppText><AppText size={11} muted>{result.route.origin[lang]}</AppText>{result.route.serviceType !== undefined && result.route.serviceType !== 1 && <AppText size={11} muted>{copy(lang, 'appSpecialService', { number: result.route.serviceType })}</AppText>}</View><OperatorChip operator={result.route.operator} /></> : <><View style={{ flex: 1 }}><AppText>{result.stop.name[lang]}</AppText></View><OperatorChip operator={result.stop.operator} /></>}</View></AppButton>)}
  </AppPage>;
}
