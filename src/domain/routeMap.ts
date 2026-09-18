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
