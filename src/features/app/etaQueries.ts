import { queryOptions } from '@tanstack/react-query';
import type { Operator } from '../../domain/models';
import { fixtureEtaRepository } from '../../data/repositories/fixtureEtaRepository';
import { createEtaRepository, etaQueryKey, type EtaRepositoryResult, type TransportMode } from '../../data/repositories/etaRepository';
import { fixtureRoutes, fixtureRouteStops } from '../../data/repositories/fixtureStaticData';
const liveRepository = createEtaRepository({ mode: 'live', routes: fixtureRoutes, routeStops: fixtureRouteStops });
export class GroupServiceError extends Error {
  constructor(readonly result: EtaRepositoryResult) { super('Requested ETA groups failed'); this.name = 'GroupServiceError'; }
}
export function mergePartialResult(next: EtaRepositoryResult, previous?: EtaRepositoryResult): EtaRepositoryResult {
  if (!previous || !next.failures.length) return next;
  const retained = previous.etas.filter(eta => next.failures.some(failure => failure.routeId === eta.routeId && failure.stopSequence === eta.stopSequence));
  return { ...next, etas: [...next.etas, ...retained] };
}
export function etaQueryOptions(operator: Operator, stopId: string, mode: TransportMode, previous?: () => EtaRepositoryResult | undefined) {
  const key = ['eta', mode, ...etaQueryKey(operator, stopId).slice(1)] as const;
  return queryOptions({ queryKey: key, networkMode: mode === 'fixtures' ? 'always' : 'online', staleTime: 30_000, retry: false, refetchOnWindowFocus: true, refetchOnMount: 'always',
    queryFn: async ({ signal }) => {
      const result = await (mode === 'fixtures' ? fixtureEtaRepository : liveRepository).fetchEtaForStop(operator, stopId, { signal });
      if (result.failures.length && !result.etas.length) throw new GroupServiceError(result);
      return mergePartialResult(result, previous?.());
    },
  });
}
