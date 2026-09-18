import { Text, View } from 'react-native';
import { usePalette } from './theme';
import { radius, space } from './tokens/space';
import { type } from './tokens/type';

export type SourceLabel = 'KMB' | 'LWB' | 'CTB' | 'MTRBUS' | 'MTR' | 'LRT' | 'GMB';
export function OperatorChip({ operator }: { operator: SourceLabel }) {
  const palette = usePalette();
  return (
    <View style={{ borderWidth: 1, borderColor: palette.border, borderRadius: radius.chip, minHeight: 20, paddingHorizontal: space.chipPaddingHorizontal, alignSelf: 'flex-start', justifyContent: 'center' }}>
      <Text style={{ color: palette.textSecondary, fontSize: type.size.small, lineHeight: type.size.small * type.lineHeightMultiplier, textTransform: 'uppercase' }}>{operator === 'MTRBUS' ? 'MTR Bus' : operator}</Text>
    </View>
  );
}
