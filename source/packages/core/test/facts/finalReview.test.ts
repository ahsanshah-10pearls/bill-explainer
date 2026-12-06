import { describe, expect, it } from 'vitest';
import { computeFacts } from '../../src/index.js';
import { monthLabel } from '../../src/facts/history.js';
import { mk, row } from '../fixtures/synthetic.js';

const months = (start: [number, number], n: number) =>
  Array.from({ length: n }, (_, i) => { const t = start[0] * 12 + start[1] - 1 + i; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; });

describe('Q8 payment window (final review #1)', () => {
  it('LESCO-style: 12 printed months before bill_month, all paid -> 12 of 12 paid', () => {
    const history = months([2025, 8], 12).map((m) => row(m, { units: 100, bill_amount: 1000, payment_amount: 1000 }));
    const q = computeFacts(mk({ bill_month: '2026-08', history })).Q8;
    expect(q.values.paidMonths).toHaveLength(12);
    expect(q.values.paidMonths).toContain('2025-08');
    expect(q.values.notShownMonths).toEqual([]);
    expect(q.values.monthsShown).toBe(12);
    expect(q.values.monthsWithPayments).toBe(12);
    expect(q.values.allPaid).toBe(true);
    expect(q.values.paidSummary).toBe('12 of 12 paid');
    expect(q.caveats).toEqual([]);
  });
  it('excludes the bill month row when it is printed (KE-style) and keeps the KE caveat', () => {
    const history = [
      ...months([2025, 4], 9).map((m) => row(m, { units: 100 })),
      row('2026-01', { bill_amount: 100, payment_amount: 100 }),
      row('2026-02', { bill_amount: 100, payment_amount: 100 }),
      row('2026-03', { bill_amount: 100, payment_amount: 100 }),
      row('2026-04', { units: 100 }),
    ];
    const q = computeFacts(mk({ bill_month: '2026-04', history })).Q8;
    expect(q.values.notShownMonths).not.toContain('2026-04');
    expect(q.values.monthsShown).toBe(3);
    expect(q.caveats.join(' ')).toContain('only 3 of 12 months show payments');
  });
  it('carries month labels for the month lists', () => {
    const history = [row('2026-03', { bill_amount: 100, payment_amount: 100 })];
    const q = computeFacts(mk({ bill_month: '2026-04', history })).Q8;
    expect(q.values.paidMonthLabels).toEqual(['March 2026']);
  });
});

describe('Q1 time-of-use vs net metering (final review #2)', () => {
  it('KE ToU meter (peak/off-peak, positive units) is not net-metered', () => {
    const b = mk();
    b.extras.meter_rows = [
      { previous: 1, current: 100, units: 99, label: 'Energy - Off Peak' },
      { previous: 1, current: 30, units: 29, label: 'Energy - Peak' },
    ];
    const q = computeFacts(b).Q1;
    expect(q.values.detected).toBe(false);
    expect((q.values.evidence as string[]).join(' ')).toMatch(/time-of-use \(peak\/off-peak\) registers/);
  });
  it('KESC_0004-like (Import Energy rows) is net-metered', () => {
    const b = mk();
    b.extras.meter_rows = [
      { previous: 1, current: 100, units: 99, label: 'Energy - Off Peak' },
      { previous: 1, current: 30, units: 29, label: 'Energy - Peak' },
      { previous: 1, current: 50, units: 49, label: 'Import Energy Off Peak' },
      { previous: 1, current: 3, units: 2, label: 'Import Energy Peak' },
    ];
    expect(computeFacts(b).Q1.values.detected).toBe(true);
  });
  it('LESCO_0005-like (unlabelled rows, negative history units) is net-metered', () => {
    const b = mk({ bill_month: '2026-07', history: [row('2026-05', { units: -1955, bill_amount: -30243 }), row('2026-06', { units: -152, bill_amount: -75496 })] });
    b.extras.meter_rows = [
      { previous: 11561, current: 12578, units: 1017, label: null },
      { previous: 3260, current: 3562, units: 302, label: null },
    ];
    expect(computeFacts(b).Q1.values.detected).toBe(true);
  });
  it('multiple rows with a negative register count as evidence', () => {
    const b = mk();
    b.extras.meter_rows = [
      { previous: 1, current: 100, units: 99, label: null },
      { previous: 100, current: 50, units: -50, label: null },
    ];
    expect(computeFacts(b).Q1.values.detected).toBe(true);
  });
  it('model detection and printed NET METERING text still count', () => {
    const a = mk(); a.extras.net_metering = { detected: true, evidence: ['NET METERING'] };
    expect(computeFacts(a).Q1.values.detected).toBe(true);
    const n = mk(); n.extras.notes = ['NET METERING CONNECTION'];
    expect(computeFacts(n).Q1.values.detected).toBe(true);
  });
  it('a credit (CR) current bill alone is not net metering (overpayment or adjustment)', () => {
    expect(computeFacts(mk({ current_bill: -38209 })).Q1.values.detected).toBe(false);
  });
  it('a credit supports other evidence', () => {
    const b = mk({ current_bill: -38209 });
    b.extras.net_metering.detected = true;
    expect(computeFacts(b).Q1.values.evidence).toContain('current bill is a credit (CR)');
  });
});

