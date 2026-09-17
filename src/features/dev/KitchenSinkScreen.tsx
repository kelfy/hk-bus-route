import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { copy, type UiLanguage } from '../../i18n';
import { RoutePill } from '../../ui/RoutePill';
import { OperatorChip, type SourceLabel } from '../../ui/OperatorChip';
import { Countdown } from '../../ui/Countdown';
import { FreshnessLine } from '../../ui/FreshnessLine';
import { ThemeProvider, usePalette, type ThemeMode } from '../../ui/theme';
import { radius, space } from '../../ui/tokens/space';
import { type } from '../../ui/tokens/type';

const sources: SourceLabel[] = ['KMB', 'LWB', 'CTB', 'MTR', 'LRT', 'GMB'];
const routeCodes = ['1A', '47P', 'A43P', '614']; // illustrative labels only; no provider data shown
const states = [
  { label: 'regularArrival', minutes: 8 },
  { label: 'boundaryArrival', minutes: 3 },
  { label: 'arrivingSoon', minutes: 2 },
  { label: 'dueArrival', minutes: 0 },
  { label: 'unknownArrival', minutes: null },
  { label: 'staleArrival', minutes: 8, stale: true },
] as const;

function Gallery({ mode, onChangeMode, lang }: { mode: ThemeMode; onChangeMode: (mode: ThemeMode) => void; lang: UiLanguage }) {
  const palette = usePalette();
  const bodyStyle = { color: palette.textSecondary, fontSize: lang === 'en' ? type.size.label : type.size.caption, lineHeight: type.size.label * type.lineHeightMultiplier };
  const sectionStyle = { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: radius.card, padding: space.gutter, gap: space.cardGap };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.gutter, paddingBottom: space.bottomInset, gap: space.sectionGap, width: '100%', maxWidth: space.maxContentWidth, alignSelf: 'center' }}>
        <Text style={{ color: palette.textPrimary, fontSize: type.size.subtitle, fontWeight: type.weight.bold }}>{copy(lang, 'developerGallery')}</Text>
        <Text style={bodyStyle}>{copy(lang, 'sampleData')}</Text>
        <Link href="/demo/home" style={{ color: palette.accent, minHeight: space.minTapTarget, paddingVertical: 12 }}>{copy(lang, 'demoOpen')}</Link>
        <View style={{ flexDirection: 'row', gap: space.cardGap }}>
          {(['dark', 'light'] as const).map((themeMode) => (
            <Pressable key={themeMode} accessibilityRole="button" accessibilityState={{ selected: mode === themeMode }} onPress={() => onChangeMode(themeMode)} style={{ minHeight: space.minTapTarget, flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: radius.routePill, backgroundColor: mode === themeMode ? palette.accent : palette.surfaceRaised }}>
              <Text style={{ ...bodyStyle, color: mode === themeMode ? palette.accentInk : palette.textPrimary }}>{copy(lang, themeMode === 'dark' ? 'darkTheme' : 'lightTheme')}</Text>
            </Pressable>
          ))}
        </View>
        <View style={sectionStyle}>
          <Text style={bodyStyle}>{copy(lang, 'routePills')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.cardGap }}>{routeCodes.map((code) => <RoutePill key={code} code={code} />)}</View>
          <Text style={bodyStyle}>{copy(lang, 'operators')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.inlineGap }}>{sources.map((operator) => <OperatorChip key={operator} operator={operator} />)}</View>
        </View>
        <View style={sectionStyle}>
          <Text style={bodyStyle}>{copy(lang, 'countdowns')}</Text>
          {states.map((state, index) => (
            <View key={state.label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.inlineGap }}>
              <Text style={bodyStyle}>{copy(lang, state.label)}</Text>
              <Countdown minutes={state.minutes} stale={'stale' in state && state.stale} lang={lang} size={index === 0 ? 'hero' : 'row'} />
            </View>
          ))}
        </View>
        <View style={sectionStyle}>
          <Text style={bodyStyle}>{copy(lang, 'freshness')}</Text>
          {[12, 120, 134, null, -61].map((age, index) => <FreshnessLine key={index} ageSeconds={age} lang={lang} />)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function KitchenSinkScreen({ lang = 'tc' }: { lang?: UiLanguage }) {
  const [mode, setMode] = useState<ThemeMode>('dark');
  return <ThemeProvider mode={mode}><Gallery mode={mode} onChangeMode={setMode} lang={lang} /></ThemeProvider>;
}
