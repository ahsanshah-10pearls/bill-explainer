import { describe, expect, it } from 'vitest';
import { computeFacts } from '../../src/index.js';
import { mk, row } from '../fixtures/synthetic.js';

describe('Q10 robustness', () => {
  it('falls back to the last 3 months when the YoY ratio is absurd (LESCO_0002-like)', () => {
    const b = mk({
      bill_month: '2026-09', units_consumed: 417,
      history: [
        row('2025-09', { units: 30 }), row('2025-10', { units: 829 }), row('2025-11', { units: 500 }),
        row('2026-06', { units: 327 }), row('2026-07', { units: 426 }), row('2026-08', { units: 426 }),
      ],
    });
    const q = computeFacts(b).Q10;
    expect(q.method).toMatch(/last 3/i);
    expect(q.values.expected).toBe(round(avg(426, 426, 417)));
    expect(q.caveats.join(' ')).toMatch(/year-over-year ratio unstable.*September 2025.*30 units/);
  });
  it('matches the spec example: average of 327, 426, 417 = 390', () => {
    const b = mk({
      bill_month: '2026-09', units_consumed: 417,
      history: [row('2025-09', { units: 30 }), row('2025-10', { units: 829 }), row('2026-07', { units: 327 }), row('2026-08', { units: 426 })],
    });
    const q = computeFacts(b).Q10;
    expect(q.values.expected).toBe(390);
    expect(q.values.approx).toBe(390);
    expect(q.values.monthsUsed).toEqual(['2026-07', '2026-08', '2026-09']);
    expect(q.caveats.join(' ')).toContain('year-over-year ratio unstable');
  });
  it('keeps a sane YoY ratio', () => {
    const b = mk({ bill_month: '2026-01', units_consumed: 150, history: [row('2025-01', { units: 100 }), row('2025-02', { units: 200 })] });
    expect(computeFacts(b).Q10.values).toMatchObject({ expected: 300 });
  });
});

const avg = (...n: number[]) => n.reduce((a, c) => a + c, 0) / n.length;
const round = (n: number) => Math.round(n * 100) / 100;
