import { describe, expect, it } from 'vitest';
import {
  createGemini, createOpenAICompat, createChain, withCache, withLog, memoryCache,
  MissingApiKeyError, RateLimitedError, ModelError, postJson,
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
const history: LlmRequest['history'] = [
  { role: 'user', parts: [{ text: 'q' }] },
  { role: 'assistant', toolCalls: [{ id: 'c1', name: 'calc', args: { e: '1+1' }, thoughtSignature: 'SIG' }] },
  { role: 'tool', results: [{ id: 'c1', name: 'calc', result: 2 }] },
];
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
    expect(r.toolCalls).toEqual([{ id: 'f#0', name: 'f', args: { x: 1 } }]);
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
    expect(r.toolCalls).toEqual([{ id: 'f#0', name: 'f', args: { x: 1 } }]);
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

describe('empty responses fail', () => {
  const gem = (r: Response) => createGemini({ apiKey: 'K', model: 'g', transport: fake([r]) });
  const oai = (r: Response) => createOpenAICompat({ name: 'o', baseUrl: 'https://x', apiKey: 'K', model: 'm', transport: fake([r]) });
  const retryableModelError = (e: unknown) => e instanceof ModelError && e.retryable;
  it('gemini: no candidates / blocked / safety / only thoughts / error body', async () => {
    const e1 = await gem(json({ candidates: [], promptFeedback: { blockReason: 'SAFETY' } })).generate(req).catch((x) => x);
    expect(retryableModelError(e1)).toBe(true);
    expect(e1.message).toContain('SAFETY');
    const e2 = await gem(json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 't', thought: true }] } }] })).generate(req).catch((x) => x);
    expect(retryableModelError(e2)).toBe(true);
    expect(e2.message).toContain('MAX_TOKENS');
    expect(retryableModelError(await gem(json({ error: { message: 'boom' } })).generate(req).catch((x) => x))).toBe(true);
  });
  it('openai-compat: empty choices / empty content / error body', async () => {
    expect(retryableModelError(await oai(json({ choices: [] })).generate(req).catch((x) => x))).toBe(true);
    const e = await oai(json({ choices: [{ finish_reason: 'length', message: { content: '' } }] })).generate(req).catch((x) => x);
    expect(e.message).toContain('length');
    expect(retryableModelError(await oai(json({ error: { message: 'upstream' } })).generate(req).catch((x) => x))).toBe(true);
  });
  it('chain falls back past an empty response and withCache does not store failures', async () => {
    const bad = oai(json({ choices: [] }));
    const good = createOpenAICompat({ name: 'g', baseUrl: 'https://y', apiKey: 'K', model: 'mg', transport: fake([oaiOk]) });
    const chain = createChain([bad, good], { sleep: noSleep });
    expect((await chain.generate(req)).text).toBe('hi');
    const store = memoryCache();
    const cached = withCache(bad, store);
    await expect(cached.generate(req)).rejects.toBeInstanceOf(ModelError);
    const t = fake([json({ choices: [] }), oaiOk]);
    const p = withCache(createOpenAICompat({ name: 'o', baseUrl: 'https://x', apiKey: 'K', model: 'm', transport: t }), store);
    await expect(p.generate(req)).rejects.toBeInstanceOf(ModelError);
    expect((await p.generate(req)).text).toBe('hi');
    expect(t.calls).toHaveLength(2);
  });
});

