import { describe, expect, it } from 'vitest';
import { Level1Schema, nullLevel1, toLevel1, type ExtendedBill } from '../src/index.js';

const KEYS = [
  'provider', 'tariff', 'sanctioned_load_kw', 'bill_month', 'reading_date', 'issue_date',
  'due_date', 'previous_reading', 'current_reading', 'units_consumed', 'charges',
  'total_charges', 'taxes', 'total_taxes', 'current_bill', 'arrears',
  'payable_within_due_date', 'payable_after_due_date',
];

const fixture: ExtendedBill = {
  // deliberately shuffled order
  total_taxes: 100, taxes: [{ type: 'gst', amount: 100 }], charges: [{ type: 'energy', amount: 900 }],
  provider: 'LESCO', tariff: 'A-1', sanctioned_load_kw: 3, bill_month: '2026-03',
  reading_date: '2026-03-01', issue_date: '2026-03-05', due_date: '2026-03-20',
  previous_reading: 10, current_reading: 20, units_consumed: 10, total_charges: 900,
  current_bill: 1000, arrears: 0, payable_within_due_date: 1000, payable_after_due_date: 1050,
  history: [{ month: '2026-02', units: 5, bill_amount: 500, payment_amount: null, payment_date: null, status: null }],
  extras: {
    net_metering: { detected: false, evidence: [] }, fpa_reference_month: null,
    late_surcharges: [], meter_rows: [], printed_split: null, notes: [],
  },
};

describe('schemas', () => {
  it('toLevel1 yields the 18 keys in order and drops extras', () => {
    const l1 = toLevel1(fixture);
    expect(Object.keys(l1)).toEqual(KEYS);
    expect(l1).not.toHaveProperty('history');
    expect(l1).not.toHaveProperty('extras');
    expect(Level1Schema.parse(l1)).toEqual(l1);
  });

  it('rejects bad provider and charge type', () => {
    const l1 = toLevel1(fixture);
    expect(() => Level1Schema.parse({ ...l1, provider: 'KESC' })).toThrow();
    expect(() => Level1Schema.parse({ ...l1, charges: [{ type: 'tax', amount: 1 }] })).toThrow();
  });

  it('nullLevel1 passes the schema with empty lists', () => {
    const n = nullLevel1('KE');
    expect(Level1Schema.parse(n)).toEqual(n);
    expect(n.charges).toEqual([]);
    expect(n.taxes).toEqual([]);
    expect(Object.keys(n)).toEqual(KEYS);
    expect(Level1Schema.parse(nullLevel1(null)).provider).toBeNull();
  });
});
