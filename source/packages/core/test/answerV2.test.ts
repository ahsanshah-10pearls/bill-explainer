import { describe, expect, it } from 'vitest';
import {
  answerFreeform, answerStandard, computeFacts, getPrompt, ungroundedMonths,
  type LlmRequest, type LlmResponse, type Provider,
} from '../src/index.js';
import { mk, row } from './fixtures/synthetic.js';

const bill = mk({
  bill_month: '2026-07', units_consumed: 300, due_date: '2026-08-21', issue_date: '2026-08-05', reading_date: '2026-07-30',
  history: [row('2026-05', { units: 255 }), row('2026-06', { units: 300 }), row('2026-07', { units: 298 })],
});
const facts = computeFacts(bill);
const m = (s: string) => ungroundedMonths(s, bill, facts);

function fakeLlm(responses: Omit<LlmResponse, 'model'>[]): Provider & { calls: LlmRequest[] } {
  const calls: LlmRequest[] = [];
  let i = 0;
  return { name: 'fake', model: 'f', calls, async generate(req) { calls.push(structuredClone(req)); return { ...responses[Math.min(i++, responses.length - 1)]!, model: 'f' }; } };
}
const text = (r: LlmRequest) => r.parts.map((p) => ('text' in p ? p.text : '')).join('\n');

describe('answer.v2 prompt', () => {
  const p = getPrompt('answer');
  it('is the latest answer prompt', () => expect(p.version).toBe('answer.v2'));
  it('drops the month-specific example and forbids inferring years', () => {
    expect(p.text).not.toContain('July 2025 (239)');
    expect(p.text).toContain('Use the month labels from the facts exactly; never infer a year');
  });
  it('requires the word estimate and the method', () => {
    expect(p.text).toContain("For any fact with isEstimate true, the answer MUST contain the word 'estimate' and state the method from fact.method in plain words");
  });
  it('tells the model to follow the trend directions', () => expect(p.text).toMatch(/StepDirections/));
  it('keeps answer.v1 unchanged and loadable', () => expect(getPrompt('answer', 'v1').text).toContain('July 2025 (239)'));
});

describe('ungroundedMonths', () => {
  it('flags a month/year not on the bill', () => expect(m('July 2025, 298 units')).toEqual(['July 2025']));
  it('accepts history months, full and short', () => expect(m('July 2026 and Jun 2026 and Sept 2026')).toEqual(['Sept 2026']));
  it('accepts due, issue and reading date months', () => expect(m('Pay by 21 August 2026')).toEqual([]));
  it('accepts months from the facts (forecast month)', () => expect(m('In August 2026 expect about 284 units')).toEqual([]));
  it('ignores bare years and month names without a year', () => expect(m('In 2024 and in July')).toEqual([]));
  it('accepts extra months passed by the caller', () => expect(ungroundedMonths('March 2020', bill, facts, ['2020-03'])).toEqual([]));
});

describe('answerStandard month grounding', () => {
  const qs = [{ question_id: 'Q2', question: 'highest month?' }];
  it('retries once listing the bad month phrases and accepts a grounded fix', async () => {
    const llm = fakeLlm([{ text: JSON.stringify({ Q2: 'July 2025 had 300 units.' }) }, { text: JSON.stringify({ Q2: 'June 2026 had 300 units.' }) }]);
    const out = await answerStandard(bill, qs, { llm });
    expect(llm.calls).toHaveLength(2);
    expect(text(llm.calls[1]!)).toContain('July 2025');
    expect(text(llm.calls[1]!)).toMatch(/month/i);
    expect(out.Q2).toBe('June 2026 had 300 units.');
  });
  it('rejects a fix that still has a wrong month', async () => {
    const llm = fakeLlm([{ text: JSON.stringify({ Q2: 'July 2025 had 300 units.' }) }, { text: JSON.stringify({ Q2: 'July 2024 had 300 units.' }) }]);
    const out = await answerStandard(bill, qs, { llm });
    expect(out.Q2).toBe('July 2025 had 300 units.');
  });
});

describe('estimate labelling (final review #4)', () => {
  const method = facts.Q10.method;
  it('answerStandard appends the method when an estimate answer lacks "estimate"', async () => {
    const llm = fakeLlm([{ text: JSON.stringify({ Q10: 'About 284 units next month.', Q2: 'June 2026 had 300 units.' }) }]);
    const out = await answerStandard(bill, [{ question_id: 'Q10', question: 'next month?' }, { question_id: 'Q2', question: 'highest?' }], { llm });
    expect(llm.calls).toHaveLength(1);
    expect(out.Q10).toBe(`About 284 units next month. (Estimate: ${method}.)`);
    expect(out.Q2).toBe('June 2026 had 300 units.');
  });
  it('answerStandard leaves an answer that already says estimate', async () => {
    const llm = fakeLlm([{ text: JSON.stringify({ Q10: 'An estimated 284 units.' }) }]);
    const out = await answerStandard(bill, [{ question_id: 'Q10', question: 'next month?' }], { llm });
    expect(out.Q10).toBe('An estimated 284 units.');
  });
  it('answerFreeform appends the method for a routed estimate fact', async () => {
    const llm = fakeLlm([{ text: 'About 284 units.' }]);
    const out = await answerFreeform(bill, 'Predict my units for next month', [], { llm });
    expect(out).toBe(`About 284 units. (Estimate: ${method}.)`);
  });
  it('answerFreeform retries a wrong month', async () => {
    const llm = fakeLlm([{ text: 'July 2025 had 300 units.' }, { text: 'June 2026 had 300 units.' }]);
    const out = await answerFreeform(bill, 'which month was highest?', [], { llm });
    expect(llm.calls).toHaveLength(2);
    expect(text(llm.calls[1]!)).toContain('July 2025');
    expect(out).toBe('June 2026 had 300 units.');
  });
});
