import { afterEach, describe, expect, it, vi } from 'vitest';
import { MissingApiKeyError, ModelError, RateLimitedError } from '@bill/core';
import { browserProvider } from '../src/lib/llmClient';

const req = { system: 's', parts: [{ text: 'a' }, { image: new Uint8Array([1, 2, 3]), mime: 'image/jpeg' }], promptVersion: 'extract.v2' };
const reply = (status: number, b: unknown) => vi.fn(async () => new Response(JSON.stringify(b), { status }));

afterEach(() => vi.unstubAllGlobals());

describe('browserProvider', () => {
  it('posts base64 images and returns the response', async () => {
    const f = reply(200, { text: 'ok', model: 'm' });
    vi.stubGlobal('fetch', f);
    expect((await browserProvider.generate(req)).text).toBe('ok');
    const sent = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent.parts[1]).toEqual({ image: 'AQID', mime: 'image/jpeg' });
  });
  it('maps errors back to core classes', async () => {
    vi.stubGlobal('fetch', reply(429, { error: 'RateLimitedError', message: 'slow', retryAfterMs: 5000 }));
    const e = await browserProvider.generate(req).catch((x) => x);
    expect(e).toBeInstanceOf(RateLimitedError);
    expect(e.retryAfterMs).toBe(5000);
    vi.stubGlobal('fetch', reply(500, { error: 'MissingApiKey', message: 'no key' }));
    expect(await browserProvider.generate(req).catch((x) => x)).toBeInstanceOf(MissingApiKeyError);
    vi.stubGlobal('fetch', reply(502, { error: 'ModelError', message: 'bad' }));
    expect(await browserProvider.generate(req).catch((x) => x)).toBeInstanceOf(ModelError);
  });
});
