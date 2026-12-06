import type { Provider, Transport } from './types.js';
import { createChain } from './chain.js';
import { createGemini } from './gemini.js';
import { createOpenAICompat } from './openaiCompat.js';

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

type Env = Record<string, string | undefined>;

/** Web proxy: shorter per-request timeout (WEB_LLM_TIMEOUT_MS, default 45 s) so a hung model falls back quickly. */
export function webTimeoutEnv(env: Env): Env {
  const n = Number(env.WEB_LLM_TIMEOUT_MS);
  return { ...env, LLM_TIMEOUT_MS: String(Number.isFinite(n) && n > 0 ? n : 45_000) };
}

/**
 * Web proxy extraction chain: WEB_EXTRACT_MODEL_PROVIDER / _MODEL_NAME / _FALLBACK_CHAIN replace the normal
 * extraction chain when set; otherwise the normal chain is used. Also applies the web timeout.
 */
export function webExtractEnv(env: Env): Env {
  const out = webTimeoutEnv(env);
  const hasPrimary = !!(env.WEB_EXTRACT_MODEL_PROVIDER && env.WEB_EXTRACT_MODEL_NAME);
  const hasChain = !!env.WEB_EXTRACT_FALLBACK_CHAIN;
  if (!hasPrimary && !hasChain) return out;
  return {
    ...out,
    MODEL_PROVIDER: hasPrimary ? env.WEB_EXTRACT_MODEL_PROVIDER : undefined,
    MODEL_NAME: hasPrimary ? env.WEB_EXTRACT_MODEL_NAME : undefined,
    FALLBACK_CHAIN: env.WEB_EXTRACT_FALLBACK_CHAIN,
  };
}