describe('Q8 and Q2 window details', () => {
  it('Q8 counts every printed month before the bill month, even past 12', () => {
    const history = months([2025, 1], 14).map((m) => row(m, { units: 100, bill_amount: 1000, payment_amount: 1000 }));
    const q = computeFacts(mk({ bill_month: '2026-03', history })).Q8;
    expect(q.values.paidSummary).toBe('14 of 14 paid');
  });
  it('Q2 notes when the two 12-month windows peak in different months', () => {
    const units = [75, 60, 50, 40, 40, 40, 40, 40, 40, 50, 70, 60, 58];
    const history = months([2025, 9], 13).map((m, i) => row(m, { units: units[i] }));
    const q = computeFacts(mk({ bill_month: '2026-09', history })).Q2;
    expect(q.values.windowsAgree).toBe(false);
    expect(q.values.note).toContain('not a tie');
  });
});

describe('month labels in facts (final review #3a)', () => {
  it('monthLabel', () => {
    expect(monthLabel('2026-07')).toBe('July 2026');
    expect(monthLabel('2025-12')).toBe('December 2025');
  });
  it('every calculator that outputs months also outputs labels', () => {
    const history = months([2025, 4], 13).map((m, i) => row(m, { units: 100 + i * 10, bill_amount: 1000, payment_amount: 1000 }));
    const b = mk({
      bill_month: '2026-04', units_consumed: 220, history, total_charges: 1000, total_taxes: 100,
      charges: [{ type: 'energy', amount: 900 }, { type: 'fpa', amount: 100 }], taxes: [{ type: 'gst', amount: 100 }],
    });
    b.extras.fpa_reference_month = '2026-02';
    const f = computeFacts(b);
    expect(f.Q2.values.prev12).toMatchObject({ month: '2026-03', monthLabel: 'March 2026' });
    expect(f.Q2.values.prev12TiesLabels).toEqual(['March 2026']);
    expect(f.Q3.values.monthLabel).toBe('February 2026');
    expect(f.Q5.values).toMatchObject({ lastYearMonth: '2025-04', lastYearMonthLabel: 'April 2025', currentMonthLabel: 'April 2026' });
    expect(f.Q7.values.summerMonthLabels).toEqual(['June 2025', 'July 2025', 'August 2025']);
    expect(f.Q7.values.winterMonthLabels).toEqual(['December 2025', 'January 2026', 'February 2026']);
    expect(f.Q8.values.paidMonthLabels).toHaveLength(12);
    expect(f.Q9.values.inclMonthLabels).toEqual(['February 2026', 'March 2026', 'April 2026']);
    expect(f.Q9.values.exclMonthLabels).toEqual(['January 2026', 'February 2026', 'March 2026']);
    expect(f.Q10.values.monthLabel).toBe('May 2026');
    expect(f.Q12.values).toMatchObject({ lastMonth: '2026-03', lastMonthLabel: 'March 2026', currentMonthLabel: 'April 2026' });
  });
});

describe('Q9 step directions (final review #7)', () => {
  it('LESCO_0008-like: 136 -> 139 -> 89 is up then down, overall down', () => {
    const b = mk({ bill_month: '2026-05', units_consumed: 89, history: [row('2026-03', { units: 136 }), row('2026-04', { units: 139 })] });
    const q = computeFacts(b).Q9.values;
    expect(q.inclUnits).toEqual([136, 139, 89]);
    expect(q.inclStepDirections).toEqual(['up', 'down']);
    expect(q.inclDirection).toBe('down');
    expect(q.inclSummary).toBe('March 2026: 136 units, April 2026: 139 units (up), May 2026: 89 units (down); overall down from 136 to 89');
  });
});
