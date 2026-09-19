import { queryOptions } from '@tanstack/react-query';
import type { Operator } from '../../domain/models';
import { fixtureEtaRepository } from '../../data/repositories/fixtureEtaRepository';
import { createEtaRepository, etaQueryKey, type EtaRepositoryResult, type TransportMode } from '../../data/repositories/etaRepository';
import { developmentCatalogue } from '../../data/repositories/staticCatalogue';
import type { StaticSnapshot } from '../../data/cache/staticSnapshot';
import { fetchProxyEta } from '../../data/adapters/proxyEta';
const repositories = new WeakMap<StaticSnapshot, ReturnType<typeof createEtaRepository>>();
function repository(catalogue: StaticSnapshot) { let result = repositories.get(catalogue); if (!result) { result = createEtaRepository({ mode: 'live', routes: catalogue.routes, routeStops: catalogue.routeStops }); repositories.set(catalogue, result); } return result; }
export class GroupServiceError extends Error {
  constructor(readonly result: EtaRepositoryResult) { super('Requested ETA groups failed'); this.name = 'GroupServiceError'; }
}
export function mergePartialResult(next: EtaRepositoryResult, previous?: EtaRepositoryResult): EtaRepositoryResult {
  if (!previous || !next.failures.length) return next;
  const retained = previous.etas.filter(eta => next.failures.some(failure => failure.routeId === eta.routeId && failure.stopSequence === eta.stopSequence));
  return { ...next, etas: [...next.etas, ...retained] };
}
export function etaQueryOptions(operator: Operator, stopId: string, mode: TransportMode, previous?: () => EtaRepositoryResult | undefined, catalogue: StaticSnapshot = developmentCatalogue, backendUrl = process.env.EXPO_PUBLIC_BACKEND_URL) {
  const key = ['eta', mode, ...etaQueryKey(operator, stopId).slice(1)] as const;
  return queryOptions({ queryKey: key, networkMode: mode === 'fixtures' ? 'always' : 'online', staleTime: 30_000, retry: false, refetchOnWindowFocus: true, refetchOnMount: 'always',
    queryFn: async ({ signal }) => {
      const result = mode === 'fixtures' ? await fixtureEtaRepository.fetchEtaForStop(operator, stopId, { signal }) : backendUrl ? await fetchProxyEta(backendUrl, operator, stopId, { signal }) : await repository(catalogue).fetchEtaForStop(operator, stopId, { signal });
      if (result.failures.length && !result.etas.length) throw new GroupServiceError(result);
      return mergePartialResult(result, previous?.());
    },
  });
}
