import { describe, expect, it } from 'vitest';
import {
  answerFreeform, answerStandard, calculate, computeFacts, getPrompt, guardAnswer, routeQuestion,
  ANSWER_FALLBACK, type LlmRequest, type LlmResponse, type Provider,
} from '../src/index.js';
import { ke0008 } from './fixtures/ke0008.js';

function fakeLlm(responses: (Omit<LlmResponse, 'model'> | Error)[]): Provider & { calls: LlmRequest[] } {
  const calls: LlmRequest[] = [];
  let i = 0;
  return {
    name: 'fake', model: 'fake-1', calls,
    async generate(req): Promise<LlmResponse> {
      calls.push(structuredClone(req));
      const r = responses[Math.min(i++, responses.length - 1)]!;
      if (r instanceof Error) throw r;
      return { ...r, model: 'fake-1' };
    },
  };
}

const STANDARD: [string, string][] = [
  ['Q1', 'Is this a net-metered (solar) connection or a standard connection? How did you tell?'],
  ['Q2', 'Which month in the last 12 months had the highest units consumed?'],
  ['Q3', 'How much fuel adjustment am I being charged (shown as FPA or FCA on the bill), and for which month?'],
  ['Q4', "If I don't pay on time, what late payment surcharges will be added?"],
  ['Q5', 'Am I consuming more units than in the same month last year?'],
  ['Q6', 'What are my average monthly units consumed, and how does this month compare?'],
  ['Q7', 'How many more units do I consume in summer (June-August) than in winter (December-February)?'],
  ['Q8', 'Looking at the payments for the 12 months shown on the bill, have I been paying every bill?'],
  ['Q9', 'Have my units consumed gone up or down over the last 3 months?'],
  ['Q10', 'Based on the 12 months trend, how many units should I expect to consume next month?'],
  ['Q11', 'If I wanted to spread my electricity cost evenly across the year, how much should I set aside each month?'],
  ['Q12', 'If I consume the same units as last month, what would my bill be roughly?'],
];
const qs = STANDARD.map(([question_id, question]) => ({ question_id, question }));
const allAnswers = Object.fromEntries(STANDARD.map(([id]) => [id, `Answer for ${id}.`]));
const userText = (r: LlmRequest) => r.parts.map((p) => ('text' in p ? p.text : '')).join('\n');

describe('answer prompt', () => {
  it('has the spec §6.1 rules and the formatting rules', () => {
    const p = getPrompt('answer');
    expect(p.version).toBe('answer.v2');
    expect(p.text).toContain("If the bill doesn't show a value you need, say so instead of guessing.");
    expect(p.text).toContain('Say a value is an estimate and explain how you calculated it.');
    expect(p.text).toContain('PKR 3,430.24');
  });
});

describe('answerStandard', () => {
  it('makes exactly 1 json call for 12 questions with the facts in the prompt', async () => {
    const llm = fakeLlm([{ text: JSON.stringify(allAnswers) }]);
    const out = await answerStandard(ke0008, qs, { llm });
    expect(llm.calls).toHaveLength(1);
    const req = llm.calls[0]!;
    expect(req.json).toBe(true);
    expect(req.tools).toBeUndefined();
    expect(req.promptVersion).toBe('answer.v2');
    const sent = JSON.parse(userText(req));
    expect(sent.facts).toEqual(JSON.parse(JSON.stringify(computeFacts(ke0008))));
    expect(sent.questions).toEqual(qs);
    expect(sent.bill.total_taxes).toBe(569.62);
    const facts = computeFacts(ke0008);
    const estimate = (id: 'Q10' | 'Q11' | 'Q12') => `Answer for ${id}. (Estimate: ${facts[id].method}.)`;
    expect(out).toEqual({ ...allAnswers, Q10: estimate('Q10'), Q11: estimate('Q11'), Q12: estimate('Q12') });
  });

  it('only sends the facts for the requested questions', async () => {
    const llm = fakeLlm([{ text: '{"Q3":"x"}' }]);
    await answerStandard(ke0008, [qs[2]!], { llm });
    expect(Object.keys(JSON.parse(userText(llm.calls[0]!)).facts)).toEqual(['Q3']);
  });

  it('gives the fallback text to a missing or empty answer', async () => {
    const partial = { ...allAnswers, Q2: '  ' } as Record<string, string>;
    delete partial.Q7;
    const out = await answerStandard(ke0008, qs, { llm: fakeLlm([{ text: JSON.stringify(partial) }]) });
    expect(out.Q7).toBe("I couldn't produce an answer for this question from the bill.");
    expect(out.Q7).toBe(ANSWER_FALLBACK);
    expect(out.Q2).toBe(ANSWER_FALLBACK);
    expect(out.Q1).toBe('Answer for Q1.');
  });

  it('retries once with the parse error, then answers', async () => {
    const llm = fakeLlm([{ text: 'Sure! Here you go: not json' }, { text: JSON.stringify(allAnswers) }]);
    const out = await answerStandard(ke0008, qs, { llm });
    expect(llm.calls).toHaveLength(2);
    expect(userText(llm.calls[1]!)).toMatch(/not valid JSON/);
    expect(llm.calls[1]!.history?.[1]).toEqual({ role: 'assistant', text: 'Sure! Here you go: not json' });
    expect(out.Q12).toBe(`Answer for Q12. (Estimate: ${computeFacts(ke0008).Q12.method}.)`);
  });

  it('falls back for every question when the retry is not JSON either', async () => {
    const out = await answerStandard(ke0008, qs, { llm: fakeLlm([{ text: 'nope' }, { text: 'still nope' }]) });
    expect(Object.values(out)).toEqual(Array(12).fill(ANSWER_FALLBACK));
  });

  it('unwraps a single wrapping object and matches ids case-insensitively', async () => {
    const llm = fakeLlm([{ text: JSON.stringify({ answers: { q1: 'One.', Q2: 'Two.' } }) }]);
    const out = await answerStandard(ke0008, qs.slice(0, 3), { llm });
    expect(llm.calls).toHaveLength(1);
    expect(out).toEqual({ Q1: 'One.', Q2: 'Two.', Q3: ANSWER_FALLBACK });
  });

  it('retries when the JSON has none of the requested ids', async () => {
    const llm = fakeLlm([{ text: '{"result": "ok", "note": "x"}' }, { text: '{"Q1": "One."}' }]);
    const out = await answerStandard(ke0008, [qs[0]!], { llm });
    expect(llm.calls).toHaveLength(2);
    expect(userText(llm.calls[1]!)).toMatch(/none of the question ids/);
    expect(out.Q1).toBe('One.');
  });

  it('guards every answer', async () => {
    const out = await answerStandard(ke0008, [qs[0]!], { llm: fakeLlm([{ text: '{"Q1":"Your account 0400012345678 is standard."}' }]) });
    expect(out.Q1).toBe('Your account [redacted] is standard.');
  });
});

