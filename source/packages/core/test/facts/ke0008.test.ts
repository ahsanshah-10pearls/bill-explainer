import { describe, expect, it } from 'vitest';
import { computeFacts, windowLast12 } from '../../src/index.js';
import { ke0008 } from '../fixtures/ke0008.js';

const f = computeFacts(ke0008);

describe('KE_0008 facts', () => {
  it('windows', () => {
    const w = windowLast12(ke0008);
    expect(w.prev12.map((r) => r.month)).toEqual(['2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03']);
    expect(w.incl12[11]!.month).toBe('2026-04');
    expect(w.incl12[0]!.month).toBe('2025-05');
  });
  it('Q1', () => {
    expect(f.Q1.values.detected).toBe(false);
    const ev = (f.Q1.values.evidence as string[]).join(' ');
    expect(ev).toMatch(/single.*meter row/i);
    expect(ev).toMatch(/no export units/i);
  });
  it('Q2', () => {
    expect(f.Q2.values.prev12).toEqual({ month: '2025-07', monthLabel: 'July 2025', units: 239 });
    expect(f.Q2.values.incl12).toEqual({ month: '2025-07', monthLabel: 'July 2025', units: 239 });
  });
  it('Q3', () => {
    expect(f.Q3.values).toMatchObject({ amount: 125.27, month: '2026-02' });
  });
  it('Q4', () => {
    expect(f.Q4.values.surcharges).toEqual([
      { label: 'Late Payment Surcharge (5%)', amount: 143.03, applies_from: '2026-04-22' },
      { label: 'Late Payment Surcharge (10%)', amount: 286.06, applies_from: '2026-04-25' },
    ]);
    expect(f.Q4.values.payable_after).toBe(3716);
  });
  it('Q5', () => {
    expect(f.Q5.values).toMatchObject({ current: 151, lastYear: 141, lastYearMonth: '2025-04', diff: 10, pct: 7.09 });
  });
  it('Q6', () => {
    expect(f.Q6.values).toMatchObject({ avgPrev12: 156.42, avgIncl12: 157.25, current: 151, diffVsPrev: -5.42 });
  });
  it('Q7', () => {
    expect(f.Q7.values).toMatchObject({ summerTotal: 639, winterTotal: 308, diffTotal: 331, diffAvg: 110.33 });
  });
  it('Q8', () => {
    expect(f.Q8.values.paidMonths).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(f.Q8.values.unpaidMonths).toEqual([]);
    expect(f.Q8.values.allPaid).toBe(true);
    expect(f.Q8.caveats.join(' ')).toContain('only 3 of 12 months show payments');
  });
  it('Q9', () => {
    expect(f.Q9.values).toMatchObject({ inclUnits: [88, 115, 151], inclDirection: 'up', exclUnits: [96, 88, 115], exclDirection: 'up' });
  });
  it('Q10', () => {
    expect(f.Q10.isEstimate).toBe(true);
    expect(f.Q10.method).toMatch(/same month last year/i);
    expect(f.Q10.values).toMatchObject({ month: '2026-05', expected: 147.79, approx: 148 });
  });
  it('Q11', () => {
    expect(f.Q11.isEstimate).toBe(true);
    expect(f.Q11.values).toMatchObject({ monthly: 2713.46, monthsPrinted: 3 });
    expect(f.Q11.caveats.join(' ')).toMatch(/3 of 12/);
  });
  it('Q12', () => {
    expect(f.Q12.isEstimate).toBe(true);
    expect(f.Q12.values).toMatchObject({ estCharges: 2393.19, estTaxes: 476.54, total: 2869.73 });
    expect(f.Q12.caveats.join(' ')).toMatch(/slab/i);
  });
  it('values are JSON-safe', () => {
    expect(JSON.parse(JSON.stringify(f))).toEqual(f);
  });
});
