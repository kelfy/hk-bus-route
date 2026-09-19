import { expect, it, vi } from 'vitest';
import { AdapterError } from './parseContext';
import { fetchProxyEta, ProxyEtaGroupError } from './proxyEta';

const response = {
  schemaVersion: 1, operator: 'CTB', stopId: '001027', observedAt: '2026-09-19T13:00:01.000+08:00',
  etas: [{ operator: 'CTB', routeCode: '1', destination: { tc: '跑馬地', sc: '跑马地', en: 'Happy Valley' }, stopId: 'ctb:001027', routeId: 'ctb:1:O', stopSequence: 1, arrivalSequence: 1, arrivalAt: '2026-09-19T13:05:00.000+08:00', reportedMinutes: null, observedAt: '2026-09-19T13:00:01.000+08:00', remark: null, dataTimestamp: '2026-09-19T13:00:00.000+08:00', direction: 'O' }],
  services: [], failures: [{ routeId: 'ctb:1:I', stopSequence: 18, code: 'UPSTREAM_TIMEOUT' }],
};

it('validates canonical proxy ETA, request identity and allow-listed partial failures', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(response)));
  const result = await fetchProxyEta('https://transit.example/', 'CTB', 'ctb:001027', { fetcher });
  expect(fetcher.mock.calls[0][0]).toBe('https://transit.example/v1/eta/CTB/001027');
  expect(result.etas).toEqual(response.etas); expect(result.mode).toBe('live');
  expect(result.failures[0].error).toBeInstanceOf(ProxyEtaGroupError); expect((result.failures[0].error as ProxyEtaGroupError).code).toBe('UPSTREAM_TIMEOUT');
});

it('rejects mismatched, malformed and unsupported proxy observations without a direct fallback', async () => {
  const mismatch = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ ...response, stopId: 'another' })));
  await expect(fetchProxyEta('https://transit.example/', 'CTB', '001027', { fetcher: mismatch })).rejects.toBeInstanceOf(AdapterError);
  const unknown = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ ...response, failures: [{ ...response.failures[0], code: 'PRIVATE_DETAIL' }] })));
  await expect(fetchProxyEta('https://transit.example/', 'CTB', '001027', { fetcher: unknown })).rejects.toMatchObject({ code: 'INVALID_PAYLOAD' });
  const unused = vi.fn<typeof fetch>(); await expect(fetchProxyEta('https://transit.example/', 'MTR', 'ADM', { fetcher: unused })).rejects.toMatchObject({ code: 'REQUEST_MISMATCH' }); expect(unused).not.toHaveBeenCalled();
});

it('shares the strict HTTPS/local-development origin policy with catalogue proxy mode', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ ...response, operator: 'KMB', stopId: 'A', etas: [], failures: [] })));
  expect((await fetchProxyEta('http://localhost:8787/', 'KMB', 'A', { fetcher })).etas).toEqual([]);
  await expect(fetchProxyEta('http://transit.example/', 'KMB', 'A', { fetcher })).rejects.toBeInstanceOf(AdapterError);
});
