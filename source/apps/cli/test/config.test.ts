import { describe, expect, it } from 'vitest';
import { parseFallbackChain, specsFromEnv, buildProvidersFromEnv, buildAnswerProvidersFromEnv } from '../src/config.js';
import { fileCache } from '../src/llm/fileCache.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('FALLBACK_CHAIN parsing', () => {
  it('splits on the first colon only', () => {
    expect(parseFallbackChain('gemini:gemini-3.8-flash,openrouter:google/gemma-4-31b-it:free,groq:qwen/qwen3.8-27b')).toEqual([
      { provider: 'gemini', model: 'gemini-3.8-flash' },
      { provider: 'openrouter', model: 'google/gemma-4-31b-it:free' },
      { provider: 'groq', model: 'qwen/qwen3.8-27b' },
    ]);
  });
  it('handles empty and rejects malformed', () => {
    expect(parseFallbackChain(undefined)).toEqual([]);
    expect(() => parseFallbackChain('nocolon')).toThrow();
  });
  it('primary comes first', () => {
    const s = specsFromEnv({ MODEL_PROVIDER: 'gemini', MODEL_NAME: 'a', FALLBACK_CHAIN: 'groq:b' });
    expect(s.map((x) => x.model)).toEqual(['a', 'b']);
  });
  it('builds a chain', () => {
    const p = buildProvidersFromEnv({ MODEL_PROVIDER: 'gemini', MODEL_NAME: 'a', FALLBACK_CHAIN: 'groq:b' }, { fetch: fetch });
    expect(p.model).toBe('a|b');
  });
});

describe('fileCache', () => {
  it('round-trips', async () => {
    const c = fileCache(join(mkdtempSync(join(tmpdir(), 'fc-')), 'sub'));
    expect(await c.get('k')).toBeUndefined();
    await c.set('k', { text: 'x', model: 'm' });
    expect(await c.get('k')).toEqual({ text: 'x', model: 'm' });
  });
});

describe('answer chain', () => {
  const t = { fetch: fetch };
  it('uses ANSWER_* vars when set', () => {
    const p = buildAnswerProvidersFromEnv({ MODEL_PROVIDER: 'gemini', MODEL_NAME: 'a', ANSWER_MODEL_PROVIDER: 'gemini', ANSWER_MODEL_NAME: 'lite', ANSWER_FALLBACK_CHAIN: 'gemini:flash' }, t);
    expect(p.model).toBe('lite|flash');
  });
  it('falls back to the extraction chain when unset', () => {
    expect(buildAnswerProvidersFromEnv({ MODEL_PROVIDER: 'gemini', MODEL_NAME: 'a', FALLBACK_CHAIN: 'groq:b' }, t).model).toBe('a|b');
  });
});
