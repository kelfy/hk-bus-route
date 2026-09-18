import { describe, expect, it } from 'vitest';
import rawKmb from '../../fixtures/kmb_route_eta.json';
import rawMtr from '../../fixtures/mtr_schedule_TML_TWW.json';
import rawLrt from '../../fixtures/mtr_lrt_600.json';
import { kmbEtaSchema } from '../data/adapters/kmb.schema';
import { mtrSuccessSchema } from '../data/adapters/mtr.schema';
import { lrtSchema } from '../data/adapters/lrt.schema';
import type { Eta } from './models';
import { countdown, formatCountdown, groupEtas, isStale, minutesUntil, sortEtas } from './eta';
import { EtaValidationError, hktTimestamp, timestampMillis } from './etaTime';
const now = new Date('2026-09-17T13:37:00+08:00');
// Explicit fixture-to-domain test projection; production adapters are T0.5.
const captured = kmbEtaSchema.parse(rawKmb);
const arrivals: Eta[] = captured.data.map(row => ({ operator: 'KMB', routeCode: row.route, routeId: `kmb:${row.route}:${row.dir}:${row.service_type}`, stopId: 'kmb:A3ADFCDF8487ADB9', destination: { tc: row.dest_tc, sc: row.dest_sc, en: row.dest_en }, serviceType: row.service_type, direction: row.dir, stopSequence: row.seq, arrivalSequence: row.eta_seq, arrivalAt: row.eta, reportedMinutes: null, observedAt: captured.generated_timestamp, dataTimestamp: row.data_timestamp, remark: { tc: row.rmk_tc, sc: row.rmk_sc, en: row.rmk_en } }));
const sample = arrivals[0];
const after = (seconds: number) => new Date(now.getTime() + seconds * 1000);
describe('T0.4: injected clock and fixture-derived edge cases', () => {
  it('keeps null unknown and rejects invalid absolute timestamps instead of reporting Due', () => {
    expect(minutesUntil(null, now)).toBeNull();
    for (const invalid of ['bad', '2026-09-17T13:37:00', '2026-02-30T13:37:00+08:00']) expect(() => minutesUntil(invalid, now)).toThrow(EtaValidationError);
    expect(() => minutesUntil(sample.arrivalAt, new Date('bad'))).toThrow(EtaValidationError);
  });
  it('floors future estimates and treats fresh 30 seconds past as Due', () => {
    expect(arrivals.map(eta => countdown(eta, now))).toEqual([4, 12, 19, 10, 12, 14]);
    expect(minutesUntil('2026-09-17T13:37:59+08:00', now)).toBe(0);
    expect(countdown({ ...sample, arrivalAt: '2026-09-17T13:36:30+08:00' }, now)).toBe(0);
  });
  it('expires estimates beyond 60 seconds, preserving the boundary grace period', () => {
    expect(minutesUntil('2026-09-17T13:36:00+08:00', now)).toBe(0);
    expect(minutesUntil('2026-09-17T13:35:59+08:00', now)).toBeNull();
  });
  it('suppresses stale cached estimates without changing their published time or remarks', () => {
    const saved = { ...sample, observedAt: now.toISOString(), dataTimestamp: '2026-09-17T13:34:59+08:00' };
    expect(countdown(saved, now)).toBeNull();
    expect(countdown({ ...sample, dataTimestamp: null }, now)).toBeNull();
    expect(saved.arrivalAt).toBe(sample.arrivalAt);
    expect(saved.remark?.tc).toBe('原定班次');
    expect(countdown({ ...sample, arrivalAt: '2026-09-17T13:36:30+08:00', dataTimestamp: saved.dataTimestamp }, now)).toBeNull();
  });
  it('checks missing, stale and future observations with precise freshness boundaries', () => {
    expect(isStale(null, now)).toBe(true);
    expect(isStale(now.toISOString(), after(120))).toBe(false);
    expect(isStale(now.toISOString(), after(120.001))).toBe(true);
    expect(isStale(after(60).toISOString(), now)).toBe(false);
    expect(isStale(after(60.001).toISOString(), now)).toBe(true);
    expect(countdown({ ...sample, dataTimestamp: after(61).toISOString() }, now)).toBeNull();
  });
  it('parses Hong Kong server time independently of the host timezone', () => {
    const value = hktTimestamp('2026-09-17 13:37:00');
    expect(value).toBe('2026-09-17T13:37:00+08:00');
    expect(timestampMillis(value)).toBe(Date.UTC(2026, 8, 17, 5, 37));
    expect(minutesUntil(sample.arrivalAt, new Date('2026-09-17T05:37:00Z'))).toBe(4);
    expect(() => hktTimestamp('2026-02-30 13:37:00')).toThrow(EtaValidationError);
  });
  it('ages MTR/LRT relative estimates from provider time without inventing LRT arrivalAt', () => {
    const mtr = mtrSuccessSchema.parse(rawMtr); const train = mtr.data['TML-TWW'].UP![0];
    const rail: Eta = { ...sample, operator: 'MTR', reportedMinutes: Number(train.ttnt), observedAt: hktTimestamp(mtr.curr_time), arrivalAt: hktTimestamp(train.time), dataTimestamp: null };
    expect(countdown(rail, new Date(hktTimestamp(mtr.curr_time)))).toBe(5);
    expect(countdown(rail, new Date(timestampMillis(rail.observedAt) + 61_000))).toBe(3);
    const lrt = lrtSchema.parse(rawLrt);
    const light: Eta = { ...sample, operator: 'LRT', reportedMinutes: 14, observedAt: hktTimestamp(lrt.system_time), arrivalAt: null, dataTimestamp: null };
    expect(countdown(light, new Date(timestampMillis(light.observedAt) + 60_000))).toBe(13);
    expect(light.arrivalAt).toBeNull();
    expect(countdown({ ...light, reportedMinutes: null }, new Date(light.observedAt))).toBeNull();
    expect(countdown({ ...rail, reportedMinutes: 0 }, new Date(timestampMillis(rail.observedAt) + 60_000))).toBe(0);
    expect(countdown({ ...rail, reportedMinutes: 0 }, new Date(timestampMillis(rail.observedAt) + 60_001))).toBeNull();
    expect(countdown(light, new Date(timestampMillis(light.observedAt) + 120_001))).toBeNull();
    expect(countdown({ ...sample, operator: 'GMB', observedAt: now.toISOString(), dataTimestamp: null }, now)).toBe(4);
  });
  it('sorts stably, puts unknown/expired last, and separates directions, stops and occurrences', () => {
    const earlier = { ...sample, arrivalAt: '2026-09-17T13:38:00+08:00' };
    const expired = { ...sample, arrivalAt: '2026-09-17T13:35:00+08:00', arrivalSequence: 3 };
    const unknown = { ...sample, arrivalAt: null, arrivalSequence: 2 };
    const input = [expired, unknown, sample, earlier];
    expect(sortEtas(input, now)).toEqual([earlier, sample, unknown, expired]);
    expect(input[0]).toBe(expired);
    const ties = [{ ...sample, arrivalSequence: 2 }, sample, { ...sample }];
    expect(sortEtas(ties, now)).toEqual([sample, ties[2], ties[0]]);
    const otherCode = { ...sample, routeCode: '2', routeId: 'kmb:2:O:1' };
    expect(sortEtas([otherCode, sample], now)[0]).toBe(sample);
    const separated = [...arrivals, { ...sample, routeId: 'kmb:1A:I:1' }, { ...sample, stopSequence: 20 }, { ...sample, stopId: 'kmb:another' }];
    const groups = groupEtas(separated, now);
    expect(groups).toHaveLength(5);
    expect(groups.filter(group => group.routeId === 'kmb:1A:I:1')).toHaveLength(2);
    expect(groups[0].arrivals).toHaveLength(3);
    expect(groups[0].arrivals.map(eta => eta.arrivalSequence)).toEqual([1, 2, 3]);
  });
  it('formats unknown, Due and minute units in all three languages', () => {
    expect(formatCountdown(null)).toBe('—');
    expect((['tc', 'sc', 'en'] as const).map(lang => formatCountdown(0, lang))).toEqual(['即將', '即将', 'Due']);
    expect(formatCountdown(4, 'tc')).toBe('4 分');
    expect(formatCountdown(4, 'en')).toBe('4 min');
    expect(() => formatCountdown(-1)).toThrow(EtaValidationError);
  });
});
