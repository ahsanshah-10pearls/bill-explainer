import { describe, expect, it } from 'vitest';
import { answerFreeform, answerStandard, computeFacts, ungroundedNumbers, codeTokens, type LlmRequest, type LlmResponse, type Provider } from '../src/index.js';
import { mk, row } from './fixtures/synthetic.js';

const bill = mk({
  bill_month: '2025-07', units_consumed: 300, total_charges: 3430.24, current_bill: 3999,
  history: [row('2025-05', { units: 255 }), row('2025-06', { units: 300 }), row('2025-07', { units: 300 })],
  extras: {
    net_metering: { detected: false, evidence: [] }, fpa_reference_month: null,
    late_surcharges: [{ label: 'LPS', amount: 1973 }] as never, meter_rows: [], printed_split: { energy_pct: 83.4, taxes_pct: 16.61 }, notes: [],
  },
});
const facts = computeFacts(bill);
const u = (s: string) => ungroundedNumbers(s, bill, facts);

describe('ungroundedNumbers', () => {
  it('accepts printed amounts with PKR and commas', () => expect(u('Your total is PKR 3,430.24.')).toEqual([]));
  it('flags a mangled number', () => expect(u('The late surcharge is PKR 197.00.')).toEqual([197]));
  it('accepts a late surcharge copied exactly', () => expect(u('Late surcharge: PKR 1,973.')).toEqual([]));
  it('accepts month names with years and days', () => expect(u('Due 12 July 2025, bill for July 2025')).toEqual([]));
  it('accepts 1-decimal rounding of a printed percentage', () => expect(u('Taxes are 16.6% of the bill')).toEqual([]));
  it('flags a different percentage', () => expect(u('Taxes are 17.9%')).toEqual([17.9]));
  it('ignores question ids', () => expect(u('Answer for Q12.')).toEqual([]));
  it('accepts small counts', () => expect(u('over the last 3 months')).toEqual([]));
  it('flags large invented numbers', () => expect(u('about 11,523 units')).toEqual([11523]));
});

const withNeg = mk({ history: [row('2026-03', { units: 100 }), row('2026-04', { units: 55 })], units_consumed: 55 });
describe('negative facts', () => {
  it('uses absolute values', () => {
    const f = computeFacts(withNeg);
    const found = JSON.stringify(f).match(/-45/);
    expect(found).not.toBeNull();
    expect(ungroundedNumbers('a decrease of 45 units', withNeg, f)).toEqual([]);
  });
});

function fakeLlm(responses: Omit<LlmResponse, 'model'>[]): Provider & { calls: LlmRequest[] } {
  const calls: LlmRequest[] = [];
  let i = 0;
  return { name: 'fake', model: 'f', calls, async generate(req) { calls.push(structuredClone(req)); return { ...responses[Math.min(i++, responses.length - 1)]!, model: 'f' }; } };
}
const qs = [{ question_id: 'Q4', question: 'late surcharge?' }, { question_id: 'Q2', question: 'highest month?' }];
const text = (r: LlmRequest) => r.parts.map((p) => ('text' in p ? p.text : '')).join('\n');

describe('answerStandard grounding retry', () => {
  it('re-asks only the ungrounded ids and accepts a grounded fix', async () => {
    const llm = fakeLlm([
      { text: JSON.stringify({ Q4: 'PKR 197.00 surcharge', Q2: 'June 2025 had 300 units.' }) },
      { text: JSON.stringify({ Q4: 'PKR 1,973 surcharge' }) },
    ]);
    const out = await answerStandard(bill, qs, { llm });
    expect(llm.calls).toHaveLength(2);
    expect(llm.calls[1]!.json).toBe(true);
    expect(llm.calls[1]!.system).toBe(llm.calls[0]!.system);
    expect(text(llm.calls[1]!)).toContain('Use only numbers present in the facts or bill; copy them exactly');
    expect(text(llm.calls[1]!)).toContain('197');
    expect(out).toEqual({ Q4: 'PKR 1,973 surcharge', Q2: 'June 2025 had 300 units.' });
  });
  it('keeps the original when the correction is still ungrounded', async () => {
    const llm = fakeLlm([{ text: JSON.stringify({ Q4: 'PKR 197.00 surcharge', Q2: 'ok' }) }, { text: JSON.stringify({ Q4: 'PKR 198 surcharge' }) }]);
    const out = await answerStandard(bill, qs, { llm });
    expect(llm.calls).toHaveLength(2);
    expect(out.Q4).toBe('PKR 197.00 surcharge');
  });
  it('makes no extra call when everything is grounded', async () => {
    const llm = fakeLlm([{ text: JSON.stringify({ Q4: 'PKR 1,973', Q2: 'ok' }) }]);
    await answerStandard(bill, qs, { llm });
    expect(llm.calls).toHaveLength(1);
  });
});

describe('answerFreeform grounding', () => {
  it('asks once more and uses a grounded correction', async () => {
    const llm = fakeLlm([{ text: 'Surcharge is PKR 197.' }, { text: 'Surcharge is PKR 1,973.' }]);
    const out = await answerFreeform(bill, 'what is the surcharge?', [], { llm });
    expect(out).toBe('Surcharge is PKR 1,973.');
    expect(llm.calls).toHaveLength(2);
  });
  it('keeps bill context and the question in the fix call history', async () => {
    const llm = fakeLlm([{ text: 'Surcharge is PKR 197.' }, { text: 'Surcharge is PKR 1,973.' }]);
    await answerFreeform(bill, 'what is the surcharge?', [], { llm });
    const fix = llm.calls[1]!;
    expect(fix.tools).toBeUndefined();
    const h = fix.history!;
    expect(h[0]!.role).toBe('user');
    const t = JSON.stringify(h[0]);
    expect(t).toContain('what is the surcharge?');
    expect(t).toContain('1973');
    expect(h[h.length - 1]).toEqual({ role: 'assistant', text: 'Surcharge is PKR 197.' });
  });
  it('with tool turns the history alternates correctly before the correction', async () => {
    const llm = fakeLlm([
      { text: '', toolCalls: [{ id: 'c1', name: 'calculate', args: { expression: '1+1' } }] },
      { text: 'Surcharge is PKR 197.' },
      { text: 'Surcharge is PKR 1,973.' },
    ]);
    const out = await answerFreeform(bill, 'what is the surcharge?', [], { llm });
    expect(out).toBe('Surcharge is PKR 1,973.');
    const h = llm.calls[2]!.history!;
    expect(h.map((x) => x.role)).toEqual(['user', 'assistant', 'tool', 'assistant']);
    expect(llm.calls[2]!.tools?.map((t) => t.name)).toEqual(['calculate']);
  });
});

describe('codeTokens', () => {
  it('flags internal field names but not ordinary text', () => {
    expect(codeTokens('as indicated by extras.net_metering and current_bill')).toEqual(['extras.net_metering', 'current_bill']);
    expect(codeTokens('Rs. 1,234 paid, i.e. on time; e.g. tariff A-1a(01), 3.5 kWh. Next.')).toEqual([]);
  });
});
