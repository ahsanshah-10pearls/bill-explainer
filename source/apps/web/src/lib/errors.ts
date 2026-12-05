import {
  MissingApiKeyError, ModelError, RateLimitedError, RequestTimeoutError,
  SchemaInvalidError, UnreadableImageError,
} from '@bill/core';

export interface FriendlyError { title: string; detail: string; retryAfterMs?: number }

export function describeError(e: unknown): FriendlyError {
  if (e instanceof RateLimitedError) {
    return { title: 'The reader is busy', detail: 'The free AI quota is used up for the moment.', retryAfterMs: e.retryAfterMs };
  }
  if (e instanceof UnreadableImageError) return { title: "We couldn't read this image", detail: e.message };
  if (e instanceof MissingApiKeyError) return { title: 'Not configured', detail: 'The server has no API key. Add one to source/.env and restart.' };
  if (e instanceof RequestTimeoutError) return { title: 'That took too long', detail: 'The model did not answer in time. Please try again.' };
  if (e instanceof SchemaInvalidError) return { title: "We couldn't make sense of this bill", detail: 'Try a clearer, straighter photo.' };
  if (e instanceof ModelError) return { title: 'The reader had a problem', detail: e.message };
  return { title: 'Something went wrong', detail: e instanceof Error ? e.message : String(e) };
}
