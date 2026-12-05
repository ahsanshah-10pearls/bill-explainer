import { describe, expect, it } from 'vitest';
import {
  extractBill, checkConsistency, getPrompt, SchemaInvalidError,
  type ExtendedBill, type ImagePrep, type LlmRequest, type LlmResponse, type Provider,
} from '../src/index.js';

function fakeLlm(texts: string[]): Provider & { calls: LlmRequest[] } {
  const calls: LlmRequest[] = [];
  let i = 0;
  return {
    name: 'fake', model: 'fake-1', calls,
    async generate(req): Promise<LlmResponse> {
      calls.push(req);
      const text = texts[Math.min(i++, texts.length - 1)]!;
      return { text, model: 'fake-1' };
    },
  };
}

const prep: ImagePrep = {
  async prepare(bytes) {
    return { bytes, mime: 'image/jpeg', width: 10, height: 10 };
  },
};

const input = { bytes: new Uint8Array([1, 2, 3]), mime: 'image/png' };

function bill(over: Partial<ExtendedBill> = {}): ExtendedBill {
  return {
    provider: 'KE', tariff: 'A1-R', sanctioned_load_kw: 3, bill_month: '2026-02',
    reading_date: '2026-02-20', issue_date: '2026-02-22', due_date: '2026-03-05',
    previous_reading: 8819, current_reading: 8970, units_consumed: 151,
    charges: [{ type: 'energy', amount: 2500 }, { type: 'fpa', amount: 360.62 }],
    total_charges: 2860.62,
    taxes: [{ type: 'gst', amount: 500 }, { type: 'electricity_duty', amount: 69.62 }],
    total_taxes: 569.62, current_bill: 3430.24, arrears: -0.53,
    payable_within_due_date: 3430, payable_after_due_date: 3716,
    history: [{ month: '2026-01', units: 140, bill_amount: 3100, payment_amount: 3100, payment_date: '2026-02-01', status: null }],
    extras: {
      net_metering: { detected: false, evidence: [] }, fpa_reference_month: '2025-12',
      late_surcharges: [], meter_rows: [], printed_split: null, notes: [],
    },
    ...over,
  };
}
const J = (o: unknown) => JSON.stringify(o);

describe('getPrompt', () => {
  it('returns the latest extract prompt with spec rules and its version', () => {
    const p = getPrompt('extract');
    expect(p.version).toBe('extract.v2');
    expect(p.text).toContain('Extract values as printed.');
    expect(p.text).toContain('"history"');
    expect(getPrompt('extract', 'v2').text).toBe(p.text);
    expect(getPrompt('extract', 'v1').version).toBe('extract.v1');
    expect(getPrompt('extract', 'v1').text).not.toBe(p.text);
    expect(() => getPrompt('extract', 'v99')).toThrow();
  });
});

