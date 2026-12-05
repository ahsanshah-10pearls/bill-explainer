import { MissingApiKeyError, ModelError } from './errors.js';
import { postJson, toBase64 } from './http.js';
import type { LlmRequest, LlmResponse, Provider, Transport } from './types.js';

interface OaiResponse {
  model?: string;
  choices?: { message?: { content?: string | null; tool_calls?: { function: { name: string; arguments: string } }[] } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

export function createOpenAICompat(opts: {
  baseUrl: string; apiKey: string | undefined; model: string; transport: Transport; name: string;
}): Provider {
  const { baseUrl, apiKey, model, transport, name } = opts;
  return {
    name,
    model,
    async generate(req: LlmRequest): Promise<LlmResponse> {
      if (!apiKey) throw new MissingApiKeyError(name);
      const body: Record<string, unknown> = {
        model,
        messages: [
          { role: 'system', content: req.system },
          {
            role: 'user',
            content: req.parts.map((p) =>
              'text' in p
                ? { type: 'text', text: p.text }
                : { type: 'image_url', image_url: { url: `data:${p.mime};base64,${toBase64(p.image)}` } }),
          },
        ],
      };
      if (req.json) body.response_format = { type: 'json_object' };
      if (req.tools?.length) {
        body.tools = req.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
      }
      const data = (await postJson(transport, `${baseUrl}/chat/completions`, { Authorization: `Bearer ${apiKey}` }, body, `${name} ${model}`)) as OaiResponse;
      const msg = data.choices?.[0]?.message;
      const res: LlmResponse = { text: msg?.content ?? '', model: data.model ?? model };
      if (msg?.tool_calls?.length) {
        res.toolCalls = msg.tool_calls.map((c) => {
          try {
            return { name: c.function.name, args: JSON.parse(c.function.arguments) as unknown };
          } catch {
            throw new ModelError(`${name}: tool call arguments are not JSON`, true);
          }
        });
      }
      if (data.usage) res.usage = { in: data.usage.prompt_tokens ?? 0, out: data.usage.completion_tokens ?? 0 };
      return res;
    },
  };
}
