import { describe, expect, it } from 'vitest';
import { explainLineItems, getPrompt, generateRows, STANDARD_QUESTIONS, nullLevel1, UNREADABLE_ANSWER, FAILED_ANSWER, type ExtendedBill, type ImagePrep, type LlmRequest, type Provider } from '../src/index.js';

const bill: ExtendedBill = {
  ...nullLevel1('KE'),
  charges: [{ type: 'energy', amount: 1000 }, { type: 'fpa', amount: 50 }, { type: 'energy', amount: 20 }],
  taxes: [{ type: 'gst', amount: 180 }],
  history: [], extras: { net_metering: { detected: false, evidence: [] }, fpa_reference_month: null, late_surcharges: [], meter_rows: [], printed_split: null, notes: [] },
};

describe('explainLineItems', () => {
  it('makes one call and returns a key per charge and tax', async () => {
    const reqs: LlmRequest[] = [];
    const llm: Provider = {
      name: 'f', model: 'f',
      async generate(req) {
        reqs.push(req);
        return { text: JSON.stringify({ 'charge:0': 'Units used.', 'charge:1': 'Fuel price adjustment.', 'charge:2': 'More units.', 'tax:0': 'Sales tax.' }), model: 'f' };
      },
    };
    const r = await explainLineItems(bill, 'en', { llm });
    expect(reqs).toHaveLength(1);
    expect(reqs[0]!.promptVersion).toBe('explain.v1');
    expect(reqs[0]!.json).toBe(true);
    expect(reqs[0]!.tools).toBeUndefined();
    expect(Object.keys(r).sort()).toEqual(['charge:0', 'charge:1', 'charge:2', 'tax:0']);
    expect(getPrompt('explain').version).toBe('explain.v1');
  });
  it('asks for Urdu when lang is ur', async () => {
    let text = '';
    const llm: Provider = { name: 'f', model: 'f', async generate(req) { text = (req.parts[0] as { text: string }).text; return { text: '{}', model: 'f' }; } };
    await explainLineItems(bill, 'ur', { llm });
    expect(text).toContain('"ur"');
  });
  it('is empty when no items are printed, with no call', async () => {
    const llm: Provider = { name: 'f', model: 'f', async generate() { throw new Error('no'); } };
    expect(await explainLineItems({ ...bill, charges: [], taxes: [] }, 'en', { llm })).toEqual({});
  });
});

describe('STANDARD_QUESTIONS', () => {
  it('has Q1..Q12', () => {
    expect(STANDARD_QUESTIONS.map((q) => q.question_id)).toEqual(Array.from({ length: 12 }, (_, i) => `Q${i + 1}`));
  });
});

describe('generateRows', () => {
  const prep = { async prepare(b: Uint8Array, m: string) { return { bytes: b, mime: m }; } } as unknown as ImagePrep;
  const templates = {
    level1: [{ bill_id: 'KESC_0001' }, { bill_id: 'LESCO_0002' }],
    level2: ['KESC_0001', 'LESCO_0002'].flatMap((id) => STANDARD_QUESTIONS.map((q) => ({ bill_id: id, ...q }))),
  };
  const mk = (failFor?: string, failAnswer = false): Provider => ({
    name: 'f', model: 'f',
    async generate(req) {
      if (req.promptVersion.startsWith('extract')) {
        if (failFor && JSON.stringify(req.parts).includes(`Provider: ${failFor}`)) throw new Error('boom');
        return { text: JSON.stringify(bill), model: 'f' };
      }
      if (failAnswer) throw new Error('boom');
      return { text: JSON.stringify(Object.fromEntries(STANDARD_QUESTIONS.map((q) => [q.question_id, `A ${q.question_id}`]))), model: 'f' };
    },
  });
  it('degrades per bill and reports progress', async () => {
    const events: string[] = [];
    const r = await generateRows([{ billId: 'KESC_0001', bytes: new Uint8Array([1]), mime: 'image/png' }, { billId: 'LESCO_0002', bytes: new Uint8Array([1]), mime: 'image/png' }],
      templates, { llm: mk('LESCO'), prep }, (p) => events.push(`${p.billId}:${p.stage}`));
    expect(r.failedExtraction).toEqual(['LESCO_0002']);
    expect(r.level2Rows).toHaveLength(24);
    expect(r.level2Rows[0]!.answer).toBe('A Q1');
    expect(r.level2Rows[12]!.answer).toBe(UNREADABLE_ANSWER);
    expect(events).toContain('KESC_0001:answering');
    expect(events.at(-1)).toBe('LESCO_0002:done');
  });
  it('answering failure and missing file', async () => {
    const r = await generateRows([{ billId: 'KESC_0001', bytes: new Uint8Array([1]), mime: 'image/png' }], templates, { llm: mk(undefined, true), prep });
    expect(r.failedAnswering).toEqual(['KESC_0001']);
    expect(r.failedExtraction).toEqual(['LESCO_0002']);
    expect(r.level2Rows[0]!.answer).toBe(FAILED_ANSWER);
  });
});
