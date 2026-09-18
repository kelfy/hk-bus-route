import type { StaticSource } from './staticImporter';
import type { HttpOptions } from '../http';
import * as kmb from '../adapters/kmb';
import * as ctb from '../adapters/ctb';
import * as mtrBus from '../adapters/mtrBus';
/** All URLs and fields are captured in API-CONTRACTS; requests stay behind provider adapters. */
export function createLiveStaticSource(options: HttpOptions = {}): StaticSource {
  return {
    mtrBusCatalogue: signal => mtrBus.fetchCatalogue({ ...options, signal }),
    routes: (source, signal) => source === 'kmb' ? kmb.fetchRoutes({ ...options, signal }) : ctb.fetchRoutes({ ...options, signal }),
    kmbStops: signal => kmb.fetchStops({ ...options, signal }),
    routeStops: (route, signal) => route.operator === 'KMB' ? kmb.fetchRouteStops(route, { ...options, signal }) : ctb.fetchRouteStops(route, { ...options, signal }),
    ctbStop: (id, signal) => ctb.fetchStop(id, { ...options, signal }),
  };
}
export const liveStaticSource = createLiveStaticSource();