describe('extractBill', () => {
  it('returns a parsed bill on the happy path', async () => {
    const llm = fakeLlm([J(bill())]);
    const r = await extractBill(input, { llm, prep });
    expect(r.bill).toEqual(bill());
    expect(r.warnings).toEqual([]);
    expect(r.promptVersion).toBe(getPrompt('extract').version);
    expect(llm.calls).toHaveLength(1);
    expect(llm.calls[0]!.json).toBe(true);
    expect(llm.calls[0]!.parts.some((p) => 'image' in p)).toBe(true);
  });

  it('accepts JSON wrapped in a code fence', async () => {
    const llm = fakeLlm(['```json\n' + J(bill()) + '\n```']);
    expect((await extractBill(input, { llm, prep })).bill.tariff).toBe('A1-R');
  });

  it('coerces string numbers', async () => {
    const raw = { ...bill(), units_consumed: '151', total_charges: 'Rs. 2,860.62', arrears: '0.53CR' };
    const r = await extractBill(input, { llm: fakeLlm([J(raw)]), prep });
    expect(r.bill.units_consumed).toBe(151);
    expect(r.bill.total_charges).toBe(2860.62);
    expect(r.bill.arrears).toBe(-0.53);
  });

  it('retries once with the zod error when the first answer is invalid', async () => {
    const bad = { ...bill(), bill_month: 'whenever', charges: [{ type: 'banana', amount: 1 }] };
    const llm = fakeLlm([J(bad), J(bill())]);
    const r = await extractBill(input, { llm, prep });
    expect(r.bill).toEqual(bill());
    expect(llm.calls).toHaveLength(2);
    const second = llm.calls[1]!.parts.map((p) => ('text' in p ? p.text : '')).join('\n');
    expect(second).toContain('charges');
    expect(second).toMatch(/banana|Invalid option|expected one of/i);
  });

  it('retries once when the first answer is not JSON', async () => {
    const llm = fakeLlm(['sorry, I cannot', J(bill())]);
    const r = await extractBill(input, { llm, prep });
    expect(r.bill.tariff).toBe('A1-R');
    expect(llm.calls).toHaveLength(2);
  });

  it('throws SchemaInvalidError when invalid twice', async () => {
    const llm = fakeLlm(['not json', J({ ...bill(), charges: 'lots' })]);
    await expect(extractBill(input, { llm, prep })).rejects.toBeInstanceOf(SchemaInvalidError);
    expect(llm.calls).toHaveLength(2);
  });

  it('forces provider from billId', async () => {
    const r = await extractBill({ ...input, billId: 'LESCO_0005' }, { llm: fakeLlm([J(bill())]), prep });
    expect(r.bill.provider).toBe('LESCO');
  });

  it('re-reads inconsistent fields once and keeps the fix when it is consistent', async () => {
    const first = bill({ total_charges: 2800 });
    const llm = fakeLlm([J(first), J({ total_charges: 2860.62 })]);
    const r = await extractBill(input, { llm, prep });
    expect(llm.calls).toHaveLength(2);
    const reread = llm.calls[1]!.parts.map((p) => ('text' in p ? p.text : '')).join('\n');
    expect(reread).toContain('total_charges');
    expect(reread).toContain('charges');
    expect(r.bill.total_charges).toBe(2860.62);
    expect(r.warnings).toEqual([]);
  });

  it('keeps the original and warns when the re-read is still inconsistent', async () => {
    const first = bill({ total_charges: 2800 });
    const llm = fakeLlm([J(first), J({ total_charges: 2700 })]);
    const r = await extractBill(input, { llm, prep });
    expect(llm.calls).toHaveLength(2);
    expect(r.bill.total_charges).toBe(2800);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain('total_charges');
  });

  it('keeps the original and warns when the re-read is not JSON', async () => {
    const llm = fakeLlm([J(bill({ units_consumed: 200, current_reading: 8970 })), 'nope']);
    const r = await extractBill(input, { llm, prep });
    expect(r.bill.units_consumed).toBe(200);
    expect(r.warnings).toHaveLength(1);
  });
});

