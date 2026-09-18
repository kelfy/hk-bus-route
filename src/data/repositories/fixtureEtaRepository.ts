/** Explicit development samples, never a fallback for failed live requests. */
import kmbEta from '../../../fixtures/kmb_stop_eta.json';
import ctbEta from '../../../fixtures/ctb_eta.json';
import mtrEta from '../../../fixtures/mtr_schedule_TML_TWW.json';
import lrtEta from '../../../fixtures/mtr_lrt_600.json';
import ctbRoutes from '../../../fixtures/ctb_route_list.json';
import ctbOutbound from '../../../fixtures/ctb_route_stop.json';
import ctbInbound from '../../../fixtures/ctb_route_stop_1_I.json';
import { parseRoutes, parseRouteStops } from '../adapters/ctb';
import { AdapterError } from '../adapters/parseContext';
import { createEtaRepository } from './etaRepository';
export const fixtureClock = '2026-09-17T13:37:00+08:00';
export const fixtureEtaRepository = createEtaRepository({ mode: 'fixtures', routes: parseRoutes(ctbRoutes), routeStops: [...parseRouteStops(ctbOutbound), ...parseRouteStops(ctbInbound)], fixtureLoader: async (operator, stopId, routeCode) => {
  if ((operator === 'KMB' || operator === 'LWB') && stopId === 'A3ADFCDF8487ADB9') return kmbEta;
  if (operator === 'CTB' && stopId === '001027' && routeCode === '1') return ctbEta;
  if (operator === 'MTR' && stopId === 'TWW') return mtrEta;
  if (operator === 'LRT' && stopId === '600') return lrtEta;
  throw new AdapterError('INCOMPLETE_STATIC_DATA', 'No captured ETA sample for this request');
} });
