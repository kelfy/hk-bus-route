import { expect, it } from 'vitest';
import { widgetTimeline } from './widget';
import { fixtureEtaRepository, fixtureClock } from '../data/repositories/fixtureEtaRepository';
import { fixtureStops } from '../data/repositories/fixtureStaticData';
const stop = fixtureStops.find(stop => stop.id === 'kmb:A3ADFCDF8487ADB9')!;
it('prepares one pinned stop and up to three route-group pairs with serialisable props', async () => {
  const data = await fixtureEtaRepository.fetchEtaForStop('KMB', stop.id); const entries = widgetTimeline(stop, data.etas, 'tc', new Date(fixtureClock)); const first = entries[0].props;
  expect(first.rows).toHaveLength(2); expect(first.rows.map(row => row.countdown)).toEqual(['4 分', '10 分']); expect(first.stopName).toContain('中秀茂坪'); expect(first.sourceLabel).toContain('非官方'); expect(first.url).toBe('hktransiteta://stop/kmb%3AA3ADFCDF8487ADB9'); expect(JSON.parse(JSON.stringify(first))).toEqual(first);
});
it('schedules an exact stale boundary with — instead of keeping old due/countdowns', async () => {
  const data = await fixtureEtaRepository.fetchEtaForStop('KMB', stop.id); const start = new Date(fixtureClock); const entries = widgetTimeline(stop, data.etas, 'en', start); const deadline = Date.parse(data.etas[0].dataTimestamp!) + 120_001;
  const stale = entries.find(entry => Date.parse(entry.date) === deadline)!; expect(stale).toBeDefined(); expect(stale.props.rows.every(row => row.countdown === '—')).toBe(true); expect(stale.props.updatedLabel).toContain('Showing saved data'); expect(stale.props.updatedLabel).toContain('13:36:47 HKT'); expect(entries.at(-1)?.props.rows.every(row => row.countdown === '—')).toBe(true);
});
it('keeps null estimates unknown and schedules minute transitions from original absolute times', async () => {
  const data = await fixtureEtaRepository.fetchEtaForStop('KMB', stop.id); const first = data.etas.find(eta => eta.direction === 'O' && eta.arrivalSequence === 1)!;
  const entries = widgetTimeline(stop, [first], 'en', new Date(fixtureClock)); expect(entries.some(entry => entry.props.rows[0].countdown === '3 min')).toBe(true);
  const unknown = widgetTimeline(stop, [{ ...first, arrivalAt: null }], 'tc', new Date(fixtureClock)); expect(unknown.every(entry => entry.props.rows[0].countdown === '—')).toBe(true);
});
it('does not include another physical stop and clears the widget when no stop is pinned', async () => {
  const data = await fixtureEtaRepository.fetchEtaForStop('KMB', stop.id); const other = fixtureStops.find(candidate => candidate.id !== stop.id)!;
  expect(widgetTimeline(other, data.etas, 'sc', new Date(fixtureClock))[0].props.rows).toEqual([]); const empty = widgetTimeline(undefined, data.etas, 'tc', new Date(fixtureClock)); expect(empty[0].props.rows).toEqual([]); expect(empty[0].props.url).toBe('hktransiteta://'); expect(empty[0].props.emptyText).toContain('釘選');
});
it('never promotes old captured data to fresh when a real foreground clock is used', async () => { const data = await fixtureEtaRepository.fetchEtaForStop('KMB', stop.id); expect(widgetTimeline(stop, data.etas, 'tc', new Date('2026-09-19T13:00:00+08:00'))[0].props.rows.every(row => row.countdown === '—')).toBe(true); });