describe('extractBill fix round 1', () => {
  const askText = (r: LlmRequest) => r.parts.map((p) => ('text' in p ? p.text : '')).join('\n');

  it('rejects a re-read that empties charges and nulls total_charges', async () => {
    const llm = fakeLlm([J(bill({ total_charges: 2800 })), J({ charges: [], total_charges: null })]);
    const r = await extractBill(input, { llm, prep });
    expect(llm.calls).toHaveLength(2);
    expect(r.bill.total_charges).toBe(2800);
    expect(r.bill.charges).toHaveLength(2);
    expect(r.warnings.some((w) => w.includes('total_charges'))).toBe(true);
  });

  it('rejects a re-read that nulls a reading', async () => {
    const llm = fakeLlm([J(bill({ units_consumed: 200 })), J({ previous_reading: null, units_consumed: 200 })]);
    const r = await extractBill(input, { llm, prep });
    expect(r.bill.previous_reading).toBe(8819);
    expect(r.warnings).toHaveLength(1);
  });

  it('does not give the model computed values in the re-read ask', async () => {
    const llm = fakeLlm([J(bill({ total_charges: 2800 })), J({ total_charges: 2860.62 })]);
    await extractBill(input, { llm, prep });
    const ask = askText(llm.calls[1]!);
    expect(ask).not.toContain('2860.62');
    expect(ask).not.toContain('2800');
    expect(ask).toMatch(/exactly as printed/i);
    expect(ask).toContain('total_charges');
  });

  it('makes no re-read for a LESCO bill whose partial charges differ from total_charges', async () => {
    const lesco = bill({ charges: [{ type: 'subsidy', amount: -500 }, { type: 'fpa', amount: 120 }], total_charges: 4000 });
    const llm = fakeLlm([J(lesco)]);
    const r = await extractBill({ ...input, billId: 'LESCO_0005' }, { llm, prep });
    expect(llm.calls).toHaveLength(1);
    expect(r.warnings).toEqual([]);
  });

  it('warns about missing keys that were filled', async () => {
    const raw: Record<string, unknown> = { ...bill(), extras: { ...bill().extras } };
    delete raw.arrears;
    delete raw.tariff;
    delete (raw.extras as Record<string, unknown>).notes;
    const llm = fakeLlm([J(raw)]);
    const r = await extractBill(input, { llm, prep });
    expect(llm.calls).toHaveLength(1);
    expect(r.bill.arrears).toBeNull();
    expect(r.warnings).toEqual(['missing keys filled: tariff, arrears, extras.notes']);
  });

  it('treats more than 5 missing Level 1 keys as invalid and retries', async () => {
    const llm = fakeLlm(['{}', J(bill())]);
    const r = await extractBill(input, { llm, prep });
    expect(llm.calls).toHaveLength(2);
    expect(askText(llm.calls[1]!)).toMatch(/missing/i);
    expect(r.bill).toEqual(bill());
  });

  it('throws when the response is {} twice', async () => {
    await expect(extractBill(input, { llm: fakeLlm(['{}']), prep })).rejects.toBeInstanceOf(SchemaInvalidError);
  });

  it('fills missing keys inside history rows with null without a retry', async () => {
    const raw = { ...bill(), history: [{ month: '2026-01', units: 140 }] };
    const llm = fakeLlm([J(raw)]);
    const r = await extractBill(input, { llm, prep });
    expect(llm.calls).toHaveLength(1);
    expect(r.bill.history[0]).toEqual({ month: '2026-01', units: 140, bill_amount: null, payment_amount: null, payment_date: null, status: null });
  });

  it('forces subsidy amounts negative', async () => {
    const raw = bill({ charges: [{ type: 'energy', amount: 3360.62 }, { type: 'subsidy', amount: 500 }] });
    const r = await extractBill(input, { llm: fakeLlm([J(raw)]), prep });
    expect(r.bill.charges[1]).toEqual({ type: 'subsidy', amount: -500 });
    expect(r.warnings).toEqual([]);
  });
});

describe('checkConsistency', () => {
  it('flags readings that do not match units', () => {
    const issues = checkConsistency(bill({ previous_reading: 8819, current_reading: 8970, units_consumed: 200 }));
    expect(issues).toHaveLength(1);
    expect(issues[0]!.field).toBe('units_consumed');
  });

  it('skips the readings check when any value is null', () => {
    expect(checkConsistency(bill({ previous_reading: null, units_consumed: 200 }))).toEqual([]);
  });

  it('accepts charges summing to total_charges and flags 2800', () => {
    expect(checkConsistency(bill())).toEqual([]);
    const issues = checkConsistency(bill({ total_charges: 2800 }));
    expect(issues.map((i) => i.field)).toEqual(['total_charges']);
  });

  it('tolerates ±1 PKR on sums', () => {
    expect(checkConsistency(bill({ total_charges: 2861.5 }))).toEqual([]);
    expect(checkConsistency(bill({ total_taxes: 571 }))).toHaveLength(1);
  });

  it('runs the charges sum check only for KE', () => {
    expect(checkConsistency(bill({ provider: 'LESCO', total_charges: 2800 }))).toEqual([]);
    expect(checkConsistency(bill({ provider: 'IESCO', total_charges: 2800 }))).toEqual([]);
    expect(checkConsistency(bill({ provider: 'KE', total_charges: 2800 }))).toHaveLength(1);
  });

  it('skips sum checks for empty lists or null totals', () => {
    expect(checkConsistency(bill({ charges: [], taxes: [], total_taxes: null }))).toEqual([]);
  });
});
