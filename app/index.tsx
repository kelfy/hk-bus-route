import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { tc } from '../src/i18n/tc';

export default function ScaffoldScreen() {
  return (
    <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>{tc.scaffoldReady}</Text>
    </SafeAreaView>
  );
}
