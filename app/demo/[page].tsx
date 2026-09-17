import { useLocalSearchParams } from 'expo-router';
import { DemoScreen } from '../../src/features/demo/DemoScreen';
export default function DemoPage() {
  const { page, stop } = useLocalSearchParams<{ page: string; stop?: string }>();
  return <DemoScreen page={page} stopId={stop} />;
}
