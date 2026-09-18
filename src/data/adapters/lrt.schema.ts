import { z } from 'zod';
import { hktTimestamp, positiveInt } from './raw.schema';
export const lrtRouteSchema = z.object({ train_length: positiveInt, arrival_departure: z.enum(['A', 'D']), dest_en: z.string(), dest_ch: z.string(), time_en: z.string(), time_ch: z.string(), route_no: z.string(), special: z.number().int(), stop: z.number().int(), additionalInfo1: z.string(), routeRemarkEng2: z.string(), routeRemarkChi2: z.string() });
export const lrtSchema = z.object({ platform_list: z.array(z.object({ platform_id: positiveInt, route_list: z.array(lrtRouteSchema) })), status: z.literal(1), system_time: hktTimestamp });
