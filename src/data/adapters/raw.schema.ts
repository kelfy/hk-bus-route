import { z } from 'zod';
// Validate raw wire types. Normalisation belongs to the later parse layer (T0.5).
export const timestamp = z.iso.datetime({ offset: true });
export const hktTimestamp = z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
export const positiveInt = z.number().int().positive();
export const integerString = z.string().regex(/^\d+$/);
export const positiveIntegerString = integerString.refine(value => Number(value) > 0);
export const decimalString = z.string().regex(/^-?\d+(\.\d+)?$/);
export const latitudeString = decimalString.refine(value => Math.abs(Number(value)) <= 90);
export const longitudeString = decimalString.refine(value => Math.abs(Number(value)) <= 180);
export const direction = z.enum(['O', 'I']);
export function envelope<T extends z.ZodType>(data: T) {
  return z.object({ type: z.string(), version: z.string(), generated_timestamp: timestamp, data });
}
