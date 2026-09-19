import { Tabs } from 'expo-router';
import { copy } from '../../src/i18n';
import { usePalette } from '../../src/ui/theme';
import { useAppStore } from '../../src/features/app/store';
export default function TabsLayout() { const p = usePalette(); const lang = useAppStore(state => state.lang); return <Tabs screenOptions={{ headerShown: false, tabBarStyle: { backgroundColor: p.bg, borderTopColor: p.border }, tabBarActiveTintColor: p.accent, tabBarInactiveTintColor: p.textSecondary, tabBarIconStyle: { display: 'none' } }}><Tabs.Screen name="index" options={{ title: copy(lang, 'demoHome') }} /><Tabs.Screen name="nearby" options={{ title: copy(lang, 'demoNearby') }} /><Tabs.Screen name="settings" options={{ title: copy(lang, 'demoSettings') }} /></Tabs>; }
