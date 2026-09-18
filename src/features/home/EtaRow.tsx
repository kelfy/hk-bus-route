import { View } from 'react-native';
import type { Eta } from '../../domain/models';
import { countdown, isStale } from '../../domain/eta';
import { Countdown } from '../../ui/Countdown';
import { RoutePill } from '../../ui/RoutePill';
import { AppText } from '../app/ui';
import { useAppStore } from '../app/store';
import { usePalette } from '../../ui/theme';
export function EtaRow({ eta, now, emphasis = false }: { eta: Eta; now: Date; emphasis?: boolean }) {
  const lang = useAppStore(state => state.lang); const p = usePalette();
  const stale = isStale(eta.dataTimestamp, now);
  return <View style={{ minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: p.border }}><RoutePill code={eta.routeCode} /><View style={{ flex: 1, gap: 6 }}><AppText size={15}>{eta.destination[lang]}</AppText>{eta.remark?.[lang] ? <View style={{ alignSelf: 'flex-start', backgroundColor: p.surfaceRaised, paddingHorizontal: 6, borderRadius: 6 }}><AppText size={11} warn>{eta.remark[lang]}</AppText></View> : null}</View><Countdown minutes={countdown(eta, now)} stale={stale} lang={lang} size="row" emphasis={emphasis} /></View>;
}
