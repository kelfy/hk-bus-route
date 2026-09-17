import { Text, View } from 'react-native';
import { usePalette } from './theme';
import { radius, space } from './tokens/space';
import { type } from './tokens/type';

export function RoutePill({ code }: { code: string }) {
  const palette = usePalette();
  return (
    <View style={{ backgroundColor: palette.surfaceRaised, borderRadius: radius.routePill, minWidth: space.minTapTarget, paddingVertical: space.pillPaddingVertical, paddingHorizontal: space.pillPaddingHorizontal, alignSelf: 'flex-start' }}>
      <Text style={{ color: palette.textPrimary, fontSize: type.size.label, fontWeight: type.weight.semibold, fontVariant: ['tabular-nums'], textAlign: 'center', letterSpacing: 0.3 }}>{code}</Text>
    </View>
  );
}
