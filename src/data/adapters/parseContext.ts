import { z } from 'zod';
import type { LocalisedText } from '../../domain/models';
import { EtaValidationError, timestampMillis } from '../../domain/etaTime';
export type AdapterErrorCode = 'INVALID_PAYLOAD' | 'INCOMPLETE_STATIC_DATA' | 'REQUEST_MISMATCH';
export class AdapterError extends Error {
  constructor(readonly code: AdapterErrorCode, message: string, options?: ErrorOptions) { super(message, options); this.name = 'AdapterError'; }
}
export function validate<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) throw new AdapterError('INVALID_PAYLOAD', 'Provider response failed validation', { cause: result.error });
  return result.data;
}
export function hkIso(value: string): string {
  try { return new Date(timestampMillis(value) + 8 * 3_600_000).toISOString().replace('Z', '+08:00'); }
  catch (error) { if (error instanceof EtaValidationError) throw new AdapterError('INVALID_PAYLOAD', 'Invalid provider timestamp', { cause: error }); throw error; }
}
export function stopKey(provider: string, sourceId: string): string {
  if (!sourceId || sourceId.includes(':')) throw new AdapterError('REQUEST_MISMATCH', 'Expected an unqualified provider stop ID');
  return `${provider}:${sourceId}`;
}
export function localised(tc: string, sc: string | undefined | null, en: string): LocalisedText { return { tc, sc: sc ?? tc, en }; }
export function remark(tc: string | null, sc: string | null, en: string | null): LocalisedText | null {
  return tc || sc || en ? { tc: tc ?? '', sc: sc ?? tc ?? '', en: en ?? '' } : null;
}
export function missingJoin(message: string): never { throw new AdapterError('INCOMPLETE_STATIC_DATA', message); }
