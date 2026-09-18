import { z } from 'zod';
import { hktTimestamp, integerString, positiveIntegerString } from './raw.schema';
export const mtrTrainSchema = z.object({ seq: positiveIntegerString, dest: z.string(), plat: z.string(), time: hktTimestamp, ttnt: integerString, valid: z.enum(['Y', 'N']), source: z.string() });
const station = z.object({ curr_time: hktTimestamp, sys_time: hktTimestamp, UP: z.array(mtrTrainSchema).optional(), DOWN: z.array(mtrTrainSchema).optional() });
export const mtrSuccessSchema = z.object({ status: z.literal(1), message: z.string(), sys_time: hktTimestamp, curr_time: hktTimestamp, isdelay: z.enum(['Y', 'N']), data: z.record(z.string(), station) });
export const mtrEmptySchema = z.object({ resultCode: z.literal(0), error: z.object({ errorCode: z.literal('NT-204'), errorMsg: z.string() }), status: z.literal(0) });
export const mtrSchema = z.union([mtrSuccessSchema, mtrEmptySchema]);
