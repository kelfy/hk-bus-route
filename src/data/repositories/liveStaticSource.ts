import type { StaticSource } from './staticImporter';
import * as kmb from '../adapters/kmb';
import * as ctb from '../adapters/ctb';
/** All URLs and fields are captured in API-CONTRACTS; requests stay behind provider adapters. */
export const liveStaticSource: StaticSource = {
  routes: (source, signal) => source === 'kmb' ? kmb.fetchRoutes({ signal }) : ctb.fetchRoutes({ signal }),
  kmbStops: signal => kmb.fetchStops({ signal }),
  routeStops: (route, signal) => route.operator === 'KMB' ? kmb.fetchRouteStops(route, { signal }) : ctb.fetchRouteStops(route, { signal }),
  ctbStop: (id, signal) => ctb.fetchStop(id, { signal }),
};
