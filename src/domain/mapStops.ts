import type { FeatureCollection, Point } from 'geojson';
export type MapStop = { id: string; sourceId: string; operator: 'KMB' | 'CTB' | 'MTRBUS'; names: { tc: string; sc: string; en: string }; latitude: number; longitude: number };
export type Bounds = { west: number; south: number; east: number; north: number };
export function stopsInBounds(stops: MapStop[], bounds: Bounds) {
  return stops.filter(stop => stop.latitude >= bounds.south && stop.latitude <= bounds.north && (bounds.west <= bounds.east ? stop.longitude >= bounds.west && stop.longitude <= bounds.east : stop.longitude >= bounds.west || stop.longitude <= bounds.east));
}
export function toGeoJSON(stops: MapStop[]): FeatureCollection<Point, { id: string }> {
  return { type: 'FeatureCollection', features: stops.map(stop => ({ type: 'Feature', id: stop.id, properties: { id: stop.id }, geometry: { type: 'Point', coordinates: [stop.longitude, stop.latitude] } })) };
}
