import type { ExtendedBill } from '../schema/index.js';
import { computeFacts, type Fact, type FactKey } from '../facts/index.js';
import type { LlmRequest } from '../llm/types.js';
import { getPrompt } from '../prompts/index.js';
import { parseJsonObject } from '../extract/extract.js';
import { ANSWER_FALLBACK, billContext, type AnswerDeps } from './common.js';
import { guardAnswer } from './guard.js';
import { ungroundedNumbers } from './grounding.js';
import { routeQuestion } from './router.js';

export interface StandardQuestion { question_id: string; question: string }

type ParseResult = { ok: true; answers: Record<string, unknown> } | { ok: false; error: string };

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Parse the batch reply into answers keyed by question_id. Tolerates one wrapping object ({"answers": {...}})
 * and key case ("q1"). Fails when no requested id is present, so the caller retries.
 */
function parse(text: string, ids: string[]): ParseResult {
  let v: unknown;
  try {
    v = parseJsonObject(text);
  } catch (e) {
    return { ok: false, error: `Response was not valid JSON (${e instanceof Error ? e.message : 'parse error'}).` };
  }
  if (!isRec(v)) return { ok: false, error: 'Response must be one JSON object.' };
  const lower = (o: Rec): Rec => Object.fromEntries(Object.entries(o).map(([k, x]) => [k.trim().toLowerCase(), x]));
  const hasAny = (o: Rec) => ids.some((id) => id.toLowerCase() in o);
  let answers = lower(v);
  if (!hasAny(answers)) {
    const nested = Object.values(v).filter(isRec);
    if (nested.length === 1) answers = lower(nested[0]!);
  }
  if (!hasAny(answers)) return { ok: false, error: `Response has none of the question ids (${ids.join(', ')}) as keys.` };
  return { ok: true, answers };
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

  const ids = qs.map((q) => q.question_id);
  const first = await deps.llm.generate(base);
  let parsed = parse(first.text, ids);
  if (!parsed.ok) {
    const retry = await deps.llm.generate({
      ...base,
      history: [{ role: 'user', parts: base.parts }, { role: 'assistant', text: first.text }],
      parts: [{ text: `Your previous reply could not be used: ${parsed.error} Return only one JSON object mapping each question_id to its answer string.` }],
    });
    parsed = parse(retry.text, ids);
  }
  const answers = parsed.ok ? parsed.answers : {};
  const out: Record<string, string> = {};
  for (const q of qs) {
    const a = answers[q.question_id.toLowerCase()];
    out[q.question_id] = typeof a === 'string' && a.trim() ? guardAnswer(a.trim()) : ANSWER_FALLBACK;
  }

  const bad: Record<string, number[]> = {};
  for (const q of qs) {
    if (out[q.question_id] === ANSWER_FALLBACK) continue;
    const u = ungroundedNumbers(out[q.question_id]!, b, all);
    if (u.length) bad[q.question_id] = u;
  }
  const badIds = Object.keys(bad);
  if (!badIds.length) return out;

  const lines = badIds.map((id) => `${id}: ${bad[id]!.join(', ')}`).join('\n');
  const fixText = JSON.stringify({
    ...billContext(b), facts,
    questions: qs.filter((q) => badIds.includes(q.question_id)).map(({ question_id, question }) => ({ question_id, question })),
    ungrounded_numbers: bad,
  });
  try {
    const fix = await deps.llm.generate({
      ...base,
      parts: [{ text: `${fixText}\n\nThese answers contain numbers that are not in the bill or facts:\n${lines}\nUse only numbers present in the facts or bill; copy them exactly. Return one JSON object mapping each of these question_ids to its corrected answer string.` }],
    });
    const p = parse(fix.text, badIds);
    if (p.ok) {
      for (const id of badIds) {
        const a = p.answers[id.toLowerCase()];
        if (typeof a !== 'string' || !a.trim()) continue;
        const g = guardAnswer(a.trim());
        if (!ungroundedNumbers(g, b, all).length) out[id] = g;
      }
    }
  } catch {
    // keep the original answers
  }
  return out;
}
