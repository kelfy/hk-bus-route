import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { fixtureEtaRepository, fixtureClock } from '../../data/repositories/fixtureEtaRepository';
import { fixtureRoutes, fixtureStops } from '../../data/repositories/fixtureStaticData';
vi.mock('react-native', async () => import('react-native-web'));
vi.mock('react-native-safe-area-context', async () => ({ SafeAreaView: (await import('react-native-web')).View }));
vi.mock('expo-router', () => ({ router: { push: vi.fn() } }));
const query = vi.hoisted(() => ({ data: undefined as unknown, now: new Date('2026-09-17T13:37:00+08:00'), mode: 'fixtures', online: true, isPending: false, isFetching: false, isError: false, refetch: vi.fn() }));
vi.mock('../app/useEta', () => ({ useEta: () => query }));
const { RouteArrivals } = await import('./RouteArrivals');
function render(sequence = 1) { return renderToStaticMarkup(createElement(RouteArrivals, { stop: fixtureStops.find(stop => stop.id === 'kmb:A3ADFCDF8487ADB9')!, route: fixtureRoutes.find(route => route.id === 'kmb:1A:O:1')!, sequence })); }
it('expands only the selected route occurrence and uses three parsed estimates', async () => {
  query.data = await fixtureEtaRepository.fetchEtaForStop('KMB', 'A3ADFCDF8487ADB9'); query.now = new Date(fixtureClock); const html = render();
  for (const value of [4, 12, 19]) expect(html).toContain(`aria-label="${value} 分"`); expect(html).not.toContain('aria-label="10 分"'); expect(html).toContain('原定班次'); expect(html).toContain('已擷取樣本 · 固定香港時間');
  expect(render(2)).not.toContain('aria-label="4 分"');
});
it('suppresses stale estimates in the route expansion too', () => { query.now = new Date('2026-09-17T13:40:00+08:00'); const html = render(); expect(html).toContain('aria-label="顯示已儲存資料"'); expect(html).not.toContain('aria-label="4 分"'); });
it('keeps the expanded three arrivals visible while their background request is in flight', async () => {
  query.data = await fixtureEtaRepository.fetchEtaForStop('KMB', 'A3ADFCDF8487ADB9'); query.now = new Date(fixtureClock);
  const settled = render(); query.isFetching = true;
  try { expect(render()).toBe(settled); } finally { query.isFetching = false; }
});
