import type { ExtendedBill } from '../schema/index.js';
import { emptyFact, fact, historyMissing, NO_HISTORY, windowLast12 } from './history.js';

const method = 'payment >= bill - 1 PKR for months with both bill and payment printed';

export function q08(b: ExtendedBill) {
  if (historyMissing(b)) return emptyFact(method, NO_HISTORY);
  const rows = b.bill_month ? windowLast12(b).incl12 : b.history;
  const paid: string[] = [], unpaid: string[] = [], partial: string[] = [], noDue: string[] = [], notShown: string[] = [];
  let printed = 0;
  for (const r of rows) {
    const { bill_amount: bill, payment_amount: pay } = r;
    if (bill !== null && bill <= 0) { noDue.push(r.month); continue; }
    if (bill === null || pay === null) { notShown.push(r.month); continue; }
    printed++;
    if (pay >= bill - 1) paid.push(r.month);
    else if (pay === 0) unpaid.push(r.month);
    else partial.push(r.month);
  }
  const caveats: string[] = [];
  if (printed < 12) caveats.push(`only ${printed} of 12 months show payments`);
  return fact(method, {
    paidMonths: paid, unpaidMonths: unpaid, partialMonths: partial, noPaymentDueMonths: noDue, notShownMonths: notShown,
    monthsWithPayments: printed,
    allPaid: printed === 0 ? null : unpaid.length === 0 && partial.length === 0,
  }, caveats);
}
