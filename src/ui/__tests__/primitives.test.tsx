import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => import('react-native-web'));

const { RoutePill } = await import('../RoutePill');
const { OperatorChip } = await import('../OperatorChip');
const { Countdown } = await import('../Countdown');
const { FreshnessLine } = await import('../FreshnessLine');
const { ThemeProvider } = await import('../theme');

function render(node: React.ReactNode, mode: 'dark' | 'light' = 'dark') {
  return renderToStaticMarkup(createElement(ThemeProvider, { mode }, node));
}

describe('rendered primitives', () => {
  it('renders route and operator labels neutrally in both themes', () => {
    for (const mode of ['dark', 'light'] as const) {
      expect(render(createElement(RoutePill, { code: '1A' }), mode)).toContain('1A');
      expect(render(createElement(OperatorChip, { operator: 'KMB' }), mode)).toContain('KMB');
    }
  });

  it('renders no-estimate and stale states as dashes with accessible descriptions', () => {
    expect(render(createElement(Countdown, { minutes: null }))).toContain('aria-label="暫無估計時間"');
    const stale = render(createElement(Countdown, { minutes: 0, stale: true }));
    expect(stale).toContain('—');
    expect(stale).not.toContain('即將');
  });

  it('renders fresh Due, language units and the published freshness warning', () => {
    expect(render(createElement(Countdown, { minutes: 0, lang: 'en' }))).toContain('Due');
    expect(render(createElement(Countdown, { minutes: 8, lang: 'sc' }))).toContain('分钟');
    expect(render(createElement(FreshnessLine, { ageSeconds: 134 }))).toContain('更新於 2 分 14 秒前');
    expect(render(createElement(FreshnessLine, { ageSeconds: 134 }))).toContain('顯示已儲存資料');
  });
});
