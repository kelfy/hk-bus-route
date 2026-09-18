import { useLocalSearchParams } from 'expo-router';
import { LicenseDetailScreen } from '../../src/features/about/LicensesScreen';
export default function LicenseRoute() { const { id } = useLocalSearchParams<{ id: string }>(); return <LicenseDetailScreen id={id} />; }
