import { clockMillis, timestampMillis } from './etaTime';
/** Versions roll at 05:00 HKT, independently of the user's device timezone. */
export function staticVersion(now: Date): string { return new Date(clockMillis(now) + (8 - 5) * 3_600_000).toISOString().slice(0, 10); }
/** Capture calendar day is HKT even when the phone is overseas. */
export function staticCaptureDay(capturedAt: string): string { return new Date(timestampMillis(capturedAt) + 8 * 3_600_000).toISOString().slice(0, 10); }
