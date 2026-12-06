import { describe, expect, it } from 'vitest';
import { computeFacts } from '../../src/index.js';
import { mk, row } from '../fixtures/synthetic.js';

describe('synthetic facts', () => {
  it('Q6 skips null months and names them', () => {
    const b = mk({
      units_consumed: 100,
      history: [row('2025-12', { units: 100 }), row('2026-01', { units: null }), row('2026-02', { units: 200 }), row('2026-04', { units: 100 })],
    });
    const q = computeFacts(b).Q6;
    expect(q.values.monthsUsed).toBe(2);
    expect(q.values.avgPrev12).toBe(150);
    expect(q.caveats.join(' ')).toContain('2026-01');
  });
  it('net metering with negative units', () => {
    const b = mk({ history: [row('2026-02', { units: -20 }), row('2026-03', { units: 50 }), row('2026-04', { units: 30 })] });
    const f = computeFacts(b);
    expect(f.Q1.values.detected).toBe(true);
    expect((f.Q1.values.evidence as string[]).join(' ')).toContain('negative units');
    expect(f.Q2.caveats.join(' ')).toMatch(/export/i);
  });
  it('empty history', () => {
    const f = computeFacts(mk());
    for (const k of ['Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8', 'Q9', 'Q10', 'Q11'] as const) expect(f[k].values).toEqual({});
    for (const k of ['Q2', 'Q5', 'Q6', 'Q7', 'Q8', 'Q9', 'Q10', 'Q11'] as const) expect(f[k].caveats).toContain('history not printed');
    expect(f.Q3.caveats).toContain('FPA not printed');
  });
  it('Q8 IESCO unpaid and credit bills', () => {
    const b = mk({
      bill_month: '2026-08',
      history: [
        row('2026-05', { bill_amount: 400, payment_amount: 400 }),
        row('2026-06', { bill_amount: -50, payment_amount: 0 }),
        row('2026-07', { bill_amount: 566, payment_amount: 0 }),
      ],
    });
    const q = computeFacts(b).Q8.values;
    expect(q.unpaidMonths).toEqual(['2026-07']);
    expect(q.noPaymentDueMonths).toEqual(['2026-06']);
    expect(q.allPaid).toBe(false);
  });
  it('Q10 fallback to last 3 printed months', () => {
    const b = mk({ units_consumed: 100, history: [row('2026-02', { units: 90 }), row('2026-03', { units: 120 }), row('2026-04', { units: 100 })] });
    const q = computeFacts(b).Q10;
    expect(q.values.expected).toBe(103.33);
    expect(q.method).toMatch(/last 3/i);
  });
  it('Q12 missing totals', () => {
    const q = computeFacts(mk({ units_consumed: 100, history: [row('2026-03', { units: 90 })] })).Q12;
    expect(q.values).toEqual({});
    expect(q.caveats.length).toBeGreaterThan(0);
  });
  it('Q3 absent FPA', () => {
    expect(computeFacts(mk()).Q3.values).toEqual({});
  });
});
