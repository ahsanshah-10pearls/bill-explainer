import { Level1Schema, type Level1 } from './level1.js';
import type { ExtendedBill } from './extended.js';

export * from './level1.js';
export * from './extended.js';

/** Project an ExtendedBill to Level 1: explicit key order, extras dropped. */
export function toLevel1(b: ExtendedBill): Level1 {
  return {
    provider: b.provider,
    tariff: b.tariff,
    sanctioned_load_kw: b.sanctioned_load_kw,
    bill_month: b.bill_month,
    reading_date: b.reading_date,
    issue_date: b.issue_date,
    due_date: b.due_date,
    previous_reading: b.previous_reading,
    current_reading: b.current_reading,
    units_consumed: b.units_consumed,
    charges: b.charges,
    total_charges: b.total_charges,
    taxes: b.taxes,
    total_taxes: b.total_taxes,
    current_bill: b.current_bill,
    arrears: b.arrears,
    payable_within_due_date: b.payable_within_due_date,
    payable_after_due_date: b.payable_after_due_date,
  };
}

/** All-null Level 1 for an unreadable bill. */
export function nullLevel1(provider: Level1['provider'] | null): Level1 {
  return Level1Schema.parse({
    provider, tariff: null, sanctioned_load_kw: null, bill_month: null, reading_date: null,
    issue_date: null, due_date: null, previous_reading: null, current_reading: null,
    units_consumed: null, charges: [], total_charges: null, taxes: [], total_taxes: null,
    current_bill: null, arrears: null, payable_within_due_date: null, payable_after_due_date: null,
  });
}
