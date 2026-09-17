import { Text } from 'react-native';
import { type UiLanguage } from '../i18n';
import { countdownPresentation } from './presentation';
import { usePalette } from './theme';
import { type } from './tokens/type';

export function Countdown({ minutes, stale = false, lang = 'tc', size = 'hero', emphasis = false }: {
  minutes: number | null; stale?: boolean; lang?: UiLanguage; size?: 'hero' | 'row'; emphasis?: boolean;
}) {
  const palette = usePalette();
  const state = countdownPresentation(minutes, stale, lang);
  return (
    <Text accessibilityLabel={state.label} style={{ color: palette[emphasis && state.tone === 'textPrimary' ? 'accent' : state.tone], fontSize: size === 'hero' ? type.size.displayCountdown : type.size.subtitle, fontWeight: type.weight.bold, fontVariant: ['tabular-nums'], textAlign: 'right', flexShrink: 0 }}>
      {state.value}
      {state.suffix ? <Text style={{ color: palette.textSecondary, fontSize: lang === 'en' ? type.size.label : type.size.caption, fontWeight: type.weight.medium }}>{` ${state.suffix}`}</Text> : null}
    </Text>
  );
}
