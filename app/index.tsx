import { Link } from 'expo-router';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { tc } from '../src/i18n/tc';
import { color } from '../src/ui/tokens/color';
import { space } from '../src/ui/tokens/space';

export default function ScaffoldScreen() {
  return (
    <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.gutter, backgroundColor: color.bg }}>
      <Text style={{ color: color.textPrimary }}>{tc.scaffoldReady}</Text>
      <Link href="/dev/kitchen-sink" style={{ color: color.accent, padding: space.gutter }}>{tc.openGallery}</Link>
    </SafeAreaView>
  );
}
