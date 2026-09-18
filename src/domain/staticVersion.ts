import { clockMillis } from './etaTime';
/** Versions roll at 05:00 HKT, independently of the user's device timezone. */
export function staticVersion(now: Date): string { return new Date(clockMillis(now) + (8 - 5) * 3_600_000).toISOString().slice(0, 10); }
