import { describe, expect, it } from 'vitest';
import { Readable } from 'node:stream';
import handler from '../server/vercelHandler';

function mockRes() {
  const r = { headers: {} as Record<string, string>, body: '', statusCode: 0,
    setHeader(k: string, v: string) { r.headers[k] = v; }, end(b: string) { r.body = b; } };
  return r;
}
const mockReq = (method: string, payload: string, headers: Record<string, string> = {}) =>
  Object.assign(Readable.from([Buffer.from(payload)]), { method, headers });

describe('vercel api/llm', () => {
  it('405 on GET', async () => {
    const res = mockRes();
    await handler(mockReq('GET', '') as never, res as never);
    expect(res.statusCode).toBe(405);
  });
  it('400 on invalid JSON', async () => {
    const res = mockRes();
    await handler(mockReq('POST', '{nope') as never, res as never);
    expect(res.statusCode).toBe(400);
  });
  it('413 on oversized raw body', async () => {
    const res = mockRes();
    await handler(mockReq('POST', 'x'.repeat(6 * 1024 * 1024 + 10)) as never, res as never);
    expect(res.statusCode).toBe(413);
  });
  it('routes valid JSON through the proxy (no key -> 500 MissingApiKey)', async () => {
    const res = mockRes();
    const body = JSON.stringify({ system: 's', parts: [{ text: 'hi' }], promptVersion: 'extract.v2' });
    const saved = { ...process.env };
    for (const k of ['MODEL_PROVIDER', 'MODEL_NAME', 'FALLBACK_CHAIN', 'WEB_EXTRACT_MODEL_PROVIDER', 'WEB_EXTRACT_FALLBACK_CHAIN']) delete process.env[k];
    try { await handler(mockReq('POST', body, { 'x-forwarded-for': '5.5.5.5, 1.1.1.1' }) as never, res as never); }
    finally { process.env = saved; }
    expect(res.statusCode).toBe(500);
    expect(JSON.parse(res.body).error).toBe('MissingApiKey');
  });
});
