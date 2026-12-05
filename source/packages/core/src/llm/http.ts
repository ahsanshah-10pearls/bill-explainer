import { ModelError, RateLimitedError, RequestTimeoutError } from './errors.js';
import type { Transport } from './types.js';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Uint8Array to base64 without Buffer/btoa so it runs in browser and Node. */
export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += B64[a >> 2]! + B64[((a & 3) << 4) | ((b ?? 0) >> 4)]!;
    out += b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)]!;
    out += c === undefined ? '=' : B64[c & 63]!;
  }
  return out;
}

function retryAfterMs(res: Response, body: string): number {
  const h = res.headers.get('retry-after');
  if (h !== null) {
    const s = Number(h);
    if (Number.isFinite(s)) return Math.round(s * 1000);
  }
  try {
    const details = (JSON.parse(body) as { error?: { details?: { retryDelay?: string }[] } }).error?.details ?? [];
    for (const d of details) {
      const m = /^([\d.]+)s$/.exec(d.retryDelay ?? '');
      if (m) return Math.round(Number(m[1]) * 1000);
    }
  } catch {
    /* not JSON */
  }
  return 0;
}

/** POST JSON, classify failures into RateLimitedError / ModelError. Returns parsed JSON. */
export async function postJson(
  transport: Transport, url: string, headers: Record<string, string>, body: unknown, label: string, timeoutMs = 120_000,
): Promise<unknown> {
  let res: Response;
  try {
    res = await transport.fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) {
      throw new RequestTimeoutError(`${label}: request timed out after ${timeoutMs} ms`);
    }
    throw new ModelError(`${label}: network error: ${e instanceof Error ? e.message : String(e)}`, true);
  }
  if (res.ok) {
    try {
      return await res.json();
    } catch {
      throw new ModelError(`${label}: invalid JSON in response`, true);
    }
  }
  const text = await res.text().catch(() => '');
  if (res.status === 429) throw new RateLimitedError(retryAfterMs(res, text), `${label}: rate limited`);
  throw new ModelError(`${label}: HTTP ${res.status} ${text.slice(0, 200)}`, res.status >= 500, res.status);
}
