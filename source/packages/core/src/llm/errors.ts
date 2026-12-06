export class MissingApiKeyError extends Error {
  constructor(provider: string) {
    super(`Missing API key for ${provider}`);
    this.name = 'MissingApiKeyError';
  }
}
export class RateLimitedError extends Error {
  readonly retryable = true;
  constructor(readonly retryAfterMs: number, message = 'Rate limited') {
    super(message);
    this.name = 'RateLimitedError';
  }
}
export class ModelError extends Error {
  constructor(message: string, readonly retryable: boolean, readonly status?: number) {
    super(message);
    this.name = 'ModelError';
  }
}
/** A request timeout: not retried on the same provider (the chain moves to the next). */
export class RequestTimeoutError extends ModelError {
  constructor(message: string) {
    super(message, false);
    this.name = 'RequestTimeoutError';
  }
}
export class SchemaInvalidError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SchemaInvalidError';
  }
}
export class UnreadableImageError extends Error {
  constructor(message = 'Image is unreadable') {
    super(message);
    this.name = 'UnreadableImageError';
  }
}
/** Replay mode: the requested response is not in the snapshot. Must never be swallowed by callers. */
export class CacheMissError extends Error {
  constructor(detail: string) {
    super(`cache miss (replay mode): ${detail}; no network calls are made. Re-run 'npm run eval -- --snapshot' to refresh eval/cache`);
    this.name = 'CacheMissError';
  }
}
