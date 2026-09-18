import type { Eta, LocalisedText, ParsedEtaResponse, Route, Stop } from '../../domain/models';
import { gmbEtaSchema, gmbRouteSchema, gmbStopRoutesSchema, gmbStopSchema } from './gmb.schema';
import { hkIso, localised, missingJoin, remark, stopKey, validate } from './parseContext';
export interface StopOccurrence { providerRouteId: number; routeSequence: number; stopSequence: number; name: LocalisedText }
export interface ParseContext { stopId: string; routes: readonly Route[]; occurrences: readonly StopOccurrence[] }
export function parseResponse(raw: unknown, context: ParseContext): ParsedEtaResponse {
  const stopId = stopKey('gmb', context.stopId); const payload = validate(gmbEtaSchema, raw); const observedAt = hkIso(payload.generated_timestamp);
  const result: ParsedEtaResponse = { etas: [], services: [] };
  for (const row of payload.data) {
    const matches = context.routes.filter(route => route.operator === 'GMB' && route.providerRouteId === row.route_id && route.routeSequence === row.route_seq);
    if (matches.length !== 1) return missingJoin(`Missing or ambiguous GMB route ${row.route_id}/${row.route_seq}`);
    const route = matches[0];
    const names = context.occurrences.filter(stop => stop.providerRouteId === row.route_id && stop.routeSequence === row.route_seq && stop.stopSequence === row.stop_seq);
    if (names.length !== 1) return missingJoin(`Missing or ambiguous GMB stop occurrence ${row.route_id}/${row.route_seq}/${row.stop_seq}`);
    result.services.push({ stopId, routeId: route.id, stopSequence: row.stop_seq, name: names[0].name, state: !row.enabled ? 'disabled' : row.eta.length ? 'available' : 'empty', description: !row.enabled ? remark(row.description_tc ?? null, row.description_sc ?? null, row.description_en ?? null) : null });
    if (!row.enabled) continue;
    for (const arrival of row.eta) result.etas.push({ operator: 'GMB', routeCode: route.code, destination: route.destination, stopId, routeId: route.id, region: route.region, providerRouteId: row.route_id, routeSequence: row.route_seq, stopSequence: row.stop_seq, arrivalSequence: arrival.eta_seq, arrivalAt: hkIso(arrival.timestamp), reportedMinutes: arrival.diff, observedAt, remark: remark(arrival.remarks_tc, arrival.remarks_sc, arrival.remarks_en), dataTimestamp: null, direction: String(row.route_seq) });
  }
  return result;
}
export function parse(raw: unknown, context: ParseContext): Eta[] { return parseResponse(raw, context).etas; }
export function parseRoutes(raw: unknown): Route[] {
  return validate(gmbRouteSchema, raw).data.flatMap(row => row.directions.map(direction => ({ id: `gmb:${row.region}:${row.route_id}:${direction.route_seq}`, operator: 'GMB', code: row.route_code, direction: String(direction.route_seq), origin: localised(direction.orig_tc, direction.orig_sc, direction.orig_en), destination: localised(direction.dest_tc, direction.dest_sc, direction.dest_en), region: row.region, providerRouteId: row.route_id, routeSequence: direction.route_seq })));
}
export function parseOccurrences(raw: unknown): StopOccurrence[] {
  return validate(gmbStopRoutesSchema, raw).data.map(row => ({ providerRouteId: row.route_id, routeSequence: row.route_seq, stopSequence: row.stop_seq, name: localised(row.name_tc, row.name_sc, row.name_en) }));
}
export function parseStop(raw: unknown, context: { stopId: string; name: LocalisedText }): Stop {
  const row = validate(gmbStopSchema, raw).data;
  return { id: stopKey('gmb', context.stopId), operator: 'GMB', name: context.name, lat: row.coordinates.wgs84.latitude, long: row.coordinates.wgs84.longitude };
}
export async function fetchEtaForStop(context: ParseContext, options?: import('../http').HttpOptions): Promise<ParsedEtaResponse> {
  const { requestJson } = await import('../http');
  return parseResponse(await requestJson(`https://data.etagmb.gov.hk/eta/stop/${encodeURIComponent(context.stopId)}`, gmbEtaSchema, options), context);
}
