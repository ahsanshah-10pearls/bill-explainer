import { describe, expect, it } from 'vitest';
import { webExtractEnv, webTimeoutEnv, specsFromEnv, timeoutFromEnv } from '../src/index.js';

const base = { MODEL_PROVIDER: 'gemini', MODEL_NAME: 'big', FALLBACK_CHAIN: 'gemini:b', LLM_TIMEOUT_MS: '60000' };

describe('web proxy env overrides', () => {
  it('leaves the extraction chain alone when WEB_EXTRACT_* is unset, but defaults the timeout to 45s', () => {
    const e = webExtractEnv({ ...base, LLM_TIMEOUT_MS: undefined });
    expect(specsFromEnv(e)).toEqual(specsFromEnv(base));
    expect(timeoutFromEnv(e)).toBe(45_000);
  });
  it('overrides primary and fallback chain', () => {
    const e = webExtractEnv({
      ...base, WEB_EXTRACT_MODEL_PROVIDER: 'gemini', WEB_EXTRACT_MODEL_NAME: 'lite',
      WEB_EXTRACT_FALLBACK_CHAIN: 'gemini:flash', WEB_LLM_TIMEOUT_MS: '30000',
    });
    expect(specsFromEnv(e)).toEqual([{ provider: 'gemini', model: 'lite' }, { provider: 'gemini', model: 'flash' }]);
    expect(timeoutFromEnv(e)).toBe(30_000);
  });
  it('webTimeoutEnv only changes the timeout', () => {
    const e = webTimeoutEnv({ ...base, WEB_LLM_TIMEOUT_MS: '1000' });
    expect(specsFromEnv(e)).toEqual(specsFromEnv(base));
    expect(timeoutFromEnv(e)).toBe(1000);
  });
});
