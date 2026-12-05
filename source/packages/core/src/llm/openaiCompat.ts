import { MissingApiKeyError, ModelError } from './errors.js';
import { postJson, toBase64 } from './http.js';
import type { LlmRequest, LlmResponse, Part, Provider, Transport } from './types.js';

interface OaiResponse {
  error?: { message?: string };
  model?: string;
  choices?: { finish_reason?: string; message?: { content?: string | null; tool_calls?: { id?: string; function: { name: string; arguments: string } }[] } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

const content = (parts: Part[]) =>
  parts.map((p) =>
    'text' in p
      ? { type: 'text', text: p.text }
      : { type: 'image_url', image_url: { url: `data:${p.mime};base64,${toBase64(p.image)}` } });

function toMessages(req: LlmRequest): unknown[] {
  const out: unknown[] = [{ role: 'system', content: req.system }];
  for (const t of req.history ?? []) {
    if (t.role === 'user') out.push({ role: 'user', content: content(t.parts) });
    else if (t.role === 'assistant') {
      out.push({
        role: 'assistant',
        content: t.text ?? null,
        ...(t.toolCalls?.length
          ? { tool_calls: t.toolCalls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args) } })) }
          : {}),
      });
    } else {
      for (const r of t.results) out.push({ role: 'tool', tool_call_id: r.id, content: JSON.stringify(r.result) });
    }
  }
  out.push({ role: 'user', content: content(req.parts) });
  return out;
}

export function createOpenAICompat(opts: {
  baseUrl: string; apiKey: string | undefined; model: string; transport: Transport; name: string; timeoutMs?: number;
}): Provider {
  const { baseUrl, apiKey, model, transport, name, timeoutMs } = opts;
  return {
    name,
    model,
    async generate(req: LlmRequest): Promise<LlmResponse> {
      if (!apiKey) throw new MissingApiKeyError(name);
      const body: Record<string, unknown> = {
        model,
        messages: toMessages(req),
      };
      if (req.json) body.response_format = { type: 'json_object' };
      if (req.tools?.length) {
        body.tools = req.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
      }
      const data = (await postJson(transport, `${baseUrl}/chat/completions`, { Authorization: `Bearer ${apiKey}` }, body, `${name} ${model}`, timeoutMs)) as OaiResponse;
      if (data.error) throw new ModelError(`${name} ${model}: ${data.error.message ?? 'error in response body'}`, true);
      const msg = data.choices?.[0]?.message;
      const res: LlmResponse = { text: msg?.content ?? '', model: data.model ?? model };
      if (msg?.tool_calls?.length) {
        res.toolCalls = msg.tool_calls.map((c, i) => {
          try {
            return { id: c.id ?? `${c.function.name}#${i}`, name: c.function.name, args: JSON.parse(c.function.arguments) as unknown };
          } catch {
            throw new ModelError(`${name}: tool call arguments are not JSON`, true);
          }
        });
      }
      if (!res.text && !res.toolCalls) {
        throw new ModelError(`${name} ${model}: empty response (finish_reason=${data.choices?.[0]?.finish_reason ?? 'none'})`, true);
      }
      if (data.usage) res.usage = { in: data.usage.prompt_tokens ?? 0, out: data.usage.completion_tokens ?? 0 };
      return res;
    },
  };
}
