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

export function buildProvider(spec: ProviderSpec, env: Record<string, string | undefined>, transport: Transport): Provider {
  switch (spec.provider) {
    case 'gemini':
      return createGemini({ apiKey: env.GEMINI_API_KEY, model: spec.model, transport });
    case 'openrouter':
      return createOpenAICompat({ name: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1', apiKey: env.OPENROUTER_API_KEY, model: spec.model, transport });
    case 'groq':
      return createOpenAICompat({ name: 'groq', baseUrl: 'https://api.groq.com/openai/v1', apiKey: env.GROQ_API_KEY, model: spec.model, transport });
    default:
      throw new Error(`Unknown provider: ${spec.provider}`);
  }
}

export function buildProvidersFromEnv(env: Record<string, string | undefined>, transport: Transport): Provider {
  return createChain(specsFromEnv(env).map((s) => buildProvider(s, env, transport)));
}

export function loadEnv(path = '.env'): void {
  try {
    process.loadEnvFile(path);
  } catch {
    /* no .env file: rely on the real environment */
  }
}

export const fetchTransport: Transport = { fetch: (url, init) => fetch(url, init) };
