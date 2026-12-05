import { MissingApiKeyError, ModelError, RateLimitedError } from './errors.js';
import type { LlmRequest, LlmResponse, Provider } from './types.js';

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
            if (n < tries - 1) {
              const retryAfter = e instanceof RateLimitedError ? e.retryAfterMs : 0;
              await sleep(Math.max(retryAfter, 1000 * 2 ** n));
            }
          }
        }
      }
      throw last;
    },
  };
}
