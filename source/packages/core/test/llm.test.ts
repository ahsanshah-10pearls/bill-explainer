import { describe, expect, it } from 'vitest';
import {
  createGemini, createOpenAICompat, createChain, withCache, withLog, memoryCache,
  MissingApiKeyError, RateLimitedError, ModelError,
  type Transport, type LlmRequest, type LogEntry, type Provider,
} from '../src/index.js';

type Call = { url: string; init: RequestInit };
function fake(responses: (Response | Error)[]): Transport & { calls: Call[] } {
  const calls: Call[] = [];
  let i = 0;
  return {
    calls,
    async fetch(url, init) {
      calls.push({ url, init });
      const r = responses[Math.min(i++, responses.length - 1)]!;
      if (r instanceof Error) throw r;
      return r.clone();
    },
  };
}
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

const img = new Uint8Array([1, 2, 3, 250, 251]);
const req: LlmRequest = {
  system: 'sys', promptVersion: 'p1', json: true,
  parts: [{ text: 'hello' }, { image: img, mime: 'image/png' }],
};
const geminiOk = json({
  candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: '{"a":1}' }] } }],
  usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 7 },
});
const oaiOk = json({
  model: 'm-actual',
  choices: [{ message: { content: 'hi', tool_calls: [{ function: { name: 'f', arguments: '{"x":1}' } }] } }],
  usage: { prompt_tokens: 2, completion_tokens: 3 },
});
const noSleep = async () => {};

describe('gemini', () => {
  it('sends inline_data, json mime, key in header; parses text, skipping thoughts, and usage', async () => {
    const t = fake([geminiOk]);
    const p = createGemini({ apiKey: 'K', model: 'g1', transport: t });
    const r = await p.generate(req);
    const c = t.calls[0]!;
    expect(c.url).toBe('https://generativelanguage.googleapis.com/v1beta/models/g1:generateContent');
    expect(c.url).not.toContain('K');
    expect((c.init.headers as Record<string, string>)['x-goog-api-key']).toBe('K');
    const body = JSON.parse(c.init.body as string);
    expect(body.systemInstruction.parts[0].text).toBe('sys');
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.contents[0].parts[1].inline_data).toEqual({ mime_type: 'image/png', data: 'AQID+vs=' });
    expect(r).toEqual({ text: '{"a":1}', model: 'g1', usage: { in: 5, out: 7 } });
  });
  it('parses functionCall parts and sends tools', async () => {
    const t = fake([json({ candidates: [{ content: { parts: [{ functionCall: { name: 'f', args: { x: 1 } } }] } }] })]);
    const p = createGemini({ apiKey: 'K', model: 'g1', transport: t });
    const r = await p.generate({ ...req, json: false, tools: [{ name: 'f', description: 'd', parameters: { type: 'object' } }] });
    expect(r.toolCalls).toEqual([{ name: 'f', args: { x: 1 } }]);
    const body = JSON.parse(t.calls[0]!.init.body as string);
    expect(body.tools[0].functionDeclarations[0].name).toBe('f');
    expect(body.generationConfig?.responseMimeType).toBeUndefined();
  });
  it('missing key throws before fetch', async () => {
    const t = fake([geminiOk]);
    const p = createGemini({ apiKey: undefined, model: 'g1', transport: t });
    await expect(p.generate(req)).rejects.toBeInstanceOf(MissingApiKeyError);
    expect(t.calls).toHaveLength(0);
  });
});

describe('openai-compat', () => {
  it('sends image_url data URL, json response_format, bearer auth; parses tool calls', async () => {
    const t = fake([oaiOk]);
    const p = createOpenAICompat({ name: 'groq', baseUrl: 'https://x/v1', apiKey: 'K', model: 'm', transport: t });
    const r = await p.generate(req);
    const c = t.calls[0]!;
    expect(c.url).toBe('https://x/v1/chat/completions');
    expect((c.init.headers as Record<string, string>).Authorization).toBe('Bearer K');
    const body = JSON.parse(c.init.body as string);
    expect(body.messages[0]).toEqual({ role: 'system', content: 'sys' });
    expect(body.messages[1].content[1]).toEqual({ type: 'image_url', image_url: { url: 'data:image/png;base64,AQID+vs=' } });
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(r.toolCalls).toEqual([{ name: 'f', args: { x: 1 } }]);
    expect(r.usage).toEqual({ in: 2, out: 3 });
    expect(r.model).toBe('m-actual');
  });
  it('missing key throws before fetch', async () => {
    const t = fake([oaiOk]);
    const p = createOpenAICompat({ name: 'groq', baseUrl: 'https://x/v1', apiKey: '', model: 'm', transport: t });
    await expect(p.generate(req)).rejects.toBeInstanceOf(MissingApiKeyError);
    expect(t.calls).toHaveLength(0);
  });
});

