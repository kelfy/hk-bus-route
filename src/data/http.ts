import { z } from 'zod';
export type HttpErrorCode = 'TIMEOUT' | 'NETWORK' | 'HTTP' | 'INVALID_PAYLOAD' | 'ABORTED';
export class HttpError extends Error {
  constructor(readonly code: HttpErrorCode, message: string, readonly attempts: number, readonly status?: number, options?: ErrorOptions) { super(message, options); this.name = 'HttpError'; }
}
export interface HttpOptions {
  signal?: AbortSignal; fetcher?: typeof fetch; timeoutMs?: number;
  method?: 'GET' | 'POST'; body?: string;
  headers?: Readonly<Record<string, string>>;
  random?: () => number; now?: () => number;
}
function cancelled(attempts: number) { return new HttpError('ABORTED', 'Request cancelled', attempts); }
async function pause(milliseconds: number, signal: AbortSignal | undefined, attempts: number): Promise<void> {
  if (signal?.aborted) throw cancelled(attempts);
  await new Promise<void>((resolve, reject) => {
    const onAbort = () => { clearTimeout(timer); signal?.removeEventListener('abort', onAbort); reject(cancelled(attempts)); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, milliseconds);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
interface AttemptResult { response: Response; raw: unknown }
async function attempt(url: string, options: HttpOptions, number: number, format: 'json' | 'text'): Promise<AttemptResult> {
  if (options.signal?.aborted) throw cancelled(number - 1);
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abortHandler: (() => void) | undefined;
  const stopped = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => { reject(new HttpError('TIMEOUT', 'Provider request timed out', number)); controller.abort(); }, options.timeoutMs ?? 8_000);
    abortHandler = () => { reject(cancelled(number)); controller.abort(); };
    options.signal?.addEventListener('abort', abortHandler, { once: true });
  });
  try {
    return await Promise.race([stopped, (async () => {
      let response: Response;
      try { response = await (options.fetcher ?? fetch)(url, { signal: controller.signal, method: options.method, body: options.body, headers: { ...options.headers, Accept: format === 'json' ? 'application/json' : 'text/csv', ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(!('window' in globalThis) ? { 'User-Agent': 'hkbus-eta/0.1.0' } : {}) } }); }
      catch (error) { throw new HttpError('NETWORK', 'Provider request failed', number, undefined, { cause: error }); }
      if (!response.ok) return { response, raw: undefined };
      try { const raw: unknown = format === 'json' ? await response.json() : await response.text(); return { response, raw }; }
      catch (error) { throw new HttpError('INVALID_PAYLOAD', 'Provider response is not JSON', number, response.status, { cause: error }); }
    })()]);
  } finally { if (timer !== undefined) clearTimeout(timer); if (abortHandler) options.signal?.removeEventListener('abort', abortHandler); }
}
function retryDelay(response: Response | undefined, attemptNumber: number, options: HttpOptions): number {
  const retryAfter = response?.headers.get('Retry-After');
  if (retryAfter) {
    const seconds = /^\d+(\.\d+)?$/.test(retryAfter) ? Number(retryAfter) : (Date.parse(retryAfter) - (options.now ?? Date.now)()) / 1000;
    if (Number.isFinite(seconds)) return Math.min(60_000, Math.max(0, seconds * 1000));
  }
  return Math.min(60_000, 500 * 2 ** (attemptNumber - 1) + Math.max(0, Math.min(1, (options.random ?? Math.random)())) * 250);
}
interface RequestResult<T> { data?: T; response: Response; notModified: boolean }
/** Eight seconds per attempt, at most two retries; schema/ordinary 4xx errors never retry. */
async function requestResult<T>(url: string, schema: z.ZodType<T>, options: HttpOptions, format: 'json' | 'text', allowNotModified = false): Promise<RequestResult<T>> {
  for (let number = 1; number <= 3; number++) {
    let response: Response | undefined;
    try {
      const result = await attempt(url, options, number, format); response = result.response;
      if (allowNotModified && response.status === 304) return { response, notModified: true };
      if (!response.ok) throw new HttpError('HTTP', 'Provider returned an HTTP error', number, response.status);
      const parsed = schema.safeParse(result.raw);
      if (!parsed.success) throw new HttpError('INVALID_PAYLOAD', 'Provider response failed validation', number, response.status, { cause: parsed.error });
      return { data: parsed.data, response, notModified: false };
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
      if (options.signal?.aborted) throw cancelled(error.attempts);
      const retryable = error.code === 'TIMEOUT' || error.code === 'NETWORK' || (error.code === 'HTTP' && (error.status === 429 || (error.status !== undefined && error.status >= 500 && error.status <= 599)));
      if (!retryable || number === 3) throw error;
      await pause(retryDelay(response, number, options), options.signal, number);
    }
  }
  throw new HttpError('NETWORK', 'Provider request failed', 3);
}

async function request<T>(url: string, schema: z.ZodType<T>, options: HttpOptions, format: 'json' | 'text'): Promise<T> {
  return (await requestResult(url, schema, options, format)).data as T;
}
export interface ConditionalJsonResponse<T> { data?: T; etag?: string; notModified: boolean }
export async function requestConditionalJson<T>(url: string, schema: z.ZodType<T>, etag: string | undefined, options: HttpOptions = {}): Promise<ConditionalJsonResponse<T>> {
  const headers = etag ? { ...options.headers, 'If-None-Match': etag } : options.headers;
  const result = await requestResult(url, schema, { ...options, headers }, 'json', true);
  return { data: result.data, etag: result.response.headers.get('ETag') ?? (result.notModified ? etag : undefined), notModified: result.notModified };
}
export function requestJson<T>(url: string, schema: z.ZodType<T>, options: HttpOptions = {}): Promise<T> { return request(url, schema, options, 'json'); }
export function requestText(url: string, options: HttpOptions = {}): Promise<string> { return request(url, z.string(), options, 'text'); }
