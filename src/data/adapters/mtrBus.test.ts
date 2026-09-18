import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import raw from '../../../fixtures/mtr_bus_eta_K12.json';
import capture from '../../../assets/data/mtr-bus-bootstrap.json';
import { csvRecords } from './csv';
import { parseCatalogue, parseResponse, fetchEtaForStop, fetchCatalogue, MTR_BUS_ETA_URL } from './mtrBus';
import { countdown, isStale } from '../../domain/eta';
import { mtrBusEtaSchema } from './mtrBus.schema';
const catalogue = parseCatalogue(capture.routes, capture.stops);
const context = (stopId: string, routeCode = 'K12') => ({ stopId, routeCode, ...catalogue });
const now = new Date('2026-09-19T06:19:00+08:00');
describe('MTR bus official captures', () => {
  it('validates every captured route and maps bilingual CSV names, coordinates and special variants', () => {
    expect(new Set(catalogue.routes.map(route => route.code)).size).toBe(26); expect(catalogue.routes).toHaveLength(57); expect(catalogue.stops).toHaveLength(676); expect(catalogue.routeStops).toHaveLength(856);
    expect(catalogue.routes.find(route => route.id === 'mtrbus:K12:O')).toMatchObject({ providerLineRef: 'K12_EG', destination: { tc: '八號花園' } });
    expect(catalogue.routes.find(route => route.id === 'mtrbus:K51-2:O')).toMatchObject({ code: 'K51', providerLineRef: 'K51_SHS_FT' });
    const joins = catalogue.routeStops.filter(join => join.routeId === 'mtrbus:K73:I'); expect(joins.map(join => join.sequence)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(catalogue.stops.find(stop => stop.id === 'mtrbus:K12-U010')).toMatchObject({ lat: 22.444414, long: 114.169471 });
    const fixtureRoot = new URL('../../../fixtures/mtr_bus/', import.meta.url);
    for (const file of readdirSync(fixtureRoot)) {
      const raw: unknown = JSON.parse(readFileSync(new URL(file, fixtureRoot), 'utf8')); const payload = mtrBusEtaSchema.parse(raw);
      for (const station of catalogue.routeStops.filter(join => catalogue.routes.some(route => route.code === payload.routeName && route.id === join.routeId))) expect(parseResponse(raw, context(station.stopId.slice(7), payload.routeName)).services.length).toBeGreaterThan(0);
    }
    expect(parseCatalogue(csvRecords(readFileSync(new URL('../../../fixtures/mtr_bus_routes.csv', import.meta.url), 'utf8')), csvRecords(readFileSync(new URL('../../../fixtures/mtr_bus_stops.csv', import.meta.url), 'utf8')))).toEqual(catalogue);
  });
  it('uses provider HKT clock and exact seconds, preserves scheduled service and testing alerts', () => {
    const response = parseResponse(raw, context('K12-D020')); const eta = response.etas[0];
    expect(eta.observedAt).toBe('2026-09-19T06:19:00+08:00'); expect(countdown(eta, now)).toBe(2); expect(countdown(eta, new Date(now.getTime() + 60_000))).toBe(1);
    expect(countdown(eta, new Date(now.getTime() + 120_001))).toBeNull(); expect(isStale(eta.dataTimestamp, new Date(now.getTime() + 120_001))).toBe(true);
    expect(eta.remark?.en).toBe('Scheduled service'); expect(response.services[0].description?.tc).toBe(raw.footerRemarks);
  });
  it('anchors relative seconds at receipt without making old provider timestamps fresh', () => {
    const receipt = new Date(now.getTime() + 47_000); const eta = parseResponse(raw, { ...context('K12-D020'), receivedAt: receipt.toISOString() }).etas[0];
    expect(countdown(eta, receipt)).toBe(2); expect(eta.dataTimestamp).toBe('2026-09-19T06:19:00+08:00'); expect(countdown(eta, new Date(now.getTime() + 120_001))).toBeNull();
  });
  it('handles departure-only terminal placeholders without displaying a 30-hour arrival', () => {
    const result = parseResponse(raw, context('K12-D010')); expect(countdown(result.etas[0], now)).toBe(0); expect(countdown(result.etas[1], now)).toBe(10); expect(result.etas[1].remark?.tc).toBe('開出時間 · 原定班次');
  });
  it('retains suspended/empty status and filters line references at stations shared by variants', () => {
    const suspended = { ...raw, busStop: raw.busStop.map(stop => ({ ...stop, isSuspended: '1' })) }; const parsed = parseResponse(suspended, context('K12-D020'));
    expect(parsed.etas).toEqual([]); expect(parsed.services[0]).toMatchObject({ state: 'disabled', description: { en: 'Service suspended' } });
    const mismatched = { ...raw, busStop: raw.busStop.map(stop => ({ ...stop, bus: stop.bus.map(bus => ({ ...bus, lineRef: 'K12_EG' })) })) };
    expect(parseResponse(mismatched, context('K12-D020')).etas).toEqual([]);
    const departed = { ...raw, busStop: raw.busStop.map(stop => ({ ...stop, bus: stop.bus.map(bus => ({ ...bus, departureTimeInSecond: '-1' })) })) }; expect(parseResponse(departed, context('K12-D010')).etas.every(eta => eta.arrivalAt === null)).toBe(true);
    expect(parseResponse({ ...raw, busStop: raw.busStop.map(stop => ({ ...stop, bus: [] })) }, context('K12-D020')).services[0].state).toBe('empty');
  });
  it('preserves known route/station identities when the official route response has no forecasts', () => {
    const empty: unknown = JSON.parse(readFileSync(new URL('../../../fixtures/mtr_bus/K76S.json', import.meta.url), 'utf8'));
    const station = catalogue.routeStops.find(join => join.routeId === 'mtrbus:K76S:O')!;
    const result = parseResponse(empty, context(station.stopId.slice(7), 'K76S')); expect(result.etas).toEqual([]); expect(result.services[0]).toMatchObject({ state: 'empty' }); expect(result.services[0].description?.en).toContain('No estimates supplied');
  });
  it('rejects request mismatches, missing joins and corrupt seconds/coordinates', () => {
    expect(() => parseResponse(raw, context('not-a-stop'))).toThrow(); expect(() => parseResponse(raw, context('K12-D020', 'K51'))).toThrow();
    const corrupt = { ...raw, busStop: [{ ...raw.busStop[0], bus: [{ ...raw.busStop[0].bus[0], arrivalTimeInSecond: 'oops' }] }] }; expect(() => parseResponse(corrupt, context('K12-D010'))).toThrow();
    expect(() => parseCatalogue(capture.routes, [{ ...capture.stops[0], STATION_LATITUDE: 'not-a-number' }])).toThrow();
  });
  it('POSTs the official route body through retry/timeout/validation transport', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(raw))); expect((await fetchEtaForStop(context('K12-D020'), { fetcher })).etas).toHaveLength(5);
    expect(fetcher.mock.calls[0][0]).toBe(MTR_BUS_ETA_URL); expect(fetcher.mock.calls[0][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ language: 'zh', routeName: 'K12' }), headers: { 'Content-Type': 'application/json' } });
  });
  it('fetches official CSVs via the same bounded transport without component requests', async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async url => new Response(readFileSync(new URL(String(url).endsWith('routes.csv') ? '../../../fixtures/mtr_bus_routes.csv' : '../../../fixtures/mtr_bus_stops.csv', import.meta.url), 'utf8')));
    expect(await fetchCatalogue({ fetcher })).toEqual(catalogue); expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
it('decodes CSV quoting/BOM/CRLF and rejects malformed records', () => {
  expect(csvRecords('\uFEFFa,b\r\n"x,y","say ""hello"""\r\n"line\nbreak",z\r\n')).toEqual([{ a: 'x,y', b: 'say "hello"' }, { a: 'line\nbreak', b: 'z' }]);
  for (const text of ['a,a\n1,2', 'a,b\n1', 'a\n"unclosed', 'a\n"closed"oops']) expect(() => csvRecords(text)).toThrow();
});