describe('calculate', () => {
  it('adds amounts without float noise', () => {
    expect(calculate('2577.31+2782.51')).toBe(5359.82);
  });
  it('supports round, min, max, abs and parentheses', () => {
    expect(calculate('round((2780.55 + 2782.51 + 2577.31) / 3, 2)')).toBe(2713.46);
    expect(calculate('max(239, 203) - min(88, 96)')).toBe(151);
    expect(calculate('abs(-0.53)')).toBe(0.53);
  });
  it('documents % behaviour: postfix percent and binary modulo', () => {
    expect(calculate('50%')).toBe(0.5);
    expect(calculate('10 % 3')).toBe(1);
    expect(calculate('569.62 / 3430.24 * 100')).toBe(16.6058351602);
  });
  it.each([
    'process.exit()', 'import({}, {})', 'createUnit("foo")', 'evaluate("1+1")', 'parse("1")',
    'x = 5', 'pi', '1e3', '2^10', '"abc"', '[1,2]', 'f(x) = x', '1;2', '1\n2', 'sqrt(4)', '',
  ])('rejects %j', (e) => {
    expect(() => calculate(e)).toThrow();
  });
  it.each(['2(3)', '2 (3)', '(1+2)(3)', '1.5(2)'])('rejects implicit multiplication %j', (e) => {
    expect(() => calculate(e)).toThrow(/Implicit multiplication/);
  });
  it('allows function calls and explicit multiplication before (', () => {
    expect(calculate('2 * (3 + 1) + round(1.234, 1)')).toBe(9.2);
  });
  it('caps the expression length at 500 characters', () => {
    const ok = Array(250).fill('1').join('+'); // 499 chars
    expect(calculate(ok)).toBe(250);
    expect(() => calculate(ok + '+1')).toThrow(/longer than 500/);
  });
  it('rejects non-finite results', () => {
    expect(() => calculate('1/0')).toThrow();
  });
});

describe('guardAnswer', () => {
  it('redacts a CNIC', () => {
    expect(guardAnswer('CNIC 35202-1234567-1')).toBe('CNIC [redacted]');
  });
  it('redacts runs of 10 or more digits', () => {
    expect(guardAnswer('Ref 01234567890123 and 1234567890.')).toBe('Ref [redacted] and [redacted].');
  });
  it('keeps long decimals from calculate intact', () => {
    expect(guardAnswer('about 16.6058351602% of the bill')).toBe('about 16.6058351602% of the bill');
    expect(guardAnswer('a third is 0.333333333333')).toBe('a third is 0.333333333333');
    expect(guardAnswer('meter 1234567890123 read')).toBe('meter [redacted] read');
  });
  it('leaves amounts, dates and short numbers alone', () => {
    const s = 'Pay PKR 3,430.24 by 2026-04-21; 151 units; PKR 32,561.48 a year; 123456789.';
    expect(guardAnswer(s)).toBe(s);
  });
});

