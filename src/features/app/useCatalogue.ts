import { createSearchIndex } from '../../domain/search';
import { developmentCatalogue } from '../../data/repositories/staticCatalogue';
import type { StaticSnapshot } from '../../data/cache/staticSnapshot';
import { useAppStore } from './store';
const indexes = new WeakMap<StaticSnapshot, ReturnType<typeof createSearchIndex>>();
export function useCatalogue() {
  const saved = useAppStore(state => state.catalogue); const ready = useAppStore(state => state.catalogueReady); const error = useAppStore(state => state.catalogueError); const catalogue = saved ?? developmentCatalogue;
  let index = indexes.get(catalogue); if (!index) { index = createSearchIndex(catalogue.routes, catalogue.stops); indexes.set(catalogue, index); }
  return { ...catalogue, index, ready, error, snapshot: catalogue };
}
