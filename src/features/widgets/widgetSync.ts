import type { QueryClient } from '@tanstack/react-query';
import type { Lang } from '../../domain/models';
import { widgetTimeline, type WidgetEntry } from '../../domain/widget';
import type { StaticSnapshot } from '../../data/cache/staticSnapshot';
import type { EtaRepositoryResult, TransportMode } from '../../data/repositories/etaRepository';
import type { Palette } from '../../ui/theme';
import { etaQueryOptions } from '../app/etaQueries';
export interface WidgetInputs { pins: readonly string[]; catalogue: StaticSnapshot; lang: Lang; mode: TransportMode; palette: Palette }
interface SyncOptions { client: QueryClient; inputs: () => WidgetInputs; now: () => Date; foreground: () => boolean; online: () => boolean; send: (entries: readonly WidgetEntry[], palette: Palette) => Promise<void>; error: (failed: boolean) => void }
/** Publication reads shared last-good cache; only foreground performs one selected-pin revalidation. */
export function widgetSync(options: SyncOptions) {
  let alive = true; let writes = Promise.resolve();
  const selection = () => { const inputs = options.inputs(); const stop = inputs.catalogue.stops.find(stop => stop.id === inputs.pins[0]); const key = stop ? etaQueryOptions(stop.operator, stop.id, inputs.mode).queryKey : undefined; const query = stop && key ? etaQueryOptions(stop.operator, stop.id, inputs.mode, () => options.client.getQueryData(key), inputs.catalogue) : undefined; return { inputs, stop, query }; };
  const publish = () => {
    if (!alive || !options.foreground()) return;
    const { inputs, stop, query } = selection(); const data = query ? options.client.getQueryData<EtaRepositoryResult>(query.queryKey) : undefined;
    const entries = widgetTimeline(stop, data?.etas ?? [], inputs.lang, options.now(), stop ? undefined : inputs.pins[0]);
    writes = writes.then(async () => { if (!alive || !options.foreground()) return; try { await options.send(entries, inputs.palette); if (alive) options.error(false); } catch { if (alive) options.error(true); } });
  };
  const unsubscribe = options.client.getQueryCache().subscribe(event => { if (event.type !== 'updated' || event.action.type !== 'success') return; const { query } = selection(); if (query && JSON.stringify(query.queryKey) === JSON.stringify(event.query.queryKey)) publish(); });
  const refresh = async () => {
    if (!alive || !options.foreground()) return; publish(); const { query, inputs } = selection();
    if (!query || inputs.mode !== 'live' || !options.online()) return;
    try { await options.client.fetchQuery({ ...query, staleTime: 0 }); } catch { /* The existing saved timeline stays; ETA query retains service errors separately. */ }
  };
  return { refresh, dispose: () => { alive = false; unsubscribe(); } };
}
