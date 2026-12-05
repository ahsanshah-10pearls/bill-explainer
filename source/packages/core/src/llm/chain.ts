import { MissingApiKeyError, ModelError, RateLimitedError } from './errors.js';
import type { LlmRequest, LlmResponse, Provider } from './types.js';

const MAX_WAIT_MS = 10_000;

export function createChain(
  providers: Provider[],
  opts: { retries?: number; sleep?: (ms: number) => Promise<void> } = {},
): Provider {
  const tries = opts.retries ?? 3;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  return {
    name: 'chain',
    model: providers.map((p) => p.model).join('|'),
    async generate(req: LlmRequest): Promise<LlmResponse> {
      let last: unknown = new ModelError('No providers configured', false);
      for (const p of providers) {
        for (let n = 0; n < tries; n++) {
          try {
            return await p.generate(req);
          } catch (e) {
            last = e;
            if (e instanceof MissingApiKeyError) break;
            const retryable = e instanceof RateLimitedError || (e instanceof ModelError && e.retryable);
            if (!retryable) break;
            const retryAfter = e instanceof RateLimitedError ? e.retryAfterMs : 0;
            // A long server-requested wait is not worth blocking on: go to the next provider.
            if (retryAfter > MAX_WAIT_MS) break;
            if (n < tries - 1) {
              await sleep(Math.max(retryAfter, 1000 * 2 ** n));
            }
          }
        }
      }
      throw last;
    },
  };
}
