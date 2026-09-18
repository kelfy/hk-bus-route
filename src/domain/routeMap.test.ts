import { expect, it } from 'vitest';
import { demoRoutes } from '../data/repositories/demoRoutes';
import { joinRouteStops, routeBounds } from './routeMap';
import { toGeoJSON } from './mapStops';
it('joins all captured stops in order, including the whole A11 inbound route', () => {
  const a11 = demoRoutes.find(route => route.id === 'a11')!;
  expect(a11.stops).toHaveLength(22);
  expect(a11.stops[0].names.tc).toContain('機場');
  expect(a11.stops.at(-1)?.names.tc).toContain('北角');
  expect(a11.destination.tc).toBe('北角碼頭');
  expect(a11.stops.map(stop => stop.seq)).toEqual(Array.from({ length: 22 }, (_, index) => index + 1));
  expect(demoRoutes.find(route => route.id === 'kmb1a')?.stops).toHaveLength(35);
  for (const route of demoRoutes) {
    expect(toGeoJSON(route.stops).features).toHaveLength(route.stops.length);
    const [west, south, east, north] = routeBounds(route.stops);
    for (const stop of route.stops) { expect(stop.longitude).toBeGreaterThanOrEqual(west); expect(stop.longitude).toBeLessThanOrEqual(east); expect(stop.latitude).toBeGreaterThanOrEqual(south); expect(stop.latitude).toBeLessThanOrEqual(north); }
  }
});
it('keeps repeated source stops distinct by route occurrence and rejects missing coordinates', () => {
  const stop = demoRoutes[0].stops[0];
  const result = joinRouteStops([{ stop: stop.sourceId, seq: 2 }, { stop: stop.sourceId, seq: 1 }], [stop], 'KMB', 'test');
  expect(result.map(stop => stop.id)).toEqual(['test:1', 'test:2']);
  expect(() => joinRouteStops([{ stop: 'missing', seq: 1 }], [], 'KMB', 'test')).toThrow('Missing captured stop');
});
