import type { Eta, LocalisedText } from '../../domain/models';
import { hktTimestamp } from '../../domain/etaTime';
import { mtrSchema } from './mtr.schema';
import { missingJoin, stopKey, validate } from './parseContext';
export interface ParseContext { line: string; station: string; destinationNames: Readonly<Record<string, LocalisedText>> }
export function parse(raw: unknown, context: ParseContext): Eta[] {
  const payload = validate(mtrSchema, raw);
  if (payload.status === 0) return [];
  const station = payload.data[`${context.line}-${context.station}`];
  if (!station) return missingJoin('MTR response lacks requested line/station');
  const observedAt = hktTimestamp(station.curr_time);
  return (['UP', 'DOWN'] as const).flatMap(direction => (station[direction] ?? []).filter(row => row.valid === 'Y').map(row => {
    const destination = context.destinationNames[row.dest]; if (!destination) return missingJoin(`MTR destination ${row.dest} not indexed`);
    return { operator: 'MTR', routeCode: context.line, destination, stopId: stopKey('mtr', context.station), routeId: `mtr:${context.line}:${direction}:${row.dest}`, arrivalSequence: Number(row.seq), arrivalAt: hktTimestamp(row.time), reportedMinutes: Number(row.ttnt), observedAt, remark: null, dataTimestamp: observedAt, platform: row.plat, direction };
  }));
}
export async function fetchEtaForStop(context: ParseContext, options?: import('../http').HttpOptions): Promise<Eta[]> {
  const { requestJson } = await import('../http');
  return parse(await requestJson(`https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=${encodeURIComponent(context.line)}&sta=${encodeURIComponent(context.station)}`, mtrSchema, options), context);
}
