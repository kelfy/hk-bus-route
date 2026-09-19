import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('react-native', async () => import('react-native-web'));
vi.mock('react-native-safe-area-context', async () => ({ SafeAreaView: (await import('react-native-web')).View }));
vi.mock('expo-router', () => ({ router: { push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => false } }));
const { useAppStore } = await import('../app/store');
const { SettingsScreen } = await import('./SettingsScreen');
afterEach(() => { delete process.env.EXPO_PUBLIC_BACKEND_URL; useAppStore.setState({ lang: 'tc' }); });

it('states that an unset backend uses direct operator requests', () => {
  delete process.env.EXPO_PUBLIC_BACKEND_URL;
  expect(renderToStaticMarkup(createElement(SettingsScreen))).toContain('網絡路徑：直接查詢營運商（目前 beta）');
});

it('states that the explicit backend covers both catalogue and arrivals without exposing its host', () => {
  process.env.EXPO_PUBLIC_BACKEND_URL = 'https://private-preview.example/';
  const html = renderToStaticMarkup(createElement(SettingsScreen));
  expect(html).toContain('網絡路徑：共用後端 proxy（目錄及到站資料）'); expect(html).not.toContain('private-preview.example');
});
