import {
  buildAnswerProvidersFromEnv, buildProvidersFromEnv, getPrompt, specsFromEnv, webExtractEnv, webTimeoutEnv,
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
export const RATE_LIMIT = 30;
export const RATE_WINDOW_MS = 10 * 60_000;
const MAX_PARTS = 4, MAX_HISTORY = 20, MAX_SYSTEM = 20_000, MAX_TEXT = 50_000, MAX_IMAGES = 2;

type Env = Record<string, string | undefined>;
const transport: Transport = { fetch: (url, init) => fetch(url, init) };

export interface ProxyDeps { extract?: (env: Env) => Provider; answer?: (env: Env) => Provider }

/** In-memory per-IP request log (best effort: per serverless instance). */
const hits = new Map<string, number[]>();
export const resetRateLimit = (): void => hits.clear();

function rateCheck(ip: string, now: number): number | null {
  for (const [k, ts] of hits) {
    const live = ts.filter((t) => now - t < RATE_WINDOW_MS);
    if (live.length === 0) hits.delete(k); else hits.set(k, live);
  }
  const ts = hits.get(ip) ?? [];
  if (ts.length >= RATE_LIMIT) return Math.max(1, RATE_WINDOW_MS - (now - ts[0]!));
  ts.push(now);
  hits.set(ip, ts);
  return null;
}

/** True when a raw request body length is within the cap. */
export const checkRawLength = (bytes: number): boolean => bytes <= MAX_BODY_BYTES;

function fromBase64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const toParts = (parts: PartWire[]): Part[] =>
  parts.map((p) => ('image' in p ? { image: fromBase64(p.image), mime: p.mime } : { text: p.text }));

const isPart = (p: unknown): p is PartWire => {
  const o = p as Record<string, unknown> | null;
  return !!o && typeof o === 'object'
    && (typeof o.text === 'string' || (typeof o.image === 'string' && typeof o.mime === 'string'));
};

/** Reject out-of-bounds parts; returns an error message or null. */
function checkParts(parts: unknown[]): string | null {
  if (parts.length > MAX_PARTS) return 'Too many parts.';
  if (!parts.every(isPart)) return 'Malformed parts.';
  if ((parts as PartWire[]).filter((p) => 'image' in p).length > MAX_IMAGES) return 'Too many images.';
  if ((parts as PartWire[]).some((p) => 'text' in p && p.text.length > MAX_TEXT)) return 'Text too long.';
  return null;
}

function toHistory(history: unknown[]): LlmRequest['history'] {
  return history.map((t) => {
    const turn = t as { role?: string; parts?: PartWire[] };
    return turn.role === 'user' && Array.isArray(turn.parts) ? { ...turn, parts: toParts(turn.parts) } : t;
  }) as LlmRequest['history'];
}

function promptAllowed(version: string): boolean {
  const name = version.split('.')[0] ?? '';
  try { getPrompt(name, version); return true; } catch { return false; }
}

const bad = (message: string, status = 400, error = 'BadRequest') => ({ status, body: { error, message } as ProxyError });

export async function handleLlmRequest(
  req: { body: LlmRequestWire; ip: string; now?: number },
  env: Env,
  deps: ProxyDeps = {},
): Promise<{ status: number; body: LlmResponse | ProxyError }> {
  const b = req.body as Partial<LlmRequestWire> | null;
  if (!b || typeof b !== 'object' || typeof b.system !== 'string' || typeof b.promptVersion !== 'string' || !Array.isArray(b.parts)) {
    return bad('Malformed request.');
  }
  if (JSON.stringify(b).length > MAX_BODY_BYTES) {
    return bad('The image is too large. Try a smaller photo.', 413, 'PayloadTooLarge');
  }
  const wait = rateCheck(req.ip, req.now ?? Date.now());
  if (wait !== null) {
    return { status: 429, body: { error: 'RateLimited', message: 'Too many requests. Please wait a few minutes.', retryAfterMs: wait } };
  }
  if (!promptAllowed(b.promptVersion)) return bad('Unknown prompt version.');
  if (b.system.length > MAX_SYSTEM) return bad('System prompt too long.');
  const partsErr = checkParts(b.parts);
  if (partsErr) return bad(partsErr);
  if (b.history !== undefined && (!Array.isArray(b.history) || b.history.length > MAX_HISTORY)) return bad('History too long.');
  if (Array.isArray(b.history)) {
    for (const t of b.history as { parts?: unknown[] }[]) {
      const e = Array.isArray(t?.parts) ? checkParts(t.parts) : null;
      if (e) return bad(e);
    }
  }
  try {
    const extract = b.promptVersion.startsWith('extract');
    const exEnv = webExtractEnv(env);
    if (extract && !deps.extract && specsFromEnv(exEnv).length === 0) throw new MissingApiKeyError('any provider');
    const llm: Provider = extract
      ? (deps.extract ?? ((e) => buildProvidersFromEnv(e, transport)))(exEnv)
      : (deps.answer ?? ((e) => buildAnswerProvidersFromEnv(e, transport)))(webTimeoutEnv(env));
    const request = {
      system: b.system,
      parts: toParts(b.parts),
      json: b.json,
      tools: b.tools,
      promptVersion: b.promptVersion,
      history: b.history ? toHistory(b.history) : undefined,
    } as LlmRequest;
    return { status: 200, body: await llm.generate(request) };
  } catch (e) {
    if (e instanceof MissingApiKeyError) return bad('The server has no API key configured.', 500, 'MissingApiKey');
    if (e instanceof RateLimitedError) return { status: 429, body: { error: 'RateLimitedError', message: e.message, retryAfterMs: e.retryAfterMs } };
    console.error('[llm proxy]', e instanceof Error ? `${e.name}: ${e.message}` : e);
    return bad('The AI service failed; please retry.', 502, 'ModelError');
  }
}
