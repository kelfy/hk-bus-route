import type { FeatureCollection, Point } from 'geojson';
import type { Bounds } from '../../data/adapters/mapStops';
import type { CameraTarget } from './mapStyle';
export type StopMapProps = { data?: FeatureCollection<Point, { id: string }>; cluster?: boolean; routeBounds?: [number, number, number, number]; selectedId?: string; camera: CameraTarget; onSelect: (id: string) => void; onBounds: (bounds: Bounds) => void; onError: () => void; onReady: () => void; zoomInLabel: string; zoomOutLabel: string; nativeMessage: string; accessibilityLabel: string };
