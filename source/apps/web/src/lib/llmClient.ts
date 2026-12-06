import {
  MissingApiKeyError, ModelError, RateLimitedError, RequestTimeoutError, toBase64,
  type LlmRequest, type LlmResponse, type Provider,
} from '@bill/core';

interface Wire { error: string; message?: string; retryAfterMs?: number }

function toWireParts(parts: LlmRequest['parts']) {
  return parts.map((p) => ('image' in p ? { image: toBase64(p.image), mime: p.mime } : p));
}

/** Provider that forwards requests to the server-side proxy so keys never reach the browser. */
export const browserProvider: Provider = {
  name: 'proxy',
  model: 'server',
  async generate(req: LlmRequest): Promise<LlmResponse> {
    const history = req.history?.map((t) => (t.role === 'user' ? { ...t, parts: toWireParts(t.parts) } : t));
    let res: Response;
    try {
      res = await fetch('/api/llm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...req, parts: toWireParts(req.parts), history }),
      });
    } catch {
      throw new ModelError('Could not reach the server. Check your connection.', true);
    }
    const data = (await res.json().catch(() => null)) as (LlmResponse & Partial<Wire>) | null;
    if (res.ok && data && typeof data.text === 'string') return data;
    const err: Wire = data?.error ? (data as Wire) : { error: 'ModelError', message: `Server error ${res.status}` };
    const msg = err.message ?? 'Request failed';
    switch (err.error) {
      case 'MissingApiKey': throw new MissingApiKeyError('server');
      case 'RateLimited':
      case 'RateLimitedError': throw new RateLimitedError(err.retryAfterMs ?? 30_000, msg);
      case 'RequestTimeoutError': throw new RequestTimeoutError(msg);
      default: throw new ModelError(msg, false, res.status);
    }
  },
};
