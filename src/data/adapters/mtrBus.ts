import type { Eta, ParsedEtaResponse, Route, RouteStop, Stop } from '../../domain/models';
import { hktTimestamp, timestampMillis } from '../../domain/etaTime';
import { mtrBusEtaSchema, mtrBusRoutesSchema, mtrBusStopsSchema } from './mtrBus.schema';
import { AdapterError, localised, missingJoin, stopKey, validate } from './parseContext';
import { csvRecords } from './csv';
import { requestJson, requestText, type HttpOptions } from '../http';
export const MTR_BUS_ETA_URL = 'https://rt.data.gov.hk/v1/transport/mtr/bus/getSchedule';
export const MTR_BUS_ROUTES_URL = 'https://opendata.mtr.com.hk/data/mtr_bus_routes.csv';
export const MTR_BUS_STOPS_URL = 'https://opendata.mtr.com.hk/data/mtr_bus_stops.csv';
export interface BusCatalogue { routes: Route[]; stops: Stop[]; routeStops: RouteStop[] }
export function parseCatalogue(rawRoutes: unknown, rawStops: unknown): BusCatalogue {
  const routeRows = validate(mtrBusRoutesSchema, rawRoutes); const stopRows = validate(mtrBusStopsSchema, rawStops);
  const routes: Route[] = []; const stops = new Map<string, Stop>(); const routeStops: RouteStop[] = [];
  if (routeRows.some(row => !row.LINE_UP && !row.LINE_DOWN)) return missingJoin('MTR bus route lacks both direction references');
  const refs = new Set(routeRows.map(row => row.REFERENCE_ID)); if (refs.size !== routeRows.length || stopRows.some(row => !refs.has(row.REFERENCE_ID))) return missingJoin('MTR bus reference identity missing/duplicated');
  for (const row of routeRows) for (const direction of ['O', 'I'] as const) {
    const line = direction === 'O' ? row.LINE_UP : row.LINE_DOWN;
    const sequence = stopRows.filter(stop => stop.REFERENCE_ID === row.REFERENCE_ID && stop.DIRECTION === direction).sort((a, b) => Number(a.STATION_SEQNO) - Number(b.STATION_SEQNO));
    if (!line) { if (sequence.length) return missingJoin('MTR bus direction lacks a line reference'); continue; }
    if (!sequence.length || new Set(sequence.map(stop => stop.STATION_SEQNO)).size !== sequence.length || sequence.some(stop => stop.ROUTE_ID !== row.ROUTE_ID)) return missingJoin('MTR bus route has missing/invalid station sequence');
    const id = `mtrbus:${row.REFERENCE_ID}:${direction}`;
    const name = (stop: typeof sequence[number]) => localised(stop.STATION_NAME_CHI.trim(), undefined, stop.STATION_NAME_ENG.trim());
    routes.push({ id, operator: 'MTRBUS', code: row.ROUTE_ID, direction, referenceId: row.REFERENCE_ID, providerLineRef: line, serviceName: localised(row.ROUTE_NAME_CHI, undefined, row.ROUTE_NAME_ENG), origin: name(sequence[0]), destination: name(sequence[sequence.length - 1]) });
    sequence.forEach((stop, index) => {
      const stopId = stopKey('mtrbus', stop.STATION_ID); const lat = Number(stop.STATION_LATITUDE); const long = Number(stop.STATION_LONGITUDE);
      const previous = stops.get(stopId); if (previous && (previous.lat !== lat || previous.long !== long)) throw new AdapterError('INVALID_PAYLOAD', 'MTR bus station coordinate conflict');
      // Provider names occasionally include an additional interchange suffix for a special variant; retain the first official record.
      if (!previous) stops.set(stopId, { id: stopId, operator: 'MTRBUS', name: name(stop), lat, long });
      // Official K73 inbound CSV skips sequence 6. Canonical positions follow the actual sorted records, without inventing a station.
      routeStops.push({ routeId: id, stopId, sequence: index + 1 });
    });
  }
  return { routes, stops: [...stops.values()], routeStops };
}
export async function fetchCatalogue(options: HttpOptions = {}): Promise<BusCatalogue> {
  const [routes, stops] = await Promise.all([requestText(MTR_BUS_ROUTES_URL, options), requestText(MTR_BUS_STOPS_URL, options)]);
  return parseCatalogue(csvRecords(routes), csvRecords(stops));
}
export interface ParseContext { stopId: string; routeCode: string; receivedAt?: string; routes: readonly Route[]; routeStops: readonly RouteStop[] }
export function parseResponse(raw: unknown, context: ParseContext): ParsedEtaResponse {
  const payload = validate(mtrBusEtaSchema, raw); if (payload.routeName !== context.routeCode) throw new AdapterError('REQUEST_MISMATCH', 'MTR bus returned another route');
  const stopId = stopKey('mtrbus', context.stopId);
  const observedAt = hktTimestamp(`${payload.routeStatusTime.replaceAll('/', '-')}:00`);
  const arrivalAnchor = context.receivedAt === undefined ? timestampMillis(observedAt) : timestampMillis(context.receivedAt);
  const row = payload.busStop.find(stop => stop.busStopId === context.stopId);
  const routes = context.routes.filter(route => route.operator === 'MTRBUS' && route.code === context.routeCode && context.routeStops.some(join => join.routeId === route.id && join.stopId === stopId));
  if (!routes.length) return missingJoin('MTR bus stop lacks indexed route occurrence');
  const services: ParsedEtaResponse['services'] = []; const etas: Eta[] = [];
  for (const route of routes) for (const occurrence of context.routeStops.filter(join => join.routeId === route.id && join.stopId === stopId)) {
    const buses = row?.isSuspended === '1' ? [] : row?.bus.filter(bus => bus.lineRef === route.providerLineRef) ?? [];
    const description = !row ? localised(`資料來源暫無此站到站資料${payload.footerRemarks ? ` · ${payload.footerRemarks}` : ''}`, undefined, `No estimates supplied for this station${payload.footerRemarks ? ` · ${payload.footerRemarks}` : ''}`) : row.isSuspended === '1' ? localised('暫停服務', '暂停服务', 'Service suspended') : payload.status === '0' ? localised(payload.footerRemarks || '資料來源有服務提示', undefined, payload.footerRemarks || 'Provider service notice') : null;
    services.push({ stopId, routeId: route.id, stopSequence: occurrence.sequence, name: route.destination, state: row?.isSuspended === '1' ? 'disabled' : buses.length ? 'available' : 'empty', description });
    buses.forEach((bus, index) => {
      // An empty arrival label is used at departure-only terminals (including 108000-second placeholders).
      const departure = bus.arrivalTimeText === '' && bus.departureTimeText !== '';
      const text = departure ? bus.departureTimeText : bus.arrivalTimeText;
      const seconds = Number(departure ? bus.departureTimeInSecond : bus.arrivalTimeInSecond);
      const known = text !== '' && text.trim() !== '已離開' && text.trim().toLowerCase() !== 'departed' && Number.isSafeInteger(seconds) && seconds >= 0 && seconds < 108000;
      const labels = [departure ? localised('開出時間', '开出时间', 'Departure time') : null, bus.isScheduled === '1' ? localised('原定班次', '原定班次', 'Scheduled service') : null].filter(item => item !== null);
      etas.push({ operator: 'MTRBUS', routeCode: route.code, routeId: route.id, destination: route.destination, stopId, stopSequence: occurrence.sequence, arrivalSequence: index + 1, arrivalAt: known ? new Date(arrivalAnchor + seconds * 1000).toISOString() : null, reportedMinutes: null, observedAt, dataTimestamp: observedAt, direction: route.direction, remark: labels.length ? { tc: labels.map(label => label.tc).join(' · '), sc: labels.map(label => label.sc).join(' · '), en: labels.map(label => label.en).join(' · ') } : null });
    });
  }
  return { etas, services };
}
export function parse(raw: unknown, context: ParseContext): Eta[] { return parseResponse(raw, context).etas; }
export async function fetchEtaForStop(context: ParseContext, options: HttpOptions = {}): Promise<ParsedEtaResponse> {
  const raw = await requestJson(MTR_BUS_ETA_URL, mtrBusEtaSchema, { ...options, method: 'POST', body: JSON.stringify({ language: 'zh', routeName: context.routeCode }) });
  // Seconds are relative to receipt; the provider's minute-precision clock still controls freshness.
  return parseResponse(raw, { ...context, receivedAt: new Date((options.now ?? Date.now)()).toISOString() });
}
