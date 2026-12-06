import { guardAnswer } from '../answer/guard.js';
import { parseJsonObject } from '../extract/extract.js';
import type { LlmRequest, Provider } from '../llm/types.js';
import { getPrompt } from '../prompts/index.js';
import type { ExtendedBill } from '../schema/index.js';

export type ExplainLang = 'en' | 'ur';

/** One LLM call (no tools) that explains each printed charge and tax; keys are "charge:<i>" / "tax:<i>". */
export async function explainLineItems(
  b: ExtendedBill, lang: ExplainLang, deps: { llm: Provider; promptVersion?: string },
): Promise<Record<string, string>> {
  const items = [
    ...b.charges.map((c, i) => ({ key: `charge:${i}`, kind: 'charge', type: c.type, amount: c.amount })),
    ...b.taxes.map((t, i) => ({ key: `tax:${i}`, kind: 'tax', type: t.type, amount: t.amount })),
  ];
  if (!items.length) return {};
  const prompt = getPrompt('explain', deps.promptVersion);
  const req: LlmRequest = {
    system: prompt.text, parts: [{ text: JSON.stringify({ provider: b.provider, lang, items }) }],
    json: true, promptVersion: prompt.version,
  };
  const res = await deps.llm.generate(req);
  const v = parseJsonObject(res.text);
  const out: Record<string, string> = {};
  if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
    const rec = v as Record<string, unknown>;
    for (const it of items) {
      const e = rec[it.key];
      if (typeof e === 'string' && e.trim()) out[it.key] = guardAnswer(e.trim());
    }
  }
  return out;
}
