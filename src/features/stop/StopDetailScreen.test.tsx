import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { fixtureEtaRepository, fixtureClock } from '../../data/repositories/fixtureEtaRepository';
vi.mock('react-native', async () => import('react-native-web'));
vi.mock('react-native-safe-area-context', async () => ({ SafeAreaView: (await import('react-native-web')).View }));
vi.mock('expo-router', () => ({ router: { push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => false } }));
const query = vi.hoisted(() => ({ data: undefined as unknown, now: new Date('2026-09-17T13:37:00+08:00'), online: true, isPending: false, isError: false, isRefetching: false, refetch: vi.fn() }));
vi.mock('../app/useEta', () => ({ useEta: () => query }));
vi.mock('../app/useCatalogue', async () => { const { developmentCatalogue } = await import('../../data/repositories/staticCatalogue'); return { useCatalogue: () => ({ ...developmentCatalogue, ready: true }) }; });
const { StopDetailScreen } = await import('./StopDetailScreen');
function render() { return renderToStaticMarkup(createElement(StopDetailScreen, { id: 'kmb:A3ADFCDF8487ADB9', routeId: 'kmb:1A:O:1', sequence: '1' })); }
it('includes hero plus two follow-on arrivals per selected group, with canonical attribution', async () => {
  query.data = await fixtureEtaRepository.fetchEtaForStop('KMB', 'A3ADFCDF8487ADB9'); query.now = new Date(fixtureClock);
  const html = render(); for (const value of [4, 12, 19]) expect(html).toContain(`aria-label="${value} 分"`);
  expect(html).toContain('Data source: DATA.GOV.HK'); expect(html).toContain('Unofficial app, not affiliated');
  expect((html.match(/aria-label="4 分"/g) ?? []).length).toBe(1);
});
it('suppresses stale hero and all rows instead of showing cached Due/LIVE', () => {
  query.now = new Date('2026-09-17T13:40:00+08:00'); const html = render();
  expect(html).not.toContain('aria-label="1 分"'); expect(html).toContain('aria-label="暫無估計時間"'); expect(html).toContain('顯示已儲存資料');
});
it('renders a null estimate as unknown while preserving the published remark', async () => {
  const data = await fixtureEtaRepository.fetchEtaForStop('KMB', 'A3ADFCDF8487ADB9');
  query.data = { ...data, etas: data.etas.map(eta => ({ ...eta, arrivalAt: null })) }; query.now = new Date(fixtureClock);
  const html = render(); expect(html).toContain('aria-label="暫無估計時間"'); expect(html).not.toContain('aria-label="即將"'); expect(html).toContain('原定班次');
});
it('keeps an offline first visit usable without a spinner-only screen', () => {
  query.online = false; query.data = undefined; query.isPending = true; query.isError = false;
  const html = render(); expect(html).toContain('暫無網絡 · 未有已儲存到站資料'); expect(html).toContain('更新到站資料'); expect(html).toContain('Data source: DATA.GOV.HK');
});
it('shows saved observations offline but suppresses expired countdowns', async () => {
  query.online = false; query.isPending = false; query.data = await fixtureEtaRepository.fetchEtaForStop('KMB', 'A3ADFCDF8487ADB9'); query.now = new Date('2026-09-17T13:40:00+08:00');
  const html = render(); expect(html).toContain('顯示已儲存資料'); expect(html).toContain('aria-label="暫無估計時間"'); expect(html).not.toContain('aria-label="4 分"');
});
