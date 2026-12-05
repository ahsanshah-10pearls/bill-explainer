import {
  buildAnswerProvidersFromEnv, buildProvidersFromEnv, specsFromEnv,
  MissingApiKeyError, ModelError, RateLimitedError,
  type LlmRequest, type LlmResponse, type Part, type Provider, type Transport,
} from '@bill/core';

/** Parts as sent over the wire: images are base64 strings. */
export type PartWire = { text: string } | { image: string; mime: string };
export type LlmRequestWire = Omit<LlmRequest, 'parts' | 'history'> & {
  parts: PartWire[];
  history?: unknown[];
};
export interface ProxyError { error: string; message: string; retryAfterMs?: number }

export const MAX_BODY_BYTES = 6 * 1024 * 1024;

type Env = Record<string, string | undefined>;
const transport: Transport = { fetch: (url, init) => fetch(url, init) };

function fromBase64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const toParts = (parts: PartWire[]): Part[] =>
  parts.map((p) => ('image' in p ? { image: fromBase64(p.image), mime: p.mime } : p));

/** History turns may carry images too; decode them the same way. */
function toHistory(history: unknown[] | undefined): LlmRequest['history'] {
  if (!history) return undefined;
  return history.map((t) => {
    const turn = t as { role?: string; parts?: PartWire[] };
    return turn.role === 'user' && Array.isArray(turn.parts) ? { ...turn, parts: toParts(turn.parts) } : t;
  }) as LlmRequest['history'];
}

const isWire = (b: unknown): b is LlmRequestWire => {
  const r = b as LlmRequestWire | null;
  return !!r && typeof r === 'object' && typeof r.system === 'string'
    && typeof r.promptVersion === 'string' && Array.isArray(r.parts);
};

export async function handleLlmRequest(
  req: { body: LlmRequestWire; ip: string },
  env: Env,
): Promise<{ status: number; body: LlmResponse | ProxyError }> {
  const { body } = req;
  if (!isWire(body)) return { status: 400, body: { error: 'BadRequest', message: 'Malformed request.' } };
  if (JSON.stringify(body).length > MAX_BODY_BYTES) {
    return { status: 413, body: { error: 'PayloadTooLarge', message: 'The image is too large. Try a smaller photo.' } };
  }
  try {
    const extract = body.promptVersion.startsWith('extract');
    if (extract && specsFromEnv(env).length === 0) throw new MissingApiKeyError('any provider');
    const llm: Provider = extract ? buildProvidersFromEnv(env, transport) : buildAnswerProvidersFromEnv(env, transport);
    const out = await llm.generate({
      ...body, parts: toParts(body.parts), history: toHistory(body.history),
    } as LlmRequest);
    return { status: 200, body: out };
  } catch (e) {
    if (e instanceof MissingApiKeyError) return { status: 500, body: { error: 'MissingApiKey', message: 'The server has no API key configured.' } };
    if (e instanceof RateLimitedError) return { status: 429, body: { error: 'RateLimitedError', message: e.message, retryAfterMs: e.retryAfterMs } };
    if (e instanceof ModelError) return { status: 502, body: { error: e.name, message: e.message } };
    return { status: 502, body: { error: 'ModelError', message: e instanceof Error ? e.message : 'Unknown error' } };
  }
}
