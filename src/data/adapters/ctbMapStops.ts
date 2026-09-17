import { z } from 'zod';
import { normalise, stopSchema } from './mapStopSchema';
const schema = z.object({ data: stopSchema });
export function parse(raw: unknown) { return normalise(schema.parse(raw).data, 'CTB'); }
