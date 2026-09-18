import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { kmbEtaSchema, kmbStopSchema, kmbStopListSchema, kmbRouteListSchema, kmbRouteStopSchema } from './kmb.schema';
import { ctbEtaSchema, ctbStopSchema, ctbRouteListSchema, ctbRouteStopSchema } from './ctb.schema';
import { mtrSchema } from './mtr.schema';
import { lrtSchema } from './lrt.schema';
import { gmbEtaSchema, gmbStopSchema, gmbRouteListSchema, gmbRouteSchema, gmbStopRoutesSchema } from './gmb.schema';
import kmb from '../../../fixtures/kmb_stop_eta.json';
import ctb from '../../../fixtures/ctb_eta.json';
import mtr from '../../../fixtures/mtr_schedule_TML_TWW.json';
import lrt from '../../../fixtures/mtr_lrt_600.json';
import gmb from '../../../fixtures/gmb_stop_eta.json';
const root = new URL('../../../fixtures/', import.meta.url);
const cases: [string, z.ZodType][] = [
  ['kmb_stop_eta.json', kmbEtaSchema], ['kmb_route_eta.json', kmbEtaSchema],
  ['kmb_stop_detail.json', kmbStopSchema], ['kmb_stop_list.json', kmbStopListSchema],
  ['kmb_route_list.json', kmbRouteListSchema], ['kmb_route_stop_1A_O.json', kmbRouteStopSchema],
  ['ctb_eta.json', ctbEtaSchema], ['ctb_route_list.json', ctbRouteListSchema],
  ['ctb_route_stop.json', ctbRouteStopSchema], ['ctb_route_stop_1_I.json', ctbRouteStopSchema],
  ['mtr_schedule_TML_TWW.json', mtrSchema], ['mtr_lrt_600.json', lrtSchema],
  ['gmb_stop_eta.json', gmbEtaSchema], ['gmb_stop.json', gmbStopSchema],
  ['gmb_route_list.json', gmbRouteListSchema], ['gmb_stop_routes_20000010.json', gmbStopRoutesSchema],
];
for (const file of readdirSync(root)) {
  if (/^ctb_stop_.*\.json$/.test(file)) cases.push([file, ctbStopSchema]);
  if (/^gmb_route_\d+\.json$/.test(file)) cases.push([file, gmbRouteSchema]);
}
for (const file of readdirSync(new URL('ctb_a11/', root))) {
  if (file.startsWith('stop_')) cases.push([`ctb_a11/${file}`, ctbStopSchema]);
}
cases.push(['ctb_a11/route_stop_I.json', ctbRouteStopSchema]);
describe('T0.3: captured raw provider contracts (offline)', () => {
  it.each(cases)('validates %s without inventing or normalising fields', (file, schema) => {
    const raw: unknown = JSON.parse(readFileSync(new URL(file, root), 'utf8'));
    expect(schema.safeParse(raw).success).toBe(true);
  });
  it.each([
    ['KMB', kmbEtaSchema, kmb, { ...kmb, data: [{ ...kmb.data[0], eta: {} }] }],
    ['CTB', ctbEtaSchema, ctb, { ...ctb, data: [{ ...ctb.data[0], seq: '18' }] }],
    ['MTR', mtrSchema, mtr, { ...mtr, data: { 'TML-TWW': { ...mtr.data['TML-TWW'], UP: [{ ...mtr.data['TML-TWW'].UP[0], ttnt: {} }] } } }],
    ['LRT', lrtSchema, lrt, { ...lrt, platform_list: [{ platform_id: '2', route_list: [] }] }],
    ['GMB', gmbEtaSchema, gmb, { ...gmb, data: [{ ...gmb.data[0], enabled: 'true' }] }],
  ] as const)('%s accepts its capture and rejects derived corrupted data', (_operator, schema, raw, corrupted) => {
    expect(schema.safeParse(raw).success).toBe(true);
    expect(schema.safeParse(corrupted).success).toBe(false);
  });
});
it('preserves raw types, leading zeroes, null ETA and optional CTB route-only sc', () => {
  expect(kmbStopSchema.parse(JSON.parse(readFileSync(new URL('kmb_stop_detail.json', root), 'utf8'))).data.lat).toBeTypeOf('string');
  expect(ctbEtaSchema.parse(ctb).data[0].stop).toBe('001027');
  expect(kmbEtaSchema.parse({ ...kmb, data: [{ ...kmb.data[0], eta: null }] }).data[0].eta).toBeNull();
  const routes = ctbRouteListSchema.parse(JSON.parse(readFileSync(new URL('ctb_route_list.json', root), 'utf8'))).data;
  expect(routes.find(route => route.route === '47P')?.orig_sc).toBeUndefined();
  expect(ctbEtaSchema.safeParse({ ...ctb, data: [{ ...ctb.data[0], dest_tc: undefined }] }).success).toBe(false);
});
it('accepts documented empty/disabled states and rejects unknown status codes', () => {
  expect(kmbEtaSchema.parse({ ...kmb, data: [] }).data).toEqual([]);
  const empty = { status: 0, resultCode: 0, error: { errorCode: 'NT-204', errorMsg: 'The contents are empty!' } };
  expect(mtrSchema.safeParse(empty).success).toBe(true);
  expect(mtrSchema.safeParse({ ...empty, error: { ...empty.error, errorCode: 'UNKNOWN' } }).success).toBe(false);
  expect(lrtSchema.safeParse({ ...lrt, status: 0 }).success).toBe(false);
  expect(gmbEtaSchema.safeParse({ ...gmb, data: [{ route_id: 1, route_seq: 1, stop_seq: 1, enabled: false, description_tc: 'derived disabled-service test' }] }).success).toBe(true);
  expect(gmbEtaSchema.safeParse({ ...gmb, data: [{ route_id: 1, route_seq: 1, stop_seq: 1, enabled: true }] }).success).toBe(false);
});
