import { describe, expect, it } from 'vitest';
import { handleLlmRequest, MAX_BODY_BYTES } from '../server/llmProxy';

const body = { system: 's', parts: [{ text: 'hi' }], promptVersion: 'extract.v2' };

describe('handleLlmRequest', () => {
  it('returns MissingApiKey when no key is configured', async () => {
    const r = await handleLlmRequest({ body, ip: '1.1.1.1' }, {});
    expect(r.status).toBe(500);
    expect((r.body as { error: string }).error).toBe('MissingApiKey');
  });
  it('rejects bodies over 6 MB with 413', async () => {
    const big = { ...body, parts: [{ image: 'A'.repeat(MAX_BODY_BYTES + 1), mime: 'image/jpeg' }] };
    const r = await handleLlmRequest({ body: big, ip: 'x' }, {});
    expect(r.status).toBe(413);
  });
  it('rejects malformed bodies with 400', async () => {
    const r = await handleLlmRequest({ body: { nope: 1 } as never, ip: 'x' }, {});
    expect(r.status).toBe(400);
  });
  it('uses the answer chain for non-extract prompts', async () => {
    const env = { MODEL_PROVIDER: 'gemini', MODEL_NAME: 'a' }; // no keys at all
    const r = await handleLlmRequest({ body: { ...body, promptVersion: 'answer.v1' }, ip: 'x' }, env);
    expect(r.status).toBe(500);
  });
});
