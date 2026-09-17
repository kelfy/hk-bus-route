import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { countdownPresentation, freshnessPresentation } from '../presentation';
import { dictionaries } from '../../i18n';

describe('countdown display, not ETA calculation', () => {
  it('uses a captured arrival’s remaining minutes with a fixed fixture clock', () => {
    const fixture = JSON.parse(readFileSync('fixtures/kmb_stop_eta.json', 'utf8'));
    const now = Date.parse('2026-09-17T13:37:00+08:00');
    const minutes = Math.floor((Date.parse(fixture.data[0].eta) - now) / 60_000);
    expect(countdownPresentation(minutes)).toMatchObject({ value: '4', suffix: '分', tone: 'textPrimary' });
  });

  it('never turns missing, invalid or stale estimates into Due', () => {
    for (const value of [null, NaN, Infinity, -1]) {
      expect(countdownPresentation(value).value).toBe('—');
    }
    expect(countdownPresentation(8, true).value).toBe('—');
    expect(countdownPresentation(0, true).value).toBe('—');
  });

  it('uses the exact less-than-three boundary', () => {
    expect(countdownPresentation(2).tone).toBe('soon');
    expect(countdownPresentation(3).tone).toBe('textPrimary');
    expect(countdownPresentation(0).value).toBe('即將');
  });

  it('localises Due and minute units in all three languages', () => {
    expect(countdownPresentation(0, false, 'en').value).toBe('Due');
    expect(countdownPresentation(0, false, 'sc').value).toBe('即将');
    expect(countdownPresentation(8, false, 'sc').suffix).toBe('分钟');
    expect(countdownPresentation(8, false, 'en').suffix).toBe('min');
    expect(Object.keys(dictionaries.sc).sort()).toEqual(Object.keys(dictionaries.tc).sort());
    expect(Object.keys(dictionaries.en).sort()).toEqual(Object.keys(dictionaries.tc).sort());
  });
});

describe('freshness presentation', () => {
  it('warns only past 120 s and does not pretend unknown/future observations are fresh', () => {
    expect(freshnessPresentation(120).stale).toBe(false);
    expect(freshnessPresentation(120.1).stale).toBe(true);
    expect(freshnessPresentation(null).stale).toBe(true);
    expect(freshnessPresentation(-61).stale).toBe(true);
    expect(freshnessPresentation(NaN).stale).toBe(true);
    expect(freshnessPresentation(-30).text).toBe('更新於 0 秒前');
  });

  it('shows provider age and saved-data status in each language', () => {
    expect(freshnessPresentation(12).text).toBe('更新於 12 秒前');
    expect(freshnessPresentation(134).text).toBe('更新於 2 分 14 秒前 · 顯示已儲存資料');
    expect(freshnessPresentation(134, 'en').text).toBe('Updated 2m 14s ago · Showing saved data');
    expect(freshnessPresentation(12, 'sc').text).toBe('更新于 12 秒前');
  });
});