describe('routeQuestion', () => {
  it('routes the fuel adjustment example', () => {
    expect(routeQuestion('how much fuel adjustment')).toBe('Q3');
  });
  it.each(STANDARD)('routes the standard wording of %s', (id, q) => {
    expect(routeQuestion(q)).toBe(id);
  });
  it.each([
    ['Do I have solar panels?', 'Q1'],
    ['Which was my peak month?', 'Q2'],
    ['What is the FCA on this bill?', 'Q3'],
    ['What happens if I pay after the due date?', 'Q4'],
    ['Compared to last year, is my usage higher?', 'Q5'],
    ['What is my average usage?', 'Q6'],
    ['Do I use more electricity in summer?', 'Q7'],
    ['Did I miss any payments?', 'Q8'],
    ['Is my usage trending up recently?', 'Q9'],
    ['Predict my units for next month', 'Q10'],
    ['How much should I budget monthly?', 'Q11'],
    ['What would my bill be if I used the same as last month?', 'Q12'],
  ])('routes the paraphrase %j', (q, id) => {
    expect(routeQuestion(q)).toBe(id);
  });
  it('returns null when unsure', () => {
    expect(routeQuestion('How much of my bill is taxes?')).toBeNull();
    expect(routeQuestion('hello')).toBeNull();
  });
});

describe('answerFreeform', () => {
  it('executes a calculate tool call and feeds the result back', async () => {
    const llm = fakeLlm([
      { text: '', toolCalls: [{ id: 'c1', name: 'calculate', args: { expression: '569.62 / 3430.24 * 100' }, thoughtSignature: 'S' }] },
      { text: 'Taxes are PKR 569.62, about 16.6% of your bill.' },
    ]);
    const a = await answerFreeform(ke0008, 'How much of my bill is taxes?', [], { llm });
    expect(a).toBe('Taxes are PKR 569.62, about 16.6% of your bill.');
    expect(llm.calls).toHaveLength(2);
    const first = llm.calls[0]!;
    expect(first.json).toBeFalsy();
    expect(first.tools?.map((t) => t.name)).toEqual(['calculate']);
    const h = llm.calls[1]!.history!;
    expect(h.at(-2)).toEqual({
      role: 'assistant', text: '',
      toolCalls: [{ id: 'c1', name: 'calculate', args: { expression: '569.62 / 3430.24 * 100' }, thoughtSignature: 'S' }],
    });
    expect(h.at(-1)).toEqual({ role: 'tool', results: [{ id: 'c1', name: 'calculate', result: 16.6058351602 }] });
  });

  it('returns tool errors as {error} and unknown tools as errors', async () => {
    const llm = fakeLlm([
      { text: '', toolCalls: [
        { id: 'a', name: 'calculate', args: { expression: 'process.exit()' } },
        { id: 'b', name: 'search', args: {} },
      ] },
      { text: 'ok' },
    ]);
    await answerFreeform(ke0008, 'q', [], { llm });
    const res = (llm.calls[1]!.history!.at(-1) as { results: { id: string; result: unknown }[] }).results;
    expect(res.map((r) => r.id)).toEqual(['a', 'b']);
    for (const r of res) expect(r.result).toEqual({ error: expect.any(String) });
  });

  it('includes the routed fact, all facts and prior Q&A turns', async () => {
    const llm = fakeLlm([{ text: 'FPA is PKR 125.27.' }]);
    await answerFreeform(ke0008, 'How much fuel adjustment?', [{ q: 'Is this solar?', a: 'No, it is standard.' }], { llm });
    const req = llm.calls[0]!;
    expect(req.history?.slice(-2)).toEqual([
      { role: 'user', parts: [{ text: 'Is this solar?' }] },
      { role: 'assistant', text: 'No, it is standard.' },
    ]);
    const t = userText(req);
    const ctx = JSON.parse(t.slice(0, t.indexOf('\n\nQuestion:')));
    expect(ctx.routed_fact.id).toBe('Q3');
    expect(ctx.routed_fact.values.amount).toBe(125.27);
    expect(Object.keys(ctx.facts)).toHaveLength(12);
    expect(t).toContain('Question: How much fuel adjustment?');
  });

  it('stops after 4 tool rounds with a final call without tools', async () => {
    const loop = { text: '', toolCalls: [{ id: 'x', name: 'calculate', args: { expression: '1+1' } }] };
    const llm = fakeLlm([loop, loop, loop, loop, { text: 'Final.' }]);
    expect(await answerFreeform(ke0008, 'q', [], { llm })).toBe('Final.');
    expect(llm.calls).toHaveLength(5);
    expect(llm.calls[4]!.tools).toBeUndefined();
  });

  it('falls back when the model returns neither text nor tool calls, and guards the answer', async () => {
    expect(await answerFreeform(ke0008, 'q', [], { llm: fakeLlm([{ text: '' }]) })).toBe(ANSWER_FALLBACK);
    expect(await answerFreeform(ke0008, 'q', [], { llm: fakeLlm([{ text: 'CNIC 35202-1234567-1' }]) })).toBe('CNIC [redacted]');
  });
});
