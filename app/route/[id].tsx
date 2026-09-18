import { useLocalSearchParams } from 'expo-router';
import { RouteDetailScreen } from '../../src/features/routes/RouteDetailScreen';
export default function RoutePage() { const { id } = useLocalSearchParams<{ id: string }>(); return <RouteDetailScreen id={id} />; }
