import type { Transport } from '@bill/core';

export {
  parseFallbackChain, specsFromEnv, answerSpecsFromEnv, timeoutFromEnv, buildProvider,
  buildProvidersFromEnv, buildAnswerProvidersFromEnv, type ProviderSpec,
} from '@bill/core';

export function loadEnv(path = '.env'): void {
  try {
    process.loadEnvFile(path);
  } catch {
    /* no .env file: rely on the real environment */
  }
}

export const fetchTransport: Transport = { fetch: (url, init) => fetch(url, init) };
