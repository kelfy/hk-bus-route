import { z } from 'zod';
export const kmbRouteSequence = z.object({ data: z.array(z.object({ route: z.string(), bound: z.enum(['O', 'I']), service_type: z.string(), seq: z.string().pipe(z.coerce.number<string>().int().positive()), stop: z.string() })) });
