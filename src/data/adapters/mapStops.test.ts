import { describe, expect, it } from 'vitest';
import kmb from '../../../fixtures/kmb_stop_list.json';
import ctb from '../../../fixtures/ctb_stop_001027.json';
import { parseKmbMapStops, parseCtbMapStop, stopsInBounds, toGeoJSON } from './mapStops';

describe('captured map stop coordinates', () => {
  it('parses the complete KMB capture and uses longitude first in GeoJSON', () => {
    const stops = parseKmbMapStops(kmb);
    expect(stops).toHaveLength(6741);
    const stop = stops.find(stop => stop.sourceId === 'A3ADFCDF8487ADB9');
    expect(stop).toMatchObject({ latitude: 22.318856, longitude: 114.231353 });
    expect(toGeoJSON(stops).features.find(feature => feature.properties.id === stop?.id)?.geometry.coordinates).toEqual([114.231353, 22.318856]);
  });
  it('preserves CTB coordinates and falls back to the captured traditional name', () => {
    expect(parseCtbMapStop(ctb)).toMatchObject({ id: 'CTB:001027', latitude: 22.288274152091, longitude: 114.15042248053 });
    const { name_sc: omitted, ...data } = ctb.data;
    expect(omitted).toBeDefined();
    expect(parseCtbMapStop({ data }).names.sc).toBe(ctb.data.name_tc);
  });
  it('rejects missing, empty, nonnumeric or out-of-range coordinates', () => {
    for (const lat of ['', 'NaN', '91', 'Infinity', undefined]) expect(() => parseCtbMapStop({ data: { ...ctb.data, lat } })).toThrow();
    expect(() => parseCtbMapStop({ data: { ...ctb.data, long: '181' } })).toThrow();
  });
  it('updates the viewport catalogue and retains boundary stops', () => {
    const stops = [parseCtbMapStop(ctb), ...parseKmbMapStops(kmb)];
    const bounds = { west: 114.149, east: 114.152, south: 22.288, north: 22.289 };
    expect(stopsInBounds(stops, bounds)).toContainEqual(stops[0]);
    expect(stopsInBounds(stops, { west: 0, east: 1, south: 0, north: 1 })).toEqual([]);
    expect(stopsInBounds([stops[0]], { west: stops[0].longitude, east: stops[0].longitude, south: stops[0].latitude, north: stops[0].latitude })).toEqual([stops[0]]);
  });
});
