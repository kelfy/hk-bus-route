import { lazy, Suspense } from 'react';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Text, View } from 'react-native';
import type { StopMapProps } from './StopMap.types';
import { usePalette } from '../../ui/theme';
const NativeStopMap = lazy(() => import('./NativeStopMap').then(module => ({ default: module.NativeStopMap })));
export function StopMap(props: StopMapProps) {
  const palette = usePalette();
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return <View style={{ flex: 1, padding: 16, justifyContent: 'center' }}><Text style={{ color: palette.textPrimary }}>{props.nativeMessage}</Text></View>;
  // Expo Go has no native MapLibre module. Load only in the configured development build.
  return <Suspense fallback={<Text style={{ color: palette.textPrimary }}>{props.nativeMessage}</Text>}><NativeStopMap {...props} /></Suspense>;
}
