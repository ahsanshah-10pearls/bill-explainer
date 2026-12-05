import { describe, expect, it } from 'vitest';
import { computeFacts } from '../../src/index.js';
import { mk, row } from '../fixtures/synthetic.js';

const months = (start: [number, number], n: number) =>
  Array.from({ length: n }, (_, i) => { const t = start[0] * 12 + start[1] - 1 + i; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; });

describe('fix round 1', () => {
  it('Q7 names seasons and flags year mixing', () => {
    const history = months([2025, 8], 12).map((m, i) => row(m, { units: 100 + i }));
    const q = computeFacts(mk({ bill_month: '2026-07', history })).Q7;
    expect(q.values.summerMonths).toEqual(['2025-08', '2026-06', '2026-07']);
    expect(q.caveats.join(' ')).toContain('summer mixes 2025-08, 2026-06, 2026-07');
  });
  it('Q7 contiguous seasons have no mix caveat', () => {
    const history = months([2025, 5], 12).map((m) => row(m, { units: 100 }));
    const q = computeFacts(mk({ bill_month: '2026-04', history })).Q7;
    expect(q.values.winterMonths).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(q.caveats).toEqual([]);
  });
  it('Q10 fallback includes units_consumed (LESCO-style, no current row)', () => {
    const b = mk({ units_consumed: 120, history: [row('2026-01', { units: 60 }), row('2026-02', { units: 90 }), row('2026-03', { units: 100 })] });
    const f = computeFacts(b);
    expect(f.Q10.values.monthsUsed).toEqual(['2026-02', '2026-03', '2026-04']);
    expect(f.Q10.values.expected).toBe(103.33);
    expect(f.Q5.values).toEqual({}); // last year not printed
    expect(f.Q6.values.current).toBe(120);
    expect(f.Q9.values.inclUnits).toEqual([90, 100, 120]);
  });
  it('year-boundary bill_month', () => {
    const history = [row('2025-01', { units: 100 }), row('2025-02', { units: 200 }), row('2025-12', { units: 80 }), row('2026-01', { units: 150 })];
    const f = computeFacts(mk({ bill_month: '2026-01', units_consumed: 150, history, total_charges: 1000, total_taxes: 100, charges: [{ type: 'energy', amount: 1000 }], taxes: [{ type: 'gst', amount: 100 }] }));
    expect(f.Q10.values).toMatchObject({ month: '2026-02', sameMonthLastYear: 200, expected: 300 });
    expect(f.Q5.values).toMatchObject({ lastYearMonth: '2025-01', lastYear: 100 });
    expect(f.Q12.values).toMatchObject({ lastMonthUnits: 80, ratio: 0.53 });
  });
  it('unsorted rows', () => {
    const f = computeFacts(mk({ units_consumed: 30, history: [row('2026-04', { units: 30 }), row('2026-02', { units: 10 }), row('2026-03', { units: 20 })] }));
    expect(f.Q9.values).toMatchObject({ inclUnits: [10, 20, 30], inclDirection: 'up' });
    expect(f.Q10.values.monthsUsed).toEqual(['2026-02', '2026-03', '2026-04']);
  });
  it('Q5 net export last year', () => {
    const q = computeFacts(mk({ units_consumed: 50, history: [row('2025-04', { units: -10 }), row('2026-04', { units: 50 })] })).Q5;
    expect(q.values.pct).toBeNull();
    expect(q.caveats.join(' ')).toMatch(/export/i);
  });
  it('Q11 caveat only when fewer than 12', () => {
    const full = months([2025, 5], 12).map((m) => row(m, { bill_amount: 1000 }));
    expect(computeFacts(mk({ history: full })).Q11.caveats).toEqual([]);
    expect(computeFacts(mk({ history: full.slice(0, 5) })).Q11.caveats.join(' ')).toMatch(/5 of 12/);
  });
  it('Q12 net-export months', () => {
    const q = computeFacts(mk({ units_consumed: 50, total_charges: 100, total_taxes: 10, history: [row('2026-03', { units: -5 }), row('2026-04', { units: 50 })] })).Q12;
    expect(q.values).toEqual({});
    expect(q.caveats.join(' ')).toMatch(/net-export/);
  });
  it('Q1 single-row line only when nothing else indicates net metering', () => {
    const single = [{ previous: 1, current: 2, units: 1, label: 'Energy' }];
    const neg = mk({ history: [row('2026-03', { units: -1 })] });
    neg.extras.meter_rows = single;
    expect((computeFacts(neg).Q1.values.evidence as string[]).join(' ')).not.toMatch(/single/i);
    const plain = mk(); plain.extras.meter_rows = single;
    expect((computeFacts(plain).Q1.values.evidence as string[]).join(' ')).toMatch(/single energy meter row/);
  });
  it('Q2 ties', () => {
    const q = computeFacts(mk({ units_consumed: 5, history: [row('2026-01', { units: 9 }), row('2026-02', { units: 9 }), row('2026-03', { units: 3 })] })).Q2;
    expect(q.values.prev12Ties).toEqual(['2026-01', '2026-02']);
  });
});
