import { RateLimitedError, type Provider } from '@bill/core';

export interface RetryOpts {
  maxRetries?: number;
  sleep?: (ms: number) => Promise<void>;
  /** Called with the wait in ms before each sleep, and with 0 once the call goes through again. */
  onWait?: (ms: number) => void;
}
const MAX_WAIT_MS = 90_000;

/** Wrap a provider so rate-limit errors wait out retryAfterMs and try again, up to maxRetries times. */
export function withRateLimitRetry(inner: Provider, opts: RetryOpts = {}): Provider {
  const max = opts.maxRetries ?? 3;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  return {
    name: inner.name,
    model: inner.model,
    async generate(req) {
      for (let attempt = 0; ; attempt++) {
        try {
          const res = await inner.generate(req);
          if (attempt > 0) opts.onWait?.(0);
          return res;
        } catch (e) {
          if (!(e instanceof RateLimitedError) || attempt >= max) {
            if (attempt > 0) opts.onWait?.(0);
            throw e;
          }
          const ms = Math.min(Math.max(e.retryAfterMs, 0), MAX_WAIT_MS);
          opts.onWait?.(ms);
          await sleep(ms);
        }
      }
    },
  };
}
