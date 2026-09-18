import { expect, it } from 'vitest';
import { fixtureRoutes, fixtureStops, fixtureRouteStops } from '../data/repositories/fixtureStaticData';
import { canonicalRouteStops } from './routeMap';
it('joins captured station locations in route order without mixing direction variants', () => {
  const stops = canonicalRouteStops('kmb:1A:O:1', [...fixtureRouteStops].reverse(), fixtureStops);
  expect(stops).toHaveLength(35); expect(stops[0].sourceId).toBe('A3ADFCDF8487ADB9'); expect(stops[0].seq).toBe(1); expect(stops[34].seq).toBe(35);
  expect(stops[0].names.tc).toContain('中秀茂坪'); expect(stops[0].latitude).toBeGreaterThan(22); expect(stops[0].longitude).toBeGreaterThan(114);
  expect(canonicalRouteStops('ctb:1:I', fixtureRouteStops, fixtureStops)).toHaveLength(18); expect(fixtureRoutes.find(route => route.id === 'ctb:1:I')?.direction).toBe('I');
});
it('gives repeated physical stops different marker IDs for their route occurrences', () => {
  const stop = fixtureStops[0]; const result = canonicalRouteStops('derived:loop', [{ routeId: 'derived:loop', stopId: stop.id, sequence: 1 }, { routeId: 'derived:loop', stopId: stop.id, sequence: 2 }], [stop]);
  expect(result[0].sourceId).toBe(result[1].sourceId); expect(result[0].id).not.toBe(result[1].id);
});
it('does not silently draw an incomplete route when a catalogue join is missing', () => { expect(() => canonicalRouteStops('kmb:1A:O:1', fixtureRouteStops, [])).toThrow('Unavailable map stop'); });
