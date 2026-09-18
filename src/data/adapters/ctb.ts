import type { Eta, Route, RouteStop, Stop } from '../../domain/models';
import { ctbEtaSchema, ctbRouteListSchema, ctbRouteStopSchema, ctbStopSchema } from './ctb.schema';
import { AdapterError, hkIso, localised, remark, stopKey, validate } from './parseContext';
export interface ParseContext { stopId: string; routeCode?: string; direction?: 'O' | 'I'; stopSequence?: number }
export function parse(raw: unknown, context: ParseContext): Eta[] {
  const stopId = stopKey('ctb', context.stopId); const payload = validate(ctbEtaSchema, raw);
  if (payload.data.some(row => row.stop !== context.stopId || (context.routeCode !== undefined && row.route !== context.routeCode))) throw new AdapterError('REQUEST_MISMATCH', 'Citybus response does not match requested stop/route');
  return payload.data.filter(row => (context.direction === undefined || row.dir === context.direction) && (context.stopSequence === undefined || row.seq === context.stopSequence)).map(row => ({ operator: 'CTB', routeCode: row.route, destination: localised(row.dest_tc, row.dest_sc, row.dest_en), stopId, routeId: `ctb:${row.route}:${row.dir}`, stopSequence: row.seq, arrivalSequence: row.eta_seq, arrivalAt: row.eta === null || row.eta === '' ? null : hkIso(row.eta), reportedMinutes: null, observedAt: hkIso(payload.generated_timestamp), remark: remark(row.rmk_tc, row.rmk_sc, row.rmk_en), dataTimestamp: hkIso(row.data_timestamp), direction: row.dir }));
}
export function parseStop(raw: unknown): Stop {
  const row = validate(ctbStopSchema, raw).data;
  return { id: stopKey('ctb', row.stop), operator: 'CTB', name: localised(row.name_tc, row.name_sc, row.name_en), lat: Number(row.lat), long: Number(row.long) };
}
export function parseRoutes(raw: unknown): Route[] {
  return validate(ctbRouteListSchema, raw).data.flatMap(row => {
    const origin = localised(row.orig_tc, row.orig_sc, row.orig_en), destination = localised(row.dest_tc, row.dest_sc, row.dest_en);
    return [{ id: `ctb:${row.route}:O`, operator: 'CTB', code: row.route, direction: 'O', origin, destination }, { id: `ctb:${row.route}:I`, operator: 'CTB', code: row.route, direction: 'I', origin: destination, destination: origin }];
  });
}
export function parseRouteStops(raw: unknown): RouteStop[] {
  return validate(ctbRouteStopSchema, raw).data.map(row => ({ routeId: `ctb:${row.route}:${row.dir}`, stopId: stopKey('ctb', row.stop), sequence: row.seq }));
}
export async function fetchEtaForStop(context: ParseContext & { routeCode: string }, options?: import('../http').HttpOptions): Promise<Eta[]> {
  const { requestJson } = await import('../http');
  return parse(await requestJson(`https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${encodeURIComponent(context.stopId)}/${encodeURIComponent(context.routeCode)}`, ctbEtaSchema, options), context);
}
export async function fetchRoutes(options?: import('../http').HttpOptions): Promise<Route[]> {
  const { requestJson } = await import('../http'); return parseRoutes(await requestJson('https://rt.data.gov.hk/v2/transport/citybus/route/CTB', ctbRouteListSchema, options));
}
export async function fetchStop(id: string, options?: import('../http').HttpOptions): Promise<Stop> {
  const { requestJson } = await import('../http'); const stop = parseStop(await requestJson(`https://rt.data.gov.hk/v2/transport/citybus/stop/${encodeURIComponent(id)}`, ctbStopSchema, options));
  if (stop.id !== `ctb:${id}`) throw new AdapterError('REQUEST_MISMATCH', 'Citybus stop response identity mismatch'); return stop;
}
export async function fetchRouteStops(route: Route, options?: import('../http').HttpOptions): Promise<RouteStop[]> {
  if (route.operator !== 'CTB' || (route.direction !== 'O' && route.direction !== 'I')) throw new AdapterError('REQUEST_MISMATCH', 'Invalid Citybus route context');
  const { requestJson } = await import('../http'); return parseRouteStops(await requestJson(`https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/${encodeURIComponent(route.code)}/${route.direction === 'O' ? 'outbound' : 'inbound'}`, ctbRouteStopSchema, options));
}
