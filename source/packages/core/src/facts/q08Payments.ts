import type { ExtendedBill } from '../schema/index.js';
import { emptyFact, fact, historyMissing, monthLabels, NO_HISTORY, windowLast12 } from './history.js';

const method = 'payment >= bill - 1 PKR for months with both bill and payment printed (printed history months before the bill month)';

export function q08(b: ExtendedBill) {
  if (historyMissing(b)) return emptyFact(method, NO_HISTORY);
  // The printed payment table covers the months before the bill month; the bill month itself is not yet due.
  const rows = b.bill_month ? windowLast12(b).prev12 : b.history;
  const paid: string[] = [], unpaid: string[] = [], partial: string[] = [], noDue: string[] = [], notShown: string[] = [];
  let printed = 0;
  let shown = 0;
  for (const r of rows) {
    const { bill_amount: bill, payment_amount: pay } = r;
    if (bill !== null || pay !== null) shown++;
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
    paidMonthLabels: monthLabels(paid), unpaidMonthLabels: monthLabels(unpaid), partialMonthLabels: monthLabels(partial),
    noPaymentDueMonthLabels: monthLabels(noDue), notShownMonthLabels: monthLabels(notShown),
    monthsShown: shown,
    monthsWithPayments: printed,
    paidSummary: `${paid.length} of ${printed} paid`,
    allPaid: printed === 0 ? null : unpaid.length === 0 && partial.length === 0,
  }, caveats);
}
