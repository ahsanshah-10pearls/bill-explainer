import { describe, expect, it } from 'vitest';
import {
  ExtendedBillSchema, normalizeRawBill, parseAmount, parseDate, parseMonth, providerFromBillId,
} from '../src/index.js';

describe('parseAmount', () => {
  it.each([
    ['Rs. 19,964', 19964], ['Rs 19,964', 19964], ['PKR 1,000', 1000], ['38209CR', -38209],
    ['54770cr', -54770], ['1,054.00', 1054], ['-0.53', -0.53], ['500-', -500], [3430.24, 3430.24],
    [' 12 ', 12],
  ])('%j -> %j', (i, o) => expect(parseAmount(i)).toBe(o));
  it.each([[''], [null], [undefined], ['—'], ['-'], ['N/A'], [NaN], [Infinity], ['abc'], [{}]])(
    '%j -> null', (i) => expect(parseAmount(i)).toBeNull());
});

describe('parseDate', () => {
  it.each([
    ['22nd Sep 2026', '2026-09-22'], ['07-Apr-2026', '2026-04-07'], ['17 JUL 26', '2026-07-17'],
    ['08 OCT 26', '2026-10-08'], ['1st january 2026', '2026-01-01'], ['3rd Mar.2026', '2026-03-03'],
    ['2026-03-05', '2026-03-05'], ['5 September 2026', '2026-09-05'],
  ])('%j -> %j', (i, o) => expect(parseDate(i)).toBe(o));
  it.each([[''], [null], ['garbage'], ['31 Foo 2026'], [42]])('%j -> null', (i) =>
    expect(parseDate(i)).toBeNull());
});

describe('parseMonth', () => {
  it.each([
    ['MAR 2026', '2026-03'], ['Apr-26', '2026-04'], ['Sep25', '2025-09'], ['03/26', '2026-03'],
    ['2026-03', '2026-03'],
  ])('%j -> %j', (i, o) => expect(parseMonth(i)).toBe(o));
  it('null on junk', () => {
    expect(parseMonth('zzz')).toBeNull();
    expect(parseMonth(null)).toBeNull();
  });
});

describe('providerFromBillId', () => {
  it('maps prefixes', () => {
    expect(providerFromBillId('KESC_0002')).toBe('KE');
    expect(providerFromBillId('LESCO_0001')).toBe('LESCO');
    expect(providerFromBillId('IESCO_0005')).toBe('IESCO');
  });
  it('throws on unknown', () => {
    expect(() => providerFromBillId('XYZ_1')).toThrow(/XYZ_1/);
  });
});

describe('normalizeRawBill', () => {
  it('forces subsidy charge amounts negative', () => {
    const out = normalizeRawBill({ charges: [{ type: 'subsidy', amount: '500' }, { type: 'subsidy', amount: -20 }, { type: 'fpa', amount: 7 }] }) as any;
    expect(out.charges.map((c: any) => c.amount)).toEqual([-500, -20, 7]);
  });

  it('coerces numbers', () => {
    const out = normalizeRawBill({ units_consumed: '151', charges: [{ type: 'fixed', amount: '900.00' }] }) as any;
    expect(out.units_consumed).toBe(151);
    expect(out.charges[0].amount).toBe(900);
    expect(out.charges[0].type).toBe('fixed');
  });
  it('returns non-objects as-is', () => {
    expect(normalizeRawBill(null)).toBeNull();
    expect(normalizeRawBill('x')).toBe('x');
    expect(normalizeRawBill([1])).toEqual([1]);
  });
  it('does not throw on odd shapes', () => {
    expect(() => normalizeRawBill({ charges: 'x', history: [null, 3], extras: 5 })).not.toThrow();
  });
  it('realistic raw fixture passes ExtendedBillSchema', () => {
    const raw = {
      provider: 'LESCO', tariff: 'A-1', sanctioned_load_kw: '3.0', bill_month: 'MAR 2026',
      reading_date: '01-Mar-2026', issue_date: '5th Mar 2026', due_date: '20 MAR 26',
      previous_reading: '1,000', current_reading: '1,151', units_consumed: '151',
      charges: [{ type: 'energy', amount: 'Rs. 3,430.24' }], total_charges: '3,430.24',
      taxes: [{ type: 'gst', amount: '600.5' }], total_taxes: '600.50',
      current_bill: '4,030.74', arrears: '38209CR', payable_within_due_date: '4,031',
      payable_after_due_date: '4,200',
      history: [{ month: 'Feb-26', units: '120', bill_amount: '3,000', payment_amount: '', payment_date: '10 Feb 2026', status: 'paid' }],
      extras: {
        net_metering: { detected: false, evidence: [] }, fpa_reference_month: 'Jan-26',
        late_surcharges: [{ label: 'LPS', amount: '100', applies_from: null }],
        meter_rows: [{ previous: '1,000', current: '1,151', units: '151', label: null }],
        printed_split: { energy_pct: '85', taxes_pct: '15' }, notes: [],
      },
    };
    const out = ExtendedBillSchema.parse(normalizeRawBill(raw));
    expect(out.arrears).toBe(-38209);
    expect(out.due_date).toBe('2026-03-20');
    expect(out.history[0]!.month).toBe('2026-02');
    expect(out.history[0]!.payment_amount).toBeNull();
    expect(out.extras.printed_split).toEqual({ energy_pct: 85, taxes_pct: 15 });
  });
});
