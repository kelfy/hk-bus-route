/** Development-only validated catalogue. This is not a complete production bootstrap snapshot. */
import rawKmbStops from '../../../fixtures/kmb_stop_list.json';
import rawKmbRoutes from '../../../fixtures/kmb_route_list.json';
import rawKmbSequence from '../../../fixtures/kmb_route_stop_1A_O.json';
import rawCtbRoutes from '../../../fixtures/ctb_route_list.json';
import rawCtbOutbound from '../../../fixtures/ctb_route_stop.json';
import rawCtbInbound from '../../../fixtures/ctb_route_stop_1_I.json';
import rawA11 from '../../../fixtures/ctb_a11/route_stop_I.json';
import { mapStops } from './demoMapStops';
import { a11Stops } from './a11MapStops';
import * as kmb from '../adapters/kmb';
import * as ctb from '../adapters/ctb';
import { createSearchIndex } from '../../domain/search';
import type { Stop } from '../../domain/models';
// Map catalogue has already been Zod parsed; convert its CTB samples to canonical stops.
const ctbStops: Stop[] = [...new Map([...mapStops.filter(stop => stop.operator === 'CTB'), ...a11Stops].map(stop => [stop.sourceId, { id: `ctb:${stop.sourceId}`, operator: 'CTB' as const, name: stop.names, lat: stop.latitude, long: stop.longitude }])).values()];
export const fixtureStops = [...kmb.parseStops(rawKmbStops), ...ctbStops];
export const fixtureRoutes = [...kmb.parseRoutes(rawKmbRoutes), ...ctb.parseRoutes(rawCtbRoutes)];
export const fixtureRouteStops = [...kmb.parseRouteStops(rawKmbSequence), ...ctb.parseRouteStops(rawCtbOutbound), ...ctb.parseRouteStops(rawCtbInbound), ...ctb.parseRouteStops(rawA11)];
export const fixtureSearchIndex = createSearchIndex(fixtureRoutes, fixtureStops);
