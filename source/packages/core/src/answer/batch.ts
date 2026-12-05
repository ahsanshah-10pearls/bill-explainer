import type { ExtendedBill } from '../schema/index.js';
import { computeFacts, type Fact, type FactKey } from '../facts/index.js';
import type { LlmRequest } from '../llm/types.js';
import { getPrompt } from '../prompts/index.js';
import { parseJsonObject } from '../extract/extract.js';
import { ANSWER_FALLBACK, billContext, type AnswerDeps } from './common.js';
import { guardAnswer } from './guard.js';
import { routeQuestion } from './router.js';

export interface StandardQuestion { question_id: string; question: string }

type ParseResult = { ok: true; answers: Record<string, unknown> } | { ok: false; error: string };

function parse(text: string): ParseResult {
  try {
    const v = parseJsonObject(text);
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, error: 'Response must be one JSON object.' };
    return { ok: true, answers: v as Record<string, unknown> };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'parse error' };
  }
}

/** Answer a list of standard questions about one bill in one JSON call (plus one retry if the JSON is invalid). */
export async function answerStandard(b: ExtendedBill, qs: StandardQuestion[], deps: AnswerDeps): Promise<Record<string, string>> {
  const prompt = getPrompt('answer', deps.promptVersion);
  const all = computeFacts(b);
  const facts: Partial<Record<FactKey, Fact>> = {};
  for (const q of qs) {
    const key = (q.question_id in all ? q.question_id : routeQuestion(q.question)) as FactKey | null;
    if (key) facts[key] = all[key];
  }
  const text = JSON.stringify({ ...billContext(b), facts, questions: qs.map(({ question_id, question }) => ({ question_id, question })) });
  const base: LlmRequest = { system: prompt.text, parts: [{ text }], json: true, promptVersion: prompt.version };

  const first = await deps.llm.generate(base);
  let parsed = parse(first.text);
  if (!parsed.ok) {
    const retry = await deps.llm.generate({
      ...base,
      history: [{ role: 'user', parts: base.parts }, { role: 'assistant', text: first.text }],
      parts: [{ text: `Your reply was not valid JSON (${parsed.error}). Return only one JSON object mapping each question_id to its answer string.` }],
    });
    parsed = parse(retry.text);
  }
  const answers = parsed.ok ? parsed.answers : {};
  const out: Record<string, string> = {};
  for (const q of qs) {
    const a = answers[q.question_id];
    out[q.question_id] = typeof a === 'string' && a.trim() ? guardAnswer(a.trim()) : ANSWER_FALLBACK;
  }
  return out;
}
