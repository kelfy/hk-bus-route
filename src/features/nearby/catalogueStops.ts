import type { StaticSnapshot } from '../../data/cache/staticSnapshot';
import type { MapStop } from '../../domain/mapStops';

export function catalogueMapStops(snapshot: StaticSnapshot): MapStop[] {
  return snapshot.stops.map(stop => ({ id: stop.id, sourceId: stop.id.slice(stop.id.indexOf(':') + 1), operator: stop.operator, names: stop.name, latitude: stop.lat, longitude: stop.long }));
}
