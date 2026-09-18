import { useLocalSearchParams } from 'expo-router';
import { StopDetailScreen } from '../../src/features/stop/StopDetailScreen';
export default function StopPage() { const { id, route, seq } = useLocalSearchParams<{ id: string; route?: string; seq?: string }>(); return <StopDetailScreen id={id} routeId={route} sequence={seq} />; }
