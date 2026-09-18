import { expect, it } from 'vitest';
import { staticCaptureDay } from './staticVersion';
it('shows the catalogue capture calendar day in HKT across UTC midnight and year boundaries', () => {
  expect(staticCaptureDay('2026-09-18T15:59:59Z')).toBe('2026-09-18'); expect(staticCaptureDay('2026-09-18T16:00:00Z')).toBe('2026-09-19'); expect(staticCaptureDay('2026-12-31T16:00:00Z')).toBe('2027-01-01'); expect(staticCaptureDay('2026-09-19T00:00:00+08:00')).toBe('2026-09-19'); expect(() => staticCaptureDay('2026-02-30T00:00:00Z')).toThrow();
});
