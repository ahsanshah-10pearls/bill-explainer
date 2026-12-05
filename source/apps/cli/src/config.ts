import {
  createChain, createGemini, createOpenAICompat,
  type Provider, type Transport,
} from '@bill/core';

export interface ProviderSpec { provider: string; model: string }

/** Split on the FIRST ':' only: model ids may contain ':' (e.g. `...:free`). */
export function parseFallbackChain(s: string | undefined): ProviderSpec[] {
  return (s ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const i = x.indexOf(':');
      if (i <= 0 || i === x.length - 1) throw new Error(`Invalid FALLBACK_CHAIN entry: ${x}`);
      return { provider: x.slice(0, i), model: x.slice(i + 1) };
    });
}

export function specsFromEnv(env: Record<string, string | undefined>): ProviderSpec[] {
  const specs: ProviderSpec[] = [];
  if (env.MODEL_PROVIDER && env.MODEL_NAME) specs.push({ provider: env.MODEL_PROVIDER, model: env.MODEL_NAME });
  return [...specs, ...parseFallbackChain(env.FALLBACK_CHAIN)];
}

export function answerSpecsFromEnv(env: Record<string, string | undefined>): ProviderSpec[] {
  const specs: ProviderSpec[] = [];
  if (env.ANSWER_MODEL_PROVIDER && env.ANSWER_MODEL_NAME) specs.push({ provider: env.ANSWER_MODEL_PROVIDER, model: env.ANSWER_MODEL_NAME });
  return [...specs, ...parseFallbackChain(env.ANSWER_FALLBACK_CHAIN)];
}

export function timeoutFromEnv(env: Record<string, string | undefined>): number {
  const n = Number(env.LLM_TIMEOUT_MS);
  return Number.isFinite(n) && n > 0 ? n : 60_000;
}

export function buildProvider(spec: ProviderSpec, env: Record<string, string | undefined>, transport: Transport): Provider {
  switch (spec.provider) {
    case 'gemini':
      return createGemini({ apiKey: env.GEMINI_API_KEY, model: spec.model, transport, timeoutMs: timeoutFromEnv(env) });
    case 'openrouter':
      return createOpenAICompat({ name: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1', apiKey: env.OPENROUTER_API_KEY, model: spec.model, transport, timeoutMs: timeoutFromEnv(env) });
    case 'groq':
      return createOpenAICompat({ name: 'groq', baseUrl: 'https://api.groq.com/openai/v1', apiKey: env.GROQ_API_KEY, model: spec.model, transport, timeoutMs: timeoutFromEnv(env) });
    default:
      throw new Error(`Unknown provider: ${spec.provider}`);
  }
}

export function buildProvidersFromEnv(env: Record<string, string | undefined>, transport: Transport): Provider {
  return createChain(specsFromEnv(env).map((s) => buildProvider(s, env, transport)));
}

/** Answering chain: ANSWER_* vars, or the extraction chain when none are set. */
export function buildAnswerProvidersFromEnv(env: Record<string, string | undefined>, transport: Transport): Provider {
  const specs = answerSpecsFromEnv(env);
  if (specs.length === 0) return buildProvidersFromEnv(env, transport);
  return createChain(specs.map((s) => buildProvider(s, env, transport)));
}

export function loadEnv(path = '.env'): void {
  try {
    process.loadEnvFile(path);
  } catch {
    /* no .env file: rely on the real environment */
  }
}

export const fetchTransport: Transport = { fetch: (url, init) => fetch(url, init) };
