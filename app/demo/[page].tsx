import { useLocalSearchParams } from 'expo-router';
import { DemoScreen } from '../../src/features/demo/DemoScreen';
export default function DemoPage() {
  const { page, stop, route } = useLocalSearchParams<{ page: string; stop?: string; route?: string }>();
  return <DemoScreen page={page} stopId={stop} routeId={route} />;
}
