import { expect, it } from 'vitest';
import { intersectsViewport } from './viewport';
it('enables partially visible cards but excludes cards beyond either viewport edge', () => {
  expect(intersectsViewport(200, 300, 0, 600)).toBe(true); expect(intersectsViewport(500, 300, 0, 600)).toBe(true); expect(intersectsViewport(600, 300, 0, 600)).toBe(false); expect(intersectsViewport(100, 100, 200, 600)).toBe(false); expect(intersectsViewport(100, 101, 200, 600)).toBe(true);
});
it('waits for actual viewport/card layout rather than starting every pinned query', () => { expect(intersectsViewport(0, 0, 0, 600)).toBe(false); expect(intersectsViewport(0, 200, 0, 0)).toBe(false); });
