import type { Eta, Operator, ParsedEtaResponse, Route, RouteStop } from '../../domain/models';
import { AdapterError, missingJoin } from '../adapters/parseContext';
import * as kmb from '../adapters/kmb';
import * as ctb from '../adapters/ctb';
import * as mtr from '../adapters/mtr';
import * as mtrBus from '../adapters/mtrBus';
import * as lrt from '../adapters/lrt';
import * as gmb from '../adapters/gmb';
import type { HttpOptions } from '../http';
declare const process: { env: { EXPO_PUBLIC_USE_FIXTURES?: string } };
export type TransportMode = 'live' | 'fixtures';
export interface GroupFailure { routeId: string; stopSequence: number; error: Error }
export interface EtaRepositoryResult extends ParsedEtaResponse { mode: TransportMode; failures: GroupFailure[] }
export interface RepositoryOptions {
  mode?: TransportMode; routes?: readonly Route[]; routeStops?: readonly RouteStop[];
  fixtureLoader?: (operator: Operator, stopId: string, routeCode?: string) => Promise<unknown>;
  mtrContext?: (stopId: string) => mtr.ParseContext;
  gmbOccurrences?: readonly gmb.StopOccurrence[];
}
function sourceId(operator: Operator, stopId: string) {
  const provider = operator === 'LWB' ? 'kmb' : operator.toLowerCase();
  const prefix = `${provider}:`;
  if (stopId.includes(':') && !stopId.startsWith(prefix)) throw new AdapterError('REQUEST_MISMATCH', 'Stop namespace does not match operator');
  const id = stopId.startsWith(prefix) ? stopId.slice(prefix.length) : stopId;
  if (!id || id.includes(':')) throw new AdapterError('REQUEST_MISMATCH', 'Invalid provider stop ID');
  return id;
}
export function etaQueryKey(operator: Operator, stopId: string) { return ['eta', operator === 'LWB' ? 'KMB' : operator, sourceId(operator, stopId)] as const; }
export function createEtaRepository(config: RepositoryOptions = {}) {
  const mode = config.mode ?? (process.env.EXPO_PUBLIC_USE_FIXTURES === '1' ? 'fixtures' : 'live');
  async function fixture(operator: Operator, stopId: string, routeCode?: string): Promise<unknown> {
    if (!config.fixtureLoader) return missingJoin('Fixture mode requires an explicit sample loader');
    return config.fixtureLoader(operator, stopId, routeCode);
  }
  async function fetchEtaForStop(operator: Operator, namespacedId: string, options: HttpOptions = {}): Promise<EtaRepositoryResult> {
    const stopId = sourceId(operator, namespacedId);
    const result: EtaRepositoryResult = { etas: [], services: [], mode, failures: [] };
    if (options.signal?.aborted) { const { HttpError } = await import('../http'); throw new HttpError('ABORTED', 'Request cancelled', 0); }
    switch (operator) {
      case 'KMB': case 'LWB': result.etas = mode === 'fixtures' ? kmb.parse(await fixture(operator, stopId), { stopId }) : await kmb.fetchEtaForStop({ stopId }, options); break;
      case 'LRT': result.etas = mode === 'fixtures' ? lrt.parse(await fixture(operator, stopId), { stopId }) : await lrt.fetchEtaForStop({ stopId }, options); break;
      case 'MTR': {
        const context = config.mtrContext?.(stopId); if (!context) return missingJoin('MTR line and destination index not configured');
        if (context.station !== stopId) throw new AdapterError('REQUEST_MISMATCH', 'MTR index returned a different station');
        result.etas = mode === 'fixtures' ? mtr.parse(await fixture(operator, stopId), context) : await mtr.fetchEtaForStop(context, options); break;
      }
      case 'GMB': {
        if (!config.routes || !config.gmbOccurrences) return missingJoin('GMB route/occurrence index not configured');
        const context = { stopId, routes: config.routes, occurrences: config.gmbOccurrences };
        const parsed = mode === 'fixtures' ? gmb.parseResponse(await fixture(operator, stopId), context) : await gmb.fetchEtaForStop(context, options);
        result.etas = parsed.etas; result.services = parsed.services; break;
      }
      case 'MTRBUS': {
        if (!config.routes || !config.routeStops) return missingJoin('MTR bus route/stop index not configured');
        const occurrences = config.routeStops.filter(item => item.stopId === namespacedId || item.stopId === `mtrbus:${stopId}`);
        const routes = config.routes.filter(route => route.operator === 'MTRBUS' && occurrences.some(item => item.routeId === route.id));
        if (!routes.length) return missingJoin('MTR bus station not indexed');
        for (const routeCode of [...new Set(routes.map(route => route.code))]) {
          const context = { stopId, routeCode, routes, routeStops: occurrences };
          try {
            const parsed = mode === 'fixtures' ? mtrBus.parseResponse(await fixture(operator, stopId, routeCode), context) : await mtrBus.fetchEtaForStop(context, options);
            result.etas.push(...parsed.etas); result.services.push(...parsed.services);
          } catch (error) {
            if (!(error instanceof Error)) throw error;
            result.failures.push(...occurrences.filter(item => routes.some(route => route.id === item.routeId && route.code === routeCode)).map(item => ({ routeId: item.routeId, stopSequence: item.sequence, error })));
          }
        }
        break;
      }
      case 'CTB': {
        if (!config.routeStops || !config.routes) return missingJoin('Citybus stop→route index not configured');
        const occurrences = config.routeStops.filter(item => item.stopId === `ctb:${stopId}`);
        if (!occurrences.length) return missingJoin('Citybus stop missing from local route index');
        const routes = [...new Set(occurrences.map(item => item.routeId))].map(id => config.routes?.find(route => route.id === id) ?? missingJoin(`Citybus route ${id} missing`));
        const codes = [...new Set(routes.map(route => route.code))];
        const outcomes: { etas: Eta[]; failures: GroupFailure[] }[] = new Array(codes.length);
        let cursor = 0;
        const worker = async () => {
          while (cursor < codes.length) {
            const index = cursor++; const routeCode = codes[index];
            const requestedRoutes = routes.filter(route => route.code === routeCode);
            const requestedOccurrences = occurrences.filter(item => requestedRoutes.some(route => route.id === item.routeId));
            try {
              if (options.signal?.aborted) break;
              const parsed = mode === 'fixtures' ? ctb.parse(await fixture(operator, stopId, routeCode), { stopId, routeCode }) : await ctb.fetchEtaForStop({ stopId, routeCode }, options);
              outcomes[index] = { etas: parsed.filter(eta => requestedOccurrences.some(item => item.routeId === eta.routeId && item.sequence === eta.stopSequence)), failures: [] };
            } catch (error) {
              if (!(error instanceof Error)) throw error;
              outcomes[index] = { etas: [], failures: requestedOccurrences.map(item => ({ routeId: item.routeId, stopSequence: item.sequence, error })) };
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(3, codes.length) }, worker));
        if (options.signal?.aborted) { const { HttpError } = await import('../http'); throw new HttpError('ABORTED', 'Request cancelled', 0); }
        result.etas = outcomes.flatMap(item => item.etas); result.failures = outcomes.flatMap(item => item.failures); break;
      }
    }
    if (options.signal?.aborted) { const { HttpError } = await import('../http'); throw new HttpError('ABORTED', 'Request cancelled', 0); }
    return result;
  }
  return { mode, fetchEtaForStop };
}
