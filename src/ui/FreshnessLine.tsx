import { Text } from 'react-native';
import { type UiLanguage } from '../i18n';
import { freshnessPresentation } from './presentation';
import { usePalette } from './theme';
import { type } from './tokens/type';

// Parent supplies age from provider observation time and an injected clock; no hidden timer.
export function FreshnessLine({ ageSeconds, lang = 'tc' }: { ageSeconds: number | null; lang?: UiLanguage }) {
  const palette = usePalette();
  const state = freshnessPresentation(ageSeconds, lang);
  return <Text style={{ color: state.stale ? palette.warn : palette.textMuted, fontSize: type.size.small, lineHeight: type.size.small * type.lineHeightMultiplier, fontVariant: ['tabular-nums'] }}>{state.text}</Text>;
}
