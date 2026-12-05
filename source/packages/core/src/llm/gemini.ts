import { MissingApiKeyError, ModelError } from './errors.js';
import { postJson, toBase64 } from './http.js';
import type { LlmRequest, LlmResponse, Part, Provider, ToolCall, Transport } from './types.js';

interface GeminiPart { text?: string; thought?: boolean; thoughtSignature?: string; functionCall?: { name: string; args: unknown } }
interface GeminiResponse {
  error?: { message?: string };
  promptFeedback?: { blockReason?: string };
  candidates?: { finishReason?: string; content?: { parts?: GeminiPart[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

const toParts = (parts: Part[]) =>
  parts.map((p) => ('text' in p ? { text: p.text } : { inline_data: { mime_type: p.mime, data: toBase64(p.image) } }));

function toContents(req: LlmRequest): unknown[] {
  const out: unknown[] = [];
  for (const t of req.history ?? []) {
    if (t.role === 'user') out.push({ role: 'user', parts: toParts(t.parts) });
    else if (t.role === 'assistant') {
      const parts: unknown[] = [];
      if (t.text) parts.push({ text: t.text });
      for (const c of t.toolCalls ?? []) {
        parts.push({ functionCall: { name: c.name, args: c.args }, ...(c.thoughtSignature ? { thoughtSignature: c.thoughtSignature } : {}) });
      }
      out.push({ role: 'model', parts });
    } else {
      out.push({ role: 'user', parts: t.results.map((r) => ({ functionResponse: { name: r.name, response: { result: r.result } } })) });
    }
  }
  out.push({ role: 'user', parts: toParts(req.parts) });
  return out;
}

export function createGemini(opts: { apiKey: string | undefined; model: string; transport: Transport; timeoutMs?: number }): Provider {
  const { apiKey, model, transport, timeoutMs } = opts;
  return {
    name: 'gemini',
    model,
    async generate(req: LlmRequest): Promise<LlmResponse> {
      if (!apiKey) throw new MissingApiKeyError('gemini');
      const body: Record<string, unknown> = {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: toContents(req),
      };
      if (req.json) body.generationConfig = { responseMimeType: 'application/json' };
      if (req.tools?.length) body.tools = [{ functionDeclarations: req.tools }];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const data = (await postJson(transport, url, { 'x-goog-api-key': apiKey }, body, `gemini ${model}`, timeoutMs)) as GeminiResponse;
      if (data.error) throw new ModelError(`gemini ${model}: ${data.error.message ?? 'error in response body'}`, true);
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
      const toolCalls: ToolCall[] = parts.filter((p) => p.functionCall).map((p, i) => ({
        id: `${p.functionCall!.name}#${i}`,
        name: p.functionCall!.name,
        args: p.functionCall!.args,
        ...(p.thoughtSignature ? { thoughtSignature: p.thoughtSignature } : {}),
      }));
      if (!text && !toolCalls.length) {
        const why = data.promptFeedback?.blockReason ? `blockReason=${data.promptFeedback.blockReason}` : `finishReason=${data.candidates?.[0]?.finishReason ?? 'none'}`;
        throw new ModelError(`gemini ${model}: empty response (${why})`, true);
      }
      const res: LlmResponse = { text, model };
      if (toolCalls.length) res.toolCalls = toolCalls;
      const u = data.usageMetadata;
      if (u) res.usage = { in: u.promptTokenCount ?? 0, out: u.candidatesTokenCount ?? 0 };
      return res;
    },
  };
}
