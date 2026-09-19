import { useRef, type ReactNode } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { copy } from '../../i18n';
import { usePalette } from '../../ui/theme';
import { radius, space } from '../../ui/tokens/space';
import { useAppStore } from './store';
export function AppText({ children, size = 17, muted = false, warn = false }: { children: ReactNode; size?: number; muted?: boolean; warn?: boolean }) {
  const p = usePalette(); const lang = useAppStore(state => state.lang); const big = useAppStore(state => state.big);
  const fontSize = size * (lang === 'en' ? 1 : 0.94) * (big ? 1.35 : 1);
  return <Text style={{ color: warn ? p.warn : muted ? p.textSecondary : p.textPrimary, fontSize, lineHeight: fontSize * 1.4, flexShrink: 1, fontVariant: ['tabular-nums'] }}>{children}</Text>;
}
export function AppButton({ children, onPress, selected = false, disabled = false, label, testID }: { children: ReactNode; onPress: () => void; selected?: boolean; disabled?: boolean; label?: string; testID?: string }) {
  const p = usePalette();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ opacity: disabled ? 0.5 : 1, minHeight: space.minTapTarget, padding: 12, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: selected ? p.accent : p.border, backgroundColor: pressed ? p.surfaceRaised : p.surface })}>{children}</Pressable>;
}
export function AppCard({ children }: { children: ReactNode }) { const p = usePalette(); return <View style={{ backgroundColor: p.surface, borderWidth: 1, borderColor: p.border, borderRadius: radius.card, padding: space.gutter, gap: space.cardGap }}>{children}</View>; }
export function AppPage({ children, title, back = true, onViewport, showCatalogueStatus = true }: { children: ReactNode; title: string; back?: boolean; showCatalogueStatus?: boolean; onViewport?: (y: number, height: number) => void }) {
  const scrollY = useRef(0); const p = usePalette(); const lang = useAppStore(state => state.lang); const transport = useAppStore(state => state.transport); const cacheError = useAppStore(state => state.etaCacheError); const catalogueError = useAppStore(state => showCatalogueStatus && state.catalogueError);
  return <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }}><ScrollView scrollEventThrottle={onViewport ? 16 : undefined} onLayout={onViewport ? event => onViewport(scrollY.current, event.nativeEvent.layout.height) : undefined} onScroll={onViewport ? event => { scrollY.current = event.nativeEvent.contentOffset.y; onViewport(scrollY.current, event.nativeEvent.layoutMeasurement.height); } : undefined} contentContainerStyle={{ padding: space.gutter, gap: space.sectionGap, paddingBottom: space.bottomInset, width: '100%', maxWidth: space.maxContentWidth, alignSelf: 'center' }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>{back && <AppButton onPress={() => router.canGoBack() ? router.back() : router.replace('/')}><AppText size={13}>{copy(lang, 'back')}</AppText></AppButton>}<View style={{ flex: 1 }}><AppText size={11} muted>{copy(lang, transport === 'fixtures' ? 'appSample' : 'appLive')}</AppText></View><AppButton onPress={() => router.push('/about')}><AppText size={13}>{copy(lang, 'demoAbout')}</AppText></AppButton></View>
    <AppText size={28}>{title}</AppText>{catalogueError && <AppText size={13} warn>{copy(lang, 'appCatalogueSaveError')}</AppText>}{cacheError && <AppText size={13} warn>{copy(lang, 'appCacheSaveError')}</AppText>}{children}
  </ScrollView></SafeAreaView>;
}
export function EtaSkeleton() { const p = usePalette(); return <View style={{ gap: 12 }}>{[0, 1, 2].map(index => <View key={index} style={{ height: 64, borderRadius: 10, backgroundColor: p.surfaceRaised }} />)}</View>; }
