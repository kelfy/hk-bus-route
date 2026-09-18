import { z } from 'zod';
import kmb from '../../../fixtures/kmb_route_stop_1A_O.json';
import ctb from '../../../fixtures/ctb_route_stop.json';
import ctbInbound from '../../../fixtures/ctb_route_stop_1_I.json';
import a11 from '../../../fixtures/ctb_a11/route_stop_I.json';
import routeList from '../../../fixtures/ctb_route_list.json';
import { ctbRouteSequence, kmbRouteSequence } from '../adapters/routeSequence';
import { mapStops } from './demoMapStops';
import { a11Stops } from './a11MapStops';
import { joinRouteStops } from '../../domain/routeMap';
import kmbList from '../../../fixtures/kmb_route_list.json';
const kmbMetadata = z.object({ data: z.array(z.object({ route: z.string(), bound: z.string(), service_type: z.string(), dest_tc: z.string(), dest_sc: z.string(), dest_en: z.string() })) }).parse(kmbList).data.find(route => route.route === '1A' && route.bound === 'O' && route.service_type === '1');
if (!kmbMetadata) throw new Error('Missing 1A metadata');
const metadata = z.object({ data: z.array(z.object({ route: z.string(), orig_tc: z.string(), orig_sc: z.string().optional(), orig_en: z.string(), dest_tc: z.string(), dest_sc: z.string().optional(), dest_en: z.string() })) }).parse(routeList).data;
function destination(code: string, inbound = false) {
  const row = metadata.find(row => row.route === code); if (!row) throw new Error(`Missing route ${code}`);
  return inbound ? { tc: row.orig_tc, sc: row.orig_sc || row.orig_tc, en: row.orig_en } : { tc: row.dest_tc, sc: row.dest_sc || row.dest_tc, en: row.dest_en };
}
export const demoRoutes = [
  { id: 'kmb1a', code: '1A', operator: 'KMB' as const, direction: 'O', destination: { tc: kmbMetadata.dest_tc, sc: kmbMetadata.dest_sc, en: kmbMetadata.dest_en }, stops: joinRouteStops(kmbRouteSequence.parse(kmb).data, mapStops, 'KMB', 'KMB:1A:O:1') },
  { id: 'ctb1', code: '1', operator: 'CTB' as const, direction: 'O', destination: destination('1'), stops: joinRouteStops(ctbRouteSequence.parse(ctb).data, mapStops, 'CTB', 'CTB:1:O') },
  { id: 'ctb1in', code: '1', operator: 'CTB' as const, direction: 'I', destination: destination('1', true), stops: joinRouteStops(ctbRouteSequence.parse(ctbInbound).data, mapStops, 'CTB', 'CTB:1:I') },
  { id: 'a11', code: 'A11', operator: 'CTB' as const, direction: 'I', destination: destination('A11', true), stops: joinRouteStops(ctbRouteSequence.parse(a11).data, a11Stops, 'CTB', 'CTB:A11:I') },
];
