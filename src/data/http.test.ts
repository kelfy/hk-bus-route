import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { HttpError, requestConditionalJson, requestJson } from './http';
const schema = z.object({ value: z.number() });
const json = (value: unknown, status = 200, headers?: HeadersInit) => new Response(JSON.stringify(value), { status, headers });
afterEach(() => { vi.useRealTimers(); });
describe('HTTP transport, injected fetch only (offline)', () => {
  it('validates unknown JSON and identifies native requests', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json({ value: 4 }));
    expect(await requestJson('https://example.test', schema, { fetcher })).toEqual({ value: 4 });
    expect(fetcher.mock.calls[0][1]?.headers).toMatchObject({ 'User-Agent': 'hkbus-eta/0.1.0', Accept: 'application/json' });
  });
  it('uses validators for conditional JSON and accepts a 304 without parsing or retrying', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 304, headers: { ETag: '"catalogue-1"' } }));
    await expect(requestConditionalJson('https://example.test', schema, '"catalogue-1"', { fetcher })).resolves.toEqual({ data: undefined, etag: '"catalogue-1"', notModified: true });
    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0][1]?.headers).toMatchObject({ 'If-None-Match': '"catalogue-1"' });
    const changed = vi.fn<typeof fetch>().mockResolvedValue(json({ value: 7 }, 200, { ETag: '"catalogue-2"' }));
    await expect(requestConditionalJson('https://example.test', schema, '"catalogue-1"', { fetcher: changed })).resolves.toEqual({ data: { value: 7 }, etag: '"catalogue-2"', notModified: false });
  });
  it('times out each attempt, retries twice with backoff, and returns a typed timeout', async () => {
    vi.useFakeTimers();
    const signals: AbortSignal[] = [];
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      if (init?.signal) signals.push(init.signal);
      return new Promise<Response>(() => {});
    });
    const pending = requestJson('https://example.test', schema, { fetcher, random: () => 0 });
    const rejected = expect(pending).rejects.toMatchObject({ code: 'TIMEOUT', attempts: 3 });
    await vi.advanceTimersByTimeAsync(25_500); await rejected;
    expect(fetcher).toHaveBeenCalledTimes(3); expect(signals.every(signal => signal.aborted)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('retries transient network and 503 errors then returns the validated response', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError('derived network error')).mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json({ value: 9 }));
    const pending = requestJson('https://example.test', schema, { fetcher, random: () => 0 });
    await vi.advanceTimersByTimeAsync(1500); expect(await pending).toEqual({ value: 9 }); expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it('honours Retry-After, caps it at 60 seconds and supports HTTP-date values', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(json({}, 429, { 'Retry-After': '120' })).mockResolvedValueOnce(json({}, 503, { 'Retry-After': 'Thu, 17 Sep 2026 05:37:02 GMT' })).mockResolvedValueOnce(json({ value: 1 }));
    const pending = requestJson('https://example.test', schema, { fetcher, now: () => Date.UTC(2026, 8, 17, 5, 37), random: () => 0 });
    await vi.advanceTimersByTimeAsync(59_999); expect(fetcher).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1); expect(fetcher).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1999); expect(fetcher).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1); expect(await pending).toEqual({ value: 1 });
  });
  it.each([400, 401, 404, 422])('does not retry HTTP %s', async status => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json({}, status));
    await expect(requestJson('https://example.test', schema, { fetcher })).rejects.toMatchObject({ code: 'HTTP', status, attempts: 1 }); expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('does not retry malformed JSON or schema-invalid data', async () => {
    for (const response of [new Response('bad json'), json({ value: 'four' })]) {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
      await expect(requestJson('https://example.test', schema, { fetcher })).rejects.toMatchObject({ code: 'INVALID_PAYLOAD', attempts: 1 }); expect(fetcher).toHaveBeenCalledTimes(1);
    }
  });
  it('cancels before dispatch, during an attempt and during retry backoff', async () => {
    vi.useFakeTimers();
    const before = new AbortController(); before.abort(); const unused = vi.fn<typeof fetch>();
    await expect(requestJson('https://example.test', schema, { signal: before.signal, fetcher: unused })).rejects.toMatchObject({ code: 'ABORTED', attempts: 0 }); expect(unused).not.toHaveBeenCalled();
    const during = new AbortController(); const hanging = vi.fn<typeof fetch>().mockImplementation(async () => new Promise<Response>(() => {}));
    const pending = requestJson('https://example.test', schema, { signal: during.signal, fetcher: hanging }); const rejected = expect(pending).rejects.toBeInstanceOf(HttpError); during.abort(); await rejected; expect(hanging).toHaveBeenCalledTimes(1);
    const backoff = new AbortController(); const retry = vi.fn<typeof fetch>().mockResolvedValue(json({}, 503));
    const waiting = requestJson('https://example.test', schema, { signal: backoff.signal, fetcher: retry }); const cancelled = expect(waiting).rejects.toMatchObject({ code: 'ABORTED' }); await vi.advanceTimersByTimeAsync(0); backoff.abort(); await cancelled; await vi.advanceTimersByTimeAsync(10_000); expect(retry).toHaveBeenCalledTimes(1); expect(vi.getTimerCount()).toBe(0);
  });
});
