import type { Eta } from '../../domain/models';
import { hktTimestamp } from '../../domain/etaTime';
import { lrtSchema } from './lrt.schema';
import { localised, remark, stopKey, validate } from './parseContext';
export interface ParseContext { stopId: string }
export function parse(raw: unknown, context: ParseContext): Eta[] {
  const stopId = stopKey('lrt', context.stopId); const payload = validate(lrtSchema, raw); const observedAt = hktTimestamp(payload.system_time);
  return payload.platform_list.flatMap(platform => {
    const sequences = new Map<string, number>();
    return platform.route_list.map(row => {
      const routeId = `lrt:${row.route_no}:${platform.platform_id}:${row.dest_en}`;
      const arrivalSequence = (sequences.get(routeId) ?? 0) + 1; sequences.set(routeId, arrivalSequence);
      // Only captured minute strings are understood; preserve unsupported text without guessing Due.
      const match = /^(\d+) mins?$/.exec(row.time_en);
      const publishedRemark = [row.additionalInfo1, row.routeRemarkChi2, match ? '' : row.time_ch].filter(Boolean).join(' · ');
      const englishRemark = [row.additionalInfo1, row.routeRemarkEng2, match ? '' : row.time_en].filter(Boolean).join(' · ');
      return { operator: 'LRT', routeCode: row.route_no, destination: localised(row.dest_ch, row.dest_ch, row.dest_en), stopId, routeId, arrivalSequence, arrivalAt: null, reportedMinutes: match ? Number(match[1]) : null, observedAt, remark: remark(publishedRemark, publishedRemark, englishRemark), dataTimestamp: observedAt, platform: String(platform.platform_id), direction: row.arrival_departure };
    });
  });
}
export async function fetchEtaForStop(context: ParseContext, options?: import('../http').HttpOptions): Promise<Eta[]> {
  const { requestJson } = await import('../http');
  return parse(await requestJson(`https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=${encodeURIComponent(context.stopId)}&with_special=1`, lrtSchema, options), context);
}
