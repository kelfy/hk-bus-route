import type { Eta, Route, RouteStop, Stop } from '../../domain/models';
import { kmbEtaSchema, kmbRouteListSchema, kmbRouteStopSchema, kmbStopListSchema, kmbStopSchema } from './kmb.schema';
import { AdapterError, hkIso, localised, remark, stopKey, validate } from './parseContext';
export interface ParseContext { stopId: string }
export function parse(raw: unknown, context: ParseContext): Eta[] {
  const stopId = stopKey('kmb', context.stopId); const payload = validate(kmbEtaSchema, raw);
  return payload.data.map(row => ({ operator: 'KMB', routeCode: row.route, destination: localised(row.dest_tc, row.dest_sc, row.dest_en), stopId, routeId: `kmb:${row.route}:${row.dir}:${row.service_type}`, serviceType: row.service_type, stopSequence: row.seq, arrivalSequence: row.eta_seq, arrivalAt: row.eta === null ? null : hkIso(row.eta), reportedMinutes: null, observedAt: hkIso(payload.generated_timestamp), remark: remark(row.rmk_tc, row.rmk_sc, row.rmk_en), dataTimestamp: hkIso(row.data_timestamp), direction: row.dir }));
}
function normaliseStop(row: ReturnType<typeof kmbStopSchema.parse>['data']): Stop {
  return { id: stopKey('kmb', row.stop), operator: 'KMB', name: localised(row.name_tc, row.name_sc, row.name_en), lat: Number(row.lat), long: Number(row.long) };
}
export function parseStops(raw: unknown): Stop[] { return validate(kmbStopListSchema, raw).data.map(normaliseStop); }
export function parseStop(raw: unknown): Stop { return normaliseStop(validate(kmbStopSchema, raw).data); }
export function parseRoutes(raw: unknown): Route[] {
  return validate(kmbRouteListSchema, raw).data.map(row => ({ id: `kmb:${row.route}:${row.bound}:${Number(row.service_type)}`, operator: 'KMB', code: row.route, direction: row.bound, origin: localised(row.orig_tc, row.orig_sc, row.orig_en), destination: localised(row.dest_tc, row.dest_sc, row.dest_en), serviceType: Number(row.service_type) }));
}
export function parseRouteStops(raw: unknown): RouteStop[] {
  return validate(kmbRouteStopSchema, raw).data.map(row => ({ routeId: `kmb:${row.route}:${row.bound}:${Number(row.service_type)}`, stopId: stopKey('kmb', row.stop), sequence: Number(row.seq) }));
}
export async function fetchEtaForStop(context: ParseContext, options?: import('../http').HttpOptions): Promise<Eta[]> {
  const { requestJson } = await import('../http');
  return parse(await requestJson(`https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${encodeURIComponent(context.stopId)}`, kmbEtaSchema, options), context);
}
export async function fetchRoutes(options?: import('../http').HttpOptions): Promise<Route[]> {
  const { requestJson } = await import('../http'); return parseRoutes(await requestJson('https://data.etabus.gov.hk/v1/transport/kmb/route/', kmbRouteListSchema, options));
}
export async function fetchStops(options?: import('../http').HttpOptions): Promise<Stop[]> {
  const { requestJson } = await import('../http'); return parseStops(await requestJson('https://data.etabus.gov.hk/v1/transport/kmb/stop', kmbStopListSchema, options));
}
export async function fetchRouteStops(route: Route, options?: import('../http').HttpOptions): Promise<RouteStop[]> {
  if (route.operator !== 'KMB' || (route.direction !== 'O' && route.direction !== 'I') || !route.serviceType) throw new AdapterError('REQUEST_MISMATCH', 'Invalid KMB route context');
  const { requestJson } = await import('../http'); return parseRouteStops(await requestJson(`https://data.etabus.gov.hk/v1/transport/kmb/route-stop/${encodeURIComponent(route.code)}/${route.direction === 'O' ? 'outbound' : 'inbound'}/${route.serviceType}`, kmbRouteStopSchema, options));
}
