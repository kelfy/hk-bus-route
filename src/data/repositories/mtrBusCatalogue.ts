import { z } from 'zod';
import raw from '../../../assets/data/mtr-bus-bootstrap.json';
import { parseCatalogue } from '../adapters/mtrBus';
import { staticSnapshotSchema, type StaticSnapshot } from '../cache/staticSnapshot';
const capture = z.object({ capturedAt: z.string().datetime({ offset: true }), routes: z.unknown(), stops: z.unknown() }).parse(raw);
export const mtrBusBootstrap = { ...parseCatalogue(capture.routes, capture.stops), capturedAt: capture.capturedAt };
/** Upgrade old on-device catalogues without replacing user pins or the other providers' capture date. */
export function includeMtrBus(snapshot: StaticSnapshot): StaticSnapshot {
  if (snapshot.metadata.mtrBusCapturedAt && snapshot.routes.some(route => route.operator === 'MTRBUS') && snapshot.routes.filter(route => route.operator === 'MTRBUS').every(route => route.serviceName)) return snapshot;
  return staticSnapshotSchema.parse({
    ...snapshot, metadata: { ...snapshot.metadata, version: `${snapshot.metadata.version.replace(/:mtrbus[12]$/, '')}:mtrbus2`, mtrBusCapturedAt: mtrBusBootstrap.capturedAt },
    routes: [...snapshot.routes.filter(route => route.operator !== 'MTRBUS'), ...mtrBusBootstrap.routes], stops: [...snapshot.stops.filter(stop => stop.operator !== 'MTRBUS'), ...mtrBusBootstrap.stops], routeStops: [...snapshot.routeStops.filter(join => !join.routeId.startsWith('mtrbus:')), ...mtrBusBootstrap.routeStops],
  });
}
