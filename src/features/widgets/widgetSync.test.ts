import { afterEach, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import rawEta from '../../../fixtures/kmb_stop_eta.json';
import { fixtureEtaRepository, fixtureClock } from '../../data/repositories/fixtureEtaRepository';
import { developmentCatalogue } from '../../data/repositories/staticCatalogue';
import { palettes } from '../../ui/theme';
import { etaQueryOptions } from '../app/etaQueries';
import type { WidgetEntry } from '../../domain/widget';
import type { Palette } from '../../ui/theme';
import { widgetSync, type WidgetInputs } from './widgetSync';
// Only the palette constants are needed; keep the test in Node without importing React Native.
vi.mock('../../ui/theme', async () => { const { color } = await import('../../ui/tokens/color'); const { light, ...dark } = color; return { palettes: { dark, light: { ...dark, ...light } } }; });
afterEach(() => { vi.unstubAllGlobals(); });
function setup(foreground = true, online = false) {
  const client = new QueryClient(); const send = vi.fn<(entries: readonly WidgetEntry[], palette: Palette) => Promise<void>>(async () => {}); const error = vi.fn(); const inputs: WidgetInputs = { pins: ['kmb:A3ADFCDF8487ADB9'], catalogue: developmentCatalogue, lang: 'tc', mode: 'live', palette: palettes.dark };
  const sync = widgetSync({ client, inputs: () => inputs, now: () => new Date(fixtureClock), foreground: () => foreground, online: () => online, send, error }); return { sync, client, send, error, inputs };
}
it('publishes shared last-good data offline without fetching and detaches on dispose', async () => {
  const test = setup(); const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher); const sample = await fixtureEtaRepository.fetchEtaForStop('KMB', 'A3ADFCDF8487ADB9'); const key = etaQueryOptions('KMB', 'A3ADFCDF8487ADB9', 'live').queryKey;
  test.client.setQueryData(key, { ...sample, mode: 'live' }); await test.sync.refresh(); await vi.waitFor(() => expect(test.send).toHaveBeenCalled()); const entries = test.send.mock.calls[0][0]; expect(entries[0].props.rows[0].countdown).toBe('4 分'); expect(fetcher).not.toHaveBeenCalled();
  test.sync.dispose(); const calls = test.send.mock.calls.length; test.client.setQueryData(key, sample); await Promise.resolve(); expect(test.send).toHaveBeenCalledTimes(calls); test.client.clear();
});
it('does not publish or fetch in background', async () => { const test = setup(false, true); const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher); await test.sync.refresh(); expect(test.send).not.toHaveBeenCalled(); expect(fetcher).not.toHaveBeenCalled(); test.sync.dispose(); test.client.clear(); });
it('revalidates only the selected pinned stop on foreground and publishes the resulting observations', async () => {
  const test = setup(true, true); test.inputs.pins = [...test.inputs.pins, 'ctb:001027']; const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(rawEta))); vi.stubGlobal('fetch', fetcher);
  await test.sync.refresh(); await vi.waitFor(() => expect(test.send.mock.calls.some(([entries]) => entries[0].props.rows[0]?.countdown === '4 分')).toBe(true)); expect(fetcher).toHaveBeenCalledOnce(); expect(String(fetcher.mock.calls[0][0])).toContain('/stop-eta/A3ADFCDF8487ADB9'); test.sync.dispose(); test.client.clear();
});
it('reports an unavailable pinned stop rather than claiming all pins were cleared', async () => { const test = setup(); test.inputs.pins = ['ctb:removed']; await test.sync.refresh(); await vi.waitFor(() => expect(test.send).toHaveBeenCalled()); expect(test.send.mock.calls[0][0][0].props.stopName).toBe('此站資料尚未匯入'); test.sync.dispose(); test.client.clear(); });
