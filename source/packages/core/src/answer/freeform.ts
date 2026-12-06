import type { ExtendedBill } from '../schema/index.js';
import { computeFacts } from '../facts/index.js';
import type { LlmRequest, ToolDef, ToolResult, Turn } from '../llm/types.js';
import { getPrompt } from '../prompts/index.js';
import { ANSWER_FALLBACK, billContext, type AnswerDeps } from './common.js';
import { calculate } from './calculate.js';
import { guardAnswer } from './guard.js';
import { numbersIn, ungroundedNumbers } from './grounding.js';
import { routeQuestion } from './router.js';

export const MAX_TOOL_ROUNDS = 4;

export const CALCULATE_TOOL: ToolDef = {
  name: 'calculate',
  description: 'Evaluate an arithmetic expression. Allowed: numbers, + - * / ( ) %, round(x, n), min, max, abs. Returns the number.',
  parameters: {
    type: 'object',
    properties: { expression: { type: 'string', description: 'For example: round((2780.55 + 2782.51) / 2, 2)' } },
    required: ['expression'],
  },
};

function runTool(name: string, args: unknown): unknown {
  try {
    if (name !== 'calculate') throw new Error(`Unknown tool: ${name}`);
    const expr = (args as { expression?: unknown } | null)?.expression;
    if (typeof expr !== 'string') throw new Error('expression must be a string');
    return calculate(expr);
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Answer one free-form question, with a calculate tool (at most MAX_TOOL_ROUNDS rounds) and prior Q&A as context. */
export async function answerFreeform(
  b: ExtendedBill, question: string, history: { q: string; a: string }[], deps: AnswerDeps,
): Promise<string> {
  const prompt = getPrompt('answer', deps.promptVersion);
  const facts = computeFacts(b);
  const routed = routeQuestion(question);
  const ctx = { ...billContext(b), routed_fact: routed ? { id: routed, ...facts[routed] } : null, facts };
  const userParts = [{ text: `${JSON.stringify(ctx)}\n\nQuestion: ${question}` }];
  const prior: Turn[] = history.flatMap((h): Turn[] => [
    { role: 'user', parts: [{ text: h.q }] },
    { role: 'assistant', text: h.a },
  ]);

  const turns: Turn[] = [];
  const req = (final = false): LlmRequest => ({
    system: prompt.text,
    promptVersion: prompt.version,
    history: turns.length ? [...prior, { role: 'user', parts: userParts }, ...turns] : prior,
    parts: turns.length
      ? [{ text: final ? 'Answer the question now in plain text, without tools.' : 'Use the tool results to answer the question.' }]
      : userParts,
    ...(final ? {} : { tools: [CALCULATE_TOOL] }),
  });

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const res = await deps.llm.generate(req(round === MAX_TOOL_ROUNDS));
    const calls = res.toolCalls ?? [];
    if (!calls.length || round === MAX_TOOL_ROUNDS) {
      if (!res.text.trim()) return ANSWER_FALLBACK;
      const answer = guardAnswer(res.text.trim());
      const extra = [...numbersIn(question), ...history.flatMap((h) => numbersIn(`${h.q} ${h.a}`)), ...numbersIn(JSON.stringify(turns.filter((t) => t.role === 'tool')))];
      const bad = ungroundedNumbers(answer, b, facts, extra);
      if (!bad.length) return answer;
      try {
        const fix = await deps.llm.generate({
          system: prompt.text,
          promptVersion: prompt.version,
          ...(turns.length ? { tools: [CALCULATE_TOOL] } : {}),
          history: [...prior, { role: 'user', parts: userParts }, ...turns, { role: 'assistant', text: res.text }],
          parts: [{ text: `Your answer contains numbers that are not in the facts or bill: ${bad.join(', ')}. Use only numbers present in the facts or bill; copy them exactly. Write the corrected answer in plain text.` }],
        });
        const g = fix.text.trim() ? guardAnswer(fix.text.trim()) : '';
        if (g && !ungroundedNumbers(g, b, facts, extra).length) return g;
      } catch {
        // keep the original answer
      }
      return answer;
    }
    turns.push({ role: 'assistant', text: res.text, toolCalls: calls });
    const results: ToolResult[] = calls.map((c) => ({ id: c.id, name: c.name, result: runTool(c.name, c.args) }));
    turns.push({ role: 'tool', results });
  }
  return ANSWER_FALLBACK;
}
