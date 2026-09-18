import { z } from 'zod';
export const ctbRouteSequence = z.object({ data: z.array(z.object({ co: z.literal('CTB'), route: z.string(), dir: z.enum(['O', 'I']), seq: z.number().int().positive(), stop: z.string() })) });
