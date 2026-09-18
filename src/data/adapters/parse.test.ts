import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { Eta } from '../../domain/models';
import { countdown, groupEtas } from '../../domain/eta';
import * as kmb from './kmb';
import * as ctb from './ctb';
import * as mtr from './mtr';
import * as lrt from './lrt';
import * as gmb from './gmb';
import { AdapterError } from './parseContext';
import rawKmb from '../../../fixtures/kmb_stop_eta.json';
import rawCtb from '../../../fixtures/ctb_eta.json';
import rawMtr from '../../../fixtures/mtr_schedule_TML_TWW.json';
import rawLrt from '../../../fixtures/mtr_lrt_600.json';
import rawGmb from '../../../fixtures/gmb_stop_eta.json';
import rawOccurrences from '../../../fixtures/gmb_stop_routes_20000010.json';
const root = new URL('../../../fixtures/', import.meta.url);
const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(name, root), 'utf8'));
const routes = readdirSync(root).filter(file => /^gmb_route_\d+\.json$/.test(file)).flatMap(file => gmb.parseRoutes(fixture(file)));
const gmbContext = { stopId: '20000010', routes, occurrences: gmb.parseOccurrences(rawOccurrences) };
const mtrContext = { line: 'TML', station: 'TWW', destinationNames: { TUM: { tc: 'TUM', sc: 'TUM', en: 'TUM' }, WKS: { tc: 'WKS', sc: 'WKS', en: 'WKS' } } };
describe('T0.5 operator parsing, offline captured payloads', () => {
  it('normalises KMB static numeric strings and preserves all route variants', () => {
    const stops = kmb.parseStops(fixture('kmb_stop_list.json')); expect(stops).toHaveLength(6741);
    const stop = kmb.parseStop(fixture('kmb_stop_detail.json')); expect(stop.id).toBe('kmb:A3ADFCDF8487ADB9'); expect(stop.lat).toBeTypeOf('number');
    const routes = kmb.parseRoutes(fixture('kmb_route_list.json')); expect(routes.every(route => typeof route.serviceType === 'number')).toBe(true);
    const sequence = kmb.parseRouteStops(fixture('kmb_route_stop_1A_O.json')); expect(sequence).toHaveLength(35); expect(sequence[0].sequence).toBe(1);
    expect(sequence[0].routeId).toBe('kmb:1A:O:1');
  });
  it('preserves KMB observation, remarks, null and empty estimates without inferred explanations', () => {
    const etas = kmb.parse(rawKmb, { stopId: 'A3ADFCDF8487ADB9' }); expect(etas).toHaveLength(6);
    expect(etas[0].remark?.tc).toBe('原定班次'); expect(etas[0].serviceType).toBe(1);
    expect(etas.filter(eta => eta.direction === 'O').map(eta => countdown(eta, new Date('2026-09-17T13:37:00+08:00')))).toEqual([4, 12, 19]);
    const derived = kmb.parse({ ...rawKmb, data: [{ ...rawKmb.data[0], eta: null }] }, { stopId: 'A3ADFCDF8487ADB9' });
    expect(derived[0].arrivalAt).toBeNull(); expect(derived[0].reportedMinutes).toBeNull(); expect(derived[0].remark?.tc).toBe('原定班次');
    expect(kmb.parse({ ...rawKmb, data: [] }, { stopId: 'x' })).toEqual([]);
  });
  it('keeps Citybus leading zeroes and uses route-list tc→sc fallback only where absent', () => {
    const stop = ctb.parseStop(fixture('ctb_stop_001027.json')); expect(stop.id).toBe('ctb:001027'); expect(stop.lat).toBeTypeOf('number');
    const routes = ctb.parseRoutes(fixture('ctb_route_list.json'));
    const missingSc = routes.find(route => route.id === 'ctb:47P:O')!; expect(missingSc.origin.sc).toBe(missingSc.origin.tc);
    expect(ctb.parseRouteStops(fixture('ctb_route_stop.json'))[0].sequence).toBe(1);
    for (const file of readdirSync(new URL('ctb_a11/', root)).filter(file => file.startsWith('stop_'))) expect(ctb.parseStop(fixture(`ctb_a11/${file}`)).id).toMatch(/^ctb:0/);
  });
  it('separates same-code opposite-direction Citybus ETAs and repeated occurrences', () => {
    const etas = ctb.parse(rawCtb, { stopId: '001027', routeCode: '1' }); expect(etas).toHaveLength(6);
    const groups = groupEtas(etas, new Date('2026-09-17T13:37:18+08:00')); expect(groups).toHaveLength(2); expect(groups.map(group => group.arrivals.length)).toEqual([3, 3]);
    expect(ctb.parse(rawCtb, { stopId: '001027', routeCode: '1', direction: 'O', stopSequence: 1 })).toHaveLength(3);
    expect(() => ctb.parse(rawCtb, { stopId: '001028' })).toThrow(AdapterError);
    expect(() => ctb.parse(rawCtb, { stopId: '001027', routeCode: '2' })).toThrow(AdapterError);
  });
  it('preserves captured Citybus joint-service empty estimates and remarks', () => {
    const captured = fixture('ctb_eta_111_joint.json'); const etas = ctb.parse(captured, { stopId: '001027', routeCode: '111' }); expect(etas).toHaveLength(3); expect(etas.filter(eta => eta.arrivalAt === null)).toHaveLength(2); expect(etas[0].remark?.tc).toBe('九巴時段'); expect(etas[0].remark?.en).toBe('KMB Cycle'); expect(countdown(etas[0], new Date('2026-09-19T05:49:19+08:00'))).toBeNull(); expect(etas[2].arrivalAt).toBe('2026-09-19T06:30:00.000+08:00');
    for (const eta of [' ', 'unknown', 0]) expect(() => ctb.parse({ ...rawCtb, data: [{ ...rawCtb.data[0], eta }] }, { stopId: '001027' })).toThrow(AdapterError);
  });
  it('normalises MTR server time to HKT, preserves published ttnt/time and filters valid=N', () => {
    const etas = mtr.parse(rawMtr, mtrContext); expect(etas).toHaveLength(8); expect(etas[0].reportedMinutes).toBe(5); expect(etas[0].arrivalAt).toBe('2026-09-17T13:42:07+08:00');
    expect(etas[0].observedAt).toBe('2026-09-17T13:37:07+08:00'); expect(etas[0].routeId).toBe('mtr:TML:UP:TUM');
    const derived = { ...rawMtr, data: { 'TML-TWW': { ...rawMtr.data['TML-TWW'], UP: [{ ...rawMtr.data['TML-TWW'].UP[0], valid: 'N' }] } } };
    expect(mtr.parse(derived, mtrContext)).toHaveLength(4);
    expect(mtr.parse({ status: 0, resultCode: 0, error: { errorCode: 'NT-204', errorMsg: 'The contents are empty!' } }, mtrContext)).toEqual([]);
    expect(() => mtr.parse(rawMtr, { ...mtrContext, destinationNames: {} })).toThrow(AdapterError);
  });
  it('parses LRT 14 mins, keeps unknown/unsupported text and falls back ch→tc/sc', () => {
    const etas = lrt.parse(rawLrt, { stopId: '600' }); expect(etas[0].reportedMinutes).toBe(14); expect(etas[0].arrivalAt).toBeNull(); expect(etas[0].destination.sc).toBe('屯門碼頭');
    const row = rawLrt.platform_list[0].route_list[0];
    for (const text of ['-', 'Arriving']) {
      const derived = { ...rawLrt, platform_list: [{ platform_id: 2, route_list: [{ ...row, time_en: text }] }] };
      const eta = lrt.parse(derived, { stopId: '600' })[0]; expect(eta.reportedMinutes).toBeNull(); expect(eta.remark?.en).toContain(text);
    }
    const repeated = lrt.parse({ ...rawLrt, platform_list: [{ platform_id: 2, route_list: [row, row] }] }, { stopId: '600' });
    expect(repeated.map(eta => eta.arrivalSequence)).toEqual([1, 2]);
  });
  it('joins every GMB route/stop occurrence without inventing universal stop labels', () => {
    const result = gmb.parseResponse(rawGmb, gmbContext); expect(result.etas).toHaveLength(7); expect(result.services).toHaveLength(7);
    expect(result.services.filter(service => service.state === 'empty')).toHaveLength(4);
    const eta = result.etas.find(eta => eta.providerRouteId === 2003045)!;
    expect(eta.routeId).toBe('gmb:HKI:2003045:2'); expect(eta.destination.tc).toBe('薄扶林花園'); expect(eta.region).toBe('HKI'); expect(eta.reportedMinutes).toBe(2); expect(eta.dataTimestamp).toBeNull();
    expect(eta.observedAt).toBe('2026-09-17T13:37:22.469+08:00');
    const stop = gmb.parseStop(fixture('gmb_stop.json'), { stopId: '20000010', name: result.services[0].name }); expect(stop.id).toBe('gmb:20000010'); expect(stop.lat).toBeTypeOf('number');
    expect(() => gmb.parse(rawGmb, { ...gmbContext, routes: [] })).toThrow(AdapterError);
    expect(() => gmb.parse(rawGmb, { ...gmbContext, occurrences: [] })).toThrow(AdapterError);
  });
  it('preserves disabled GMB status/description without fabricating arrivals', () => {
    const derived = { ...rawGmb, data: [{ ...rawGmb.data[0], enabled: false, description_tc: 'derived disabled service', description_sc: '', description_en: 'disabled' }] };
    const result = gmb.parseResponse(derived, gmbContext); expect(result.etas).toEqual([]); expect(result.services[0].state).toBe('disabled'); expect(result.services[0].description?.en).toBe('disabled');
  });
  it('reports corrupted payloads as typed validation errors', () => {
    try { kmb.parse({ ...rawKmb, data: [{ ...rawKmb.data[0], eta: '2026-02-30T13:00:00+08:00' }] }, { stopId: 'x' }); throw new Error('Expected rejection'); }
    catch (error) { expect(error).toBeInstanceOf(AdapterError); if (error instanceof AdapterError) expect(error.code).toBe('INVALID_PAYLOAD'); }
  });
  it('returns serialisable data only, preserving raw arrival/observation rather than countdowns', () => {
    const etas: Eta[] = [...kmb.parse(rawKmb, { stopId: 'x' }), ...ctb.parse(rawCtb, { stopId: '001027' }), ...mtr.parse(rawMtr, mtrContext), ...lrt.parse(rawLrt, { stopId: '600' }), ...gmb.parse(rawGmb, gmbContext)];
    const roundTrip: unknown = JSON.parse(JSON.stringify(etas)); expect(z.array(z.object({ arrivalSequence: z.number(), observedAt: z.string(), arrivalAt: z.string().nullable() })).parse(roundTrip)).toHaveLength(28);
    expect(etas.every(eta => !('minutes' in eta))).toBe(true);
  });
});
