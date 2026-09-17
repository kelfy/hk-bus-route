import { z } from 'zod';
import type { MapStop } from '../../domain/mapStops';
const coordinate = (min: number, max: number) => z.string().trim().min(1).pipe(z.coerce.number<string>().finite().min(min).max(max));
export const stopSchema = z.object({ stop: z.string().min(1), name_tc: z.string().min(1), name_en: z.string().min(1), name_sc: z.string().optional(), lat: coordinate(-90, 90), long: coordinate(-180, 180) });
export function normalise(raw: z.infer<typeof stopSchema>, operator: MapStop['operator']): MapStop {
  return { id: `${operator}:${raw.stop}`, sourceId: raw.stop, operator, names: { tc: raw.name_tc, sc: raw.name_sc || raw.name_tc, en: raw.name_en }, latitude: raw.lat, longitude: raw.long };
}
