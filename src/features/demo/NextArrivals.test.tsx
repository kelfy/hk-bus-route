import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { stops } from './data';
vi.mock('react-native', async () => import('react-native-web'));
const { NextArrivals } = await import('./NextArrivals');
const { DemoProvider } = await import('./state');
function render(minutes: readonly number[] | null) {
  return renderToStaticMarkup(createElement(DemoProvider, null, createElement(NextArrivals, { minutes })));
}
it('shows all three sample estimates relative to the same clock, never vehicle gaps', () => {
  const html = render(stops[0].minutes);
  for (const minutes of stops[0].minutes) expect(html).toContain(`aria-label="${minutes} 分"`);
  expect(html).not.toContain('aria-label="8 分"');
  expect(html).toContain('非即時 ETA');
});
it('caps the summary at three and does not invent estimates for unconnected stops', () => {
  expect(render([4, 12, 19, 23])).not.toContain('aria-label="23 分"');
  const unknown = render(null);
  expect(unknown).toContain('此站未接駁路線及到站資料');
  expect(unknown).not.toContain('aria-label="4 分"');
});
