import { z } from 'zod';
import { envelope, timestamp, positiveInt, positiveIntegerString, latitudeString, longitudeString, direction } from './raw.schema';
export const kmbStopRowSchema = z.object({ stop: z.string(), name_tc: z.string(), name_sc: z.string(), name_en: z.string(), lat: latitudeString, long: longitudeString });
export const kmbStopSchema = envelope(kmbStopRowSchema);
export const kmbStopListSchema = envelope(z.array(kmbStopRowSchema));
export const kmbRouteListSchema = envelope(z.array(z.object({ route: z.string(), bound: direction, service_type: positiveIntegerString, orig_tc: z.string(), orig_sc: z.string(), orig_en: z.string(), dest_tc: z.string(), dest_sc: z.string(), dest_en: z.string() })));
export const kmbRouteStopSchema = envelope(z.array(z.object({ route: z.string(), bound: direction, service_type: positiveIntegerString, seq: positiveIntegerString, stop: z.string() })));
export const kmbEtaSchema = envelope(z.array(z.object({
  co: z.literal('KMB'), route: z.string(), dir: direction, service_type: positiveInt, seq: positiveInt,
  dest_tc: z.string(), dest_sc: z.string(), dest_en: z.string(), eta_seq: positiveInt,
  eta: timestamp.nullable(), rmk_tc: z.string(), rmk_sc: z.string(), rmk_en: z.string(), data_timestamp: timestamp,
})));
