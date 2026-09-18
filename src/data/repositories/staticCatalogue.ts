import { includeMtrBus } from './mtrBusCatalogue';
import { fixtureRoutes, fixtureStops, fixtureRouteStops } from './fixtureStaticData';
import { staticSnapshotSchema } from '../cache/staticSnapshot';
import bootstrap from '../../../assets/data/bus-bootstrap.json';
/** Captured development catalogue is labelled and never promoted as production. */
export const developmentCatalogue = includeMtrBus(staticSnapshotSchema.parse({ metadata: { version: 'v1:fixtures:captured-2026-09-17', schemaVersion: 1, coverage: 'development', capturedAt: '2026-09-17T13:37:00+08:00', emptyRouteIds: [] }, routes: fixtureRoutes, stops: fixtureStops, routeStops: fixtureRouteStops }));
export const productionBootstrap = includeMtrBus(staticSnapshotSchema.parse(bootstrap));
