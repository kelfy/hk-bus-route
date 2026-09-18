import type { Eta, Lang, Stop } from './models';
import { countdown, formatCountdown, groupEtas, isStale, sortEtas } from './eta';
import { clockMillis, timestampMillis } from './etaTime';
import { copy } from '../i18n';
export interface WidgetRow { id: string; code: string; destination: string; countdown: string; stale: boolean; soon: boolean }
export interface WidgetProps { stopName: string; rows: WidgetRow[]; updatedLabel: string; sourceLabel: string; emptyText: string; url: string }
export interface WidgetEntry { date: string; props: WidgetProps }
function observation(eta: Eta) { return eta.operator === 'MTR' || eta.operator === 'LRT' || eta.operator === 'GMB' ? eta.observedAt : eta.dataTimestamp; }
function hktTime(milliseconds: number) { return new Date(milliseconds + 8 * 3_600_000).toISOString().slice(11, 19); }
/** No network, clock reads or display-minute persistence: future entries age the same observations. */
export function widgetTimeline(stop: Stop | undefined, etas: readonly Eta[], lang: Lang, now: Date, unavailableId?: string): WidgetEntry[] {
  const start = clockMillis(now); const end = start + 180_001;
  const groups = stop ? groupEtas(etas.filter(eta => eta.stopId === stop.id), now).slice(0, 3) : [];
  const times = new Set([start, end]);
  const add = (time: number) => { if (time > start && time <= end) times.add(time); };
  for (const group of groups) for (const eta of group.arrivals) {
    const observed = observation(eta); if (observed !== null) { const stamp = timestampMillis(observed); add(stamp - 60_000); add(stamp + 120_001); }
    const anchor = eta.operator === 'MTR' || eta.operator === 'LRT' ? eta.reportedMinutes === null ? null : timestampMillis(eta.observedAt) + eta.reportedMinutes * 60_000 : eta.arrivalAt === null ? null : timestampMillis(eta.arrivalAt);
    if (anchor !== null && Number.isFinite(anchor)) { add(anchor + 60_001); const remainder = ((anchor - start) % 60_000 + 60_000) % 60_000; for (let time = start + remainder + 1; time <= end; time += 60_000) add(time); }
  }
  const stamps = groups.flatMap(group => group.arrivals.map(observation)).filter((stamp): stamp is string => stamp !== null).map(timestampMillis);
  const oldest = stamps.length ? Math.min(...stamps) : undefined;
  return [...times].sort((a, b) => a - b).map(time => {
    const at = new Date(time);
    const rows = groups.map(group => { const eta = sortEtas(group.arrivals, at)[0]; const minutes = countdown(eta, at); return { id: `${eta.routeId}:${eta.stopSequence ?? ''}`, code: eta.routeCode, destination: eta.destination[lang], countdown: formatCountdown(minutes, lang), stale: isStale(observation(eta), at), soon: minutes !== null && minutes < 3 }; });
    const saved = rows.some(row => row.stale);
    return { date: at.toISOString(), props: { stopName: stop?.name[lang] ?? copy(lang, unavailableId ? 'appUnavailableStop' : 'demoNoPins'), rows, updatedLabel: oldest === undefined ? copy(lang, 'freshnessUnknown') : `${copy(lang, 'widgetUpdatedAt')} ${hktTime(oldest)} HKT${saved ? ` · ${copy(lang, 'savedData')}` : ''}`, sourceLabel: `DATA.GOV.HK · ${copy(lang, 'widgetUnofficial')}`, emptyText: stop ? copy(lang, 'noEstimate') : copy(lang, unavailableId ? 'appUnavailableStop' : 'demoNoPins'), url: stop || unavailableId ? `hktransiteta://stop/${encodeURIComponent(stop?.id ?? unavailableId!)}` : 'hktransiteta://' } };
  }).filter((entry, index, entries) => index === 0 || JSON.stringify(entry.props) !== JSON.stringify(entries[index - 1].props));
}
