/** Provider timestamps must include an offset; device timezone is never a parsing input. */
export class EtaValidationError extends Error {
  readonly code = 'ETA_VALIDATION_ERROR';
  constructor(readonly field: string) { super(`Invalid ETA ${field}`); this.name = 'EtaValidationError'; }
}
export function timestampMillis(value: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) throw new EtaValidationError('timestamp');
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, offset] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || Number(hourText) > 23 || Number(minuteText) > 59 || Number(secondText) > 59 || (offset !== 'Z' && (Number(offset.slice(1, 3)) > 23 || Number(offset.slice(4)) > 59))) throw new EtaValidationError('timestamp');
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) throw new EtaValidationError('timestamp');
  return milliseconds;
}
export function hktTimestamp(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) throw new EtaValidationError('HKT timestamp');
  const normalised = `${value.replace(' ', 'T')}+08:00`;
  timestampMillis(normalised); return normalised;
}
export function clockMillis(now: Date): number {
  const milliseconds = now.getTime();
  if (!Number.isFinite(milliseconds)) throw new EtaValidationError('clock');
  return milliseconds;
}
