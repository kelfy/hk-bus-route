import { useLocalSearchParams } from 'expo-router';
import { KitchenSinkScreen } from '../../src/features/dev/KitchenSinkScreen';

export default function KitchenSinkRoute() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  return <KitchenSinkScreen lang={lang === 'sc' || lang === 'en' ? lang : 'tc'} />;
}
