import { z } from 'zod';
import type { Operator } from '../../domain/models';
import { etaQueryKey, type EtaRepositoryResult } from '../repositories/etaRepository';
import { requestJson, type HttpOptions } from '../http';
import { AdapterError } from './parseContext';
import { proxyOrigin } from './proxyCatalogue';

const localised = z.object({ tc: z.string(), sc: z.string(), en: z.string() }).strict();
const timestamp = z.string().datetime({ offset: true });
const busOperator = z.enum(['KMB', 'CTB', 'MTRBUS']);
const eta = z.object({
  operator: z.enum(['KMB', 'LWB', 'CTB', 'MTRBUS']), routeCode: z.string().min(1), destination: localised,
  stopId: z.string().regex(/^(kmb|ctb|mtrbus):[^:]+$/), routeId: z.string().min(1),
  serviceType: z.number().int().positive().optional(), region: z.enum(['HKI', 'KLN', 'NT']).optional(),
  providerRouteId: z.number().int().optional(), routeSequence: z.number().int().optional(), stopSequence: z.number().int().positive().optional(),
  arrivalSequence: z.number().int().positive(), arrivalAt: timestamp.nullable(), reportedMinutes: z.number().finite().nullable(),
  observedAt: timestamp, remark: localised.nullable(), dataTimestamp: timestamp.nullable(), platform: z.string().optional(), direction: z.string().optional(),
}).strict();
const service = z.object({ stopId: z.string().regex(/^(kmb|ctb|mtrbus):[^:]+$/), routeId: z.string().min(1), stopSequence: z.number().int().positive(), name: localised, state: z.enum(['available', 'empty', 'disabled']), description: localised.nullable() }).strict();
const proxyEtaSchema = z.object({
  schemaVersion: z.literal(1), operator: busOperator, stopId: z.string().min(1), observedAt: timestamp,
  etas: z.array(eta), services: z.array(service),
  failures: z.array(z.object({ routeId: z.string().min(1), stopSequence: z.number().int().positive(), code: z.enum(['UPSTREAM_TIMEOUT', 'UPSTREAM_UNAVAILABLE', 'INVALID_UPSTREAM', 'INCOMPLETE_CATALOGUE']) }).strict()),
}).strict();
export type ProxyEtaFailureCode = z.infer<typeof proxyEtaSchema>['failures'][number]['code'];
export class ProxyEtaGroupError extends Error {
  constructor(readonly code: ProxyEtaFailureCode) { super(code); this.name = 'ProxyEtaGroupError'; }
}

/** Reads validated canonical observations from proxy mode and never falls back to direct providers. */
export async function fetchProxyEta(baseUrl: string, operator: Operator, stopId: string, options: HttpOptions = {}): Promise<EtaRepositoryResult> {
  const [, source, rawStopId] = etaQueryKey(operator, stopId);
  if (source !== 'KMB' && source !== 'CTB' && source !== 'MTRBUS') throw new AdapterError('REQUEST_MISMATCH', 'ETA source is not available through the bus proxy');
  const origin = proxyOrigin(baseUrl); const path = `/v1/eta/${source}/${encodeURIComponent(rawStopId)}`;
  const payload = await requestJson(new URL(path, origin).toString(), proxyEtaSchema, options);
  const qualifiedStopId = `${source.toLowerCase()}:${rawStopId}`;
  if (payload.operator !== source || payload.stopId !== rawStopId || payload.etas.some(item => item.stopId !== qualifiedStopId || (item.operator === 'LWB' ? 'KMB' : item.operator) !== source) || payload.services.some(item => item.stopId !== qualifiedStopId)) throw new AdapterError('REQUEST_MISMATCH', 'Proxy ETA response identity mismatch');
  return { mode: 'live', etas: payload.etas, services: payload.services, failures: payload.failures.map(item => ({ routeId: item.routeId, stopSequence: item.stopSequence, error: new ProxyEtaGroupError(item.code) })) };
}
