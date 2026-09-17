import type { StyleSpecification } from 'maplibre-gl';
// Interactive tiles only: no prefetch/download feature. Web keeps standard Referer and cache headers.
export const mapStyle = {
  version: 8,
  sources: { basemap: { type: 'raster' as const, tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' } },
  layers: [{ id: 'basemap', type: 'raster' as const, source: 'basemap' }],
} satisfies StyleSpecification;
export type CameraTarget = { longitude: number; latitude: number; zoom: number; revision: number };
export const initialCamera = { longitude: 114.231, latitude: 22.319, zoom: 15, revision: 0 };
