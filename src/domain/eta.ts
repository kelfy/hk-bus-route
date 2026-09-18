import type { Eta, Lang } from './models';
import { copy } from '../i18n';
import { clockMillis, EtaValidationError, timestampMillis } from './etaTime';
const minuteMs = 60_000;
function remainingMinutes(remainingMs: number): number | null {
  return remainingMs < -minuteMs ? null : Math.max(0, Math.floor(remainingMs / minuteMs));
}
export function minutesUntil(iso: string | null, now: Date): number | null {
  const clock = clockMillis(now);
  return iso === null ? null : remainingMinutes(timestampMillis(iso) - clock);
}
export function isStale(dataTimestamp: string | null, now: Date, limitMs = 120_000): boolean {
  const clock = clockMillis(now);
  if (!Number.isFinite(limitMs) || limitMs < 0) throw new EtaValidationError('freshness limit');
  if (dataTimestamp === null) return true;
  const age = clock - timestampMillis(dataTimestamp);
  return age > limitMs || age < -minuteMs;
}
export function countdown(eta: Eta, now: Date): number | null {
  const relative = eta.operator === 'MTR' || eta.operator === 'LRT';
  // GMB has no per-ETA data timestamp; use wrapper observation. Rail uses its server clock.
  const observation = relative || eta.operator === 'GMB' ? eta.observedAt : eta.dataTimestamp;
  if (isStale(observation, now)) return null;
  if (!relative) return minutesUntil(eta.arrivalAt, now);
  if (eta.reportedMinutes === null) return null;
  if (!Number.isFinite(eta.reportedMinutes) || eta.reportedMinutes < 0) throw new EtaValidationError('reported minutes');
  const age = Math.max(0, clockMillis(now) - timestampMillis(eta.observedAt));
  return remainingMinutes(eta.reportedMinutes * minuteMs - age);
}
export function formatCountdown(minutes: number | null, lang: Lang = 'tc'): string {
  if (minutes === null) return '—';
  if (!Number.isFinite(minutes) || minutes < 0) throw new EtaValidationError('countdown');
  const whole = Math.floor(minutes);
  return whole === 0 ? copy(lang, 'due') : `${whole} ${copy(lang, 'minuteUnit')}`;
}
export function sortEtas(etas: readonly Eta[], now: Date): Eta[] {
  // Decorate once: every comparison sees the same injected clock and countdown.
  return etas.map((eta, index) => ({ eta, index, minutes: countdown(eta, now) })).sort((a, b) => {
    const byMinutes = (a.minutes ?? Infinity) - (b.minutes ?? Infinity);
    if (byMinutes && !Number.isNaN(byMinutes)) return byMinutes;
    const byRoute = a.eta.routeCode < b.eta.routeCode ? -1 : a.eta.routeCode > b.eta.routeCode ? 1 : 0;
    return byRoute || a.eta.arrivalSequence - b.eta.arrivalSequence || a.index - b.index;
  }).map(item => item.eta);
}
export interface EtaGroup { stopId: string; routeId: string; stopSequence?: number; arrivals: Eta[] }
export function groupEtas(etas: readonly Eta[], now: Date): EtaGroup[] {
  const groups = new Map<string, EtaGroup>();
  for (const eta of sortEtas(etas, now)) {
    const key = JSON.stringify([eta.stopId, eta.routeId, eta.stopSequence ?? null]);
    const group = groups.get(key);
    if (group) group.arrivals.push(eta);
    else groups.set(key, { stopId: eta.stopId, routeId: eta.routeId, stopSequence: eta.stopSequence, arrivals: [eta] });
  }
  return [...groups.values()];
}
