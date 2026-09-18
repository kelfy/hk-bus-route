import { csvRecords } from '../src/data/adapters/csv';
import { mtrBusEtaSchema } from '../src/data/adapters/mtrBus.schema';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const directory = join(process.cwd(), 'fixtures');
const read = (name: string) => JSON.parse(readFileSync(join(directory, name), 'utf8'));

describe('captured static/ETA joins', () => {
  it('resolves every 1A outbound stop and the offline-search acceptance stop', () => {
    const stops = read('kmb_stop_list.json').data as { stop: string; name_tc: string }[];
    const ids = new Set(stops.map((s) => s.stop));
    const routeStops = read('kmb_route_stop_1A_O.json').data as { stop: string }[];
    expect(routeStops.length).toBeGreaterThan(0);
    expect(routeStops.filter((s) => !ids.has(s.stop))).toEqual([]);
    expect(stops.find((s) => s.stop === 'A3ADFCDF8487ADB9')?.name_tc).toContain('中秀茂坪');
  });

  it('resolves CTB 1 stops in both directions with names and coordinates', () => {
    for (const name of ['ctb_route_stop.json', 'ctb_route_stop_1_I.json']) {
      const sequence = read(name).data as { stop: string }[];
      expect(sequence.length).toBeGreaterThan(0);
      for (const occurrence of sequence) {
        const stop = read(`ctb_stop_${occurrence.stop}.json`).data;
        expect(stop.stop).toBe(occurrence.stop);
        for (const lang of ['tc', 'sc', 'en']) expect(stop[`name_${lang}`]).toBeTypeOf('string');
        expect(Number.isFinite(Number(stop.lat))).toBe(true);
        expect(Number.isFinite(Number(stop.long))).toBe(true);
      }
    }
  });

  it('maps every GMB ETA occurrence to region/code/destination and its station label', () => {
    const stopRoutes = read('gmb_stop_routes_20000010.json').data as {
      route_id: number; route_seq: number; stop_seq: number; name_tc: string;
    }[];
    for (const row of read('gmb_stop_eta.json').data) {
      const routes = read(`gmb_route_${row.route_id}.json`).data as {
        route_id: number; region: string; route_code: string;
        directions: { route_seq: number; dest_tc: string }[];
      }[];
      const route = routes.find((r) => r.route_id === row.route_id);
      expect(route).toBeDefined();
      expect(['HKI', 'KLN', 'NT']).toContain(route?.region);
      expect(route?.route_code).toBeTypeOf('string');
      expect(route?.directions.find((d) => d.route_seq === row.route_seq)?.dest_tc).toBeTypeOf('string');
      const stop = stopRoutes.find((s) => s.route_id === row.route_id && s.route_seq === row.route_seq && s.stop_seq === row.stop_seq);
      expect(stop?.name_tc).toBeTypeOf('string');
    }
  });

  it('records provenance for each newly captured provider response', () => {
    const records = read('capture-index.json') as { file: string; url: string; capturedAt: string; trimmed: boolean }[];
    expect(records.length).toBeGreaterThan(0);
    expect(new Set(records.map((r) => r.file)).size).toBe(records.length);
    for (const record of records) {
      expect(record.url.startsWith('https://')).toBe(true);
      expect(Number.isFinite(Date.parse(record.capturedAt))).toBe(true);
      expect(record.trimmed).toBe(false);
      if (record.file.endsWith('.csv')) expect(csvRecords(readFileSync(join(directory, record.file), 'utf8')).length).toBeGreaterThan(0);
      else if (record.file.startsWith('mtr_bus')) expect(mtrBusEtaSchema.safeParse(read(record.file)).success).toBe(true);
      else expect(read(record.file)).toHaveProperty('data');
    }
    for (const name of readdirSync(directory).filter((n) => /^(ctb_stop_|gmb_route_\d|gmb_stop_routes_|ctb_route_stop_1_I)/.test(n))) {
      expect(records.map((r) => r.file)).toContain(name);
    }
  });
});
