import { z } from 'zod';
import { envelope, timestamp, positiveInt, latitudeString, longitudeString, direction } from './raw.schema';
export const ctbStopSchema = envelope(z.object({ stop: z.string(), name_tc: z.string(), name_sc: z.string(), name_en: z.string(), lat: latitudeString, long: longitudeString }));
export const ctbRouteListSchema = envelope(z.array(z.object({ co: z.literal('CTB'), route: z.string(), orig_tc: z.string(), orig_en: z.string(), orig_sc: z.string().optional(), dest_tc: z.string(), dest_en: z.string(), dest_sc: z.string().optional(), data_timestamp: timestamp })));
export const ctbRouteStopSchema = envelope(z.array(z.object({ co: z.literal('CTB'), route: z.string(), dir: direction, seq: positiveInt, stop: z.string(), data_timestamp: timestamp })));
export const ctbEtaSchema = envelope(z.array(z.object({ co: z.literal('CTB'), route: z.string(), dir: direction, seq: positiveInt, stop: z.string(), dest_tc: z.string(), dest_sc: z.string(), dest_en: z.string(), eta: z.union([timestamp, z.literal('')]).nullable(), eta_seq: positiveInt, rmk_tc: z.string(), rmk_sc: z.string(), rmk_en: z.string(), data_timestamp: timestamp })));
