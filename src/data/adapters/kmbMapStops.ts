import { z } from 'zod';
import { normalise, stopSchema } from './mapStopSchema';
const schema = z.object({ data: z.array(stopSchema) });
export function parse(raw: unknown) { return schema.parse(raw).data.map(stop => normalise(stop, 'KMB')); }