describe('tool-call history', () => {
  it('gemini maps history to model functionCall (with thoughtSignature) and functionResponse', async () => {
    const t = fake([json({ candidates: [{ content: { parts: [{ functionCall: { name: 'calc', args: {} }, thoughtSignature: 'S2' }] } }] })]);
    const r = await createGemini({ apiKey: 'K', model: 'g', transport: t }).generate({ ...req, json: false, history });
    expect(r.toolCalls).toEqual([{ id: 'calc#0', name: 'calc', args: {}, thoughtSignature: 'S2' }]);
    const c = JSON.parse(t.calls[0]!.init.body as string).contents;
    expect(c).toHaveLength(4);
    expect(c[0]).toEqual({ role: 'user', parts: [{ text: 'q' }] });
    expect(c[1]).toEqual({ role: 'model', parts: [{ functionCall: { name: 'calc', args: { e: '1+1' } }, thoughtSignature: 'SIG' }] });
    expect(c[2]).toEqual({ role: 'user', parts: [{ functionResponse: { name: 'calc', response: { result: 2 } } }] });
    expect(c[3].parts[0]).toEqual({ text: 'hello' });
  });
  it('openai-compat maps history to assistant tool_calls and role tool messages', async () => {
    const t = fake([oaiOk]);
    await createOpenAICompat({ name: 'o', baseUrl: 'https://x', apiKey: 'K', model: 'm', transport: t }).generate({ ...req, json: false, history });
    const m = JSON.parse(t.calls[0]!.init.body as string).messages;
    expect(m.map((x: { role: string }) => x.role)).toEqual(['system', 'user', 'assistant', 'tool', 'user']);
    expect(m[2]).toEqual({ role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'calc', arguments: '{"e":"1+1"}' } }] });
    expect(m[3]).toEqual({ role: 'tool', tool_call_id: 'c1', content: '2' });
  });
  it('history is part of the cache key', async () => {
    let n = 0;
    const inner: Provider = { name: 'c', model: 'cm', async generate() { n++; return { text: 'x', model: 'cm' }; } };
    const p = withCache(inner, memoryCache());
    await p.generate(req);
    await p.generate({ ...req, history });
    await p.generate({ ...req, history });
    expect(n).toBe(2);
  });
});

describe('hardening', () => {
  it('does not sleep on a long retry-after; moves straight to the next provider', async () => {
    const t1 = fake([json({}, 429, { 'retry-after': '60' })]);
    const t2 = fake([oaiOk]);
    const a = createOpenAICompat({ name: 'a', baseUrl: 'https://a', apiKey: 'K', model: 'ma', transport: t1 });
    const b = createOpenAICompat({ name: 'b', baseUrl: 'https://b', apiKey: 'K', model: 'mb', transport: t2 });
    const sleeps: number[] = [];
    const chain = createChain([a, b], { sleep: async (ms) => { sleeps.push(ms); } });
    await chain.generate(req);
    expect(t1.calls).toHaveLength(1);
    expect(sleeps).toEqual([]);
    expect(t2.calls).toHaveLength(1);
  });
  it('passes an abort signal and maps timeouts to a non-retryable ModelError', async () => {
    let signal: AbortSignal | undefined;
    const t: Transport = {
      fetch(_u, init) {
        signal = init.signal ?? undefined;
        return new Promise((_res, rej) => {
          init.signal?.addEventListener('abort', () => rej(init.signal!.reason));
        });
      },
    };
    const e = (await postJson(t, 'https://x', {}, {}, 'lbl', 20).catch((x: unknown) => x)) as ModelError;
    expect(signal).toBeDefined();
    expect(e).toBeInstanceOf(ModelError);
    expect(e.retryable).toBe(false);
    expect(e.message).toMatch(/timed out/);
  });
  it('a timeout is not retried on the same provider; chain moves to the next', async () => {
    const hang: Transport = { fetch: (_u, init) => new Promise((_r, rej) => init.signal?.addEventListener('abort', () => rej(init.signal!.reason))) };
    const t2 = fake([oaiOk]);
    const a = createOpenAICompat({ name: 'a', baseUrl: 'https://a', apiKey: 'K', model: 'ma', transport: hang, timeoutMs: 20 });
    const b = createOpenAICompat({ name: 'b', baseUrl: 'https://b', apiKey: 'K', model: 'mb', transport: t2 });
    const sleeps: number[] = [];
    const r = await createChain([a, b], { sleep: async (ms) => { sleeps.push(ms); } }).generate(req);
    expect(r.text).toBe('hi');
    expect(sleeps).toEqual([]);
    expect(t2.calls).toHaveLength(1);
  });
  it('gemini accepts timeoutMs too', async () => {
    const hang: Transport = { fetch: (_u, init) => new Promise((_r, rej) => init.signal?.addEventListener('abort', () => rej(init.signal!.reason))) };
    const e = (await createGemini({ apiKey: 'K', model: 'g', transport: hang, timeoutMs: 20 }).generate(req).catch((x: unknown) => x)) as ModelError;
    expect(e.message).toMatch(/timed out/);
  });
  it('withCache invalidate removes the entry', async () => {
    let n = 0;
    const p: Provider = { name: 'p', model: 'm', async generate() { n++; return { text: 'x', model: 'm' }; } };
    const c = withCache(p, memoryCache());
    await c.generate(req); await c.generate(req);
    expect(n).toBe(1);
    await c.invalidate!(req);
    await c.generate(req);
    expect(n).toBe(2);
  });
});
