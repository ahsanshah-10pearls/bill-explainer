import type { ExtendedBill } from '../schema/index.js';
import { emptyFact, fact, historyMissing, NO_HISTORY, round2, windowLast12 } from './history.js';

const method = 'average of printed monthly bill amounts';

export function q11(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact(method, NO_HISTORY, true);
  const w = windowLast12(b);
  const curRow = w.incl12.find((r) => r.month === b.bill_month);
  const rows = curRow && curRow.bill_amount !== null ? w.incl12 : w.prev12;
  const amounts = rows.filter((r) => r.bill_amount !== null).map((r) => r.bill_amount as number);
  if (!amounts.length) return emptyFact(method, 'bill amounts not printed', true);
  const monthly = amounts.reduce((a, c) => a + c, 0) / amounts.length;
  return fact(method, {
    monthly: round2(monthly), monthsPrinted: amounts.length, annual: round2(monthly * 12), amounts,
  }, amounts.length < 12 ? [`only ${amounts.length} of 12 months printed with a bill amount; other months not printed`] : [], true);
}
