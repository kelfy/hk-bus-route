import { z } from 'zod';
const seconds = z.string().regex(/^-?\d+$/);
const flag = z.enum(['0', '1']);
export const mtrBusEtaSchema = z.object({
  routeName: z.string().min(1), routeStatusTime: z.string().regex(/^\d{4}[/-]\d{2}[/-]\d{2} \d{2}:\d{2}$/), status: flag,
  footerRemarks: z.string().nullable(), busStop: z.array(z.object({
    busStopId: z.string().min(1), isSuspended: flag,
    bus: z.array(z.object({ arrivalTimeInSecond: seconds, arrivalTimeText: z.string(), departureTimeInSecond: seconds, departureTimeText: z.string(), lineRef: z.string().min(1), isScheduled: flag })),
  })),
});
export const mtrBusRoutesSchema = z.array(z.object({ ROUTE_ID: z.string().min(1), ROUTE_NAME_CHI: z.string().min(1), ROUTE_NAME_ENG: z.string().min(1), IS_CIRCULAR: flag, LINE_UP: z.string(), LINE_DOWN: z.string(), REFERENCE_ID: z.string().min(1) })).nonempty();
export const mtrBusStopsSchema = z.array(z.object({ ROUTE_ID: z.string().min(1), DIRECTION: z.enum(['O', 'I']), STATION_SEQNO: z.string().regex(/^[1-9]\d*$/), STATION_ID: z.string().min(1), STATION_LATITUDE: z.string().refine(value => value.trim() !== '' && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= 90), STATION_LONGITUDE: z.string().refine(value => value.trim() !== '' && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= 180), STATION_NAME_CHI: z.string().min(1), STATION_NAME_ENG: z.string().min(1), REFERENCE_ID: z.string().min(1) })).nonempty();
