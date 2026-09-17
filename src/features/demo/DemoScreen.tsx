import { useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { copy, type UiLanguage } from '../../i18n';
import { Countdown } from '../../ui/Countdown';
import { FreshnessLine } from '../../ui/FreshnessLine';
import { OperatorChip } from '../../ui/OperatorChip';
import { RoutePill } from '../../ui/RoutePill';
import { usePalette } from '../../ui/theme';
import { radius, space } from '../../ui/tokens/space';
import { routeStops, searchStops, stops } from './data';
import { attribution } from '../../i18n/attribution';
import { useDemo, type Scenario } from './state';

type Key = Extract<keyof typeof import('../../i18n/tc').tc, `demo${string}`>;
const pages = { home: 'demoHome', search: 'demoSearch', route: 'demoRoute', stop: 'demoStop', nearby: 'demoNearby', settings: 'demoSettings', about: 'demoAbout' } as const;
function go(page: keyof typeof pages, stop?: string) { router.push({ pathname: '/demo/[page]', params: { page, ...(stop ? { stop } : {}) } }); }
function Label({ children, size = 15, muted = false, accent = false }: { children: ReactNode; size?: number; muted?: boolean; accent?: boolean }) {
  const p = usePalette(); const { big, lang } = useDemo();
  const fontSize = size * (big ? 1.35 : 1) * (lang === 'en' ? 1 : 0.94);
  return <Text style={{ color: accent ? p.accent : muted ? p.textSecondary : p.textPrimary, fontSize, lineHeight: fontSize * 1.4, fontVariant: ['tabular-nums'], flexShrink: 1 }}>{children}</Text>;
}
function Button({ children, onPress, selected = false }: { children: ReactNode; onPress: () => void; selected?: boolean }) {
  const p = usePalette();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => ({ minHeight: space.minTapTarget, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: selected ? p.accent : p.border, backgroundColor: pressed || selected ? p.surfaceRaised : p.surface, justifyContent: 'center' })}>{children}</Pressable>;
}
function Card({ children }: { children: ReactNode }) {
  const p = usePalette();
  return <View style={{ padding: space.gutter, gap: space.cardGap, borderRadius: radius.card, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface }}>{children}</View>;
}
function Row({ children }: { children: ReactNode }) { return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>{children}</View>; }
export function DemoScreen({ page: rawPage, stopId }: { page: string; stopId?: string }) {
  const page = rawPage in pages ? rawPage as keyof typeof pages : 'home';
  const p = usePalette(); const d = useDemo(); const t = (key: Key) => copy(d.lang, key);
  const [query, setQuery] = useState(''); const [selected, setSelected] = useState(0);
  const stop = stops.find(item => item.id === stopId) ?? stops[0];
  const offline = d.scenario === 'offline'; const empty = d.scenario === 'empty';
  const name = page === 'route' && stop.operator === 'KMB' ? routeStops[selected][d.lang] : stop.names[d.lang];
  const emptyCard = <Card><Label muted>{t('demoNoService')}</Label><Button onPress={() => d.setScenario('normal')}><Label>{t('demoNormal')}</Label></Button></Card>;
  function stopCard(item: typeof stops[number]) {
    return <Card key={item.id}>
      <Pressable accessibilityRole="button" accessibilityLabel={item.names[d.lang]} onPress={() => go('stop', item.id)} style={{ minHeight: 44, justifyContent: 'center' }}><Label size={22}>{item.names[d.lang]}</Label></Pressable>
      <Row><OperatorChip operator={item.operator} /><Pressable accessibilityRole="button" accessibilityLabel={item.code} onPress={() => go('route', item.id)} style={{ minHeight: 44, justifyContent: 'center' }}><RoutePill code={item.code} /></Pressable><View style={{ flex: 1 }}><Label muted>{`${t('demoTowards')} ${item.destination[d.lang]}`}</Label></View><Countdown emphasis minutes={item.minutes[0]} stale={offline} lang={d.lang} size="row" /></Row>
      {!d.big && <Label muted size={13}>{t('demoCadence')}</Label>}
      <FreshnessLine ageSeconds={offline ? 180 : d.age} lang={d.lang} />
    </Card>;
  }
  const arrivalSheet = <Card>
    <Label muted size={13}>{page === 'route' ? t('demoSelected') : t('demoNext')}</Label>
    {page === 'route' && <Label size={22}>{name}</Label>}
    <Row><RoutePill code={stop.code} /><OperatorChip operator={stop.operator} /><View style={{ flex: 1 }} /><Countdown minutes={empty ? null : stop.minutes[0] + (page === 'route' ? selected : 0)} stale={offline} lang={d.lang} /></Row>
    <Label muted>{`${t('demoTowards')} ${stop.destination[d.lang]}`}</Label>
    {empty ? <Label muted>{t('demoNoService')}</Label> : <><Label size={13} muted>{t('demoArrivals')}</Label>{stop.minutes.slice(1).map((minute) => <View key={minute} style={{ minHeight: 64, borderTopWidth: 1, borderTopColor: p.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Label muted>{stop.destination[d.lang]}</Label><Countdown minutes={page === 'route' ? minute + selected : minute} stale={offline} lang={d.lang} size="row" /></View>)}</>}
    <FreshnessLine ageSeconds={offline ? 180 : d.age} lang={d.lang} />
    <Button onPress={() => d.setAge(0)}><Label>{t('demoRefresh')}</Label></Button>
    {page === 'stop' && <Button selected={d.pins.includes(stop.id)} onPress={() => d.togglePin(stop.id)}><Label>{t(d.pins.includes(stop.id) ? 'demoUnpin' : 'demoPin')}</Label></Button>}
    {page === 'route' && selected === 0 && <Button onPress={() => go('stop', stop.id)}><Label>{t('demoOpenStop')}</Label></Button>}
  </Card>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }}>
    <View style={{ flex: 1, width: '100%', maxWidth: space.maxContentWidth, alignSelf: 'center' }}>
      <ScrollView contentContainerStyle={{ padding: space.gutter, paddingBottom: space.bottomInset, gap: space.sectionGap }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 12 }}>
          <Row><Label size={11} muted>{t('demoDemo')}</Label><View style={{ flex: 1 }} /><Button onPress={() => go('about')}><Label size={13}>{t('demoAbout')}</Label></Button></Row>
          <Row>{(['normal', 'offline', 'empty'] as Scenario[]).map(value => <Button key={value} selected={d.scenario === value} onPress={() => d.setScenario(value)}><Label size={13}>{t(value === 'normal' ? 'demoNormal' : value === 'offline' ? 'demoOffline' : 'demoEmpty')}</Label></Button>)}</Row>
          {page !== 'home' && <Pressable accessibilityRole="button" onPress={() => go('home')} style={{ minHeight: 44, justifyContent: 'center' }}><Label size={13} muted>{`‹ ${t('demoBack')}`}</Label></Pressable>}
          {page !== 'home' && <Label size={28}>{t(pages[page])}</Label>}
        </View>
        {offline && <View style={{ padding: 16, borderRadius: 10, backgroundColor: p.surfaceRaised }}><Label size={13}>{t('demoSaved')}</Label></View>}
        {page === 'home' && <>
          <Button onPress={() => go('search')}><Label muted>{t('demoSearchHint')}</Label></Button>
          <Label size={22}>{t('demoHome')}</Label>
          {empty ? emptyCard : d.pins.length ? stops.filter(item => d.pins.includes(item.id)).map(stopCard) : <Card><Label muted>{t('demoNoPins')}</Label><Button onPress={() => go('search')}><Label>{t('demoExplore')}</Label></Button></Card>}
        </>}
        {page === 'search' && <>
          <TextInput accessibilityLabel={t('demoSearchHint')} placeholder={t('demoSearchHint')} placeholderTextColor={p.textSecondary} value={query} onChangeText={setQuery} style={{ minHeight: 52, borderRadius: 10, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface, color: p.textPrimary, padding: 16, fontSize: d.big ? 22 : 17 }} />
          <Label muted size={13}>{t('demoJourney')}</Label>
          {searchStops(query, d.lang).length ? searchStops(query, d.lang).map(stopCard) : <Card><Label muted>{t('demoNoResults')}</Label></Card>}
        </>}
        {page === 'stop' && <><Label size={22}>{name}</Label><Label muted size={13}>{t('demoCadence')}</Label>{arrivalSheet}<Label muted size={13}>{t('demoLater')}</Label><Label muted size={11}>{attribution}</Label></>}
        {page === 'route' && <>
          <Row><RoutePill code={stop.code} /><OperatorChip operator={stop.operator} /><Label size={22}>{stop.destination[d.lang]}</Label></Row>
          <Label muted size={13}>{t('demoStops')}</Label>
          <Card>{(stop.operator === 'KMB' ? routeStops : [stop.names]).map((item, index, list) => <Pressable key={item.en} accessibilityRole="button" accessibilityState={{ selected: selected === index }} onPress={() => setSelected(index)} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 16 }}><View style={{ width: 12, alignSelf: 'stretch', justifyContent: 'center', alignItems: 'center' }}><View style={{ position: 'absolute', width: 2, top: index === 0 ? '50%' : 0, bottom: index === list.length - 1 ? '50%' : 0, backgroundColor: p.border }} /><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: selected === index ? p.accent : p.textMuted }} /></View><Label accent={selected === index}>{item[d.lang]}</Label></Pressable>)}</Card>
          {arrivalSheet}
        </>}
        {page === 'nearby' && <>
          <Label muted size={13}>{t('demoMapNote')}</Label>
          <View style={{ height: 240, borderRadius: radius.card, borderWidth: 1, borderColor: p.border, overflow: 'hidden', backgroundColor: p.surfaceRaised, justifyContent: 'center', padding: 24, gap: 24 }}>
            {[40, 100, 160, 220].map(top => <View key={top} style={{ position: 'absolute', top, height: 2, left: 0, right: 0, backgroundColor: p.border }} />)}
            <View style={{ position: 'absolute', top: 0, bottom: 0, width: 2, left: '45%', backgroundColor: p.border }} />
            {stops.map((item, index) => <Pressable key={item.id} accessibilityRole="button" onPress={() => go('stop', item.id)} style={{ alignSelf: index ? 'flex-end' : 'flex-start', padding: 12, minHeight: 44, borderRadius: 10, backgroundColor: p.surface, borderWidth: 1, borderColor: p.accent }}><Label>{item.names[d.lang]}</Label></Pressable>)}
          </View>
          <Label muted size={13}>{t('demoMapLater')}</Label><Label size={22}>{t('demoAllStops')}</Label>{empty ? emptyCard : stops.map(stopCard)}
        </>}
        {page === 'settings' && <>
          <Card><Label size={22}>{t('demoLanguage')}</Label><Row>{(['tc', 'sc', 'en'] as UiLanguage[]).map(lang => <Button key={lang} selected={d.lang === lang} onPress={() => d.setLang(lang)}><Label>{t(lang === 'tc' ? 'demoTc' : lang === 'sc' ? 'demoSc' : 'demoEn')}</Label></Button>)}</Row></Card>
          <Card><Label size={22}>{t('demoTheme')}</Label><Row>{(['dark', 'light'] as const).map(mode => <Button key={mode} selected={mode === d.mode} onPress={() => d.setMode(mode)}><Label>{t(mode === 'dark' ? 'demoDark' : 'demoLight')}</Label></Button>)}</Row></Card>
          <Card><Label size={22}>{t('demoBig')}</Label><Button selected={d.big} onPress={() => d.setBig(!d.big)}><Label>{t(d.big ? 'demoOn' : 'demoOff')}</Label></Button><Label muted size={13}>{t('demoCadence')}</Label></Card>
          <Label muted size={13}>{t('demoSession')}</Label><Label muted size={13}>{t('demoLater')}</Label>
          <Button onPress={() => router.push('/dev/kitchen-sink')}><Label>{copy(d.lang, 'developerGallery')}</Label></Button>
        </>}
        {page === 'about' && <>
          <Card><Label>{attribution}</Label><Label muted>{t('demoPrototype')}</Label><Label muted size={13}>{t('demoClock')}</Label></Card>
          <Card><Label size={22}>{t('demoSources')}</Label><Row>{(['KMB', 'LWB', 'CTB', 'MTR', 'LRT', 'GMB'] as const).map(operator => <OperatorChip key={operator} operator={operator} />)}</Row><Label muted>{t('demoPlanned')}</Label></Card>
          <Card><Label size={22}>{t('demoLicenses')}</Label><Label muted>{t('demoLicenseNote')}</Label></Card>
        </>}
      </ScrollView>
      <View style={{ flexDirection: 'row', paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.bottomInset, gap: 12, borderTopWidth: 1, borderColor: p.border, backgroundColor: p.bg }}>{(['home', 'nearby', 'settings'] as const).map(tab => <View key={tab} style={{ flex: 1 }}><Button selected={page === tab} onPress={() => go(tab)}><Label size={13} accent={page === tab}>{t(pages[tab])}</Label></Button></View>)}</View>
    </View>
  </SafeAreaView>;
}
