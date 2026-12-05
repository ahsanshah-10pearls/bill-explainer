import { MissingApiKeyError } from './errors.js';
import { postJson, toBase64 } from './http.js';
import type { LlmRequest, LlmResponse, Provider, Transport } from './types.js';

interface GeminiPart { text?: string; thought?: boolean; functionCall?: { name: string; args: unknown } }
interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

export function createGemini(opts: { apiKey: string | undefined; model: string; transport: Transport }): Provider {
  const { apiKey, model, transport } = opts;
  return {
    name: 'gemini',
    model,
    async generate(req: LlmRequest): Promise<LlmResponse> {
      if (!apiKey) throw new MissingApiKeyError('gemini');
      const body: Record<string, unknown> = {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: [{
          role: 'user',
          parts: req.parts.map((p) =>
            'text' in p ? { text: p.text } : { inline_data: { mime_type: p.mime, data: toBase64(p.image) } }),
        }],
      };
      if (req.json) body.generationConfig = { responseMimeType: 'application/json' };
      if (req.tools?.length) body.tools = [{ functionDeclarations: req.tools }];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const data = (await postJson(transport, url, { 'x-goog-api-key': apiKey }, body, `gemini ${model}`)) as GeminiResponse;
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
      const toolCalls = parts.filter((p) => p.functionCall).map((p) => ({ name: p.functionCall!.name, args: p.functionCall!.args }));
      const res: LlmResponse = { text, model };
      if (toolCalls.length) res.toolCalls = toolCalls;
      const u = data.usageMetadata;
      if (u) res.usage = { in: u.promptTokenCount ?? 0, out: u.candidatesTokenCount ?? 0 };
      return res;
    },
  };
}
