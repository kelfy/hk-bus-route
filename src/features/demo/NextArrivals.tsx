import { Text, View } from 'react-native';
import { copy } from '../../i18n';
import { Countdown } from '../../ui/Countdown';
import { RoutePill } from '../../ui/RoutePill';
import { usePalette } from '../../ui/theme';
import { useDemo } from './state';

// All values are relative to the same fixed demo clock, not gaps between vehicles.
export function NextArrivals({ minutes, code }: { minutes: readonly number[] | null; code?: string }) {
  const p = usePalette(); const { lang, scenario, big } = useDemo();
  const fontSize = (lang === 'en' ? 15 : 13) * (big ? 1.35 : 1);
  const text = { color: p.textSecondary, fontSize, lineHeight: fontSize * 1.4 };
  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Text style={{ ...text, flex: 1 }}>{copy(lang, 'nextThree')}</Text>{code && <RoutePill code={code} />}</View>
    {minutes === null ? <Text style={text}>{copy(lang, 'mapNoEta')}</Text> : scenario === 'empty' ? <Text style={text}>{copy(lang, 'demoNoService')}</Text> : <>
      <View style={{ flexDirection: 'row', gap: 12 }}>{minutes.slice(0, 3).map((minute, index) => <View key={index} style={{ flex: 1, gap: 6 }}><Text style={text}>{copy(lang, 'arrivalNumber', { number: index + 1 })}</Text><Countdown minutes={minute} stale={scenario === 'offline'} lang={lang} size="row" /></View>)}</View>
      <Text style={{ ...text, fontSize: 11 }}>{copy(lang, 'arrivalDemo')}</Text>
    </>}
  </View>;
}
