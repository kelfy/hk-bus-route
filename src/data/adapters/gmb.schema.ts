import { z } from 'zod';
import { envelope, timestamp, positiveInt } from './raw.schema';
export const gmbRegionSchema = z.enum(['HKI', 'KLN', 'NT']);
const remarks = { remarks_tc: z.string().nullable(), remarks_sc: z.string().nullable(), remarks_en: z.string().nullable() };
const occurrence = { route_id: positiveInt, route_seq: positiveInt, stop_seq: positiveInt };
const arrival = z.object({ eta_seq: positiveInt, diff: z.number(), timestamp, ...remarks });
export const gmbEtaSchema = envelope(z.array(z.discriminatedUnion('enabled', [
  z.object({ ...occurrence, enabled: z.literal(true), eta: z.array(arrival) }),
  z.object({ ...occurrence, enabled: z.literal(false), eta: z.array(arrival).optional(), description_tc: z.string().optional(), description_sc: z.string().optional(), description_en: z.string().optional() }),
])));
export const gmbStopSchema = envelope(z.object({ coordinates: z.object({ wgs84: z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }), hk80: z.object({ latitude: z.number(), longitude: z.number() }) }), enabled: z.boolean(), ...remarks, data_timestamp: timestamp }));
export const gmbRouteListSchema = envelope(z.object({ routes: z.object({ HKI: z.array(z.string()), KLN: z.array(z.string()), NT: z.array(z.string()) }), data_timestamp: timestamp }));
const headway = z.object({ weekdays: z.array(z.boolean()).length(7), public_holiday: z.boolean(), headway_seq: positiveInt, start_time: z.string(), end_time: z.string(), frequency: z.number().nullable(), frequency_upper: z.number().nullable() });
const routeDirection = z.object({ route_seq: positiveInt, orig_tc: z.string(), orig_sc: z.string(), orig_en: z.string(), dest_tc: z.string(), dest_sc: z.string(), dest_en: z.string(), ...remarks, headways: z.array(headway), data_timestamp: timestamp });
export const gmbRouteSchema = envelope(z.array(z.object({ route_id: positiveInt, region: gmbRegionSchema, route_code: z.string(), description_tc: z.string(), description_sc: z.string(), description_en: z.string(), directions: z.array(routeDirection), data_timestamp: timestamp })));
export const gmbStopRoutesSchema = envelope(z.array(z.object({ ...occurrence, name_tc: z.string(), name_sc: z.string(), name_en: z.string() })));
