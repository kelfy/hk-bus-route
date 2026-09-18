/** Canonical data contracts; retain provider observations, never cached countdowns. */
export type Lang = 'tc' | 'sc' | 'en';
export type Operator = 'KMB' | 'LWB' | 'CTB' | 'MTRBUS' | 'MTR' | 'LRT' | 'GMB';
export type Region = 'HKI' | 'KLN' | 'NT';
export interface LocalisedText { tc: string; sc: string; en: string }
export interface Stop { id: string; operator: Operator; name: LocalisedText; lat: number; long: number }
export interface Route {
  id: string; operator: Operator; code: string; direction: string;
  origin: LocalisedText; destination: LocalisedText;
  serviceType?: number; region?: Region; providerRouteId?: number; routeSequence?: number;
  providerLineRef?: string; referenceId?: string; serviceName?: LocalisedText;
}
export interface Eta {
  operator: Operator; routeCode: string; destination: LocalisedText; stopId: string; routeId: string;
  serviceType?: number; region?: Region; providerRouteId?: number; routeSequence?: number;
  stopSequence?: number; arrivalSequence: number; arrivalAt: string | null;
  reportedMinutes: number | null; observedAt: string; remark: LocalisedText | null;
  dataTimestamp: string | null; platform?: string; direction?: string;
}
/** Route occurrence is separate from physical stop identity. */
export interface RouteStop { routeId: string; stopId: string; sequence: number }
export interface StopService {
  stopId: string; routeId: string; stopSequence: number; name: LocalisedText;
  state: 'available' | 'empty' | 'disabled'; description: LocalisedText | null;
}
export interface ParsedEtaResponse { etas: Eta[]; services: StopService[] }