describe('error classification', () => {
  const mk = (r: Response | Error) =>
    createOpenAICompat({ name: 'o', baseUrl: 'https://x', apiKey: 'K', model: 'm', transport: fake([r]) });
  it('429 with retry-after seconds', async () => {
    const e = await mk(json({}, 429, { 'retry-after': '2' })).generate(req).catch((x) => x);
    expect(e).toBeInstanceOf(RateLimitedError);
    expect(e.retryAfterMs).toBe(2000);
  });
  it('429 with Gemini RetryInfo', async () => {
    const t = fake([json({ error: { details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '3s' }] } }, 429)]);
    const e = await createGemini({ apiKey: 'K', model: 'g', transport: t }).generate(req).catch((x) => x);
    expect(e).toBeInstanceOf(RateLimitedError);
    expect(e.retryAfterMs).toBe(3000);
  });
  it('429 plain -> 0', async () => {
    const e = await mk(json({}, 429)).generate(req).catch((x) => x);
    expect(e.retryAfterMs).toBe(0);
  });
  it('5xx and network are retryable ModelError; other 4xx not', async () => {
    const e5 = await mk(json({}, 503)).generate(req).catch((x) => x);
    expect(e5).toBeInstanceOf(ModelError);
    expect(e5.retryable).toBe(true);
    const en = await mk(new TypeError('fetch failed')).generate(req).catch((x) => x);
    expect(en).toBeInstanceOf(ModelError);
    expect(en.retryable).toBe(true);
    const e4 = await mk(json({}, 400)).generate(req).catch((x) => x);
    expect(e4).toBeInstanceOf(ModelError);
    expect(e4.retryable).toBe(false);
  });
});

describe('chain', () => {
  it('retries 429 with backoff then moves to the next provider', async () => {
    const t1 = fake([json({}, 429, { 'retry-after': '1' })]);
    const t2 = fake([oaiOk]);
    const a = createOpenAICompat({ name: 'a', baseUrl: 'https://a', apiKey: 'K', model: 'ma', transport: t1 });
    const b = createOpenAICompat({ name: 'b', baseUrl: 'https://b', apiKey: 'K', model: 'mb', transport: t2 });
    const sleeps: number[] = [];
    const chain = createChain([a, b], { sleep: async (ms) => { sleeps.push(ms); } });
    const r = await chain.generate(req);
    expect(t1.calls).toHaveLength(3);
    expect(t2.calls).toHaveLength(1);
    expect(sleeps).toEqual([1000, 2000]);
    expect(r.text).toBe('hi');
    expect(chain.model).toBe('ma|mb');
  });
  it('skips providers with a missing key without retrying', async () => {
    const t1 = fake([oaiOk]);
    const t2 = fake([oaiOk]);
    const a = createOpenAICompat({ name: 'a', baseUrl: 'https://a', apiKey: undefined, model: 'ma', transport: t1 });
    const b = createOpenAICompat({ name: 'b', baseUrl: 'https://b', apiKey: 'K', model: 'mb', transport: t2 });
    const chain = createChain([a, b], { sleep: noSleep });
    await chain.generate(req);
    expect(t1.calls).toHaveLength(0);
    expect(t2.calls).toHaveLength(1);
  });
  it('does not retry non-retryable errors on the same provider, throws last error when all fail', async () => {
    const t1 = fake([json({}, 400)]);
    const a = createOpenAICompat({ name: 'a', baseUrl: 'https://a', apiKey: 'K', model: 'ma', transport: t1 });
    const chain = createChain([a], { sleep: noSleep });
    await expect(chain.generate(req)).rejects.toBeInstanceOf(ModelError);
    expect(t1.calls).toHaveLength(1);
  });
});

describe('cache and log', () => {
  const counting = (): Provider & { n: number } => {
    const p = { name: 'c', model: 'cm', n: 0, async generate() { p.n++; return { text: 'x', model: 'cm' }; } };
    return p;
  };
  it('second identical call is served from cache', async () => {
    const inner = counting();
    const p = withCache(inner, memoryCache());
    await p.generate(req);
    await p.generate({ ...req, parts: [{ text: 'hello' }, { image: new Uint8Array(img), mime: 'image/png' }] });
    expect(inner.n).toBe(1);
    await p.generate({ ...req, promptVersion: 'p2' });
    expect(inner.n).toBe(2);
    await p.generate({ ...req, parts: [{ text: 'hello' }, { image: new Uint8Array([9]), mime: 'image/png' }] });
    expect(inner.n).toBe(3);
  });
  it('log emits entry without image bytes or keys', async () => {
    const entries: LogEntry[] = [];
    const t = fake([geminiOk]);
    const p = withLog(createGemini({ apiKey: 'SECRETKEY', model: 'g1', transport: t }), (e) => entries.push(e));
    await p.generate(req);
    const e = entries[0]!;
    expect(e).toMatchObject({ promptVersion: 'p1', provider: 'gemini', model: 'g1', ok: true, usage: { in: 5, out: 7 } });
    expect(typeof e.ts).toBe('string');
    expect(typeof e.ms).toBe('number');
    const s = JSON.stringify(e);
    expect(s).not.toContain('SECRETKEY');
    expect(s).not.toContain('AQID');
  });
  it('log records failures', async () => {
    const entries: LogEntry[] = [];
    const p = withLog(createGemini({ apiKey: '', model: 'g1', transport: fake([geminiOk]) }), (e) => entries.push(e));
    await expect(p.generate(req)).rejects.toBeInstanceOf(MissingApiKeyError);
    expect(entries[0]).toMatchObject({ ok: false, error: 'MissingApiKeyError' });
  });
});
