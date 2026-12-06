import type { ExtendedBill } from '../schema/index.js';
import { addMonths, currentUnits, emptyFact, fact, historyMissing, monthLabel, NET_EXPORT_CAVEAT, NO_HISTORY, round2, unitsFor } from './history.js';

const method = 'current units vs the same month last year';

export function q05(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact(method, NO_HISTORY);
  const current = currentUnits(b);
  const lastYearMonth = addMonths(b.bill_month, -12);
  const lastYear = unitsFor(b, lastYearMonth);
  if (current === null || lastYear === null) return emptyFact(method, `units for ${current === null ? b.bill_month : lastYearMonth} not printed`);
  const diff = current - lastYear;
  return fact(method, {
    current, currentMonth: b.bill_month, currentMonthLabel: monthLabel(b.bill_month), lastYear, lastYearMonth, lastYearMonthLabel: monthLabel(lastYearMonth), diff,
    pct: lastYear > 0 ? round2((diff / lastYear) * 100) : null,
    direction: diff > 0 ? 'more' : diff < 0 ? 'less' : 'same',
  }, lastYear <= 0 || current < 0 ? [NET_EXPORT_CAVEAT] : []);
}
