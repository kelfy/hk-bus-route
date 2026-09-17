import type { Bounds } from '../../data/adapters/mapStops';
import type { CameraTarget } from './mapStyle';
export type StopMapProps = { camera: CameraTarget; onSelect: (id: string) => void; onBounds: (bounds: Bounds) => void; onError: () => void; onReady: () => void; zoomInLabel: string; zoomOutLabel: string; nativeMessage: string; accessibilityLabel: string };
