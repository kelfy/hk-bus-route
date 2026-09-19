import { expect, it } from 'vitest';
import { productionBootstrap } from '../../data/repositories/staticCatalogue';
import { catalogueMapStops } from './catalogueStops';

it('maps every validated production stop to its canonical map marker without changing coordinates', () => {
  const snapshot = productionBootstrap!; const stops = catalogueMapStops(snapshot);
  expect(stops).toHaveLength(snapshot.stops.length); expect(new Set(stops.map(stop => stop.id)).size).toBe(stops.length);
  for (const operator of ['KMB', 'CTB', 'MTRBUS']) expect(stops.some(stop => stop.operator === operator)).toBe(true);
  const source = snapshot.stops.find(stop => stop.id === stops[0].id)!;
  expect(stops[0]).toEqual({ id: source.id, sourceId: source.id.slice(source.id.indexOf(':') + 1), operator: source.operator, names: source.name, latitude: source.lat, longitude: source.long });
});
