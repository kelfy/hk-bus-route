import type { MapStop } from './mapStops';
export type RouteMapStop = MapStop & { seq: number };
export function joinRouteStops(sequence: { stop: string; seq: number }[], catalogue: MapStop[], operator: MapStop['operator'], routeKey: string): RouteMapStop[] {
  const byId = new Map(catalogue.filter(stop => stop.operator === operator).map(stop => [stop.sourceId, stop]));
  return [...sequence].sort((a, b) => a.seq - b.seq).map(row => {
    const stop = byId.get(row.stop); if (!stop) throw new Error(`Missing captured stop ${operator}:${row.stop}`);
    return { ...stop, id: `${routeKey}:${row.seq}`, seq: row.seq };
  });
}
export function routeBounds(stops: MapStop[]): [number, number, number, number] {
  if (!stops.length) throw new Error('Empty route');
  return [Math.min(...stops.map(stop => stop.longitude)), Math.min(...stops.map(stop => stop.latitude)), Math.max(...stops.map(stop => stop.longitude)), Math.max(...stops.map(stop => stop.latitude))];
}
/** Canonical stop identity stays separate from route occurrence marker identity. */
export function canonicalRouteStops(routeId: string, sequence: readonly import('./models').RouteStop[], catalogue: readonly import('./models').Stop[]): RouteMapStop[] {
  const stops = new Map(catalogue.map(stop => [stop.id, stop]));
  return sequence.filter(join => join.routeId === routeId).sort((a, b) => a.sequence - b.sequence).map(join => {
    const stop = stops.get(join.stopId); if (!stop || (stop.operator !== 'KMB' && stop.operator !== 'CTB' && stop.operator !== 'MTRBUS')) throw new Error(`Unavailable map stop ${join.stopId}`);
    return { id: `${routeId}@${join.sequence}`, sourceId: stop.id.slice(stop.id.indexOf(':') + 1), operator: stop.operator, names: stop.name, latitude: stop.lat, longitude: stop.long, seq: join.sequence };
  });
}
